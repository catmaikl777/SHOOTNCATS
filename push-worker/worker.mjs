/* ============================================================
   SHOOT'N'CATS — бесплатный отправитель push-уведомлений (FCM HTTP v1).
   Разворачивается на Cloudflare Workers (бесплатный тариф, без карты).
   Секреты (wrangler secret put):
     FIREBASE_SERVICE_ACCOUNT — JSON сервисного аккаунта Firebase
       (Firebase Console → Project settings → Service accounts → Generate new private key)
     DATABASE_URL — необязательно (по умолчанию проект shootncats)
   Клиент шлёт POST /push { to, kind:'invite'|'msg', from, name, room|text }.
   Воркер читает токены получателя из RTDB push/<to> (ветка закрыта
   правилами, поэтому запрос идёт с OAuth-токеном сервисного аккаунта),
   отправляет data-only сообщение FCM и чистит недействительные токены.
   ============================================================ */

const DEFAULT_DB = 'https://shootncats-default-rtdb.europe-west1.firebasedatabase.app';
const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email';
let cachedToken = '';
let cachedExp = 0;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, CORS)
  });
}

function b64url(bytes) {
  let s = '';
  const a = new Uint8Array(bytes);
  for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlStr(str) { return b64url(new TextEncoder().encode(str)); }

function pemToDer(pem) {
  const b = String(pem).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const bin = atob(b);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

async function getAccessToken(env) {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedExp - 90 > now) return cachedToken;
  const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT || '{}');
  if (!sa.client_email || !sa.private_key) throw new Error('FIREBASE_SERVICE_ACCOUNT не настроен');
  const header = b64urlStr(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64urlStr(JSON.stringify({
    iss: sa.client_email,
    scope: FCM_SCOPE,
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  }));
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(header + '.' + claim));
  const assertion = header + '.' + claim + '.' + b64url(sig);
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=' + assertion
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) throw new Error('OAuth: ' + JSON.stringify(data).slice(0, 200));
  cachedToken = data.access_token;
  cachedExp = now + (Number(data.expires_in) || 3600);
  return cachedToken;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === '/' || url.pathname === '/health') {
      return json({ ok: true, service: 'shootncats-push' });
    }
    if (url.pathname !== '/push' || request.method !== 'POST') {
      return json({ ok: false, error: 'not found' }, 404);
    }

    let body;
    try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
    const to = String(body.to || '');
    // гостевой ID u12345678 или Firebase Auth uid (28+ символов)
    if (!/^u\d{8}$/.test(to) && !/^[A-Za-z0-9_-]{20,64}$/.test(to)) return json({ ok: false, error: 'bad to' }, 400);

    const kind = body.kind === 'msg' ? 'msg' : 'invite';
    const from = String(body.from || '').slice(0, 40);
    const name = String(body.name || 'ДРУГ').replace(/[<>]/g, '').slice(0, 24) || 'ДРУГ';
    const dbUrl = String(env.DATABASE_URL || DEFAULT_DB).replace(/\/+$/, '');

    // сначала проверяем содержимое запроса, только потом читаем базу
    let title, text, data;
    if (kind === 'invite') {
      const room = String(body.room || '').toUpperCase().slice(0, 12);
      if (!/^[A-Z0-9_-]{3,12}$/.test(room)) return json({ ok: false, error: 'bad room' }, 400);
      title = 'Приглашение сыграть';
      text = name + ' зовёт в комнату ' + room;
      data = { kind: 'invite', title: title, body: text, sender: from || 'unknown', name: name, room: room, tag: 'invite-' + (from || 'unknown') };
    } else {
      const msg = String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!msg) return json({ ok: false, error: 'empty text' }, 400);
      title = 'Сообщение от ' + name;
      text = msg;
      data = { kind: 'msg', title: title, body: text, sender: from || 'unknown', name: name, tag: 'msg-' + (from || 'unknown') };
    }

    // OAuth-токен с доступом и к FCM, и к Realtime Database (ветка push закрыта правилами)
    let access;
    try { access = await getAccessToken(env); } catch (e) { return json({ ok: false, error: e.message }, 500); }
    const authHeaders = { Authorization: 'Bearer ' + access };

    // токены получателя — читаем закрытый узел RTDB от имени сервисного аккаунта
    let tokens = {};
    try {
      const r = await fetch(dbUrl + '/push/' + to + '.json', { headers: authHeaders });
      if (r.ok) tokens = (await r.json()) || {};
      else {
        const t = await r.text().catch(function () { return ''; });
        return json({ ok: false, error: 'rtdb read ' + r.status + ' ' + t.slice(0, 120) }, 502);
      }
    } catch (e) {
      return json({ ok: false, error: 'rtdb unreachable' }, 502);
    }
    const list = Object.keys(tokens)
      .map(function (k) { return { key: k, token: tokens[k] && tokens[k].token, native: !!(tokens[k] && tokens[k].native) }; })
      .filter(function (t) { return typeof t.token === 'string' && t.token.length > 20; });
    if (!list.length) return json({ ok: true, sent: 0, reason: 'no tokens' });

    let sa = {};
    try { sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT || '{}'); } catch (e) { }
    const projectId = env.FIREBASE_PROJECT_ID || sa.project_id || 'shootncats';

    let sent = 0;
    const errors = [];
    for (const item of list) {
      // Нативный APK (Capacitor + FCM): системное уведомление + data для обработки нажатия.
      // Веб-пуш (service worker) остаётся data-only, как было.
      const payload = item.native ? {
        message: {
          token: item.token,
          notification: { title: data.title, body: data.body },
          data: data,
          android: {
            priority: 'HIGH',
            notification: { channel_id: 'shootncats_v2', sound: 'default' }
          }
        }
      } : {
        message: {
          token: item.token,
          data: data,
          webpush: { headers: { Urgency: 'high', TTL: '600' } }
        }
      };
      const r = await fetch('https://fcm.googleapis.com/v1/projects/' + projectId + '/messages:send', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + access, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (r.ok) { sent++; continue; }
      let err = '';
      try { err = await r.text(); } catch (e) { }
      errors.push(String(err).slice(0, 180));
      // протухший токен — удаляем из базы (только по явным признакам невалидного токена)
      if (r.status === 404 || /UNREGISTERED|NotRegistered|registration token is not a valid/i.test(err)) {
        try {
          await fetch(dbUrl + '/push/' + to + '/' + item.key + '.json', { method: 'DELETE', headers: authHeaders });
        } catch (e) { }
      }
    }
    return json({ ok: sent > 0, sent: sent, failed: list.length - sent, errors: errors.slice(0, 3) });
  }
};

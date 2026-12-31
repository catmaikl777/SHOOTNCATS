/* SHOOT'N'CATS — WebSocket-релей игровых комнат для Layero (Node.js).
   Постоянный бесплатный тариф Layero: приложение спит без соединений и просыпается
   при подключении; открытый WebSocket не даёт ему заснуть. Комнаты живут в памяти
   процесса, поэтому после перезапуска клиенты переподключаются автоматически.
   Клиенты подключаются к /ws?room=КОД&id=ИГРОК; сервер пересылает сообщения
   всем остальным участникам комнаты. __ping возвращается отправителю для пинга. */

import http from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT) || 3000;
const MAX_MSG = 16384;
const MAX_PUSH_BODY = 8192;
const ROOM_RE = /^[A-Z0-9_-]{1,24}$/;
// Отправщик push (Cloudflare Worker). Его домен workers.dev недоступен из РФ,
// поэтому клиенты шлют /push сюда, а Layero (серверы в РФ) пересылает воркеру.
const PUSH_UPSTREAM = String(process.env.PUSH_WORKER_URL || 'https://shootncats-push.cat743000.workers.dev/push').trim();
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

/** @type {Map<string, Set<import('ws').WebSocket>>} */
const rooms = new Map();
let connections = 0;

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...CORS
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    res.end();
    return;
  }
  let url;
  try {
    url = new URL(req.url || '/', 'http://localhost');
  } catch (e) {
    sendJson(res, 400, { ok: false, error: 'bad request' });
    return;
  }
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
    sendJson(res, 200, {
      ok: true,
      service: 'shootncats-relay',
      transport: 'layero-node',
      rooms: rooms.size,
      connections,
      pushProxy: !!PUSH_UPSTREAM
    });
    return;
  }
  if (url.pathname === '/push' && req.method === 'POST') {
    handlePushProxy(req, res);
    return;
  }
  sendJson(res, 404, { ok: false, error: 'not found' });
});

// Приём заявки на push от клиента и пересылка её отправщику (FCM HTTP v1).
// Ответ upstream возвращаем клиенту как есть, чтобы Push.sendTo видел r.ok.
function handlePushProxy(req, res) {
  if (!PUSH_UPSTREAM) { sendJson(res, 503, { ok: false, error: 'push upstream is not configured' }); return; }
  let chunks = [];
  let size = 0;
  let aborted = false;
  req.on('data', (chunk) => {
    if (aborted) return;
    size += chunk.length;
    if (size > MAX_PUSH_BODY) {
      aborted = true;
      sendJson(res, 413, { ok: false, error: 'payload too large' });
      req.resume();
      return;
    }
    chunks.push(chunk);
  });
  req.on('end', () => {
    if (aborted) return;
    const body = Buffer.concat(chunks).toString('utf8');
    let info = 'to=? kind=?';
    try {
      const j = JSON.parse(body);
      info = 'to=' + String(j.to || '?') + ' kind=' + String(j.kind || '?');
    } catch (e) { }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    fetch(PUSH_UPSTREAM, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal: ctrl.signal
    }).then(async (r) => {
      const text = await r.text();
      // Диагностика: в runtime-логах Layero видно, дошёл ли запрос и что ответил воркер
      // (to/kind, статус и краткий ответ FCM; токены и текст сообщений не логируются).
      console.log('[push] ' + info + ' status=' + r.status + ' ' + text.replace(/\s+/g, ' ').slice(0, 300));
      res.writeHead(r.status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...CORS
      });
      res.end(text);
    }).catch((e) => {
      console.log('[push] ' + info + ' upstream error: ' + String(e && e.message || e));
      sendJson(res, 502, { ok: false, error: 'push upstream unreachable' });
    }).finally(() => clearTimeout(timer));
  });
  req.on('error', () => {
    if (!res.headersSent) sendJson(res, 400, { ok: false, error: 'bad request' });
  });
}

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: MAX_MSG,
  perMessageDeflate: false,
  clientTracking: false
});

server.on('upgrade', (req, socket, head) => {
  let url;
  try {
    url = new URL(req.url || '/', 'http://localhost');
  } catch (e) {
    socket.destroy();
    return;
  }
  if (url.pathname !== '/ws') {
    socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  const room = String(url.searchParams.get('room') || '').toUpperCase();
  if (!ROOM_RE.test(room)) {
    socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return;
  }
  const id = String(url.searchParams.get('id') || '').slice(0, 64);
  wss.handleUpgrade(req, socket, head, (ws) => {
    ws.room = room;
    ws.clientId = id;
    wss.emit('connection', ws, req);
  });
});

function leave(ws) {
  if (!ws || !ws.room) return;
  const room = ws.room;
  const set = rooms.get(room);
  if (!set) return;
  if (set.delete(ws)) {
    connections = Math.max(0, connections - 1);
    if (!set.size) rooms.delete(room);
  }
}

wss.on('connection', (ws) => {
  const room = ws.room;
  let set = rooms.get(room);
  if (!set) {
    set = new Set();
    rooms.set(room, set);
  }
  set.add(ws);
  connections++;
  ws.isAlive = true;

  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('message', (data, isBinary) => {
    let text;
    try {
      text = isBinary ? data.toString('utf8') : data.toString();
    } catch (e) {
      return;
    }
    if (!text || text.length > MAX_MSG) return;

    if (text.indexOf('__ping') >= 0) {
      try {
        const o = JSON.parse(text);
        if (o && o.t === '__ping') {
          try { ws.send(JSON.stringify({ t: '__pong', ts: o.ts })); } catch (e) { }
          return;
        }
      } catch (e) { }
    }

    const members = rooms.get(room);
    if (!members) return;
    for (const other of members) {
      if (other === ws || other.readyState !== 1) continue;
      try { other.send(text); } catch (e) {
        try { other.close(1011, 'send failed'); } catch (e2) { }
      }
    }
  });

  ws.on('close', () => leave(ws));
  ws.on('error', () => {
    try { ws.close(1011, 'error'); } catch (e) { }
    leave(ws);
  });
});

// Страховка от «мёртвых» соединений: раз в 30 секунд шлём протокольный ping.
const heartbeat = setInterval(() => {
  for (const set of rooms.values()) {
    for (const ws of set) {
      if (ws.isAlive === false) {
        try { ws.terminate(); } catch (e) { }
        leave(ws);
        continue;
      }
      ws.isAlive = false;
      try { ws.ping(); } catch (e) { }
    }
  }
}, 30000);
heartbeat.unref();

server.listen(PORT, '0.0.0.0', () => {
  console.log('shootncats-relay listening on ' + PORT);
});

function shutdown() {
  clearInterval(heartbeat);
  try { wss.clients.forEach((ws) => { try { ws.close(1001, 'shutdown'); } catch (e) { } }); } catch (e) { }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

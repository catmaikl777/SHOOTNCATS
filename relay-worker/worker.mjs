/* SHOOT'N'CATS — бесплатный WebSocket-релей игровых комнат на Cloudflare Workers + Durable Objects.
   Бесплатный тариф: 100 000 запросов/день, входящие WebSocket-сообщения считаются 20:1,
   исходящие бесплатны; Hibernation API не тратит duration, пока комната спит.
   Клиенты подключаются к /ws?room=КОД&id=ИГРОК; объект Room пересылает сообщения
   всем остальным участникам комнаты. __ping возвращается отправителю для замера пинга. */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};
const MAX_MSG = 16384;

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, CORS)
  });
}

export class Room {
  constructor(state, env) {
    this.ctx = state;
    this.env = env;
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server);
    try {
      const url = new URL(request.url);
      server.serializeAttachment({ id: String(url.searchParams.get('id') || '').slice(0, 64) });
    } catch (e) { }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, message) {
    let text = message;
    if (typeof message !== 'string') {
      try { text = new TextDecoder().decode(message); } catch (e) { return; }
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
    const sockets = this.ctx.getWebSockets();
    for (let i = 0; i < sockets.length; i++) {
      const other = sockets[i];
      if (other === ws) continue;
      try { other.send(text); } catch (e) {
        try { other.close(1011, 'send failed'); } catch (e2) { }
      }
    }
  }

  async webSocketClose(ws, code, reason, wasClean) {
    try { ws.close(code === 1006 ? 1000 : code, reason || ''); } catch (e) { }
  }

  async webSocketError(ws) {
    try { ws.close(1011, 'error'); } catch (e) { }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === '/' || url.pathname === '/health') {
      return json({ ok: true, service: 'shootncats-relay' });
    }
    if (url.pathname !== '/ws') return json({ ok: false, error: 'not found' }, 404);
    if (request.headers.get('Upgrade') !== 'websocket') return json({ ok: false, error: 'expected websocket' }, 426);
    const room = String(url.searchParams.get('room') || '').toUpperCase();
    if (!/^[A-Z0-9_-]{1,24}$/.test(room)) return json({ ok: false, error: 'bad room' }, 400);
    const id = env.ROOMS.idFromName(room);
    const stub = env.ROOMS.get(id);
    return stub.fetch(request);
  }
};

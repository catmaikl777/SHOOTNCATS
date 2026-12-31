/* ============================================================
   SHOOT'N'CATS — WebSocket-релей игровых комнат для Serv00
   (Node.js + Phusion Passenger, бесплатный хостинг serv00.com).

   Кладётся в /usr/home/ЛОГИН/domains/ДОМЕН/public_nodejs:
     app.js  — этот файл (точка входа Passenger)
     package.json — зависимость ws (npm install в той же папке)

   Клиенты подключаются к wss://ДОМЕН/ws?room=КОД&id=ИГРОК; сервер
   пересылает сообщения всем остальным участникам комнаты.
   __ping возвращается отправителю (для измерения пинга до релея).
   Используется ТОЛЬКО когда прямой P2P-канал между игроками не открылся;
   при недоступности Serv00 клиенты автоматически уходят на Layero
   (см. js/relay-config.js и js/net-rtc.js). */

const http = require('node:http');
const { WebSocketServer } = require('ws');

// Phusion Passenger сам подменяет listen(): порт из переменной или 3000 —
// это лишь заглушка, реальный сокет создаёт Passenger.
const PORT = Number(process.env.PORT) || 3000;
const MAX_MSG = 16384;
const ROOM_RE = /^[A-Z0-9_-]{1,24}$/;

/** @type {Map<string, Set<import('ws').WebSocket>>} */
const rooms = new Map();
let connections = 0;

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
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
      transport: 'serv00-passenger',
      rooms: rooms.size,
      connections
    });
    return;
  }
  sendJson(res, 404, { ok: false, error: 'not found' });
});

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

server.listen(PORT, () => {
  console.log('shootncats-relay (serv00) listening on ' + PORT);
});

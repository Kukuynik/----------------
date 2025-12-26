import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';
import crypto from 'crypto';
import { WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const publicDir = path.join(__dirname, '../public');

const app = express();
app.use(express.static(publicDir));

// SPA fallback: любой путь ("/train", "/race"...) отдаёт index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

const server = http.createServer(app);

// WebSocket на том же сервере и порту
const wss = new WebSocketServer({ server });

const rooms = new Map(); // roomId -> { users, state, text, hash, ready, nicks }

function hash(s) {
  return crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);
}

function broadcast(room, msg) {
  const data = JSON.stringify(msg);
  for (const ws of room.users.values()) {
    if (ws.readyState === 1) ws.send(data);
  }
}

function roomUsersState(room) {
  return [...room.users.keys()].map((id) => ({
    id,
    nick: room.nicks.get(id) || id,
    ready: room.ready.has(id)
  }));
}

function generateServerText() {
  // простая заготовка; можно заменить на ваш генератор
  const samples = [
    'быстрая печать помогает экономить время на уроках и проектах',
    'тренировка точности важнее скорости на первых шагах',
    'печатать вслепую можно научиться если заниматься регулярно'
  ];
  return samples[Math.floor(Math.random() * samples.length)];
}

wss.on('connection', (ws) => {
  let roomId = null;
  const userId = Math.random().toString(36).slice(2, 8);

  ws.on('message', (buf) => {
    let m;
    try {
      m = JSON.parse(buf);
    } catch {
      return;
    }

    if (m.type === 'create') {
      roomId = String(m.roomId || Math.random().toString(36).slice(2, 8).toUpperCase());
      const text = (m.text && String(m.text).trim()) ? String(m.text).trim() : generateServerText();
      const h = hash(text);

      rooms.set(roomId, {
        users: new Map([[userId, ws]]),
        state: 'lobby',
        text,
        hash: h,
        ready: new Set(),
        nicks: new Map([[userId, m.nick || 'Host']])
      });

      ws.send(JSON.stringify({
        type: 'room-state',
        roomId,
        users: roomUsersState(rooms.get(roomId)),
        textHash: h,
        status: 'lobby'
      }));
      ws.send(JSON.stringify({ type: 'text', text, textHash: h }));
      return;
    }

    if (m.type === 'join') {
      roomId = String(m.roomId || '');
      const room = rooms.get(roomId);
      if (!room) return ws.send(JSON.stringify({ type: 'error', code: 'NO_ROOM' }));

      room.users.set(userId, ws);
      room.nicks.set(userId, m.nick || userId);

      ws.send(JSON.stringify({ type: 'text', text: room.text, textHash: room.hash }));
      broadcast(room, {
        type: 'room-state',
        roomId,
        users: roomUsersState(room),
        textHash: room.hash,
        status: room.state
      });
      return;
    }

    if (m.type === 'ready') {
      const room = rooms.get(roomId);
      if (!room) return;

      if (m.ready) room.ready.add(userId);
      else room.ready.delete(userId);

      broadcast(room, {
        type: 'room-state',
        roomId,
        users: roomUsersState(room),
        textHash: room.hash,
        status: room.state
      });

      // Стартуем, если готово минимум 2 игрока и все в комнате готовы
      if (room.state === 'lobby' && room.users.size >= 2 && room.ready.size === room.users.size) {
        room.state = 'countdown';
        const startAt = Date.now() + 3000;
        broadcast(room, { type: 'start', startAt });
        setTimeout(() => { room.state = 'race'; }, 3000);
      }
      return;
    }

    if (m.type === 'progress') {
      const room = rooms.get(roomId);
      if (!room || room.state !== 'race') return;
      broadcast(room, { type: 'progress', id: userId, pos: m.pos, wpm: m.wpm, acc: m.acc, ts: Date.now() });
      return;
    }

    if (m.type === 'finish') {
      const room = rooms.get(roomId);
      if (!room) return;
      broadcast(room, { type: 'finish', id: userId, wpm: m.wpm, acc: m.acc, timeMs: m.timeMs });
      return;
    }
  });

  ws.on('close', () => {
    if (!roomId) return;
    const room = rooms.get(roomId);
    if (!room) return;

    room.users.delete(userId);
    room.ready.delete(userId);

    if (room.users.size === 0) {
      rooms.delete(roomId);
    } else {
      broadcast(room, {
        type: 'room-state',
        roomId,
        users: roomUsersState(room),
        textHash: room.hash,
        status: room.state
      });
    }
  });
});

const PORT = Number(process.env.PORT || 3000);
server.listen(PORT, () => {
  console.log(`Site: http://localhost:${PORT}`);
  console.log(`WS:   ws://localhost:${PORT}`);
});
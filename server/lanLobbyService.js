import { randomUUID } from 'node:crypto';

const MAX_PLAYERS = 8;
const MAX_BODY_BYTES = 32 * 1024;
const MAX_PENDING_SIGNALS = 128;
const PEER_TIMEOUT = 12000;

function sendJson(response, status, value) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  response.end(JSON.stringify(value));
}

function isLanAddress(address = '') {
  const ip = address.replace(/^::ffff:/, '').toLowerCase();
  if (ip === '::1' || ip === 'localhost' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
  const octets = ip.split('.').map(Number);
  if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  return octets[0] === 10 || octets[0] === 127 || octets[0] === 169 && octets[1] === 254
    || octets[0] === 192 && octets[1] === 168 || octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31;
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body is too large.'), { status: 413 }));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      try {
        resolve(size ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch {
        reject(Object.assign(new Error('Invalid JSON body.'), { status: 400 }));
      }
    });
    request.on('error', reject);
  });
}

function validPeerId(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(value);
}

export function createLanLobbyService() {
  const rooms = new Map();

  function enqueue(room, peerId, message) {
    const queue = room.signals.get(peerId);
    if (!queue || queue.length >= MAX_PENDING_SIGNALS) return false;
    queue.push(message);
    return true;
  }

  function pruneRooms() {
    const now = Date.now();
    for (const [roomId, room] of rooms) {
      if (now - room.members.get(room.hostId) > PEER_TIMEOUT) {
        rooms.delete(roomId);
        continue;
      }
      for (const [peerId, lastSeen] of room.members) {
        if (peerId !== room.hostId && now - lastSeen > PEER_TIMEOUT) {
          room.members.delete(peerId);
          room.signals.delete(peerId);
          enqueue(room, room.hostId, { type: 'peer-left', peerId });
        }
      }
    }
  }

  async function handle(request, response, url) {
    if (!url.pathname.startsWith('/api/lobbies')) return false;
    if (!isLanAddress(request.socket.remoteAddress)) {
      sendJson(response, 403, { error: 'LAN clients only.' });
      return true;
    }

    pruneRooms();
    if (url.pathname === '/api/lobbies' && request.method === 'GET') {
      sendJson(response, 200, [...rooms.entries()]
        .filter(([, room]) => room.members.size < room.maxPlayers)
        .map(([id, room]) => ({ id, name: room.name, players: room.members.size, maxPlayers: room.maxPlayers })));
      return true;
    }

    if (url.pathname === '/api/lobbies' && request.method === 'POST') {
      const body = await readJson(request);
      if (!validPeerId(body.peerId)) {
        sendJson(response, 400, { error: 'A valid peer ID is required.' });
        return true;
      }
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 32) : '';
      const id = randomUUID();
      const room = {
        name: name || 'Partie sans nom',
        hostId: body.peerId,
        maxPlayers: MAX_PLAYERS,
        members: new Map([[body.peerId, Date.now()]]),
        signals: new Map([[body.peerId, []]]),
      };
      rooms.set(id, room);
      sendJson(response, 201, { id, name: room.name, maxPlayers: room.maxPlayers });
      return true;
    }

    const match = url.pathname.match(/^\/api\/lobbies\/([a-f0-9-]{36})(?:\/(join|heartbeat|signals))?$/i);
    if (!match) {
      sendJson(response, 404, { error: 'Lobby endpoint not found.' });
      return true;
    }
    const [, roomId, action] = match;
    const room = rooms.get(roomId);

    if (action === 'join' && request.method === 'POST') {
      if (!room) {
        sendJson(response, 404, { error: 'This lobby is no longer available.' });
        return true;
      }
      const body = await readJson(request);
      if (!validPeerId(body.peerId) || body.peerId === room.hostId) {
        sendJson(response, 400, { error: 'A valid peer ID is required.' });
        return true;
      }
      if (!room.members.has(body.peerId) && room.members.size >= room.maxPlayers) {
        sendJson(response, 409, { error: 'This lobby is full.' });
        return true;
      }
      room.members.set(body.peerId, Date.now());
      room.signals.set(body.peerId, room.signals.get(body.peerId) || []);
      if (!enqueue(room, room.hostId, { type: 'peer-joined', peerId: body.peerId })) {
        room.members.delete(body.peerId);
        room.signals.delete(body.peerId);
        sendJson(response, 503, { error: 'Lobby signaling is busy. Try again.' });
        return true;
      }
      sendJson(response, 200, { id: roomId, hostId: room.hostId });
      return true;
    }

    if (!room) {
      sendJson(response, 404, { error: 'This lobby is no longer available.' });
      return true;
    }

    if (action === 'heartbeat' && request.method === 'POST') {
      const body = await readJson(request);
      if (!room.members.has(body.peerId)) {
        sendJson(response, 404, { error: 'Peer is not in this lobby.' });
        return true;
      }
      room.members.set(body.peerId, Date.now());
      sendJson(response, 200, { ok: true });
      return true;
    }

    if (action === 'signals' && request.method === 'GET') {
      const peerId = url.searchParams.get('peerId');
      const queue = room.signals.get(peerId);
      if (!queue) {
        sendJson(response, 404, { error: 'Peer is not in this lobby.' });
        return true;
      }
      sendJson(response, 200, { signals: queue.splice(0) });
      return true;
    }

    if (action === 'signals' && request.method === 'POST') {
      const body = await readJson(request);
      if (!room.members.has(body.from) || !room.members.has(body.to)
        || !['offer', 'answer', 'candidate'].includes(body.type) || !body.data || typeof body.data !== 'object') {
        sendJson(response, 400, { error: 'Invalid signaling message.' });
        return true;
      }
      if (!enqueue(room, body.to, { type: body.type, peerId: body.from, data: body.data })) {
        sendJson(response, 503, { error: 'Lobby signaling is busy. Try again.' });
        return true;
      }
      sendJson(response, 202, { ok: true });
      return true;
    }

    if (request.method === 'DELETE' && !action) {
      const peerId = url.searchParams.get('peerId');
      if (peerId === room.hostId) {
        rooms.delete(roomId);
      } else if (room.members.delete(peerId)) {
        room.signals.delete(peerId);
        enqueue(room, room.hostId, { type: 'peer-left', peerId });
      }
      sendJson(response, 200, { ok: true });
      return true;
    }

    sendJson(response, 405, { error: 'Method not allowed.' });
    return true;
  }

  return (request, response, next) => {
    const url = new URL(request.url, 'http://localhost');
    handle(request, response, url).then((handled) => {
      if (!handled) next();
    }).catch((error) => {
      if (!response.headersSent) sendJson(response, error.status || 400, { error: error.message || 'Lobby request failed.' });
    });
  };
}
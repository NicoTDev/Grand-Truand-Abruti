import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'node:http';
import { createLanLobbyService } from '../server/lanLobbyService.js';

let server;
let baseUrl;

before(async () => {
  server = createServer(createLanLobbyService());
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/lobbies`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('creates LAN lobbies, relays WebRTC signaling, and removes departed peers', async () => {
  const hostId = 'host_peer_0001';
  const guestId = 'guest_peer_0001';
  const create = await fetch(baseUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ peerId: hostId, name: 'Test lobby' }),
  });
  assert.equal(create.status, 201);
  const room = await create.json();

  const invalidJoin = await fetch(`${baseUrl}/${room.id}/join`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ peerId: 'bad' }),
  });
  assert.equal(invalidJoin.status, 400);

  const list = await fetch(baseUrl);
  assert.deepEqual(await list.json(), [{ id: room.id, name: 'Test lobby', players: 1, maxPlayers: 8 }]);

  const join = await fetch(`${baseUrl}/${room.id}/join`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ peerId: guestId }),
  });
  assert.equal(join.status, 200);
  assert.equal((await join.json()).hostId, hostId);

  const invalidSignal = await fetch(`${baseUrl}/${room.id}/signals`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ from: hostId, to: 'unknown_peer_0001', type: 'offer', data: { type: 'offer' } }),
  });
  assert.equal(invalidSignal.status, 400);

  const hostSignals = await fetch(`${baseUrl}/${room.id}/signals?peerId=${hostId}`);
  assert.deepEqual((await hostSignals.json()).signals, [{ type: 'peer-joined', peerId: guestId }]);

  const offer = { type: 'offer', sdp: 'local-only-test-offer' };
  const relay = await fetch(`${baseUrl}/${room.id}/signals`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ from: hostId, to: guestId, type: 'offer', data: offer }),
  });
  assert.equal(relay.status, 202);
  const guestSignals = await fetch(`${baseUrl}/${room.id}/signals?peerId=${guestId}`);
  assert.deepEqual((await guestSignals.json()).signals, [{ type: 'offer', peerId: hostId, data: offer }]);

  await fetch(`${baseUrl}/${room.id}?peerId=${guestId}`, { method: 'DELETE' });
  const remaining = await fetch(baseUrl);
  assert.equal((await remaining.json())[0].players, 1);
});
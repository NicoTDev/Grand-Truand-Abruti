import assert from 'node:assert/strict';
import { test } from 'node:test';
import LanCombat from '../src/LanCombat.js';

function makeCombat(bullets = []) {
  const hits = [];
  const scene = {
    player: {},
    remotePlayers: new Map(),
    entities: { getChildren: () => bullets },
  };
  const multiplayer = {
    peerId: 'local_peer_0001',
    sendHit: (...hit) => hits.push(hit),
  };
  return { combat: new LanCombat(scene, multiplayer), scene, hits };
}

test('registers overlapping local-player bullets and sends their damage to the remote player', () => {
  const bullet = {
    active: true,
    owner: null,
    damage: 20,
    x: 19,
    y: 0,
    displayWidth: 10,
    displayHeight: 10,
    destroy() { this.active = false; },
  };
  const { combat, scene, hits } = makeCombat([bullet]);
  bullet.owner = scene.player;
  scene.remotePlayers.set('remote_peer_0001', {
    active: true,
    x: 0,
    y: 0,
    displayWidth: 40,
    displayHeight: 40,
  });

  combat.update();

  assert.deepEqual(hits, [['remote_peer_0001', 20]]);
  assert.equal(bullet.active, false);
});

test('ignores bullets owned by others and bullets that miss', () => {
  const bullets = [
    { active: true, owner: {}, damage: 5, x: 0, y: 0, displayWidth: 10, displayHeight: 10 },
    { active: true, owner: null, damage: 20, x: 100, y: 0, displayWidth: 10, displayHeight: 10 },
  ];
  const { combat, scene, hits } = makeCombat(bullets);
  bullets[1].owner = scene.player;
  scene.remotePlayers.set('remote_peer_0001', {
    active: true,
    x: 0,
    y: 0,
    displayWidth: 40,
    displayHeight: 40,
  });

  combat.update();

  assert.deepEqual(hits, []);
  assert.deepEqual(bullets.map((bullet) => bullet.active), [true, true]);
});

test('applies relayed damage only to the client named as the target', () => {
  const { combat, scene } = makeCombat();
  const received = [];
  scene.player.onHit = (...hit) => received.push(hit);

  combat.receiveHit('local_peer_0001', 20, 'remote_peer_0001');
  combat.receiveHit('another_peer_0001', 20, 'remote_peer_0001');
  combat.receiveHit('local_peer_0001', -1, 'remote_peer_0001');

  assert.deepEqual(received, [[20, { isPlayer: true, peerId: 'remote_peer_0001' }]]);
});
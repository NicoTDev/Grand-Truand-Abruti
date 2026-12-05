import assert from 'node:assert/strict';
import { test } from 'node:test';
import LanCombat from '../src/LanCombat.js';

function makeCombat(bullets = []) {
  const hits = [];
  const remoteImages = [];
  const walls = [];
  const scene = {
    player: {},
    remotePlayers: new Map(),
    entities: { getChildren: () => bullets },
    walls: { getChildren: () => walls },
    add: {
      image(x, y, texture) {
        const image = {
          x, y, texture, active: true, displayWidth: 16, displayHeight: 16,
          setRotation(rotation) { this.rotation = rotation; return this; },
          setDepth(depth) { this.depth = depth; return this; },
          destroy() { this.active = false; },
        };
        remoteImages.push(image);
        return image;
      },
    },
  };
  const multiplayer = {
    peerId: 'local_peer_0001',
    sendHit: (...hit) => hits.push(hit),
  };
  return { combat: new LanCombat(scene, multiplayer), scene, hits, remoteImages };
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

test('shows remote bullets as non-colliding visuals and expires them after one second', () => {
  const { combat, scene, remoteImages } = makeCombat();

  combat.receiveBullet('remote_peer_0001', 10, 20, 0);

  assert.equal(remoteImages.length, 1);
  assert.equal(remoteImages[0].texture, 'bullet');
  assert.equal(remoteImages[0].depth, 5);
  assert.equal(scene.entities.getChildren().length, 0);

  combat.update(500);
  assert.equal(remoteImages[0].x, 460);
  assert.equal(remoteImages[0].y, 20);
  assert.equal(remoteImages[0].active, true);

  combat.update(500);
  assert.equal(remoteImages[0].active, false);
});

test('stops remote bullets when they collide with a non-shooter player', () => {
  const { combat, scene, remoteImages } = makeCombat();
  scene.player = { active: true, x: 1000, y: 20, displayWidth: 40, displayHeight: 40 };
  scene.remotePlayers.set('shooter_peer_0001', {
    active: true,
    x: 10,
    y: 20,
    displayWidth: 40,
    displayHeight: 40,
  });
  scene.remotePlayers.set('target_peer_0001', {
    active: true,
    x: 460,
    y: 20,
    displayWidth: 40,
    displayHeight: 40,
  });

  combat.receiveBullet('shooter_peer_0001', 10, 20, 0);
  combat.update(500);

  assert.equal(remoteImages[0].x, 460);
  assert.equal(remoteImages[0].active, false);
});

test('stops remote bullets when they hit a wall or solid world entity', () => {
  const { combat, scene, remoteImages } = makeCombat();
  scene.walls.getChildren().push({
    active: true,
    x: 100,
    y: 20,
    displayWidth: 64,
    displayHeight: 64,
  });

  combat.receiveBullet('shooter_peer_0001', 10, 20, 0);
  combat.update(200);

  assert.equal(remoteImages[0].active, false);
  assert.ok(remoteImages[0].x < 100);

  const second = makeCombat();
  second.scene.entities.getChildren().push({
    active: true,
    solid: true,
    x: 100,
    y: 20,
    displayWidth: 40,
    displayHeight: 40,
  });
  second.combat.receiveBullet('shooter_peer_0001', 10, 20, 0);
  second.combat.update(200);

  assert.equal(second.remoteImages[0].active, false);
  assert.ok(second.remoteImages[0].x < 100);
});

test('ignores invalid and local bullet events and removes a departed peer bullets', () => {
  const { combat, remoteImages } = makeCombat();

  combat.receiveBullet('local_peer_0001', 0, 0, 0);
  combat.receiveBullet('remote_peer_0001', Number.NaN, 0, 0);
  combat.receiveBullet('remote_peer_0001', 0, 0, 0);
  combat.removePeer('remote_peer_0001');

  assert.equal(remoteImages.length, 1);
  assert.equal(remoteImages[0].active, false);
});
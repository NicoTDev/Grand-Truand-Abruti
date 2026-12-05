// Tests unitaires du module Lune (sans Phaser) : node --test src/moon/tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import MoonTerrainGenerator, { PAD_RADIUS } from '../core/MoonTerrainGenerator.js';
import WorldState, { memoryStorage } from '../core/WorldState.js';
import WorldMapManager from '../core/WorldMapManager.js';
import WorldTransitionManager from '../core/WorldTransitionManager.js';
import { isMoonAPI, isWorldAdapter, isQuestListener } from '../interfaces.js';

// ---------- générateur ----------

test('terrain : même graine = même Lune', () => {
  const a = new MoonTerrainGenerator('TEST'), b = new MoonTerrainGenerator('TEST');
  for (let i = 0; i < 300; i++) {
    const tx = (i * 37) % 180 - 90, ty = (i * 53) % 180 - 90;
    assert.deepEqual(a.tile(tx, ty), b.tile(tx, ty));
  }
  assert.deepEqual(a.pois, b.pois);
  assert.deepEqual(a.craters, b.craters);
});

test('terrain : graines différentes = Lunes différentes', () => {
  const a = new MoonTerrainGenerator('A'), b = new MoonTerrainGenerator('B');
  assert.notDeepEqual(a.craters, b.craters);
});

test('terrain : aire d\'alunissage praticable et espace infranchissable', () => {
  const g = new MoonTerrainGenerator('TEST');
  for (let tx = -PAD_RADIUS + 1; tx < PAD_RADIUS; tx++) for (let ty = -PAD_RADIUS + 1; ty < PAD_RADIUS; ty++) {
    if (Math.hypot(tx, ty) > PAD_RADIUS) continue;
    const t = g.tile(tx, ty);
    assert.equal(t.kind, 'pad');
    assert.equal(t.walk, true);
  }
  const far = g.tile(g.radius + 5, 0);
  assert.equal(far.kind, 'space');
  assert.equal(far.wall, true);
  assert.equal(far.key, null);
});

test('terrain : cratères, reliefs, rochers et variété des sols', () => {
  const g = new MoonTerrainGenerator('TEST');
  const kinds = new Set();
  let rocks = 0;
  for (let tx = -g.radius; tx <= g.radius; tx += 2) for (let ty = -g.radius; ty <= g.radius; ty += 2) {
    kinds.add(g.tile(tx, ty).kind);
    if (g.propAt(tx, ty)) rocks++;
  }
  for (const k of ['regolith', 'mare', 'crater', 'rim', 'cliff', 'space', 'pad']) assert.ok(kinds.has(k), 'manque ' + k);
  assert.ok(g.craters.length > 20);
  assert.ok(rocks > 50);
});

test('terrain : points d\'intérêt accessibles depuis la zone d\'arrivée', () => {
  const g = new MoonTerrainGenerator('TEST');
  assert.ok(g.pois.length >= 6);
  assert.equal(g.pois[0].type, 'landing_site');
  const seen = new Set(['0,0']), queue = [[0, 0]];
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = (x + dx) + ',' + (y + dy);
      if (seen.has(k) || !g.tile(x + dx, y + dy).walk) continue;
      seen.add(k);
      queue.push([x + dx, y + dy]);
    }
  }
  for (const p of g.pois) assert.ok(seen.has(p.tx + ',' + p.ty), p.name + ' inaccessible');
  for (const p of g.pois) assert.ok(['base', 'science', 'resource', 'vehicle', 'mission'].includes(p.future));
});

test('terrain : findWalkable ne renvoie que du sol praticable', () => {
  const g = new MoonTerrainGenerator('TEST');
  for (const [tx, ty] of [[0, 0], [g.radius, 0], [200, 200], [-50, 30]]) assert.equal(g.findWalkable(tx, ty).tile.walk, true);
});

// ---------- état sauvegardé ----------

test('état : sauvegarde puis rechargement', () => {
  const storage = memoryStorage();
  const s = new WorldState('TEST', storage);
  s.current = 'moon';
  s.setPosition('earth', { tx: 12, ty: -4 });
  s.setPosition('moon', { tx: 3, ty: 7 });
  s.discover('poi-x');
  s.recordArrival(1000);
  s.data.earth.wanted = 3;
  s.future.bases.push({ id: 'base-1' });
  assert.ok(s.save());

  const r = new WorldState('TEST', storage);
  assert.equal(r.current, 'moon');
  assert.deepEqual(r.position('earth'), { tx: 12, ty: -4 });
  assert.deepEqual(r.position('moon'), { tx: 3, ty: 7 });
  assert.ok(r.isDiscovered('poi-x'));
  assert.equal(r.data.moon.visits, 1);
  assert.equal(r.data.earth.wanted, 3);
  assert.deepEqual(r.future.bases, [{ id: 'base-1' }]);
});

test('état : données corrompues ou d\'une autre version ignorées', () => {
  const storage = memoryStorage();
  storage.setItem('monde-lunaire:TEST', '{pas du json');
  assert.equal(new WorldState('TEST', storage).current, 'earth');
  storage.setItem('monde-lunaire:TEST', JSON.stringify({ version: 999, current: 'moon' }));
  assert.equal(new WorldState('TEST', storage).current, 'earth');
  storage.setItem('monde-lunaire:TEST', JSON.stringify({ version: 1, positions: { moon: { tx: 'a' } }, moon: { discovered: [1, 'ok'] } }));
  const s = new WorldState('TEST', storage);
  assert.equal(s.position('moon'), null);
  assert.deepEqual(s.data.moon.discovered, ['ok']);
});

test('état : une découverte n\'est comptée qu\'une fois', () => {
  const s = new WorldState('TEST', memoryStorage());
  assert.equal(s.discover('a'), true);
  assert.equal(s.discover('a'), false);
  assert.deepEqual(s.data.moon.discovered, ['a']);
});

// ---------- gestionnaire de mondes + transitions (mondes simulés) ----------

function fakeSetup({ moonOk = true } = {}) {
  const player = { pos: { world: 'earth', tx: 40, ty: 9 }, hp: 77, money: 1234, ammo: 12, items: ['uzi', 'bazooka'], name: 'Truand' };
  const log = [];
  const world = (id, ok = true) => ({
    id,
    canEnter: () => (ok ? { ok: true } : { ok: false, reason: 'pas de fusée' }),
    enter: ({ position }) => {
      log.push('enter:' + id);
      player.pos = { world: id, ...(position ?? { tx: 0, ty: 2 }) };
    },
    leave: () => { log.push('leave:' + id); return { tx: player.pos.tx, ty: player.pos.ty }; },
  });
  const worlds = new WorldMapManager();
  worlds.register(world('earth'));
  worlds.register(world('moon', moonOk));
  worlds.setActive('earth');
  const state = new WorldState('TEST', memoryStorage());
  const playerAdapter = {
    capture: () => ({ hp: player.hp, money: player.money, ammo: player.ammo, items: [...player.items], name: player.name }),
    restore: (s) => Object.assign(player, { ...s, items: [...s.items] }),
  };
  const tm = new WorldTransitionManager({ worlds, state, player: playerAdapter });
  return { player, worlds, state, tm, log };
}

test('transition : chargement de la Lune et arrivée au point de départ', () => {
  const { player, worlds, state, tm, log } = fakeSetup();
  const r = tm.transition('moon');
  assert.equal(r.ok, true);
  assert.equal(worlds.activeId, 'moon');
  assert.equal(state.current, 'moon');
  assert.deepEqual(player.pos, { world: 'moon', tx: 0, ty: 2 });
  assert.deepEqual(log, ['leave:earth', 'enter:moon']);
  assert.deepEqual(state.position('earth'), { tx: 40, ty: 9 });
});

test('transition : objets, progression et identité conservés, positions mémorisées dans chaque monde', () => {
  const { player, state, tm } = fakeSetup();
  const before = { hp: player.hp, money: player.money, ammo: player.ammo, items: [...player.items], name: player.name };
  tm.transition('moon');
  player.pos.tx = 15; player.pos.ty = -6;
  player.items.length = 0;
  player.items.push('uzi', 'bazooka');
  assert.equal(tm.transition('earth').ok, true);
  assert.deepEqual(player.pos, { world: 'earth', tx: 40, ty: 9 });
  assert.deepEqual(state.position('moon'), { tx: 15, ty: -6 });
  assert.deepEqual({ hp: player.hp, money: player.money, ammo: player.ammo, items: player.items, name: player.name }, before);
  tm.transition('moon');
  assert.deepEqual(player.pos, { world: 'moon', tx: 15, ty: -6 });
});

test('transition : un monde qui abîme le joueur est corrigé', () => {
  const { player, worlds, tm } = fakeSetup();
  const moon = worlds.get('moon');
  const enter = moon.enter;
  moon.enter = (ctx) => { enter(ctx); player.money = 0; player.items = []; };
  tm.transition('moon');
  assert.equal(player.money, 1234);
  assert.deepEqual(player.items, ['uzi', 'bazooka']);
});

test('transition : refus propres (accès refusé, déjà sur place, monde inconnu)', () => {
  const { tm, worlds } = fakeSetup({ moonOk: false });
  assert.deepEqual(tm.transition('moon'), { ok: false, reason: 'pas de fusée' });
  assert.equal(worlds.activeId, 'earth');
  assert.equal(tm.transition('earth').ok, false);
  assert.equal(tm.transition('mars').ok, false);
});

test('transition : si l\'arrivée échoue, retour au monde de départ', () => {
  const { tm, worlds, player } = fakeSetup();
  worlds.get('moon').enter = () => { throw new Error('boom'); };
  const r = tm.transition('moon');
  assert.equal(r.ok, false);
  assert.equal(worlds.activeId, 'earth');
  assert.equal(player.pos.world, 'earth');
  assert.equal(tm.busy, false);
});

test('gestionnaire : refuse un monde incomplet et prévient des changements', () => {
  const w = new WorldMapManager();
  assert.throws(() => w.register({ id: 'x', enter() {} }));
  const seen = [];
  w.onChange((to, from) => seen.push(from + '>' + to));
  w.register({ id: 'a', canEnter() {}, enter() {}, leave() {} });
  w.register({ id: 'b', canEnter() {}, enter() {}, leave() {} });
  w.setActive('a'); w.setActive('b');
  assert.deepEqual(seen, ['null>a', 'a>b']);
});

// ---------- interfaces ----------

test('interfaces : vérification de forme', () => {
  assert.ok(isMoonAPI({ canLoadMoon() {}, loadMoon() {}, returnToEarth() {} }));
  assert.ok(!isMoonAPI({ loadMoon() {} }));
  assert.ok(isWorldAdapter({ id: 'moon', canEnter() {}, enter() {}, leave() {} }));
  assert.ok(isQuestListener({ notify() {} }));
  assert.ok(!isQuestListener(null));
});

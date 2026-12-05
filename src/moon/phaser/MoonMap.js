import * as Phaser from 'phaser';
import MoonTerrainGenerator from '../core/MoonTerrainGenerator.js';
import WorldState from '../core/WorldState.js';
import WorldMapManager from '../core/WorldMapManager.js';
import WorldTransitionManager from '../core/WorldTransitionManager.js';
import MoonEnvironmentManager from './MoonEnvironmentManager.js';
import EarthWorldAdapter from './EarthWorldAdapter.js';
import MoonCapsule from './MoonCapsule.js';
import { ensureMoonTextures } from './moonTextures.js';
import { createPlayerAdapter } from './playerSnapshot.js';

// LA LUNE dans la scène de jeu : un disque de cases dessiné par tronçons de 16 × 16 cases autour de la caméra,
// placé très loin de la Terre (MOON_CENTER). Gère seulement le monde lunaire ; la Terre est mise en veille
// par EarthWorldAdapter. Point d'entrée public : canLoadMoon() · loadMoon() · returnToEarth().

export const TILE = 64;
export const CHUNK = 16;
const CHUNK_PX = TILE * CHUNK;
export const MOON_CENTER = 3 * 2 ** 18;
const LOAD_MARGIN = 512;
const UNLOAD_MARGIN = LOAD_MARGIN + CHUNK_PX;
const DISCOVER_EXTRA = 3;
const plain = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '');

export default class MoonMap {
  constructor(scene, { seed = 'LUNE', storage } = {}) {
    this.scene = scene;
    this.id = 'moon';
    this.gen = new MoonTerrainGenerator(seed);
    this.state = new WorldState(seed, storage);
    this.env = new MoonEnvironmentManager(scene);
    this.earth = new EarthWorldAdapter(scene);
    this.worlds = new WorldMapManager();
    this.worlds.register(this.earth);
    this.worlds.register(this);
    this.worlds.setActive('earth');
    this.transitions = new WorldTransitionManager({ worlds: this.worlds, state: this.state, player: createPlayerAdapter(scene) });
    this.chunks = new Map();
    this.poiObjects = new Map();
    this.listeners = new Set();
    this.active = false;
    this.lastError = null;
    scene.events.once('shutdown', this.onShutdown, this);
  }

  // ---------- API publique (contrat commun) ----------

  canLoadMoon() {
    const why = this.whyNotLoad();
    this.lastError = why;
    return why === null;
  }

  whyNotLoad() {
    const s = this.scene;
    if (!s.sys.isActive()) return 'La scène de jeu n\'est pas active.';
    if (!s.player?.active || !s.player.body) return 'Aucun joueur.';
    if (s.dead) return 'Le joueur est mort.';
    if (this.active) return 'Déjà sur la Lune.';
    const r = this.transitions.canTransition('moon');
    return r.ok ? null : r.reason;
  }

  loadMoon() {
    if (!this.canLoadMoon()) return false;
    const r = this.transitions.transition('moon');
    this.lastError = r.ok ? null : r.reason;
    if (r.ok) this.emit('moon:arrived');
    return r.ok;
  }

  returnToEarth() {
    if (!this.active) { this.lastError = 'Pas sur la Lune.'; return false; }
    const r = this.transitions.transition('earth');
    this.lastError = r.ok ? null : r.reason;
    if (r.ok) {
      this.scene.cameras.main.flash(400, 200, 220, 255);
      this.say('Retour sur Terre', 2500);
      this.emit('moon:left');
    }
    return r.ok;
  }

  isOnMoon() { return this.active; }

  say(text, ms) { this.scene.say?.(plain(text), ms); }

  on(event, fn) { this.listeners.add({ event, fn }); return () => this.off(event, fn); }
  off(event, fn) { for (const l of this.listeners) if (l.event === event && l.fn === fn) this.listeners.delete(l); }
  emit(event, data) { for (const l of [...this.listeners]) if (l.event === event) l.fn(data, this); }

  // ---------- coordonnées ----------

  tileToPx(tx, ty) { return { x: MOON_CENTER + tx * TILE, y: MOON_CENTER + ty * TILE }; }
  tileCenter(tx, ty) { const p = this.tileToPx(tx, ty); return { x: p.x + TILE / 2, y: p.y + TILE / 2 }; }
  pxToTile(x, y) { return { tx: Math.floor((x - MOON_CENTER) / TILE), ty: Math.floor((y - MOON_CENTER) / TILE) }; }
  playerTile() { const p = this.scene.player; return p ? this.pxToTile(p.x, p.y) : null; }

  // ---------- interface WorldAdapter (utilisée par WorldTransitionManager) ----------

  canEnter() {
    return this.scene.player ? { ok: true } : { ok: false, reason: 'Aucun joueur.' };
  }

  enter({ position } = {}) {
    const s = this.scene, p = s.player;
    ensureMoonTextures(s);
    this.active = true;

    const r = (this.gen.radius + 2) * TILE;
    s.physics.world.setBounds(MOON_CENTER - r, MOON_CENTER - r, r * 2, r * 2);
    s.cameras.main.removeBounds();

    const spawn = this.gen.spawnPoint();
    const want = position ?? { tx: spawn.tx, ty: spawn.ty + 2 };
    const safe = this.gen.findWalkable(want.tx, want.ty);
    const { x, y } = this.tileCenter(safe.tx, safe.ty);
    p.setPosition(x, y);
    p.body.reset(x, y);
    p.rotation = 0;
    s.cameras.main.centerOn(x, y);

    this.savedRespawn = s.respawnPlayer;
    s.respawnPlayer = () => this.respawn();
    this.env.start();
    this.stream(Infinity);
    const pad = this.tileCenter(spawn.tx, spawn.ty);
    this.capsule = new MoonCapsule(s, pad.x, pad.y - 20, () => this.returnToEarth());

    s.events.on('postupdate', this.onPostUpdate, this);
    this.state.data.earth.wanted = this.earth.savedWanted;
    this.state.recordArrival();
    this.checkDiscoveries();
    this.state.save();

    s.cameras.main.flash(500, 255, 255, 255);
    this.env.puff(x, y + 10, 40);
    const first = this.state.data.moon.visits === 1;
    this.say(first ? 'Bienvenue sur la Lune !\nExplorez les cratères. E près de la capsule pour rentrer.' : 'De retour sur la Lune', 3500);
  }

  leave() {
    const s = this.scene;
    const tile = this.playerTile();
    s.events.off('postupdate', this.onPostUpdate, this);
    for (const key of [...this.chunks.keys()]) this.unloadChunk(key);
    this.capsule?.destroy();
    this.capsule = null;
    this.env.stop();
    s.respawnPlayer = this.savedRespawn;
    this.active = false;
    return tile;
  }

  respawn() {
    const s = this.scene, p = s.player;
    const spawn = this.gen.spawnPoint();
    const { x, y } = this.tileCenter(spawn.tx, spawn.ty + 2);
    p.setPosition(x, y).clearTint().setVisible(true);
    p.hp = p.constructor.hp;
    p.body.enable = true;
    p.body.reset(x, y);
    s.dead = false;
    s.physics.resume();
  }

  // ---------- chaque image ----------

  onPostUpdate(time, delta) {
    if (!this.active) return;
    try {
      const s = this.scene;
      s.wanted = 0;
      this.stream(2);
      this.env.update(delta / 1000);
      if (time > (this.nextCheck ?? 0)) {
        this.nextCheck = time + 250;
        this.checkDiscoveries();
        const t = this.playerTile();
        if (t) this.state.setPosition('moon', t);
      }
    } catch (err) {
      console.warn('Lune : erreur pendant la mise à jour.', err);
    }
  }

  checkDiscoveries() {
    const t = this.playerTile();
    if (!t) return;
    const poi = this.gen.poiNear(t.tx, t.ty, DISCOVER_EXTRA);
    if (!poi || !this.state.discover(poi.id)) return;
    this.state.save();
    const s = this.scene;
    const total = this.gen.pois.length, found = this.state.data.moon.discovered.length;
    this.say(`Découverte : ${poi.name}\n(${found}/${total} lieux lunaires)`, 3000);
    if (s.cache.audio.exists('coin')) s.sound.play('coin');
    this.poiObjects.get(poi.id)?.label?.setColor('#ffd23f');
    this.emit('moon:poi-discovered', { ...poi });
  }

  // ---------- tronçons ----------

  stream(maxLoads) {
    const cam = this.scene.cameras.main;
    const view = { x: cam.scrollX, y: cam.scrollY, w: cam.width / cam.zoom, h: cam.height / cam.zoom };
    const range = (m) => ({
      cx0: Math.floor((view.x - m - MOON_CENTER) / CHUNK_PX), cy0: Math.floor((view.y - m - MOON_CENTER) / CHUNK_PX),
      cx1: Math.floor((view.x + view.w + m - MOON_CENTER) / CHUNK_PX), cy1: Math.floor((view.y + view.h + m - MOON_CENTER) / CHUNK_PX),
    });
    const need = range(LOAD_MARGIN), keep = range(UNLOAD_MARGIN);
    for (const [key, c] of this.chunks) {
      if (c.cx < keep.cx0 || c.cx > keep.cx1 || c.cy < keep.cy0 || c.cy > keep.cy1) this.unloadChunk(key);
    }
    const lim = Math.ceil((this.gen.radius + 2) / CHUNK);
    const p = this.scene.player;
    const pc = this.pxToTile(p.x, p.y);
    const missing = [];
    for (let cx = Math.max(need.cx0, -lim); cx <= Math.min(need.cx1, lim - 1); cx++) {
      for (let cy = Math.max(need.cy0, -lim); cy <= Math.min(need.cy1, lim - 1); cy++) {
        if (!this.chunks.has(cx + ',' + cy)) missing.push({ cx, cy, d: (cx * CHUNK + 8 - pc.tx) ** 2 + (cy * CHUNK + 8 - pc.ty) ** 2 });
      }
    }
    missing.sort((a, b) => a.d - b.d);
    const n = Math.min(missing.length, maxLoads);
    for (let k = 0; k < n; k++) this.loadChunk(missing[k].cx, missing[k].cy);
  }

  loadChunk(cx, cy) {
    const s = this.scene, gen = this.gen;
    const tx0 = cx * CHUNK, ty0 = cy * CHUNK;
    const { x: px, y: py } = this.tileToPx(tx0, ty0);
    const c = { key: cx + ',' + cy, cx, cy, objects: [], pois: [] };
    const rt = s.add.renderTexture(px, py, CHUNK_PX, CHUNK_PX).setOrigin(0).setDepth(-10);
    c.objects.push(rt);

    const wall = new Uint8Array(CHUNK * CHUNK);
    const shade = [];
    for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
      const t = gen.tile(tx0 + x, ty0 + y);
      if (t.wall) wall[y * CHUNK + x] = 1;
      if (!t.key) continue;
      rt.stamp(t.key, null, x * TILE + TILE / 2, y * TILE + TILE / 2);
      if (t.kind === 'crater') shade.push(x, y);
    }
    const white = s.textures.getFrame('__WHITE');
    for (let k = 0; k < shade.length; k += 2) {
      const above = gen.tile(tx0 + shade[k], ty0 + shade[k + 1] - 1);
      if (above.kind !== 'crater') rt.stamp('__WHITE', null, shade[k] * TILE, shade[k + 1] * TILE, { originX: 0, originY: 0, scaleX: TILE / white.width, scaleY: 18 / white.height, tint: 0x000000, alpha: 0.28 });
    }
    rt.render();

    this.buildWalls(c, wall, px, py);

    for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
      const prop = gen.propAt(tx0 + x, ty0 + y);
      if (!prop) continue;
      const { x: ix, y: iy } = this.tileCenter(tx0 + x, ty0 + y);
      const img = s.add.image(ix, iy, prop.key).setRotation(prop.rot).setScale(prop.scale).setDepth(prop.solid ? 9 : -8);
      c.objects.push(img);
      if (prop.solid) this.addSolid(c, ix, iy, img.displayWidth * 0.75, img.displayHeight * 0.75);
    }

    for (const poi of gen.pois) {
      if (poi.tx < tx0 || poi.tx >= tx0 + CHUNK || poi.ty < ty0 || poi.ty >= ty0 + CHUNK) continue;
      this.createPoi(c, poi);
    }
    this.chunks.set(c.key, c);
  }

  createPoi(c, poi) {
    const s = this.scene;
    const { x, y } = this.tileCenter(poi.tx, poi.ty);
    const img = s.add.image(x, y, 'moon_poi_' + poi.type).setDepth(9).setScale(poi.type === 'landing_site' ? 4 : 1.6);
    if (poi.type === 'landing_site') img.setAlpha(0.5).setDepth(-7);
    const known = this.state.isDiscovered(poi.id);
    const label = s.add.text(x, y - 70, poi.name, {
      fontFamily: 'monospace', fontSize: 16, color: known ? '#ffd23f' : '#d8dce6', stroke: '#000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(40);
    c.objects.push(img, label);
    if (poi.type !== 'landing_site' && poi.type !== 'lava_tube') this.addSolid(c, x, y, img.displayWidth * 0.6, img.displayHeight * 0.6);
    this.poiObjects.set(poi.id, { img, label });
    c.pois.push(poi.id);
  }

  buildWalls(c, wall, px, py) {
    const used = new Uint8Array(CHUNK * CHUNK);
    for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
      const i = y * CHUNK + x;
      if (!wall[i] || used[i]) continue;
      let w = 1;
      while (x + w < CHUNK && wall[i + w] && !used[i + w]) w++;
      let h = 1;
      grow: while (y + h < CHUNK) {
        for (let k = 0; k < w; k++) if (!wall[(y + h) * CHUNK + x + k] || used[(y + h) * CHUNK + x + k]) break grow;
        h++;
      }
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) used[(y + yy) * CHUNK + x + xx] = 1;
      this.addSolid(c, px + (x + w / 2) * TILE, py + (y + h / 2) * TILE, w * TILE, h * TILE);
    }
  }

  addSolid(c, x, y, w, h) {
    const z = this.scene.add.zone(x, y, Math.max(8, w), Math.max(8, h));
    z.isWall = true;
    this.scene.walls.add(z);
    c.objects.push(z);
    return z;
  }

  unloadChunk(key) {
    const c = this.chunks.get(key);
    if (!c) return;
    for (const o of c.objects) o.destroy();
    for (const id of c.pois) this.poiObjects.delete(id);
    this.chunks.delete(key);
  }

  // ---------- fin de partie (R) ou changement de scène ----------

  onShutdown() {
    if (this.active) {
      const t = this.playerTile();
      if (t) this.state.setPosition('moon', t);
      this.scene.events.off('postupdate', this.onPostUpdate, this);
      this.chunks.clear();
      this.poiObjects.clear();
      this.env.running = false;
      this.active = false;
    }
    this.state.current = 'earth';
    this.state.save();
    if (this.scene.moonMap === this) this.scene.moonMap = undefined;
  }

  // ---------- emplacements pour les contenus futurs (bases, installations, ressources, véhicules, missions) ----------

  pointsOfInterest() {
    return this.gen.pois.map((p) => ({ ...p, discovered: this.state.isDiscovered(p.id) }));
  }

  futureSlots(kind) {
    return this.gen.pois.filter((p) => !kind || p.future === kind).map((p) => ({ poiId: p.id, kind: p.future, tx: p.tx, ty: p.ty }));
  }
}

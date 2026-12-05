import * as Phaser from 'phaser';
import WorldGen, { TILE, CHUNK } from './WorldGen.js';
import { planetName } from './biomes.js';
import { PARKED } from './catalogue.js';
import Car from '../entities/Car.js';
import PoliceCar from '../entities/PoliceCar.js';
import Pedestrian from '../entities/Pedestrian.js';
import Cop from '../entities/Cop.js';
import Cash from '../entities/Cash.js';
import HealthPack from '../entities/HealthPack.js';
import GunPickup from '../entities/GunPickup.js';
import MissionGiver from '../entities/MissionGiver.js';
import PaintShop from '../entities/PaintShop.js';

// MONDE INFINI : remplace la carte fixe de map.js par un monde procédural chargé par TRONÇONS (chunks)
// de 16 × 16 cases autour de la caméra. Les tronçons loin de la caméra sont détruits, ceux qui
// approchent sont générés (1 à 2 par image, du plus proche au plus lointain).
//
//   - sol, toits, ombres, marquages et décalques : peints dans UNE RenderTexture par tronçon (rapide)
//   - murs et objets solides : zones invisibles avec un corps statique, dans scene.walls
//   - objets (arbres, fûts, voitures garées…) : images ; entités (piétons, voitures…) : vraies classes du jeu
//   - les objets ramassés et les quartiers découverts sont mémorisés dans le navigateur
//   - quand on s'éloigne trop de l'origine, tout le monde est décalé (précision des nombres) : infini pour de vrai
//
// URL : ?monde=MaGraine pour un autre monde, ?monde=off pour revenir à la carte de map.js.

const CHUNK_PX = TILE * CHUNK;
const ORIGIN = 2 ** 19;          // position (px) du point (0, 0) du monde dans la scène
const WORLD_SIZE = 2 ** 20;
const REBASE_AT = 2 ** 17;       // au-delà de cette distance à ORIGIN, on recentre tout
const LOAD_MARGIN = 640;         // charge ce qui est à moins de 640 px de l'écran (radar compris)
const UNLOAD_MARGIN = LOAD_MARGIN + CHUNK_PX;
const FAR = 2600;                // entités sans tronçon détruites au-delà de cette distance du joueur
const ENTITY_CLASSES = { Car, PoliceCar, Pedestrian, Cop, Cash, HealthPack, GunPickup, MissionGiver, PaintShop };
const PICKUPS = new Set(['Cash', 'HealthPack', 'GunPickup']);
const STRIP_ACCENTS = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '');

export default class InfiniteWorld {
  // crée le monde de cette scène s'il n'existe pas encore (appelé par le boot ET par les effets spéciaux)
  static ensure(scene) {
    if (scene.infiniteWorld !== undefined) return scene.infiniteWorld;
    scene.infiniteWorld = null;
    const seed = new URLSearchParams(window.location.search).get('monde');
    if (seed === 'off' || !scene.player || !scene.walls || !scene.entities) return null;
    try {
      return new InfiniteWorld(scene, seed || 'GRAND-TRUAND');
    } catch (err) {
      console.warn('Monde infini désactivé :', err);
      scene.infiniteWorld = null;
      return null;
    }
  }

  constructor(scene, seedText) {
    this.scene = scene;
    scene.infiniteWorld = this;
    this.seedText = seedText;
    this.gen = new WorldGen(seedText);
    this.baseTx = -ORIGIN / TILE;          // case globale affichée au pixel 0 de la scène
    this.baseTy = -ORIGIN / TILE;
    this.chunks = new Map();
    this.lamps = scene.chunkLamps ??= [];  // partagé avec les effets spéciaux (lumières des lampadaires)
    this.lamps.length = 0;
    this.textureOk = new Map();
    this.storeKey = 'monde-infini:' + seedText;
    this.load();

    this.teardownStaticMap();
    scene.worldW = scene.worldH = WORLD_SIZE;
    scene.physics.world.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    scene.cameras.main.removeBounds();
    this.placePlayer();
    this.stream(Infinity);                 // premiers tronçons : tout de suite

    scene.respawnPlayer = () => this.respawn();   // remplace la réapparition dans un coin (qui tombait dans l'eau)
    this.time = 0;
    this.nextSweep = 0;
    this.nextDistrictCheck = 0;
    this.announced = false;
    scene.events.on('postupdate', this.onPostUpdate, this);
    scene.events.once('shutdown', this.destroy, this);
  }

  // ---------- sauvegarde (ramassages + découvertes) ----------

  load() {
    this.collected = new Set();
    this.discovered = new Set();
    try {
      const data = JSON.parse(localStorage.getItem(this.storeKey) ?? '{}');
      (data.collected ?? []).forEach((id) => this.collected.add(id));
      (data.discovered ?? []).forEach((id) => this.discovered.add(id));
    } catch { /* rien de sauvegardé */ }
  }

  save() {
    try {
      const collected = [...this.collected].slice(-3000);
      localStorage.setItem(this.storeKey, JSON.stringify({ collected, discovered: [...this.discovered] }));
    } catch { /* stockage plein ou interdit */ }
  }

  // ---------- coordonnées ----------

  tileToPx(gtx, gty) { return { x: (gtx - this.baseTx) * TILE, y: (gty - this.baseTy) * TILE }; }
  pxToTile(x, y) { return { tx: Math.floor(x / TILE) + this.baseTx, ty: Math.floor(y / TILE) + this.baseTy }; }
  tileCenter(gtx, gty) { const p = this.tileToPx(gtx, gty); return { x: p.x + TILE / 2, y: p.y + TILE / 2 }; }

  // ---------- mise en place ----------

  teardownStaticMap() {
    const s = this.scene;
    s.walls.clear(true, true);
    for (const e of [...s.entities.getChildren()]) if (e !== s.player) e.destroy();
    for (const o of [...s.children.list]) {
      if (o.type === 'Image' && (o.depth === -10 || o.depth === -9)) o.destroy();   // sol et décors de map.js
    }
  }

  placePlayer() {
    const p = this.scene.player;
    const safe = this.gen.findSafeTile(0, 0, ['sidewalk']);
    const { x, y } = this.tileCenter(safe.tx, safe.ty);
    p.setPosition(x, y);
    p.body.reset(x, y);
    this.scene.cameras.main.centerOn(x, y);
  }

  respawn() {
    const s = this.scene, p = s.player;
    if (p.car) p.car.exit();
    const g = this.pxToTile(p.x, p.y);
    const safe = this.gen.findSafeTile(g.tx, g.ty, ['sidewalk']);
    const { x, y } = this.tileCenter(safe.tx, safe.ty);
    p.setPosition(x, y).clearTint().setVisible(true);
    p.hp = p.constructor.hp;
    p.rotation = 0;
    p.body.enable = true;
    p.body.reset(x, y);
    s.dead = false;
    s.physics.resume();
    const fee = Math.min(p.money ?? 0, 100);
    if (fee > 0) p.money -= fee;
    const district = this.blockAtTile(safe.tx, safe.ty).district.name;
    s.say('Réveil sur un trottoir de ' + district + (fee ? '\nFrais d\'hôpital : -' + fee + ' $' : ''), 4000);
  }

  blockAtTile(tx, ty) {
    return this.gen.block(this.gen.cellOf(tx, 0), this.gen.cellOf(ty, 1));
  }

  // ---------- chaque image ----------

  onPostUpdate(time, delta) {
    if (this.broken) return;
    try {
      const dt = delta / 1000;
      this.time += dt;
      this.maybeRebase();
      this.stream(2);
      this.animate(dt);
      if (time > this.nextSweep) { this.nextSweep = time + 1000; this.sweep(); }
      if (time > this.nextDistrictCheck) { this.nextDistrictCheck = time + 300; this.checkDistrict(); }
      if (!this.announced && this.scene.started) { this.announced = true; this.announcePlanet(); }
    } catch (err) {
      this.broken = true;
      console.warn('Monde infini : erreur, génération arrêtée.', err);
    }
  }

  // charge/décharge les tronçons autour de la caméra
  stream(maxLoads) {
    // vue de la caméra calculée depuis son défilement (worldView n'est mis à jour qu'au rendu)
    const main = this.scene.cameras.main;
    const cam = { x: main.scrollX, y: main.scrollY, width: main.width / main.zoom, height: main.height / main.zoom };
    const range = (m) => ({
      cx0: Math.floor((cam.x - m) / CHUNK_PX), cy0: Math.floor((cam.y - m) / CHUNK_PX),
      cx1: Math.floor((cam.x + cam.width + m) / CHUNK_PX), cy1: Math.floor((cam.y + cam.height + m) / CHUNK_PX),
    });
    const need = range(LOAD_MARGIN), keep = range(UNLOAD_MARGIN);

    for (const [key, c] of this.chunks) {
      if (c.sx < keep.cx0 || c.sx > keep.cx1 || c.sy < keep.cy0 || c.sy > keep.cy1) this.unloadChunk(key, c);
    }

    const missing = [];
    const pcx = this.scene.player.x / CHUNK_PX, pcy = this.scene.player.y / CHUNK_PX;
    for (let sx = need.cx0; sx <= need.cx1; sx++) for (let sy = need.cy0; sy <= need.cy1; sy++) {
      if (!this.chunks.has(sx + ',' + sy)) missing.push({ sx, sy, d: (sx + 0.5 - pcx) ** 2 + (sy + 0.5 - pcy) ** 2 });
    }
    missing.sort((a, b) => a.d - b.d);
    const n = Math.min(missing.length, missing.length > 6 ? maxLoads * 2 : maxLoads);
    for (let k = 0; k < n; k++) this.loadChunk(missing[k].sx, missing[k].sy);
    if (n) this.rebuildLamps();
  }

  // ---------- un tronçon ----------

  hasTexture(key) {
    let ok = this.textureOk.get(key);
    if (ok === undefined) { ok = this.scene.textures.exists(key); this.textureOk.set(key, ok); }
    return ok;
  }

  stamp(rt, key, x, y, cfg) {
    if (this.hasTexture(key)) rt.stamp(key, null, x, y, cfg);
  }

  // sx, sy : tronçon en coordonnées de scène (pixel = sx × 1024)
  loadChunk(sx, sy) {
    const s = this.scene, gen = this.gen;
    const px = sx * CHUNK_PX, py = sy * CHUNK_PX;
    const tx0 = Math.round(px / TILE) + this.baseTx, ty0 = Math.round(py / TILE) + this.baseTy;
    const c = { key: sx + ',' + sy, sx, sy, px, py, tx0, ty0, objects: [], entities: [], lamps: [], animated: [], dirty: false };
    const rt = c.rt = s.add.renderTexture(px, py, CHUNK_PX, CHUNK_PX).setOrigin(0).setDepth(-10);
    c.objects.push(rt);

    // 1. sol (les toits viennent après les ombres)
    const wall = new Uint8Array(CHUNK * CHUNK);
    const roofs = [];
    for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
      const t = gen.tile(tx0 + x, ty0 + y);
      if (t.wall) wall[y * CHUNK + x] = 1;
      if (t.kind === 'building') { roofs.push(x, y, t.key); continue; }
      this.stamp(rt, t.key, x * TILE + TILE / 2, y * TILE + TILE / 2, { scale: t.scale ?? 1, tint: t.tint ?? 0xffffff });
    }

    const blocks = gen.blocksIn(tx0 - 2, ty0 - 2, tx0 + CHUNK + 2, ty0 + CHUNK + 2);
    const local = (gx, gy) => ({ x: (gx - tx0) * TILE, y: (gy - ty0) * TILE });
    const inChunk = (gx, gy) => gx >= tx0 && gx < tx0 + CHUNK && gy >= ty0 && gy < ty0 + CHUNK;
    const near = (gx, gy, m) => gx >= tx0 - m && gx < tx0 + CHUNK + m && gy >= ty0 - m && gy < ty0 + CHUNK + m;
    const white = s.textures.getFrame('__WHITE');
    const rect = (x, y, w, h, tint, alpha) => rt.stamp('__WHITE', null, x, y, { originX: 0, originY: 0, scaleX: w / white.width, scaleY: h / white.height, tint, alpha });

    // 2. ombres portées des bâtiments
    for (const b of blocks) for (const f of b.fills) {
      if (!f.roof || !near(f.x0, f.y0, CHUNK + 2)) continue;
      const p = local(f.x0, f.y0);
      rect(p.x + 14, p.y + 14, (f.x1 - f.x0 + 1) * TILE, (f.y1 - f.y0 + 1) * TILE, 0x000000, 0.35);
    }
    // 3. toits
    for (let k = 0; k < roofs.length; k += 3) this.stamp(rt, roofs[k + 2], roofs[k] * TILE + TILE / 2, roofs[k + 1] * TILE + TILE / 2);
    // 4. rebords des toits (silhouette nette)
    for (const b of blocks) for (const f of b.fills) {
      if (!f.roof) continue;
      const p = local(f.x0, f.y0), w = (f.x1 - f.x0 + 1) * TILE, h = (f.y1 - f.y0 + 1) * TILE;
      if (p.x > CHUNK_PX || p.y > CHUNK_PX || p.x + w < 0 || p.y + h < 0) continue;
      rect(p.x, p.y, w, 4, 0x000000, 0.45); rect(p.x, p.y + h - 4, w, 4, 0x000000, 0.45);
      rect(p.x, p.y, 4, h, 0x000000, 0.45); rect(p.x + w - 4, p.y, 4, h, 0x000000, 0.45);
    }
    // 5. décalques (dessinés par tous les tronçons qu'ils touchent : pas de coupure aux bords)
    for (const b of blocks) for (const d of b.decals) {
      if (!near(d.x, d.y, 2)) continue;
      const p = local(d.x, d.y);
      this.stamp(rt, d.key, p.x, p.y, {
        scale: d.scale ?? 1, rotation: d.rot ?? 0, tint: d.tint ?? 0xffffff, alpha: d.alpha ?? 1,
        blendMode: d.blend === 'ADD' ? Phaser.BlendModes.ADD : 0,
      });
    }
    rt.render();

    // 6. murs : cases solides fusionnées en rectangles (moins de corps physiques)
    this.buildWalls(c, wall);

    // 7. objets, entités, lampadaires (chacun appartient au seul tronçon qui contient son point d'ancrage)
    for (const b of blocks) {
      for (const p of b.props) if (inChunk(Math.floor(p.x), Math.floor(p.y))) this.createProp(c, p);
      for (const e of b.spawns) if (inChunk(Math.floor(e.x), Math.floor(e.y)) && !this.collected.has(e.id)) this.createEntity(c, e);
      for (const l of b.lamps) if (inChunk(Math.floor(l.x), Math.floor(l.y))) c.lamps.push(this.gpx(l.x, l.y));
    }
    this.chunks.set(c.key, c);
  }

  gpx(gx, gy) { return { x: (gx - this.baseTx) * TILE, y: (gy - this.baseTy) * TILE }; }

  buildWalls(c, wall) {
    const s = this.scene;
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
      this.addSolid(c, c.px + (x + w / 2) * TILE, c.py + (y + h / 2) * TILE, w * TILE, h * TILE);
    }
  }

  addSolid(c, x, y, w, h) {
    const z = this.scene.add.zone(x, y, w, h);
    z.isWall = true;
    this.scene.walls.add(z);
    c.objects.push(z);
    return z;
  }

  createProp(c, p) {
    if (!this.hasTexture(p.key)) return;
    const s = this.scene;
    const { x, y } = this.gpx(p.x, p.y);
    const img = s.add.image(x, y, p.key).setDepth(p.depth ?? 9).setScale(p.scale ?? 1).setRotation(p.rot ?? 0);
    if (p.origin) img.setOrigin(p.origin[0], p.origin[1]);
    if (p.tint !== undefined) img.setTint(p.tint);
    if (p.alpha !== undefined) img.setAlpha(p.alpha);
    if (p.blend === 'ADD') img.setBlendMode(Phaser.BlendModes.ADD);
    c.objects.push(img);
    if (p.solid) {
      let w, h;
      if (Array.isArray(p.solid)) [w, h] = p.solid;
      else {
        const quarter = Math.abs(Math.sin(img.rotation)) > 0.7;   // tourné d'un quart de tour : largeur et hauteur échangées
        w = (quarter ? img.displayHeight : img.displayWidth) * 0.8;
        h = (quarter ? img.displayWidth : img.displayHeight) * 0.8;
      }
      this.addSolid(c, x, y, Math.max(8, w), Math.max(8, h));
    }
    if (p.spin || p.pulse || p.flicker) c.animated.push({ img, spin: p.spin ?? 0, pulse: !!p.pulse, flicker: !!p.flicker, alpha: img.alpha, scale: img.scale, phase: Math.random() * 6 });
  }

  createEntity(c, sp) {
    const Class = ENTITY_CLASSES[sp.type];
    if (!Class) return;
    const s = this.scene;
    const { x, y } = this.gpx(sp.x, sp.y);
    const e = new Class(s, x, y);
    if (sp.rot !== undefined) e.rotation = sp.rot;
    if (sp.skin) this.applySkin(e, sp);
    e.worldSpawn = sp;
    e.worldChunk = c;
    c.entities.push(e);
  }

  applySkin(e, sp) {
    if (e instanceof Car) {
      if (sp.skin !== 'random' || e instanceof PoliceCar) return;
      const key = PARKED.big[Math.floor(Math.random() * PARKED.big.length)];
      if (!this.hasTexture(key)) return;
      e.setTexture(key).setScale(0.65);
      e.body.setSize(60 / 0.65, 60 / 0.65, true);
      return;
    }
    if (!this.hasTexture(sp.skin)) return;
    e.setTexture(sp.skin);
    const r = Math.min(e.width, e.height) * 0.4;
    e.body.setCircle(r, e.width / 2 - r, e.height / 2 - r);
  }

  unloadChunk(key, c) {
    const s = this.scene, p = s.player;
    for (const e of c.entities) {
      if (!e.active) {
        if (PICKUPS.has(e.worldSpawn?.type)) this.collected.add(e.worldSpawn.id);
        continue;
      }
      if (e === p.car || e.driver || Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) < 900) {
        e.worldChunk = null;   // orphelin : la balayeuse s'en occupera
        continue;
      }
      e.destroy();
    }
    for (const o of c.objects) o.destroy();
    this.chunks.delete(key);
    this.rebuildLamps();
    this.save();
  }

  rebuildLamps() {
    this.lamps.length = 0;
    for (const c of this.chunks.values()) for (const l of c.lamps) this.lamps.push(l);
  }

  // entités trop loin et sans tronçon (flics, voitures abandonnées…) : détruites
  sweep() {
    const s = this.scene, p = s.player;
    for (const e of [...s.entities.getChildren()]) {
      if (e === p || e === p.car || e.driver || e.questPersistent || !e.active) continue;
      if (e.worldChunk && this.chunks.has(e.worldChunk.key)) continue;
      if (Phaser.Math.Distance.Between(e.x, e.y, p.x, p.y) > FAR) e.destroy();
    }
    // ramassages faits pendant que le tronçon était chargé
    for (const c of this.chunks.values()) {
      c.entities = c.entities.filter((e) => {
        if (e.active) return true;
        if (PICKUPS.has(e.worldSpawn?.type)) this.collected.add(e.worldSpawn.id);
        return false;
      });
    }
  }

  animate(dt) {
    const t = this.time;
    for (const c of this.chunks.values()) for (const a of c.animated) {
      if (a.spin) a.img.rotation += a.spin * dt;
      if (a.pulse) a.img.setAlpha(a.alpha * (0.55 + 0.45 * Math.sin(t * 2 + a.phase)));
      if (a.flicker) a.img.setScale(a.scale * (0.9 + Math.random() * 0.2)).setAlpha(a.alpha * (0.8 + Math.random() * 0.2));
    }
  }

  // ---------- les effets spéciaux peignent leurs traces (pneus, sang, brûlures) dans le sol des tronçons ----------

  decalProxy() {
    return {
      stamp: (key, frame, x, y, cfg) => {
        const c = this.chunks.get(Math.floor(x / CHUNK_PX) + ',' + Math.floor(y / CHUNK_PX));
        if (!c) return;
        c.rt.stamp(key, frame, x - c.px, y - c.py, cfg);
        c.dirty = true;
      },
      render: () => {
        for (const c of this.chunks.values()) if (c.dirty) { c.dirty = false; c.rt.render(); }
      },
      destroy() {},
      setVisible() { return this; },
    };
  }

  // ---------- recentrage (monde vraiment infini malgré la précision limitée des nombres) ----------

  maybeRebase() {
    const p = this.scene.player;
    const dx = p.x - ORIGIN, dy = p.y - ORIGIN;
    if (Math.abs(dx) < REBASE_AT && Math.abs(dy) < REBASE_AT) return;
    const sx = Math.round(dx / CHUNK_PX) * CHUNK_PX, sy = Math.round(dy / CHUNK_PX) * CHUNK_PX;
    const s = this.scene;
    for (const [key, c] of this.chunks) this.unloadChunk(key, c);
    for (const o of s.children.list) {
      if (o.scrollFactorX === 0) continue;
      if (o.type === 'ParticleEmitter') {
        o.forEachAlive?.((pt) => { pt.x -= sx; pt.y -= sy; });
        continue;
      }
      if (typeof o.x !== 'number') continue;
      o.x -= sx;
      o.y -= sy;
      if (o.body && o.body.physicsType === Phaser.Physics.Arcade.DYNAMIC_BODY) {
        const vx = o.body.velocity.x, vy = o.body.velocity.y;
        o.body.reset(o.x, o.y);
        o.body.velocity.set(vx, vy);
      }
    }
    for (const cam of s.cameras.cameras) { cam.scrollX -= sx; cam.scrollY -= sy; }
    this.baseTx += sx / TILE;
    this.baseTy += sy / TILE;
    this.stream(Infinity);
    s.events.emit('monde-rebase', sx, sy);   // pour le code qui garde des coordonnées absolues
  }

  // ---------- quartiers : nom affiché en entrant (façon GTA), découverte récompensée (façon No Man's Sky) ----------

  checkDistrict() {
    const p = this.scene.player;
    const g = this.pxToTile(p.x, p.y);
    const b = this.blockAtTile(g.tx, g.ty);
    const id = b.district.id + ':' + b.biome.id;
    if (id === this.currentDistrict) return;
    this.currentDistrict = id;
    const isNew = !this.discovered.has(id);
    if (isNew && this.scene.started) {
      this.discovered.add(id);
      p.money = (p.money ?? 0) + 50;
      this.save();
    }
    this.showDistrict(b.district.name, b.biome, isNew && this.scene.started);
  }

  hudTexts() {
    const hud = this.scene.scene.get('hud');
    if (!hud || !hud.sys.isActive()) return null;
    if (this.hud?.scene === hud && this.hud.name.active) return this.hud;
    const style = (size, color, font) => ({ fontFamily: font, fontSize: size, color, stroke: '#000000', strokeThickness: 6 });
    const H = hud.scale.height;
    this.hud = {
      scene: hud,
      name: hud.add.text(290, H - 66, '', style(26, '#ffffff', 'kenvector_future')).setOrigin(0, 0.5).setAlpha(0),
      biome: hud.add.text(292, H - 38, '', style(15, '#ffd23f', 'kenpixel')).setOrigin(0, 0.5).setAlpha(0),
      found: hud.add.text(292, H - 94, '', style(14, '#4cc9f0', 'kenpixel')).setOrigin(0, 0.5).setAlpha(0),
    };
    return this.hud;
  }

  showDistrict(name, biome, isNew) {
    const h = this.hudTexts();
    if (!h) return;
    const tw = h.scene.tweens;
    const parts = [h.name, h.biome, h.found];
    tw.killTweensOf(parts);
    h.name.setText(STRIP_ACCENTS(name).toUpperCase()).setAlpha(0).setX(270);
    h.biome.setText(STRIP_ACCENTS(biome.label).toUpperCase()).setColor(biome.color).setAlpha(0);
    h.found.setText(isNew ? 'NOUVELLE DECOUVERTE  +50 $' : '').setAlpha(0);
    tw.add({ targets: h.name, alpha: 1, x: 290, duration: 400, ease: 'Quad.out' });
    tw.add({ targets: [h.biome, h.found], alpha: 1, duration: 400, delay: 150 });
    tw.add({ targets: parts, alpha: 0, delay: 4000, duration: 800 });
  }

  announcePlanet() {
    const hud = this.scene.scene.get('hud');
    const title = STRIP_ACCENTS(planetName(this.gen.seed)).toUpperCase();
    const sub = 'Monde procedural infini  -  graine « ' + this.seedText + ' »';
    if (hud?.showBanner) hud.showBanner(title, sub, '#4cc9f0', 3500);
    else this.scene.say(title + '\n' + sub, 3500);
    this.currentDistrict = null;   // réaffiche le quartier de départ après la bannière
    this.nextDistrictCheck = this.scene.time.now + 3800;
  }

  destroy() {
    this.broken = true;
    this.scene.events.off('postupdate', this.onPostUpdate, this);
    this.save();
    this.lamps.length = 0;
    if (this.scene.infiniteWorld === this) this.scene.infiniteWorld = undefined;
  }
}

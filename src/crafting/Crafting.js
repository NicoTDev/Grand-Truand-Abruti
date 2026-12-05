import * as Phaser from 'phaser';
import MAP, { TILES } from '../map.js';
import { WEAPONS } from '../weapons/weaponTypes.js';
import WeaponPickup from '../weapons/WeaponPickup.js';
import { MATERIALS, MAP_SPAWN, randomMaterial } from './recipes.js';
import MaterialPickup from './MaterialPickup.js';
import Workbench from './Workbench.js';
import CraftMenu from './CraftMenu.js';
import { rand2 } from '../world/rng.js';
import WorkbenchMarkers from './WorkbenchMarkers.js';

// Fabrication : inventaire de matériaux du joueur, matériaux qui apparaissent sur la carte,
// établis et recettes. Créé par l'Arsenal du joueur.
const TILE = 64;
const REGION = 36;          // monde infini : au plus un établi par carré de 36 × 36 cases
const BENCH_CHANCE = 0.75;
const BENCH_SHOW = 34;      // cases : un établi apparaît en deçà, disparaît au-delà de BENCH_KEEP
const BENCH_KEEP = 38;      // (le monde infini supprime les entités à plus de 40 cases du joueur)

export default class Crafting {
  constructor(arsenal) {
    this.arsenal = arsenal;
    this.player = arsenal.player;
    this.scene = arsenal.scene;
    this.materials = Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, 0]));
    this.menu = new CraftMenu(this);
    this.markers = new WorkbenchMarkers(this);
    this.scene.time.delayedCall(1, () => this.setupWorld());
  }

  get world() {
    const iw = this.scene.infiniteWorld;
    return iw && iw.gen && iw.pxToTile ? iw : null;
  }

  setupWorld() {
    const s = this.scene;
    if (this.world) {
      this.benches = [];
      this.benchByRegion = new Map();
      this.floor = null;
      this.keepBenchesNearby();
      s.time.addEvent({ delay: 500, loop: true, callback: () => this.keepBenchesNearby() });
      for (let i = 0; i < MAP_SPAWN.initial; i++) this.spawnOnMap();
      s.time.addEvent({ delay: MAP_SPAWN.every, loop: true, callback: () => this.spawnOnMap() });
      return;
    }

    const floor = [];
    const sidewalks = [];
    MAP.trim().split('\n').forEach((row, ty) => [...row].forEach((ch, tx) => {
      const tile = TILES[ch];
      if (!tile || tile.wall || tile.decoration) return;
      const spot = { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
      floor.push(spot);
      if (ch === ',') sidewalks.push(spot);
    }));
    this.floor = floor;

    const start = { x: this.player.x, y: this.player.y };
    const near = (target, minDist = 0) => sidewalks
      .filter((p) => Phaser.Math.Distance.BetweenPoints(p, start) >= minDist)
      .sort((a, b) => Phaser.Math.Distance.BetweenPoints(a, target) - Phaser.Math.Distance.BetweenPoints(b, target))[0];
    this.benches = [
      near(start, TILE * 3),
      near({ x: s.worldW * 0.5, y: s.worldH * 0.5 }),
      near({ x: s.worldW * 0.75, y: s.worldH * 0.8 }),
    ].filter(Boolean).map((p) => new Workbench(s, p.x, p.y));

    for (let i = 0; i < MAP_SPAWN.initial; i++) this.spawnOnMap();
    s.time.addEvent({ delay: MAP_SPAWN.every, loop: true, callback: () => this.spawnOnMap() });
  }

  awayFromEarth() {
    return !!this.scene.moonMap?.isOnMoon?.();
  }

  benchSpot(rx, ry) {
    const iw = this.world, seed = iw.gen.seed;
    if (rand2(rx, ry, seed + 901) > BENCH_CHANCE) return null;
    const tx = rx * REGION + 4 + Math.floor(rand2(rx, ry, seed + 902) * (REGION - 8));
    const ty = ry * REGION + 4 + Math.floor(rand2(rx, ry, seed + 903) * (REGION - 8));
    const safe = iw.gen.findSafeTile(tx, ty, ['sidewalk']);
    return safe.tile.walk && !safe.tile.wall ? safe : null;
  }

  keepBenchesNearby() {
    const iw = this.world;
    if (!iw || this.awayFromEarth() || !this.player.active) return;
    const t = iw.pxToTile(this.player.x, this.player.y);
    const prx = Math.floor(t.tx / REGION), pry = Math.floor(t.ty / REGION);
    const dist = (spot) => Math.hypot(spot.tx - t.tx, spot.ty - t.ty);
    this.benchSpots ??= new Map();
    for (const [key, bench] of this.benchByRegion) {
      const spot = this.benchSpots.get(key);
      if (!bench.active || !spot || dist(spot) > BENCH_KEEP) {
        if (bench.active) bench.destroy();
        this.benchByRegion.delete(key);
      }
    }
    for (let rx = prx - 1; rx <= prx + 1; rx++) for (let ry = pry - 1; ry <= pry + 1; ry++) {
      const key = rx + ',' + ry;
      if (this.benchByRegion.has(key)) continue;
      if (!this.benchSpots.has(key)) this.benchSpots.set(key, this.benchSpot(rx, ry));
      const spot = this.benchSpots.get(key);
      if (!spot || dist(spot) > BENCH_SHOW) continue;
      const { x, y } = iw.tileCenter(spot.tx, spot.ty);
      this.benchByRegion.set(key, new Workbench(this.scene, x, y));
    }
    if (this.benchSpots.size > 400) this.benchSpots.clear();
    this.benches = [...this.benchByRegion.values()];
  }

  randomFloorSpot() {
    if (this.floor?.length) return Phaser.Utils.Array.GetRandom(this.floor);
    const iw = this.world;
    if (!iw || this.awayFromEarth()) return null;
    const t = iw.pxToTile(this.player.x, this.player.y);
    const a = Math.random() * Math.PI * 2, d = Phaser.Math.Between(6, 22);
    const safe = iw.gen.findSafeTile(Math.round(t.tx + Math.cos(a) * d), Math.round(t.ty + Math.sin(a) * d), ['sidewalk', 'road']);
    return safe.tile.walk && !safe.tile.wall ? iw.tileCenter(safe.tx, safe.ty) : null;
  }

  spawnOnMap() {
    const s = this.scene;
    const onMap = s.entities.getChildren().filter((e) => e instanceof MaterialPickup && e.onMap);
    if (onMap.length >= MAP_SPAWN.max) return;
    for (let tries = 0; tries < 20; tries++) {
      const spot = this.randomFloorSpot();
      if (!spot) return;
      const crowded = [...onMap, ...this.benches].some((e) => Phaser.Math.Distance.BetweenPoints(e, spot) < TILE * 2);
      if (crowded || Phaser.Math.Distance.BetweenPoints(spot, this.player) < TILE * 2) continue;
      const id = randomMaterial('mapWeight');
      new MaterialPickup(s, spot.x + Phaser.Math.Between(-12, 12), spot.y + Phaser.Math.Between(-12, 12), id).onMap = true;
      return;
    }
  }

  addMaterial(id, n) {
    this.materials[id] += n;
    this.scene.say(`+${n} ${MATERIALS[id].name} (${this.materials[id]})`, 1200);
    this.scene.sound.play('pluck_001', { volume: 0.5 });
    if (this.menu.isOpen) this.menu.refresh();
  }

  canCraft(recipe) {
    if (recipe.weapon === 'ammo' && this.arsenal.current < 0) return false;
    return Object.entries(recipe.cost).every(([id, n]) => this.materials[id] >= n);
  }

  craft(recipe) {
    if (!this.canCraft(recipe)) {
      this.scene.sound.play('error_001', { volume: 0.4 });
      return false;
    }
    for (const [id, n] of Object.entries(recipe.cost)) this.materials[id] -= n;
    const a = this.arsenal;
    const p = this.player;

    if (recipe.weapon === 'ammo') {
      const n = Math.max(1, a.def.pickupAmmo);
      p.ammo += n;
      this.scene.say(`+${n} munitions pour ${a.def.name}`, 1500);
      this.scene.sound.play('coin');
    } else if (!a.pickUp(recipe.weapon, WEAPONS[recipe.weapon].pickupAmmo)) {
      const bench = this.menu.bench ?? p;
      const pickup = new WeaponPickup(this.scene, bench.x, bench.y + 40, recipe.weapon);
      pickup.lastTouch = this.scene.time.now;
      this.scene.say(`Inventaire plein : ${WEAPONS[recipe.weapon].name} posé devant l'établi`, 2500);
    }
    this.scene.sound.play('confirmation_001', { volume: 0.5 });
    return true;
  }
}

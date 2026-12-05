import * as Phaser from 'phaser';
import MAP, { TILES } from '../map.js';
import { WEAPONS } from '../weapons/weaponTypes.js';
import WeaponPickup from '../weapons/WeaponPickup.js';
import { MATERIALS, MAP_SPAWN, randomMaterial } from './recipes.js';
import MaterialPickup from './MaterialPickup.js';
import Workbench from './Workbench.js';
import CraftMenu from './CraftMenu.js';
import WorkbenchMarkers from './WorkbenchMarkers.js';

// Fabrication : inventaire de matériaux du joueur, matériaux qui apparaissent sur la carte,
// établis et recettes. Créé par l'Arsenal du joueur.
const TILE = 64;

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

  setupWorld() {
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

    const s = this.scene;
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

  spawnOnMap() {
    const s = this.scene;
    const onMap = s.entities.getChildren().filter((e) => e instanceof MaterialPickup && e.onMap);
    if (onMap.length >= MAP_SPAWN.max || !this.floor?.length) return;
    for (let tries = 0; tries < 20; tries++) {
      const spot = Phaser.Utils.Array.GetRandom(this.floor);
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

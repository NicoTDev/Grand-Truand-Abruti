import { hashString, rand2, rng, fbm } from '../../world/rng.js';

// GÉNÉRATEUR DU TERRAIN LUNAIRE (sans Phaser : testable dans Node).
// La Lune est un disque de `radius` cases centré sur la case (0, 0), entouré par l'espace.
// Chaque case se calcule sans regarder ses voisines : n'importe quel morceau peut être généré dans n'importe quel ordre.
//
//   kind      space · cliff · ridge · rim · crater · mare · regolith · pad
//   walk/wall on peut marcher dessus / bloque les déplacements
//   variant   0 à 3 (variante de texture)

export const MOON_RADIUS = 96;
export const PAD_RADIUS = 5;

export const POI_TYPES = {
  landing_site: { label: "Site d'alunissage", future: 'base' },
  monolith: { label: 'Monolithe', future: 'mission' },
  probe_wreck: { label: 'Épave de sonde', future: 'science' },
  crystal_field: { label: 'Champ de cristaux', future: 'resource' },
  lava_tube: { label: 'Tunnel de lave', future: 'base' },
  ice_deposit: { label: 'Gisement de glace', future: 'resource' },
  rover_depot: { label: 'Dépôt de rovers', future: 'vehicle' },
  observatory: { label: 'Observatoire abandonné', future: 'science' },
};

const POI_NAMES = ['Tranquillité', 'Sérénité', 'Copernic', 'Tycho', 'Kepler', 'Clavius', 'Aristarque', 'Platon', 'Grimaldi', 'Ptolémée'];

const KEYS = {
  regolith: ['moon_regolith_0', 'moon_regolith_1', 'moon_regolith_2', 'moon_regolith_3'],
  mare: ['moon_mare_0', 'moon_mare_1', 'moon_mare_2', 'moon_mare_3'],
  crater: ['moon_crater_0', 'moon_crater_1', 'moon_crater_2', 'moon_crater_3'],
  rim: ['moon_rim_0', 'moon_rim_1', 'moon_rim_2', 'moon_rim_3'],
  ridge: ['moon_ridge_0', 'moon_ridge_1', 'moon_ridge_2', 'moon_ridge_3'],
  cliff: ['moon_ridge_0', 'moon_ridge_1', 'moon_ridge_2', 'moon_ridge_3'],
  pad: ['moon_pad_0', 'moon_pad_1', 'moon_pad_2', 'moon_pad_3'],
  space: [null, null, null, null],
};

export default class MoonTerrainGenerator {
  constructor(seedText = 'LUNE', { radius = MOON_RADIUS } = {}) {
    this.seedText = String(seedText);
    this.seed = hashString(this.seedText);
    this.radius = radius;
    this.craters = this.makeCraters();
    this.craterGrid = this.indexCraters();
    this.pois = this.makePois();
  }

  // ---------- cratères (liste déterministe) ----------

  makeCraters() {
    const r = rng(this.seed + 11);
    const out = [];
    const count = Math.round(this.radius * this.radius * 0.007);
    for (let i = 0; i < count * 4 && out.length < count; i++) {
      const size = 2 + Math.floor(r() ** 2.2 * 13);
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * (this.radius - size - 6);
      const x = Math.round(Math.cos(a) * d), y = Math.round(Math.sin(a) * d);
      if (Math.hypot(x, y) < PAD_RADIUS + size + 6) continue;
      if (out.some((c) => Math.hypot(c.x - x, c.y - y) < (c.r + size) * 0.75)) continue;
      out.push({ id: 'crater-' + out.length, x, y, r: size, walled: size >= 6, ramp: r() * Math.PI * 2 });
    }
    return out;
  }

  indexCraters() {
    const grid = new Map();
    for (const c of this.craters) {
      for (let gx = Math.floor((c.x - c.r) / 16); gx <= Math.floor((c.x + c.r) / 16); gx++) {
        for (let gy = Math.floor((c.y - c.r) / 16); gy <= Math.floor((c.y + c.r) / 16); gy++) {
          const k = gx + ',' + gy;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push(c);
        }
      }
    }
    return grid;
  }

  craterAt(tx, ty) {
    const list = this.craterGrid.get(Math.floor(tx / 16) + ',' + Math.floor(ty / 16));
    if (!list) return null;
    for (const c of list) {
      const d = Math.hypot(tx - c.x, ty - c.y);
      if (d <= c.r) return { crater: c, d };
    }
    return null;
  }

  // ---------- points d'intérêt (liste déterministe) ----------

  makePois() {
    const r = rng(this.seed + 23);
    const types = Object.keys(POI_TYPES);
    const out = [{
      id: 'poi-landing', type: 'landing_site', name: POI_TYPES.landing_site.label + ' Alpha',
      tx: 0, ty: 0, radius: PAD_RADIUS + 1, future: POI_TYPES.landing_site.future, content: null,
    }];
    for (let i = 0; out.length < 9 && i < 400; i++) {
      const type = types[1 + ((out.length - 1) % (types.length - 1))];
      const a = r() * Math.PI * 2, d = 22 + r() * (this.radius - 32);
      const tx = Math.round(Math.cos(a) * d), ty = Math.round(Math.sin(a) * d);
      if (out.some((p) => Math.hypot(p.tx - tx, p.ty - ty) < 24)) continue;
      const hit = this.craterAt(tx, ty);
      if (hit && hit.crater.walled) continue;
      const name = POI_TYPES[type].label + ' ' + POI_NAMES[out.length % POI_NAMES.length];
      out.push({ id: 'poi-' + type + '-' + out.length, type, name, tx, ty, radius: 4, future: POI_TYPES[type].future, content: null });
    }
    return out;
  }

  poiNear(tx, ty, extra = 0) {
    return this.pois.find((p) => Math.hypot(p.tx - tx, p.ty - ty) <= p.radius + extra) ?? null;
  }

  // ---------- une case ----------

  tile(tx, ty) {
    const kind = this.kindAt(tx, ty);
    const variant = Math.floor(rand2(tx, ty, this.seed + 1) * 4);
    const wall = kind === 'space' || kind === 'cliff' || kind === 'ridge' || kind === 'rimWall';
    const k = kind === 'rimWall' ? 'rim' : kind;
    return { kind: k, wall, walk: !wall, variant, key: KEYS[k][variant] };
  }

  kindAt(tx, ty) {
    const d = Math.hypot(tx, ty);
    const edge = this.radius - 3 - fbm(tx / 9, ty / 9, this.seed + 5, 3) * 4;
    if (d > this.radius) return 'space';
    if (d > edge) return 'cliff';
    if (d <= PAD_RADIUS) return 'pad';
    if (this.poiNear(tx, ty, 1)) return 'regolith';

    const hit = this.craterAt(tx, ty);
    if (hit) {
      const { crater: c, d: dc } = hit;
      if (dc <= c.r * 0.78) return 'crater';
      if (!c.walled) return 'rim';
      const ang = Math.atan2(ty - c.y, tx - c.x);
      const gap = Math.abs(Math.atan2(Math.sin(ang - c.ramp), Math.cos(ang - c.ramp)));
      return gap < 0.55 ? 'rim' : 'rimWall';
    }

    if (d > PAD_RADIUS + 10 && fbm(tx / 16, ty / 16, this.seed + 3, 4) > 0.82) return 'ridge';
    if (fbm(tx / 34, ty / 34, this.seed + 9, 3) < 0.33) return 'mare';
    return 'regolith';
  }

  // ---------- objets posés (rochers) ----------

  propAt(tx, ty) {
    const t = this.tile(tx, ty);
    if (!t.walk || t.kind === 'pad' || this.poiNear(tx, ty, 2)) return null;
    const v = rand2(tx, ty, this.seed + 50);
    if (v < 0.006) return { kind: 'boulder', key: 'moon_boulder', solid: true, rot: rand2(tx, ty, this.seed + 51) * 6.28, scale: 1 };
    if (v < 0.04) return { kind: 'rock', key: 'moon_rock_' + (Math.floor(rand2(tx, ty, this.seed + 52) * 3)), solid: false, rot: rand2(tx, ty, this.seed + 53) * 6.28, scale: 0.8 + rand2(tx, ty, this.seed + 54) * 0.5 };
    return null;
  }

  spawnPoint() { return { tx: 0, ty: 0 }; }

  findWalkable(tx, ty, maxRadius = 40) {
    for (let r = 0; r <= maxRadius; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const t = this.tile(tx + dx, ty + dy);
        if (t.walk) return { tx: tx + dx, ty: ty + dy, tile: t };
      }
    }
    return { ...this.spawnPoint(), tile: this.tile(0, 0) };
  }
}

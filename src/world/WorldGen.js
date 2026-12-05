import { hash2, rand2, rng, fbm, hashString, patchPick } from './rng.js';
import { BIOMES, chooseBiome, districtName } from './biomes.js';
import { GROUND, ROAD, ROOFS, FLAT_ROOFS, BIG_GROUND } from './catalogue.js';

// GÉNÉRATEUR DU MONDE : fonctions pures (aucun Phaser), coordonnées en CASES globales (entiers, infinis).
//
// Le monde est une grille de rues légèrement irrégulière :
//   - une ligne de route verticale i a son axe en x ≈ i × SPACING (± 3 cases), largeur 3 (rue) ou 5 (avenue)
//   - idem pour les lignes horizontales j
//   - entre deux lignes : un PÂTÉ DE MAISONS (bloc i, j), rempli selon son biome
// Chaque case se calcule sans regarder ses voisines : n'importe quel morceau du monde peut être généré
// dans n'importe quel ordre, et tout se raccorde parfaitement.

export const TILE = 64;
export const CHUNK = 16;            // cases par côté de tronçon
export const SPACING = 20;          // distance moyenne entre deux routes parallèles

export default class WorldGen {
  constructor(seedText = 'GRAND-TRUAND') {
    this.seedText = String(seedText);
    this.seed = hashString(this.seedText);
    this.lines = new Map();
    this.blocks = new Map();
    this.segments = new Map();
  }

  // ---------- champs de bruit et biomes ----------

  fields(tx, ty) {
    const s = this.seed;
    const d = Math.hypot(tx, ty);
    return {
      water: fbm(tx / 150, ty / 150, s + 11) - 0.4 * Math.exp(-((d / 140) ** 2)),         // pas de lac au point de départ
      urban: Math.max(fbm(tx / 210, ty / 210, s + 22), 0.95 * Math.exp(-((d / 160) ** 2))), // le départ est en plein centre-ville
      heat: fbm(tx / 260, ty / 260, s + 33),
      weird: fbm(tx / 110, ty / 110, s + 44),
    };
  }

  // biome d'un point quelconque (en cases)
  biomeAt(tx, ty) {
    const di = Math.floor(this.cellOf(tx, 0) / 3), dj = Math.floor(this.cellOf(ty, 1) / 3);
    return chooseBiome(this.fields(tx, ty), hash2(di, dj, this.seed + 55));
  }

  // ---------- lignes de route ----------

  line(i, axis) {
    const key = axis * 1e9 + i;
    let l = this.lines.get(key);
    if (l) return l;
    const s = this.seed ^ (axis ? 0x9e3779b9 : 0x7f4a7c15);
    const avenue = hash2(i, 77, s) % 4 === 0;
    const half = avenue ? 2 : 1;
    const c = i * SPACING + Math.floor(rand2(i, 5, s) * 7) - 3;
    l = { i, c, half, avenue, lo: c - half, hi: c + half };
    if (this.lines.size > 4000) this.lines.clear();
    this.lines.set(key, l);
    return l;
  }

  // indice de la « cellule » (route i + bloc qui suit) contenant la coordonnée t
  cellOf(t, axis) {
    let i = Math.floor(t / SPACING);
    while (t < this.line(i, axis).lo) i--;
    while (t >= this.line(i + 1, axis).lo) i++;
    return i;
  }

  // Un tronçon de route existe-t-il ? axis 0 : route verticale i entre les lignes j et j+1.
  segment(axis, i, j) {
    const key = axis + ':' + i + ':' + j;
    let v = this.segments.get(key);
    if (v !== undefined) return v;
    const L = this.line(i, axis);
    const A = this.line(j, 1 - axis), B = this.line(j + 1, 1 - axis);
    const along = (A.c + B.c) / 2;
    const biome = axis === 0 ? this.biomeAt(L.c, along) : this.biomeAt(along, L.c);
    const r = rand2(i * 3 + axis, j, this.seed + 66);
    if (biome.water) v = L.avenue;                         // seules les avenues traversent l'eau (ponts)
    else if (biome.urban) v = L.avenue || r > 0.04;          // en ville presque tout est relié
    else v = L.avenue || r < biome.roadDensity;             // à la campagne : des chemins de temps en temps
    if (this.segments.size > 20000) this.segments.clear();
    this.segments.set(key, v);
    return v;
  }

  segBiome(axis, i, j) {
    const L = this.line(i, axis);
    const A = this.line(j, 1 - axis), B = this.line(j + 1, 1 - axis);
    const along = (A.c + B.c) / 2;
    return axis === 0 ? this.biomeAt(L.c, along) : this.biomeAt(along, L.c);
  }

  // ---------- une case ----------
  // Renvoie { key, scale, angle, tint, wall, walk, kind, biome } (+ road/segment infos)

  tile(tx, ty) {
    const i = this.cellOf(tx, 0), j = this.cellOf(ty, 1);
    const L = this.line(i, 0), T = this.line(j, 1);
    const onV = tx <= L.hi, onH = ty <= T.hi;
    if (onV && onH) return this.intersection(i, j, tx, ty);
    if (onV) {
      if (this.segment(0, i, j)) return this.roadTile(0, L, tx - L.c, ty, this.segBiome(0, i, j), tx, ty);
      return this.blockTile(this.block(i, j), tx, ty, true);
    }
    if (onH) {
      if (this.segment(1, j, i)) return this.roadTile(1, T, ty - T.c, tx, this.segBiome(1, j, i), tx, ty);
      return this.blockTile(this.block(i, j), tx, ty, true);
    }
    return this.blockTile(this.block(i, j), tx, ty, false);
  }

  intersection(i, j, tx, ty) {
    const v1 = this.segment(0, i, j), v0 = this.segment(0, i, j - 1);
    const h1 = this.segment(1, j, i), h0 = this.segment(1, j, i - 1);
    if (!(v1 || v0 || h1 || h0)) return this.blockTile(this.block(i, j), tx, ty, true);
    const biome = this.biomeAt(tx, ty);
    const surf = this.surface(biome);
    if (surf.markings) {
      // passage piéton : bandes blanches juste avant le carrefour (dessinées par roadTile) ; ici : centre uni
      return { key: rand2(tx, ty, this.seed) < 0.5 ? ROAD.plain : ROAD.plainAlt, walk: true, kind: 'road', biome, intersection: true };
    }
    return { ...this.groundPick(surf.keys, tx, ty), walk: true, kind: 'road', biome };
  }

  surface(biome) {
    if (biome.road === 'dirt') return { keys: GROUND.dirtRoad, markings: false };
    if (biome.road === 'sand') return { keys: GROUND.sandRoad, markings: false };
    if (biome.road === 'race') return { keys: GROUND.raceAsphalt, markings: false };
    return { keys: GROUND.asphalt, markings: true };
  }

  // o : position dans la largeur (-half..+half), u : position le long de la route
  roadTile(axis, L, o, u, biome, tx, ty) {
    const surf = this.surface(biome);
    const base = { walk: true, kind: 'road', biome, axis, lane: o, half: L.half };
    if (!surf.markings) return { ...base, ...this.groundPick(surf.keys, tx, ty) };
    let key;
    if (o === -L.half) key = axis === 0 ? ROAD.edgeLeft : ROAD.edgeTop;
    else if (o === L.half) key = axis === 0 ? ROAD.edgeRight : ROAD.edgeBottom;
    else if (o === 0) {
      if (L.avenue) key = axis === 0 ? ROAD.yellowV : ROAD.yellowH;                    // ligne jaune continue
      else key = (u & 1) ? (axis === 0 ? ROAD.yellowV : ROAD.yellowH) : ROAD.plain;    // pointillés
    } else key = (u % 3 === 0) ? (axis === 0 ? ROAD.whiteV : ROAD.whiteH) : ROAD.plain; // voies de l'avenue
    return { ...base, key, bridge: !!biome.water };
  }

  groundPick(keys, tx, ty, salt = 0) {
    const key = patchPick(keys, tx, ty, this.seed + 999 + salt);
    return { key, scale: BIG_GROUND.has(key) ? 0.5 : 1 };
  }

  blockTile(b, tx, ty, filler) {
    // zones peintes, de la dernière à la première
    if (!filler) {
      for (let k = b.fills.length - 1; k >= 0; k--) {
        const f = b.fills[k];
        if (tx < f.x0 || tx > f.x1 || ty < f.y0 || ty > f.y1) continue;
        if (f.roof) return { key: roofKey(f, tx, ty, this.seed), wall: true, kind: 'building', biome: b.biome, building: f };
        if (f.mask && !f.mask(tx, ty)) continue;
        return { ...this.groundPick(f.keys, tx, ty, k), tint: f.tint, wall: !!f.wall, walk: !f.wall, kind: f.kind ?? 'ground', biome: b.biome };
      }
    }
    const g = b.biome.ground(this, tx, ty, b);
    return { ...g, tint: g.tint ?? (b.biome.tintGround ? b.tint : undefined), walk: !g.wall, kind: g.kind ?? 'ground', biome: b.biome };
  }

  // ---------- un bloc ----------

  block(i, j) {
    const key = i + ',' + j;
    let b = this.blocks.get(key);
    if (b) return b;
    const L0 = this.line(i, 0), L1 = this.line(i + 1, 0), T0 = this.line(j, 1), T1 = this.line(j + 1, 1);
    const x0 = L0.hi + 1, x1 = L1.lo - 1, y0 = T0.hi + 1, y1 = T1.lo - 1;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const di = Math.floor(i / 3), dj = Math.floor(j / 3);
    const biome = chooseBiome(this.fields(cx, cy), hash2(di, dj, this.seed + 55));
    const R = rng(hash2(i, j, this.seed + 101));
    const dR = rng(hash2(di, dj, this.seed + 202));
    b = {
      i, j, biome, x0, y0, x1, y1, R,
      district: { id: di + ',' + dj, name: districtName(dR, biome) },
      tint: biome.palette ? (dR() < biome.exoticChance ? dR.pick(biome.palette) : undefined) : undefined,
      roads: { left: this.segment(0, i, j), right: this.segment(0, i + 1, j), top: this.segment(1, j, i), bottom: this.segment(1, j + 1, i) },
      lanes: { left: L0.hi, right: L1.lo, top: T0.hi, bottom: T1.lo },
      fills: [], props: [], decals: [], spawns: [], lamps: [],
    };
    const ring = biome.sidewalk ? 1 : 0;
    b.inner = { x0: x0 + ring, y0: y0 + ring, x1: x1 - ring, y1: y1 - ring };
    const api = new BlockBuilder(this, b);
    if (ring) api.sidewalkRing();
    biome.populate(api, R, b);
    if (biome.urban) api.curbParking();
    if (this.blocks.size > 600) this.blocks.clear();
    this.blocks.set(key, b);
    return b;
  }

  // blocs qui touchent un rectangle de cases
  blocksIn(tx0, ty0, tx1, ty1) {
    const out = [];
    const i0 = this.cellOf(tx0, 0) - 1, i1 = this.cellOf(tx1, 0);
    const j0 = this.cellOf(ty0, 1) - 1, j1 = this.cellOf(ty1, 1);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) out.push(this.block(i, j));
    return out;
  }

  // une case où l'on peut marcher (route ou trottoir de préférence), en spirale autour de (tx, ty)
  findSafeTile(tx, ty, prefer = ['sidewalk', 'road']) {
    for (let r = 0; r < 40; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const t = this.tile(tx + dx, ty + dy);
        if (t.walk && !t.wall && prefer.includes(t.kind)) return { tx: tx + dx, ty: ty + dy, tile: t };
      }
    }
    return { tx, ty, tile: this.tile(tx, ty) };
  }
}

// case de toit (9 tranches ou toit uni)
function roofKey(f, tx, ty, seed) {
  const set = ROOFS[f.roof];
  if (!set) {
    const flat = FLAT_ROOFS[f.roof] ?? FLAT_ROOFS.brown;
    return flat[Math.floor(rand2(tx, ty, seed + 7) * flat.length)];
  }
  const col = tx === f.x0 ? 0 : tx === f.x1 ? 2 : 1;
  const row = ty === f.y0 ? 0 : ty === f.y1 ? 2 : 1;
  return set[row * 3 + col];
}

// ---------- outils pour remplir un bloc (utilisés par biomes.js) ----------

export class BlockBuilder {
  constructor(gen, b) {
    this.gen = gen;
    this.b = b;
    this.n = 0;
  }

  get R() { return this.b.R; }

  fill(x0, y0, x1, y1, keys, opts = {}) {
    const f = { x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(x1), y1: Math.round(y1), keys, ...opts };
    this.b.fills.push(f);
    return f;
  }

  // bâtiment : toit + mur + ombre + objets sur le toit
  building(x0, y0, x1, y1, roof, opts = {}) {
    if (x1 - x0 < 1 || y1 - y0 < 1) return null;
    const f = this.fill(x0, y0, x1, y1, null, { roof, wall: true, kind: 'building', ...opts });
    const R = this.R;
    const props = opts.roofProps ?? R.int(0, 3);
    for (let k = 0; k < props; k++) {
      const key = R.pick(opts.roofPropKeys ?? ['tile_131', 'tile_133', 'tile_342', 'tile_367', 'tile_368', 'tile_243', 'tile_214', 'tile_215', 'tile_159', 'tile_160', 'tile_316', 'tile_317']);
      this.decal(R.range(x0 + 1, x1), R.range(y0 + 1, y1), key, { scale: R.range(0.55, 0.9), rot: R.int(0, 3) * Math.PI / 2, layer: 'roof' });
    }
    return f;
  }

  // décor : image dans le monde (solide ou non)
  prop(x, y, key, opts = {}) {
    this.b.props.push({ x, y, key, id: this.b.i + ',' + this.b.j + '#' + this.n++, ...opts });
  }

  // décalque : peint une fois pour toutes dans le sol du tronçon
  decal(x, y, key, opts = {}) {
    this.b.decals.push({ x, y, key, ...opts });
  }

  spawn(type, x, y, opts = {}) {
    this.b.spawns.push({ type, x, y, id: 'e' + this.b.i + ',' + this.b.j + '#' + this.n++, ...opts });
  }

  lamp(x, y) {
    this.b.lamps.push({ x, y });
    this.decal(x, y, 'tile_132', { scale: 0.45 });
  }

  // trottoir tout autour du bloc, avec lampadaires réguliers côté route
  sidewalkRing() {
    const { x0, y0, x1, y1, roads } = this.b;
    this.fill(x0, y0, x1, y1, this.b.biome.sidewalkKeys ?? GROUND.sidewalk, { kind: 'sidewalk' });
    const step = 6;
    if (roads.top) for (let x = x0 + 2; x < x1; x += step) this.lamp(x + 0.5, y0 + 0.3);
    if (roads.bottom) for (let x = x0 + 4; x < x1; x += step) this.lamp(x + 0.5, y1 + 0.7);
    if (roads.left) for (let y = y0 + 4; y < y1; y += step) this.lamp(x0 + 0.3, y + 0.5);
    if (roads.right) for (let y = y0 + 2; y < y1; y += step) this.lamp(x1 + 0.7, y + 0.5);
  }

  // voitures garées le long du trottoir, dans la voie de droite, orientées comme la route
  curbParking() {
    const { roads, lanes, x0, x1, y0, y1, biome } = this.b;
    const R = this.R;
    const along = (from, to, place) => {
      for (let t = from + 2; t < to - 1; t += R.int(3, 6)) if (R.chance(biome.parking ?? 0.35)) place(t + 0.5);
    };
    const car = (x, y, rot) => {
      if (R.chance(0.45)) this.spawn(R.chance(biome.policeRate ?? 0.08) ? 'PoliceCar' : 'Car', x, y, { rot, skin: R.chance(0.5) ? 'random' : null });
      else this.prop(x, y, R.pick(R.chance(0.6) ? ['car_black_small_1', 'car_blue_small_2', 'car_green_small_3', 'car_red_small_4', 'car_yellow_small_5', 'car_red_small_1', 'car_blue_small_5'] : ['car_black_1', 'car_blue_3', 'car_green_2', 'car_red_5', 'car_yellow_4']),
        { rot, solid: true, scale: 0.62, depth: 9 });
    };
    // circulation à droite : la voie collée au bloc roule dans le sens qui garde le bloc à droite
    if (roads.left) along(y0, y1, (y) => car(lanes.left + 0.5, y, -Math.PI / 2));
    if (roads.right) along(y0, y1, (y) => car(lanes.right + 0.5, y, Math.PI / 2));
    if (roads.top) along(x0, x1, (x) => car(x, lanes.top + 0.5, 0));
    if (roads.bottom) along(x0, x1, (x) => car(x, lanes.bottom + 0.5, Math.PI));
  }

  // découpe un rectangle en lots séparés par des ruelles (arbre BSP)
  lots(rect, minSize = 5, alley = 1, maxDepth = 3) {
    const R = this.R;
    const out = [];
    const split = (r, depth) => {
      const w = r.x1 - r.x0 + 1, h = r.y1 - r.y0 + 1;
      const canV = w >= minSize * 2 + alley, canH = h >= minSize * 2 + alley;
      if (depth >= maxDepth || (!canV && !canH) || (depth > 0 && R.chance(0.2))) { out.push(r); return; }
      const vertical = canV && (!canH || w > h || (w === h && R.chance(0.5)));
      if (vertical) {
        const cut = R.int(r.x0 + minSize, r.x1 - minSize - alley + 1);
        if (alley) this.alleys.push({ x0: cut, y0: r.y0, x1: cut + alley - 1, y1: r.y1 });
        split({ ...r, x1: cut - 1 }, depth + 1);
        split({ ...r, x0: cut + alley }, depth + 1);
      } else {
        const cut = R.int(r.y0 + minSize, r.y1 - minSize - alley + 1);
        if (alley) this.alleys.push({ x0: r.x0, y0: cut, x1: r.x1, y1: cut + alley - 1 });
        split({ ...r, y1: cut - 1 }, depth + 1);
        split({ ...r, y0: cut + alley }, depth + 1);
      }
    };
    this.alleys = [];
    split(rect, 0);
    return out;
  }

  // éparpille des objets dans un rectangle (positions en cases, flottantes)
  scatter(rect, count, fn, margin = 0.6) {
    const R = this.R;
    for (let k = 0; k < count; k++) fn(R.range(rect.x0 + margin, rect.x1 + 1 - margin), R.range(rect.y0 + margin, rect.y1 + 1 - margin), k);
  }
}

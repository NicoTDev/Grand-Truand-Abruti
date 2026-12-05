import { rand2, fbm, patchPick } from './rng.js';
import { GROUND, DECOR, PARKED, SKINS, GUN_SKINS, BIG_GROUND } from './catalogue.js';

// LES BIOMES : chaque pâté de maisons (bloc) en a un, choisi par des champs de bruit (eau, urbanité,
// chaleur, étrangeté). Un biome dit : quel sol, quelles routes, et comment remplir le bloc (populate).
//
// populate(api, R, b) reçoit :
//   api : outils de BlockBuilder (fill, building, prop, decal, spawn, lamp, lots, scatter)
//   R   : hasard déterministe du bloc (R(), R.int, R.pick, R.chance, R.range)
//   b   : le bloc (b.inner = rectangle intérieur, b.x0..b.y1 = bloc entier, b.tint = teinte exotique)
//
// Positions en CASES globales (x + 0.5 = centre de la case). Types d'entités pour spawn :
//   Car, PoliceCar, Pedestrian, Cop, Cash, HealthPack, GunPickup, MissionGiver, PaintShop

const PI = Math.PI;
const pick = (keys, tx, ty, salt) => {
  const key = patchPick(keys, tx, ty, salt);
  return { key, scale: BIG_GROUND.has(key) ? 0.5 : 1 };
};
const shrink = (r, n) => ({ x0: r.x0 + n, y0: r.y0 + n, x1: r.x1 - n, y1: r.y1 - n });
const w = (r) => r.x1 - r.x0 + 1;
const h = (r) => r.y1 - r.y0 + 1;
const cx = (r) => (r.x0 + r.x1 + 1) / 2;
const cy = (r) => (r.y0 + r.y1 + 1) / 2;

// ---------- petits assemblages réutilisables ----------

function people(api, rect, n, skins) {
  api.scatter(rect, n, (x, y) => api.spawn('Pedestrian', x, y, { skin: api.R.pick(skins) }));
}

function tree(api, x, y, tint, big) {
  const R = api.R;
  const key = big ?? R.chance(0.5) ? R.pick(['tree_large', 'tank_treelarge']) : R.pick(['tree_small', 'tank_treesmall']);
  const scale = key === 'tree_large' ? R.range(0.45, 0.7) : key === 'tree_small' ? R.range(0.5, 0.75) : R.range(0.75, 1);
  api.prop(x, y, key, { scale, rot: R.range(0, 2 * PI), depth: 25, solid: [26, 26], tint });
}

function bushes(api, rect, n, tint) {
  api.scatter(rect, n, (x, y) => api.decal(x, y, api.R.pick(DECOR.bushes), { scale: api.R.range(0.5, 0.9), rot: api.R.range(0, 2 * PI), tint }));
}

function rocks(api, rect, n, tint) {
  const R = api.R;
  api.scatter(rect, n, (x, y) => {
    if (R.chance(0.5)) api.prop(x, y, R.pick(DECOR.rocks), { scale: R.range(0.4, 0.8), rot: R.range(0, 2 * PI), depth: 9, solid: true, tint });
    else api.decal(x, y, R.pick(DECOR.smallRocks), { scale: R.range(0.5, 0.9), rot: R.range(0, 2 * PI), tint });
  });
}

function barrels(api, x, y, count) {
  const R = api.R;
  for (let k = 0; k < count; k++) {
    const a = R.range(0, 2 * PI), d = R.range(0, 0.6);
    const key = R.chance(0.7) ? R.pick(DECOR.barrels) : R.pick(DECOR.smallBarrels);
    api.prop(x + Math.cos(a) * d, y + Math.sin(a) * d, key, { scale: R.range(0.55, 0.75), rot: R.range(0, 2 * PI), depth: 9, solid: true });
  }
}

function crates(api, x, y, count) {
  const R = api.R;
  for (let k = 0; k < count; k++) {
    api.prop(x + (k % 2) * 0.7, y + Math.floor(k / 2) * 0.7, R.pick(DECOR.crates), { scale: R.range(0.65, 0.85), rot: R.int(0, 3) * PI / 2 + R.range(-0.15, 0.15), depth: 9, solid: true });
  }
}

function pool(api, rect) {
  api.fill(rect.x0, rect.y0, rect.x1, rect.y1, ['tile_07'], { kind: 'sidewalk' });
  api.fill(rect.x0 + 1, rect.y0 + 1, rect.x1 - 1, rect.y1 - 1, ['tile_19', 'tile_20'], { wall: true, kind: 'water' });
}

function pond(api, rect, tint, keys = GROUND.water) {
  const ex = cx(rect), ey = cy(rect), rx = w(rect) / 2, ry = h(rect) / 2;
  api.fill(rect.x0, rect.y0, rect.x1, rect.y1, keys, {
    wall: true, kind: 'water', tint,
    mask: (tx, ty) => ((tx + 0.5 - ex) / rx) ** 2 + ((ty + 0.5 - ey) / ry) ** 2 <= 1,
  });
}

function parkingLot(api, r, opts = {}) {
  const R = api.R;
  api.fill(r.x0, r.y0, r.x1, r.y1, GROUND.asphalt, { kind: 'road' });
  // places marquées en haut et en bas du parking, allée au milieu
  for (let x = r.x0; x <= r.x1; x++) {
    api.decal(x + 0.5, r.y0 + 0.5, 'tile_35', { alpha: 0.9 });
    if (h(r) >= 4) api.decal(x + 0.5, r.y1 + 0.5, 'tile_35', { alpha: 0.9 });
    if (R.chance(opts.fill ?? 0.5)) {
      const top = R.chance(0.5) || h(r) < 4;
      const y = top ? r.y0 + 0.5 : r.y1 + 0.5;
      const rot = top ? -PI / 2 : PI / 2;
      if (R.chance(opts.drivable ?? 0.3)) api.spawn(opts.police ? 'PoliceCar' : 'Car', x + 0.5, y, { rot, skin: opts.police ? null : 'random' });
      else api.prop(x + 0.5, y, R.pick(R.chance(0.5) ? PARKED.small : PARKED.big), { rot, scale: 0.5, solid: true, depth: 9 });
    }
  }
  if (opts.paintShop) {
    const x = Math.round(cx(r)), y = Math.round(cy(r));
    api.fill(x - 1, y, x + 1, y, ['paint_shop'], { kind: 'paint' });
    api.spawn('PaintShop', x + 0.5, y + 0.5);
  }
}

function plaza(api, r, tint) {
  const R = api.R;
  api.fill(r.x0, r.y0, r.x1, r.y1, R.pick([GROUND.terracotta, GROUND.bricks, GROUND.concrete]), { kind: 'plaza' });
  // arbres en quinconce
  for (let x = r.x0 + 1; x < r.x1; x += 3) for (let y = r.y0 + 1; y < r.y1; y += 3) if (R.chance(0.6)) tree(api, x + 0.5, y + 0.5, tint, false);
  // terrasse de café : tables + chaises
  if (R.chance(0.6)) {
    const tx = R.range(r.x0 + 1, r.x1 - 1), ty = R.range(r.y0 + 1, r.y1 - 1);
    for (let k = 0; k < 4; k++) {
      const x = tx + (k % 2) * 1.2, y = ty + Math.floor(k / 2) * 1.2;
      api.decal(x, y, R.pick(['tile_479', 'tile_506']), { scale: 0.5 });
      api.decal(x - 0.35, y, R.pick(['tile_450', 'tile_451', 'tile_529', 'tile_530']), { scale: 0.4, rot: -PI / 2 });
    }
  }
  // marché : tentes
  if (R.chance(0.4)) api.scatter(r, R.int(1, 3), (x, y) => api.prop(x, y, R.pick(DECOR.tents), { scale: 0.45, rot: R.int(0, 3) * PI / 2, depth: 9, solid: true }), 1.2);
  if (R.chance(0.3)) api.spawn('Cash', R.range(r.x0 + 1, r.x1), R.range(r.y0 + 1, r.y1));
  people(api, r, R.int(1, 3), SKINS.city);
}

function alleyClutter(api, alleys) {
  const R = api.R;
  for (const a of alleys) {
    api.fill(a.x0, a.y0, a.x1, a.y1, ['tile_93', 'tile_86', 'tile_10'], { kind: 'alley' });
    const n = Math.floor((w(a) * h(a)) / 8);
    api.scatter(a, n, (x, y) => {
      const roll = R();
      if (roll < 0.3) barrels(api, x, y, R.int(1, 2));
      else if (roll < 0.5) crates(api, x, y, R.int(1, 2));
      else if (roll < 0.75) api.decal(x, y, R.pick(DECOR.debris), { scale: R.range(0.5, 0.8), rot: R.range(0, 2 * PI) });
      else if (roll < 0.85) api.decal(x, y, 'oil', { scale: R.range(0.3, 0.5), alpha: 0.8 });
      else if (roll < 0.92) api.spawn('Cash', x, y);
      else api.spawn('Pedestrian', x, y, { skin: R.pick(SKINS.gangsters) });
    }, 0.4);
  }
}

// ---------- LES BIOMES ----------

export const BIOMES = {
  downtown: {
    id: 'downtown', label: 'Centre-ville', color: '#ffd23f', urban: true, sidewalk: true, road: 'asphalt', parking: 0.4, policeRate: 0.12,
    ground: (g, tx, ty) => pick(GROUND.sidewalk, tx, ty, g.seed + 1),
    populate(api, R, b) {
      const lots = api.lots(b.inner, 4, 1, 3);
      alleyClutter(api, api.alleys);
      let police = false, special = false;
      for (const r of lots) {
        const roll = R();
        if (!police && roll < 0.08 && w(r) >= 6 && h(r) >= 6) {                     // commissariat
          police = true;
          const mid = r.y0 + Math.floor(h(r) / 2);
          api.building(r.x0, r.y0, r.x1, mid - 1, R.pick(['green', 'greenAlt']), { roofProps: 3 });
          parkingLot(api, { ...r, y0: mid }, { police: true, fill: 0.7, drivable: 0.8 });
          api.spawn('Cop', cx(r), mid + 0.5);
          api.spawn('Cop', cx(r) + 1.5, mid + 0.5);
        } else if (roll < 0.68) {
          api.building(r.x0, r.y0, r.x1, r.y1, R.pick(['orange', 'orangeAlt', 'green', 'greenAlt', 'brown', 'brick', 'concrete', 'pale', 'terracotta']));
        } else if (roll < 0.82) {
          parkingLot(api, r, { paintShop: !special && R.chance(0.35), fill: 0.6 });
          special = true;
        } else plaza(api, r, b.tint);
      }
      if (R.chance(0.12)) api.spawn('MissionGiver', b.x0 + 0.5, b.y0 + 0.5);
      people(api, { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y0 }, R.int(1, 3), [...SKINS.city, ...SKINS.old]);
      people(api, { x0: b.x0, y0: b.y1, x1: b.x1, y1: b.y1 }, R.int(0, 2), SKINS.city);
      if (R.chance(0.25)) api.spawn('HealthPack', b.x1 + 0.5, b.y1 + 0.5);
    },
  },

  suburbs: {
    id: 'suburbs', label: 'Banlieue', color: '#9be564', urban: true, sidewalk: true, road: 'asphalt', parking: 0.3, policeRate: 0.04,
    palette: [0xffb070, 0xb8a0ff, 0x80ffd0], exoticChance: 0.15,
    ground: (g, tx, ty, b) => ({ ...pick(GROUND.grass, tx, ty, g.seed + 2), tint: b?.tint }),
    populate(api, R, b) {
      const I = b.inner;
      api.fill(I.x0, I.y0, I.x1, I.y1, GROUND.grass, { kind: 'garden', tint: b.tint });
      const plots = api.lots(I, 5, 0, 2);
      for (const r of plots) {
        const hw = Math.min(w(r) - 2, R.int(3, 5)), hh = Math.min(h(r) - 2, R.int(3, 4));
        const hx = R.int(r.x0 + 1, Math.max(r.x0 + 1, r.x1 - hw)), hy = r.y0 + 1;
        api.building(hx, hy, hx + hw - 1, hy + hh - 1, R.pick(['orange', 'green', 'brown', 'terracotta', 'orangeAlt']), { roofProps: R.int(0, 1) });
        // allée de garage vers le bas du terrain, avec une petite voiture
        const dx = hx + Math.floor(hw / 2);
        if (hy + hh <= r.y1) {
          api.fill(dx, hy + hh, dx + 1, r.y1, GROUND.concrete, { kind: 'driveway' });
          if (R.chance(0.6)) {
            if (R.chance(0.4)) api.spawn('Car', dx + 1, r.y1 + 0.2, { rot: PI / 2, skin: 'random' });
            else api.prop(dx + 1, r.y1 + 0.2, R.pick(PARKED.small), { rot: PI / 2, scale: 0.75, solid: true, depth: 9 });
          }
        }
        // jardin : buissons, arbre, parfois une piscine
        bushes(api, r, R.int(2, 5), b.tint);
        if (R.chance(0.6)) tree(api, R.range(r.x0 + 0.5, r.x1 + 0.5), R.range(r.y0 + 0.5, r.y1 + 0.5), b.tint);
        if (R.chance(0.2) && w(r) >= 7 && h(r) >= 7) pool(api, { x0: r.x1 - 3, y0: r.y1 - 3, x1: r.x1, y1: r.y1 - 1 });
        if (R.chance(0.15)) api.spawn('HealthPack', R.range(r.x0 + 1, r.x1), R.range(r.y0 + 1, r.y1));
      }
      people(api, { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y0 }, R.int(0, 2), [...SKINS.city, ...SKINS.old, ...SKINS.hikers]);
    },
  },

  industrial: {
    id: 'industrial', label: 'Zone industrielle', color: '#ff9f1c', urban: true, sidewalk: true, road: 'asphalt', parking: 0.25, policeRate: 0.03,
    sidewalkKeys: GROUND.concrete,
    ground: (g, tx, ty) => pick(GROUND.concrete, tx, ty, g.seed + 3),
    populate(api, R, b) {
      const I = b.inner;
      api.fill(I.x0, I.y0, I.x1, I.y1, [...GROUND.concrete, ...GROUND.dirt], { kind: 'yard' });
      const lots = api.lots(I, 6, 1, 2);
      alleyClutter(api, api.alleys);
      for (const r of lots) {
        if (R.chance(0.55)) {
          api.building(r.x0, r.y0, r.x1, r.y1, R.pick(['concrete', 'brown', 'pale', 'brick']),
            { roofProps: R.int(2, 5), roofPropKeys: ['tile_131', 'tile_342', 'tile_367', 'tile_368', 'tile_243', 'tile_369', 'tile_316'] });
          continue;
        }
        // cour : caisses, fûts, citernes, camions, flaques d'huile, ouvriers
        api.scatter(r, R.int(2, 5), (x, y) => (R.chance(0.5) ? crates(api, x, y, R.int(1, 4)) : barrels(api, x, y, R.int(2, 4))), 1);
        if (R.chance(0.5)) api.prop(cx(r), cy(r), 'tile_131', { scale: 2.2, depth: 9, solid: true });   // citerne
        api.scatter(r, R.int(1, 3), (x, y) => api.decal(x, y, R.chance(0.5) ? 'oil' : R.pick(DECOR.skids), { scale: R.range(0.3, 0.6), rot: R.range(0, 2 * PI), alpha: 0.7 }));
        if (R.chance(0.6)) api.prop(r.x0 + 1.5, r.y1, R.pick(PARKED.big), { rot: R.pick([0, PI]), scale: 0.75, solid: true, depth: 9 });
        if (R.chance(0.25)) api.spawn('GunPickup', cx(r), cy(r) + 1, { skin: R.pick(GUN_SKINS) });
        people(api, r, R.int(0, 2), SKINS.workers);
      }
    },
  },

  forest: {
    id: 'forest', label: 'Forêt', color: '#2ec4b6', urban: false, sidewalk: false, road: 'dirt', roadDensity: 0.3,
    palette: [0xc8a0ff, 0x80ffd0, 0xffa060, 0xff90c0, 0x90b0ff], exoticChance: 0.3, tintGround: true,
    ground(g, tx, ty, b) {
      const n = fbm(tx / 9, ty / 9, g.seed + 4, 2);
      return n > 0.72 ? pick(GROUND.dirtBig, tx, ty, g.seed + 5) : pick(GROUND.grassBig, tx, ty, g.seed + 6);
    },
    populate(api, R, b) {
      const all = { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 };
      // sentier de terre qui traverse le bloc
      const px = Math.round(cx(all)) + R.int(-3, 3);
      api.fill(px, b.y0, px, b.y1, GROUND.dirt, { kind: 'path', tint: b.tint });
      if (R.chance(0.5)) { const py = Math.round(cy(all)) + R.int(-3, 3); api.fill(b.x0, py, b.x1, py, GROUND.dirt, { kind: 'path', tint: b.tint }); }
      if (R.chance(0.35)) {
        const pw = R.int(4, 7), ph = R.int(3, 6);
        const ox = R.int(b.x0 + 1, b.x1 - pw - 1), oy = R.int(b.y0 + 1, b.y1 - ph - 1);
        const p = { x0: ox, y0: oy, x1: ox + pw, y1: oy + ph };
        pond(api, p, b.tint);
        rocks(api, shrink(p, -1), R.int(2, 4));
      }
      const camp = R.chance(0.3);
      api.scatter(all, R.int(14, 24), (x, y) => {
        if (Math.abs(x - px - 0.5) < 1.2) return;   // pas d'arbre sur le sentier
        tree(api, x, y, b.tint);
      }, 0.8);
      bushes(api, all, R.int(8, 16), b.tint);
      rocks(api, all, R.int(2, 6));
      if (camp) {
        const x = R.range(b.x0 + 3, b.x1 - 3), y = R.range(b.y0 + 3, b.y1 - 3);
        api.prop(x - 1.2, y, R.pick(DECOR.tents), { scale: 0.5, rot: R.range(-0.5, 0.5), depth: 9, solid: true });
        api.prop(x + 1.2, y - 0.4, R.pick(DECOR.tents), { scale: 0.45, rot: R.range(-0.5, 0.5), depth: 9, solid: true });
        api.prop(x, y + 0.6, 'flare_01', { scale: 0.45, blend: 'ADD', depth: 55, tint: 0xff8a30, flicker: true });   // feu de camp
        crates(api, x + 0.8, y + 1.2, 1);
        people(api, { x0: x - 2, y0: y - 2, x1: x + 2, y1: y + 2 }, R.int(1, 2), SKINS.hikers);
      }
      if (R.chance(0.3)) api.spawn('Cash', R.range(b.x0 + 1, b.x1), R.range(b.y0 + 1, b.y1));
      if (R.chance(0.2)) api.spawn('HealthPack', R.range(b.x0 + 1, b.x1), R.range(b.y0 + 1, b.y1));
    },
  },

  beach: {
    id: 'beach', label: 'Plage', color: '#ffe5a0', urban: false, sidewalk: false, road: 'sand', roadDensity: 0.5,
    ground: (g, tx, ty) => pick(GROUND.sandBig, tx, ty, g.seed + 7),
    populate(api, R, b) {
      const all = { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 };
      // promenade en planches
      const vertical = R.chance(0.5);
      if (vertical) { const x = R.int(b.x0 + 1, b.x1 - 2); api.fill(x, b.y0, x + 1, b.y1, GROUND.boardwalk, { kind: 'boardwalk' }); }
      else { const y = R.int(b.y0 + 1, b.y1 - 2); api.fill(b.x0, y, b.x1, y + 1, GROUND.boardwalk, { kind: 'boardwalk' }); }
      // parasols (au-dessus des gens), serviettes, baigneurs
      api.scatter(all, R.int(5, 10), (x, y) => {
        api.decal(x + 0.4, y + 0.5, R.pick(DECOR.mats), { scale: 0.45, tint: R.pick([0xff6b6b, 0x4ecdc4, 0xffe66d, 0xffffff, 0xa29bfe]), rot: R.range(-0.3, 0.3) });
        api.prop(x, y, R.pick(DECOR.tents), { scale: R.range(0.35, 0.45), rot: R.range(0, 2 * PI), depth: 25 });
      }, 1);
      people(api, all, R.int(2, 5), SKINS.beach);
      api.scatter(all, R.int(1, 3), (x, y) => tree(api, x, y, 0xa0ffa0, false), 1);
      rocks(api, all, R.int(0, 3));
      if (R.chance(0.35)) api.spawn('Cash', R.range(b.x0 + 1, b.x1), R.range(b.y0 + 1, b.y1));
      if (R.chance(0.25)) api.prop(R.range(b.x0 + 2, b.x1 - 2), R.range(b.y0 + 2, b.y1 - 2), R.pick(PARKED.bikes), { scale: 0.6, rot: R.range(0, 2 * PI), solid: true, depth: 9 });
    },
  },

  desert: {
    id: 'desert', label: 'Désert', color: '#f4a259', urban: false, sidewalk: false, road: 'sand', roadDensity: 0.25,
    ground(g, tx, ty) {
      const n = fbm(tx / 12, ty / 12, g.seed + 8, 3);
      return n > 0.55 ? pick(GROUND.dirtBig, tx, ty, g.seed + 9) : pick(GROUND.sandBig, tx, ty, g.seed + 10);
    },
    populate(api, R, b) {
      const all = { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 };
      rocks(api, all, R.int(5, 12), 0xf0d0a0);
      api.scatter(all, R.int(3, 8), (x, y) => api.decal(x, y, R.pick([...DECOR.bones, ...DECOR.debris]), { scale: R.range(0.5, 0.9), rot: R.range(0, 2 * PI) }));
      api.scatter(all, R.int(1, 3), (x, y) => api.decal(x, y, R.pick(DECOR.tracks), { scale: R.range(0.6, 1), rot: R.range(0, 2 * PI), alpha: 0.5 }));
      api.scatter(all, R.int(2, 5), (x, y) => api.decal(x, y, R.pick(DECOR.bushes), { scale: R.range(0.4, 0.6), tint: 0xc8b070 }));
      // épave calcinée et fûts abandonnés
      if (R.chance(0.6)) {
        const x = R.range(b.x0 + 2, b.x1 - 2), y = R.range(b.y0 + 2, b.y1 - 2);
        api.decal(x, y, 'oil', { scale: 0.9, alpha: 0.7 });
        api.prop(x, y, R.pick(PARKED.big), { rot: R.range(0, 2 * PI), scale: 0.75, solid: true, depth: 9, tint: 0x5a4636 });
        barrels(api, x + 1.5, y + 1, R.int(1, 3));
      }
      if (R.chance(0.35)) api.spawn('GunPickup', R.range(b.x0 + 1, b.x1), R.range(b.y0 + 1, b.y1), { skin: R.pick(GUN_SKINS) });
      if (R.chance(0.3)) api.spawn('Cash', R.range(b.x0 + 1, b.x1), R.range(b.y0 + 1, b.y1));
      people(api, all, R.int(0, 2), [...SKINS.hikers, ...SKINS.gangsters]);
    },
  },

  race: {
    id: 'race', label: 'Circuit', color: '#ff4f79', urban: true, sidewalk: true, road: 'race', parking: 0.2, policeRate: 0,
    ground: (g, tx, ty) => pick(GROUND.raceAsphalt, tx, ty, g.seed + 11),
    populate(api, R, b) {
      const I = b.inner;
      api.fill(I.x0, I.y0, I.x1, I.y1, GROUND.raceAsphalt, { kind: 'paddock' });
      // tribune + auvent sur un côté
      const ty = I.y0 + 1.7;
      for (let x = I.x0 + 3.5; x < I.x1 - 3; x += 7.2) {
        api.prop(x, ty, R.pick(DECOR.tribunes), { scale: 1, depth: 9, solid: true });
        api.prop(x, ty - 1, R.pick(DECOR.overhangs), { scale: 1, depth: 25 });
      }
      // grille de départ, damiers et flèches au sol
      api.scatter({ ...I, y0: I.y0 + 4 }, R.int(4, 8), (x, y) => api.decal(x, y, R.pick(DECOR.raceGround), { scale: 0.5, rot: R.int(0, 3) * PI / 2 }), 1);
      api.scatter({ ...I, y0: I.y0 + 4 }, R.int(2, 4), (x, y) => api.decal(x, y, R.pick(DECOR.skids), { scale: R.range(0.5, 1), rot: R.range(0, 2 * PI), alpha: 0.6 }), 1);
      // piles de pneus et barrières le long du bas
      for (let x = I.x0 + 1; x < I.x1; x += R.int(2, 4)) api.prop(x, I.y1 + 0.3, R.pick(DECOR.tires), { scale: 0.55, depth: 9, solid: true });
      api.prop(cx(I), I.y1 - 1, R.pick(DECOR.raceBarriers), { scale: 0.6, depth: 9, solid: true });
      api.scatter({ ...I, y0: I.y0 + 5, y1: I.y1 - 2 }, R.int(1, 2), (x, y) => api.prop(x, y, R.pick(DECOR.bigTents), { scale: 0.45, depth: 9, solid: true }), 2);
      api.prop(I.x1 - 1, I.y0 + 4, 'lights', { scale: 0.6, depth: 9, solid: true });
      api.scatter({ ...I, y0: I.y0 + 5 }, R.int(2, 4), (x, y) => api.prop(x, y, R.pick(PARKED.bikes), { scale: 0.6, rot: R.range(0, 2 * PI), solid: true, depth: 9 }), 1);
      api.scatter({ ...I, y0: I.y0 + 5 }, R.int(1, 3), (x, y) => api.spawn('Car', x, y, { rot: 0, skin: 'random' }), 1.5);
      people(api, { ...I, y0: I.y0 + 4 }, R.int(2, 4), SKINS.racers);
      if (R.chance(0.4)) api.spawn('Cash', cx(I), cy(I));
    },
  },

  military: {
    id: 'military', label: 'Base militaire', color: '#8a9a5b', urban: true, sidewalk: false, road: 'dirt', parking: 0.1, policeRate: 0,
    ground: (g, tx, ty) => pick(['tank_dirt', 'tank_grass', 'tank_dirt', 'land_dirt05'], tx, ty, g.seed + 12),
    populate(api, R, b) {
      const I = shrink({ x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 }, 1);
      // enceinte de sacs de sable, avec une entrée en bas
      const gate = Math.round(cx(I));
      for (let x = I.x0; x <= I.x1; x++) {
        api.prop(x + 0.5, I.y0 + 0.3, R.pick(DECOR.sandbags), { scale: 0.9, depth: 9, solid: true });
        if (Math.abs(x - gate) > 1) api.prop(x + 0.5, I.y1 + 0.7, R.pick(DECOR.sandbags), { scale: 0.9, depth: 9, solid: true });
      }
      for (let y = I.y0 + 1; y < I.y1; y++) {
        api.prop(I.x0 + 0.3, y + 0.5, R.pick(DECOR.sandbags), { scale: 0.9, rot: PI / 2, depth: 9, solid: true });
        api.prop(I.x1 + 0.7, y + 0.5, R.pick(DECOR.sandbags), { scale: 0.9, rot: PI / 2, depth: 9, solid: true });
      }
      const inside = shrink(I, 2);
      api.building(inside.x0, inside.y0, inside.x0 + 4, inside.y0 + 3, 'concrete', { roofProps: 2 });
      api.scatter({ ...inside, x0: inside.x0 + 6 }, R.int(2, 3), (x, y) => {
        api.decal(x, y + 1.2, R.pick(DECOR.tracks), { scale: 0.8, rot: PI / 2, alpha: 0.6 });
        api.prop(x, y, R.pick(PARKED.tanks), { scale: 0.9, rot: R.int(0, 3) * PI / 2, solid: true, depth: 9 });
      }, 1.5);
      api.scatter(inside, R.int(1, 3), (x, y) => api.prop(x, y, R.pick(DECOR.bigTents), { scale: 0.4, depth: 9, solid: true }), 2);
      api.scatter(inside, R.int(2, 4), (x, y) => (R.chance(0.5) ? crates(api, x, y, R.int(2, 4)) : barrels(api, x, y, 2)), 1);
      // projecteurs qui balaient la base
      api.prop(I.x0 + 1, I.y0 + 1, R.pick(DECOR.searchlights), { scale: 0.9, blend: 'ADD', depth: 55, alpha: 0.5, origin: [0.5, 1], spin: 0.6 });
      api.prop(I.x1, I.y1, R.pick(DECOR.searchlights), { scale: 0.9, blend: 'ADD', depth: 55, alpha: 0.5, origin: [0.5, 1], spin: -0.5 });
      people(api, inside, R.int(2, 5), SKINS.soldiers);
      api.spawn('GunPickup', cx(inside), cy(inside), { skin: R.pick(GUN_SKINS) });
      if (R.chance(0.6)) api.spawn('GunPickup', cx(inside) + 2, cy(inside) + 1, { skin: R.pick(GUN_SKINS) });
      if (R.chance(0.5)) api.spawn('HealthPack', cx(inside) - 2, cy(inside));
    },
  },

  deadzone: {
    id: 'deadzone', label: 'Zone morte', color: '#b56cff', urban: false, sidewalk: false, road: 'dirt', roadDensity: 0.15,
    ground: (g, tx, ty) => ({ ...pick(GROUND.dirtBig, tx, ty, g.seed + 13), tint: 0x9a80b8 }),
    populate(api, R, b) {
      const all = { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 };
      api.scatter(all, R.int(6, 12), (x, y) => tree(api, x, y, 0x4a3a55), 1);
      api.scatter(all, R.int(5, 10), (x, y) => api.decal(x, y, R.pick([...DECOR.bones, ...DECOR.debris]), { scale: R.range(0.5, 0.9), rot: R.range(0, 2 * PI), tint: 0xd0c0ff }));
      // mares toxiques
      if (R.chance(0.6)) {
        const pw = R.int(3, 6), ph = R.int(3, 5);
        const ox = R.int(b.x0 + 1, b.x1 - pw - 1), oy = R.int(b.y0 + 1, b.y1 - ph - 1);
        pond(api, { x0: ox, y0: oy, x1: ox + pw, y1: oy + ph }, 0x7dff6a);
      }
      // runes lumineuses qui tournent et respirent (un peu de No Man's Sky)
      api.scatter(all, R.int(2, 5), (x, y) => api.prop(x, y, R.pick(DECOR.glows), {
        scale: R.range(0.5, 1.1), blend: 'ADD', depth: 55, tint: R.pick([0xb56cff, 0x7dff6a, 0x4cc9f0, 0xff5ab4]), alpha: 0.7, spin: R.range(-0.4, 0.4), pulse: true,
      }), 1);
      people(api, all, R.int(2, 5), SKINS.zombies);
      if (R.chance(0.5)) api.spawn('Cash', R.range(b.x0 + 1, b.x1), R.range(b.y0 + 1, b.y1));
      if (R.chance(0.3)) api.spawn('GunPickup', R.range(b.x0 + 1, b.x1), R.range(b.y0 + 1, b.y1), { skin: R.pick(GUN_SKINS) });
    },
  },

  water: {
    id: 'water', label: 'Lac', color: '#4cc9f0', urban: false, water: true, sidewalk: false, road: 'asphalt', roadDensity: 0,
    ground: (g, tx, ty) => ({ ...pick(GROUND.water, tx, ty, g.seed + 14), wall: true, kind: 'water' }),
    populate(api, R, b) {
      if (!R.chance(0.2)) return;
      // petite île avec un palmier, parfois un trésor
      const iw = R.int(3, 5), ih = R.int(3, 5);
      const ox = R.int(b.x0 + 2, b.x1 - iw - 2), oy = R.int(b.y0 + 2, b.y1 - ih - 2);
      const isle = { x0: ox, y0: oy, x1: ox + iw, y1: oy + ih };
      api.fill(isle.x0, isle.y0, isle.x1, isle.y1, GROUND.sandBig, {
        kind: 'island', mask: (tx, ty) => ((tx + 0.5 - cx(isle)) / (iw / 2 + 0.5)) ** 2 + ((ty + 0.5 - cy(isle)) / (ih / 2 + 0.5)) ** 2 <= 1,
      });
      tree(api, cx(isle), cy(isle), 0xa0ffa0, true);
      api.spawn('Cash', cx(isle) + 1, cy(isle) + 0.5);
    },
  },
};

// Choix du biome à partir des champs de bruit + d'un tirage par quartier (districtRoll).
export function chooseBiome(f, districtRoll) {
  if (f.water > 0.72) return BIOMES.water;
  if (f.water > 0.66) return BIOMES.beach;
  if (f.urban > 0.66) return BIOMES.downtown;
  if (f.urban > 0.5) {
    const special = districtRoll % 16;
    if (special === 0) return BIOMES.race;
    if (special === 1) return BIOMES.military;
    return f.heat > 0.58 ? BIOMES.industrial : BIOMES.suburbs;
  }
  if (f.weird > 0.74) return BIOMES.deadzone;
  if (f.heat > 0.6) return BIOMES.desert;
  return BIOMES.forest;
}

// ---------- noms de quartiers ----------
const PREFIX = ['Saint-', 'Bas-', 'Haut-', 'Petit-', 'Grand-', 'Vieux-', 'Port-', 'Mont-', 'Val-', 'Neuf-', '', '', ''];
const ROOT = ['Truand', 'Magouille', 'Arnaque', 'Combine', 'Pognon', 'Flouze', 'Embrouille', 'Bidon', 'Galère', 'Racket',
  'Fric', 'Escroc', 'Filou', 'Larcin', 'Chourave', 'Bagnole', 'Tripot', 'Bobard', 'Baratin', 'Pétoche', 'Grisbi', 'Carambouille',
  'Bastos', 'Cambuse', 'Rapine', 'Fripon', 'Bandit', 'Pigeon', 'Zonard', 'Bouffon'];
const SUFFIX = {
  water: ['-sur-Mer', '-les-Flots', ' Marina', '-le-Lac'],
  beach: ['-Plage', '-les-Bains', '-sur-Mer', ' Beach'],
  downtown: ['-Centre', ' City', '-la-Grande', ' Downtown', '-Ville'],
  suburbs: ['-les-Pavillons', '-le-Jardin', '-sous-Bois', '-la-Paisible'],
  industrial: ['-les-Usines', '-Docks', '-la-Rouillée', '-Industrie'],
  forest: ['-les-Pins', '-sous-Bois', '-la-Sauvage', '-des-Loups'],
  desert: ['-les-Dunes', '-la-Sèche', '-du-Désert', '-les-Cailloux'],
  race: [' Speedway', '-Circuit', ' Motor Park', '-les-Bolides'],
  military: [' Base', '-Garnison', ' Fort', '-la-Caserne'],
  deadzone: ['-la-Maudite', '-des-Ombres', '-Zéro', '-l\'Oubliée'],
};

export function districtName(R, biome) {
  const suffix = SUFFIX[biome.id] ?? [''];
  return R.pick(PREFIX) + R.pick(ROOT) + R.pick(suffix);
}

const PLANET_A = ['Truandia', 'Abrutos', 'Magouillon', 'Flouzia', 'Grisbie', 'Embrouillia', 'Baratinus', 'Arnaquor'];
const PLANET_B = ['Prime', 'IV', 'Majeure', 'du Sud', 'Bêta', 'VII', 'Mineure', 'Oméga'];
export function planetName(seed) {
  return PLANET_A[seed % PLANET_A.length] + ' ' + PLANET_B[(seed >>> 8) % PLANET_B.length];
}

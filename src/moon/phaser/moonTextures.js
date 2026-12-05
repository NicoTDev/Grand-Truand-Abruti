import { rng, rand2 } from '../../world/rng.js';

// TEXTURES PIXEL-ART DE LA LUNE, dessinées en code (aucun fichier image) : grille de gros pixels de 4 px.
// Créées une seule fois par jeu, au premier besoin.

const PX = 4;

const GROUNDS = {
  regolith: { base: [0x9a9aa2, 0x8f8f98, 0xa6a6ad, 0x92929b], speck: [0x7c7c86, 0xb8b8be], pits: 2 },
  mare: { base: [0x55555f, 0x5c5c66, 0x4f4f59, 0x585862], speck: [0x44444d, 0x6a6a74], pits: 1 },
  crater: { base: [0x6e6e78, 0x74747e, 0x696973, 0x71717b], speck: [0x5a5a64, 0x868690], pits: 3 },
  rim: { base: [0xb4b4ba, 0xbcbcc2, 0xadadb4, 0xb8b8be], speck: [0x9a9aa2, 0xd0d0d6], pits: 0 },
  ridge: { base: [0x3c3c46, 0x42424c, 0x383842, 0x40404a], speck: [0x2a2a33, 0x5a5a66], pits: 0 },
  pad: { base: [0x5d6470, 0x5d6470, 0x5d6470, 0x5d6470], speck: [0x4c525c, 0x6e7682], pits: 0 },
};

function canvasTexture(scene, key, w, h, paint) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  paint(ctx, w, h);
  tex.refresh();
}

const hex = (c, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function px(ctx, x, y, color, a = 1, size = PX) {
  ctx.fillStyle = hex(color, a);
  ctx.fillRect(x * size, y * size, size, size);
}

function ground(scene, kind, variant) {
  const g = GROUNDS[kind];
  canvasTexture(scene, ['moon', kind, variant].join('_'), 64, 64, (ctx) => {
    const r = rng(kind.length * 977 + variant * 131);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const v = rand2(x, y, variant * 17 + kind.length);
      px(ctx, x, y, v < 0.08 ? g.speck[0] : v > 0.94 ? g.speck[1] : g.base[(x + y + variant) % 2 ? 0 : variant]);
    }
    for (let i = 0; i < g.pits; i++) {
      const cx = 2 + Math.floor(r() * 12), cy = 2 + Math.floor(r() * 12);
      px(ctx, cx, cy, g.speck[0]); px(ctx, cx + 1, cy, g.speck[0]);
      px(ctx, cx, cy + 1, g.speck[1]); px(ctx, cx + 1, cy + 1, g.speck[1], 0.6);
    }
    if (kind === 'ridge') {
      for (let x = 0; x < 16; x++) { px(ctx, x, 0, 0x5f5f6b); px(ctx, x, 15, 0x23232b); }
      for (let i = 0; i < 5; i++) px(ctx, Math.floor(r() * 16), 1 + Math.floor(r() * 14), 0x6b6b78);
    }
    if (kind === 'pad') {
      for (let i = 0; i < 16; i++) { px(ctx, i, 0, 0x3d424a); px(ctx, 0, i, 0x3d424a); }
      if (variant === 0) for (let i = 2; i < 14; i += 3) px(ctx, i, 8, 0xffd23f);
      if (variant === 1) for (let i = 2; i < 14; i += 3) px(ctx, 8, i, 0xffd23f);
    }
  });
}

function rock(scene, key, size, seed, colors) {
  canvasTexture(scene, key, size * PX, size * PX, (ctx) => {
    const r = rng(seed), c = (size - 1) / 2;
    const radii = Array.from({ length: 8 }, () => 0.7 + r() * 0.3);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = x - c, dy = y - c;
      const a = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2) * 8;
      const rad = radii[Math.floor(a) % 8] * (size / 2);
      const d = Math.hypot(dx, dy);
      if (d > rad) continue;
      const light = (-dx - dy) / size;
      const col = d > rad - 1 ? colors[3] : light > 0.25 ? colors[0] : light < -0.25 ? colors[2] : colors[1];
      px(ctx, x, y, col);
    }
  });
}

export function ensureMoonTextures(scene) {
  for (const kind of Object.keys(GROUNDS)) for (let v = 0; v < 4; v++) ground(scene, kind, v);

  const grey = [0xc8c8ce, 0x9c9ca4, 0x6c6c76, 0x3a3a44];
  rock(scene, 'moon_rock_0', 6, 3, grey);
  rock(scene, 'moon_rock_1', 7, 7, grey);
  rock(scene, 'moon_rock_2', 5, 11, [0xb0b0b8, 0x88889a, 0x5e5e6c, 0x34343e]);
  rock(scene, 'moon_boulder', 14, 21, grey);

  canvasTexture(scene, 'moon_star', 4, 4, (ctx) => px(ctx, 0, 0, 0xffffff, 1, 4));

  canvasTexture(scene, 'moon_dust', 8, 8, (ctx) => {
    px(ctx, 0, 0, 0xd8d8de, 1, 8);
  });

  canvasTexture(scene, 'moon_earth', 32 * PX, 32 * PX, (ctx) => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const dx = x - 15.5, dy = y - 15.5, d = Math.hypot(dx, dy);
      if (d > 15.5) continue;
      const land = rand2(Math.floor(x / 3), Math.floor(y / 3), 404) > 0.58;
      const cloud = rand2(Math.floor(x / 2) + 9, Math.floor(y / 4), 505) > 0.82;
      let col = cloud ? 0xf2f6ff : land ? 0x3f9b4b : 0x2c6fd1;
      if (dx + dy > 10) col = cloud ? 0x8a93aa : land ? 0x1d4a24 : 0x163a70;
      if (d > 14.5) col = 0x8fd3ff;
      px(ctx, x, y, col);
    }
  });

  canvasTexture(scene, 'moon_capsule', 16 * PX, 18 * PX, (ctx) => {
    const body = [0xe8e8ee, 0xbfc2cc, 0x8e929e];
    for (let y = 0; y < 12; y++) {
      const half = Math.min(7, 2 + Math.floor(y / 2));
      for (let x = 8 - half; x < 8 + half; x++) px(ctx, x, y, body[x < 8 - half + 2 ? 0 : x > 8 + half - 3 ? 2 : 1]);
    }
    for (let x = 6; x < 10; x++) px(ctx, x, 5, 0x33e0ff);
    px(ctx, 7, 4, 0x9ff4ff);
    for (let x = 2; x < 14; x++) px(ctx, x, 12, 0x5d6470);
    for (const lx of [2, 13]) for (let y = 13; y < 18; y++) px(ctx, lx, y, 0x6c707c);
    for (const lx of [1, 2, 13, 14]) px(ctx, lx, 17, 0x3a3e48);
    px(ctx, 7, 13, 0xff6b35); px(ctx, 8, 13, 0xff6b35); px(ctx, 7, 14, 0xffd23f);
  });

  const poi = (key, paint) => canvasTexture(scene, key, 16 * PX, 16 * PX, (ctx) => paint((x, y, c, a) => px(ctx, x, y, c, a)));
  poi('moon_poi_monolith', (p) => {
    for (let y = 1; y < 15; y++) for (let x = 5; x < 11; x++) p(x, y, x === 5 ? 0x2a2a33 : 0x0c0c10);
    p(6, 2, 0x4cc9f0, 0.8);
  });
  poi('moon_poi_probe_wreck', (p) => {
    for (let x = 3; x < 13; x++) p(x, 8, 0xb0b4bf);
    for (let y = 5; y < 12; y++) p(8, y, 0xb0b4bf);
    for (let x = 0; x < 4; x++) for (let y = 6; y < 11; y++) p(x, y, 0x2b3a8f);
    for (let x = 12; x < 16; x++) for (let y = 6; y < 11; y++) p(x, y, 0x2b3a8f);
    p(8, 4, 0xff4d4d); p(10, 10, 0x6c707c); p(5, 11, 0x6c707c);
  });
  poi('moon_poi_crystal_field', (p) => {
    for (const [cx, h] of [[3, 6], [6, 10], [9, 7], [12, 9]]) for (let y = 15 - h; y < 15; y++) {
      p(cx, y, 0x7df9ff); p(cx + 1, y, y < 15 - h + 2 ? 0xd6fdff : 0x3fb6d9);
    }
  });
  poi('moon_poi_lava_tube', (p) => {
    for (let y = 3; y < 13; y++) for (let x = 2; x < 14; x++) {
      const d = Math.hypot((x - 7.5) / 6, (y - 7.5) / 5);
      if (d < 1) p(x, y, d < 0.6 ? 0x050507 : 0x24242c);
    }
  });
  poi('moon_poi_ice_deposit', (p) => {
    for (let y = 4; y < 13; y++) for (let x = 2; x < 14; x++) if (rand2(x, y, 77) > 0.35) p(x, y, rand2(x, y, 78) > 0.6 ? 0xffffff : 0xbfe9ff);
  });
  poi('moon_poi_rover_depot', (p) => {
    for (let x = 2; x < 14; x++) for (let y = 5; y < 10; y++) p(x, y, y === 5 ? 0xffd23f : 0xd9a520);
    for (const wx of [3, 6, 9, 12]) { p(wx, 10, 0x222222); p(wx, 11, 0x222222); }
    p(11, 3, 0x9aa0aa); p(11, 4, 0x9aa0aa); p(12, 3, 0xff4d4d);
  });
  poi('moon_poi_observatory', (p) => {
    for (let y = 3; y < 9; y++) for (let x = 3; x < 13; x++) if (Math.hypot(x - 7.5, y - 8.5) < 5.5) p(x, y, 0xdfe3ea);
    for (let y = 9; y < 14; y++) for (let x = 3; x < 13; x++) p(x, y, 0x9aa0aa);
    p(7, 5, 0x22252c); p(8, 4, 0x22252c); p(9, 3, 0x22252c);
  });
  poi('moon_poi_landing_site', (p) => {
    for (let i = 0; i < 16; i++) { p(i, 7, 0xffd23f, 0.6); p(7, i, 0xffd23f, 0.6); }
  });
}

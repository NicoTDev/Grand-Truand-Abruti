// Hasard déterministe : la même graine donne toujours le même monde (pour tous les joueurs).
// Aucune dépendance à Phaser : testable dans Node.

// Entier 32 bits → entier 32 bits bien mélangé.
export function hash2(x, y, seed) {
  let h = (seed | 0) ^ Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

// Nombre dans [0, 1[ pour une case.
export const rand2 = (x, y, seed) => hash2(x, y, seed) / 4294967296;

export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Petit générateur pseudo-aléatoire (une suite de nombres à partir d'une graine).
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (min, max) => min + Math.floor(next() * (max - min + 1));   // bornes incluses
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.chance = (p) => next() < p;
  next.range = (min, max) => min + next() * (max - min);
  return next;
}

const smooth = (t) => t * t * (3 - 2 * t);

// Bruit de valeur lissé (continu), résultat dans [0, 1].
export function valueNoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const a = rand2(xi, yi, seed), b = rand2(xi + 1, yi, seed);
  const c = rand2(xi, yi + 1, seed), d = rand2(xi + 1, yi + 1, seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

// Bruit fractal (plusieurs octaves), étiré pour bien couvrir [0, 1].
export function fbm(x, y, seed, octaves = 4) {
  let sum = 0, amp = 1, norm = 0, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoise(x * f, y * f, seed + o * 1013) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  const v = sum / norm;
  return Math.min(1, Math.max(0, (v - 0.5) * 2.2 + 0.5));
}

// Choisit une variante de sol par PLAQUES cohérentes (et non case par case, ce qui fait un damier) :
// un bruit lent décide de la variante, avec un léger tremblement sur les bords des plaques.
export function patchPick(keys, tx, ty, seed) {
  if (keys.length === 1) return keys[0];
  const n = valueNoise(tx / 5.5, ty / 5.5, seed) * 0.85 + valueNoise(tx / 2, ty / 2, seed + 77) * 0.15;
  const j = (rand2(tx, ty, seed + 5) - 0.5) * 0.12;
  const v = Math.min(0.999, Math.max(0, (n + j - 0.15) / 0.7));
  return keys[Math.floor(v * keys.length)];
}

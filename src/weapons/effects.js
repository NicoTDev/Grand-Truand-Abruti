import * as Phaser from 'phaser';
import { ensureWeaponTextures } from './sprites.js';

// PETITS EFFETS VISUELS des armes (aucune physique, juste des images qui s'animent puis disparaissent).
// Les images blanches sur fond NOIR de bibliotheque/effets/ (spark, light, muzzle, flame…) sont toujours
// additionnées (ADD) : le noir disparaît et le reste brille. La fumée utilise smokegrey/smokeorange (vraie transparence).

const ADD = Phaser.BlendModes.ADD;
const rand = Phaser.Math.FloatBetween;

// Une image qui s'anime (tween) puis se détruit toute seule.
// scale / alpha : un nombre (fixe) ou { from, to } (animé).
function fx(scene, x, y, key, { tint = 0xffffff, depth = 30, add = true, angle = 0, ...tween }) {
  const start = (prop, fallback) => {
    const v = tween[prop];
    if (typeof v === 'number') delete tween[prop];   // valeur fixe : rien à animer
    return v === undefined ? fallback : v.from ?? v;
  };
  const img = scene.add.image(x, y, key).setTint(tint).setDepth(depth).setRotation(angle)
    .setScale(start('scale', 1)).setAlpha(start('alpha', 1));
  if (add) img.setBlendMode(ADD);
  scene.tweens.add({ targets: img, duration: 300, ...tween, onComplete: () => img.destroy() });
  return img;
}

// Flash au bout du canon. angle = direction du tir.
export function muzzleFlash(scene, x, y, angle, size = 1, tint = 0xffd27a) {
  const mx = x + Math.cos(angle) * 30, my = y + Math.sin(angle) * 30;
  // muzzle_01 pointe vers le haut : on le tourne de 90°
  fx(scene, mx + Math.cos(angle) * 8 * size, my + Math.sin(angle) * 8 * size, 'muzzle_01',
    { tint, scale: 0.22 * size, angle: angle + Math.PI / 2, alpha: { from: 1, to: 0 }, duration: 70 });
  fx(scene, mx, my, 'light_01', { tint, scale: 0.35 * size, alpha: { from: 0.8, to: 0 }, duration: 90 });
}

// Douille éjectée sur le côté.
export function shellCasing(scene, x, y, angle) {
  const side = angle + Math.PI / 2 + rand(-0.4, 0.4);
  const dist = rand(18, 34);
  fx(scene, x, y, 'bullet', {
    tint: 0xd4a017, scale: 0.6, add: false, depth: 3, angle: rand(0, 6),
    x: x + Math.cos(side) * dist, y: y + Math.sin(side) * dist, rotation: `+=${rand(4, 10)}`,
    alpha: { from: 1, to: 0 }, duration: 600, ease: 'Cubic.easeOut',
  });
}

// Étincelles quand une balle touche quelque chose.
export function impactSparks(scene, x, y, tint = 0xffe08a, count = 4) {
  fx(scene, x, y, 'light_01', { tint, scale: 0.25, alpha: { from: 0.9, to: 0 }, duration: 120 });
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2), d = rand(12, 30);
    fx(scene, x, y, 'spark_01', {
      tint, scale: { from: rand(0.06, 0.12), to: 0 }, angle: a,
      x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, duration: rand(120, 220),
    });
  }
}

// Fumée qui monte (traînée de missile, débris…).
const SMOKE = ['smokegrey0', 'smokegrey1', 'smokegrey2', 'smokegrey3', 'smokegrey4', 'smokegrey5'];
export function smokePuff(scene, x, y, { scale = 0.15, tint = 0xcccccc, duration = 600, depth = 14 } = {}) {
  fx(scene, x + rand(-3, 3), y + rand(-3, 3), Phaser.Utils.Array.GetRandom(SMOKE), {
    tint, add: false, depth, angle: rand(0, 6), scale: { from: scale, to: scale * 2.5 },
    alpha: { from: 0.55, to: 0 }, rotation: `+=${rand(-1, 1)}`, duration,
  });
}

// Grosse explosion : flash, boule de feu, onde de choc, débris, fumée et trace noire au sol.
export function explosionFx(scene, x, y, radius = 130) {
  const k = radius / 130;
  scene.cameras.main.shake(300, 0.014 * k);
  scene.cameras.main.flash(80, 255, 200, 120, false);

  // flash et onde de choc
  fx(scene, x, y, 'light_01', { tint: 0xffcc66, scale: { from: 0.5 * k, to: 3 * k }, alpha: { from: 1, to: 0 }, duration: 250, depth: 31 });
  fx(scene, x, y, 'circle_01', { tint: 0xffaa44, scale: { from: 0.2 * k, to: 2.2 * k }, alpha: { from: 0.9, to: 0 }, duration: 350, depth: 31 });

  // boule de feu : plusieurs nuages orange
  for (let i = 0; i < 7; i++) {
    const a = rand(0, Math.PI * 2), d = rand(0, 40 * k);
    const key = Phaser.Utils.Array.GetRandom(['smokeorange0', 'smokeorange1', 'smokeorange2', 'smokeyellow0']);
    fx(scene, x + Math.cos(a) * d, y + Math.sin(a) * d, key, {
      add: false, depth: 30, angle: rand(0, 6), scale: { from: 0.3 * k, to: rand(1, 1.5) * k },
      alpha: { from: 1, to: 0 }, delay: i * 25, duration: rand(350, 550), ease: 'Cubic.easeOut',
    });
  }
  // flammes qui jaillissent
  for (let i = 0; i < 6; i++) {
    const a = rand(0, Math.PI * 2), d = rand(50, 100) * k;
    fx(scene, x, y, Phaser.Utils.Array.GetRandom(['flame_01', 'flame_03', 'fire_01']), {
      tint: 0xff7722, angle: a + Math.PI / 2, scale: { from: 0.35 * k, to: 0.1 },
      x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: { from: 1, to: 0 }, duration: 400, ease: 'Cubic.easeOut',
    });
  }
  // débris / étincelles
  for (let i = 0; i < 14; i++) {
    const a = rand(0, Math.PI * 2), d = rand(60, 160) * k;
    fx(scene, x, y, 'spark_01', {
      tint: 0xffdd88, angle: a, scale: { from: rand(0.08, 0.16), to: 0 },
      x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, duration: rand(300, 600), ease: 'Quad.easeOut',
    });
  }
  // fumée noire qui reste un peu
  for (let i = 0; i < 6; i++) {
    scene.time.delayedCall(150 + i * 60, () => smokePuff(scene, x + rand(-40, 40) * k, y + rand(-40, 40) * k,
      { scale: 0.6 * k, tint: 0x444444, duration: 1500, depth: 29 }));
  }
  // trace de brûlure au sol, qui s'efface lentement
  ensureWeaponTextures(scene);
  fx(scene, x, y, 'gen_scorch', {
    add: false, depth: -9, angle: rand(0, 6), scale: 0.9 * k, alpha: { from: 0.7, to: 0 },
    delay: 8000, duration: 4000,
  });
}

// Rayon du railgun : étincelles bleues le long du rayon et à l'impact.
export function railFx(scene, line) {
  const len = Phaser.Geom.Line.Length(line);
  const angle = Phaser.Geom.Line.Angle(line);
  for (let d = 40; d < len; d += 45) {
    const p = Phaser.Geom.Line.GetPoint(line, d / len);
    const side = angle + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
    fx(scene, p.x, p.y, 'spark_01', {
      tint: 0x66eeff, angle: rand(0, 6), scale: { from: 0.12, to: 0 },
      x: p.x + Math.cos(side) * rand(6, 20), y: p.y + Math.sin(side) * rand(6, 20), duration: rand(200, 400),
    });
  }
  impactSparks(scene, line.x2, line.y2, 0x66eeff, 8);
  fx(scene, line.x2, line.y2, 'circle_01', { tint: 0x33e0ff, scale: { from: 0.1, to: 0.6 }, alpha: { from: 1, to: 0 }, duration: 300 });
}

// Halo lumineux sous une arme au sol. Renvoie l'image (à détruire avec l'arme).
export function pickupGlow(scene, x, y, tint) {
  const glow = scene.add.image(x, y, 'light_01').setTint(tint).setBlendMode(ADD).setScale(0.45).setDepth(3).setAlpha(0.6);
  scene.tweens.add({ targets: glow, scale: 0.6, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
  return glow;
}

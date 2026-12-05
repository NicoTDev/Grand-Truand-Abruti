import * as Phaser from 'phaser';
import { railFx, muzzleFlash } from './effects.js';

// Tir du railgun : un rayon instantané qui s'arrête au premier mur
// et transperce TOUT ce qui est sur son chemin (piétons, policiers, voitures).
export function fireRail(scene, owner, angle, def) {
  const x0 = owner.x, y0 = owner.y;
  const dx = Math.cos(angle), dy = Math.sin(angle);

  // avancer par petits pas jusqu'à un mur (ou la portée maximale)
  let length = def.range;
  for (let d = 30; d < def.range; d += 8) {
    const px = x0 + dx * d, py = y0 + dy * d;
    const hit = scene.physics.overlapRect(px - 2, py - 2, 4, 4, false, true)
      .some((body) => body.gameObject?.isWall);
    const outside = px < 0 || py < 0 || px > scene.physics.world.bounds.width || py > scene.physics.world.bounds.height;
    if (hit || outside) { length = d; break; }
  }
  const line = new Phaser.Geom.Line(x0, y0, x0 + dx * length, y0 + dy * length);

  // dégâts à tout ce que le rayon traverse
  for (const e of [...scene.entities.getChildren()]) {
    if (e === owner || !e.active || !e.body?.enable || !e.solid || !e.onHit) continue;
    const r = Math.max(e.body.width, e.body.height) / 2;
    if (Phaser.Geom.Intersects.LineToCircle(line, new Phaser.Geom.Circle(e.x, e.y, r))) e.onHit(def.damage, owner);
  }

  // effet visuel : rayon bleu qui s'estompe
  const g = scene.add.graphics().setDepth(30);
  g.lineStyle(10, 0x33e0ff, 0.35).lineBetween(line.x1, line.y1, line.x2, line.y2);
  g.lineStyle(3, 0xffffff, 1).lineBetween(line.x1, line.y1, line.x2, line.y2);
  scene.tweens.add({ targets: g, alpha: 0, duration: 350, onComplete: () => g.destroy() });
  railFx(scene, line);
  muzzleFlash(scene, x0, y0, angle, 1.6, 0x66eeff);
  scene.sound.play('laserlarge_000', { volume: 0.5 });
  scene.cameras.main.shake(80, 0.004);
}

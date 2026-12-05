import * as Phaser from 'phaser';

// Coup de poing : frappe ce qui est solide juste devant le joueur (pas les voitures).
export function punch(scene, owner, def) {
  const reach = def.range;
  const hx = owner.x + Math.cos(owner.rotation) * reach * 0.6;
  const hy = owner.y + Math.sin(owner.rotation) * reach * 0.6;

  let hit = false;
  for (const e of [...scene.entities.getChildren()]) {
    if (e === owner || !e.active || !e.body?.enable || !e.solid || !e.onHit || 'driver' in e) continue;
    const r = Math.max(e.body.width, e.body.height) / 2;
    if (Phaser.Math.Distance.Between(hx, hy, e.x, e.y) > reach * 0.5 + r) continue;
    e.onHit(def.damage, owner);
    hit = true;
  }

  const swing = scene.add.image(hx, hy, 'slash_01').setBlendMode(Phaser.BlendModes.ADD)
    .setTint(hit ? 0xffcc88 : 0xffffff).setRotation(owner.rotation).setScale(0.25).setDepth(30);
  scene.tweens.add({ targets: swing, alpha: 0, scale: 0.35, duration: 150, onComplete: () => swing.destroy() });
  if (hit) {
    scene.sound.play('hit', { volume: 0.5 });
    scene.cameras.main.shake(60, 0.003);
  }
}

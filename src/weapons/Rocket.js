import * as Phaser from 'phaser';
import Entity from '../Entity.js';
import { ensureWeaponTextures } from './sprites.js';
import { explosionFx, smokePuff, muzzleFlash } from './effects.js';

// Missile du bazooka : part lentement puis accélère, laisse une traînée de feu et de fumée,
// et explose au contact (mur ou objet solide) ou après 2,5 s.
// L'explosion blesse tout ce qui est dans le rayon, y compris le tireur s'il est trop près.
export default class Rocket extends Entity {
  static sprite = 'gen_missile';

  constructor(scene, x, y, angle, owner, def) {
    ensureWeaponTextures(scene);   // le sprite du missile est dessiné en code
    super(scene, x, y);
    this.owner = owner;
    this.def = def;
    this.angle0 = angle;
    this.currentSpeed = def.speed * 0.35;
    this.setDepth(15);
    this.moveAngle(angle, this.currentSpeed);

    // flamme du réacteur, qui suit le missile
    this.exhaust = scene.add.image(x, y, 'light_01').setTint(0xff8833).setBlendMode(Phaser.BlendModes.ADD).setScale(0.25).setDepth(14);

    muzzleFlash(scene, x, y, angle, 1.8, 0xffaa55);
    for (let i = 0; i < 4; i++) smokePuff(scene, x - Math.cos(angle) * 20, y - Math.sin(angle) * 20, { scale: 0.35, tint: 0xdddddd });
    scene.sound.play('thrusterfire_000', { volume: 0.4 });
    this.fuse = scene.time.delayedCall(2500, () => this.explode());
  }

  onUpdate(dt) {
    // accélération jusqu'à 1,6 × la vitesse de base
    this.currentSpeed = Math.min(this.def.speed * 1.6, this.currentSpeed + this.def.speed * 2.5 * dt);
    this.moveAngle(this.angle0, this.currentSpeed);

    const bx = this.x - Math.cos(this.rotation) * 20, by = this.y - Math.sin(this.rotation) * 20;
    this.exhaust.setPosition(bx, by).setScale(Phaser.Math.FloatBetween(0.18, 0.3));
    smokePuff(this.scene, bx, by, { scale: 0.17, tint: 0xcccccc, duration: 700 });
  }

  onTouch(other) {
    if (other === this.owner || other.driver === this.owner) return;
    if (!other.isWall && !other.solid) return;
    this.explode();
  }

  explode() {
    if (!this.active || this.exploded) return;
    this.exploded = true;
    const { scene, x, y, def, owner } = this;
    this.destroy();
    explosion(scene, x, y, def.radius, def.damage, owner);
  }

  destroy(fromScene) {
    this.fuse?.remove();
    this.exhaust?.destroy();
    super.destroy(fromScene);
  }
}

// Explosion réutilisable (dégâts dégressifs selon la distance).
export function explosion(scene, x, y, radius, damage, owner) {
  explosionFx(scene, x, y, radius);
  scene.sound.play('explosion', { volume: 0.6 });

  for (const e of [...scene.entities.getChildren()]) {
    if (!e.active || !e.body?.enable || !e.onHit) continue;
    const d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
    if (d > radius) continue;
    const dmg = damage * (1 - 0.6 * (d / radius));
    e.onHit(e === owner ? dmg * 0.5 : dmg, owner);   // se faire sauter fait moins mal
  }
}

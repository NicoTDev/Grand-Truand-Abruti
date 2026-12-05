import Bullet from '../entities/Bullet.js';
import { impactSparks } from './effects.js';

// Balle tirée par les armes du joueur : comme Bullet, avec une couleur et des étincelles à l'impact.
export default class WeaponBullet extends Bullet {
  constructor(scene, x, y, angle, owner, def) {
    super(scene, x, y, angle, owner);
    this.damage = def.damage;
    this.sparkTint = def.bulletTint ?? 0xffe08a;
    this.setTint(this.sparkTint);
  }

  onTouch(other) {
    const { active: wasActive, scene, x, y } = this;
    super.onTouch(other);
    if (wasActive && !this.active) impactSparks(scene, x, y, this.sparkTint);
  }
}

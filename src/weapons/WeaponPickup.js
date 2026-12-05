import Entity from '../Entity.js';
import { WEAPONS, DROP_CHANCE, randomWeaponId } from './weaponTypes.js';
import { ensureWeaponTextures } from './sprites.js';
import { pickupGlow } from './effects.js';

// Une arme au sol. Le joueur la ramasse en passant dessus (voir Arsenal.give).
// Disparaît au bout de 25 s (clignote les 5 dernières).
export default class WeaponPickup extends Entity {
  static sprite = 'weapon_gun';

  constructor(scene, x, y, weaponId) {
    super(scene, x, y);
    this.weaponId = weaponId;
    const def = WEAPONS[weaponId];
    ensureWeaponTextures(scene);
    // halo coloré : bleu pour le railgun, rouge pour le bazooka, jaune sinon
    this.glow = pickupGlow(scene, x, y, { railgun: 0x33e0ff, bazooka: 0xff5533 }[weaponId] ?? 0xffd23f);
    this.setTexture(def.sprite).setTint(def.tint).setScale(def.scale).setDepth(4);
    this.rotation = Math.random() * Math.PI * 2;
    // hitbox généreuse : on ramasse facilement en passant à côté
    const r = 10;
    this.body.setCircle(r, this.width / 2 - r, this.height / 2 - r);

    this.spin = scene.tweens.add({ targets: this, angle: '+=360', duration: 4000, repeat: -1 });
    scene.time.delayedCall(20000, () => {
      if (this.active) this.blink = scene.tweens.add({ targets: this, alpha: 0.2, duration: 150, yoyo: true, repeat: -1 });
    });
    scene.time.delayedCall(25000, () => this.active && this.destroy());
  }

  onTouch(other) {
    if (!other.isPlayer || !other.arsenal) return;
    other.arsenal.give(this.weaponId);
    this.destroy();
  }

  destroy(fromScene) {
    this.spin?.remove();
    this.blink?.remove();
    this.glow?.destroy();
    super.destroy(fromScene);
  }
}

// Appelé à la mort d'un policier : chance (DROP_CHANCE) de laisser une arme au hasard.
export function dropRandomWeapon(scene, x, y, chance = DROP_CHANCE) {
  if (Math.random() >= chance) return null;
  return new WeaponPickup(scene, x, y, randomWeaponId());
}

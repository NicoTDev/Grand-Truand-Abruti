import WeaponBullet from './WeaponBullet.js';
import { muzzleFlash, shellCasing } from './effects.js';
import Rocket from './Rocket.js';
import { fireRail } from './railgun.js';
import { WEAPONS } from './weaponTypes.js';

// L'arme du joueur : UNE seule à la fois. En ramasser une autre remplace celle en main.
// Le joueur la crée (arsenal = new Arsenal(this)) et appelle arsenal.update() à chaque image.
// Les munitions sont toujours player.ammo (le compteur « Balles » du HUD).
// Arme spéciale vide → on retombe sur le pistolet.
export default class Arsenal {
  constructor(player) {
    this.player = player;
    this.scene = player.scene;
    this.id = 'pistol';
  }

  get def() { return WEAPONS[this.id]; }

  // Ramasser une arme : la même → on ajoute ses munitions ; une autre → elle remplace l'arme en main.
  give(id) {
    const def = WEAPONS[id];
    if (id === this.id) {
      this.player.ammo += def.pickupAmmo;
      this.scene.say(`${def.name} : +${def.pickupAmmo} munitions`, 1500);
    } else {
      this.id = id;
      this.player.ammo = def.pickupAmmo;
      this.scene.say(`${def.name} ramassé ! (${def.pickupAmmo} munitions)`, 2000);
    }
    this.scene.sound.play('coin');
  }

  update() {
    const p = this.player;
    const now = this.scene.time.now;
    if (this.id !== 'pistol' && p.ammo <= 0) {
      this.scene.say(`Plus de munitions : retour au ${WEAPONS.pistol.name.toLowerCase()}`, 1500);
      this.id = 'pistol';
    }
    if (this.scene.input.activePointer.isDown && p.ammo > 0 && now - p.lastShot > this.def.cooldown) this.fire(this.def);
  }

  fire(def) {
    const p = this.player;
    p.lastShot = this.scene.time.now;   // les piétons regardent ça pour avoir peur
    p.ammo--;
    if (def.kind === 'rail') return fireRail(this.scene, p, p.rotation, def);
    if (def.kind === 'rocket') return new Rocket(this.scene, p.x, p.y, p.rotation, p, def);

    const shots = def.burst ?? 1;
    for (let i = 0; i < shots; i++) {
      if (i === 0) this.shootBullets(def);
      else this.scene.time.delayedCall(i * 70, () => p.active && !p.car && this.shootBullets(def));
    }
  }

  shootBullets(def) {
    const p = this.player;
    const barrels = def.akimbo ? [-10, 10] : [0];   // décalage sur le côté (pistolets jumelés)
    for (const offset of barrels) {
      const x = p.x + Math.cos(p.rotation + Math.PI / 2) * offset;
      const y = p.y + Math.sin(p.rotation + Math.PI / 2) * offset;
      for (let n = 0; n < (def.pellets ?? 1); n++) {
        const angle = p.rotation + (Math.random() - 0.5) * 2 * (def.spread ?? 0);
        new WeaponBullet(this.scene, x, y, angle, p, def);
      }
      muzzleFlash(this.scene, x, y, p.rotation, def.flash ?? 1);
      shellCasing(this.scene, x, y, p.rotation);
    }
  }
}

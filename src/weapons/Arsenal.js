import WeaponBullet from './WeaponBullet.js';
import { muzzleFlash, shellCasing } from './effects.js';
import Rocket from './Rocket.js';
import { fireRail } from './railgun.js';
import { punch } from './melee.js';
import { WEAPONS, MAX_WEAPONS } from './weaponTypes.js';
import WeaponPickup from './WeaponPickup.js';
import WeaponWheel from './WeaponWheel.js';
import Crafting from '../crafting/Crafting.js';

// Les armes du joueur : les poings + jusqu'à MAX_WEAPONS armes, choisies avec la roue (Q).
// Les munitions de l'arme en main sont player.ammo (compteur « Balles » du HUD) :
// les munitions ramassées vont donc dans l'arme en main.
export default class Arsenal {
  constructor(player) {
    this.player = player;
    this.scene = player.scene;
    this.slots = [{ id: 'pistol', ammo: 0 }];
    this.current = 0;
    this.waitRelease = false;
    this.wheel = new WeaponWheel(this);
    this.crafting = new Crafting(this);
    this.look = { key: player.texture.key, ox: player.width / 2, oy: player.height / 2, r: player.body.radius };
  }

  updateLook() {
    const p = this.player;
    const key = this.current < 0 ? 'hitman1_hold' : this.look.key;
    if (p.texture.key === key || !p.scene.textures.exists(key)) return;
    const { ox, oy, r } = this.look;
    p.setTexture(key).setOrigin(ox / p.width, oy / p.height);
    p.body.setCircle(r, ox - r, oy - r);
  }

  get def() { return this.current < 0 ? WEAPONS.fist : WEAPONS[this.slots[this.current].id]; }

  ammoOf(i) { return i === this.current ? this.player.ammo : this.slots[i].ammo; }

  select(i) {
    if (i === this.current || (i >= 0 && !this.slots[i])) return;
    const p = this.player;
    let carry = 0;
    if (this.current >= 0) this.slots[this.current].ammo = p.ammo;
    else carry = p.ammo;
    this.current = i;
    p.ammo = i >= 0 ? this.slots[i].ammo + carry : carry;
    this.updateLook();
    this.scene.sound.play('click_001', { volume: 0.4 });
  }

  pickUp(id, ammo) {
    const def = WEAPONS[id];
    const owned = this.slots.findIndex((s) => s.id === id);
    if (owned >= 0) {
      if (owned === this.current) this.player.ammo += ammo;
      else this.slots[owned].ammo += ammo;
      this.scene.say(`${def.name} : +${ammo} munitions`, 1500);
    } else {
      if (this.slots.length >= MAX_WEAPONS) return false;
      this.slots.push({ id, ammo });
      this.select(this.slots.length - 1);
      this.scene.say(`${def.name} ramassé ! (${ammo} munitions)`, 2000);
    }
    this.scene.sound.play('coin');
    return true;
  }

  offerSwap(pickup) {
    this.wheel.openSwap(pickup);
  }

  swap(i, pickup) {
    const p = this.player;
    const old = this.slots[i];
    const away = p.rotation + Math.PI;
    const dropped = new WeaponPickup(this.scene, p.x + Math.cos(away) * 50, p.y + Math.sin(away) * 50, old.id, this.ammoOf(i));
    dropped.lastTouch = this.scene.time.now;

    if (i === this.current) p.ammo = pickup.ammo;
    this.slots[i] = { id: pickup.weaponId, ammo: pickup.ammo };
    if (i !== this.current) this.select(i);
    this.scene.say(`${WEAPONS[old.id].name} lâché, ${WEAPONS[pickup.weaponId].name} ramassé !`, 2000);
    this.scene.sound.play('coin');
    pickup.destroy();
  }

  update() {
    const pointer = this.scene.input.activePointer;
    if (this.wheel.isOpen || this.crafting.menu.isOpen) { this.waitRelease = true; return; }
    if (this.waitRelease) { if (!pointer.isDown) this.waitRelease = false; return; }

    const p = this.player;
    const def = this.def;
    const now = this.scene.time.now;
    if (!pointer.isDown || now - p.lastShot < def.cooldown) return;
    if (def.kind === 'melee') { p.lastShot = now; return punch(this.scene, p, def); }
    if (p.ammo > 0) return this.fire(def);
    if (now - (this.lastEmpty ?? 0) > 600) {
      this.lastEmpty = now;
      this.scene.sound.play('click_002', { volume: 0.5 });
    }
  }

  fire(def) {
    const p = this.player;
    p.lastShot = this.scene.time.now;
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
    const barrels = def.akimbo ? [-10, 10] : [0];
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

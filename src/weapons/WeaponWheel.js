import * as Phaser from 'phaser';
import { WEAPONS, MAX_WEAPONS } from './weaponTypes.js';
import { ensureWeaponTextures } from './sprites.js';

// Roue des armes, dessinée dans la scène 'hud'.
//   Q maintenu : la roue s'ouvre, on vise une arme avec la souris, on relâche Q (ou on clique) pour la prendre.
//   Inventaire plein : la roue s'ouvre toute seule, on clique l'arme à lâcher (centre ou Échap = annuler).
const CX = 640, CY = 360, INNER = 80, OUTER = 250, ICON_R = 165;

export default class WeaponWheel {
  constructor(arsenal) {
    this.arsenal = arsenal;
    this.scene = arsenal.scene;
    this.isOpen = false;
    this.mode = null;
    this.keys = this.scene.input.keyboard.addKeys('Q,ESC');

    const onUpdate = () => this.update();
    this.scene.events.on('update', onUpdate);
    this.scene.events.once('shutdown', () => {
      this.scene.events.off('update', onUpdate);
      this.close();
    });
  }

  get hud() { return this.scene.scene.get('hud'); }

  openSwap(pickup) {
    if (this.isOpen) return;
    this.pickup = pickup;
    this.open('swap');
  }

  open(mode) {
    if (!this.hud?.sys.isActive()) return;
    ensureWeaponTextures(this.scene);
    this.isOpen = true;
    this.mode = mode;
    this.wasDown = this.scene.input.activePointer.isDown;
    this.build();
    this.scene.sound.play('click_003', { volume: 0.4 });
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.mode = null;
    this.pickup = null;
    this.ui?.destroy();
    this.ui = null;
  }

  update() {
    const JustDown = Phaser.Input.Keyboard.JustDown;
    const p = this.arsenal.player;
    const canUse = this.scene.started && !this.scene.dead && !p.car && !this.arsenal.crafting?.menu.isOpen;

    if (!this.isOpen) {
      if (JustDown(this.keys.Q) && canUse) this.open('select');
      return;
    }

    const pointer = this.scene.input.activePointer;
    const clicked = pointer.isDown && !this.wasDown;
    this.wasDown = pointer.isDown;
    const hovered = this.hoveredSlot(pointer);
    this.draw(hovered);

    if (!canUse) return this.close();

    if (this.mode === 'select') {
      if (this.keys.Q.isUp || clicked) {
        if (hovered !== null) this.arsenal.select(hovered);
        this.close();
      }
      return;
    }

    const pickupGone = !this.pickup?.active || p.distanceTo(this.pickup) > 150;
    if (pickupGone || JustDown(this.keys.ESC) || JustDown(this.keys.Q) || (clicked && hovered === -1)) return this.close();
    if (clicked && hovered !== null && hovered >= 0 && this.arsenal.slots[hovered]) {
      this.arsenal.swap(hovered, this.pickup);
      this.close();
    }
  }

  hoveredSlot(pointer) {
    const dx = pointer.x - CX, dy = pointer.y - CY;
    if (Math.hypot(dx, dy) < INNER) return -1;
    const step = (Math.PI * 2) / MAX_WEAPONS;
    const i = Math.round(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) + Math.PI / 2) / step);
    const slot = (i + MAX_WEAPONS) % MAX_WEAPONS;
    return this.arsenal.slots[slot] || this.mode === 'swap' ? slot : null;
  }

  slotAngle(i) { return -Math.PI / 2 + i * ((Math.PI * 2) / MAX_WEAPONS); }

  build() {
    const hud = this.hud;
    const a = this.arsenal;
    const style = (size, color = '#ffffff') => ({
      fontFamily: 'monospace', fontSize: size, color, stroke: '#000000', strokeThickness: 4, align: 'center',
    });

    this.ui = hud.add.container(CX, CY).setDepth(100);
    this.gfx = hud.add.graphics();
    this.ui.add(this.gfx);

    for (let i = 0; i < MAX_WEAPONS; i++) {
      const ang = this.slotAngle(i);
      const x = Math.cos(ang) * ICON_R, y = Math.sin(ang) * ICON_R;
      const slot = a.slots[i];
      if (!slot) {
        this.ui.add(hud.add.text(x, y, 'vide', style(16, '#777777')).setOrigin(0.5));
        continue;
      }
      const def = WEAPONS[slot.id];
      this.ui.add(this.icon(hud, x, y - 14, def));
      this.ui.add(hud.add.text(x, y + 16, def.name, style(15)).setOrigin(0.5));
      const ammo = a.ammoOf(i);
      this.ui.add(hud.add.text(x, y + 36, `${ammo}`, style(18, ammo > 0 ? '#ffd23f' : '#ff5555')).setOrigin(0.5));
    }

    if (this.mode === 'swap') {
      const def = WEAPONS[this.pickup.weaponId];
      this.ui.add(this.icon(hud, 0, -18, def));
      this.ui.add(hud.add.text(0, 14, 'Annuler', style(16, '#ff9999')).setOrigin(0.5));
      this.ui.add(hud.add.text(0, -OUTER - 40,
        `Inventaire plein ! Clique l'arme à lâcher pour prendre : ${def.name} (${this.pickup.ammo})`, style(20, '#ffd23f')).setOrigin(0.5));
    } else {
      this.ui.add(this.icon(hud, 0, -10, WEAPONS.fist));
      this.ui.add(hud.add.text(0, 20, 'Poings', style(15)).setOrigin(0.5));
      this.ui.add(hud.add.text(0, -OUTER - 30, 'Relâche Q pour choisir', style(20, '#9be7ff')).setOrigin(0.5));
    }

    this.ui.setScale(0.85).setAlpha(0);
    hud.tweens.add({ targets: this.ui, scale: 1, alpha: 1, duration: 120, ease: 'Back.easeOut' });
  }

  icon(hud, x, y, def) {
    const img = hud.add.image(x, y, def.sprite).setTint(def.tint);
    const fit = Math.min(64 / img.width, 34 / img.height, 3);
    return img.setScale(fit);
  }

  draw(hovered) {
    const g = this.gfx;
    const step = (Math.PI * 2) / MAX_WEAPONS;
    const current = this.arsenal.current;
    g.clear();
    g.fillStyle(0x000000, 0.55).fillCircle(0, 0, OUTER + 6);

    for (let i = 0; i < MAX_WEAPONS; i++) {
      const start = this.slotAngle(i) - step / 2 + 0.02, end = this.slotAngle(i) + step / 2 - 0.02;
      const isHover = hovered === i;
      const color = isHover ? (this.mode === 'swap' ? 0xcc3333 : 0x3a8fd9) : i === current ? 0x2f5f2f : 0x2a2a2a;
      g.fillStyle(color, isHover ? 0.95 : 0.8);
      g.beginPath();
      g.arc(0, 0, OUTER, start, end, false);
      g.arc(0, 0, INNER + 6, end, start, true);
      g.closePath();
      g.fillPath();
      if (i === current) g.lineStyle(3, 0x66dd66).strokePath();
      if (this.arsenal.slots[i]) {
        g.fillStyle(0xffffff, 0.18).fillCircle(Math.cos(this.slotAngle(i)) * ICON_R, Math.sin(this.slotAngle(i)) * ICON_R - 14, 24);
      }
    }

    const centerColor = hovered === -1 ? (this.mode === 'swap' ? 0x884444 : 0x3a8fd9) : current === -1 ? 0x2f5f2f : 0x2a2a2a;
    g.fillStyle(centerColor, 0.95).fillCircle(0, 0, INNER);
    if (current === -1 && this.mode !== 'swap') g.lineStyle(3, 0x66dd66).strokeCircle(0, 0, INNER);
  }
}

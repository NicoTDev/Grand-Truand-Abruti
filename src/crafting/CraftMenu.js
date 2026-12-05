import * as Phaser from 'phaser';
import { WEAPONS } from '../weapons/weaponTypes.js';
import { ensureWeaponTextures } from '../weapons/sprites.js';
import { MATERIALS, RECIPES } from './recipes.js';
import { ensureCraftTextures } from './craftSprites.js';

// Menu de l'établi, dessiné dans la scène 'hud'. Clic sur une recette = fabriquer. E ou Échap = fermer.
const X = 220, Y = 60, W = 840, H = 600, ROW = 50;
const font = (size, color = '#ffffff') => ({ fontFamily: 'monospace', fontSize: size, color, stroke: '#000000', strokeThickness: 4 });

export default class CraftMenu {
  constructor(crafting) {
    this.crafting = crafting;
    this.scene = crafting.scene;
    this.isOpen = false;
    this.bench = null;
    this.esc = this.scene.input.keyboard.addKey('ESC');

    const onUpdate = () => this.update();
    this.scene.events.on('update', onUpdate);
    this.scene.events.once('shutdown', () => {
      this.scene.events.off('update', onUpdate);
      this.close();
    });
  }

  get hud() { return this.scene.scene.get('hud'); }

  toggle(bench) {
    if (this.isOpen) return this.close();
    if (!this.hud?.sys.isActive()) return;
    this.bench = bench;
    this.isOpen = true;
    this.refresh();
    this.scene.sound.play('click_003', { volume: 0.4 });
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.bench = null;
    this.ui?.destroy();
    this.ui = null;
  }

  update() {
    if (!this.isOpen) return;
    const p = this.crafting.player;
    const gone = !this.bench?.active || p.car || this.scene.dead || p.distanceTo(this.bench) > 140;
    if (gone || Phaser.Input.Keyboard.JustDown(this.esc)) this.close();
  }

  refresh() {
    ensureWeaponTextures(this.scene);
    ensureCraftTextures(this.scene);
    this.ui?.destroy();
    const hud = this.hud;
    const c = this.crafting;
    const ui = this.ui = hud.add.container(0, 0).setDepth(110);
    const add = (o) => { ui.add(o); return o; };

    add(hud.add.rectangle(X, Y, W, H, 0x101418, 0.92).setOrigin(0).setStrokeStyle(3, 0xffc93c));
    add(hud.add.text(X + 20, Y + 14, 'ÉTABLI — Fabrication', font(26, '#ffc93c')));
    add(hud.add.text(X + W - 20, Y + 20, 'Clique une recette · E / Échap : fermer', font(14, '#aaaaaa')).setOrigin(1, 0));

    Object.entries(MATERIALS).forEach(([id, m], i) => {
      const mx = X + 45 + i * 98, my = Y + 75;
      add(hud.add.image(mx + 14, my + 14, m.sprite).setScale(1.2));
      const n = c.materials[id];
      add(hud.add.text(mx + 34, my + 2, `${n}`, font(20, n > 0 ? '#ffffff' : '#666666')));
      add(hud.add.text(mx + 14, my + 34, m.name, font(12, '#bbbbbb')).setOrigin(0.5, 0));
    });

    RECIPES.forEach((recipe, i) => {
      const ry = Y + 140 + i * ROW;
      const ok = c.canCraft(recipe);
      const isAmmo = recipe.weapon === 'ammo';
      const def = isAmmo ? null : WEAPONS[recipe.weapon];

      const row = add(hud.add.rectangle(X + 16, ry, W - 32, ROW - 6, ok ? 0x23452a : 0x24282d, 0.95).setOrigin(0)
        .setStrokeStyle(1, ok ? 0x66dd66 : 0x3a3f45));
      row.setInteractive({ useHandCursor: ok });
      row.on('pointerover', () => row.setFillStyle(ok ? 0x2f6b3a : 0x2c3137, 1));
      row.on('pointerout', () => row.setFillStyle(ok ? 0x23452a : 0x24282d, 0.95));
      row.on('pointerdown', () => { if (c.craft(recipe)) hud.time.delayedCall(0, () => this.isOpen && this.refresh()); });

      if (isAmmo) add(hud.add.image(X + 56, ry + 22, 'bullet').setScale(2.5).setTint(0xd4a017));
      else {
        const icon = add(hud.add.image(X + 56, ry + 22, def.sprite).setTint(def.tint));
        icon.setScale(Math.min(56 / icon.width, 30 / icon.height, 2.5));
      }
      const label = isAmmo ? `Munitions (${c.arsenal.current < 0 ? 'prends une arme' : c.arsenal.def.name})` : def.name;
      add(hud.add.text(X + 100, ry + 12, label, font(18, ok ? '#ffffff' : '#999999')));

      Object.entries(recipe.cost).forEach(([id, n], k) => {
        const cx = X + 400 + k * 85;
        add(hud.add.image(cx, ry + 22, MATERIALS[id].sprite));
        const have = c.materials[id];
        add(hud.add.text(cx + 16, ry + 12, `${have}/${n}`, font(15, have >= n ? '#7dff8a' : '#ff6b6b')));
      });
    });
  }
}

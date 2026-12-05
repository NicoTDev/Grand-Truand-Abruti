import * as Phaser from 'phaser';
import Entity from '../Entity.js';
import { ensureCraftTextures } from './craftSprites.js';

// Un établi : E à côté pour ouvrir le menu de fabrication.
export default class Workbench extends Entity {
  static sprite = 'gen_workbench';

  constructor(scene, x, y) {
    ensureCraftTextures(scene);
    super(scene, x, y);
    this.setDepth(3);
    this.glow = scene.add.image(x, y, 'light_01').setTint(0xffc93c).setBlendMode(Phaser.BlendModes.ADD).setScale(0.8).setAlpha(0.35).setDepth(2);
    this.label = scene.add.text(x, y - 34, 'ÉTABLI (E)', {
      fontFamily: 'monospace', fontSize: 14, color: '#ffc93c', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(20);
  }

  onInteract(player) {
    player.arsenal?.crafting?.menu.toggle(this);
  }

  destroy(fromScene) {
    this.glow?.destroy();
    this.label?.destroy();
    super.destroy(fromScene);
  }
}

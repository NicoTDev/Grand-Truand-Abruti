import Entity from '../Entity.js';
import { MATERIALS, COP_DROP_CHANCE, randomMaterial } from './recipes.js';
import { ensureCraftTextures } from './craftSprites.js';
import { pickupGlow } from '../weapons/effects.js';

// Un matériau au sol : le joueur le ramasse en passant dessus.
// lifetime en ms (0 = reste pour toujours).
export default class MaterialPickup extends Entity {
  static sprite = 'mat_scrap';

  constructor(scene, x, y, materialId, lifetime = 0) {
    ensureCraftTextures(scene);
    super(scene, x, y);
    this.materialId = materialId;
    this.setTexture(MATERIALS[materialId].sprite).setDepth(4);
    const r = 14;
    this.body.setCircle(r, this.width / 2 - r, this.height / 2 - r);
    this.glow = pickupGlow(scene, x, y, 0x9be7ff).setScale(0.35);
    this.bob = scene.tweens.add({ targets: this, y: y - 4, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (lifetime) scene.time.delayedCall(lifetime, () => this.active && this.destroy());
  }

  onTouch(other) {
    const crafting = other.isPlayer && other.arsenal?.crafting;
    if (!crafting) return;
    crafting.addMaterial(this.materialId, 1);
    this.destroy();
  }

  destroy(fromScene) {
    this.bob?.remove();
    this.glow?.destroy();
    super.destroy(fromScene);
  }
}

export function dropMaterial(scene, x, y, chance = COP_DROP_CHANCE) {
  if (Math.random() >= chance) return null;
  return new MaterialPickup(scene, x, y, randomMaterial('copWeight'), 30000);
}

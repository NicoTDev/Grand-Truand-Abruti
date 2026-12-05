import Entity from '../../Entity.js';

// Capsule de retour posée sur l'aire d'alunissage : E à côté = retour sur Terre.
// Pas de symbole et hors de src/entities/ : jamais placée par map.js, seulement par MoonMap.
export default class MoonCapsule extends Entity {
  static sprite = 'moon_capsule';
  static symbol = null;
  static hp = Infinity;
  static solid = false;

  constructor(scene, x, y, onUse) {
    super(scene, x, y);
    this.onUse = onUse;
    this.setDepth(8).setScale(1.2);
    this.body.setImmovable(true);
  }

  onUpdate() {
    this.body?.setVelocity(0, 0);
  }

  onInteract(player) {
    this.onUse?.(player);
  }
}

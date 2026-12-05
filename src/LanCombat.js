export default class LanCombat {
  constructor(scene, multiplayer) {
    this.scene = scene;
    this.multiplayer = multiplayer;
  }

  update() {
    const bullets = this.scene.entities.getChildren();
    for (const bullet of bullets) {
      if (!bullet.active || bullet.owner !== this.scene.player || !Number.isFinite(bullet.damage)) continue;
      for (const [peerId, player] of this.scene.remotePlayers) {
        if (!player.active || !this.overlaps(bullet, player)) continue;
        this.multiplayer.sendHit(peerId, bullet.damage);
        bullet.destroy();
        break;
      }
    }
  }

  overlaps(bullet, player) {
    const bulletRadius = Math.min(bullet.displayWidth, bullet.displayHeight) * 0.4;
    const playerRadius = Math.min(player.displayWidth, player.displayHeight) * 0.4;
    const dx = bullet.x - player.x;
    const dy = bullet.y - player.y;
    return dx * dx + dy * dy <= (bulletRadius + playerRadius) ** 2;
  }

  receiveHit(targetPeerId, damage, fromPeerId) {
    if (targetPeerId !== this.multiplayer.peerId || !Number.isFinite(damage) || damage <= 0) return;
    this.scene.player.onHit?.(damage, { isPlayer: true, peerId: fromPeerId });
  }
}
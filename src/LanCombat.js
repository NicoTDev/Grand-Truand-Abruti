export default class LanCombat {
  constructor(scene, multiplayer) {
    this.scene = scene;
    this.multiplayer = multiplayer;
    this.remoteBullets = new Set();
  }

  update(delta = 0) {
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

    const elapsed = Number.isFinite(delta) ? Math.max(delta, 0) : 0;
    for (const bullet of this.remoteBullets) {
      const movement = Math.max(0, Math.min(elapsed, 1000 - bullet.age)) * 0.9;
      const steps = Math.ceil(movement / 8);
      const startX = bullet.image.x;
      const startY = bullet.image.y;
      const distanceX = Math.cos(bullet.angle) * movement;
      const distanceY = Math.sin(bullet.angle) * movement;
      let hitObstacle = false;
      for (let step = 0; step < steps; step++) {
        const progress = (step + 1) / steps;
        bullet.image.x = startX + distanceX * progress;
        bullet.image.y = startY + distanceY * progress;
        if (this.collidesWithObstacle(bullet.image)) {
          hitObstacle = true;
          break;
        }
      }
      bullet.age += elapsed;
      if (hitObstacle || this.collidesWithPlayer(bullet) || bullet.age >= 1000) {
        bullet.image.destroy();
        this.remoteBullets.delete(bullet);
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

  collidesWithPlayer(bullet) {
    if (this.scene.player.active && this.overlaps(bullet.image, this.scene.player)) return true;
    for (const [peerId, player] of this.scene.remotePlayers) {
      if (peerId !== bullet.peerId && player.active && this.overlaps(bullet.image, player)) return true;
    }
    return false;
  }

  collidesWithObstacle(bullet) {
    for (const wall of this.scene.walls?.getChildren() ?? []) {
      if (wall.active && this.overlapsObstacle(bullet, wall)) return true;
    }
    for (const entity of this.scene.entities.getChildren()) {
      if (entity.active && (entity.solid || entity.isWall) && this.overlapsObstacle(bullet, entity)) return true;
    }
    return false;
  }

  overlapsObstacle(bullet, obstacle) {
    const bulletRadius = Math.min(bullet.displayWidth, bullet.displayHeight) * 0.4;
    const body = obstacle.body;
    const centerX = body?.center.x ?? obstacle.x;
    const centerY = body?.center.y ?? obstacle.y;

    if (body?.isCircle) {
      const dx = bullet.x - centerX;
      const dy = bullet.y - centerY;
      return dx * dx + dy * dy <= (bulletRadius + body.radius) ** 2;
    }

    const halfWidth = (body?.width ?? obstacle.displayWidth) / 2;
    const halfHeight = (body?.height ?? obstacle.displayHeight) / 2;
    const closestX = Math.max(centerX - halfWidth, Math.min(bullet.x, centerX + halfWidth));
    const closestY = Math.max(centerY - halfHeight, Math.min(bullet.y, centerY + halfHeight));
    const dx = bullet.x - closestX;
    const dy = bullet.y - closestY;
    return dx * dx + dy * dy <= bulletRadius ** 2;
  }

  receiveHit(targetPeerId, damage, fromPeerId) {
    if (targetPeerId !== this.multiplayer.peerId || !Number.isFinite(damage) || damage <= 0) return;
    this.scene.player.onHit?.(damage, { isPlayer: true, peerId: fromPeerId });
  }

  receiveBullet(peerId, x, y, angle) {
    if (typeof peerId !== 'string' || peerId === this.multiplayer.peerId
      || ![x, y, angle].every(Number.isFinite)) return;
    const image = this.scene.add.image(x, y, 'bullet').setRotation(angle).setDepth(5);
    this.remoteBullets.add({ peerId, image, angle, age: 0 });
  }

  removePeer(peerId) {
    for (const bullet of this.remoteBullets) {
      if (bullet.peerId !== peerId) continue;
      bullet.image.destroy();
      this.remoteBullets.delete(bullet);
    }
  }

  dispose() {
    for (const bullet of this.remoteBullets) bullet.image.destroy();
    this.remoteBullets.clear();
  }
}
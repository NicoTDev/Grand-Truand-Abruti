import * as Phaser from 'phaser';

// Repères des établis sur le radar (losange orange), collés au bord quand ils sont hors du radar.
// Dessinés dans la scène 'hud' par-dessus le radar, avec la même position et le même zoom que lui.
const RADAR = { x: 20, y: 720 - 20 - 14 - 160, w: 250, h: 160 };
const COLOR = 0xff9a1f;

export default class WorkbenchMarkers {
  constructor(crafting) {
    this.crafting = crafting;
    this.scene = crafting.scene;
    const onUpdate = () => this.draw();
    this.scene.events.on('update', onUpdate);
    this.scene.events.once('shutdown', () => {
      this.scene.events.off('update', onUpdate);
      this.g?.destroy();
    });
  }

  draw() {
    const hud = this.scene.scene.get('hud');
    const benches = this.crafting.benches;
    if (!hud?.sys.isActive() || !benches) return;
    if (!this.g || !this.g.scene) this.g = hud.add.graphics().setDepth(5);
    const g = this.g.clear();

    const p = this.crafting.player;
    const radarCam = this.scene.cameras.cameras.find((c) => c !== this.scene.cameras.main);
    const zoom = radarCam?.zoom ?? 0.1;
    const { x, y, w, h } = RADAR;
    const cx = x + w / 2, cy = y + h / 2;
    const pulse = 4.5 + Math.sin(this.scene.time.now / 250);

    for (const bench of benches) {
      if (!bench.active) continue;
      const bx = Phaser.Math.Clamp(cx + (bench.x - p.x) * zoom, x + 7, x + w - 7);
      const by = Phaser.Math.Clamp(cy + (bench.y - p.y) * zoom, y + 7, y + h - 7);
      const s = pulse;
      g.fillStyle(0x000000, 1).fillTriangle(bx, by - s - 2, bx + s + 2, by, bx - s - 2, by)
        .fillTriangle(bx, by + s + 2, bx + s + 2, by, bx - s - 2, by);
      g.fillStyle(COLOR, 1).fillTriangle(bx, by - s, bx + s, by, bx - s, by)
        .fillTriangle(bx, by + s, bx + s, by, bx - s, by);
    }
  }
}

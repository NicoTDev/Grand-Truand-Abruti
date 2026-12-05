// Icônes des matériaux et de l'établi, dessinées en code.

function draw(scene, key, w, h, paint) {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  paint(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

export function ensureCraftTextures(scene) {
  draw(scene, 'mat_scrap', 28, 28, (g) => {
    g.fillStyle(0x5c636b).fillTriangle(2, 20, 14, 4, 20, 22);
    g.fillStyle(0x8a939c).fillRect(10, 12, 15, 10);
    g.fillStyle(0xb5651d).fillRect(12, 14, 4, 3).fillRect(19, 18, 3, 2);
    g.lineStyle(1, 0x2b2f33).strokeRect(10, 12, 15, 10);
  });
  draw(scene, 'mat_spring', 28, 28, (g) => {
    g.lineStyle(3, 0xc0c6cc);
    g.beginPath();
    g.moveTo(4, 14);
    for (let i = 0; i < 6; i++) g.lineTo(7 + i * 3.5, i % 2 ? 6 : 22);
    g.lineTo(25, 14);
    g.strokePath();
  });
  draw(scene, 'mat_powder', 28, 28, (g) => {
    g.fillStyle(0x3b3b3b).fillRoundedRect(5, 7, 18, 19, 4);
    g.fillStyle(0x222222).fillRect(9, 3, 10, 5);
    g.fillStyle(0xd22b2b).fillRect(5, 13, 18, 7);
    g.fillStyle(0xffffff).fillRect(11, 15, 6, 3);
  });
  draw(scene, 'mat_pipe', 28, 28, (g) => {
    g.fillStyle(0x6f7a80).fillRect(2, 10, 24, 9);
    g.fillStyle(0x9aa6ad).fillRect(2, 10, 24, 3);
    g.fillStyle(0x4a5257).fillRect(0, 8, 4, 13).fillRect(24, 8, 4, 13);
  });
  draw(scene, 'mat_circuit', 28, 28, (g) => {
    g.fillStyle(0x1f7a3a).fillRect(2, 4, 24, 20);
    g.fillStyle(0x111111).fillRect(10, 10, 8, 8);
    g.lineStyle(1, 0xf2c94c);
    g.lineBetween(4, 8, 10, 8).lineBetween(18, 14, 25, 14).lineBetween(14, 18, 14, 23).lineBetween(4, 20, 10, 16);
    g.fillStyle(0xf2c94c).fillCircle(4, 8, 1.5).fillCircle(25, 14, 1.5).fillCircle(14, 23, 1.5);
  });
  draw(scene, 'mat_magnet', 28, 28, (g) => {
    g.lineStyle(7, 0xd22b2b);
    g.beginPath();
    g.arc(14, 13, 8, Math.PI, 0, true);
    g.strokePath();
    g.fillStyle(0xd22b2b).fillRect(2.5, 4, 7, 9).fillRect(18.5, 4, 7, 9);
    g.fillStyle(0xdddddd).fillRect(2.5, 2, 7, 4).fillRect(18.5, 2, 7, 4);
  });
  draw(scene, 'mat_explosive', 28, 28, (g) => {
    g.fillStyle(0xb3261e).fillRoundedRect(3, 8, 7, 18, 2).fillRoundedRect(11, 8, 7, 18, 2).fillRoundedRect(19, 8, 7, 18, 2);
    g.fillStyle(0x222222).fillRect(3, 15, 23, 3);
    g.lineStyle(2, 0xdddddd).lineBetween(14, 8, 18, 1);
    g.fillStyle(0xffb347).fillCircle(18, 1.5, 1.5);
  });
  draw(scene, 'mat_cell', 28, 28, (g) => {
    g.fillStyle(0x2b2f3a).fillRoundedRect(4, 5, 20, 21, 3);
    g.fillStyle(0x50586b).fillRect(10, 2, 8, 4);
    g.fillStyle(0x33e0ff).fillRect(8, 9, 12, 3).fillRect(8, 14, 12, 3).fillRect(8, 19, 12, 3);
  });

  draw(scene, 'gen_workbench', 60, 40, (g) => {
    g.fillStyle(0x5a3a1e).fillRect(0, 4, 60, 32);
    g.fillStyle(0x8b5a2b).fillRect(2, 6, 56, 28);
    g.lineStyle(1, 0x5a3a1e);
    for (let y = 13; y < 34; y += 7) g.lineBetween(2, y, 58, y);
    g.fillStyle(0x777777).fillRect(8, 10, 16, 4).fillRect(20, 8, 4, 8);
    g.fillStyle(0xd22b2b).fillRect(34, 20, 14, 5);
    g.fillStyle(0xbbbbbb).fillRect(48, 21, 8, 3);
    g.fillStyle(0x333333).fillCircle(44, 11, 4);
    g.fillStyle(0xf2c94c).fillRect(10, 24, 8, 6);
  });
}

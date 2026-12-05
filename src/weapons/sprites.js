// SPRITES DESSINÉS EN CODE pour ce qui n'existe pas dans bibliotheque/ (missile, bazooka, railgun).
// Tous pointent vers la droite (rotation 0). Créés une seule fois, au premier besoin.

function draw(scene, key, w, h, paint) {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  paint(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

export function ensureWeaponTextures(scene) {
  // Missile : ailerons rouges, corps gris, bande blanche, ogive rouge
  draw(scene, 'gen_missile', 36, 16, (g) => {
    g.fillStyle(0x8b1a1a).fillTriangle(0, 0, 10, 5, 4, 6).fillTriangle(0, 16, 10, 11, 4, 10);
    g.fillStyle(0x6b6b6b).fillRect(3, 5, 23, 6);
    g.fillStyle(0x9a9a9a).fillRect(3, 5, 23, 2);
    g.fillStyle(0xffffff).fillRect(18, 5, 3, 6);
    g.fillStyle(0xd22b2b).fillTriangle(26, 5, 36, 8, 26, 11);
    g.fillStyle(0xffb347).fillRect(0, 6, 3, 4);   // tuyère
  });

  // Bazooka : gros tube vert kaki avec poignée et viseur
  draw(scene, 'gen_bazooka', 48, 18, (g) => {
    g.fillStyle(0x3d5a1e).fillRect(0, 4, 48, 10);
    g.fillStyle(0x5f8a2e).fillRect(0, 4, 48, 3);
    g.fillStyle(0x2a2a2a).fillRect(0, 3, 4, 12).fillRect(44, 3, 4, 12);
    g.fillStyle(0x222222).fillRect(18, 13, 4, 5).fillRect(28, 13, 3, 4);
    g.fillStyle(0x111111).fillRect(22, 0, 6, 4);
    g.fillStyle(0xd22b2b).fillTriangle(48, 6, 48, 12, 44, 9);
  });

  draw(scene, 'gen_fist', 30, 26, (g) => {
    g.fillStyle(0x7a4a2a).fillRoundedRect(2, 4, 24, 20, 6);
    g.fillStyle(0xf1c27d).fillRoundedRect(3, 5, 22, 18, 5);
    g.fillStyle(0xe0a96d);
    for (let y = 6; y < 22; y += 5) g.fillCircle(24, y + 2, 3);
    g.fillStyle(0xf1c27d).fillRoundedRect(6, 18, 14, 7, 3);
    g.lineStyle(1, 0x7a4a2a).strokeRoundedRect(6, 18, 14, 7, 3);
  });

  // Trace de brûlure au sol (cercles noirs de plus en plus opaques vers le centre)
  draw(scene, 'gen_scorch', 160, 160, (g) => {
    for (let r = 80; r > 10; r -= 10) g.fillStyle(0x111111, 0.12).fillCircle(80 + (r % 7) - 3, 80 + (r % 5) - 2, r);
  });

  // Railgun : canon futuriste avec bobines lumineuses
  draw(scene, 'gen_railgun', 46, 16, (g) => {
    g.fillStyle(0x2b2f3a).fillRect(0, 4, 30, 9);
    g.fillStyle(0x50586b).fillRect(28, 3, 18, 3).fillRect(28, 10, 18, 3);
    g.fillStyle(0x33e0ff);
    for (let x = 31; x < 46; x += 5) g.fillRect(x, 6, 2, 4);
    g.fillStyle(0x1a1d24).fillRect(10, 12, 5, 4);
    g.fillStyle(0x33e0ff).fillRect(4, 6, 18, 2);
  });
}

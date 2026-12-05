// Textures dessinées en code (dégradés pour les lumières, gouttes de pluie).
// Préfixe « fx_ » : aucun fichier de bibliotheque/ ne porte ces noms.

function canvasTexture(scene, key, w, h, draw) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  draw(tex.getContext(), w, h);
  tex.refresh();
}

export function makeTextures(scene) {
  // halo rond : lampadaires, explosions, gyrophares…
  canvasTexture(scene, 'fx_glow', 256, 256, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.2, 'rgba(255,255,255,0.75)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, w);
  });

  // faisceau de phare : part du bord gauche (milieu) et s'ouvre vers la droite
  canvasTexture(scene, 'fx_cone', 512, 256, (ctx, w, h) => {
    if ('filter' in ctx) ctx.filter = 'blur(10px)';
    const g = ctx.createRadialGradient(0, h / 2, 0, 0, h / 2, w);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(4, h / 2 - 6);
    ctx.lineTo(w - 20, 24);
    ctx.quadraticCurveTo(w, h / 2, w - 20, h - 24);
    ctx.lineTo(4, h / 2 + 6);
    ctx.closePath();
    ctx.fill();
  });

  // goutte de pluie (trait vertical)
  canvasTexture(scene, 'fx_drop', 3, 40, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(200,220,255,0)');
    g.addColorStop(1, 'rgba(220,235,255,0.9)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

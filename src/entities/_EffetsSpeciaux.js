import Effects from '../fx/Effects.js';

// ⚠ Ce fichier n'est PAS une entité.
// GameScene importe automatiquement tout ce qui est dans src/entities/ : on en profite pour brancher
// les effets spéciaux (src/fx/) SANS modifier aucun autre fichier. Pas de symbole → jamais placé sur la carte.
// Pour tout désactiver : supprimer ce fichier (le dossier src/fx/ ne sera alors plus utilisé).
// En jeu : F2 change la qualité des effets.
export default class EffetsSpeciaux {
  static symbol = null;
}

// window.game est créé par main.js juste après le chargement des modules : on l'attend.
(function waitForGame() {
  const scene = window.game?.scene?.getScene?.('game');
  if (!scene) return requestAnimationFrame(waitForGame);
  const start = () => {
    try {
      new Effects(scene);
    } catch (err) {
      console.warn('Effets spéciaux désactivés :', err);   // le jeu continue sans effets
    }
  };
  scene.sys.events.on('create', start);           // à chaque (re)démarrage de la scène
  if (scene.sys.isActive() && scene.player) start();
})();

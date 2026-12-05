import InfiniteWorld from '../world/InfiniteWorld.js';
import patchEffects from '../world/patchEffects.js';

// ⚠ Ce fichier n'est PAS une entité.
// GameScene importe automatiquement tout ce qui est dans src/entities/ : on en profite pour remplacer
// la carte fixe (map.js) par le MONDE INFINI procédural (src/world/), SANS modifier aucun autre fichier.
// Pas de symbole → jamais placé sur la carte.
//
// Désactiver : ajouter ?monde=off à l'adresse du jeu (ou supprimer ce fichier).
// Changer de monde : ?monde=n'importe-quel-texte (même texte = même monde, pour tous les joueurs).
export default class MondeInfini {
  static symbol = null;
}

patchEffects();

// window.game est créé par main.js juste après le chargement des modules : on l'attend.
(function waitForGame() {
  const scene = window.game?.scene?.getScene?.('game');
  if (!scene) return requestAnimationFrame(waitForGame);
  scene.sys.events.on('create', () => InfiniteWorld.ensure(scene));   // à chaque (re)démarrage
  if (scene.sys.isActive() && scene.player) InfiniteWorld.ensure(scene);
})();

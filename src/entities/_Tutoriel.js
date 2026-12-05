import TutorialScene, { TUTORIAL_KEY, tutorialSeen } from '../tutorial/TutorialScene.js';

// ⚠ Ce fichier n'est PAS une entité : GameScene importe tout src/entities/, on en profite pour
// ajouter le tutoriel (src/tutorial/) sans modifier d'autre fichier. Pas de symbole → jamais sur la carte.
// Affiché au premier lancement ; H pour le rouvrir.
export default class Tutoriel {
  static symbol = null;
}

function openTutorial(game) {
  if (!game.scene.getScene(TUTORIAL_KEY)) game.scene.add(TUTORIAL_KEY, TutorialScene, false);
  if (!game.scene.isActive(TUTORIAL_KEY)) game.scene.start(TUTORIAL_KEY);
}

(function waitForGame() {
  const game = window.game;
  const scene = game?.scene?.getScene?.('game');
  if (!scene) return requestAnimationFrame(waitForGame);

  if (!tutorialSeen()) {
    if (scene.sys.isActive()) openTutorial(game);
    else scene.sys.events.once('create', () => openTutorial(game));
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.key.toLowerCase() !== 'h') return;
    if (game.scene.isActive(TUTORIAL_KEY)) game.scene.getScene(TUTORIAL_KEY).close();
    else if (game.scene.isActive('game')) openTutorial(game);
  });
})();

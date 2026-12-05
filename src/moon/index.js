import MoonMap from './phaser/MoonMap.js';
import { isQuestListener } from './interfaces.js';

export { default as MoonMap } from './phaser/MoonMap.js';
export { default as MoonTerrainGenerator } from './core/MoonTerrainGenerator.js';
export { default as MoonEnvironmentManager } from './phaser/MoonEnvironmentManager.js';
export { default as WorldMapManager } from './core/WorldMapManager.js';
export { default as WorldTransitionManager } from './core/WorldTransitionManager.js';
export { default as WorldState } from './core/WorldState.js';
export * from './interfaces.js';

// Point d'entrée du module Lune : une seule MoonMap par scène de jeu, créée au premier appel.
//   const moon = getMoonAPI(scene);
//   if (moon.canLoadMoon()) moon.loadMoon();
//   moon.returnToEarth();
export function getMoonAPI(scene, { seed = 'LUNE', quests = null } = {}) {
  if (!scene) throw new Error('getMoonAPI : il faut la scène de jeu.');
  const map = scene.moonMap instanceof MoonMap ? scene.moonMap : (scene.moonMap = new MoonMap(scene, { seed }));
  if (quests && isQuestListener(quests) && !map.questHooked) {
    map.questHooked = true;
    for (const ev of ['moon:arrived', 'moon:left', 'moon:poi-discovered']) map.on(ev, (data) => quests.notify(ev, data ?? {}));
  }
  return {
    canLoadMoon: () => map.canLoadMoon(),
    loadMoon: () => map.loadMoon(),
    returnToEarth: () => map.returnToEarth(),
    isOnMoon: () => map.isOnMoon(),
    lastError: () => map.lastError,
    on: (event, fn) => map.on(event, fn),
    pointsOfInterest: () => map.pointsOfInterest(),
    futureSlots: (kind) => map.futureSlots(kind),
    savedState: () => JSON.parse(JSON.stringify(map.state.data)),
  };
}

export default getMoonAPI;

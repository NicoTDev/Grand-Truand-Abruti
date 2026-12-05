// INTERFACES PUBLIQUES du module Lune, et interfaces LOCALES pour les modules des autres agents.
// Aucune classe des autres agents n'est importée : on vérifie seulement la forme des objets (duck typing).

/**
 * Moon API (contrat commun, utilisé par le module de lancement / RocketManager).
 * @typedef {object} MoonAPI
 * @property {() => boolean} canLoadMoon   vrai si la Lune peut être chargée maintenant
 * @property {() => boolean} loadMoon      emmène le joueur sur la Lune ; faux en cas de refus (voir lastError)
 * @property {() => boolean} returnToEarth ramène le joueur sur Terre ; faux s'il n'est pas sur la Lune
 * @property {() => boolean} isOnMoon
 * @property {() => (string|null)} lastError  raison du dernier refus
 * @property {(event: string, fn: Function) => Function} on   'moon:arrived' · 'moon:left' · 'moon:poi-discovered'
 * @property {() => object[]} pointsOfInterest
 * @property {(kind?: string) => object[]} futureSlots   emplacements réservés : 'base' · 'science' · 'resource' · 'vehicle' · 'mission'
 */
export const MOON_API_METHODS = ['canLoadMoon', 'loadMoon', 'returnToEarth'];

/**
 * Monde géré par WorldMapManager.
 * @typedef {object} WorldAdapter
 * @property {string} id
 * @property {() => {ok: boolean, reason?: string}} canEnter
 * @property {(ctx: {position: ({tx:number,ty:number}|null), from: (string|null)}) => void} enter
 * @property {() => ({tx:number,ty:number}|null)} leave
 * @property {() => ({tx:number,ty:number}|null)} [playerTile]
 */
export const WORLD_ADAPTER_METHODS = ['canEnter', 'enter', 'leave'];

/**
 * Interface LOCALE attendue du module de quêtes (QuestManager, agent 2). Facultative :
 * si un objet de cette forme est donné à getMoonAPI(scene, { quests }), il est prévenu des découvertes lunaires.
 * @typedef {object} QuestListener
 * @property {(event: string, data: object) => void} notify
 */
export const QUEST_LISTENER_METHODS = ['notify'];

export function implementsAll(obj, methods) {
  return !!obj && methods.every((m) => typeof obj[m] === 'function');
}

export function isMoonAPI(obj) { return implementsAll(obj, MOON_API_METHODS); }
export function isWorldAdapter(obj) { return !!obj && typeof obj.id === 'string' && implementsAll(obj, WORLD_ADAPTER_METHODS); }
export function isQuestListener(obj) { return implementsAll(obj, QUEST_LISTENER_METHODS); }

export const DEFAULT_PORTRAIT = 'hitman1_stand';

export const questNpcs = {
  'point-de-chute': { name: 'Marc-Phillipe Parent', portrait: 'Gray-Streaked Bearded Man Sprite', sprite: 'old_man', site: 'hub' },
  'reglement-de-comptes': { name: 'Innocent Kamwa', portrait: 'Confident Pixel Art Man in Houndstooth Blazer', sprite: 'pedestrian1' },
  'le-dernier-pari': { name: 'Ronald Beaubrun', portrait: 'Smiling Pixel Art Man in Checked Suit', sprite: 'pedestrian2' },
  'frequence-inconnue': { name: 'Xavier Maldague', portrait: 'Pixel-Art Lab Coat Portrait', sprite: 'pedestrian3' },
  'temoin-genant': { name: 'L’inspecteur', portrait: 'hitman1_stand', sprite: 'cop' },
  'operation-fantome': { name: 'Thierry Eude', portrait: 'Pixel Art Portrait of a Confident Man', sprite: 'player' },
};

export const npcSources = {
  missionGiver: { name: 'Le vieux', entityClass: 'MissionGiver', symbol: 'M', textures: ['old_man'] },
  pedestrian: { name: 'Pedestrian', entityClass: 'Pedestrian', symbol: 'p', textures: ['pedestrian1', 'pedestrian2', 'pedestrian3'] },
  cop: { name: 'Cop', entityClass: 'Cop', symbol: 'K', textures: ['cop'] },
};

export class NpcRegistry {
  #byId = new Map();
  #byEntity = new WeakMap();

  register({ id, mesh, name, sprite = DEFAULT_PORTRAIT, conversations = [] }) {
    if (!id || !name || !mesh || this.#byId.has(id) || this.#byEntity.has(mesh)) {
      throw new Error('Le PNJ doit avoir un identifiant et une entité uniques, ainsi qu’un nom.');
    }
    const npc = { id, mesh, name, sprite, conversations };
    Object.defineProperty(npc, 'missionIds', {
      enumerable: true,
      get: () => [...new Set(npc.conversations.map(({ questId }) => questId).filter(id => id != null))],
    });
    this.#byId.set(id, npc);
    this.#byEntity.set(mesh, npc);
    return npc;
  }

  get(id) { return this.#byId.get(id); }
  forEntity(mesh) { return this.#byEntity.get(mesh); }

  unregister(id) {
    const npc = this.get(id);
    if (!npc) return false;
    this.#byEntity.delete(npc.mesh);
    return this.#byId.delete(id);
  }

  replaceMesh(id, mesh) {
    const npc = this.get(id);
    if (!npc || !mesh || this.#byEntity.has(mesh)) return false;
    this.#byEntity.delete(npc.mesh);
    npc.mesh = mesh;
    this.#byEntity.set(mesh, npc);
    return true;
  }
}

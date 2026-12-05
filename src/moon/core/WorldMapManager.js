// REGISTRE DES MONDES : sait quels mondes existent et lequel est actif. Sans Phaser.
//
// Un monde est un objet qui respecte l'interface WorldAdapter (voir interfaces.js) :
//   id                  'earth', 'moon'…
//   canEnter()          → { ok: boolean, reason?: string }
//   enter(context)      installe le monde ; context = { position: {tx,ty} | null, from: id }
//   leave()             retire le monde ; renvoie la position du joueur en cases {tx,ty} (ou null)
//   playerTile()        position actuelle du joueur en cases (facultatif)

export default class WorldMapManager {
  constructor() {
    this.worlds = new Map();
    this.activeId = null;
    this.listeners = new Set();
  }

  register(world) {
    if (!world || typeof world.id !== 'string') throw new Error('Monde invalide : il faut un id.');
    for (const m of ['canEnter', 'enter', 'leave']) {
      if (typeof world[m] !== 'function') throw new Error(`Monde « ${world.id} » : méthode ${m}() manquante.`);
    }
    this.worlds.set(world.id, world);
    return world;
  }

  has(id) { return this.worlds.has(id); }
  get(id) { return this.worlds.get(id) ?? null; }
  ids() { return [...this.worlds.keys()]; }

  setActive(id) {
    if (!this.has(id)) throw new Error(`Monde inconnu : ${id}`);
    const prev = this.activeId;
    this.activeId = id;
    if (prev !== id) for (const fn of this.listeners) fn(id, prev);
  }

  get active() { return this.get(this.activeId); }
  isActive(id) { return this.activeId === id; }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

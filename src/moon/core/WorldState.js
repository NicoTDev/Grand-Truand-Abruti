// ÉTAT PERSISTANT DES MONDES (Terre ↔ Lune), sans Phaser.
// Même mécanisme de sauvegarde que le reste du jeu : un objet JSON dans le localStorage du navigateur.
//
//   current      'earth' ou 'moon' : le monde où se trouvait le joueur à la dernière sauvegarde
//   positions    dernière position connue du joueur dans chaque monde, en cases : { earth: {tx,ty}, moon: {tx,ty} }
//   earth        ce qu'on remet en place au retour (étoiles de police)
//   moon         graine, visites, points d'intérêt découverts
//   future       emplacements réservés aux contenus lunaires à venir (bases, installations, ressources, véhicules, missions)

export const STATE_VERSION = 1;

export function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
  };
}

export function defaultStorage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch { /* accès refusé */ }
  return memoryStorage();
}

export function emptyState(seed) {
  return {
    version: STATE_VERSION,
    current: 'earth',
    positions: { earth: null, moon: null },
    earth: { wanted: 0 },
    moon: { seed, visits: 0, discovered: [], lastArrival: null },
    future: { bases: [], installations: [], resources: {}, vehicles: [], missions: [] },
  };
}

const isTile = (p) => p && Number.isFinite(p.tx) && Number.isFinite(p.ty);

export default class WorldState {
  constructor(seed = 'LUNE', storage = defaultStorage()) {
    this.seed = String(seed);
    this.storage = storage;
    this.key = 'monde-lunaire:' + this.seed;
    this.data = emptyState(this.seed);
    this.load();
  }

  load() {
    let raw = null;
    try { raw = JSON.parse(this.storage.getItem(this.key) ?? 'null'); } catch { raw = null; }
    this.data = WorldState.sanitize(raw, this.seed);
    return this;
  }

  save() {
    try { this.storage.setItem(this.key, JSON.stringify(this.data)); return true; } catch { return false; }
  }

  clear() {
    try { this.storage.removeItem(this.key); } catch { /* rien */ }
    this.data = emptyState(this.seed);
  }

  static sanitize(raw, seed) {
    const base = emptyState(seed);
    if (!raw || typeof raw !== 'object' || raw.version !== STATE_VERSION) return base;
    const out = base;
    out.current = raw.current === 'moon' ? 'moon' : 'earth';
    for (const w of ['earth', 'moon']) {
      const p = raw.positions?.[w];
      out.positions[w] = isTile(p) ? { tx: Math.round(p.tx), ty: Math.round(p.ty) } : null;
    }
    out.earth.wanted = Number.isFinite(raw.earth?.wanted) ? Math.max(0, Math.min(5, raw.earth.wanted)) : 0;
    out.moon.visits = Number.isFinite(raw.moon?.visits) ? raw.moon.visits : 0;
    out.moon.discovered = Array.isArray(raw.moon?.discovered) ? raw.moon.discovered.filter((id) => typeof id === 'string') : [];
    out.moon.lastArrival = Number.isFinite(raw.moon?.lastArrival) ? raw.moon.lastArrival : null;
    if (raw.future && typeof raw.future === 'object') {
      for (const k of Object.keys(out.future)) if (raw.future[k] !== undefined) out.future[k] = raw.future[k];
    }
    return out;
  }

  get current() { return this.data.current; }
  set current(world) { this.data.current = world === 'moon' ? 'moon' : 'earth'; }

  position(world) { return this.data.positions[world] ? { ...this.data.positions[world] } : null; }
  setPosition(world, pos) { this.data.positions[world] = isTile(pos) ? { tx: Math.round(pos.tx), ty: Math.round(pos.ty) } : null; }

  isDiscovered(poiId) { return this.data.moon.discovered.includes(poiId); }
  discover(poiId) {
    if (this.isDiscovered(poiId)) return false;
    this.data.moon.discovered.push(poiId);
    return true;
  }

  recordArrival(now = Date.now()) {
    this.data.moon.visits++;
    this.data.moon.lastArrival = now;
  }

  get future() { return this.data.future; }
}

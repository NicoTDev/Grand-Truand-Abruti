import MAP, { TILES } from '../map.js';
import { questNpcs } from '../dialogue/npcs.js';

const TILE = 64;
const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const rows = MAP.trim().split('\n');
const staticStartY = rows.findIndex(row => row.includes('P'));

const siteLayout = {
  hub: ['Camp du vieux', 'old_man', 2, 0],
  wreck: ['Épave', 'car_red', -8, 7],
  gang: ['Planque du gang', 'barrier_red', 13, 4],
  casino: ['Casino', 'tent_red_large', 13, -9],
  signal: ['Balise radio', 'light_white', -5, -8],
  radio: ['Station radio abandonnée', 'tent_blue_large', -13, -10],
  witness: ['Informateur', 'pedestrian2', 3, 14],
  detention: ['Poste de garde', 'sandbagbrown', 8, 16],
  facility: ['Installation sécurisée', 'tent_blue', 2, -17],
};

export const questSites = {
  'point-de-chute': { wreck: 'wreck' },
  'reglement-de-comptes': { gang: 'gang' },
  'le-dernier-pari': { casino: 'casino' },
  'frequence-inconnue': { signal: 'signal', installation: 'radio' },
  'temoin-genant': { informant: 'witness', detention: 'detention', safeHouse: 'hub' },
  'operation-fantome': { installation: 'facility' },
};

const objectiveProps = {
  'access-private-office': ['Bureau privé', 'tent_red', 'casino', 2, 1],
  'recover-ledger': ['Registre', 'cash', 'casino', 3, 1],
  'recover-black-box': ['Boîte noire', 'barrelblack', 'wreck', 1, 1],
  'recover-object': ['Objet du chef', 'cash', 'gang', 1, 1],
  'recover-recordings': ['Enregistrements', 'cash', 'radio', 2, 1],
  'confront-responsible': ['Responsable', 'pedestrian1', 'facility', 2, 1],
};

export function placeQuestSites(world) {
  const origin = world?.gen.findSafeTile(0, 0, ['sidewalk']) ?? {
    tx: rows[staticStartY].indexOf('P'), ty: staticStartY,
  };
  const walkable = world
    ? (tx, ty) => { const tile = world.gen.tile(tx, ty); return tile.walk && !tile.wall; }
    : (tx, ty) => {
        const symbol = rows[ty]?.[tx];
        return symbol !== undefined && !TILES[symbol]?.wall;
      };

  // Choose sites on the same walkable network as the player spawn.
  const reachable = [origin];
  const visited = new Set([`${origin.tx},${origin.ty}`]);
  for (const { tx, ty } of reachable) {
    for (const [dx, dy] of directions) {
      const x = tx + dx, y = ty + dy;
      const key = `${x},${y}`;
      if (Math.abs(x - origin.tx) > 24 || Math.abs(y - origin.ty) > 24
        || visited.has(key) || !walkable(x, y)) continue;
      visited.add(key);
      reachable.push({ tx: x, ty: y });
    }
  }

  const used = [origin];
  const pick = (tx, ty, spacing) => {
    let best, distance = Infinity;
    for (const tile of reachable) {
      const score = Math.hypot(tile.tx - tx, tile.ty - ty);
      if (score >= distance || used.some(other => Math.hypot(tile.tx - other.tx, tile.ty - other.ty) < spacing)) continue;
      best = tile;
      distance = score;
    }
    if (best) used.push(best);
    return best;
  };
  const sites = Object.entries(siteLayout).map(([id, [name, sprite, dx, dy]]) => {
    const tile = pick(origin.tx + dx, origin.ty + dy, 2);
    if (!tile) throw new Error(`Aucun emplacement accessible pour ${name}`);
    return [id, { id: `campaign:${id}`, name, sprite, ...tile }];
  });
  const byId = new Map(sites);
  const hub = byId.get('hub');
  const offsets = [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2]];
  for (const [id, npc] of Object.entries(questNpcs)) {
    if (npc.site === 'hub') continue;
    const [dx, dy] = offsets.shift();
    byId.set(`giver:${id}`, { id: `campaign:giver:${id}`, ...npc, ...pick(hub.tx + dx, hub.ty + dy, 2) });
  }
  const facility = byId.get('facility');
  facility.documents = [[1, 0], [0, 2], [-2, 0]].map(([dx, dy]) =>
    pick(facility.tx + dx, facility.ty + dy, 1));
  for (const [id, [name, sprite, site, dx, dy]] of Object.entries(objectiveProps)) {
    const { tx, ty } = byId.get(site);
    byId.set(id, { name, sprite, ...pick(tx + dx, ty + dy, 1) });
  }
  return byId;
}

export function sitePosition(world, { tx, ty }) {
  return world?.tileCenter(tx, ty) ?? { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
}

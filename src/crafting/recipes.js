// MATÉRIAUX ET RECETTES DE FABRICATION (établi).
//
//   mapWeight  chance relative d'apparaître au sol sur la carte (0 = jamais)
//   copWeight  chance relative d'être laissé par un policier (0 = jamais)
// Plus une arme est puissante, plus elle demande de matériaux rares (circuit, aimant, explosif, cellule).

export const MATERIALS = {
  scrap:     { name: 'Ferraille', sprite: 'mat_scrap',     mapWeight: 30, copWeight: 15 },
  spring:    { name: 'Ressort',   sprite: 'mat_spring',    mapWeight: 22, copWeight: 8 },
  powder:    { name: 'Poudre',    sprite: 'mat_powder',    mapWeight: 22, copWeight: 15 },
  pipe:      { name: 'Tuyau',     sprite: 'mat_pipe',      mapWeight: 14, copWeight: 6 },
  circuit:   { name: 'Circuit',   sprite: 'mat_circuit',   mapWeight: 6,  copWeight: 18 },
  magnet:    { name: 'Aimant',    sprite: 'mat_magnet',    mapWeight: 5,  copWeight: 10 },
  explosive: { name: 'Explosif',  sprite: 'mat_explosive', mapWeight: 0,  copWeight: 18 },
  cell:      { name: 'Cellule',   sprite: 'mat_cell',      mapWeight: 0,  copWeight: 10 },
};

export const MAP_SPAWN = { initial: 10, max: 16, every: 6000 };
export const COP_DROP_CHANCE = 0.5;

// weapon : identifiant dans src/weapons/weaponTypes.js ('ammo' = munitions pour l'arme en main)
export const RECIPES = [
  { weapon: 'ammo',    cost: { powder: 1, scrap: 1 } },
  { weapon: 'glock',   cost: { scrap: 2, spring: 2, powder: 1 } },
  { weapon: 'magnum',  cost: { scrap: 3, spring: 1, powder: 2 } },
  { weapon: 'akimbo',  cost: { scrap: 4, spring: 2, powder: 2 } },
  { weapon: 'uzi',     cost: { scrap: 3, spring: 2, pipe: 1, powder: 2 } },
  { weapon: 'mp5',     cost: { scrap: 4, spring: 2, pipe: 1, circuit: 1 } },
  { weapon: 'minigun', cost: { scrap: 6, pipe: 3, spring: 3, circuit: 1, powder: 3 } },
  { weapon: 'bazooka', cost: { pipe: 3, scrap: 2, explosive: 2, circuit: 1 } },
  { weapon: 'railgun', cost: { magnet: 3, circuit: 2, cell: 2, pipe: 2 } },
];

export function randomMaterial(weightKey) {
  const ids = Object.keys(MATERIALS).filter((id) => MATERIALS[id][weightKey] > 0);
  let roll = Math.random() * ids.reduce((sum, id) => sum + MATERIALS[id][weightKey], 0);
  for (const id of ids) if ((roll -= MATERIALS[id][weightKey]) < 0) return id;
  return ids[ids.length - 1];
}

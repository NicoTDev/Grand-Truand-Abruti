// CATALOGUE DES ARMES : toutes les stats sont ici, rien d'autre à toucher pour équilibrer.
//
//   name       nom affiché
//   kind       'bullet' (balles normales), 'rail' (rayon qui traverse tout), 'rocket' (explose)
//   damage     dégâts par projectile
//   cooldown   ms entre deux tirs (clic maintenu)
//   pellets    projectiles par tir      spread  dispersion (radians)
//   burst      tirs par rafale (Glock)  akimbo  deux canons côte à côte
//   pickupAmmo munitions données quand on la ramasse
//   dropWeight chance relative d'être laissée par un policier (0 = jamais)
//   sprite / tint / scale : apparence au sol (gen_... = dessiné dans sprites.js)
//   bulletTint couleur des balles     flash  taille du flash au bout du canon

export const DROP_CHANCE = 0.15;   // chance qu'un policier mort laisse une arme
export const MAX_WEAPONS = 8;

export const WEAPONS = {
  fist: {
    name: 'Poings', kind: 'melee', damage: 15, cooldown: 350, range: 55,
    pickupAmmo: 0, dropWeight: 0, sprite: 'gen_fist', tint: 0xffffff, scale: 1.2,
  },

  // L'arme de départ.
  pistol: {
    name: 'Pistolet', kind: 'bullet', damage: 20, cooldown: 200, spread: 0.03,
    pickupAmmo: 30, dropWeight: 0, sprite: 'gun', tint: 0xffffff, scale: 1.8,
  },

  // ---------- Pistolets ----------
  magnum: {
    name: 'Magnum', kind: 'bullet', damage: 55, cooldown: 550, spread: 0.01,
    pickupAmmo: 18, dropWeight: 18, sprite: 'weapon_gun', tint: 0xd0d0d0, scale: 2, flash: 1.6, bulletTint: 0xffffff,
  },
  glock: {
    name: 'Glock rafale', kind: 'bullet', damage: 16, cooldown: 420, spread: 0.05, burst: 3,
    pickupAmmo: 45, dropWeight: 16, sprite: 'weapon_silencer', tint: 0x88aaff, scale: 1.8, bulletTint: 0x99bbff,
  },
  akimbo: {
    name: 'Pistolets jumelés', kind: 'bullet', damage: 18, cooldown: 170, spread: 0.06, akimbo: true,
    pickupAmmo: 50, dropWeight: 12, sprite: 'weapon_gun', tint: 0xffd23f, scale: 2, bulletTint: 0xffd23f,
  },

  // ---------- Mitraillettes ----------
  uzi: {
    name: 'Uzi', kind: 'bullet', damage: 10, cooldown: 70, spread: 0.16,
    pickupAmmo: 120, dropWeight: 18, sprite: 'weapon_silencer', tint: 0x666666, scale: 2, flash: 0.8,
  },
  mp5: {
    name: 'MP5', kind: 'bullet', damage: 14, cooldown: 100, spread: 0.07,
    pickupAmmo: 90, dropWeight: 15, sprite: 'weapon_machine', tint: 0xffffff, scale: 1.8, flash: 0.9,
  },
  minigun: {
    name: 'Sulfateuse', kind: 'bullet', damage: 9, cooldown: 40, spread: 0.22, pellets: 1,
    pickupAmmo: 250, dropWeight: 6, sprite: 'weapon_machine', tint: 0xff8844, scale: 2.4, flash: 1.2, bulletTint: 0xff9955,
  },

  // ---------- Armes lourdes ----------
  railgun: {
    name: 'Railgun', kind: 'rail', damage: 150, cooldown: 1200, range: 1400,
    pickupAmmo: 8, dropWeight: 5, sprite: 'gen_railgun', tint: 0xffffff, scale: 1.3,
  },
  bazooka: {
    name: 'Bazooka', kind: 'rocket', damage: 90, cooldown: 1100, radius: 130, speed: 500,
    pickupAmmo: 5, dropWeight: 6, sprite: 'gen_bazooka', tint: 0xffffff, scale: 1.2,
  },
};

// Tire au sort une arme selon dropWeight. Renvoie son identifiant (ex. 'uzi').
export function randomWeaponId() {
  const ids = Object.keys(WEAPONS).filter((id) => WEAPONS[id].dropWeight > 0);
  let roll = Math.random() * ids.reduce((sum, id) => sum + WEAPONS[id].dropWeight, 0);
  for (const id of ids) if ((roll -= WEAPONS[id].dropWeight) < 0) return id;
  return ids[ids.length - 1];
}

// Instantané du joueur (identité, objets, progression) : sert à vérifier qu'un changement de monde n'a rien perdu.
// Lecture « au cas où » : chaque champ n'est pris que s'il existe, pour rester compatible avec les ajouts des autres équipes.

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

export function createPlayerAdapter(scene) {
  return {
    capture() {
      const p = scene.player;
      if (!p) return null;
      const a = p.arsenal;
      return {
        identity: { name: p.name ?? null, texture: p.texture?.key ?? null, isPlayer: !!p.isPlayer },
        hp: p.hp,
        money: p.money ?? 0,
        ammo: p.ammo ?? 0,
        arsenal: a ? { slots: clone(a.slots), current: a.current } : null,
        materials: a?.crafting?.materials ? clone(a.crafting.materials) : null,
        inventory: p.inventory !== undefined ? clone(p.inventory) : null,
      };
    },

    restore(snap) {
      const p = scene.player;
      if (!p || !snap) return;
      p.hp = snap.hp;
      p.money = snap.money;
      p.ammo = snap.ammo;
      const a = p.arsenal;
      if (a && snap.arsenal) {
        a.slots = clone(snap.arsenal.slots);
        a.current = snap.arsenal.current;
        a.updateLook?.();
      }
      if (a?.crafting && snap.materials) Object.assign(a.crafting.materials, clone(snap.materials));
      if (snap.inventory !== null && p.inventory !== undefined) p.inventory = clone(snap.inventory);
    },
  };
}

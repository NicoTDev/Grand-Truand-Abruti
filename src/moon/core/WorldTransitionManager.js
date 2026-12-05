// PASSAGE D'UN MONDE À L'AUTRE, sans Phaser.
// Ordre : vérifier → mémoriser la position de départ → photographier le joueur → quitter → entrer → vérifier le joueur → sauvegarder.
//
// playerAdapter (voir interfaces.js) :
//   capture()           → instantané sérialisable du joueur (identité, objets, progression)
//   restore(snapshot)   remet le joueur dans cet état (utilisé seulement si un monde l'a abîmé)

export default class WorldTransitionManager {
  constructor({ worlds, state, player }) {
    this.worlds = worlds;
    this.state = state;
    this.player = player;
    this.busy = false;
    this.lastSnapshot = null;
    this.history = [];
  }

  canTransition(toId) {
    if (this.busy) return { ok: false, reason: 'Transition déjà en cours.' };
    const to = this.worlds.get(toId);
    if (!to) return { ok: false, reason: `Monde inconnu : ${toId}` };
    if (this.worlds.isActive(toId)) return { ok: false, reason: `Déjà sur ce monde (${toId}).` };
    const r = to.canEnter();
    return r?.ok ? { ok: true } : { ok: false, reason: r?.reason ?? 'Accès refusé.' };
  }

  transition(toId) {
    const check = this.canTransition(toId);
    if (!check.ok) return { ok: false, reason: check.reason };
    this.busy = true;
    const fromId = this.worlds.activeId;
    const from = this.worlds.active;
    const to = this.worlds.get(toId);
    try {
      const snapshot = this.player?.capture?.() ?? null;
      this.lastSnapshot = snapshot;
      if (from) this.state.setPosition(fromId, from.leave() ?? from.playerTile?.() ?? null);

      try {
        to.enter({ position: this.state.position(toId), from: fromId });
      } catch (err) {
        if (from) from.enter({ position: this.state.position(fromId), from: toId });
        throw err;
      }
      this.worlds.setActive(toId);
      this.state.current = toId;

      if (snapshot && this.player?.capture && this.player?.restore) {
        const after = this.player.capture();
        if (JSON.stringify(after) !== JSON.stringify(snapshot)) this.player.restore(snapshot);
      }
      this.state.save();
      this.history.push({ from: fromId, to: toId });
      return { ok: true, from: fromId, to: toId };
    } catch (err) {
      return { ok: false, reason: String(err?.message ?? err) };
    } finally {
      this.busy = false;
    }
  }
}

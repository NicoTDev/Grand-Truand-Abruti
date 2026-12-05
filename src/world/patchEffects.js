import Effects from '../fx/Effects.js';
import InfiniteWorld from './InfiniteWorld.js';

// Adapte les effets spéciaux (src/fx/Effects.js) au monde infini, SANS modifier leur fichier :
// on remplace deux méthodes de la classe au chargement.
//   - lampadaires : la liste vient des tronçons chargés (et non plus de map.js)
//   - traces au sol (pneus, sang, brûlures) : peintes dans le sol du tronçon concerné, au lieu d'une
//     texture grande comme le monde (impossible : le monde est infini)
// Si le monde infini est désactivé (?monde=off), les méthodes d'origine sont utilisées.

export default function patchEffects() {
  const proto = Effects.prototype;
  if (proto.mondeInfiniPatched) return;
  proto.mondeInfiniPatched = true;

  const findLamps = proto.findLamps;
  proto.findLamps = function () {
    const world = InfiniteWorld.ensure(this.scene);
    if (!world) return findLamps.call(this);
    this.lamps = world.lamps;    // même tableau, mis à jour par le monde
  };

  const buildLayers = proto.buildLayers;
  proto.buildLayers = function () {
    const world = InfiniteWorld.ensure(this.scene);
    if (!world) return buildLayers.call(this);
    const s = this.scene, w = s.worldW, h = s.worldH;
    s.worldW = s.worldH = 8;     // la version d'origine crée une texture de la taille du monde : on la garde minuscule
    try { buildLayers.call(this); } finally { s.worldW = w; s.worldH = h; }
    this.decals.destroy();
    this.decals = world.decalProxy();
  };
}

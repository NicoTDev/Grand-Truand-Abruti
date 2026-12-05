// LA TERRE vue par le gestionnaire de mondes : la met « en veille » pendant le séjour lunaire et la remet en place au retour.
// Ne modifie aucun fichier du monde terrestre : utilise seulement ses méthodes publiques
// (InfiniteWorld : onPostUpdate, unloadChunk, stream, pxToTile, tileCenter, gen.findSafeTile) ou, sans monde infini,
// la carte fixe de map.js (cases de 64 px).

const TILE = 64;
const POLICE = new Set(['Cop', 'PoliceCar']);

export default class EarthWorldAdapter {
  constructor(scene) {
    this.scene = scene;
    this.id = 'earth';
    this.detached = null;
  }

  canEnter() { return { ok: true }; }

  playerTile() {
    const s = this.scene, p = s.player, iw = this.detached?.iw ?? s.infiniteWorld;
    if (!p) return null;
    if (iw?.pxToTile) return iw.pxToTile(p.x, p.y);
    return { tx: Math.floor(p.x / TILE), ty: Math.floor(p.y / TILE) };
  }

  leave() {
    const s = this.scene, p = s.player;
    if (p.car) p.car.exit?.();
    const tile = this.playerTile();
    const iw = s.infiniteWorld && s.infiniteWorld.gen ? s.infiniteWorld : null;
    const cam = s.cameras.main;
    this.detached = {
      iw,
      tile,
      wanted: s.wanted ?? 0,
      respawn: s.respawnPlayer,
      bounds: { ...s.physics.world.bounds },
      camBounds: cam.useBounds ? { x: cam._bounds.x, y: cam._bounds.y, w: cam._bounds.width, h: cam._bounds.height } : null,
    };
    s.wanted = 0;

    if (iw) {
      s.events.off('postupdate', iw.onPostUpdate, iw);
      for (const [key, c] of [...iw.chunks]) iw.unloadChunk(key, c);
      for (const e of [...s.entities.getChildren()]) if (e !== p && e.active) e.destroy();
      iw.save?.();
    } else {
      for (const e of [...s.entities.getChildren()]) {
        if (e !== p && POLICE.has(e.constructor.name)) e.destroy();
      }
    }
    return tile;
  }

  enter({ position } = {}) {
    const s = this.scene, p = s.player, d = this.detached;
    if (!d) return;
    const b = d.bounds;
    s.physics.world.setBounds(b.x, b.y, b.width, b.height);
    const cam = s.cameras.main;
    if (d.camBounds) cam.setBounds(d.camBounds.x, d.camBounds.y, d.camBounds.w, d.camBounds.h);
    else cam.removeBounds();

    const tile = position ?? d.tile;
    let x, y;
    if (d.iw && !d.iw.broken) {
      s.infiniteWorld = d.iw;
      const safe = d.iw.gen.findSafeTile(tile.tx, tile.ty, ['sidewalk', 'road']);
      ({ x, y } = d.iw.tileCenter(safe.tx, safe.ty));
      s.events.off('postupdate', d.iw.onPostUpdate, d.iw);
      s.events.on('postupdate', d.iw.onPostUpdate, d.iw);
    } else {
      if (s.infiniteWorld && !s.infiniteWorld.gen) s.infiniteWorld = d.iw ?? null;
      x = tile.tx * TILE + TILE / 2;
      y = tile.ty * TILE + TILE / 2;
    }
    p.setPosition(x, y);
    p.body.reset(x, y);
    cam.centerOn(x, y);
    if (d.iw && !d.iw.broken) d.iw.stream(Infinity);

    s.respawnPlayer = d.respawn;
    s.wanted = d.wanted;
    s.lastCrime = s.game.loop.time;
    this.detached = null;
  }

  get savedWanted() { return this.detached?.wanted ?? 0; }
}

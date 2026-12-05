import * as Phaser from 'phaser';
import MAP from '../map.js';
import Car from '../entities/Car.js';
import PoliceCar from '../entities/PoliceCar.js';
import Bullet from '../entities/Bullet.js';
import Cash from '../entities/Cash.js';
import HealthPack from '../entities/HealthPack.js';
import GunPickup from '../entities/GunPickup.js';
import Pedestrian from '../entities/Pedestrian.js';
import Cop from '../entities/Cop.js';
import { addCinematic } from './CinematicFilter.js';
import { makeTextures } from './textures.js';

// EFFETS SPÉCIAUX : tout est ici, rien n'est modifié ailleurs.
// Branché automatiquement par src/entities/_EffetsSpeciaux.js.
//
//   Post-traitement : bloom (seuil + flou + addition), filtre cinéma (voir CinematicFilter.js)
//   Éclairage       : cycle jour/nuit synchronisé avec l'horloge du HUD, lampadaires, phares,
//                     feux arrière, gyrophares, éclairs de tir, explosions, incendies
//   Particules      : étincelles, explosions, fumée des voitures abîmées, fumée de pneus,
//                     sang, pluie et éclaboussures, traces de pneus et brûlures au sol
//   Météo           : averses avec éclairs et tonnerre
//
// F2 : qualité des effets (ULTRA → AUCUN → MOYEN → ULTRA), mémorisée dans le navigateur.

const ADD = Phaser.BlendModes.ADD;
const MULTIPLY = Phaser.BlendModes.MULTIPLY;
const TILE = 64;
const LIGHT_MARGIN = 96;
const NIGHT_AMBIENT = 0x45486e;   // couleur de la nuit (multipliée sur l'image)
const QUALITY_NAMES = ['AUCUN', 'MOYEN', 'ULTRA'];
const DEPTH = { decals: -9, tireSmoke: 15, smoke: 30, light: 50, emissive: 60, rain: 70 };

const clamp01 = (v) => Phaser.Math.Clamp(v, 0, 1);
const lerpColor = (a, b, t) => {
  const ch = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

// même horloge que le HUD : 1 s réelle = 1 min de jeu, départ à 22 h
function nightAmount(now) {
  const h = ((22 * 60 + now / 1000) % 1440) / 60;
  if (h >= 20 || h < 5) return 1;
  if (h < 7) return 1 - (h - 5) / 2;          // aube
  if (h >= 18) return (h - 18) / 2;           // crépuscule
  return 0;
}

export default class Effects {
  constructor(scene) {
    this.scene = scene;
    this.cam = scene.cameras.main;
    this.radar = scene.cameras.cameras.find((c) => c !== this.cam);
    this.quality = 2;
    try {
      const saved = Number(localStorage.getItem('fx-quality') ?? 2);
      if (saved === 0 || saved === 1 || saved === 2) this.quality = saved;
    } catch { /* navigation privée */ }

    makeTextures(scene);
    this.seen = new WeakSet();
    this.bullets = [];
    this.creatures = new Map();     // piéton/flic → dernière vie connue
    this.cars = new Map();          // voiture → état (fumée, feu, gyrophares…)
    this.glows = [];                // filtres Glow des objets à ramasser
    this.lights = [];               // lumières temporaires (tirs, explosions)
    this.pulse = { aberration: 0, exposure: 0 };
    this.shock = null;
    this.lastHp = scene.player.hp;
    this.weather = { rain: 0, target: 1, next: scene.time.now + Phaser.Math.Between(50000, 90000) };

    this.findLamps();
    this.buildLayers();
    this.buildEmitters();
    this.buildFilters();
    this.f2 = scene.input.keyboard.addKey('F2');
    this.applyQuality();

    scene.events.on('postupdate', this.update, this);
    scene.events.once('shutdown', this.destroy, this);
  }

  // ---------- construction ----------

  own(obj) {                       // objet d'effet : invisible sur la minimap
    this.radar?.ignore(obj);
    return obj;
  }

  findLamps() {
    this.lamps = [];
    MAP.trim().split('\n').forEach((row, ty) => [...row].forEach((ch, tx) => {
      if (ch !== ',') return;
      const x = tx * TILE + TILE / 2, y = ty * TILE + TILE / 2;
      if (this.lamps.every((l) => Math.abs(l.x - x) + Math.abs(l.y - y) >= TILE * 5)) this.lamps.push({ x, y });
    }));
  }

  buildLayers() {
    const s = this.scene;
    // traces de pneus, brûlures et sang : peints une fois, restent au sol
    this.decals = this.own(s.add.renderTexture(0, 0, s.worldW, s.worldH).setOrigin(0).setDepth(DEPTH.decals));
    // carte de lumière (taille écran + marge), multipliée sur le monde ; placée dans le monde
    // à chaque image pour que les lumières collent aux objets même quand la caméra bouge
    this.lightmap = this.own(s.add.renderTexture(0, 0, this.cam.width + 2 * LIGHT_MARGIN, this.cam.height + 2 * LIGHT_MARGIN)
      .setOrigin(0).setDepth(DEPTH.light).setBlendMode(MULTIPLY));
  }

  buildEmitters() {
    const s = this.scene;
    const P = (tex, depth, cfg) => this.own(s.add.particles(0, 0, tex, { emitting: false, ...cfg }).setDepth(depth));
    this.spark = P('spark_01', DEPTH.emissive, {
      speed: { min: 150, max: 560 }, lifespan: { min: 120, max: 420 }, scale: { start: 0.2, end: 0 },
      alpha: { start: 1, end: 0 }, rotate: { min: 0, max: 360 }, blendMode: 'ADD', tint: [0xffffff, 0xffe08a, 0xffa040],
    });
    this.fire = P('fire_01', DEPTH.emissive, {
      speed: { min: 40, max: 300 }, lifespan: { min: 400, max: 950 }, scale: { start: 0.75, end: 0.1 },
      alpha: { start: 1, end: 0 }, rotate: { min: 0, max: 360 }, blendMode: 'ADD',
      color: [0xfff3b0, 0xffa030, 0xd83a00, 0x300000],
    });
    this.smoke = P('smokegrey1', DEPTH.smoke, {   // les *_01 ont un fond noir opaque : ADD seulement
      speed: { min: 10, max: 90 }, lifespan: { min: 1400, max: 2800 }, scale: { start: 0.35, end: 1.5 },
      alpha: { start: 0.6, end: 0 }, rotate: { min: 0, max: 360 }, tint: [0x222222, 0x3a3a3a, 0x555555],
    });
    this.tireSmoke = P('smokewhite1', DEPTH.tireSmoke, {
      speed: { min: 5, max: 35 }, lifespan: { min: 500, max: 1000 }, scale: { start: 0.12, end: 0.55 },
      alpha: { start: 0.3, end: 0 }, rotate: { min: 0, max: 360 }, tint: 0xdddddd,
    });
    this.blood = P('fx_glow', DEPTH.decals + 1, {   // (circle_05 n'a pas de transparence)
      speed: { min: 30, max: 170 }, lifespan: { min: 200, max: 450 }, scale: { start: 0.07, end: 0.015 },
      alpha: { start: 0.9, end: 0 }, tint: 0x8a0000,
    });
    this.splash = P('circle_05', DEPTH.tireSmoke, {
      speed: 0, lifespan: 300, scale: { start: 0.02, end: 0.13 }, alpha: { start: 0.4, end: 0 }, tint: 0xcfe3ff, blendMode: 'ADD',
    });
    // pluie en espace écran (au-dessus de tout, même la nuit)
    this.rain = this.own(s.add.particles(0, 0, 'fx_drop', {
      x: { min: -250, max: this.cam.width + 100 }, y: { min: -80, max: -20 },
      speedY: { min: 1100, max: 1400 }, speedX: { min: -300, max: -240 }, rotate: 12,
      lifespan: 750, frequency: 16, quantity: 0, alpha: { min: 0.25, max: 0.6 }, scaleY: { min: 0.6, max: 1.3 },
    }).setScrollFactor(0).setDepth(DEPTH.rain));
  }

  buildFilters() {
    const cam = this.cam;
    if (!cam.filters) return;     // rendu Canvas : pas de post-traitement
    // Bloom : les zones claires sont isolées, floutées puis ajoutées par-dessus l'image
    this.bloom = cam.filters.internal.addParallelFilters();
    this.bloom.top.addThreshold(0.72, 1);
    this.bloom.top.addBlur(1, 2.5, 2.5, 1.2, 0xffffff, 6);
    this.bloom.blend.blendMode = ADD;
    this.bloom.blend.amount = 0.6;
    this.cine = addCinematic(cam);
  }

  applyQuality() {
    const q = this.quality;
    this.bloom?.setActive(q >= 2);
    this.cine?.setActive(q >= 1);
    this.rain.setVisible(q >= 1);
    for (const g of this.glows) g.filter.setActive(q >= 2);
  }

  // ---------- chaque image ----------

  update(time, delta) {
    if (this.broken) return;
    try {
      this.step(this.scene.time.now, delta / 1000);
    } catch (err) {
      // un effet qui plante ne doit jamais casser le jeu des autres
      this.broken = true;
      console.warn('Effets spéciaux désactivés :', err);
      this.bloom?.setActive(false);
      this.cine?.setActive(false);
      this.lightmap.setVisible(false);
    }
  }

  step(now, dt) {
    const s = this.scene;
    if (Phaser.Input.Keyboard.JustDown(this.f2)) {
      this.quality = (this.quality + 1) % 3;
      try { localStorage.setItem('fx-quality', this.quality); } catch { /* tant pis */ }
      this.applyQuality();
      s.say('Effets spéciaux : ' + QUALITY_NAMES[this.quality], 1500);
    }

    this.updateWeather(now, dt);
    this.scanEntities(now);
    this.updateLights(now, dt);
    this.updateCamera(now, dt);
  }

  updateWeather(now, dt) {
    const w = this.weather;
    if (now > w.next) {
      w.target = w.target ? 0 : 1;
      w.next = now + (w.target ? Phaser.Math.Between(60000, 100000) : Phaser.Math.Between(40000, 80000));
    }
    w.rain += (w.target - w.rain) * Math.min(1, dt * 0.3);
    const on = this.quality >= 1 && w.rain > 0.05;
    this.rain.setQuantity(on ? Math.round(1 + w.rain * 7) : 0);
    this.rain.emitting = on;

    if (on) {
      // éclaboussures au sol, autour de la caméra
      const v = this.cam.worldView;
      for (let i = 0; i < Math.round(w.rain * 6); i++) {
        this.splash.emitParticleAt(v.x + Math.random() * v.width, v.y + Math.random() * v.height, 1);
      }
      // éclair + tonnerre
      if (w.rain > 0.6 && Math.random() < dt * 0.05) {
        this.pulse.exposure = Math.max(this.pulse.exposure, 0.9);
        this.flash = 1;
        this.scene.time.delayedCall(Phaser.Math.Between(400, 1500), () => this.play('lowfrequency_explosion_000', 0.25));
      }
    }
  }

  // repère les nouveaux objets et ce qui leur arrive
  scanEntities(now) {
    const s = this.scene;
    const p = s.player;

    for (const e of s.entities.getChildren()) {
      if (!e.active) continue;
      if (!this.seen.has(e)) { this.seen.add(e); this.onSpawn(e, now); }
      if (e instanceof Car) this.updateCar(e, now);
      else if (this.creatures.has(e)) {
        if (e.hp < this.creatures.get(e)) this.blood.explode(5, e.x, e.y);
        this.creatures.set(e, e.hp);
      }
    }

    // balles : impact quand elles disparaissent avant la fin de leur vie
    this.bullets = this.bullets.filter((b) => {
      if (b.obj.active) { b.x = b.obj.x; b.y = b.obj.y; return true; }
      if (now - b.born < 950) {
        this.spark.explode(10, b.x, b.y);
        this.addLight(b.x, b.y, 90, 0xffc070, 80);
      }
      return false;
    });

    // piétons et flics morts : flaque au sol
    for (const [e] of this.creatures) {
      if (e.active) continue;
      this.creatures.delete(e);
      if (e.hp > 0) continue;
      this.blood.explode(16, e.x, e.y);
      this.decals.stamp('fx_glow', null, e.x, e.y, { tint: 0x4a0000, alpha: 0.9, scale: Phaser.Math.FloatBetween(0.3, 0.4) });
      for (let i = 0; i < 4; i++) {
        this.decals.stamp('fx_glow', null, e.x + Phaser.Math.Between(-22, 22), e.y + Phaser.Math.Between(-22, 22),
          { tint: 0x5a0000, alpha: 0.6, scale: Phaser.Math.FloatBetween(0.06, 0.12) });
      }
      this.decals.render();
    }

    // le joueur prend des coups : aberration chromatique
    if (p.hp < this.lastHp) this.pulse.aberration += Math.min(0.02, (this.lastHp - p.hp) * 0.0012);
    this.lastHp = p.hp;
  }

  onSpawn(e, now) {
    if (e instanceof Bullet) {
      e.setDepth(DEPTH.emissive - 1).setTint(0xfff0b0);
      this.bullets.push({ obj: e, x: e.x, y: e.y, born: now });
      const a = e.body.velocity.angle();
      const fx = e.x + Math.cos(a) * 14, fy = e.y + Math.sin(a) * 14;
      const flash = this.own(this.scene.add.image(fx, fy, 'muzzle_01').setOrigin(0.5, 0.85)
        .setRotation(a + Math.PI / 2).setScale(0.3, 0.4).setBlendMode(ADD).setDepth(DEPTH.emissive).setTint(0xffe2a0));
      this.scene.tweens.add({ targets: flash, alpha: 0, scaleY: 0.6, duration: 70, onComplete: () => flash.destroy() });
      this.addLight(fx, fy, 170, 0xffc060, 70);
    } else if (e instanceof Pedestrian || e instanceof Cop) {
      this.creatures.set(e, e.hp);
    } else if (e instanceof Cash || e instanceof HealthPack || e instanceof GunPickup) {
      if (!e.enableFilters) return;
      e.enableFilters();
      const color = e instanceof Cash ? 0x6dff7a : e instanceof HealthPack ? 0xff5a5a : 0xfff1a8;
      const filter = e.filters.internal.addGlow(color, 4, 0, 1, false, 10, 8);
      filter.setActive(this.quality >= 2);
      this.glows.push({ obj: e, filter, color, phase: Math.random() * 6 });
    }
  }

  updateCar(car, now) {
    let st = this.cars.get(car);
    if (!st) { st = { hp: car.hp, wrecked: false }; this.cars.set(car, st); }
    const max = car.constructor.hp;

    // explosion
    if (car.wrecked && !st.wrecked) {
      st.wrecked = true;
      st.fireUntil = now + 14000;
      this.explode(car.x, car.y);
      st.flames = this.own(this.scene.add.particles(0, 0, 'flame_01', {
        frequency: 35, speed: { min: 10, max: 60 }, lifespan: { min: 300, max: 750 }, scale: { start: 0.5, end: 0 },
        alpha: { start: 0.9, end: 0 }, rotate: { min: 0, max: 360 }, blendMode: 'ADD', color: [0xffe08a, 0xff8020, 0xb02000],
      }).setDepth(DEPTH.emissive).startFollow(car));
    }
    if (st.flames && now > st.fireUntil) { st.flames.stop(); st.flamesOut = st.flames; st.flames = null; }

    // dégâts : étincelles, puis fumée de plus en plus noire
    if (car.hp < st.hp - 0.5 && !car.wrecked) {
      this.spark.explode(Math.min(24, Math.round((st.hp - car.hp) * 2) + 4), car.x, car.y);
      this.pulse.aberration += 0.003;
    }
    st.hp = car.hp;
    const ratio = car.hp / max;
    if (ratio < 0.5 && !st.smoke) {
      st.smoke = this.own(this.scene.add.particles(0, 0, 'smokegrey2', {
        frequency: 120, speed: { min: 10, max: 40 }, lifespan: { min: 1200, max: 2200 }, scale: { start: 0.15, end: 0.9 },
        alpha: { start: 0.5, end: 0 }, rotate: { min: 0, max: 360 }, tint: [0x555555, 0x777777],
      }).setDepth(DEPTH.smoke).startFollow(car));
    }
    if (st.smoke) {
      const black = ratio < 0.25 || car.wrecked;
      st.smoke.setFrequency(black ? 45 : 120);
      st.smoke.particleTint = black ? 0x1a1a1a : 0x666666;
    }

    // dérapage : traces de pneus + fumée
    const v = car.body.velocity;
    const speed = v.length();
    if (speed > 140 && !car.wrecked) {
      const sx = -Math.sin(car.rotation), sy = Math.cos(car.rotation);
      const lateral = Math.abs(v.x * sx + v.y * sy);
      if (lateral > 100) {
        const fx = Math.cos(car.rotation), fy = Math.sin(car.rotation);
        for (const side of [-1, 1]) {
          const wx = car.x - fx * 24 + sx * 13 * side, wy = car.y - fy * 24 + sy * 13 * side;
          this.decals.stamp('skidmark_short_1', null, wx, wy,
            { rotation: car.rotation, tint: 0x111111, alpha: clamp01(lateral / 400) * 0.45, scaleX: 0.35, scaleY: 0.5 });
          if (Math.random() < 0.5) this.tireSmoke.emitParticleAt(wx, wy, 1);
        }
        this.decals.render();
      }
    }
  }

  explode(x, y) {
    const s = this.scene;
    this.fire.explode(50, x, y);
    this.spark.explode(40, x, y);
    this.smoke.explode(24, x, y);
    const flash = this.own(s.add.image(x, y, 'fx_glow').setBlendMode(ADD).setDepth(DEPTH.emissive + 1).setTint(0xffd28a));
    s.tweens.add({ targets: flash, scale: { from: 1, to: 3.5 }, alpha: { from: 1, to: 0 }, duration: 380, onComplete: () => flash.destroy() });
    this.decals.stamp('fx_glow', null, x, y, { tint: 0x000000, alpha: 0.85, scale: 0.9 });
    this.decals.stamp('smokegrey0', null, x, y, { tint: 0x000000, alpha: 0.6, scale: 1.5, rotation: Math.random() * 6.28 });
    this.decals.render();
    this.shock = { x, y, t: 0 };
    this.pulse.aberration += 0.008;
    this.pulse.exposure += 0.45;
    this.addLight(x, y, 600, 0xff9a40, 1300);
  }

  addLight(x, y, radius, color, ms) {
    this.lights.push({ x, y, radius, color, life: ms, max: ms });
  }

  // ---------- éclairage ----------

  updateLights(now, dt) {
    const rt = this.lightmap;
    const night = nightAmount(now);
    const dark = Math.max(night, this.weather.rain * 0.3);
    this.lights = this.lights.filter((l) => (l.life -= dt * 1000) > 0);
    this.flash = Math.max(0, (this.flash ?? 0) - dt * 3);

    // gyrophares : visibles de jour comme de nuit
    const wanted = this.scene.wanted;
    for (const [car, st] of this.cars) {
      if (!car.active) {
        st.smoke?.destroy(); st.flames?.destroy(); st.flamesOut?.destroy(); st.siren?.forEach((o) => o.destroy());
        this.cars.delete(car);
        continue;
      }
      if (!(car instanceof PoliceCar)) continue;
      const on = (wanted > 0 || car.driver) && !car.wrecked;
      if (on && !st.siren) {
        st.siren = [0xff2030, 0x2050ff].map((c) => this.own(this.scene.add.image(0, 0, 'fx_glow')
          .setBlendMode(ADD).setDepth(DEPTH.emissive).setTint(c).setScale(0.22)));
      }
      if (st.siren) {
        const phase = Math.floor(now / 140) % 2;
        st.siren.forEach((o, i) => {
          const side = i ? 1 : -1;
          o.setPosition(car.x - Math.sin(car.rotation) * 10 * side, car.y + Math.cos(car.rotation) * 10 * side);
          o.setVisible(on).setAlpha(phase === i ? 1 : 0.15);
        });
      }
    }

    // objets à ramasser : la lueur respire
    this.glows = this.glows.filter((g) => {
      if (!g.obj.active) return false;
      g.filter.outerStrength = 3 + Math.sin(now / 250 + g.phase) * 1.5;
      return true;
    });

    const active = this.quality >= 1 && dark > 0.01;
    rt.setVisible(active);
    if (!active) return;

    const view = this.cam.worldView;
    const v = { x: Math.floor(view.x) - LIGHT_MARGIN, y: Math.floor(view.y) - LIGHT_MARGIN, width: rt.width, height: rt.height };
    rt.setPosition(v.x, v.y);
    const ambient = lerpColor(0xffffff, NIGHT_AMBIENT, dark * (1 - this.flash * 0.8));
    rt.clear().fill(ambient, 1);
    const glow = (x, y, radius, color, alpha) => {
      const sx = x - v.x, sy = y - v.y;
      if (sx < -radius || sy < -radius || sx > v.width + radius || sy > v.height + radius) return;
      rt.stamp('fx_glow', null, sx, sy, { scale: radius / 128, tint: color, alpha, blendMode: ADD });
    };
    const flicker = () => 0.85 + Math.random() * 0.15;

    // lampadaires
    for (const l of this.lamps) {
      glow(l.x, l.y, 210, 0xffa050, 0.7 * night);
      glow(l.x, l.y, 46, 0xffd9a8, 0.55 * night);
    }

    // voitures : phares, feux arrière, gyrophares, incendies
    const p = this.scene.player;
    for (const [car, st] of this.cars) {
      const fx = Math.cos(car.rotation), fy = Math.sin(car.rotation);
      const sx = -fy, sy = fx;
      if (car.driver && !car.wrecked) {
        for (const side of [-1, 1]) {
          const hx = car.x + fx * 26 + sx * 12 * side, hy = car.y + fy * 26 + sy * 12 * side;
          rt.stamp('fx_cone', null, hx - v.x, hy - v.y,
            { rotation: car.rotation, originX: 0, originY: 0.5, scale: 0.85, tint: 0xfff1d0, alpha: 0.9 * night, blendMode: ADD });
          glow(car.x - fx * 30 + sx * 12 * side, car.y - fy * 30 + sy * 12 * side, 30, 0xff2020, 0.9 * night);
        }
      }
      if (st.siren?.[0].visible) {
        const phase = Math.floor(now / 140) % 2;
        glow(car.x, car.y, 170, phase ? 0x2050ff : 0xff2030, 0.9);
      }
      if (st.flames) glow(car.x, car.y, 240 * flicker(), 0xff7a20, 0.9 * flicker());
    }

    // le joueur garde un petit halo pour rester lisible
    glow(p.x, p.y, 150, 0x8fa0d0, 0.5);

    // balles, objets à ramasser, lumières temporaires
    for (const b of this.bullets) glow(b.x, b.y, 50, 0xffd080, 0.8);
    for (const g of this.glows) glow(g.obj.x, g.obj.y, 60, g.color, 0.5);
    for (const l of this.lights) glow(l.x, l.y, l.radius, l.color, l.life / l.max);

    rt.render();
  }

  // ---------- caméra : réglages du filtre cinéma ----------

  updateCamera(now, dt) {
    const c = this.cine;
    this.pulse.aberration *= Math.exp(-dt * 4);
    this.pulse.exposure *= Math.exp(-dt * 3.5);
    if (!c || this.quality === 0) return;

    const s = this.scene;
    const p = s.player;
    const v = this.cam.worldView;
    const toUv = (x, y) => [clamp01((x - v.x) / v.width), clamp01(1 - (y - v.y) / v.height)];

    // vitesse : flou radial depuis le joueur
    const car = p.car;
    const speed = car ? clamp01(car.body.velocity.length() / car.constructor.speed) : 0;
    const radial = speed * speed * (this.quality >= 2 ? 0.1 : 0.06);
    [c.centerX, c.centerY] = toUv(p.x, p.y);
    c.radial = radial;
    c.samples = radial > 0.002 ? (this.quality >= 2 ? 16 : 8) : 1;

    // onde de choc des explosions
    if (this.shock) {
      this.shock.t += dt / 0.9;
      [c.shockX, c.shockY] = toUv(this.shock.x, this.shock.y);
      c.shockRadius = this.shock.t * 1.2;
      c.shockStrength = Math.pow(Math.max(0, 1 - this.shock.t), 1.5);
      if (this.shock.t >= 1) this.shock = null;
    } else c.shockStrength = 0;

    // sirène : lueur rouge/bleu sur les bords quand on est recherché
    const wanted = s.wanted;
    const blink = Math.floor(now / 220) % 2;
    const edge = 0.035 * Math.min(wanted, 3);
    c.edgeTint = wanted ? (blink ? [edge, 0, 0] : [0, edge * 0.3, edge]) : [0, 0, 0];

    c.time = now / 1000;
    c.aberration = Math.min(0.01, 0.0015 + speed * 0.004 + this.pulse.aberration);
    c.exposure = 1 + this.pulse.exposure;
    c.desat = s.dead ? 1 : clamp01((35 - p.hp) / 35) * 0.75;
    c.wet = this.weather.rain;
    c.grain = this.quality >= 2 ? 0.05 : 0.03;
    c.vignette = 0.5;
  }

  play(key, volume) {
    if (this.scene.cache.audio.exists(key)) this.scene.sound.play(key, { volume });
  }

  destroy() {
    this.scene.events.off('postupdate', this.update, this);
    this.broken = true;
  }
}

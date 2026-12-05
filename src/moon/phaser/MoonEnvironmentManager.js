import * as Phaser from 'phaser';
import { rand2 } from '../../world/rng.js';

// AMBIANCE SPATIALE de la Lune : ciel étoilé en parallaxe, la Terre au loin, poussière soulevée par les pas,
// pas de pluie, et la nuit terrestre adoucie (c'est le jour lunaire). Tout ce qui est créé ici est détruit par stop().

const STARFIELD = 'moon_starfield';
const DAYLIGHT = 0.35;

function ensureStarfield(scene) {
  if (scene.textures.exists(STARFIELD)) return;
  const tex = scene.textures.createCanvas(STARFIELD, 512, 512);
  const ctx = tex.getContext();
  ctx.fillStyle = '#05060b';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(rand2(i, 1, 99) * 128) * 4, y = Math.floor(rand2(i, 2, 99) * 128) * 4;
    const b = rand2(i, 3, 99);
    ctx.fillStyle = b > 0.93 ? '#9fd8ff' : b > 0.86 ? '#ffe6a8' : `rgba(255,255,255,${0.35 + b * 0.6})`;
    ctx.fillRect(x, y, b > 0.97 ? 8 : 4, b > 0.97 ? 8 : 4);
  }
  tex.refresh();
}

export default class MoonEnvironmentManager {
  constructor(scene) {
    this.scene = scene;
    this.objects = [];
    this.running = false;
    this.weatherSaved = [];
  }

  start() {
    if (this.running) return;
    const s = this.scene;
    this.running = true;
    ensureStarfield(s);
    const cam = s.cameras.main;
    this.savedBg = cam.backgroundColor?.color ?? 0x1b1b1b;
    cam.setBackgroundColor(0x05060b);

    this.sky = s.add.tileSprite(0, 0, 1280, 720, STARFIELD).setOrigin(0).setScrollFactor(0).setDepth(-40);
    this.earth = s.add.image(1120, 130, 'moon_earth').setScrollFactor(0).setDepth(-39).setScale(1.1);
    this.glow = s.add.circle(1120, 130, 78, 0x4cc9f0, 0.12).setScrollFactor(0).setDepth(-39.5);
    this.dust = s.add.particles(0, 0, 'moon_dust', {
      speed: { min: 8, max: 30 }, lifespan: 1400, scale: { start: 0.7, end: 0.2 }, alpha: { start: 0.55, end: 0 },
      gravityY: 6, emitting: false,
    }).setDepth(-5);
    this.objects.push(this.sky, this.earth, this.glow, this.dust);
    for (const cam2 of s.cameras.cameras) if (cam2 !== cam) for (const o of [this.sky, this.earth, this.glow]) cam2.ignore(o);

    this.time = 0;
    this.nextPuff = 0;
    this.muteWeather();
  }

  update(dt) {
    if (!this.running) return;
    const s = this.scene, cam = s.cameras.main, p = s.player;
    this.time += dt;
    this.sky.tilePositionX = cam.scrollX * 0.04;
    this.sky.tilePositionY = cam.scrollY * 0.04;
    this.earth.rotation = Math.sin(this.time * 0.05) * 0.05;
    this.glow.setAlpha(0.1 + Math.sin(this.time * 0.8) * 0.03);
    const moving = p?.body && (Math.abs(p.body.velocity.x) + Math.abs(p.body.velocity.y)) > 20;
    if (moving && this.time > this.nextPuff) {
      this.nextPuff = this.time + 0.12;
      this.dust.explode(2, p.x + Phaser.Math.Between(-8, 8), p.y + Phaser.Math.Between(4, 14));
    }
    for (const w of this.weatherSaved) {
      w.weather.rain = 0;
      w.weather.target = 0;
      w.lightmap?.setAlpha?.(DAYLIGHT);
    }
  }

  puff(x, y, n = 20) {
    if (this.running) this.dust.explode(n, x, y);
  }

  muteWeather() {
    const list = this.scene.events._events?.postupdate;
    const handlers = !list ? [] : Array.isArray(list) ? list : [list];
    this.weatherSaved = handlers
      .map((h) => h.context)
      .filter((c) => c && c.weather && typeof c.weather.rain === 'number')
      .map((c) => ({ weather: c.weather, rain: c.weather.rain, target: c.weather.target, lightmap: c.lightmap ?? null, alpha: c.lightmap?.alpha ?? 1 }));
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    for (const w of this.weatherSaved) {
      w.weather.rain = w.rain;
      w.weather.target = w.target;
      if (w.lightmap?.active) w.lightmap.setAlpha(w.alpha);
    }
    this.weatherSaved = [];
    for (const o of this.objects) o.destroy();
    this.objects = [];
    this.scene.cameras.main.setBackgroundColor(this.savedBg);
  }
}

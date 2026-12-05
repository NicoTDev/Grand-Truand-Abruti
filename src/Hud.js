import * as Phaser from 'phaser';
import Entity from './Entity.js';
import Car from './entities/Car.js';
import PoliceCar from './entities/PoliceCar.js';
import Cop from './entities/Cop.js';
import MissionGiver from './entities/MissionGiver.js';
import PaintShop from './entities/PaintShop.js';
import HealthPack from './entities/HealthPack.js';
import GunPickup from './entities/GunPickup.js';
import Cash from './entities/Cash.js';

// Interface par-dessus le jeu, façon GTA :
//   haut-droite  : heure, étoiles de recherche, argent qui défile, arme + munitions
//   bas-gauche   : radar (la minimap de GameScene) + blips, barres de vie / voiture
//   bas-droite   : compteur de vitesse et nom du véhicule (en voiture)
//   haut-gauche  : bulle d'aide (« Appuie sur E… »)
//   centre       : sous-titres, gros bandeaux (mission réussie, mort), flash de dégâts

const W = 1280, H = 720;
const BIG = 'kenvector_future';   // police des chiffres
const PIX = 'kenpixel';           // police des textes
const GREEN = 0x2fbf4a, RED = 0xe23b3b, BLUE = 0x3b7be2, GOLD = 0xffc93c;

// radar : position et taille à l'écran
const RADAR = { x: 20, y: H - 20 - 14 - 160, w: 250, h: 160 };

// noms de véhicules affichés en bas à droite quand on monte
const CAR_NAMES = {
  car_red: 'Tomate Turbo', car_blue: 'Bleuet GT', car_yellow: 'Taxi Banane', car_green: 'Cornichon S',
  police_car: 'Patrouilleur',
};

const text = (scene, x, y, str, size, color = '#ffffff', font = PIX, stroke = 6) =>
  scene.add.text(x, y, str, { fontFamily: font, fontSize: size, color, stroke: '#000000', strokeThickness: stroke });

export default class Hud extends Phaser.Scene {
  constructor() { super('hud'); }

  create() {
    this.game_ = this.scene.get('game');
    this.shownMoney = 0;
    this.lastMoney = null;
    this.lastHp = null;
    this.lastWanted = 0;
    this.lastCar = null;
    this.deadShown = false;
    this.cameras.main.setAlpha(0);   // caché tant que la partie n'a pas commencé

    this.makeVignette();
    this.vignette = this.add.image(W / 2, H / 2, 'hud_vignette').setAlpha(0).setTint(0xff0000);

    // ---------- haut-droite ----------
    const R = W - 20;
    this.clock = text(this, R, 10, '', 24, '#ffffff', BIG, 5).setOrigin(1, 0);
    this.stars = [];
    for (let i = 0; i < 5; i++) {
      const s = this.add.star(R - 16 - (4 - i) * 38, 66, 5, 7, 17, 0xffffff).setStrokeStyle(3, 0x000000);
      this.stars.push(s);
    }
    this.money = text(this, R, 88, '$00000000', 34, '#3fd15a', BIG, 7).setOrigin(1, 0);
    this.moneyDelta = text(this, R, 132, '', 22, '#3fd15a', BIG, 5).setOrigin(1, 0).setAlpha(0);

    this.weaponBox = this.add.graphics();
    this.weaponBox.fillStyle(0x000000, 0.55).fillRoundedRect(R - 170, 166, 170, 64, 10)
      .lineStyle(2, 0xffffff, 0.25).strokeRoundedRect(R - 170, 166, 170, 64, 10);
    this.weapon = this.add.image(R - 128, 198, 'weapon_gun').setScale(1.6);
    this.ammo = text(this, R - 12, 198, '30', 30, '#ffffff', BIG, 5).setOrigin(1, 0.5);
    this.ammoLabel = text(this, R - 12, 176, 'BALLES', 11, '#bbbbbb', PIX, 3).setOrigin(1, 0.5);

    // ---------- bas-gauche : radar ----------
    const { x, y, w, h } = RADAR;
    this.radarBg = this.add.graphics();
    this.radarBg.fillStyle(0x000000, 0.6).fillRoundedRect(x - 6, y - 6, w + 12, h + 12 + 18, 8);
    this.radarFrame = this.add.graphics();
    this.blips = this.add.graphics();
    this.bars = this.add.graphics();
    this.radarN = text(this, x + w / 2, y + 2, 'N', 14, '#ffffff', PIX, 4).setOrigin(0.5, 0);

    // ---------- bas-droite : véhicule ----------
    this.speedo = this.add.graphics();
    this.speed = text(this, W - 90, H - 78, '0', 44, '#ffffff', BIG, 7).setOrigin(0.5);
    this.speedUnit = text(this, W - 90, H - 46, 'KM/H', 14, '#cccccc', PIX, 4).setOrigin(0.5);
    this.carName = text(this, W - 190, H - 60, '', 34, '#ffd23f', BIG, 7).setOrigin(1, 0.5).setAlpha(0);

    // ---------- haut-gauche : aide ----------
    this.helpBox = this.add.graphics().setAlpha(0);
    this.help = text(this, 34, 30, '', 18, '#ffffff', PIX, 0).setAlpha(0);
    this.questJournal = text(this, 22, 84, '', 15, '#ffe198', 'monospace', 4).setLineSpacing(5);

    // ---------- centre ----------
    this.message = text(this, W / 2, H - 92, '', 26, '#ffffff', PIX, 6).setOrigin(0.5).setAlign('center').setAlpha(0);
    this.bannerBg = this.add.rectangle(W / 2, H / 2 - 40, W, 110, 0x000000, 0.6).setAlpha(0);
    this.banner = text(this, W / 2, H / 2 - 52, '', 64, '#ffc93c', BIG, 10).setOrigin(0.5).setAlpha(0);
    this.bannerSub = text(this, W / 2, H / 2 + 4, '', 22, '#ffffff', PIX, 5).setOrigin(0.5).setAlpha(0);
    this.deathFade = this.add.rectangle(W / 2, H / 2, W, H, 0x000000).setAlpha(0);
    this.deathText = text(this, W / 2, H / 2 - 20, 'T\'ES MORT', 96, '#c81e1e', BIG, 12).setOrigin(0.5).setAlpha(0);
    this.deathSub = text(this, W / 2, H / 2 + 60, 'Appuie sur R pour recommencer', 24, '#ffffff', PIX, 6).setOrigin(0.5).setAlpha(0);
    this.dialogueTarget = null;
    this.dialoguePanel = this.add.container(W / 2, H - 36).setDepth(20).setVisible(false);
  }

  openDialogue(target, dialogue, nodeId) {
    const node = dialogue.nodes[nodeId];
    if (!node) return this.closeDialogue();

    const panel = this.dialoguePanel;
    panel.removeAll(true);
    this.dialogueTarget = target;
    const background = this.add.rectangle(-392, 0, 784, 1, 0x101820, 0.98)
      .setOrigin(0).setStrokeStyle(2, 0x70c1b3);
    const speaker = text(this, -368, 16, dialogue.speaker, 21, '#70c1b3', PIX, 0);
    const line = text(this, -368, 47, node.text, 24, '#ffffff', PIX, 0).setWordWrapWidth(736, true);
    panel.add([background, speaker, line]);

    let y = line.y + line.height + 16;
    for (const choice of node.choices) {
      const button = text(this, -368, y, choice.label, 20, '#ffffff', PIX, 0)
        .setWordWrapWidth(712, true)
        .setBackgroundColor('#253846')
        .setPadding(12, 7)
        .setInteractive({ useHandCursor: true });
      button.on('pointerover', () => button.setBackgroundColor('#39576a'));
      button.on('pointerout', () => button.setBackgroundColor('#253846'));
      button.on('pointerup', () => {
        if (this.game_.dead || !target.active || this.game_.player.distanceTo(target) >= 100) {
          return this.closeDialogue();
        }
        if (choice.acceptQuest) target.acceptQuest();
        if (choice.next) this.openDialogue(target, dialogue, choice.next);
        else this.closeDialogue();
      });
      panel.add(button);
      y += button.height + 8;
    }
    const hint = text(this, -368, y + 4, '[E] Fermer', 16, '#c4d0db', PIX, 0);
    panel.add(hint);
    const height = hint.y + hint.height + 18;
    const scale = Math.min(1, (H - 72) / height);
    background.setSize(784, height);
    panel.setScale(scale).setY(H - 36 - height * scale).setVisible(true);
  }

  closeDialogue() {
    this.dialogueTarget = null;
    this.dialoguePanel.setVisible(false).removeAll(true);
  }

  // texture de vignette (bords rouges quand on prend des coups)
  makeVignette() {
    if (this.textures.exists('hud_vignette')) return;
    const tex = this.textures.createCanvas('hud_vignette', W, H);
    const ctx = tex.getContext();
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    tex.refresh();
  }

  // ---------- API (appelée par GameScene.say) ----------
  say(str, ms = 3000) {
    const game = this.game_;
    if (game.dead) return;                                  // l'écran de mort s'en charge
    if (/^mission réussie/i.test(str)) {                    // gros bandeau doré
      const [title, ...rest] = str.split('!');
      return this.showBanner(title.trim().toUpperCase(), rest.join('!').trim(), '#ffc93c', ms);
    }
    this.tweens.killTweensOf(this.message);
    this.message.setText(str).setAlpha(0).setY(H - 82);
    this.tweens.add({ targets: this.message, alpha: 1, y: H - 92, duration: 180, ease: 'Quad.out' });
    this.timer?.remove();
    this.timer = this.time.delayedCall(ms, () => this.tweens.add({ targets: this.message, alpha: 0, duration: 300 }));
  }

  showBanner(title, sub = '', color = '#ffc93c', ms = 3500) {
    const parts = [this.bannerBg, this.banner, this.bannerSub];
    this.tweens.killTweensOf(parts);
    this.banner.setText(title).setColor(color).setScale(1.6);
    this.bannerSub.setText(sub);
    parts.forEach((o) => o.setAlpha(0));
    this.tweens.add({ targets: parts, alpha: 1, duration: 250 });
    this.tweens.add({ targets: this.banner, scale: 1, duration: 350, ease: 'Back.out' });
    this.tweens.add({ targets: parts, alpha: 0, delay: ms, duration: 500 });
  }

  // ---------- chaque image ----------
  update(time, delta) {
    const game = this.game_;
    const p = game.player;
    if (!game.sys.isActive() || !p?.active) return;
    const dt = delta / 1000;
    const now = game.time.now;

    // apparition en fondu au début de la partie, radar compris
    const cam = this.cameras.main;
    cam.setAlpha(Phaser.Math.Linear(cam.alpha, game.started ? 1 : 0, Math.min(1, dt * 4)));
    const radarCam = game.cameras.cameras.find((c) => c !== game.cameras.main);
    if (radarCam) {
      radarCam.setViewport(RADAR.x, RADAR.y, RADAR.w, RADAR.h).setAlpha(cam.alpha);
    }

    this.updateClock(now);
    this.updateMoney(p, dt);
    this.updateHealth(p);
    this.updateWanted(game, now);
    this.updateWeapon(p);
    this.updateRadar(game, p, radarCam, now);
    this.updateVehicle(p);
    this.updateHelp(game, p);
    this.updateDeath(game);
    this.questJournal.setText(!game.dead && !this.dialogueTarget ? game.questCampaign?.journal() ?? '' : '');
  }

  // 1 seconde réelle = 1 minute de jeu, on commence à 22 h
  updateClock(now) {
    const min = Math.floor(22 * 60 + now / 1000) % (24 * 60);
    const hh = String(Math.floor(min / 60)).padStart(2, '0'), mm = String(min % 60).padStart(2, '0');
    this.clock.setText(`${hh}${Math.floor(now / 500) % 2 ? ':' : ' '}${mm}`);
  }

  updateMoney(p, dt) {
    if (this.lastMoney === null) this.lastMoney = this.shownMoney = p.money;
    const diff = p.money - this.lastMoney;
    if (diff) {
      this.lastMoney = p.money;
      const gain = diff > 0;
      this.tweens.killTweensOf(this.moneyDelta);
      this.moneyDelta.setText(`${gain ? '+' : '-'}$${Math.abs(diff)}`).setColor(gain ? '#3fd15a' : '#e23b3b').setAlpha(1).setY(132);
      this.tweens.add({ targets: this.moneyDelta, alpha: 0, y: 122, delay: 1200, duration: 600 });
      this.tweens.add({ targets: this.money, scale: { from: 1.15, to: 1 }, duration: 250 });
    }
    // compteur qui défile
    this.shownMoney += (p.money - this.shownMoney) * Math.min(1, dt * 6);
    if (Math.abs(p.money - this.shownMoney) < 1) this.shownMoney = p.money;
    const v = Math.round(this.shownMoney);
    this.money.setText((v < 0 ? '-$' : '$') + String(Math.abs(v)).padStart(8, '0'));
  }

  updateHealth(p) {
    if (this.lastHp !== null && p.hp < this.lastHp) {
      this.tweens.killTweensOf(this.vignette);
      this.vignette.setAlpha(Math.min(0.9, 0.35 + (this.lastHp - p.hp) / 30));
      this.tweens.add({ targets: this.vignette, alpha: 0, duration: 600 });
      this.hurtUntil = this.game_.time.now + 300;
    }
    this.lastHp = p.hp;
  }

  updateWanted(game, now) {
    const wanted = game.wanted;
    if (wanted > this.lastWanted) {
      for (let i = this.lastWanted; i < wanted; i++) {
        this.tweens.add({ targets: this.stars[i], scale: { from: 2.2, to: 1 }, duration: 400, ease: 'Back.out' });
      }
    }
    this.lastWanted = wanted;
    // les étoiles clignotent quand elles sont sur le point de baisser (après 10 s sans crime)
    const cooling = wanted > 0 && now - game.lastCrime > 10000;
    const blink = Math.floor(now / 250) % 2;
    this.stars.forEach((s, i) => {
      if (i < wanted) {
        s.setFillStyle(cooling && blink ? 0x777777 : 0xffffff).setStrokeStyle(3, 0x000000).setAlpha(1);
      } else {
        s.setFillStyle(0x000000, 0.35).setStrokeStyle(2, 0x000000, 0.6).setAlpha(wanted ? 1 : 0.55);
      }
    });
  }

  updateWeapon(p) {
    const empty = p.ammo <= 0;
    this.ammo.setText(empty ? 'VIDE' : String(p.ammo)).setColor(empty ? '#e23b3b' : p.ammo <= 5 ? '#ffb13b' : '#ffffff');
    this.weapon.setAlpha(empty ? 0.35 : 1);
    if (this.lastAmmo !== undefined && p.ammo > this.lastAmmo) {
      this.tweens.add({ targets: this.ammo, scale: { from: 1.4, to: 1 }, duration: 250 });
    }
    this.lastAmmo = p.ammo;
  }

  updateRadar(game, p, radarCam, now) {
    const { x, y, w, h } = RADAR;
    const cx = x + w / 2, cy = y + h / 2;
    const zoom = radarCam?.zoom ?? 0.1;
    const wanted = game.wanted;
    const flash = Math.floor(now / 200) % 2;

    // cadre : clignote rouge/bleu quand la police te cherche
    const frame = this.radarFrame.clear();
    frame.lineStyle(3, wanted ? (flash ? RED : BLUE) : 0xffffff, wanted ? 1 : 0.8).strokeRect(x, y, w, h);

    // blips (position monde → position radar ; les importants restent collés au bord)
    const g = this.blips.clear();
    const toRadar = (e, stick) => {
      let bx = cx + (e.x - p.x) * zoom, by = cy + (e.y - p.y) * zoom;
      const inside = bx > x + 4 && bx < x + w - 4 && by > y + 4 && by < y + h - 4;
      if (!inside && !stick) return null;
      bx = Phaser.Math.Clamp(bx, x + 6, x + w - 6);
      by = Phaser.Math.Clamp(by, y + 6, y + h - 6);
      return { bx, by, inside };
    };
    const dot = (e, color, r, stick = false) => {
      const b = toRadar(e, stick);
      if (!b) return;
      g.fillStyle(0x000000, 1).fillCircle(b.bx, b.by, r + 1.5).fillStyle(color, 1).fillCircle(b.bx, b.by, r);
    };
    const square = (e, color, s, stick = false) => {
      const b = toRadar(e, stick);
      if (!b) return;
      g.fillStyle(0x000000, 1).fillRect(b.bx - s - 1.5, b.by - s - 1.5, 2 * s + 3, 2 * s + 3)
        .fillStyle(color, 1).fillRect(b.bx - s, b.by - s, 2 * s, 2 * s);
    };

    for (const e of game.entities.getChildren()) {
      if (!e.active || e === p) continue;
      if (e instanceof Cop) dot(e, flash ? RED : BLUE, 3);
      else if (e instanceof PoliceCar && e !== p.car) square(e, wanted && flash ? RED : BLUE, 3);
      else if (e instanceof MissionGiver && e.step < 2) square(e, GOLD, 5, true);
      else if (e instanceof PaintShop && wanted) square(e, 0xff66cc, 5, true);
      else if (e instanceof HealthPack) dot(e, 0x4cff6a, 2.5);
      else if (e instanceof GunPickup) dot(e, 0xffffff, 2.5);
      else if (e instanceof Cash) dot(e, 0x3fd15a, 2);
    }
    for (const marker of game.questCampaign?.markers() ?? []) square(marker, 0x70e5d1, 5, true);

    // le joueur : flèche blanche au centre, orientée comme lui (ou sa voiture)
    const rot = (p.car ?? p).rotation;
    const pt = (a, r) => ({ x: cx + Math.cos(rot + a) * r, y: cy + Math.sin(rot + a) * r });
    const tri = [pt(0, 9), pt(2.5, 7), pt(-2.5, 7)];
    g.fillStyle(0x000000, 1).fillTriangle(...[pt(0, 12), pt(2.5, 9.5), pt(-2.5, 9.5)].flatMap((q) => [q.x, q.y]));
    g.fillStyle(0xffffff, 1).fillTriangle(...tri.flatMap((q) => [q.x, q.y]));

    // barres sous le radar : vie (+ voiture quand on conduit)
    const b = this.bars.clear();
    const by = y + h + 6, bh = 10;
    const hurt = now < (this.hurtUntil ?? 0);
    const hp = Phaser.Math.Clamp(p.hp / 100, 0, 1);
    const lowBlink = hp < 0.25 && Math.floor(now / 300) % 2;
    const hpColor = hurt || lowBlink ? RED : GREEN;
    const car = p.car;
    const hpW = car ? w / 2 - 3 : w;
    b.fillStyle(0x0f3d18, 1).fillRect(x, by, hpW, bh).fillStyle(hpColor, 1).fillRect(x, by, hpW * hp, bh);
    if (car) {
      const chp = Phaser.Math.Clamp(car.hp / car.constructor.hp, 0, 1);
      const bx2 = x + w / 2 + 3;
      b.fillStyle(0x3d2a0f, 1).fillRect(bx2, by, w / 2 - 3, bh)
        .fillStyle(chp < 0.3 ? RED : 0xffa31a, 1).fillRect(bx2, by, (w / 2 - 3) * chp, bh);
    }
  }

  updateVehicle(p) {
    const car = p.car;
    // nom du véhicule en entrant, comme dans les vrais jeux de truands
    if (car && car !== this.lastCar) {
      this.tweens.killTweensOf(this.carName);
      this.carName.setText(CAR_NAMES[car.texture.key] ?? 'Bagnole').setAlpha(0).setX(W - 170);
      this.tweens.add({ targets: this.carName, alpha: 1, x: W - 190, duration: 300, ease: 'Quad.out' });
      this.tweens.add({ targets: this.carName, alpha: 0, delay: 2500, duration: 600 });
    }
    if (!car) this.carName.setAlpha(0);
    this.lastCar = car;

    const g = this.speedo.clear();
    this.speed.setVisible(!!car);
    this.speedUnit.setVisible(!!car);
    if (!car) return;
    const v = car.body.velocity.length();
    const ratio = Phaser.Math.Clamp(v / (car.constructor.speed ?? Car.speed), 0, 1);
    this.speed.setText(String(Math.round(v * 0.36)));   // 1 px = 10 cm, environ
    const cx = W - 90, cy = H - 70, r = 58;
    const start = Phaser.Math.DegToRad(135), span = Phaser.Math.DegToRad(270);
    g.fillStyle(0x000000, 0.55).fillCircle(cx, cy, r + 10);
    g.lineStyle(8, 0xffffff, 0.15).beginPath().arc(cx, cy, r, start, start + span).strokePath();
    const color = ratio > 0.85 ? RED : ratio > 0.6 ? 0xffa31a : 0xffffff;
    if (ratio > 0.01) g.lineStyle(8, color, 1).beginPath().arc(cx, cy, r, start, start + span * ratio).strokePath();
  }

  // bulle d'aide en haut à gauche quand quelque chose est à portée de E
  updateHelp(game, p) {
    let msg = '';
    if (!p.car && !this.dialogueTarget && game.started && !game.dead) {
      const near = game.entities.getChildren()
        .filter((e) => e !== p && e.active && e.onInteract !== Entity.prototype.onInteract && p.distanceTo(e) < 90)
        .sort((a, b) => p.distanceTo(a) - p.distanceTo(b))[0];
      if (near instanceof PoliceCar) msg = 'Appuie sur [E] pour voler la voiture de police.\nAttention : +2 étoiles !';
      else if (near instanceof Car) msg = near.hp > 0 ? 'Appuie sur [E] pour voler la voiture.' : 'Cette voiture est une épave.';
      else if (near?.questPrompt) msg = `[E] ${near.questPrompt}`;
      else if (near) msg = 'Appuie sur [E] pour parler.';
    }
    if (msg !== this.help.text) {
      this.help.setText(msg);
      this.helpBox.clear();
      if (msg) {
        this.helpBox.fillStyle(0x000000, 0.7).fillRoundedRect(20, 18, this.help.width + 28, this.help.height + 24, 6);
      }
    }
    const a = Phaser.Math.Linear(this.help.alpha, msg ? 1 : 0, 0.2);
    this.help.setAlpha(a);
    this.helpBox.setAlpha(a);
  }

  updateDeath(game) {
    if (!game.dead || this.deadShown) return;
    this.closeDialogue();
    this.deadShown = true;
    this.timer?.remove();
    this.message.setAlpha(0);
    this.tweens.add({ targets: this.deathFade, alpha: 0.55, duration: 1200 });
    this.deathText.setScale(2.5);
    this.tweens.add({ targets: this.deathText, alpha: 1, scale: 1, delay: 400, duration: 700, ease: 'Cubic.out' });
    this.tweens.add({ targets: this.deathSub, alpha: 1, delay: 1400, duration: 500 });
    this.cameras.main.shake(400, 0.01);
  }
}

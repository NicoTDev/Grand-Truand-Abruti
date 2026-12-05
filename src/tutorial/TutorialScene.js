import * as Phaser from 'phaser';
import { PAGES } from './pages.js';

// Écran de tutoriel par-dessus le jeu (le jeu est en pause pendant la lecture).
// ← → ou clic pour changer de page, Entrée pour avancer, H pour fermer (géré par src/entities/_Tutoriel.js).
export const TUTORIAL_KEY = 'tutoriel';
const SEEN = 'tutoriel-vu';
const W = 1280, H = 720;
const FONT = 'monospace';

export function tutorialSeen() {
  try { return localStorage.getItem(SEEN) === '1'; } catch { return false; }
}

export default class TutorialScene extends Phaser.Scene {
  constructor() { super(TUTORIAL_KEY); }

  init(data) {
    this.page = data?.page ?? 0;
  }

  create() {
    const game = this.scene.get('game');
    this.pausedGame = !!game?.sys.isActive();
    if (this.pausedGame) this.scene.pause('game');
    this.scene.bringToTop();

    this.add.rectangle(0, 0, W, H, 0x05060b, 0.82).setOrigin(0).setInteractive();
    this.panel = this.add.rectangle(W / 2, H / 2, 980, 580, 0x14161f, 0.96).setStrokeStyle(3, 0xffc93c);
    this.title = this.add.text(W / 2, 110, '', { fontFamily: FONT, fontSize: 40, fontStyle: 'bold', color: '#ffc93c', stroke: '#000', strokeThickness: 6 }).setOrigin(0.5);
    this.body = this.add.container(0, 0);
    this.dots = this.add.graphics();

    const button = (x, label, onClick) => {
      const t = this.add.text(x, 615, label, { fontFamily: FONT, fontSize: 20, color: '#ffffff', backgroundColor: '#285943', padding: { x: 14, y: 8 } })
        .setOrigin(0.5).setInteractive({ useHandCursor: true });
      t.on('pointerover', () => t.setBackgroundColor('#3a7d5d'));
      t.on('pointerout', () => t.setBackgroundColor('#285943'));
      t.on('pointerdown', onClick);
      return t;
    };
    this.prevBtn = button(260, '◀ Précédent', () => this.go(-1));
    this.nextBtn = button(1020, 'Suivant ▶', () => this.go(1));
    this.closeBtn = button(W / 2, 'Jouer (H)', () => this.close());

    const kb = this.input.keyboard;
    kb.on('keydown-LEFT', () => this.go(-1));
    kb.on('keydown-RIGHT', () => this.go(1));
    kb.on('keydown-ENTER', () => (this.page === PAGES.length - 1 ? this.close() : this.go(1)));

    this.render();
  }

  go(d) {
    const next = Phaser.Math.Clamp(this.page + d, 0, PAGES.length - 1);
    if (next === this.page) return;
    this.page = next;
    this.render();
  }

  render() {
    const p = PAGES[this.page];
    const color = Phaser.Display.Color.HexStringToColor(p.color).color;
    this.panel.setStrokeStyle(3, color);
    this.title.setText(p.title.toUpperCase()).setColor(p.color);
    this.body.removeAll(true);

    let y = 165;
    for (const para of p.text ?? []) {
      const t = this.add.text(W / 2, y, para, { fontFamily: FONT, fontSize: 19, color: '#e8eaf0', align: 'center', lineSpacing: 6, wordWrap: { width: 860 } }).setOrigin(0.5, 0);
      this.body.add(t);
      y += t.height + 16;
    }
    y += 6;
    for (const [key, what] of p.rows ?? []) {
      const k = this.add.text(380, y, key, { fontFamily: FONT, fontSize: 17, fontStyle: 'bold', color: '#14161f', backgroundColor: p.color, padding: { x: 8, y: 4 } }).setOrigin(1, 0);
      const d = this.add.text(400, y + 3, what, { fontFamily: FONT, fontSize: 18, color: '#ffffff', wordWrap: { width: 600 } });
      this.body.add([k, d]);
      y += Math.max(k.height, d.height + 3) + 9;
    }

    this.dots.clear();
    const x0 = W / 2 - (PAGES.length - 1) * 11;
    PAGES.forEach((_, i) => this.dots.fillStyle(i === this.page ? color : 0x555a66, 1).fillCircle(x0 + i * 22, 568, i === this.page ? 6 : 4));

    this.prevBtn.setVisible(this.page > 0);
    this.nextBtn.setVisible(this.page < PAGES.length - 1);
    this.closeBtn.setText(this.page === PAGES.length - 1 ? 'Jouer ! (H)' : 'Passer (H)');
  }

  close() {
    try { localStorage.setItem(SEEN, '1'); } catch { /* tant pis */ }
    if (this.pausedGame) this.scene.resume('game');
    this.scene.stop();
  }
}

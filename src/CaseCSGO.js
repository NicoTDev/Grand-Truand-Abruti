import * as Phaser from 'phaser';
import CaseAnimation from './CaseAnimation.js';
import { WEAPONS, randomWeaponId } from './weapons/weaponTypes.js';
import { ensureWeaponTextures } from './weapons/sprites.js';

const CASE_COST = 100;

export default class CaseCSGO extends Phaser.Scene {
    constructor() {
        super('case-csgo');
    }

    create() {
        ensureWeaponTextures(this);
        this.createAnimation();

        this.uiContainer = this.add.container(0, 0).setVisible(false).setDepth(5);
        const background = this.add.rectangle(640, 360, 400, 300, 0x000000, 0.8).setOrigin(0.5);
        const button = this.add.text(640, 410, `Ouvrir une caisse (${CASE_COST}$)`, {
            fontFamily: 'monospace',
            fontSize: 20,
            color: '#ffffff',
            backgroundColor: '#007bff',
            padding: { x: 10, y: 5 },
        }).setOrigin(0.5).setInteractive();
        this.uiContainer.add([background, button]);

        this.resultText = this.add.text(640, 250, '', {
            fontFamily: 'monospace',
            fontSize: 22,
            color: '#ffff00',
            align: 'center',
            stroke: '#000000',
            strokeThickness: 4,
        }).setOrigin(0.5).setDepth(12).setVisible(false);

        this.closeButton = this.add.text(640, 470, 'Fermer', {
            fontFamily: 'monospace',
            fontSize: 20,
            color: '#ffffff',
            backgroundColor: '#dc3545',
            padding: { x: 10, y: 5 },
        }).setOrigin(0.5).setDepth(12).setInteractive().setVisible(false);

        // Indice : apparaît quand on peut s'offrir une caisse
        this.hint = this.add.text(640, 700, `Appuie sur ÉCHAP pour ouvrir une caisse (${CASE_COST}$)`, {
            fontFamily: 'monospace',
            fontSize: 18,
            color: '#ffd23f',
            backgroundColor: 'rgba(0, 0, 0, 0.6)',
            padding: { x: 12, y: 6 },
            stroke: '#000000',
            strokeThickness: 3,
        }).setOrigin(0.5).setDepth(20).setScrollFactor(0).setVisible(false);

// petite pulsation pour attirer l'œil
        this.tweens.add({ targets: this.hint, alpha: { from: 0.55, to: 1 }, duration: 700, yoyo: true, repeat: -1 });

        button.on('pointerdown', () => {
            if (!this.animation || this.animation.isAnimating) return;

            const player = this.scene.get('game')?.player;

            // --- ARGENT : change 'player.money' si ton argent est stocké ailleurs ---
            if (player) {
                const money = player.money ?? 0;
                if (money < CASE_COST) {
                    this.resultText.setColor('#ff5555')
                        .setText(`Pas assez d'argent — il faut ${CASE_COST}$`)
                        .setVisible(true);
                    return; // on garde le menu ouvert, pas de spin
                }
                player.money = money - CASE_COST; // on paie l'ouverture
            }
            // ----------------------------------------------------------------------

            const winId = randomWeaponId();

            const stripLength = 60;
            const items = [];
            for (let i = 0; i < stripLength; i++) items.push(this.itemFor(randomWeaponId()));
            const winningIndex = stripLength - Phaser.Math.Between(6, 12);
            items[winningIndex] = this.itemFor(winId);

            this.uiContainer.setVisible(false);
            this.resultText.setVisible(false);
            this.closeButton.setVisible(false);

            this.animation.start(items, winningIndex, () => this.onWin(winId));
        });

        this.closeButton.on('pointerdown', () => {
            this.animation.close();
            this.resultText.setVisible(false);
            this.closeButton.setVisible(false);
            this.uiContainer.setVisible(true);
        });

        this.input.keyboard.on('keydown-ESC', () => {
            if (this.animation && this.animation.isAnimating) return;
            this.uiContainer.setVisible(!this.uiContainer.visible);
        });
    }

    update() {
        if (!this.hint) return;
        const game = this.scene.get('game');
        const player = game?.player;

        const canOpen = player
            && (player.money ?? 0) >= CASE_COST   // assez d'argent
            && !this.uiContainer.visible          // menu caisse pas déjà ouvert
            && !this.animation.isAnimating         // pas en pleine ouverture
            && game.started && !game.dead;         // partie en cours

        this.hint.setVisible(!!canOpen);
    }

    itemFor(id) {
        const def = WEAPONS[id];
        return { id, name: def.name, image: def.sprite, tint: def.tint };
    }

    onWin(winId) {
        const def = WEAPONS[winId];
        const arsenal = this.scene.get('game')?.player?.arsenal;

        let msg = `Vous avez gagné : ${def.name}`;
        if (arsenal) {
            const unlocked = arsenal.pickUp(winId, def.pickupAmmo);
            msg += unlocked ? '\nDébloqué dans la roue (Q) !' : '\nRoue pleine — non débloqué';
        }

        this.resultText.setColor('#ffff00').setText(msg).setVisible(true);
        this.closeButton.setVisible(true);
    }

    createAnimation() {
        this.animation = new CaseAnimation(this, 640, 360);
    }
}
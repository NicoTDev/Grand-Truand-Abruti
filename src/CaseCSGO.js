import * as Phaser from 'phaser';
import CaseAnimation from './CaseAnimation.js';

export default class CaseCSGO extends Phaser.Scene {
    constructor() {
        super('case-csgo');
    }

    preload() {
        this.load.image('item1', 'path/to/item1.png');
        this.load.image('item2', 'path/to/item2.png');
        this.load.image('item3', 'path/to/item3.png');
        this.load.image('item4', 'path/to/item4.png');
        this.load.image('item5', 'path/to/item5.png');
    }

    create() {
        this.createAnimation();

        this.uiContainer = this.add.container(0, 0).setVisible(false).setDepth(5);

        const background = this.add.rectangle(640, 360, 400, 300, 0x000000, 0.8).setOrigin(0.5);
        const button = this.add.text(640, 410, 'Ouvrir une caisse', {
            fontFamily: 'monospace',
            fontSize: 20,
            color: '#ffffff',
            backgroundColor: '#007bff',
            padding: { x: 10, y: 5 },
        }).setOrigin(0.5).setInteractive();

        // Définir les armes avec leur rareté
        const weapons = [
            { name: 'Pistolet', image: 'item1', rarity: 50 },
            { name: 'Fusil', image: 'item2', rarity: 30 },
            { name: 'Sniper', image: 'item3', rarity: 15 },
            { name: 'Couteau', image: 'item4', rarity: 4 },
            { name: 'Gant', image: 'item5', rarity: 1 },
        ];

        button.on('pointerdown', () => {
            if (this.animation && !this.animation.isAnimating) {
                // Choisir une arme gagnante en fonction de la rareté
                const totalRarity = weapons.reduce((sum, weapon) => sum + weapon.rarity, 0);
                const randomValue = Phaser.Math.Between(1, totalRarity);
                let cumulativeRarity = 0;
                const winningWeapon = weapons.find((weapon) => {
                    cumulativeRarity += weapon.rarity;
                    return randomValue <= cumulativeRarity;
                });

                // Générer 100 boîtes avec l'arme gagnante incluse
                const boxes = [];
                for (let i = 0; i < 99; i++) {
                    boxes.push(weapons[Phaser.Math.Between(0, weapons.length - 1)]);
                }
                const winningIndex = Phaser.Math.Between(0, 99);
                boxes.splice(winningIndex, 0, winningWeapon);

                // Démarrer l'animation
                this.animation.start(boxes, winningWeapon, () => {
                    console.log(`Vous avez gagné : ${winningWeapon.name}`);
                    this.input.once('pointerdown', () => {
                        if (this.animation) {
                            this.animation.destroy();
                            this.createAnimation();
                        }
                    });
                });
            }
        });

        this.uiContainer.add([background, button]);

        this.input.keyboard.on('keydown-ESC', () => {
            this.uiContainer.setVisible(!this.uiContainer.visible);
        });
    }

    createAnimation() {
        this.animation = new CaseAnimation(this, 640, 360);
    }
}
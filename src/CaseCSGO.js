import * as Phaser from 'phaser';

export default class CaseCSGO extends Phaser.Scene {
    constructor() {
        super('case-csgo');
    }

    preload() {
        this.load.image('item1', 'path/to/item1.png');
        this.load.image('item2', 'path/to/item2.png');
        this.load.image('item3', 'path/to/item3.png');
    }

    create() {
        // Interface utilisateur
        this.uiContainer = this.add.container(640, 360).setVisible(false);

        const background = this.add.rectangle(0, 0, 400, 300, 0x000000, 0.8).setOrigin(0.5);
        const button = this.add.text(0, 50, 'Ouvrir une caisse', {
            fontFamily: 'monospace',
            fontSize: 20,
            color: '#ffffff',
            backgroundColor: '#007bff',
            padding: { x: 10, y: 5 },
        }).setOrigin(0.5).setInteractive();

        button.on('pointerdown', () => {
            if (this.uiContainer.visible) {
                this.showCaseBoxes();
            }
        });

        this.uiContainer.add([background, button]);

        // Touche ESC pour afficher/masquer l'interface
        this.input.keyboard.on('keydown-ESC', () => {
            this.toggleUI();
        });

        // Zone pour les boîtes (initialement masquée)
        this.caseArea = this.add.container(640, 0).setVisible(false);
    }

    toggleUI() {
        this.uiContainer.setVisible(!this.uiContainer.visible);
        if (!this.uiContainer.visible) {
            this.caseArea.setVisible(false); // Masquer les boîtes si l'UI est fermée
        }
    }

    showCaseBoxes() {
        this.caseArea.removeAll(); // Réinitialiser les boîtes
        this.caseArea.setVisible(true);

        const items = ['item1', 'item2', 'item3'];
        const boxWidth = 100;
        const gap = 0;
        const totalWidth = 10 * (boxWidth + gap); // Largeur totale des boîtes
        const startX = -totalWidth / 2; // Centrer horizontalement

        for (let i = 0; i < 9; i++) {
            const x = startX + i * (boxWidth + gap); // Position horizontale centrée
            const box = this.add.container(x, 0); // Centré dans `caseArea`

            const background = this.add.rectangle(0, 0, boxWidth, 100, 0xffffff).setOrigin(0.5);
            const image = this.add.image(0, 0, items[i % items.length]).setDisplaySize(80, 80);
            const text = this.add.text(0, 0, `${i + 1}`, {
                fontFamily: 'monospace',
                fontSize: 16,
                color: '#000000',
            }).setOrigin(0.5);

            box.add([background, image, text]);
            this.caseArea.add(box);
        }

        this.caseArea.setPosition(640, 360); // Centrer le conteneur sur l'écran

        // Animation continue
        this.time.addEvent({
            delay: 16,
            callback: this.scrollBoxes,
            callbackScope: this,
            loop: true,
        });
    }

    scrollBoxes() {
        const boxWidth = 100;
        const gap = 5;
        const areaWidth = 1000; // Largeur de la zone centrale
        const startX = -areaWidth / 2; // Début de la zone
        const endX = areaWidth / 2; // Fin de la zone

        this.caseArea.iterate((box) => {
            box.x += 2; // Vitesse de défilement
            if (box.x > endX) {
                box.x = startX - boxWidth - gap; // Repositionner à gauche
            }
        });
    }
}
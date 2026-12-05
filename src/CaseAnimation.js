import * as Phaser from 'phaser';

export default class CaseAnimation {
    constructor(scene, x, y, width = 1000) {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.width = width;
        this.caseArea = scene.add.container(x, y).setVisible(false).setDepth(10);
        this.isAnimating = false;
        this.scrollEvent = null;
        this.winningBox = null; // Référence à la boîte gagnante
    }

    start(items, winningItem, onComplete) {
        if (this.isAnimating) return;
        this.isAnimating = true;
        this.caseArea.removeAll();
        this.caseArea.setVisible(true);

        const boxWidth = 100;
        const gap = 5;
        const totalWidth = items.length * (boxWidth + gap);
        const startX = -totalWidth / 2;

        Phaser.Utils.Array.Shuffle(items).forEach((item, i) => {
            const x = startX + i * (boxWidth + gap);
            const box = this.scene.add.container(x, 0);

            const background = this.scene.add.rectangle(0, 0, boxWidth, 100, 0xffffff).setOrigin(0.5);
            const image = this.scene.add.image(0, 0, item.image).setDisplaySize(80, 80);
            const text = this.scene.add.text(0, 0, item.name, {
                fontFamily: 'monospace',
                fontSize: 12,
                color: '#000000',
            }).setOrigin(0.5);

            box.add([background, image, text]);
            this.caseArea.add(box);

            // Vérifie si c'est l'item gagnant
            if (item === winningItem) {
                this.winningBox = box;
            }
        });

        this.startTime = this.scene.time.now;
        this.scene.time.addEvent({
            delay: 16,
            callback: () => this.scrollBoxes(onComplete),
            callbackScope: this,
            loop: true,
        });
    }

    scrollBoxes(onComplete) {
        if (!this.scene) return;
        const elapsed = this.scene.time.now - this.startTime;
        let speed;

        if (elapsed < 2000) {
            speed = 10;
        } else if (elapsed < 3000) {
            speed = 5;
        } else if (elapsed < 4000) {
            speed = 2;
        } else if (elapsed < 5000) {
            speed = 1;
        } else {
            speed = 0;
            this.isAnimating = false;

            // Ajoute un cadre jaune autour de la boîte gagnante
            if (this.winningBox) {
                const highlight = this.scene.add.rectangle(0, 0, 110, 110, 0xffff00)
                    .setOrigin(0.5)
                    .setDepth(11)
                    .setStrokeStyle(4, 0xffff00);
                this.winningBox.add(highlight);
            }

            if (onComplete) onComplete();
            return;
        }

        this.caseArea.iterate((box) => {
            box.x += speed;
        });
    }

    reset() {
        this.caseArea.removeAll();
        this.caseArea.setVisible(false);
        this.isAnimating = false;
    }

    destroy() {
        if (this.scrollEvent) this.scrollEvent.remove();
        if (this.caseArea) this.caseArea.destroy();
        this.caseArea = null;
        this.scene = null;
    }
}
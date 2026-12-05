import * as Phaser from 'phaser';

export default class CaseAnimation {
    constructor(scene, x, y, width = 1000) {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.width = width;

        this.caseArea = scene.add.container(x, y).setVisible(false).setDepth(10);

        // Masque : ne montre qu'une fenêtre horizontale autour du centre
        const maskShape = scene.make.graphics();
        maskShape.fillStyle(0xffffff);
        maskShape.fillRect(x - width / 2, y - 60, width, 120);
        this.maskGraphics = maskShape;
        this.caseArea.setMask(maskShape.createGeometryMask());

        // Marqueur central : l'arme sous ce trait est celle qu'on gagne
        this.marker = scene.add.rectangle(x, y, 4, 130, 0xff0000).setDepth(11).setVisible(false);

        this.isAnimating = false;
        this.finished = false;
        this.scrollTween = null;
        this.winningBox = null;
        this.highlight = null;
        this.boxes = [];
        this.onComplete = null;
    }

    // items : [{ name, image (clé de texture), tint }]  —  winningIndex : indice gagnant
    start(items, winningIndex, onComplete) {
        if (this.isAnimating) return;

        this.reset();

        this.isAnimating = true;
        this.finished = false;
        this.onComplete = onComplete;
        this.caseArea.setVisible(true);
        this.marker.setVisible(true);

        const boxWidth = 100;
        const gap = 5;
        const step = boxWidth + gap;

        items.forEach((item, i) => {
            const baseX = i * step;
            const box = this.scene.add.container(baseX, 0);
            box.baseX = baseX;

            const bg = this.scene.add.rectangle(0, 0, boxWidth, 100, 0x1b1b1b)
                .setStrokeStyle(2, 0x3a3a3a)
                .setOrigin(0.5);

            const image = this.scene.add.image(0, -8, item.image).setTint(item.tint ?? 0xffffff);
            const fit = Math.min(74 / image.width, 56 / image.height, 3); // adapte à la tuile
            image.setScale(fit);

            const text = this.scene.add.text(0, 36, item.name, {
                fontFamily: 'monospace',
                fontSize: 11,
                color: '#ffffff',
                align: 'center',
            }).setOrigin(0.5);

            box.add([bg, image, text]);
            this.caseArea.add(box);
            this.boxes.push(box);

            if (i === winningIndex) this.winningBox = box;
        });

        const jitter = Phaser.Math.Between(-30, 30);
        const targetOffset = -(winningIndex * step) + jitter;

        this.scrollState = { offset: 0 };
        this.scrollTween = this.scene.tweens.add({
            targets: this.scrollState,
            offset: targetOffset,
            duration: 5000,
            ease: 'Cubic.easeOut',
            onUpdate: () => {
                const off = this.scrollState.offset;
                this.boxes.forEach((box) => { box.x = box.baseX + off; });
            },
            onComplete: () => this.finish(),
        });
    }

    finish() {
        if (this.scrollTween) {
            this.scrollTween.remove();
            this.scrollTween = null;
        }

        this.isAnimating = false;
        this.finished = true;

        if (this.winningBox && !this.highlight) {
            this.highlight = this.scene.add.rectangle(0, 0, 108, 108, 0xffff00, 0)
                .setOrigin(0.5)
                .setStrokeStyle(4, 0xffff00);
            this.winningBox.add(this.highlight);
        }

        if (this.onComplete) {
            const cb = this.onComplete;
            this.onComplete = null;
            cb();
        }
    }

    close() {
        this.reset();
    }

    reset() {
        if (this.scrollTween) {
            this.scrollTween.remove();
            this.scrollTween = null;
        }
        if (this.caseArea) {
            this.caseArea.removeAll(true);
            this.caseArea.setVisible(false);
        }
        if (this.marker) this.marker.setVisible(false);
        this.boxes = [];
        this.isAnimating = false;
        this.finished = false;
        this.winningBox = null;
        this.highlight = null;
        this.onComplete = null;
    }

    destroy() {
        this.reset();
        if (this.marker) this.marker.destroy();
        if (this.maskGraphics) this.maskGraphics.destroy();
        if (this.caseArea) this.caseArea.destroy();
        this.marker = null;
        this.maskGraphics = null;
        this.caseArea = null;
        this.scene = null;
    }
}
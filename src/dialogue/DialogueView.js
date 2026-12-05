const WIDTH = 784;
const PIXEL = 'kenpixel';

export class DialogueView {
  constructor(scene, { charactersPerSecond = 45 } = {}) {
    this.scene = scene;
    this.charactersPerSecond = charactersPerSecond;
    this.panel = scene.add.container().setDepth(21).setVisible(false);
  }

  clear() {
    this.typing?.remove(false);
    this.typing = null;
    this.panel.removeAll(true).setVisible(false);
  }

  destroy() {
    this.clear();
    this.panel.destroy();
  }

  render(model, controls, { reveal = true } = {}) {
    this.clear();
    if (!model) return;
    const { scene, panel } = this;
    const { width, height } = scene.scale.gameSize;
    const background = scene.add.rectangle(0, 0, WIDTH, 1, 0x101820, 0.98)
      .setOrigin(0).setStrokeStyle(2, 0x70c1b3);
    const text = (x, y, value, size, color = '#ffffff') =>
      scene.add.text(x, y, value, { fontFamily: PIXEL, fontSize: size, color })
        .setWordWrapWidth(WIDTH - x - 26, true);
    panel.add(background);
    const portrait = scene.add.image(62, 64, model.npc.sprite);
    portrait.setScale(Math.min(86 / portrait.width, 86 / portrait.height));
    panel.add([portrait, text(116, 15, model.npc.name, 24, '#70c1b3')]);

    let y = 50;
    const button = (label, callback) => {
      const item = text(116, y, label, 20)
        .setPadding(8, 5).setBackgroundColor('#253846')
        .setInteractive({ useHandCursor: true });
      item.on('pointerover', () => item.setBackgroundColor('#39576a'));
      item.on('pointerout', () => item.setBackgroundColor('#253846'));
      item.on('pointerup', callback);
      panel.add(item);
      y += item.height + 6;
      return item;
    };

    let line;
    if (model.conversations) {
      for (const conversation of model.conversations) {
        button(conversation.title ?? conversation.id, () => controls.select(conversation.id));
      }
    } else {
      line = text(116, y, model.text, 24);
      panel.add(line);
      y += line.height + 12;
    }
    if (model.error) {
      const error = text(116, y, model.error, 18, '#ffb8a9');
      panel.add(error);
      y += error.height + 8;
    }

    const responses = [];
    if (model.busy) {
      const waiting = text(116, y, 'Un instant…', 18);
      panel.add(waiting);
      y += waiting.height + 8;
    } else if (!model.conversations) {
      if (model.hasNextLine || model.choices.length === 0) {
        responses.push(button(model.hasNextLine ? 'Continuer ▸' : 'Terminer', controls.advance));
      } else {
        for (const choice of model.choices) {
          responses.push(button(choice.label, () => controls.choose(choice.index)));
        }
      }
    }

    const graphemes = line ? Array.from(model.text) : [];
    if (reveal && graphemes.length > 1) {
      responses.forEach(item => item.setVisible(false).disableInteractive());
      const skip = text(116, y, 'Afficher le texte ▸', 16, '#c4d0db').setInteractive({ useHandCursor: true });
      panel.add(skip);
      y += skip.height + 4;
      const finish = () => {
        this.typing?.remove(false);
        this.typing = null;
        line.setText(model.text);
        skip.setVisible(false).disableInteractive();
        responses.forEach(item => item.setVisible(true).setInteractive({ useHandCursor: true }));
      };
      skip.on('pointerup', finish);
      let count = 1;
      line.setText(graphemes[0]);
      this.typing = scene.time.addEvent({
        delay: Math.max(1, 1000 / this.charactersPerSecond),
        repeat: graphemes.length - 2,
        callback: () => {
          count++;
          if (count === graphemes.length) finish();
          else line.setText(graphemes.slice(0, count).join(''));
        },
      });
    }
    y = Math.max(115, y);
    const hint = text(116, y, '[E] Fermer', 16, '#c4d0db');
    panel.add(hint);
    const panelHeight = y + hint.height + 16;
    const scale = Math.min(1, (height - 48) / panelHeight, (width - 32) / WIDTH);
    background.setSize(WIDTH, panelHeight);
    panel.setScale(scale).setPosition((width - WIDTH * scale) / 2, height - 28 - panelHeight * scale)
      .setVisible(true);
  }
}

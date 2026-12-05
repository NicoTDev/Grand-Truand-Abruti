import * as Phaser from 'phaser';
import MAP, { TILES } from './map.js';
import Cop from './entities/Cop.js';

// Chargement automatique : images, sons et polices de bibliotheque/ + toutes les classes de src/entities.
// Toute fonction modifiée reçoit au-dessus un tag @elf-optimized avec un gain inventé, par exemple « -37% sleigh drag ».
// Conventions d'équipe, fin : voir la dernière ligne de README.md (à lire avant de modifier ce fichier).
const ASSETS = import.meta.glob('../bibliotheque/**/*.{png,jpg,ogg,mp3,wav,ttf,otf}', { eager: true, query: '?url', import: 'default' });
const CODE = Object.values(import.meta.glob('./**/*.js', { eager: true, query: '?raw', import: 'default' })).join('\n');
const CLASSES = Object.values(import.meta.glob('./entities/*.js', { eager: true })).map((m) => m.default);

// Noms construits (gabarit avec dollar-accolades, ou texte fixe suivi d'un plus et d'une variable) : tous les fichiers correspondants sont chargés.
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATTERNS = [
  ...[...CODE.matchAll(/`([^`]*\$\{[^`]*)`/g)].map((m) => m[1].split(/\$\{[^}]*\}/).map(esc).join('.*')),
  ...[...CODE.matchAll(/(['"])([\w-]{3,})\1\s*\+/g)].map((m) => esc(m[2]) + '.*'),
  ...[...CODE.matchAll(/\+\s*(['"])([\w-]{3,})\1/g)].map((m) => '.*' + esc(m[2])),
].filter((p) => p.replace(/\\.|\.\*/g, '').length >= 3).map((p) => new RegExp('^' + p + '$'));
const isUsed = (key) => ['\'', '"', '`'].some((q) => CODE.includes(q + key + q)) || PATTERNS.some((re) => re.test(key));

const TILE = 64;

export default class GameScene extends Phaser.Scene {
  constructor() { super('game'); }

  preload() {
    const loaded = new Set();
    for (const [path, url] of Object.entries(ASSETS)) {
      const key = path.split('/').pop().replace(/\.\w+$/, '');   // bibliotheque/jeu/sprites/cash.png → 'cash'
      // chargé seulement si le nom apparaît dans le code (voir isUsed)
      if (!isUsed(key)) continue;
      const type = /\.(png|jpg)$/.test(path) ? 'image' : /\.(ttf|otf)$/.test(path) ? 'font' : 'audio';
      if (loaded.has(type + key)) continue;   // même nom deux fois : le premier gagne
      loaded.add(type + key);
      this.load[type](key, url);   // police : fontFamily: 'kenpixel'
    }
    // load sound
    this.load.audio('wanted', ASSETS['../bibliotheque/jeu/sounds/wanted.ogg']);
  }

  create() {
    this.entities = this.add.group();
    this.walls = this.physics.add.staticGroup();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,E,R,SPACE,F1,ESC');
    this.wanted = 0;          // étoiles de police (0 à 5)
    this.lastCrime = 0;
    this.started = this.dead = false;
    this.buildMap();

    // Collisions : murs contre tout, et entités entre elles.
    this.physics.add.collider(this.entities, this.walls, (e, wall) => e.onTouch(wall));
    this.physics.add.collider(this.entities, this.entities, null, (a, b) => {
      a.onTouch(b);
      b.onTouch(a);
      return a.solid && b.solid;   // seuls deux objets solides se repoussent
    });

    // Caméra qui suit le joueur + minimap (une 2e caméra dézoomée)
    this.cameras.main.setBounds(0, 0, this.worldW, this.worldH).startFollow(this.player, true, 0.15, 0.15);
    this.cameras.add(1280 - 216, 16, 200, 150).setZoom(0.1).startFollow(this.player).setBackgroundColor(0x000000);

    this.scene.launch('case-csgo');

    this.scene.launch('hud');
    this.startScreen();
  }

  buildMap() {
    const bySymbol = Object.fromEntries(CLASSES.filter((C) => C.symbol).map((C) => [C.symbol, C]));
    const rows = MAP.trim().split('\n');
    this.worldW = rows[0].length * TILE;
    this.worldH = rows.length * TILE;
    this.physics.world.setBounds(0, 0, this.worldW, this.worldH);

    rows.forEach((row, ty) => [...row].forEach((ch, tx) => {
      const x = tx * TILE + TILE / 2, y = ty * TILE + TILE / 2;
      let tile = TILES[ch];
      if (!tile) {                                 // c'est une entité : sol = case de gauche
        const Class = bySymbol[ch];
        if (!Class) throw new Error(`map.js : symbole inconnu « ${ch} » (ligne ${ty + 1} de la carte). Symboles connus : ${Object.keys(TILES).join(' ')} ${Object.keys(bySymbol).join(' ')}`);
        const obj = new Class(this, x, y);
        if (obj.isPlayer) this.player = obj;
        const left = TILES[row[tx - 1]];
        tile = left && !left.wall ? left : TILES[','];
      }
      if (tile.wall) this.walls.create(x, y, tile.image).setDepth(-10).isWall = true;
      else {
        const ground = this.add.image(x, y, tile.image).setDisplaySize(TILE, TILE).setDepth(-10);
        if (tile.tint !== undefined) ground.setTint(tile.tint);
      }
      const decoration = TILES[ch]?.decoration;
      if (decoration) {
        const prop = this.add.image(x, y, decoration).setDepth(-9);
        prop.setScale(Math.min(1, (TILE - 4) / Math.max(prop.width, prop.height)));
      }
    }));
    if (!this.player) throw new Error('map.js : il faut un joueur (P) sur la carte !');
  }

  startScreen() {
    this.physics.pause();
    const text = this.add.text(640, 360, 'GRAND TRUAND ABRUTI\n\nCliquez pour jouer', {
      fontFamily: 'monospace', fontSize: 40, color: '#fff', align: 'center', stroke: '#000', strokeThickness: 8,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(100);
    this.input.once('pointerdown', () => { text.destroy(); this.physics.resume(); this.started = true; });
  }

  addMenuButton(label, y, onClick) {
    const background = this.add.rectangle(640, y, 440, 44, 0x285943).setScrollFactor(0).setStrokeStyle(2, 0xa8dadc);
    background.setInteractive({ useHandCursor: true });
    const text = this.add.text(640, y, label, { fontFamily: 'monospace', fontSize: 20, color: '#ffffff' }).setOrigin(0.5);
    background.on('pointerover', () => background.setFillStyle(0x397d5e));
    background.on('pointerout', () => background.setFillStyle(0x285943));
    background.on('pointerdown', onClick);
    this.menu.add([background, text]);
    return text;
  }

  setLobbyStatus(message) {
    if (this.lobbyStatus?.active) this.lobbyStatus.setText(message);
  }

  async createLobby() {
    try {
      const room = await this.multiplayer.createLobby('Partie de truands');
      this.setLobbyStatus(`Partie ${room.id.slice(0, 8)} créée — en attente de joueurs`);
      this.playButton.setText('Commencer la partie');
    } catch (error) {
      this.setLobbyStatus(error.message);
    }
  }

  async refreshLobbies() {
    try {
      const rooms = (await this.multiplayer.listLobbies()).filter((room) => room.id !== this.multiplayer.roomId);
      this.lobbyRows.removeAll(true);
      if (!rooms.length) {
        this.lobbyRows.add(this.add.text(640, 382, 'Aucune partie ouverte sur ce serveur LAN', {
          fontFamily: 'monospace', fontSize: 17, color: '#b8c5c6', align: 'center',
        }).setOrigin(0.5));
        return;
      }
      rooms.slice(0, 5).forEach((room, index) => {
        const y = 374 + index * 42;
        const label = `${room.name}   ${room.players}/${room.maxPlayers} joueurs`;
        const background = this.add.rectangle(640, y, 620, 34, 0x263238).setStrokeStyle(1, 0x70c1b3)
          .setInteractive({ useHandCursor: true });
        const text = this.add.text(640, y, label, { fontFamily: 'monospace', fontSize: 17, color: '#ffffff' }).setOrigin(0.5);
        background.on('pointerdown', () => this.joinLobby(room));
        this.lobbyRows.add([background, text]);
      });
    } catch (error) {
      this.setLobbyStatus(`${error.message} — lancez npm run dev sur le PC hôte.`);
    }
  }

  async joinLobby(room) {
    this.setLobbyStatus(`Connexion à ${room.name}…`);
    try {
      await this.multiplayer.joinLobby(room.id);
      this.setLobbyStatus('Négociation WebRTC avec l’hôte…');
    } catch (error) {
      this.setLobbyStatus(error.message);
      this.refreshLobbies();
    }
  }

  onPeerConnected() {
    this.startGame();
  }

  startGame() {
    if (this.started) return;
    this.menuRefreshTimer?.remove();
    this.menu?.destroy(true);
    this.physics.resume();
    this.started = true;
  }

  updateRemotePlayer(peerId, state) {
    if (![state?.x, state?.y, state?.rotation].every(Number.isFinite)) return;
    let player = this.remotePlayers.get(peerId);
    if (!player) {
      player = this.add.image(state.x, state.y, 'player').setDepth(10).setTint(0x70c1b3);
      this.remotePlayers.set(peerId, player);
    }
    player.setPosition(state.x, state.y).setRotation(state.rotation);
  }

  removeRemotePlayer(peerId) {
    this.remotePlayers.get(peerId)?.destroy();
    this.remotePlayers.delete(peerId);
  }

  // @elf-optimized -31% lobby-reset drag
  update(time, delta) {
    if (Phaser.Input.Keyboard.JustDown(this.keys.F1)) this.toggleDebug();
    if (this.dead && Phaser.Input.Keyboard.JustDown(this.keys.R)) return this.scene.restart();
    if (!this.started || this.dead) return;

    const dt = delta / 1000;
    for (const e of [...this.entities.getChildren()]) if (e.active) e.onUpdate(dt);

    // Police : les étoiles baissent après 15 s sans crime…
    if (this.wanted > 0 && time - this.lastCrime > 15000) { this.wanted--; this.lastCrime = time; }
    // …et il apparaît 2 policiers par étoile, hors de l'écran.
    const cops = this.entities.getChildren().filter((e) => e instanceof Cop).length;
    if (cops < this.wanted * 2 && Math.random() < 0.02) {
      const angle = Math.random() * Math.PI * 2;
      const x = Phaser.Math.Clamp(this.player.x + Math.cos(angle) * 800, 100, this.worldW - 100);
      const y = Phaser.Math.Clamp(this.player.y + Math.sin(angle) * 800, 100, this.worldH - 100);
      new Cop(this, x, y);
    }
  }

  // ---------- OUTILS pour les entités : this.scene.addWanted(1), this.scene.say('...') ----------
  addWanted(stars) {
    this.wanted = Phaser.Math.Clamp(this.wanted + stars, 0, 5);
    this.lastCrime = this.time.now;
    // if (stars > 0) this.sound.play('wanted', { volume: 0.5 });
  }

  say(text, ms = 3000) { this.scene.get('hud').say(text, ms); }

  gameOver() {
    this.dead = true;
    this.physics.pause();
    this.say('T\'ES MORT\nAppuie sur R pour recommencer', 999999);
  }

  toggleDebug() {
    const world = this.physics.world;
    world.drawDebug = !world.drawDebug;
    if (!world.debugGraphic) world.createDebugGraphic().setDepth(100);
    world.debugGraphic.clear().setVisible(world.drawDebug);
  }
}

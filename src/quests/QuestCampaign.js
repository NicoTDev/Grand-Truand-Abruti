import Entity from '../Entity.js';
import Bullet from '../entities/Bullet.js';
import { createMissionConversation } from '../dialogue/conversations.js';
import { installDialogue } from '../dialogue/installDialogue.js';
import { questNpcs } from '../dialogue/npcs.js';
import QuestManager from './QuestManager.js';
import { placeQuestSites, questSites, sitePosition } from './questSites.js';

const steps = {
  'find-wreck': 'Rejoins l’épave',
  'search-debris': 'Fouille les débris',
  'recover-black-box': 'Récupère la boîte noire',
  'escape-enemies': 'Élimine les assaillants puis éloigne-toi',
  'locate-gang': 'Rejoins la planque du gang',
  'identify-leader': 'Identifie le chef du gang',
  'eliminate-leader': 'Élimine le chef du gang',
  'recover-object': 'Récupère l’objet du chef',
  'find-casino': 'Rejoins le casino',
  'enter-casino': 'Entre au casino',
  'access-private-office': 'Accède au bureau privé',
  'recover-ledger': 'Récupère le registre',
  'leave-casino': 'Quitte le casino',
  'discover-signal': 'Examine la balise radio',
  'locate-installation': 'Rejoins l’installation',
  'explore-installation': 'Explore la station radio',
  'recover-recordings': 'Récupère les enregistrements',
  'locate-informant': 'Repère l’informateur',
  'find-detention': 'Rejoins le poste de garde',
  'neutralize-guards': 'Neutralise les gardes',
  'free-witness': 'Libère l’informateur',
  'escort-witness': 'Escorte l’informateur à pied jusqu’au camp',
  'recover-documents': 'Récupère les documents',
  'confront-responsible': 'Parle au responsable',
  'leave-installation': 'Quitte l’installation',
};
const combatants = { eliminate: 1, neutralize: 2, escape: 2 };
const missing = Entity.prototype.onInteract;

class QuestSite extends Entity {
  static sprite = 'old_man';

  constructor(scene, position, sprite, name) {
    super(scene, position.x, position.y);
    this.questPersistent = true;
    this.setTexture(sprite).setDepth(7);
    const scale = Math.min(1, 58 / Math.max(this.width, this.height));
    this.setScale(scale);
    this.body.setSize(20, 20, true);
    this.questPrompt = name;
    this.label = scene.add.text(this.x, this.y - 24, name, {
      fontFamily: 'monospace', fontSize: 13, color: '#ffe198',
      backgroundColor: '#171c24', padding: { x: 5, y: 2 },
    }).setOrigin(0.5, 1).setDepth(12);
    this.once('destroy', () => this.label.destroy());
  }

  onUpdate() {
    this.label.setPosition(this.x, this.y - 24);
  }
}

class QuestEnemy extends Entity {
  static sprite = 'pedestrian3';
  static hp = 35;
  static solid = true;
  static speed = 105;

  constructor(scene, x, y, defeated) {
    super(scene, x, y);
    this.questPersistent = true;
    this.defeated = defeated;
    this.nextShot = 0;
    this.setTint(0xff8066);
  }

  onUpdate() {
    const player = this.scene.player;
    const target = player.car ?? player;
    const distance = this.distanceTo(target);
    if (distance > 340) return this.stop();
    if (distance > 150) this.moveToward(target);
    else this.stop();
    this.rotation = this.angleTo(target);
    if (this.scene.time.now < this.nextShot) return;
    this.nextShot = this.scene.time.now + 1600;
    const bullet = new Bullet(this.scene, this.x, this.y, this.rotation, this);
    bullet.damage = 4;
  }

  onDeath() {
    this.defeated(this);
    this.destroy();
  }
}

export default class QuestCampaign {
  constructor(scene, hud) {
    this.scene = scene;
    this.world = scene.infiniteWorld;
    this.sites = placeQuestSites(this.world);
    this.hub = this.sites.get('hub');
    for (const site of this.sites.values()) {
      site.entity = new QuestSite(scene, this.position(site), site.sprite, site.name);
    }
    const mode = this.world ? `infinite:${this.world.seedText}` : 'static';
    const listElements = () => this.elements;
    this.manager = new QuestManager({ scene, worldProvider: { listElements }, storageKey: `grand-truand:campaign:v1:${mode}` });
    const definitions = this.manager.listDefinitions();
    this.elements = this.describeSites(definitions);
    this.manager.refreshAvailable();
    const conversations = definitions.map(definition => createMissionConversation({
      key: definition.id,
      title: definition.title,
      offer: definition.description,
      details: `${steps[definition.objectives[0].id]} en suivant le repère sur le radar. La récompense est une pièce de fusée.`,
      active: 'Le radar et le suivi des quêtes indiquent ton prochain objectif.',
      completed: 'Merci. La pièce de fusée est à toi.',
    }, definition.id));
    const questApi = {
      getQuestState: id => this.dialogueState(id),
      acceptQuest: id => {
        const accepted = this.manager.acceptQuest(id);
        if (accepted) this.sync();
        return accepted;
      },
    };
    this.dialogue = installDialogue(hud, { questApi });
    this.givers = new Map();
    for (const conversation of conversations) {
      const id = conversation.questId;
      const npc = questNpcs[id];
      const giver = this.sites.get(npc.site ?? `giver:${id}`);
      this.givers.set(id, giver);
      this.dialogue.registerMissionGiver(giver.entity, giver.id, {
        name: npc.name, sprite: npc.portrait, conversations: [conversation],
      });
    }
    this.encounters = new Map();
    this.escorting = false;
    this.trail = [];
    this.sync();
    const shiftTrail = (x, y) => {
      for (const point of this.trail) {
        point.x -= x;
        point.y -= y;
      }
    };
    scene.events.on('monde-rebase', shiftTrail);
    scene.events.once('shutdown', () => {
      scene.events.off('monde-rebase', shiftTrail);
      this.dialogue.dispose();
    });
  }

  position(site) {
    return sitePosition(this.world, site);
  }

  describeSites(definitions) {
    const elements = new Map();
    for (const definition of definitions) {
      for (const target of definition.targets) {
        const site = this.sites.get(questSites[definition.id][target.key] ?? 'hub');
        const entry = elements.get(site.id) ?? {
          id: site.id, ...this.position(site), tags: [], capabilities: [],
        };
        entry.tags.push(...target.tags);
        entry.capabilities.push(...target.capabilities);
        elements.set(site.id, entry);
      }
    }
    return [...elements.values()];
  }

  dialogueState(id) {
    const status = this.manager.getQuest(id)?.status;
    if (status === 'accepted' || status === 'in-progress') return 'active';
    if (status === 'discovered' || status === 'refused') return 'available';
    return status ?? 'locked';
  }

  sync() {
    const active = [...this.manager.getAcceptedQuests(), ...this.manager.getInProgressQuests()];
    this.active = active.map(quest => {
      const objective = quest.objectives[quest.objectiveIndex];
      const key = questSites[quest.id][objective.target] ?? 'hub';
      return { quest, objective, site: this.sites.get(key) };
    });
    this.rocket = this.manager.getRocketProgress();
    this.available = this.manager.getAvailableQuests().length;

    for (const site of this.sites.values()) {
      site.entity.onInteract = missing;
      site.entity.setVisible(site === this.hub).label.setVisible(site === this.hub);
    }
    this.document?.destroy();
    this.document = null;
    for (const [id, giver] of this.givers) {
      giver.entity.setVisible(true).label.setVisible(true);
      giver.entity.onInteract = () => {
        const delivery = this.active.find(({ quest, objective }) => quest.id === id && objective.action === 'report');
        if (delivery) this.advance(delivery);
        else this.dialogue.interact(giver.entity);
      };
    }

    for (const entry of this.active) {
      const { quest, objective, site } = entry;
      const prop = this.sites.get(objective.id)?.entity;
      site.entity.setVisible(true).label.setVisible(true);
      if (objective.item === 'documents') {
        const index = quest.progress[objective.id] ?? 0;
        this.document = new QuestSite(this.scene, this.position(site.documents[index]), 'cash', `Document ${index + 1}`);
        this.document.onInteract = () => this.advance(entry);
      } else if (prop) {
        prop.setVisible(true).label.setVisible(true);
        prop.onInteract = () => this.advance(entry);
      } else if (objective.action === 'escort') {
        site.entity.onInteract = () => {
          this.escorting = true;
          this.trail.length = 0;
          this.scene.say('L’informateur te suit. Retourne au camp à pied.');
        };
      } else if (site !== this.hub && !combatants[objective.action] && objective.action !== 'exit') {
        site.entity.onInteract = () => this.advance(entry);
      }
    }
  }

  advance({ quest, objective, site }, conditionPassed = false) {
    const result = this.manager.advanceObjective(quest.id, {
      eventId: `${quest.id}:${objective.id}:${quest.progress[objective.id] ?? 0}`,
      action: objective.action,
      targetId: site.id,
      destinationId: objective.destination ? this.hub.id : undefined,
      conditionPassed,
    });
    if (!result.advanced) return;
    if (objective.action === 'escort') {
      this.escorting = false;
      this.trail.length = 0;
    }
    this.encounters.delete(quest.id);
    this.sync();
    if (result.completed) {
      this.scene.sound.play('coin');
      const reward = this.rocket.ready ? 'Toutes les pièces de fusée sont réunies' : '+1 pièce de fusée';
      this.scene.say(`${quest.title} terminée\n${reward}`, 4000);
    }
  }

  markers() {
    const markers = this.active.map(({ quest, objective, site }) => {
      if (objective.action === 'escort' && this.escorting) return this.hub.entity;
      if (objective.action === 'report') return this.givers.get(quest.id).entity;
      if (objective.item === 'documents') return this.document;
      return this.sites.get(objective.id)?.entity ?? site.entity;
    });
    for (const [id, giver] of this.givers) {
      if (this.dialogueState(id) === 'available') markers.push(giver.entity);
    }
    return markers;
  }

  journal() {
    const { obtained, required } = this.rocket;
    const lines = [`Pièces de fusée  ${obtained}/${required}`];
    if (this.available) lines.push('[E] Parler aux personnages près du camp');
    for (const { quest, objective } of this.active) {
      const count = objective.required > 1 ? ` (${quest.progress[objective.id] ?? 0}/${objective.required})` : '';
      const hint = objective.action === 'report' ? `Remets ce que tu as trouvé à ${questNpcs[quest.id].name}`
        : objective.action === 'escort' && !this.escorting ? 'Parle à l’informateur pour partir' : steps[objective.id];
      lines.push(`${quest.title} — ${hint}${count}`);
    }
    return lines.join('\n');
  }

  update() {
    const player = this.scene.player;
    for (const entry of this.active) {
      const { quest, objective, site } = entry;
      const distance = player.distanceTo(site.entity);
      const enemyCount = combatants[objective.action];
      if (enemyCount) {
        let enemies = this.encounters.get(quest.id);
        if (!enemies && distance < 190) {
          enemies = new Set();
          this.encounters.set(quest.id, enemies);
          for (let i = 0; i < enemyCount; i++) {
            const enemy = new QuestEnemy(this.scene, site.entity.x + (i ? 16 : -16), site.entity.y, defeated => enemies.delete(defeated));
            enemies.add(enemy);
          }
        }
        if (enemies?.size === 0 && (objective.action !== 'escape' || distance > 145)) {
          this.advance(entry, true);
        }
      } else if (objective.action === 'exit' && distance > 110) {
        this.advance(entry);
      } else if (objective.action === 'escort' && this.escorting) {
        this.updateEscort(entry, player);
      }
    }
  }

  updateEscort(entry, player) {
    const witness = entry.site.entity;
    if (player.car) return witness.stop();
    const last = this.trail.at(-1) ?? witness;
    const gap = player.distanceTo(last);
    // Keep a walking trail when the player takes a vehicle or respawns elsewhere.
    if (gap > 24 && gap < 100 && this.trail.length < 80) {
      this.trail.push({ x: player.x, y: player.y });
    }
    const next = this.trail[0];
    if (next && witness.distanceTo(next) < 10) this.trail.shift();
    if (next && (this.trail.length > 1 || witness.distanceTo(player) > 45)) witness.moveToward(next, 205);
    else witness.stop();
    if (player.distanceTo(this.hub.entity) < 75 && witness.distanceTo(this.hub.entity) < 90) {
      witness.stop();
      this.advance(entry, true);
    }
  }
}

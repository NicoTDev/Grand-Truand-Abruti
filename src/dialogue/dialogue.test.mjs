import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createMissionConversation, missionDialogues } from './conversations.js';
import { DialogueManager } from './DialogueManager.js';
import { installDialogue } from './installDialogue.js';
import { DEFAULT_PORTRAIT, NpcRegistry } from './npcs.js';

function setup(accept) {
  const states = new Map();
  const calls = [];
  const registry = new NpcRegistry();
  const conversations = missionDialogues.map(data => createMissionConversation(data, 'quest/' + data.key));
  const npc = registry.register({ id: 'old-man', name: 'Le vieux', mesh: {}, conversations });
  const questApi = {
    getQuestState: id => states.get(id) ?? 'available',
    acceptQuest(id) {
      calls.push(id);
      if (accept) return accept(id, states);
      states.set(id, 'active');
    },
  };
  const manager = new DialogueManager({ registry, questApi });
  return { manager, npc, registry, states, calls };
}

for (const data of missionDialogues) {
  test(`${data.key} : offre, détails, acceptation, rappel et mission terminée`, async () => {
    const { manager, npc, states, calls } = setup();
    const questId = 'quest/' + data.key;
    assert.equal(manager.open(npc.id).conversations.length, 6);
    assert.equal(manager.open(npc.id, data.key).text, data.offer);
    assert.equal((await manager.choose(1)).text, data.details);
    assert.deepEqual(manager.snapshot().choices, []);
    assert.equal(manager.advance().hasNextLine, false);
    assert.equal((await manager.choose(0)).text, 'Parfait. Je compte sur toi.');
    assert.deepEqual(calls, [questId]);
    assert.equal(await manager.choose(0), null);
    assert.equal(manager.open(npc.id, data.key).text, data.active);
    states.set(questId, 'completed');
    assert.equal(manager.open(npc.id, data.key).text, data.completed);
  });
}

test('reprend la phrase et actualise la conversation si la quête change', async () => {
  const { manager, npc, states, calls } = setup();
  const [data] = missionDialogues;
  manager.open(npc.id, data.key);
  await manager.choose(1);
  const line = manager.advance().text;
  manager.close();
  assert.equal(manager.open(npc.id, data.key).text, line);
  states.set('quest/' + data.key, 'locked');
  assert.deepEqual(manager.snapshot().choices.map(choice => choice.index), [1, 2]);
  await manager.choose(0);
  assert.deepEqual(calls, []);
  manager.close();
  assert.equal(manager.open(npc.id, data.key).text, 'Reviens me voir un peu plus tard.');
});

test('un refus garde la branche ouverte et permet une nouvelle tentative', async () => {
  const { manager, npc, calls } = setup(() => false);
  manager.open(npc.id, 'police-car');
  assert.match((await manager.choose(0)).error, /refusée/);
  assert.equal(manager.snapshot().choices.length, 3);
  await manager.choose(0);
  assert.equal(calls.length, 2);
});

test('une acceptation en cours ne peut pas être envoyée deux fois', async () => {
  let finish;
  const { manager, npc, calls } = setup(() => new Promise(resolve => { finish = resolve; }));
  manager.open(npc.id, 'police-car');
  const pending = manager.choose(0);
  await manager.choose(0);
  manager.close();
  manager.open(npc.id, 'police-car');
  await manager.choose(0);
  assert.deepEqual(calls, ['quest/police-car']);
  finish(true);
  await pending;
});

test('le portrait et l’entité du jeu sont indépendants', () => {
  const { npc, registry } = setup();
  const first = npc.mesh;
  assert.equal(npc.sprite, DEFAULT_PORTRAIT);
  npc.sprite = 'old_man';
  const replacement = {};
  assert.equal(registry.replaceMesh(npc.id, replacement), true);
  assert.equal(registry.forEntity(first), undefined);
  assert.equal(registry.forEntity(replacement).sprite, 'old_man');
  assert.equal(npc.missionIds.length, 6);
});

test('le raccord HUD intercepte l’interaction existante et restaure ses méthodes', async () => {
  const target = new EventEmitter();
  target.active = true;
  const models = [];
  let controls;
  const hud = {
    events: new EventEmitter(),
    game_: { dead: false, player: { distanceTo: () => 20 } },
    openDialogue() { throw new Error('Dialogue historique appelé'); },
    closeDialogue() { this.dialogueTarget = null; },
  };
  const original = hud.openDialogue;
  const view = {
    render(model, nextControls) { models.push(model); controls = nextControls; },
    clear() {},
    destroy() {},
  };
  const calls = [];
  const module = installDialogue(hud, {
    view,
    questApi: { getQuestState: () => 'available', acceptQuest: id => calls.push(id) },
    missionIds: { 'police-car': 'police' },
  });
  module.registerMissionGiver(target, 'map/M/1');
  hud.openDialogue(target);
  assert.equal(hud.dialogueTarget, target);
  await controls.choose(0);
  assert.deepEqual(calls, ['police']);
  assert.equal(models.at(-1).text, 'Parfait. Je compte sur toi.');
  target.emit('destroy');
  assert.equal(hud.dialogueTarget, null);
  assert.equal(module.registry.forEntity(target), undefined);
  hud.events.emit('shutdown');
  assert.equal(hud.openDialogue, original);
});

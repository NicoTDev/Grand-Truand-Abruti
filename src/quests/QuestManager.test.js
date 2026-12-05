import test from 'node:test';
import assert from 'node:assert/strict';
import QuestManager from './QuestManager.js';
import QuestDefinitions from './QuestDefinitions.js';
import QuestWorldAdapter from './QuestWorldAdapter.js';
import pointDeChute from './definitions/point-de-chute.js';

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, value); }
}

function fixture({ definitions = [pointDeChute], elements, storage = new MemoryStorage(), requiredRocketParts } = {}) {
  const provider = { listElements: () => elements };
  const worldAdapter = new QuestWorldAdapter({ provider });
  const manager = new QuestManager({ definitions, worldAdapter, storage, requiredRocketParts });
  return { manager, storage };
}

function event(manager, questId, values) {
  return manager.advanceObjective(questId, values);
}

const wreck = {
  id: 'wreck:alpha', x: 10, y: 10,
  tags: ['wreck'], capabilities: ['searchable', 'black-box'],
  associatedObjects: [{ id: 'black-box:alpha', kind: 'black-box' }],
};
const hub = {
  id: 'hub:main', x: 20, y: 20,
  tags: ['quest-hub'], capabilities: ['quest-turn-in'],
};

test('all six permanent definitions have valid target references and a single rocket-part reward', () => {
  assert.equal(QuestDefinitions.length, 6);
  assert.equal(new Set(QuestDefinitions.map((definition) => definition.id)).size, 6);
  for (const definition of QuestDefinitions) {
    const targetKeys = new Set(definition.targets.map((target) => target.key));
    assert.equal(definition.reward.rocketParts, 1);
    assert.ok(definition.objectives.length > 0);
    for (const objective of definition.objectives) {
      assert.ok(targetKeys.has(objective.target), `${definition.id}: target ${objective.target}`);
      if (objective.destination) assert.ok(targetKeys.has(objective.destination), `${definition.id}: destination ${objective.destination}`);
      if (objective.required !== undefined) assert.ok(Number.isInteger(objective.required) && objective.required > 0);
    }
  }
});

test('only discovers a mission when real, stable targets satisfy every requirement', () => {
  const { manager } = fixture({ elements: [{ ...wreck, id: undefined }, hub] });
  assert.deepEqual(manager.refreshAvailable(), []);
  assert.equal(manager.getQuest(pointDeChute.id), null);
});

test('advances objectives in order, validates target and conditions, grants exactly one piece', () => {
  const { manager } = fixture({ elements: [wreck, hub], requiredRocketParts: 2 });
  manager.refreshAvailable();
  assert.equal(manager.acceptQuest(pointDeChute.id), true);
  assert.equal(manager.getAcceptedQuests().length, 1);

  assert.equal(event(manager, pointDeChute.id, { eventId: 'locate', action: 'locate', targetId: 'hub:main' }).reason, 'wrong-target');
  assert.equal(event(manager, pointDeChute.id, { eventId: 'locate', action: 'locate', targetId: 'wreck:alpha' }).objectiveCompleted, true);
  assert.equal(event(manager, pointDeChute.id, { eventId: 'search', action: 'search', targetId: 'wreck:alpha' }).objectiveCompleted, true);
  assert.equal(event(manager, pointDeChute.id, { eventId: 'box', action: 'collect', targetId: 'wreck:alpha' }).objectiveCompleted, true);

  assert.equal(event(manager, pointDeChute.id, { eventId: 'escape-fail', action: 'escape', targetId: 'wreck:alpha' }).reason, 'condition-not-met');
  const escape = { eventId: 'escape', action: 'escape', targetId: 'wreck:alpha', conditions: { 'enemies-cleared': true } };
  assert.equal(event(manager, pointDeChute.id, escape).objectiveCompleted, true);
  assert.equal(event(manager, pointDeChute.id, escape).reason, 'duplicate-event');

  const completed = event(manager, pointDeChute.id, { eventId: 'report', action: 'report', targetId: 'hub:main' });
  assert.equal(completed.completed, true);
  assert.equal(completed.rewardGranted, true);
  assert.equal(manager.getRocketParts(), 1);
  assert.equal(manager.getRequiredRocketParts(), 2);
  assert.equal(manager.isRocketReady(), false);
  assert.equal(manager.acceptQuest(pointDeChute.id), false);
  assert.equal(manager.rewards.awardCompletedQuest(pointDeChute.id), false);
  assert.equal(manager.getRocketParts(), 1);
});

test('refused quests can be offered again and accepted', () => {
  const { manager } = fixture({ elements: [wreck, hub] });
  manager.refreshAvailable();
  assert.equal(manager.refuseQuest(pointDeChute.id), true);
  assert.equal(manager.getAvailableQuests()[0].status, 'refused');
  assert.equal(manager.acceptQuest(pointDeChute.id), true);
  assert.equal(manager.getQuest(pointDeChute.id).status, 'accepted');
});

test('objective progress, destination, completion and rewards survive a restart', () => {
  const { manager, storage } = fixture({ elements: [wreck, hub] });
  manager.refreshAvailable();
  manager.acceptQuest(pointDeChute.id);
  event(manager, pointDeChute.id, { eventId: 'locate', action: 'locate', targetId: 'wreck:alpha' });
  event(manager, pointDeChute.id, { eventId: 'search', action: 'search', targetId: 'wreck:alpha' });

  const restarted = fixture({ elements: [wreck, hub], storage }).manager;
  assert.equal(restarted.getQuest(pointDeChute.id).status, 'in-progress');
  assert.equal(restarted.getQuest(pointDeChute.id).objectiveIndex, 2);
  assert.equal(restarted.getQuest(pointDeChute.id).destinations.wreck.associatedObjects[0].id, 'black-box:alpha');

  event(restarted, pointDeChute.id, { eventId: 'box', action: 'collect', targetId: 'wreck:alpha' });
  event(restarted, pointDeChute.id, {
    eventId: 'escape', action: 'escape', targetId: 'wreck:alpha', conditionPassed: true,
  });
  event(restarted, pointDeChute.id, { eventId: 'report', action: 'report', targetId: 'hub:main' });
  assert.equal(restarted.getRocketParts(), 1);

  const afterCompletion = fixture({ elements: [wreck, hub], storage }).manager;
  assert.equal(afterCompletion.isCompleted(pointDeChute.id), true);
  assert.equal(afterCompletion.getRocketParts(), 1);
  assert.equal(afterCompletion.getCompletedQuests().length, 1);
});

test('world adapter filters to nearby tagged candidates and rejects unstable identifiers', () => {
  const adapter = new QuestWorldAdapter({ provider: { listElements: () => [
    { ...wreck },
    { ...hub, id: 'far-hub', x: 5000, y: 5000 },
    { x: 1, y: 1, tags: ['wreck'], capabilities: ['searchable', 'black-box'] },
  ] } });
  const matches = adapter.getCandidates({ tags: ['wreck'], capabilities: ['searchable', 'black-box'] }, {
    center: { x: 0, y: 0 }, radius: 100,
  });
  assert.deepEqual(matches.map((candidate) => candidate.id), ['wreck:alpha']);
});

test('multi-count objectives do not complete until the required count is met', () => {
  const operation = {
    id: 'operation-test', title: 'Test', reward: { rocketParts: 1 },
    targets: [
      { key: 'installation', tags: ['installation'], capabilities: ['three-documents', 'responsible-person'] },
      { key: 'turnIn', tags: ['quest-hub'], capabilities: ['quest-turn-in'] },
    ],
    objectives: [
      { id: 'documents', action: 'collect', target: 'installation', required: 3 },
      { id: 'report', action: 'report', target: 'turnIn' },
    ],
  };
  const installation = { id: 'site:1', x: 0, y: 0, tags: ['installation'], capabilities: ['three-documents', 'responsible-person'] };
  const { manager } = fixture({ definitions: [operation], elements: [installation, hub] });
  manager.refreshAvailable();
  manager.acceptQuest(operation.id);
  assert.equal(event(manager, operation.id, { eventId: 'doc-1', action: 'collect', targetId: 'site:1' }).progress, 1);
  assert.equal(event(manager, operation.id, { eventId: 'doc-2', action: 'collect', targetId: 'site:1', amount: 2 }).objectiveCompleted, true);
  assert.equal(manager.getRocketParts(), 0);
  assert.equal(event(manager, operation.id, { eventId: 'report', action: 'report', targetId: 'hub:main' }).completed, true);
  assert.equal(manager.getRocketParts(), 1);
});
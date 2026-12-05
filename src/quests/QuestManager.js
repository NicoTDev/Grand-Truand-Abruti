import QuestDatabase from './QuestDatabase.js';
import QuestDefinitions from './QuestDefinitions.js';
import QuestGenerator from './QuestGenerator.js';
import QuestRewardManager from './QuestRewardManager.js';
import QuestWorldAdapter from './QuestWorldAdapter.js';

const clone = (value) => JSON.parse(JSON.stringify(value));

export default class QuestManager {
  constructor({
    scene = null,
    database = null,
    storage,
    storageKey,
    definitions = QuestDefinitions,
    worldAdapter = null,
    worldProvider = null,
    generator = null,
    requiredRocketParts,
    searchRadius = 6000,
  } = {}) {
    this.database = database ?? new QuestDatabase({ storage, key: storageKey, requiredRocketParts });
    this.definitions = new Map(definitions.map((definition) => [definition.id, definition]));
    this.worldAdapter = worldAdapter ?? new QuestWorldAdapter({ scene, provider: worldProvider });
    this.generator = generator ?? new QuestGenerator(this.worldAdapter, { radius: searchRadius });
    this.rewards = new QuestRewardManager(this.database, { requiredRocketParts });
  }

  refreshAvailable(context = {}) {
    for (const definition of this.definitions.values()) {
      const existing = this.database.getQuest(definition.id);
      if (existing && ['discovered', 'refused', 'accepted', 'in-progress', 'completed'].includes(existing.status)) continue;
      const destinations = this.generator.generate(definition, context);
      if (!destinations) continue;
      this.database.transact((state) => {
        if (state.completedQuestIds.includes(definition.id)) return;
        const record = state.quests[definition.id];
        if (record && record.status !== 'available') return;
        state.quests[definition.id] = {
          id: definition.id,
          status: 'discovered',
          destinations,
          objectiveIndex: 0,
          progress: {},
          processedEventIds: [],
          discoveredAt: Date.now(),
        };
      });
    }
    return this.getAvailableQuests();
  }

  discoverQuest(questId, context = {}) {
    const definition = this.definitions.get(questId);
    if (!definition || this.isCompleted(questId)) return null;
    const existing = this.database.getQuest(questId);
    if (existing && ['discovered', 'refused', 'accepted', 'in-progress'].includes(existing.status)) return this.getQuest(questId);
    const destinations = this.generator.generate(definition, context);
    if (!destinations) return null;
    this.database.transact((state) => {
      if (state.completedQuestIds.includes(questId)) return;
      state.quests[questId] = {
        id: questId,
        status: 'discovered',
        destinations,
        objectiveIndex: 0,
        progress: {},
        processedEventIds: [],
        discoveredAt: Date.now(),
      };
    });
    return this.getQuest(questId);
  }

  acceptQuest(questId) {
    const definition = this.definitions.get(questId);
    if (!definition) return false;
    return this.database.transact((state) => {
      const record = state.quests[questId];
      if (!record || state.completedQuestIds.includes(questId) || record.status === 'completed') return false;
      if (record.status !== 'discovered' && record.status !== 'refused') return false;
      record.status = 'accepted';
      record.objectiveIndex = 0;
      record.progress = {};
      record.processedEventIds = record.processedEventIds ?? [];
      record.acceptedAt = Date.now();
      delete record.refusedAt;
      return true;
    });
  }

  refuseQuest(questId) {
    return this.database.transact((state) => {
      const record = state.quests[questId];
      if (!record || (record.status !== 'discovered' && record.status !== 'refused')) return false;
      record.status = 'refused';
      record.refusedAt = Date.now();
      return true;
    });
  }

  advanceObjective(questId, event = {}) {
    const definition = this.definitions.get(questId);
    const record = this.database.getQuest(questId);
    if (!definition || !record || !['accepted', 'in-progress'].includes(record.status)) {
      return { advanced: false, reason: 'quest-not-active' };
    }

    const index = record.objectiveIndex;
    const objective = definition.objectives[index];
    if (!objective) return { advanced: false, reason: 'no-active-objective' };
    const action = event.action ?? event.type;
    const target = record.destinations[objective.target];
    const eventId = event.eventId ?? event.id;
    if (typeof eventId !== 'string' || !eventId) return { advanced: false, reason: 'event-id-required' };
    if (record.processedEventIds.includes(eventId)) return { advanced: false, reason: 'duplicate-event' };
    if (action !== objective.action) return { advanced: false, reason: 'wrong-action' };
    if (!target || String(event.targetId) !== target.id) return { advanced: false, reason: 'wrong-target' };
    if (objective.destination && String(event.destinationId) !== record.destinations[objective.destination]?.id) {
      return { advanced: false, reason: 'wrong-destination' };
    }

    const currentProgress = record.progress[objective.id] ?? 0;
    if (objective.condition && !this.worldAdapter.verifyCondition({
      condition: objective.condition,
      event,
      target,
      questId,
      objectiveId: objective.id,
      progress: currentProgress,
    })) return { advanced: false, reason: 'condition-not-met' };

    const amount = event.amount === undefined ? 1 : Math.floor(Number(event.amount));
    if (!Number.isFinite(amount) || amount < 1) return { advanced: false, reason: 'invalid-amount' };

    return this.database.transact((state) => {
      const active = state.quests[questId];
      if (!active || active.objectiveIndex !== index || !['accepted', 'in-progress'].includes(active.status)) {
        return { advanced: false, reason: 'quest-changed' };
      }
      if (active.processedEventIds.includes(eventId)) return { advanced: false, reason: 'duplicate-event' };
      active.processedEventIds.push(eventId);
      active.status = 'in-progress';
      const progress = Math.min(objective.required ?? 1, (active.progress[objective.id] ?? 0) + amount);
      active.progress[objective.id] = progress;
      const objectiveCompleted = progress >= (objective.required ?? 1);
      if (objectiveCompleted) active.objectiveIndex++;

      let rewardGranted = false;
      let completed = false;
      if (active.objectiveIndex >= definition.objectives.length) {
        active.status = 'completed';
        active.completedAt = Date.now();
        completed = true;
        if (!state.completedQuestIds.includes(questId)) state.completedQuestIds.push(questId);
        rewardGranted = QuestRewardManager.awardInState(state, questId);
      }
      return {
        advanced: true,
        objectiveId: objective.id,
        objectiveCompleted,
        completed,
        rewardGranted,
        progress,
        required: objective.required ?? 1,
      };
    });
  }

  getQuest(questId) {
    const definition = this.definitions.get(questId);
    const record = this.database.getQuest(questId);
    return definition && record ? { ...clone(definition), ...record } : null;
  }

  getAvailableQuests() {
    return [...this.definitions.values()]
      .map((definition) => this.getQuest(definition.id))
      .filter((quest) => quest && ['discovered', 'refused'].includes(quest.status));
  }

  getDiscoveredQuests() {
    return this.getAvailableQuests().filter((quest) => quest.status === 'discovered');
  }

  getAcceptedQuests() {
    return this.getQuestsByStatus(['accepted']);
  }

  getInProgressQuests() {
    return this.getQuestsByStatus(['in-progress']);
  }

  getCompletedQuests() {
    return this.getQuestsByStatus(['completed']);
  }

  getQuestsByStatus(statuses) {
    return [...this.definitions.values()]
      .map((definition) => this.getQuest(definition.id))
      .filter((quest) => quest && statuses.includes(quest.status));
  }

  listDefinitions() {
    return clone([...this.definitions.values()]);
  }

  isCompleted(questId) {
    const state = this.database.getState();
    return state.completedQuestIds.includes(questId) || state.quests[questId]?.status === 'completed';
  }

  getRocketParts() { return this.rewards.getRocketParts(); }
  getRequiredRocketParts() { return this.rewards.getRequiredRocketParts(); }
  getRocketPartCount() { return this.getRocketParts(); }
  getRequiredRocketPartCount() { return this.getRequiredRocketParts(); }
  getRocketProgress() { return this.rewards.getRocketProgress(); }
  isRocketReady() { return this.getRocketProgress().ready; }
  setRequiredRocketParts(count) { return this.rewards.setRequiredRocketParts(count); }
}
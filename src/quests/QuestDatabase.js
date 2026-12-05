const VERSION = 1;

const clone = (value) => JSON.parse(JSON.stringify(value));

function initialState(requiredRocketParts = 6) {
  return {
    version: VERSION,
    quests: {},
    completedQuestIds: [],
    rewards: {},
    rocketParts: 0,
    requiredRocketParts,
  };
}

export default class QuestDatabase {
  constructor({ storage, key = 'grand-truand:quests:v1', requiredRocketParts = 6 } = {}) {
    this.key = key;
    this.requiredRocketParts = requiredRocketParts;
    try {
      this.storage = storage === undefined ? globalThis.localStorage : storage;
    } catch {
      this.storage = null;
    }
    this.state = this.load();
  }

  load() {
    try {
      const saved = this.storage?.getItem(this.key);
      if (!saved) return initialState(this.requiredRocketParts);
      const data = JSON.parse(saved);
      if (data.version !== VERSION || !data.quests || !data.rewards) return initialState(this.requiredRocketParts);
      const rewards = data.rewards && typeof data.rewards === 'object' ? data.rewards : {};
      return {
        ...initialState(this.requiredRocketParts),
        ...data,
        quests: data.quests,
        rewards,
        completedQuestIds: Array.isArray(data.completedQuestIds) ? [...new Set(data.completedQuestIds)] : [],
        rocketParts: Object.keys(rewards).length,
        requiredRocketParts: Number.isInteger(data.requiredRocketParts) && data.requiredRocketParts > 0
          ? data.requiredRocketParts
          : this.requiredRocketParts,
      };
    } catch {
      return initialState(this.requiredRocketParts);
    }
  }

  save() {
    try {
      this.storage?.setItem(this.key, JSON.stringify(this.state));
      return true;
    } catch {
      return false;
    }
  }

  getState() {
    return clone(this.state);
  }

  getQuest(questId) {
    const record = this.state.quests[questId];
    return record ? clone(record) : null;
  }

  transact(change) {
    const next = this.getState();
    const result = change(next);
    this.state = next;
    this.save();
    return result;
  }
}
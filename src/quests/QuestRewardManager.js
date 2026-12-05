export default class QuestRewardManager {
  constructor(database, { requiredRocketParts } = {}) {
    this.database = database;
    if (requiredRocketParts !== undefined) this.setRequiredRocketParts(requiredRocketParts);
  }

  static awardInState(state, questId) {
    if (!state.completedQuestIds.includes(questId)) return false;
    if (state.rewards[questId]) return false;
    state.rewards[questId] = { rocketParts: 1, awardedAt: Date.now() };
    state.rocketParts = Object.keys(state.rewards).length;
    return true;
  }

  awardCompletedQuest(questId) {
    return this.database.transact((state) => QuestRewardManager.awardInState(state, questId));
  }

  getRocketParts() {
    return this.database.getState().rocketParts;
  }

  getRequiredRocketParts() {
    return this.database.getState().requiredRocketParts;
  }

  getRocketProgress() {
    const state = this.database.getState();
    return {
      obtained: state.rocketParts,
      required: state.requiredRocketParts,
      ready: state.rocketParts >= state.requiredRocketParts,
    };
  }

  setRequiredRocketParts(count) {
    if (!Number.isInteger(count) || count < 1) throw new RangeError('requiredRocketParts doit être un entier positif.');
    this.database.transact((state) => { state.requiredRocketParts = count; });
    return count;
  }
}
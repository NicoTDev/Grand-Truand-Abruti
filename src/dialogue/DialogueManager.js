/**
 * @typedef {Object} QuestAPI
 * @property {(questId: string) => ('available'|'active'|'completed'|'locked')} getQuestState
 * @property {(questId: string) => (boolean|void|Promise<boolean|void>)} acceptQuest
 */

export class DialogueManager {
  #session = null;
  #resume = new Map();
  #pending = new Set();

  constructor({ registry, questApi, actions = {} }) {
    this.registry = registry;
    this.questApi = questApi;
    this.actions = actions;
  }

  #entry(conversation) {
    if (conversation.questId == null) {
      return { nodeId: conversation.entry, state: null };
    }
    const state = this.questApi.getQuestState(conversation.questId);
    return { nodeId: conversation.entryByState[state] ?? conversation.entryByState.locked, state };
  }

  open(npcId, conversationId) {
    const npc = this.registry.get(npcId);
    if (!npc) return null;
    if (conversationId === undefined && npc.conversations.length !== 1) {
      this.close();
      return npc.conversations.length ? { npc, conversations: npc.conversations } : null;
    }
    const conversation = npc.conversations.find(item => item.id === (conversationId ?? npc.conversations[0]?.id));
    if (!conversation) return null;
    this.close();
    const key = JSON.stringify([npcId, conversation.id]);
    const { nodeId, state } = this.#entry(conversation);
    const saved = this.#resume.get(key);
    const position = saved && saved.state === state ? saved : { nodeId, line: 0 };
    this.#session = { npc, conversation, key, state, nodeId: position.nodeId, line: position.line, busy: false };
    return this.snapshot();
  }

  #matches(choice, conversation) {
    return !choice.when || this.questApi.getQuestState(choice.when.questId ?? conversation.questId) === choice.when.questState;
  }

  snapshot() {
    const session = this.#session;
    if (!session) return null;
    const { npc, conversation, nodeId, line, busy, error } = session;
    const node = conversation.nodes[nodeId];
    if (!node?.lines.length) throw new Error(`Nœud de dialogue invalide : ${conversation.id}/${nodeId}`);
    const hasNextLine = line + 1 < node.lines.length;
    const choices = hasNextLine ? [] : (node.choices ?? []).flatMap((choice, index) =>
      this.#matches(choice, conversation) ? [{ index, label: choice.label }] : []);
    return { npc, text: node.lines[line], hasNextLine, choices, busy, error };
  }

  advance() {
    const view = this.snapshot();
    if (view?.busy) return view;
    if (view?.hasNextLine) this.#session.line++;
    else if (view && view.choices.length === 0) return this.#finish(this.#session);
    return this.snapshot();
  }

  async choose(index) {
    const session = this.#session;
    const view = this.snapshot();
    if (!view || view.busy || !view.choices.some(choice => choice.index === index)) return view;
    const { conversation } = session;
    const choice = conversation.nodes[session.nodeId].choices[index];
    const action = choice.action;
    const questId = action?.questId ?? conversation.questId;
    if (action?.type === 'acceptQuest' && this.#pending.has(questId)) return view;
    session.error = undefined;
    if (action) {
      session.busy = true;
      const acceptsQuest = action.type === 'acceptQuest';
      if (acceptsQuest) this.#pending.add(questId);
      try {
        const result = acceptsQuest
          ? await this.questApi.acceptQuest(questId)
          : await this.actions[action.type](action, session.npc);
        if (result === false) session.error = 'L’action a été refusée.';
      } catch {
        session.error = 'L’action a échoué. Réessaie.';
      } finally {
        if (acceptsQuest) this.#pending.delete(questId);
        session.busy = false;
      }
      if (this.#session !== session) return this.snapshot();
      if (session.error) return this.snapshot();
    }
    if (!choice.next) return this.#finish(session);
    session.nodeId = choice.next;
    session.line = 0;
    session.state = this.#entry(conversation).state;
    return this.snapshot();
  }

  #finish(session) {
    this.#resume.delete(session.key);
    this.#session = null;
    return null;
  }

  forgetNpc(id) {
    if (this.#session?.npc.id === id) this.close();
    for (const conversation of this.registry.get(id)?.conversations ?? []) {
      this.#resume.delete(JSON.stringify([id, conversation.id]));
    }
  }

  close() {
    const session = this.#session;
    if (session) {
      const { key, nodeId, line, state } = session;
      this.#resume.set(key, { nodeId, line, state });
      this.#session = null;
    }
    return null;
  }
}

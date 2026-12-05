import { createMissionConversation, missionDialogues } from './conversations.js';
import { DialogueManager } from './DialogueManager.js';
import { DialogueView } from './DialogueView.js';
import { NpcRegistry, npcSources } from './npcs.js';

export function installDialogue(hud, {
  questApi,
  missionIds = {},
  registry = new NpcRegistry(),
  actions,
  view = new DialogueView(hud),
} = {}) {
  const manager = new DialogueManager({ registry, questApi, actions });
  const originalOpen = hud.openDialogue;
  const originalClose = hud.closeDialogue;
  const conversations = missionDialogues
    .filter(data => Object.hasOwn(missionIds, data.key) && missionIds[data.key] != null)
    .map(data => createMissionConversation(data, missionIds[data.key]));
  let currentTarget = null;
  let revision = 0;
  let disposed = false;
  const cleanup = new Map();

  const isReachable = target =>
    target.active && !hud.game_.dead && hud.game_.player.distanceTo(target) < 100;

  function show(model, reveal = true) {
    if (!model) return hud.closeDialogue();
    const version = ++revision;
    view.render(model, {
      select: id => {
        if (revision === version) interact(currentTarget, id);
      },
      advance: () => {
        if (revision !== version) return;
        if (!isReachable(currentTarget)) return hud.closeDialogue();
        show(manager.advance());
      },
      choose: async index => {
        if (revision !== version) return;
        if (!isReachable(currentTarget)) return hud.closeDialogue();
        const result = manager.choose(index);
        const pending = manager.snapshot();
        if (pending?.busy) show(pending, false);
        const pendingVersion = revision;
        const next = await result;
        if (revision !== pendingVersion) return;
        if (!isReachable(currentTarget)) return hud.closeDialogue();
        show(next, !next?.error);
      },
    }, { reveal });
  }

  function interact(target, conversationId) {
    const npc = target && registry.forEntity(target);
    if (!npc || !isReachable(target)) return false;
    const model = manager.open(npc.id, conversationId);
    if (!model) return false;
    currentTarget = target;
    hud.dialogueTarget = target;
    show(model);
    return true;
  }

  function registerNpc({ mesh: target, id, ...options }) {
    const npc = registry.register({ id, mesh: target, ...options });
    const forget = () => {
      if (currentTarget === target) hud.closeDialogue();
      manager.forgetNpc(id);
      registry.unregister(id);
      cleanup.delete(target);
    };
    target.once('destroy', forget);
    cleanup.set(target, () => target.off('destroy', forget));
    return npc;
  }

  function registerMissionGiver(target, id, options = {}) {
    return registerNpc({ name: npcSources.missionGiver.name, conversations, ...options, id, mesh: target });
  }

  hud.openDialogue = function (target, ...args) {
    if (registry.forEntity(target)) return interact(target);
    if (currentTarget) hud.closeDialogue();
    return originalOpen.call(this, target, ...args);
  };
  hud.closeDialogue = function (...args) {
    revision++;
    currentTarget = null;
    manager.close();
    view.clear();
    return originalClose.apply(this, args);
  };

  function dispose() {
    if (disposed) return;
    disposed = true;
    hud.events.off('shutdown', dispose);
    hud.closeDialogue();
    hud.openDialogue = originalOpen;
    hud.closeDialogue = originalClose;
    for (const detach of cleanup.values()) detach();
    cleanup.clear();
    view.destroy();
  }
  hud.events.once('shutdown', dispose);
  return { manager, registry, registerNpc, registerMissionGiver, interact, dispose };
}

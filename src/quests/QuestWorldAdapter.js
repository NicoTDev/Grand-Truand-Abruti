const asArray = (value) => (Array.isArray(value) ? value : value == null ? [] : [value]);

function jsonCopy(value) {
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return {};
  }
}

function normalizeElement(element) {
  const questData = element.questData ?? element.questMetadata ?? {};
  const spawn = element.worldSpawn ?? {};
  const position = element.position ?? element;
  const id = questData.id ?? element.worldId ?? element.id ?? spawn.id;
  const x = Number(position.x), y = Number(position.y);
  if ((typeof id !== 'string' && typeof id !== 'number') || !Number.isFinite(x) || !Number.isFinite(y)) return null;

  const tags = [
    ...asArray(questData.tags), ...asArray(element.questTags), ...asArray(element.tags),
    questData.type, element.questType, spawn.questType,
  ].filter((tag) => typeof tag === 'string');
  const capabilities = [
    ...asArray(questData.capabilities), ...asArray(element.questCapabilities), ...asArray(element.capabilities),
  ].filter((capability) => typeof capability === 'string');

  return {
    id: String(id),
    kind: questData.kind ?? element.questType ?? spawn.type ?? element.kind ?? element.constructor?.name ?? 'world-object',
    category: questData.category ?? element.questCategory ?? element.category ?? null,
    x,
    y,
    tags: [...new Set(tags)],
    capabilities: [...new Set(capabilities)],
    associatedObjects: jsonCopy(questData.associatedObjects ?? element.associatedObjects ?? []),
    metadata: jsonCopy(questData.metadata ?? element.questMetadata?.metadata ?? {}),
  };
}

function matches(element, criteria) {
  const tags = criteria.tags ?? [];
  const capabilities = criteria.capabilities ?? [];
  const categories = criteria.categories ?? [];
  return tags.every((tag) => element.tags.includes(tag))
    && capabilities.every((capability) => element.capabilities.includes(capability))
    && (!categories.length || categories.includes(element.category) || categories.includes(element.kind));
}

export default class QuestWorldAdapter {
  constructor({ scene = null, provider = null } = {}) {
    this.scene = scene;
    this.provider = provider ?? scene?.questWorld ?? scene?.questWorldProvider ?? null;
  }

  listElements({ radius = Infinity, center } = {}) {
    let elements;
    try {
      if (typeof this.provider?.listElements === 'function') {
        elements = this.provider.listElements({ radius, center });
      } else {
        elements = this.scene?.entities?.getChildren?.() ?? [];
      }
    } catch {
      return [];
    }
    if (!Array.isArray(elements)) return [];

    const normalized = new Map();
    for (const raw of elements) {
      if (!raw || raw.active === false) continue;
      const element = normalizeElement(raw);
      if (!element) continue;
      if (center && Number.isFinite(radius) && Math.hypot(element.x - center.x, element.y - center.y) > radius) continue;
      if (!normalized.has(element.id)) normalized.set(element.id, element);
    }
    return [...normalized.values()];
  }

  getCandidates(criteria = {}, context = {}) {
    let rawElements;
    try {
      if (typeof this.provider?.listElements === 'function') {
        rawElements = this.provider.listElements({
          center: context.center,
          radius: context.radius,
          criteria,
        });
      } else {
        rawElements = this.scene?.entities?.getChildren?.() ?? [];
      }
    } catch {
      return [];
    }
    if (!Array.isArray(rawElements)) return [];

    const center = context.center;
    const radius = context.radius ?? Infinity;
    const results = new Map();
    for (const raw of rawElements) {
      if (!raw || raw.active === false) continue;
      const element = normalizeElement(raw);
      if (!element || !matches(element, criteria)) continue;
      if (center && Number.isFinite(radius) && Math.hypot(element.x - center.x, element.y - center.y) > radius) continue;
      try {
        if (typeof this.provider?.verifyElement === 'function'
          && this.provider.verifyElement({ element, criteria, context }) !== true) continue;
      } catch {
        continue;
      }
      if (!results.has(element.id)) results.set(element.id, element);
    }
    return [...results.values()];
  }

  verifyCondition({ condition, event, target, questId, objectiveId, progress }) {
    try {
      if (typeof this.provider?.verifyCondition === 'function') {
        return this.provider.verifyCondition({ condition, event, target, questId, objectiveId, progress }) === true;
      }
    } catch {
      return false;
    }
    return event?.conditionPassed === true || event?.conditions?.[condition] === true;
  }
}
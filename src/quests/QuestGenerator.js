export default class QuestGenerator {
  constructor(worldAdapter, { radius = 6000 } = {}) {
    this.worldAdapter = worldAdapter;
    this.radius = radius;
  }

  generate(definition, context = {}) {
    const center = context.center ?? (this.worldAdapter.scene?.player
      ? { x: this.worldAdapter.scene.player.x, y: this.worldAdapter.scene.player.y }
      : undefined);
    const query = { ...context, center, radius: context.radius ?? this.radius };
    const destinations = {};
    const usedIds = new Set();

    for (const requirement of definition.targets) {
      const candidates = this.worldAdapter.getCandidates(requirement, query)
        .filter((candidate) => requirement.allowSameTarget || !usedIds.has(candidate.id))
        .sort((a, b) => {
          if (!center) return a.id.localeCompare(b.id);
          return Math.hypot(a.x - center.x, a.y - center.y) - Math.hypot(b.x - center.x, b.y - center.y)
            || a.id.localeCompare(b.id);
        });
      if (!candidates.length) return null;
      const [candidate] = candidates;
      destinations[requirement.key] = candidate;
      usedIds.add(candidate.id);
    }
    return destinations;
  }
}
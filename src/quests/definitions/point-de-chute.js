export default {
  id: 'point-de-chute',
  title: 'Point de chute',
  description: 'Retrouve une épave, récupère sa boîte noire et rapporte-la.',
  reward: { rocketParts: 1 },
  targets: [
    { key: 'wreck', tags: ['wreck'], capabilities: ['searchable', 'black-box'] },
    { key: 'turnIn', tags: ['quest-hub'], capabilities: ['quest-turn-in'] },
  ],
  objectives: [
    { id: 'find-wreck', action: 'locate', target: 'wreck' },
    { id: 'search-debris', action: 'search', target: 'wreck' },
    { id: 'recover-black-box', action: 'collect', target: 'wreck', item: 'black-box' },
    { id: 'escape-enemies', action: 'escape', target: 'wreck', condition: 'enemies-cleared' },
    { id: 'report-black-box', action: 'report', target: 'turnIn' },
  ],
};
export default {
  id: 'temoin-genant',
  title: 'Témoin gênant',
  description: 'Retrouve un informateur détenu, neutralise ses gardes et escorte-le en lieu sûr.',
  reward: { rocketParts: 1 },
  targets: [
    { key: 'informant', tags: ['informant'], capabilities: ['detained', 'escortable'] },
    { key: 'detention', tags: ['detention-site'], capabilities: ['guards'] },
    { key: 'safeHouse', tags: ['quest-hub'], capabilities: ['safe-house'] },
  ],
  objectives: [
    { id: 'locate-informant', action: 'locate', target: 'informant' },
    { id: 'find-detention', action: 'locate', target: 'detention' },
    { id: 'neutralize-guards', action: 'neutralize', target: 'detention', condition: 'guards-cleared' },
    { id: 'free-witness', action: 'free', target: 'informant' },
    { id: 'escort-witness', action: 'escort', target: 'informant', destination: 'safeHouse', condition: 'witness-safe' },
  ],
};
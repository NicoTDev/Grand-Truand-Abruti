export default {
  id: 'le-dernier-pari',
  title: 'Le dernier pari',
  description: 'Infiltre un casino réel, vole le registre et rapporte les documents.',
  reward: { rocketParts: 1 },
  targets: [
    { key: 'casino', tags: ['casino'], capabilities: ['enterable', 'private-office', 'ledger'] },
    { key: 'turnIn', tags: ['quest-hub'], capabilities: ['quest-turn-in'] },
  ],
  objectives: [
    { id: 'find-casino', action: 'locate', target: 'casino' },
    { id: 'enter-casino', action: 'enter', target: 'casino' },
    { id: 'access-private-office', action: 'enter', target: 'casino', location: 'private-office' },
    { id: 'recover-ledger', action: 'collect', target: 'casino', item: 'ledger' },
    { id: 'leave-casino', action: 'exit', target: 'casino' },
    { id: 'report-documents', action: 'report', target: 'turnIn' },
  ],
};
export default {
  id: 'reglement-de-comptes',
  title: 'Règlement de comptes',
  description: 'Identifie le chef d’un groupe criminel, récupère son objet et rapporte-le.',
  reward: { rocketParts: 1 },
  targets: [
    { key: 'gang', tags: ['criminal-group'], capabilities: ['identifiable-leader', 'leader-object'] },
    { key: 'turnIn', tags: ['quest-hub'], capabilities: ['quest-turn-in'] },
  ],
  objectives: [
    { id: 'locate-gang', action: 'locate', target: 'gang' },
    { id: 'identify-leader', action: 'identify', target: 'gang', subject: 'leader' },
    { id: 'eliminate-leader', action: 'eliminate', target: 'gang', subject: 'leader' },
    { id: 'recover-object', action: 'collect', target: 'gang', item: 'leader-object' },
    { id: 'report-object', action: 'report', target: 'turnIn' },
  ],
};
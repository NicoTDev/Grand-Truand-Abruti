export default {
  id: 'frequence-inconnue',
  title: 'Fréquence inconnue',
  description: 'Suis un signal jusqu’à une installation abandonnée et rapporte les enregistrements.',
  reward: { rocketParts: 1 },
  targets: [
    { key: 'signal', tags: ['radio-signal'], capabilities: ['discoverable'] },
    { key: 'installation', tags: ['abandoned-installation'], capabilities: ['explorable', 'recordings'] },
    { key: 'turnIn', tags: ['quest-hub'], capabilities: ['quest-turn-in'] },
  ],
  objectives: [
    { id: 'discover-signal', action: 'discover', target: 'signal' },
    { id: 'locate-installation', action: 'locate', target: 'installation' },
    { id: 'explore-installation', action: 'explore', target: 'installation' },
    { id: 'recover-recordings', action: 'collect', target: 'installation', item: 'recordings' },
    { id: 'report-information', action: 'report', target: 'turnIn' },
  ],
};
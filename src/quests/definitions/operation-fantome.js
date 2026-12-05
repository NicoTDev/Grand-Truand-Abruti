export default {
  id: 'operation-fantome',
  title: 'Opération fantôme',
  description: 'Infiltre une installation, récupère trois documents et rapporte-les.',
  reward: { rocketParts: 1 },
  targets: [
    { key: 'installation', tags: ['installation'], capabilities: ['three-documents', 'responsible-person'] },
    { key: 'turnIn', tags: ['quest-hub'], capabilities: ['quest-turn-in'] },
  ],
  objectives: [
    { id: 'locate-installation', action: 'locate', target: 'installation' },
    { id: 'recover-documents', action: 'collect', target: 'installation', item: 'documents', required: 3 },
    { id: 'confront-responsible', action: 'confront', target: 'installation', subject: 'responsible-person' },
    { id: 'leave-installation', action: 'exit', target: 'installation' },
    { id: 'report-documents', action: 'report', target: 'turnIn' },
  ],
};
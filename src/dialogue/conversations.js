// Clés locales de dialogue. Les identifiants QuestManager sont fournis à l'assemblage.
export const missionDialogues = [
  {
    key: 'police-car',
    title: 'Voiture de police',
    offer: 'Ramène-moi une voiture de police.',
    details: 'Approche-toi de moi au volant de la voiture.',
    active: 'Alors, cette voiture de police ?',
    completed: 'Merci encore, petit.',
  },
  {
    key: 'plans',
    title: 'Plans',
    offer: 'Il me manque les plans. Tu peux les retrouver ?',
    details: 'Consulte ton journal pour savoir où commencer à chercher.',
    active: 'Tu as trouvé les plans ?',
    completed: 'Avec ces plans, on saura quoi assembler.',
  },
  {
    key: 'hull',
    title: 'Coque',
    offer: 'Il nous faut une coque qui tienne le coup. Tu peux t’en charger ?',
    details: 'Le journal te donnera les détails de la récupération.',
    active: 'Ça avance, cette histoire de coque ?',
    completed: 'Cette coque a l’air solide.',
  },
  {
    key: 'engine',
    title: 'Moteur',
    offer: 'Ça va nous prendre un moteur. Ça t’intéresse ?',
    details: 'J’ai laissé les informations dans le journal.',
    active: 'On attend toujours le moteur.',
    completed: 'Avec ce moteur, on va pouvoir décoller.',
  },
  {
    key: 'fuel',
    title: 'Carburant',
    offer: 'Il manque du carburant. Tu peux nous dépanner ?',
    details: 'Regarde dans le journal pour trouver la piste.',
    active: 'Tu as mis la main sur le carburant ?',
    completed: 'Parfait, on a de quoi faire le plein.',
  },
  {
    key: 'navigation',
    title: 'Navigation',
    offer: 'Il nous manque de quoi nous orienter là-haut. Tu prends la mission ?',
    details: 'Le journal te dira ce qu’il faut récupérer.',
    active: 'Du nouveau pour la navigation ?',
    completed: 'On pourra enfin tracer la route.',
  },
];

const exit = { label: 'À plus tard.' };
const entryByState = {
  available: 'offer',
  active: 'active',
  completed: 'completed',
  locked: 'locked',
};

export function createMissionConversation(data, questId) {
  const accept = {
    label: 'Marché conclu.',
    when: { questState: 'available' },
    action: { type: 'acceptQuest' },
    next: 'accepted',
  };
  return {
    id: data.key,
    title: data.title,
    questId,
    entryByState,
    nodes: {
      offer: {
        lines: [data.offer],
        choices: [accept, { label: 'Quels sont les détails ?', next: 'details' }, exit],
      },
      details: {
        lines: [data.details, 'Alors, tu prends la mission ?'],
        choices: [accept, { label: 'Revenir à la proposition.', next: 'offer' }, exit],
      },
      accepted: { lines: ['Parfait. Je compte sur toi.'], choices: [exit] },
      active: { lines: [data.active], choices: [exit] },
      completed: { lines: [data.completed], choices: [exit] },
      locked: { lines: ['Reviens me voir un peu plus tard.'], choices: [exit] },
    },
  };
}

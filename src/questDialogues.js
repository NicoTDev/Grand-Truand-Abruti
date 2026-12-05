// Chaque choix peut ouvrir un autre nœud avec "next".
// Sans "next", le choix ferme la conversation. "acceptQuest" accepte la mission.
export const policeCarQuestDialogue = {
  speaker: 'Le vieux',
  startByStep: ['offer', 'reminder', 'completed'],
  nodes: {
    offer: {
      text: 'Ramène-moi une voiture de police. Je te donne 500 $.',
      choices: [
        { label: 'Marché conclu.', acceptQuest: true, next: 'accepted' },
        { label: 'Comment je te la ramène ?', next: 'details' },
        { label: 'Pas maintenant.' },
      ],
    },
    details: {
      text: 'Approche-toi de moi au volant de la voiture. Je te paierai sur place.',
      choices: [
        { label: 'Compte sur moi.', acceptQuest: true, next: 'accepted' },
        { label: 'Revenir à ta proposition.', next: 'offer' },
        { label: 'Je vais y penser.' },
      ],
    },
    accepted: {
      text: 'Parfait. Je t’attends ici.',
      choices: [{ label: 'À plus tard.' }],
    },
    reminder: {
      text: 'Alors, cette voiture de police ?',
      choices: [{ label: 'J’y travaille.' }],
    },
    completed: {
      text: 'Merci encore, petit.',
      choices: [{ label: 'À la prochaine.' }],
    },
  },
};

# PNJ et dialogues

## Personnages du dépôt

Le jeu est en 2D. La référence `mesh` désigne l’instance Phaser Arcade Sprite déjà créée par la scène. Les symboles de carte désignent des types et l’assemblage fournit un identifiant unique par instance. Le portrait est une clé de texture indépendante de l’entité et vaut `hitman1_stand` par défaut.

| Nom dans le code ou le HUD | Classe de l’entité | Symbole | Textures de l’entité | Interaction existante |
| --- | --- | --- | --- | --- |
| Le vieux | `MissionGiver` | `M` | `old_man` | `onInteract` ouvre le dialogue du HUD. |
| `Pedestrian` | `Pedestrian` | `p` | `pedestrian1`, `pedestrian2`, `pedestrian3` | Hérite du crochet d’interaction vide. Aucun nom individuel dans le code. |
| `Cop` | `Cop` | `K` | `cop` | Hérite du crochet d’interaction vide. Aucun nom individuel dans le code. |

Les textures du tableau sont sous `bibliotheque/jeu/sprites/`. Le portrait par défaut est sous `bibliotheque/personnages/hitman1_stand.png`. Ce dossier contient aussi les variantes `hitman1_hold`, `hitman1_gun`, `hitman1_machine`, `hitman1_reload` et `hitman1_silencer`. Le préchargement de `GameScene` repère les clés de texture citées dans le code source. Pour un portrait injecté à l’exécution, fournir une clé déjà chargée.

Le joueur sélectionne avec **E** l’entité interactive la plus proche à moins de 90 pixels. Pendant une conversation, le jeu utilise `hud.dialogueTarget` pour immobiliser le joueur et fermer la fenêtre à 100 pixels, quand l’entité devient inactive ou sur un deuxième appui sur **E**. Les réponses et la progression se contrôlent à la souris.

## Raccord au HUD

Appeler `installDialogue` une fois après la création du HUD. Fournir une référence au donneur de mission déjà présent et un identifiant d’instance stable pendant la session.

```js
import { installDialogue } from './dialogue/installDialogue.js';

const dialogue = installDialogue(hud, {
  questApi,
  missionIds: {
    'police-car': policeCarQuestId,
    plans: plansQuestId,
    hull: hullQuestId,
    engine: engineQuestId,
    fuel: fuelQuestId,
    navigation: navigationQuestId,
  },
});

dialogue.registerMissionGiver(existingMissionGiver, existingNpcInstanceId);
```

Pour répartir les missions, passer `{ conversations }` à `registerMissionGiver` ou enregistrer une autre entité existante avec `registerNpc({ id, mesh, name, sprite, conversations })`. Un crochet d’interaction public peut appeler `dialogue.interact(entity)` pour présenter le menu des missions, ou `dialogue.interact(entity, conversationId)` pour ouvrir une conversation précise. Le raccord capture déjà l’appel du `MissionGiver` existant au HUD. Les instances procédurales peuvent être enregistrées par l’assemblage lorsqu’il obtient leurs références. Leur destruction libère les enregistrements.

## Quest API

Le contrat fourni réserve l’acceptation au QuestManager. Le dépôt ne fournit pas encore ses signatures ni son catalogue. Le module utilise un port local minimal à relier aux méthodes publiques du QuestManager lors de l’assemblage.

| Méthode du port local | Résultat attendu |
| --- | --- |
| `getQuestState(questId)` | Lecture synchrone de `available`, `active`, `completed` ou `locked`. L’adaptateur normalise les états publics si nécessaire. |
| `acceptQuest(questId)` | Appel public d’acceptation. Retour direct ou promesse. `false` signale un refus, les autres retours résolus signalent un succès. |

Les clés locales correspondent aux dialogues, tandis que les valeurs de `missionIds` proviennent du catalogue du QuestManager. Une clé absente désactive son dialogue. La voiture de police reprend le scénario trouvé dans le projet. Les cinq autres textes sont des propositions éditoriales à valider avec le catalogue final. Le QuestManager conserve la responsabilité de la progression et des récompenses.

## Données

`conversations.js` contient les textes et la structure des six missions. Une conversation libre utilise `entry`, et une conversation de mission utilise `questId` et `entryByState`. Chaque nœud contient `lines` et éventuellement `choices`. Une réponse peut porter `next`, une condition `when: { questState, questId? }` et une `action: { type, … }`. Le type `acceptQuest` appelle le port public. Les autres types correspondent aux fonctions injectées via `actions`. Fermer avec **E** mémorise la phrase. Un nouvel état de quête sélectionne une nouvelle entrée à la réouverture. Terminer efface la reprise.

```sh
node --test --test-isolation=none src/dialogue/dialogue.test.mjs
```

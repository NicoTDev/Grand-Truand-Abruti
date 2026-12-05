# Système de quêtes — contrat d’intégration

Le module est autonome et n’importe aucune classe du monde, des dialogues ou de la fusée. Il ne crée ni entité ni point d’intérêt. `QuestManager` est la seule API qui accepte/progresse les missions et attribue les pièces de fusée.

## Démarrage

```js
import { QuestManager } from './quests/index.js';

const quests = new QuestManager({
  scene,
  requiredRocketParts: 6,
});

quests.refreshAvailable();
```

La sauvegarde utilise `localStorage` sous `grand-truand:quests:v1`. Pour isoler une campagne, passer une autre `storageKey`. Les tests et hôtes non navigateur peuvent fournir un objet `storage` avec `getItem(key)` et `setItem(key, value)`.

## Interface publique

- Dialogue : `acceptQuest(questId)`; `refuseQuest(questId)` laisse la mission reproposable.
- Découverte : `refreshAvailable(context)` ou `discoverQuest(questId, context)`, puis `getAvailableQuests()` / `getDiscoveredQuests()`.
- Progression : `advanceObjective(questId, event)`; l’événement doit contenir `eventId` stable, `action` (ou `type`) et `targetId`. Pour un objectif conditionnel, fournir `conditionPassed: true` / `conditions[condition] = true`, ou brancher le vérificateur de monde.
- État : `getQuest`, `getAcceptedQuests`, `getInProgressQuests`, `getCompletedQuests`, `isCompleted`.
- Fusée : `getRocketParts()`, `getRequiredRocketParts()`, `getRocketProgress()`, `isRocketReady()`; les alias `getRocketPartCount()` et `getRequiredRocketPartCount()` sont aussi exposés. Le besoin se configure avec `requiredRocketParts` au constructeur ou `setRequiredRocketParts(count)`.

Un événement ne fait avancer que l’objectif courant, sur sa cible assignée et une seule fois par `eventId`. Les objectifs, événements traités, destinations, objets associés et paiements sont persistés. La fin de mission et l’attribution de l’unique pièce sont écrites ensemble; un identifiant de quête terminé est définitivement non réaccepté.

## Interface publique du monde

Le contrat local attendu est un fournisseur injecté en `worldProvider` ou exposé en `scene.questWorld` :

```js
{
  listElements({ center, radius, criteria }) {
    // Retourner les éléments RÉELS du monde, dans la zone demandée.
    // Chaque élément doit avoir un identifiant stable, x/y, tags et capabilities.
    return [{ id: 'stable-world-id', x: 120, y: 240, tags: ['casino'], capabilities: ['enterable', 'private-office', 'ledger'] }];
  },
  verifyElement({ element, criteria, context }) { return true; },
  verifyCondition({ condition, event, target, questId, objectiveId, progress }) { return true; },
}
```

`listElements` est nécessaire pour découvrir des missions; `verifyElement` et `verifyCondition` sont optionnels et permettent au monde de valider les conditions interactives/missionnelles. Sans fournisseur, l’adaptateur inspecte uniquement les enfants actuellement chargés de `scene.entities` et exige des métadonnées de quête, un identifiant stable et des coordonnées. Les critères de lieu sont des tags explicites (`casino`, `wreck`, `criminal-group`, etc.) et des capacités; les bâtiments génériques, les voitures et les décors ne sont jamais requalifiés arbitrairement.

Le monde courant ne fournit pas encore cette interface ni les lieux narratifs spécialisés. En conséquence, aucune mission qui ne trouve pas tous ses éléments réels, incluant la remise à un `quest-hub`, n’est proposée. L’agent du monde peut implémenter le fournisseur public sans que ce module dépende de ses détails internes; l’agent dialogues appelle `acceptQuest(id)` et l’agent fusée lit le compteur et le seuil via les méthodes ci-dessus.
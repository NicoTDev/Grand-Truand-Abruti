# Module Lune (agent 4)

Monde lunaire jouable, indépendant de la Terre. Tout le module est dans `src/moon/` : **aucun fichier existant n'est modifié** et aucune dépendance n'est ajoutée.

Le module ne se lance pas tout seul. C'est le module de lancement (RocketManager, agent 3) qui l'appelle.

## Utilisation (contrat commun)

```js
import { getMoonAPI } from '../moon/index.js';

const moon = getMoonAPI(scene);          // scene = la scène 'game'
if (moon.canLoadMoon()) moon.loadMoon(); // le joueur arrive sur l'aire d'alunissage
// ...
moon.returnToEarth();                    // retour à l'endroit exact où il était sur Terre
```

| Méthode | Renvoie | Rôle |
|---|---|---|
| `canLoadMoon()` | `boolean` | Vrai si la Lune peut être chargée maintenant (joueur vivant, partie lancée, pas déjà sur la Lune). |
| `loadMoon()` | `boolean` | Met la Terre en veille et installe la Lune. Faux en cas de refus. |
| `returnToEarth()` | `boolean` | Retire la Lune et remet la Terre en place. Faux si le joueur n'est pas sur la Lune. |
| `isOnMoon()` | `boolean` | |
| `lastError()` | `string \| null` | Raison du dernier refus. |
| `on(event, fn)` | fonction de désabonnement | Événements : `moon:arrived`, `moon:left`, `moon:poi-discovered` (données = le point d'intérêt). |
| `pointsOfInterest()` | `object[]` | Les lieux lunaires, avec `discovered`. |
| `futureSlots(kind?)` | `object[]` | Emplacements réservés aux contenus futurs (voir plus bas). |
| `savedState()` | `object` | Copie de l'état sauvegardé. |

Sur la Lune, le joueur peut aussi rentrer seul : **E** à côté de la capsule posée sur l'aire d'alunissage.

`getMoonAPI(scene)` crée une seule `MoonMap` par scène, au premier appel. Après une mort suivie d'un redémarrage (R), elle est recréée et le joueur repart sur Terre.

## Ce qu'on trouve sur la Lune

- Un disque de 96 cases de rayon, entouré de falaises et de l'espace. Il est généré à partir d'une graine (`'LUNE'` par défaut ; `getMoonAPI(scene, { seed })` pour une autre Lune).
- Des sols en pixel-art dessinés en code : régolithe, mers sombres, fonds et bords de cratères, crêtes, aire d'alunissage.
- Des cratères : les grands ont un rebord infranchissable avec une rampe d'accès. Il y a aussi des crêtes rocheuses, des cailloux et des rochers qui bloquent le passage.
- Un ciel étoilé en parallaxe, la Terre dans le ciel et de la poussière soulevée par les pas. La pluie terrestre est coupée et les étoiles de police sont remises à 0.
- 9 points d'intérêt : site d'alunissage, monolithe, épave de sonde, champ de cristaux, tunnel de lave, gisement de glace, dépôt de rovers et observatoire. Chaque découverte est annoncée et sauvegardée.

## Ce qui est conservé

| Donnée | Où |
|---|---|
| Identité, vie, argent, munitions, armes, matériaux | C'est le même objet `Player`. Un instantané est pris avant le voyage et restauré si un monde l'a abîmé (`phaser/playerSnapshot.js`). |
| Position sur Terre | Elle est enregistrée au départ. Au retour, le joueur réapparaît au même endroit, sur la case sûre la plus proche. |
| Position sur la Lune | Elle est mise à jour en continu. À la visite suivante, le joueur revient là où il était. |
| Étoiles de police | Elles sont rendues au retour sur Terre. |
| Lieux découverts, nombre de visites | Ils sont sauvegardés. |

Les données sont sauvegardées avec le même mécanisme que le monde infini : du JSON dans `localStorage`, sous la clé `monde-lunaire:<graine>`. Le format est décrit dans `core/WorldState.js` (version 1). Une donnée corrompue est ignorée.

## Architecture

```
src/moon/
  index.js                      getMoonAPI(scene) + exports
  interfaces.js                 interfaces publiques et locales (vérification de forme)
  core/        (sans Phaser, testé dans Node)
    MoonTerrainGenerator.js     terrain, cratères, rochers, points d'intérêt, point d'arrivée
    WorldState.js               état sauvegardé (positions, découvertes, contenus futurs)
    WorldMapManager.js          registre des mondes + monde actif
    WorldTransitionManager.js   passage d'un monde à l'autre (positions, instantané joueur, retour arrière si échec)
  phaser/
    MoonMap.js                  la Lune dans la scène (tronçons 16×16 autour de la caméra, murs, découvertes)
    MoonEnvironmentManager.js   ciel, Terre, poussière, météo coupée
    EarthWorldAdapter.js        met la Terre en veille puis la restaure (monde infini ou carte fixe map.js)
    MoonCapsule.js              capsule de retour (E)
    moonTextures.js             textures pixel-art générées
    playerSnapshot.js           instantané du joueur
  tests/moon.test.js
```

La Lune est dessinée dans la même scène que la Terre, mais très loin de celle-ci (`MOON_CENTER`). Pendant le séjour, la Terre est en veille : ses tronçons sont déchargés, sa mise à jour est arrêtée et ses entités sont retirées. Au retour, elle est rebranchée par ses méthodes publiques. Le monde infini, le système de déplacement et le point d'entrée ne sont pas modifiés.

## Interfaces locales (modules des autres agents)

Le module n'importe aucune classe des autres agents. Il vérifie seulement la forme des objets qu'on lui donne :

- **RocketManager (agent 3)** : il n'a besoin que de l'API ci-dessus. `isMoonAPI(obj)` permet de vérifier la forme.
- **QuestManager (agent 2)** est facultatif. Si un objet de la forme `{ notify(event, data) }` est donné via `getMoonAPI(scene, { quests })`, il est prévenu de `moon:arrived`, `moon:left` et `moon:poi-discovered`. Cette interface locale (`QuestListener`) est créée en attendant la vraie : il suffit qu'elle expose `notify`.
- **DialogueManager (agent 1)** n'a pas de lien direct. Les dialogues passent par les quêtes.

## Contenus futurs (architecture prête, rien d'implémenté)

- Chaque point d'intérêt a un champ `future` (`base`, `science`, `resource`, `vehicle` ou `mission`) et un champ `content: null` prêt à recevoir du contenu.
- `futureSlots('base')` renvoie les emplacements prévus pour un type de contenu.
- `WorldState.future` contient `bases`, `installations`, `resources`, `vehicles` et `missions`, qui sont sauvegardés avec le reste.
- Le gestionnaire de mondes accepte d'autres mondes : il suffit d'enregistrer un objet `WorldAdapter` (`id`, `canEnter`, `enter`, `leave`).

## Tests

```
node --test src/moon/tests/moon.test.js
```

Les tests couvrent le terrain (déterminisme, sols, aire d'alunissage, lieux accessibles), la sauvegarde (aller-retour, données corrompues), les transitions (arrivée, objets et positions conservés, correction d'un monde fautif, refus, retour arrière si l'arrivée échoue) et les interfaces.

Essai à la main dans le jeu (console du navigateur, F12) :

```js
const { getMoonAPI } = await import('/src/moon/index.js');
const moon = getMoonAPI(game.scene.getScene('game'));
moon.loadMoon();      // puis moon.returnToEarth() ou E près de la capsule
```

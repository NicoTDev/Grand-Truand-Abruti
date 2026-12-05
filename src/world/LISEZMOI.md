# Monde infini procédural

La carte fixe (`src/map.js`) est remplacée au lancement par un monde généré à l'infini, découpé en tronçons de 16×16 cases.
Aucun fichier existant n'a été modifié : tout passe par `src/entities/_MondeInfini.js`, que GameScene importe automatiquement.

## Utilisation

- `http://localhost:5173/` : monde par défaut (graine `GRAND-TRUAND`).
- `?monde=n'importe-quoi` : un autre monde. La même graine donne le même monde, chez tout le monde.
- `?monde=off` : retour à l'ancienne carte `map.js`.
- Pour tout désactiver, supprimer `src/entities/_MondeInfini.js`.

## Fichiers

| Fichier | Rôle |
|---|---|
| `rng.js` | Hasard déterministe (hash, bruit, fbm) |
| `catalogue.js` | Liste des sprites utilisés (sol, routes, toits, décor, véhicules, skins) |
| `WorldGen.js` | Génération pure, sans Phaser : routes, blocs, bâtiments, cases |
| `biomes.js` | Les 10 biomes et ce qu'ils contiennent, plus les noms de quartiers |
| `InfiniteWorld.js` | Côté Phaser : charge et décharge les tronçons, crée les murs et les entités, recentre le monde |
| `patchEffects.js` | Adapte `src/fx/Effects.js` (lampadaires, traces au sol) au monde infini |

## Ajouter du contenu

- **Un sprite :** écrire son nom entre guillemets dans `catalogue.js`. GameScene ne charge que les noms qu'il trouve écrits en toutes lettres dans le code, donc ne pas fabriquer de nom avec `${...}`.
- **Un biome :** ajouter une entrée dans `BIOMES` (`biomes.js`), avec `ground()` et `populate(api, R, b)`, puis la brancher dans `chooseBiome`.
- **Une entité** (nouveau fichier dans `src/entities/`) : la faire apparaître avec `api.spawn('NomDeClasse', x, y, {...})` dans un `populate`.

## À savoir

- **Recentrage :** au-delà d'environ 130 000 px de l'origine, tout est décalé pour garder la précision. Le code qui garde des coordonnées absolues en mémoire doit écouter `scene.events.on('monde-rebase', (dx, dy) => ...)` et soustraire `dx`, `dy` à ses positions.
- **R (réapparition) :** le joueur réapparaît sur un trottoir proche, et l'hôpital coûte jusqu'à 100 $.
- **Sauvegarde :** les quartiers découverts et les objets ramassés sont gardés dans `localStorage` (`monde-infini:<graine>`).

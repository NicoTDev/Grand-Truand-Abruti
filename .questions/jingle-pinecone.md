## 2026-12-04T19:15:15-05:00

Lors de cette session, n'effectue pas de commande git, je vais m'en occuper.

Voici ma base de code. 

Je veux que les agents de polices aient une chance aléatoire de laisser une nouvelle arme. Lorsque le joueur passe sur un arme, il la récupèrere cette arme avec une quantité raisonable de munitions.

Je veux un railgun, un bazooka, différents types de mitraillettes et de pistolets

Garde vraiment des fichiers bien séparés parce que je veux avoir le moins de problèmes de merge

## 2026-12-04T19:21:07-05:00

Réduit la fréquence de drop des guns. Les policiers droppent trop fréquemment

## 2026-12-04T19:21:49-05:00

Oui, à 10 %

## 2026-12-04T19:24:06-05:00

Je veux seulement 1 arme. Ne change pas l'HUD non plus

## 2026-12-04T19:28:57-05:00

Modifier un peu les sprites. Je veux que le bazooka lance des missiles et qu'on ait des effets d'explosion et des petits effets

## 2026-12-04T19:35:48-05:00



<pasted_content id="212b">
Uncaught TypeError: Cannot read properties of undefined (reading 'add')
    at fx (effects.js:19:21)
    at impactSparks (effects.js:48:3)
    at WeaponBullet.onTouch (WeaponBullet.js:16:36)
    at Function.<anonymous> (GameScene.js:49:73)
</pasted_content id="212b">


## 2026-12-04T19:37:22-05:00

Je ne veux pas que tu ajoutes des commentaires pour décrire ton travail

## 2026-12-04T19:40:49-05:00

Remet la chance de drop des guns a 15% et je veux que quand j'écrase des policiers, je peux aussi drop des gun

## 2026-12-04T20:02:09-05:00

Je veux ajouter une roue pour sélectionner son arme. Elle contient les armes qu'on a récupéré et affiche les munitions que chaque arme possède. Quand on récupère des munitions, on les ajoute dans l'arme courante. Je veux aussi le coup de point et si j'ai plus que 8 armes, je veux choisir l'arme que je drop. Si je récupère un arme que j'ai déjà, je récupère des munitions dans cette arme

## 2026-12-04T20:08:54-05:00

Ne passe pas le jeu au ralenti parce qu'on a un server client-side alors je ne veux pas modifier l'état du serveur.

## 2026-12-04T20:10:17-05:00

Quand j'ai les points, je ne veux plus voir l'arme

## 2026-12-04T20:14:28-05:00

Je veux aussi ajouter un systeme de craft. Certains items apparaissent sur la carte aléatoirement et je peux les récupérer pour aller craft des armes avec des matériaux. Plus l'arme est puissante, plus elle nécessite des matériaux compliqués. On pourrait aussi avec des matériaux qui sont droppés par les cops.

## 2026-12-04T20:20:09-05:00

Ajoute des markers dans la map pour les établies


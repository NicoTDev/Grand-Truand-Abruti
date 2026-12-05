// CONTENU DU TUTORIEL : une page = un titre, un texte et des lignes « touche → action ».
// Pour ajouter une page, ajouter un objet ici ; rien d'autre à toucher.

export const PAGES = [
  {
    title: "L'histoire",
    color: '#ffc93c',
    text: [
      "Mont-Tripot City, 3 h du matin. Les portes de la prison s'ouvrent sur Ti-Guy Lafrite, dit « l'Abruti » : zéro dollar, un pistolet rouillé et une seule ambition, devenir le PLUS GRAND TRUAND de la planète.",
      "Problème : la ville ne s'arrête jamais. Chaque rue mène à un autre quartier, chaque quartier à une autre planque, et la police compte bien te renvoyer en cellule avant le lever du soleil.",
      "Ramasse tout, vole tout, fabrique tes armes avec la ferraille du coin, rends service au vieux du quartier… et on raconte qu'au bout de la ville, une capsule attend ceux qui osent viser la Lune.",
    ],
  },
  {
    title: 'Se déplacer',
    color: '#4cc9f0',
    text: ["Le monde est infini et généré au hasard : chaque nouveau quartier découvert rapporte 50 $. Le radar en bas à gauche montre les environs."],
    rows: [
      ['W A S D', 'Marcher'],
      ['Souris', 'Viser'],
      ['E', 'Monter dans une voiture, parler, utiliser'],
      ['W / S', 'En voiture : accélérer / reculer'],
      ['A / D', 'En voiture : tourner'],
      ['Espace', 'En voiture : frein à main (dérapage)'],
      ['E', 'En voiture : sortir'],
    ],
  },
  {
    title: 'Armes et combat',
    color: '#ff6b6b',
    text: ["Les policiers abattus ou écrasés laissent parfois une arme. Passe dessus pour la ramasser avec ses munitions ; une arme déjà possédée te donne seulement ses munitions."],
    rows: [
      ['Clic', 'Tirer (maintenir pour les armes automatiques)'],
      ['Q', 'Roue des armes : choisir une arme, voir ses munitions'],
      ['Poings', 'Toujours disponibles, même sans munitions'],
      ['8 armes', "Au-delà, la roue te demande laquelle lâcher"],
      ['Arsenal', 'Pistolets, Glock rafale, Uzi, MP5, sulfateuse, bazooka, railgun'],
    ],
  },
  {
    title: 'La police',
    color: '#5b8cff',
    text: ["Chaque crime ajoute une étoile (jusqu'à 5). Plus il y a d'étoiles, plus il y a de flics et de voitures de police à tes trousses."],
    rows: [
      ['15 s', 'Sans crime, une étoile disparaît'],
      ['Peinture', "Entrer en voiture dans l'atelier de peinture efface les étoiles (100 $)"],
      ['Flics', 'Ils laissent armes et matériaux rares (circuits, explosifs, cellules)'],
    ],
  },
  {
    title: 'Fabrication',
    color: '#ff9a1f',
    text: ["Des matériaux traînent par terre : ferraille, ressorts, poudre, tuyaux… Les établis sont marqués d'un losange orange sur le radar. Plus l'arme est puissante, plus elle demande des matériaux rares."],
    rows: [
      ['E', "À côté d'un établi : ouvrir le menu de fabrication"],
      ['Munitions', '1 poudre + 1 ferraille'],
      ['Bazooka', 'Tuyaux, ferraille, explosifs, circuit'],
      ['Railgun', 'Aimants, circuits, cellules, tuyaux'],
    ],
  },
  {
    title: 'Argent et missions',
    color: '#7bd88f',
    text: ["L'argent sert à payer la peinture et les frais d'hôpital quand tu te réveilles sur un trottoir."],
    rows: [
      ['$', 'Les billets au sol valent 50 $'],
      ['+', 'Les trousses de soin rendent de la vie'],
      ['Le vieux', 'Parle-lui (E) : il paie 500 $ pour une voiture de police'],
      ['Échap', 'Ouvrir une caisse surprise'],
    ],
  },
  {
    title: 'Et encore…',
    color: '#c77dff',
    text: ["Bonne chance, l'Abruti. Mont-Tripot ne dort jamais, et la Lune non plus."],
    rows: [
      ['H', 'Rouvrir ce tutoriel'],
      ['R', 'Recommencer après la mort'],
      ['F1', 'Afficher les hitbox'],
      ['F2', 'Qualité des effets spéciaux'],
      ['Lune', "Sur la Lune, explore les cratères et rentre avec E près de la capsule"],
    ],
  },
];

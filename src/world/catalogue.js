// CATALOGUE des images utilisées par le monde procédural, rangées par usage.
// ⚠ Les noms sont écrits EN ENTIER entre guillemets : GameScene ne charge une image
//   que si son nom apparaît tel quel dans le code (voir isUsed dans GameScene.js).

// ---------- SOLS (64 px, ou 128 px avec scale 0.5) ----------
export const GROUND = {
  asphalt: ['tile_86', 'tile_93', 'road'],
  sidewalk: ['sidewalk', 'sidewalk', 'tile_07', 'tile_08', 'tile_352', 'tile_353', 'tile_379', 'tile_406'],
  concrete: ['tile_09', 'tile_10', 'tile_11', 'tile_355', 'tile_382'],
  grass: ['grass', 'tile_01', 'tile_02', 'tile_03', 'tile_04'],
  lawn: ['tile_17', 'tile_18'],
  grassBig: ['land_grass04', 'land_grass11', 'tank_grass'],            // 128 px
  dirt: ['tile_05', 'tile_06'],
  dirtBig: ['land_dirt05', 'land_dirt12', 'tank_dirt'],                 // 128 px
  sandBig: ['land_sand05', 'land_sand12', 'tank_sand'],                 // 128 px
  water: ['water', 'tile_19', 'tile_20'],
  terracotta: ['tile_13', 'tile_14', 'tile_15', 'tile_16'],
  bricks: ['tile_69', 'tile_70', 'tile_71', 'tile_72', 'tile_73', 'tile_74'],
  planks: ['tile_42', 'tile_43', 'tile_44', 'tile_45', 'tile_46', 'tile_47'],
  boardwalk: ['tile_96', 'tile_97', 'tile_98', 'tile_99', 'tile_100', 'tile_101'],
  white: ['tile_12'],
  raceAsphalt: ['road_asphalt22', 'road_asphalt27', 'road_asphalt31', 'road_asphalt45'],   // 128 px
  dirtRoad: ['road_dirt21', 'road_dirt27'],                             // 128 px
  sandRoad: ['road_sand24', 'road_sand27'],                             // 128 px
  paintShop: ['paint_shop'],
};
export const BIG_GROUND = new Set([...GROUND.grassBig, ...GROUND.dirtBig, ...GROUND.sandBig, ...GROUND.raceAsphalt, ...GROUND.dirtRoad, ...GROUND.sandRoad]);

// ---------- MARQUAGES DE ROUTE (64 px) ----------
export const ROAD = {
  plain: 'tile_86',
  plainAlt: 'tile_93',
  edgeLeft: 'tile_35', edgeRight: 'tile_36', edgeTop: 'tile_37', edgeBottom: 'tile_64',
  yellowV: 'tile_55', yellowH: 'tile_56',
  whiteV: 'tile_62', whiteH: 'tile_63',
  yellowDot: 'tile_87', whiteDot: 'tile_94', yellowRing: 'tile_88', whiteRing: 'tile_95',
  stallLeft: 'tile_35', stallRight: 'tile_36',
  boxYellow: ['tile_33', 'tile_34', 'tile_60', 'tile_61'],
  boxWhite: ['tile_40', 'tile_41', 'tile_67', 'tile_68'],
  roundYellow: 'tile_31', roundWhite: 'tile_38',
  dashYellow: ['tile_82', 'tile_83', 'tile_84', 'tile_85'],
  dashWhite: ['tile_89', 'tile_90', 'tile_91', 'tile_92'],
  arrows: ['arrow_white', 'arrow_yellow'],
};

// ---------- TOITS (bâtiments vus du ciel) ----------
// 9 tranches : [haut-gauche, haut, haut-droite, gauche, centre, droite, bas-gauche, bas, bas-droite]
export const ROOFS = {
  orange: ['tile_343', 'tile_344', 'tile_345', 'tile_397', 'tile_398', 'tile_399', 'tile_424', 'tile_425', 'tile_426'],
  orangeAlt: ['tile_370', 'tile_371', 'tile_372', 'tile_397', 'tile_398', 'tile_399', 'tile_424', 'tile_425', 'tile_426'],
  green: ['tile_346', 'tile_347', 'tile_348', 'tile_400', 'tile_401', 'tile_402', 'tile_427', 'tile_428', 'tile_429'],
  greenAlt: ['tile_373', 'tile_374', 'tile_375', 'tile_400', 'tile_401', 'tile_402', 'tile_427', 'tile_428', 'tile_429'],
};
// toits unis (une image au hasard par case)
export const FLAT_ROOFS = {
  brown: ['tile_349', 'tile_350', 'tile_351', 'tile_376', 'tile_377', 'tile_378', 'tile_403', 'tile_404', 'tile_405'],
  brick: ['building'],
  concrete: ['tile_09', 'tile_10', 'tile_11'],
  terracotta: ['tile_13', 'tile_14', 'tile_15', 'tile_16'],
  pale: ['tile_298', 'tile_299', 'tile_325', 'tile_326', 'tile_407', 'tile_408'],
};
export const ROOF_PROPS = ['tile_131', 'tile_133', 'tile_342', 'tile_367', 'tile_368', 'tile_243', 'tile_214', 'tile_215', 'tile_159', 'tile_160', 'tile_187', 'tile_188', 'tile_316', 'tile_317', 'tile_369'];

// ---------- DÉCORS ----------
export const DECOR = {
  bushes: ['tile_181', 'tile_182', 'tile_183', 'tile_184', 'tile_185', 'tile_186', 'tile_208', 'tile_209', 'tile_210', 'tile_211', 'tile_212', 'tile_213', 'tile_235', 'tile_236', 'tile_134', 'tile_240'],
  smallRocks: ['tile_237', 'tile_238', 'tile_239'],
  rocks: ['rock1', 'rock2', 'rock3'],
  trees: ['tree_large', 'tree_small', 'tank_treelarge', 'tank_treesmall'],
  debris: ['tile_262', 'tile_263', 'tile_264', 'tile_265', 'tile_266', 'tile_267', 'tile_268', 'tile_269', 'tile_289', 'tile_290', 'tile_291', 'tile_292', 'tile_293', 'tile_241', 'tile_242'],
  bones: ['tile_161', 'tile_319', 'tile_320'],
  crates: ['tile_129', 'tile_130', 'tile_156', 'tile_157'],
  barrels: ['barrel_blue', 'barrel_red', 'barrelgreen_up', 'barrelgrey_up', 'barrelred_up'],
  barrelsSide: ['barrelgreen_side', 'barrelgreen_side_damaged', 'barrelgrey_sde_rust', 'barrelgrey_side', 'barrelred_side', 'barrel_blue_down', 'barrel_red_down'],
  smallBarrels: ['barrelbeige', 'barrelblack', 'barrelblue', 'barrelgreen', 'barrelred',
    'barrelbeige_outline', 'barrelblack_outline', 'barrelblue_outline', 'barrelgreen_outline', 'barrelred_outline'],
  cones: ['cone_straight', 'cone_down'],
  sandbags: ['sandbagbeige', 'sandbagbrown'],
  tires: ['tires_red', 'tires_red_alt', 'tires_white', 'tires_white_alt'],
  barriers: ['barrier_red', 'barrier_white'],
  raceBarriers: ['barrier_red_race', 'barrier_white_race'],
  tents: ['tent_blue', 'tent_red'],
  bigTents: ['tent_blue_large', 'tent_red_large'],
  tribunes: ['tribune_full', 'tribune_empty'],
  overhangs: ['tribune_overhang_red', 'tribune_overhang_striped'],
  stadiumLights: ['lights'],
  searchlights: ['light_white', 'light_yellow'],
  oil: ['oil'],
  skids: ['skidmark_long_1', 'skidmark_long_2', 'skidmark_long_3', 'skidmark_short_1', 'skidmark_short_2', 'skidmark_short_3'],
  tracks: ['trackslarge', 'trackssmall'],
  lampHead: ['tile_132'],
  mats: ['tile_158', 'tile_12'],
  benches: ['tile_457', 'tile_469', 'tile_484', 'tile_510'],
  plantsPots: ['tile_447', 'tile_448', 'tile_449', 'tile_450', 'tile_451'],
  raceGround: ['road_asphalt42', 'road_asphalt43', 'road_asphalt69', 'road_asphalt70', 'road_asphalt71', 'road_asphalt72',
    'road_asphalt79', 'road_asphalt80', 'road_asphalt81', 'road_asphalt82', 'road_asphalt87', 'road_asphalt88', 'road_asphalt89', 'road_asphalt90'],
  glows: ['magic_01', 'magic_02', 'magic_03', 'magic_04', 'magic_05', 'symbol_01', 'symbol_02', 'twirl_01', 'twirl_02', 'twirl_03',
    'star_01', 'star_04', 'star_07', 'circle_01', 'circle_03', 'light_01', 'light_02', 'light_03', 'flare_01', 'window_01', 'window_03'],
};

// ---------- VÉHICULES (décors garés, et peaux des voitures volables) ----------
const COLORS = ['black', 'blue', 'green', 'red', 'yellow'];
export const PARKED = {
  big: ['car_black_1', 'car_black_2', 'car_black_3', 'car_black_4', 'car_black_5',
    'car_blue_1', 'car_blue_2', 'car_blue_3', 'car_blue_4', 'car_blue_5',
    'car_green_1', 'car_green_2', 'car_green_3', 'car_green_4', 'car_green_5',
    'car_red_1', 'car_red_2', 'car_red_3', 'car_red_4', 'car_red_5',
    'car_yellow_1', 'car_yellow_2', 'car_yellow_3', 'car_yellow_4', 'car_yellow_5'],
  small: ['car_black_small_1', 'car_black_small_2', 'car_black_small_3', 'car_black_small_4', 'car_black_small_5',
    'car_blue_small_1', 'car_blue_small_2', 'car_blue_small_3', 'car_blue_small_4', 'car_blue_small_5',
    'car_green_small_1', 'car_green_small_2', 'car_green_small_3', 'car_green_small_4', 'car_green_small_5',
    'car_red_small_1', 'car_red_small_2', 'car_red_small_3', 'car_red_small_4', 'car_red_small_5',
    'car_yellow_small_1', 'car_yellow_small_2', 'car_yellow_small_3', 'car_yellow_small_4', 'car_yellow_small_5'],
  bikes: ['motorcycle_black', 'motorcycle_blue', 'motorcycle_green', 'motorcycle_red', 'motorcycle_yellow'],
  tanks: ['tankbeige', 'tankblack', 'tankblue', 'tankgreen', 'tankred',
    'tankbeige_outline', 'tankblack_outline', 'tankblue_outline', 'tankgreen_outline', 'tankred_outline'],
};
export const CAR_COLORS = COLORS;

// ---------- PEAUX DE PERSONNAGES (piétons) ----------
export const SKINS = {
  city: ['pedestrian1', 'pedestrian2', 'pedestrian3', 'manblue_stand', 'manbrown_stand', 'hitman1_stand', 'womangreen_stand',
    'manblue_hold', 'manbrown_hold', 'hitman1_hold', 'womangreen_hold'],
  old: ['manold_stand', 'manold_hold', 'old_man'],
  beach: ['character_black_blue', 'character_black_green', 'character_black_red', 'character_black_white',
    'character_blonde_blue', 'character_blonde_green', 'character_blonde_red', 'character_blonde_white',
    'character_brown_blue', 'character_brown_green', 'character_brown_red', 'character_brown_white'],
  racers: ['racer_black', 'racer_blue', 'racer_green', 'racer_red', 'racer_yellow'],
  soldiers: ['soldier1_stand', 'soldier1_hold', 'soldier1_gun', 'soldier1_machine'],
  workers: ['robot1_stand', 'robot1_hold', 'manbrown_reload', 'survivor1_hold'],
  hikers: ['survivor1_stand', 'survivor1_hold', 'womangreen_stand', 'manold_stand'],
  zombies: ['zoimbie1_stand', 'zoimbie1_hold', 'zoimbie1_gun', 'zoimbie1_reload'],
  gangsters: ['hitman1_gun', 'hitman1_machine', 'hitman1_silencer', 'manblue_gun', 'manbrown_silencer', 'womangreen_gun', 'survivor1_machine'],
};

// armes au sol (peaux du GunPickup)
export const GUN_SKINS = ['gun', 'weapon_gun', 'weapon_machine', 'weapon_silencer'];

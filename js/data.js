'use strict';
// Spieldaten: Sektoren, Schiffe, Upgrades, Gebäude, Module, Powerups, Gegner.
const W = 384;
const H = 288;

// Bei jeder neuen Version erhöhen (wird im Hauptmenü angezeigt).
const GAME_VERSION = '2.0';
// Name des Offline-Caches; muss mit CACHE in sw.js übereinstimmen.
const PWA_CACHE = 'sternenwacht-v1';

const COL = {
  bg: '#07071a',
  ui: '#e8e8ff',
  dim: '#7a7ab0',
  faint: '#3a3a66',
  accent: '#ffd23f',
  good: '#4cff7a',
  bad: '#ff4d5e',
  cyan: '#5ee7ff',
  panel: '#11112a',
  panel2: '#1c1c40',
  shadow: '#000000',
};

const SHIPS = [
  {
    id: 'spatz',
    name: 'SPATZ',
    cost: 0,
    slots: 1,
    trader: 0,
    pattern: 'single',
    lives: 3,
    speed: 105,
    delay: 0.3,
    dmg: 1,
    pierce: 0,
    bspeed: 230,
    colors: { a: '#e8e8ff', b: '#3c8cff', c: '#5ee7ff', e: '#ff9a3c' },
    shot: '#ffffff',
    desc: 'DAS VERLÄSSLICHE STANDARDSCHIFF. FEUERT EINEN SCHNELLEN EINZELSCHUSS.',
  },
  {
    id: 'zwilling',
    name: 'ZWILLING',
    cost: 1200,
    slots: 2,
    trader: 1,
    pattern: 'twin',
    lives: 3,
    speed: 100,
    delay: 0.33,
    dmg: 1,
    pierce: 0,
    bspeed: 230,
    colors: { a: '#c8ffd0', b: '#2fb35a', c: '#ffffff', e: '#ff9a3c' },
    shot: '#7dff9a',
    desc: 'ZWEI PARALLELE KANONEN. DOPPELTE FEUERKRAFT NACH VORNE.',
  },
  {
    id: 'faecher',
    name: 'FÄCHER',
    cost: 2500,
    slots: 2,
    trader: 1,
    pattern: 'spread',
    lives: 3,
    speed: 98,
    delay: 0.4,
    dmg: 1,
    pierce: 0,
    bspeed: 210,
    colors: { a: '#ffe8b8', b: '#ff9a3c', c: '#ffffff', e: '#ff4d5e' },
    shot: '#ffb86b',
    desc: 'FEUERT DREI SCHÜSSE IM FÄCHER. IDEAL GEGEN GROSSE FORMATIONEN.',
  },
  {
    id: 'lanze',
    name: 'LANZE',
    cost: 4500,
    slots: 2,
    trader: 2,
    pattern: 'lance',
    lives: 4,
    speed: 92,
    delay: 0.46,
    dmg: 2,
    pierce: 2,
    bspeed: 280,
    colors: { a: '#d8e0ff', b: '#7a3cff', c: '#ff5ce1', e: '#5ee7ff' },
    shot: '#c8a6ff',
    desc: 'SCHWERE PLASMABOLZEN MIT DOPPELTEM SCHADEN, DIE DURCH MEHRERE GEGNER SCHLAGEN.',
  },
  {
    id: 'hornisse',
    name: 'HORNISSE',
    cost: 7000,
    slots: 3,
    trader: 2,
    pattern: 'homing',
    lives: 3,
    speed: 128,
    delay: 0.36,
    dmg: 1,
    pierce: 0,
    bspeed: 190,
    colors: { a: '#ffd23f', b: '#a08c5a', c: '#ff4d5e', e: '#ff9a3c' },
    shot: '#ffd23f',
    desc: 'FLINK UND WENDIG. FEUERT ZWEI ZIELSUCHENDE RAKETEN.',
  },
  {
    id: 'phoenix',
    name: 'PHÖNIX',
    cost: 12000,
    slots: 3,
    trader: 3,
    pattern: 'nova',
    lives: 4,
    speed: 112,
    delay: 0.36,
    dmg: 1,
    pierce: 0,
    bspeed: 240,
    colors: { a: '#fff0a6', b: '#ff4d5e', c: '#ffffff', e: '#ffd23f' },
    shot: '#ff8c5a',
    desc: 'LEGENDÄRES FEUERSCHIFF. EIN BREITER FÄCHER AUS FÜNF FLAMMENSCHÜSSEN.',
  },
];
const SHIP_BY_ID = Object.fromEntries(SHIPS.map((s) => [s.id, s]));

// sector: ab welchem gesicherten Sektor das Upgrade im Hangar erscheint
const UPGRADES = [
  { id: 'hull', sector: 1, name: 'HÜLLE', desc: '+1 MAXIMALES LEBEN', max: 3, costs: [400, 1400, 3500] },
  { id: 'rate', sector: 1, name: 'FEUERRATE', desc: '+5% SCHNELLER SCHIESSEN', max: 8, base: 120, growth: 1.5 },
  { id: 'engine', sector: 1, name: 'TRIEBWERK', desc: '+6% FLUGTEMPO', max: 5, base: 100, growth: 1.6 },
  { id: 'crit', sector: 2, name: 'PRÄZISION', desc: '+5% CHANCE AUF DOPPELTEN SCHADEN', max: 5, base: 200, growth: 1.6 },
  { id: 'magnet', sector: 2, name: 'MAGNET', desc: 'MÜNZEN AUS GRÖSSERER ENTFERNUNG EINSAMMELN', max: 4, base: 90, growth: 1.8 },
  { id: 'amp', sector: 3, name: 'VERSTÄRKER', desc: '+15% POWERUP-DAUER', max: 5, base: 150, growth: 1.6 },
  { id: 'luck', sector: 3, name: 'GLÜCK', desc: 'GEGNER LASSEN ÖFTER POWERUPS FALLEN', max: 5, base: 180, growth: 1.6 },
  { id: 'treasure', sector: 4, name: 'SCHATZSUCHER', desc: '+10% CREDITS AUS ALLEN QUELLEN', max: 5, base: 250, growth: 1.7 },
];

function upgradeLevel(id) {
  return Save.data.upgrades[id] || 0;
}

// Wie weit der Hangar Upgrades zulässt (Stufe 1: bis 2, Stufe 2: bis 5, Stufe 3: alles)
function upgradeCap() {
  return [0, 2, 5, 99][buildingLevel('hangar')];
}

function upgradeCost(up, lvl) {
  if (lvl >= up.max) return Infinity;
  if (up.costs) return up.costs[lvl];
  return Math.round((up.base * Math.pow(up.growth, lvl)) / 10) * 10;
}

const POWERUPS = {
  multi: { letter: 'M', color: '#ff9a3c', name: 'MEHRFACHSCHUSS', weight: 24, timed: true },
  rapid: { letter: 'F', color: '#ffd23f', name: 'SCHNELLFEUER', weight: 24, timed: true },
  shield: { letter: 'S', color: '#5ee7ff', name: 'SCHILD', weight: 20 },
  slow: { letter: 'Z', color: '#b78cff', name: 'ZEITLUPE', weight: 12, timed: true },
  bomb: { letter: 'B', color: '#ff4d5e', name: 'BOMBE', weight: 10 },
  life: { letter: '+', color: '#4cff7a', name: 'EXTRALEBEN', weight: 7 },
};
const POWER_BASE_TIME = { multi: 10, rapid: 10, slow: 7 };

function randomPowerup() {
  const entries = Object.entries(POWERUPS);
  let total = 0;
  for (const [, p] of entries) total += p.weight;
  let r = Math.random() * total;
  for (const [id, p] of entries) {
    r -= p.weight;
    if (r <= 0) return id;
  }
  return 'multi';
}

const ENEMY_TYPES = {
  drone: { hp: 1, pts: 10, coin: 1 },
  brute: { hp: 2, pts: 20, coin: 2 },
  diver: { hp: 1, pts: 35, coin: 2 },
  gunner: { hp: 1, pts: 30, coin: 2 },
  elite: { hp: 3, pts: 50, coin: 3 },
  // Spezialeinheiten der Sektoren
  splitter: { hp: 2, pts: 25, coin: 2, name: 'TEILER' },
  splitling: { hp: 1, pts: 5, coin: 0 },
  cloaker: { hp: 2, pts: 40, coin: 3, name: 'TARNJÄGER' },
  shieldbearer: { hp: 2, pts: 45, coin: 3, name: 'SCHILDTRÄGER' },
  bomber: { hp: 2, pts: 45, coin: 3, name: 'BOMBER' },
  phaser: { hp: 2, pts: 55, coin: 3, name: 'PHASENSPRINGER' },
};
// Von schwach (untere Reihen) nach stark (obere Reihen)
const ENEMY_ORDER = ['drone', 'splitter', 'brute', 'diver', 'gunner', 'cloaker', 'bomber', 'shieldbearer', 'phaser', 'elite'];

const BOSS_NAMES = ['WÄCHTER', 'KRAKE', 'KERKERMEISTER', 'FESTUNG', 'SCHLUND'];

// ---------------------------------------------------------------- Sektoren
// pool: Gegnertypen dieses Sektors (mit Welle, ab der sie auftauchen)
// special: Spezialeinheit (in jeder Welle des Sektors dabei)
const SECTORS = [
  {
    id: 1,
    name: 'KEPLER-GÜRTEL',
    theme: 'kepler',
    color: '#5ee7ff',
    boss: 0,
    special: 'splitter',
    pool: { drone: 1, brute: 2, gunner: 3 },
    desc: 'EIN RUHIGER ASTEROIDENGÜRTEL AM RAND DES REICHS. DIE INVASION BEGINNT HIER.',
    rewards: [
      'BASIS AUF PLANET KEPLER-4B',
      'GEBÄUDE: HANGAR UND ERZMINE',
      'UPGRADES: HÜLLE, FEUERRATE, TRIEBWERK',
      'MODUL: AUTO-KANONE MK I (GESCHENK)',
    ],
  },
  {
    id: 2,
    name: 'ORUN-NEBEL',
    theme: 'orun',
    color: '#ff5ce1',
    boss: 1,
    special: 'cloaker',
    pool: { drone: 1, brute: 1, gunner: 2, diver: 3 },
    desc: 'IM DICHTEN NEBEL LAUERN JÄGER, DIE SICH UNSICHTBAR MACHEN KÖNNEN.',
    rewards: ['GEBÄUDE: LABOR (MODULE BAUEN)', 'MODULE: FLAK, SAMMELDROHNE', 'UPGRADES: PRÄZISION, MAGNET'],
  },
  {
    id: 3,
    name: 'EISRING THULE',
    theme: 'thule',
    color: '#b8f5ff',
    boss: 2,
    special: 'shieldbearer',
    pool: { drone: 1, brute: 1, gunner: 1, diver: 2, elite: 4 },
    desc: 'DER KERKERMEISTER HÄLT HIER DEN HÄNDLER VEX GEFANGEN. BEFREIE IHN!',
    rewards: ['HÄNDLER VEX ZIEHT IN DEINE BASIS:', 'HANDELSPOSTEN (NEUE SCHIFFE)', 'MODUL: REPARATURDROHNE', 'UPGRADES: VERSTÄRKER, GLÜCK'],
  },
  {
    id: 4,
    name: 'GLUTSONNE IGNIS',
    theme: 'ignis',
    color: '#ff9a3c',
    boss: 3,
    special: 'bomber',
    pool: { drone: 1, brute: 1, gunner: 1, diver: 1, elite: 2, splitter: 3 },
    desc: 'NAHE DER STERBENDEN SONNE BAUT DER FEIND SEINE FESTUNG.',
    rewards: ['GEBÄUDE: SCHILDTURM', 'MODULE: SCHILDGENERATOR, RAKETENWERFER', 'UPGRADE: SCHATZSUCHER', 'HANDELSPOSTEN STUFE 2'],
  },
  {
    id: 5,
    name: 'DIE LEERE',
    theme: 'leere',
    color: '#b78cff',
    boss: 4,
    special: 'phaser',
    pool: { drone: 1, brute: 1, gunner: 1, diver: 1, elite: 1, cloaker: 2, shieldbearer: 3 },
    desc: 'AM SCHWARZEN LOCH WARTET DER SCHLUND - DER URSPRUNG DER INVASION.',
    rewards: ['MODUL: ORBIT-DROHNE', 'HANDELSPOSTEN STUFE 3', 'TIEFRAUM: ENDLOSMODUS'],
  },
];
const ENDLESS = 6; // "Sektor" 6 = Tiefraum
const THEMES = ['kepler', 'orun', 'thule', 'ignis', 'leere'];

function progress() {
  return Save.data.progress || 0;
}

// ---------------------------------------------------------------- Basis
// req: nötiger Sektor pro Stufe, costs: Baukosten pro Stufe
const BUILDINGS = [
  {
    id: 'hangar',
    name: 'HANGAR',
    req: [1, 2, 3],
    costs: [150, 700, 2000],
    desc: 'SCHIFF VERBESSERN UND MIT MODULEN AUSRÜSTEN.',
    effects: ['UPGRADES BIS STUFE 2', 'UPGRADES BIS STUFE 5', 'ALLE UPGRADE-STUFEN, +1 MODULPLATZ'],
  },
  {
    id: 'mine',
    name: 'ERZMINE',
    req: [1, 1, 2],
    costs: [100, 450, 1300],
    desc: 'FÖRDERT CREDITS, AUCH WENN DU NICHT SPIELST.',
    effects: ['40 ¤ PRO STUNDE, LAGER 160 ¤', '90 ¤ PRO STUNDE, LAGER 450 ¤', '180 ¤ PRO STUNDE, LAGER 1200 ¤'],
  },
  {
    id: 'lab',
    name: 'LABOR',
    req: [2, 3, 4],
    costs: [300, 1000, 2500],
    desc: 'BAUT UND VERBESSERT MODULE FÜR DEINE SCHIFFE.',
    effects: ['MODULE BIS MK I', 'MODULE BIS MK II', 'MODULE BIS MK III'],
  },
  {
    id: 'trader',
    name: 'HANDELSPOSTEN',
    req: [3, 4, 5],
    costs: [0, 1500, 4000],
    desc: 'HÄNDLER VEX BESORGT DIR NEUE SCHIFFE.',
    effects: ['SCHIFFE: ZWILLING, FÄCHER', 'DAZU: LANZE, HORNISSE', 'DAZU: PHÖNIX'],
  },
  {
    id: 'shieldtower',
    name: 'SCHILDTURM',
    req: [4, 4, 5],
    costs: [500, 1500, 3500],
    desc: 'JEDER EINSATZ BEGINNT MIT SCHILDLADUNGEN.',
    effects: ['1 SCHILDLADUNG ZU BEGINN', '2 SCHILDLADUNGEN ZU BEGINN', '3 SCHILDLADUNGEN ZU BEGINN'],
  },
];
const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));
const MINE_RATE = [0, 40, 90, 180]; // ¤ pro Stunde
const MINE_CAP = [0, 160, 450, 1200];

function buildingLevel(id) {
  return (Save.data.buildings && Save.data.buildings[id]) || 0;
}

// Was die Mine seit dem letzten Einsammeln gefördert hat
function mineStock() {
  const lvl = buildingLevel('mine');
  if (!lvl) return 0;
  const hours = Math.max(0, (Date.now() - (Save.data.mineT || Date.now())) / 3600000);
  return Math.min(MINE_CAP[lvl], Math.floor(hours * MINE_RATE[lvl]));
}

// ---------------------------------------------------------------- Module
const MODULES = [
  {
    id: 'autocannon',
    name: 'AUTO-KANONE',
    sector: 1,
    costs: [250, 900, 2200],
    desc: 'FEUERT LANGSAM UND AUTOMATISCH GEZIELT AUF DEN NÄCHSTEN GEGNER.',
    mk: ['SCHUSS ALLE 1,6 S', 'SCHUSS ALLE 1,2 S', 'ALLE 0,9 S, DOPPELTER SCHADEN'],
  },
  {
    id: 'flak',
    name: 'FLAK',
    sector: 2,
    costs: [350, 1100, 2600],
    desc: 'SCHIESST FEINDLICHE GESCHOSSE IN DER NÄHE DEINES SCHIFFS AB.',
    mk: ['ALLE 2,2 S, KLEINE REICHWEITE', 'ALLE 1,6 S, MITTLERE REICHWEITE', 'ALLE 1,1 S, GROSSE REICHWEITE'],
  },
  {
    id: 'collector',
    name: 'SAMMELDROHNE',
    sector: 2,
    costs: [300, 900, 2000],
    desc: 'EINE KLEINE DROHNE SAMMELT MÜNZEN UND POWERUPS FÜR DICH EIN.',
    mk: ['LANGSAM, KLEINER RADIUS', 'SCHNELLER, GRÖSSERER RADIUS', 'SEHR SCHNELL, GANZER BILDSCHIRM'],
  },
  {
    id: 'repair',
    name: 'REPARATURDROHNE',
    sector: 3,
    costs: [600, 1500, 3200],
    desc: 'RETTET DICH EINMAL PRO EINSATZ, WENN DEIN SCHIFF ZERSTÖRT WIRD.',
    mk: ['WEITER MIT 1 LEBEN', 'WEITER MIT 2 LEBEN', 'WEITER MIT 2 LEBEN UND SCHILD'],
  },
  {
    id: 'shieldgen',
    name: 'SCHILDGENERATOR',
    sector: 4,
    costs: [700, 1700, 3500],
    desc: 'LÄDT REGELMÄSSIG EINE SCHILDLADUNG AUF.',
    mk: ['ALLE 30 S (BIS 1 LADUNG)', 'ALLE 24 S (BIS 1 LADUNG)', 'ALLE 18 S (BIS 2 LADUNGEN)'],
  },
  {
    id: 'rockets',
    name: 'RAKETENWERFER',
    sector: 4,
    costs: [800, 1800, 3800],
    desc: 'FEUERT REGELMÄSSIG EINE ZIELSUCHENDE RAKETE MIT HOHEM SCHADEN.',
    mk: ['RAKETE ALLE 4,5 S', 'RAKETE ALLE 3,5 S', 'RAKETE ALLE 2,6 S'],
  },
  {
    id: 'orbiter',
    name: 'ORBIT-DROHNE',
    sector: 5,
    costs: [1200, 2500, 5000],
    desc: 'KREIST UM DEIN SCHIFF, BLOCKT GESCHOSSE UND RAMMT GEGNER.',
    mk: ['EINE DROHNE', 'EINE SCHNELLERE DROHNE', 'ZWEI DROHNEN'],
  },
];
const MODULE_BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m]));

function moduleLevel(id) {
  return (Save.data.modules && Save.data.modules[id]) || 0;
}

// Modulplätze eines Schiffs (+1 mit Hangar Stufe 3)
function shipSlots(ship) {
  return ship.slots + (buildingLevel('hangar') >= 3 ? 1 : 0);
}

// Ausgerüstete Module eines Schiffs, gekürzt auf die vorhandenen Plätze
function shipLoadout(ship) {
  const list = (Save.data.loadout && Save.data.loadout[ship.id]) || [];
  const out = [];
  for (let i = 0; i < shipSlots(ship); i++) out.push(list[i] && moduleLevel(list[i]) > 0 ? list[i] : null);
  return out;
}

// Berechnet die effektiven Werte des gewählten Schiffs inklusive aller Upgrades.
function computeStats() {
  const ship = SHIP_BY_ID[Save.data.ship] || SHIPS[0];
  const u = upgradeLevel;
  const treasure = 1 + 0.1 * u('treasure');
  return {
    ship,
    maxLives: ship.lives + u('hull'),
    speed: ship.speed * (1 + 0.06 * u('engine')),
    delay: ship.delay * Math.pow(0.95, u('rate')),
    dmg: ship.dmg,
    pierce: ship.pierce,
    bspeed: ship.bspeed,
    crit: 0.05 * u('crit'),
    startShield: buildingLevel('shieldtower'),
    modules: shipLoadout(ship)
      .filter(Boolean)
      .map((id) => ({ id, lvl: moduleLevel(id) })),
    powerMult: 1 + 0.15 * u('amp'),
    dropChance: 0.035 + 0.012 * u('luck'),
    magnet: 16 + 16 * u('magnet'),
    creditMult: treasure,
  };
}

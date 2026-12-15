'use strict';
// Spieldaten: Schiffe, Upgrades, Powerups, Gegner.
const W = 384;
const H = 288;

// Bei jeder neuen Version erhöhen (wird im Hauptmenü angezeigt).
const GAME_VERSION = '1.1';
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
    cost: 1500,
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
    cost: 4000,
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
    cost: 7500,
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
    cost: 12000,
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
    cost: 20000,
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

const UPGRADES = [
  { id: 'hull', name: 'HÜLLE', desc: '+1 MAXIMALES LEBEN', max: 3, costs: [400, 1400, 3500] },
  { id: 'rate', name: 'FEUERRATE', desc: '+5% SCHNELLER SCHIESSEN', max: 8, base: 120, growth: 1.5 },
  { id: 'engine', name: 'TRIEBWERK', desc: '+6% FLUGTEMPO', max: 5, base: 100, growth: 1.6 },
  { id: 'crit', name: 'PRÄZISION', desc: '+5% CHANCE AUF DOPPELTEN SCHADEN', max: 5, base: 200, growth: 1.6 },
  { id: 'shield', name: 'STARTSCHILD', desc: 'STARTE MIT +1 SCHILDLADUNG', max: 2, costs: [600, 2500] },
  { id: 'amp', name: 'VERSTÄRKER', desc: '+15% POWERUP-DAUER', max: 5, base: 150, growth: 1.6 },
  { id: 'luck', name: 'GLÜCK', desc: 'GEGNER LASSEN ÖFTER POWERUPS FALLEN', max: 5, base: 180, growth: 1.6 },
  { id: 'magnet', name: 'MAGNET', desc: 'MÜNZEN AUS GRÖSSERER ENTFERNUNG EINSAMMELN', max: 4, base: 90, growth: 1.8 },
  { id: 'treasure', name: 'SCHATZSUCHER', desc: '+10% CREDITS AUS ALLEN QUELLEN', max: 5, base: 250, growth: 1.7 },
];

function upgradeLevel(id) {
  return Save.data.upgrades[id] || 0;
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
};
const ENEMY_ORDER = ['drone', 'brute', 'diver', 'gunner', 'elite'];

const BOSS_NAMES = ['WÄCHTER', 'KRAKE', 'FESTUNG'];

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
    startShield: u('shield'),
    powerMult: 1 + 0.15 * u('amp'),
    dropChance: 0.035 + 0.012 * u('luck'),
    magnet: 16 + 16 * u('magnet'),
    creditMult: treasure,
  };
}

'use strict';
// Pixel-Sprites. Fast alle Figuren sind symmetrisch: Es wird nur die linke Hälfte
// (inklusive Mittelspalte) definiert und dann gespiegelt. '.' ist transparent.
const Sprites = (() => {
  const mirror = (rows) => rows.map((r) => r + r.slice(0, -1).split('').reverse().join(''));

  function paint(rows, pal, solid) {
    const h = rows.length;
    const w = rows[0].length;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const ch = rows[j][i];
        if (ch === '.' || !pal[ch]) continue;
        x.fillStyle = solid || pal[ch];
        x.fillRect(i, j, 1, 1);
      }
    }
    return c;
  }

  // Erzeugt ein Sprite mit normaler und weißer (Treffer-Blitz) Version.
  function build(halfRows, pal, symmetric = true) {
    const rows = symmetric ? mirror(halfRows) : halfRows;
    return {
      img: paint(rows, pal),
      white: paint(rows, pal, '#ffffff'),
      w: rows[0].length,
      h: rows.length,
    };
  }

  // ---------- Spielerschiffe (13 Pixel breit) ----------
  const SHIP_ROWS = {
    spatz: [
      '......c',
      '.....ac',
      '.....ac',
      '....aaa',
      '...baaa',
      '..bbaaa',
      '.bbbaaa',
      'bbb.aae',
      'bb...e.',
    ],
    zwilling: [
      '.a.....',
      '.a.....',
      '.aa...c',
      '.aa..aa',
      '.aaaaaa',
      'baabaaa',
      'bbbbbaa',
      'bb..b.e',
      '.....e.',
    ],
    faecher: [
      '......c',
      '.....aa',
      '....aaa',
      'b..aaaa',
      'bb.aaaa',
      'bbbaaaa',
      '.bbbaae',
      '..bb.e.',
    ],
    lanze: [
      '......a',
      '......a',
      '.....ac',
      '.....ac',
      '.....aa',
      '....aaa',
      '...baaa',
      '..bbaaa',
      '.bbb.ae',
      '.bb...e',
    ],
    hornisse: [
      '.....ab',
      '....aaa',
      '.b..abc',
      '.bb.aaa',
      '.bbbbbb',
      '..bbaaa',
      '....bbb',
      '.....e.',
    ],
    phoenix: [
      '......a',
      '.....ac',
      'b....ac',
      'bb..aaa',
      '.bbbaaa',
      '..bbbaa',
      '.bb.bae',
      'bb...e.',
    ],
  };

  // ---------- Gegner (2 Animationsbilder, 11 Pixel breit) ----------
  const ENEMY_ROWS = {
    drone: [
      ['..a...', '...a..', '..aaaa', '.aaaww', 'aaaawk', '.aaaww', '..aaaa', '.a.a..'],
      ['..a...', '...a..', '..aaaa', '.aaaww', 'aaaawk', '.aaaww', '..aaaa', 'a..a..'],
    ],
    brute: [
      ['..k...', '...k..', 'k..aaa', '.kaaaa', '..aaab', '.kaaab', 'k.aaab', '...aab'],
      ['...k..', '..k...', '.k.aaa', 'k.aaaa', '..aaab', 'k.aaab', '.kaaab', '...aab'],
    ],
    gunner: [
      ['....ww', '...wcc', '.aaaaa', 'aabaab', '.aaaaa', '...a.k', '....kk', '.....k'],
      ['....ww', '...wcc', '.aaaaa', 'abaaba', '.aaaaa', '...a.k', '....kk', '.....k'],
    ],
    elite: [
      ['.....a', '....ab', '...abb', '..abbw', '.abbww', '..abbw', '...abb', '....ab', '.....a'],
      ['.....a', '....aw', '...awb', '..awbb', '.awbbw', '..awbb', '...awb', '....aw', '.....a'],
    ],
    diver: [
      ['a.....', 'aa....', '.aaa..', '.aaaaa', '..aawk', '...aaa', '....aa', '.....a'],
      ['......', 'a.....', 'aaa...', '.aaaaa', '..aawk', '...aaa', '....aa', '.....a'],
    ],
    // Spezialeinheiten
    splitter: [
      ['...aaa', '..abbb', '.abbww', 'abbbww', 'abbbbk', 'abbbww', '.abbww', '..aaaa'],
      ['..aaaa', '.abbbb', '.abbww', 'abbbww', 'abbbbk', 'abbbww', '.abbww', '...aaa'],
    ],
    splitling: [
      ['..aa', '.abb', 'abbw', 'abbb', '.abb', '..a.'],
      ['...a', '.abb', 'abbw', 'abbb', '.abb', '.a..'],
    ],
    cloaker: [
      ['.....a', '....aa', '...aab', '..aabb', '.aabcc', 'aaabbb', 'a..abb', '....a.'],
      ['.....a', '....aa', '...aab', '..aabb', '.aabww', 'aaabbb', 'a..abb', '....a.'],
    ],
    shieldbearer: [
      ['...aaa', '..abbb', '.abbcc', 'abbcww', 'abbcww', '.abbcc', '..abbb', '.a.a..'],
      ['...aaa', '..abbb', '.abbww', 'abbwcc', 'abbwcc', '.abbww', '..abbb', '..a.a.'],
    ],
    bomber: [
      ['.....a', '....ab', 'a..abb', 'aaabbb', 'aaabbk', '.aa.kr', '.....r'],
      ['.....a', '....ab', 'a..abb', 'aaabbb', 'aaabbk', '.aa.ky', '......'],
    ],
    phaser: [
      ['...cc.', '..c..a', '.c.aab', 'c.abwk', 'c.abwk', '.c.aab', '..c..a', '...cc.'],
      ['....c.', '.c...a', 'c..aab', '..abwk', 'c.abwk', '...aab', '.c...a', '....c.'],
    ],
  };

  const ENEMY_PAL = {
    drone: { a: '#5cff6e', w: '#ffffff', k: '#10301a' },
    brute: { a: '#ff9a3c', b: '#ffe08a', k: '#c0602a' },
    gunner: { a: '#ff5ce1', w: '#e8e8ff', c: '#5ee7ff', b: '#ffff66', k: '#b04aa0' },
    elite: { a: '#5ee7ff', b: '#2a7fd6', w: '#ffffff' },
    diver: { a: '#ff4d5e', w: '#ffd23f', k: '#2a0a10' },
    splitter: { a: '#3cffb0', b: '#1a9a6a', w: '#d0fff0', k: '#ffffff' },
    splitling: { a: '#3cffb0', b: '#1a9a6a', w: '#d0fff0' },
    cloaker: { a: '#9a6aff', b: '#4a2a8a', c: '#5ee7ff', w: '#ffffff' },
    shieldbearer: { a: '#5ee7ff', b: '#2a6a9a', c: '#b8f5ff', w: '#ffffff' },
    bomber: { a: '#ff9a3c', b: '#a84a1a', k: '#3a1a0a', r: '#ff4d5e', y: '#ffd23f' },
    phaser: { a: '#b78cff', b: '#5a3a9a', c: '#ff5ce1', w: '#ffffff', k: '#1a0a2a' },
  };

  // ---------- Kurier (Bonus-Schiff, 17 Pixel breit) ----------
  const COURIER_ROWS = [
    ['......ww', '....wwcc', '..aaaaaa', 'aabaabaa', '.aaaaaaa', '...e....', '...e....'],
    ['......ww', '....wwcc', '..aaaaaa', 'abaabaab', '.aaaaaaa', '...e....', '........'],
  ];

  // ---------- Bosse (31 Pixel breit) ----------
  const WAECHTER = [
    '..........aaaaaa', '.......aaaabbbbb', '.....aaabbbbbbbb', '....aabbbbbbbbbb',
    '...aabbbbbwwwwww', '..aabbbbbwwwwwww', '.aabbbbbwwwwkkkk', 'aaabbbbbwwwkkkrr',
    'aaabbbbbwwwkkkrr', '.aabbbbbwwwwkkkk', '..aabbbbbwwwwwww', '...aabbbbbwwwwww',
    '....aabbbbbbbbbb', '.....aaaaaaaaaaa', '......a..a..a..a', '.....a..a..a..a.',
  ];
  const KRAKE = [
    '...........aaaaa', '.........aaaaaaa', '........aabbbbbb', '.......aabbbbbbb',
    '.......abbwwbbbb', '.......abwwkkbbb', '.......abbwwbbbb', '.......aabbbbbbb',
    '......aaaabbbbbb', '....aaaaaaaaaaaa', '...aa.aa.aa.aa.a', '..aa..aa..a..aa.',
    '..a..aa..aa..a..', '.aa..a...a...a..', '.a...aa..aa..aa.', 'aa....a...a...a.',
  ];
  const KERKER = [
    '........aaaaaaaa', '......aabbbbbbbb', '....aabbbbbbbbbb', '..aabbbkkkkkkkkk',
    '.abbbbbk..k.....', 'abbbbbbk..k...yy', 'abbwwbbk..k..ttt', 'abbwwbbk..k...t.',
    'abbbbbbk..k.....', '.abbbbbkkkkkkkkk', '..aabbbbbbbbbbbb', '...aaaabbbbbbbbb',
    '.....aaaaaaaaaaa', '......e...e...e.',
  ];
  const FESTUNG = [
    '..b.........b...', '..b.........b..a', '.bbb.......bbbaa', 'aaaaaaaaaaaaaaaa',
    'abbbbbbbbbbbbbbb', 'abwwbwwbwwbbbbbb', 'abbbbbbbbbbbkkkk', 'aaaaaabbbbbbkrrr',
    '...aaaabbbbbkkkk', '.....aaaabbbbbbb', '.......aaaaaaaaa', '........e..e..e.',
    '........y..y..y.',
  ];
  const SCHLUND = [
    '..........aaaaaa', '.......aaabbbbbb', '.....aabbbkkkkkk', '....abbkkkkkkkkk',
    '...abkkkrrkkkkkk', '..abkkkrwrkkkkkk', '..abkkkkrkkkkkkk', '.abkkkkkkkkkkkkk',
    '.abkkwkwkwkwkwkw', 'abkkkk..........', 'abkkkk..........', '.abkkwkwkwkwkwkw',
    '.abbkkkkkkkkkkkk', '..abbbkkkkkkkkkk', '...aabbbbbbkkkkk', '.....aaaabbbbbbb',
    '........aaaaaaaa',
  ];
  const swap = (rows, map) => rows.map((r) => r.replace(/./g, (c) => map[c] || c));
  const BOSS_ROWS = [
    [WAECHTER, swap(WAECHTER, { r: 'y' })],
    [KRAKE, swap(KRAKE, { k: 'r' })],
    [KERKER, swap(KERKER, { w: 'r', e: 'g' })],
    [FESTUNG, swap(FESTUNG, { w: 'b', e: 'y', y: 'e' })],
    [SCHLUND, swap(SCHLUND, { r: 'p' })],
  ];
  // Die Mund-Öffnung des Schlunds wechselt zwischen offen und geschlossen
  BOSS_ROWS[4][1][9] = 'abkkkkkkkkkkkkkk';

  // Farbschemata der Bosse: Variante 0 in der Kampagne, 1 und 2 im Tiefraum.
  const BOSS_PALS = [
    [
      { a: '#7a3cff', b: '#b78cff', w: '#ffffff', k: '#1a0a33', r: '#ff4d5e', y: '#ffd23f' },
      { a: '#ff3c6e', b: '#ff8cab', w: '#ffffff', k: '#2a0a10', r: '#ffd23f', y: '#ffffff' },
      { a: '#3cff9a', b: '#9affc8', w: '#ffffff', k: '#0a2a1a', r: '#ff4d5e', y: '#ffd23f' },
    ],
    [
      { a: '#ff5ce1', b: '#ffa6f0', w: '#ffffff', k: '#ff1a1a', r: '#ffd23f' },
      { a: '#5ee7ff', b: '#b8f5ff', w: '#ffffff', k: '#ff1a1a', r: '#ffd23f' },
      { a: '#ffd23f', b: '#fff0a6', w: '#ffffff', k: '#ff1a1a', r: '#5ee7ff' },
    ],
    [
      { a: '#4a7a9a', b: '#a0c8e0', k: '#20364e', w: '#5ee7ff', r: '#ff4d5e', y: '#ffd8a8', t: '#ffd23f', e: '#5ee7ff', g: '#ffffff' },
      { a: '#7a4a9a', b: '#c8a0e0', k: '#36204e', w: '#ff5ce1', r: '#ffd23f', y: '#ffd8a8', t: '#ffd23f', e: '#ff5ce1', g: '#ffffff' },
      { a: '#9a7a4a', b: '#e0c8a0', k: '#4e3620', w: '#4cff7a', r: '#ff4d5e', y: '#ffd8a8', t: '#ffd23f', e: '#4cff7a', g: '#ffffff' },
    ],
    [
      { a: '#8a94b8', b: '#c8d0ee', w: '#5ee7ff', k: '#30364e', r: '#ff4d5e', e: '#ff9a3c', y: '#ffd23f' },
      { a: '#b8885a', b: '#eec8a0', w: '#ff4d5e', k: '#4e3020', r: '#5ee7ff', e: '#ff9a3c', y: '#ffd23f' },
      { a: '#5a8ab8', b: '#a0c8ee', w: '#ffd23f', k: '#203a4e', r: '#ff5ce1', e: '#ff9a3c', y: '#ffffff' },
    ],
    [
      { a: '#b78cff', b: '#5a3a9a', k: '#0e0618', w: '#e8e8ff', r: '#ff4d5e', p: '#ff5ce1' },
      { a: '#ff4d5e', b: '#9a2a3a', k: '#180608', w: '#ffd23f', r: '#5ee7ff', p: '#ffffff' },
      { a: '#4cff7a', b: '#2a8a4a', k: '#06180c', w: '#e8e8ff', r: '#ff5ce1', p: '#ffd23f' },
    ],
  ];

  // ---------- Basis-Gebäude (werden doppelt groß gezeichnet) ----------
  const BUILDING_ROWS = {
    hangar: [
      '........aaaa', '.....aaabbbb', '...aabbbbbbb', '..abbbbbbbbb', '.abbbbbbbbbb', '.abbbkkkkkkk',
      'abbbbkdkdkdk', 'abbbbkkkkkkk', 'abbbbkdkdkdk', 'abbbbkkkkkkk', 'abbbbkdkdkdk', 'aaaaaaaaaaaa',
    ],
    mine: [
      '.......y', '.......a', '......aa', '......a.', '.....a.a', '.....aa.', '....a..a', '....aaa.',
      '...a...a', '...aaaa.', '..a....a', '..bbbbbb', '.bbkkbbb', '.bbkkbcb', 'bbbbbbbb',
    ],
    lab: [
      '.........y', '.........a', '.........a', '......cccc', '....cccwcc', '...ccwcccc', '..cccccccc',
      '.ccccccccc', '.aaaaaaaaa', 'abbbkbbbbk', 'abbbbbbbbb', 'aaaaaaaaaa',
    ],
    trader: [
      '.........y', '.........a', '........rw', '.......rwr', '......rwrw', '.....rwrwr', '....rwrwrw',
      '...rwrwrwr', '..rwrwrwrw', '.aaaaaaaaa', '.ab..b....', '.ab.cb.d..', '.abccbdd..', 'aaaaaaaaaa',
    ],
    shieldtower: [
      '....ccc', '...cwww', '...cwcc', '....ccc', '.....aa', '.....ab', '.....ab', '....aab', '....abb',
      '...aabb', '...abbb', '..aabbb', '.aaabbb', 'aaaaaaa',
    ],
  };
  const BUILDING_PALS = {
    hangar: { a: '#8a94b8', b: '#c8d0ee', k: '#30364e', d: '#ffd23f' },
    mine: { a: '#c8a070', b: '#8a6a4a', k: '#2a1a0a', c: '#ffd23f', y: '#ff4d5e' },
    lab: { a: '#8a94b8', b: '#c8d0ee', k: '#5ee7ff', c: '#3a8aa8', w: '#e0ffff', y: '#4cff7a' },
    trader: { a: '#8a6a4a', b: '#c8a070', r: '#ff4d5e', w: '#ffe8b8', c: '#ffd23f', d: '#4cff7a', y: '#ffd23f' },
    shieldtower: { a: '#8a94b8', b: '#5a6488', c: '#5ee7ff', w: '#e0ffff' },
  };

  // ---------- Händler Vex (Porträt) und sein Schiff ----------
  const TRADER_ROWS = [
    '....aaaa', '...abbbb', '..abbbbb', '.abwwbbb', '.abwkbbb', 'eabbbbbb', 'eabbbbbb', '.abbbccc',
    '..abbbbb', '...aaaaa', '..dddddd', '.ddydddd', 'dddddddd',
  ];
  const TRADER_PAL = { a: '#2a6a3a', b: '#8acc5a', w: '#ffffff', k: '#1a0a2a', e: '#5a9a3a', c: '#3a1a1a', d: '#7a3cff', y: '#ffd23f' };
  const POD_ROWS = ['...aa', '..abb', '.abbw', 'abbbb', 'a.e..'];
  const POD_PAL = { a: '#a8783a', b: '#ffd23f', w: '#5ee7ff', e: '#ff9a3c' };

  // ---------- Modul-Drohnen ----------
  const DRONE_ROWS = {
    collector: ['..a', '.ab', 'aby', '.a.'],
    repair: ['..a', '.ab', 'abr', '.a.'],
    orbiter: ['.a', 'ab'],
  };
  const DRONE_PALS = {
    collector: { a: '#ffd23f', b: '#a8783a', y: '#ffffff' },
    repair: { a: '#4cff7a', b: '#1a7a3a', r: '#ffffff' },
    orbiter: { a: '#5ee7ff', b: '#ffffff' },
  };

  const COIN_ROWS = [
    ['.yy', 'yyw', 'yyw', 'yyw', '.yy'],
    ['..y', '.yw', '.yw', '.yw', '..y'],
  ];

  const cache = {};

  function ship(id, colors) {
    const key = 'ship:' + id;
    if (!cache[key]) cache[key] = build(SHIP_ROWS[id], colors);
    return cache[key];
  }

  function enemy(type, frame) {
    const key = 'enemy:' + type;
    if (!cache[key]) cache[key] = ENEMY_ROWS[type].map((r) => build(r, ENEMY_PAL[type]));
    return cache[key][frame % 2];
  }

  function courier(frame) {
    if (!cache.courier) {
      const pal = { a: '#ffd23f', b: '#ff4d5e', w: '#ffffff', c: '#5ee7ff', e: '#ff9a3c' };
      cache.courier = COURIER_ROWS.map((r) => build(r, pal));
    }
    return cache.courier[frame % 2];
  }

  function boss(kind, variant, frame) {
    const key = 'boss:' + kind + ':' + variant;
    if (!cache[key]) cache[key] = BOSS_ROWS[kind].map((r) => build(r, BOSS_PALS[kind][variant]));
    return cache[key][frame % 2];
  }

  function coin(frame, gem) {
    const key = gem ? 'gem' : 'coin';
    if (!cache[key]) {
      const pal = gem ? { y: '#5ee7ff', w: '#ffffff' } : { y: '#ffd23f', w: '#fff6c8' };
      cache[key] = COIN_ROWS.map((r) => build(r, pal));
    }
    return cache[key][frame % 2];
  }

  function building(id) {
    const key = 'bld:' + id;
    if (!cache[key]) cache[key] = build(BUILDING_ROWS[id], BUILDING_PALS[id]);
    return cache[key];
  }

  function trader() {
    if (!cache.trader) cache.trader = build(TRADER_ROWS, TRADER_PAL);
    return cache.trader;
  }

  function pod() {
    if (!cache.pod) cache.pod = build(POD_ROWS, POD_PAL);
    return cache.pod;
  }

  function drone(id) {
    const key = 'drone:' + id;
    if (!cache[key]) cache[key] = build(DRONE_ROWS[id], DRONE_PALS[id]);
    return cache[key];
  }

  return { ship, enemy, courier, boss, coin, building, trader, pod, drone, ENEMY_PAL };
})();

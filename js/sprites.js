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
  };

  const ENEMY_PAL = {
    drone: { a: '#5cff6e', w: '#ffffff', k: '#10301a' },
    brute: { a: '#ff9a3c', b: '#ffe08a', k: '#c0602a' },
    gunner: { a: '#ff5ce1', w: '#e8e8ff', c: '#5ee7ff', b: '#ffff66', k: '#b04aa0' },
    elite: { a: '#5ee7ff', b: '#2a7fd6', w: '#ffffff' },
    diver: { a: '#ff4d5e', w: '#ffd23f', k: '#2a0a10' },
  };

  // ---------- Kurier (Bonus-Schiff, 17 Pixel breit) ----------
  const COURIER_ROWS = [
    ['......ww', '....wwcc', '..aaaaaa', 'aabaabaa', '.aaaaaaa', '...e....', '...e....'],
    ['......ww', '....wwcc', '..aaaaaa', 'abaabaab', '.aaaaaaa', '...e....', '........'],
  ];

  // ---------- Bosse (31 Pixel breit) ----------
  const BOSS_ROWS = [
    // 0: Wächter – ein riesiges Auge
    [
      [
        '..........aaaaaa', '.......aaaabbbbb', '.....aaabbbbbbbb', '....aabbbbbbbbbb',
        '...aabbbbbwwwwww', '..aabbbbbwwwwwww', '.aabbbbbwwwwkkkk', 'aaabbbbbwwwkkkrr',
        'aaabbbbbwwwkkkrr', '.aabbbbbwwwwkkkk', '..aabbbbbwwwwwww', '...aabbbbbwwwwww',
        '....aabbbbbbbbbb', '.....aaaaaaaaaaa', '......a..a..a..a', '.....a..a..a..a.',
      ],
      [
        '..........aaaaaa', '.......aaaabbbbb', '.....aaabbbbbbbb', '....aabbbbbbbbbb',
        '...aabbbbbwwwwww', '..aabbbbbwwwwwww', '.aabbbbbwwwwkkkk', 'aaabbbbbwwwkkkyy',
        'aaabbbbbwwwkkkyy', '.aabbbbbwwwwkkkk', '..aabbbbbwwwwwww', '...aabbbbbwwwwww',
        '....aabbbbbbbbbb', '.....aaaaaaaaaaa', '.....a..a..a..a.', '......a..a..a..a',
      ],
    ],
    // 1: Krake – Tentakel-Maschine
    [
      [
        '...........aaaaa', '.........aaaaaaa', '........aabbbbbb', '.......aabbbbbbb',
        '.......abbwwbbbb', '.......abwwkkbbb', '.......abbwwbbbb', '.......aabbbbbbb',
        '......aaaabbbbbb', '....aaaaaaaaaaaa', '...aa.aa.aa.aa.a', '..aa..aa..a..aa.',
        '..a..aa..aa..a..', '.aa..a...a...a..', '.a...aa..aa..aa.', 'aa....a...a...a.',
      ],
      [
        '...........aaaaa', '.........aaaaaaa', '........aabbbbbb', '.......aabbbbbbb',
        '.......abbwwbbbb', '.......abwwkkbbb', '.......abbwwbbbb', '.......aabbbbbbb',
        '......aaaabbbbbb', '....aaaaaaaaaaaa', '....aa.aa.aa.aa.', '...aa..aa..a..a.',
        '...a..aa..aa..a.', '..aa...a...a..a.', '..a...aa..aa..a.', '.aa....a...a..a.',
      ],
    ],
    // 2: Festung – schweres Schlachtschiff
    [
      [
        '..b.........b...', '..b.........b..a', '.bbb.......bbbaa', 'aaaaaaaaaaaaaaaa',
        'abbbbbbbbbbbbbbb', 'abwwbwwbwwbbbbbb', 'abbbbbbbbbbbkkkk', 'aaaaaabbbbbbkrrr',
        '...aaaabbbbbkkkk', '.....aaaabbbbbbb', '.......aaaaaaaaa', '........e..e..e.',
        '........y..y..y.',
      ],
      [
        '..b.........b...', '..b.........b..a', '.bbb.......bbbaa', 'aaaaaaaaaaaaaaaa',
        'abbbbbbbbbbbbbbb', 'abbwbbwbbwbbbbbb', 'abbbbbbbbbbbkkkk', 'aaaaaabbbbbbkyyy',
        '...aaaabbbbbkkkk', '.....aaaabbbbbbb', '.......aaaaaaaaa', '........y..y..y.',
        '........e..e..e.',
      ],
    ],
  ];

  // Farbschemata der Bosse: wechseln mit jedem Durchgang durch die drei Bosse.
  const BOSS_PALS = [
    [
      { a: '#7a3cff', b: '#b78cff', w: '#ffffff', k: '#1a0a33', r: '#ff4d5e', y: '#ffd23f' },
      { a: '#ff3c6e', b: '#ff8cab', w: '#ffffff', k: '#2a0a10', r: '#ffd23f', y: '#ffffff' },
      { a: '#3cff9a', b: '#9affc8', w: '#ffffff', k: '#0a2a1a', r: '#ff4d5e', y: '#ffd23f' },
    ],
    [
      { a: '#ff5ce1', b: '#ffa6f0', w: '#ffffff', k: '#ff1a1a' },
      { a: '#5ee7ff', b: '#b8f5ff', w: '#ffffff', k: '#ff1a1a' },
      { a: '#ffd23f', b: '#fff0a6', w: '#ffffff', k: '#ff1a1a' },
    ],
    [
      { a: '#8a94b8', b: '#c8d0ee', w: '#5ee7ff', k: '#30364e', r: '#ff4d5e', e: '#ff9a3c', y: '#ffd23f' },
      { a: '#b8885a', b: '#eec8a0', w: '#ff4d5e', k: '#4e3020', r: '#5ee7ff', e: '#ff9a3c', y: '#ffd23f' },
      { a: '#5a8ab8', b: '#a0c8ee', w: '#ffd23f', k: '#203a4e', r: '#ff5ce1', e: '#ff9a3c', y: '#ffffff' },
    ],
  ];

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

  return { ship, enemy, courier, boss, coin, ENEMY_PAL };
})();

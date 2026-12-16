'use strict';
// Menüs und Bildschirme: Hauptmenü, Sternenkarte, Basis mit Hangar, Labor und
// Handelsposten, Optionen, Anleitung, Pause, Ergebnis und Sektor-Abschluss.
const MENU_STATES = ['menu', 'map', 'base', 'hangar', 'lab', 'trader', 'options', 'help'];

const App = {
  state: 'menu',
  run: null,
  summary: null,
  time: 0,
  confirmReset: false,
  bought: null, // { id, t } – kurzer Kauf-Effekt
  updateReady: false, // eine neue Version liegt im Offline-Speicher bereit
  mapSel: 0,
  baseSel: 0,
  hangarTab: 0,
  lastSector: 1,
  applyUpdate() {
    location.reload();
  },

  go(state) {
    this.state = state;
    this.confirmReset = false;
    UI.reset();
    if (state === 'map') {
      this.mapSel = Math.min(progress(), SECTORS.length);
      UI.focus = this.mapSel;
    }
    if (state === 'base') UI.focus = this.baseSel;
    if (state === 'play' && this.run) Audio8.playMusic(this.run.boss && !this.run.boss.dying ? 'boss' : 'game');
    else Audio8.stopMusic();
    if (MENU_STATES.includes(state)) Backdrop.set('menu');
  },

  startRun(sector) {
    this.lastSector = sector;
    this.run = new Run(sector);
    this.go('play');
  },
};

function baseUnlocked() {
  return progress() >= 1;
}

function header(ctx, title) {
  Font.draw(ctx, title, 12, 9, COL.accent, { scale: 2, shadow: COL.shadow });
  Font.draw(ctx, Save.data.credits + ' ¤', W - 12, 13, COL.accent, { align: 'right', shadow: COL.shadow });
  ctx.fillStyle = COL.faint;
  ctx.fillRect(12, 27, W - 24, 1);
}

function backPressed() {
  return Input.wasPressed('Escape', 'Backspace');
}

// Untere Leiste mit "Zurück" und "Einsatz"
function bottomButtons(ctx, back = 'menu') {
  if (UI.button(ctx, 'ZURÜCK', 12, H - 26, 110, 17)) App.go(back);
  if (UI.button(ctx, 'EINSATZ →', W - 122, H - 26, 110, 17, { color: COL.good })) App.go('map');
}

// Farbe abdunkeln (für Planeten-Schattierung)
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

// Pixel-Planet mit Licht von oben links
function planet(ctx, cx, cy, r, color) {
  const dark = shade(color, 0.45);
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r + r * 0.6) continue;
      const lit = (x + r * 0.3) * (x + r * 0.3) + (y + r * 0.3) * (y + r * 0.3) <= r * r * 0.8;
      ctx.fillStyle = lit ? color : dark;
      ctx.fillRect(cx + x, cy + y, 1, 1);
    }
  }
}

function corners(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  for (const [cx, cy, dx, dy] of [
    [x, y, 1, 1],
    [x + w - 1, y, -1, 1],
    [x, y + h - 1, 1, -1],
    [x + w - 1, y + h - 1, -1, -1],
  ]) {
    ctx.fillRect(Math.min(cx, cx + dx * 3), cy, 4, 1);
    ctx.fillRect(cx, Math.min(cy, cy + dy * 3), 1, 4);
  }
}

function statBars(ctx, ship, x, y, w) {
  const volley = { single: 1, twin: 2, spread: 3, lance: 2, homing: 2.2, nova: 5 }[ship.pattern];
  const power = (volley * ship.dmg * (1 + ship.pierce * 0.5)) / ship.delay;
  const bars = [
    ['LEBEN', ship.lives / 5, String(ship.lives)],
    ['TEMPO', ship.speed / 130, String(ship.speed)],
    ['FEUERKRAFT', power / 15, power.toFixed(1)],
  ];
  bars.forEach(([label, v, txt], i) => {
    const yy = y + i * 15;
    Font.draw(ctx, label, x, yy, COL.dim);
    ctx.fillStyle = COL.faint;
    ctx.fillRect(x, yy + 9, w, 3);
    ctx.fillStyle = COL.cyan;
    ctx.fillRect(x, yy + 9, Math.round(w * Math.min(1, v)), 3);
    Font.draw(ctx, txt, x + w, yy, COL.ui, { align: 'right' });
  });
}

function wrapLines(ctx, text, x, y, chars, color, lh = 9) {
  const lines = Font.wrap(text, chars);
  lines.forEach((l, i) => Font.draw(ctx, l, x, y + i * lh, color));
  return lines.length;
}

const Screens = {
  // ------------------------------------------------------------ Hauptmenü
  menu(ctx) {
    const t = App.time;
    Font.draw(ctx, 'STERNENWACHT', W / 2, 18, COL.accent, { align: 'center', scale: 3, shadow: '#7a3cff' });
    Font.draw(ctx, 'SICHERE DIE FÜNF GRENZSEKTOREN', W / 2, 46, COL.dim, { align: 'center' });

    // Gegner-Parade mit den Spezialeinheiten
    const types = ['drone', 'splitter', 'cloaker', 'shieldbearer', 'bomber', 'phaser'];
    types.forEach((type, i) => {
      const spr = Sprites.enemy(type, Math.floor(t * 2 + i) % 2);
      const x = W / 2 - 120 + i * 44;
      const y = 60 + Math.round(Math.sin(t * 2 + i) * 2);
      ctx.drawImage(spr.img, x, y, spr.w * 2, spr.h * 2);
    });

    UI.begin();
    const bx = W / 2 - 80;
    const unlocked = baseUnlocked();
    const items = [
      ['EINSATZ', () => App.go('map'), { color: COL.good }],
      [unlocked ? 'BASIS' : 'BASIS  (AB SEKTOR 1)', () => App.go('base'), { disabled: !unlocked }],
      ['OPTIONEN', () => App.go('options'), {}],
      ['ANLEITUNG', () => App.go('help'), {}],
    ];
    items.forEach(([label, fn, opts], i) => {
      if (UI.button(ctx, label, bx, 88 + i * 20, 160, 17, opts)) fn();
    });
    if (App.updateReady && UI.button(ctx, 'UPDATE BEREIT - NEU STARTEN', W / 2 - 95, H - 25, 190, 17, { color: COL.good })) {
      App.applyUpdate();
    }
    UI.end();

    const d = Save.data;
    const prog = progress();
    Font.draw(ctx, 'KONTO: ' + d.credits + ' ¤', W / 2, 176, COL.accent, { align: 'center' });
    let line = 'SEKTOREN GESICHERT: ' + prog + '/5';
    if (prog >= 5) line += '   TIEFRAUM: WELLE ' + d.best.wave;
    Font.draw(ctx, line, W / 2, 187, COL.ui, { align: 'center' });
    const stock = mineStock();
    if (stock > 0) Font.draw(ctx, 'ERZMINE: ' + stock + ' ¤ ZUM EINSAMMELN', W / 2, 198, COL.good, { align: 'center' });

    const ship = SHIP_BY_ID[d.ship] || SHIPS[0];
    const spr = Sprites.ship(ship.id, ship.colors);
    const sy = 214 + Math.round(Math.sin(t * 3) * 2);
    ctx.drawImage(spr.img, W / 2 - spr.w, sy, spr.w * 2, spr.h * 2);
    Font.draw(ctx, ship.name, W / 2, sy + spr.h * 2 + 4, COL.dim, { align: 'center' });
    if (!App.updateReady) {
      const hint = Input.pointer.type === 'mouse' ? '↑↓ WÄHLEN   ENTER/LEERTASTE OK' : 'TIPPEN ZUM AUSWÄHLEN';
      Font.draw(ctx, hint, W / 2, H - 10, COL.faint, { align: 'center' });
    }
    Font.draw(ctx, 'V' + GAME_VERSION, W - 4, H - 10, COL.faint, { align: 'right' });
  },

  // ------------------------------------------------------------ Sternenkarte
  map(ctx) {
    header(ctx, 'STERNENKARTE');
    if (backPressed()) return App.go('menu');
    const prog = progress();
    const pos = (i) => ({ x: 42 + i * 60, y: i % 2 ? 90 : 60 });
    // Route
    for (let i = 0; i < 5; i++) {
      const a = pos(i);
      const b = pos(i + 1);
      ctx.fillStyle = i < prog ? '#4c9a6a' : COL.faint;
      for (let k = 2; k < 18; k += 2) {
        const f = k / 20;
        ctx.fillRect(Math.round(a.x + (b.x - a.x) * f), Math.round(a.y + (b.y - a.y) * f), 2, 1);
      }
    }
    UI.begin();
    const prevSel = App.mapSel;
    for (let i = 0; i <= SECTORS.length; i++) {
      const { x, y } = pos(i);
      const unlocked = i <= prog;
      const secured = i < prog && i < SECTORS.length;
      const hit = UI.button(ctx, '', x - 16, y - 15, 32, 36, {
        bare: true,
        silent: true,
        disabled: !unlocked,
        draw: (c, bx, by, bw, bh, focused) => drawMapNode(c, i, x, y, unlocked, secured, focused || App.mapSel === i),
      });
      if (hit) {
        if (!Input.pointer.clicked || prevSel === i) {
          Audio8.play('select');
          return App.startRun(i + 1);
        }
        App.mapSel = i;
        UI.focus = i;
        Audio8.play('move');
      }
    }
    if (UI.focus <= SECTORS.length) App.mapSel = UI.focus;
    if (UI.button(ctx, 'ZURÜCK', 12, H - 26, 110, 17)) App.go('menu');
    const sel = App.mapSel;
    const can = sel <= prog;
    if (UI.button(ctx, 'STARTEN →', W - 122, H - 26, 110, 17, { color: COL.good, disabled: !can })) return App.startRun(sel + 1);
    UI.end();

    // Infotafel
    const px = 12;
    const pw = W - 24;
    UI.panel(ctx, px, 116, pw, 140);
    if (sel < SECTORS.length) {
      const s = SECTORS[sel];
      Font.draw(ctx, 'SEKTOR ' + s.id + ': ' + s.name, px + 10, 122, s.color);
      const status = sel < prog ? ['GESICHERT ★', COL.good] : can ? ['NEU', COL.accent] : ['GESPERRT', COL.bad];
      Font.draw(ctx, status[0], px + pw - 10, 122, status[1], { align: 'right' });
      wrapLines(ctx, s.desc, px + 10, 134, 44, COL.dim);
      Font.draw(ctx, 'BOSS:', px + 10, 156, COL.dim);
      Font.draw(ctx, BOSS_NAMES[s.boss], px + 46, 156, COL.bad);
      Font.draw(ctx, 'SPEZIAL:', px + 10, 167, COL.dim);
      Font.draw(ctx, ENEMY_TYPES[s.special].name, px + 64, 167, COL.cyan);
      const bs = Sprites.boss(s.boss, 0, Math.floor(App.time * 3) % 2);
      ctx.drawImage(bs.img, px + pw - 14 - bs.w, 136);
      const es = Sprites.enemy(s.special, Math.floor(App.time * 2.5) % 2);
      ctx.drawImage(es.img, px + pw - 14 - bs.w - es.w - 12, 160);
      ctx.fillStyle = COL.faint;
      ctx.fillRect(px + 8, 179, pw - 16, 1);
      if (sel < prog) {
        Font.draw(ctx, 'ERNEUT FLIEGEN: +' + 40 * s.id + ' ¤ SEKTORBONUS', px + 10, 185, COL.ui);
        Font.draw(ctx, 'GUT, UM CREDITS FÜR DEINE BASIS ZU SAMMELN.', px + 10, 196, COL.dim);
      } else if (can) {
        Font.draw(ctx, 'BELOHNUNG BEIM SICHERN:', px + 10, 185, COL.accent);
        Font.draw(ctx, '+' + 150 * s.id + ' ¤', px + pw - 10, 185, COL.accent, { align: 'right' });
        s.rewards.forEach((r, k) => Font.draw(ctx, '■ ' + r, px + 14, 197 + k * 10, COL.ui));
      } else {
        Font.draw(ctx, 'SICHERE ZUERST SEKTOR ' + sel + '.', px + 10, 185, COL.bad);
      }
    } else {
      Font.draw(ctx, 'TIEFRAUM', px + 10, 122, '#b78cff');
      Font.draw(ctx, can ? 'ENDLOS' : 'GESPERRT', px + pw - 10, 122, can ? COL.accent : COL.bad, { align: 'right' });
      wrapLines(ctx, 'ENDLOSE WELLEN JENSEITS DER LEERE. ALLE BOSSE UND SPEZIALEINHEITEN KEHREN IMMER STÄRKER ZURÜCK.', px + 10, 134, 58, COL.dim);
      ctx.fillStyle = COL.faint;
      ctx.fillRect(px + 8, 179, pw - 16, 1);
      if (can) {
        Font.draw(ctx, 'DEIN REKORD: WELLE ' + Save.data.best.wave, px + 10, 185, COL.ui);
        Font.draw(ctx, 'ALLE 5 WELLEN EIN BOSS. JE LÄNGER, DESTO MEHR CREDITS.', px + 10, 196, COL.dim);
      } else {
        Font.draw(ctx, 'SICHERE ZUERST ALLE FÜNF SEKTOREN.', px + 10, 185, COL.bad);
      }
    }
    if (Input.pointer.type !== 'mouse') Font.draw(ctx, 'ZWEIMAL TIPPEN = START', W / 2, H - 21, COL.faint, { align: 'center' });
  },

  // ------------------------------------------------------------ Basis
  base(ctx) {
    header(ctx, 'BASIS KEPLER-4B');
    if (backPressed()) return App.go('menu');
    const d = Save.data;
    const prog = progress();
    drawBaseScene(ctx);

    UI.begin();
    const prevSel = App.baseSel;
    const xs = [46, 118, 192, 266, 338];
    BUILDINGS.forEach((B, i) => {
      const lvl = buildingLevel(B.id);
      const hit = UI.button(ctx, '', xs[i] - 34, 100, 68, 72, {
        bare: true,
        silent: true,
        draw: (c, bx, by, bw, bh, focused) => drawPlot(c, B, xs[i], lvl, prog, focused || App.baseSel === i),
      });
      if (hit) {
        if (!Input.pointer.clicked || prevSel === i) {
          if (!primaryAction(B, true)) Audio8.play('move');
        } else {
          Audio8.play('move');
        }
        App.baseSel = i;
        UI.focus = i;
      }
    });
    if (UI.focus < BUILDINGS.length) App.baseSel = UI.focus;
    const B = BUILDINGS[App.baseSel];
    const lvl = buildingLevel(B.id);

    // Aktionen für das gewählte Gebäude
    const y = H - 26;
    if (UI.button(ctx, 'ZURÜCK', 12, y, 70, 17)) return App.go('menu');
    const pa = primaryLabel(B, lvl);
    if (UI.button(ctx, pa.label, 88, y, 100, 17, { disabled: pa.disabled, color: pa.color })) primaryAction(B, false);
    const up = upgradeInfo(B, lvl, prog);
    if (UI.button(ctx, up.label, 194, y, 108, 17, { disabled: !up.ok, color: COL.accent })) {
      d.credits -= up.cost;
      if (B.id === 'mine') {
        if (lvl > 0) d.credits += mineStock();
        d.mineT = Date.now();
      }
      d.buildings[B.id] = lvl + 1;
      Save.save();
      App.bought = { id: B.id, t: App.time };
      Audio8.play('build');
    }
    if (UI.button(ctx, 'EINSATZ', W - 76, y, 64, 17, { color: COL.good })) return App.go('map');
    UI.end();

    // Infotafel
    const px = 12;
    const pw = W - 24;
    UI.panel(ctx, px, 178, pw, 80);
    Font.draw(ctx, B.name, px + 10, 184, COL.accent);
    Font.draw(ctx, lvl ? 'STUFE ' + lvl + '/3' : 'NICHT GEBAUT', px + pw - 10, 184, lvl ? COL.ui : COL.dim, { align: 'right' });
    Font.draw(ctx, B.desc, px + 10, 196, COL.dim);
    Font.draw(ctx, 'JETZT:', px + 10, 208, COL.dim);
    Font.draw(ctx, lvl ? B.effects[lvl - 1] : '-', px + 64, 208, COL.ui);
    if (lvl < 3) {
      Font.draw(ctx, 'STUFE ' + (lvl + 1) + ':', px + 10, 220, COL.dim);
      Font.draw(ctx, B.effects[lvl], px + 64, 220, COL.good);
      Font.draw(ctx, up.note, px + 10, 232, up.noteColor);
    } else {
      Font.draw(ctx, 'VOLL AUSGEBAUT!', px + 10, 220, COL.good);
    }
    if (B.id === 'mine' && lvl > 0) {
      Font.draw(ctx, 'LAGER: ' + mineStock() + '/' + MINE_CAP[lvl] + ' ¤   (+' + MINE_RATE[lvl] + ' ¤ PRO STUNDE)', px + 10, 244, COL.accent);
    } else if (lvl > 0 && pa.open) {
      Font.draw(ctx, Input.pointer.type === 'mouse' ? 'ENTER ODER KLICK AUF DAS GEBÄUDE: ÖFFNEN' : 'GEBÄUDE ZWEIMAL ANTIPPEN: ÖFFNEN', px + 10, 244, COL.faint);
    }
  },

  // ------------------------------------------------------------ Hangar
  hangar(ctx) {
    header(ctx, 'HANGAR');
    if (backPressed()) return App.go('base');
    UI.begin();
    ['UPGRADES', 'AUSRÜSTUNG'].forEach((label, i) => {
      const active = App.hangarTab === i;
      const hit = UI.button(ctx, label, 12 + i * 122, 31, 118, 14, {
        silent: true,
        draw(c, x, y, w, h, focused) {
          if (active) {
            c.fillStyle = COL.accent;
            c.fillRect(x + 1, y + h - 3, w - 2, 2);
          }
          Font.draw(c, label, x + w / 2, y + 4, active ? COL.accent : focused ? COL.ui : COL.dim, { align: 'center' });
        },
      });
      if (hit && !active) {
        App.hangarTab = i;
        Audio8.play('select');
      }
    });
    if (App.hangarTab === 0) hangarUpgrades(ctx);
    else hangarLoadout(ctx);
  },

  // ------------------------------------------------------------ Labor
  lab(ctx) {
    header(ctx, 'LABOR');
    if (backPressed()) return App.go('base');
    const d = Save.data;
    const prog = progress();
    const labLvl = buildingLevel('lab');
    UI.begin();
    MODULES.forEach((m, i) => {
      const lvl = moduleLevel(m.id);
      const locked = m.sector > prog;
      const maxed = lvl >= 3;
      const needLab = !maxed && lvl >= labLvl;
      const cost = maxed ? 0 : m.costs[lvl];
      const afford = d.credits >= cost;
      const y = 33 + i * 19;
      const flash = App.bought && App.bought.id === m.id && App.time - App.bought.t < 0.4;
      const hit = UI.button(ctx, m.name, 12, y, W - 24, 17, {
        silent: true,
        draw(c, x, yy, w, h, focused) {
          const ty = yy + 5;
          Font.draw(c, locked ? '???' : m.name, x + 12, ty, flash ? COL.good : locked ? COL.dim : focused ? COL.accent : COL.ui);
          for (let k = 0; k < 3; k++) {
            c.fillStyle = k < lvl ? COL.good : k < labLvl ? COL.faint : '#20203a';
            c.fillRect(x + 140 + k * 12, yy + 5, 10, 7);
          }
          if (lvl && !locked) Font.draw(c, 'MK ' + ['I', 'II', 'III'][lvl - 1], x + 180, ty, COL.good);
          let label;
          let col;
          if (locked) [label, col] = ['AB SEKTOR ' + m.sector, COL.dim];
          else if (maxed) [label, col] = ['MAX', COL.good];
          else if (needLab) [label, col] = ['LABOR STUFE ' + (lvl + 1), COL.bad];
          else [label, col] = [cost + ' ¤', afford ? COL.accent : COL.bad];
          Font.draw(c, label, x + w - 8, ty, col, { align: 'right' });
        },
      });
      if (hit) {
        if (!locked && !maxed && !needLab && afford) {
          d.credits -= cost;
          d.modules[m.id] = lvl + 1;
          let note = '';
          if (lvl === 0) note = equipIfFree(m.id) ? 'AUF DEIN SCHIFF MONTIERT!' : '';
          Save.save();
          App.bought = { id: m.id, t: App.time, note };
          Audio8.play('buy');
        } else {
          Audio8.play('deny');
        }
      }
    });
    bottomButtons(ctx, 'base');
    UI.end();

    const m = MODULES[UI.focus];
    UI.panel(ctx, 12, 170, W - 24, 86);
    if (m && m.sector <= prog) {
      const lvl = moduleLevel(m.id);
      Font.draw(ctx, m.name, 22, 176, COL.accent);
      Font.draw(ctx, lvl ? 'MK ' + ['I', 'II', 'III'][lvl - 1] : 'NICHT GEBAUT', W - 22, 176, lvl ? COL.good : COL.dim, { align: 'right' });
      wrapLines(ctx, m.desc, 22, 188, 56, COL.ui);
      m.mk.forEach((txt, k) => {
        const col = k < lvl ? COL.good : k === lvl ? COL.accent : COL.dim;
        Font.draw(ctx, 'MK ' + ['I', 'II', 'III'][k] + ':', 22, 208 + k * 10, col);
        Font.draw(ctx, txt, 70, 208 + k * 10, col);
      });
      const note = App.bought && App.bought.id === m.id && App.time - App.bought.t < 2.5 ? App.bought.note : '';
      Font.draw(ctx, note || 'AUSRÜSTEN: IM HANGAR UNTER AUSRÜSTUNG.', 22, 243, note ? COL.good : COL.faint);
    } else if (m) {
      Font.draw(ctx, 'UNBEKANNTE TECHNOLOGIE', 22, 176, COL.dim);
      Font.draw(ctx, 'WIRD MIT SEKTOR ' + m.sector + ' FREIGESCHALTET.', 22, 188, COL.dim);
    } else {
      Font.draw(ctx, 'HIER BAUST UND VERBESSERST DU MODULE (MK I BIS III).', 22, 176, COL.dim);
      Font.draw(ctx, 'DIE LABORSTUFE BESTIMMT DIE HÖCHSTE MODULSTUFE.', 22, 188, COL.dim);
    }
  },

  // ------------------------------------------------------------ Handelsposten
  trader(ctx) {
    header(ctx, 'HANDELSPOSTEN');
    if (backPressed()) return App.go('base');
    const d = Save.data;
    const tlvl = buildingLevel('trader');

    // Händler Vex
    UI.panel(ctx, 12, 31, W - 24, 38);
    const tr = Sprites.trader();
    const bob = Math.floor(App.time * 2) % 2;
    ctx.drawImage(tr.img, 20, 36 + bob, tr.w * 2, tr.h * 2 - bob);
    const quotes = [
      ['VEX: DANKE NOCH MAL FÜRS BEFREIEN, PILOT!', 'FÜR DICH BESORGE ICH JEDES SCHIFF - GEGEN CREDITS.'],
      ['VEX: GUTE SCHIFFE SIND SELTEN HIER DRAUSSEN.', tlvl < 3 ? 'BAU MEINEN POSTEN AUS, DANN WIRD DIE WARE BESSER.' : 'MEHR ALS DEN PHÖNIX KANN NIEMAND BESORGEN.'],
    ];
    const q = quotes[Math.floor(App.time / 6) % 2];
    Font.draw(ctx, q[0], 60, 40, COL.good);
    Font.draw(ctx, q[1], 60, 52, COL.ui);

    UI.begin();
    SHIPS.forEach((ship, i) => {
      const owned = d.ships.includes(ship.id);
      const active = d.ship === ship.id;
      const locked = !owned && ship.trader > tlvl;
      const afford = d.credits >= ship.cost;
      const y = 74 + i * 30;
      const hit = UI.button(ctx, ship.name, 12, y, 178, 28, {
        silent: true,
        draw(c, x, yy, w, h, focused) {
          const spr = Sprites.ship(ship.id, ship.colors);
          if (locked) c.globalAlpha = 0.35;
          c.drawImage(spr.img, x + 14, yy + Math.floor((h - spr.h) / 2));
          c.globalAlpha = 1;
          Font.draw(c, locked ? '???' : ship.name, x + 34, yy + 6, focused ? COL.accent : locked ? COL.dim : COL.ui);
          let status;
          let col;
          if (active) [status, col] = ['IM EINSATZ', COL.good];
          else if (owned) [status, col] = ['IM BESITZ', COL.cyan];
          else if (locked) [status, col] = ['HANDELSPOSTEN STUFE ' + ship.trader, COL.dim];
          else [status, col] = [ship.cost + ' ¤', afford ? COL.accent : COL.bad];
          Font.draw(c, status, x + 34, yy + 16, col);
        },
      });
      if (hit) {
        if (owned) {
          d.ship = ship.id;
          Save.save();
          Audio8.play('select');
        } else if (!locked && afford) {
          d.credits -= ship.cost;
          d.ships.push(ship.id);
          d.ship = ship.id;
          Save.save();
          App.bought = { id: ship.id, t: App.time };
          Audio8.play('buy');
        } else {
          Audio8.play('deny');
        }
      }
    });
    if (UI.button(ctx, 'ZURÜCK', W - 122, H - 26, 110, 17)) App.go('base');
    UI.end();

    // Detailansicht
    const ship = SHIPS[UI.focus] || SHIP_BY_ID[d.ship];
    const locked = !d.ships.includes(ship.id) && ship.trader > tlvl;
    const px = 196;
    const pw = W - 12 - px;
    UI.panel(ctx, px, 74, pw, 182);
    const spr = Sprites.ship(ship.id, ship.colors);
    const sb = Math.round(Math.sin(App.time * 3) * 2);
    if (locked) ctx.globalAlpha = 0.35;
    ctx.drawImage(spr.img, px + 12, 82 + sb, spr.w * 2, spr.h * 2);
    ctx.globalAlpha = 1;
    Font.draw(ctx, locked ? '???' : ship.name, px + 46, 84, COL.accent, { scale: 2 });
    Font.draw(ctx, 'MODULPLÄTZE: ' + shipSlots(ship), px + 46, 100, COL.dim);
    if (locked) {
      wrapLines(ctx, 'VEX KANN DIESES SCHIFF ERST MIT HANDELSPOSTEN STUFE ' + ship.trader + ' BESORGEN.', px + 10, 118, 27, COL.dim);
      return;
    }
    wrapLines(ctx, ship.desc, px + 10, 116, 27, COL.ui);
    statBars(ctx, ship, px + 10, 162, pw - 20);
    let note;
    let col;
    if (d.ship === ship.id) [note, col] = ['IM EINSATZ', COL.good];
    else if (d.ships.includes(ship.id)) [note, col] = ['ENTER: AUSWÄHLEN', COL.cyan];
    else if (d.credits >= ship.cost) [note, col] = ['ENTER: KAUFEN (' + ship.cost + ' ¤)', COL.accent];
    else [note, col] = ['NOCH ' + (ship.cost - d.credits) + ' ¤ NÖTIG', COL.bad];
    Font.draw(ctx, note, px + pw / 2, 242, col, { align: 'center' });
  },

  // ------------------------------------------------------------ Optionen
  options(ctx) {
    header(ctx, 'OPTIONEN');
    if (backPressed()) return App.go('menu');
    const o = Save.data.opts;
    const onOff = (v) => (v ? 'AN' : 'AUS');
    UI.begin();
    const bx = 60;
    const bw = W - 120;
    const toggles = [
      ['SOUNDEFFEKTE', 'sound'],
      ['MUSIK', 'music'],
      ['BILDSCHIRMWACKELN', 'shake'],
      ['AUTOFEUER', 'autofire'],
    ];
    toggles.forEach(([label, key], i) => {
      const hit = UI.button(ctx, label, bx, 34 + i * 20, bw, 17, {
        align: 'left',
        sub: onOff(o[key]),
        subColor: o[key] ? COL.good : COL.bad,
      });
      if (hit) {
        o[key] = !o[key];
        App.confirmReset = false;
        applyAudioOptions();
        Save.save();
      }
    });
    const half = (bw - 6) / 2;
    if (UI.button(ctx, 'STAND EXPORTIEREN', bx, 117, half, 17, { color: COL.cyan })) {
      App.confirmReset = false;
      Dialog.show('export');
    }
    if (UI.button(ctx, 'STAND IMPORTIEREN', bx + half + 6, 117, half, 17, { color: COL.cyan })) {
      App.confirmReset = false;
      Dialog.show('import');
    }
    const resetLabel = App.confirmReset ? 'WIRKLICH LÖSCHEN? NOCHMAL DRÜCKEN!' : 'SPIELSTAND LÖSCHEN';
    if (UI.button(ctx, resetLabel, bx, 139, bw, 17, { color: COL.bad })) {
      if (App.confirmReset) {
        Save.reset();
        App.confirmReset = false;
        Audio8.play('boom');
      } else {
        App.confirmReset = true;
      }
    }
    if (UI.button(ctx, 'ZURÜCK', bx, H - 26, bw, 17)) App.go('menu');
    UI.end();

    const s = Save.data.stats;
    UI.panel(ctx, bx, 162, bw, 92);
    Font.draw(ctx, 'STATISTIK', bx + 10, 167, COL.accent);
    const rows = [
      ['SEKTOREN GESICHERT', progress() + '/5'],
      ['EINSÄTZE', s.runs],
      ['BESIEGTE GEGNER', s.kills],
      ['BESIEGTE BOSSE', s.bosses],
      ['VERDIENTE CREDITS', s.earned + ' ¤'],
      ['TIEFRAUM-REKORD', 'WELLE ' + Save.data.best.wave],
      ['BESTE PUNKTZAHL', Save.data.best.score],
    ];
    rows.forEach(([k, v], i) => {
      Font.draw(ctx, k, bx + 10, 179 + i * 10, COL.dim);
      Font.draw(ctx, String(v), bx + bw - 10, 179 + i * 10, COL.ui, { align: 'right' });
    });
  },

  // ------------------------------------------------------------ Anleitung
  help(ctx) {
    header(ctx, 'ANLEITUNG');
    if (backPressed()) return App.go('menu');
    const lines = [
      ['STEUERUNG', COL.accent],
      ['← → ODER A D ......... FLIEGEN', COL.ui],
      ['LEERTASTE / W / ↑ .... SCHIESSEN (HALTEN)', COL.ui],
      ['ESC / P / KNOPF OBEN LINKS .. PAUSE', COL.ui],
      ['MAUS: GEDRÜCKT HALTEN = HINFLIEGEN + FEUERN', COL.ui],
      ['TOUCH: FINGER AUFLEGEN UND WISCHEN = FLIEGEN + FEUERN', COL.ui],
      ['', COL.ui],
      ['ZIEL', COL.accent],
      ['SICHERE DIE 5 SEKTOREN: JE 4 WELLEN UND EIN BOSS. JEDER', COL.ui],
      ['SEKTOR HAT SEINE EIGENE SPEZIALEINHEIT. MIT DEN CREDITS', COL.ui],
      ['BAUST DU AUF KEPLER-4B DEINE BASIS: HANGAR (UPGRADES UND', COL.ui],
      ['MODULE), ERZMINE, LABOR, HANDELSPOSTEN UND SCHILDTURM.', COL.ui],
      ['MODULE WIE AUTO-KANONE, FLAK ODER REPARATURDROHNE', COL.ui],
      ['RÜSTEST DU IM HANGAR AUF DEIN SCHIFF.', COL.ui],
    ];
    lines.forEach(([l, c], i) => Font.draw(ctx, l, 16, 33 + i * 10, c));

    Font.draw(ctx, 'POWERUPS', 16, 178, COL.accent);
    const keys = Object.keys(POWERUPS);
    keys.forEach((k, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 22 + col * 180;
      const y = 191 + row * 14;
      drawCapsule(ctx, x, y + 3, k, App.time);
      Font.draw(ctx, POWERUPS[k].name, x + 10, y, COL.ui);
    });
    UI.begin();
    if (UI.button(ctx, 'ZURÜCK', W / 2 - 55, H - 26, 110, 17)) App.go('menu');
    UI.end();
  },

  // ------------------------------------------------------------ Pause
  pause(ctx) {
    App.run.draw(ctx);
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    Font.draw(ctx, 'PAUSE', W / 2, 80, COL.accent, { align: 'center', scale: 3, shadow: COL.shadow });
    if (Input.wasPressed('Escape', 'KeyP')) return App.go('play');
    UI.begin();
    if (UI.button(ctx, 'WEITER', W / 2 - 70, 120, 140, 18, { color: COL.good })) App.go('play');
    if (UI.button(ctx, 'AUFGEBEN', W / 2 - 70, 142, 140, 18, { color: COL.bad })) {
      App.summary = App.run.finish();
      App.go('results');
    }
    UI.end();
    Font.draw(ctx, 'BEIM AUFGEBEN BEHÄLTST DU DEINE CREDITS.', W / 2, 172, COL.dim, { align: 'center' });
  },

  // ------------------------------------------------------------ Ergebnis
  results(ctx) {
    const s = App.summary;
    const title = s.endless ? 'EINSATZ BEENDET' : 'EINSATZ GESCHEITERT';
    Font.draw(ctx, title, W / 2, 12, COL.bad, { align: 'center', scale: 2, shadow: COL.shadow });
    const where = s.endless ? 'TIEFRAUM' : 'SEKTOR ' + s.sector + ': ' + SECTORS[s.sector - 1].name;
    Font.draw(ctx, where, W / 2, 30, COL.dim, { align: 'center' });
    UI.panel(ctx, 72, 42, W - 144, 148);
    const waveTxt = s.endless ? String(s.stage) : s.stage + '/5';
    const rows = [
      ['SCHIFF', s.ship, COL.ui],
      ['ERREICHTE WELLE', waveTxt + (s.bestWave ? '  NEU!' : ''), s.bestWave ? COL.good : COL.ui],
      ['PUNKTE', s.score + (s.bestScore ? '  NEU!' : ''), s.bestScore ? COL.good : COL.ui],
      ['BESIEGTE GEGNER', s.kills, COL.ui],
      ['BESIEGTE BOSSE', s.bosses, COL.ui],
    ];
    rows.forEach(([k, v, c], i) => {
      Font.draw(ctx, k, 84, 50 + i * 11, COL.dim);
      Font.draw(ctx, String(v), W - 84, 50 + i * 11, c, { align: 'right' });
    });
    ctx.fillStyle = COL.faint;
    ctx.fillRect(84, 109, W - 168, 1);
    Font.draw(ctx, 'GESAMMELTE CREDITS', 84, 116, COL.dim);
    Font.draw(ctx, s.collected + ' ¤', W - 84, 116, COL.accent, { align: 'right' });
    Font.draw(ctx, 'DURCHHALTE-BONUS', 84, 127, COL.dim);
    Font.draw(ctx, s.survival + ' ¤', W - 84, 127, COL.accent, { align: 'right' });
    ctx.fillStyle = COL.faint;
    ctx.fillRect(84, 138, W - 168, 1);
    Font.draw(ctx, 'VERDIENT', 84, 146, COL.ui);
    Font.draw(ctx, '+' + s.total + ' ¤', W - 84, 146, COL.accent, { align: 'right' });
    Font.draw(ctx, 'KONTOSTAND', 84, 160, COL.dim);
    Font.draw(ctx, Save.data.credits + ' ¤', W - 84, 160, COL.accent, { align: 'right' });
    if (s.bestWave || s.bestScore) {
      if (Math.floor(App.time * 3) % 2 === 0) Font.draw(ctx, '★ NEUER REKORD ★', W / 2, 176, COL.good, { align: 'center' });
    } else if (!s.endless) {
      const tip = baseUnlocked() ? 'TIPP: SCHIFF IN DER BASIS VERBESSERN!' : 'TIPP: EINFACH NOCH MAL VERSUCHEN!';
      Font.draw(ctx, tip, W / 2, 176, COL.dim, { align: 'center' });
    }
    endButtons(ctx, ['NOCHMAL', 'STERNENKARTE', 'BASIS', 'HAUPTMENÜ']);
  },

  // ------------------------------------------------------------ Sektor gesichert
  sectorDone(ctx) {
    const s = App.summary;
    const sec = SECTORS[s.sector - 1];
    Font.draw(ctx, 'SEKTOR ' + s.sector + ' GESICHERT!', W / 2, 10, COL.good, { align: 'center', scale: 2, shadow: COL.shadow });
    Font.draw(ctx, sec.name, W / 2, 28, sec.color, { align: 'center' });
    UI.panel(ctx, 72, 40, W - 144, 70);
    const rows = [
      ['GESAMMELTE CREDITS', s.collected],
      ['DURCHHALTE-BONUS', s.survival],
      [s.firstClear ? 'SEKTOR-BONUS (ERSTES MAL)' : 'SEKTOR-BONUS', s.sectorBonus],
    ];
    rows.forEach(([k, v], i) => {
      Font.draw(ctx, k, 84, 46 + i * 10, COL.dim);
      Font.draw(ctx, v + ' ¤', W - 84, 46 + i * 10, COL.accent, { align: 'right' });
    });
    ctx.fillStyle = COL.faint;
    ctx.fillRect(84, 77, W - 168, 1);
    Font.draw(ctx, 'VERDIENT', 84, 82, COL.ui);
    Font.draw(ctx, '+' + s.total + ' ¤', W - 84, 82, COL.accent, { align: 'right' });
    Font.draw(ctx, 'KONTOSTAND', 84, 94, COL.dim);
    Font.draw(ctx, Save.data.credits + ' ¤', W - 84, 94, COL.accent, { align: 'right' });

    UI.panel(ctx, 40, 116, W - 80, 78, s.firstClear ? COL.accent : COL.faint);
    if (s.firstClear) {
      let tx = 52;
      if (s.sector === 3) {
        // der befreite Händler bedankt sich
        const tr = Sprites.trader();
        ctx.drawImage(tr.img, 50, 128, tr.w * 3, tr.h * 3);
        tx = 108;
      }
      const blink = Math.floor(App.time * 3) % 2 === 0;
      Font.draw(ctx, 'FREIGESCHALTET:', tx, 122, blink ? COL.accent : COL.good);
      s.unlocks.forEach((u, i) => Font.draw(ctx, '★ ' + u, tx, 134 + i * 10, COL.ui));
      const tips = {
        1: 'TIPP: BAUE IN DER BASIS ZUERST DEN HANGAR.',
        3: 'VEX: DANKE, PILOT! WIR SEHEN UNS IN DEINER BASIS.',
        5: 'DIE LEERE IST BEZWUNGEN - DER TIEFRAUM WARTET!',
      };
      if (tips[s.sector]) Font.draw(ctx, tips[s.sector], W / 2, 182, COL.good, { align: 'center' });
    } else {
      Font.draw(ctx, 'SEKTOR ERNEUT GESICHERT. GUTE BEUTE, PILOT!', W / 2, 140, COL.ui, { align: 'center' });
      const next = progress() >= SECTORS.length ? 'DER TIEFRAUM' : 'SEKTOR ' + (progress() + 1);
      Font.draw(ctx, 'NÄCHSTES ZIEL: ' + next, W / 2, 154, COL.dim, { align: 'center' });
    }
    endButtons(ctx, ['BASIS', 'STERNENKARTE', 'NOCHMAL', 'HAUPTMENÜ']);
  },
};

// Buttons am Ende eines Einsatzes (2 x 2)
function endButtons(ctx, order) {
  UI.begin();
  const bw = 140;
  const acts = {
    NOCHMAL: [() => App.startRun(App.lastSector), {}],
    STERNENKARTE: [() => App.go('map'), {}],
    BASIS: [() => App.go('base'), { disabled: !baseUnlocked() }],
    HAUPTMENÜ: [() => App.go('menu'), {}],
  };
  order.forEach((label, i) => {
    const [fn, opts] = acts[label];
    const x = i % 2 === 0 ? W / 2 - bw - 4 : W / 2 + 4;
    const y = 202 + Math.floor(i / 2) * 22;
    if (UI.button(ctx, label, x, y, bw, 18, { color: i === 0 ? COL.good : undefined, ...opts })) fn();
  });
  UI.end();
}

// ------------------------------------------------------------ Karte: Knoten
function drawMapNode(ctx, i, x, y, unlocked, secured, focused) {
  const t = App.time;
  if (i < SECTORS.length) {
    const s = SECTORS[i];
    const col = unlocked ? s.color : '#3a3a66';
    if (i === 3 && unlocked) planet(ctx, x, y, 11, '#5a1a08');
    if (i === 4 && unlocked) {
      // schwarzes Loch mit kreisenden Teilchen
      for (let k = 0; k < 10; k++) {
        const a = t * 1.5 + (k / 10) * Math.PI * 2;
        ctx.fillStyle = k % 2 ? '#b78cff' : '#ff9a3c';
        ctx.fillRect(Math.round(x + Math.cos(a) * 11), Math.round(y + Math.sin(a) * 5), 1, 1);
      }
      planet(ctx, x, y, 7, '#1a1028');
    } else {
      planet(ctx, x, y, 8, col);
    }
    if ((i === 0 || i === 2) && unlocked) {
      ctx.fillStyle = i === 0 ? '#c8d0ee' : '#e0ffff';
      ctx.fillRect(x - 13, y + 1, 27, 1);
      ctx.fillRect(x - 11, y + 2, 4, 1);
      ctx.fillRect(x + 8, y + 2, 4, 1);
    }
  } else {
    // Tiefraum: Wirbel
    for (let k = 0; k < 16; k++) {
      const a = t * 0.8 + k * 0.7;
      const r = 2 + k * 0.6;
      ctx.fillStyle = unlocked ? (k % 3 ? '#b78cff' : '#ffffff') : '#3a3a66';
      ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.8), 1, 1);
    }
  }
  if (!unlocked) Font.draw(ctx, '?', x, y - 3, COL.dim, { align: 'center' });
  if (secured) Font.draw(ctx, '★', x + 8, y - 15, COL.good);
  const label = i < SECTORS.length ? 'S' + (i + 1) : 'TIEF';
  Font.draw(ctx, label, x, y + 12, focused ? COL.accent : unlocked ? COL.ui : COL.dim, { align: 'center' });
  if (focused && Math.floor(t * 4) % 4 !== 0) corners(ctx, x - 15, y - 14, 30, 34, COL.accent);
}

// ------------------------------------------------------------ Basis: Szene und Bauplätze
const GROUND_Y = 158;
function drawBaseScene(ctx) {
  // Mutterplanet am Himmel mit schrägem Ring (hinterer Teil zuerst)
  const ring = (front) => {
    ctx.fillStyle = front ? '#c8d0ee' : '#6a7090';
    for (let i = 0; i < 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      if (Math.sin(a) > 0 !== front) continue;
      const rx = Math.cos(a) * 34;
      const ry = Math.sin(a) * 7;
      ctx.fillRect(Math.round(330 + rx * 0.98 - ry * 0.2), Math.round(62 + ry + rx * 0.2), 1, 1);
    }
  };
  ring(false);
  planet(ctx, 330, 62, 20, '#4a7aa8');
  ring(true);
  // Boden mit Hügeln
  for (let x = 0; x < W; x++) {
    const h = Math.round(Math.sin(x * 0.045) * 3 + Math.sin(x * 0.13 + 1) * 1.5);
    const top = GROUND_Y - 6 + h;
    ctx.fillStyle = '#3a2a4a';
    ctx.fillRect(x, top, 1, 178 - top);
    ctx.fillStyle = '#5a4470';
    ctx.fillRect(x, top, 1, 1);
    if ((x * 7) % 13 === 0) {
      ctx.fillStyle = '#2a1e38';
      ctx.fillRect(x, top + 4 + ((x * 3) % 9), 2, 1);
    }
  }
  // Landeplatz-Bahnen
  ctx.fillStyle = '#4a3a5e';
  ctx.fillRect(0, GROUND_Y + 2, W, 1);
}

function drawPlot(ctx, B, cx, lvl, prog, focused) {
  const t = App.time;
  const avail = prog >= B.req[0];
  const flash = App.bought && App.bought.id === B.id && t - App.bought.t < 0.5;
  if (lvl > 0) {
    const spr = Sprites.building(B.id);
    ctx.drawImage(flash ? spr.white : spr.img, Math.round(cx - spr.w), GROUND_Y - spr.h * 2, spr.w * 2, spr.h * 2);
    if (B.id === 'trader') {
      const pod = Sprites.pod();
      ctx.drawImage(pod.img, cx + 18, GROUND_Y - pod.h - 1);
    }
    if (B.id === 'mine') {
      const stock = mineStock();
      if (stock > 0) {
        const coin = Sprites.coin(Math.floor(t * 4) % 2, true);
        const by = 104 + Math.round(Math.sin(t * 3) * 2);
        ctx.drawImage(coin.img, cx - 12, by);
        Font.draw(ctx, String(stock), cx - 6, by, COL.accent);
      }
    }
    if (B.id === 'shieldtower' && Math.floor(t * 2) % 2) {
      ctx.fillStyle = '#5ee7ff';
      ctx.fillRect(cx - 1, GROUND_Y - 34, 2, 2);
    }
  } else {
    // leerer Bauplatz
    ctx.fillStyle = avail ? '#7a7ab0' : '#3a3a66';
    for (let x = -14; x <= 14; x += 3) {
      ctx.fillRect(cx + x, GROUND_Y - 22, 2, 1);
      ctx.fillRect(cx + x, GROUND_Y - 1, 2, 1);
    }
    for (let y = -22; y <= -1; y += 3) {
      ctx.fillRect(cx - 15, GROUND_Y + y, 1, 2);
      ctx.fillRect(cx + 15, GROUND_Y + y, 1, 2);
    }
    if (avail) Font.draw(ctx, '+', cx, GROUND_Y - 15, Math.floor(t * 2) % 2 ? COL.accent : COL.ui, { align: 'center' });
    else Font.draw(ctx, 'S' + B.req[0], cx, GROUND_Y - 15, COL.dim, { align: 'center' });
  }
  // Stufenanzeige und Name
  for (let k = 0; k < 3; k++) {
    ctx.fillStyle = k < lvl ? COL.good : COL.faint;
    ctx.fillRect(cx - 8 + k * 6, GROUND_Y + 5, 4, 2);
  }
  const short = { hangar: 'HANGAR', mine: 'MINE', lab: 'LABOR', trader: 'HANDEL', shieldtower: 'SCHILD' }[B.id];
  Font.draw(ctx, short, cx, GROUND_Y + 10, focused ? COL.accent : lvl ? COL.ui : COL.dim, { align: 'center' });
  if (focused) {
    const bob = Math.round(Math.sin(t * 5) * 1.5);
    Font.draw(ctx, '↓', cx, 92 + bob, COL.accent, { align: 'center' });
  }
}

// Haupt-Aktion eines Gebäudes (öffnen bzw. einsammeln). byTap = über das Gebäude ausgelöst.
function primaryLabel(B, lvl) {
  if (B.id === 'mine') {
    const stock = mineStock();
    return { label: stock > 0 ? 'EINSAMMELN' : 'LAGER LEER', disabled: lvl === 0 || stock <= 0, color: COL.good };
  }
  if (B.id === 'shieldtower') return { label: lvl ? 'AKTIV' : '-', disabled: true };
  return { label: 'ÖFFNEN', disabled: lvl === 0, color: COL.cyan, open: true };
}

function primaryAction(B, byTap) {
  const lvl = buildingLevel(B.id);
  if (lvl === 0) return false;
  if (B.id === 'mine') {
    const stock = mineStock();
    if (stock <= 0) return false;
    Save.data.credits += stock;
    Save.data.mineT = Date.now();
    Save.save();
    App.bought = { id: 'mine', t: App.time };
    Audio8.play('coin');
    return true;
  }
  if (B.id === 'shieldtower') return false;
  if (byTap) Audio8.play('select');
  App.go(B.id);
  return true;
}

function upgradeInfo(B, lvl, prog) {
  const d = Save.data;
  if (lvl >= 3) return { label: 'MAX', ok: false, cost: 0, note: '', noteColor: COL.good };
  const cost = B.costs[lvl];
  const need = B.req[lvl];
  const label = (lvl === 0 ? 'BAUEN ' : 'AUSBAU ') + cost + ' ¤';
  if (B.id === 'trader' && lvl === 0) {
    return { label: 'GESPERRT', ok: false, cost, note: 'WIRD VOM BEFREITEN HÄNDLER ERÖFFNET (SEKTOR 3).', noteColor: COL.dim };
  }
  if (prog < need) return { label, ok: false, cost, note: 'BENÖTIGT: SEKTOR ' + need + ' GESICHERT', noteColor: COL.bad };
  if (d.credits < cost) return { label, ok: false, cost, note: 'KOSTEN: ' + cost + ' ¤  (NOCH ' + (cost - d.credits) + ' ¤ NÖTIG)', noteColor: COL.bad };
  return { label, ok: true, cost, note: 'KOSTEN: ' + cost + ' ¤', noteColor: COL.accent };
}

// ------------------------------------------------------------ Hangar: Reiter
function hangarUpgrades(ctx) {
  const d = Save.data;
  const prog = progress();
  const cap = upgradeCap();
  const rowH = 18;
  UPGRADES.forEach((up, i) => {
    const lvl = upgradeLevel(up.id);
    const cost = upgradeCost(up, lvl);
    const locked = up.sector > prog;
    const maxed = lvl >= up.max;
    const capped = !maxed && lvl >= cap;
    const afford = d.credits >= cost;
    const y = 49 + i * rowH;
    const flash = App.bought && App.bought.id === up.id && App.time - App.bought.t < 0.4;
    const hit = UI.button(ctx, up.name, 12, y, W - 24, rowH - 2, {
      silent: true,
      draw(c, x, yy, w, h, focused) {
        const ty = yy + 4;
        Font.draw(c, locked ? '???' : up.name, x + 12, ty, flash ? COL.good : locked ? COL.dim : focused ? COL.accent : COL.ui);
        for (let k = 0; k < up.max; k++) {
          c.fillStyle = k < lvl ? COL.good : k < cap ? COL.faint : '#20203a';
          c.fillRect(x + 112 + k * 8, yy + 4, 6, 7);
        }
        let label;
        let col;
        if (locked) [label, col] = ['AB SEKTOR ' + up.sector, COL.dim];
        else if (maxed) [label, col] = ['MAX', COL.good];
        else if (capped) [label, col] = ['HANGAR STUFE ' + (buildingLevel('hangar') + 1), COL.bad];
        else [label, col] = [cost + ' ¤', afford ? COL.accent : COL.bad];
        Font.draw(c, label, x + w - 8, ty, col, { align: 'right' });
      },
    });
    if (hit) {
      if (!locked && !maxed && !capped && afford) {
        d.credits -= cost;
        d.upgrades[up.id] = lvl + 1;
        Save.save();
        App.bought = { id: up.id, t: App.time };
        Audio8.play('buy');
      } else {
        Audio8.play('deny');
      }
    }
  });
  bottomButtons(ctx, 'base');
  UI.end();

  const up = UPGRADES[UI.focus - 2];
  UI.panel(ctx, 12, 197, W - 24, 59);
  if (up && up.sector <= progress()) {
    const lvl = upgradeLevel(up.id);
    Font.draw(ctx, up.desc, 20, 203, COL.ui);
    Font.draw(ctx, 'STUFE ' + lvl + '/' + up.max + ':  ' + upgradeEffect(up.id, lvl), 20, 215, COL.dim);
    if (lvl >= up.max) Font.draw(ctx, 'VOLL AUSGEBAUT!', 20, 227, COL.good);
    else Font.draw(ctx, 'NÄCHSTE:  ' + upgradeEffect(up.id, lvl + 1), 20, 227, COL.good);
    if (lvl < up.max && lvl >= cap) Font.draw(ctx, 'BAUE DEN HANGAR AUS, UM WEITER ZU VERBESSERN.', 20, 239, COL.bad);
  } else if (up) {
    Font.draw(ctx, 'WIRD MIT SEKTOR ' + up.sector + ' FREIGESCHALTET.', 20, 203, COL.dim);
  } else {
    Font.draw(ctx, 'DAUERHAFTE VERBESSERUNGEN FÜR ALLE SCHIFFE.', 20, 203, COL.dim);
    Font.draw(ctx, 'HANGAR STUFE ' + buildingLevel('hangar') + ': UPGRADES BIS STUFE ' + (cap > 9 ? 'MAX' : cap) + '.', 20, 215, COL.dim);
  }
}

function hangarLoadout(ctx) {
  const d = Save.data;
  const owned = SHIPS.filter((s) => d.ships.includes(s.id));
  owned.forEach((ship, i) => {
    const active = d.ship === ship.id;
    const y = 49 + i * 23;
    const hit = UI.button(ctx, ship.name, 12, y, 150, 21, {
      silent: true,
      draw(c, x, yy, w, h, focused) {
        const spr = Sprites.ship(ship.id, ship.colors);
        c.drawImage(spr.img, x + 12, yy + Math.floor((h - spr.h) / 2));
        Font.draw(c, ship.name, x + 32, yy + 3, focused ? COL.accent : COL.ui);
        Font.draw(c, active ? 'IM EINSATZ' : 'WÄHLEN', x + 32, yy + 12, active ? COL.good : COL.cyan);
      },
    });
    if (hit && !active) {
      d.ship = ship.id;
      Save.save();
      Audio8.play('select');
    }
  });

  const ship = SHIP_BY_ID[d.ship] || SHIPS[0];
  const px = 168;
  const pw = W - 12 - px;
  UI.panel(ctx, px, 49, pw, 141);
  const spr = Sprites.ship(ship.id, ship.colors);
  ctx.drawImage(spr.img, px + 8, 54, spr.w * 2, spr.h * 2);
  Font.draw(ctx, ship.name, px + 40, 56, COL.accent);
  Font.draw(ctx, 'MODULPLÄTZE: ' + shipSlots(ship), px + 40, 67, COL.dim);
  const slots = shipLoadout(ship);
  const firstSlot = UI.count;
  slots.forEach((id, k) => {
    const m = id ? MODULE_BY_ID[id] : null;
    const label = m ? m.name + ' MK ' + ['I', 'II', 'III'][moduleLevel(id) - 1] : 'LEER';
    const hit = UI.button(ctx, label, px + 6, 82 + k * 20, pw - 12, 17, {
      silent: true,
      draw(c, x, yy, w, h, focused) {
        Font.draw(c, String(k + 1), x + 12, yy + 5, COL.dim);
        Font.draw(c, label, x + 24, yy + 5, focused ? COL.accent : m ? COL.ui : COL.dim);
        Font.draw(c, '→', x + w - 10, yy + 5, COL.faint, { align: 'right' });
      },
    });
    if (hit) {
      if (cycleModule(ship, k)) Audio8.play('select');
      else Audio8.play('deny');
    }
  });
  bottomButtons(ctx, 'base');
  UI.end();

  // Beschreibung
  UI.panel(ctx, 12, 194, W - 24, 62);
  const f = UI.focus;
  const slotIdx = f - firstSlot;
  const ownedMods = MODULES.filter((m) => moduleLevel(m.id) > 0);
  if (slotIdx >= 0 && slotIdx < slots.length) {
    const id = slots[slotIdx];
    if (id) {
      const m = MODULE_BY_ID[id];
      const lvl = moduleLevel(id);
      Font.draw(ctx, m.name + ' MK ' + ['I', 'II', 'III'][lvl - 1], 20, 200, COL.accent);
      wrapLines(ctx, m.desc, 20, 212, 58, COL.ui);
      Font.draw(ctx, m.mk[lvl - 1], 20, 232, COL.good);
    } else {
      Font.draw(ctx, 'FREIER MODULPLATZ', 20, 200, COL.accent);
    }
    Font.draw(ctx, ownedMods.length ? 'AUSWÄHLEN: MODUL WECHSELN (DURCHSCHALTEN)' : 'NOCH KEINE MODULE - SIE ENTSTEHEN IM LABOR.', 20, 244, COL.faint);
  } else {
    const fs = owned[f - 2];
    if (fs) {
      wrapLines(ctx, fs.desc, 20, 200, 58, COL.ui);
      statBarsInline(ctx, fs, 20, 232);
    } else {
      Font.draw(ctx, 'WÄHLE DEIN SCHIFF UND SETZE MODULE IN SEINE PLÄTZE.', 20, 200, COL.dim);
      Font.draw(ctx, 'NEUE SCHIFFE GIBT ES BEIM HÄNDLER IM HANDELSPOSTEN.', 20, 212, COL.dim);
    }
  }
}

function statBarsInline(ctx, ship, x, y) {
  Font.draw(ctx, 'LEBEN ' + ship.lives + '   TEMPO ' + ship.speed + '   MODULPLÄTZE ' + shipSlots(ship), x, y, COL.dim);
}

// Schaltet einen Modulplatz auf das nächste freie gebaute Modul (oder leer)
function cycleModule(ship, k) {
  const d = Save.data;
  const slots = shipLoadout(ship);
  const options = [null, ...MODULES.filter((m) => moduleLevel(m.id) > 0 && !slots.some((s, j) => j !== k && s === m.id)).map((m) => m.id)];
  if (options.length <= 1 && !slots[k]) return false;
  const cur = options.indexOf(slots[k]);
  slots[k] = options[(cur + 1) % options.length];
  d.loadout[ship.id] = slots;
  Save.save();
  return true;
}

// Neues Modul direkt in einen freien Platz des aktiven Schiffs setzen
function equipIfFree(id) {
  const d = Save.data;
  const ship = SHIP_BY_ID[d.ship] || SHIPS[0];
  const slots = shipLoadout(ship);
  if (slots.includes(id)) return false;
  const k = slots.indexOf(null);
  if (k < 0) return false;
  slots[k] = id;
  d.loadout[ship.id] = slots;
  return true;
}

function upgradeEffect(id, lvl) {
  switch (id) {
    case 'hull':
      return '+' + lvl + ' LEBEN';
    case 'rate':
      return '+' + Math.round((1 / Math.pow(0.95, lvl) - 1) * 100) + '% FEUERRATE';
    case 'engine':
      return '+' + 6 * lvl + '% TEMPO';
    case 'crit':
      return 5 * lvl + '% KRIT. CHANCE';
    case 'amp':
      return '+' + 15 * lvl + '% DAUER';
    case 'luck':
      return (3.5 + 1.2 * lvl).toFixed(1) + '% DROP-CHANCE';
    case 'magnet':
      return 'REICHWEITE ' + (16 + 16 * lvl) + ' PIXEL';
    case 'treasure':
      return '+' + 10 * lvl + '% CREDITS';
    default:
      return '';
  }
}

function applyAudioOptions() {
  Audio8.setSfx(Save.data.opts.sound);
  Audio8.setMusic(Save.data.opts.music);
}

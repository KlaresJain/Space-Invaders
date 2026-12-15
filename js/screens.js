'use strict';
// Menüs und Bildschirme: Hauptmenü, Werkstatt, Hangar, Optionen, Anleitung, Pause, Ergebnis.
const App = {
  state: 'menu',
  run: null,
  summary: null,
  time: 0,
  confirmReset: false,
  bought: null, // { id, t } – kurzer Kauf-Effekt
  updateReady: false, // eine neue Version liegt im Offline-Speicher bereit
  applyUpdate() {
    location.reload();
  },

  go(state) {
    this.state = state;
    this.confirmReset = false;
    UI.reset();
    if (state === 'hangar') UI.focus = Math.max(0, SHIPS.findIndex((s) => s.id === Save.data.ship));
    if (state === 'pause') Audio8.stopMusic();
    if (state === 'play' && this.run) Audio8.playMusic(this.run.boss && !this.run.boss.dying ? 'boss' : 'game');
    if (state === 'menu' || state === 'results') Audio8.stopMusic();
  },

  startRun() {
    this.run = new Run();
    this.go('play');
  },
};

function header(ctx, title) {
  Font.draw(ctx, title, 12, 9, COL.accent, { scale: 2, shadow: COL.shadow });
  Font.draw(ctx, Save.data.credits + ' ¤', W - 12, 13, COL.accent, { align: 'right', shadow: COL.shadow });
  ctx.fillStyle = COL.faint;
  ctx.fillRect(12, 27, W - 24, 1);
}

function backPressed() {
  return Input.wasPressed('Escape', 'Backspace');
}

// Untere Leiste mit "Zurück" und "Starten"
function bottomButtons(ctx) {
  if (UI.button(ctx, 'ZURÜCK', 12, H - 26, 110, 17)) App.go('menu');
  if (UI.button(ctx, 'STARTEN →', W - 122, H - 26, 110, 17, { color: COL.good })) App.startRun();
}

const Screens = {
  // ------------------------------------------------------------ Hauptmenü
  menu(ctx) {
    const t = App.time;
    Font.draw(ctx, 'STERNENWACHT', W / 2, 22, COL.accent, { align: 'center', scale: 3, shadow: '#7a3cff' });
    Font.draw(ctx, 'VERTEIDIGE DEN SEKTOR - WELLE UM WELLE', W / 2, 50, COL.dim, { align: 'center' });

    // Gegner-Parade
    const types = ['drone', 'brute', 'gunner', 'diver', 'elite'];
    types.forEach((type, i) => {
      const spr = Sprites.enemy(type, Math.floor(t * 2 + i) % 2);
      const x = W / 2 - 100 + i * 46;
      const y = 64 + Math.round(Math.sin(t * 2 + i) * 2);
      ctx.drawImage(spr.img, x, y, spr.w * 2, spr.h * 2);
    });

    UI.begin();
    const bx = W / 2 - 75;
    const items = [
      ['SPIELEN', () => App.startRun(), COL.good],
      ['WERKSTATT  (UPGRADES)', () => App.go('shop')],
      ['HANGAR  (SCHIFFE)', () => App.go('hangar')],
      ['OPTIONEN', () => App.go('options')],
      ['ANLEITUNG', () => App.go('help')],
    ];
    items.forEach(([label, fn, color], i) => {
      if (UI.button(ctx, label, bx, 92 + i * 20, 150, 17, { color })) fn();
    });
    if (App.updateReady && UI.button(ctx, 'UPDATE BEREIT - NEU STARTEN', W / 2 - 95, H - 25, 190, 17, { color: COL.good })) {
      App.applyUpdate();
    }
    UI.end();

    const d = Save.data;
    Font.draw(ctx, 'KONTO: ' + d.credits + ' ¤', W / 2, 198, COL.accent, { align: 'center' });
    Font.draw(ctx, 'REKORD: WELLE ' + d.best.wave + '   ' + d.best.score + ' PUNKTE', W / 2, 209, COL.ui, { align: 'center' });

    const ship = SHIP_BY_ID[d.ship] || SHIPS[0];
    const spr = Sprites.ship(ship.id, ship.colors);
    const sy = 228 + Math.round(Math.sin(t * 3) * 2);
    ctx.drawImage(spr.img, W / 2 - spr.w, sy, spr.w * 2, spr.h * 2);
    Font.draw(ctx, ship.name, W / 2, sy + spr.h * 2 + 4, COL.dim, { align: 'center' });
    if (!App.updateReady) {
      const hint = Input.pointer.type === 'mouse' ? '↑↓ WÄHLEN   ENTER/LEERTASTE OK' : 'TIPPEN ZUM AUSWÄHLEN';
      Font.draw(ctx, hint, W / 2, H - 10, COL.faint, { align: 'center' });
    }
    Font.draw(ctx, 'V' + GAME_VERSION, W - 4, H - 10, COL.faint, { align: 'right' });
  },

  // ------------------------------------------------------------ Werkstatt
  shop(ctx) {
    header(ctx, 'WERKSTATT');
    if (backPressed()) return App.go('menu');
    UI.begin();
    const d = Save.data;
    const rowH = 19;
    UPGRADES.forEach((up, i) => {
      const lvl = upgradeLevel(up.id);
      const cost = upgradeCost(up, lvl);
      const maxed = lvl >= up.max;
      const afford = d.credits >= cost;
      const y = 33 + i * rowH;
      const flash = App.bought && App.bought.id === up.id && App.time - App.bought.t < 0.4;
      const hit = UI.button(ctx, up.name, 12, y, W - 24, rowH - 2, {
        silent: true,
        draw(c, x, yy, w, h, focused) {
          const ty = yy + 5;
          Font.draw(c, up.name, x + 12, ty, flash ? COL.good : focused ? COL.accent : COL.ui);
          for (let k = 0; k < up.max; k++) {
            c.fillStyle = k < lvl ? COL.good : COL.faint;
            c.fillRect(x + 112 + k * 8, yy + 5, 6, 7);
          }
          const label = maxed ? 'MAX' : cost + ' ¤';
          Font.draw(c, label, x + w - 8, ty, maxed ? COL.good : afford ? COL.accent : COL.bad, { align: 'right' });
        },
      });
      if (hit) {
        if (!maxed && afford) {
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
    bottomButtons(ctx);
    UI.end();

    // Beschreibung des ausgewählten Upgrades
    const up = UPGRADES[UI.focus];
    UI.panel(ctx, 12, 207, W - 24, 46);
    if (up) {
      const lvl = upgradeLevel(up.id);
      Font.draw(ctx, up.desc, 20, 213, COL.ui);
      Font.draw(ctx, 'STUFE ' + lvl + '/' + up.max + ':  ' + upgradeEffect(up.id, lvl), 20, 225, COL.dim);
      if (lvl < up.max) {
        Font.draw(ctx, 'NÄCHSTE:  ' + upgradeEffect(up.id, lvl + 1), 20, 237, COL.good);
      } else {
        Font.draw(ctx, 'VOLL AUSGEBAUT!', 20, 237, COL.good);
      }
    } else {
      Font.draw(ctx, 'KAUFE DAUERHAFTE VERBESSERUNGEN FÜR ALLE SCHIFFE.', 20, 213, COL.dim);
      Font.draw(ctx, 'CREDITS VERDIENST DU IN JEDEM EINSATZ.', 20, 225, COL.dim);
    }
  },

  // ------------------------------------------------------------ Hangar
  hangar(ctx) {
    header(ctx, 'HANGAR');
    if (backPressed()) return App.go('menu');
    UI.begin();
    const d = Save.data;
    SHIPS.forEach((ship, i) => {
      const owned = d.ships.includes(ship.id);
      const active = d.ship === ship.id;
      const afford = d.credits >= ship.cost;
      const y = 33 + i * 29;
      const hit = UI.button(ctx, ship.name, 12, y, 176, 26, {
        silent: true,
        draw(c, x, yy, w, h, focused) {
          const spr = Sprites.ship(ship.id, ship.colors);
          c.drawImage(spr.img, x + 14, yy + Math.floor((h - spr.h) / 2));
          Font.draw(c, ship.name, x + 34, yy + 6, focused ? COL.accent : COL.ui);
          let status;
          let col;
          if (active) {
            status = 'AKTIV';
            col = COL.good;
          } else if (owned) {
            status = 'WÄHLEN';
            col = COL.cyan;
          } else {
            status = ship.cost + ' ¤';
            col = afford ? COL.accent : COL.bad;
          }
          Font.draw(c, status, x + 34, yy + 15, col);
        },
      });
      if (hit) {
        if (owned) {
          d.ship = ship.id;
          Save.save();
          Audio8.play('select');
        } else if (afford) {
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
    bottomButtons(ctx);
    UI.end();

    // Detailansicht
    const ship = SHIPS[UI.focus] || SHIP_BY_ID[d.ship];
    const px = 196;
    const pw = W - 12 - px;
    UI.panel(ctx, px, 33, pw, 200);
    const spr = Sprites.ship(ship.id, ship.colors);
    const bob = Math.round(Math.sin(App.time * 3) * 2);
    ctx.drawImage(spr.img, px + pw / 2 - (spr.w * 3) / 2, 42 + bob, spr.w * 3, spr.h * 3);
    Font.draw(ctx, ship.name, px + pw / 2, 78, COL.accent, { align: 'center', scale: 2 });
    const lines = Font.wrap(ship.desc, 26);
    lines.forEach((l, i) => Font.draw(ctx, l, px + 10, 98 + i * 9, COL.ui));

    const volley = { single: 1, twin: 2, spread: 3, lance: 2, homing: 2.2, nova: 5 }[ship.pattern];
    const power = (volley * ship.dmg * (1 + ship.pierce * 0.5)) / ship.delay;
    const bars = [
      ['LEBEN', ship.lives / 5, String(ship.lives)],
      ['TEMPO', ship.speed / 130, String(ship.speed)],
      ['FEUERKRAFT', power / 15, power.toFixed(1)],
    ];
    bars.forEach(([label, v, txt], i) => {
      const y = 140 + i * 16;
      Font.draw(ctx, label, px + 10, y, COL.dim);
      ctx.fillStyle = COL.faint;
      ctx.fillRect(px + 10, y + 9, pw - 20, 3);
      ctx.fillStyle = COL.cyan;
      ctx.fillRect(px + 10, y + 9, Math.round((pw - 20) * Math.min(1, v)), 3);
      Font.draw(ctx, txt, px + pw - 10, y, COL.ui, { align: 'right' });
    });
    const owned = d.ships.includes(ship.id);
    let note;
    let col;
    if (d.ship === ship.id) {
      note = 'IM EINSATZ';
      col = COL.good;
    } else if (owned) {
      note = 'ENTER: AUSWÄHLEN';
      col = COL.cyan;
    } else if (d.credits >= ship.cost) {
      note = 'ENTER: KAUFEN (' + ship.cost + ' ¤)';
      col = COL.accent;
    } else {
      note = 'NOCH ' + (ship.cost - d.credits) + ' ¤ NÖTIG';
      col = COL.bad;
    }
    Font.draw(ctx, note, px + pw / 2, 216, col, { align: 'center' });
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
    if (UI.button(ctx, 'ZURÜCK', bx, H - 30, bw, 18)) App.go('menu');
    UI.end();

    const s = Save.data.stats;
    UI.panel(ctx, bx, 164, bw, 70);
    Font.draw(ctx, 'STATISTIK', bx + 10, 169, COL.accent);
    const rows = [
      ['EINSÄTZE', s.runs],
      ['BESIEGTE GEGNER', s.kills],
      ['BESIEGTE BOSSE', s.bosses],
      ['VERDIENTE CREDITS', s.earned + ' ¤'],
      ['BESTE WELLE', Save.data.best.wave],
    ];
    rows.forEach(([k, v], i) => {
      Font.draw(ctx, k, bx + 10, 181 + i * 10, COL.dim);
      Font.draw(ctx, String(v), bx + bw - 10, 181 + i * 10, COL.ui, { align: 'right' });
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
      ['ÜBERLEBE SO VIELE WELLEN WIE MÖGLICH. JEDE 5. WELLE', COL.ui],
      ['KOMMT EIN BOSS. SAMMLE DIE MÜNZEN ¤ DER GEGNER EIN!', COL.ui],
      ['JE LÄNGER DU DURCHHÄLTST, DESTO MEHR CREDITS GIBT ES.', COL.ui],
      ['IN DER WERKSTATT UND IM HANGAR KAUFST DU DAMIT', COL.ui],
      ['DAUERHAFTE UPGRADES UND NEUE SCHIFFE.', COL.ui],
    ];
    lines.forEach(([l, c], i) => Font.draw(ctx, l, 16, 36 + i * 10, c));

    Font.draw(ctx, 'POWERUPS', 16, 168, COL.accent);
    const keys = Object.keys(POWERUPS);
    keys.forEach((k, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 22 + col * 180;
      const y = 184 + row * 14;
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
    Font.draw(ctx, 'EINSATZ BEENDET', W / 2, 16, COL.bad, { align: 'center', scale: 2, shadow: COL.shadow });
    UI.panel(ctx, 72, 40, W - 144, 150);
    const rows = [
      ['SCHIFF', s.ship, COL.ui],
      ['ERREICHTE WELLE', s.wave + (s.bestWave ? '  NEU!' : ''), s.bestWave ? COL.good : COL.ui],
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
    }

    UI.begin();
    const bw = 140;
    const items = [
      ['NOCHMAL', () => App.startRun(), COL.good],
      ['WERKSTATT', () => App.go('shop')],
      ['HANGAR', () => App.go('hangar')],
      ['HAUPTMENÜ', () => App.go('menu')],
    ];
    items.forEach(([label, fn, color], i) => {
      const x = i % 2 === 0 ? W / 2 - bw - 4 : W / 2 + 4;
      const y = 200 + Math.floor(i / 2) * 22;
      if (UI.button(ctx, label, x, y, bw, 18, { color })) fn();
    });
    UI.end();
  },
};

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
    case 'shield':
      return lvl + (lvl === 1 ? ' SCHILDLADUNG' : ' SCHILDLADUNGEN') + ' ZU BEGINN';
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

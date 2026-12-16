'use strict';
// Schiffsmodule im Einsatz: Auto-Kanone, Flak, Sammeldrohne, Reparaturdrohne,
// Schildgenerator, Raketenwerfer und Orbit-Drohne. Werte je Stufe (Mk I–III).

const MOD_VALUES = {
  autocannon: { cd: [1.6, 1.2, 0.9], dmg: [1, 1, 2] },
  flak: { cd: [2.2, 1.6, 1.1], range: [36, 46, 58] },
  collector: { speed: [70, 100, 140], radius: [90, 150, 999] },
  repair: { lives: [1, 2, 2], shield: [0, 0, 1] },
  shieldgen: { period: [30, 24, 18], cap: [1, 1, 2] },
  rockets: { cd: [4.5, 3.5, 2.6] },
  orbiter: { count: [1, 1, 2], speed: [3.2, 4.4, 4.4] },
};

const Modules = (() => {
  function init(run) {
    const m = {};
    for (const { id, lvl } of run.st.modules) {
      if (!lvl || !MOD_VALUES[id]) continue;
      const i = Math.min(3, lvl) - 1;
      m[id] = { i, t: 0, x: run.p.x, y: run.p.y + 10, side: 1 };
    }
    if (m.autocannon) m.autocannon.t = 1;
    if (m.rockets) m.rockets.t = 2;
    if (m.repair) m.repair.ready = true;
    if (m.orbiter) m.orbiter.hit = [0, 0];
    run.mods = m;
  }

  function has(run, id) {
    return !!(run.mods && run.mods[id]);
  }

  // Nächster Gegner (oder Boss) von einem Punkt aus
  function nearest(run, x, y) {
    let best = null;
    let bestD = Infinity;
    for (const e of run.enemies) {
      if (e.dead || e.cloaked || e.y < 0) continue;
      const d = Math.hypot(e.x + e.w / 2 - x, e.y + e.h / 2 - y);
      if (d < bestD) {
        bestD = d;
        best = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
      }
    }
    const b = run.boss;
    if (b && !b.dying && run.phase === 'fight') {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < bestD) best = { x: b.x, y: b.y };
    }
    return best;
  }

  function update(run, dt) {
    const m = run.mods;
    if (!m) return;
    const p = run.p;
    const alive = run.phase !== 'dead';
    const fighting = run.phase === 'fight';

    // Auto-Kanone: langsamer, gezielter Schuss
    const ac = m.autocannon;
    if (ac && alive) {
      ac.t -= dt;
      if (ac.t <= 0 && fighting) {
        const sx = p.x + ac.side * 7;
        const sy = p.y - 2;
        const tg = nearest(run, sx, sy);
        if (tg) {
          ac.side *= -1;
          ac.t = MOD_VALUES.autocannon.cd[ac.i];
          const a = Math.atan2(tg.y - sy, tg.x - sx);
          const sp = 230;
          run.addBullet(sx, sy, Math.cos(a) * sp, Math.sin(a) * sp, { dmg: MOD_VALUES.autocannon.dmg[ac.i], w: 2, h: 2, color: '#ffd23f' });
          run.parts.push({ x: sx, y: sy, vx: 0, vy: -10, life: 0.15, max: 0.15, color: '#ffffff', size: 2 });
          Audio8.play('flak');
        }
      }
    }

    // Flak: schießt das nächste feindliche Geschoss in Reichweite ab
    const fl = m.flak;
    if (fl && alive) {
      fl.t = Math.max(0, fl.t - dt);
      if (fl.t <= 0) {
        const R = MOD_VALUES.flak.range[fl.i];
        let best = null;
        let bestD = R;
        for (const b of run.eb) {
          if (b.dead) continue;
          const d = Math.hypot(b.x - p.x, b.y - p.y);
          if (d < bestD) {
            bestD = d;
            best = b;
          }
        }
        if (best) {
          fl.t = MOD_VALUES.flak.cd[fl.i];
          run.fx.push({ x1: p.x, y1: p.y - 4, x2: best.x, y2: best.y, life: 0.12, color: '#ffe08a' });
          if (best.kind === 'bomb') run.defuseBomb(best);
          else {
            best.dead = true;
            run.explode(best.x, best.y, '#ffe08a', 5, 30);
          }
          Audio8.play('flak');
        }
      }
    }

    // Sammeldrohne: fliegt zu Münzen und Powerups
    const co = m.collector;
    if (co) {
      const V = MOD_VALUES.collector;
      let target = null;
      if (alive) {
        let bestD = V.radius[co.i];
        for (const d of run.drops) {
          if (d.dead || d.y < 0) continue;
          const dist = Math.hypot(d.x - p.x, d.y - p.y);
          if (dist < bestD && Math.hypot(d.x - p.x, d.y - p.y) > 10) {
            bestD = dist;
            target = d;
          }
        }
      }
      const tx = target ? target.x : p.x - 14;
      const ty = target ? target.y : p.y + 2 + Math.sin(run.time * 3) * 2;
      const dx = tx - co.x;
      const dy = ty - co.y;
      const dist = Math.hypot(dx, dy) || 1;
      const sp = (target ? V.speed[co.i] : Math.max(60, dist * 4)) * dt;
      if (dist <= sp) {
        co.x = tx;
        co.y = ty;
      } else {
        co.x += (dx / dist) * sp;
        co.y += (dy / dist) * sp;
      }
      // eingesammelt wird alles, was die Drohne berührt
      if (alive) {
        for (const d of run.drops) {
          if (!d.dead && Math.abs(d.x - co.x) < 6 && Math.abs(d.y - co.y) < 6) run.collectDrop(d);
        }
      }
    }

    // Reparaturdrohne: folgt dem Schiff, bis sie gebraucht wird
    const rp = m.repair;
    if (rp) {
      if (rp.ready) {
        const tx = p.x + 14;
        const ty = p.y + 3 + Math.sin(run.time * 2.6) * 2;
        rp.x += (tx - rp.x) * Math.min(1, dt * 6);
        rp.y += (ty - rp.y) * Math.min(1, dt * 6);
      } else if (rp.anim > 0) {
        rp.anim -= dt;
        rp.x += (p.x - rp.x) * Math.min(1, dt * 8);
        rp.y += (p.y - rp.y) * Math.min(1, dt * 8);
        if (Math.random() < 0.6) run.parts.push({ x: p.x + rand(-7, 7), y: p.y + rand(-6, 6), vx: 0, vy: -20, life: 0.4, max: 0.4, color: '#4cff7a', size: 1 });
      }
    }

    // Schildgenerator: lädt regelmäßig eine Schildladung auf
    const sg = m.shieldgen;
    if (sg && alive) {
      const period = MOD_VALUES.shieldgen.period[sg.i];
      if (p.shield >= MOD_VALUES.shieldgen.cap[sg.i]) sg.t = 0;
      else {
        sg.t += dt;
        if (sg.t >= period) {
          sg.t = 0;
          p.shield++;
          run.floaters.push({ x: p.x, y: p.y - 12, text: 'SCHILD', color: COL.cyan, life: 0.8 });
          Audio8.play('shield');
        }
      }
    }

    // Raketenwerfer: zielsuchende Rakete mit hohem Schaden
    const rk = m.rockets;
    if (rk && alive) {
      rk.t -= dt;
      if (rk.t <= 0 && fighting && nearest(run, p.x, p.y)) {
        rk.t = MOD_VALUES.rockets.cd[rk.i];
        rk.side *= -1;
        run.addBullet(p.x + rk.side * 5, p.y - 2, rk.side * 40, -110, { dmg: 3, w: 2, h: 4, color: '#ff4d5e', homing: true, turn: 4, life: 4, trail: '#ffd23f' });
        Audio8.play('rocket');
      }
    }

    // Orbit-Drohne: blockt Geschosse, rammt Gegner
    const ob = m.orbiter;
    if (ob) {
      const V = MOD_VALUES.orbiter;
      ob.t += dt * V.speed[ob.i];
      ob.pos = [];
      const n = V.count[ob.i];
      for (let k = 0; k < n; k++) {
        const a = ob.t + (k * Math.PI * 2) / n;
        ob.pos.push({ x: p.x + Math.cos(a) * 17, y: p.y + Math.sin(a) * 13 });
      }
      if (alive) {
        ob.pos.forEach((o, k) => {
          ob.hit[k] = Math.max(0, ob.hit[k] - dt);
          for (const b of run.eb) {
            if (!b.dead && Math.abs(b.x - o.x) < 3 + b.r && Math.abs(b.y - o.y) < 3 + b.r) {
              if (b.kind === 'bomb') run.defuseBomb(b);
              else {
                b.dead = true;
                run.explode(b.x, b.y, COL.cyan, 4, 25);
              }
            }
          }
          if (ob.hit[k] > 0) return;
          for (const e of run.enemies) {
            if (e.dead || e.cloaked) continue;
            if (o.x > e.x - 2 && o.x < e.x + e.w + 2 && o.y > e.y - 2 && o.y < e.y + e.h + 2) {
              run.damageEnemy(e, 1, false);
              ob.hit[k] = 0.5;
              break;
            }
          }
        });
      }
    }
  }

  // Wird aufgerufen, wenn das letzte Leben verloren geht. true = gerettet.
  function onDeath(run) {
    const rp = run.mods && run.mods.repair;
    if (!rp || !rp.ready) return false;
    const p = run.p;
    rp.ready = false;
    rp.anim = 1.2;
    p.lives = MOD_VALUES.repair.lives[rp.i];
    p.shield = Math.max(p.shield, MOD_VALUES.repair.shield[rp.i]);
    p.inv = 3;
    run.flash = 0.4;
    run.eb.length = 0;
    run.showBanner('REPARATURDROHNE!', 'DEIN SCHIFF WURDE GERETTET', COL.good, 2.2);
    Audio8.play('repair');
    return true;
  }

  function drawDrone(ctx, id, x, y) {
    const spr = Sprites.drone(id);
    ctx.drawImage(spr.img, Math.round(x - spr.w / 2), Math.round(y - spr.h / 2));
  }

  function draw(run, ctx) {
    const m = run.mods;
    if (!m || run.phase === 'dead') return;
    const p = run.p;
    // kleine Geschützkuppeln an den Flügeln
    if (m.autocannon || m.rockets) {
      ctx.fillStyle = m.rockets ? '#ff4d5e' : '#ffd23f';
      ctx.fillRect(Math.round(p.x) - 8, Math.round(p.y) - 1, 2, 2);
      ctx.fillRect(Math.round(p.x) + 6, Math.round(p.y) - 1, 2, 2);
    }
    if (m.flak) {
      ctx.fillStyle = '#ffe08a';
      ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y) + 3, 2, 1);
    }
    if (m.collector) drawDrone(ctx, 'collector', m.collector.x, m.collector.y);
    if (m.repair && (m.repair.ready || m.repair.anim > 0)) {
      if (m.repair.ready || Math.floor(m.repair.anim * 16) % 2) drawDrone(ctx, 'repair', m.repair.x, m.repair.y);
    }
    if (m.orbiter && m.orbiter.pos) for (const o of m.orbiter.pos) drawDrone(ctx, 'orbiter', o.x, o.y);
  }

  // Anzeigen unten links neben Leben und Schild
  function drawHud(run, ctx, x) {
    const m = run.mods;
    if (!m) return;
    if (m.repair) {
      Font.draw(ctx, '+', x, H - 10, m.repair.ready ? COL.good : COL.faint);
      x += 8;
    }
    if (m.shieldgen && run.p.shield < MOD_VALUES.shieldgen.cap[m.shieldgen.i]) {
      const f = m.shieldgen.t / MOD_VALUES.shieldgen.period[m.shieldgen.i];
      ctx.fillStyle = COL.faint;
      ctx.fillRect(x, H - 6, 16, 2);
      ctx.fillStyle = COL.cyan;
      ctx.fillRect(x, H - 6, Math.round(16 * f), 2);
    }
  }

  return { init, update, draw, drawHud, onDeath, has };
})();

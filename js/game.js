'use strict';
// Der eigentliche Spielablauf: ein "Run" vom Start bis zum Game Over.
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const PLAYER_Y = H - 24;
const BOSS_SCALE = 2;

class Run {
  constructor() {
    this.st = computeStats();
    const ship = this.st.ship;
    this.ship = ship;
    this.shipSprite = Sprites.ship(ship.id, ship.colors);
    this.p = { x: W / 2, y: PLAYER_Y, lives: this.st.maxLives, inv: 0, cd: 0, shield: this.st.startShield, mv: 0 };
    this.bullets = [];
    this.eb = [];
    this.enemies = [];
    this.drops = [];
    this.parts = [];
    this.floaters = [];
    this.power = { multi: 0, rapid: 0, slow: 0 };
    this.form = null;
    this.boss = null;
    this.courier = null;
    this.laser = null;
    this.wave = 0;
    this.score = 0;
    this.credits = 0;
    this.banked = 0;
    this.kills = 0;
    this.bossKills = 0;
    this.time = 0;
    this.animT = 0;
    this.shake = 0;
    this.flash = 0;
    this.banner = null;
    this.phase = 'intro';
    this.phaseT = 0;
    this.phaseLen = 0;
    this.vacuum = false;
    this.courierT = rand(12, 20);
    this.sinceDrop = 0;
    this.over = false;
    this.summary = null;
    this.touchId = -1;
    this.touchX = 0;
    this.touchPending = 0;
    this.nextWave();
  }

  // ------------------------------------------------------------------ Wellen
  nextWave() {
    this.wave++;
    this.phase = 'intro';
    this.phaseT = 0;
    this.vacuum = false;
    this.eb.length = 0;
    this.laser = null;
    this.vacuumAt = 0;
    if (this.wave % 5 === 0) {
      this.form = null;
      this.spawnBoss();
      this.showBanner('WARNUNG!', 'BOSS: ' + BOSS_NAMES[this.boss.kind], COL.bad, 2.6);
      Audio8.play('warn');
      Audio8.playMusic('boss');
    } else {
      this.boss = null;
      this.spawnFormation();
      const left = 5 - (this.wave % 5);
      this.showBanner('WELLE ' + this.wave, left === 1 ? 'DANACH KOMMT EIN BOSS!' : 'BOSS IN ' + left + ' WELLEN', COL.accent, 1.9);
      Audio8.playMusic('game');
    }
  }

  spawnFormation() {
    const w = this.wave;
    const rows = Math.min(3 + Math.floor((w - 1) / 3), 6);
    const cols = Math.min(6 + Math.floor((w - 1) / 2), 10);
    const pool = ENEMY_ORDER.filter(
      (t) => t === 'drone' || (t === 'brute' && w >= 2) || (t === 'gunner' && w >= 3) || (t === 'diver' && w >= 4) || (t === 'elite' && w >= 7),
    );
    const mid = (cols - 1) / 2;
    const shapes = [
      () => true,
      (r, c) => (r + c) % 2 === 0 || r === rows - 1,
      (r, c) => Math.abs(c - mid) <= ((r + 1) * cols) / (2 * rows) + 0.5,
      (r, c) => Math.abs(c - mid) > 0.6 || r === 0,
    ];
    const keep = shapes[w <= 2 ? 0 : w % 4];
    const hpBonus = Math.floor((w - 1) / 8);
    const cw = 22;
    const ch = 16;
    this.enemies = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!keep(r, c)) continue;
        let idx = Math.floor(((rows - 1 - r) / rows) * pool.length);
        if (Math.random() < 0.12) idx = Math.min(pool.length - 1, idx + 1);
        const type = pool[idx];
        this.enemies.push(this.makeEnemy(type, c * cw, r * ch, hpBonus));
      }
    }
    this.form = {
      x: Math.round((W - ((cols - 1) * cw + 11)) / 2),
      y: -rows * ch - 10,
      ty: 34,
      dir: 1,
      total: this.enemies.length,
      base: Math.min(10 + w * 1.3, 45),
      fireT: 1.2,
    };
  }

  makeEnemy(type, gx, gy, hpBonus) {
    const T = ENEMY_TYPES[type];
    const spr = Sprites.enemy(type, 0);
    return {
      type,
      gx,
      gy,
      x: 0,
      y: -50,
      w: spr.w,
      h: spr.h,
      hp: T.hp + hpBonus,
      flash: 0,
      dive: null,
      shootT: rand(2, 6),
      diveT: rand(3, 9),
      minion: false,
      dead: false,
    };
  }

  spawnBoss() {
    const level = this.wave / 5;
    const kind = (level - 1) % 3;
    const variant = Math.floor((level - 1) / 3) % 3;
    const hp = Math.round((70 + 55 * (level - 1) + 6 * (level - 1) * (level - 1)) * [1, 1.05, 1.25][kind]);
    const spr = Sprites.boss(kind, variant, 0);
    this.enemies = [];
    this.boss = {
      isBoss: true,
      kind,
      variant,
      level,
      x: W / 2,
      y: -40,
      ty: 62,
      w: spr.w * BOSS_SCALE,
      h: spr.h * BOSS_SCALE,
      hp,
      maxHp: hp,
      t: 0,
      flash: 0,
      a1: 2,
      a2: 5,
      a3: 1,
      burst: 0,
      burstT: 0,
      spiralT: 0,
      turret: 1,
      dir: 1,
      dying: 0,
    };
  }

  showBanner(title, sub, color, dur) {
    this.banner = { title, sub, color, t: 0, dur };
  }

  // ------------------------------------------------------------------ Update
  update(dt) {
    this.time += dt;
    this.phaseT += dt;
    const edt = dt * (this.power.slow > 0 ? 0.45 : 1);

    for (const k of Object.keys(this.power)) this.power[k] = Math.max(0, this.power[k] - dt);
    this.shake = Math.max(0, this.shake - dt * 20);
    this.flash = Math.max(0, this.flash - dt * 2);
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }

    this.updatePlayer(dt);
    this.updateBullets(dt);
    this.updateEnemyBullets(edt);
    this.updateEnemies(edt);
    this.updateBoss(edt, dt);
    this.updateCourier(dt);
    this.updateDrops(dt);
    this.updateParticles(dt);
    this.collisions();
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.bullets = this.bullets.filter((b) => !b.dead);
    this.eb = this.eb.filter((b) => !b.dead);
    this.updatePhase();
  }

  updatePhase() {
    if (this.phase === 'intro') {
      const ready = this.boss ? this.boss.y >= this.boss.ty : this.form && this.form.y >= this.form.ty;
      if (ready && this.phaseT > (this.boss ? 2.4 : 1.3)) {
        this.phase = 'fight';
        this.phaseT = 0;
      }
    } else if (this.phase === 'fight') {
      if (!this.boss && this.enemies.length === 0) {
        const bonus = (5 + 5 * this.wave) * this.st.creditMult;
        this.credits += bonus;
        this.showBanner('WELLE ' + this.wave + ' GESCHAFFT!', '+' + Math.floor(bonus) + ' ¤ BONUS', COL.good, 2.1);
        Audio8.play('wave');
        this.phase = 'clear';
        this.phaseT = 0;
        this.phaseLen = 2.3;
        this.vacuumAt = 0;
        this.courier = null;
      }
    } else if (this.phase === 'clear') {
      if (this.phaseT > this.vacuumAt) this.vacuum = true;
      if (this.phaseT > this.phaseLen && !this.drops.some((d) => d.kind === 'coin')) this.nextWave();
      else if (this.phaseT > this.phaseLen + 2) this.nextWave();
    } else if (this.phase === 'dead') {
      if (this.phaseT > 2.6) this.over = true;
    }
  }

  updatePlayer(dt) {
    const p = this.p;
    p.inv = Math.max(0, p.inv - dt);
    if (this.phase === 'dead') return;
    let mv = 0;
    if (Input.isDown('ArrowLeft', 'KeyA')) mv -= 1;
    if (Input.isDown('ArrowRight', 'KeyD')) mv += 1;
    let fire = Input.isDown('Space', 'ArrowUp', 'KeyW') || Save.data.opts.autofire;
    const ptr = Input.pointer;
    let dx = mv * this.st.speed * dt;
    if (ptr.down) {
      fire = true;
      if (ptr.type === 'mouse') {
        // Maus: zum Zeiger fliegen
        const d = ptr.x - p.x;
        mv = Math.abs(d) > 1.5 ? clamp(d / 10, -1, 1) : 0;
        dx = mv * this.st.speed * dt;
      } else {
        // Touch: Das Schiff folgt der Wischbewegung des Fingers – egal, wo er liegt,
        // so verdeckt der Finger das Schiff nicht.
        if (this.touchId !== ptr.downId) {
          this.touchId = ptr.downId;
          this.touchX = ptr.x;
          this.touchPending = 0;
        }
        this.touchPending += (ptr.x - this.touchX) * 1.5;
        this.touchX = ptr.x;
        const max = this.st.speed * 2.5 * dt;
        dx = clamp(this.touchPending, -max, max);
        this.touchPending -= dx;
        mv = Math.sign(dx);
      }
    }
    const nx = clamp(p.x + dx, 8, W - 8);
    if (nx !== p.x + dx) this.touchPending = 0;
    p.mv = mv;
    p.x = nx;
    p.cd -= dt;
    if (fire && p.cd <= 0) {
      this.fire();
      p.cd = this.st.delay * (this.power.rapid > 0 ? 0.5 : 1);
    }
  }

  fire() {
    const p = this.p;
    const st = this.st;
    const ship = this.ship;
    const add = (dx, deg, o = {}) => {
      const a = (deg * Math.PI) / 180;
      const sp = o.speed || st.bspeed;
      this.bullets.push({
        x: p.x + dx,
        y: p.y - 6,
        vx: Math.sin(a) * sp,
        vy: -Math.cos(a) * sp,
        speed: sp,
        dmg: st.dmg,
        pierce: st.pierce,
        w: o.w || 2,
        h: o.h || 5,
        color: o.color || ship.shot,
        homing: !!o.homing,
        life: 3,
        hits: null,
        dead: false,
      });
    };
    switch (ship.pattern) {
      case 'twin':
        add(-4, 0);
        add(4, 0);
        break;
      case 'spread':
        add(0, 0);
        add(-3, -12);
        add(3, 12);
        break;
      case 'lance':
        add(0, 0, { w: 3, h: 8 });
        break;
      case 'homing':
        add(-5, -25, { homing: true, h: 4 });
        add(5, 25, { homing: true, h: 4 });
        break;
      case 'nova':
        add(0, 0);
        add(-3, -9);
        add(3, 9);
        add(-5, -20);
        add(5, 20);
        break;
      default:
        add(0, 0);
    }
    if (this.power.multi > 0) {
      add(-5, -16, { color: POWERUPS.multi.color });
      add(5, 16, { color: POWERUPS.multi.color });
    }
    Audio8.play('shoot');
  }

  updateBullets(dt) {
    for (const b of this.bullets) {
      if (b.homing) {
        b.life -= dt;
        const tg = b.target;
        if (!tg || (tg.isBoss ? tg !== this.boss || tg.dying : tg.dead)) b.target = this.findTarget(b);
        if (b.target) {
          const t = b.target;
          const tx = t.isBoss ? t.x : t.x + t.w / 2;
          const ty = t.isBoss ? t.y : t.y + t.h / 2;
          const want = Math.atan2(ty - b.y, tx - b.x);
          let cur = Math.atan2(b.vy, b.vx);
          let diff = want - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          cur += clamp(diff, -5 * dt, 5 * dt);
          b.vx = Math.cos(cur) * b.speed;
          b.vy = Math.sin(cur) * b.speed;
        }
        if (Math.random() < 0.5) this.parts.push({ x: b.x, y: b.y + 2, vx: 0, vy: 10, life: 0.2, max: 0.2, color: '#ff9a3c', size: 1 });
        if (b.life <= 0) b.dead = true;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -10 || b.y > H + 10 || b.x < -10 || b.x > W + 10) b.dead = true;
    }
  }

  findTarget(b) {
    let best = null;
    let bestD = Infinity;
    for (const e of this.enemies) {
      if (e.dead || e.y < -5) continue;
      const d = Math.hypot(e.x + e.w / 2 - b.x, e.y + e.h / 2 - b.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (this.boss && !this.boss.dying) {
      const d = Math.hypot(this.boss.x - b.x, this.boss.y - b.y);
      if (d < bestD) best = this.boss;
    }
    return best;
  }

  updateEnemyBullets(edt) {
    for (const b of this.eb) {
      b.x += b.vx * edt;
      b.y += b.vy * edt;
      if (b.y > H + 6 || b.y < -20 || b.x < -10 || b.x > W + 10) b.dead = true;
    }
  }

  enemyShoot(x, y, aimed, speedMul = 1) {
    const spd = Math.min(150, 75 + this.wave * 3) * speedMul;
    if (aimed) {
      const a = Math.atan2(this.p.y - y, this.p.x - x);
      this.eb.push({ x, y, vx: Math.cos(a) * spd * 0.9, vy: Math.sin(a) * spd * 0.9, r: 2, color: '#ff5ce1', kind: 'orb', dead: false });
    } else {
      this.eb.push({ x, y, vx: 0, vy: spd, r: 1, color: '#ff7a7a', kind: 'shot', dead: false });
    }
    Audio8.play('eshoot');
  }

  updateEnemies(edt) {
    const f = this.form;
    this.animT += edt;
    const fighting = this.phase === 'fight';
    if (f) {
      if (this.phase === 'intro') {
        f.y = Math.min(f.ty, f.y + 70 * edt);
      } else if (fighting || this.phase === 'dead') {
        let minG = Infinity;
        let maxG = -Infinity;
        let maxY = -Infinity;
        let alive = 0;
        for (const e of this.enemies) {
          if (e.minion || e.dead) continue;
          alive++;
          minG = Math.min(minG, e.gx);
          maxG = Math.max(maxG, e.gx);
          if (!e.dive) maxY = Math.max(maxY, e.gy + e.h);
        }
        if (alive > 0) {
          const speed = Math.min(f.base * (1 + (1 - alive / f.total) * 2.2), 95);
          f.x += f.dir * speed * edt;
          if (f.dir > 0 && f.x + maxG + 11 > W - 6) {
            f.x = W - 17 - maxG;
            f.dir = -1;
            f.y += 7;
          } else if (f.dir < 0 && f.x + minG < 6) {
            f.x = 6 - minG;
            f.dir = 1;
            f.y += 7;
          }
          if (maxY > -Infinity && f.y + maxY > this.p.y - 10) {
            f.y -= 60;
            if (fighting) {
              this.hurtPlayer();
              this.showBanner('DURCHBRUCH!', 'FORMATION ZURÜCKGEDRÄNGT', COL.bad, 1.4);
            }
          }
        }
        if (fighting) {
          f.fireT -= edt;
          if (f.fireT <= 0) {
            f.fireT = Math.max(0.35, 1.5 - this.wave * 0.06) * rand(0.6, 1.4);
            const front = new Map();
            for (const e of this.enemies) {
              if (e.dive || e.dead) continue;
              const cur = front.get(e.gx);
              if (!cur || cur.gy < e.gy) front.set(e.gx, e);
            }
            const list = [...front.values()];
            if (list.length) {
              const e = list[Math.floor(Math.random() * list.length)];
              this.enemyShoot(e.x + 5, e.y + e.h, false);
            }
          }
        }
      }
    }

    let diving = 0;
    for (const e of this.enemies) if (e.dive && !e.minion) diving++;
    const maxDivers = 1 + Math.floor(this.wave / 5);

    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - edt);
      if (e.dive) this.updateDive(e, edt);
      else if (f) {
        e.x = f.x + e.gx;
        e.y = f.y + e.gy;
      }
      if (!fighting || e.dead) continue;
      if (e.type === 'gunner' && !e.dive) {
        e.shootT -= edt;
        if (e.shootT <= 0) {
          e.shootT = rand(3, 6) / (1 + this.wave * 0.04);
          this.enemyShoot(e.x + 5, e.y + e.h, true);
        }
      }
      if (e.type === 'diver' && !e.dive && f) {
        e.diveT -= edt;
        if (e.diveT <= 0 && diving < maxDivers) {
          diving++;
          this.startDive(e);
        } else if (e.diveT <= 0) {
          e.diveT = rand(1, 3);
        }
      }
    }
  }

  startDive(e) {
    e.dive = { t: 0, phase: 'down', vy: 90 + this.wave * 2, sx: 60 + this.wave, shot: false };
  }

  updateDive(e, edt) {
    const d = e.dive;
    d.t += edt;
    if (d.phase === 'down') {
      const cx = e.x + e.w / 2;
      e.x += clamp((this.p.x - cx) / 40, -1, 1) * d.sx * edt + Math.sin(d.t * 6) * 30 * edt;
      e.x = clamp(e.x, 2, W - e.w - 2);
      e.y += d.vy * edt;
      if (!d.shot && e.y > 110 && this.phase === 'fight') {
        d.shot = true;
        this.enemyShoot(e.x + 5, e.y + e.h, true);
      }
      if (e.y > H + 12) {
        if (e.minion || !this.form) {
          e.dead = true;
        } else {
          d.phase = 'return';
          e.y = -14;
          e.x = this.form.x + e.gx;
        }
      }
    } else {
      const tx = this.form.x + e.gx;
      const ty = this.form.y + e.gy;
      const dx = tx - e.x;
      const dy = ty - e.y;
      const dist = Math.hypot(dx, dy);
      const sp = 120 * edt;
      if (dist <= sp + 0.5) {
        e.x = tx;
        e.y = ty;
        e.dive = null;
        e.diveT = rand(4, 9);
      } else {
        e.x += (dx / dist) * sp;
        e.y += (dy / dist) * sp;
      }
    }
  }

  // ------------------------------------------------------------------ Boss
  updateBoss(edt, dt) {
    const b = this.boss;
    if (!b) return;
    b.flash = Math.max(0, b.flash - dt);
    if (b.dying > 0) {
      b.dying += dt;
      if (Math.random() < 0.35) {
        const x = b.x + rand(-b.w / 2, b.w / 2);
        const y = b.y + rand(-b.h / 2, b.h / 2);
        this.explode(x, y, Math.random() < 0.5 ? '#ffd23f' : '#ff4d5e', 10, 70);
        Audio8.play('kill');
        this.addShake(3);
      }
      if (b.dying > 1.8) {
        this.explode(b.x, b.y, '#ffffff', 60, 140);
        this.explode(b.x, b.y, '#ffd23f', 40, 100);
        Audio8.play('boom');
        this.addShake(10);
        this.flash = 0.6;
        this.boss = null;
      }
      return;
    }
    if (this.phase === 'intro') {
      b.y = Math.min(b.ty, b.y + 40 * edt);
      return;
    }
    b.t += edt;
    if (this.phase !== 'fight') return;
    const lvl = b.level;
    const enraged = b.hp < b.maxHp * 0.5;
    const sp = 1 + 0.08 * (lvl - 1) + (enraged ? 0.25 : 0);
    const bs = Math.min(85 + lvl * 7, 150);
    const shoot = (x, y, ang, speed = bs, color = '#ff5ce1') => {
      this.eb.push({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: 2, color, kind: 'orb', dead: false });
    };
    const aim = (x, y) => Math.atan2(this.p.y - y, this.p.x - x);
    const bottom = b.y + b.h / 2 - 4;

    if (b.kind === 0) {
      // Wächter: Fächerschüsse, ruft Drohnen herbei
      b.x = W / 2 + Math.sin(b.t * 0.7 * sp) * 120;
      b.y = b.ty + Math.sin(b.t * 1.3) * 6;
      b.a1 -= edt * sp;
      if (b.a1 <= 0) {
        b.a1 = 1.7;
        const n = Math.min(5 + (enraged ? 2 : 0) + Math.floor(lvl / 3) * 2, 11);
        const spread = 1.25;
        for (let i = 0; i < n; i++) shoot(b.x, bottom, Math.PI / 2 - spread / 2 + (spread * i) / (n - 1), bs, '#b78cff');
        Audio8.play('eshoot');
      }
      b.a2 -= edt;
      if (b.a2 <= 0) {
        b.a2 = enraged ? 4 : 6;
        const count = 2 + (enraged ? 1 : 0) + Math.floor(lvl / 4);
        for (let i = 0; i < count; i++) this.spawnMinion(b.x - 20 + (40 * i) / Math.max(1, count - 1), b.y);
      }
      if (enraged) {
        b.a3 -= edt * sp;
        if (b.a3 <= 0) {
          b.a3 = 1.1;
          shoot(b.x, b.y, aim(b.x, b.y), bs * 1.2, '#ff4d5e');
        }
      }
    } else if (b.kind === 1) {
      // Krake: gezielte Salven und Sprinkler-Spirale
      b.x = W / 2 + Math.sin(b.t * 0.9) * 110;
      b.y = b.ty + Math.sin(b.t * 1.8) * 14;
      b.a1 -= edt * sp;
      if (b.a1 <= 0) {
        b.a1 = 1.4;
        b.burst = 3 + (enraged ? 2 : 0);
        b.burstT = 0;
      }
      if (b.burst > 0) {
        b.burstT -= edt;
        if (b.burstT <= 0) {
          b.burst--;
          b.burstT = 0.12;
          shoot(b.x, bottom, aim(b.x, bottom), bs * 1.1, '#ff5ce1');
          Audio8.play('eshoot');
        }
      }
      b.a2 -= edt;
      if (b.a2 <= 0) {
        b.a2 = enraged ? 5 : 7;
        b.spiralT = 2.2;
      }
      if (b.spiralT > 0) {
        b.spiralT -= edt;
        b.a3 -= edt;
        if (b.a3 <= 0) {
          b.a3 = enraged ? 0.07 : 0.09;
          const s = Math.sin(b.t * 3) * 1.2;
          shoot(b.x, b.y + 8, Math.PI / 2 + s, bs * 0.8, '#5ee7ff');
          shoot(b.x, b.y + 8, Math.PI / 2 - s, bs * 0.8, '#5ee7ff');
        }
      }
    } else {
      // Festung: Geschütztürme, Laser und (wütend) Bombenregen
      if (!this.laser) {
        b.x += b.dir * (30 + lvl * 3) * sp * edt;
        if (b.x > W - 50) {
          b.x = W - 50;
          b.dir = -1;
        } else if (b.x < 50) {
          b.x = 50;
          b.dir = 1;
        }
      }
      b.a1 -= edt * sp;
      if (b.a1 <= 0) {
        b.a1 = 0.55;
        b.turret *= -1;
        const tx = b.x + b.turret * 22;
        shoot(tx - 2, bottom, Math.PI / 2, bs, '#ff9a3c');
        shoot(tx + 2, bottom, Math.PI / 2, bs, '#ff9a3c');
        Audio8.play('eshoot');
      }
      b.a2 -= edt;
      if (b.a2 <= 0 && !this.laser) {
        b.a2 = enraged ? 5 : 7;
        this.laser = { t: 0, warn: 1.1, fire: 0.8, w: 10 };
        Audio8.play('charge');
      }
      if (this.laser) {
        const L = this.laser;
        L.t += edt;
        if (L.t < L.warn) b.x += clamp(this.p.x - b.x, -70 * edt, 70 * edt);
        if (L.t >= L.warn && !L.fired) {
          L.fired = true;
          Audio8.play('laser');
          this.addShake(4);
        }
        if (L.t > L.warn + L.fire) this.laser = null;
      }
      if (enraged) {
        b.a3 -= edt;
        if (b.a3 <= 0) {
          b.a3 = 0.3;
          shoot(rand(10, W - 10), -4, Math.PI / 2, bs * 0.7, '#ffd23f');
        }
      }
    }
  }

  spawnMinion(x, y) {
    const e = this.makeEnemy('diver', 0, 0, Math.floor(this.wave / 10));
    e.x = clamp(x - 5, 2, W - 13);
    e.y = y;
    e.minion = true;
    this.startDive(e);
    this.enemies.push(e);
  }

  // ------------------------------------------------------------------ Kurier
  updateCourier(dt) {
    if (this.courier) {
      const c = this.courier;
      c.x += c.vx * dt;
      c.flash = Math.max(0, c.flash - dt);
      if (c.x < -30 || c.x > W + 30) this.courier = null;
      return;
    }
    if (this.phase !== 'fight' || this.boss) return;
    this.courierT -= dt;
    if (this.courierT <= 0) {
      this.courierT = rand(18, 30);
      const dir = Math.random() < 0.5 ? 1 : -1;
      this.courier = { x: dir > 0 ? -20 : W + 20, y: 15, vx: dir * 65, hp: 2, flash: 0 };
    }
  }

  // ------------------------------------------------------------------ Drops
  dropCoins(x, y, total, maxPieces = 6) {
    total = Math.max(1, Math.round(total));
    const pieces = Math.min(maxPieces, total);
    const base = Math.floor(total / pieces);
    let rest = total - base * pieces;
    for (let i = 0; i < pieces; i++) {
      const value = base + (rest-- > 0 ? 1 : 0);
      this.drops.push({ kind: 'coin', x, y, vx: rand(-30, 30), vy: rand(-60, -15), value, t: rand(0, 1) });
    }
  }

  dropPower(x, y, type) {
    this.drops.push({ kind: 'pow', type: type || randomPowerup(), x, y, vx: 0, vy: 30, t: 0 });
  }

  updateDrops(dt) {
    const p = this.p;
    const alive = this.phase !== 'dead';
    for (const d of this.drops) {
      d.t += dt;
      const dx = p.x - d.x;
      const dy = p.y - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      const pullR = d.kind === 'coin' ? this.st.magnet : this.st.magnet * 0.5;
      if (alive && (dist < pullR || (this.vacuum && d.kind === 'coin'))) {
        const sp = this.vacuum ? 280 : 170;
        d.x += (dx / dist) * sp * dt;
        d.y += (dy / dist) * sp * dt;
      } else {
        d.vy = Math.min(d.vy + 120 * dt, d.kind === 'coin' ? 60 : 38);
        d.vx *= 0.97;
        d.x = clamp(d.x + d.vx * dt, 3, W - 3);
        d.y += d.vy * dt;
      }
      if (alive && Math.abs(dx) < 9 && Math.abs(dy) < 9) {
        d.dead = true;
        if (d.kind === 'coin') {
          const v = d.value * this.st.creditMult;
          this.credits += v;
          this.floaters.push({ x: d.x, y: d.y - 6, text: '+' + Math.max(1, Math.round(v)), color: COL.accent, life: 0.6 });
          Audio8.play('coin');
        } else {
          this.applyPower(d.type);
        }
      }
      if (d.y > H + 8) d.dead = true;
    }
    this.drops = this.drops.filter((d) => !d.dead);
  }

  applyPower(type) {
    const P = POWERUPS[type];
    const p = this.p;
    let text = P.name;
    switch (type) {
      case 'multi':
      case 'rapid':
      case 'slow':
        this.power[type] = POWER_BASE_TIME[type] * this.st.powerMult;
        break;
      case 'shield':
        p.shield = Math.min(3, p.shield + 1);
        break;
      case 'bomb':
        this.bomb();
        break;
      case 'life':
        if (p.lives < this.st.maxLives) p.lives++;
        else {
          const v = 30 * this.st.creditMult;
          this.credits += v;
          text = 'LEBEN VOLL: +' + Math.round(v) + ' ¤';
        }
        break;
    }
    this.floaters.push({ x: p.x, y: p.y - 14, text, color: P.color, life: 1.2 });
    Audio8.play(type === 'bomb' ? 'bomb' : 'power');
  }

  bomb() {
    this.flash = 0.7;
    this.addShake(8);
    for (const b of this.eb) this.explode(b.x, b.y, b.color, 2, 30);
    this.eb.length = 0;
    for (const e of this.enemies) if (!e.dead && e.y > -10) this.damageEnemy(e, 3, false);
    const b = this.boss;
    if (b && !b.dying && this.phase === 'fight') {
      b.hp -= Math.ceil(b.maxHp * 0.08);
      b.flash = 0.2;
      if (b.hp <= 0) this.bossDefeated();
    }
  }

  // ------------------------------------------------------------------ Treffer
  collisions() {
    const p = this.p;
    // Spielerschüsse
    for (const b of this.bullets) {
      if (b.dead) continue;
      for (const e of this.enemies) {
        if (e.dead || (b.hits && b.hits.includes(e))) continue;
        if (b.x + b.w / 2 > e.x && b.x - b.w / 2 < e.x + e.w && b.y - b.h / 2 < e.y + e.h && b.y + b.h / 2 > e.y) {
          this.damageEnemy(e, b.dmg, true);
          if (b.pierce > 0) {
            b.pierce--;
            (b.hits || (b.hits = [])).push(e);
          } else {
            b.dead = true;
            break;
          }
        }
      }
      if (b.dead) continue;
      const c = this.courier;
      if (c && Math.abs(b.x - c.x) < 9 && Math.abs(b.y - (c.y + 3)) < 5) {
        b.dead = true;
        c.hp -= b.dmg;
        c.flash = 0.08;
        Audio8.play('hit');
        if (c.hp <= 0) this.killCourier();
        continue;
      }
      const bo = this.boss;
      if (bo && !bo.dying && this.phase === 'fight' && Math.abs(b.x - bo.x) < bo.w * 0.42 && Math.abs(b.y - bo.y) < bo.h * 0.45) {
        b.dead = true;
        let dmg = b.dmg;
        if (Math.random() < this.st.crit) {
          dmg *= 2;
          this.parts.push({ x: b.x, y: b.y, vx: 0, vy: -20, life: 0.3, max: 0.3, color: '#ffffff', size: 2 });
        }
        bo.hp -= dmg;
        bo.flash = 0.06;
        this.score += 5;
        this.parts.push({ x: b.x, y: b.y, vx: rand(-30, 30), vy: rand(-40, 0), life: 0.25, max: 0.25, color: '#ffd23f', size: 1 });
        Audio8.play('hit');
        if (bo.hp <= 0) this.bossDefeated();
      }
    }

    if (this.phase === 'dead') return;
    // Gegnerschüsse
    for (const b of this.eb) {
      if (Math.abs(b.x - p.x) < 4 + b.r && Math.abs(b.y - p.y) < 4 + b.r + (b.kind === 'shot' ? 2 : 0)) {
        b.dead = true;
        this.hurtPlayer();
      }
    }
    // Sturzflieger rammen
    for (const e of this.enemies) {
      if (e.dead || !e.dive) continue;
      if (Math.abs(e.x + e.w / 2 - p.x) < 9 && Math.abs(e.y + e.h / 2 - p.y) < 8) {
        this.damageEnemy(e, 99, false);
        this.hurtPlayer();
      }
    }
    // Laser
    const L = this.laser;
    if (L && L.fired && this.boss && Math.abs(p.x - this.boss.x) < L.w / 2 + 3) this.hurtPlayer();
  }

  damageEnemy(e, dmg, canCrit) {
    if (canCrit && Math.random() < this.st.crit) {
      dmg *= 2;
      Audio8.play('crit');
      this.floaters.push({ x: e.x + 5, y: e.y - 4, text: '!', color: '#ffffff', life: 0.4 });
    }
    e.hp -= dmg;
    e.flash = 0.08;
    if (e.hp <= 0) this.killEnemy(e);
    else Audio8.play('hit');
  }

  killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    const T = ENEMY_TYPES[e.type];
    const w = this.wave;
    this.kills++;
    this.score += Math.round(T.pts * (1 + (w - 1) * 0.1));
    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2;
    this.explode(cx, cy, Sprites.ENEMY_PAL[e.type].a, 12, 60);
    Audio8.play('kill');
    if (e.minion) {
      if (Math.random() < 0.3) this.dropCoins(cx, cy, 1 + Math.floor(w / 10), 2);
      return;
    }
    if (Math.random() < 0.7) this.dropCoins(cx, cy, T.coin * (1 + (w - 1) * 0.15), 3);
    this.sinceDrop++;
    const chance = this.st.dropChance * (e.type === 'elite' ? 2 : 1);
    if (Math.random() < chance || this.sinceDrop >= 28) {
      this.sinceDrop = 0;
      this.dropPower(cx, cy);
    }
  }

  killCourier() {
    const c = this.courier;
    this.courier = null;
    this.score += 150 + this.wave * 10;
    this.explode(c.x, c.y + 3, '#ffd23f', 20, 80);
    this.floaters.push({ x: c.x, y: c.y + 8, text: 'KURIER!', color: COL.accent, life: 1 });
    Audio8.play('kill');
    this.dropPower(c.x, c.y + 4);
    this.dropCoins(c.x, c.y + 4, 8 * (1 + (this.wave - 1) * 0.15), 5);
  }

  bossDefeated() {
    const b = this.boss;
    if (!b || b.dying) return;
    b.dying = 0.001;
    b.hp = 0;
    this.bossKills++;
    this.score += 1000 * b.level;
    const bonus = 120 * b.level * this.st.creditMult;
    this.credits += bonus;
    this.laser = null;
    this.eb.length = 0;
    for (const e of this.enemies) if (!e.dead) this.killEnemy(e);
    this.dropCoins(b.x, b.y, 40 * b.level * (1 + (this.wave - 1) * 0.1), 14);
    this.dropPower(b.x - 14, b.y);
    this.dropPower(b.x + 14, b.y);
    this.showBanner('BOSS BESIEGT!', '+' + Math.floor(bonus) + ' ¤ BELOHNUNG', COL.good, 3);
    Audio8.play('victory');
    Audio8.playMusic('game');
    this.phase = 'clear';
    this.phaseT = 0;
    this.phaseLen = 3.4;
    this.vacuumAt = 1.6;
  }

  hurtPlayer() {
    const p = this.p;
    if (p.inv > 0 || this.phase === 'dead') return;
    if (p.shield > 0) {
      p.shield--;
      p.inv = 1;
      this.addShake(3);
      this.explode(p.x, p.y, '#5ee7ff', 14, 50);
      Audio8.play('shield');
      return;
    }
    p.lives--;
    p.inv = 2;
    this.addShake(7);
    this.flash = 0.35;
    this.explode(p.x, p.y, '#ffffff', 16, 70);
    this.explode(p.x, p.y, this.ship.colors.b, 16, 50);
    this.eb.length = 0;
    this.power.multi = 0;
    this.power.rapid = 0;
    Audio8.play('hurt');
    if (p.lives <= 0) {
      this.phase = 'dead';
      this.phaseT = 0;
      this.laser = null;
      this.explode(p.x, p.y, '#ffd23f', 40, 110);
      this.explode(p.x, p.y, '#ff4d5e', 30, 80);
      Audio8.stopMusic();
      Audio8.play('boom');
      setTimeout(() => Audio8.play('gameover'), 700);
    }
  }

  // ------------------------------------------------------------------ Effekte
  explode(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(0.2, 1) * speed;
      const life = rand(0.25, 0.7);
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, color, size: Math.random() < 0.3 ? 2 : 1 });
    }
    if (this.parts.length > 700) this.parts.splice(0, this.parts.length - 700);
  }

  addShake(v) {
    if (Save.data.opts.shake) this.shake = Math.max(this.shake, v);
  }

  updateParticles(dt) {
    for (const q of this.parts) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= 0.96;
      q.vy *= 0.96;
      q.life -= dt;
    }
    this.parts = this.parts.filter((q) => q.life > 0);
    for (const f of this.floaters) {
      f.y -= 22 * dt;
      f.life -= dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    if (this.floaters.length > 40) this.floaters.splice(0, this.floaters.length - 40);
  }

  // ------------------------------------------------------------------ Ergebnis
  // Zahlt die Credits auf das Konto ein (auch teilweise, z. B. beim Schließen der Seite).
  bankPartial() {
    const now = Math.floor(this.credits);
    if (now > this.banked) {
      Save.data.credits += now - this.banked;
      this.banked = now;
      Save.save();
    }
  }

  finish() {
    if (this.summary) return this.summary;
    const cleared = Math.max(0, this.wave - 1);
    const survival = Math.floor(10 * Math.pow(cleared, 1.5) * this.st.creditMult);
    const collected = Math.floor(this.credits);
    const total = collected + survival;
    const d = Save.data;
    d.credits += total - this.banked;
    this.banked = total;
    d.stats.runs++;
    d.stats.kills += this.kills;
    d.stats.bosses += this.bossKills;
    d.stats.earned += total;
    const bestWave = this.wave > d.best.wave;
    const bestScore = this.score > d.best.score;
    if (bestWave) d.best.wave = this.wave;
    if (bestScore) d.best.score = this.score;
    Save.save();
    this.summary = {
      wave: this.wave,
      score: this.score,
      kills: this.kills,
      bosses: this.bossKills,
      collected,
      survival,
      total,
      bestWave,
      bestScore,
      ship: this.ship.name,
    };
    return this.summary;
  }

  // ------------------------------------------------------------------ Zeichnen
  draw(ctx) {
    ctx.save();
    if (this.shake > 0) ctx.translate(Math.round(rand(-this.shake, this.shake)), Math.round(rand(-this.shake, this.shake)));

    const frame = Math.floor(this.animT * 2.5) % 2;
    // Gegner
    for (const e of this.enemies) {
      const spr = Sprites.enemy(e.type, frame);
      ctx.drawImage(e.flash > 0 ? spr.white : spr.img, Math.round(e.x), Math.round(e.y));
    }
    // Boss
    const b = this.boss;
    if (b) {
      const spr = Sprites.boss(b.kind, b.variant, Math.floor(this.time * 3) % 2);
      const blink = b.dying > 0 && Math.floor(b.dying * 15) % 2 === 0;
      ctx.drawImage(b.flash > 0 || blink ? spr.white : spr.img, Math.round(b.x - b.w / 2), Math.round(b.y - b.h / 2), b.w, b.h);
    }
    // Kurier
    if (this.courier) {
      const c = this.courier;
      const spr = Sprites.courier(Math.floor(this.time * 6) % 2);
      ctx.drawImage(c.flash > 0 ? spr.white : spr.img, Math.round(c.x - spr.w / 2), Math.round(c.y));
    }
    // Laser
    if (this.laser && b) {
      const L = this.laser;
      const lx = Math.round(b.x);
      const top = Math.round(b.y + b.h / 2 - 2);
      if (!L.fired) {
        if (Math.floor(L.t * 12) % 2 === 0) {
          ctx.fillStyle = '#ff4d5e';
          ctx.fillRect(lx, top, 1, H - top);
        }
        const r = Math.round((1 - L.t / L.warn) * 8) + 2;
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(lx - r, top - 1, r * 2 + 1, 2);
      } else {
        const wob = Math.floor(this.time * 30) % 2;
        ctx.fillStyle = '#ff4d5e';
        ctx.fillRect(lx - L.w / 2 - wob, top, L.w + wob * 2, H - top);
        ctx.fillStyle = '#ffd0d8';
        ctx.fillRect(lx - L.w / 2 + 2, top, L.w - 4, H - top);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(lx - 1, top, 3, H - top);
      }
    }
    // Drops
    for (const d of this.drops) {
      if (d.kind === 'coin') {
        const spr = Sprites.coin(Math.floor((this.time + d.t) * 6) % 2, d.value >= 5);
        ctx.drawImage(spr.img, Math.round(d.x - 2), Math.round(d.y - 2));
      } else {
        drawCapsule(ctx, d.x, d.y, d.type, this.time);
      }
    }
    // Spielerschüsse
    for (const s of this.bullets) {
      ctx.fillStyle = s.color;
      ctx.fillRect(Math.round(s.x - s.w / 2), Math.round(s.y - s.h / 2), s.w, s.h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(s.x - s.w / 2), Math.round(s.y - s.h / 2), s.w, 1);
    }
    // Gegnerschüsse
    for (const s of this.eb) {
      if (s.kind === 'shot') {
        const zig = Math.floor((this.time * 12 + s.x) % 2);
        ctx.fillStyle = s.color;
        ctx.fillRect(Math.round(s.x - 1 + zig), Math.round(s.y - 3), 2, 3);
        ctx.fillRect(Math.round(s.x - zig), Math.round(s.y), 2, 3);
      } else {
        ctx.fillStyle = s.color;
        ctx.fillRect(Math.round(s.x - 2), Math.round(s.y - 1), 4, 2);
        ctx.fillRect(Math.round(s.x - 1), Math.round(s.y - 2), 2, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(s.x - 1), Math.round(s.y - 1), 1, 1);
      }
    }
    // Spieler
    const p = this.p;
    if (this.phase !== 'dead' && !(p.inv > 0 && Math.floor(p.inv * 12) % 2 === 0)) {
      const spr = this.shipSprite;
      const sx = Math.round(p.x - spr.w / 2);
      const sy = Math.round(p.y - spr.h / 2);
      // Triebwerksflamme
      const fl = 1 + Math.floor(Math.random() * 3);
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(Math.round(p.x) - 1, sy + spr.h, 2, fl);
      ctx.fillStyle = '#ff6b3c';
      ctx.fillRect(Math.round(p.x) - 1, sy + spr.h + fl, 2, 1);
      ctx.drawImage(spr.img, sx, sy);
      if (p.shield > 0) drawRing(ctx, p.x, p.y, 11, this.time, p.shield);
    }
    // Partikel
    for (const q of this.parts) {
      ctx.globalAlpha = Math.min(1, (q.life / q.max) * 1.5);
      ctx.fillStyle = q.color;
      ctx.fillRect(Math.round(q.x), Math.round(q.y), q.size, q.size);
    }
    ctx.globalAlpha = 1;
    for (const f of this.floaters) {
      Font.draw(ctx, f.text, f.x, f.y, f.color, { align: 'center', shadow: COL.shadow });
    }
    ctx.restore();

    if (this.flash > 0) {
      ctx.globalAlpha = Math.min(0.6, this.flash);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    this.drawHud(ctx);
  }

  drawHud(ctx) {
    const p = this.p;
    // Pause-Knopf (für Touch-Geräte ohne Tastatur)
    ctx.fillStyle = COL.faint;
    ctx.fillRect(3, 2, 9, 9);
    ctx.fillStyle = COL.ui;
    ctx.fillRect(5, 4, 2, 5);
    ctx.fillRect(8, 4, 2, 5);
    Font.draw(ctx, String(this.score).padStart(6, '0'), 16, 3, COL.ui, { shadow: COL.shadow });
    Font.draw(ctx, 'WELLE ' + this.wave, W / 2, 3, this.wave % 5 === 0 ? COL.bad : COL.accent, { align: 'center', shadow: COL.shadow });
    Font.draw(ctx, Math.floor(this.credits) + ' ¤', W - 4, 3, COL.accent, { align: 'right', shadow: COL.shadow });

    // Leben & Schild
    let x = 4;
    for (let i = 0; i < this.st.maxLives; i++) {
      Font.draw(ctx, '♥', x, H - 10, i < p.lives ? COL.bad : COL.faint);
      x += 7;
    }
    for (let i = 0; i < p.shield; i++) {
      Font.draw(ctx, '■', x + 3, H - 10, COL.cyan);
      x += 7;
    }

    // Aktive Powerups
    let px = W - 6;
    for (const k of ['slow', 'rapid', 'multi']) {
      const t = this.power[k];
      if (t <= 0) continue;
      const max = POWER_BASE_TIME[k] * this.st.powerMult;
      const P = POWERUPS[k];
      const bw = 24;
      px -= bw;
      ctx.fillStyle = COL.faint;
      ctx.fillRect(px, H - 5, bw, 2);
      ctx.fillStyle = P.color;
      ctx.fillRect(px, H - 5, Math.ceil((bw * t) / max), 2);
      drawCapsule(ctx, px + 4, H - 11, k, this.time, true);
      px -= 6;
    }

    // Boss-Lebensbalken
    const b = this.boss;
    if (b && !b.dying) {
      const bw = 200;
      const bx = Math.round((W - bw) / 2);
      ctx.fillStyle = '#000000';
      ctx.fillRect(bx - 1, 12, bw + 2, 6);
      ctx.fillStyle = '#3a1020';
      ctx.fillRect(bx, 13, bw, 4);
      ctx.fillStyle = b.hp < b.maxHp * 0.5 ? COL.bad : '#ff9a3c';
      ctx.fillRect(bx, 13, Math.ceil((bw * Math.max(0, b.hp)) / b.maxHp), 4);
      Font.draw(ctx, BOSS_NAMES[b.kind] + ' LV ' + b.level, W / 2, 20, COL.ui, { align: 'center', shadow: COL.shadow });
    }

    // Banner
    const bn = this.banner;
    if (bn && Math.floor(bn.t * 8) % 2 === 0 || (bn && bn.t > 0.5)) {
      const y = 108;
      Font.draw(ctx, bn.title, W / 2, y, bn.color, { align: 'center', scale: 2, shadow: COL.shadow });
      if (bn.sub) Font.draw(ctx, bn.sub, W / 2, y + 22, COL.ui, { align: 'center', shadow: COL.shadow });
    }
  }
}

// Powerup-Kapsel mit Buchstabe
function drawCapsule(ctx, x, y, type, time, small) {
  const P = POWERUPS[type];
  x = Math.round(x) - 4;
  y = Math.round(y) - 4;
  const pulse = !small && Math.floor(time * 6) % 2 === 0;
  ctx.fillStyle = pulse ? '#ffffff' : P.color;
  ctx.fillRect(x + 1, y, 7, 9);
  ctx.fillRect(x, y + 1, 9, 7);
  ctx.fillStyle = '#0b0b1a';
  ctx.fillRect(x + 1, y + 1, 7, 7);
  Font.draw(ctx, P.letter, x + 2, y + 1, P.color);
}

// Pixeliger Schutzschild-Ring
function drawRing(ctx, cx, cy, r, time, strength) {
  ctx.fillStyle = strength >= 2 ? '#b8f5ff' : '#5ee7ff';
  const n = 36;
  for (let i = 0; i < n; i++) {
    if ((i + Math.floor(time * 10)) % 6 === 0) continue;
    const a = (i / n) * Math.PI * 2;
    ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * (r - 2)), 1, 1);
  }
}

'use strict';
// Der eigentliche Spielablauf: ein Einsatz in einem Sektor (4 Wellen + Boss) oder im
// endlosen Tiefraum.
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const PLAYER_Y = H - 24;
const BOSS_SCALE = 2;

// Hinweise, die in der ersten Welle eines Sektors zur Spezialeinheit erscheinen
const SPECIAL_HINTS = {
  splitter: 'TEILER ZERFALLEN BEIM ABSCHUSS IN SPLITTER',
  cloaker: 'GETARNTE TARNJÄGER SIND UNVERWUNDBAR',
  shieldbearer: 'SCHILDTRÄGER: ERST DEN SCHILD BRECHEN',
  bomber: 'BOMBER: SCHIESS DIE BOMBEN AB!',
  phaser: 'PHASENSPRINGER TELEPORTIEREN SICH',
};
// Wie dicht die Spezialeinheit ihre Reihe füllt (jede n-te Position)
const SPECIAL_EVERY = { splitter: 1, cloaker: 2, shieldbearer: 2, bomber: 3, phaser: 3 };

class Run {
  constructor(sector = 1) {
    this.sector = sector;
    this.endless = sector === ENDLESS;
    this.stage = 0; // Welle innerhalb des Einsatzes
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
    this.completed = false;
    this.completeAfterClear = false;
    this.freed = null; // befreiter Händler (Animation)
    this.fx = []; // kurze Effekte (z. B. Flak-Leuchtspur)
    Modules.init(this);
    if (!this.endless) Backdrop.set(this.def().theme);
    this.nextWave();
  }

  // Sektor-Daten der aktuellen Welle (im Tiefraum wechseln die Sektoren alle 5 Wellen)
  def() {
    if (!this.endless) return SECTORS[this.sector - 1];
    const block = Math.floor(Math.max(0, this.stage - 1) / 5);
    return SECTORS[block % SECTORS.length];
  }

  // ------------------------------------------------------------------ Wellen
  nextWave() {
    this.stage++;
    // Schwierigkeit: Sektor 1 = Wellen 1–5, Sektor 5 = 21–25, Tiefraum ab 26
    this.wave = this.endless ? 25 + this.stage : (this.sector - 1) * 5 + this.stage;
    const def = this.def();
    if (this.endless) Backdrop.set(def.theme);
    this.phase = 'intro';
    this.phaseT = 0;
    this.vacuum = false;
    this.eb.length = 0;
    this.laser = null;
    this.vacuumAt = 0;
    if (this.stage % 5 === 0) {
      this.form = null;
      this.spawnBoss();
      this.showBanner('WARNUNG!', 'BOSS: ' + BOSS_NAMES[this.boss.kind], COL.bad, 2.6);
      Audio8.play('warn');
      Audio8.playMusic('boss');
    } else {
      this.boss = null;
      this.spawnFormation();
      const k = this.stage % 5;
      let title = 'WELLE ' + k + '/5';
      let sub = k === 4 ? 'DANACH KOMMT DER BOSS!' : 'BOSS IN ' + (5 - k) + ' WELLEN';
      let sub2 = '';
      if (this.endless) title = 'TIEFRAUM - WELLE ' + this.stage;
      if (k === 1) {
        sub = (this.endless ? 'GEBIET: ' : 'SEKTOR ' + this.sector + ': ') + def.name;
        sub2 = SPECIAL_HINTS[def.special] || '';
      }
      this.showBanner(title, sub, COL.accent, k === 1 ? 2.8 : 1.9, sub2);
      Audio8.playMusic('game');
    }
  }

  spawnFormation() {
    const w = this.wave;
    const rows = Math.min(3 + Math.floor((w - 1) / 3), 6);
    const cols = Math.min(6 + Math.floor((w - 1) / 2), 10);
    const def = this.def();
    const k = ((this.stage - 1) % 5) + 1;
    let pool;
    if (this.endless) pool = ENEMY_ORDER.slice();
    else pool = ENEMY_ORDER.filter((t) => def.pool[t] && def.pool[t] <= k);
    const special = def.special;
    const specialRow = rows >= 4 ? 1 : 0;
    const every = SPECIAL_EVERY[special] || 2;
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
        let type;
        if (r === specialRow && c % every === 0) {
          type = special;
        } else {
          let idx = Math.floor(((rows - 1 - r) / rows) * pool.length);
          if (Math.random() < 0.12) idx = Math.min(pool.length - 1, idx + 1);
          type = pool[idx];
        }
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
    const shield = 3 + Math.floor(this.wave / 10);
    return {
      // Zustände der Spezialeinheiten
      cloaked: false,
      cloakA: 1,
      cloakT: rand(1, 3),
      shield: type === 'shieldbearer' ? shield : 0,
      shieldMax: shield,
      shieldT: 0,
      shieldHit: 0,
      bombT: rand(2, 5),
      seed: rand(0, 6.3),
      phaseT: rand(2.5, 5),
      blink: 0,
      free: false,
      escort: false,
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
    let kind;
    let level;
    let variant;
    if (this.endless) {
      const block = Math.floor((this.stage - 1) / 5);
      kind = block % 5;
      level = 6 + block;
      variant = 1 + (Math.floor(block / 5) % 2);
    } else {
      kind = this.def().boss;
      level = this.sector;
      variant = 0;
    }
    const hp = Math.round((70 + 55 * (level - 1) + 6 * (level - 1) * (level - 1)) * [1, 1.05, 1.15, 1.25, 1.4][kind]);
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
      ringRot: 0,
      phase: 1,
      baseX: W / 2,
      blinkT: 9,
      escortT: 4,
    };
  }

  showBanner(title, sub, color, dur, sub2 = '') {
    this.banner = { title, sub, sub2, color, t: 0, dur };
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
    Modules.update(this, dt);
    if (this.freed) {
      // Händler-Kapsel: sinkt kurz aus dem Wrack, winkt und fliegt dann davon
      const f = this.freed;
      f.t += dt;
      if (f.t < 1.4) f.y += (f.y0 + 26 - f.y) * Math.min(1, dt * 3);
      else f.y -= Math.min(75, (f.t - 1.4) * 55) * dt;
      f.x += Math.sin(f.t * 2.4) * 10 * dt;
      if (Math.random() < 0.6) this.parts.push({ x: f.x + rand(-2, 2), y: f.y + 10, vx: rand(-8, 8), vy: rand(20, 50), life: 0.4, max: 0.4, color: '#ffd23f', size: 1 });
    }
    for (const f of this.fx) f.life -= dt;
    this.fx = this.fx.filter((f) => f.life > 0);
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
        const label = this.endless ? 'WELLE ' + this.stage : 'WELLE ' + this.stage + '/5';
        this.showBanner(label + ' GESCHAFFT!', '+' + Math.floor(bonus) + ' ¤ BONUS', COL.good, 2.1);
        Audio8.play('wave');
        this.phase = 'clear';
        this.phaseT = 0;
        this.phaseLen = 2.3;
        this.vacuumAt = 0;
        this.courier = null;
      }
    } else if (this.phase === 'clear') {
      if (this.phaseT > this.vacuumAt) this.vacuum = true;
      const done = (this.phaseT > this.phaseLen && !this.drops.some((d) => d.kind === 'coin')) || this.phaseT > this.phaseLen + 2;
      if (done && this.completeAfterClear) {
        this.completed = true;
        this.over = true;
      } else if (done) {
        this.nextWave();
      }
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

  // Zusätzliches Spielergeschoss (z. B. von Modulen)
  addBullet(x, y, vx, vy, o = {}) {
    this.bullets.push({
      x,
      y,
      vx,
      vy,
      speed: Math.hypot(vx, vy),
      dmg: o.dmg || 1,
      pierce: 0,
      w: o.w || 2,
      h: o.h || 2,
      color: o.color || '#ffd23f',
      homing: !!o.homing,
      turn: o.turn || 5,
      trail: o.trail,
      life: o.life || 3,
      hits: null,
      dead: false,
    });
  }

  updateBullets(dt) {
    for (const b of this.bullets) {
      if (b.homing) {
        b.life -= dt;
        const tg = b.target;
        if (!tg || (tg.isBoss ? tg !== this.boss || tg.dying : tg.dead || tg.cloaked)) b.target = this.findTarget(b);
        if (b.target) {
          const t = b.target;
          const tx = t.isBoss ? t.x : t.x + t.w / 2;
          const ty = t.isBoss ? t.y : t.y + t.h / 2;
          const want = Math.atan2(ty - b.y, tx - b.x);
          let cur = Math.atan2(b.vy, b.vx);
          let diff = want - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turn = (b.turn || 5) * dt;
          cur += clamp(diff, -turn, turn);
          b.vx = Math.cos(cur) * b.speed;
          b.vy = Math.sin(cur) * b.speed;
        }
        if (Math.random() < 0.5) this.parts.push({ x: b.x, y: b.y + 2, vx: 0, vy: 10, life: 0.2, max: 0.2, color: b.trail || '#ff9a3c', size: 1 });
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
      if (e.dead || e.cloaked || e.y < -5) continue;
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
      if (b.dead) continue;
      b.x += b.vx * edt;
      b.y += b.vy * edt;
      if (b.kind === 'bomb') {
        b.fuse -= edt;
        if (b.fuse <= 0 || b.y > H * 0.68) this.burstBomb(b);
      }
      if (b.y > H + 6 || b.y < -20 || b.x < -10 || b.x > W + 10) b.dead = true;
    }
  }

  // Bombe zerplatzt in Splitter
  burstBomb(b) {
    b.dead = true;
    const n = 8;
    const sp = 55 + this.wave;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.2;
      this.eb.push({ x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2, color: '#ff9a3c', kind: 'orb', dead: false });
    }
    this.explode(b.x, b.y, '#ff9a3c', 12, 50);
    Audio8.play('kill');
  }

  // Bombe wird abgeschossen (ohne Splitter)
  defuseBomb(b) {
    b.dead = true;
    this.score += 15;
    this.explode(b.x, b.y, '#ffd23f', 8, 40);
    Audio8.play('hit');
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
          if (e.minion || e.free || e.dead) continue;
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
              if (e.dive || e.dead || e.free || e.minion || e.cloaked) continue;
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
      e.shieldHit = Math.max(0, e.shieldHit - edt);
      e.cloakA += ((e.cloaked ? 0.12 : 1) - e.cloakA) * Math.min(1, edt * 8);
      if (e.dive) this.updateDive(e, edt);
      else if (e.free) {
        e.x = clamp(e.x + Math.cos(this.time * 1.3 + e.seed) * 22 * edt, 6, W - e.w - 6);
        e.y += Math.sin(this.time * 2.2 + e.seed) * 8 * edt;
      }
      else if (f) {
        e.x = f.x + e.gx;
        e.y = f.y + e.gy;
      }
      if (!fighting || e.dead) continue;
      this.updateSpecial(e, edt);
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

  // Verhalten der Spezialeinheiten
  updateSpecial(e, edt) {
    if (e.type === 'cloaker') {
      e.cloakT -= edt;
      if (e.cloakT <= 0) {
        e.cloaked = !e.cloaked;
        e.cloakT = e.cloaked ? rand(1.6, 2.4) : rand(2.2, 3.2);
        if (!e.cloaked) this.enemyShoot(e.x + 5, e.y + e.h, true);
      }
    } else if (e.type === 'shieldbearer') {
      if (e.shield <= 0) {
        e.shieldT -= edt;
        if (e.shieldT <= 0) e.shield = e.shieldMax;
      }
    } else if (e.type === 'bomber') {
      e.bombT -= edt;
      if (e.bombT <= 0 && !e.dive) {
        e.bombT = rand(4, 7) / (1 + this.wave * 0.02);
        this.eb.push({ x: e.x + 5, y: e.y + e.h + 2, vx: 0, vy: 38 + this.wave * 0.6, r: 3, color: '#ff9a3c', kind: 'bomb', fuse: rand(1.3, 2.0), dead: false });
        Audio8.play('eshoot');
      }
    } else if (e.type === 'phaser') {
      if (e.blink > 0) {
        e.blink -= edt;
        if (e.blink <= 0) {
          // nach dem Auftauchen: Fächer auf den Spieler
          const x = e.x + 5;
          const y = e.y + e.h;
          const a = Math.atan2(this.p.y - y, this.p.x - x);
          const sp = Math.min(150, 75 + this.wave * 3) * 0.85;
          for (const o of [-0.22, 0, 0.22]) this.eb.push({ x, y, vx: Math.cos(a + o) * sp, vy: Math.sin(a + o) * sp, r: 2, color: '#b78cff', kind: 'orb', dead: false });
          Audio8.play('eshoot');
        }
      }
      e.phaseT -= edt;
      if (e.phaseT <= 0) {
        e.phaseT = rand(3.5, 6);
        this.teleport(e);
      }
    }
  }

  teleport(e) {
    this.explode(e.x + 5, e.y + 4, '#b78cff', 10, 40);
    e.free = true;
    e.dive = null;
    e.x = rand(8, W - 19);
    e.y = rand(36, 130);
    e.blink = 0.4;
    Audio8.play('warp');
  }

  startDive(e) {
    e.dive = { t: 0, phase: 'down', vy: 90 + this.wave * 2, sx: 60 + this.wave, shot: false };
  }

  updateDive(e, edt) {
    const d = e.dive;
    d.t += edt;
    if (d.phase === 'down') {
      const cx = e.x + e.w / 2;
      if (d.kick) {
        e.x += d.kick * edt;
        d.kick *= Math.pow(0.2, edt);
      }
      e.x += clamp((this.p.x - cx) / 40, -1, 1) * d.sx * edt + Math.sin(d.t * 6) * 30 * edt;
      e.x = clamp(e.x, 2, W - e.w - 2);
      e.y += d.vy * edt;
      if (!d.shot && !d.noShot && e.y > 110 && this.phase === 'fight') {
        d.shot = true;
        this.enemyShoot(e.x + 5, e.y + e.h, true);
      }
      if (e.y > H + 12) {
        if (e.minion || e.free || !this.form) {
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

    const enraged2 = b.hp < b.maxHp * 0.25;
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
    } else if (b.kind === 2) {
      // Kerkermeister: rotierende Geschossringe, Seitenkanonen, Begleitjäger
      b.x = W / 2 + Math.sin(b.t * 0.5 * sp) * 95;
      b.y = b.ty + Math.sin(b.t * 1.1) * 8;
      b.ringRot += edt * 0.9;
      b.a1 -= edt * sp;
      if (b.a1 <= 0) {
        b.a1 = 2.6;
        const n = enraged ? 16 : 12;
        for (let i = 0; i < n; i++) shoot(b.x, b.y, b.ringRot + (i / n) * Math.PI * 2, bs * 0.62, '#5ee7ff');
        Audio8.play('eshoot');
      }
      b.a2 -= edt * sp;
      if (b.a2 <= 0) {
        b.a2 = 1.3;
        b.turret *= -1;
        const tx = b.x + b.turret * 24;
        shoot(tx, bottom, aim(tx, bottom), bs * 1.05, '#ffd23f');
      }
      b.escortT -= edt;
      if (b.escortT <= 0) {
        b.escortT = enraged ? 7 : 9;
        const have = this.enemies.filter((e) => e.escort && !e.dead).length;
        for (let i = have; i < Math.min(3, have + 2); i++) this.spawnEscort(b.x + (i % 2 ? 30 : -30), b.y + 10);
      }
    } else if (b.kind === 3) {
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
        this.startLaser(1.1, 0.8, 10);
      }
      this.updateLaser(edt, 70);
      if (enraged) {
        b.a3 -= edt;
        if (b.a3 <= 0) {
          b.a3 = 0.3;
          shoot(rand(10, W - 10), -4, Math.PI / 2, bs * 0.7, '#ffd23f');
        }
      }
    } else {
      // Schlund: drei Phasen je nach verbleibender Hülle
      const ph = enraged2 ? 3 : enraged ? 2 : 1;
      if (ph !== b.phase) {
        b.phase = ph;
        b.a1 = 1;
        b.a2 = 2;
        this.floaters.push({ x: b.x, y: b.y + 20, text: 'PHASE ' + ph, color: COL.bad, life: 1.2 });
        Audio8.play('warn');
      }
      if (!this.laser) b.baseX += Math.sin(b.t * 0.6) * 60 * edt;
      b.baseX = clamp(b.baseX, 60, W - 60);
      b.x = b.baseX + Math.sin(b.t * 1.7) * 10;
      b.y = b.ty + Math.sin(b.t * 1.2) * 8;
      // gelegentlicher Sprung
      b.blinkT -= edt;
      if (b.blinkT <= 0 && !this.laser) {
        b.blinkT = rand(8, 12) / sp;
        this.explode(b.x, b.y, '#b78cff', 24, 80);
        b.baseX = clamp(this.p.x + rand(-90, 90), 60, W - 60);
        b.x = b.baseX;
        this.explode(b.x, b.y, '#b78cff', 24, 80);
        Audio8.play('warp');
      }
      // Spirale + gezielte Schüsse (alle Phasen)
      b.a1 -= edt * sp;
      if (b.a1 <= 0) {
        b.a1 = ph === 1 ? 0.14 : 0.11;
        b.ringRot += 0.42;
        shoot(b.x, b.y + 6, b.ringRot, bs * 0.7, '#b78cff');
        shoot(b.x, b.y + 6, b.ringRot + Math.PI, bs * 0.7, '#b78cff');
      }
      b.a3 -= edt * sp;
      if (b.a3 <= 0) {
        b.a3 = ph === 3 ? 1.2 : 1.8;
        shoot(b.x, bottom, aim(b.x, bottom), bs * 1.15, '#ff4d5e');
        shoot(b.x - 10, bottom, aim(b.x - 10, bottom), bs * 1.15, '#ff4d5e');
        shoot(b.x + 10, bottom, aim(b.x + 10, bottom), bs * 1.15, '#ff4d5e');
      }
      // Phase 2+: Fächer und Phasenspringer
      if (ph >= 2) {
        b.a2 -= edt;
        if (b.a2 <= 0) {
          b.a2 = ph === 3 ? 6 : 7;
          const n = 9;
          for (let i = 0; i < n; i++) shoot(b.x, bottom, Math.PI / 2 - 0.7 + (1.4 * i) / (n - 1), bs * 0.9, '#ff5ce1');
          if (this.enemies.filter((e) => !e.dead).length < 4) {
            for (const dx of [-40, 40]) {
              const e = this.makeEnemy('phaser', 0, 0, Math.floor(this.wave / 10));
              e.x = clamp(b.x + dx, 8, W - 19);
              e.y = b.y + 14;
              e.free = true;
              e.escort = true;
              e.phaseT = rand(1, 2);
              this.enemies.push(e);
            }
          }
        }
      }
      // Phase 3: Strahl
      if (ph === 3) {
        b.a4 = (b.a4 === undefined ? 3 : b.a4) - edt;
        if (b.a4 <= 0 && !this.laser) {
          b.a4 = 6.5;
          this.startLaser(1.0, 1.0, 14);
        }
      }
      this.updateLaser(edt, 60, (dx) => (b.baseX += dx));
    }
  }

  // Laser, der vom Boss aus senkrecht nach unten feuert (Festung, Schlund)
  startLaser(warn, fire, w) {
    this.laser = { t: 0, warn, fire, w, fired: false };
    Audio8.play('charge');
  }

  updateLaser(edt, track, move) {
    const L = this.laser;
    const b = this.boss;
    if (!L || !b) return;
    L.t += edt;
    if (L.t < L.warn) {
      const dx = clamp(this.p.x - b.x, -track * edt, track * edt);
      if (move) move(dx);
      else b.x += dx;
    }
    if (L.t >= L.warn && !L.fired) {
      L.fired = true;
      Audio8.play('laser');
      this.addShake(4);
    }
    if (L.t > L.warn + L.fire) this.laser = null;
  }

  // Begleitjäger des Kerkermeisters: schweben frei und schießen gezielt
  spawnEscort(x, y) {
    const e = this.makeEnemy('gunner', 0, 0, Math.floor(this.wave / 10));
    e.x = clamp(x - 5, 8, W - 19);
    e.y = y;
    e.free = true;
    e.escort = true;
    e.minion = true;
    this.enemies.push(e);
    this.explode(e.x + 5, e.y + 4, '#5ee7ff', 8, 30);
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
      if (alive && Math.abs(dx) < 9 && Math.abs(dy) < 9) this.collectDrop(d);
      if (d.y > H + 8) d.dead = true;
    }
    this.drops = this.drops.filter((d) => !d.dead);
  }

  collectDrop(d) {
    if (d.dead) return;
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
        if (e.dead || e.cloaked || (b.hits && b.hits.includes(e))) continue;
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
      for (const q of this.eb) {
        if (q.kind === 'bomb' && !q.dead && Math.abs(b.x - q.x) < 4 + b.w / 2 && Math.abs(b.y - q.y) < 4 + b.h / 2) {
          this.defuseBomb(q);
          b.dead = true;
          break;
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
      if (b.dead) continue;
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
    if (e.dead) return;
    if (e.cloaked && dmg < 50) return;
    if (e.shield > 0 && dmg < 50) {
      e.shield -= dmg;
      e.shieldHit = 0.15;
      if (e.shield <= 0) {
        e.shield = 0;
        e.shieldT = rand(5, 6);
        this.explode(e.x + 5, e.y + e.h + 2, '#5ee7ff', 10, 40);
        Audio8.play('shield');
      } else Audio8.play('hit');
      return;
    }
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
    if (e.type === 'splitter' && !this.noSplit) {
      for (const dir of [-1, 1]) {
        const m = this.makeEnemy('splitling', 0, 0, 0);
        m.x = clamp(cx - 3 + dir * 4, 2, W - 10);
        m.y = cy - 2;
        m.minion = true;
        this.startDive(m);
        m.dive.kick = dir * 90;
        m.dive.noShot = true;
        m.dive.vy *= 0.8;
        this.enemies.push(m);
      }
    }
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
    this.noSplit = true;
    for (const e of this.enemies) if (!e.dead) this.killEnemy(e);
    this.noSplit = false;
    this.dropCoins(b.x, b.y, 40 * b.level * (1 + (this.wave - 1) * 0.1), 14);
    this.dropPower(b.x - 14, b.y);
    this.dropPower(b.x + 14, b.y);
    this.phase = 'clear';
    this.phaseT = 0;
    this.phaseLen = 3.4;
    this.vacuumAt = 1.6;
    Audio8.play('victory');
    if (!this.endless) {
      this.completeAfterClear = true;
      Audio8.stopMusic();
      if (b.kind === 2 && Save.data.progress < 3) {
        // Kerkermeister besiegt: der Händler wird aus seinem Käfig befreit
        this.freed = { x: b.x, y: b.y, y0: b.y, t: 0 };
        this.phaseLen = 4.6;
        this.showBanner('HÄNDLER BEFREIT!', 'ER FLIEGT ZU DEINER BASIS', COL.accent, 4);
        return;
      }
      this.showBanner('SEKTOR GESICHERT!', '+' + Math.floor(bonus) + ' ¤ BELOHNUNG', COL.good, 3.4);
      return;
    }
    this.showBanner('BOSS BESIEGT!', '+' + Math.floor(bonus) + ' ¤ BELOHNUNG', COL.good, 3);
    Audio8.playMusic('game');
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
    if (p.lives <= 0 && Modules.onDeath(this)) return;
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
    const d = Save.data;
    // Überlebensbonus: jede überstandene Welle zählt nach ihrer Schwierigkeit
    const cleared = this.completed ? this.stage : Math.max(0, this.stage - 1);
    const base = this.wave - this.stage;
    let survival = 0;
    for (let i = 1; i <= cleared; i++) survival += 6 + 3 * (base + i);
    survival = Math.floor(survival * this.st.creditMult);
    // Sektorbonus beim Abschluss
    const firstClear = this.completed && !this.endless && this.sector > d.progress;
    const sectorBonus = this.completed ? Math.floor((firstClear ? 150 : 40) * this.sector * this.st.creditMult) : 0;
    const collected = Math.floor(this.credits);
    const total = collected + survival + sectorBonus;
    d.credits += total - this.banked;
    this.banked = total;
    d.stats.runs++;
    d.stats.kills += this.kills;
    d.stats.bosses += this.bossKills;
    d.stats.earned += total;
    if (firstClear) {
      d.progress = this.sector;
      if (this.sector === 1) d.modules.autocannon = Math.max(1, d.modules.autocannon || 0);
      if (this.sector === 3) d.buildings.trader = Math.max(1, d.buildings.trader || 0);
    }
    const bestWave = this.endless && this.stage > d.best.wave;
    const bestScore = this.score > d.best.score;
    if (bestWave) d.best.wave = this.stage;
    if (bestScore) d.best.score = this.score;
    Save.save();
    this.summary = {
      sector: this.sector,
      endless: this.endless,
      completed: this.completed,
      firstClear,
      unlocks: firstClear ? SECTORS[this.sector - 1].rewards : [],
      stage: this.stage,
      cleared,
      wave: this.stage,
      score: this.score,
      kills: this.kills,
      bosses: this.bossKills,
      collected,
      survival,
      sectorBonus,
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
      const ex = Math.round(e.x);
      const ey = Math.round(e.y);
      if (e.cloakA < 0.98) {
        // Tarnung: fast unsichtbar mit Flimmern
        ctx.globalAlpha = e.cloakA;
        ctx.drawImage(spr.img, ex, ey);
        ctx.globalAlpha = 1;
        if (e.cloaked && Math.random() < 0.3) {
          ctx.fillStyle = '#9fb8ff';
          ctx.fillRect(ex + Math.floor(Math.random() * e.w), ey + Math.floor(Math.random() * e.h), 1, 1);
        }
        continue;
      }
      if (e.blink > 0 && Math.floor(e.blink * 20) % 2 === 0) continue;
      ctx.drawImage(e.flash > 0 ? spr.white : spr.img, ex, ey);
      if (e.shield > 0) {
        // Energieschild als Bogen unter dem Schildträger
        ctx.fillStyle = e.shieldHit > 0 ? '#ffffff' : e.shield >= e.shieldMax ? '#5ee7ff' : '#3a9fc0';
        const cx = ex + e.w / 2;
        const cy = ey + e.h - 1;
        for (let i = -6; i <= 6; i++) {
          const a = (i / 6) * 1.25;
          ctx.fillRect(Math.round(cx + Math.sin(a) * 9) - 1, Math.round(cy + Math.cos(a) * 5), 2, 1);
        }
      }
    }
    // Boss
    const b = this.boss;
    if (b) {
      const spr = Sprites.boss(b.kind, b.variant, Math.floor(this.time * 3) % 2);
      const blink = b.dying > 0 && Math.floor(b.dying * 15) % 2 === 0;
      ctx.drawImage(b.flash > 0 || blink ? spr.white : spr.img, Math.round(b.x - b.w / 2), Math.round(b.y - b.h / 2), b.w, b.h);
    }
    // Befreiter Händler
    if (this.freed) {
      const spr = Sprites.pod();
      const fx = Math.round(this.freed.x);
      const fy = Math.round(this.freed.y);
      ctx.drawImage(spr.img, fx - spr.w, fy - spr.h, spr.w * 2, spr.h * 2);
      if (Math.floor(this.time * 10) % 2) {
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(fx - 1, fy + spr.h, 3, 4);
      }
      if (this.freed.t > 0.6 && this.freed.t < 2.6) Font.draw(ctx, 'DANKE!', fx, fy - spr.h - 10, COL.good, { align: 'center', shadow: COL.shadow });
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
      if (s.kind === 'bomb') {
        const bx = Math.round(s.x);
        const by = Math.round(s.y);
        ctx.fillStyle = '#7a4a2a';
        ctx.fillRect(bx - 2, by - 3, 5, 7);
        ctx.fillRect(bx - 3, by - 2, 7, 5);
        ctx.fillStyle = '#ff9a3c';
        ctx.fillRect(bx - 1, by - 1, 2, 2);
        ctx.fillStyle = Math.floor(s.fuse * (s.fuse < 0.6 ? 16 : 6)) % 2 ? '#ffffff' : '#ff4d5e';
        ctx.fillRect(bx, by - 5, 1, 2);
      } else if (s.kind === 'shot') {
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
    Modules.draw(this, ctx);
    for (const f of this.fx) {
      ctx.globalAlpha = Math.min(1, f.life * 8);
      ctx.fillStyle = f.color;
      const n = 6;
      for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(f.x1 + ((f.x2 - f.x1) * i) / n), Math.round(f.y1 + ((f.y2 - f.y1) * i) / n), 1, 1);
    }
    ctx.globalAlpha = 1;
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
    // dunkler Streifen hinter der oberen Anzeige (lesbar auf hellen Hintergründen)
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, 12);
    ctx.globalAlpha = 1;
    // Pause-Knopf (für Touch-Geräte ohne Tastatur)
    ctx.fillStyle = COL.faint;
    ctx.fillRect(3, 2, 9, 9);
    ctx.fillStyle = COL.ui;
    ctx.fillRect(5, 4, 2, 5);
    ctx.fillRect(8, 4, 2, 5);
    Font.draw(ctx, String(this.score).padStart(6, '0'), 16, 3, COL.ui, { shadow: COL.shadow });
    const label = this.endless ? 'TIEFRAUM ' + this.stage : 'S' + this.sector + ' WELLE ' + Math.min(5, this.stage) + '/5';
    Font.draw(ctx, label, W / 2, 3, this.stage % 5 === 0 ? COL.bad : COL.accent, { align: 'center', shadow: COL.shadow });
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
    Modules.drawHud(this, ctx, x + 6);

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
      if (bn.sub2) Font.draw(ctx, bn.sub2, W / 2, y + 34, COL.dim, { align: 'center', shadow: COL.shadow });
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

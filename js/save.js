'use strict';
// Spielstand: wird im Browser (localStorage) gespeichert. Läuft das Spiel als
// Claude-Artefakt, wird er zusätzlich serverseitig pro Person gesichert.
const Save = (() => {
  const KEY = 'sternenwacht.save.v1';
  const CODE_PREFIX = 'STW1-';

  const defaults = () => ({
    v: 2,
    credits: 0,
    upgrades: {},
    ships: ['spatz'],
    ship: 'spatz',
    best: { wave: 0, score: 0 }, // wave = beste Welle im Tiefraum
    stats: { runs: 0, kills: 0, bosses: 0, earned: 0 },
    opts: { sound: true, music: true, shake: true, autofire: false },
    progress: 0, // Anzahl gesicherter Sektoren (0–5)
    buildings: {}, // Gebäude-ID -> Stufe
    modules: {}, // Modul-ID -> Mk-Stufe
    loadout: {}, // Schiff-ID -> [Modul-ID oder null, …]
    mineT: 0, // Zeitpunkt, ab dem die Mine fördert
    flags: {}, // einmalige Hinweise
    savedAt: 0,
  });

  const level = (v, max) => Math.max(0, Math.min(max, Math.floor(num(v, 0))));

  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const bool = (v, d) => (typeof v === 'boolean' ? v : d);

  // Übernimmt nur bekannte Felder mit gültigen Typen, damit alte oder kaputte
  // Spielstände das Spiel nicht zum Absturz bringen.
  function sanitize(raw) {
    const d = defaults();
    if (!raw || typeof raw !== 'object') return d;
    d.credits = Math.max(0, Math.floor(num(raw.credits, 0)));
    if (raw.upgrades && typeof raw.upgrades === 'object') {
      for (const k of Object.keys(raw.upgrades)) {
        const lvl = num(raw.upgrades[k], 0);
        if (lvl > 0) d.upgrades[k] = Math.floor(lvl);
      }
    }
    if (Array.isArray(raw.ships)) {
      d.ships = raw.ships.filter((s) => typeof s === 'string');
      if (!d.ships.includes('spatz')) d.ships.unshift('spatz');
    }
    if (typeof raw.ship === 'string' && d.ships.includes(raw.ship)) d.ship = raw.ship;
    if (raw.best) {
      d.best.wave = num(raw.best.wave, 0);
      d.best.score = num(raw.best.score, 0);
    }
    if (raw.stats) for (const k of Object.keys(d.stats)) d.stats[k] = num(raw.stats[k], 0);
    if (raw.opts) for (const k of Object.keys(d.opts)) d.opts[k] = bool(raw.opts[k], d.opts[k]);
    d.savedAt = num(raw.savedAt, 0);

    // Kampagne und Basis (ab Version 2)
    d.progress = level(raw.progress, SECTORS.length);
    if (raw.buildings) for (const b of BUILDINGS) if (raw.buildings[b.id]) d.buildings[b.id] = level(raw.buildings[b.id], 3);
    if (raw.modules) for (const m of MODULES) if (raw.modules[m.id]) d.modules[m.id] = level(raw.modules[m.id], 3);
    if (raw.loadout && typeof raw.loadout === 'object') {
      for (const ship of SHIPS) {
        const list = raw.loadout[ship.id];
        if (Array.isArray(list)) d.loadout[ship.id] = list.slice(0, 4).map((m) => (typeof m === 'string' && MODULE_BY_ID[m] ? m : null));
      }
    }
    d.mineT = num(raw.mineT, 0);
    if (raw.flags && typeof raw.flags === 'object') for (const k of Object.keys(raw.flags)) d.flags[k] = !!raw.flags[k];

    // Umstellung alter Spielstände (Version 1, Endlosmodus): Credits, Upgrades und
    // Schiffe bleiben; das entfallene Upgrade "Startschild" wird erstattet.
    if (num(raw.v, 1) < 2) {
      const shield = level(d.upgrades.shield, 2);
      d.credits += [0, 600, 3100][shield];
      d.best.wave = 0;
    }
    delete d.upgrades.shield;
    return d;
  }

  const api = {
    data: defaults(),
    onExternalLoad: null,
    load() {
      try {
        const s = localStorage.getItem(KEY);
        if (s) this.data = sanitize(JSON.parse(s));
      } catch (e) {
        /* localStorage nicht verfügbar */
      }
    },
    save() {
      this.data.savedAt = Date.now();
      writeLocal(this.data);
      cloudPush();
    },
    reset() {
      const opts = this.data.opts;
      this.data = defaults();
      this.data.opts = opts;
      this.save();
    },
    initCloud,

    // Spielstand als Text-Code, um ihn auf ein anderes Gerät mitzunehmen.
    exportCode() {
      const bytes = new TextEncoder().encode(JSON.stringify(this.data));
      let bin = '';
      for (const b of bytes) bin += String.fromCharCode(b);
      return CODE_PREFIX + btoa(bin);
    },

    // Lädt einen Code. Die Optionen (Ton usw.) dieses Geräts bleiben erhalten.
    importCode(code) {
      try {
        code = String(code).replace(/\s+/g, '');
        if (!code.startsWith(CODE_PREFIX)) return false;
        const bin = atob(code.slice(CODE_PREFIX.length));
        const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
        if (!raw || typeof raw !== 'object' || typeof raw.credits !== 'number') return false;
        const opts = this.data.opts;
        this.data = sanitize(raw);
        this.data.opts = opts;
        this.save();
        return true;
      } catch (e) {
        return false;
      }
    },
  };

  function writeLocal(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) {
      /* ignorieren */
    }
  }

  // ---------- Optionale Server-Sicherung (nur im Claude-Artefakt) ----------
  let cloud = null;
  let writing = false;
  let pending = false;

  function cloudPush() {
    if (!cloud) return;
    if (writing) {
      pending = true;
      return;
    }
    writing = true;
    const copy = JSON.parse(JSON.stringify(api.data));
    Promise.resolve()
      .then(() => cloud.set(copy))
      .catch(() => {})
      .finally(() => {
        writing = false;
        if (pending) {
          pending = false;
          cloudPush();
        }
      });
  }

  async function initCloud() {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') return;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return;
      const id = await user.id();
      if (!id) return;
      const ref = db.doc('data/users/' + id + '/save');
      const snap = await ref.get();
      const fresh = !(snap.metadata && snap.metadata.fromCache);
      cloud = ref;
      if (snap.exists) {
        const remote = sanitize(snap.data());
        if (remote.savedAt > api.data.savedAt) {
          api.data = remote;
          writeLocal(api.data);
          if (api.onExternalLoad) api.onExternalLoad();
          return;
        }
        if (fresh && remote.savedAt < api.data.savedAt) cloudPush();
      } else if (fresh && api.data.savedAt > 0) {
        cloudPush();
      }
    } catch (e) {
      cloud = null;
    }
  }

  return api;
})();

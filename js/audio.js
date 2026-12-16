'use strict';
// Soundeffekte und Musik, komplett mit der WebAudio-API erzeugt (keine Dateien nötig).
const Audio8 = (() => {
  let ac = null;
  let sfxOut = null;
  let musicOut = null;
  let noiseBuf = null;
  let sfxOn = true;
  let musicOn = true;

  function ensure() {
    if (!ac) {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        ac = new Ctx();
        const master = ac.createGain();
        master.gain.value = 0.5;
        master.connect(ac.destination);
        sfxOut = ac.createGain();
        sfxOut.gain.value = 0.55;
        sfxOut.connect(master);
        musicOut = ac.createGain();
        musicOut.gain.value = musicOn ? 0.22 : 0;
        musicOut.connect(master);
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) {
        ac = null;
      }
    }
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  }

  function tone(o, out = sfxOut, t0) {
    const t = (t0 !== undefined ? t0 : ac.currentTime) + (o.delay || 0);
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + o.d);
    g.gain.setValueAtTime(o.v || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + o.d);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + o.d + 0.02);
  }

  function noise(o, out = sfxOut, t0) {
    const t = (t0 !== undefined ? t0 : ac.currentTime) + (o.delay || 0);
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = o.filter || 'lowpass';
    f.frequency.setValueAtTime(o.f || 2000, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.d);
    const g = ac.createGain();
    g.gain.setValueAtTime(o.v || 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + o.d);
    src.connect(f);
    f.connect(g);
    g.connect(out);
    src.start(t, Math.random() * 0.5);
    src.stop(t + o.d + 0.02);
  }

  const SFX = {
    shoot: () => tone({ f: 980, f2: 420, d: 0.06, v: 0.07 }),
    eshoot: () => tone({ f: 260, f2: 130, d: 0.08, v: 0.05 }),
    hit: () => tone({ f: 320, f2: 160, d: 0.05, v: 0.08 }),
    crit: () => tone({ f: 1400, f2: 700, d: 0.06, v: 0.08, type: 'triangle' }),
    kill: () => {
      noise({ d: 0.18, f: 3500, f2: 300, v: 0.22 });
      tone({ f: 220, f2: 60, d: 0.12, v: 0.08 });
    },
    boom: () => {
      noise({ d: 0.7, f: 2200, f2: 90, v: 0.45 });
      tone({ type: 'sawtooth', f: 120, f2: 30, d: 0.5, v: 0.15 });
    },
    coin: () => {
      tone({ f: 1320, d: 0.04, v: 0.05 });
      tone({ f: 1980, d: 0.07, v: 0.05, delay: 0.04 });
    },
    power: () => [523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', f, d: 0.09, v: 0.16, delay: i * 0.06 })),
    hurt: () => {
      tone({ type: 'sawtooth', f: 440, f2: 70, d: 0.4, v: 0.2 });
      noise({ d: 0.4, f: 1500, f2: 100, v: 0.3 });
    },
    shield: () => tone({ type: 'triangle', f: 500, f2: 1400, d: 0.18, v: 0.18 }),
    bomb: () => {
      noise({ d: 1.0, f: 4000, f2: 60, v: 0.5 });
      tone({ type: 'sine', f: 90, f2: 30, d: 0.9, v: 0.35 });
    },
    select: () => tone({ f: 660, f2: 990, d: 0.06, v: 0.08 }),
    move: () => tone({ f: 440, d: 0.025, v: 0.04 }),
    deny: () => tone({ type: 'sawtooth', f: 160, f2: 110, d: 0.15, v: 0.12 }),
    buy: () => [784, 1047, 1568].forEach((f, i) => tone({ type: 'triangle', f, d: 0.1, v: 0.18, delay: i * 0.07 })),
    wave: () => [392, 523, 659, 784].forEach((f, i) => tone({ type: 'square', f, d: 0.12, v: 0.08, delay: i * 0.09 })),
    warn: () => [0, 0.35, 0.7].forEach((delay) => tone({ type: 'sawtooth', f: 300, f2: 700, d: 0.3, v: 0.12, delay })),
    charge: () => tone({ type: 'sawtooth', f: 120, f2: 900, d: 0.9, v: 0.08 }),
    laser: () => noise({ d: 0.6, f: 6000, f2: 800, v: 0.25, filter: 'bandpass' }),
    gameover: () => [523, 440, 349, 262].forEach((f, i) => tone({ type: 'triangle', f, d: 0.25, v: 0.18, delay: i * 0.2 })),
    victory: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone({ type: 'square', f, d: 0.14, v: 0.08, delay: i * 0.1 })),
    warp: () => tone({ type: 'triangle', f: 1600, f2: 200, d: 0.16, v: 0.1 }),
    flak: () => tone({ type: 'square', f: 1800, f2: 1200, d: 0.03, v: 0.05 }),
    rocket: () => noise({ d: 0.18, f: 1200, f2: 400, v: 0.12, filter: 'lowpass' }),
    repair: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone({ type: 'triangle', f, d: 0.12, v: 0.16, delay: i * 0.08 })),
    build: () => [262, 330, 392, 523].forEach((f, i) => tone({ type: 'square', f, d: 0.08, v: 0.1, delay: i * 0.06 })),
  };

  const lastPlayed = {};
  function play(name) {
    if (!sfxOn || !ac || !SFX[name]) return;
    const now = performance.now();
    if (lastPlayed[name] && now - lastPlayed[name] < 35) return;
    lastPlayed[name] = now;
    try {
      SFX[name]();
    } catch (e) {
      /* Audio-Fehler ignorieren */
    }
  }

  // ---------- Musik: kleiner Sequenzer mit Bass, Arpeggio und Hi-Hat ----------
  const N = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI-Note -> Hz
  const SONGS = {
    game: {
      step: 0.14,
      bass: [45, 0, 57, 45, 0, 45, 57, 0, 43, 0, 55, 43, 0, 43, 55, 0, 41, 0, 53, 41, 0, 41, 53, 0, 40, 0, 52, 40, 0, 43, 47, 0],
      lead: [69, 0, 0, 72, 0, 0, 76, 0, 67, 0, 0, 71, 0, 0, 74, 0, 65, 0, 0, 69, 0, 0, 72, 0, 64, 0, 68, 0, 71, 0, 76, 0],
    },
    boss: {
      step: 0.11,
      bass: [38, 38, 50, 38, 38, 49, 38, 50, 38, 38, 50, 38, 41, 40, 39, 37, 36, 36, 48, 36, 36, 47, 36, 48, 37, 37, 49, 37, 40, 41, 43, 44],
      lead: [74, 0, 77, 0, 81, 0, 80, 0, 74, 0, 77, 0, 80, 0, 81, 0, 72, 0, 75, 0, 79, 0, 78, 0, 73, 0, 76, 0, 79, 0, 82, 0],
    },
  };
  let song = null;
  let stepIdx = 0;
  let nextTime = 0;
  let timer = null;

  function scheduler() {
    if (!ac || !song) return;
    while (nextTime < ac.currentTime + 0.25) {
      const s = SONGS[song];
      const i = stepIdx % s.bass.length;
      if (s.bass[i]) tone({ type: 'triangle', f: N(s.bass[i]), d: s.step * 0.9, v: 0.5 }, musicOut, nextTime);
      if (s.lead[i]) tone({ type: 'square', f: N(s.lead[i]), d: s.step * 0.7, v: 0.07 }, musicOut, nextTime);
      if (i % 2 === 1) noise({ d: 0.03, f: 8000, v: 0.08, filter: 'highpass' }, musicOut, nextTime);
      nextTime += s.step;
      stepIdx++;
    }
  }

  function playMusic(name) {
    if (!ac) return;
    if (song === name) return;
    song = name;
    stepIdx = 0;
    nextTime = ac.currentTime + 0.05;
    if (!timer) timer = setInterval(scheduler, 60);
  }

  function stopMusic() {
    song = null;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function setSfx(on) {
    sfxOn = on;
  }
  function setMusic(on) {
    musicOn = on;
    if (musicOut) musicOut.gain.value = on ? 0.22 : 0;
  }

  return { ensure, play, playMusic, stopMusic, setSfx, setMusic };
})();

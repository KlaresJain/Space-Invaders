'use strict';
// Hintergründe: Sternenhimmel plus ein eigener Look für jeden Sektor.
// Die großen Motive werden einmal pro Thema vorgerendert (gedithert, im Pixel-Stil).
const Backdrop = (() => {
  const BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];
  const THEMES = {
    menu: { bg: '#07071a', stars: ['#26264a', '#55558f', '#c8c8ff'], count: 110 },
    kepler: { bg: '#06081c', stars: ['#22284a', '#50609a', '#c8d8ff'], count: 110 },
    orun: { bg: '#0e0517', stars: ['#3a1a4a', '#8a4aa8', '#ffc8f0'], count: 90 },
    thule: { bg: '#030f18', stars: ['#1a3a4a', '#4a8aa8', '#e0ffff'], count: 100 },
    ignis: { bg: '#140503', stars: ['#4a1a10', '#a8502a', '#ffd0a0'], count: 80 },
    leere: { bg: '#030206', stars: ['#1a1026', '#4a2a6a', '#b8a0ff'], count: 60 },
  };

  let id = 'menu';
  let theme = THEMES.menu;
  let decor = null; // vorgerendertes Bild
  let scroll = 0;
  let time = 0;
  let stars = [];
  let drift = []; // Eisbrocken bzw. Funken
  const cache = {};

  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const dith = (x, y, v) => v * 16 > BAYER[y & 3][x & 3] + 0.5;

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  // Setzt ein Pixel in ImageData
  function put(img, x, y, rgb) {
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) return;
    const i = (y * img.width + x) * 4;
    img.data[i] = rgb[0];
    img.data[i + 1] = rgb[1];
    img.data[i + 2] = rgb[2];
    img.data[i + 3] = 255;
  }

  // Beleuchtete Kugel, Farbstufen von dunkel nach hell, gedithert
  function sphere(img, cx, cy, r, cols, light = [-0.55, -0.45, 0.7]) {
    const rgb = cols.map(hex);
    const n = rgb.length - 1;
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        const d = (x * x + y * y) / (r * r);
        if (d > 1) continue;
        const nz = Math.sqrt(1 - d);
        const v = Math.max(0, (x / r) * light[0] + (y / r) * light[1] + nz * light[2]);
        const lv = Math.min(n, v * n * 1.1);
        const base = Math.floor(lv);
        const col = rgb[Math.min(n, base + (dith(cx + x, cy + y, lv - base) ? 1 : 0))];
        put(img, cx + x, cy + y, col);
      }
    }
  }

  // Ring (Ellipse) um einen Planeten; front = nur die vordere Hälfte
  function ring(img, cx, cy, rx, ry, col, front, skipR) {
    const rgb = hex(col);
    for (let a = 0; a < Math.PI * 2; a += 0.004) {
      const sy = Math.sin(a);
      if (front !== sy > 0) continue;
      for (let k = 0; k < 3; k++) {
        const x = Math.round(cx + Math.cos(a) * (rx + k * 3));
        const y = Math.round(cy + sy * (ry + k));
        if (!front && skipR && (x - cx) ** 2 + (y - cy) ** 2 < skipR * skipR) continue;
        if ((x + y + k) % 3 !== 0 || k === 1) put(img, x, y, rgb);
      }
    }
  }

  function render(themeId) {
    const c = canvas(W, H);
    const x = c.getContext('2d');
    const img = x.createImageData(W, H);
    if (themeId === 'kepler') {
      ring(img, W - 50, H - 40, 110, 22, '#1e3a5a', false, 72);
      sphere(img, W - 50, H - 40, 72, ['#071226', '#0c243e', '#123c52', '#1a5a5e', '#2a706c']);
      ring(img, W - 50, H - 40, 110, 22, '#2a5a7a', true);
      sphere(img, 46, 52, 9, ['#1a1a2e', '#3a3a52', '#6a6a80']);
    } else if (themeId === 'orun') {
      // kachelbarer Nebel aus Sinuswellen
      const cols = ['#150620', '#200a2e', '#2e0e3e', '#3e1250'].map(hex);
      const k = (Math.PI * 2) / H;
      for (let py = 0; py < H; py++) {
        for (let px = 0; px < W; px++) {
          let v =
            Math.sin(px * 0.021 + Math.sin(py * k * 2) * 1.7) * 0.5 +
            Math.sin(py * k * 3 + px * 0.013) * 0.45 +
            Math.sin((px + py) * 0.035 + Math.cos(py * k) * 2) * 0.25 +
            Math.sin(px * 0.06 - py * k * 5) * 0.12;
          v = (v + 0.55) / 1.6; // ungefähr 0..1
          if (v < 0.35) continue;
          const lv = Math.min(3.99, (v - 0.35) * 7);
          const base = Math.floor(lv);
          const i = Math.min(3, base + (dith(px, py, lv - base) ? 1 : 0));
          put(img, px, py, cols[i]);
        }
      }
    } else if (themeId === 'thule') {
      ring(img, 70, 64, 44, 9, '#2a4a5a', false, 26);
      sphere(img, 70, 64, 26, ['#0e2230', '#2a4a5a', '#5a8a9a', '#a8d0dc']);
      ring(img, 70, 64, 44, 9, '#6a9aaa', true);
    } else if (themeId === 'ignis') {
      sphere(img, W / 2, -150, 190, ['#2a0804', '#4a0e04', '#7a1a06', '#a82c08', '#d0480c'], [0, 0.4, 0.9]);
      // Korona (gedithert ausblendend)
      const glow = hex('#3a0c06');
      for (let py = 0; py < 90; py++) {
        for (let px = 0; px < W; px++) {
          const d = Math.hypot(px - W / 2, py + 150);
          if (d < 190 || d > 230) continue;
          if (dith(px, py, 1 - (d - 190) / 40)) put(img, px, py, glow);
        }
      }
    } else if (themeId === 'leere') {
      // Gravitationslinse: dunkler Kern mit leuchtendem Rand
      const cx = 292;
      const cy = 86;
      const rim = hex('#6a3aa8');
      const halo = hex('#1e0e30');
      for (let py = cy - 40; py <= cy + 40; py++) {
        for (let px = cx - 40; px <= cx + 40; px++) {
          const d = Math.hypot(px - cx, py - cy);
          if (d < 16) put(img, px, py, [0, 0, 0]);
          else if (d < 18) put(img, px, py, rim);
          else if (d < 38 && dith(px, py, 1 - (d - 18) / 20)) put(img, px, py, halo);
        }
      }
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  function makeStars(count) {
    return Array.from({ length: count }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      z: Math.floor(Math.random() * 3),
    }));
  }

  function set(themeId) {
    if (!THEMES[themeId]) themeId = 'menu';
    if (themeId === id && stars.length) return;
    id = themeId;
    theme = THEMES[themeId];
    if (!(themeId in cache)) cache[themeId] = themeId === 'menu' ? null : render(themeId);
    decor = cache[themeId];
    stars = makeStars(theme.count);
    drift = [];
    if (themeId === 'thule') {
      for (let i = 0; i < 12; i++) drift.push(newIce(Math.random() * H));
    } else if (themeId === 'ignis') {
      for (let i = 0; i < 26; i++) drift.push(newEmber(Math.random() * H));
    }
  }

  function newIce(y) {
    const s = 2 + Math.floor(Math.random() * 4);
    return { x: Math.random() * W, y, s, v: 4 + Math.random() * 6, c: Math.random() < 0.5 ? '#1e3a48' : '#2e5262' };
  }
  function newEmber(y) {
    return { x: Math.random() * W, y, v: 6 + Math.random() * 10, w: Math.random() * 6, c: Math.random() < 0.6 ? '#5a1a08' : '#8a3a10' };
  }

  function update(dt, speed) {
    time += dt;
    scroll = (scroll + dt * speed * 0.25) % H;
    for (const s of stars) {
      s.y += (s.z + 1) * (s.z + 1) * speed * dt;
      if (s.y >= H) {
        s.y -= H;
        s.x = Math.random() * W;
      }
    }
    for (const d of drift) {
      if (id === 'thule') {
        d.y += d.v * dt * (speed / 6);
        if (d.y > H + 8) Object.assign(d, newIce(-8));
      } else {
        d.y -= d.v * dt;
        d.x += Math.sin(time * 2 + d.w) * 4 * dt;
        if (d.y < -4) Object.assign(d, newEmber(H + 4));
      }
    }
  }

  function draw(ctx) {
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);
    if (decor) {
      if (id === 'orun') {
        const y = Math.floor(scroll);
        ctx.drawImage(decor, 0, y - H);
        ctx.drawImage(decor, 0, y);
      } else {
        ctx.drawImage(decor, 0, 0);
      }
    }
    if (id === 'leere') {
      // Akkretionsscheibe um das schwarze Loch
      for (let i = 0; i < 70; i++) {
        const a = time * (0.6 + (i % 5) * 0.08) + i * 0.9;
        const r = 22 + (i % 7) * 4;
        const x = 292 + Math.cos(a) * r * 1.9;
        const y = 86 + Math.sin(a) * r * 0.35;
        if (Math.sin(a) < 0 && Math.hypot(x - 292, y - 86) < 17) continue;
        ctx.fillStyle = i % 3 === 0 ? '#ff5ce1' : i % 3 === 1 ? '#7a3cff' : '#3a1a6a';
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    }
    for (const d of drift) {
      ctx.fillStyle = d.c;
      if (id === 'thule') {
        ctx.fillRect(Math.round(d.x), Math.round(d.y), d.s, d.s - 1);
        ctx.fillRect(Math.round(d.x) + 1, Math.round(d.y) - 1, d.s - 1, d.s + 1);
      } else {
        ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 1);
      }
    }
    for (const s of stars) {
      ctx.fillStyle = theme.stars[s.z];
      ctx.fillRect(Math.floor(s.x), Math.floor(s.y), 1, s.z === 2 ? 2 : 1);
    }
  }

  return { set, update, draw, get id() {
    return id;
  } };
})();

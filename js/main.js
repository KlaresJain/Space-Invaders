'use strict';
// Start, Hauptschleife, Sternenhimmel und Skalierung.
(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;
  ctx.imageSmoothingEnabled = false;

  // Größtmögliche Darstellung; Ränder für Notch/Kamera-Ausschnitt (safe-area) und den
  // Hinweis zum Querformat werden abgezogen.
  function resize() {
    const cs = getComputedStyle(document.body);
    const px = (v) => parseFloat(v) || 0;
    const hint = document.getElementById('rotate');
    const hintH = hint && hint.offsetHeight ? hint.offsetHeight + 12 : 0;
    const aw = window.innerWidth - px(cs.paddingLeft) - px(cs.paddingRight);
    const ah = window.innerHeight - px(cs.paddingTop) - px(cs.paddingBottom) - hintH;
    const s = Math.min(aw / W, ah / H);
    const scale = s >= 2 ? Math.floor(s) : Math.max(0.5, s);
    canvas.style.width = Math.floor(W * scale) + 'px';
    canvas.style.height = Math.floor(H * scale) + 'px';
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));
  resize();

  Save.load();
  applyAudioOptions();
  Save.onExternalLoad = applyAudioOptions;
  Input.attach(canvas);
  Dialog.init();

  // Offline-Modus und Updates (nur als Web-App über https, nicht beim Öffnen als Datei)
  const pwa =
    'serviceWorker' in navigator &&
    window.isSecureContext &&
    location.protocol !== 'file:' &&
    !!document.querySelector('link[rel="manifest"]') &&
    !!window.caches;
  if (pwa) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    // Der Service Worker setzt einen Merker mit Zeitstempel, wenn er beim Nachprüfen
    // neue Dateien gefunden hat. Nur Merker aus dieser Sitzung zählen – ältere stammen
    // von einem Update, das jetzt schon läuft.
    const FLAG = './__update__';
    const since = (performance.timeOrigin || Date.now()) - 1000;
    const checkUpdate = () =>
      caches
        .open(PWA_CACHE)
        .then((c) => c.match(FLAG))
        .then((r) => (r ? r.text() : ''))
        .then((t) => {
          if (t && Number(t) >= since) App.updateReady = true;
        })
        .catch(() => {});
    setTimeout(checkUpdate, 2000);
    setInterval(checkUpdate, 10000);
    App.applyUpdate = () => {
      const go = () => location.reload();
      caches
        .open(PWA_CACHE)
        .then((c) => c.delete(FLAG))
        .then(go, go);
    };
  }

  // Pause-Knopf oben links (für Touch); Start und Ende des Tippens müssen darauf liegen.
  const onPauseButton = (x, y) => x < 26 && y < 20;
  function pauseTapped() {
    const p = Input.pointer;
    return p.clicked && onPauseButton(p.x, p.y) && onPauseButton(p.startX, p.startY);
  }

  // Sternenhimmel mit drei Ebenen
  const STAR_COLORS = ['#26264a', '#55558f', '#c8c8ff'];
  const stars = Array.from({ length: 110 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    z: Math.floor(Math.random() * 3),
  }));
  function stepStars(dt, speed) {
    for (const s of stars) {
      s.y += (s.z + 1) * (s.z + 1) * speed * dt;
      if (s.y >= H) {
        s.y -= H;
        s.x = Math.random() * W;
      }
    }
  }
  function drawStars() {
    for (const s of stars) {
      ctx.fillStyle = STAR_COLORS[s.z];
      ctx.fillRect(Math.floor(s.x), Math.floor(s.y), 1, s.z === 2 ? 2 : 1);
    }
  }

  // Pausieren, wenn der Tab verlassen wird; Credits sichern, wenn die Seite schließt.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && App.state === 'play') App.go('pause');
  });
  window.addEventListener('pagehide', () => {
    if (App.run && !App.run.summary && (App.state === 'play' || App.state === 'pause')) App.run.bankPartial();
  });

  const STEP = 1 / 60;
  let acc = 0;
  let last = performance.now();

  function frame(now) {
    const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    App.time += dt;

    ctx.fillStyle = COL.bg;
    ctx.fillRect(0, 0, W, H);
    const playing = App.state === 'play';
    stepStars(dt, playing ? 12 : App.state === 'pause' ? 0 : 6);
    drawStars();

    try {
      if (playing) {
        if (Input.wasPressed('Escape', 'KeyP') || pauseTapped()) {
          App.go('pause');
          App.run.draw(ctx);
        } else {
          acc += dt;
          let steps = 0;
          while (acc >= STEP && steps < 6) {
            App.run.update(STEP);
            acc -= STEP;
            steps++;
          }
          if (steps === 6) acc = 0;
          App.run.draw(ctx);
          if (App.run.over) {
            App.summary = App.run.finish();
            App.go('results');
          }
        }
      } else {
        acc = 0;
        Screens[App.state](ctx, dt);
      }
    } catch (err) {
      console.error(err);
      ctx.fillStyle = '#000';
      ctx.fillRect(0, H / 2 - 20, W, 40);
      Font.draw(ctx, 'FEHLER: ' + String(err.message || err).slice(0, 55), W / 2, H / 2 - 4, COL.bad, { align: 'center' });
    }

    Input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  canvas.focus();
  Save.initCloud();
})();

// Erzeugt die App-Icons (icons/*.png) aus den Pixel-Sprites des Spiels.
// Braucht Node.js und Playwright: node tools/make-icons.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const root = path.join(__dirname, '..');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + path.join(root, 'index.html'));
  const icons = await page.evaluate(() => {
    // Motiv auf einem 32x32-Pixelraster: Drohne oben, Schuss, Spielerschiff unten, Sterne.
    const art = document.createElement('canvas');
    art.width = art.height = 32;
    const a = art.getContext('2d');
    a.fillStyle = '#07071a';
    a.fillRect(0, 0, 32, 32);
    a.fillStyle = '#55558f';
    for (const [x, y] of [[3, 4], [27, 3], [5, 25], [26, 27], [29, 15], [2, 14], [21, 10], [9, 17]]) a.fillRect(x, y, 1, 1);
    a.fillStyle = '#c8c8ff';
    a.fillRect(24, 19, 1, 1);
    a.fillRect(6, 9, 1, 1);
    a.drawImage(Sprites.enemy('drone', 0).img, 10, 4);
    a.fillStyle = '#ffffff';
    a.fillRect(15, 14, 2, 4);
    const ship = Sprites.ship('spatz', SHIP_BY_ID.spatz.colors);
    a.drawImage(ship.img, 9, 20);
    a.fillStyle = '#ffd23f';
    a.fillRect(15, 29, 2, 2);

    // size = Bildgröße, scale = Vergrößerung des Rasters (Rest wird mit Hintergrund gefüllt)
    const make = (size, scale) => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = false;
      x.fillStyle = '#07071a';
      x.fillRect(0, 0, size, size);
      const d = 32 * scale;
      const o = Math.floor((size - d) / 2);
      x.drawImage(art, o, o, d, d);
      return c.toDataURL('image/png').split(',')[1];
    };
    return {
      'icon-192.png': make(192, 6),
      'icon-512.png': make(512, 16),
      'maskable-512.png': make(512, 12), // Motiv in der sicheren Mitte (75 %)
      'apple-touch-icon.png': make(180, 5),
    };
  });
  for (const [name, b64] of Object.entries(icons)) {
    fs.writeFileSync(path.join(root, 'icons', name), Buffer.from(b64, 'base64'));
    console.log('icons/' + name);
  }
  await browser.close();
})();

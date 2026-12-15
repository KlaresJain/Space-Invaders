// Nach Änderungen am Spiel ausführen: node tools/build.js
//  1. prüft, ob sw.js alle Dateien für den Offline-Start kennt (sonst bricht es ab)
//  2. baut Sternenwacht.html: das ganze Spiel in einer Datei zum Öffnen per Doppelklick
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let html = read('index.html');

// ---- 1. Offline-Dateiliste prüfen
const sw = read('sw.js');
const block = (sw.match(/const FILES = \[([\s\S]*?)\];/) || [])[1] || '';
const listed = new Set([...block.matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]).filter(Boolean));
const needed = [
  'index.html',
  'manifest.webmanifest',
  ...[...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]),
  ...fs.readdirSync(path.join(root, 'icons')).map((f) => 'icons/' + f),
];
const missing = needed.filter((f) => !listed.has(f));
const absent = [...listed].filter((f) => !fs.existsSync(path.join(root, f)));
if (missing.length || absent.length) {
  if (missing.length) console.error('In sw.js (FILES) fehlen: ' + missing.join(', '));
  if (absent.length) console.error('In sw.js stehen Dateien, die es nicht gibt: ' + absent.join(', '));
  process.exit(1);
}

// ---- 2. Einzeldatei bauen (ohne Web-App-Teile, die nur über https funktionieren)
html = html
  .split('\n')
  .filter((line) => !line.includes(' data-pwa>'))
  .join('\n')
  .replace(/<script src="(js\/[^"]+)"><\/script>/g, (_, file) => {
    const code = read(file);
    if (code.includes('</script')) throw new Error(file + ' enthält "</script"');
    return '<script>\n// ---- ' + file + ' ----\n' + code + '</script>';
  });
fs.writeFileSync(path.join(root, 'Sternenwacht.html'), html);
console.log('sw.js ok, Sternenwacht.html geschrieben (' + Math.round(html.length / 1024) + ' KB)');

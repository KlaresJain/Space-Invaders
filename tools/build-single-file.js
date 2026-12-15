// Baut aus index.html und js/*.js eine einzige HTML-Datei (Sternenwacht.html),
// die man ohne weitere Dateien per Doppelklick öffnen kann.
// Aufruf: node tools/build-single-file.js
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

html = html.replace(/<script src="(js\/[^"]+)"><\/script>/g, (_, file) => {
  const code = fs.readFileSync(path.join(root, file), 'utf8');
  if (code.includes('</script')) throw new Error(file + ' enthält "</script"');
  return '<script>\n// ---- ' + file + ' ----\n' + code + '</script>';
});

fs.writeFileSync(path.join(root, 'Sternenwacht.html'), html);
console.log('Sternenwacht.html geschrieben (' + Math.round(html.length / 1024) + ' KB)');

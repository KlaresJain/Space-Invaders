# Hinweise zum Projekt

Sternenwacht ist ein Pixel-Weltraum-Shooter in reinem HTML5-Canvas/JavaScript ohne
Abhängigkeiten. Die Texte im Spiel sind deutsch und werden mit der eigenen
Großbuchstaben-Pixelschrift in `js/font.js` gezeichnet; fehlende Zeichen dort ergänzen.

- Nach jeder Änderung an `index.html` oder `js/*.js` `node tools/build.js` ausführen
  und das erzeugte `Sternenwacht.html` mit committen. Das Skript prüft auch, ob
  `FILES` in `sw.js` alle nötigen Dateien enthält; neue Dateien dort eintragen.
- `GAME_VERSION` in `js/data.js` bei jeder veröffentlichten Änderung erhöhen.
- Die Web-App läuft über GitHub Pages (Quelle: Settings → Pages, eingerichtet mit
  Branch `claude/beautiful-ritchie-w4dpq9`, Ordner `/`). Installierte Apps holen sich
  Änderungen selbst über `sw.js`. `CACHE` in `sw.js` und `PWA_CACHE` in `js/data.js`
  müssen übereinstimmen.
- Das Spielstand-Format (`js/save.js`, Schlüssel `sternenwacht.save.v1`) abwärts-
  kompatibel halten, damit vorhandene Spielstände weiter laden. Das Feld `v` im
  Spielstand ist die Format-Version; Umrechnungen alter Stände stehen in `sanitize`.
- Spielinhalte (Sektoren, Gebäude, Module, Upgrades, Schiffe) stehen in `js/data.js`;
  das Design dazu in `KONZEPT.md`.

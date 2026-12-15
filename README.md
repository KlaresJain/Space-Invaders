# Sternenwacht

Ein kleiner Retro-Weltraum-Shooter im Pixel-Look, direkt im Browser spielbar.
Wehre Welle um Welle von Alien-Formationen ab, besiege alle 5 Wellen einen Boss,
sammle Münzen und kaufe dir davon dauerhafte Upgrades und neue Schiffe.

## Starten

Einfach **`Sternenwacht.html`** per Doppelklick im Browser öffnen. Das ist eine
einzige Datei, die alles enthält: kein Server, keine Installation, keine weiteren
Dateien nötig. (`index.html` mit dem Ordner `js/` funktioniert genauso.) Der Spielstand wird automatisch im Browser gespeichert
(`localStorage`). Läuft das Spiel als Claude-Artefakt, wird er zusätzlich
serverseitig pro Person gesichert.

## Steuerung

| Aktion | Tasten |
| --- | --- |
| Fliegen | ← → oder A / D |
| Schießen | Leertaste, W oder ↑ (gedrückt halten) |
| Pause | Esc oder P |
| Maus / Touch | gedrückt halten = zum Finger fliegen + feuern |
| Menüs | ↑ ↓ wählen, Enter/Leertaste bestätigen, Esc zurück |

In den Optionen lässt sich auch **Autofeuer** einschalten.

## Spielprinzip

- **Wellen:** Jede Welle wird größer und schneller, neue Gegnertypen kommen dazu:
  Drohnen, gepanzerte Käfer, Sturzflieger, zielende Geschütz-Untertassen und
  Kristall-Elites. Erreicht die Formation den Boden, kostet das ein Leben.
- **Bosse:** Jede 5. Welle erscheint ein Boss mit eigenem Angriffsmuster:
  - *Wächter*: Fächerschüsse, ruft Drohnen herbei
  - *Krake*: gezielte Salven und eine Sprinkler-Spirale
  - *Festung*: Geschütztürme und ein angekündigter Laserstrahl

  Unter 50 % Leben werden Bosse wütend. Danach beginnt der Zyklus stärker
  und in neuen Farben von vorn.
- **Kurier:** Ab und zu fliegt oben ein Bonus-Schiff vorbei; abgeschossen lässt es
  ein Powerup und Münzen fallen.
- **Belohnungen:** Gegner lassen Münzen fallen (später mehr wert). Dazu gibt es
  einen Bonus für jede geschaffte Welle, eine große Belohnung für jeden Boss und
  am Ende einen **Durchhalte-Bonus**, der mit jeder überlebten Welle stark wächst.
  Wer aufgibt (Pause → Aufgeben), behält seine Credits.

### Powerups

| | Powerup | Wirkung |
| --- | --- | --- |
| M | Mehrfachschuss | zwei zusätzliche schräge Schüsse (zeitlich begrenzt) |
| F | Schnellfeuer | doppelte Feuerrate (zeitlich begrenzt) |
| S | Schild | fängt einen Treffer ab (bis zu 3 Ladungen) |
| Z | Zeitlupe | Gegner und ihre Schüsse werden langsamer |
| B | Bombe | zerstört alle feindlichen Schüsse und beschädigt alle Gegner |
| + | Extraleben | +1 Leben (bei vollem Leben gibt es Credits) |

### Werkstatt (dauerhafte Upgrades)

Hülle (+1 Leben), Feuerrate, Triebwerk (Tempo), Präzision (kritische Treffer),
Startschild, Verstärker (längere Powerups), Glück (mehr Powerups),
Magnet (Münzen aus größerer Entfernung) und Schatzsucher (+Credits).

### Hangar (Schiffe)

| Schiff | Preis | Besonderheit |
| --- | --- | --- |
| Spatz | – | Einzelschuss, Standardschiff |
| Zwilling | 1.500 | zwei parallele Kanonen |
| Fächer | 4.000 | 3er-Fächerschuss |
| Lanze | 7.500 | schwere Bolzen, doppelter Schaden, durchschlagen Gegner |
| Hornisse | 12.000 | schnell, zielsuchende Raketen |
| Phönix | 20.000 | 5er-Flammenfächer |

## Technik

Reines HTML5-Canvas und JavaScript ohne Bibliotheken. Grafik (Pixel-Sprites und
eine eigene 5×7-Pixelschrift), Soundeffekte und Musik werden komplett im Code
erzeugt.

```
index.html      Einstiegspunkt
js/data.js      Schiffe, Upgrades, Powerups, Gegnerwerte
js/font.js      Pixelschrift
js/sprites.js   Pixel-Sprites (Schiffe, Gegner, Bosse)
js/audio.js     Soundeffekte und Musik (WebAudio)
js/save.js      Spielstand
js/input.js     Tastatur, Maus, Touch
js/ui.js        Menü-Buttons
js/game.js      Spielablauf (Wellen, Bosse, Kollisionen, Belohnungen)
js/screens.js   Menüs: Hauptmenü, Werkstatt, Hangar, Optionen, Ergebnis
js/main.js      Hauptschleife und Skalierung
Sternenwacht.html                 alles in einer Datei (generiert)
tools/build-single-file.js        erzeugt Sternenwacht.html neu
```

Nach Änderungen am Code die Einzeldatei neu bauen mit:

```bash
node tools/build-single-file.js
```

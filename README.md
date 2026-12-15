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

## Auf dem Handy installieren (Web-App)

Adresse: **https://klaresjain.github.io/Space-Invaders/**

- **Android (Chrome):** Adresse öffnen → Menü ⋮ → „App installieren“ bzw.
  „Zum Startbildschirm hinzufügen“.
- **iPhone (Safari):** Adresse öffnen → Teilen-Symbol → „Zum Home-Bildschirm“.

Danach startet Sternenwacht vom Icon aus im Vollbild und läuft auch offline.
Am besten quer halten.

**Updates:** Die App startet immer sofort aus dem Offline-Speicher und prüft dabei
im Hintergrund, ob es eine neue Version gibt. Wenn ja, erscheint im Hauptmenü
„UPDATE BEREIT – NEU STARTEN“; spätestens beim nächsten Start läuft die neue
Version. Der Spielstand bleibt dabei erhalten.

**Spielstand mitnehmen / sichern:** Optionen → „Stand exportieren“ erzeugt einen
Code, den du auf dem anderen Gerät unter „Stand importieren“ einfügst. Wird die
App gelöscht, ist auch ihr Spielstand weg – ein exportierter Code ist die
Sicherung. (Auf dem iPhone haben Safari und die installierte App getrennte
Spielstände.)

### Einrichtung von GitHub Pages (einmalig)

1. Bei einem kostenlosen GitHub-Konto muss das Repo öffentlich sein:
   *Settings → General → Danger Zone → Change visibility → Public*.
2. *Settings → Pages → Build and deployment*: Source „Deploy from a branch“,
   Branch `claude/beautiful-ritchie-w4dpq9`, Ordner `/ (root)` → *Save*.
3. Nach ein bis zwei Minuten ist das Spiel unter der Adresse oben erreichbar.
   Jeder Push auf diesen Branch aktualisiert die Web-App.

## Steuerung

| Aktion | Tasten |
| --- | --- |
| Fliegen | ← → oder A / D |
| Schießen | Leertaste, W oder ↑ (gedrückt halten) |
| Pause | Esc oder P |
| Maus | gedrückt halten = zum Zeiger fliegen + feuern |
| Touch | Finger irgendwo auflegen und wischen = fliegen + feuern; Pause-Knopf oben links |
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
js/dialog.js    Fenster für Spielstand-Export/-Import
js/main.js      Hauptschleife, Skalierung, Offline-Modus und Updates
sw.js           Service Worker (offline spielen, Updates erkennen)
manifest.webmanifest, icons/      Angaben und Icons für die installierte App
Sternenwacht.html                 alles in einer Datei (generiert)
tools/build.js                    prüft sw.js und erzeugt Sternenwacht.html neu
tools/make-icons.js               erzeugt die Icons aus den Spiel-Sprites (braucht Playwright)
```

Nach Änderungen am Code die Einzeldatei neu bauen mit:

```bash
node tools/build.js
```

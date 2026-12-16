# Sternenwacht

Ein kleiner Retro-Weltraum-Shooter im Pixel-Look, direkt im Browser spielbar.
Sichere fünf Sektoren mit eigenen Bossen und Spezialeinheiten, baue auf dem
Planeten Kepler-4b deine Basis aus, rüste deine Schiffe mit Modulen aus und
stelle dich danach dem endlosen Tiefraum. Das ausführliche Design steht in
[KONZEPT.md](KONZEPT.md).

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

Ablauf: **Sternenkarte** → Sektor wählen → Einsatz (4 Wellen + Boss) → zurück zur
**Basis** → bauen, verbessern, ausrüsten → nächster Einsatz.

### Sektoren

| # | Sektor | Spezialeinheit | Boss |
| --- | --- | --- | --- |
| 1 | Kepler-Gürtel | **Teiler**: zerfällt in zwei Splitter | **Wächter**: Fächerschüsse, ruft Drohnen |
| 2 | Orun-Nebel | **Tarnjäger**: wird unsichtbar und unverwundbar | **Krake**: Salven und Sprinkler-Spirale |
| 3 | Eisring Thule | **Schildträger**: Schild fängt Treffer ab | **Kerkermeister**: Feuerringe, Begleitjäger, hält Händler Vex gefangen |
| 4 | Glutsonne Ignis | **Bomber**: Bomben zerplatzen in Splitter (abschießbar) | **Festung**: Geschütztürme und Laser |
| 5 | Die Leere | **Phasenspringer**: teleportiert sich und feuert | **Schlund**: Endboss in drei Phasen |

Jeder Sektor hat einen eigenen Hintergrund. Gesicherte Sektoren lassen sich erneut
fliegen, um Credits zu sammeln. Nach Sektor 5 öffnet sich der **Tiefraum**: endlose
Wellen, in denen alle Bosse und Spezialeinheiten immer stärker wiederkehren.

**Belohnungen:** Münzen der Gegner, ein Bonus pro Welle und Boss, ein
Durchhalte-Bonus und beim Sichern eines Sektors ein Sektor-Bonus (beim ersten Mal
deutlich größer). Beim ersten Sichern gibt es außerdem Freischaltungen: Gebäude,
Module und Upgrades. Wer aufgibt (Pause → Aufgeben), behält seine Credits.

### Basis auf Kepler-4b (ab Sektor 1)

| Gebäude | ab Sektor | Wirkung (Stufe 1–3) |
| --- | --- | --- |
| Hangar | 1 | Upgrades kaufen (bis Stufe 2 / 5 / Maximum) und Schiffe mit Modulen ausrüsten; Stufe 3 gibt +1 Modulplatz |
| Erzmine | 1 | fördert auch ohne Spielen Credits (40 / 90 / 180 pro Stunde), in der Basis einsammeln |
| Labor | 2 | baut Module bis Mk I / II / III |
| Handelsposten | 3 | vom befreiten Händler Vex; verkauft neue Schiffe |
| Schildturm | 4 | jeder Einsatz startet mit 1 / 2 / 3 Schildladungen |

### Module

| Modul | Wirkung |
| --- | --- |
| Auto-Kanone | feuert langsam und gezielt auf den nächsten Gegner (Mk I gibt es nach Sektor 1 geschenkt) |
| Flak | schießt feindliche Geschosse in der Nähe ab |
| Sammeldrohne | sammelt Münzen und Powerups ein |
| Reparaturdrohne | rettet dich einmal pro Einsatz vor dem Tod |
| Schildgenerator | lädt regelmäßig eine Schildladung auf |
| Raketenwerfer | feuert zielsuchende Raketen mit hohem Schaden |
| Orbit-Drohne | kreist um das Schiff, blockt Geschosse, rammt Gegner |

### Schiffe (beim Händler)

| Schiff | Preis | Modulplätze | Besonderheit |
| --- | --- | --- | --- |
| Spatz | – | 1 | Einzelschuss, Standardschiff |
| Zwilling | 1.200 | 2 | zwei parallele Kanonen |
| Fächer | 2.500 | 2 | 3er-Fächerschuss |
| Lanze | 4.500 | 2 | schwere Bolzen, doppelter Schaden, durchschlagen Gegner (Handelsposten Stufe 2) |
| Hornisse | 7.000 | 3 | schnell, zielsuchende Raketen (Handelsposten Stufe 2) |
| Phönix | 12.000 | 3 | 5er-Flammenfächer (Handelsposten Stufe 3) |

### Powerups

| | Powerup | Wirkung |
| --- | --- | --- |
| M | Mehrfachschuss | zwei zusätzliche schräge Schüsse (zeitlich begrenzt) |
| F | Schnellfeuer | doppelte Feuerrate (zeitlich begrenzt) |
| S | Schild | fängt einen Treffer ab (bis zu 3 Ladungen) |
| Z | Zeitlupe | Gegner und ihre Schüsse werden langsamer |
| B | Bombe | zerstört alle feindlichen Schüsse und beschädigt alle Gegner |
| + | Extraleben | +1 Leben (bei vollem Leben gibt es Credits) |

Ab und zu fliegt oben ein **Kurier** vorbei; abgeschossen lässt er ein Powerup und
Münzen fallen.

**Ältere Spielstände** (vor Version 2.0) laden weiter: Credits, Upgrades und Schiffe
bleiben, die Kampagne beginnt bei Sektor 1, und für das entfallene Upgrade
„Startschild“ gibt es die Credits zurück.

## Technik

Reines HTML5-Canvas und JavaScript ohne Bibliotheken. Grafik (Pixel-Sprites und
eine eigene 5×7-Pixelschrift), Soundeffekte und Musik werden komplett im Code
erzeugt.

```
index.html      Einstiegspunkt
js/data.js      Schiffe, Upgrades, Sektoren, Gebäude, Module, Gegnerwerte
js/font.js      Pixelschrift
js/sprites.js   Pixel-Sprites (Schiffe, Gegner, Bosse, Gebäude, Drohnen)
js/backdrop.js  Hintergründe der Sektoren
js/audio.js     Soundeffekte und Musik (WebAudio)
js/save.js      Spielstand
js/input.js     Tastatur, Maus, Touch
js/ui.js        Menü-Buttons
js/game.js      Spielablauf (Wellen, Spezialeinheiten, Bosse, Kollisionen, Belohnungen)
js/modules.js   Schiffsmodule im Einsatz
js/screens.js   Menüs: Sternenkarte, Basis, Hangar, Labor, Handelsposten, Ergebnis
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

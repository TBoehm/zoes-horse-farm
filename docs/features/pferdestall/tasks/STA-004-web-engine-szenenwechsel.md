---
id: STA-004
title: Engine – Stall und Reitplatz nie gleichzeitig im Grafikspeicher
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [SRT-013, SRT-014]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Regel 9 verlangt, dass Stall und Reitplatz nie gleichzeitig im Grafikspeicher liegen.
Das Android-Tablet hat schon zweimal gezeigt, wie knapp der Grafikspeicher ist: Das 3D-Bild
verschwand (SRT-008), und „Mittel" stürzte ab, weil beim Stufenwechsel Neues aufgebaut wurde,
solange das Alte noch belegt war (SRT-013). Ein Stall, der zusätzlich zum Reitplatz im Speicher
liegt, würde dasselbe Problem wieder auslösen.

Welle laut Architektur: 1 (PR „Grundlagen").

Sichtbar für das Kind: nichts. Den Stall gibt es noch nicht. Zum Nachweis dient eine minimale
zweite Test-Szene, die nur über den Testzugang erreichbar ist und für den späteren Stall steht.

| | Ist | Soll |
| --- | --- | --- |
| Szenen | Die Engine baut beim Start genau eine Welt (Reitplatz mit Pferd) und hält sie dauerhaft im Grafikspeicher | Die Engine kennt mehrere Szenen und hält höchstens eine im Grafikspeicher |
| Wechsel | gibt es nicht | Erst wird die verlassene Szene freigegeben, dann die Zielszene aufgebaut |
| Verlust der 3D-Darstellung | fest mit dem Reitplatz verdrahtet | gilt für die Szene, die gerade aktiv ist |
| Automatik | misst beim Reiten | misst weiter nur beim Reiten; die aktive Szene nutzt die geltende Stufe |

## Ziel
Die Engine kann zwischen dem Reitplatz und einer zweiten Szene wechseln, ohne dass je beide im
Grafikspeicher liegen, und sie übersteht dabei den Verlust der 3D-Darstellung. Für das Kind bleibt
das Reiten unverändert; der Stall (STA-012, STA-016) kann danach gefahrlos dazukommen.

## Scope
- In:
  - Regel 9 (Teile): Stall und Reitplatz nie gleichzeitig im Grafikspeicher; Freigabe vor Aufbau;
    die aktive Szene nutzt die geltende Grafikstufe; keine Messung und kein Umstufen außerhalb des
    Reitens.
  - Regel 10 (Teile): Verlust und Wiederherstellung der 3D-Darstellung gelten für die aktive
    Szene; Folgen für die Grafikstufe wie SRT-Regel 4.
  - Module: `view3d/scene-slot.js`, `view3d/arena-scene.js` (der Reitplatz als Szenen-Modul),
    Umbau `view3d/engine.js` (`useScene`, `engine.scene`, Ereignis `sceneChanged`, Freigabe über
    `evictGpu`, Verlust und Wiederherstellung unabhängig von der Szene).
  - Testhaken `gpuMemory()` in `platform/test-hooks.js`.
  - Eine minimale zweite Test-Szene zum Nachweis, nur über den Testzugang erreichbar.
  - `engine.world` und `engine.horse` bleiben für den Ride-Screen und „Mein Pferd" nutzbar. Alle
    bestehenden Grafik-Smokes (`graphics.spec.js`, `graphics-crash.spec.js`,
    `graphics-upgrade.spec.js`) bleiben grün.
  - SRT-Konzept anpassen: Regel 4 (Stall und Reitplatz liegen nie gleichzeitig im Grafikspeicher).
- Out:
  - Stall-Szene (Gasse, Boxen, Waschplatz) und Speicher-Abschätzung des Stalls samt Anpassung von
    SRT-Regel 4 dazu: STA-012.
  - Pferde mit geteilter Geometrie und ruhiger Stufe: STA-005. Stall-Pferde, Kamera, Bewegung
    aller Pferde auf „Hoch": STA-013.
  - Stall-Bildschirm mit Schleier während des Wechsels, Absturzschutz im Stall, Hinweis-Ebene bei
    Verlust der 3D-Darstellung samt Anzeige des Hinweises zur Grafikstufe, „im selben Zustand
    weiter bedienbar", Bildraten-Anzeige im Stall: STA-016.
  - Mindestens 50 fps im Stall, Messung am Gerät: STA-024.

## Design (SSoT)
Kein UI. Die zweite Szene ist eine Test-Szene ohne Bedienelemente; den Schleier während des
Wechsels und die Hinweis-Ebene zeigt später der Stall-Bildschirm (STA-016).

## Akzeptanzkriterien
„Zweite Szene" meint die Test-Szene dieses Tickets; sie steht für den späteren Stall.

Wechsel:

- [ ] Beim Wechsel vom Reitplatz zur zweiten Szene ist der Reitplatz aus dem Grafikspeicher
  freigegeben, bevor die zweite Szene dort aufgebaut wird. Zu keinem Zeitpunkt des Wechsels liegen
  beide gleichzeitig im Grafikspeicher (Regel 9).
- [ ] Nach dem Wechsel liegen vom Reitplatz (samt Pferd, Reiter, Hindernissen und Umgebung) keine
  Geometrien und keine Texturen mehr im Grafikspeicher (Regel 9).
- [ ] Beides gilt genauso für den Rückweg von der zweiten Szene zum Reitplatz (Regel 9).
- [ ] Nach dem Rückweg zeigt der Reitplatz dasselbe wie vor dem Wechsel: dieselbe Grafikstufe,
  dieselben Hindernisse, dasselbe Pferd mit seinem Aussehen. Es lässt sich sofort reiten (Regel 9).
- [ ] Nach zehn Wechseln hin und zurück liegt nicht mehr im Grafikspeicher als nach dem ersten Hin
  und Zurück: Die Zahl der Geometrien, Texturen und Shader-Programme wächst nicht (Regel 9).

Grafikstufe:

- [ ] Die zweite Szene wird in der Grafikstufe dargestellt, die gerade gilt: die beim Reiten
  automatisch erreichte oder die eingestellte (Regel 9).
- [ ] Solange die zweite Szene aktiv ist, misst die Automatik nicht und stuft nicht um, auch nicht
  bei dauerhaft niedriger oder dauerhaft hoher Bildrate (Regel 9).
- [ ] Nach dem Rückweg zum Reitplatz misst die Automatik beim Reiten wieder wie bisher. Bilder aus
  der Zeit in der zweiten Szene und aus dem Wechsel zählen nicht mit (Regel 9, SRT-Regel 4).

Verlust der 3D-Darstellung:

- [ ] Geht die 3D-Darstellung verloren, während die zweite Szene aktiv ist, zeigt das Spiel nach
  der Wiederherstellung wieder die zweite Szene, vollständig (Regel 10).
- [ ] Die Folgen für die Grafikstufe sind dabei dieselben wie beim Reiten: Bei „Automatisch" geht
  die Stufe auf Niedrig und ist gespeichert. Bei manuell gewählter Stufe über Niedrig bleibt die
  Stufe, und der Hinweis, die Grafik niedriger zu stellen, ist vorgemerkt. Ein Verlust im
  Hintergrund oder kurz nach der Rückkehr ändert nichts (Regel 10, SRT-Regel 4).
- [ ] Nach einem Verlust in der zweiten Szene und der Wiederherstellung funktioniert der Rückweg
  zum Reitplatz: Der Reitplatz ist vollständig da, und es lässt sich reiten (Regel 10).
- [ ] Geht die 3D-Darstellung beim Reiten verloren, verhält sich das Spiel wie vor diesem Ticket:
  Pause, Wiederherstellung, weiterspielbar, dieselben Folgen für die Grafikstufe (SRT-Regel 4).

Reiten unverändert:

- [ ] Beim Reiten verhalten sich die Automatik (Herunterstufen und Hochstufen), der Stufenwechsel
  in den Einstellungen ohne Neustart und die Absturz-Erkennung wie vor diesem Ticket
  (SRT-Regel 4).
- [ ] Der Reitplatz braucht je Grafikstufe nicht mehr Dreiecke, Draw Calls, Shader-Programme und
  geschätzten Grafikspeicher als vor diesem Ticket (SRT-Regeln 3, 4).
- [ ] „Mein Pferd" zeigt das Pferd in der Vorschau wie vor diesem Ticket (SRT-Regel 43).
- [ ] Für das Kind ändert sich nichts Sichtbares: Das Hauptmenü hat dieselben Einträge wie bisher,
  und die zweite Szene ist im normalen Spiel nicht erreichbar (SRT-Regel 53).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 9, 10; Abschnitt „Auswirkungen auf den
  Springreiten-Trainer" (Regel 4)
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regel 4 (wird
  angepasst: Stall und Reitplatz liegen nie gleichzeitig im Grafikspeicher); Regeln 3, 43, 53
  (bleiben unverändert; Bezug der Akzeptanzkriterien)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Leitideen" (2), „Engine: Szenen-Slots", „Tests", „Entscheidungen" (Szenen-Slots mit
  GPU-Freigabe; ein Renderer, eine Kamera), „Umsetzungswellen und Datei-Ownership" (`engine.js`
  gehört STA-004)
- Architektur Springreiten-Trainer:
  [../../../specs/springreiten-trainer/architecture.md](../../../specs/springreiten-trainer/architecture.md)
  (Engine, Grafikstufen, Absturzwächter)
- Vorgänger: [SRT-013](../../springreiten-trainer/tasks/SRT-013-web-mittel-absturz.md),
  [SRT-014](../../springreiten-trainer/tasks/SRT-014-web-automatik-hocharbeiten.md)
- Vorgeschichte: [SRT-008](../../springreiten-trainer/tasks/SRT-008-web-grafik-verschwindet.md)
- Nachfolger (bauen direkt auf den Szenen-Slots auf): STA-012, STA-016

## Definition of Ready
- [x] Ziel klar, nutzersichtbares Ergebnis benannt
- [x] Fachlichkeit geplant; UI designt oder "kein UI"
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [x] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand
- [x] Akzeptanzkriterien einzeln prüfbar
- [x] Abhängigkeiten benannt, passend zu depends_on
- [x] Aufwand geschätzt

## Definition of Done
- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

---
id: STA-005
title: Pferde-Darstellung – geteilte Geometrie, ruhige Stufe, Pflege-Haken
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [SRT-017]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Im Stall stehen bis zu 8 Pferde gleichzeitig im Bild (Konzept Pferdestall, Regeln 2, 4
und 9). Die Pferde-Darstellung ist bisher für ein einzelnes Reitpferd gebaut.

Welle 1 laut Architektur (PR „Grundlagen"), parallel zu STA-002, STA-003, STA-004 und STA-006.
Dieses Ticket teilt mit keinem von ihnen eine Datei; die Engine und die Szene des Reitplatzes
gehören STA-004 und bleiben hier unberührt. Für das Kind unsichtbar: Reitpferd und Koppel-Pferde
sehen aus wie vorher. „Wie vorher" meint den Stand zu Beginn dieses Tickets (mit SRT-017). Der
Stall, der die neuen Stufen nutzt, kommt mit STA-013 (Stall-Pferde, Prüf-Seite) und STA-016
(Stall-Bildschirm).

Diagnose (Ist):
- Jedes Pferd baut seine eigene Geometrie auf (`createHorse` in
  `src/adapters/view3d/horse/index.js`), auch jedes grasende Pferd der Koppel. Acht Pferde im Stall
  bräuchten achtmal den Grafikspeicher für dieselbe Form.
- Es gibt nur die voll animierte Darstellung. Eine ruhige, eingefrorene Stufe fehlt.
- Das Pferd selbst hat keine feste Hüllkugel: Es wird immer gezeichnet, auch außerhalb des Bildes.
  Nur die Koppel setzt ihren grasenden Pferden von außen eine eigene Hüllkugel
  (`src/adapters/view3d/horse/grazing.js`).
- Für Pflege-Optik (Schmutz, Decke, Sattel) und Pflege-Bewegung gibt es am Pferd keine
  Andockstellen.

Soll:

| | Ist | Soll |
| --- | --- | --- |
| Geometrie | je Pferd eine eigene | geteilt je Größe und Detailstufe, mit Zähler |
| Darstellungs-Stufen | nur voll animiert | „voll" und „ruhig" (eine Pose, eingefroren, vereinfacht) |
| Zeichnen außerhalb des Bildes | Reitpferd immer; Koppel mit eigener Hüllkugel | feste Hüllkugel am Pferd; ruhige Pferde werden außerhalb des Bildes nicht gezeichnet |
| Pflege am Pferd | keine Andockstellen | Haken für Pflege-Optik, Decke, Sattel, Pflege-Haltung und Reaktionen, noch ohne Wirkung |
| Welches Pferd ist voll dargestellt, mit welcher Detailstufe | nicht geregelt | reine Stufen-Regel je Grafikstufe (Regel 9; Architektur, Tabelle „Darstellungs-Stufen") |

Stufen-Regel laut Architektur (Tabelle „Darstellungs-Stufen"):

| | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| Pferd vor der Kamera | voll, niedrige Detailstufe | voll, mittlere Detailstufe | voll, hohe Detailstufe |
| übrige Pferde | ruhig, niedrige Detailstufe | ruhig, niedrige Detailstufe | bewegt, mittlere Detailstufe |

Steht die Kamera vor einer freien Box (Regel 4 erlaubt das), gibt es kein Pferd vor der Kamera:
Dann zählen alle Pferde zu den übrigen.

Die Architektur nennt in derselben Tabelle für die übrigen Pferde auf „Hoch" zusätzlich die halbe
Bildrate. Sie gehört nicht zur Stufen-Regel dieses Tickets: Die Regel liefert nur „bewegt" und die
Detailstufe; die halbe Bildrate ist ein Akzeptanzkriterium von STA-013. Dieselbe Tabelle nennt in
der Zeile „Schatten" einen weichen Schatten-Fleck je Stall-Pferd. Auch er gehört zu STA-013 und
nicht zur Pferde-Darstellung dieses Tickets.

## Ziel
Viele Pferde lassen sich gleichzeitig zeigen, ohne mehr Grafikspeicher für ihre Form und ohne
Rechenaufwand für die Pferde, die gerade nicht im Mittelpunkt stehen. Die Tickets für Pony,
Pflege-Optik und Pflege-Bewegung finden am Pferd feste Andockstellen vor.

## Scope
- In:
  - Regel 9: ruhige, vereinfachte Pferde auf „Niedrig" und „Mittel", alle Pferde bewegt auf „Hoch";
    welche Detailstufe ein Pferd auf welcher Grafikstufe hat; viele Pferde ohne mehr Grafikspeicher
    für ihre Form.
  - Andockstellen am Pferd für Pflege-Optik, Decke, Sattel, Pflege-Haltung und Reaktionen
    (Vorbereitung für die Regeln 15, 17, 22 und 28), noch ohne Wirkung.
  - Module laut Architektur (Abschnitte „Pferd (`view3d/horse/`)" und „Stall-Szene
    (`view3d/stable/`)", Tabelle „Darstellungs-Stufen"):
    - `src/adapters/view3d/horse/geometry-cache.js`: geteilte Geometrie, Schlüssel
      (Teil, Detail, Größe), mit Zähler.
    - `src/adapters/view3d/horse/index.js`: `createHorse({ tier, geometryCache, size })` und
      `setAppearance({ size })` kennen die Größe, lassen vorerst aber nur `horse` zu;
      `setTier('full' | 'calm')`, feste Hüllkugel (`boundingSphere`), Zugriff auf die Knochen
      (`bones`; daran hängt STA-014 die Treffer-Volumen), Haken `setLook`, `setBlanket`, `setTack`,
      `setCare`, `emote` (alle noch ohne Wirkung). `emote(kind)` liefert schon die Dauer der
      Reaktions-Bewegung in Sekunden; in diesem Ticket ist das 0, STA-011 füllt den Haken
      (Architektur, Festlegungen zur Schnittstelle).
    - Datei-Ownership von `horse/index.js` laut Architektur: STA-005 legt alle Haken an. Danach
      füllen STA-009 (Größe `pony`), STA-010 (`setLook`, `setBlanket`, `setTack`) und STA-011
      (`setCare`, `emote`) nacheinander je ihr eigenes Modul (Kette STA-009 → STA-010 → STA-011).
      So hat die Datei zu jeder Zeit genau einen Besitzer.
    - `src/adapters/view3d/stable/stable-lod.js` (rein): `horseTier({ level, box, focusBox })`
      liefert je Pferd Darstellungs-Stufe und Detailstufe.
  - Kennzahlen der Pferde-Darstellung als abrufbare Werte (nicht nur als Text im PR): Dreiecke
    eines Pferdes je Detailstufe, voll dargestellt und ruhig, und welche Geometrie je Größe und
    Detailstufe geteilt wird. STA-012 rechnet damit die Speicher-Abschätzung und die Obergrenzen
    des Stalls. Die Körpermaße des Pferdes ändert dieses Ticket nicht: Sie bleiben die aus SRT-017;
    STA-012 prüft damit Krippe und Tränke am Layout.
  - Tests: Unit-Tests für Stufen-Regel, geteilte Geometrie (Zähler, Freigabe) und Kennzahlen. Die
    bestehenden Tests und Smoke-Tests zu Reitpferd und Koppel bleiben grün. Eine eigene Smoke-Datei
    braucht dieses Ticket nicht: Im Browser ist nichts Neues erreichbar. Stall-Pferde im Bild prüft
    STA-013 über die Prüf-Seite.
- Out:
  - Regel 15 (vereinfacht dargestellte Pferde zeigen keine Bedürfnisse; nur das voll dargestellte
    Pferd zeigt sie): STA-013 gibt den Pflege-Zustand aus dem Bestand nur an die Pferde weiter, die
    ihn zeigen sollen. In diesem Ticket sind die Haken ohne Wirkung; ein Nachweis wäre hier leer.
  - Pony-Körperbau und Größe `pony` (STA-009).
  - Schmutz, Schweiß, nasses Fell, Glanz, Decke und Sattel am Pferd, auch die Decke am ruhig
    dargestellten Pferd (STA-010). Dass ruhig dargestellte Pferde kein nasses Fell zeigen: STA-010
    (Darstellung), STA-013 (welches Pferd welchen Wert bekommt).
  - Fressen, Trinken, Huf geben, Reaktionen (STA-011). Fressen am Heu nur, solange kein Hunger
    offen ist (Regel 9): STA-011 (Bewegung), STA-013 (aus dem Bestand gesetzt).
  - Pferde im Stall anordnen, Kamera, Anwenden der Stufen-Regel beim Wechsel der Box (STA-013).
  - Halbe Bildrate der übrigen Pferde auf „Hoch" (Regel 9; Architektur, Tabelle
    „Darstellungs-Stufen"): STA-013, dort als Akzeptanzkriterium.
  - Weicher Schatten-Fleck unter jedem Stall-Pferd (Architektur, Tabelle „Darstellungs-Stufen",
    Zeile „Schatten"): STA-013. Er ist kein Teil des Pferdes, und die Kennzahlen dieses Tickets
    nennen ihn nicht; STA-013 zählt ihn im Dreiecks-Budget des Pferdes mit. Er hat keine eigene
    Textur und deshalb keinen Anteil in der Speicher-Abschätzung.
  - Treffer-Volumen an den Knochen des Pferdes (STA-014).
  - Speicher-Abschätzung und Budgets des Stalls (STA-012; rechnet mit den Kennzahlen der Pferde aus
    diesem Ticket: Dreiecke je Detailstufe, geteilte Geometrie je Größe und Detailstufe). Nachweis
    mit acht echten Pferden: STA-013.
  - Bedürfnisse am voll dargestellten Pferd und als Symbole (STA-010, STA-011, STA-013, STA-016).

## Design (SSoT)
Kein UI. Es ändert sich nur, wie Pferde intern dargestellt werden; am Bild von Reitpferd und Koppel
ändert sich nichts.

## Akzeptanzkriterien
### Stufen-Regel
- [ ] Auf den Grafikstufen „Niedrig" und „Mittel" gilt höchstens ein Pferd als voll dargestellt und
  animiert: das Pferd, vor dessen Box die Kamera steht bzw. dessen Nahansicht offen ist. Alle
  übrigen Pferde gelten als ruhig und vereinfacht (Regel 9).
- [ ] Steht die Kamera auf „Niedrig" oder „Mittel" vor einer freien Box, gilt kein Pferd als voll
  dargestellt: Alle Pferde gelten als ruhig und vereinfacht (Regel 9).
- [ ] Wechselt das Pferd vor der Kamera, gilt auf „Niedrig" und „Mittel" danach das bisherige Pferd
  als ruhig und das neue als voll dargestellt (Regel 9).
- [ ] Das voll dargestellte Pferd hat auf „Niedrig" die niedrige und auf „Mittel" die mittlere
  Detailstufe (Regel 9).
- [ ] Auf der Grafikstufe „Hoch" gilt kein Pferd als ruhig: Alle Pferde sind bewegt (Regel 9).
- [ ] Auf „Hoch" hat nur das Pferd vor der Kamera die hohe Detailstufe; alle übrigen Pferde haben
  die mittlere Detailstufe. Steht die Kamera vor einer freien Box, hat kein Pferd die hohe
  Detailstufe (Regel 9).

### Ruhiges Pferd
- [ ] Ein ruhiges Pferd steht in einer natürlichen Stand-Pose still: Körper, Beine, Kopf, Ohren,
  Mähne und Schweif bewegen sich nicht (Regel 9).
- [ ] Ein ruhiges Pferd wird nicht in jedem Bild neu berechnet: Für seine Pose fällt je Bild keine
  Animations-Rechnung an (Regel 9).
- [ ] Ein ruhiges Pferd ist vereinfacht: Es hat nicht mehr Dreiecke als ein Pferd auf der
  Grafikstufe „Niedrig" (Regel 9).
- [ ] Wechselt ein Pferd zwischen ruhig und voll dargestellt, gibt es keinen sichtbaren Sprung der
  Pose: Die Bewegung beginnt aus der ruhigen Pose heraus und endet in ihr (Regel 9, SRT-Regel 24).
- [ ] Ein ruhiges Pferd, das ganz außerhalb des Bildes steht, wird nicht gezeichnet. Ragt es ins
  Bild, ist es vollständig zu sehen und verschwindet nicht am Bildrand (Regel 9).

### Geteilte Geometrie
- [ ] Acht Pferde derselben Größe und derselben Detailstufe teilen sich die Geometrie: Im
  Grafikspeicher liegt sie einmal, nicht achtmal (Regel 9).
- [ ] Pferde mit geteilter Geometrie zeigen weiter jedes seine eigene Fellfarbe und sein eigenes
  Kopfabzeichen (Regeln 9, 11).
- [ ] Wird ein Pferd entfernt, bleibt die geteilte Geometrie für die übrigen Pferde erhalten. Erst
  wenn das letzte Pferd entfernt ist, das sie nutzt, ist sie aus dem Grafikspeicher freigegeben
  (Regel 9).
- [ ] Ein Wechsel der Grafikstufe und die Wiederherstellung nach einem Verlust der 3D-Darstellung
  funktionieren mit geteilter Geometrie wie vorher: Danach sind alle Pferde vollständig zu sehen
  (Regel 9, SRT-Regel 4).

### Kennzahlen
- [ ] Abrufbar ist, wie viele Dreiecke ein voll dargestelltes Pferd auf jeder Detailstufe und ein
  ruhiges Pferd haben. Die Angaben stimmen mit den gezeichneten Pferden überein (Regel 9).

### Haken für Pflege
- [ ] Jedes Pferd nimmt Angaben zu Schmutz, Schweiß und Nässe, zur Decke, zum Sattel, zur
  Pflege-Haltung (Kopf, Fressen, Huf) und zu Reaktionen schon entgegen. Sie lösen keinen Fehler aus
  und ändern in diesem Ticket nichts am Bild (Regeln 15, 17, 22, 28).
- [ ] Jede Reaktion nennt schon die Dauer ihrer Bewegung in Sekunden. In diesem Ticket ist das 0,
  weil sich noch nichts bewegt (Regel 17).

### Bestehendes bleibt
- [ ] Das Reitpferd sieht auf allen drei Grafikstufen aus wie vorher und bewegt sich wie vorher.
  Dreiecke und Draw Calls von Pferd und Reiter sind auf keiner Stufe höher als vorher
  (SRT-Regeln 3, 4, 24).
- [ ] Die grasenden Pferde der Koppel sehen aus und bewegen sich wie vorher und brauchen nicht mehr
  Grafikspeicher als vorher (SRT-Regeln 3, 4).

## Links
- Konzept: [../concept.md](../concept.md) Regel 9 (dazu 2, 4, 11; Andockstellen für die Regeln 15,
  17, 22, 28)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Pferd (`view3d/horse/`)", „Stall-Szene (`view3d/stable/`)" (Schnittstelle
  `StableHorse`, Tabelle „Darstellungs-Stufen"), „Umsetzungswellen und Datei-Ownership"
  (`horse/index.js`)
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 3, 4, 24
- Vorgänger: [SRT-017](../../springreiten-trainer/tasks/SRT-017-web-pferde-anatomie.md)
- Nachfolger: STA-009 (Pony), STA-010 (Pflege-Optik), STA-011 (Pflege-Bewegung), STA-012
  (Kennzahlen für Abschätzung und Obergrenzen), STA-013 (Stufen-Regel anwenden, halbe Bildrate,
  Schatten-Fleck je Pferd), STA-014 (Treffer-Volumen)
- Gleiche Welle, parallel: STA-002, STA-003, STA-004, STA-006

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

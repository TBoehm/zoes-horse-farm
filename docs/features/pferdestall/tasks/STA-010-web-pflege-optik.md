---
id: STA-010
title: Pflege-Optik – Schmutz, Schweiß, nasses Fell, Decke, Sattel, Falbe
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-001, STA-005]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Im Stall sieht man einem Pferd an, was es
braucht: Schmutzflecken und Schweiß (Regel 15). Beim Putzen verschwindet der Schmutz Stelle für
Stelle (Regel 19). Dazu kommen die Decke (Regel 22), das sichtbare Satteln (Regel 28), das
glänzende Fell der zufriedenen Reaktion (Regel 17) und der Aalstrich der neuen Fellfarbe Falbe
(Regel 11).

Welle 2 laut Architektur (PR „Grundlagen"). Für das Kind unsichtbar, mit einer Ausnahme im selben
PR: Der Falbe aus STA-001 hat ab diesem Ticket Aalstrich und dunkle Beine, auch in „Mein Pferd" und
beim Reiten. Alles andere zeigt erst der Stall (STA-016 und folgende).

Gleiche Welle, parallel: STA-009 (Pony-Körperbau). Flecken, Decke und Sattel richten sich nach dem
Körper des jeweiligen Pferdes. Die Akzeptanzkriterien zum Pony werden mit dem Pony aus STA-009
nachgewiesen (gemeinsamer PR).

Ist:
- Das Fell kennt Fellfarbe und Kopfabzeichen (`src/adapters/view3d/horse/material.js`,
  `coats.js`). Schmutz, Schweiß, nasses Fell und Glanz gibt es nicht.
- Sattel und Zaum sind an einem Pferd entweder von Anfang an da oder gar nicht. Einen Übergang gibt
  es nicht.
- Eine Decke gibt es nicht.
- STA-005 hat am Pferd die Haken für Pflege-Optik, Decke und Sattel angelegt. Sie sind noch leer.
- STA-001 hat Falbe und Palomino als Farben ergänzt. Dem Falben fehlen Aalstrich und dunkle Beine.

Soll (Aussehen je Zustand):

| Zustand | Zu sehen am Pferd im Stall |
| --- | --- |
| Schmutz an einer Körperstelle | Flecken im Fell dieser Stelle (bei Mähne, Schweif und Hufen an Haar und Huf); die Menge nimmt mit dem Putz-Fortschritt in Stufen ab |
| verschwitzt | Fell an Sattellage und Hals dunkler und feucht |
| nass (nach dem Abspritzen) | Fell am ganzen Körper dunkler mit nassem Glanz; trocknet wieder |
| Glanz (zufriedene Reaktion) | sauberes Fell mit deutlichen Glanzlichtern |
| Decke aufgelegt | Decke über Rücken und Rumpf; Kopf, Hals, Beine, Hufe, Mähne und Schweif frei |
| gesattelt | Sattel und Zaum wie beim Reitpferd; sie erscheinen in einer kurzen Animation |
| Falbe | sandfarbenes Fell, dunkler Aalstrich, dunkle Beine, Mähne und Schweif dunkel |
| auf dem Reitplatz | immer gepflegt: nur Fellfarbe, Abzeichen, Sattel und Zaum |

Das Konzept nennt Schmutzflecken, Schweiß, glänzendes Fell und Decke, legt ihr genaues Aussehen aber
nicht fest. Die Tabelle folgt dem Aussehen echter Pferde. Nasses Fell ist reine Darstellung zum
Abspritzen aus Regel 22.

## Ziel
Man sieht einem Pferd im Stall an, was es braucht und was das Kind schon geschafft hat: Schmutz
verschwindet Stelle für Stelle, Schweiß und nasses Fell sind erkennbar, die Decke liegt passend auf,
und der Sattel erscheint sichtbar. Auf dem Reitplatz sieht jedes Pferd weiter gepflegt aus.

## Scope
- In:
  - Regel 15 (Teil): Schmutzflecken und Schweiß am Pferd; auf dem Reitplatz immer gepflegt;
    Darstellung neutral-freundlich.
  - Regel 17 (Teil): glänzendes Fell.
  - Regel 19 (Teil): Schmutz je Körperstelle, der beim Putzen sichtbar weniger wird (14 Stellen).
  - Regel 22 (Teil): Decke am Pferd, nur im Stall sichtbar; nasses Fell nach dem Abspritzen.
  - Regel 28 (Teil): Sattel und Zaum erscheinen sichtbar am Pferd.
  - Regel 11 (Teil): Falbe mit Aalstrich und dunklen Beinen; alle 7 Fellfarben mit allen 4
    Kopfabzeichen stimmig, auch unter Schmutz.
  - Module laut Architektur (Abschnitt „Pferd (`view3d/horse/`)"):
    - `src/adapters/view3d/horse/material.js`, `coats.js`: Schmutz als Flecken je Körperstelle im
      Fell-Shader (ohne Textur je Pferd), Schweiß, nasses Fell, Glanz, Aalstrich.
    - `src/adapters/view3d/horse/blanket.js`: Decke.
    - Füllt die Haken `setLook({ dirt, sweat, wet })`, `setBlanket(on)` und `setTack(t)` aus
      STA-005.
    - Die Pflege-Optik ist eine eigene Programm-Variante nur für Stall-Pferde. Das Reitpferd behält
      sein bisheriges Programm.
  - Nasses Fell und Glanz sind reine Darstellung. Sie sind kein Bedürfnis und stehen nicht im
    Spielstand.
- Out:
  - Wann ein Bedürfnis offen ist, Putz-Fortschritt, wann die Decke abgenommen wird (Regeln 14, 19,
    22): STA-002. Speichern: STA-007. Bedürfnisse durch Reiten: STA-008.
  - Welche Pferde im Stall ihre Zeichen bekommen (voll oder ruhig je Grafikstufe) und die
    Weitergabe aus dem Bestand an das Pferd: STA-013.
  - Kopf zu Futter und Tränke, Ohren, Schnauben, Wiehern, Huf geben (Regeln 15, 17, 19, 20):
    STA-011.
  - Ablauf Satteln (Dauer, Zurücknehmen): STA-013. Auslöser „Reiten": STA-021.
  - Ablauf Abspritzen mit Wasserstrahl: STA-013. Start und Folgen: STA-020.
  - Staub beim Putzen als Effekt: STA-012 (Effekt), STA-019 (Auslöser). Geräusche: STA-006.
  - Putzen bedienen: STA-019. Decke auflegen und abnehmen bedienen: STA-020.
  - Glanz beim Versorgen auslösen: STA-018, STA-019, STA-020.
  - Symbole offener Bedürfnisse in der Nahansicht: STA-016.
  - Pony-Körperbau: STA-009. Farben von Falbe und Palomino: STA-001.

## Design (SSoT)
Kein UI. Es ändert sich nur das Aussehen des Pferdes; Referenz sind die Tabelle im Kontext und
Bilder je Zustand (alle Fellfarben, Grafikstufen „Niedrig" und „Hoch"), die dem PR beiliegen.

## Akzeptanzkriterien
### Schmutz
- [ ] Jede der 14 Körperstellen aus Regel 19 (Hals und Schulter, Rücken und Bauch, Kruppe, die vier
  Beine, Kopf, Mähne, Schweif, die vier Hufe) kann für sich schmutzig sein. Schmutz an einer Stelle
  erscheint nur dort und ändert keine andere Stelle (Regeln 15, 19).
- [ ] Der Schmutz einer Stelle ist als Flecken im Fell dieser Stelle zu sehen, bei Mähne, Schweif
  und Hufen an Haar und Huf (Regel 15).
- [ ] Die Schmutzmenge einer Stelle folgt dem Putz-Fortschritt in Stufen: Nach jedem Strich ist dort
  sichtbar weniger Schmutz. Ist die Stelle für alle ihre Werkzeuge fertig (Richtwert 3 Striche je
  Werkzeug und Stelle), ist dort kein Schmutz mehr (Regel 19).
- [ ] Steht das Pferd mit einer Körperseite zur Kamera, ist der Schmutz jeder der 14 Stellen im Bild
  zu erkennen, auch an den abgewandten Beinen und Hufen (Regeln 15, 19).
- [ ] Ein Pferd ohne Schmutz zeigt keinen einzigen Fleck. Ohne Schweiß und Nässe sieht es dann aus
  wie das gepflegte Pferd beim Reiten, nur ohne Sattel und Zaum (Regeln 15, 19).
- [ ] Schmutzflecken sind auf jeder der 7 Fellfarben zu erkennen, auch auf Rappe und Schimmel
  (Regeln 11, 15).
- [ ] Unter Schmutz bleiben Fellfarbe und Kopfabzeichen erkennbar (Regel 11).

### Schweiß, nasses Fell, Glanz
- [ ] Ein verschwitztes Pferd zeigt sichtbar Schweiß: Das Fell an Sattellage und Hals ist dunkler
  und feucht. Ohne „verschwitzt" ist davon nichts zu sehen (Regel 15).
- [ ] Schweiß ist auf jeder der 7 Fellfarben zu erkennen (Regeln 11, 15).
- [ ] Nasses Fell nach dem Abspritzen sieht nass aus: am ganzen Körper dunkler und mit nassem Glanz,
  klar zu unterscheiden vom trockenen Fell und vom Schweiß (Regel 22).
- [ ] Nasses Fell trocknet: Die Nässe nimmt gleichmäßig ab, bis das Fell wieder trocken aussieht,
  ohne sichtbaren Sprung (Regel 22).
- [ ] Für die zufriedene Reaktion glänzt das Fell sichtbar: Dasselbe saubere Pferd hat mit Glanz
  deutlich hellere Glanzlichter als ohne (Regel 17).
- [ ] Schmutz und Schweiß lassen sich gleichzeitig zeigen, ohne dass eines das andere unkenntlich
  macht. So sieht ein Pferd nach dem Reiten aus (Regeln 14, 15).
- [ ] Schmutz, Schweiß und Nässe ändern nur Fell, Haar und Hufe. Körperform und Haltung bleiben
  gleich; das Pferd wirkt nicht krank, mager, traurig oder verwahrlost (Regel 15).

### Decke
- [ ] Eine aufgelegte Decke liegt passend auf dem Pferd: Sie bedeckt Rücken und Rumpf, schwebt nicht
  und steckt nicht im Körper. Das Fell ragt nirgends durch die Decke (Regel 22).
- [ ] Kopf, Hals, Beine, Hufe, Mähne und Schweif bleiben mit Decke frei und sichtbar. Dort wird
  weiter geputzt und gestreichelt, ohne dass die Decke abgenommen wird (Regeln 19, 20, 22).
- [ ] Unter der Decke scheint kein Schmutz und kein Schweiß durch. An den freien Stellen bleiben
  beide zu sehen (Regeln 15, 22).
- [ ] Die Decke passt auf Pferd und Pony (Regeln 12, 22).
- [ ] Die Decke hebt sich auf jeder der 7 Fellfarben klar vom Fell ab (Regeln 11, 22).
- [ ] Die Decke bewegt sich mit dem Pferd: Beim Atmen, beim Drehen von Kopf und Hals und im Schritt
  beim Trockenführen bleibt sie am Körper, ohne dass Fell durchragt (Regel 22).
- [ ] Ist die Decke abgenommen, ist sie nicht mehr zu sehen. Das Pferd zeigt darunter seinen
  aktuellen Schmutz und Schweiß (Regel 22).
- [ ] Ein ruhig und vereinfacht dargestelltes Pferd zeigt eine aufgelegte Decke, aber keinen Schmutz
  und keinen Schweiß (Regeln 15, 22).
- [ ] Auf dem Reitplatz trägt kein Pferd eine Decke (Regel 22).

### Sattel und Zaum
- [ ] Ein Pferd im Stall steht ohne Sattel und Zaum, solange es nicht gesattelt wird (Regel 28).
- [ ] Beim Satteln erscheinen Sattel und Zaum in einer kurzen Animation am Pferd, ohne Sprung im
  Bild. Am Ende liegen sie wie beim Reitpferd: der Sattel in der Sattellage, der Zaum am Kopf
  (Regel 28).
- [ ] Sattel und Zaum lassen sich wieder abnehmen. Danach steht das Pferd ohne Sattel und Zaum da
  wie zuvor (Regel 28).
- [ ] Sattel und Zaum passen auf Pferd und Pony (Regeln 12, 28).
- [ ] Liegt beim Satteln die Decke auf, durchdringen sich Decke und Sattel im Bild nicht
  (Regeln 22, 28).

### Fellfarben
- [ ] Der Falbe hat einen dunklen Aalstrich entlang der Rückenlinie und dunkle Beine. Mähne und
  Schweif sind dunkel (Regel 11).
- [ ] Der Falbe zeigt Aalstrich und dunkle Beine überall, wo das Pferd zu sehen ist: im Stall, in
  „Mein Pferd" und beim Reiten (Regel 11, SRT-Regel 43).
- [ ] Der Palomino ist goldfarben mit heller Mähne und hellem Schweif. Er ist klar vom Fuchs und vom
  Falben zu unterscheiden (Regel 11).
- [ ] Alle 7 Fellfarben sehen mit jedem der 4 Kopfabzeichen stimmig aus (28 Kombinationen), und zwar
  sauber, schmutzig, verschwitzt und nass (Regel 11).
- [ ] Die fünf bisherigen Fellfarben und die vier Kopfabzeichen sehen am sauberen Pferd aus wie vor
  diesem Ticket (Regel 11, SRT-Regel 43).
- [ ] Ein Wechsel von Fellfarbe, Kopfabzeichen oder Größe ändert Schmutz, Schweiß, Decke und Sattel
  des Pferdes nicht (Regel 11).

### Reitplatz und Leistung
- [ ] Auf dem Reitplatz sieht jedes Pferd immer gepflegt aus, auch wenn bei ihm Bedürfnisse offen
  sind: kein Schmutz, kein Schweiß, kein nasses Fell (Regel 15).
- [ ] Das Reitpferd braucht auf keiner Grafikstufe mehr Dreiecke, Draw Calls oder Shader-Programme
  als vor diesem Ticket (SRT-Regeln 3, 4).
- [ ] Auf „Niedrig" sind Schmutz je Stelle, Schweiß, nasses Fell, Decke und Sattel erkennbar. Die
  Darstellung ist dort einfacher als auf „Hoch": weniger Feinheiten in den Flecken, Decke mit
  weniger Dreiecken (Regel 9).
- [ ] Die Pflege-Optik entsteht zur Laufzeit: Es werden keine Bild- oder Modelldateien geladen, und
  je Pferd kommt keine eigene Textur in den Grafikspeicher (Regel 9, SRT-Regel 2).
- [ ] Nach einem Wechsel der Grafikstufe und nach der Wiederherstellung einer verlorenen
  3D-Darstellung zeigt das Pferd denselben Schmutz, denselben Schweiß, dieselbe Decke und denselben
  Sattel wie davor (Regel 10, SRT-Regel 4).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 11, 15, 17, 19, 22, 28 (dazu 9, 10, 12, 14, 20),
  Nicht-Ziele („Ein ungepflegtes Pferd sieht auf dem Reitplatz nicht schmutzig oder verschwitzt
  aus")
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regeln 2, 3, 4, 43
  (bleiben unverändert; Bezug der Akzeptanzkriterien)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Pferd (`view3d/horse/`)", „Stall-Szene (`view3d/stable/`)" (Schnittstelle des
  Stall-Pferds, Tabelle „Darstellungs-Stufen"), „Fachlogik (domain/stable)" (Körperstellen,
  sichtbarer Schmutz je Stelle), „Entscheidungen" (Schmutz als Flecken im Fell-Shader),
  „Umsetzungswellen und Datei-Ownership"
- Vorgänger: STA-001 (Fellfarben, Körperstellen), STA-005 (Pferde-Darstellung mit Haken)
- Gleiche Welle, parallel: STA-009, STA-011, STA-013
- Nachfolger: STA-017, STA-018, STA-019, STA-020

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

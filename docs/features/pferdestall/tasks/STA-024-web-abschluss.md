---
id: STA-024
title: Abschluss – Leistung, Speicher, Gesamt-Prüfung, Doku
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-001, STA-002, STA-003, STA-004, STA-005, STA-006, STA-007, STA-008, STA-009, STA-010, STA-011, STA-012, STA-013, STA-014, STA-015, STA-016, STA-017, STA-018, STA-019, STA-020, STA-021, STA-022, STA-023]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Die Tickets STA-001 bis STA-023
bauen den Stall in Teilen. Jedes prüft seinen Teil. Offen bleibt, was sich nur am fertigen Stall
prüfen lässt: der ganze Kreis aus Reiten und Pflegen, die Bildrate auf einem echten Gerät, der
Grafikspeicher mit vollem Stall, alle Ansichten auf dem kleinsten Bildschirm und alle Grenzfälle des
Konzepts.

Welle 5 laut Architektur, letztes Ticket des PRs „Stall". Für das Kind unsichtbar: Es kommt keine
neue Funktion dazu. Der Stall ist danach als Ganzes geprüft und wird mit dem PR „Stall"
ausgeliefert.

Ist (nach STA-001 bis STA-023):
- Der Stall ist vollständig bedienbar. Budgets (Dreiecke, Draw Calls) und Speicher-Abschätzung sind
  je Baustein per Test abgesichert (STA-004, STA-005, STA-012).
- Die Prüf-Seite des Stalls (Render-Harness aus STA-013) zeigt den Stall für die Sicht-Prüfung. Sie
  fährt noch keine feste Tour mit Messwerten.
- Die Bildrate wurde nur im Container mit Software-Rendering gesehen. Regel 9 verlangt im Mittel
  mindestens 50 fps auf der beim Reiten automatisch erreichten Stufe; das lässt sich nur am Gerät
  messen.
- README, Projektregeln und die Architektur des Springreiten-Trainers beschreiben den Stall noch
  nicht vollständig. Die Stellen des SRT-Konzepts wurden von den einzelnen Tickets angepasst; ein
  Abgleich gegen die ganze Liste fehlt.

## Ziel
Der fertige Stall ist als Ganzes nachgewiesen: Der Kreis aus Reiten, Pflegen und wieder Reiten läuft
fehlerfrei, der Stall läuft flüssig und sparsam, alle Grenzfälle des Konzepts verhalten sich wie
beschrieben, und die Dokumentation stimmt.

## Scope
- In:
  - Regel 9: Bildrate im Stall auf der automatisch erreichten Stufe, Grafikspeicher (nie
    gleichzeitig mit dem Reitplatz, nicht mehr als der Reitplatz je Stufe), Grafikstufe im Stall.
  - Regel 10: Absturzschutz und Verlust der 3D-Darstellung in allen Ansichten des fertigen Stalls.
  - Regel 36: Größen und freie Flächen in allen Ansichten.
  - Alle Grenzfälle des Konzepts, geprüft am fertigen Spiel.
  - Nicht-Ziele als Prüfung: kein Bedürfnis-Verfall über echte Zeit, kein Einfluss der Pflege auf
    das Reiten.
  - Module laut Architektur (Abschnitte „Oberfläche", „Tests"):
    - `src/adapters/platform/render-harness.js`: feste Tour je Grafikstufe
      (`?testhooks&harness=stable&level=…`) mit Messwerten je Ansicht: Bildrate, Bildzeit, Draw
      Calls, Dreiecke, Speicher-Abschätzung (`estimateStableMB`).
    - `tests/smoke/stable.spec.js`: Gesamt-Ablauf, Grenzfälle, 568 × 320 Pixel in allen Ansichten,
      zehn Szenenwechsel über `__zhfTest.gpuMemory()`.
    - `src/adapters/view3d/stable/stable-budget.test.js`: Budgets und Speicher mit vollem Stall
      (8 Pferde, Pferd und Pony gemischt).
  - Sicht-Prüfung: Tour je Stufe, Bilder je Ansicht, Prüfung durch einen frischen Opus-QA-Agenten.
  - Messprotokoll der Geräte-Messung, dem PR beigelegt.
  - Doku nachziehen: `README.md` (Stall, Prüf-Seite unter „Auf echten Geräten testen",
    Speicherstand), `CLAUDE.md` (Schichten-Übersicht nennt den Stall),
    `docs/specs/springreiten-trainer/architecture.md` (Engine mit Szenen-Slots, Spielstand und
    Migration, Bedienungs-Tipps mit Abschnitten, Stall-Atmosphäre, Speicher-Abschätzung).
  - Abgleich: Jede Stelle der Liste „Auswirkungen auf den Springreiten-Trainer" des Stall-Konzepts
    ist in `docs/features/springreiten-trainer/concept.md` angepasst. Fehlt eine Stelle, wird sie
    hier nachgezogen.
- Out:
  - Neue Funktionen. Jedes Verhalten gehört seinem Ticket (STA-001 bis STA-023).
  - Fehler, die die Gesamt-Prüfung findet: Sie werden in dem Modul behoben, dem sie gehören, und
    beim Ticket vermerkt, dessen Regel verletzt war.
  - Messung auf weiteren Geräten als dem verfügbaren Tablet.
  - Nativer Port.

## Design (SSoT)
Kein UI. Dieses Ticket baut keine neue Oberfläche für das Kind; die Prüf-Seite des Stalls ist ein
Werkzeug für Messung und Sicht-Prüfung und nur mit Test-Parameter erreichbar.

## Akzeptanzkriterien
### Gesamt-Ablauf
- [ ] Der vollständige Kreis läuft ohne Fehlermeldung und ohne Hänger durch: einen Parcours-Ritt
  beenden, „Zum Stall", in der Nahansicht alle vier Bedürfnisse erfüllen (Heu geben, Wasser
  auffüllen, mit allen 6 Werkzeugen putzen, trockenführen oder abspritzen), danach „Reiten" und
  erneut reiten (Regeln 14, 18, 19, 22, 28, 29).
- [ ] In diesem Ablauf hat das Pferd nach dem Ritt alle vier Bedürfnisse offen und eine schmutzige
  Box. Nach dem letzten erfüllten Bedürfnis reagiert es zufrieden, die Nahansicht zeigt kein
  Bedürfnis-Symbol mehr, und der Versorgt-Zähler ist um genau 1 gestiegen (Regeln 14, 17, 24).
- [ ] Der Ablauf gelingt allein mit dem Finger und ebenso allein mit Maus und Tastatur; jede
  Pflege-Aktion mit Ziehen gelingt dabei auch mit Antippen (Regel 23).
- [ ] Der Ablauf gelingt mit einem Pferd und mit einem Pony (Regeln 12, 13).
- [ ] Ein neues Pferd lässt sich vollständig verdienen und reiten: Parcours 1 beenden, Ankündigung
  in der Ergebnisanzeige, Zeichen am Menüeintrag „Stall", Einzug in Box 2 beim Öffnen des Stalls,
  „Aussehen/Name" mit „Weiter", danach mit diesem Pferd über „Reiten" reiten (Regeln 8, 25, 26, 28).

### Kein Verfall über Zeit, kein Einfluss auf das Reiten
- [ ] Vergangene Zeit ändert nichts (Nicht-Ziel des Konzepts): Wird das Datum des Geräts um mehrere
  Tage vorgestellt und die App neu geöffnet, sind bei allen Pferden Bedürfnisse, gegebene Extras,
  Zustand der Box und Decke unverändert (Regel 14).
- [ ] Pflege beeinflusst das Reiten nicht (Nicht-Ziel des Konzepts): Dasselbe Pferd liefert mit vier
  offenen Bedürfnissen und ganz versorgt bei gleichen Eingaben dieselben Sprung-Ergebnisse, Zeiten
  und Fehlerpunkte (Regel 16).

### Grenzfälle des Konzepts
- [ ] Spielstand ohne Pferdenamen: Das Startpferd heißt wie bisher „Blitz" bzw. „Flash", und die
  Namensfrage erscheint beim Start wie bisher (Regel 3, SRT-Regel 43).
- [ ] Alle 8 Boxen belegt: Sind alle Bedingungen erfüllt und alle Einzüge erfolgt, gibt es keine
  freie Box mehr; jede Bedingung hat genau ein Pferd gebracht (Regel 25).
- [ ] Zwei Bedingungen gleichzeitig erfüllt (im selben Ritt): Beide Pferde ziehen beim nächsten
  Öffnen des Stalls ein, nacheinander, in Reihenfolge der Box-Nummer (Regeln 8, 25).
- [ ] Bedingung im freien Modus erfüllt (z. B. 3. Auszeichnung durch „Springmaus"): kurze
  Einblendung ohne Unterbrechung; der Einzug findet beim nächsten Öffnen des Stalls statt
  (Regel 26).
- [ ] Bedingung in der Nahansicht erfüllt (5. bzw. 15. Versorgung): kurze Einblendung; der Einzug
  findet beim Wechsel in die Gasse statt (Regeln 8, 24, 26).
- [ ] App während des Reitens geschlossen oder neu geladen: Bedürfnisse, die schon entstanden sind,
  bleiben; sonst ändert sich nichts (Regel 14).
- [ ] Pferd mit offenen Bedürfnissen wird erneut geritten: Entstehen erneut Bedürfnisse, sind wieder
  alle vier offen; der Versorgt-Zähler ändert sich dadurch nicht (Regeln 14, 24).
- [ ] Pflege abgebrochen: Verlässt das Kind den Stall mitten im Putzen oder schließt die App, bleibt
  der erreichte Zustand gespeichert; fertige Werkzeuge und Körperstellen sind beim nächsten Besuch
  noch fertig (Regel 32).
- [ ] Trockenführen oder Abspritzen vorzeitig beendet oder App dabei geschlossen: „verschwitzt"
  bleibt erfüllt, und das Pferd steht in seiner Box (Regel 22).
- [ ] Nur ein Pferd im Stall: Beide Pfeile der Nahansicht sind ausgegraut und ohne Wirkung
  (Regel 6).
- [ ] Speichern nicht möglich: Der Stall funktioniert in der Sitzung weiter (Pflege,
  Versorgt-Zähler, Einzug, Wahl des Pferdes); der Hinweis erscheint wie bisher einmal je Sitzung
  (SRT-Regel 46).
- [ ] Kein 3D möglich: Beim App-Start erscheint wie bisher der kindgerechte Hinweis statt der ganzen
  App, also auch statt des Stalls (SRT-Regel 7).
- [ ] Offline: Nach dem ersten vollständigen Laden funktioniert ohne Internetverbindung alles: Stall
  öffnen, pflegen, Einzug, Reiten aus dem Stall und „Zum Stall" (SRT-Regel 5).

### Leistung und Grafikspeicher
- [ ] Die Prüf-Seite des Stalls fährt auf jeder der drei Grafikstufen eine feste Tour: Gasse entlang
  aller 8 Boxen, Nahansicht von Pferd und Pony, Putzen, Trockenführen, Abspritzen und Einzug. Je
  Ansicht zeigt sie Bildrate, Bildzeit, Draw Calls, Dreiecke und die Speicher-Abschätzung (Regel 9).
- [ ] Auf jeder Stufe bleiben die Messwerte der Tour innerhalb der Budgets der Architektur für
  Dreiecke und Draw Calls (Regel 9).
- [ ] Mit 8 belegten Boxen, Pferde und Ponys gemischt, braucht der Stall laut Speicher-Abschätzung
  auf keiner Stufe mehr Grafikspeicher als der Reitplatz auf derselben Stufe. Das gilt auch, nachdem
  eine Stufe an die vorsichtige Grenze des Geräts angepasst wurde (Regel 9, SRT-Regel 4).
- [ ] Stall und Reitplatz liegen nie gleichzeitig im Grafikspeicher: Nach jedem Wechsel sind von der
  verlassenen Szene keine Geometrien und Texturen mehr im Grafikspeicher (Regel 9).
- [ ] Zehn Wechsel hin und her zwischen Reiten und Stall lassen den Grafikspeicher nicht wachsen:
  Nach dem zehnten Wechsel liegen nicht mehr Geometrien und Texturen im Grafikspeicher als nach dem
  ersten (Regel 9).
- [ ] Der Stall nutzt die beim Reiten erreichte bzw. eingestellte Grafikstufe. Nach einem
  Stallbesuch ist die Stufe dieselbe wie davor, egal wie lange er dauert, mit „Automatisch" und mit
  manuell gewählter Stufe (Regel 9).
- [ ] Ist die Bildraten-Anzeige eingeschaltet, zeigt sie die Bildrate in jeder Ansicht des Stalls
  (Regel 9).
- [ ] Messung auf einem echten Tablet: Auf der beim Reiten automatisch erreichten Stufe erreicht der
  Stall über die Tour im Mittel mindestens 50 fps. Nachweis ist ein Messprotokoll mit Gerät,
  Browser, Stufe und den Messwerten je Ansicht. Ist kein Gerät verfügbar, bleibt dieses Kriterium
  offen und wird im Abschlussbericht genannt (Regel 9, SRT-Regel 3).
- [ ] Nach einem Stallbesuch laufen Parcours und freier Modus wie davor: Der Reitplatz erscheint
  vollständig auf derselben Stufe, und Automatik, Stufenwechsel und Absturzschutz verhalten sich
  beim Reiten wie bisher (Regel 9, SRT-Regel 4).

### Absturzschutz
- [ ] Geht die 3D-Darstellung im Stall verloren, erscheint die Hinweis-Ebene über dem Stall, nach
  Zeitablauf mit „Bitte lade die Seite neu" und Button. Das gilt in Gasse, Nahansicht, bei offener
  Auswahl, in „Aussehen/Name" und in der Wahl nach „Reiten" (Regel 10).
- [ ] Nach der Wiederherstellung ist der Stall im selben Zustand weiter bedienbar: dieselbe Ansicht,
  dieselbe Box, dieselbe offene Auswahl, dasselbe gewählte Werkzeug oder Futter; Bedürfnisse und
  Putz-Fortschritt sind unverändert (Regel 10).
- [ ] Die Folgen für die Grafikstufe sind dieselben wie beim Reiten: Mit „Automatisch" gilt danach
  „Niedrig" (gespeichert); bei manuell gewählter Stufe über „Niedrig" erscheint der Hinweis, die
  Grafik niedriger zu stellen. Ein Verlust im Hintergrund oder kurz nach der Rückkehr zählt nicht
  (Regel 10, SRT-Regel 4).
- [ ] Der Absturzschutz gilt im Stall wie beim Reiten: Wird das Spiel im Stall unerwartet beendet,
  zählt das beim nächsten Start wie ein Verlust der 3D-Darstellung; ein normales Schließen zählt
  nicht (Regel 10, SRT-Regel 4).

### Größen in allen Ansichten
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat ist in keiner Ansicht des Stalls ein Button
  verdeckt, abgeschnitten oder nur durch Scrollen erreichbar: Gasse, Nahansicht, die vier Auswahlen,
  „Aussehen/Name" (aus der Nahansicht und nach einem Einzug), Wahl nach „Reiten", Abschnitt „Stall"
  der Tipps und Hinweis-Ebene. Geprüft bei 568 × 320 Pixeln, bei einer Tablet-Größe und bei einer
  PC-Größe (Regel 36).
- [ ] In der Nahansicht und bei jeder offenen Auswahl bleiben alle 14 Körperstellen aus Regel 19,
  das Maul, die Tränke und die Box frei von Buttons, für Pferd und Pony, bis hinunter zu 568 × 320
  Pixeln (Regel 36).
- [ ] Alle 14 Körperstellen sind in der Nahansicht bei Pferd und Pony erreichbar, ohne das Pferd zu
  drehen, auch bei 568 × 320 Pixeln (Regeln 19, 36).
- [ ] Die sieben Buttons der Nahansicht und alle Buttons der vier Auswahlen sind mindestens
  64 × 64 Pixel groß und haben sichtbaren Abstand; „Reiten" ist der größte. „Zurück", der ?-Button
  und die Pfeil-Buttons sind mindestens 44 × 44 Pixel groß (Regel 36).

### Sicht-Prüfung
- [ ] Eine Sicht-Prüfung der Tour auf allen drei Stufen, an Bildern je Ansicht, bestätigt: Das Pony
  ist sichtbar kleiner und hat Pony-Merkmale; Schmutz und Schweiß sind am voll dargestellten Pferd
  erkennbar; jedes Pferd steht sichtbar in seiner Box, ohne durch Gitter, Wände oder Türen zu ragen
  (Regeln 4, 12, 15).
- [ ] In den Bildern von „Niedrig" und „Mittel" ist nur das Pferd vor der Kamera bzw. in der
  Nahansicht voll dargestellt; die übrigen sind ruhig und vereinfacht und zeigen keine Bedürfnisse.
  Auf „Hoch" bewegen sich alle Pferde (Regeln 9, 15).

### Doku
- [ ] Jede Stelle der Liste „Auswirkungen auf den Springreiten-Trainer" des Stall-Konzepts ist im
  Konzept des Springreiten-Trainers angepasst (dort die beiden genannten Nicht-Ziele und die Regeln
  der Liste); beide Konzepte widersprechen sich an keiner Stelle (SRT-Regeln 4, 9, 13, 14, 24, 35,
  38, 40, 43, 44, 48, 49, 51, 53, 54, 55, 56).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 9, 10, 36 sowie für den Gesamt-Ablauf 6, 8, 12 bis
  19, 22 bis 26, 28, 29, 32; Abschnitte „Nicht-Ziele", „Grenzfälle" (alle), „Auswirkungen auf den
  Springreiten-Trainer"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 3, 4, 5, 7, 43, 46 und alle Stellen aus „Auswirkungen auf den Springreiten-Trainer". Dieses
  Ticket gleicht ab, ob jede dieser Stellen angepasst ist, und zieht fehlende nach.
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „3D" (Tabelle „Darstellungs-Stufen" mit den Budgets, Engine: Szenen-Slots),
  „Oberfläche" (Testhaken, Harness), „Tests" (Smoke, Sicht-QA, Bildrate), „Umsetzungswellen und
  Datei-Ownership"
- SRT-Architektur:
  [../../../specs/springreiten-trainer/architecture.md](../../../specs/springreiten-trainer/architecture.md)
  (wird nachgezogen)
- Vorgänger: STA-001 bis STA-023 (alle)
- Grafikstufen und Absturzschutz beim Reiten:
  [SRT-013](../../springreiten-trainer/tasks/SRT-013-web-mittel-absturz.md),
  [SRT-014](../../springreiten-trainer/tasks/SRT-014-web-automatik-hocharbeiten.md)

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

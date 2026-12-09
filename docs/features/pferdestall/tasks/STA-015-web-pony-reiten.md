---
id: STA-015
title: Pony beim Reiten – Abstände, Kamera und Reiter-Sicht passen zur Größe
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-007, STA-008, STA-009]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05): Drei der neuen Pferde sind Ponys, und
jedes Pferd kann zum Pony gemacht werden (Regeln 11, 27). Welle 2 laut Architektur (PR
„Grundlagen"), letztes Glied der Spielstand-Kette STA-007 → STA-008 → STA-015; dazu braucht dieses
Ticket das Pony aus STA-009. Für das Kind noch unsichtbar: Ein Pony kommt erst mit STA-017 (Größe
wählen) und STA-021 (anderes Pferd reiten) auf den Reitplatz. Bis dahin wird mit einem vorbereiteten
Spielstand geprüft, in dem das gewählte Pferd ein Pony ist.

Ist:
- Die Reit-Simulation kennt eine feste Pferdelänge. Der Abstand zum Zaun und die Länge der
  Hinterhand sind feste Spielwerte (`TUNING.horse.radius`, `TUNING.horse.rearLength`), passend zum
  Pferd aus SRT-017.
- Standard-Kamera und Reiter-Sicht haben feste Abstände und Höhen für das Pferd.
- Der Ritt-Bildschirm zeigt seit STA-007 Fellfarbe und Abzeichen des gewählten Pferdes, aber immer
  in der Größe Pferd. Seit STA-008 übergibt er der Ritt-Sitzung die Reiteinheit.
- STA-009 liefert den Pony-Körperbau, die sichtbare Länge im Stand für Pferd und Pony (vorderster
  bis hinterster Punkt) und die Sprung-Bewegung des Ponys: Beinhaltung über dem Hindernis beim
  fehlerfreien Sprung und sichtbare Stangenberührung beim Abwurf.
- STA-001 liefert vorläufige Pony-Werte in `TUNING.sizes`, abgeleitet aus dem Verhältnis der
  Widerristhöhen 1,40 : 1,65.

Soll:

| | Pferd | Pony |
| --- | --- | --- |
| Stopp am Zaun, Rückwärtsrichten an Hindernis und Zaun | wie bisher | frontal: Kopf bleibt aus dem Zaun; rückwärts: Abstand folgt der kürzeren Länge |
| Absprungzone, Risiko, Tempo, Wendigkeit, Wertung | wie bisher | genau wie beim Pferd |
| Standard-Kamera und Reiter-Sicht | wie bisher | passend zur kleineren Größe und zur tieferen Sitzhöhe |
| Darstellung auf dem Reitplatz | Größe Pferd | Pony-Körperbau aus STA-009 |
| Sprung über die Stange, Berührung beim Abwurf | wie bisher | aus STA-009; hier nur im Ritt geprüft |

Messung der Abstände: Die Abstände am Zaun und beim Rückwärtsrichten werden an den Körpermaßen
beider Größen gemessen (sichtbare Länge aus `anatomy-metrics.js`, Spielwerte aus `tuningForSize`),
als Unit-Test. Die Vergleichsbilder dienen nur der Sicht-Prüfung.

Prüfung im Ritt: Fällt die Prüfung von Sprung und Berührung des Ponys durch, gibt es zwei mögliche
Ursachen. Liegt sie in den hier gesetzten Längen-Werten des Ponys, korrigiert dieses Ticket diese
Werte. Liegt sie im Körperbau oder in der Sprung-Bewegung des Ponys, behebt dieses Ticket sie nur in
den Modulen aus STA-009 (`horse/profile.js`, Posen, Bewegung), nie in `horse/index.js`. Braucht die
Korrektur `horse/index.js`, folgt sie nach STA-011: Diese Datei hat zu jeder Zeit genau einen
Besitzer, und bis STA-011 gehört sie der Pferde-Kette (STA-009 → STA-010 → STA-011). Die
Akzeptanzkriterien von STA-009 bleiben nach einer Korrektur erfüllt.

SRT-Konzept: Parallele Tickets ändern nie dieselbe Regel. Regel 24 ändert zuerst STA-009
(Körperbau des Ponys), danach dieses Ticket (Stopp an der Umzäunung).

## Ziel
Ein Pony reitet und springt genau wie ein Pferd und sieht dabei richtig aus: Es hält passend vor
Zaun und Hindernis, und beide Kameras zeigen es so gut wie das Pferd.

## Scope
- In: Regel 12 (frontal hält der Kopf des Ponys aus dem Zaun, nur das Rückwärtsrichten folgt der
  kürzeren Länge des Ponys; Kamera passt zur Größe), Regel 13 (sonst dieselben Regeln und
  Spielwerte), Regel 30 (Reiten mit dem gewählten Pferd: Aussehen und Größe).
- In, Module laut Architektur: `src/domain/sim/size-tuning.js` (`tuningForSize`), `TUNING.sizes` in
  `src/domain/sim/tuning.js` (vorläufige Pony-Werte aus STA-001 an der sichtbaren Länge aus STA-009
  prüfen, endgültig festlegen und bei Bedarf korrigieren), `src/application/ride-session.js`
  (Simulation mit den Spielwerten der Größe), `src/adapters/ui/screens/ride-screen.js` (Aussehen und
  Größe des gewählten Pferdes), `src/adapters/view3d/camera.js` (Standard-Kamera und Reiter-Sicht je
  Größe).
- In, Datei-Ownership laut Architektur: `ride-session.js` gehört nach STA-008 diesem Ticket.
  `ride-screen.js` gehört nach STA-007 (nur Lesezugriff) und STA-008 (nur Übergabe der Reiteinheit)
  diesem Ticket, danach STA-021 und STA-022.
- In, nur wenn die Prüfung im Ritt wegen des Körperbaus oder der Sprung-Bewegung des Ponys
  durchfällt: Korrektur in den Modulen aus STA-009 (`src/adapters/view3d/horse/profile.js`, Posen,
  Bewegung). `src/adapters/view3d/horse/index.js` ändert dieses Ticket nie; braucht die Korrektur
  diese Datei, folgt sie nach STA-011.
- In: Smoke in einer eigenen Datei `tests/smoke/ride-pony.spec.js` (vorbereiteter Spielstand, in dem
  das gewählte Pferd ein Pony ist); `tests/smoke/ride.spec.js` bleibt unverändert.
- In: SRT-Konzept anpassen: Nicht-Ziel „Keine Pferde mit unterschiedlichen Eigenschaften" (Ausnahme
  für die längenabhängigen Abstände des Ponys), Regel 9 (Rückwärtsrichten) und Regel 24 (Stopp an
  der Umzäunung): frontal hält der Kopf aus dem Zaun, rückwärts folgt der Abstand der kürzeren Länge
  des Ponys; Regeln 13 und 14: Kamera und Reiter-Sicht folgen der Größe. Dieses Ticket ändert in
  jeder Regel nur die Sätze zu seinem Verhalten und lässt die übrigen Sätze stehen. Regel 24: Dieses
  Ticket übernimmt die Fassung aus STA-009 (Körperbau des Ponys) und ergänzt nur die Sätze zum Stopp
  an der Umzäunung.
- Out: Pony-Körperbau, Sattel und Sitz des Reiters bauen (STA-009).
- Out: Sprung-Bewegung des Ponys bauen (Beinhaltung über dem Hindernis, sichtbare Stangenberührung
  beim Abwurf) und jede andere Änderung an der Pferde-Darstellung (STA-009). Dieses Ticket prüft
  den Sprung nur im Ritt; eine Korrektur gibt es nur in den oben genannten Grenzen. Liegt die
  Ursache in den hier gesetzten Längen-Werten je Größe, gehört die Korrektur dieser Werte zu diesem
  Ticket.
- Out: Größe wählen (STA-017). Ein anderes Pferd zum Reiten wählen, Sattel-Animation, „Zum Stall"
  (STA-021).
- Out: Name des gewählten Pferdes in Begrüßung und Ergebnisanzeige (STA-007, STA-016, STA-021).
- Out: Reiteinheit und Bedürfnisse durch Reiten (STA-008).
- Out: Den Reitplatz nach einem Stallbesuch wieder laden. Das macht der Stall-Bildschirm beim
  Verlassen (STA-016); der Ritt-Bildschirm fordert keine Szene an.
- Out: Jede Änderung an Absprungzone, Risiko, Tempo, Wendigkeit oder Wertung.

## Design (SSoT)
Kein UI. Nur Abstände in der Simulation, die Kamera-Einstellungen und die Größe des Pferdes auf dem
Reitplatz ändern sich; Referenz für die Sicht-Prüfung sind Vergleichsbilder von Pferd und Pony am
Zaun, rückwärts am Hindernis und in beiden Kameras, die dem PR beigelegt werden.

## Akzeptanzkriterien
- [x] Ist das gewählte Pferd ein Pony, steht in Parcours (Vorstart und Ritt) und im freien Modus ein
  Pony mit seiner Fellfarbe und seinem Abzeichen auf dem Reitplatz; ist es ein Pferd, steht dort ein
  Pferd (Regel 30).
  (Nachweis: `ride-screen.test.js` „free/course: the selected pony is shown and ridden as a pony; box 1
  is a horse“ und „free/course: the pony has the coat of its box“ (Vorstart und nach dem Start:
  die Größe bleibt bei allen Bildern); Smoke `ride-pony.spec.js` „free: the pony has the coat of its
  box (grey is much brighter than black)“ (Bildprobe);
  `ride-screen.js` gibt Fellfarbe, Abzeichen und Größe gemeinsam an `setAppearance`; Abzeichen am
  Pony aus STA-009 `pony-display.test.js`; voller Gate-Lauf grün)
- [x] Das Pony stoppt frontal vor dem Zaun, ohne dass Kopf, Hals oder Brust durch den Zaun ragen;
  der Kopf darf wie beim Pferd über den Zaun reichen, auch in den Ruhe-Gesten im Halt nie in die
  Pfosten tauchen. Der Abstand des vordersten Punkts unterhalb der Zaun-Oberkante (Brust/Hals) zur
  Zaun-Innenseite ist größer als 0 und höchstens so groß wie beim Pferd, und die Nasenspitze reicht
  höchstens so weit über die Innenseite wie beim Pferd (Regel 12). **Entscheidung der Koordination
  (2026-12-06):** Die ursprüngliche Fassung (Abstand Nasenspitze–Zaun > 0 und ≤ Pferd) war mit dem
  unveränderten Pferd (letztes Kriterium) unerfüllbar, weil die Nase des Pferdes schon heute 0,19 m
  über die Zaun-Innenseite reicht. Es gilt die Messung der Mini-Spec „Entscheidung (Widerspruch
  A2)“. Damit der tiefer getragene Pony-Kopf in den Leerlauf-Gesten und beim Stopp aus Canter/Galopp
  nicht in die Pfosten oder durch den Zaun taucht, ist der Stopp-Radius des Ponys 0,90 m (Pferd 0,8
  m); das Pony bleibt vorn also 10 cm weiter weg, Regel 12 ist entsprechend präzisiert. (Nachweis:
  `src/adapters/view3d/size-distances.test.js` mit Reiter, Seeds 1–3, über 60 s Leerlauf-Gesten und
  Stopp-Übergänge aus Trab, Canter und Galopp bei sieben Schrittphasen: tiefster Punkt jenseits der
  Innenseite Pony 1,474 m, Pferd 1,290 m, Grenze 1,28 m (mit 0,84: 1,170 m rot, mit 0,89: 1,209 m
  rot); Brust-Abstand Pony 0,008 m (jeder Frame abgetastet; feiner abgetastet bis 0,006 m) > 0 und ≤
  Pferd 0,334 m; Nasen-Überstand Pony −0,077 m ≤ Pferd 0,19 m; `ride-session.test.js` „the free ride stops
  frontally at the fence at the radius of the size“ (der Smoke-Test „the fence stops the pony
  head-on“ entfiel mit dem Umbau der Smoke-Tests, Hinweis 2026-12-09); voller Gate-Lauf grün)
- [x] Beim Rückwärtsrichten hält das Pony an Hindernissen und am Zaun so an, dass die Hinterhand
  nicht hineinragt. Der Abstand zwischen dem hintersten Punkt der Hinterhand und dem Hindernis bzw.
  Zaun ist dabei größer als 0 und höchstens so groß wie derselbe Abstand beim Pferd, gemessen an den
  Körpermaßen beider Größen (Regel 12).
  (Nachweis: `src/adapters/view3d/size-distances.test.js` „rein-back to fence and pole“: Zaun Pony
  0,381 m ≤ Pferd 0,392 m, Stange 0,261 m ≤ 0,272 m, Schweif nicht weiter hinten;
  `src/domain/sim/pony-ride.test.js` rückwärts an Zaun und Steilsprung)
- [x] Das Verhalten am Zaun und beim Rückwärtsrichten ist sonst dasselbe wie beim Pferd: frontal
  stoppen mit Halt und beendetem Galopp, schräg mit unverändertem Tempo entlanggleiten, rückwärts
  von Hindernissen und Zaun aufgehalten werden (SRT-Regeln 9, 24).
  (Nachweis: `src/domain/sim/pony-ride.test.js` „fence stop“ je Größe: frontal mit `fenceStop`,
  `gallopEnded`, Halt; schräg mit gleichem Tempo; rückwärts an Zaun und Steilsprung; `ride-session.test.js` „the free ride stops frontally at the fence at the radius of the size“)
- [x] Absprungzone, Springbarkeit nach Gangart, Grenzen für Winkel und Tempo sowie das Risiko für
  Abwurf und Verweigerung sind für Pony und Pferd gleich: Derselbe Anritt führt zum selben Ergebnis
  (Regel 13).
  (Nachweis: `src/domain/sim/pony-ride.test.js` „every jump situation ends the same for both sizes“
  (Kreuz/Steil/Oxer × Tempo × Absprungpunkt × Winkel × Seeds, Schritt für Schritt gleich);
  `size-tuning.test.js`: alle Blöcke außer `horse` identisch mit `TUNING`)
- [x] Tempo je Gangart, Beschleunigen, Bremsen und Wendigkeit sind für Pony und Pferd gleich:
  Dieselben Eingaben über dieselbe Zeit führen auf freier Fläche zum selben Weg (Regel 13).
  (Nachweis: `src/domain/sim/pony-ride.test.js` „ten seconds of mixed input on open ground give the
  same path“; `size-tuning.test.js`)
- [x] Fehlerpunkte, erlaubte Zeit, Zeitfehler und Sterne sind für Pony und Pferd gleich (Regel 13).
  (Nachweis: `src/application/ride-session.test.js` „courses 1 to 5 give the pony the same events,
  faults, time and stars as the horse“ (Ergebnis und HUD gleich, Abwürfe, Verweigerungen und
  Zeitüberschreitung kommen vor); Modi und Wertung behalten `TUNING`)
- [x] Mit denselben Eingaben und demselben Zufall ergibt ein Ritt mit dem Pony dieselben
  Sprung-Ergebnisse, dieselben Fehlerpunkte und dieselbe Zeit wie mit dem Pferd, solange der Ritt
  weder den Zaun berührt noch rückwärts an ein Hindernis führt (Regel 13).
  (Nachweis: `src/application/ride-session.test.js` Parcours 1–5, Seeds 1–3, zwei Tempi: gleiche
  Sprung-Ereignisse, Fehler und Zeit; `pony-ride.test.js` Sprung-Raster)
- [x] Prüfung im Ritt: Ein sauberer Sprung des Ponys geht sichtbar über die Stange, ohne dass Beine
  oder Bauch sie durchdringen; bei einem Abwurf berührt das Pony die Stange sichtbar, und die Stange
  fällt erst im Moment dieser Berührung (Regel 13, SRT-Regel 23).
  (Nachweis: `tests/support/knock-helper.js` reitet mit `tuningForSize` der Größe;
  `jump-clearance.test.js` (Rumpf nie in der Stange, Unterbeine höchstens 5 cm nach der Entscheidung
  der Koordination aus STA-009 bis SRT-018), `knock.test.js` und `continuity.test.js` für `pony`
  grün; Smoke `ride-pony.spec.js` „the pony jumps the cross in free riding“)
- [x] Die Standard-Kamera läuft beim Pony schräg hinter und über Pony und Reiter mit. Beide sind
  ganz im Bild, und das nächste Hindernis ist zu sehen und wird nicht vom Pony verdeckt (Regel 12,
  SRT-Regel 13).
  (Nachweis: `src/adapters/view3d/camera.test.js` „default camera (A10)“: Tier, Sattelzeug und Reiter
  bei 4:3 und 16:9 ganz im Bild, Steilsprung 12 m voraus sichtbar, obere Stange beim Pony so
  sichtbar wie beim Pferd; `camera-math.test.js` `followFraming`; `camera.test.js` („setSize“: „frames the horse as before; the pony lower by the framing of followFraming“))
- [x] Die Reiter-Sicht zeigt beim Pony den Blick zwischen den Ohren des Ponys aus der tieferen
  Sitzhöhe. Die Kamera steckt nicht in Kopf, Hals oder Mähne, und das nächste Hindernis ist zu sehen
  (Regel 12, SRT-Regel 14).
  (Nachweis: `src/adapters/view3d/camera.test.js` „rider view (A11)“ je Größe in Halt, Trab,
  Galopp: ≥ 0,2 m Abstand zum Körper, über der Mähne, Ohrspitzen und Hindernis im Bild; Pony-Auge um
  die Sitz-Absenkung ± 5 cm tiefer)
- [x] Das Umschalten zwischen beiden Kameras funktioniert beim Pony wie beim Pferd; die zuletzt
  gewählte Kamera gilt für beide Größen (SRT-Regel 14).
  (Nachweis: `camera.test.js` „setSize does not change the mode“; `ride-screen.test.js` „the camera choice holds for both sizes (C in the pony ride)“)
- [x] Für ein Pferd der Größe Pferd bleibt alles wie bisher: Abstände am Zaun und beim
  Rückwärtsrichten, beide Kameras und alle Ritt-Ergebnisse sind unverändert (Regel 13). (Nachweis:
  `size-tuning.test.js` `tuningForSize('horse') === TUNING`; `camera-math.test.js`
  `followFraming('horse')` exakt die bisherigen Werte; bestehende Tests und
  `tests/smoke/ride.spec.js` unverändert grün (`test-hooks.test.js`: bestehender Snapshot-Test um
  die Fixture `engine.camera`/`horseSize` und zwei Erwartungen ergänzt, nötig, da `snapshotRide` die
  Kamera liest; neue Tests für `horseSize()`; nichts entfernt oder gelockert); `ride-screen.test.js` ›
  the selected horse in the ride (STA-007, STA-015) › „free: the selected pony is shown and ridden as a
  pony; box 1 is a horse“ und „course: the selected pony is shown and ridden as a pony; box 1 is a
  horse“ (Hinweis 2026-12-09: Der Smoke-Test „after a pony ride "My horse" shows the riding horse of
  box 1“ entfiel; „Mein Pferd“ gibt es seit STA-016a nicht mehr))

## Links
- Konzept: [../concept.md](../concept.md) Regeln 12, 13, 30; Abschnitt „Auswirkungen auf den
  Springreiten-Trainer"
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Fachlogik" (Spielwerte, `TUNING.sizes`), „Anwendungs-Dienste" (Erweiterung der
  Ritt-Sitzung), „3D" (Pferd: Größe als Profil), „Umsetzungswellen und Datei-Ownership"
- Springreiten-Trainer-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Nicht-Ziel „Keine Pferde mit unterschiedlichen Eigenschaften", Regeln 9, 13, 14, 24 (werden
  angepasst; Regel 24 nach STA-009), Regel 23 (gilt auch für das Pony)
- Vorgänger: STA-007 (Spielstand mit gewähltem Pferd), STA-008 (Reiteinheit), STA-009
  (Pony-Körperbau, sichtbare Länge, Sprung des Ponys; ändert Regel 24 des SRT-Konzepts zuerst)
- Gleiche Welle, parallel: STA-010, STA-011, STA-012, STA-013, STA-014
- Nachfolger: STA-021 (Reiten mit dem gewählten Pferd)
- Verwandt: [SRT-007](../../springreiten-trainer/tasks/SRT-007-web-spieltest-feedback.md)
  (Rückwärtsrichten), [SRT-016](../../springreiten-trainer/tasks/SRT-016-web-abwurf-sichtbar.md)
  (sichtbare Berührung beim Abwurf),
  [SRT-017](../../springreiten-trainer/tasks/SRT-017-web-pferde-anatomie.md) (Länge des Pferdes)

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis
  (Kriterium 2 nach Entscheidung der Koordination 2026-12-06 neu gefasst, siehe dort.)
- [x] Quality Gates grün, Review ohne blocker/major
  (Nachweis: voller Gate-Lauf grün (lint, format, 2876 Unit-Tests, build, 121 Smoke-Tests); 3
  Review-Runden (Code, Standards, Sicht), danach 0 blocker/major.)
- [x] Konzept/Doku nachgezogen
  (Nachweis: SRT-Konzept Nicht-Ziel und Regeln 9, 13, 14, 24 (Pony-Satz aus STA-009 behalten,
  Satz zum Stopp ergänzt); `docs/specs/pferdestall/architecture.md` Block STA-015 mit den gemessenen
  Werten; Mini-Spec `docs/specs/pferdestall/STA-015-pony-reiten.md`)
- [ ] PR/MR gemerged

# STA-032 – Futterplatz und Kraftfutter (Mini-Spec für STA-032a und STA-032b)

Tickets: [STA-032a](../../features/pferdestall/tasks/STA-032a-web-kraftfutter-wirkung.md)
(Kraftfutter-Wirkung, hier umgesetzt) und [STA-032b](../../features/pferdestall/tasks/STA-032b-web-futterplatz.md)
(Futterplatz im Stall, folgt). Konzept Stall, Regeln 46 bis 48 (neu am 2026-12-12) und Teile von 3,
13, 27, 30 bis 33. Vertrag: Architektur „Welle 10: Futterplatz und Kraftfutter". Dieses Dokument
legt STA-032a an; STA-032b ergänzt seinen Teil (Weg, Wahl der Sorte, Oberfläche im Stall) im
Abschnitt „Teil STA-032b".

## Outcome (STA-032a)

Ein Pferd mit Kraftfutter läuft in seiner nächsten Reiteinheit spürbar schneller und springt
deutlich sichtbar höher, in jedem Modus. Volles Tempo wird nicht bestraft. Beim Betreten des
Reitplatzes erscheint „<Name> ist heute voller Schwung!", während des Ritts steht ein kleines
Symbol am Pferdenamen, das Hauptmenü zeigt es neben dem Namen. Gewertete Ritte zählen normal; die
Bestleistung trägt das Merkmal „mit Kraftfutter". Bis STA-032b gibt es Kraftfutter nur über die
Fachlogik (`giveConcentrate`) und den Testhaken.

## Entscheidungen

Entscheidungen des Users vom 2026-12-12, die Werte als Empfehlung des Koordinators (vom User
jederzeit änderbar):

- Eine Portion gilt für die ganze Reiteinheit: verbraucht und gespeichert, sobald die Reiteinheit
  beginnt; die Wirkung gilt bis zu ihrem Ende, auch über „Nochmal", „Nächster Parcours" und „Zur
  Auswahl", und auch bei einem Start über das Hauptmenü. Ohne Reiten verfällt nichts.
- Wirkung überall, auch im gewerteten Parcours; Merkmal an der Bestleistung statt getrennter
  Bestenliste.
- Tempo und Beschleunigung etwa 10 Prozent höher (Fenster 5 bis 15 Prozent). Der Zielbereich des
  Tempos beim Springen wächst mit demselben Faktor (Entscheidung A1), die erlaubte Zeit bleibt.
- Der Sprungbogen ist 0,18 m höher (Fenster 0,15 bis 0,20 m), nur sichtbar; Abwurf-, Fehler- und
  Wertungsregeln bleiben.
- Keine Echtzeit-Abnahme; neue Felder additiv mit Rückfall, kein neuer `SAVE_VERSION`.

Entscheidungen bei der Umsetzung:

- Die Reiteinheit startet, wenn die Ritt-Sitzung gebaut wird (`ridingUnit.start()`), nicht erst mit
  dem Ereignis „screen": `app.go` baut den Bildschirm vor dem Ereignis, und die Sitzung braucht
  `boosted` schon beim Bau der Simulation. `onScreen('ride')` ruft dieselbe Funktion; innerhalb
  einer laufenden Reiteinheit tut sie nichts.
- Der Hinweis „voller Schwung" kommt aus `ridingUnit.takeAnnouncement()`: einmal je Reiteinheit,
  nicht erneut nach „Nochmal".
- Das Merkmal an der Bestleistung steht nur, wenn es wahr ist (`boosted: true`); ein Ritt ohne
  Kraftfutter schreibt kein Feld, eine neue Bestleistung ohne Kraftfutter entfernt es. So bleiben
  alle Einträge von vorher unverändert lesbar und gelten als „ohne".
- Das Symbol (`ui/boost-icon.js`, Ähren-Zeichen in cremefarbenem Ring, SVG, kein Rotton) steht in
  allen vier Anzeigen; im Hauptmenü, in der Ritt-Anzeige und in der Parcours-Auswahl mit
  Beschriftung für Bedienhilfen, in der Ergebniszeile und im Hinweis als Schmuck neben dem Text.
- `gaits.js` bleibt unverändert: Die Hufe sind im Standphasen-Modell (`legs.js`) am Boden
  verankert und rutschen bei jedem Tempo nicht; die Dauer der Standphase bleibt oberhalb von
  `canterMax` bei ihrem Mindestwert. Die Wirkung ist durch `boost-gaits.test.js` bis zum
  erhöhten Höchsttempo (Pferd und Pony) belegt. Die Ansicht des Pferdes liest `boost` nirgends.

## Scope (STA-032a)

Feld `boost` je Pferd mit Bereinigung; `giveConcentrate` (Fachlogik und Dienst); `TUNING.boost`,
`tuningForBoost`, `jump.speedBand.scale`; Verbrauch und Meldung in `riding-unit.js`; Wirkung in
`ride-session.js`; Merkmal an der Bestleistung (`progress.js`, `progress-service.js`,
`result-summary.js`, `course-catalog.js`); Anzeigen (Hauptmenü, Ritt, Ergebnis, Parcours-Auswahl);
Einblendung; Testhaken; Texte DE/EN; SRT-Konzept und `scripts/check-stable-docs.mjs`.

Nicht Teil: Futterplatz, Weg, Wahl der Sorte, Symbol in der Nahansicht, Umbenennung des Extras
(STA-032b); geringeres Abwurfrisiko (verworfen).

## Spielwerte (`TUNING.boost`, nur dort)

| Wert | Vorgabe | Fenster (Tuning-Test) |
| --- | --- | --- |
| `speedFactor` (mittleres und höchstes Trab- und Galopp-Tempo, Zielbereich) | 1,10 | 1,05 bis 1,15 |
| `accelFactor` (`control.speedUp`, `control.canterDepart`) | 1,10 | 1,05 bis 1,15 |
| `extraClearanceM` (sauberer Sprung und Hopser) | 0,18 | 0,15 bis 0,20 |

`TUNING.jump.speedBand.scale` ist 1 (Faktor auf den ganzen Zielbereich); nur `tuningForBoost`
setzt es auf `speedFactor`. `TUNING.stable.feedWalk` gehört zu STA-032b.

## Verträge

- `domain/stable/horse-record.js`: `HorseRecord.boost` (nur der Wert `true` zählt, sonst `false`);
  Startpferd (auch übernommen), neue Pferde und `resetStable` ohne Kraftfutter.
- `domain/stable/feed.js`: `CONCENTRATES = ['oats','muesli','pellets']`, `CONCENTRATE_REACTIONS`,
  `giveConcentrate(record, kind)` → `{ record, reaction }` mit `'concentrate'`,
  `'alreadyBoosted'` (Eintrag unverändert, dasselbe Objekt) oder `null` (unbekannte Sorte).
- `domain/sim/boost-tuning.js`: `tuningForBoost(base = TUNING)` (eingefroren): skaliert
  `trotMedium`, `trotMax`, `canterMedium`, `canterMax`, `control.speedUp`, `control.canterDepart`,
  erhöht `jump.flight.clearance` und `jump.hop.height`, setzt `jump.speedBand.scale`. Gangart-
  Grenzen, Wendigkeit, `knockClearance`, Zone, Fenster, Risiko, Verweigerung, Wertung und
  `horse` (Pony) bleiben dieselben Objekte.
- `domain/sim/jump.js`: `speedBand` multipliziert Unter- und Obergrenze (auch `crossMin`,
  `crossMax`, das untere Gangart-Limit) mit `scale`, die Obergrenze bleibt durch `canterMax`
  begrenzt; `selfMinSpeed` folgt (`crossSelfMin` und `selfMargin` mit `scale`). Es gilt
  `speedBand(el, boosted) = scale × speedBand(el, base)` für jedes Element.
- `domain/progress/progress.js`: `applyFinishedRide(progress, result, { horseBox, boosted })`,
  `bestBoosted(entry)`; das Merkmal gehört zur Bestleistung (neue Bestleistung ersetzt es, ein
  schlechterer Ritt lässt es).
- `application/stable-service.js`: `giveConcentrate(store, box, kind)` → `{ reaction }`,
  `consumeConcentrate(store, box)` → `boolean`; `boost` in der Sicht auf das Pferd.
- `application/riding-unit.js`: `start()`, `boosted`, `takeAnnouncement()`.
- `application/ride-session.js`: `ridingUnit.start()` beim Bau, Spielwerte
  `tuningForBoost(tuningForSize(size))` nur bei `boosted`; `session.boosted`; `finished.params`
  trägt `boosted`.
- `application/result-summary.js`: `boosted`; `application/course-catalog.js`: `bestBoosted`.
- Testhaken: `stable()` nennt `boost` je Pferd, `ridingUnit()` nennt `boosted`.

## Oberfläche

- Hauptmenü: Symbol hinter dem Begrüßungstext, solange das gewählte Pferd ein unverbrauchtes
  Kraftfutter hat (`data-field="boost"`).
- Ritt-Anzeige: kleine Zeile unter den übrigen Chips der Anzeige oben links
  (`data-hud="boost"`): Symbol und Pferdename; in jedem Modus, solange die Reiteinheit
  `boosted` ist. Die Einblendung „<Name> ist heute voller Schwung!" ist ein Hinweis nach Art der
  Auszeichnungen (`data-toast="boost"`, `showBoostToast`), ohne Unterbrechung.
- Ergebnisanzeige: Zeile „mit Kraftfutter" (`data-result="boosted"`) unter der Zeile mit dem
  Pferdenamen. Parcours-Auswahl: Symbol hinter „mit <Name>" der Bestleistung.
- Texte: `boost.announce`, `boost.label`, `results.boosted` in `i18n/stable.js`.

## Tests

- Domain: `boost-tuning.test.js` (Fenster der Werte, alle Elemente aller Parcours, Identität der
  Blöcke, Pony), `jump.test.js` (Skala), `movement.test.js` (Tempo, Beschleunigung, Grenzen),
  `riding-sim.test.js` (höherer Bogen, Abwurf wie bisher, gleiches Ergebnis am gleichen Ort des
  Bands, Hopser, Pony), `scoring.test.js` (erlaubte Zeit), `feed.test.js`, `horse-record.test.js`,
  `roster.test.js`, `progress.test.js`.
- Application: `stable-service.test.js`, `stable-schema.test.js`, `riding-unit.test.js` (Verbrauch,
  Reiteinheit, Hauptmenü, Neuladen), `ride-session.test.js`, `progress-service.test.js`,
  `result-summary.test.js`, `course-catalog.test.js`, `course-mode.test.js`.
- Oberfläche (jsdom): `boost-icon.test.js`, `announce-toast.test.js`, `ride-screen.test.js`,
  `greeting.test.js`, `courses/screens.test.js`, `i18n/stable.test.js`, `test-hooks.test.js`.
- Ansicht: `boost-gaits.test.js` (Hufe rutschen nicht bis zum erhöhten Höchsttempo; die Ansicht
  des Pferdes liest `boost` nicht).
- Smoke: nur `stable-ride.spec.js` (Symbol und Hinweis im echten Layout, Neuladen im Browser).
- Doku: `npm run check:stable-docs` und `tests/build/check-stable-docs.test.js`.

## Teil STA-032b

Offen; STA-032b ergänzt hier Weg, Wahl der Sorte, Oberfläche im Stall und die Messung.

## Anhang: Messwerte

Mit den Vorgabewerten (Pferd): mittleres Trab-Tempo 3,2 → 3,52 m/s, höchstes 4,0 → 4,4;
mittleres Galopp-Tempo 5,8 → 6,38, höchstes 8,0 → 8,8; Beschleunigung 2,0 → 2,2 m/s², Antritt in den
Galopp 3,0 → 3,3 m/s². Bogen eines sauberen Sprungs über der Stange 0,25 → 0,43 m, Hopser 0,20 →
0,38 m. Zielbereich beim Steilsprung 0,8 m: 5,18 bis 7,38 → 5,70 bis 8,12 m/s; Oxer 0,85 m: 5,59 bis
7,79 → 6,15 bis 8,57; Kreuz 0,45 m: 2,60 bis 7,20 → 2,86 bis 7,92. Mindesttempo zum Selbst-Springen
Steilsprung 0,8 m: 4,38 → 4,82 m/s. Hufe: größter Weg eines aufgesetzten Hufes gegenüber dem Boden je
Bild bei 60 fps: 0 mm bis zum erhöhten Höchsttempo (Grenze der Tests 1 mm).

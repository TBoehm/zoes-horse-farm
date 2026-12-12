---
id: STA-032a
title: Kraftfutter-Wirkung – schneller laufen und sichtbar höher springen in der nächsten Reiteinheit, Hinweis und Merkmal
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-030, STA-031]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (Tablet zuerst, PC, Handy); der native Port (Branch `kmp-cmp`)
übernimmt die Regeln später.

Auslöser: Entscheidung des Users vom 2026-12-12 für Zoe: Am Futterplatz bekommt ein Pferd
Kraftfutter; dann läuft es schneller und springt höher, überall, auch im gewerteten Parcours, für
den nächsten Ritt, danach ist es verbraucht. Regeln 47 und 48 sind neu, Regeln 3, 13, 27, 30, 31,
32 und 33 geändert (Konzept, Änderung vom 2026-12-12, überarbeitet nach dem Konzept-Review
Runde 1).

Dieses Ticket legt die Fachlogik und die Wirkung beim Reiten an; den Futterplatz im Stall (Weg,
Wahl der Sorte, Oberfläche im Stall) bringt STA-032b. Bis dahin gibt es Kraftfutter nur über die
Fachlogik und den Testhaken; im Stall ist noch nichts zu sehen.

Ist (nach STA-031): Pferde reiten und springen gleich (Nicht-Ziel „Pflege beeinflusst das Reiten
nicht"); das Pony über `tuningForSize`. Bestleistungen merken sich `horseBox`. Das Tempo-Band
(`jump.speedBand`) ist durch `canterMax` begrenzt; die erlaubte Zeit (`scoring.referenceSpeed`)
liest `trotMedium`/`canterMedium`; `view3d/horse/gaits.js` liest die Tempo-Grenzen direkt aus
`TUNING.speeds`. Die Wellen 8 und 9 sind beim Schreiben nicht in `main`; der Koordinator prüft
Ist-Stand und Dateinamen nach ihrem Zusammenführen noch einmal.

Technischer Plan: Architektur, Abschnitt „Welle 10: Futterplatz und Kraftfutter"; die Mini-Spec
`STA-032-futterplatz-kraftfutter.md` legt dieses Ticket an (für STA-032a und STA-032b).

## Ziel
Ein Pferd mit Kraftfutter läuft in seiner nächsten Reiteinheit spürbar schneller und springt
deutlich sichtbar höher, in jedem Modus; volles Tempo wird nicht bestraft. Zoe sieht beim
Betreten des Reitplatzes „<Name> ist heute voller Schwung!" und während des Ritts ein kleines
Symbol am Pferdenamen. Zu Beginn der Reiteinheit ist das Kraftfutter verbraucht. Gewertete Ritte
zählen normal, die Bestleistung trägt das Merkmal „mit Kraftfutter".

## Scope
- In: Feld `boost` je Pferd mit Bereinigung; `giveConcentrate` (Fachlogik und Dienst, Reaktion
  bei schon vorhandenem Kraftfutter); `TUNING.boost` und `tuningForBoost` mit
  `jump.speedBand.scale`; `speedBand()` skaliert mit `scale`; erlaubte Zeit fest auf dem
  Basis-`TUNING`; Gangarten (`gaits.js`) ohne Rutschen bis zum erhöhten Höchsttempo; Verbrauch
  beim Beginn der Reiteinheit, Wirkung bis zu ihrem Ende, auch über das Hauptmenü; Einblendung
  „voller Schwung" beim Betreten des Reitplatzes; Kraftfutter-Symbol mit Pferdenamen in der
  Anzeige während des Reitens; Kraftfutter-Symbol neben dem Pferdenamen im Hauptmenü; Merkmal
  `boosted` an der Bestleistung, in der Ergebnisanzeige (Zeile „mit Kraftfutter") und in der
  Parcours-Auswahl (Symbol); Startpferd, neue Pferde und „Fortschritt löschen" ohne Kraftfutter;
  Testhaken (`stable()` nennt `boost` je Pferd, `ridingUnit()` nennt `boosted`); Texte DE/EN;
  SRT-Konzept (Nicht-Ziel „Eigenschaften", SRT-Regeln 34, 35, 43, 44, 48, 55, Zeile „Sprung und
  Wertung") und die Einträge dazu in `scripts/check-stable-docs.mjs`.
- Out: Futterplatz, Weg, Wahl der Sorte, Symbol in der Nahansicht, Umbenennung des Extras in
  „Leckerli" (STA-032b); geringeres Abwurfrisiko (vom User verworfen: der höhere Sprung bleibt
  nur sichtbar); Koppel (STA-033a bis STA-033c).

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle, das Konzept (Regeln 30, 47, 48) und
die Architektur.

| Ansicht/Zustand | Sichtbar | Hinweise |
| --- | --- | --- |
| Betreten des Reitplatzes mit Kraftfutter | kurze Einblendung „<Name> ist heute voller Schwung!" | wie die Einblendung einer Auszeichnung, ohne Unterbrechung |
| Reiten mit Kraftfutter | Pferd sieht aus wie immer; schneller in Trab und Galopp, deutlich höherer Bogen beim Sprung und Hopser; kleines Kraftfutter-Symbol mit dem Pferdenamen in der Anzeige | Symbol mit Beschriftung für Bedienhilfen; verdeckt nichts aus SRT-Regel 34 |
| Hauptmenü, gewähltes Pferd mit Kraftfutter | Kraftfutter-Symbol neben dem Pferdenamen | Beschriftung für Bedienhilfen |
| Ergebnisanzeige nach Ritt mit Kraftfutter | zusätzliche Zeile mit Kraftfutter-Symbol und „mit Kraftfutter" | freundlich, nie abwertend |
| Parcours-Auswahl | neben dem Pferdenamen der Bestleistung das Kraftfutter-Symbol, wenn sie mit Kraftfutter geritten wurde | Symbol mit Beschriftung für Bedienhilfen |

## Akzeptanzkriterien
- [x] Jedes Pferd hat ein gespeichertes Feld „unverbrauchtes Kraftfutter"; Startpferd (übernommen
      oder neu), neue Pferde und ein unlesbarer Wert beginnen ohne Kraftfutter; „Fortschritt
      löschen" entfernt es (Regeln 3, 27, 32, 33; Nachweis: Tests von `horse-record`,
      `stable-schema`, `progress-service`).
      Beleg: `horse-record.test.js`, `roster.test.js`, `stable-schema.test.js`, `progress-service.test.js`.
- [x] Kraftfutter geben setzt das Feld und speichert sofort; hat das Pferd schon eines, ändert sich
      nichts und die Reaktion „hat seine Portion schon" kommt zurück; es ändert kein Bedürfnis,
      nicht die Extras, nicht den Versorgt-Zähler (Regeln 46, 47; Nachweis: Tests `feed.js`,
      `stable-service`).
      Beleg: `feed.test.js`, `stable-service.test.js` (`giveConcentrate`).
- [x] Zu Beginn einer Reiteinheit mit dem Pferd ist das Kraftfutter verbraucht und gespeichert;
      die Reiteinheit meldet `boosted` bis zu ihrem Ende, auch über „Nochmal", „Nächster Parcours"
      und „Zur Auswahl"; ohne Reiten verfällt nichts; ein anderes Pferd zu reiten verbraucht es
      nicht (Regel 47, Entscheidung des Users; Nachweis: Tests `riding-unit`, `ride-session`).
      Beleg: `riding-unit.test.js` (Verbrauch zu Beginn, gespeichert), `ride-session.test.js`.
- [x] Über „Parcours" und „Freier Modus" im Hauptmenü wirkt das Kraftfutter genauso und wird zu
      Beginn verbraucht (Regeln 30, 47; Nachweis: Tests `riding-unit` für den Start aus dem
      Hauptmenü; kein eigener Smoke).
      Beleg: `riding-unit.test.js` (Hauptmenü beendet die Reiteinheit, Auswahl und Vorstart nicht), `ride-session.test.js`, `course-mode.test.js`.
- [x] Wird die App in einer Reiteinheit mit Kraftfutter geschlossen, ist es beim nächsten Öffnen
      verbraucht; wird sie vor dem Reiten geschlossen, ist es noch da (Regel 47, Grenzfälle;
      Nachweis: Tests `riding-unit` mit gespeichertem Zustand und neuem Dienst; Smoke stable-ride
      mit Neuladen, weil nur er das echte Speichern im Browser zeigt).
      Beleg: `riding-unit.test.js` (Neuladen), Smoke `stable-ride.spec.js` (Neuladen im Browser).
- [x] Mit Kraftfutter sind mittleres und höchstes Trab- und Galopp-Tempo und die Beschleunigung
      um den Spielwert erhöht (Richtwert +10 %, Tuning-Test hält ihn zwischen +5 und +15 %); die
      Grenzen der Gangarten, Wendigkeit, Rückwärtsrichten und Stopp am Zaun sind unverändert
      (Regel 47; Nachweis: Tests `boost-tuning`, `tuning`, `movement`).
      Beleg: `boost-tuning.test.js`, `movement.test.js`, `riding-sim.test.js`.
- [x] Formel Tempo-Band: Für jedes Hindernis-Element der Parcours-Daten (jede Art und Höhe) gilt
      `speedBand(el, tuningForBoost(t)) = speedFactor × speedBand(el, t)` für Unter- und
      Obergrenze, ebenso für das Mindesttempo zum Selbst-Springen; für Pferd und Pony (SRT-Regel
      18, Regel 47, Entscheidung des Users A1; Nachweis: Test `jump` über alle Elemente der
      Parcours-Daten, Test `boost-tuning`).
      Beleg: `boost-tuning.test.js` (alle Elemente aller Parcours), `jump.test.js` (Skala).
- [x] Formel erlaubte Zeit: `allowedTime` jedes Parcours ergibt mit und ohne Kraftfutter
      dieselbe Zahl; `referenceSpeed` liest nie die Spielwerte der Reiteinheit (Regel 47,
      SRT-Regel 34; Nachweis: Test `scoring` über alle Parcours, Test `course-mode` mit
      `boosted`).
      Beleg: `boost-tuning.test.js`, `scoring.test.js`.
- [x] Risiko, Absprungzone und Verweigerung ergeben für denselben Anreit-Zustand relativ zum
      (skalierten) Band dasselbe Ergebnis: gleicher Anteil des Tempos am Band, gleicher Abstand zur
      Zone, gleiche Richtung → gleiches Abwurfrisiko, gleiche Zone, gleiche Verweigerung, mit und
      ohne Kraftfutter; Fehlerpunkte und Sterne sind unverändert; `jump.zone`, `jump.risk`,
      `refusal` sind dasselbe Objekt (Regel 47, SRT-Regeln 18 bis 23; Nachweis: Tests `jump`,
      `boost-tuning`, `riding-sim` mit festem Zufall).
      Beleg: `boost-tuning.test.js` („the same share of the band and the same distance to the zone
      give the same risk“, auch mit Anteilen unter und über dem Band), `riding-sim.test.js`.
- [x] Mit Kraftfutter fliegt das Pferd bei jedem sauberen Sprung und beim Hopser um den Spielwert
      höher (Richtwert 0,18 m, Tuning-Test 0,15 bis 0,20 m); das ist nur sichtbar, das
      Abwurfrisiko bleibt; bei einem Abwurf berührt es die Stange wie bisher (Regel 47,
      Entscheidung des Users, SRT-Regel 23; Nachweis: Tests `riding-sim`, `jump`).
      Beleg: `boost-tuning.test.js`, `riding-sim.test.js` (höherer Bogen, Abwurf wie bisher, Hopser).
- [x] Die Gangarten passen bis zum erhöhten Höchsttempo (`canterMax × speedFactor`, Pferd und
      Pony) zum Tempo: die Hufe rutschen in der Stützphase nicht (Weg des Hufes am Boden innerhalb
      der bestehenden Toleranz der Gangart-Tests) (Regel 47, SRT-Regel 24; Nachweis: Tests
      `gaits` mit den Spielwerten der Reiteinheit).
      Beleg: `boost-gaits.test.js` (kein Rutschen bis zum erhöhten Höchsttempo; `gaits.js` bleibt unverändert, siehe Offene Punkte).
- [x] Pferd und Pony bekommen dieselbe Wirkung; die längenabhängigen Abstände des Ponys bleiben
      (`tuningForBoost(tuningForSize('pony'))`) (Regeln 12, 13, 47; Nachweis: Tests
      `boost-tuning`, `size-tuning`).
      Beleg: `boost-tuning.test.js`, `riding-sim.test.js`, `boost-gaits.test.js` (Pferd und Pony).
- [x] Beim Betreten des Reitplatzes (Vorstart bzw. freier Modus) mit `boosted` erscheint einmal die
      Einblendung „<Name> ist heute voller Schwung!" ohne Unterbrechung; ohne Kraftfutter nicht;
      nach „Nochmal" innerhalb der Reiteinheit nicht erneut (Regel 47, Entscheidung des Users;
      Nachweis: Tests des Ritt-Bildschirms mit jsdom und der Texte DE/EN).
      Beleg: `ride-screen.test.js`, `announce-toast.test.js`, `i18n/stable.test.js`, `riding-unit.test.js` (`takeAnnouncement`), Smoke `stable-ride.spec.js`.
- [x] Solange die Reiteinheit `boosted` ist, zeigt die Anzeige während des Reitens (Vorstart, Ritt,
      freier Modus) ein kleines Kraftfutter-Symbol mit dem Pferdenamen und einer Beschriftung für
      Bedienhilfen; Zeit, erlaubte Zeit, Fehler und nächstes Hindernis bleiben wie bisher
      (SRT-Regel 34, Regel 47; Nachweis: Tests der Anzeige mit jsdom; Smoke stable-ride prüft nur,
      dass das Symbol im echten Layout nichts überdeckt, Tablet und PC).
      Beleg: `ride-screen.test.js`, `boost-icon.test.js`, Smoke `stable-ride.spec.js` (Lage zum Hinweis-Text).
- [x] Das Hauptmenü zeigt neben dem Namen des gewählten Pferdes das Kraftfutter-Symbol, solange
      es ein unverbrauchtes Kraftfutter hat; nach Beginn der Reiteinheit nicht mehr (Regeln 30,
      46; Nachweis: Tests des Hauptmenüs mit jsdom und von `stable-service`).
      Beleg: `greeting.test.js`, Smoke `stable-ride.spec.js`.
- [x] Ein beendeter Parcours-Ritt mit Kraftfutter zählt für Sterne, Freischaltung, Bestleistung,
      Auszeichnungen, Zähler und Einzugs-Bedingungen wie jeder andere (Regel 48; Nachweis: Tests
      `progress-service`, `ride-session`).
      Beleg: `ride-session.test.js`, `progress-service.test.js`, `progress.test.js`, `course-mode.test.js`.
- [x] Die Bestleistung merkt sich `boosted`; eine bessere Bestleistung ersetzt sie mit ihrem
      eigenen Merkmal; Bestleistungen ohne Feld gelten als ohne Kraftfutter (Regeln 31, 48;
      Nachweis: Tests `progress`, `progress-service`, `course-catalog`).
      Beleg: `progress.test.js`, `progress-service.test.js`, `course-catalog.test.js`, `screens.test.js` (Karte).
- [x] Die Ergebnisanzeige zeigt nach einem Ritt mit Kraftfutter die Zeile „mit Kraftfutter" mit
      Symbol, die Parcours-Auswahl das Symbol neben dem Pferdenamen der Bestleistung; Texte in
      Deutsch und Englisch, freundlich (Regel 48; Nachweis: Tests `result-summary`, der
      Bildschirme mit jsdom und der Texte; Smoke stable-ride nur für die Anzeige nach Neuladen im
      Browser).
      Beleg: `result-summary.test.js`, `courses/screens.test.js`, Smoke `stable-ride.spec.js`.
- [x] Auf dem Reitplatz sieht ein Pferd mit Kraftfutter aus wie ohne (Regel 47; Nachweis: Test,
      dass die Ansicht des Pferdes `boosted` nur für die Gangart-Spielwerte liest, nicht für Fell,
      Größe oder Ausrüstung).
      Beleg: `boost-gaits.test.js` (Ansicht liest `boost` nicht).
- [x] Das SRT-Konzept trägt die Sätze zu Nicht-Ziel „Eigenschaften", zu SRT-Regel 34 (danach als
      Zeile „- Regel 34"), zu den SRT-Regeln 35, 43, 44, 48 und 55 und zu „Sprung und Wertung";
      `npm run check:stable-docs` prüft sie (Abschnitt „Auswirkungen auf den
      Springreiten-Trainer"; Nachweis: Prüf-Skript und sein Test).
      Beleg: `npm run check:stable-docs`, `tests/build/check-stable-docs.test.js`.
- [x] Keine Spielwerte außerhalb von `tuning.js`; Domain und Application ohne three.js/DOM
      (CLAUDE.md; Nachweis: Lint, Tuning-Test).
      Beleg: `boost-tuning.test.js` (alle neuen Werte aus `tuning.js`), ESLint-Schichtregeln.

## Entscheidungen des Users 2026-12-12
- Eine Kraftfutter-Portion gilt für die ganze Reiteinheit (verbraucht zu ihrem Beginn, Wirkung
  bis zu ihrem Ende).
- Der höhere Sprung ist nur sichtbar (+0,15 bis 0,20 m, deutlich sichtbar); Abwurf- und
  Fehlerregeln bleiben.
- Volles Tempo wird nicht bestraft: Das Tempo-Band wächst mit demselben Faktor wie das Tempo
  (A1).
- Beim Betreten des Reitplatzes die Einblendung „<Name> ist heute voller Schwung!"; ein kleines
  Symbol am Pferdenamen in der Anzeige während des Ritts (kleine Änderung von SRT-Regel 34).

## Entscheidung Koordinator 2026-12-12 (Empfehlung übernommen, vom User jederzeit änderbar)
- Wirkung +10 % Tempo und Beschleunigung (Fenster 5 bis 15 %); Richtwert Sprungbogen 0,18 m.
- Gewertete Ritte zählen normal; Merkmal an der Bestleistung statt getrennter Bestenliste.
- Kraftfutter-Symbol neben dem Namen im Hauptmenü.
- Der Start aus dem Hauptmenü ist mit Tests von `riding-unit` belegt; kein eigener Smoke.
- Kein neuer `SAVE_VERSION`: die neuen Felder sind additiv mit Rückfall.

## Offene Punkte
- Abweichung `gaits.js`: bleibt unverändert; die Hufe rutschen bis zum erhöhten Höchsttempo nicht,
  weil das Beinmodell die Hufe am Boden verankert (Beleg: `boost-gaits.test.js`, Messung im Anhang
  der Mini-Spec).
- Entscheidung Koordinator 2026-12-12 (QA-Runde 1): Das Abwurfrisiko außerhalb des Zielbereichs
  zählt die Abweichung relativ zum mitgewachsenen Band (geteilt durch dessen Faktor), damit volles
  Tempo mit Kraftfutter nicht bestraft wird (Regel 47, Entscheidung des Users).
- QA-Runde 1 (medium): Der Smoke zum Kraftfutter-Chip prüft eine Fenstergröße im freien Reiten;
  ein Parcours-Ritt in Tablet-Größe mit der Anzeige aus SRT-Regel 34 ist noch nicht im Browser
  geprüft (die Abnahme am Gerät macht Zoe).
- Konzept, „Offene Punkte (Koppel und Futterplatz)" 1 und 2 (Heu vor Kraftfutter, Ponys).
- Nach dem Zusammenführen der Wellen 8 und 9 prüft der Koordinator Ist-Stand und Dateinamen
  dieses Tickets noch einmal.

## Links
- Konzept: [Pferdestall](../concept.md), Regeln 3, 13, 27, 30–33, 46–48; Abschnitte „Offene
  Punkte (Koppel und Futterplatz)", „Recherche Koppel und Kraftfutter", „Auswirkungen auf den
  Springreiten-Trainer".
- Architektur: [Welle 10](../../../specs/pferdestall/architecture.md).
- Folgt: [STA-032b](STA-032b-web-futterplatz.md).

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

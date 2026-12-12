---
id: STA-032a
title: Kraftfutter-Wirkung – schneller laufen und höher springen in der nächsten Reiteinheit, Bestleistung mit Merkmal
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-030, STA-031]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (Tablet zuerst, PC, Handy); der native Port (Branch `kmp-cmp`)
übernimmt die Regeln später.

Auslöser: Entscheidung des Users vom 2026-12-12 für Zoe: Am Futterplatz bekommt ein Pferd
Kraftfutter; dann läuft es schneller und springt höher, überall, auch im gewerteten Parcours, für
den nächsten Ritt, danach ist es verbraucht. Regeln 47 und 48 sind neu, Regeln 3, 13, 27, 30, 31,
32 und 33 geändert (Konzept, Änderung vom 2026-12-12).

Dieses Ticket legt die Fachlogik und die Wirkung beim Reiten an; den Futterplatz im Stall (Weg,
Wahl der Sorte, Oberfläche) bringt STA-032b. Bis dahin gibt es Kraftfutter nur über die
Fachlogik und den Testhaken; für Zoe ist noch nichts sichtbar.

Ist: Pferde reiten und springen gleich (Nicht-Ziel „Pflege beeinflusst das Reiten nicht"); Pony
über `tuningForSize`. Bestleistungen merken sich `horseBox`.

Technischer Plan: Architektur, Abschnitt „Welle 10: Futterplatz und Kraftfutter"; die Mini-Spec
`STA-032-futterplatz-kraftfutter.md` legt dieses Ticket an (für STA-032a und STA-032b).

## Ziel
Ein Pferd mit Kraftfutter läuft in seiner nächsten Reiteinheit spürbar schneller und springt
sichtbar höher, in jedem Modus; zu Beginn der Reiteinheit ist das Kraftfutter verbraucht.
Gewertete Ritte zählen normal, die Bestleistung trägt das Merkmal „mit Kraftfutter".

## Scope
- In: Feld `boost` je Pferd mit Bereinigung; `giveConcentrate` (Fachlogik und Dienst, Reaktion
  bei schon vorhandenem Kraftfutter); `TUNING.boost` und `tuningForBoost`; Verbrauch beim Beginn der
  Reiteinheit, Wirkung bis zu ihrem Ende, auch über das Hauptmenü; Merkmal `boosted` an der
  Bestleistung, in der Ergebnisanzeige (Zeile „mit Kraftfutter") und in der Parcours-Auswahl
  (Symbol); Startpferd, neue Pferde und „Fortschritt löschen" ohne Kraftfutter; Testhaken
  (`stable()` nennt `boost` je Pferd, `ridingUnit()` nennt `boosted`); Texte DE/EN; SRT-Konzept
  (Nicht-Ziel „Eigenschaften", Regeln 35, 43, 44, 48, 55) und die Einträge dazu in
  `scripts/check-stable-docs.mjs`.
- Out: Futterplatz, Weg, Wahl der Sorte, Symbol in der Nahansicht (STA-032b); Kraftfutter-Symbol
  während des Ritts (offener Punkt 3 des Konzepts); geringeres Abwurfrisiko (offener Punkt 2);
  Koppel (STA-033a).

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle, das Konzept (Regeln 47, 48) und die
Architektur.

| Ansicht/Zustand | Sichtbar | Hinweise |
| --- | --- | --- |
| Reiten mit Kraftfutter | Pferd sieht aus wie immer; schneller in Trab und Galopp, höherer Bogen beim Sprung und Hopser | kein Symbol im Ritt |
| Ergebnisanzeige nach Ritt mit Kraftfutter | zusätzliche Zeile mit Kraftfutter-Symbol und „mit Kraftfutter" | freundlich, nie abwertend |
| Parcours-Auswahl | neben dem Pferdenamen der Bestleistung das Kraftfutter-Symbol, wenn sie mit Kraftfutter geritten wurde | Symbol mit Beschriftung für Bedienhilfen |

## Akzeptanzkriterien
- [ ] Jedes Pferd hat ein gespeichertes Feld „unverbrauchtes Kraftfutter"; Startpferd (übernommen
      oder neu), neue Pferde und ein unlesbarer Wert beginnen ohne Kraftfutter; „Fortschritt
      löschen" entfernt es (Regeln 3, 27, 32, 33; Nachweis: Tests von `horse-record`,
      `stable-schema`, `progress-service`).
      Beleg: offen (Umsetzung).
- [ ] Kraftfutter geben setzt das Feld und speichert sofort; hat das Pferd schon eines, ändert sich
      nichts und die Reaktion „hat seine Portion schon" kommt zurück; es ändert kein Bedürfnis,
      nicht die Extras, nicht den Versorgt-Zähler (Regeln 46, 47; Nachweis: Tests `feed.js`,
      `stable-service`).
      Beleg: offen (Umsetzung).
- [ ] Zu Beginn einer Reiteinheit mit dem Pferd ist das Kraftfutter verbraucht und gespeichert;
      die Reiteinheit meldet `boosted` bis zu ihrem Ende, auch über „Nochmal", „Nächster Parcours"
      und „Zur Auswahl"; ohne Reiten verfällt nichts; ein anderes Pferd zu reiten verbraucht es
      nicht (Regel 47; Nachweis: Tests `riding-unit`, `ride-session`).
      Beleg: offen (Umsetzung).
- [ ] Über „Parcours" und „Freier Modus" im Hauptmenü wirkt das Kraftfutter genauso und wird zu
      Beginn verbraucht (Regeln 30, 47; Nachweis: Tests `riding-unit`, Smoke stable-ride).
      Beleg: offen (Umsetzung).
- [ ] Wird die App in einer Reiteinheit mit Kraftfutter geschlossen, ist es beim nächsten Öffnen
      verbraucht; wird sie vor dem Reiten geschlossen, ist es noch da (Regel 47, Grenzfälle;
      Nachweis: Smoke stable-ride mit Neuladen).
      Beleg: offen (Umsetzung).
- [ ] Mit Kraftfutter sind mittleres und höchstes Trab- und Galopp-Tempo und die Beschleunigung
      um den Spielwert erhöht (Richtwert +10 %, Tuning-Test hält ihn zwischen +5 und +15 %); die
      Grenzen der Gangarten, Wendigkeit, Rückwärtsrichten und Stopp am Zaun sind unverändert
      (Regel 47; Nachweis: Tests `boost-tuning`, `tuning`, `movement`).
      Beleg: offen (Umsetzung).
- [ ] Mit Kraftfutter fliegt das Pferd bei jedem sauberen Sprung und beim Hopser um den Spielwert
      höher (Richtwert 0,10 m, Tuning-Test 0,05 bis 0,15 m); bei einem Abwurf berührt es die
      Stange wie bisher (Regel 47, SRT-Regel 23; Nachweis: Tests `riding-sim`, `jump`).
      Beleg: offen (Umsetzung).
- [ ] Absprungzone, Zielbereich des Tempos, Abwurfrisiko, Verweigerung, erlaubte Zeit,
      Fehlerpunkte und Sterne sind mit und ohne Kraftfutter gleich: `tuningForBoost` gibt für
      diese Teile dasselbe Objekt zurück, und ein Ritt mit gleichen Eingaben im Zielbereich ergibt
      dieselbe Wertung (Regel 47; Nachweis: Tests `boost-tuning`, `jump`, `riding-sim`).
      Beleg: offen (Umsetzung).
- [ ] Pferd und Pony bekommen dieselbe Wirkung; die längenabhängigen Abstände des Ponys bleiben
      (`tuningForBoost(tuningForSize('pony'))`) (Regeln 12, 13, 47; Nachweis: Tests
      `boost-tuning`, `size-tuning`).
      Beleg: offen (Umsetzung).
- [ ] Ein beendeter Parcours-Ritt mit Kraftfutter zählt für Sterne, Freischaltung, Bestleistung,
      Auszeichnungen, Zähler und Einzugs-Bedingungen wie jeder andere (Regel 48; Nachweis: Tests
      `progress-service`, `ride-session`).
      Beleg: offen (Umsetzung).
- [ ] Die Bestleistung merkt sich `boosted`; eine bessere Bestleistung ersetzt sie mit ihrem
      eigenen Merkmal; Bestleistungen ohne Feld gelten als ohne Kraftfutter (Regeln 31, 48;
      Nachweis: Tests `progress`, `progress-service`, `course-catalog`).
      Beleg: offen (Umsetzung).
- [ ] Die Ergebnisanzeige zeigt nach einem Ritt mit Kraftfutter die Zeile „mit Kraftfutter" mit
      Symbol, die Parcours-Auswahl das Symbol neben dem Pferdenamen der Bestleistung, auch nach
      Neuladen; Texte in Deutsch und Englisch, freundlich (Regel 48; Nachweis: Tests
      `result-summary`, der Bildschirme und der Texte, Smoke stable-ride).
      Beleg: offen (Umsetzung).
- [ ] Auf dem Reitplatz sieht ein Pferd mit Kraftfutter aus wie ohne (Regel 47; Nachweis: Test,
      dass die Ansicht des Pferdes `boosted` nicht liest).
      Beleg: offen (Umsetzung).
- [ ] Das SRT-Konzept trägt die Sätze zu Nicht-Ziel „Eigenschaften" und den Regeln 35, 43, 44, 48
      und 55; `npm run check:stable-docs` prüft sie (Abschnitt „Auswirkungen auf den
      Springreiten-Trainer"; Nachweis: Prüf-Skript und sein Test).
      Beleg: offen (Umsetzung).
- [ ] Keine Spielwerte außerhalb von `tuning.js`; Domain und Application ohne three.js/DOM
      (CLAUDE.md; Nachweis: Lint, Tuning-Test).
      Beleg: offen (Umsetzung).

## Entscheidung Koordinator 2026-12-12 (Empfehlung übernommen, vom User jederzeit änderbar)
- „Nächster Ritt" = nächste Reiteinheit; verbraucht zu ihrem Beginn, Wirkung bis zu ihrem Ende.
- Wirkung +10 % Tempo und Beschleunigung, +0,10 m Sprungbogen; Sprung- und Wertungsregeln
  unverändert, daher wirft zu schnelles Anreiten wie bisher eher ab.
- Gewertete Ritte zählen normal; Merkmal an der Bestleistung statt getrennter Bestenliste.
- Kein neuer `SAVE_VERSION`: die neuen Felder sind additiv mit Rückfall.

## Offene Punkte
- Konzept, offene Punkte 1 bis 5 (Hafer doppelt, nur sichtbar höher, kein Symbol im Ritt, Heu vor
  Kraftfutter, Ponys).

## Links
- Konzept: [Pferdestall](../concept.md), Regeln 3, 13, 27, 30–33, 46–48; Abschnitte „Offene
  Punkte (Koppel und Futterplatz)", „Recherche Koppel und Kraftfutter".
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

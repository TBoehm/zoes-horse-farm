---
id: STA-032b
title: Futterplatz – Pferd zum Futterplatz führen, Kraftfutter wählen, fressen, zurück in die Box
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-032a, STA-029, STA-030]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (Tablet zuerst, PC, Handy); der native Port (Branch `kmp-cmp`)
übernimmt die Regeln später.

Auslöser: Entscheidung des Users vom 2026-12-12 für Zoe: ein Futterplatz auf dem Hof neben dem
Führweg; Zoe tippt „Zum Futterplatz", Reiterin und Pferd gehen von selbst hin (wie beim
Trockenführen, kein Mini-Spiel), Zoe wählt das Kraftfutter, das Pferd frisst und wird zurück in
seine Box geführt. Regel 46 ist neu, Regeln 4, 6, 10, 18, 36, 37 und 38 sind geändert. Nach dem
Konzept-Review (Runde 1) heißt das Extra „Hafer" künftig „Leckerli" (Hafer gibt es nur noch als
Kraftfutter), und der Gang zum Futterplatz macht das Pferd zum gewählten Pferd.

Ist (nach STA-032a und STA-029): Kraftfutter und seine Wirkung gibt es in der Fachlogik; im Stall gibt es
keinen Weg dorthin. Hof, Führweg, Reiterin, Halfter, `dryWalkPlan` und `outdoorShot` gibt es
(STA-028, STA-029). Das Extra heißt im Code `oats` (`care.js` `EXTRAS`, Auswahl `feed`, Symbol,
i18n `stable.item.oats` „Hafer"). Die Wellen 8 und 9 sind beim Schreiben nicht in `main`; der
Koordinator prüft Ist-Stand und Dateinamen nach ihrem Zusammenführen noch einmal.

Technischer Plan: Architektur, Abschnitt „Welle 10: Futterplatz und Kraftfutter"; Mini-Spec
`STA-032-futterplatz-kraftfutter.md` (aus STA-032a), Abschnitte zu Weg, Ablauf und Oberfläche.

## Ziel
In der Auswahl „Füttern" führt „Zum Futterplatz" das Pferd hinaus zum Futterplatz; dort wählt Zoe
Hafer, Müsli oder Pellets, das Pferd frisst und kommt zurück in seine Box und hat damit Kraftfutter
für die nächste Reiteinheit. Das Extra „Hafer" heißt jetzt „Leckerli".

## Scope
- In: Futterplatz auf dem Hof (überdachter Trog, im Mesh `stable-outdoor`, `LEAD_FREE` frei);
  Button „Zum Futterplatz" in „Füttern" mit Zustand „erledigt"; Weg `feedWalkPlan` (hin, eine
  Blende zurück); der Start macht das Pferd zum gewählten Pferd (`selectedBox`); Wahl der Sorte mit drei Buttons und „Zurück"; Fressen mit Portion im Trog,
  Kauen, Freude; Rückweg; „Zurück"/Esc und Verlust der 3D-Darstellung; Kraftfutter-Symbol in der
  Nahansicht; Grenzen bis 568 × 320; Stall-Tipps; Texte DE/EN; SRT-Nicht-Ziel „Gelände" (Satz zum
  Futterplatz) mit Eintrag im Prüf-Skript; Schritt `feedstand` der Prüf-Seite; Umbenennung des
  Extras `oats` in `treat` „Leckerli"/„Treat" (`care.js`, `stable-flow.js`, Auswahl `feed`,
  `stable-icons.js`, i18n DE/EN, Tests; kein Spielstand betroffen).
- Out: Wirkung beim Reiten, Merkmal der Bestleistung und Symbol im Hauptmenü (STA-032a); Koppel
  (STA-033a bis STA-033c); neue
  Geräusche (Konzept: keine); Messung am Tablet.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle, das Konzept (Regeln 6, 18, 36, 38,
46) und die Mini-Spec. Symbole sind Inline-Grafiken mit kurzer Beschriftung.

| Ansicht/Zustand | Sichtbar | Hinweise |
| --- | --- | --- |
| Auswahl „Füttern" | Heu, Wasser, Leckerli, Karotte, Apfel und „Zum Futterplatz" (Trog-Symbol) | mindestens 64 × 64 Pixel; mit Haken, solange Kraftfutter unverbraucht |
| Gang hin | wie Trockenführen: Reiterin legt Halfter an, führt das Pferd aus Box und Gasse (Blende ab Box 2) hinaus zum Futterplatz; „Zurück" sichtbar | Kamera draußen schräg vorn auf der Seite der Reiterin |
| Wahl am Futterplatz | Pferd und Reiterin am Trog; drei Buttons Hafer, Müsli, Pellets mit Symbol und Namen, kurzer freundlicher Satz, „Zurück" | ganzes Pferd frei, auch bei 568 × 320 |
| Fressen | Portion der gewählten Sorte im Trog, Pferd frisst (Kauen), schnaubt, Ohren nach vorn | etwa 6 Sekunden |
| Zurück | eine Blende vor die Tür der Box, Reiterin führt hinein, Halfter ab, Reiterin geht; Nahansicht mit acht Buttons und Kraftfutter-Symbol neben dem Namen | |
| „Zum Futterplatz" mit unverbrauchtem Kraftfutter | kein Ablauf; Pferd zeigt freundlich „hat seine Portion schon" | |

## Akzeptanzkriterien
- [ ] Auf dem Hof neben dem Führweg steht ein überdachter Futterplatz mit Trog; er versperrt den
      Führweg nicht und reagiert nicht auf Antippen (Regeln 4, 38, 46; Nachweis: Tests `layout`,
      `outdoor-plan`/Gelände gegen `LEAD_FREE`, Sicht-QA).
      Beleg: offen (Umsetzung).
- [ ] Die Auswahl „Füttern" zeigt „Zum Futterplatz"; ein Tipp startet den Ablauf: Die Reiterin
      legt das Halfter an und führt das Pferd im Schritt aus der Box durch die Gasse (Blende ab
      Box 2) hinaus zum Futterplatz; mit dem Tipp ist das Pferd das gewählte Pferd, auch nach
      „Zurück" (Regeln 18, 28, 38, 46; Nachweis: Automaten-, Wege- und Ablauf-Tests, Tests
      `stable-service`, Smoke stable-feed-stand).
      Beleg: offen (Umsetzung).
- [ ] Der Weg hin dauert für jede Box und Pferd wie Pony im Schritt mindestens 8 und höchstens
      15 Sekunden (Richtwert 12, Spielwert) (Regel 46; Nachweis: Tuning- und Wege-Tests).
      Beleg: offen (Umsetzung).
- [ ] Am Futterplatz erscheinen drei Buttons Hafer, Müsli und Pellets und „Zurück"; ein Tipp auf
      eine Sorte gibt das Kraftfutter (sofort gespeichert), zeigt die Portion im Trog, das Pferd
      frisst sichtbar und hörbar etwa 6 Sekunden und freut sich (Regel 46; Nachweis:
      Automaten-Tests, Tests `feed-choice`, Smoke stable-feed-stand).
      Beleg: offen (Umsetzung).
- [ ] Danach bringt genau eine Blende das Paar vor die Tür der Box; die Reiterin führt das Pferd
      hinein, nimmt das Halfter ab und geht; die Auswahl ist geschlossen (Regeln 38, 46; Nachweis:
      Wege- und Ablauf-Tests, Smoke stable-feed-stand).
      Beleg: offen (Umsetzung).
- [ ] „Zurück" bzw. Esc beendet den Ablauf in jedem Moment: Das Pferd steht sofort ohne Halfter in
      seiner Box, die Reiterin ist fort; vor dem Tipp auf eine Sorte ist kein Kraftfutter gegeben,
      danach bleibt es gegeben (Regel 46; Nachweis: Ablauf-Tests „cancel at every moment",
      Automaten-Tests).
      Beleg: offen (Umsetzung).
- [ ] Wird die App beim Gang geschlossen, steht das Pferd beim nächsten Öffnen in seiner Box, mit
      Kraftfutter genau dann, wenn vorher eine Sorte angetippt war (Regel 46, Grenzfälle;
      Nachweis: Smoke stable-feed-stand mit Neuladen).
      Beleg: offen (Umsetzung).
- [ ] Ein Verlust der 3D-Darstellung beendet den Gang wie „Zurück"; ein schon gegebenes
      Kraftfutter bleibt gegeben (Regel 10; Nachweis: Ablauf- und Bildschirm-Tests).
      Beleg: offen (Umsetzung).
- [ ] Während des Ablaufs sind die Buttons der Auswahl ohne Wirkung; der Gang ändert kein
      Bedürfnis, keine Extras, nicht den Versorgt-Zähler, geht auch mit offenen Bedürfnissen;
      eine Decke bleibt auf (Regel 46; Nachweis: Automaten- und Ablauf-Tests).
      Beleg: offen (Umsetzung).
- [ ] Hat das Pferd ein unverbrauchtes Kraftfutter, ist „Zum Futterplatz" als erledigt markiert,
      ein Tipp zeigt nur die freundliche Reaktion ohne Ablauf; die Nahansicht zeigt neben dem
      Namen das Kraftfutter-Symbol (kein Bedürfnis-Symbol) (Regeln 6, 46; Nachweis: Tests der
      Auswahl und des HUD, Smoke stable-feed-stand).
      Beleg: offen (Umsetzung).
- [ ] Für den Gang gelten die Führ-, Wege- und Kamera-AKs von STA-028: Reiterin links an der
      Schulter, Strick nie am Boden, nie im Pferd oder in einer Wand, Kamera draußen schräg vorn
      auf der Seite der Reiterin zeigt beide bei 1024 × 768 und 568 × 320 (Regel 38; Nachweis:
      Figur-, Wege- und Kamera-Tests für `feedWalkPlan`).
      Beleg: offen (Umsetzung).
- [ ] „Zum Futterplatz" und die drei Kraftfutter-Buttons sind mindestens 64 × 64 Pixel groß; bis
      568 × 320 ist kein Button verdeckt, nichts scrollt, und das ganze Pferd bleibt frei (Regel 36;
      Nachweis: Layout- und HUD-Tests, Smoke stable-feed-stand mit Smartphone-Block `@variant`).
      Beleg: offen (Umsetzung).
- [ ] Die Stall-Tipps nennen den Futterplatz; Texte in Deutsch und Englisch sind freundlich und
      richtig (kleine Portion, kein Ersatz für Heu) (Regeln 37, 46; Nachweis: Tests der
      Stall-Tipps und der Texte).
      Beleg: offen (Umsetzung).
- [ ] Das Bild am Futterplatz bleibt in den Grenzen der Mini-Spec (kein neuer Draw Call, kein neues
      Shader-Programm); die Prüf-Seite hat den Schritt `feedstand` (Regel 9; Nachweis:
      Budget-Tests, Smoke stable-harness).
      Beleg: offen (Umsetzung).
- [ ] Das Extra „Hafer" heißt in der Auswahl „Füttern", im Symbol, in Stall-Tipps und Texten
      „Leckerli" (EN „Treat"); im Code `treat` statt `oats`; „Hafer" erscheint nur noch als Sorte
      des Kraftfutters; Wirkung und Grenze der Extras bleiben (Regel 18; Nachweis: Tests
      `care.js`, `stable-flow`, der Auswahl, der Texte und eine Suche ohne Treffer für
      `stable.item.oats`).
      Beleg: offen (Umsetzung).
- [ ] Das SRT-Nicht-Ziel „Gelände" nennt den Futterplatz als Teil des Stalls; das Prüf-Skript
      prüft den Satz (Nachweis: `npm run check:stable-docs` und sein Test).
      Beleg: offen (Umsetzung).

## Entscheidung Koordinator 2026-12-12 (Empfehlung übernommen, vom User jederzeit änderbar)
- „Zum Futterplatz" steht in der Auswahl „Füttern" (keine neunte Taste der Nahansicht).
- Drei Sorten mit gleicher Wirkung; die Sorte wird nicht gespeichert; gegeben mit dem Tipp auf die
  Sorte.
- Hinweg ohne Überspringen (wie Trockenführen), Rückweg mit genau einer Blende.
- Nach dem Konzept-Review (Runde 1): Das Extra „Hafer" heißt „Leckerli"; der Gang zum
  Futterplatz macht das Pferd zum gewählten Pferd.

## Offene Punkte
- Konzept, „Offene Punkte (Koppel und Futterplatz)" 1 (Heu vor Kraftfutter in den Tipps).
- Lage und Aussehen des Futterplatzes legt die Mini-Spec fest; die Optik nimmt Zoe am Tablet ab.

## Links
- Konzept: [Pferdestall](../concept.md), Regeln 4, 6, 10, 18, 28, 36–38, 46.
- Architektur: [Welle 10](../../../specs/pferdestall/architecture.md).
- Grundlage: [STA-032a](STA-032a-web-kraftfutter-wirkung.md), [STA-029](STA-029-web-trockenfuehren-fuehrweg.md),
  [STA-030](STA-030-web-fertigmachen-zum-reitplatz.md).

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

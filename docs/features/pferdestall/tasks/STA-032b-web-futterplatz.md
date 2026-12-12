---
id: STA-032b
title: Futterplatz – Pferd zum Futterplatz führen, Kraftfutter wählen, fressen, zurück in die Box
status: in-review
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
- [x] Auf dem Hof neben dem Führweg steht ein überdachter Futterplatz mit Trog; er versperrt den
      Führweg nicht und reagiert nicht auf Antippen (Regeln 4, 38, 46; Nachweis: Tests `layout`,
      `outdoor-plan`/Gelände gegen `LEAD_FREE`, Sicht-QA).
      Beleg: `layout.test.js` (`LEAD_FREE` bleibt frei, Kamera-Scheibe), `outdoor-plan.test.js` (Teile `feed.*`, Dreiecke), `stable-scene.test.js` (kein Treffer auf Trog, Dach und Pfosten für jeden Pick-Filter), `outdoor-camera.test.js` (Sicht am Futterplatz), `walk-path.test.js` (Hüllen-gegen-Festkörper-Test auch für `feedWalk`).
- [x] Die Auswahl „Füttern" zeigt „Zum Futterplatz"; ein Tipp startet den Ablauf: Die Reiterin
      legt das Halfter an und führt das Pferd im Schritt aus der Box durch die Gasse (Blende ab
      Box 2) hinaus zum Futterplatz; mit dem Tipp ist das Pferd das gewählte Pferd, auch nach
      „Zurück" (Regeln 18, 28, 38, 46; Nachweis: Automaten-, Wege- und Ablauf-Tests, Tests
      `stable-service`, Smoke stable-feed-stand).
      Beleg: `stable-flow.test.js` (Gang startet, Effekt `select`), `walk-path.test.js` (`feedWalkPlan`, Blende ab Box 2), `stable-screen-editor.test.js` (Gang mit dem echten Auswahl-Baustein), `selections/feed.test.js`; Smoke `stable-feed-stand.spec.js`.
- [x] Der Weg hin dauert für jede Box und Pferd wie Pony im Schritt mindestens 8 und höchstens
      15 Sekunden (Richtwert 12, Spielwert) (Regel 46; Nachweis: Tuning- und Wege-Tests).
      Beleg: `walk-path.test.js` (16 Fälle, 8 bis 15 s), `tuning.test.js` (`feedWalk`).
- [x] Am Futterplatz erscheinen drei Buttons Hafer, Müsli und Pellets und „Zurück"; ein Tipp auf
      eine Sorte gibt das Kraftfutter (sofort gespeichert), zeigt die Portion im Trog, das Pferd
      frisst sichtbar und hörbar etwa 6 Sekunden und freut sich (Regel 46; Nachweis:
      Automaten-Tests, Tests `feed-choice`, Smoke stable-feed-stand).
      Beleg: `stable-flow.test.js` (`feedPick`, nur drei Sorten), `selections/feed.test.js` (Sorten-Buttons, Satz, Effekt `concentrate`), `stable-service.test.js` (Aktion `concentrate`, sofort gespeichert), `reactions.test.js` (Kauen), `sequences.test.js` (Portion, Fressdauer, Schnauben), `care-motion.test.js` (`eatFor`); Smoke `stable-feed-stand.spec.js`.
- [x] Danach bringt genau eine Blende das Paar vor die Tür der Box; die Reiterin führt das Pferd
      hinein, nimmt das Halfter ab und geht; die Auswahl ist geschlossen (Regeln 38, 46; Nachweis:
      Wege- und Ablauf-Tests, Smoke stable-feed-stand).
      Beleg: `walk-path.test.js` (genau eine Blende zurück, Ende in der Box), `sequences.test.js` (Halfter ab, Reiterin geht), `stable-flow.test.js` (`runEnd` schließt die Auswahl), `stable-screen-editor.test.js`; Smoke `stable-feed-stand.spec.js`.
- [x] „Zurück" bzw. Esc beendet den Ablauf in jedem Moment: Das Pferd steht sofort ohne Halfter in
      seiner Box, die Reiterin ist fort; vor dem Tipp auf eine Sorte ist kein Kraftfutter gegeben,
      danach bleibt es gegeben (Regel 46; Nachweis: Ablauf-Tests „cancel at every moment",
      Automaten-Tests).
      Beleg: `sequences.test.js` („ends in the box at once when it is cancelled at any moment"), `stable-flow.test.js` („back ends the walk in every phase"), `stable-screen-editor.test.js` („Back at the trough", Portion nicht gegeben); Smoke `stable-feed-stand.spec.js`.
- [x] Wird die App beim Gang geschlossen, steht das Pferd beim nächsten Öffnen in seiner Box, mit
      Kraftfutter genau dann, wenn vorher eine Sorte angetippt war (Regel 46, Grenzfälle;
      Nachweis: Smoke stable-feed-stand mit Neuladen).
      Beleg: Smoke `stable-feed-stand.spec.js` („a reload during the walk gives no portion"); `stable-service.test.js` (Portion erst mit dem Tipp gespeichert).
- [x] Ein Verlust der 3D-Darstellung beendet den Gang wie „Zurück"; ein schon gegebenes
      Kraftfutter bleibt gegeben (Regel 10; Nachweis: Ablauf- und Bildschirm-Tests).
      Beleg: `selections/feed.test.js` („lost" sendet `back`), `sequences.test.js` (Abbruch jederzeit), `stable-screen-editor.test.js` („a loss while the horse eats …", Portion bleibt gegeben; „a loss on the way out …", nichts gegeben).
- [x] Während des Ablaufs sind die Buttons der Auswahl ohne Wirkung; der Gang ändert kein
      Bedürfnis, keine Extras, nicht den Versorgt-Zähler, geht auch mit offenen Bedürfnissen;
      eine Decke bleibt auf (Regel 46; Nachweis: Automaten- und Ablauf-Tests).
      Beleg: `stable-flow.test.js` („events of the other buttons do nothing", `inert cells`), `stable-service.test.js` („it changes no need, no extra, not the cared-for counter", die Decke steht im verglichenen Datensatz).
- [x] Hat das Pferd ein unverbrauchtes Kraftfutter, ist „Zum Futterplatz" als erledigt markiert,
      ein Tipp zeigt nur die freundliche Reaktion ohne Ablauf; die Nahansicht zeigt neben dem
      Namen das Kraftfutter-Symbol (kein Bedürfnis-Symbol) (Regeln 6, 46; Nachweis: Tests der
      Auswahl und des HUD, Smoke stable-feed-stand).
      Beleg: `selections/feed.test.js` (Haken und Textalternative, nur Reaktion ohne Schreiben), `stable-flow.test.js` (`feedHas`), `stable-hud.test.js` (Symbol am Namen), `stable-screen-editor.test.js` („a horse with a portion shows only a reaction", Spielstand unverändert); Smoke `stable-feed-stand.spec.js` (der Haken ist im Browser gezeichnet).
- [x] Für den Gang gelten die Führ-, Wege- und Kamera-AKs von STA-028: Reiterin links an der
      Schulter, Strick nie am Boden, nie im Pferd oder in einer Wand, Kamera draußen schräg vorn
      auf der Seite der Reiterin zeigt beide bei 1024 × 768 und 568 × 320 (Regel 38; Nachweis:
      Figur-, Wege- und Kamera-Tests für `feedWalkPlan`).
      Beleg: `walk-path.test.js` (allgemeine Wege-Invarianten gelten für `feedWalk`), `sequences.test.js` (Führfigur), `outdoor-camera.test.js` (Kamera für Box 1, 2, 8 und freie Sicht am Futterplatz).
- [x] „Zum Futterplatz" und die drei Kraftfutter-Buttons sind mindestens 64 × 64 Pixel groß; bis
      568 × 320 ist kein Button verdeckt, nichts scrollt, und das ganze Pferd bleibt frei (Regel 36;
      Nachweis: Layout- und HUD-Tests, Smoke stable-feed-stand mit Smartphone-Block `@variant`).
      Beleg: `selections/feed.test.js`, `stable-hud.test.js`, `selections.test.js`, `stable-layout.test.js` (Zellen mindestens 64 Pixel); Smoke `stable-feed-stand.spec.js` mit Smartphone-Block `@variant`.
- [x] Die Stall-Tipps nennen den Futterplatz; Texte in Deutsch und Englisch sind freundlich und
      richtig (kleine Portion, kein Ersatz für Heu) (Regeln 37, 46; Nachweis: Tests der
      Stall-Tipps und der Texte).
      Beleg: `help-content.test.js`, `help-panel.test.js`, `stable-help.test.js`, `i18n/stable.test.js` (DE und EN, kein „!", keine Ersatzaussage für Heu).
- [x] Das Bild am Futterplatz bleibt in den Grenzen der Mini-Spec (kein neuer Draw Call, kein neues
      Shader-Programm); die Prüf-Seite hat den Schritt `feedstand` (Regel 9; Nachweis:
      Budget-Tests, Smoke stable-harness).
      Beleg: `outdoor-plan.test.js` (Dreiecke je Stufe, gleiches Mesh), `stable-scene.test.js` („swaps only the geometry of the yard mesh …": gleiche Meshes und Materialien, nur die Geometrie von `stable-outdoor` wechselt, die alte wird freigegeben), `render-harness.test.js` (Schritt `feedstand-N`), Smoke `stable-harness.spec.js` (Tour unverändert in den Budgets).
- [x] Das Extra „Hafer" heißt in der Auswahl „Füttern", im Symbol, in Stall-Tipps und Texten
      „Leckerli" (EN „Treat"); im Code `treat` statt `oats`; „Hafer" erscheint nur noch als Sorte
      des Kraftfutters; Wirkung und Grenze der Extras bleiben (Regel 18; Nachweis: Tests
      `care.js`, `stable-flow`, der Auswahl, der Texte und eine Suche ohne Treffer für
      `stable.item.oats`).
      Beleg: `care.test.js`, `stable-flow.test.js`, `selections/feed.test.js`, `i18n/stable.test.js`, `stable-icons.test.js`; die Suche nach `stable.item.oats` in `src` und `tests` hat keinen Treffer.
- [x] Das SRT-Nicht-Ziel „Gelände" nennt den Futterplatz als Teil des Stalls; das Prüf-Skript
      prüft den Satz (Nachweis: `npm run check:stable-docs` und sein Test).
      Beleg: `npm run check:stable-docs`, `tests/build/check-stable-docs.test.js`.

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
- Abweichung: Die Sperrscheibe der Kamera (`YARD_CAMERA.keepOut`) am Futterplatz ist klein
  (Radius 1,3 m); eine größere verschob die Kamera des Trockenführens und der Prüf-Route. Der
  Futterplatz liegt dafür näher am Führweg.
- Abweichung: Die Wahl der Sorte steckt in `selections/feed.js` (`sync(state)`), nicht in einer
  eigenen Datei `feed-choice.js`; Tests dazu stehen in `selections/feed.test.js`.
- Der Satz am Trog steht im freien unteren Teil des Streifens und bricht in schmalen Streifen
  mehrzeilig um (Geschmacksfrage, nicht blockierend).
- Keine neuen Geräusche (Kauen nutzt `chew`), wie im Scope.
- QA-Runde 1: Der Haken an „Zum Futterplatz" stand im CSS nur für die Auswahl „Pflegen"; er gilt jetzt auch für „Füttern" und hat eine Textalternative (`stable.feedStand.done`). Das Kraftfutter-Symbol am Namen hat sein Etikett schon.
- Der Smoke `stable-feed-stand.spec.js` und die Messwerte (Gang, Dreiecke) stehen im Anhang der
  Mini-Spec; die Optik prüft Zoe am Gerät.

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [x] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

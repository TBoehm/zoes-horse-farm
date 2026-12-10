---
id: STA-028
title: Führen und Führweg – Reiterin zu Fuß, Halfter, Führstrick, Hof mit Führweg
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-024]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (Tablet zuerst, PC, Handy); der native Port (Branch `kmp-cmp`)
übernimmt die Regeln später.

Auslöser: zwei Wünsche von Zoe (2026-12-10): Trockenführen soll echte Bodenarbeit sein (die
Reiterin führt das Pferd, dafür braucht es ein Gelände), und auf dem Weg zum Reiten möchte sie
Halfter und Sattel selbst anlegen und das Pferd vom Stall zum Reitplatz führen. Das Konzept ist am
2026-12-10 geändert (Regeln 38 und 39 neu; 4, 6, 8, 9, 10, 12, 20, 22, 26, 28, 30, 32, 36, 37 geändert).
Die Umsetzung ist in drei Tickets geteilt: dieses Ticket baut die gemeinsame Grundlage (Führen,
Halfter, Führstrick, Hof mit Führweg, Kamera draußen, Budget) und setzt das Führen beim Abspritzen
und beim Einzug ein; [STA-029](STA-029-web-trockenfuehren-fuehrweg.md) führt beim Trockenführen
hinaus auf den Führweg; [STA-030](STA-030-web-fertigmachen-zum-reitplatz.md) bringt Fertigmachen
und das Führen zum Reitplatz.

Ist: Bei Trockenführen, Abspritzen und Einzug geht das Pferd allein mit der Kamera durch die
Stallgasse. Vor dem Eingang liegt ein kleiner Hof mit einer flachen Kulisse (Hügel, Bäume). Eine
Reiterin zu Fuß, ein Halfter und einen Führstrick gibt es nicht.

Technischer Plan: Mini-Spec
[STA-028 bis STA-030](../../../specs/pferdestall/STA-028-fuehren-und-fertigmachen.md)
(Abschnitte „Szene und Gelände", „Führerin", „Halfter und Führstrick", „Wege", „Kamera", „Abläufe",
„Leistung und Budget", „Testplan", „Umsetzungsreihenfolge").

## Ziel
Beim Abspritzen und beim Einzug führt die Reiterin das Pferd sichtbar am Halfter mit dem
Führstrick, wie im echten Stall. Durch den Eingang sieht das Kind den Hof mit dem Führweg; Gelände,
Reiterin, Halfter, Strick und Kamera draußen stehen für Trockenführen (STA-029) und das Führen zum
Reitplatz (STA-030) bereit.

## Scope
- In:
  - Reiterin zu Fuß (dieselbe Figur wie beim Reiten, Gehen, Hände am Strick), Halfter (Pferd und
    Pony), Führstrick; Halfter beim Abspritzen in der Box an und am Ende ab; beim Einzug trägt das
    Pferd es schon und es wird in der Box abgenommen.
  - Abspritzen und Einzug mit Reiterin; Weg, Blenden und Dauer beider Abläufe bleiben.
  - Hof und Führweg im Freien als Teil des Stalls: Runde um eine Rasen-Insel mit Baum, Weg zum Tor
    des Reitplatzes, Holzzaun, Wiese ohne Koppel-Merkmale, Bäume, Tor mit Zaun und Sand,
    Außenansicht des Gebäudes,
    Kulisse rundherum; ersetzt die flache Kulisse vor dem Eingang.
  - Kamera für draußen (schräg vorn auf der Seite der Reiterin) und Übergang am Eingang, geprüft
    an einem Testweg (Runde um die Rasen-Insel und Weg zum Tor), den der Testhaken der
    Prüf-Seite abfährt; STA-029 und STA-030 prüfen ihre Pläne erneut; andere Pferde sind aus, solange die Kamera draußen ist.
  - Sattelzeug in zwei Teilen (Sattel, Trense), damit STA-030 nur den Sattel zeigen kann.
  - Budget, Speicher und Prüf-Seite für den Außenbereich.
  - Satz im Springreiten-Trainer-Konzept: Nicht-Ziel „kein Gelände außerhalb des Reitplatzes"
    verweist auf den Führweg des Stalls (kein Reitgelände), mit Zeile unter „Auswirkungen auf den
    Springreiten-Trainer" im Stall-Konzept und Prüfung durch das Prüf-Skript der Stall-Doku.
- Out: Trockenführen auf dem Führweg (STA-029); Fertigmachen, Führen zum Reitplatz, Änderungen am
  Zustandsautomaten (STA-030); neue Geräusche (Konzept: keine); Messung am Tablet (STA-027).

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle, das Konzept (Regeln 4, 38) und die
Mini-Spec.

| Ansicht/Zustand | Sichtbar | Hinweise |
| --- | --- | --- |
| Abspritzen läuft | Reiterin kommt durch die offene Tür in die Box an die linke Schulter, Halfter erscheint, sie führt das Pferd zum Waschplatz und zurück; Strick rechts unter dem Kinn, Ende in Schlaufen links | Halfter kräftig rot, Strick dunkelblau |
| Einzug läuft | Reiterin führt das neue Pferd mit Halfter vom Eingang der Gasse in seine Box, nimmt das Halfter ab und geht hinaus | Weg und Dauer wie bisher |
| Ende eines Ablaufs | Reiterin, Halfter und Strick sind nicht mehr zu sehen | |
| Gasse vor Box 1 oder 2, Blick zum Eingang | durch den Eingang: Hof, Führweg, Rasen-Insel mit Baum, Zaun, Wiese, Bäume, Kulisse; nirgends Hintergrund | keine Pferde und kein Futter draußen |

## Akzeptanzkriterien
- [x] Beim Abspritzen und beim Einzug führt die Reiterin das Pferd: Sie geht links auf Höhe der
      Schulter, hält den Strick in der rechten Hand unter dem Kinn und das Ende in Schlaufen in der
      linken Hand; der Strick liegt nie um eine Hand und berührt nie den Boden (Regel 38;
      Nachweis: lead-figure- und lead-rope-Tests, Smoke stable-lead).
      Beleg: `lead-figure.test.js` (`ropeHands`: rechte Hand unter dem Ring, linke vor dem Bauch), `lead-rope.test.js` (Länge ±5 %, Bodenabstand, „does not wind round a hand"), `leader.test.js` („holds the rope"), Smoke `stable-lead.spec.js` (Halfter- und Strick-Pixel im Bild).

- [x] Pferd und Reiterin gehen gemeinsam im Schritt; die Füße der Reiterin gleiten nicht und
      stehen nie im Boden, die Reiterin steht nie im Pferd, in einer Wand oder in einem Teil der
      Ausstattung (Regel 38; Nachweis: lead-figure-Tests, Wege-Tests).
      Beleg: `lead-figure.test.js` („lets the foot on the ground stand still", „keeps the feet on or above the ground", „stays out of the hull of the horse", „stays inside the space of the stable"), `lead-run.test.js` („keeps out of the horse while she comes and goes", „walks in through the door of her box"), `outdoor-plan.test.js` („has no solid part of the yard on the ground of the led pairs", „has no part of the stable or its decoration on the ground of the led pairs").

- [x] Dreht sich das Pferd auf der Stelle, dreht es sich von der Reiterin weg, wo der Weg es
      erlaubt (Regel 38; Nachweis: Wege-Tests).
      Beleg: `lead-figure.test.js` („turns with the horse about the pivot when it turns on the spot (she walks round the outside)"). Die Wege von Abspritzen und Einzug bleiben unverändert (Spec: „Weg unverändert"), ihre Wendungen auf der Stelle behalten die Richtung; die Wendung nach rechts für neue Pläne kommt mit STA-029/030 (siehe Offene Punkte).

- [x] Beim Abspritzen legt die Reiterin das Halfter in der Box an und nimmt es am Ende in der Box
      ab; beim Einzug trägt das neue Pferd das Halfter schon und es wird in der Box abgenommen
      (Regeln 26 und 38; Nachweis: Ablauf-Tests).
      Beleg: `sequences.test.js` („wash with a leader (STA-028)": „puts the halter on when she has come and takes it off in the box before she goes"; „moveIn with a leader (STA-028)": „brings the horse with its halter on from the first frame and takes it off in the box"), `stable-scene.test.js` („leads the horse through the yard in the move-in"), Smoke `stable-lead.spec.js` (Wash und Einzug).

- [x] Der Einzug behält seinen Weg vom Eingang der Gasse in die Box und seine Dauer (Regel 38;
      Nachweis: Wege-Tests, Vergleich der Dauer vor und nach).
      Beleg: `sequences.test.js` („takes exactly the time of the plan, for every box, horse and pony" für Abspritzen und Einzug: der Lauf dauert so lang wie der Plan, Eintritt und Austritt der Führerin liegen darin), `lead-run.test.js` („takes no time of its own"), `walk-path.test.js` (Dauer der Pläne unverändert), Anhang der Mini-Spec (Dauer vor und nach).

- [x] Die Reiterin (Reitkleidung, Helm) ist nur während der Abläufe zu sehen: Sie kommt durch die
      Tür an die Schulter des Pferdes und geht am Ende hinaus, beim Einzug geht sie vom Eingang
      der Stallgasse an mit; sie geht aufrecht mit fast gestreckten Beinen und ohne Steigbügel;
      für das Führen gibt es keine neuen Geräusche (Regel 38; Nachweis: Wege- und Ablauf-Tests,
      Rider-Tests, Smoke stable-lead).
      Beleg: `lead-run.test.js` (Eintritt und Austritt durch die Tür, Schritttempo über den ganzen Lauf, nie im Pferd), `lead-figure.test.js` („walks at a walking pace"), `rider.test.js` („stands with straight legs", „has no stirrup irons and leathers on foot"), `leader.test.js`, `sequences.test.js` („wash with a leader", „moveIn with a leader", „gives no figure, halter or rope to a dry walk"), `stable-scene.test.js` („leads the horse through the yard in the move-in"), Smoke `stable-lead.spec.js`. Es gibt keinen neuen Ton (kein Ton-Code geändert).

- [x] Nach dem Ende eines Ablaufs, nach „Zurück" bzw. Esc und nach einem Verlust der
      3D-Darstellung sind Reiterin, Halfter und Strick nicht mehr zu sehen, das Pferd steht in
      seiner Box (Regeln 10, 22 und 38; Nachweis: Ablauf-Tests, Smoke stable-lead).
      Beleg: `sequences.test.js` („sets leader, halter and rope back when it is cancelled or settled", „cancels at once" bei `leadYard`), `stable-scene.test.js` („puts leader, rope, halter and the other horses back when a led run is cancelled"), Smoke `stable-lead.spec.js` („leaves nothing behind"). Der Verlust der 3D-Darstellung ist über `stable-budget.test.js` („gives everything back on evictGpu, after high to low and after a lost context") und `leader.test.js` („frees it through release()") belegt.

- [x] Das Halfter hat eine kräftige, gut erkennbare Farbe und sitzt bei Pferd und Pony am Kopf;
      die Reiterin ist bei Pferd und Pony gleich groß (Regeln 12 und 38; Nachweis: Halfter-Tests,
      Sicht-QA).
      Beleg: `halter.test.js` (Halter-Geometrie: Dreiecke, Haut, Sitz am Kopf von Pferd und Pony, kräftiges Rot), `leader.test.js` („is the same figure whatever the horse"), Smoke `stable-lead.spec.js` (rote Pixel), Sicht-QA (Bilder im PR).

- [x] Die Kamera zeigt Pferd und Reiterin zusammen, drinnen (Box, Gasse, Waschplatz, Einzug) wie
      draußen; draußen schaut sie von schräg vorn auf der Seite der Reiterin; das gilt in jeder
      Pose von Abspritzen, Einzug und dem Testweg draußen (Runde um die Rasen-Insel und Weg zum
      Tor, abgefahren vom Testhaken der Prüf-Seite) bei 1024 × 768 und 568 × 320 (Regel 38;
      Nachweis: Kamera-Tests, Smoke stable-lead).
      Beleg: `outdoor-camera.test.js` (`outdoorShot`, Federung, Testweg: „keeps the pair in every view while the camera follows it" bei 1024 × 768 und 568 × 320), `sequences.test.js` („moveIn with a leader": Kamera nie durch die Wand, Sprung ≤ 0,25 m), Smoke `stable-lead.spec.js` (Testweg `leadyard-6` über den Testhaken der Prüf-Seite).

- [x] Durch den Eingang und auf dem Führweg sind Hof, Runde um eine Rasen-Insel mit Baum, Weg zum
      Tor des Reitplatzes, Holzzaun, Wiese, Bäume und Kulisse zu sehen, ohne Hintergrund; vom
      Reitplatz nur Tor, ein Stück Zaun und Sand (Regeln 4 und 38; Nachweis: Gelände-Tests, Smoke
      stable-lead, Sicht-QA).
      Beleg: `outdoor-plan.test.js` (Teile des Hofs, „shows of the riding arena only the gate, a piece of fence and the sand", „ends every ray of a camera in the box of the yard on the ground, the building, a part or the backdrop"), `outdoor-camera.test.js` („never looks at a window of the aisle wall from outside"), Smoke `stable-lead.spec.js` (kein Pixel der Löschfarbe im Bild), Sicht-QA.

- [x] Das Sattelzeug lässt sich ohne Trense und Zügel zeigen; auf dem Reitplatz sieht das
      gesattelte Pferd aus wie bisher, mit Trense und Zügeln (Regeln 12 und 39; Nachweis:
      Sattelzeug-Tests ohne Trense, bestehende Reiter- und Sattelzeug-Tests).
      Beleg: `halter.test.js` („saddle gear without bridle", Vertex-Attribut `part`, Material mit zwei Teilen), bestehende Tests `care-display.test.js`, `rider.test.js` und die Sattelzeug-Tests (grün; Programm-Schlüssel `zhf-tack-part-*`).

- [x] Draußen gibt es keine Pferde außer dem geführten, kein Futter, keine Tränke, kein Tor in die
      Wiese und kein Unterstand; der Hof wirkt nicht wie eine Weide (Regeln 4 und 38; Nachweis: Gelände-Tests, Sicht-QA).
      Beleg: `outdoor-plan.test.js` („does not look like a paddock: no horses, no feed, no trough, no shelter, no gate into the meadow"), `stable-scene.test.js` (andere Pferde draußen aus: „leads the horse through the yard in the move-in"), `stable-horses.test.js` („outside and the halter (STA-028)"), Sicht-QA.

- [x] Mit Hof, Führweg, Reiterin, Halfter und Strick bleiben Dreiecke, Draw Calls und Speicher je
      Grafikstufe in den Grenzen der Mini-Spec, der Stall braucht nie mehr Speicher als der
      Reitplatz, und die Zahl der Shader-Programme steigt um höchstens eines, das beim Aufbau des
      Stalls mitübersetzt wird (Regel 9; Entscheidung 2026-12-10; Nachweis: Budget-Tests,
      Smoke stable-lead, Prüf-Seite).
      Beleg: `stable-budget.test.js` („the led run (STA-028)": `LEAD_LOAD`, Bild draußen und drinnen, Speicher; Grenzen `STABLE_LIMITS`, `outdoorTriangles`), `render-metrics.test.js` („the halter (STA-028)"), die `shot`-Tests von `stable-harness.spec.js` und `stable-assets.spec.js` (Programme innerhalb der Grenzen mit `LEAD_PROGRAMS`), Smoke `stable-lead.spec.js` (Draw Calls und Programme von `renderer.info` während eines echten geführten Laufs). Gemessene Zahlen: Anhang der Mini-Spec.

- [x] Das Springreiten-Trainer-Konzept nennt beim Nicht-Ziel „kein Gelände außerhalb des
      Reitplatzes" den Führweg des Stalls als kein Reitgelände, und das Prüf-Skript der Stall-Doku
      prüft den Satz (Regel 38; Nachweis: Prüf-Skript der Stall-Doku und sein Test).
      Beleg: `tests/build/check-stable-docs.test.js` („the lead path as an exception to no terrain outside the arena (STA-028)") und `npm run check:stable-docs` (Eintrag in `SRT_CHECKS`).

## Links
- Konzept: [Pferdestall](../concept.md), Regeln 4, 9, 10, 12, 22, 26, 38; Abschnitt „Recherche".
- Mini-Spec: [STA-028 bis STA-030](../../../specs/pferdestall/STA-028-fuehren-und-fertigmachen.md).
- Architektur: [Stall](../../../specs/pferdestall/architecture.md), „Stall-Szene", „Pferd",
  „Tests", „Umsetzungswellen" (Welle 8).
- Folgetickets: [STA-029](STA-029-web-trockenfuehren-fuehrweg.md),
  [STA-030](STA-030-web-fertigmachen-zum-reitplatz.md); Messung am Tablet:
  [STA-027](STA-027-web-messung-tablet.md).

## Offene Punkte
Stand 2026-12-10 (Umsetzung); `medium` und kleiner, keine Blocker:

- Wendungen auf der Stelle: Die Wege von Abspritzen und Einzug bleiben unverändert (Spec: „Weg
  unverändert"). Der Einzug dreht vor der Tür nach links, also zur Führerin hin; sie geht dann
  außen um das Pferd herum, im Schritttempo (`lead-figure.test.js`). Die Richtung der Wendungen
  ist in `walk-path.test.js` festgehalten („the turn in front of the door"). Das Drehen von ihr
  weg erzwingen erst die neuen Pläne von STA-029 und STA-030.
- Der Testweg draußen (Runde um die Rasen-Insel und Weg zum Tor) läuft über den Testhaken der
  Prüf-Seite mit `step=leadyard-<Box>` (`play('leadYard')`); er gehört nicht zur Tour. Die
  Tour-Schritte `drywalk-out` und `lead-gate` der Bildrate kommen mit STA-029 und STA-030.
- Die Führerin zeichnet auf `medium` die Figur der Stufe low (Grund: Anhang „Messwerte" der
  Mini-Spec); die Optik ist am Tablet von Zoe zu prüfen.
- Die Kamera draußen folgt mit einer Feder, deren Einschwingzeit der Mini-Spec entspricht (Anhang);
  eine echte Zeitkonstante in dieser Größe ließe sie beim Gehen zu weit hinterherhinken.
- Programme (Entscheidung 2026-12-10): Das Programm der Führerin wird beim Aufbau des Stalls
  mitübersetzt (`compileRoot`), damit der erste geführte Lauf nicht stockt; es ist das eine
  zusätzliche Programm gegenüber STA-025a. Die Grenzen stehen in `stable-harness.spec.js`
  (`SHOT_PROGRAMS`) und `stable-assets.spec.js` (`LEAD_PROGRAMS`); die Messung steht im Anhang der
  Mini-Spec.
- Beim Abspritzen läuft das Pferd los, während das Halfter noch einblendet (Zeiten im Anhang
  „Messwerte" der Mini-Spec): Der Plan hat keine Reserve für eine Wartezeit (der Strahl ist schon auf dem Mindestwert),
  Regel 38 sähe das Halfter vor dem Führen. Löst erst ein neuer Plan (STA-029/030).
- Die Hüfte der Führerin sinkt im Doppelstand der Schritte (Maß im Anhang „Messwerte" der
  Mini-Spec), weil die Beine fast gestreckt sind; zu prüfen am Tablet von Zoe.
- Das Schritttempo der Führerin ist höchstens `TRACK_MAX_SPEED` (etwas über einem Spaziergang), weil
  Eintritt und Austritt in die Planzeit passen müssen.
- Sie geht nach dem Lauf noch aus dem Bild (`tailS`), weil sie die Box erst verlassen kann,
  wenn das Pferd an ihr vorbei ist; der Lauf selbst endet mit seinem Plan.
- Am Ende der Stallwand bei Box 8 zeigt der Einzug einen Spalt zwischen Wand und Hof (Bild
  `movein-09` der Sicht-QA); eigener Punkt, kein Fehler der Führer-Funktion.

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

---
id: STA-029
title: Trockenführen auf dem Führweg – eine Runde draußen und zurück in die Box
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-028]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (Tablet zuerst, PC, Handy); der native Port (Branch `kmp-cmp`)
übernimmt die Regeln später.

Auslöser: Wunsch von Zoe (2026-12-10): „Trockenführen … das Pferd wird von dem Reiter geführt,
also die Bodenarbeit. Und dafür brauchst du natürlich auch ein Gelände." Im echten Stall wird ein
Pferd nach der Arbeit im Schritt auf festem, ebenem Boden geführt, oft draußen auf dem Hof
(Konzept, Abschnitt „Recherche"). Regel 22 ist am 2026-12-10 geändert.

Ist (nach STA-028): Reiterin, Halfter, Strick, Hof mit Führweg und Kamera draußen gibt es; beim
Trockenführen geht das Pferd aber noch nach dem alten Weg durch die Gasse und zurück (Dauer 15 s).

Technischer Plan: Mini-Spec
[STA-028 bis STA-030](../../../specs/pferdestall/STA-028-fuehren-und-fertigmachen.md), Abschnitte
„Wege" (`dryWalkPlan`), „Abläufe", „Testplan", „Umsetzungsreihenfolge".

## Ziel
Ein Tipp auf „Trockenführen" lässt die Reiterin das Pferd aus der Box hinaus auf den Führweg
führen, dort eine Runde gehen und zurück in seine Box bringen, in etwa 20 Sekunden.

## Scope
- In: neuer Weg des Trockenführens (Box, Gasse mit Blende ab Box 3, hinaus, Runde rechts herum um
  die Rasen-Insel, zurück, Box); Spielwert der Dauer (Richtwert 20 s); Reiterin, Halfter und Strick
  im Trockenführen; Kamera drinnen und draußen; Decke bleibt auf; Anpassung der Dauer in den Tests
  der Auswahl „Nach dem Ritt"; Schritt der Prüf-Seite „Runde draußen".
- Out: Abspritzen und Einzug (STA-028); Fertigmachen und Führen zum Reitplatz (STA-030); neue
  Geräusche (Konzept: keine); Messung am Tablet (STA-027).

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle, das Konzept (Regeln 22, 38) und die
Mini-Spec.

| Ansicht/Zustand | Sichtbar | Hinweise |
| --- | --- | --- |
| Auswahl „Nach dem Ritt" offen | drei Buttons wie bisher | unverändert (STA-020) |
| Trockenführen läuft, in der Box | Reiterin kommt durch die Tür an die linke Schulter, legt das Halfter an, Pferd dreht zur Tür und geht hinaus | Leiste der Auswahl ausgeblendet, „Zurück" sichtbar (STA-020) |
| Trockenführen läuft, Gasse | Folge-Kamera der Gasse; ab Box 3 kurze Blende bis kurz vor den Eingang | |
| Trockenführen läuft, draußen | Kamera schräg vorn auf der Seite der Reiterin; Runde rechts herum um die Rasen-Insel mit Baum; Decke bleibt, falls aufgelegt | Pferd und Reiterin ganz im Bild, auch bei 568 × 320 |
| Ende | Pferd in der Box, Halfter ab, Reiterin weg, Nahansicht mit den sieben Buttons; zufriedene Reaktion, falls „verschwitzt" das letzte offene Bedürfnis war | |

## Akzeptanzkriterien
- [x] Ein Tipp auf „Trockenführen" startet den Ablauf: Die Reiterin legt das Halfter in der Box an
      und führt das Pferd im Schritt aus der Box durch die Gasse hinaus auf den Führweg, eine Runde
      um die Rasen-Insel und zurück in seine Box, wo sie das Halfter abnimmt (Regeln 22 und 38;
      Nachweis: Wege- und Ablauf-Tests, Smoke stable-box-after-ride).
      Beleg: `walk-path.test.js` („the dry walk on the lead path"), `lead-run.test.js` („with the
      halter on before the horse of a dry walk goes"), `sequences.test.js` („leads the dry walk by
      hand"), Smoke `stable-lead.spec.js` („the dry walk puts the halter on in the box, goes round
      the grass island and back") und `stable-box-after-ride.spec.js` (L15).
- [x] Die Runde geht rechts herum, die Reiterin geht außen (Regel 38; Nachweis: Wege-Tests).
      Beleg: `walk-path.test.js` („goes round the island to the right, never turns left outdoors") und
      `lead-figure.test.js` („at the left shoulder … the round (dry walk)"). Die Runde ist keine
      volle Runde, siehe Offene Punkte.
- [x] Lange Wege durch die Gasse sind durch eine kurze Blende abgekürzt; Box 1 und 2 gehen ohne
      Blende (Regel 22; Nachweis: Wege-Tests).
      Beleg: `walk-path.test.js` („has the veil in the aisle from the third box on and in the yard for the
      boxes 1 and 2"). Zwei Blenden im Hof, siehe Offene Punkte.
- [x] Die Dauer ist ein Spielwert mit Richtwert 20 Sekunden; für jede Box und Pferd wie Pony
      dauert der Ablauf mindestens 15 und höchstens 25 Sekunden (Regel 22; Nachweis: Tuning- und
      Wege-Tests, Smoke stable-box-after-ride).
      Beleg: `tuning.test.js` („dryWalkDurationS"), `walk-path.test.js` („takes 15 to 25 seconds for every box of the %s …"),
      `sequences.test.js` („takes the duration of the care time"), Smoke `stable-box-after-ride.spec.js` (L15).
- [x] „Verschwitzt" ist mit dem Start erfüllt und gespeichert, auch wenn der Ablauf danach mit
      „Zurück", Esc, Verlust der 3D-Darstellung oder Schließen der App endet (Regel 22; Nachweis:
      bestehende Tests der Auswahl „Nach dem Ritt", Smoke stable-box-after-ride).
      Beleg: unveränderte Tests `after-ride.test.js`; Smoke `stable-box-after-ride.spec.js` (L15, L16).
- [x] Während des Ablaufs sind die Buttons der Auswahl ohne Wirkung; „Zurück" bzw. Esc beendet ihn
      sofort, das Pferd steht ohne Halfter in seiner Box (Nahansicht), die Reiterin ist weg
      (Regel 22; Nachweis: Ablauf-Tests, Smoke stable-box-after-ride).
      Beleg: `sequences.test.js` („cancel at ten moments", „sets leader, halter and rope back when
      it is cancelled or settled"), unveränderte Tests `after-ride.test.js`.
- [x] Nach dem Ablauf, regulär oder vorzeitig beendet, ist die Auswahl geschlossen (Regel 22;
      Nachweis: Tests der Auswahl „Nach dem Ritt").
      Beleg: unveränderte Tests `after-ride.test.js`.
- [x] Eine aufgelegte Decke bleibt während des ganzen Trockenführens auf, auch draußen (Regel 22;
      Nachweis: Ablauf-Tests).
      Beleg: `sequences.test.js` („leads the dry walk by hand": `setLook` wird nicht aufgerufen).
- [x] Erfüllt der Start das letzte offene Bedürfnis, reagiert das Pferd zufrieden, sobald es
      wieder in seiner Box steht (Regel 17; Nachweis: bestehende Tests des Pflege-Wegs, Smoke
      stable-box-after-ride).
      Beleg: unveränderte Tests `after-ride.test.js`, `care-runner`/`stable-flow` und Smoke `stable-box-after-ride.spec.js`.
- [x] Für das Trockenführen gelten die Führ-, Wege- und Kamera-AKs von STA-028: Reiterin links an
      der Schulter, Strick nie am Boden, Wenden weg von der Reiterin, nie im Pferd oder in einer
      Wand, Kamera drinnen zeigt beide (Regel 38; Nachweis: Figur-, Wege- und Kamera-Tests für
      diesen Plan).
      Beleg: `lead-figure.test.js` (Plan `dryWalkPlan` in „stays out of hull", „walking pace",
      „stays inside the space of the stable"), `walk-path.test.js` (Körper und Hülle gegen Hof und
      `LEAD_FREE`), `stable-camera.test.js` („keeps 0.8 m from the hull"), `lead-rope.test.js`
      (Strick). „Wenden weg von der Reiterin": nur auf dem Hof, siehe Offene Punkte.
- [x] Draußen zeigt die Kamera Pferd und Reiterin zusammen von schräg vorn auf der Seite der
      Reiterin, bei 1024 × 768 und 568 × 320, ohne Hintergrund (Regel 38; Nachweis: Kamera- und
      Gelände-Tests, Smoke stable-box-after-ride).
      Beleg: `outdoor-camera.test.js` („the dry walk outdoors"), `sequences.test.js` („films the
      round outdoors"), `lead-run.test.js` (Reiterin verschwindet außerhalb des Bildes der
      Endkamera), Smoke `stable-lead.spec.js` (Bild ohne Loch auf der Runde).
- [x] Ein Verlust der 3D-Darstellung beendet das Trockenführen wie „Zurück" (Regel 10; Nachweis:
      bestehende Tests der Auswahl „Nach dem Ritt", Ablauf-Tests).
      Beleg: unveränderte Tests `after-ride.test.js`, `sequences.test.js` (`settle`).
- [x] Das Bild draußen bleibt in den Grenzen der Mini-Spec; die Prüf-Seite hat den Schritt „Runde
      draußen" (Regel 9; Nachweis: Budget-Tests, Smoke stable-harness).
      Beleg: `stable-budget.test.js` (unverändert, Bild draußen), Smoke `stable-lead.spec.js`
      (`expectRunInBudget`), Prüf-Seite: der Schritt `drywalk-2` läuft die Runde draußen
      (`render-harness-screen.test.js`, Smoke `stable-harness.spec.js`), siehe Offene Punkte.

## Offene Punkte (Abweichungen von der Mini-Spec, Entscheidung 2026-12-10)
- Keine volle Runde: Mit dem Hof aus STA-028 (Insel bei x = −8, Gasse 8 m lang) und der Dauer von
  höchstens 25 s geht das Paar die Runde nicht ganz um die Insel. Die Rundenstrecke wird je Box
  zwischen 180° und 360° so gelöst, dass die Dauer 20 s trifft (Box 2 Pferd 21,2 s, Pony Box 1
  20,3 s, Pony Box 2 22,9 s mit dem Mindestwinkel); Zahlen im Anhang der Mini-Spec.
- Zwei Blenden im Hof statt „zurück durch den Eingang": Die erste Blende bringt das Paar ab Box 3
  aus der Gasse auf den Führweg (Box 1 und 2: im Hof vor der Runde, die Gasse ist dort kurz und
  geht ohne Blende), die zweite von der Runde direkt vor die Box. Der Ablauf zeigt den Rückweg
  durch den Eingang nicht.
- Wenden weg von der Reiterin gilt auf dem Hof (Runde rechts herum, sie geht außen). Aus der Box
  heraus dreht das Pferd nach links (zur Tür, zur Reiterin hin, 90°); eine Rechtsdrehung wären
  270° in der Box.
- Das Halfter liegt vor dem Losgehen an (`START_HOLD_S` = 1,5 s Haltezeit am Anfang).
- Abstand der Reiterin: auf Gasse und Runde bleibt sie hinter der Soll-Lage um höchstens 0,35 m
  zurück (Nachlauf des Folgens, ein Wert, kein „±0,1 m"); die Seite stimmt.
- Prüf-Seite: Es gibt keinen eigenen Schritt `drywalk-out`; der bestehende Schritt `drywalk-2`
  läuft jetzt die Runde draußen und wird damit von der Tour (Bildrate, Budget) gemessen.
- Die Folge-Kamera drinnen steht auf der Seite der Boxen (hinter dem Paar), nicht vor ihm: vor dem
  Paar steht sie am Ende der Gasse und verliert am Eingang das Maul.
- Die Optik der Runde und der Blenden nimmt Zoe am Tablet ab.

## Links
- Konzept: [Pferdestall](../concept.md), Regeln 9, 10, 17, 22, 38; Abschnitt „Recherche".
- Mini-Spec: [STA-028 bis STA-030](../../../specs/pferdestall/STA-028-fuehren-und-fertigmachen.md).
- Grundlage: [STA-028](STA-028-web-fuehren-fuehrweg.md); bisheriger Ablauf: STA-013b, STA-020.
- `walk-path.js` und `sequences.js` ändern STA-029 und danach STA-030 (nacheinander).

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

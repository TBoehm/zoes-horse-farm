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
- [ ] Ein Tipp auf „Trockenführen" startet den Ablauf: Die Reiterin legt das Halfter in der Box an
      und führt das Pferd im Schritt aus der Box durch die Gasse hinaus auf den Führweg, eine Runde
      um die Rasen-Insel und zurück in seine Box, wo sie das Halfter abnimmt (Regeln 22 und 38;
      Nachweis: Wege- und Ablauf-Tests, Smoke stable-box-after-ride).
- [ ] Die Runde geht rechts herum, die Reiterin geht außen (Regel 38; Nachweis: Wege-Tests).
- [ ] Lange Wege durch die Gasse sind durch eine kurze Blende abgekürzt; Box 1 und 2 gehen ohne
      Blende (Regel 22; Nachweis: Wege-Tests).
- [ ] Die Dauer ist ein Spielwert mit Richtwert 20 Sekunden; für jede Box und Pferd wie Pony
      dauert der Ablauf mindestens 15 und höchstens 25 Sekunden (Regel 22; Nachweis: Tuning- und
      Wege-Tests, Smoke stable-box-after-ride).
- [ ] „Verschwitzt" ist mit dem Start erfüllt und gespeichert, auch wenn der Ablauf danach mit
      „Zurück", Esc, Verlust der 3D-Darstellung oder Schließen der App endet (Regel 22; Nachweis:
      bestehende Tests der Auswahl „Nach dem Ritt", Smoke stable-box-after-ride).
- [ ] Während des Ablaufs sind die Buttons der Auswahl ohne Wirkung; „Zurück" bzw. Esc beendet ihn
      sofort, das Pferd steht ohne Halfter in seiner Box (Nahansicht), die Reiterin ist weg
      (Regel 22; Nachweis: Ablauf-Tests, Smoke stable-box-after-ride).
- [ ] Nach dem Ablauf, regulär oder vorzeitig beendet, ist die Auswahl geschlossen (Regel 22;
      Nachweis: Tests der Auswahl „Nach dem Ritt").
- [ ] Eine aufgelegte Decke bleibt während des ganzen Trockenführens auf, auch draußen (Regel 22;
      Nachweis: Ablauf-Tests).
- [ ] Erfüllt der Start das letzte offene Bedürfnis, reagiert das Pferd zufrieden, sobald es
      wieder in seiner Box steht (Regel 17; Nachweis: bestehende Tests des Pflege-Wegs, Smoke
      stable-box-after-ride).
- [ ] Für das Trockenführen gelten die Führ-, Wege- und Kamera-AKs von STA-028: Reiterin links an
      der Schulter, Strick nie am Boden, Wenden weg von der Reiterin, nie im Pferd oder in einer
      Wand, Kamera drinnen zeigt beide (Regel 38; Nachweis: Figur-, Wege- und Kamera-Tests für
      diesen Plan).
- [ ] Draußen zeigt die Kamera Pferd und Reiterin zusammen von schräg vorn auf der Seite der
      Reiterin, bei 1024 × 768 und 568 × 320, ohne Hintergrund (Regel 38; Nachweis: Kamera- und
      Gelände-Tests, Smoke stable-box-after-ride).
- [ ] Ein Verlust der 3D-Darstellung beendet das Trockenführen wie „Zurück" (Regel 10; Nachweis:
      bestehende Tests der Auswahl „Nach dem Ritt", Ablauf-Tests).
- [ ] Das Bild draußen bleibt in den Grenzen der Mini-Spec; die Prüf-Seite hat den Schritt „Runde
      draußen" (Regel 9; Nachweis: Budget-Tests, Smoke stable-harness).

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

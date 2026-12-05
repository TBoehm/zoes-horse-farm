---
id: SRT-017
title: Pferde-Anatomie – Hinterhand, Körperlänge und Beckenbewegung wie beim echten Reitpferd
status: ready-for-dev
platform: web
feature: docs/features/springreiten-trainer/concept.md
priority: p1
depends_on: [SRT-011]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Form später. Die geplanten Ponys im Stall-Konzept bauen auf dieser Form auf.

Spieltest 2026-12-05 (Zoe reitet selbst): „Die Pferde sehen vom Hintern her nicht original
proportional aus. Der Popo wirkt zu dick."

Messung am Modell (orthografische Bilder mit 10-cm-Raster, alle Grafikstufen; die Form ist in allen
Stufen gleich):

| Merkmal | Ist | Soll (Exterieurlehre, Reitpferd ~1,65 m) |
| --- | --- | --- |
| Körperlänge / Widerristhöhe | 1,17 (1,935 m) | 1,00–1,05 (≈ 1,65–1,75 m) |
| Hinterhand von hinten / Rumpf-Maximum | 1,05 (0,63 / 0,60 m), Ei-Form | ≤ 1,0, oben am Becken breit, nach unten schmaler |
| Breite an den Hüfthöckern / Widerristhöhe | 0,27 | 0,30–0,33 |
| Sitzbeinhöcker hinter Schweifansatz | 0,17–0,20 m, Wulst darunter | ≤ 0,10 m, kein Wulst |
| Lot Sitzbeinhöcker → Hinterhuf (Stand) | 0,35 m dahinter | trifft Sprunggelenk/hinteres Röhrbein (≤ 0,10 m) |
| Kruppenhöhe / Widerristhöhe | 1,007 | ≈ 1,0 |
| Becken in Schritt/Trab/Galopp | starr (nur ganzer Rumpf rollt minimal) | hebt/senkt sich im Takt, kippt und rollt einige Grad |

Richtwerte Bewegung: Kruppe hebt/senkt sich im Trab etwa 5–8 cm je Diagonale, im Galopp senkt sie
sich beim Untertreten der Hinterbeine; Becken rollt im Schritt etwa ±4–6°, im Trab etwa ±2–4°.

## Ziel
Das Pferd sieht von der Seite und von hinten wie ein echtes Reitpferd aus; das Hinterteil wirkt
nicht mehr dick und bewegt sich beim Reiten lebendig mit.

## Scope
- In: Regel 24 (Körperbau, Beckenbewegung), Regel 3 (Look realistisch bei gleicher Bildrate);
  Form von Rumpf, Kruppe, Hinterbacken, Oberschenkel und Schweifansatz; Stellung der Hinterbeine;
  Rumpflänge; Sattel, Reiter und Beinbewegungen passen sich an; alle Grafikstufen; Pferd mit und
  ohne Reiter (auch „Mein Pferd" und grasende Pferde am Rand).
- Out: Ponys/andere Größen (Stall-Konzept); neue Fellfarben; Änderungen an Spielwerten des
  Reitens und Springens außer der sichtbaren Länge des Pferdes, soweit die Simulation sie braucht
  (dann nur angleichen, Verhalten unverändert); Kopf, Hals und Vorhand außer Anpassungen durch die
  kürzere Länge.

## Design (SSoT)
Kein neues UI. Referenz sind die Messtabelle oben und Vorher/Nachher-Bilder (Seite, hinten,
schräg hinten, Draufsicht) mit 10-cm-Raster, die dem PR beigelegt werden.

## Akzeptanzkriterien
- [ ] Körperlänge (Buggelenk bis Sitzbeinhöcker) liegt zwischen 1,00 und 1,05 × Widerristhöhe;
  Kruppenhöhe weicht höchstens 2 cm von der Widerristhöhe ab (Regel 24).
- [ ] Von hinten ist die Hinterhand (inklusive Oberschenkel) an keiner Höhe breiter als die
  breiteste Stelle des Rumpfs; die Breite an den Hüfthöckern liegt bei 0,30–0,33 × Widerristhöhe;
  zum Sprunggelenk wird das Bein deutlich schmaler (Regel 24).
- [ ] Der Sitzbeinhöcker steht höchstens 0,10 m hinter dem Schweifansatz; unter dem Schweif gibt es
  keinen Wulst (Unterlinie der Hinterbacken steigt zum Bein hin an) (Regel 24).
- [ ] Im Stand liegt das Lot vom Sitzbeinhöcker höchstens 0,10 m hinter dem Sprunggelenk bzw.
  hinteren Röhrbein (Regel 24).
- [ ] In Schritt, Trab und Galopp hebt/senkt, kippt und rollt sich das Becken sichtbar im Takt der
  Gangart; im Halt steht es ruhig (Regel 24).
- [ ] Sattel und Reiter sitzen weiterhin korrekt auf dem Rücken; Hufe rutschen nicht, Sprünge,
  Verweigerung und Rückwärtsrichten bleiben geschmeidig (Regel 24).
- [ ] Alle Grafikstufen zeigen dieselbe Form; Bildrate und Speicherbudget je Stufe bleiben im
  bisherigen Rahmen (Regeln 3, 4).
- [ ] Fellfarben und Abzeichen sitzen weiterhin an der richtigen Stelle (Regel 43).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 3, 4, 24, 43
- Vorgänger: [SRT-011](SRT-011-web-details-animationen.md); parallel: [SRT-016](SRT-016-web-abwurf-sichtbar.md)
  (Sprung-/Abwurfbewegung, gleiche Pferd-Dateien)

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

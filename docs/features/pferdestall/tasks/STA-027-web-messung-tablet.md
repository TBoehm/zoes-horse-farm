---
id: STA-027
title: Messung am Tablet – Bildrate des Stalls auf einem echten Gerät
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-024]
effort: S
---

## Kontext

Betroffene Produkt-Plattformen: web (Tablet).

STA-024 hat den Stall als Ganzes geprüft. Die Bildrate (Regel 9: im Mittel mindestens 50 fps auf
der beim Reiten automatisch erreichten Stufe) lässt sich nur an einem echten Gerät messen. Bei
STA-024 stand kein Tablet zur Verfügung; die Regel ist bis dahin durch die Budgets für Dreiecke und
Draw Calls und durch die Speicher-Tests abgesichert (Architektur Stall, Abschnitt „Tests"), die
Messwerte im Container stammen vom Software-Renderer und sagen über das Gerät nichts.

## Ziel

Die Bildrate des Stalls ist an einem echten Tablet gemessen und im Messprotokoll festgehalten.

## Scope

- In: Messung mit der Prüf-Seite (`?testhooks&harness=stable&level=…`, README, Abschnitt „Auf
  echten Geräten testen") am Tablet auf der Stufe, die beim Reiten automatisch erreicht wird; das
  Protokoll nennt Gerät, Browser, Stufe und je Schritt der Tour die Bildrate; Ablage im Anhang
  `docs/specs/pferdestall/STA-024-messwerte.md`.
- Out: Änderungen am Stall; erreicht die Messung 50 fps nicht, entsteht ein eigenes Ticket für die
  Ursache.

## Akzeptanzkriterien

- [ ] Das Messprotokoll zeigt im Mittel mindestens 50 fps über die ganze Tour auf der beim Reiten
      automatisch erreichten Stufe (Regel 9; Nachweis: Messprotokoll im Anhang).

## Links

- Ticket: [STA-024](STA-024-web-abschluss.md); Konzept Stall, Regel 9.

## Definition of Ready

- [x] Ziel klar, nutzersichtbares Ergebnis benannt
- [x] Fachlichkeit geplant; UI designt oder "kein UI"
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [x] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand

## Definition of Done

- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen; das Review des Diffs findet keinen Widerspruch zwischen beiden
- [ ] PR/MR gemerged

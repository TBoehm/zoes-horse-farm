---
id: STA-034
title: Messung am Tablet – Bildrate mit 8 Pferden auf der Koppel
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-027, STA-033c, STA-033d]
effort: S
---
## Kontext
Betroffene Produkt-Plattformen: web (Tablet).

Regel 45 nennt für 8 Pferde auf der Koppel im Mittel mindestens 50 fps auf der beim Reiten
automatisch erreichten Stufe. Das ist ein Ziel, bis eine Messung am echten Tablet es belegt;
danach gilt es wie Regel 9 als Abnahmegrenze (Konzept, Änderung vom 2026-12-12, Konzept-Review
Runde 1, Befund 7). Bis dahin sichern die Budgets für Dreiecke und Draw Calls
(`pastureTriangles`, `STABLE_LIMITS`) und die Speicher-Tests aus STA-033a und STA-033c die Regel
ab; Messwerte im Container stammen vom Software-Renderer und sagen über das Gerät nichts.

Ist (nach STA-033c und STA-033d): Die Prüf-Seite hat die Schritte `pasture-8` und
`pasture-roll`; die Koppel zeigt ihre Details (STA-033d). Das Verfahren der Messung am Tablet legt
STA-027 fest (Prüf-Seite, README, Abschnitt „Auf echten Geräten testen").

## Ziel
Die Bildrate mit 8 Pferden auf der Koppel ist an einem echten Tablet gemessen und im
Messprotokoll festgehalten; danach ist Regel 45 eine belegte Abnahmegrenze oder es gibt ein Ticket
für die Ursache.

## Scope
- In: Messung mit der Prüf-Seite (`?testhooks&harness=stable&level=…`, Schritte `pasture-8`,
  `pasture-roll` und der Blick vom Führweg auf die Koppel) am Tablet auf der Stufe, die beim
  Reiten automatisch erreicht wird, nach dem Verfahren von STA-027; Protokoll mit Gerät, Browser,
  Stufe und Bildrate je Schritt im Anhang der Mini-Spec `STA-033-koppel.md`.
- Out: Änderungen an Koppel oder Stall; erreicht die Messung 50 fps nicht, entsteht ein eigenes
  Ticket für die Ursache.

## Design (SSoT)
Kein UI.

## Akzeptanzkriterien
- [ ] Das Messprotokoll zeigt für die Schritte `pasture-8`, `pasture-roll` und den Blick vom
      Führweg die mittlere Bildrate auf der beim Reiten automatisch erreichten Stufe, mit Gerät,
      Browser und Stufe (Regeln 9, 45; Nachweis: Messprotokoll im Anhang der Mini-Spec).
      Beleg: offen (Umsetzung).
- [ ] Liegt die Bildrate in jedem Schritt im Mittel bei mindestens 50 fps, schreibt das Konzept
      Regel 45 als Abnahmegrenze (Satz „ein Ziel, bis …" entfällt); sonst gibt es ein Ticket für
      die Ursache, und Regel 45 bleibt ein Ziel (Regel 45; Nachweis: Konzept-Diff bzw. Ticket).
      Beleg: offen (Umsetzung).

## Entscheidung Koordinator 2026-12-12 (Empfehlung übernommen, vom User jederzeit änderbar)
- Die Bildrate der Koppel ist ein Ziel, bis diese Messung sie belegt (Konzept-Review Runde 1,
  Befund 7); die Messung folgt dem Verfahren von STA-027.

## Entscheidung Koordinator 2026-12-13 (Empfehlung übernommen, vom User jederzeit änderbar)
- Die Messung läuft nach STA-033d (Koppel gestalten), damit sie die Koppel mit ihren Details zeigt;
  `depends_on` um STA-033d ergänzt.

## Offene Punkte
- Welches Tablet gemessen wird, entscheidet der User (wie bei STA-027).

## Links
- Konzept: [Pferdestall](../concept.md), Regeln 9, 45; „Offene Punkte (Koppel und
  Futterplatz)" 7.
- Architektur: [Welle 11](../../../specs/pferdestall/architecture.md).
- Grundlage: [STA-027](STA-027-web-messung-tablet.md), [STA-033c](STA-033c-web-koppel-verhalten.md),
  [STA-033d](STA-033d-web-koppel-gestalten.md).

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

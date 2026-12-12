---
id: STA-033a
title: Koppel-Szene – Koppel hinter dem Stall, Paddock-Türen, grasende Pferde, Stufen und Budget, Vorversuch Wälzen
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-032b, STA-031]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (Tablet zuerst, PC, Handy); der native Port (Branch `kmp-cmp`)
übernimmt die Regeln später.

Auslöser: Entscheidung des Users vom 2026-12-12 für Zoe: eine Koppel am Stall; die Pferde gehen
von selbst dorthin und zurück in ihre Box, dazu je Pferd „Auf die Koppel" und „Hereinholen"; Zoe
schaut von einem Aussichtspunkt zu. Regeln 42 bis 45 sind neu, Regeln 4 und 9 geändert (Konzept,
Änderung vom 2026-12-12, überarbeitet nach dem Konzept-Review Runde 1).

Die Koppel ist auf drei Tickets verteilt (Befund 8 des Konzept-Reviews): dieses Ticket baut die
Szene, die Bewegung auf der Koppel und das Budget; STA-033b bringt Ort, Wege, Buttons, Koppel-Ansicht
und Speichern; STA-033c das übrige Verhalten (Dösen, Wälzen, Fellpflege, Spielen). Die Messung am
Tablet ist STA-034.

Ist (nach STA-032b): Hof mit Führweg und Futterplatz (STA-028, STA-032b); Rückwände der Boxen mit
Fenstern; auf dem Reitplatz gibt es eine Deko-Koppel mit grasenden Pferden (`world-layout.js`
`PADDOCK`, `grazing-logic.js`), im Stall keine. Die Wellen 8 und 9 sind beim Schreiben nicht in
`main`; der Koordinator prüft Ist-Stand und Dateinamen nach ihrem Zusammenführen noch einmal.

Technischer Plan: Architektur, Abschnitt „Welle 11: Koppel"; die Mini-Spec `STA-033-koppel.md`
legt dieses Ticket an (für STA-033a bis STA-033c und STA-034).

## Ziel
Hinter dem Stall liegt eine Koppel mit Zaun, Tränke, Unterstand und Wälzplatz; jede Box hat eine
Paddock-Tür. Zoe sieht die Koppel vom Hof und vom Führweg aus. Pferde auf der Koppel grasen,
gehen umher, sehen sich um und trinken, mit 8 Pferden in den Grenzen des Budgets. Ein Vorversuch
klärt, ob das prozedurale Pferd sich wälzen kann und wie aufwendig das ist.

## Scope
- In: `PASTURE`, `pastureDoor` und Aussichtspunkt (`PASTURE_CAMERA`) in `layout.js`; Koppel-Szene
  (Zaun, Tränke, Unterstand, Wälzplatz) im Mesh `stable-pasture`; Paddock-Türen als schaltbare
  Teile (öffnen, schließen); Bewegung auf der Koppel mit Grasen, Umhergehen, Umsehen, Trinken
  (`pasture-motion.js` auf `grazing-logic.js`, `pasture-horses.js`); Sicht vom Hof und Führweg auf
  die Koppel und ihre Pferde; Stufen `pastureTier` und Budget `pastureTriangles`; Testhaken, der
  Pferde auf die Koppel stellt (nur für Tests und Prüf-Seite); Prüf-Seite Schritt `pasture-8`;
  SRT-Konzept Regel 4 (Koppel in der Abschätzung) mit Eintrag im Prüf-Skript; Vorversuch zu
  Hinlegen, Wälzen und Aufstehen am prozeduralen Pferd mit Ergebnis und Aufwand in der Mini-Spec
  (Abschnitt „Wälzen").
- Out: Feld `place`, Wechsel von selbst und per Button, Wege durch die Tür, Koppel-Ansicht,
  Buttons, Speichern (STA-033b); Dösen, Wälzen, Fellpflege, Spielen (STA-033c); Messung am Tablet
  (STA-034); die Deko-Koppel am Reitplatz (bleibt unverändert); neue Geräusche (Konzept: keine).

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle, das Konzept (Regeln 9, 42, 44, 45)
und die Mini-Spec.

| Ansicht/Zustand | Sichtbar | Hinweise |
| --- | --- | --- |
| Hof und Führweg | hinter dem Stall die Koppel mit Holzzaun, Tränke, Unterstand und Wälzplatz; Pferde auf der Koppel, soweit im Bild | welche Teile im Bild liegen, legt die Mini-Spec fest |
| Rückwand jeder Box | Paddock-Tür, geschlossen | nicht antippbar |
| Aussichtspunkt (Prüf-Seite `pasture-8`) | ganze Koppel; 8 Pferde grasen, gehen, sehen sich um, trinken | Grundlage der Koppel-Ansicht in STA-033b |

## Akzeptanzkriterien
- [ ] Hinter dem Stall liegt eine eingezäunte Koppel mit Tränke, offenem Unterstand und Wälzplatz,
      groß genug für 8 Pferde (Richtwert 30 × 20 m) und vom Aussichtspunkt ganz zu sehen; sie
      grenzt mit ihrem Zaun an den Hof und versperrt den Führweg nicht; nichts davon reagiert auf
      Antippen (Regeln 4, 42; Nachweis: Tests `layout`, Koppel-Plan gegen `LEAD_FREE`, Kamera-Test
      des Aussichtspunkts).
      Beleg: offen (Umsetzung).
- [ ] Jede Box hat in der Rückwand eine Paddock-Tür direkt auf die Koppel; sie ist geschlossen und
      lässt sich als Teil der Szene öffnen und schließen (Regel 42; Nachweis: Tests `layout`,
      `props`).
      Beleg: offen (Umsetzung).
- [ ] Auf der Koppel grasen die Pferde, gehen ein paar Schritte, sehen sich um und trinken an der
      Tränke; Grasen hat im Mittel mindestens die Hälfte der Zeit; sie gehen nie ineinander, durch
      Zaun, Tränke oder Unterstand und bleiben auf der Koppel (Regel 45 für diese
      Verhaltensweisen; Nachweis: Tests `pasture-motion` über viele Zufalls-Seeds mit fester
      Toleranz).
      Beleg: offen (Umsetzung).
- [ ] Auf der Koppel tragen Pferde kein Halfter und keinen Sattel; eine Decke bleibt auf; Pferd und
      Pony verhalten sich gleich (Regeln 12, 42, 45; Nachweis: Tests `pasture-horses`).
      Beleg: offen (Umsetzung).
- [ ] Vom Hof und vom Führweg aus (Kameras der Abläufe draußen) sind die Pferde auf der Koppel zu
      sehen, soweit die Mini-Spec diese Teile der Koppel als im Bild festlegt; in Gasse und
      Nahansicht dürfen sie aus sein (Regel 44; Nachweis: Tests der Sichtbarkeit je Kamera in
      `stable-lod`/`pasture-horses`, Smoke stable-harness mit Schritt vom Führweg, weil nur er das
      echte Bild zeigt).
      Beleg: offen (Umsetzung).
- [ ] Die Stufen der Pferde auf der Koppel folgen `pastureTier` (nie `calm`); auf „Niedrig" und
      „Mittel" dürfen entfernte Pferde mit halber Bildrate bewegt werden; das Bild bleibt mit 8
      Pferden auf der Koppel in `STABLE_LIMITS` mit `pastureTriangles`, auch vom Hof aus; der
      Speicher bleibt ≤ Reitplatz (Regeln 4, 9, 45; Nachweis: Tests `stable-lod`,
      `stable-budget`, `quality`).
      Beleg: offen (Umsetzung).
- [ ] Die Prüf-Seite hat den Schritt `pasture-8` (8 Pferde auf der Koppel vom Aussichtspunkt); der
      Lauf hält Draw Calls und Dreiecke ein und zeigt die Bildrate; die Zahlen stehen im Anhang
      der Mini-Spec (Regeln 9, 45; Nachweis: Smoke stable-harness).
      Beleg: offen (Umsetzung).
- [ ] Die Deko-Koppel am Reitplatz bleibt unverändert; ihre Pferde haben keine Namen und keine
      Buttons (Regel 42; Nachweis: unveränderte Tests von `grazing-logic` und `world-layout`).
      Beleg: offen (Umsetzung).
- [ ] Vorversuch Wälzen: Die Mini-Spec hat einen Abschnitt „Wälzen", der für Hinlegen, Wälzen auf
      den Rücken und zurück und Aufstehen mit den Vorderbeinen zuerst am prozeduralen Pferd (mit
      `care-rig.js`/`care-neck.js`) die Machbarkeit (machbar / machbar mit Einschränkungen /
      nicht machbar, mit Begründung und Bildern der Prüf-Seite) und den Aufwand (S, M oder L)
      nennt; der Versuchs-Code bleibt außerhalb des Produkt-Pfads oder ist getestet (Regel 45;
      Nachweis: Abschnitt „Wälzen" der Mini-Spec, vom Koordinator gelesen).
      Beleg: offen (Umsetzung).
- [ ] Das SRT-Konzept trägt den Satz zu Regel 4 (Koppel in der Abschätzung); das Prüf-Skript prüft
      ihn (Nachweis: `npm run check:stable-docs` und sein Test).
      Beleg: offen (Umsetzung).
- [ ] Spielwerte der Bewegung nur in `TUNING.stable.pasture`; reine Hilfsfunktionen mit Tests
      (CLAUDE.md; Nachweis: Lint, Tuning-Test).
      Beleg: offen (Umsetzung).

## Entscheidung Koordinator 2026-12-12 (Empfehlung übernommen, vom User jederzeit änderbar)
- Koppel hinter dem Stall mit Paddock-Tür je Box, Stall und Koppel als eine Szene.
- Stufen auf der Koppel nie `calm`, damit alle Verhaltensweisen sichtbar bleiben.
- Nach dem Konzept-Review (Runde 1): Die Pferde auf der Koppel sind vom Hof und Führweg aus zu
  sehen, wo die Lage es erlaubt; die Deko-Koppel am Reitplatz bleibt ohne Namen und Buttons.
- Aufteilung der Koppel in STA-033a (Szene), STA-033b (Orte und Wege), STA-033c (Verhalten),
  STA-034 (Messung).

## Offene Punkte
- Konzept, „Offene Punkte (Koppel und Futterplatz)" 3, 4, 7 und 8 (Liegen, Rangordnung, Messung am
  Tablet als STA-034, Lage und Größe).

## Links
- Konzept: [Pferdestall](../concept.md), Regeln 4, 9, 12, 42, 44, 45; Abschnitt „Recherche
  Koppel und Kraftfutter".
- Architektur: [Welle 11](../../../specs/pferdestall/architecture.md).
- Grundlage: [STA-032b](STA-032b-web-futterplatz.md). Folgt: [STA-033b](STA-033b-web-koppel-orte.md).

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

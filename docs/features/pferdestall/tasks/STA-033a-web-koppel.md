---
id: STA-033a
title: Koppel – Koppel hinter dem Stall, Paddock-Türen, hinaus und herein von selbst und per Button, Koppel-Ansicht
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
schaut von einem Aussichtspunkt zu. Regeln 42 bis 44 sind neu, Regeln 3, 4, 6, 8, 9, 10, 27, 30,
32, 33, 36, 37 und 38 geändert. Das Verhalten auf der Koppel (Regel 45) ist in diesem Ticket auf
Grasen, Umhergehen, Umsehen und Trinken beschränkt; Dösen, Wälzen, gegenseitige Fellpflege und
Spielen bringt STA-033b.

Ist: Hof mit Führweg und Futterplatz (STA-028, STA-032b); Rückwände der Boxen mit Fenstern; auf dem
Reitplatz gibt es eine Deko-Koppel mit grasenden Pferden (`grazing-logic.js`), im Stall keine.

Technischer Plan: Architektur, Abschnitt „Welle 11: Koppel"; die Mini-Spec `STA-033-koppel.md`
legt dieses Ticket an (für STA-033a und STA-033b).

## Ziel
Hinter dem Stall liegt eine Koppel. Pferde gehen allein durch die Paddock-Tür ihrer Box hinaus und
herein: von selbst während eines Stallbesuchs und auf Zoes Wunsch. Zoe sieht ihnen in der
Koppel-Ansicht beim Grasen zu und holt sie mit einem Tipp herein.

## Scope
- In: Feld `place` je Pferd mit Bereinigung; `pasture.js` (wer von selbst wechselt), Stall-Zeit,
  Dienst `sendOut`/`bringIn`/`autoMove`; Ort beim Beginn der Reiteinheit; Koppel-Szene (Zaun,
  Tränke, Unterstand, Wälzplatz, Aussichtspunkt) im Mesh `stable-pasture`; Paddock-Türen;
  Wege durch die Tür; Bewegung auf der Koppel mit Grasen, Umhergehen, Umsehen, Trinken
  (`pasture-motion.js` auf `grazing-logic.js`); Stufen `pastureTier` und Budget
  `pastureTriangles`; achter Button „Auf die Koppel"; leere Box mit „auf der Koppel" und
  „Hereinholen"; Button „Koppel" in der Gasse; Koppel-Ansicht mit Namens-Buttons; Pfeile
  überspringen Pferde draußen; Verlust der 3D-Darstellung; Größen bis 568 × 320; Stall-Tipps;
  Texte DE/EN; SRT-Konzept (Regel 4, Regeln 44 und 48 für den Ort, Nicht-Ziel „Gelände" für die
  Koppel) mit Einträgen im Prüf-Skript; Prüf-Seite Schritt `pasture-8`; Vorversuch zu Liegen, Wälzen und Aufstehen am
  prozeduralen Pferd mit Ergebnis und Aufwand in der Mini-Spec (Abschnitt „Wälzen"), damit
  STA-033b die Definition of Ready erreicht.
- Out: Dösen, Wälzen, gegenseitige Fellpflege, Spielen und Rennen (STA-033b); Liegen, Rangordnung,
  Umsehen in der Koppel-Ansicht, Wetter, Tageszeit (offene Punkte 6–8, 12); neue Geräusche
  (Konzept: keine); Messung am Tablet (offener Punkt 10).

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle, das Konzept (Regeln 4, 6, 36, 42–44)
und die Mini-Spec.

| Ansicht/Zustand | Sichtbar | Hinweise |
| --- | --- | --- |
| Nahansicht | acht Buttons, neu „Auf die Koppel" (Koppel-Symbol) zwischen „Nach dem Ritt" und „Aussehen/Name" | zwei Reihen, falls nötig (Regel 36) |
| Auf die Koppel | Nahansicht schließt, Pferd dreht zur Paddock-Tür in der Rückwand, Tür geht auf, Pferd geht hinaus; dann Blende in die Koppel-Ansicht, Pferd kommt auf die Koppel | |
| Gasse, Pferd draußen | leere Box mit Namensschild, Symbol und „auf der Koppel", Button „Hereinholen" | mindestens 64 × 64 Pixel |
| Gasse | zusätzlich Button „Koppel" neben dem ?-Button | mindestens 44 × 44 Pixel |
| Koppel-Ansicht | ganze Koppel vom Aussichtspunkt am Zaun; je Pferd draußen ein Namens-Button; „Zurück", ?-Button | Namens-Buttons ≥ 64 × 64, höchstens zwei Reihen im unteren Drittel |
| Koppel-Ansicht leer | leere Koppel und freundlicher Hinweis, dass alle im Stall sind | |
| Hereinholen aus der Gasse | Pferd kommt durch die Paddock-Tür in die Box, dann öffnet sich die Nahansicht | |

## Akzeptanzkriterien
- [ ] Hinter dem Stall liegt eine eingezäunte Koppel mit Tränke, offenem Unterstand und Wälzplatz,
      groß genug für 8 Pferde und vom Aussichtspunkt ganz zu sehen; jede Box hat in der Rückwand
      eine Paddock-Tür direkt auf die Koppel, geschlossen, solange kein Pferd hindurchgeht; nichts
      davon reagiert auf Antippen (Regeln 4, 42; Nachweis: Tests `layout`, Koppel-Plan, Sicht-QA).
      Beleg: offen (Umsetzung).
- [ ] Jedes Pferd hat den gespeicherten Ort Box oder Koppel; Startpferd, neue Pferde, unlesbare
      Werte und „Fortschritt löschen" ergeben „Box" (Regeln 3, 27, 32, 33, 43; Nachweis: Tests
      `horse-record`, `stable-schema`, `progress-service`).
      Beleg: offen (Umsetzung).
- [ ] „Auf die Koppel" in der Nahansicht: Das Pferd dreht sich zur Paddock-Tür, geht allein im
      Schritt hinaus, danach zeigt das Spiel die Koppel-Ansicht mit dem Pferd auf der Koppel; der
      Ort ist mit dem Beginn gespeichert (Regeln 6, 43; Nachweis: Automaten-, Dienst- und
      Wege-Tests, Smoke stable-pasture).
      Beleg: offen (Umsetzung).
- [ ] „Hereinholen" an der leeren Box (am PC auch Enter vor ihr) und als Namens-Button in der
      Koppel-Ansicht: Das Pferd geht zu seiner Paddock-Tür und in seine Box; aus der Gasse öffnet
      sich danach die Nahansicht, in der Koppel-Ansicht bleibt das Bild (Regeln 43, 44; Nachweis:
      Automaten- und Wege-Tests, Smoke stable-pasture).
      Beleg: offen (Umsetzung).
- [ ] Hinaus dauert höchstens 12 Sekunden (Richtwert 6), herein höchstens 12 (Richtwert 8), für
      jede Box und Pferd wie Pony; „Zurück" bzw. Esc während des Gehens stellt das Pferd sofort an
      sein Ziel (Regel 43; Nachweis: Tuning- und Wege-Tests).
      Beleg: offen (Umsetzung).
- [ ] Ein Pferd geht allein nur durch seine Paddock-Tür, nie durch die Stallgasse oder über den
      Hof; auf der Koppel trägt es kein Halfter und keinen Sattel, eine Decke bleibt auf (Regeln 38,
      42; Nachweis: Wege-Tests gegen Gasse und `LEAD_FREE`, Ablauf-Tests).
      Beleg: offen (Umsetzung).
- [ ] In der Stall-Zeit wechselt im Mittel etwa alle 60 Sekunden (Spielwert) ein Pferd von selbst
      den Ort, höchstens eines zur Zeit, nie das Pferd vor der Kamera bzw. in der Nahansicht und
      nie ein Pferd, das das Kind in diesem Besuch selbst gebracht hat (Regel 43; Nachweis: Tests
      `pasture.js` mit festem Zufall, `stable-time`).
      Beleg: offen (Umsetzung).
- [ ] Die Stall-Zeit steht bei laufenden Abläufen, Einzug, Fertigmachen, Stall-Tipps,
      „Aussehen/Name", App im Hintergrund und außerhalb des Stalls; ohne Stallbesuch wechselt kein
      Pferd den Ort (Regel 43, Nicht-Ziele; Nachweis: Tests `stable-time`, Bildschirm-Tests).
      Beleg: offen (Umsetzung).
- [ ] Nach dem Neuladen steht jedes Pferd an seinem gespeicherten Ort (auf der Koppel an einer
      freien Stelle); ein beim Schließen laufender Wechsel gilt als abgeschlossen (Regel 43;
      Nachweis: Smoke stable-pasture mit Neuladen).
      Beleg: offen (Umsetzung).
- [ ] Ein Pferd auf der Koppel: leere Box mit Namensschild, Symbol, „auf der Koppel" und
      „Hereinholen"; Antippen der Box lässt die Kamera nur hingleiten; keine Nahansicht, Pflege,
      kein Futterplatz, kein Fertigmachen und kein Reiten aus dem Stall; die Pfeile der Nahansicht
      überspringen es (Regeln 4, 6, 43; Nachweis: Automaten-Tests, `box-signs`, Smoke
      stable-pasture).
      Beleg: offen (Umsetzung).
- [ ] Über „Parcours"/„Freier Modus" im Hauptmenü wird ein Pferd auf der Koppel ohne eigenen
      Schritt geritten und steht danach in seiner Box (Regeln 30, 43; Nachweis: Tests
      `riding-unit`, Smoke stable-pasture).
      Beleg: offen (Umsetzung).
- [ ] Der Einstieg in den Stall mit dem gewählten Pferd auf der Koppel zeigt die Gasse vor seiner
      leeren Box; der Wechsel zwischen Gasse und Koppel-Ansicht ist kein Öffnen des Stalls und
      löst keinen Einzug aus; ein Einzug bringt das neue Pferd durch die Stallgasse in seine Box,
      auch wenn andere draußen sind (Regeln 8, 27; Nachweis: Automaten-Tests).
      Beleg: offen (Umsetzung).
- [ ] Der Button „Koppel" in der Gasse öffnet die Koppel-Ansicht (Blende erlaubt) mit der ganzen
      Koppel; „Zurück"/Esc führt in die Gasse vor die vorherige Box bzw. nach „Auf die Koppel" vor
      die Box dieses Pferdes; ohne Pferd draußen zeigt sie den freundlichen Hinweis; der ?-Button
      ist da (Regel 44; Nachweis: Automaten-Tests, Kamera-Tests, Smoke stable-pasture).
      Beleg: offen (Umsetzung).
- [ ] Auf der Koppel grasen die Pferde, gehen ein paar Schritte, sehen sich um und trinken an der
      Tränke; sie gehen nie ineinander, durch Zaun, Tränke oder Unterstand und bleiben auf der
      Koppel; ihr Verhalten ändert kein Bedürfnis (Regel 45 für diese Verhaltensweisen; Nachweis:
      Tests `pasture-motion` mit festem Zufall, Smoke stable-pasture).
      Beleg: offen (Umsetzung).
- [ ] In der Koppel-Ansicht sind die Pferde in den Boxen aus, in Gasse und Nahansicht die Pferde
      auf der Koppel; die Stufen folgen `pastureTier` (nie `calm` auf der Koppel); der Speicher
      bleibt mit 8 Pferden draußen ≤ Reitplatz, das Bild in `STABLE_LIMITS` mit
      `pastureTriangles` (Regeln 9, 45; Nachweis: Tests `stable-lod`, `stable-budget`, `quality`).
      Beleg: offen (Umsetzung).
- [ ] Die Prüf-Seite hat den Schritt `pasture-8` (8 Pferde auf der Koppel); der Lauf hält Draw
      Calls und Dreiecke ein und zeigt die Bildrate (Regeln 9, 45; Nachweis: Smoke
      stable-harness).
      Beleg: offen (Umsetzung).
- [ ] Ein Verlust der 3D-Darstellung in der Koppel-Ansicht oder beim Wechsel stellt gehende Pferde
      an ihr Ziel; die Koppel-Ansicht bleibt (Regel 10; Nachweis: Bildschirm- und Ablauf-Tests).
      Beleg: offen (Umsetzung).
- [ ] „Auf die Koppel", „Hereinholen" und die Namens-Buttons sind mindestens 64 × 64 Pixel,
      „Koppel" mindestens 44 × 44; bis 568 × 320 ist nichts verdeckt und nichts scrollt; die
      Namens-Buttons von 8 Pferden stehen in höchstens zwei Reihen im unteren Drittel (Regel 36;
      Nachweis: Layout- und HUD-Tests, Smoke stable-pasture mit Smartphone-Block `@variant`).
      Beleg: offen (Umsetzung).
- [ ] Die Stall-Tipps nennen Koppel-Ansicht, „Auf die Koppel" und „Hereinholen", in Deutsch und
      Englisch (Regel 37; Nachweis: Tests der Stall-Tipps und der Texte).
      Beleg: offen (Umsetzung).
- [ ] Das SRT-Konzept trägt die Sätze zu Regel 4 (Koppel in der Abschätzung), zu den Regeln 44 und
      48 (Ort) und zum Nicht-Ziel „Gelände" (Koppel); das Prüf-Skript prüft sie (Nachweis:
      `npm run check:stable-docs` und sein Test).
      Beleg: offen (Umsetzung).

## Entscheidung Koordinator 2026-12-12 (Empfehlung übernommen, vom User jederzeit änderbar)
- Koppel hinter dem Stall mit Paddock-Tür je Box; Pferde gehen allein nur durch diese Tür.
- Ort wird gespeichert; Wechsel gelten mit ihrem Beginn.
- Von selbst nur in der Stall-Zeit, nie das Pferd vor der Kamera, nie ein vom Kind gebrachtes
  Pferd in diesem Besuch.
- „Auf die Koppel" als achter Button; „Hereinholen" an der leeren Box und in der Koppel-Ansicht;
  Koppel-Ansicht mit festem Aussichtspunkt.
- Stufen auf der Koppel nie `calm`, damit alle Verhaltensweisen sichtbar bleiben.

## Offene Punkte
- Konzept, offene Punkte 6–12 (Liegen, Rangordnung, Umsehen, Bedürfnisse auf der Koppel, Messung
  am Tablet, Lage und Größe, Wetter).
- Die Messung der Bildrate mit 8 Pferden auf der Koppel am Tablet folgt als eigenes Ticket nach
  dem Verfahren von STA-027, sobald STA-027 abgeschlossen ist.

## Links
- Konzept: [Pferdestall](../concept.md), Regeln 3, 4, 6, 8–10, 27, 30, 32, 33, 36–38, 42–45.
- Architektur: [Welle 11](../../../specs/pferdestall/architecture.md).
- Folgt: [STA-033b](STA-033b-web-koppel-verhalten.md).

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

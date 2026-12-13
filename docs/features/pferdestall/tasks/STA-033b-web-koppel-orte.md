---
id: STA-033b
title: Koppel-Orte – hinaus und herein von selbst und per Button, Koppel-Ansicht, Wege durch die Paddock-Tür, Speichern
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-033a]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (Tablet zuerst, PC, Handy); der native Port (Branch `kmp-cmp`)
übernimmt die Regeln später.

Auslöser: Entscheidung des Users vom 2026-12-12 für Zoe: Die Pferde gehen von selbst auf die
Koppel und zurück in ihre Box, dazu je Pferd „Auf die Koppel" und „Hereinholen"; Zoe schaut von
einem Aussichtspunkt zu. Regeln 43 und 44 sind neu, Regeln 3, 6, 8, 10, 27, 30, 32, 33, 36, 37
und 38 geändert (Konzept, Änderung vom 2026-12-12, überarbeitet nach dem Konzept-Review Runde 1).

Ist (nach STA-033a): Koppel-Szene mit Paddock-Türen und Aussichtspunkt; Pferde auf der Koppel
grasen, gehen, sehen sich um und trinken, gestellt nur über den Testhaken; es gibt keinen
gespeicherten Ort und keinen Weg für Zoe dorthin. Die Wellen 8 und 9 sind beim Schreiben nicht in
`main`; der Koordinator prüft Ist-Stand und Dateinamen nach ihrem Zusammenführen noch einmal.

Technischer Plan: Architektur, Abschnitt „Welle 11: Koppel"; Mini-Spec `STA-033-koppel.md` (aus
STA-033a).

## Ziel
Pferde gehen allein durch die Paddock-Tür ihrer Box hinaus und herein: von selbst während eines
Stallbesuchs (nur ohne offene Bedürfnisse hinaus) und auf Zoes Wunsch. Zoe sieht ihnen in der
Koppel-Ansicht zu und holt eines oder mehrere nacheinander mit einem Tipp herein. Der Ort bleibt
nach dem Neuladen erhalten.

## Scope
- In: Feld `place` je Pferd mit Bereinigung; `pasture.js` (wer von selbst wechselt, nur ohne
  offene Bedürfnisse hinaus), Stall-Zeit (`stable-time.js`), Dienst `sendOut`/`bringIn`/`autoMove`;
  Ort beim Beginn der Reiteinheit; Wege durch die Paddock-Tür (hinaus, herein, Blende auf der
  Koppel); achter Button „Auf die Koppel"; „Zurück" beim Hinausgehen führt in die Gasse; leere
  Box mit „auf der Koppel" und „Hereinholen"; Button „Koppel" in der Gasse; Koppel-Ansicht mit
  Namens-Buttons und Warteschlange fürs Hereinholen; Pfeile überspringen Pferde draußen; Verlust
  der 3D-Darstellung; Größen bis 568 × 320; Stall-Tipps zu Koppel-Ansicht, „Auf die Koppel" und
  „Hereinholen"; Texte DE/EN; SRT-Konzept (Regeln 44 und 48 für den Ort, Nicht-Ziel „Gelände" für
  die Koppel) mit Einträgen im Prüf-Skript.
- Out: Szene, Bewegung, Stufen, Budget (STA-033a); Dösen, Wälzen, Fellpflege, Spielen und der
  Stall-Tipp zum Wälzen (STA-033c); Umsehen in der Koppel-Ansicht, Wetter, Tageszeit (offene
  Punkte 5, 9); neue Geräusche (Konzept: keine); Messung am Tablet (STA-034).

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle, das Konzept (Regeln 6, 36, 43, 44)
und die Mini-Spec.

| Ansicht/Zustand | Sichtbar | Hinweise |
| --- | --- | --- |
| Nahansicht | acht Buttons, neu „Auf die Koppel" (Koppel-Symbol) zwischen „Nach dem Ritt" und „Aussehen/Name" | zwei Reihen, falls nötig (Regel 36) |
| Auf die Koppel | Nahansicht schließt, Pferd dreht zur Paddock-Tür, Tür geht auf, Pferd geht hinaus; dann Blende in die Koppel-Ansicht, Pferd kommt auf die Koppel | „Zurück" während des Hinausgehens: Gasse vor der leeren Box |
| Gasse, Pferd draußen | leere Box mit Namensschild, Symbol und „auf der Koppel", Button „Hereinholen" | mindestens 64 × 64 Pixel |
| Gasse | zusätzlich Button „Koppel" neben dem ?-Button | mindestens 44 × 44 Pixel |
| Koppel-Ansicht | ganze Koppel vom Aussichtspunkt am Zaun; je Pferd draußen ein Namens-Button; „Zurück", ?-Button | Namens-Buttons ≥ 64 × 64, höchstens zwei Reihen im unteren Drittel |
| Koppel-Ansicht, Pferde warten aufs Hereinholen | Namens-Button des wartenden Pferdes zeigt „wartet" (Symbol), das gehende Pferd geht | eines nach dem anderen in der Reihenfolge der Tipps |
| Koppel-Ansicht leer | leere Koppel und freundlicher Hinweis, dass alle im Stall sind | |
| Hereinholen aus der Gasse | Pferd kommt durch die Paddock-Tür in die Box, dann öffnet sich die Nahansicht | |

## Akzeptanzkriterien
- [ ] Jedes Pferd hat den gespeicherten Ort Box oder Koppel; Startpferd, neue Pferde, unlesbare
      Werte und „Fortschritt löschen" ergeben „Box" (Regeln 3, 27, 32, 33, 43; Nachweis: Tests
      `horse-record`, `stable-schema`, `stable-service`).
      Beleg: Tests `horse-record.test.js` (Feld, Bereinigung), `stable-schema.test.js` und `stable-service.test.js` (auch Zurücksetzen); Mini-Spec Abschnitt „Entscheidungen".
- [ ] „Auf die Koppel" in der Nahansicht: Das Pferd dreht sich zur Paddock-Tür, die Tür öffnet
      sich, das Pferd geht allein im Schritt hinaus, die Tür schließt; danach zeigt das Spiel die
      Koppel-Ansicht mit dem Pferd auf der Koppel; der Ort ist mit dem Beginn gespeichert (Regeln
      6, 43; Nachweis: Automaten-, Dienst- und Wege-Tests, Smoke stable-pasture).
      Beleg: Tests `stable-flow.test.js` (Lauf `turnOut`, Wirkung `turnOut`), `walk-path.test.js` (Plan: drehen, hinaus, Tür), `paddock-pass.test.js`, `stable-scene.test.js` (Durchgang hinaus), `stable-screen.test.js` (Ort mit dem Beginn gespeichert, Koppel-Ansicht hinter der Blende); Smoke `stable-pasture.spec.js` P1.
- [ ] „Zurück" bzw. Esc, solange das Pferd noch hinausgeht, stellt es sofort auf die Koppel und
      führt in die Gasse vor seine leere Box, nicht in die Koppel-Ansicht (Regel 43; Nachweis:
      Automaten-Tests).
      Beleg: Tests `stable-flow.test.js` (Zurück/Esc im Lauf `turnOut`: Gasse, `settlePasses`) und `stable-screen.test.js` („settles a horse that goes out when Back comes").
- [ ] „Hereinholen" an der leeren Box (am PC auch Enter vor ihr): Das Pferd geht zu seiner
      Paddock-Tür und in seine Box; danach öffnet sich seine Nahansicht (Regeln 43, 44; Nachweis:
      Automaten- und Wege-Tests, Smoke stable-pasture).
      Beleg: Tests `stable-flow.test.js` (`bringIn` aus der Gasse, Enter, danach Nahansicht), `walk-path.test.js`, `paddock-pass.test.js`, `stable-screen.test.js`; Smoke `stable-pasture.spec.js` P2.
- [ ] In der Koppel-Ansicht holt ein Tipp auf einen Namens-Button das Pferd herein; weitere Tipps
      stellen weitere Pferde in eine Warteschlange: eines nach dem anderen in der Reihenfolge der
      Tipps, wartende zeigen es am Namens-Button; ein Pferd, das gerade von selbst geht, geht zuerst
      zu Ende; ein zweiter Tipp auf ein wartendes Pferd ändert nichts; das Bild bleibt auf der
      Koppel (Regel 43; Nachweis: Automaten-Tests der Warteschlange, Tests des HUD).
      Beleg: Tests `stable-flow.test.js` (Warteschlange, zweiter Tipp wirkungslos), `pasture-view.test.js` und `stable-hud.test.js` (Zustand „wartet"), `stable-screen.test.js` (ein Durchgang nach dem anderen, Reihenfolge der Tipps; ein von selbst gehendes Pferd geht zuerst zu Ende, weil der Bildschirm nur einen Durchgang zur Zeit startet); Smoke P3.
- [ ] „Zurück" bzw. Esc während des Hereinholens stellt alle wartenden und gehenden Pferde sofort
      in ihre Boxen und führt in die Gasse (Regeln 43, 44; Nachweis: Automaten-Tests).
      Beleg: Tests `stable-flow.test.js` und `stable-screen.test.js` („puts all horses in their boxes on Back during the bringing in").
- [ ] Hinaus dauert höchstens 12 Sekunden (Richtwert 6), herein höchstens 12 (Richtwert 8), für
      jede Box und Pferd wie Pony (Regel 43; Nachweis: Tuning- und Wege-Tests).
      Beleg: Tests `walk-path.test.js` (Dauer je Box und Größe gegen `TUNING.stable.pasture.turnOut`/`bringIn`), `tuning.test.js`; Zahlen im Anhang der Mini-Spec.
- [ ] Ein Pferd geht allein nur durch seine Paddock-Tür, nie durch die Stallgasse oder über den
      Hof; auf dem Weg trägt es kein Halfter und keinen Sattel, eine Decke bleibt auf (Regeln 38,
      42; Nachweis: Wege-Tests gegen Gasse und `LEAD_FREE`, Ablauf-Tests).
      Beleg: Tests `walk-path.test.js` (echte Vertices von Pferd und Pony gegen Rückwand, Pfosten, Gasse; nur durch die Paddock-Tür), `paddock-pass.test.js`, `pasture-horses.test.js` (kein Halfter, kein Sattel, Decke bleibt), `stable-horses.test.js`.
- [ ] In der Stall-Zeit wechselt im Mittel etwa alle 60 Sekunden (Spielwert) ein Pferd von selbst
      den Ort, höchstens eines zur Zeit; hinaus geht von selbst nur ein Pferd ohne offene
      Bedürfnisse, herein kommt jedes; nie das Pferd vor der Kamera bzw. in der Nahansicht und nie
      ein Pferd, das das Kind in diesem Besuch selbst gebracht hat (Regel 43; Nachweis: Tests
      `pasture.js` über viele Zufalls-Seeds, `stable-time`).
      Beleg: Tests `pasture.test.js` (Auswahl über viele Seeds, nur ohne offene Bedürfnisse hinaus, nie Fokus-Pferd, nie gebrachtes Pferd, höchstens eines), `stable-time.test.js` (Takt), `stable-service.test.js`, `stable-screen.test.js` (Stall-Zeit, `pinned`, `busy`).
- [ ] Die Stall-Zeit steht bei laufenden Abläufen (auch dem Gang zum Futterplatz), Einzug,
      Fertigmachen, Stall-Tipps, „Aussehen/Name", App im Hintergrund und außerhalb des Stalls;
      ohne Stallbesuch wechselt kein Pferd den Ort (Regel 43, Nicht-Ziele; Nachweis: Tests
      `stable-time`, Bildschirm-Tests).
      Beleg: Tests `stable-time.test.js` (Ansichten, Läufe, Warteschlange, Einzug, Fertigmachen, Tipps, Editor, Hintergrund), `stable-screen.test.js` (Hintergrund, Testhaken aus, Lauf des Kindes); außerhalb des Stalls läuft die Zeit nicht, weil sie im Bildbeat des Bildschirms steckt (`destroy`).
- [ ] Nach dem Neuladen steht jedes Pferd an seinem gespeicherten Ort (auf der Koppel an einer
      freien Stelle); ein beim Schließen laufender Wechsel gilt als abgeschlossen (Regel 43;
      Nachweis: Tests `stable-service` mit neuem Dienst; Smoke stable-pasture mit Neuladen, weil
      nur er das echte Speichern im Browser zeigt).
      Beleg: Tests `stable-service.test.js` und `horse-record.test.js` (gespeicherter Ort, Rückkehr der Pferde an ihren Ort), `stable-scene.test.js` (Pferd der Koppel an freiem Platz); Smoke `stable-pasture.spec.js` P1 (Neuladen).
- [ ] Ein Pferd auf der Koppel: leere Box mit Namensschild, Symbol, „auf der Koppel" und
      „Hereinholen"; Antippen der Box lässt die Kamera nur hingleiten; keine Nahansicht, Pflege,
      kein Futterplatz, kein Fertigmachen und kein Reiten aus dem Stall; die Pfeile der Nahansicht
      überspringen es (Regeln 4, 6, 43; Nachweis: Automaten-Tests, `box-signs`, Smoke
      stable-pasture).
      Beleg: Tests `stable-flow.test.js` (Tipp auf die Box gleitet nur, Pfeile überspringen), `box-signs.test.js` (Schild, Symbol, „auf der Koppel"), `stable-hud.test.js`, `stable-screen.test.js`; Smoke P1, P2.
- [ ] Über „Parcours"/„Freier Modus" im Hauptmenü wird ein Pferd auf der Koppel ohne eigenen
      Schritt geritten und steht danach in seiner Box (Regeln 30, 43; Nachweis: Tests
      `riding-unit`; kein eigener Smoke).
      Beleg: Tests `riding-unit.test.js` (Start holt das Pferd von der Koppel in die Box); kein eigener Smoke.
- [ ] Der Einstieg in den Stall mit dem gewählten Pferd auf der Koppel zeigt die Gasse vor seiner
      leeren Box; der Wechsel zwischen Gasse und Koppel-Ansicht ist kein Öffnen des Stalls und
      löst keinen Einzug aus; ein Einzug bringt das neue Pferd durch die Stallgasse in seine Box,
      auch wenn andere draußen sind (Regeln 8, 27; Nachweis: Automaten-Tests).
      Beleg: Tests `stable-flow.test.js` (Einstieg mit Pferd draußen, Wechsel Gasse/Koppel-Ansicht kein Öffnen, Einzug), `stable-screen.test.js`.
- [ ] Der Button „Koppel" in der Gasse öffnet die Koppel-Ansicht (Blende erlaubt) mit der ganzen
      Koppel; „Zurück"/Esc führt in die Gasse vor die vorherige Box bzw. nach „Auf die Koppel" vor
      die Box dieses Pferdes; ohne Pferd draußen zeigt sie den freundlichen Hinweis; der ?-Button
      ist da; in der Koppel-Ansicht sind die Pferde in den Boxen aus (Regel 44; Nachweis:
      Automaten-Tests, Kamera-Tests, Smoke stable-pasture).
      Beleg: Tests `stable-flow.test.js`, `stable-hud.test.js` (Button „Koppel", Rückkehr), `stable-scene.test.js` (Kamera `setPastureView`, Pferde der Boxen aus), `pasture-view.test.js` (Namens-Buttons, Hinweis bei leerer Koppel), `stable-screen.test.js`; Smoke P1, P3.
- [ ] Ein Verlust der 3D-Darstellung in der Koppel-Ansicht oder beim Wechsel stellt gehende und
      wartende Pferde an ihr Ziel; die Koppel-Ansicht bleibt (Regel 10; Nachweis: Bildschirm- und
      Ablauf-Tests).
      Beleg: Tests `stable-screen.test.js` (Verlust in der Koppel-Ansicht, Ansicht bleibt), `stable-flow.test.js` (`settle`), `paddock-pass.test.js` (`settleAll`), `stable-scene.test.js`.
- [ ] „Auf die Koppel", „Hereinholen" und die Namens-Buttons sind mindestens 64 × 64 Pixel,
      „Koppel" mindestens 44 × 44; bis 568 × 320 ist nichts verdeckt und nichts scrollt; die
      Namens-Buttons von 8 Pferden stehen in höchstens zwei Reihen im unteren Drittel (Regel 36;
      Nachweis: Layout- und HUD-Tests; Smoke stable-pasture auf dem Tablet (1024 × 768), Smartphone-Block
      `@variant`).
      Beleg: Tests `stable-layout.test.js` (Gasse, Koppel-Ansicht, 8 Namens-Buttons, alle Größen bis 568 × 320), `stable-hud.test.js`; Smoke `stable-pasture.spec.js` P1, P3 (Tablet) und P4, P5 (Smartphone, `@variant`, nur in der CI).
- [ ] Die Stall-Tipps nennen Koppel-Ansicht, „Auf die Koppel" und „Hereinholen", in Deutsch und
      Englisch (Regel 37; Nachweis: Tests der Stall-Tipps und der Texte).
      Beleg: Tests `stable.test.js` (Texte DE und EN), `help-content.test.js`, `stable-help.test.js`, `help-panel.test.js`.
- [ ] Das SRT-Konzept trägt die Sätze zu den SRT-Regeln 44 und 48 (Ort) und zum Nicht-Ziel
      „Gelände" (Koppel); das Prüf-Skript prüft sie (Nachweis: `npm run check:stable-docs` und
      sein Test).
      Beleg: `npm run check:stable-docs` und `tests/build/check-stable-docs.test.js`; Sätze im SRT-Konzept (Nicht-Ziel, Regeln 44 und 48).

## Entscheidung Koordinator 2026-12-12 (Empfehlung übernommen, vom User jederzeit änderbar)
- Ort wird gespeichert; Wechsel gelten mit ihrem Beginn.
- Von selbst nur in der Stall-Zeit, nie das Pferd vor der Kamera, nie ein vom Kind gebrachtes
  Pferd in diesem Besuch.
- „Auf die Koppel" als achter Button; „Hereinholen" an der leeren Box und in der Koppel-Ansicht;
  Koppel-Ansicht mit festem Aussichtspunkt.
- Nach dem Konzept-Review (Runde 1): Von selbst hinaus nur ohne offene Bedürfnisse (D);
  „Zurück" direkt nach „Auf die Koppel" führt in die Gasse; mehrere Pferde lassen sich
  nacheinander hereinholen (Warteschlange, eines nach dem anderen in der Reihenfolge der Tipps).

## Entscheidungen der Umsetzung 2026-12-12
- Box-Schmutz und Namensschild bleiben bei einem Pferd draußen; nur das Pferd fehlt (Szene
  `setRoster`, zweites Schild „auf der Koppel"). Damit ist der erste offene Punkt unten erledigt.
- Konzept-Punkte 5, 6 und 9: fester Aussichtspunkt, keine Bedürfnisse auf der Koppel, kein Wetter
  und keine Tageszeit; so umgesetzt, Zoe prüft am Gerät.
- Smartphone 568 × 320: die Nahansicht braucht mit neun Zellen drei Spalten; die Auswahl behält zwei
  Spalten, damit das Pferd seinen Raum behält (offen: die Kamera gleitet beim Öffnen dort ein Stück).
- Der neue Wege-Test lässt die Fenster-Bildebene (`boxWindow.N.outlook`, eine Kulisse) aus und gibt
  der oberen Rückwand eine kleine Toleranz für die Ohrspitzen (Maße im Anhang der Mini-Spec); die
  bestehenden Wege-Tests sind unverändert.
- Neue Shader-Programme entstehen nicht: Pferde der Koppel nutzen die Programme der Pferde in den
  Boxen (Test in `stable-budget.test.js`), darum keine Vorübersetzung zur Laufzeit.

## Offene Punkte
- Erledigt (siehe Entscheidungen): Die Box eines Pferdes, das auf der Koppel ist, verliert in der Szene den Box-Schmutz und das
  Namensschild (Regel 43): STA-033a ersetzt den Eintrag der Box durch „kein Pferd". Hier klären und
  umsetzen (Box-Schmutz und Namensschild bleiben, nur das Pferd fehlt).
- Konzept, „Offene Punkte (Koppel und Futterplatz)" 5, 6 und 9 (fester Aussichtspunkt,
  Bedürfnisse auf der Koppel, Wetter und Tageszeit).
- Ohren am Türsturz beim Hinausführen: der Wege-Test prüft die Ohrspitzen mit der Haltung des Modells
  in Ruhe, nicht mit der gesenkten Kopfhaltung beim Gehen; Zoe prüft am Gerät, ob die Ohren beim
  Hinausführen den Türsturz berühren.
- Koppel-Ansicht: der Schutz des Pferdes der Fokus-Box vor der Stallzeit gilt auch dort, ist aber
  unschädlich (die Fokus-Box ist die Box, vor der das Kind zuletzt stand).
- QA-Runde 2 (2026-12-13, medium): Die Buchführung zu Regel 43 (ein Durchgang zur Zeit, ein Pferd,
  das von selbst geht, geht zuerst zu Ende, gemerkte Pferde des Besuchs) liegt im Stall-Bildschirm,
  nicht im Application-Code; die Entscheidung selbst trifft die Domain. Später in ein kleines
  Application-Modul mit Unit-Tests verlegen.
- QA-Runde 2 (minor): Ein Wechsel, den das Kind angetippt hat, der aber noch hinter einem Gang der
  Stall-Zeit wartet, wird erst beim Start gespeichert; wird die App in dieser Zeit geschlossen, steht
  das Pferd nach dem Neuladen am alten Ort.
- QA-Runde 2 (minor): Der Namens-Button eines Pferdes, das von selbst hereingeht, verschwindet in der
  Koppel-Ansicht sofort, obwohl das Pferd noch über die Wiese geht.
- QA-Runde 2 (minor): Die Namens-Buttons in der Koppel-Ansicht haben auf dem Handy 4 px Abstand,
  andere 64-px-Buttons 8 px; Zoe beurteilt es am Gerät.

## Links
- Konzept: [Pferdestall](../concept.md), Regeln 3, 6, 8, 10, 27, 30, 32, 33, 36–38, 42–44.
- Architektur: [Welle 11](../../../specs/pferdestall/architecture.md).
- Grundlage: [STA-033a](STA-033a-web-koppel-szene.md). Folgt:
  [STA-033c](STA-033c-web-koppel-verhalten.md).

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

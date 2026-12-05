---
id: SRT-016
title: Abwurf sichtbar und seltener – Stange fällt erst bei Berührung
status: in-review
platform: web
feature: docs/features/springreiten-trainer/concept.md
priority: p1
depends_on: [SRT-003, SRT-011]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regel später.

Spieltest 2026-12-05: „Die Stangen fallen zu schnell runter. Manchmal ist das Pferd gar nicht
dagegen gekommen, und die Stange fällt trotzdem."

Diagnose (Ist):
- Ob eine Stange fällt, wird beim Absprung ausgewürfelt (Regel 18). Flughöhe und Beinhaltung sind
  bei Abwurf und sauberem Sprung gleich: Das Pferd fliegt rund 25 cm über der Stange.
- Die Stange fällt, sobald die Brust des Pferdes über ihr ist, also mitten im Flug, ohne Berührung.
  Die Hinterbeine werden nie berücksichtigt.
- Ein ordentlicher, nicht perfekter Anlauf (0,3 m neben der Absprungzone, 15° schräg) ergibt heute
  bei Kreuzen 9–12 %, bei Steilsprüngen 0,7 m rund 20 %, bei Oxern über 30 % Abwurf.

Soll (Konzept-Abgleich 2026-12-05, Regeln 18 und 23 ergänzt):

| | Ist | Soll |
| --- | --- | --- |
| Flug bei Abwurf | wie sauberer Sprung | erkennbar tiefer, Vorder- oder Hinterbeine streifen die Stange |
| Zeitpunkt des Falls | Brust über der Stange | Moment der Berührung |
| Risiko ordentlicher Anlauf (≤ 0,3 m, ≤ 15°, Kreuz/Steil ≤ 0,7 m) | 9–20 % | höchstens 8 % |
| Selbstsprung ohne Space (Risiko-Grundwert `risk.selfBase`) | 0,3 | 0,2 (bleibt riskanter als mit Space; Entscheidung 2026-12-05: gehört zu „seltener“, vom Nutzer gebilligt) |

Berührpunkte (Nacharbeit nach QA, am gerenderten Modell der SRT-017-Anatomie gemessen): Die
Vorderhufe liegen im Absprung 0,15 m vor dem Bezugspunkt (Boden unter Brust), die Hinterhufe im
Flug/Landung 0,95 m dahinter (Ruhe: 1,315 m; `horse.rearLength` 1,5 m ist die Kruppe und gilt
weiter nur für Zaun und Rückwärtsrichten). Der View legt die Hufe der berührenden Beine genau auf
diese Abstände und auf Stangenoberkante. Die Berührung hält der View, bis die Stange gefallen ist
(`horse.jump.fallen`), und löst sie danach über 0,1 s (Zeit, nicht Sprungparameter J), damit sie
bei jeder Bildrate am Fall-Frame sichtbar ist. Bei sehr nahem Absprung (Berührung geometrisch in
den ersten Bildern) braucht das Bein Zeit: Die Stange fällt frühestens `contact.minDelay` (0,15 s)
nach Absprungbeginn, der Huf liegt dann hinter der Brust an der Stange (höchstens `contact.maxTrail`
0,4 m). Gemessen am Fall-Frame liegen die Hufe höchstens 0,1 m neben der Stangenhöhe und höchstens
0,15 m neben der Stange: Absprungabstand 0,30–0,70 m in 0,02-m-Schritten bei 60 fps (0,04 m bei
30 fps) für Steilsprung 0,7 m und Oxer 0,7/0,7 im Galopp, Kreuz 0,45 m im Trab und Galopp.

Bekannte Einschränkungen (nicht Teil dieses Tickets, Folgeticket nötig):
- Auch bei sauberem Sprung (Risiko 0) schneiden Beine die stehende Stange: Vorderbeine im
  Absprung bei sehr nahem Absprung (letzter Absprungpunkt), Hinterbeine in der Landung bei kurzem
  Landeabstand (`landMin` 1,2 m gegen Hinterhufe rund 1,3 m hinter dem Bezugspunkt). Regel 23
  verlangt, dass ein sauberer Sprung unverändert bleibt; Abhilfe: Mindest-Landeabstand mindestens
  Hinterhuf-Versatz plus 0,2 m oder Hinterbein-Landepose, Vorderbeine im letzten Galoppsprung vor
  nahem Absprung nicht über die Zaunebene.
- Beim abgeworfenen Oxer streifen in rund 1 % der Fälle (nahe Absprünge, Schräge) die Hinterhufe
  die stehende hintere Stange um 5–12 cm, weil die ganze Flugbahn um 0,2 m abgesenkt ist
  (`knockClearance`). Abhilfe: Flugbahn nur um die fallende Stange absenken oder Hinterhufe in
  `applyContact` über die stehende Stange heben.
## Ziel
Ein Abwurf ist für das Kind nachvollziehbar (es sieht die Berührung) und kommt bei ordentlichem
Anreiten deutlich seltener vor.

## Scope
- In: Regel 18 (neuer Höchstwert), Regel 23 (sichtbare Berührung, Fall im Kontaktmoment), für
  Kreuz, Steilsprung, Oxer und Kombinationen, im freien Modus, Vorstart und Parcours.
- Out: neue Hilfslinien zur Absprungzone; „Stange wackelt, bleibt oben" als Zwischenstufe; neue
  Geräusche; Änderung der Fehlerpunkte, Sterne oder Wiederaufbau-Regeln.

## Design (SSoT)
Kein neues UI. Nur Bewegung des Pferdes und Zeitpunkt des Stangenfalls ändern sich.

## Akzeptanzkriterien
- [x] Bei einem Abwurf ist der höchste Punkt des Sprungs deutlich niedriger als bei einem sauberen
  Sprung über dasselbe Hindernis, so dass Vorder- oder Hinterbeine die Stange erreichen (Regel 23). (Nachweis: src/domain/sim/riding-sim.test.js › Visible rail contact on a knockdown › knocked jump peaks only slightly above the rail, clean jump keeps the full clearance; src/domain/sim/jump.test.js › Contact group of a knockdown › a knocked jump flies lower than a clean one but above the pole; src/adapters/view3d/horse/poses.test.js › knocked jump poses › at the contact the hooves are at the pole top and at the contact offset; src/adapters/view3d/horse/knock.test.js › knocked jump: the hooves are at the pole at the frame it falls (Hufhöhe am Fall-Frame ≤ 0,1 m neben der Stangenoberkante, Absprungabstand-Sweep in 0,02-m-Schritten bei 60 und 30 fps, am gerenderten Modell gemessen))
- [x] Die Stange beginnt erst zu fallen, wenn die Hufe des berührenden Beinpaars die Stange erreichen;
  fällt die Stange durch die Hinterbeine, fällt sie später als bei einer Berührung mit den
  Vorderbeinen (Regel 23). (Nachweis: src/domain/sim/riding-sim.test.js › Visible rail contact on a knockdown › front legs: the pole falls when the fore hooves reach it und › hind legs: the pole falls when the hind hooves reach it und › the pole falls at the announced contact share und › front and hind contact fall at different moments of the same jump geometry; src/domain/sim/jump.test.js › Contact moment of a knockdown › front contact / hind contact / contactMoment; src/domain/sim/riding-sim.test.js › very close take-off: the pole falls after the legs had time; src/adapters/view3d/horse/knock.test.js (Hufe ≤ 0,15 m neben der Stange, Sweep wie oben, auch Hinterbeine bis zur Reichweite))
- [x] Beim Oxer gilt das für die gewählte Stange (vordere oder hintere) (Regel 23). (Nachweis: src/domain/sim/riding-sim.test.js › Visible rail contact on a knockdown › oxer: the contact applies to the chosen rail (near: first, far: second), Hufe an der Stange mit Toleranz eines Schritts)
- [x] Ein sauberer Sprung ist in Flughöhe, Ablauf und Ergebnis unverändert (Regeln 18, 23). (Nachweis: src/domain/sim/riding-sim.test.js › Visible rail contact on a knockdown › a clean jump carries no contact flag and no contact data und › knocked jump peaks only slightly above the rail, clean jump keeps the full clearance (Scheitel sauber `clearance`, Abwurf `knockClearance`))
- [x] Im Galopp mit Tempo im Zielbereich, bis 0,3 m neben der Absprungzone und bis 15° schräg
  beträgt das Abwurfrisiko bei Kreuzen und Steilsprüngen bis 0,7 m höchstens 8 % (Regel 18). (Nachweis: src/domain/sim/jump.test.js › Knockdown risk › decent approach (speed in range, <= 0.3 m off the zone, <= 15 deg): <= 8 % at cross/vertical <= 0.7 m)
- [x] Innerhalb der Absprungzone und Toleranzen bleibt das Risiko 0; mit größerer Abweichung steigt
  es weiter an; selbst springen bleibt riskanter als mit Space (Regeln 18, 20). (Nachweis: src/domain/sim/jump.test.js › Knockdown risk › safe core: exactly 0 across the whole zone, target range and angle tolerance; rises monotonically with ...; self jump stays riskier than the same takeoff with Space)
- [x] Fehlerpunkte, Meldung „Stange gefallen!" und Wiederaufbau verhalten sich wie bisher
  (Regeln 23, 26, 29, 31, 32, 41). (Nachweis: src/domain/sim/riding-sim.test.js › Knockdown and poles (rule 23) › knockdown: railDown when crossing, rails updated, landed knocked (Events, Rebuild unveraendert; Wertung nicht angefasst))
- [x] Übergang in die Streif-Bewegung und zurück ist geschmeidig, ohne Ruckeln (Regel 24). (Nachweis: src/adapters/view3d/horse/continuity.test.js › knocked jumps: no pop in the take-off, the contact, the release or the landing (13 abgeworfene Sprünge aus der echten Sim am echten Pferd: Körper ≤ 0,15 rad, Reiter ≤ 0,15 rad, Beingelenk ≤ 0,35 rad je Bild, Beschleunigung ≤ 0,3); src/adapters/view3d/horse/poses.test.js › envelope / release / time state)

## Links
- Konzept: [../concept.md](../concept.md) Regeln 15, 18, 20, 23, 24
- Vorgänger: [SRT-003](SRT-003-web-springen-freier-modus.md), [SRT-011](SRT-011-web-details-animationen.md)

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

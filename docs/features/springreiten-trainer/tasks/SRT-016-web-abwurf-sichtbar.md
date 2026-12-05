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
diese Abstände und auf Stangenoberkante. Bei schrägem Anreiten liegen die Abstände am Körper und
zählen entlang der Sprungachse mit cos(Winkel). Die Berührung hält der View, bis die Stange
gefallen ist (`horse.jump.fallen`), und löst sie danach über Zeit (nicht Sprungparameter J), damit
sie bei jeder Bildrate am Fall-Frame sichtbar ist: vorn 0,1 s, hinten 0,2 s (die Beingelenke
drehen höchstens 20 rad/s; bei 0,1 s peitschten die Hinterhufe nach vorn). Bei sehr nahem Absprung
(Berührung geometrisch in den ersten Bildern) braucht das Bein Zeit: Die Stange fällt frühestens
`contact.minDelay` (0,15 s) nach Absprungbeginn, außer die Hufe würden dann mehr als
`contact.maxTrail` (0,4 m) hinter der Brust liegen; dann fällt sie, wenn sie `maxTrail` hinter der
Brust sind (das kann vor `minDelay` sein, bei Galopp und Absprung bis etwa 0,45 m vor der Stange
rund 0,11-0,145 s nach Absprungbeginn). Gemessen am Fall-Frame liegen die Hufe höchstens 0,1 m
neben der Stangenhöhe und höchstens 0,15 m neben der Stange: Absprungabstand 0,30-0,70 m in
0,02-m-Schritten bei 60 fps (0,04 m bei 30 fps) für Steilsprung 0,7 m und Oxer 0,7/0,7 im Galopp,
Kreuz 0,45 m im Trab und Galopp, jeweils gerade; zusätzlich Steilsprung 0,7/0,85 m und Oxer bei
20° und 28° (Absprung in und hinter der Zone). Außerhalb dieses Bereichs gilt die Toleranz nicht:
Beim Selbstsprung (Absprung am letzten Punkt, 0,3 m) im vollen Galopp (7-7,5 m/s) oder bei
20-28° fällt die Stange bei Vorderkontakt, wenn die Vorderhufe 0,16-0,41 m hinter der Stange
(Kreuz 0,45 m bei 7,5 m/s: 0,41 m, Steilsprung 0,7 m bei 7,5 m/s: 0,25 m, Steilsprung 0,85 m bei
6,2 m/s, 20°: 0,27 m) in der Luft sind (Höhe 0,01-0,12 m über der Oberkante). Grund: Die Vorderbeine
reichen nicht so weit zurück, wie `maxTrail` die Hufe hinter der Brust zulässt; ein kleineres
`maxTrail` (0,2-0,3 m) wurde gemessen und war nicht besser, weil dann der Sweep 0,30-0,70 m die
Toleranz verfehlt. Die Hufe streifen die Stange im Bild trotzdem (5-10 cm darüber im Bild davor),
sie schweben nicht.

Bekannte Einschränkungen (nicht Teil dieses Tickets; Folgeticket [SRT-018](SRT-018-web-abwurf-beine-stange.md)
mit Messwerten):
- Auch bei sauberem Sprung (Risiko 0) durchdringen Beine die stehende Stange. Es ist älteres
  Verhalten, Regel 23 verlangt es unverändert. Gemessen am gerenderten Modell (Abstand jedes
  Vertex zu den Stangenzylindern): Steilsprung 0,7 m bei 5,8 m/s: Hinterbeine rund 4 cm in der
  obersten Stange bei der Landung in 8 von 9 Läufen (Absprung 0,7-1,3 m); weiter außen meist die
  Schwanzspitze. Kreuz 0,45 m im Trab: in 20 von 21 Läufen über die ganze Zone (0,65-1,9 m) die
  Hinterbeine in den Kreuzstangen um die Landung (der Standardsprung für Anfänger), im Galopp 7 von
  9. Oxer 0,7/0,7: hintere Stange in 112 von 120 sauberen Läufen durchdrungen (Hinterbeine oder
  Schwanz). Sehr naher Absprung (0,3-0,55 m): das vordere Bein (Knie oder Röhrbein) durchdringt die
  Stange im Absprung-Bild.
- Das gilt auch beim Abwurf: Beim Oxer mit Vorderkontakt durchdringen die Hinterbeine die stehende
  hintere Stange in 118 von 120 Läufen (nicht nur „in 1 %"); Ursache ist die allgemeine
  Landungsdurchdringung, `knockClearance` verlegt einige Berührungen nur früher in den Flug (53 statt
  34 von 120 bei Landung − 4 Bilder oder früher). In 9 von 423 gemessenen Abwürfen kommt ein
  Durchdringen dazu, das der saubere Sprung vom selben Absprung nicht hat (meist letzter Absprungpunkt,
  z. B. Steilsprung 0,85 m bei 6,2 m/s Selbstsprung: RF-Huf durch die Ebene der Stange 6 Bilder vor der
  Berührung). Beim Oxer mit Berührung der hinteren Stange streifen die Vorderhufe die stehende
  vordere Stange 0,00-0,10 m über der Oberkante.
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
  Vorderbeinen (Regel 23). (Nachweis: src/domain/sim/riding-sim.test.js › Visible rail contact on a knockdown › front legs: the pole falls when the fore hooves reach it und › hind legs: the pole falls when the hind hooves reach it und › the pole falls at the announced contact share und › front and hind contact fall at different moments of the same jump geometry; src/domain/sim/jump.test.js › Contact moment of a knockdown › front contact / hind contact / contactMoment; src/domain/sim/riding-sim.test.js › very close take-off: the pole falls after the legs had time; src/adapters/view3d/horse/knock.test.js (Hufe ≤ 0,15 m neben der Stange, Sweep wie oben, auch Hinterbeine bis zur Reichweite und schräge Anritte 20°/28°); src/domain/sim/jump.test.js › Contact moment of a knockdown › the hooves trail the chest by maxTrail at most / an angled approach counts the hoof offsets by cos(angle))
- [x] Beim Oxer gilt das für die gewählte Stange (vordere oder hintere) (Regel 23). (Nachweis: src/domain/sim/riding-sim.test.js › Visible rail contact on a knockdown › oxer: the contact applies to the chosen rail (near: first, far: second), Hufe an der Stange mit Toleranz eines Schritts)
- [x] Ein sauberer Sprung ist in Flughöhe, Ablauf und Ergebnis unverändert (Regeln 18, 23). (Nachweis: src/domain/sim/riding-sim.test.js › Visible rail contact on a knockdown › a clean jump carries no contact flag and no contact data und › knocked jump peaks only slightly above the rail, clean jump keeps the full clearance (Scheitel sauber `clearance`, Abwurf `knockClearance`))
- [x] Im Galopp mit Tempo im Zielbereich, bis 0,3 m neben der Absprungzone und bis 15° schräg
  beträgt das Abwurfrisiko bei Kreuzen und Steilsprüngen bis 0,7 m höchstens 8 % (Regel 18). (Nachweis: src/domain/sim/jump.test.js › Knockdown risk › decent approach (speed in range, <= 0.3 m off the zone, <= 15 deg): <= 8 % at cross/vertical <= 0.7 m)
- [x] Innerhalb der Absprungzone und Toleranzen bleibt das Risiko 0; mit größerer Abweichung steigt
  es weiter an; selbst springen bleibt riskanter als mit Space (Regeln 18, 20). (Nachweis: src/domain/sim/jump.test.js › Knockdown risk › safe core: exactly 0 across the whole zone, target range and angle tolerance; rises monotonically with ...; self jump stays riskier than the same takeoff with Space)
- [x] Fehlerpunkte, Meldung „Stange gefallen!" und Wiederaufbau verhalten sich wie bisher
  (Regeln 23, 26, 29, 31, 32, 41). (Nachweis: src/domain/sim/riding-sim.test.js › Knockdown and poles (rule 23) › knockdown: railDown when crossing, rails updated, landed knocked (Events, Rebuild unveraendert; Wertung nicht angefasst))
- [x] Übergang in die Streif-Bewegung und zurück ist geschmeidig, ohne Ruckeln (Regel 24). (Nachweis: src/adapters/view3d/horse/continuity.test.js › knocked jumps: no pop in the take-off, the contact, the release or the landing (13 abgeworfene Sprünge aus der echten Sim am echten Pferd: Körper ≤ 0,15 rad, Reiter ≤ 0,15 rad, Beingelenk ≤ 0,35 rad je Bild, Beschleunigung ≤ 0,3); src/adapters/view3d/horse/poses.test.js › envelope / release / time state; src/adapters/view3d/horse/continuity.test.js › the hind hooves come back from the pole without a whip (Hinterhuf ≤ 0,2 m je Bild relativ zum Pferd nach dem Fall; der saubere Sprung liegt bis etwa 0,18 m))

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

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
| Sicherer Kern: Winkeltoleranz `jump.safeAngle.base` | 12° | 16° (schmaler mit der Schwierigkeit; Anritte bis etwa 14-16° sind immer sauber, Regel 18) |
| Risiko je Meter außerhalb der Zone `risk.perDistance` / je Grad über der Toleranz `risk.perDegree` | 0,4 / 0,02 | 0,2 / 0,012 (Grund: ordentlicher Anlauf höchstens 8 %) |
| Selbstsprung ohne Space (Risiko-Grundwert `risk.selfBase`) | 0,3 | 0,2 (bleibt riskanter als mit Space; Entscheidung 2026-12-05: gehört zu „seltener“, vom Nutzer gebilligt) |

Berührpunkte (Nacharbeit nach QA, am gerenderten Modell der SRT-017-Anatomie gemessen): Die
Vorderhufe liegen im Absprung 0,15 m vor dem Bezugspunkt (Boden unter Brust), die Hinterhufe im
Flug/Landung 0,95 m dahinter (Ruhe: 1,315 m; `horse.rearLength` 1,5 m ist die Kruppe und gilt weiter
nur für Zaun und Rückwärtsrichten). Der View legt die Hufe der berührenden Beine genau auf diese
Abstände und auf Stangenoberkante. Bei schrägem Anreiten liegen die Abstände am Körper und zählen
entlang der Sprungachse mit cos(Winkel). Den seitlichen Abstand der beiden Hufe eines Paars (vorn
rund ±0,16 m, hinten ±0,12 m) gleicht der View dabei nicht aus: Schräg stehen sie entlang der
Sprungachse zusätzlich um ±0,16 · sin(Winkel) versetzt (bei 28° rund ±0,075 m), und die Messung im
Test lässt diesen Anteil weg. Die Berührung hält der View, bis die Stange gefallen ist
(`horse.jump.fallen`), und löst sie danach über Zeit (nicht Sprungparameter J), damit sie bei jeder
Bildrate am Fall-Frame sichtbar ist: vorn 0,1 s, hinten 0,2 s (die Beingelenke drehen höchstens 20
rad/s; bei 0,1 s peitschten die Hinterhufe nach vorn). Bei sehr nahem Absprung (Berührung
geometrisch in den ersten Bildern) braucht das Bein Zeit: Die Stange fällt frühestens
`contact.minDelay` (0,15 s) nach Absprungbeginn, außer die Hufe würden dann mehr als
`contact.maxTrail` (0,4 m) hinter der Brust liegen; dann fällt sie, wenn sie `maxTrail` hinter der
Brust sind (das kann vor `minDelay` sein, bei Galopp und Absprung bis etwa 0,45 m vor der Stange
rund 0,11-0,145 s nach Absprungbeginn). Gemessen am Fall-Frame liegen die Hufe höchstens 0,1 m neben
der Stangenhöhe und höchstens 0,15 m neben der Stange: Absprungabstand 0,30-0,70 m in
0,02-m-Schritten bei 60 fps (0,04 m bei 30 fps) für Steilsprung 0,7 m und Oxer 0,7/0,7 im Galopp,
Kreuz 0,45 m im Trab und Galopp, jeweils gerade; zusätzlich Steilsprung 0,7/0,85 m und Oxer bei 20°
und 28° (Absprung in und hinter der Zone). Außerhalb dieses Bereichs gilt die Toleranz nicht: Beim
Selbstsprung (Absprung am letzten Punkt, 0,3 m) und bei späten Leertaste-Drücken (letzter Punkt +
0,05 m) im vollen Galopp (7-8 m/s; 8 m/s ist `canterMax` und wird mit gehaltenem W erreicht) oder
bei 20-28° (Absprung am letzten Punkt oder bei später Leertaste, ab etwa 5,8 m/s; vom Zonenmitte
nach außen hält die Toleranz) fällt die Stange bei Vorderkontakt, bevor die Beine sie erreichen
können (`maxTrail`-Zweig von `contactMoment`: die Stange fällt rund 0,09 s nach Absprungbeginn).
Gemessen in 634 Abwürfen am gerenderten Modell (Kreuz 0,45 m, Steilsprung 0,7/0,85 m, Oxer 0,7/0,7;
4,5-8 m/s; 0°/10°/20°): in 19 Läufen berührt am Fall-Frame kein einziger Huf (der lockerere Maßstab:
ein Huf irgendeines Beins) die Stange innerhalb von 0,15 m entlang und 0,1 m Höhe; nach
Abwurf-Risiko gewichtet 3,4 % insgesamt, 0 % bis 6,5 m/s, 7,3 % bei 7 m/s, 10,8 % bei 8 m/s. Diese
Anteile zählen nur Läufe ganz ohne Huf in der Toleranz; der strengere Maßstab von AK 2 (jeder Huf
des berührenden Paars) wird bei Absprung am letzten Punkt schräg schon ab 5,8 m/s verfehlt (siehe
unten und AK 2). Beispiele: Steilsprung 0,85 m bei 8 m/s: Hufe +0,47 m entlang/+0,06 m Höhe und
-0,31 m/+0,17 m; Oxer 0,7 bei 8 m/s: +0,32/+0,03 und -0,37/+0,20; Vorderkontakt bei 7-7,5 m/s: Hufe
0,16-0,41 m hinter der Stange (Kreuz 0,45 m bei 7,5 m/s: 0,41 m, Steilsprung 0,7 m bei 7,5 m/s: 0,25
m, Steilsprung 0,85 m bei 6,2 m/s, 20°: 0,27 m). Bei 8 m/s liegen die Hufe zu beiden Seiten der
Stange (vordere Hufe bis 0,45 m dahinter, am Fall-Frame bis 0,42 m entlang und 0,26 m Höhe:
Steilsprung 0,7 m bei 8 m/s, 10°, Selbstsprung; hintere bis 0,52 m davor und bis 0,375 m über der
Oberkante); in 15 von 72 Läufen eines Phasen-Sweeps (Selbstsprung, 0,3 m) ist das berührende
Beinpaar am Fall-Frame mehr als 0,10 m von der Stange entfernt (schlimmster Fall 0,238 m). Messungen
am Fall-Frame (60 fps, rng zieht immer Abwurf, jeder Huf des berührenden Paars, Absprung am letzten
Punkt wenn nicht anders genannt): Steilsprung 0,7 m bei 5,8 m/s, 28°: dz -0,23/dy 0,08 und
-0,17/0,05 (in ±4 Bildern kein Bild mit einem Huf in beiden Toleranzen); Steilsprung 0,85 m bei 6,2
m/s, 20°: +0,27/0,04; Steilsprung 0,7 m bei 6,5 m/s, 20°: +0,17/0,02; Steilsprung 0,7 m bei 8 m/s,
0°, Absprung am nahen Zonenrand (nicht letzter Punkt): -0,34/0,17. Gerade Anritte mit 6,2 bis 6,5
m/s und nahem Absprung verfehlen die Toleranz knapp (Steilsprung 0,7 m bei 6,2 m/s am nahen
Zonenrand: dz -0,156; Kreuz 0,45 m bei 6,4 und 6,5 m/s am letzten Punkt: +0,167 und +0,160). Die
echten Berührungen liegen 3-4 Bilder früher (Vorderbein läuft beim Absprung durch die Stange,
älteres Verhalten) und 1-3 Bilder später (die Haltung zieht die Hufe auf die fallende Stange zurück,
das liest sich als kurzes Zurückpeitschen); die ganze Folge dauert rund 67 ms innerhalb eines
Sprungs von 11 Bildern, im Bild davor beträgt der Abstand bis 0,2 m (0,07-0,22 m). Meist streift ein
Huf die Stange 1-12 cm darüber innerhalb von 2-3 Bildern nach dem Fall und es bleibt ein Schlag;
Ausnahme (nicht innerhalb von 1-2 Bildern): Oxer 0,7 bei 8 m/s, 20°, Selbstsprung, wo der nächste
Huf 2 Bilder nach Fallbeginn 15 cm über der Stange liegt. Grund: Bei diesen Geschwindigkeiten lässt
der `maxTrail`-Zweig die Stange fallen, bevor der View die Beine zur Stange bewegen kann; ein
kleineres `maxTrail` (0,2-0,3 m) wurde gemessen und war nicht besser, weil dann der Sweep 0,30-0,70
m die Toleranz verfehlt. Bewusst nicht in diesem Ticket behoben (Risiko: ein Eingriff in die
Fallzeit verschiebt die gemessenen Sweeps), nachverfolgt in SRT-018 (Scope und eigenes
Akzeptanzkriterium dort).

Entscheidung des Nutzers 2026-12-05, sinngemäß: Bei den Stangen ging es darum, dass das Pferd die
Stange überhaupt nicht berührt hatte. Ob die Berührung 2 Bilder davor oder danach liegt, ist egal.
Damit gilt: Maßgeblich ist, dass bei einem Abwurf eine Berührung zu sehen ist; die Toleranz im Bild des
Falls (0,15 m entlang, 0,1 m Höhe) ist ein Prüfmaß für die Tests, kein Ziel für jeden Anritt.
SRT-016 weist sie für die automatisch geprüften Anritte nach (AK 2 nennt sie einzeln). Außerhalb
davon, vor allem im vollen Galopp (7 bis 8 m/s) mit nahem Absprung und bei schrägem Anreiten mit
Absprung am letzten Punkt, liegt die Berührung bis zu 4 Bilder (67 ms bei 60 fps) vor oder nach
dem Fall; die Hufe des Paars sind im Bild des Falls dann bis etwa 0,45 m entlang und 0,26 m in der
Höhe von der Stange entfernt. Das ist akzeptiert. Offen bleibt ein gemessener Fall ganz ohne
Berührung (Oxer 0,7 bei 8 m/s, 20°, Selbstsprung: nächster Huf 15 cm über der Stange); ihn
verfolgt SRT-018, AK 5. Keine weitere Code-Änderung dafür in SRT-016.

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
  Landungsdurchdringung, `knockClearance` verlegt einige Berührungen nur früher in den Flug (53
  statt 34 von 120 bei Landung − 4 Bilder oder früher). In 9 von 423 gemessenen Abwürfen kommt ein
  Durchdringen dazu, das der saubere Sprung vom selben Absprung nicht hat (meist letzter
  Absprungpunkt, z. B. Steilsprung 0,85 m bei 6,2 m/s Selbstsprung: RF-Huf durch die Ebene der
  Stange 6 Bilder vor der Berührung). Beim Oxer mit Berührung der hinteren Stange streifen die
  Vorderhufe die stehende vordere Stange 0,00-0,10 m über der Oberkante.
- Oxer, Hinterkontakt auf der VORDEREN Stange (Absprung zwischen Zonenmitte und fernem Rand mit
  Risiko > 0 durch Winkel oder Tempo, 50-%-Stangenwahl trifft die vordere): die gehaltenen
  Hinterhufe werden über 0,2 s gelöst und erreichen die stehende hintere Stange 0,7 m weiter bei
  etwa Stangenhöhe. Sweep 5,8-8 m/s, 0-25°, je 6 Absprünge: in 13 von 30 Abwürfen steckt ein
  Hinterfessel 1,1-4,9 cm für 1 Bild in der stehenden hinteren Stange bei der Landung (schlimmster
  Fall -0,049 m, Oxer 0,7/0,7 bei 8 m/s, 0°, Absprung 0,64 m, Absprung + 32 Bilder); der saubere
  Sprung vom selben Absprung tut das nur einmal (0,039 m). Neu mit SRT-016 (auf `work/srt-017`
  gab es keine Haltung und einen höheren Flug), betrifft also die Aussage „In 9 von 423 …" oben
  zusätzlich. Abgedeckt in [SRT-018](SRT-018-web-abwurf-beine-stange.md), AK 4; Test:
  `knock.test.js` › oxer, hind contact on the front rail (Hufe am Pol).
- Schnelle Hinterkontakt-Abwürfe (7-8 m/s oder 20°, Absprung zwischen Zonenmitte und fernem Rand):
  die 0,2 s Lösung der Hinterhufe überlappt die Landung, die Hufe schwingen zurück, vor und wieder
  zurück. In 9 von 97 Fällen ist der Hufschritt relativ zum Pferd über 0,2 m/Bild und mehr als
  1,15-mal der des sauberen Sprungs (Oxer 0,7 bei 8 m/s: 0,49 gegenüber 0,32 m/Bild; Steilsprung 0,7
  bei 7,5 m/s, 20°: 0,39 gegenüber 0,25); bei 8 m/s bewegt die saubere Landung die Hinterhufe schon
  mit 0,38-0,42 m/Bild. Versuch, die Lösung kürzer zu machen, wenn bis zur Landung wenig Zeit bleibt
  (Lösung endet vor J = 2, mindestens 0,1 s): in einem Sweep von 36 Fällen stieg die Zahl der
  Ausreißer von 8 auf 15 (die schnelle Lösung peitscht), deshalb verworfen. Wache:
  `continuity.test.js` › fast hind contact stays below the measured worst hoof step (≤ 0,5 m/Bild).
  Verfolgt in [SRT-018](SRT-018-web-abwurf-beine-stange.md), AK 4.
- Lösen der Vorderhufe nach einer Vorderberührung: Die Vorderhufe bewegen sich relativ zum Pferd
  bis 0,55 m je Bild im Absprung und 0,46 m im Lösen, der saubere Sprung vom selben Absprung
  0,16-0,17 m (Steilsprung 0,7 m bei 5,8 m/s, Selbstsprung am letzten Punkt); Kreuz 0,45 m im Trab
  (Selbstsprung, Berührung bei 0,26-0,30) 0,45 m gegenüber 0,15 m. Die Filmstreifen zeigen kein
  Einzelbild-Springen; die Vorderbeine paddeln nach dem Fall rund 12 Bilder. Wache:
  `continuity.test.js` › the fore hooves leave the pole no faster than measured (je Fall höchstens
  10 % über dem gemessenen Wert, 0,298-0,518 m/Bild). Folgeticket
  [SRT-018](SRT-018-web-abwurf-beine-stange.md), AK 6.
## Ziel
Ein Abwurf ist für das Kind nachvollziehbar (es sieht die Berührung) und kommt bei ordentlichem
Anreiten deutlich seltener vor.

## Scope
- In: Regel 18 (neuer Höchstwert), Regel 23 (sichtbare Berührung, Fall im Kontaktmoment), für
  Kreuz, Steilsprung, Oxer und Kombinationen, im freien Modus, Vorstart und Parcours.
- Out: neue Hilfslinien zur Absprungzone; „Stange wackelt, bleibt oben" als Zwischenstufe; neue
  Geräusche; Änderung der Fehlerpunkte, Sterne oder Wiederaufbau-Regeln.
- Out (Entscheidung des Nutzers 2026-12-05): Bildgenaue Berührung außerhalb der in AK 2 genannten,
  geprüften Anritte (voller Galopp, schnelle gerade Anritte mit nahem Absprung, schräge Anritte mit
  nahem Absprung). Dort darf die Berührung wenige Bilder vor oder nach dem Fall liegen. Den einen
  gemessenen Fall ohne Berührung verfolgt [SRT-018](SRT-018-web-abwurf-beine-stange.md), AK 5.

## Design (SSoT)
Kein neues UI. Nur Bewegung des Pferdes und Zeitpunkt des Stangenfalls ändern sich.

## Akzeptanzkriterien
- [x] Bei einem Abwurf ist der höchste Punkt des Sprungs deutlich niedriger als bei einem sauberen
  Sprung über dasselbe Hindernis, aber über der Stange, so dass die Beine die Stange erreichen
  können (Regel 23). (Nachweis: src/domain/sim/riding-sim.test.js › Visible rail contact on a knockdown › knocked jump peaks only slightly above the rail, clean jump keeps the full clearance; src/domain/sim/jump.test.js › Contact group of a knockdown › a knocked jump flies lower than a clean one but above the pole; src/adapters/view3d/horse/poses.test.js › knocked jump poses › at the contact the hooves are at the pole top and at the contact offset)
- [x] In den geprüften Anritten beginnt die Stange erst zu fallen, wenn die Hufe des berührenden
  Beinpaars an der Stange sind: Im Bild des Falls liegt jeder Huf des Paars höchstens 0,15 m
  entlang und 0,1 m in der Höhe neben der Stange, gemessen am gerenderten Modell entlang der
  Körperachse des Pferdes und auf die Sprungrichtung umgerechnet. Der seitliche Abstand der beiden
  Hufe zählt dabei nicht mit: Bei schrägem Anreiten liegt ein Huf deshalb bis etwa 0,075 m weiter
  von der Stange (bei 28° insgesamt bis 0,173 m). Fällt die Stange
  durch die Hinterbeine, fällt sie später als bei einer Berührung mit den Vorderbeinen (Regel 23).
  Geprüfte Anritte: (a) gerade, Absprung 0,30 bis 0,70 m vor der Stange, bei 60 und 30 Bildern je
  Sekunde, für Steilsprung 0,7 m und Oxer 0,7/0,7 bei 5,8 m/s und für das Kreuz 0,45 m bei 3,0 und
  5,5 m/s; (b) dieselben vier Fälle gerade mit Absprung hinter der Zone bis zur Reichweite; (c)
  schräg mit 20° und 28°, Absprung in der Mitte zwischen nahem Zonenrand und Zonenmitte, in der
  Zonenmitte und hinter dem fernen Zonenrand, für Steilsprung 0,7 m und Oxer 0,7/0,7 bei 5,8 m/s
  und Steilsprung 0,85 m bei 6,2 m/s; (d) Oxer 0,7/0,7 mit Berührung der vorderen Stange durch die
  Hinterbeine, Absprung zwischen Zonenmitte und fernem Zonenrand, bei 5,8 m/s (20°), 7,5 m/s und
  8 m/s. Bei allen anderen Anritten darf die
  Berührung wenige Bilder vor oder nach dem Fall liegen (Entscheidung des Nutzers, Scope, Out). (Nachweis: src/adapters/view3d/horse/knock.test.js › knocked jump: the hooves are at the pole at the frame it falls (take-off sweep) für (a), › knocked jump: the touching hooves are at the pole, take-offs beyond the zone für (b), › knocked jump on an angled approach: the hoof offsets count along the jump für (c), › knocked jump: oxer, hind contact on the front rail für (d); src/domain/sim/riding-sim.test.js › Visible rail contact on a knockdown › front legs: the pole falls when the fore hooves reach it und › hind legs: the pole falls when the hind hooves reach it und › the pole falls at the announced contact share und › front and hind contact fall at different moments of the same jump geometry und › very close take-off: the pole falls after the legs had time; src/domain/sim/jump.test.js › Contact moment of a knockdown › contactMoment: an angled approach counts the hoof offsets along the jump by cos(angle))
- [x] Beim Oxer gilt das für die gewählte Stange (vordere oder hintere) (Regel 23). (Nachweis: src/domain/sim/riding-sim.test.js › Visible rail contact on a knockdown › oxer: the contact applies to the chosen rail (near: first, far: second), Hufe an der Stange mit Toleranz eines Schritts)
- [x] Ein sauberer Sprung ist in Flughöhe, Ablauf und Ergebnis unverändert (Regeln 18, 23). (Nachweis: src/domain/sim/riding-sim.test.js › Visible rail contact on a knockdown › a clean jump carries no contact flag and no contact data und › knocked jump peaks only slightly above the rail, clean jump keeps the full clearance (Scheitel sauber `clearance`, Abwurf `knockClearance`))
- [x] Im Galopp mit Tempo im Zielbereich, bis 0,3 m neben der Absprungzone und bis 15° schräg
  beträgt das Abwurfrisiko bei Kreuzen und Steilsprüngen bis 0,7 m höchstens 8 % (Regel 18). (Nachweis: src/domain/sim/jump.test.js › Knockdown risk › decent approach (speed in range, <= 0.3 m off the zone, <= 15 deg): <= 8 % at cross/vertical <= 0.7 m)
- [x] Innerhalb der Absprungzone und Toleranzen bleibt das Risiko 0; mit größerer Abweichung steigt
  es weiter an; selbst springen bleibt riskanter als mit Space (Regeln 18, 20). (Nachweis: src/domain/sim/jump.test.js › Knockdown risk › safe core: exactly 0 across the whole zone, target range and angle tolerance; rises monotonically with ...; self jump stays riskier than the same takeoff with Space)
- [x] Fehlerpunkte, Meldung „Stange gefallen!" und Wiederaufbau verhalten sich wie bisher
  (Regeln 23, 26, 29, 31, 32, 41). (Nachweis: src/domain/sim/riding-sim.test.js › Knockdown and poles (rule 23) › knockdown: railDown when crossing, rails updated, landed knocked (Events, Rebuild unveraendert; Wertung nicht angefasst))
- [x] Übergang in die Streif-Bewegung und zurück ist geschmeidig, ohne Ruckeln (Regel 24);
  dokumentierte Ausnahmen: schnelle Hinterkontakt-Abwürfe (7-8 m/s, auch schräg bis 20°) und das
  Lösen der Vorderhufe nach einer
  Berührung, beide durch Tests „nicht schlechter als gemessen“ bewacht und in SRT-018 nachverfolgt
  (siehe Bekannte Einschränkungen). (Nachweis: src/adapters/view3d/horse/continuity.test.js › knocked jumps: no pop in the take-off, the contact, the release or the landing (13 abgeworfene Sprünge aus der echten Sim am echten Pferd: Körper ≤ 0,15 rad, Reiter ≤ 0,15 rad, Beingelenk ≤ 0,35 rad je Bild, Beschleunigung ≤ 0,3); src/adapters/view3d/horse/poses.test.js › envelope / release / time state; src/adapters/view3d/horse/continuity.test.js › the hind hooves come back from the pole without a whip (Hinterhuf ≤ 0,2 m je Bild relativ zum Pferd nach dem Fall; der saubere Sprung liegt bis etwa 0,18 m))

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

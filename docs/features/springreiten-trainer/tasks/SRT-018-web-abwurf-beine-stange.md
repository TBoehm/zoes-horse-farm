---
id: SRT-018
title: Beine durchdringen stehende Stangen – Landung, nahe Absprünge, Schwanz
status: in-progress
platform: web
feature: docs/features/springreiten-trainer/concept.md
priority: p2
depends_on: [SRT-016, SRT-017]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regel später.

Folgeticket zu den bekannten Einschränkungen von [SRT-016](SRT-016-web-abwurf-sichtbar.md). Es ist
älteres Verhalten (auf `work/srt-017` und auf SRT-016 gleich), der Abwurf (Regel 23) macht es nur
sichtbarer. Regel 23 verlangt, dass ein sauberer Sprung unverändert bleibt; dieses Ticket ändert
bewusst die Beinhaltung des sauberen Sprungs, damit die Beine nicht mehr durch stehende Stangen
laufen.

Messung am gerenderten Modell (Abstand jedes Vertex des Skinned Mesh zu den Stangenzylindern aus
`polesOf`, saubere Sprünge mit Risiko 0):
- Steilsprung 0,7 m bei 5,8 m/s: Hinterbeine rund 4 cm in der obersten Stange bei der Landung in
  8 von 9 Läufen (Absprung 0,7-1,3 m, fast die halbe Zone); weiter außen meist die Schwanzspitze
  (`tail5`).
- Kreuz 0,45 m im Trab: in 20 von 21 Läufen über die ganze Zone (0,65-1,9 m) laufen die Hinterbeine
  um die Landung durch die Kreuzstangen. Das ist der Standardsprung für Anfänger. Im Galopp 7 von 9.
- Oxer 0,7/0,7: die hintere Stange wird in 112 von 120 sauberen Läufen durchdrungen (Hinterbeine
  oder Schwanz).
- Nahe Absprünge (0,3-0,7 m, Kante der Zone bei etwa 0,7 m): das vordere Bein (Knie oder
  Röhrbein) läuft im Absprung-Bild durch die Stange; bei Vorderkontakt-Abwürfen etwa 7 Bilder vor
  der Berührung, die sie fallen lässt. Beispiel an der Zonenkante: Steilsprung 0,7 m bei 5,8 m/s,
  Absprung 0,66 m, linkes Vorder-Röhrbein 4,7 cm in der obersten Stange.
- Beim Abwurf: Oxer mit Vorderkontakt, die stehende hintere Stange wird in 118 von 120 Läufen
  durchdrungen (Landungsdurchdringung, nicht nur `knockClearance`); bei Berührung der hinteren
  Stange streifen die Vorderhufe die stehende vordere 0,00-0,10 m über der Oberkante. 100 von 423
  gemessenen sauberen Sprüngen (24 %) setzen einen Huf mehr als 6 cm unter der Oberkante durch eine
  stehende Stange; in 9 von 423 Abwürfen kommt ein Durchdringen dazu, das der saubere Sprung vom
  selben Absprung nicht hat (meist letzter Absprungpunkt, z. B. Steilsprung 0,85 m bei 6,2 m/s
  Selbstsprung: RF-Huf durch die Stangenebene, 6 Bilder vor der Berührung).
- Oxer, Hinterkontakt auf der vorderen Stange (Absprung zwischen Zonenmitte und fernem Rand, Risiko
  > 0, 50-%-Wahl trifft die vordere): die gehaltenen Hinterhufe erreichen die stehende hintere
  Stange 0,7 m weiter bei Stangenhöhe. Sweep 5,8-8 m/s, 0-25°, je 6 Absprünge: in 13 von 30
  Abwürfen steckt ein Hinterfessel 1,1-4,9 cm für 1 Bild in der Stange (schlimmster Fall
  -0,049 m: Oxer 0,7/0,7 bei 8 m/s, 0°, Absprung 0,64 m, Absprung + 32 Bilder). Der saubere Sprung
  vom selben Absprung nur einmal (0,039 m).
- Schnelle Hinterkontakt-Abwürfe (7-8 m/s oder 20°): die 0,2 s Lösung der Hinterhufe überlappt die
  Landung (zurück, vor, zurück), in 9 von 97 Fällen über 0,2 m/Bild und mehr als das 1,15-fache des
  sauberen Sprungs (Oxer 0,7 bei 8 m/s: 0,49 gegenüber 0,32). Eine kürzere Lösung bei wenig Restzeit
  wurde probiert und verschlechterte den Sweep (8 → 15 von 36), deshalb offen.
- Vollgalopp (7-8 m/s, Absprung vom nahen Zonenrand bis zum letzten Absprungpunkt, späte
  Leertaste) und schräges Anreiten (20-28°, Absprung am letzten Punkt, ab etwa 5,8 m/s): die Stange
  fällt (`maxTrail`-Zweig von `contactMoment`), bevor die Hufe sie erreichen; die Hufe des
  berührenden Paars sind am Fall-Frame bis etwa 0,45 m entlang und 0,26 m in der Höhe entfernt
  (Steilsprung 0,7 m bei 8 m/s, 10°, Selbstsprung: -0,42/0,26; 0°, naher Zonenrand: -0,34/0,17;
  Steilsprung 0,7 m bei 5,8 m/s, 28°: -0,23/0,08; Steilsprung 0,85 m bei 6,2 m/s, 20°: +0,27/0,04).
  Im Sweep (nur der lockerere Maßstab „ein Huf irgendeines Beins“) 19 von 634 Abwürfen ohne Huf in
  der Toleranz, 7,3 % bei 7 m/s, 10,8 % bei 8 m/s, Zahlen in SRT-016. Ein Huf liegt meist 1-4
  Bilder (17-67 ms bei 60 fps) vor oder nach dem Fall innerhalb der Toleranz; Ausnahme Oxer 0,7 bei
  8 m/s, 20°, Selbstsprung (nächster Huf 15 cm über der Stange, 2 Bilder nach Fallbeginn).
  Gerade Anritte mit 6,2 bis 6,5 m/s und nahem Absprung verfehlen die Toleranz knapp (Steilsprung
  0,7 m bei 6,2 m/s am nahen Zonenrand: dz -0,156; Kreuz 0,45 m bei 6,4 und 6,5 m/s am letzten
  Punkt: +0,167 und +0,160).
- Lösen der Vorderhufe nach einer Vorderberührung: die Vorderhufe bewegen sich relativ zum Pferd
  bis 0,55 m je Bild im Absprung und 0,46 m im Lösen, der saubere Sprung vom selben Absprung
  0,16-0,17 m (Steilsprung 0,7 m bei 5,8 m/s, Selbstsprung am letzten Punkt); Kreuz 0,45 m im
  Trab 0,45 m gegenüber 0,15 m (Berührung bei 0,26-0,30). Die Filmstreifen zeigen kein
  Einzelbild-Springen; die Vorderbeine paddeln nach dem Fall rund 12 Bilder. Wache:
  `continuity.test.js` › the fore hooves leave the pole no faster than measured.

Mögliche Abhilfe (zu prüfen): Wenn die Vorderbeine die Stange nicht rechtzeitig erreichen
(`maxTrail`-Zweig), die Hinterbeine die Berührung übernehmen lassen (sie kommen bei 8 m/s rund
0,15 s nach dem Absprung an) oder die Stange auf das nächste Bild warten lassen, in dem ein
berührender Huf innerhalb der Toleranz liegt. Weitere Möglichkeit: Der Abwurf steht schon beim
Absprung fest; der View könnte den sichtbaren Fall deshalb an die gerenderte Berührung knüpfen
(erstes Bild, in dem ein berührender Huf in der Toleranz liegt, mit einer Höchstwartezeit).
Außerdem: Mindest-Landeabstand (`landMin` 1,2 m) über den Hinterhuf-Versatz (rund 1,3 m) plus
Rand heben, oder eine Hinterbein-Anzieh-Pose in der Landung; Vorderbeine im letzten Galoppsprung
vor nahem Absprung hinter der Zaunebene halten; Schwanz in der Landung heben; Vorderhufe über der
stehenden vorderen Stange halten, wenn die hintere fällt.

## Ziel
Kein Bein und kein Schwanz läuft sichtbar durch eine stehende Stange; ein Abwurf wirkt als
Berührung, nicht als Durchdringen.

## Scope
- In: Beinhaltung im Absprung und in der Landung sauberer und abgeworfener Sprünge, Schwanz in der
  Landung, Landeabstand (`tuning.js`), für Kreuz, Steilsprung, Oxer und Kombinationen;
  sichtbare Berührung bei jedem Abwurf, auch bei den Anritten, die SRT-016 nicht prüft (voller
  Galopp 7 bis 8 m/s, schräge Anritte mit nahem Absprung, späte Leertaste); bildgenau muss sie
  nicht sein (Entscheidung des Nutzers 2026-12-05); Lösen der Vorderhufe nach einer Berührung.
  Gilt für Pferd und Pony (Pony seit STA-009: gleiche Sprung-Schlüssel, gleiche Landeposition aus
  der Simulation, Unterbeine bei nahem Absprung bis 4,7 cm in der Stange; `jump-clearance.test.js`
  ließ dafür vorläufig 5 cm zu, jetzt 1 cm).
- Out: Risiko-Regeln (Regel 18), Fehlerpunkte, Sterne, Wiederaufbau.

## Design (SSoT)
Kein neues UI. Nur Bewegung des Pferdes (und gegebenenfalls der Mindest-Landeabstand) ändern sich.

## Akzeptanzkriterien
- [x] Bei sauberem Sprung (Risiko 0) durchdringt kein Vertex von Beinen und Schwanz die stehenden
  Stangenzylinder um mehr als 1 cm, für Steilsprung 0,7 m, Kreuz 0,45 m (Trab und Galopp) und
  Oxer 0,7/0,7, über die ganze Absprungzone (Messung am gerenderten Modell wie oben) (Regel 23).
  Nachweis: `view3d/horse/pole-clearance.test.js` (Pferd und Pony, Steilsprung 0,7 m bei 5,8 und 7,5 m/s, 0,85 m bei 6,2 m/s, Kreuz im Trab und Galopp, Oxer bei 5,8 und 7,5 m/s; Absprung 0,30-0,70 m vor der Stange in 0,05-m-Schritten, Zonenkante, ein Viertel bis zum fernen Rand der Zone), `clearance.test.js` (reine Geometrie), `domain/sim/jump.test.js` und `riding-sim.test.js` (Stangenliste, Landung), `courses.test.js` (Landung passt zu den verwandten Abständen). Messwerte: Anhang in `docs/specs/springreiten-trainer/architecture.md`.
- [x] Für das Pony gilt dasselbe: `jump-clearance.test.js` prüft die Unterbeine des Ponys mit
  derselben Grenze wie AK 1 statt der vorläufigen 5 cm aus STA-009 (Regel 23).
  Nachweis: `view3d/horse/jump-clearance.test.js` (Grenze 1 cm überall, auch an der Zonenkante), `pole-clearance.test.js` (Pony).
- [x] Bei nahem Absprung (0,3-0,7 m, bis zur Zonenkante) durchdringt das vordere Bein die Stange
  im Absprung nicht, auch beim Kreuz 0,45 m im Trab (Regel 23).
  Nachweis: `pole-clearance.test.js` (Absprung 0,30-0,70 m, Pferd und Pony), `view3d/horse/stride-adjust.test.js` (Schrittanpassung der Vorderhufe), `poses.test.js` (Absprung aus der Nähe: `deepOf`, `applyDeep`, `holdWeight`, `holdBackStep`), `view3d/horse/borderline-roll.test.js` (Würfelzahl nahe am Risiko), `continuity.test.js` (saubere Sprünge aus der Nähe ohne Ruck), `domain/sim/jump.test.js` und `riding-sim.test.js` (`cleanAhead`, `keepClear`).
- [x] Beim Abwurf kommt kein Durchdringen einer stehenden Stange hinzu, das der saubere Sprung vom
  selben Absprung nicht hat; beim Oxer mit Berührung der hinteren Stange laufen die Vorderhufe nicht
  durch die stehende vordere (Regel 23).
  Nachweis: `view3d/horse/knock-clearance.test.js` (Steilsprung 0,7/0,85 m, Kreuz 0,45 m im Trab und Galopp, Oxer 0,7/0,7 bei 5,8, 7,5 und 8 m/s, Pferd und Pony), `riding-sim.test.js` und `jump.test.js` (Landung hinter der stehenden Stange).
- [x] Oxer mit Hinterkontakt auf der vorderen Stange: kein Hinterfessel in der stehenden hinteren
  Stange (auch bei 8 m/s); schnelle Hinterkontakt-Abwürfe (7-8 m/s) schwingen die Hinterhufe nicht
  zurück-vor-zurück (Hufschritt höchstens das 1,15-fache des sauberen Sprungs) (Regeln 23, 24).
  Nachweis: `knock-clearance.test.js` (Oxer, auch bei 8 m/s), `continuity.test.js` › „the hooves leave the pole like the clean jump“ (Hufschritt höchstens das 1,15-fache des sauberen Sprungs vom selben Absprung, Pferd und Pony), `poses.test.js` (Lösen zur Pose am Ende des Lösens).
- [ ] Bei jedem Abwurf ist eine Berührung zu sehen: Ein Huf des berührenden Beinpaars liegt
  spätestens 4 Bilder (bei 60 Bildern je Sekunde) vor oder nach dem Beginn des Falls höchstens
  0,15 m entlang und 0,1 m in der Höhe neben der Stange. Das gilt für jedes Tempo vom Trab
  (3,0 m/s) bis zum vollen Galopp (8 m/s), gerade und schräg bis 28°, Absprung vom letzten
  Absprungpunkt (auch späte Leertaste) bis zur Reichweite, für Kreuz 0,45 m, Steilsprung 0,7 m und
  0,85 m und Oxer 0,7/0,7, auch für den bekannten Fall Oxer 0,7 bei 8 m/s, 20°, Selbstsprung.
  Bildgenau muss die Berührung nicht sein (Entscheidung des Nutzers 2026-12-05) (Regel 23).
  Nachweis: `view3d/horse/touch-visible.test.js` (Raster aus Tempo, Winkel und Absprung, Pferd und Pony; der Fall Oxer 0,7 bei 8 m/s, 20°, Selbstsprung ist benannt). Stand 2026-12-09: bis auf wenige Fälle bei 8 m/s erfüllt, siehe Offene Punkte; die offenen Fälle stehen im Test als „known open“ und kippen auf rot, sobald sie gelöst sind.
- [x] Nach einer Vorderberührung bewegen sich die Vorderhufe je Bild höchstens 1,15-mal so schnell
  (relativ zum Pferd) wie im sauberen Sprung vom selben Absprung (Regel 24).
  Nachweis: `continuity.test.js` › „the hooves leave the pole like the clean jump“ (Vorderkontakt, Pferd und Pony), `poses.test.js` (Lösen).
- [x] Die Hufposition am Fall-Frame (knock.test.js) und die Geschmeidigkeit (continuity.test.js)
  bleiben innerhalb der Grenzen, die die bestehenden Tests setzen, soweit AK 4 und AK 6 sie
  nicht verschärfen; die Wachen „nicht schlechter als gemessen“ werden dann auf die neuen Grenzen
  gesetzt (Regeln 23, 24).
  Nachweis: `knock.test.js` läuft unverändert grün; `continuity.test.js` behält die bisherigen Grenzen und Wachen und bekommt zwei neue Blöcke (saubere Sprünge aus der Nähe, Lösen wie der saubere Sprung). Die Wachen „nicht schlechter als gemessen“ (schneller Hinterkontakt, Vorderhufe nach Vorderkontakt) wurden nur verschärft, keine Grenze wurde gelockert.

## Entscheidungen
- 2026-12-09, Abwurfzahl je Anritt (Entscheidung des Koordinators nach dem Versuch zur Schrittanpassung, siehe Offene Punkte): Die Zufallszahl `u` für den Abwurf wird einmal gezogen, wenn ein Hindernis in den Anritt kommt (`rolls` in `riding-sim.js`), und beim Absprung mit dem Risiko verglichen (Abwurf, wenn `u < risk`). Abwurfwahrscheinlichkeit und Determinismus bleiben gleich (`u` ist gleichverteilt und unabhängig vom Absprung; `riding-sim.test.js` › „keeps the knock probability“, „is deterministic“). Die Regel „im sicheren Kern kein Würfeln“ wird zu „Risiko 0 wirft nie, egal welche Zahl gezogen wurde“ (`riding-sim.test.js` › „safe core: never knocked, whatever the pre-rolled number is“). Grund: Der View muss vor dem Absprung wissen, ob ein Absprung von hier oder etwas näher sauber bliebe (`horse.poles[*].keepClear`, `cleanAhead`), um die Vorderhufe vor der Stange aufzusetzen (Regel 23). Konzept Regel 18 trägt einen Hinweis.
- 2026-12-09, Vorlauf von `keepClear` (`jump.stride.lookahead`) 0,058 s, innerhalb des Fensters, das `borderline-roll.test.js` zulässt (Messung und Maßstab im Anhang SRT-018): ein Zielkonflikt, den `borderline-roll.test.js` bewacht (kürzer: ein Abwurf beginnt von einem zurückgehaltenen Huf, länger: ein sauberer Sprung von einem nicht zurückgehaltenen). Der Wert ist ein schmales Fenster; nach jeder Änderung von `keepOff`, `takeoffRisk` oder der Absprungpose neu messen. `borderline-roll.test.js` prüft beim Fall, dass mindestens ein berührender Huf am Fall-Bild an der Stange liegt (Toleranzen von `knock.test.js`); sauber heißt höchstens 1 cm Durchdringen.
- 2026-12-09, `keepClear` ist kein Vorteil für Spielende: Die Schrittanpassung wirkt nur unterhalb der nahen Kante der Zone (frühestens etwa 3,5 Bilder vor der nahen Kante), wo Drücken ohnehin der beste Zug ist und kein Platz zum Wegkreisen bleibt; der Hinweis verschafft deshalb keinen Vorteil. Beim Selbstsprung (Absprung hinter dem letzten Punkt gedeckelt) zählt das Risiko des Selbstsprungs (`cleanAhead`, `jump.test.js`).
- Koordinator-Entscheid 2026-12-09: AK 6 bleibt für die bekannten Fälle (8 m/s mit Vorderkontakt am letzten Punkt sowie Absprung rund 0,3 m vor der nahen Kante) offen; sie stehen unter Offene Punkte und werden bei Bedarf als eigenes Ticket verfolgt; die Sichtbarkeit beurteilt Zoe am Gerät.
- 2026-12-09, Geltungsbereich: Dieses Ticket ändert nur die Darstellung und die Landung; die Abwurf-Regeln (Regel 18) bleiben, nur die Zufallszahl wird je Anritt gezogen (siehe Entscheidung oben).
- 2026-12-09, Landung beim Abwurf des vorderen Oxer-Balkens: Steht hinter der fallenden Stange noch eine, gilt der Mindest-Landeabstand des sauberen Sprungs (`landingDistance(..., standingBehind)`); die Beine der Berührung müssen dafür nicht eigens über die stehende Stange gehoben werden.

## Offene Punkte
- AK 6, Vollgalopp (8 m/s), Vorderkontakt am letzten Absprungpunkt (und kurz davor), gerade bis 10° und bei 28° (Kreuz): Die Vorderhufe erreichen die Stange innerhalb weniger Bilder, ein Huf schwebt beim Fall noch über der Toleranz von AK 6. Probiert, ohne Erfolg: kleineres `maxTrail` (kippt `knock.test.js`), geringere Eintauchtiefe der Berührung und niedrigere untere Reichweite der Vorderbeine (kippen die Wachen für das Lösen der Vorderhufe in `continuity.test.js`). Möglicher Weg (nicht geprüft): bei dieser Lage das Hinterbeinpaar die Berührung übernehmen lassen (`contactMoment`, `maxTrail`-Zweig), oder den sichtbaren Fall an das erste Bild binden, in dem ein Huf in der Toleranz liegt. Messwerte (Abstände, Fallzahlen) im Anhang SRT-018 von `docs/specs/springreiten-trainer/architecture.md`.
- AK 7, Hinterkontakt des Kreuzes 0,45 m im Trab (3 m/s) vom Absprung an der Reichweite (Pferd bei 20°, Pony bei 0° und 20°): der Hinterhuf bewegt sich je Bild schneller als das 1,15-Fache des sauberen Sprungs (Messwerte im Anhang SRT-018); die absoluten Wachen bleiben weit eingehalten. Der Test `continuity.test.js` führt die Fälle als „known open“ und kippt auf rot, sobald sie gelöst sind.
- Optik (Zoe am Gerät): der Absprung aus der Nähe lehnt das Pferd zusätzlich um bis zu `TAKEOFF_CLEAR.deep.pitch` (0,5 rad) nach hinten, die Vorderhufe bleiben unter dem Unterarm; die gesamte Rückneigung samt Körperneigung der Absprungpose steht im Anhang SRT-018. Die Werte sind Geschmackswerte.
- Das Lösen der Berührung geht jetzt in einem Zug zur Pose am Ende des Lösens; die Hufe bleiben in dieser Zeit nicht an der Stange, sondern am Körper (Optik am Gerät prüfen).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 23, 24
- Vorgänger: [SRT-016](SRT-016-web-abwurf-sichtbar.md), [SRT-017](SRT-017-web-pferde-anatomie.md)

## Definition of Ready
- [x] Ziel klar, nutzersichtbares Ergebnis benannt
- [x] Fachlichkeit geplant; UI designt oder "kein UI"
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [x] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand (Regel 23 am 2026-12-09 angepasst: ein sauberer Sprung darf nicht sichtbar durch stehende Stangen laufen; Entscheidung des Product Owners, Konflikt kein Blocker; Status war ready-for-dev, jetzt in-progress)
- [x] Akzeptanzkriterien einzeln prüfbar
- [x] Abhängigkeiten benannt, passend zu depends_on
- [x] Aufwand geschätzt

## Definition of Done
- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

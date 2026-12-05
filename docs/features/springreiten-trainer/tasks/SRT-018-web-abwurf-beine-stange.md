---
id: SRT-018
title: Beine durchdringen stehende Stangen – Landung, nahe Absprünge, Schwanz
status: draft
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
bewusst die Beinhaltung des sauberen Sprungs, damit die Beine nicht mehr durch stehende Stangen laufen.

Messung am gerenderten Modell (Abstand jedes Vertex des Skinned Mesh zu den Stangenzylindern aus
`polesOf`, saubere Sprünge mit Risiko 0):
- Steilsprung 0,7 m bei 5,8 m/s: Hinterbeine rund 4 cm in der obersten Stange bei der Landung in
  8 von 9 Läufen (Absprung 0,7-1,3 m, fast die halbe Zone); weiter außen meist die Schwanzspitze
  (`tail5`).
- Kreuz 0,45 m im Trab: in 20 von 21 Läufen über die ganze Zone (0,65-1,9 m) laufen die Hinterbeine
  um die Landung durch die Kreuzstangen. Das ist der Standardsprung für Anfänger. Im Galopp 7 von 9.
- Oxer 0,7/0,7: die hintere Stange wird in 112 von 120 sauberen Läufen durchdrungen (Hinterbeine
  oder Schwanz).
- Sehr naher Absprung (0,3-0,55 m): das vordere Bein (Knie oder Röhrbein) läuft im Absprung-Bild
  durch die Stange; bei Vorderkontakt-Abwürfen etwa 7 Bilder vor der Berührung, die sie fallen lässt.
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
- Vollgalopp-Selbstsprung (7-8 m/s) und späte Leertaste: die Stange fällt (`maxTrail`-Zweig von
  `contactMoment`), bevor die Hufe sie erreichen; Hufe am Fall-Frame bis 0,24 m von der Stange
  entfernt, 19 von 634 Abwürfen, Zahlen in SRT-016.

Mögliche Abhilfe (zu prüfen): Mindest-Landeabstand (`landMin` 1,2 m) über den Hinterhuf-Versatz
(rund 1,3 m) plus Rand heben, oder eine Hinterbein-Anzieh-Pose in der Landung; Vorderbeine im
letzten Galoppsprung vor nahem Absprung hinter der Zaunebene halten; Schwanz in der Landung heben;
Vorderhufe über der stehenden vorderen Stange halten, wenn die hintere fällt.

## Ziel
Kein Bein und kein Schwanz läuft sichtbar durch eine stehende Stange; ein Abwurf wirkt als
Berührung, nicht als Durchdringen.

## Scope
- In: Beinhaltung im Absprung und in der Landung sauberer und abgeworfener Sprünge, Schwanz in der
  Landung, Landeabstand (`tuning.js`), für Kreuz, Steilsprung, Oxer und Kombinationen.
- Out: Risiko-Regeln (Regel 18), Zeitpunkt des Falls und Hufposition am Fall-Frame (SRT-016),
  Fehlerpunkte, Sterne, Wiederaufbau.

## Design (SSoT)
Kein neues UI. Nur Bewegung des Pferdes (und gegebenenfalls der Mindest-Landeabstand) ändern sich.

## Akzeptanzkriterien
- [ ] Bei sauberem Sprung (Risiko 0) durchdringt kein Vertex von Beinen und Schwanz die stehenden
  Stangenzylinder um mehr als 1 cm, für Steilsprung 0,7 m, Kreuz 0,45 m (Trab und Galopp) und
  Oxer 0,7/0,7, über die ganze Absprungzone (Messung am gerenderten Modell wie oben) (Regel 23).
- [ ] Bei sehr nahem Absprung (0,3-0,55 m) durchdringt das vordere Bein die Stange im Absprung nicht (Regel 23).
- [ ] Beim Abwurf kommt kein Durchdringen einer stehenden Stange hinzu, das der saubere Sprung vom
  selben Absprung nicht hat; beim Oxer mit Berührung der hinteren Stange laufen die Vorderhufe nicht
  durch die stehende vordere (Regel 23).
- [ ] Oxer mit Hinterkontakt auf der vorderen Stange: kein Hinterfessel in der stehenden hinteren
  Stange (auch bei 8 m/s); schnelle Hinterkontakt-Abwürfe (7-8 m/s) schwingen die Hinterhufe nicht
  zurück-vor-zurück (Hufschritt höchstens das 1,15-fache des sauberen Sprungs) (Regeln 23, 24).
- [ ] Die Hufposition am Fall-Frame (SRT-016, knock.test.js) und die Geschmeidigkeit (continuity.test.js)
  bleiben innerhalb der bestehenden Grenzen (Regeln 23, 24).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 23, 24
- Vorgänger: [SRT-016](SRT-016-web-abwurf-sichtbar.md), [SRT-017](SRT-017-web-pferde-anatomie.md)

## Definition of Ready
- [x] Ziel klar, nutzersichtbares Ergebnis benannt
- [x] Fachlichkeit geplant; UI designt oder "kein UI"
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [ ] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand (offen: Regel 23 sagt „Bei einem sauberen Sprung bleibt alles wie bisher“; dieses Ticket ändert die Beinhaltung des sauberen Sprungs bewusst. Regel 23 per plan-feature-Ablauf anpassen: ein sauberer Sprung darf nicht sichtbar durch stehende Stangen laufen; danach Review und Status ready-for-dev)
- [x] Akzeptanzkriterien einzeln prüfbar
- [x] Abhängigkeiten benannt, passend zu depends_on
- [x] Aufwand geschätzt

## Definition of Done
- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

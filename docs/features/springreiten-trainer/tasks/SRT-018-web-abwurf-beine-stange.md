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
  lässt dafür vorläufig 5 cm zu).
- Out: Risiko-Regeln (Regel 18), Fehlerpunkte, Sterne, Wiederaufbau.

## Design (SSoT)
Kein neues UI. Nur Bewegung des Pferdes (und gegebenenfalls der Mindest-Landeabstand) ändern sich.

## Akzeptanzkriterien
- [ ] Bei sauberem Sprung (Risiko 0) durchdringt kein Vertex von Beinen und Schwanz die stehenden
  Stangenzylinder um mehr als 1 cm, für Steilsprung 0,7 m, Kreuz 0,45 m (Trab und Galopp) und
  Oxer 0,7/0,7, über die ganze Absprungzone (Messung am gerenderten Modell wie oben) (Regel 23).
  Nachweis: `view3d/horse/pole-clearance.test.js` (Pferd, Messung am gerenderten Modell), `clearance.test.js` (reine Geometrie), `domain/sim/jump.test.js` und `riding-sim.test.js` (Stangenliste). Stand 2026-12-09: Hinterbeine und Schwanz in der ganzen Zone sowie die Vorderbeine ab dem nahen Zonenteil erfüllt; offen: Kreuz 0,45 m im Trab und einzelne Vorderbein-Fälle genau an der nahen Zonenkante (siehe Offene Punkte). Messwerte: Anhang in `docs/specs/springreiten-trainer/architecture.md`.
- [ ] Für das Pony gilt dasselbe: `jump-clearance.test.js` prüft die Unterbeine des Ponys mit
  derselben Grenze wie AK 1 statt der vorläufigen 5 cm aus STA-009 (Regel 23).
  Nachweis: `view3d/horse/jump-clearance.test.js` (Grenze 1 cm außer an der nahen Zonenkante, dort 5 cm). Stand: teilweise, gleiche Restpunkte wie AK 1.
- [ ] Bei nahem Absprung (0,3-0,7 m, bis zur Zonenkante) durchdringt das vordere Bein die Stange
  im Absprung nicht, auch beim Kreuz 0,45 m im Trab (Regel 23).
  Nachweis (geplant): `pole-clearance.test.js`. Stand 2026-12-09: nicht erfüllt, siehe Offene Punkte (Schrittanpassung versucht, kippt `knock.test.js`).
- [ ] Beim Abwurf kommt kein Durchdringen einer stehenden Stange hinzu, das der saubere Sprung vom
  selben Absprung nicht hat; beim Oxer mit Berührung der hinteren Stange laufen die Vorderhufe nicht
  durch die stehende vordere (Regel 23).
  Nachweis: `view3d/horse/knock-clearance.test.js` (Steilsprung 0,7/0,85 m, Kreuz 0,45 m im Trab und Galopp, Pferd und Pony). Stand 2026-12-09: für Steilsprung und Kreuz erfüllt; Oxer offen (siehe Offene Punkte).
- [ ] Oxer mit Hinterkontakt auf der vorderen Stange: kein Hinterfessel in der stehenden hinteren
  Stange (auch bei 8 m/s); schnelle Hinterkontakt-Abwürfe (7-8 m/s) schwingen die Hinterhufe nicht
  zurück-vor-zurück (Hufschritt höchstens das 1,15-fache des sauberen Sprungs) (Regeln 23, 24).
  Stand: nicht bearbeitet.
- [ ] Bei jedem Abwurf ist eine Berührung zu sehen: Ein Huf des berührenden Beinpaars liegt
  spätestens 4 Bilder (bei 60 Bildern je Sekunde) vor oder nach dem Beginn des Falls höchstens
  0,15 m entlang und 0,1 m in der Höhe neben der Stange. Das gilt für jedes Tempo vom Trab
  (3,0 m/s) bis zum vollen Galopp (8 m/s), gerade und schräg bis 28°, Absprung vom letzten
  Absprungpunkt (auch späte Leertaste) bis zur Reichweite, für Kreuz 0,45 m, Steilsprung 0,7 m und
  0,85 m und Oxer 0,7/0,7, auch für den bekannten Fall Oxer 0,7 bei 8 m/s, 20°, Selbstsprung.
  Bildgenau muss die Berührung nicht sein (Entscheidung des Nutzers 2026-12-05) (Regel 23).
  Stand: nicht bearbeitet.
- [ ] Nach einer Vorderberührung bewegen sich die Vorderhufe je Bild höchstens 1,15-mal so schnell
  (relativ zum Pferd) wie im sauberen Sprung vom selben Absprung (Regel 24).
  Stand: nicht bearbeitet.
- [ ] Die Hufposition am Fall-Frame (knock.test.js) und die Geschmeidigkeit (continuity.test.js)
  bleiben innerhalb der Grenzen, die die bestehenden Tests setzen, soweit AK 4 und AK 6 sie
  nicht verschärfen; die Wachen „nicht schlechter als gemessen“ werden dann auf die neuen Grenzen
  gesetzt (Regeln 23, 24).
  Nachweis: `knock.test.js` und `continuity.test.js` laufen unverändert grün (keine Grenze verschoben).

## Offene Punkte
- 2026-12-09, Abbruch an AK 1/3: Die Vorderbeine werden nur in einem sauberen Sprung ab dem Absprung über die Stangen gehoben (Hinterbeine und Schwanz immer frei); hob man sie schon im Anritt, träfen Abwürfe bei nahem Absprung die Stange nicht mehr rechtzeitig (`knock.test.js`, AK 7). Ein Vorderhuf, den der Gang beim Absprung an der nahen Zonenkante (Kreuz 0,45 m im Trab ab etwa 0,62 m, Steilsprung/Oxer bei hohem Tempo) schon unter der Stange aufgesetzt hat, muss im Absprung durch die Stange nach oben. Das lässt sich in der Beinhaltung nicht lösen; es braucht eine Änderung des Gangs vor dem Absprung (Aufsetzpunkte der Vorderhufe in einem Fenster um die Stange meiden, `legs.js`/`gaits.js`) oder des Absprungabstands. Ein Versuch mit Vorlauf, Fenstergröße und Anheben der Absprungposen änderte daran nichts.
- 2026-12-09, Schrittanpassung (Auftrag des Koordinators): Recherche und Versuch stehen im Anhang SRT-018 von `docs/specs/springreiten-trainer/architecture.md`. Ergebnis: Die Verkürzung des letzten Schritts der Vorderbeine macht Kreuz 0,45 m (Trab und Galopp) und Steilsprung 0,7 m an der Zonenkante frei, kippt aber `knock.test.js` (Absprung 0,30 m) und `continuity.test.js` (Lösen der Vorderhufe, Oxer 5,8 m/s, letzter Punkt), weil beim Absprung nicht bekannt ist, ob der Sprung abgeworfen wird, und die Gelenke dann an der Geschwindigkeitsgrenze laufen. Deshalb nicht übernommen. Vorschlag: den Abwurf einmal beim Beginn der Annäherung würfeln (ändert die Regel „im sicheren Kern kein Würfeln“) und den Schritt nur bei sauberem Sprung verkürzen; Entscheidung des Product Owners nötig.
- 2026-12-09, `landMin` 2,5 m an den echten Parcours geprüft: unkritisch (`courses.test.js`).
- 2026-12-09, AK 4 beim Oxer: Hinterbein und Schwanz laufen bei Abwurf 1-5 cm in die stehende hintere Stange (Landung nur 1,2 m hinter ihr; längere Landung kippt `knock.test.js`).
- AK 5 bis 7 sind nicht bearbeitet (AK 6 und 7 hängen an derselben Frage: die Vorderhufe erreichen die Stange nach der Verkürzung nicht rechtzeitig).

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

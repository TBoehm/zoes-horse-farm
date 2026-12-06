---
id: STA-014b
title: Körperstellen-Treffer – Körperstellen, Streichel-Stelle, Maul, Tränke und Box treffen
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-014a, STA-013b, STA-011]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 4 laut Architektur, nach
Release 2. Für das Kind noch unsichtbar: Die Wirkung zeigt sich mit STA-016b (Streicheln mit der
Hand) und STA-018 bis STA-020 (Füttern, Putzen, Box).

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen): STA-014 ist in zwei
Tickets geteilt. STA-014a liefert den Box-Treffer in der Gasse und die ganze Zeiger-Auswertung
(Release 2). Dieses Ticket (STA-014b) liefert die Treffer am Pferd in der Nahansicht. Die
Akzeptanzkriterien stammen unverändert aus STA-014, soweit sie diese Treffer betreffen; dazu
kommen die Kreuzprüfungen aus STA-025b zu Treffer-Volumen und Körperstellen.

Ist: STA-014a liefert `pick(ray, filter)` mit dem Treffer `box`, `pick-math.js` und die
Zeiger-Auswertung. STA-013a und STA-013b stellen die Pferde in die Boxen, blenden in der
Nahansicht die Vorderwand aus und geben an, wo Krippe, Tränke, Boden der Box und Maul auf dem
Bildschirm liegen. STA-011 liefert Kopf drehen und Huf heben als Bewegung.

Soll: Ein Tipp oder Wischen in der Nahansicht landet auf der Körperstelle, der Streichel-Stelle,
dem Kopf, dem ganzen Pferd, der Tränke oder dem Boden der Box, je nach gewähltem Werkzeug oder
Futter.

Festlegungen aus Konzept und Architektur, die dieses Ticket umsetzt:
- Beim Füttern zählt beim Antippen jede Stelle des Pferdes, beim Ziehen nur der Kopf (Regel 18). Der
  Treffer am Kopf ist großzügig: Er umfasst den ganzen Kopf, nicht nur das Maul. Hält das Pferd den
  Kopf an Krippe oder Tränke, kann dieser Treffer auf dem Bildschirm über ihnen liegen; dann gilt
  der Kopf.
- Die abgewandten Beine und Hufe bekommen vergrößerte Treffer, damit alle 14 Körperstellen ohne
  Drehen erreichbar sind (Regel 19).
- Treffer werden rechnerisch gegen einfache Volumen geprüft, die an den Knochen des Pferdes hängen.
  Das ist ohne Browser testbar und folgt jeder Bewegung des Pferdes, auch dem Pony-Körperbau aus
  STA-009.

Prüfweg: Treffer werden als Unit-Test nachgewiesen (Strahl gegen die Volumen, für Pferd und Pony,
mit den Kameras aus STA-013a). Akzeptanzkriterien, die eine Decke oder eine Bewegung des Pferdes
nennen, werden mit der echten Decke (STA-010) und den echten Bewegungen (STA-011) geprüft, nicht
mit vorgegebenen Stellungen der Knochen. Dieses Ticket hat keine eigene Smoke-Datei; im Browser
weisen es STA-016b (Hand) und STA-018 bis STA-020 nach.

## Ziel
Jeder Tipp und jedes Wischen am Pferd landet verlässlich auf dem, was das Kind meint: der
Körperstelle, dem Pferd, der Tränke oder dem Boden der Box.

## Scope
- In: Regel 6 (nur: Die ausgeblendete Vorderwand verdeckt in der Nahansicht keinen Treffer), Regel
  18 (Ziele beim Füttern: beim Antippen jede Stelle des Pferdes, beim Ziehen der Kopf; bei Wasser
  die Tränke; woanders kein Treffer), Regel 19 (alle Körperstellen erreichbar ohne Drehen), Regel
  20 (Hals und Schulter für die Hand, auch auf der Decke), Regeln 21 und 23 (Box als Ziel für
  Mistgabel und Stroh), Regel 36 (Ziele frei von Dekor).
- In, Module laut Architektur: `src/adapters/view3d/stable/hit-volumes.js`, an der Stall-Szene
  `pick(ray, filter)` mit den Treffern `spot`, `pet`, `horse`, `mouth`, `trough`, `bedding` und
  `spotPoints(box)`.
- In: Treffer je Filter laut Architektur: in der Nahansicht mit Werkzeug `spot`, mit der Hand
  `pet`, mit Futter `mouth` (Ziel beim Ziehen) oder `horse` (Ziel beim Antippen), mit Wasser
  `trough`, mit Mistgabel oder Stroh `bedding`.
- In: `spotPoints(box)`: je Körperstelle ein Punkt, an dem ein Tipp genau diese Stelle trifft
  (berechnet aus `hit-volumes.js`; nicht zwingend die geometrische Mitte der Stelle, etwa bei den
  abgewandten Beinen und Hufen); der Kopf ist eine dieser Stellen. STA-016b nutzt `spotPoints` für
  das Feld `spots` im Testhaken.
- In: Kreuzprüfungen aus STA-025b (Architektur „Vorgezogene Umsetzung"): Treffer-Volumen frei von
  Dekor, Tipp auf Dekor ohne eigene Wirkung, Sichtstrahlen zu den 14 Körperstellen. Rückt dabei ein
  Dekor-Teil, ändert dieses Ticket nur dessen Lage in `decor-plan.js` innerhalb der Grundregeln aus
  STA-025b.
- Out: Box-Treffer in der Gasse und die Zeiger-Auswertung (STA-014a). Was ein Treffer bewirkt
  (STA-016b, STA-018 bis STA-020); dass ein Futter gewählt bleibt, wenn es kein Ziel trifft
  (STA-018).
- Out: Kamera, Stellung des Pferdes, Vorderwand (STA-013a). Pony-Körperbau (STA-009). Decke
  (STA-010). Kopf drehen und Huf heben als Bewegung (STA-011).

## Design (SSoT)
Kein UI. Das Ticket liefert Treffer-Erkennung ohne eigene Anzeige; sichtbar wird die Wirkung mit
STA-016b und STA-018 bis STA-020.

## Akzeptanzkriterien
Treffer in der Nahansicht:
- [ ] In der Nahansicht ist jede der 14 Körperstellen aus Regel 19 treffbar, ohne das Pferd zu
  drehen: Hals und Schulter, Rücken und Bauch, Kruppe, vier Beine, Kopf, Mähne, Schweif, vier Hufe.
  Das gilt auch für die abgewandten Beine und Hufe und für Pferd und Pony (Regel 19; Nachweis:
  Unit-Test hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
- [ ] Die ausgeblendete Vorderwand der Box verdeckt in der Nahansicht keinen Treffer: Beine, Hufe,
  Tränke und Boden der Box sind so treffbar, als wäre die Vorderwand nicht da (Regeln 6, 19;
  Nachweis: Unit-Test hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
- [ ] Bei gewähltem Putzwerkzeug werden nur dessen Körperstellen getroffen (z. B. Hufkratzer: nur
  die vier Hufe; Schwamm: nur der Kopf). Liegt der Zeiger auf einer anderen Stelle des Pferdes, gibt
  es keinen Treffer (Regel 19; Nachweis: Unit-Test hit-volumes.test.js mit Strahlen aus closeShot
  für Pferd und Pony).
- [ ] Bei gewählter Hand trifft der Zeiger an Hals und Schulter die Streichel-Stelle, an anderen
  Stellen des Pferdes nicht (Regel 20; Nachweis: Unit-Test hit-volumes.test.js mit Strahlen aus
  closeShot für Pferd und Pony).
- [ ] Eine aufgelegte Decke ändert die Treffer nicht: Hals und Schulter bleiben für die Hand
  treffbar, auch dort, wo die Decke die Schulter bedeckt, und die Körperstellen unter der Decke
  bleiben für Striegel und Kardätsche treffbar (Regeln 19, 20; Nachweis: Unit-Test
  hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
- [ ] Bei gewähltem Futter (Heu, Hafer, Karotte, Apfel) trifft ein Antippen an jeder Stelle des
  Pferdes das Pferd, auch an Beinen, Rumpf und Schweif (Regel 18; Nachweis: Unit-Test
  hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
- [ ] Wird ein gezogenes Futter am Kopf des Pferdes losgelassen, ist das ein Treffer am Kopf. Dafür
  genügt irgendeine Stelle des Kopfes, nicht nur das Maul. Wird es an einer anderen Stelle des
  Pferdes losgelassen, gibt es keinen Treffer (Regel 18; Nachweis: Unit-Test hit-volumes.test.js mit
  Strahlen aus closeShot für Pferd und Pony).
- [ ] Bei gewähltem Wasser trifft der Zeiger an der Tränke die Tränke, beim Antippen und beim
  Loslassen nach einem Ziehen. Am Pferd und an der Krippe gibt es mit Wasser keinen Treffer (Regel
  18; Nachweis: Unit-Test hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
- [ ] Ein Futter, das neben dem Pferd, an der Tränke oder an der Krippe außerhalb des Treffers am
  Kopf losgelassen oder angetippt wird, ergibt keinen Treffer (Regel 18; Nachweis: Unit-Test
  hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
- [ ] Hält das Pferd den Kopf an Krippe oder Tränke und liegt der Punkt des Loslassens bzw.
  Antippens im Treffer am Kopf, gilt bei gewähltem Futter der Kopf, auch wenn der Punkt zugleich auf
  der Krippe oder der Tränke liegt (Regel 18; Nachweis: Unit-Test hit-volumes.test.js mit Strahlen
  aus closeShot für Pferd und Pony).
- [ ] Bei gewählter Mistgabel oder gewähltem Stroh trifft der Zeiger auf dem Boden der Box die Box
  als Ziel (Regeln 21, 23; Nachweis: Unit-Test hit-volumes.test.js mit Strahlen aus closeShot für
  Pferd und Pony).
- [ ] Die Treffer folgen der Bewegung des Pferdes: Dreht es den Kopf oder hebt es einen Huf, trifft
  ein Tipp auf den sichtbaren Kopf bzw. Huf weiterhin Kopf bzw. Huf (Regel 19; Nachweis: Unit-Test
  hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
- [ ] Für jede Körperstelle, den Kopf des Pferdes, die Tränke und den Boden der Box lässt sich ein
  Bildschirmpunkt abfragen, an dem ein Tipp genau dieses Ziel trifft. Damit ist prüfbar, dass alle
  Ziele in der Nahansicht erreichbar sind (Regeln 19, 36; Nachweis: Unit-Test hit-volumes.test.js
  mit Strahlen aus closeShot für Pferd und Pony).
- [ ] Kein Dekor-Teil aus STA-025b schneidet die Treffer-Volumen der Körperstellen, des Mauls, des
  Streichelns, der Krippe, der Tränke und der Einstreu oder die Volumen von Pferd und Pony an ihrem
  Platz (Regeln 19, 36; Nachweis: Unit-Test hit-volumes.test.js gegen decor-plan.js).
- [ ] Ein Tipp auf ein Dekor-Teil bewirkt nichts Eigenes: Er trifft in der Nahansicht das, was die
  Treffer ohnehin liefern (Einstreu oder nichts) (Regel 4; Nachweis: Unit-Test hit-volumes.test.js
  gegen decor-plan.js).
- [ ] Aus der Kamera der Nahansicht trifft ein Sichtstrahl zu jeder der 14 Körperstellen zuerst kein
  Dekor-Teil aus STA-025b; geprüft für jede Box, Pferd und Pony und für die festen freien
  Bildbereiche bei 568 × 320 und 1280 × 800 (Regeln 6, 36; Nachweis: Unit-Test hit-volumes.test.js
  gegen decor-plan.js).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 6, 18, 19, 20, 21, 23, 36
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Fachlogik" (Werkzeuge, Körperstellen), „3D" (Stall-Szene: Schnittansicht, Treffer;
  Pferd: Treffer-Volumen), „Entscheidungen" (rechnerische Treffer), „Tests", „Vorgezogene
  Umsetzung"
- Vorgänger: STA-014a (Zeiger und Box-Treffer), STA-013b (Stall-Abläufe), STA-011
  (Pflege-Bewegung)
- Gleiche Welle: STA-016b
- Nachfolger: STA-016b (Streicheln mit der Hand), STA-018 (Füttern und Tränken), STA-019 (Putzen),
  STA-020 (Box und Nach dem Ritt)
- Herkunft: Teil b von STA-014 (Umplanung 2026-12-06)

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

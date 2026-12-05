---
id: STA-014
title: Zeigen und Wischen – Boxen, Körperstellen, Maul, Tränke und Box treffen
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-005, STA-012, STA-013]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 2 laut Architektur (PR
„Grundlagen"). Für das Kind noch unsichtbar: Die Wirkung zeigt sich erst mit STA-016 (Box antippen,
Streicheln) und STA-018 bis STA-020 (Füttern, Putzen, Box).

Ist: Das Spiel wertet Zeiger nur für Buttons und den Joystick aus. Es kann nicht feststellen, welche
Box oder welche Stelle am Pferd unter dem Finger liegt, und kennt kein Wischen.

Soll: Die Pflege lebt davon, dass das Kind Dinge im Stall trifft: eine Box antippen, mit dem
Striegel über den Rücken wischen, eine Karotte zum Maul ziehen. Dieses Ticket liefert die zwei
Bausteine dafür:
- Treffer: Was liegt an einem Bildschirmpunkt (Box, Körperstelle, Maul, Tränke, Boden der Box)?
- Zeiger-Auswertung: War es ein Antippen oder ein Ziehen, und wie viele Striche auf welcher Stelle?

Entscheidung der Architektur: Treffer werden rechnerisch gegen einfache Volumen geprüft, die an den
Knochen des Pferdes hängen. Das ist ohne Browser testbar und folgt jeder Bewegung des Pferdes. Die
Volumen folgen auch dem Pony-Körperbau aus STA-009 (gleiche Welle, gemeinsamer PR); die
Akzeptanzkriterien zum Pony werden mit dessen Profil geprüft.

## Ziel
Jeder Tipp und jedes Wischen im Stall landet verlässlich auf dem, was das Kind meint: der Box, der
Körperstelle, dem Maul, der Tränke oder dem Boden der Box.

## Scope
- In: Regel 4 (Box antippen bzw. anklicken), Regel 18 (Maul und Tränke als Ziel), Regel 19 (alle
  Körperstellen erreichbar ohne Drehen; Strich), Regel 20 (Hals und Schulter für die Hand), Regeln
  21 und 23 (Box als Ziel; Ziehen und Antippen; am PC genügt die Maus).
- In, Module laut Architektur: `src/adapters/view3d/stable/pick-math.js` (rein),
  `src/adapters/view3d/stable/hit-volumes.js`, `pick(ray, filter)` an der Stall-Szene,
  `src/adapters/input/pointer-surface.js`, `src/adapters/input/stroke-gesture.js` (rein).
- In: Bildschirm-Koordinaten aller Ziele für Tests (Grundlage für den Testhaken des
  Stall-Bildschirms in STA-016 und für die Prüfung nach Regel 36).
- In: Der Mindest-Weg eines Strichs ist ein Spielwert (`TUNING.stable.strokeMinTravel` aus STA-001,
  Anteil der kürzeren Bildschirmseite).
- Out: Was ein Treffer bewirkt: Box öffnen und Streicheln (STA-016), Füttern und Tränken (STA-018),
  Putzen (STA-019), Ausmisten und Einstreuen (STA-020).
- Out: Wie viele Striche eine Körperstelle fertig machen und was Antippen dort bewirkt (Fachlogik,
  STA-002).
- Out: Buttons, ihr Layout und der freie Bereich um das Pferd (STA-016). Symbol des gewählten
  Werkzeugs oder Futters am Zeiger (STA-018 bis STA-020).
- Out: Kamera und Stellung des Pferdes in der Box (STA-013). Pony-Körperbau (STA-009).
- Out: Tastatur im Stall (STA-016).

## Design (SSoT)
Kein UI. Das Ticket liefert Treffer-Erkennung und Zeiger-Auswertung ohne eigene Anzeige; sichtbar
wird die Wirkung mit STA-016 und STA-018 bis STA-020.

## Akzeptanzkriterien
Treffer:
- [ ] In der Gasse trifft ein Tipp bzw. Klick auf eine Box genau diese Box. Das gilt für belegte und
  freie Boxen und auch für eine Nachbarbox, die nur teilweise im Bild ist. Ein Tipp auf Boden, Decke
  oder Wand der Stallgasse trifft keine Box (Regel 4).
- [ ] In der Nahansicht ist jede der 14 Körperstellen aus Regel 19 treffbar, ohne das Pferd zu
  drehen: Hals und Schulter, Rücken und Bauch, Kruppe, vier Beine, Kopf, Mähne, Schweif, vier Hufe.
  Das gilt auch für die abgewandten Beine und Hufe und für Pferd und Pony (Regel 19).
- [ ] Bei gewähltem Putzwerkzeug werden nur dessen Körperstellen getroffen (z. B. Hufkratzer: nur
  die vier Hufe; Schwamm: nur der Kopf). Liegt der Zeiger auf einer anderen Stelle des Pferdes, gibt
  es keinen Treffer (Regel 19).
- [ ] Bei gewählter Hand trifft der Zeiger an Hals und Schulter die Streichel-Stelle, an anderen
  Stellen des Pferdes nicht (Regel 20).
- [ ] Bei gewähltem Futter trifft der Zeiger am Maul das Maul; ein Tipp auf irgendeine Stelle des
  Pferdes wird als Treffer am Pferd erkannt. Bei gewähltem Wasser trifft der Zeiger an der Tränke
  die Tränke (Regeln 18, 23).
- [ ] Bei gewählter Mistgabel oder gewähltem Stroh trifft der Zeiger auf dem Boden der Box die Box
  als Ziel (Regeln 21, 23).
- [ ] Die Treffer folgen der Bewegung des Pferdes: Dreht es den Kopf oder hebt es einen Huf, trifft
  ein Tipp auf den sichtbaren Kopf bzw. Huf weiterhin Kopf bzw. Huf (Regel 19).
- [ ] Für jede Körperstelle, das Maul, die Tränke und den Boden der Box lässt sich ein
  Bildschirmpunkt abfragen, an dem ein Tipp genau dieses Ziel trifft. Damit ist prüfbar, dass alle
  Ziele in der Nahansicht erreichbar sind (Regeln 19, 36).

Antippen, Ziehen und Wischen:
- [ ] Drücken und Loslassen an derselben Stelle, ohne dass ein Strich gezählt wurde, gilt als
  Antippen dieser Stelle (Regel 23).
- [ ] Ein Strich zählt erst, wenn der gedrückte Zeiger auf derselben Körperstelle einen
  zusammenhängenden Mindest-Weg zurückgelegt hat (Spielwert). Kleines Zittern auf der Stelle zählt
  nicht als Strich (Regel 19).
- [ ] Wischt das Kind ohne Absetzen weiter über dieselbe Körperstelle (hin und her), zählt jeder
  weitere Mindest-Weg als weiterer Strich (Regel 19).
- [ ] Wechselt der Zeiger beim Wischen auf eine andere Körperstelle, beginnt der Weg dort neu;
  Striche zählen immer für die Stelle, auf der sie ausgeführt wurden (Regel 19).
- [ ] Ein Ziehen dauert bis zum Loslassen. Der Punkt des Loslassens bestimmt das Ziel, z. B. Maul
  oder Tränke beim Füttern (Regel 18).
- [ ] Maus, Finger und Stift führen bei gleicher Bewegung zum selben Ergebnis. Am PC genügt die
  Maus: Klick ist Antippen, Bewegen mit gedrückter Taste ist Ziehen; Bewegen ohne gedrückte Taste
  zählt nicht (Regel 23).
- [ ] Ziehen und Wischen im Stall scrollen oder zoomen die Seite nicht und markieren keinen Text
  (Regeln 18, 19).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 18, 19, 20, 21, 23, 36; Abschnitt
  „Plattform-Ausprägungen"
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Fachlogik" (Werkzeuge, Körperstellen, Spielwerte), „3D" (Stall-Szene: Treffer; Pferd:
  Treffer-Volumen), „Oberfläche" (Zeiger), „Entscheidungen" (rechnerische Treffer), „Tests"
- Vorgänger: STA-005 (Pferde-Darstellung), STA-012 (Stall-Szene), STA-013 (Stall-Pferde und Kamera)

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

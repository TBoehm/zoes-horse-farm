---
id: STA-014
title: Zeigen und Wischen – Boxen, Körperstellen, Maul, Tränke und Box treffen
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-005, STA-009, STA-012, STA-013]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 2 laut Architektur (PR
„Grundlagen"), Szenen-Kette STA-012 → STA-013 → STA-014; STA-013 folgt seinerseits auf STA-010 und
STA-011. Für das Kind noch unsichtbar: Die Wirkung zeigt sich erst mit STA-016 (Box antippen,
Streicheln) und STA-018 bis STA-020 (Füttern, Putzen, Box).

Ist: Das Spiel wertet Zeiger nur für Buttons und den Joystick aus. Es kann nicht feststellen, welche
Box oder welche Stelle am Pferd unter dem Finger liegt, und kennt kein Wischen. STA-013 stellt die
Pferde in die Boxen (eine Körperseite zur Stallgasse, Kopf vor Krippe und Tränke), blendet in der
Nahansicht die Vorderwand der gezeigten Box aus und gibt an, wo Krippe, Tränke, Boden der Box und
Schild auf dem Bildschirm liegen.

Soll: Die Pflege lebt davon, dass das Kind Dinge im Stall trifft: eine Box antippen, mit dem
Striegel über den Rücken wischen, eine Karotte zum Kopf des Pferdes ziehen. Dieses Ticket liefert
die zwei Bausteine dafür:
- Treffer: Was liegt an einem Bildschirmpunkt (Box, Körperstelle, Streichel-Stelle, Kopf des
  Pferdes, irgendeine Stelle des Pferdes, Tränke, Boden der Box)?
- Zeiger-Auswertung: War es ein Antippen oder ein Ziehen, wo wurde losgelassen, und wie viele
  Striche auf welcher Stelle?

Festlegungen aus Konzept und Architektur, die dieses Ticket umsetzt:
- In der Gasse gehört das Pferd zum Treffer seiner Box (Regel 4). Die Box-Schilder aus STA-016
  fangen keine Zeiger ab; ein Tipp auf ein Schild trifft die Box dahinter.
- Beim Füttern zählt beim Antippen jede Stelle des Pferdes, beim Ziehen nur der Kopf (Regel 18). Der
  Treffer am Kopf ist großzügig: Er umfasst den ganzen Kopf, nicht nur das Maul. Hält das Pferd den
  Kopf an Krippe oder Tränke, kann dieser Treffer auf dem Bildschirm über ihnen liegen; dann gilt
  der Kopf.
- Die abgewandten Beine und Hufe bekommen vergrößerte Treffer, damit alle 14 Körperstellen ohne
  Drehen erreichbar sind (Regel 19).
- Ein Ziehen darf auf dem Button des Werkzeugs bzw. Futters beginnen oder, wenn es schon gewählt
  ist, direkt im Bild (Regel 23). Die Zeiger-Auswertung nimmt deshalb auch ein Ziehen an, das auf
  einem Button der Oberfläche beginnt und ins Bild führt.
- Treffer werden rechnerisch gegen einfache Volumen geprüft, die an den Knochen des Pferdes hängen.
  Das ist ohne Browser testbar und folgt jeder Bewegung des Pferdes. Die Volumen folgen auch dem
  Pony-Körperbau aus STA-009 (Vorgänger).

Prüfweg: Der Stall ist erst ab STA-016 im Browser bedienbar, Buttons für Futter und Werkzeuge gibt
es erst ab STA-018 bis STA-020. Dieses Ticket hat deshalb keine eigene Smoke-Datei.
- Treffer werden als Unit-Test nachgewiesen (Strahl gegen die Volumen, für Pferd und Pony, mit den
  Kameras aus STA-013).
- Die Zeiger-Kriterien werden als Unit-Test der Auswertung mit Ereignisfolgen nachgewiesen: Maus,
  Finger, Stift, Beginn auf einem Button, Abbruch, zweiter Zeiger, Loslassen außerhalb.
- „Kein Scrollen, kein Zoomen, kein Markieren" wird hier als Eigenschaft der Zeiger-Fläche
  nachgewiesen (Unit-Test: Die Fläche und die angemeldeten Buttons erlauben kein Scrollen, kein
  Zoomen und kein Markieren, und ein Ziehen unterdrückt das Standard-Verhalten des Browsers).
- Ende zu Ende im Browser weisen es spätere Tickets nach, je mit einem Akzeptanzkriterium: mit der
  Hand im Bild STA-016 (`tests/smoke/stable.spec.js`), ab dem Button STA-018 bis STA-020 (je eigene
  Smoke-Datei).

Schon fertig über STA-013: STA-010 (Decke) und STA-011 (Kopf drehen, Huf heben). Sie sind keine
direkten Vorgänger, liegen aber vor STA-013. Akzeptanzkriterien, die eine Decke oder eine Bewegung
des Pferdes nennen, werden deshalb mit der echten Decke und den echten Bewegungen geprüft (Kopf an
Krippe oder Tränke, gehobener Huf), nicht mit vorgegebenen Stellungen der Knochen.

## Ziel
Jeder Tipp und jedes Wischen im Stall landet verlässlich auf dem, was das Kind meint: der Box, der
Körperstelle, dem Pferd, der Tränke oder dem Boden der Box.

## Scope
- In: Regel 4 (Box antippen bzw. anklicken: die Box, die Stelle ihres Schilds oder das Pferd
  darin), Regel 6 (nur: Die ausgeblendete Vorderwand verdeckt in der Nahansicht keinen Treffer),
  Regel 18 (Ziele beim Füttern: beim Antippen jede Stelle des Pferdes, beim Ziehen der Kopf; bei
  Wasser die Tränke; woanders kein Treffer), Regel 19 (alle Körperstellen erreichbar ohne Drehen;
  Strich), Regel 20 (Hals und Schulter für die Hand, auch auf der Decke), Regeln 21 und 23 (Box als
  Ziel; Ziehen ab Button oder im Bild; Antippen; ein neuer Tipp wirkt sofort; am PC genügt die
  Maus).
- In, Module laut Architektur: `src/adapters/view3d/stable/pick-math.js` (rein),
  `src/adapters/view3d/stable/hit-volumes.js`, `pick(ray, filter)` an der Stall-Szene
  (`stable-scene.js`, nach STA-012 und STA-013) mit den Treffern `box`, `spot`, `pet`, `horse`,
  `mouth`, `trough`, `bedding`, dazu `spotPoints(box)` an der Stall-Szene,
  `src/adapters/input/pointer-surface.js`, `src/adapters/input/stroke-gesture.js` (rein).
- In: Treffer je Filter laut Architektur: in der Gasse `box` (das Pferd gehört zum Volumen seiner
  Box); in der Nahansicht mit Werkzeug `spot`, mit der Hand `pet`, mit Futter `mouth` (Ziel beim
  Ziehen) oder `horse` (Ziel beim Antippen), mit Wasser `trough`, mit Mistgabel oder Stroh
  `bedding`.
- In: `pointer-surface.js` wertet Zeiger auf der Bühne aus (Pointer Events mit Capture,
  `touch-action: none`) und nimmt zusätzlich ein Ziehen an, das auf einem dafür angemeldeten Button
  beginnt. Abbruch (`pointercancel`), zweiter Finger und Loslassen außerhalb der Bühne sind
  geregelt.
- In: Die Zeiger-Fläche und die angemeldeten Buttons erlauben kein Scrollen, kein Zoomen und kein
  Markieren von Text, und ein Ziehen unterdrückt das Standard-Verhalten des Browsers. Das wird hier
  als Eigenschaft der Zeiger-Fläche geprüft (Unit-Test).
- In: Bildschirm-Koordinaten aller Ziele für Tests (Grundlage für den Testhaken des
  Stall-Bildschirms in STA-016 und für die Prüfung nach Regel 36). Die Lage von Schild, Krippe,
  Tränke, Boden der Box und Maul auf dem Bildschirm liefert schon STA-013 (`anchors`, `project`).
  Hier kommt `spotPoints(box)` dazu: je Körperstelle ein Punkt, an dem ein Tipp genau diese
  Stelle trifft (berechnet aus `hit-volumes.js`; nicht zwingend die geometrische Mitte der
  Stelle, etwa bei den abgewandten Beinen und Hufen); der Kopf ist eine dieser Stellen. STA-016
  nutzt `spotPoints` für die Bildschirm-Koordinaten der Stellen im Testhaken.
- In: Der Mindest-Weg eines Strichs ist ein Spielwert (`TUNING.stable.strokeMinTravel` aus STA-001,
  Anteil der kürzeren Bildschirmseite).
- Out: Was ein Treffer bewirkt: Box öffnen und Streicheln (STA-016), Füttern und Tränken (STA-018),
  Putzen (STA-019), Ausmisten und Einstreuen (STA-020). Dazu gehört, dass ein Futter gewählt bleibt,
  wenn es kein Ziel trifft (STA-018).
- Out: Zeiger an die Bühne des Stall-Bildschirms anbinden (STA-016). Nachweis „kein Scrollen, kein
  Zoomen" Ende zu Ende im Browser: mit der Hand im Bild (STA-016), bei einem Ziehen ab dem Button
  (STA-018 bis STA-020).
- Out: Wie viele Striche eine Körperstelle fertig machen und was Antippen dort bewirkt (Fachlogik,
  STA-002).
- Out: Buttons, ihr Layout und der freie Bereich um das Pferd; Box-Schilder; Symbol der Hand, des
  gewählten Werkzeugs oder Futters am Zeiger und die Bewegung, die das Spiel nach einem Tipp selbst
  ausführt (`drag-ghost.js`, STA-016).
- Out: Buttons für Futter und Werkzeuge, und dass ein Ziehen ab Button das Futter bzw. Werkzeug
  zugleich wählt (STA-018 bis STA-020). Dieses Ticket meldet nur, auf welchem Button das Ziehen
  begann.
- Out: Kamera, Stellung des Pferdes in der Box und Aus- und Einblenden der Vorderwand (STA-013).
  Lage von Krippe und Tränke, Vorderwand und Tür (STA-012). Pony-Körperbau (STA-009). Decke am Pferd
  (STA-010). Kopf drehen und Huf heben als Bewegung (STA-011).
- Out: Tastatur im Stall (STA-016).

## Design (SSoT)
Kein UI. Das Ticket liefert Treffer-Erkennung und Zeiger-Auswertung ohne eigene Anzeige; sichtbar
wird die Wirkung mit STA-016 und STA-018 bis STA-020.

## Akzeptanzkriterien
Treffer in der Gasse:
- [ ] In der Gasse trifft ein Tipp bzw. Klick auf eine Box genau diese Box. Das gilt für belegte und
  freie Boxen und auch für eine Nachbarbox, die nur teilweise im Bild ist (Regel 4).
- [ ] In der Gasse trifft ein Tipp auf das Pferd oder Pony in einer Box (Kopf und Hals über der
  Holzwand, Körper hinter dem Gitter) die Box dieses Pferdes (Regel 4).
- [ ] In der Gasse trifft ein Tipp auf die Stelle, an der das Schild einer Box sitzt, diese Box
  (Regel 4).
- [ ] Ein Tipp auf den Boden oder das Dach der Stallgasse oder auf den Waschplatz trifft keine Box
  (Regel 4).

Treffer in der Nahansicht:
- [ ] In der Nahansicht ist jede der 14 Körperstellen aus Regel 19 treffbar, ohne das Pferd zu
  drehen: Hals und Schulter, Rücken und Bauch, Kruppe, vier Beine, Kopf, Mähne, Schweif, vier Hufe.
  Das gilt auch für die abgewandten Beine und Hufe und für Pferd und Pony (Regel 19).
- [ ] Die ausgeblendete Vorderwand der Box verdeckt in der Nahansicht keinen Treffer: Beine, Hufe,
  Tränke und Boden der Box sind so treffbar, als wäre die Vorderwand nicht da (Regeln 6, 19).
- [ ] Bei gewähltem Putzwerkzeug werden nur dessen Körperstellen getroffen (z. B. Hufkratzer: nur
  die vier Hufe; Schwamm: nur der Kopf). Liegt der Zeiger auf einer anderen Stelle des Pferdes, gibt
  es keinen Treffer (Regel 19).
- [ ] Bei gewählter Hand trifft der Zeiger an Hals und Schulter die Streichel-Stelle, an anderen
  Stellen des Pferdes nicht (Regel 20).
- [ ] Eine aufgelegte Decke ändert die Treffer nicht: Hals und Schulter bleiben für die Hand
  treffbar, auch dort, wo die Decke die Schulter bedeckt, und die Körperstellen unter der Decke
  bleiben für Striegel und Kardätsche treffbar (Regeln 19, 20).
- [ ] Bei gewähltem Futter (Heu, Hafer, Karotte, Apfel) trifft ein Antippen an jeder Stelle des
  Pferdes das Pferd, auch an Beinen, Rumpf und Schweif (Regel 18).
- [ ] Wird ein gezogenes Futter am Kopf des Pferdes losgelassen, ist das ein Treffer am Kopf. Dafür
  genügt irgendeine Stelle des Kopfes, nicht nur das Maul. Wird es an einer anderen Stelle des
  Pferdes losgelassen, gibt es keinen Treffer (Regel 18).
- [ ] Bei gewähltem Wasser trifft der Zeiger an der Tränke die Tränke, beim Antippen und beim
  Loslassen nach einem Ziehen. Am Pferd und an der Krippe gibt es mit Wasser keinen Treffer
  (Regel 18).
- [ ] Ein Futter, das neben dem Pferd, an der Tränke oder an der Krippe außerhalb des Treffers am
  Kopf losgelassen oder angetippt wird, ergibt keinen Treffer (Regel 18).
- [ ] Hält das Pferd den Kopf an Krippe oder Tränke und liegt der Punkt des Loslassens bzw.
  Antippens im Treffer am Kopf, gilt bei gewähltem Futter der Kopf, auch wenn der Punkt zugleich auf
  der Krippe oder der Tränke liegt (Regel 18).
- [ ] Bei gewählter Mistgabel oder gewähltem Stroh trifft der Zeiger auf dem Boden der Box die Box
  als Ziel (Regeln 21, 23).
- [ ] Die Treffer folgen der Bewegung des Pferdes: Dreht es den Kopf oder hebt es einen Huf, trifft
  ein Tipp auf den sichtbaren Kopf bzw. Huf weiterhin Kopf bzw. Huf (Regel 19).
- [ ] Für jede Körperstelle, den Kopf des Pferdes, die Tränke und den Boden der Box lässt sich ein
  Bildschirmpunkt abfragen, an dem ein Tipp genau dieses Ziel trifft. Damit ist prüfbar, dass alle
  Ziele in der Nahansicht erreichbar sind (Regeln 19, 36).

Antippen, Ziehen und Wischen:
- [ ] Loslassen, ohne dass ein Strich gezählt wurde, gilt als Antippen des Ziels unter dem Punkt des
  Loslassens. Einzige Ausnahme ist ein gezogenes Futter (siehe unten) (Regel 23).
- [ ] Ein Strich zählt, sobald der gedrückte Zeiger auf derselben Körperstelle einen
  zusammenhängenden Mindest-Weg zurückgelegt hat (Spielwert). Er wird in diesem Moment gemeldet,
  nicht erst beim Loslassen. Kleines Zittern auf der Stelle zählt nicht als Strich (Regel 19).
- [ ] Gezählt wird der zurückgelegte Weg, nicht die Entfernung vom Startpunkt: Wischt das Kind ohne
  Absetzen hin und her über dieselbe Körperstelle, zählt jeder weitere Mindest-Weg als weiterer
  Strich (Regel 19).
- [ ] Wechselt der Zeiger beim Wischen auf eine andere Körperstelle, beginnt der Weg dort neu;
  Striche zählen immer für die Stelle, auf der sie ausgeführt wurden (Regel 19).
- [ ] Ein Ziehen dauert bis zum Loslassen. Der Punkt des Loslassens bestimmt das Ziel, z. B. Kopf
  des Pferdes oder Tränke beim Füttern (Regel 18).
- [ ] Ein Futter (Heu, Hafer, Karotte, Apfel) gilt als gezogen, wenn das Drücken auf dem Button
  dieses Futters begann oder wenn der gedrückte Zeiger im Bild mindestens den Mindest-Weg eines
  Strichs zurückgelegt hat; dann zählt beim Loslassen nur der Kopf des Pferdes. Sonst ist es ein
  Antippen, und jede Stelle des Pferdes zählt (Regeln 18, 23).
- [ ] Ein Ziehen, das auf dem Button eines Werkzeugs oder Futters beginnt und ins Bild führt, wird
  genauso ausgewertet wie ein Ziehen, das im Bild beginnt: Striche zählen, sobald der Zeiger über
  einer Körperstelle liegt, und der Punkt des Loslassens bestimmt das Ziel. Die Auswertung gibt an,
  auf welchem Button das Ziehen begann (Regel 23).
- [ ] Drücken und Loslassen auf einem Button, ohne dass der Zeiger ins Bild führt, bleibt ein
  gewöhnlicher Tipp auf diesen Button und ergibt kein Ziel im Bild (Regel 23).
- [ ] Jedes Antippen und jeder gezählte Strich wird sofort gemeldet, auch wenn das Spiel gerade noch
  eine Bewegung ausführt; es wird nichts zurückgehalten oder aufgestaut (Regel 23).
- [ ] Bricht das Gerät einen Zeiger ab (z. B. durch eine Systemgeste), ergibt das weder ein Antippen
  noch ein Ziel; bis dahin gezählte Striche bleiben gezählt (Regel 23).
- [ ] Solange ein Zeiger gedrückt ist, werden weitere gleichzeitige Zeiger (z. B. ein zweiter
  Finger) nicht ausgewertet (Regel 23).
- [ ] Wird der Zeiger außerhalb des Bildes losgelassen (z. B. über einem Button oder außerhalb des
  Fensters), ergibt das kein Ziel (Regel 23).
- [ ] Maus, Finger und Stift führen bei gleicher Bewegung zum selben Ergebnis. Am PC genügt die
  Maus: Klick ist Antippen, Bewegen mit gedrückter Taste ist Ziehen; Bewegen ohne gedrückte Taste
  zählt nicht (Regel 23).
- [ ] Die Zeiger-Fläche des Stalls und jeder dafür angemeldete Button lassen bei Ziehen und
  Wischen kein Scrollen und kein Zoomen der Seite und kein Markieren von Text zu, und ein Ziehen
  unterdrückt das Standard-Verhalten des Browsers, auch wenn es auf einem Button beginnt. Geprüft
  wird das hier per Unit-Test als Eigenschaft der Zeiger-Fläche (Regeln 23, 36).
- [ ] Aus STA-025b übernommen: Die Treffer aus STA-014 sind mit allen Dekor-Teilen der Stall-Szene
  unverändert: Kein Dekor-Teil schneidet die Treffer-Volumen von Körperstellen, Maul, Streicheln,
  Krippe, Tränke und Einstreu; ein Tipp auf ein Dekor-Teil trifft, was die Treffer ohnehin liefern
  (Box, Einstreu oder nichts) (Regeln 19, 36).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 6, 18, 19, 20, 21, 23, 36; Abschnitt
  „Plattform-Ausprägungen"
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Fachlogik" (Werkzeuge, Körperstellen, Spielwerte), „3D" (Stall-Szene: Layout,
  Schnittansicht, Treffer; Pferd: Treffer-Volumen), „Oberfläche" (Zeiger, Box-Schilder),
  „Entscheidungen" (rechnerische Treffer), „Tests"
- Vorgänger: STA-005 (Pferde-Darstellung), STA-009 (Pony-Körperbau), STA-012 (Stall-Szene), STA-013
  (Stall-Pferde und Kamera)
- Über STA-013 schon fertig: STA-010 (Pflege-Optik), STA-011 (Pflege-Bewegung)
- Gleiche Welle, parallel: STA-007, STA-008, STA-015 (Spielstand-Kette)
- Nachfolger: STA-016 (Stall-Bildschirm), STA-018 (Füttern und Tränken), STA-019 (Putzen), STA-020
  (Box und Nach dem Ritt)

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

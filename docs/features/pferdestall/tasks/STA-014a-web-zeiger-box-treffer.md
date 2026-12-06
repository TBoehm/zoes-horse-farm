---
id: STA-014a
title: Zeiger und Box-Treffer – Box antippen, Antippen, Ziehen und Wischen auswerten
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-012, STA-013a]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 3 laut Architektur (Release 2).
Für das Kind noch unsichtbar: Die Wirkung zeigt sich mit STA-016a (Box antippen in der Gasse).

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen): STA-014 ist in zwei
Tickets geteilt. Dieses Ticket (STA-014a) liefert, was Release 2 braucht: den Box-Treffer in der
Gasse und die ganze Zeiger-Auswertung (Antippen, Ziehen, Wischen, Abbruch, zweiter Zeiger,
Zeiger-Fläche ohne Scrollen und Zoomen). STA-014b liefert danach die Treffer am Pferd in der
Nahansicht (14 Körperstellen, Streichel-Stelle, Kopf, ganzes Pferd, Tränke, Boden der Box) und
`spotPoints`. Dieses Ticket braucht deshalb weder die Bewegungen aus STA-011 noch die
Treffer-Volumen an den Knochen: Das Pferd gehört in der Gasse zum Treffer seiner Box, und dafür
genügt ein grobes Volumen aus dem Layout. Die reinen Module (`pick-math.js`, `stroke-gesture.js`)
dürfen parallel zu STA-013a beginnen. `layout.js` liest dieses Ticket nur und ändert es nie; es darf
deshalb parallel zu STA-011 laufen, das nach STA-013a die Werte in `layout.js` anpasst. Seine Tests
bleiben dabei grün.

Ist: Das Spiel wertet Zeiger nur für Buttons und den Joystick aus. Es kann nicht feststellen,
welche Box unter dem Finger liegt, und kennt kein Wischen. STA-012 liefert das Layout der Boxen,
STA-013a stellt die Pferde in die Boxen und liefert die Kamera der Gasse (`aisleShot`).

Soll: Die Pflege lebt davon, dass das Kind Dinge im Stall trifft. Dieses Ticket liefert die zwei
Bausteine, die schon Release 2 braucht:
- Box-Treffer: Welche Box liegt in der Gasse an einem Bildschirmpunkt (die Box, die Stelle ihres
  Schilds oder das Pferd darin)?
- Zeiger-Auswertung: War es ein Antippen oder ein Ziehen, wo wurde losgelassen, und wie viele
  Striche auf welchem Ziel?

Festlegungen aus Konzept und Architektur, die dieses Ticket umsetzt:
- In der Gasse gehört das Pferd zum Treffer seiner Box (Regel 4). Die Box-Schilder aus STA-016a
  fangen keine Zeiger ab; ein Tipp auf ein Schild trifft die Box dahinter.
- Ein Ziehen darf auf dem Button des Werkzeugs bzw. Futters beginnen oder, wenn es schon gewählt
  ist, direkt im Bild (Regel 23). Die Zeiger-Auswertung nimmt deshalb auch ein Ziehen an, das auf
  einem Button der Oberfläche beginnt und ins Bild führt.
- Treffer werden rechnerisch gegen einfache Volumen geprüft. Das ist ohne Browser testbar.

Prüfweg: Dieses Ticket hat keine eigene Smoke-Datei.
- Box-Treffer werden als Unit-Test nachgewiesen (Strahl aus `aisleShot` gegen die Volumen, für
  Pferd und Pony).
- Die Zeiger-Kriterien werden als Unit-Test der Auswertung mit Ereignisfolgen nachgewiesen: Maus,
  Finger, Stift, Beginn auf einem Button, Abbruch, zweiter Zeiger, Loslassen außerhalb. Welches
  Ziel unter einem Punkt liegt, gibt im Test eine feste Zuordnung vor; so sind auch Striche auf
  Körperstellen ohne die Treffer aus STA-014b prüfbar.
- „Kein Scrollen, kein Zoomen, kein Markieren" wird hier als Eigenschaft der Zeiger-Fläche
  nachgewiesen. Ende zu Ende im Browser weist es STA-016a nach (Ziehen über die Bühne in Gasse und
  Nahansicht), mit der Hand beim Streicheln STA-016b, ab dem Button STA-018 bis STA-020.

## Ziel
Jeder Tipp in der Stallgasse landet verlässlich in der Box, die das Kind meint, und jedes Antippen,
Ziehen und Wischen wird gleich ausgewertet, egal ob mit Maus, Finger oder Stift.

## Scope
- In: Regel 4 (Box antippen bzw. anklicken: die Box, die Stelle ihres Schilds oder das Pferd
  darin), Regeln 19 und 23 (nur die Auswertung: Strich als Mindest-Weg auf demselben Ziel; Ziehen
  ab Button oder im Bild; Antippen; ein neuer Tipp wirkt sofort; am PC genügt die Maus), Regel 36
  (nur: Zeiger-Fläche ohne Scrollen, Zoomen und Markieren).
- In, Module laut Architektur: `src/adapters/view3d/stable/pick-math.js` (rein),
  `pick(ray, filter)` an der Stall-Szene (`stable-scene.js`, nach STA-013a) mit dem Treffer `box`,
  `src/adapters/input/pointer-surface.js`, `src/adapters/input/stroke-gesture.js` (rein).
- In: Das Volumen einer Box umfasst die Box und ein grobes Volumen des Pferdes oder Ponys an
  seinem Platz aus `layout.js` (Kopf und Hals über der Holzwand, Körper hinter dem Gitter). Teile an
  der Front aus STA-025b (Brett, Halfter, Haken, Riegel) dürfen in diesem Volumen liegen; ein Tipp
  dort trifft die Box.
- In: `pick` mit einem Filter, den erst STA-014b kennt (`spot`, `pet`, `horse`, `mouth`, `trough`,
  `bedding`), liefert bis dahin keinen Treffer.
- In: `pointer-surface.js` wertet Zeiger auf der Bühne aus (Pointer Events mit Capture,
  `touch-action: none`) und nimmt zusätzlich ein Ziehen an, das auf einem dafür angemeldeten Button
  beginnt. Abbruch (`pointercancel`), zweiter Finger und Loslassen außerhalb der Bühne sind
  geregelt.
- In: Die Zeiger-Fläche und die angemeldeten Buttons erlauben kein Scrollen, kein Zoomen und kein
  Markieren von Text, und ein Ziehen unterdrückt das Standard-Verhalten des Browsers. Das wird hier
  als Eigenschaft der Zeiger-Fläche geprüft (Unit-Test).
- In: Der Mindest-Weg eines Strichs ist ein Spielwert (`TUNING.stable.strokeMinTravel` aus STA-001,
  Anteil der kürzeren Bildschirmseite).
- In: Kreuzprüfung aus STA-025b (Architektur „Vorgezogene Umsetzung"): Ein Tipp auf Teile an der
  Front trifft die Box.
- Out: Treffer am Pferd in der Nahansicht (`spot`, `pet`, `horse`, `mouth`, `trough`, `bedding`),
  `hit-volumes.js`, `spotPoints(box)` und die übrigen Kreuzprüfungen aus STA-025b (STA-014b).
- Out: Was ein Treffer bewirkt: Box öffnen (STA-016a), Streicheln mit der Hand (STA-016b), Füttern
  und Tränken (STA-018), Putzen (STA-019), Ausmisten und Einstreuen (STA-020).
- Out: Zeiger an die Bühne des Stall-Bildschirms anbinden (STA-016a). Buttons für Futter und
  Werkzeuge (STA-018 bis STA-020). Wie viele Striche eine Körperstelle fertig machen (STA-002).
- Out: Kamera, Stellung des Pferdes in der Box (STA-013a). Lage von Krippe, Tränke, Vorderwand und
  Tür (STA-012). Tastatur im Stall (STA-016a).

## Design (SSoT)
Kein UI. Das Ticket liefert Box-Treffer und Zeiger-Auswertung ohne eigene Anzeige; sichtbar wird
die Wirkung mit STA-016a.

## Akzeptanzkriterien
Die Zeiger-Kriterien unten gelten für jedes Ziel, das die Treffer liefern. In diesem Ticket werden
sie mit einer Test-Zuordnung von Bildschirmpunkten zu Zielen geprüft (auch zu Körperstellen); die
echten Treffer am Pferd liefert STA-014b.

Treffer in der Gasse:
- [ ] In der Gasse trifft ein Tipp bzw. Klick auf eine Box genau diese Box. Das gilt für belegte und
  freie Boxen und auch für eine Nachbarbox, die nur teilweise im Bild ist (Regel 4; Nachweis:
  Unit-Test stable-scene.test.js mit pick und Strahlen aus aisleShot).
- [ ] In der Gasse trifft ein Tipp auf das Pferd oder Pony in einer Box (Kopf und Hals über der
  Holzwand, Körper hinter dem Gitter) die Box dieses Pferdes (Regel 4; Nachweis: Unit-Test
  stable-scene.test.js mit pick und Strahlen aus aisleShot, Pferd und Pony).
- [ ] In der Gasse trifft ein Tipp auf die Stelle, an der das Schild einer Box sitzt, diese Box
  (Regel 4; Nachweis: Unit-Test stable-scene.test.js mit pick und Strahlen aus aisleShot).
- [ ] Ein Tipp auf den Boden oder das Dach der Stallgasse oder auf den Waschplatz trifft keine Box
  (Regel 4; Nachweis: Unit-Test stable-scene.test.js mit pick und Strahlen aus aisleShot).
- [ ] Ein Tipp auf Brett, Halfter, Haken oder Türriegel an der Front einer Box (Ausstattung aus
  STA-025b) trifft in der Gasse diese Box (Regeln 4, 36; Nachweis: Unit-Test stable-scene.test.js
  mit pick und Strahlen aus aisleShot gegen decor-plan.js).

Antippen, Ziehen und Wischen:
- [ ] Loslassen, ohne dass ein Strich gezählt wurde, gilt als Antippen des Ziels unter dem Punkt des
  Loslassens. Einzige Ausnahme ist ein gezogenes Futter (siehe unten) (Regel 23; Nachweis: Unit-Test
  stroke-gesture.test.js mit Test-Zuordnung von Punkten zu Zielen).
- [ ] Ein Strich zählt, sobald der gedrückte Zeiger auf derselben Körperstelle einen
  zusammenhängenden Mindest-Weg zurückgelegt hat (Spielwert). Er wird in diesem Moment gemeldet,
  nicht erst beim Loslassen. Kleines Zittern auf der Stelle zählt nicht als Strich (Regel 19;
  Nachweis: Unit-Test stroke-gesture.test.js mit Test-Zuordnung von Punkten zu Zielen).
- [ ] Gezählt wird der zurückgelegte Weg, nicht die Entfernung vom Startpunkt: Wischt das Kind ohne
  Absetzen hin und her über dieselbe Körperstelle, zählt jeder weitere Mindest-Weg als weiterer
  Strich (Regel 19; Nachweis: Unit-Test stroke-gesture.test.js mit Test-Zuordnung von Punkten zu
  Zielen).
- [ ] Wechselt der Zeiger beim Wischen auf eine andere Körperstelle, beginnt der Weg dort neu;
  Striche zählen immer für die Stelle, auf der sie ausgeführt wurden (Regel 19; Nachweis: Unit-Test
  stroke-gesture.test.js mit Test-Zuordnung von Punkten zu Zielen).
- [ ] Ein Ziehen dauert bis zum Loslassen. Der Punkt des Loslassens bestimmt das Ziel, z. B. Kopf
  des Pferdes oder Tränke beim Füttern (Regel 18; Nachweis: Unit-Test stroke-gesture.test.js mit
  Test-Zuordnung von Punkten zu Zielen).
- [ ] Ein Futter (Heu, Hafer, Karotte, Apfel) gilt als gezogen, wenn das Drücken auf dem Button
  dieses Futters begann oder wenn der gedrückte Zeiger im Bild mindestens den Mindest-Weg eines
  Strichs zurückgelegt hat; dann zählt beim Loslassen nur der Kopf des Pferdes. Sonst ist es ein
  Antippen, und jede Stelle des Pferdes zählt (Regeln 18, 23; Nachweis: Unit-Test
  stroke-gesture.test.js mit Test-Zuordnung von Punkten zu Zielen).
- [ ] Ein Ziehen, das auf dem Button eines Werkzeugs oder Futters beginnt und ins Bild führt, wird
  genauso ausgewertet wie ein Ziehen, das im Bild beginnt: Striche zählen, sobald der Zeiger über
  einer Körperstelle liegt, und der Punkt des Loslassens bestimmt das Ziel. Die Auswertung gibt an,
  auf welchem Button das Ziehen begann (Regel 23; Nachweis: Unit-Test stroke-gesture.test.js mit
  Test-Zuordnung von Punkten zu Zielen).
- [ ] Drücken und Loslassen auf einem Button, ohne dass der Zeiger ins Bild führt, bleibt ein
  gewöhnlicher Tipp auf diesen Button und ergibt kein Ziel im Bild (Regel 23; Nachweis: Unit-Test
  stroke-gesture.test.js mit Test-Zuordnung von Punkten zu Zielen).
- [ ] Jedes Antippen und jeder gezählte Strich wird sofort gemeldet, auch wenn das Spiel gerade noch
  eine Bewegung ausführt; es wird nichts zurückgehalten oder aufgestaut (Regel 23; Nachweis:
  Unit-Test stroke-gesture.test.js mit Test-Zuordnung von Punkten zu Zielen).
- [ ] Bricht das Gerät einen Zeiger ab (z. B. durch eine Systemgeste), ergibt das weder ein Antippen
  noch ein Ziel; bis dahin gezählte Striche bleiben gezählt (Regel 23; Nachweis: Unit-Test
  pointer-surface.test.js mit Ereignisfolgen).
- [ ] Solange ein Zeiger gedrückt ist, werden weitere gleichzeitige Zeiger (z. B. ein zweiter
  Finger) nicht ausgewertet (Regel 23; Nachweis: Unit-Test pointer-surface.test.js mit
  Ereignisfolgen).
- [ ] Wird der Zeiger außerhalb des Bildes losgelassen (z. B. über einem Button oder außerhalb des
  Fensters), ergibt das kein Ziel (Regel 23; Nachweis: Unit-Test pointer-surface.test.js mit
  Ereignisfolgen).
- [ ] Maus, Finger und Stift führen bei gleicher Bewegung zum selben Ergebnis. Am PC genügt die
  Maus: Klick ist Antippen, Bewegen mit gedrückter Taste ist Ziehen; Bewegen ohne gedrückte Taste
  zählt nicht (Regel 23; Nachweis: Unit-Test pointer-surface.test.js mit Ereignisfolgen).
- [ ] Die Zeiger-Fläche des Stalls und jeder dafür angemeldete Button lassen bei Ziehen und Wischen
  kein Scrollen und kein Zoomen der Seite und kein Markieren von Text zu, und ein Ziehen unterdrückt
  das Standard-Verhalten des Browsers, auch wenn es auf einem Button beginnt. Geprüft wird das hier
  per Unit-Test als Eigenschaft der Zeiger-Fläche (Regeln 23, 36; Nachweis: Unit-Test
  pointer-surface.test.js).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 19, 23, 36; Abschnitt „Plattform-Ausprägungen"
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Fachlogik" (Spielwerte), „3D" (Stall-Szene: Layout, Treffer), „Oberfläche" (Zeiger,
  Box-Schilder), „Entscheidungen" (rechnerische Treffer), „Tests", „Vorgezogene Umsetzung"
- Vorgänger: STA-012 (Stall-Szene), STA-013a (Stall-Pferde und Kamera)
- Gleiche Welle (Release 2): STA-016a, STA-017, STA-021, STA-022a
- Parallel erlaubt: STA-011 (Welle 4; ändert `layout.js`, das dieses Ticket nur liest)
- Nachfolger: STA-014b (Körperstellen-Treffer), STA-016a (Stall-Bildschirm), STA-018 bis STA-020
- Herkunft: Teil a von STA-014 (Umplanung 2026-12-06)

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

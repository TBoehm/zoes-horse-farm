---
id: STA-014b
title: Körperstellen-Treffer und Striche – Körperstellen, Maul, Tränke und Box treffen; Striche und Ziehen auswerten
status: in-review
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
Tickets geteilt. STA-014a liefert den Box-Treffer in der Gasse und die Zeiger-Fläche mit Tipp
(Release 2). Dieses Ticket (STA-014b) liefert die Treffer am Pferd in der Nahansicht und die
Strich-Auswertung (`stroke-gesture.js`): Striche je Körperstelle, Wechsel der Stelle, Ziel beim
Loslassen eines Ziehens, gezogenes Futter und Ziehen ab einem angemeldeten Button. Die
Strich-Auswertung lag zuerst in STA-014a; sie braucht aber erst Release 3 und ist deshalb in
Review-Runde 2 der Umplanung (2026-12-06) hierher gewandert, damit der Weg zu Release 2 kurz
bleibt. Die Akzeptanzkriterien stammen unverändert aus STA-014, soweit sie diese Teile betreffen;
dazu kommen die Kreuzprüfungen aus STA-025b zu Treffer-Volumen und Körperstellen.

Ist: STA-014a liefert `pick(ray, filter)` mit dem Treffer `box`, `pick-math.js` und die
Zeiger-Fläche (`pointer-surface.js`: Drücken, Bewegen, Loslassen mit Punkt und zurückgelegtem Weg,
Tipp, Abbruch, zweiter Zeiger, kein Scrollen und Zoomen der Bühne). STA-013a und STA-013b stellen die Pferde in die Boxen, blenden in der
Nahansicht die Vorderwand aus und geben an, wo Krippe, Tränke, Boden der Box und Maul auf dem
Bildschirm liegen. STA-011 liefert Kopf drehen und Huf heben als Bewegung.

Soll: Ein Tipp oder Wischen in der Nahansicht landet auf der Körperstelle, der Streichel-Stelle,
dem Kopf, dem ganzen Pferd, der Tränke oder dem Boden der Box, je nach gewähltem Werkzeug oder
Futter. Die Strich-Auswertung sagt, ob es ein Antippen oder ein Ziehen war, wo losgelassen wurde
und wie viele Striche auf welchem Ziel zählen.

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
- Ein Ziehen darf auf dem Button des Werkzeugs bzw. Futters beginnen oder, wenn es schon gewählt
  ist, direkt im Bild (Regel 23). Die Strich-Auswertung nimmt deshalb auch ein Ziehen an, das auf
  einem dafür angemeldeten Button der Oberfläche beginnt und ins Bild führt.

Prüfweg: Treffer werden als Unit-Test nachgewiesen (Strahl gegen die Volumen, für Pferd und Pony,
mit den Kameras aus STA-013a). Akzeptanzkriterien, die eine Decke oder eine Bewegung des Pferdes
nennen, werden mit der echten Decke (STA-010) und den echten Bewegungen (STA-011) geprüft, nicht
mit vorgegebenen Stellungen der Knochen. Die Kriterien der Strich-Auswertung werden als Unit-Test
mit Ereignisfolgen nachgewiesen; welches Ziel unter einem Punkt liegt, gibt dort eine feste
Test-Zuordnung vor. Dieses Ticket hat keine eigene Smoke-Datei; im Browser weisen es STA-016b
(Hand) und STA-018 bis STA-020 (Ziehen ab dem Button) nach.

## Ziel
Jeder Tipp und jedes Wischen am Pferd landet verlässlich auf dem, was das Kind meint: der
Körperstelle, dem Pferd, der Tränke oder dem Boden der Box. Jedes Antippen, Ziehen und Wischen
wird gleich ausgewertet, egal ob mit Maus, Finger oder Stift.

## Scope
- In: Regel 6 (nur: Die ausgeblendete Vorderwand verdeckt in der Nahansicht keinen Treffer), Regel
  18 (Ziele beim Füttern: beim Antippen jede Stelle des Pferdes, beim Ziehen der Kopf; bei Wasser
  die Tränke; woanders kein Treffer), Regel 19 (alle Körperstellen erreichbar ohne Drehen), Regel
  20 (Hals und Schulter für die Hand, auch auf der Decke), Regeln 21 und 23 (Box als Ziel für
  Mistgabel und Stroh), Regeln 19 und 23 (Strich-Auswertung: Strich als Mindest-Weg auf derselben
  Stelle; Ziehen ab Button oder im Bild; Antippen; jeder Strich wirkt sofort), Regel 36 (Ziele frei
  von Dekor; Ziehen ab Button ohne Scrollen und Zoomen).
- In, Module laut Architektur: `src/adapters/view3d/stable/hit-volumes.js`, an der Stall-Szene
  `pick(ray, filter)` mit den Treffern `spot`, `pet`, `horse`, `mouth`, `trough`, `bedding` und
  `spotPoints(box)`; `src/adapters/input/stroke-gesture.js` (rein, neu); in
  `src/adapters/input/pointer-surface.js` (nach STA-014a) nur additiv das Anmelden von Buttons, auf
  denen ein Ziehen beginnen darf.
- In: `stroke-gesture.js` wertet die Meldungen der Zeiger-Fläche mit einem Treffer je Punkt aus:
  Striche je Ziel nach dem Mindest-Weg (`TUNING.stable.strokeMinTravel`), Ziel beim Loslassen,
  gezogenes Futter, Beginn auf einem angemeldeten Button. In der Nahansicht ersetzt diese
  Auswertung den einfachen Tipp der Zeiger-Fläche: Loslassen ohne gezählten Strich ist ein Antippen
  des Ziels unter dem Punkt des Loslassens.
- In: Die angemeldeten Buttons erlauben wie die Zeiger-Fläche kein Scrollen, kein Zoomen und kein
  Markieren, und ein Ziehen, das auf ihnen beginnt, unterdrückt das Standard-Verhalten des Browsers
  (Unit-Test).
- In: Treffer je Filter laut Architektur: in der Nahansicht mit Werkzeug `spot`, mit der Hand
  `pet`, mit Futter `mouth` (Ziel beim Ziehen) oder `horse` (Ziel beim Antippen), mit Wasser
  `trough`, mit Mistgabel oder Stroh `bedding`.
- In: `spotPoints(box)`: je Körperstelle ein Punkt, an dem ein Tipp genau diese Stelle trifft
  (berechnet aus `hit-volumes.js`; nicht zwingend die geometrische Mitte der Stelle, etwa bei den
  abgewandten Beinen und Hufen); der Kopf ist eine dieser Stellen. STA-016b nutzt `spotPoints` für
  das Feld `spots` im Testhaken.
- In: Kreuzprüfungen aus STA-025b (Architektur „Vorgezogene Umsetzung"): Treffer-Volumen frei von
  Dekor, Tipp auf Dekor in der Nahansicht ohne eigene Wirkung, Sichtstrahlen zu den 14 Körperstellen. Rückt dabei ein
  Dekor-Teil, ändert dieses Ticket nur dessen Lage in `decor-plan.js` innerhalb der Grundregeln aus
  STA-025b.
- Out: Box-Treffer in der Gasse und die Zeiger-Fläche mit Tipp (STA-014a). Was ein Treffer bewirkt
  (STA-016b, STA-018 bis STA-020); dass ein Futter gewählt bleibt, wenn es kein Ziel trifft
  (STA-018).
- Out: Kamera, Stellung des Pferdes, Vorderwand (STA-013a). Pony-Körperbau (STA-009). Decke
  (STA-010). Kopf drehen und Huf heben als Bewegung (STA-011).

## Design (SSoT)
Kein UI. Das Ticket liefert Treffer-Erkennung ohne eigene Anzeige; sichtbar wird die Wirkung mit
STA-016b und STA-018 bis STA-020.

## Akzeptanzkriterien
Treffer in der Nahansicht:
- [x] In der Nahansicht ist jede der 14 Körperstellen aus Regel 19 treffbar, ohne das Pferd zu
  drehen: Hals und Schulter, Rücken und Bauch, Kruppe, vier Beine, Kopf, Mähne, Schweif, vier Hufe.
  Das gilt auch für die abgewandten Beine und Hufe und für Pferd und Pony (Regel 19; Nachweis:
  Unit-Test hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
  Beleg H1: `hit-volumes.test.js`, „H1, H13“ (alle 14 `spotPoints` je Box, Pferd und Pony, neun Rechtecke; Fläche je Stelle) und „H1, H12: a tap on a visible leg or hoof hits that leg or hoof“ (echtes Netz: sichtbare Beine und Hufe, auch die abgewandten, treffen ihre Stelle).
- [x] Die ausgeblendete Vorderwand der Box verdeckt in der Nahansicht keinen Treffer: Beine, Hufe,
  Tränke und Boden der Box sind so treffbar, als wäre die Vorderwand nicht da (Regeln 6, 19;
  Nachweis: Unit-Test hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
  Beleg H2: `hit-volumes.test.js`, „H2“ (Front gezeigt = ausgeblendet; Strahlen durch Platten und Tür).
- [x] Bei gewähltem Putzwerkzeug werden nur dessen Körperstellen getroffen (z. B. Hufkratzer: nur
  die vier Hufe; Schwamm: nur der Kopf). Liegt der Zeiger auf einer anderen Stelle des Pferdes, gibt
  es keinen Treffer (Regel 19; Nachweis: Unit-Test hit-volumes.test.js mit Strahlen aus closeShot
  für Pferd und Pony).
  Beleg H3: `hit-volumes.test.js`, „H3, H4“ (jedes Werkzeug an allen 14 Punkten).
- [x] Bei gewählter Hand trifft der Zeiger an Hals und Schulter die Streichel-Stelle, an anderen
  Stellen des Pferdes nicht (Regel 20; Nachweis: Unit-Test hit-volumes.test.js mit Strahlen aus
  closeShot für Pferd und Pony).
  Beleg H4: `hit-volumes.test.js`, „H3, H4“ (Hand).
- [x] Eine aufgelegte Decke ändert die Treffer nicht: Hals und Schulter bleiben für die Hand
  treffbar, auch dort, wo die Decke die Schulter bedeckt, und die Körperstellen unter der Decke
  bleiben für Striegel und Kardätsche treffbar (Regeln 19, 20; Nachweis: Unit-Test
  hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
  Beleg H5: `hit-volumes.test.js`, „H5, H6, H7“ (Decke ändert keine Antwort; Treffer überall, wo die echte Decke gesehen wird) und „coverage of the real horse“.
- [x] Bei gewähltem Futter (Heu, Hafer, Karotte, Apfel) trifft ein Antippen an jeder Stelle des
  Pferdes das Pferd, auch an Beinen, Rumpf und Schweif (Regel 18; Nachweis: Unit-Test
  hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
  Beleg H6: `hit-volumes.test.js`, „H5, H6, H7“ (`horse` an 14 Punkten und 99 % des echten Körpers).
- [x] Wird ein gezogenes Futter am Kopf des Pferdes losgelassen, ist das ein Treffer am Kopf. Dafür
  genügt irgendeine Stelle des Kopfes, nicht nur das Maul. Wird es an einer anderen Stelle des
  Pferdes losgelassen, gibt es keinen Treffer (Regel 18; Nachweis: Unit-Test hit-volumes.test.js mit
  Strahlen aus closeShot für Pferd und Pony).
  Beleg H7: `hit-volumes.test.js`, „H5, H6, H7“ (`mouth` am Kopf, am Maul-Anker, auf dem echten Kopf).
- [x] Bei gewähltem Wasser trifft der Zeiger an der Tränke die Tränke, beim Antippen und beim
  Loslassen nach einem Ziehen. Am Pferd und an der Krippe gibt es mit Wasser keinen Treffer (Regel
  18; Nachweis: Unit-Test hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
  Beleg H8: `hit-volumes.test.js`, „H8, H9“ (Tränke Mitte und Rand; keine Treffer an den 14 Punkten und an der Krippe), „H8: the spot points stay clear of the manger and the trough“ (Kopf in Ruhe, an Krippe, an Tränke) und `spotPointsFrom` „avoids a point whose ray crosses …“.
- [x] Ein Futter, das neben dem Pferd, an der Tränke oder an der Krippe außerhalb des Treffers am
  Kopf losgelassen oder angetippt wird, ergibt keinen Treffer (Regel 18; Nachweis: Unit-Test
  hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
  Beleg H9: `hit-volumes.test.js`, „H8, H9“ (neben dem Pferd, an Krippe und Tränke mit Kopf dort).
- [x] Hält das Pferd den Kopf an Krippe oder Tränke und liegt der Punkt des Loslassens bzw.
  Antippens im Treffer am Kopf, gilt bei gewähltem Futter der Kopf, auch wenn der Punkt zugleich auf
  der Krippe oder der Tränke liegt (Regel 18; Nachweis: Unit-Test hit-volumes.test.js mit Strahlen
  aus closeShot für Pferd und Pony).
  Beleg H10: `hit-volumes.test.js`, „H10“ (20 s Fressen und ein Trinken, je Schritt `mouth` und `horse` am Maul).
- [x] Bei gewählter Mistgabel oder gewähltem Stroh trifft der Zeiger auf dem Boden der Box die Box
  als Ziel (Regeln 21, 23; Nachweis: Unit-Test hit-volumes.test.js mit Strahlen aus closeShot für
  Pferd und Pony).
  Beleg H11: `hit-volumes.test.js`, „H11“ (Einstreu in drei Zuständen, Rückwand `null`).
- [x] Die Treffer folgen der Bewegung des Pferdes: Dreht es den Kopf oder hebt es einen Huf, trifft
  ein Tipp auf den sichtbaren Kopf bzw. Huf weiterhin Kopf bzw. Huf (Regel 19; Nachweis: Unit-Test
  hit-volumes.test.js mit Strahlen aus closeShot für Pferd und Pony).
  Beleg H12: `hit-volumes.test.js`, „H12“ (alle vier Hufe heben, Kopf zur Kamera, 30 s Stehen) und „H1, H12: a tap on a visible leg or hoof hits that leg or hoof“ (je gehobener Huf, auch die abgewandten, ≥ 75 % der sichtbaren Rasterpunkte treffen mit `hoofPick` den Huf).
- [x] Für jede Körperstelle, den Kopf des Pferdes, die Tränke und den Boden der Box lässt sich ein
  Bildschirmpunkt abfragen, an dem ein Tipp genau dieses Ziel trifft. Damit ist prüfbar, dass alle
  Ziele in der Nahansicht erreichbar sind (Regeln 19, 36; Nachweis: Unit-Test hit-volumes.test.js
  mit Strahlen aus closeShot für Pferd und Pony).
  Beleg H13: `hit-volumes.test.js`, „H1, H13“ (`spotPoints`, `anchors().trough`, `anchors().bedding`).
- [x] Aus STA-025b übernommen (Koordinator-Entscheid 2026-12-06): Kein Dekor-Teil aus
  STA-025b schneidet die Treffer-Volumen der Körperstellen, des Mauls, des
  Streichelns, der Krippe, der Tränke und der Einstreu oder die Volumen von Pferd und Pony an ihrem
  Platz (Regeln 19, 36; Nachweis: Unit-Test hit-volumes.test.js gegen decor-plan.js).
  Beleg H14: `hit-volumes.test.js`, „H14“ (Kapseln und Quader gegen `decorParts` und `frontDecorParts`).
- [x] Aus STA-025b übernommen (Koordinator-Entscheid 2026-12-06): Ein Tipp auf ein
  Dekor-Teil bewirkt nichts Eigenes: Er trifft in der Nahansicht das, was die
  Treffer ohnehin liefern (Einstreu oder nichts) (Regel 4; Nachweis: Unit-Test hit-volumes.test.js
  gegen decor-plan.js).
  Beleg H15: `hit-volumes.test.js`, „H15“ (Dekor-Mitten; drei Stufen gleich).
- [x] Aus STA-025b übernommen (Koordinator-Entscheid 2026-12-06): Aus der Kamera der
  Nahansicht (closeShot) trifft ein Sichtstrahl zu jeder der 14 Körperstellen zuerst kein
  Dekor-Teil aus STA-025b; geprüft für jede Box, Pferd und Pony und für die festen freien
  Bildbereiche bei 568 × 320 und 1280 × 800 (Regeln 6, 36; Nachweis: Unit-Test hit-volumes.test.js
  gegen decor-plan.js).
  Beleg H16: `hit-volumes.test.js`, „H16“ (Sichtstrahlen zu den 14 Stellen).

Striche und Ziehen (Strich-Auswertung; aus STA-014a hierher verschoben):
- [x] Loslassen, ohne dass ein Strich gezählt wurde, gilt als Antippen des Ziels unter dem Punkt des
  Loslassens. Einzige Ausnahme ist ein gezogenes Futter (siehe unten) (Regel 23; Nachweis: Unit-Test
  stroke-gesture.test.js mit Test-Zuordnung von Punkten zu Zielen).
  Beleg S1: `stroke-gesture.test.js`, „tap (S1)“.
- [x] Ein Strich zählt, sobald der gedrückte Zeiger auf derselben Körperstelle einen
  zusammenhängenden Mindest-Weg zurückgelegt hat (Spielwert). Er wird in diesem Moment gemeldet,
  nicht erst beim Loslassen. Kleines Zittern auf der Stelle zählt nicht als Strich (Regel 19;
  Nachweis: Unit-Test stroke-gesture.test.js mit Test-Zuordnung von Punkten zu Zielen).
  Beleg S2: `stroke-gesture.test.js`, „strokes (S2, S3, S4)“.
- [x] Gezählt wird der zurückgelegte Weg, nicht die Entfernung vom Startpunkt: Wischt das Kind ohne
  Absetzen hin und her über dieselbe Körperstelle, zählt jeder weitere Mindest-Weg als weiterer
  Strich (Regel 19; Nachweis: Unit-Test stroke-gesture.test.js mit Test-Zuordnung von Punkten zu
  Zielen).
  Beleg S3: `stroke-gesture.test.js`, „strokes (S2, S3, S4)“ (hin und her).
- [x] Wechselt der Zeiger beim Wischen auf eine andere Körperstelle, beginnt der Weg dort neu;
  Striche zählen immer für die Stelle, auf der sie ausgeführt wurden (Regel 19; Nachweis: Unit-Test
  stroke-gesture.test.js mit Test-Zuordnung von Punkten zu Zielen).
  Beleg S4: `stroke-gesture.test.js`, „strokes (S2, S3, S4)“ (Stellenwechsel).
- [x] Ein Ziehen dauert bis zum Loslassen. Der Punkt des Loslassens bestimmt das Ziel, z. B. Kopf
  des Pferdes oder Tränke beim Füttern (Regel 18; Nachweis: Unit-Test stroke-gesture.test.js mit
  Test-Zuordnung von Punkten zu Zielen).
  Beleg S5: `stroke-gesture.test.js`, „drop (S5)“.
- [x] Ein Futter (Heu, Hafer, Karotte, Apfel) gilt als gezogen, wenn das Drücken auf dem Button
  dieses Futters begann oder wenn der gedrückte Zeiger im Bild mindestens den Mindest-Weg eines
  Strichs zurückgelegt hat; dann zählt beim Loslassen nur der Kopf des Pferdes. Sonst ist es ein
  Antippen, und jede Stelle des Pferdes zählt (Regeln 18, 23; Nachweis: Unit-Test
  stroke-gesture.test.js mit Test-Zuordnung von Punkten zu Zielen).
  Beleg S6: `stroke-gesture.test.js`, „food (S6)“.
- [x] Ein Ziehen, das auf dem Button eines Werkzeugs oder Futters beginnt und ins Bild führt, wird
  genauso ausgewertet wie ein Ziehen, das im Bild beginnt: Striche zählen, sobald der Zeiger über
  einer Körperstelle liegt, und der Punkt des Loslassens bestimmt das Ziel. Die Auswertung gibt an,
  auf welchem Button das Ziehen begann (Regel 23; Nachweis: Unit-Test stroke-gesture.test.js mit
  Test-Zuordnung von Punkten zu Zielen).
  Beleg S7: `stroke-gesture.test.js`, „drag from a button (S7, S8)“.
- [x] Drücken und Loslassen auf einem Button, ohne dass der Zeiger ins Bild führt, bleibt ein
  gewöhnlicher Tipp auf diesen Button und ergibt kein Ziel im Bild (Regel 23; Nachweis: Unit-Test
  stroke-gesture.test.js mit Test-Zuordnung von Punkten zu Zielen).
  Beleg S8: `stroke-gesture.test.js`, „drag from a button (S7, S8)“ und `pointer-surface.test.js`, „registerDragStart“ (kein `tap` der Fläche).
- [x] Jeder gezählte Strich wird sofort gemeldet, auch wenn das Spiel gerade noch eine Bewegung
  ausführt; es wird nichts zurückgehalten oder aufgestaut (Regel 23; Nachweis: Unit-Test
  stroke-gesture.test.js mit Test-Zuordnung von Punkten zu Zielen).
  Beleg S9: `stroke-gesture.test.js`, „at once and cancel (S9, S10, S11)“.
- [x] Bricht das Gerät einen Zeiger ab (z. B. durch eine Systemgeste), ergibt das weder ein Antippen
  noch ein Ziel; bis dahin gezählte Striche bleiben gezählt (Regel 23; Nachweis: Unit-Test
  stroke-gesture.test.js mit Ereignisfolgen).
  Beleg S10: `stroke-gesture.test.js`, „at once and cancel“ (Abbruch).
- [x] Maus, Finger und Stift führen bei gleicher Bewegung zu denselben Strichen und demselben Ziel
  (Regel 23; Nachweis: Unit-Test stroke-gesture.test.js mit Ereignisfolgen).
  Beleg S11: `stroke-gesture.test.js`, „at once and cancel“ (Zeigerarten).
- [x] Jeder dafür angemeldete Button lässt bei einem Ziehen, das auf ihm beginnt, kein Scrollen und
  kein Zoomen der Seite und kein Markieren von Text zu, und das Ziehen unterdrückt das
  Standard-Verhalten des Browsers. Geprüft wird das hier per Unit-Test als Eigenschaft der
  Zeiger-Fläche; im Browser weisen es STA-018 bis STA-020 nach (Regeln 23, 36; Nachweis: Unit-Test
  pointer-surface.test.js).
  Beleg S12: `pointer-surface.test.js`, „registerDragStart (STA-014b)“.

## Offene Punkte
- Optik und Gefühl der Trefferflächen (zu große oder zu kleine Fläche an einzelnen Stellen, vor allem
  Mähne, Schweif und die abgewandten Hufe) prüft Zoe am echten Gerät; ~~Mähne und Schweif treffen auf
  dem echten Körper in etwa der Hälfte der Bildpunkte die Nachbarstelle (Hals bzw. Kruppe), Zahlen im
  Anhang der Mini-Spec (Review Runde 1, Reviewer: medium); die Volumen sind Treffer-Konstanten
  in `hit-volumes.js` und leicht nachzustellen.~~ erledigt 2026-12-09 (Nachweis: hit-volumes.test.js
  „hits mane and tail on at least 80 % of the pixels where the real horse shows them“; in
  `hit-volumes.js` gewinnt Mähne gegen neckShoulder und Schweif gegen croup nur beim Filter `spot`
  mit einem Werkzeug, das das Haar bearbeitet (Kamm), wenn der Strahl nahe der Achse der Haar-Kapsel
  läuft; Streicheln und die Körper-Werkzeuge behalten Hals und Kruppe, Tests „keeps neck skin and
  croup skin on the body tools“ und „pets on the visible neck skin“; Zahlen im Anhang der Mini-Spec)
  – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Hinweis an STA-018 bis STA-020: Ein Ziehen, das auf einem angemeldeten Button beginnt, endet mit einem
  `click` am Button (W3C Pointer Events, Abschnitt 10; die Fläche unterdrückt ihn nicht). Er wählt
  dasselbe Futter bzw. Werkzeug noch einmal, ohne Wirkung (Regeln 20, 23); die Oberfläche darf darauf
  nicht anders reagieren als auf den Tipp.~~ erledigt vor 2026-12-09 (Nachweis: `selections/feed.js` `onTap` wählt dasselbe Futter noch einmal ohne Wirkung; STA-018 bis STA-020 sind umgesetzt)
- ~~Die Krippe-Hülle reicht 0,45 m über den Rand (nur für `spotPoints` und Tests), siehe Mini-Spec.~~ erledigt vor 2026-12-09 (Nachweis: Information; die Hülle von 0,45 m ist in der Mini-Spec `STA-014b` dokumentiert)
- Die `spotPoints` der abgewandten Beine liegen auf der Kapsel, nicht immer auf sichtbarem Netz (Review Runde 1, medium); sie sind für H1 gedacht (Tipp dort trifft die Stelle).
  Offen, geprüft 2026-12-09: Der Punkt müsste auf den ersten Treffer des Sichtstrahls mit der
  Haut des echten (geskinnten) Netzes gesetzt werden. Das ist im Spiel ein Strahl gegen das
  Skinning-Netz je Aufruf (`spotPoints` läuft für das Huf-Symbol und die Stall-Oberfläche bei jedem
  Bild), also eine Leistungs- und Entwurfsfrage (Zwischenspeicher, Stufe) und kein
  Nebenbei-Fix; als eigenes Ticket vormerken, falls Zoe das Huf-Symbol am Tablet neben dem Bein sieht.
- ~~Ein langer Strich in einem einzigen `move` (mehr als zwei Mindest-Wege) ergibt mehrere `stroke`-Meldungen
  hintereinander; bei echten Zeigern kommen die Bewegungen so dicht, dass das nur ein Randfall ist.~~ erledigt vor 2026-12-09 (Nachweis: so gewollt, die Strecke zählt als Striche; Randfall ohne Folgen)

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 6, 18, 19, 20, 21, 23, 36; Abschnitt
  „Plattform-Ausprägungen"
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Fachlogik" (Werkzeuge, Körperstellen, Spielwerte), „3D" (Stall-Szene:
  Schnittansicht, Treffer; Pferd: Treffer-Volumen), „Oberfläche" (Zeiger), „Entscheidungen" (rechnerische Treffer), „Tests", „Vorgezogene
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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: Belege H1 bis H16 und S1 bis S12
  oben; `hit-volumes.test.js`, `stroke-gesture.test.js`, `pointer-surface.test.js` im Gate `test`)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: Gate `full` grün – lint, format,
  test, build, smoke; 2 Review-Runden durch frische Opus-Reviewer (Code, Standards), nach Runde 2
  kein blocker/major offen)
- [x] Konzept/Doku nachgezogen (Nachweis: Mini-Spec `docs/specs/pferdestall/STA-014b-koerperstellen-treffer.md` mit Anhang Messwerte; `docs/specs/pferdestall/architecture.md`, Vertrag `pick`/`spotPoints` und „Festlegungen zu Körperstellen-Treffern und Strich-Auswertung"; das Konzept braucht keine Änderung)
- [ ] PR/MR gemerged

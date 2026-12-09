# STA-014a – Zeiger und Box-Treffer (Mini-Spec)

Ticket `docs/features/pferdestall/tasks/STA-014a-web-zeiger-box-treffer.md`; Vertrag: Architektur
„Festlegungen zu Box-Treffer und Zeiger-Fläche" (Stall-Szene), „Oberfläche" (Zeiger), „Tests".

## Outcome

Die Stall-Szene beantwortet `pick(ray, 'box')` mit `{ kind: 'box', box }` oder `null`: jede Box der
Gasse (belegt oder frei, auch halb im Bild), ihr Schild, ihr Pferd/Pony und alle Teile an ihrer Front
treffen genau diese Box; Boden, Dach und Waschplatz treffen nichts; Dekor ändert daran nichts.
`rayAt(x, y)` liefert den Strahl zu einem Bildschirmpunkt. `createPointerSurface` meldet Drücken,
Bewegen, Loslassen, Abbruch und Tipp für Maus, Finger und Stift gleich, ohne Scrollen, Zoomen, Markieren.

## Scope

- In: `src/adapters/view3d/stable/pick-math.js` (neu, rein): Strahl–Quader, Box-Volumen, `pickBox`,
  `rayThroughPixel`. `stable-scene.js`: `pick(ray, filter)` und `rayAt(x, y)` (additiv).
- In: `src/adapters/input/pointer-surface.js` (neu): Tipp, Ziehen-Meldungen, Abbruch, zweiter Zeiger,
  Loslassen außerhalb, kein Scrollen/Zoomen/Markieren.
- In: Kreuzprüfungen aus STA-025b (Teile an der Front treffen die Box; Dekor ohne eigene Wirkung).
- Out (STA-014b): Treffer `spot`, `pet`, `horse`, `mouth`, `trough`, `bedding`, `hit-volumes.js`,
  `spotPoints`, `stroke-gesture.js`, angemeldete Buttons. Out (STA-016a): Bühne, Anbindung an den
  Bildschirm, `stable-pointer.js`, Box-Schilder, CSS. Out: Kamera, Layout-Werte (STA-013a, STA-011).

## Constraints

- MUST: `pick-math.js` ist rein (kein three.js, kein DOM); es liest nur `layout.js` und `stable-camera.js`
  (`CAMERA_FOV`, `HORSE_EXTENTS`). Kein `Date.now()`/`Math.random()`.
- MUST NOT: `layout.js`, `decor-plan.js`, `props.js`, `stable-horses.js`, `stable-camera.js`,
  `src/adapters/view3d/horse/**` ändern; keine Meshes/Geometrie dazu, `STABLE_LIMITS` unverändert.
- MUST: `stable-scene.js` nur additiv (zwei Methoden, Kopfkommentar); bestehende Tests bleiben grün.
- MUST: Mindest-Weg nur aus `TUNING.stable.strokeMinTravel` (kein eigener Spielwert).
- MUST NOT: `stopPropagation` in der Zeiger-Fläche (Audio-Freischaltung und `input-mode.js` hören auf
  `pointerdown`/`pointerup` am Fenster); Listener `passive: false`, sonst wirkt `preventDefault` nicht.
- MUST: Meldungen synchron im Browser-Handler, keine Timer, keine Warteschlange, kein Wissen über
  Spielzustand (R23 „neuer Tipp wirkt sofort").
- Entscheidung: Box-Volumen = ein Quader je Box: `x ∈ [x0 − wall/2, x1 + wall/2]`, `y ∈ [0, railY +
  0,06]` (2,46 m, Oberkante Laufschiene), `z ∈ [−depth, 0,15]` (0,15 = Grenze der Regel `front` in
  `decor-plan.js`). Er umfasst Front, geschlossene Tür mit Riegel, Front-Dekor und die Hüllen von
  Pferd und Pony über dem Boden; daher kein eigenes Pferde-Volumen und unabhängig von der Belegung.
  Über der Laufschiene (Rückwand oben, Decke) trifft nichts. Die Laufschiene der Tür selbst ragt um den
  Weg der Tür (0,13 m, ein schmaler Streifen am oberen Rand) über die Trennwand in den x-Bereich der
  Nachbarbox (hinter Box 8 ins Leere); ein Tipp dort trifft die Nachbarbox bzw. nichts (Test hält die
  Obergrenze 0,13 m fest). Die offene Tür (nur in Abläufen ab
  STA-013b) ragt 6 cm in das Volumen der Nachbarbox; das bleibt so.
- Entscheidung 2026-12-09 (Product Owner, Offene Punkte STA-014a): Die Überstände sind eine bewusste, hingenommene
  Grenze, kein Fehler. Der Streifen der Laufschiene (0,13 m am oberen Rand) und die offene Tür (6 cm) bekommen
  kein nicht-quaderförmiges Volumen und keine gekürzte Schiene. Begründung: Der Streifen liegt am oberen Rand der
  Gasse-Ansicht, wo ein Kind kaum hintippt; die offene Tür gibt es nur in Abläufen, in denen Box-Tipps nichts
  bewirken. Der Test hält die Obergrenze fest; wird sie überschritten, wird er rot.
- Entscheidung: Treffer = erstes Eintreten (kleinstes `t ≥ 0`, Slab-Verfahren); Gleichstand →
  kleinere Box-Nummer. Keine Verdecker nötig: Aus der Gasse (`z ≥ 0,5`) erreicht kein Strahl eine Box
  durch Boden, Decke oder Gassenwand.
- Entscheidung: `pick` hängt nur vom Strahl ab (nicht von Ansicht, Front, Tür, Stufe, Bestand). Filter
  `box` → Treffer; die sechs Filter von STA-014b → `null`; jeder andere (auch fehlend) → `Error`.
  `Ray = { origin, direction }` mit `{x,y,z}`; Richtung muss nicht normiert sein; `THREE.Ray` passt.
- Entscheidung (Architektur ergänzt): `rayAt(x, y)` an der Szene, wie `project` mit Kamera des letzten
  `update` und `renderer.getSize`, Richtung normiert; vor dem ersten `update` `null`. Grund: das Ticket
  verlangt „Box an einem Bildschirmpunkt", und die UI importiert kein three.js.
- Entscheidung Zeiger-Fläche: API und Meldungen wie Architektur „Festlegungen zu Box-Treffer und
  Zeiger-Fläche". `travel` = Weglänge (Summe der Teilstrecken, inkl. Loslass-Punkt). `threshold` =
  `minTravel` × kürzere Seite von `element.getBoundingClientRect()` beim Drücken (bei Größe 0:
  `innerWidth`/`innerHeight` des Fensters). Nur der erste gedrückte Zeiger zählt (ein weiterer, der
  währenddessen gedrückt wird, bleibt auch nach dessen Ende ohne Meldung); Maus nur `button
  === 0`; Bewegen ohne gedrückten Zeiger meldet nichts. `inside` = Punkt im Rechteck UND
  `document.elementFromPoint` liefert das Element oder ein Kind davon (fehlt die Funktion: nur
  Rechteck; `null` → außerhalb), so zählt Loslassen über einem HUD-Button trotz Capture als außerhalb.
  `pointercancel` oder `lostpointercapture` ohne `pointerup` → `cancel`. Capture per
  `setPointerCapture?.()` in `try`; `move`/`up`/`cancel` hört am Fenster des Elements (Capture leitet
  dorthin weiter, ohne Capture kommt das Loslassen außerhalb dort an; keine Doppelzählung).
- Entscheidung „kein Scrollen/Zoomen/Markieren": inline am Element `touch-action: none`,
  `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none` (alte Werte merken,
  `dispose` stellt sie wieder her); `preventDefault` auf jedem `pointerdown` am Element, auf `move` des
  aktiven Zeigers, auf `selectstart`, `dragstart`, `contextmenu`, `gesturestart`/`gesturechange`
  (Safari) und `wheel` mit `ctrlKey` (Pinch am Trackpad) am Element.

## Files

- Owns: `src/adapters/view3d/stable/pick-math.js`, `pick-math.test.js` (neu);
  `src/adapters/input/pointer-surface.js`, `pointer-surface.test.js` (neu, `// @vitest-environment
  jsdom`); in `stable-scene.js` nur `pick`, `rayAt` und Kopfkommentar; in `stable-scene.test.js` nur
  ein neuer Block `describe('box hits in the aisle (STA-014a)')`; Ticket STA-014a (Haken, Nachweise,
  „Offene Punkte"); Anhang „Messwerte" am Ende dieser Spec (nur bei Bedarf).
- Reads: `layout.js`, `stable-camera.js`, `decor-plan.js` (`decorParts`, `frontDecorParts`),
  `props.js` (Riegel-Maße), `stable-horses.js`, `src/domain/sim/tuning.js`, `src/shared/events.js`.
- Forbidden: `layout.js`, `decor-plan.js`, `props.js`, `stable-budget.js`, `stable-camera.js`,
  `src/adapters/view3d/horse/**`, `src/adapters/ui/**`, `src/main.js`, `platform/test-hooks.js`,
  `tests/smoke/**`, `stroke-gesture.js`. Architektur nur bei weiterer Vertragsänderung.

## Tasks

1. Rot/grün `pick-math.js`: `rayHitsAabb(ray, min, max)` (Treffer, Vorbeiflug, hinten, achsparallel, innen = 0).
2. Rot/grün: `boxVolume(box)`/`BOX_VOLUMES` mit den Werten der Entscheidung; lückenlos, ohne Überlappung; falsche Box wirft.
3. Rot/grün: Hüllen von Pferd und Pony (`HORSE_EXTENTS` an `horsePlace`, y ab 0) und `frontDecorParts()` + `x0` im Volumen.
4. Rot/grün: `pickBox(ray)` – erstes Eintreten, Gleichstand → kleinere Nummer, sonst `null`.
5. Rot/grün: `rayThroughPixel(pose, view, x, y)` – Hin und zurück mit `projectToView` (< 1e-6 px).
6. Rot/grün `stable-scene.js`: `pick` – `'box'` trifft, sechs STA-014b-Filter `null`, sonst `Error`.
7. Rot/grün: Instanz-Hüllen von `stable-front-wood`, `-door`, `-bars`, `-rails`, `-front-decor` der Box b in `boxVolume(b)`.
8. Tests V1–V6 schreiben; sie müssen ohne weiteren Code grün sein (sonst Volumen nachschärfen, Schritt 2/3 erneut).
9. Rot/grün: `rayAt` – vor `update` `null`, danach geht `rayAt(project(p))` durch `p` (< 1e-4 m), Richtung normiert.
10. Rot/grün `pointer-surface.js`: Stile und `dispose` (V13 Teil 1).
11. Rot/grün: `down`/`move`/`up`/`tap` mit `travel` und `threshold` (V7, V8).
12. Rot/grün: Abbruch per `pointercancel`/`lostpointercapture` (V9).
13. Rot/grün: zweiter Zeiger, Maus-Tasten, Hover (V10, V12).
14. Rot/grün: Loslassen außerhalb mit `elementFromPoint` und ohne Capture (V11).
15. Rot/grün: `preventDefault` der Browser-Ereignisse (V13 Teil 2).
16. Nach jedem Schritt Gate `fast`; zum Schluss `git merge --no-edit work/sta-013a`, dann Gate `full`.
17. Ticket: Haken mit Nachweis; Messwerte nur in einen Anhang dieser Spec oder den PR.

## Verification

Gemeinsam: Szene `low`, Bestand mit Pferd (Boxen 1, 3, 5, 7), Pony (2, 6), frei (4, 8); Strahlen aus
`aisleShot(layout, b)` zu Weltpunkten oder per `rayThroughPixel` bei 568 × 320 und 1280 × 800.
„Im Bild" = `projectToView` innerhalb der Ansicht. Referenz: Schnittpunkt mit der Ebene `z = 0,15`
liegt in `x`- und `y`-Bereich von `boxVolume(k)` → Box k, sonst `null`. Zeiger-Tests: jsdom,
`getBoundingClientRect`, `elementFromPoint`, `setPointerCapture` gestubbt, `new PointerEvent(…)`.

- V1 (Box genau diese, belegt/frei, Nachbar halb im Bild): `stable-scene.test.js` – Mitte jeder Platte,
  Tür, Gitter von Box b aus `aisleShot(b)` → b; Pixel 8 px vom linken/rechten Rand auf halber Höhe aus
  `aisleShot(b)` → b−1/b+1 (b = 2..7); Box 1 links, Box 8 rechts → `null`.
- V2 (Pferd/Pony): `stable-scene.test.js` – `anchors(b).mouth`, `anchors(b).pet` und Rumpf hinter dem Gitter
  (`horsePlace` + 0,7 m in +x, y 1,3 Pferd / 1,25 Pony) aus `aisleShot(b)` und aus `aisleShot(b±1)`, wo der
  Punkt im Bild ist und die Sichtlinie die Front von Box b kreuzt (sonst verdeckt die Front der Nachbarbox
  den Punkt und der Strahl trifft diese; Referenz wie unten) → b, Pferd und Pony.
- V3 (Schild): `stable-scene.test.js` – `anchors(b).sign` aus `aisleShot(b)`, `aisleShot(b±1)` (wo der Punkt im Bild ist und die Sichtlinie die Front von Box b kreuzt) → b.
- V4 (Boden, Dach, Waschplatz): `stable-scene.test.js` – Gassenboden `(cx, 0, 1,0)` und `(cx, 0, 3,0)`,
  Decke über Gasse `(cx, 3,6, 2,0)` und über Box `(cx, 3,6, −1,5)`, Waschplatz-Boden `(29,3, 0, 1,0)`
  und -Seitenwand `(29,3, 1,5, 0)` aus `aisleShot(8)` → `null`.
- V5 (Brett, Halfter, Haken, Türriegel): `stable-scene.test.js` – Mitten von `frontDecorParts()` + `x0`
  und des Riegels (Maße aus `props.js`) aus `aisleShot(k)` und aus `aisleShot(k±1)`, wo der Punkt im Bild ist und
  die Sichtlinie die Front von Box k kreuzt → k.
- V6 (Dekor ohne eigene Wirkung): `stable-scene.test.js` – für `low`/`medium`/`high` jede Mitte aus
  `decorParts(level)`, die aus `aisleShot(b)` im Bild ist: Ergebnis ist `null` oder `kind: 'box'` und
  gleich der Referenz; Pixel-Raster 24 × 16 aus allen acht `aisleShot` liefert auf allen drei Stufen und
  nach anderem Bestand dieselben Treffer.
- V7 (Tipp vs. Mindest-Weg): `pointer-surface.test.js` – Fläche 568 × 320: Weg 25 px → `up` + `tap` am
  Loslass-Punkt; 26 px (≥ 0,08 × 320 = 25,6) → `up` ohne `tap`; hin und her 15 + 15 px → kein Tipp.
- V8 (sofort): `pointer-surface.test.js` – `tap` ist gemeldet, bevor `dispatchEvent` zurückkehrt; zwei
  Tipps direkt nacheinander → zwei `tap`, keine Timer (`vi.useFakeTimers`, keine ausstehenden).
- V9 (Abbruch): `pointer-surface.test.js` – `pointercancel` bzw. `lostpointercapture` ohne `up` →
  `cancel`, kein `up`, kein `tap`; folgendes `pointerup` desselben Zeigers meldet nichts.
- V10 (zweiter Zeiger): `pointer-surface.test.js` – zweiter `pointerdown`/`move`/`up` während des
  ersten → keine Meldung, kein Einfluss auf `travel`; nach Ende des ersten zählt erst ein neues Drücken.
- V11 (außerhalb): `pointer-surface.test.js` – Loslassen außerhalb des Rechtecks, über einem fremden
  Element (`elementFromPoint` → Button), am Fenster ohne Capture → `up` mit `inside: false`, kein `tap`.
- V12 (Maus = Finger = Stift): `pointer-surface.test.js` – dieselbe Folge mit `mouse`, `touch`, `pen`
  ergibt dieselben Meldungen (bis auf `pointerType`); Maus-Bewegen ohne Taste und rechte Taste → nichts.
- V13 (kein Scrollen/Zoomen/Markieren): `pointer-surface.test.js` – Inline-Stile gesetzt und nach
  `dispose` zurück; `defaultPrevented` für `pointerdown`, `pointermove` beim Ziehen, `selectstart`,
  `dragstart`, `contextmenu`, `gesturestart`, `wheel` mit `ctrlKey`; nach `dispose` keine Meldungen.

## References

- Slab-Verfahren: Williams et al., „An Efficient and Robust Ray–Box Intersection Algorithm", JGT 2005.
- MDN `Element.setPointerCapture()` (Ereignisse folgen dem Element auch außerhalb), MDN „pointercancel"
  und javascript.info/pointer-events (Abbruch durch Browser-Gesten), MDN „touch-action" und
  redblobgames.com/making-of/draggable (`touch-action` am empfangenden Element).
- Projekt: Konzept R4, R23, R36; Architektur „Stall-Szene", „Oberfläche", „Release 2 – reduziertes
  Verhalten", „Vorgezogene Umsetzung"; Mini-Specs STA-012, STA-013a, STA-025.

## Umsetzung (Stand 2026-12-06)

Abweichungen von der ersten Fassung dieser Spec (hier festgehalten, nicht still):

- V2, V3, V5 prüfen die Nachbar-Ansichten nur dort, wo die Sichtlinie die Front der gemeinten Box kreuzt.
  Ein Punkt hinter der Trennwand (z. B. das Maul des Pferdes in Box 3 aus der Gassenansicht von Box 2)
  liegt auf dem Bild hinter der Front der Nachbarbox; dort trifft der Strahl rechnerisch die Nachbarbox,
  und das ist, was das Kind sieht. „Wo im Bild" ist so zu lesen.
- Die Obergrenze der Box-Grenze zwischen zwei Boxen ist `pitch × box − wall/2` (gleiche Zahl für das
  Ende von Box k und den Anfang von Box k+1), damit Rundung keine Lücke lässt.
- Die Laufschiene der Tür überragt das Volumen um 0,13 m (siehe Entscheidung zum Box-Volumen).
- Die Tests schreiben `-webkit-touch-callout` wie die übrigen Stile; jsdom kennt diese Eigenschaft nicht,
  sie wird deshalb dort nicht gelesen.

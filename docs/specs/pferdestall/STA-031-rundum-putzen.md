# STA-031 – Rundum-Ansicht beim Putzen (Mini-Spec)

Ticket `docs/features/pferdestall/tasks/STA-031-web-rundum-ansicht-putzen.md`; Konzept Stall,
Regeln 40 und 41 (neu am 2026-12-10), Teile von 9, 19, 23, 36 und 37. Vertrag: Architektur „Welle 9:
Rundum-Ansicht beim Putzen (STA-031)", dazu „Fachlogik" (Reaktionen), „Stall-Szene" (`pick`,
`setFocus`), „Oberfläche" (HUD, Zeiger, Auswahl-Dateien). Setzt auf STA-019 mit der
„Fehlerbehebung 2026-12-10" auf (`openSpots` im Lesemodell, Regel der offenen Stellen in
`pickHit`).

## Outcome

Bei offener Auswahl „Putzen" dreht ein waagrechtes Wischen auf freier Fläche oder einer der zwei
Buttons „um das Pferd gehen" die Kamera um das stehende Pferd. Alles zwischen Kamera und Pferd ist
weggeschnitten, Nachbarpferde auf der Seite der Kamera sind aus. Jede sichtbare Stelle ist aus
jeder Lage zu treffen. An einer fertigen Stelle sagt das Pferd ehrlich, was noch offen ist: „Hier
ist es schon sauber" (Werkzeug offen; dazu leuchtet die nächste offene Stelle oder der Button zu
ihr auf), „Alles fertig mit diesem Werkzeug" (Werkzeug fertig, Sauberkeit offen) oder „Hier ist
alles sauber" (Sauberkeit nicht offen).

## Entscheidungen

Alle: Entscheidung (Empfehlung übernommen) 2026-12-10.

- Kamera statt Pferd drehen. Das Pferd steht 0,8 m vor der Rückwand, Nachbarboxen liegen an Kopf
  und Schweif; ein drehendes Pferd würde Wände durchdringen, Krippe und Tränke verlören ihren
  Bezug, und die Treffer-Körper (`hit-volumes.js`) müssten mitdrehen. Die Kamera dagegen ist rein
  (`stable-camera.js`), der Rest bleibt.
- Ausblenden mit einer Schnittebene (three.js „local clipping", `material.clippingPlanes`,
  `renderer.localClippingEnabled`). Das Gebäude besteht aus zusammengeführten Meshes je Material
  (`stable-shell`, `stable-wood`, …); einzelne Wände lassen sich nicht ausblenden, ohne die
  Geometrie neu zu bauen. Eine Ebene quer zur Blickrichtung kurz vor dem Pferd schneidet alles
  zwischen Kamera und Pferd weg, kostet je Bildpunkt eine Skalarprodukt-Prüfung und braucht keinen
  neuen Draw Call. Ein Auflösen mit Raster („dither fade", Recherche-Link im Ticket) wäre weicher,
  braucht aber einen eigenen Shader-Teil je Material; nur wenn Zoe den harten Schnitt unruhig
  findet (offener Punkt nach der Abnahme).
- Die Ebene hängt von Anfang an an den Materialien (in der Gasse weit hinter der Kamera, ohne
  Wirkung). So entsteht beim Öffnen von „Putzen" kein neues Shader-Programm und kein Ruckeln beim
  ersten Herumgehen.
- Nicht geschnitten: Boden (`stable-paving`, `stable-rubber`), Einstreu der eigenen Box, das
  eigene Pferd. Krippe und Tränke werden wie die übrige Ausstattung geschnitten (Konzept Regel 40,
  Review-Runde 1: sonst verdeckt die Krippe in der Blickrichtung Kopf das Gesicht). Die Fronten aller
  Boxen außer der eigenen sind Teil des Schnitts; die eigene Front ist in der Nahansicht schon aus
  (`cutAway`).
- Nachbarpferde: Ein Pferd einer anderen Box, dessen Mittelpunkt auf der Seite der Kamera liegt,
  ist aus (`visible = false`); die übrigen bleiben.
- Drehteller-Richtung und Maß: Wischen nach links dreht das Pferd im Bild nach links; die Kamera
  geht dabei zu ihrer Rechten, von der Gasse aus also zum Schweif (das Pferd schaut nach −X, die
  Kamera der Nahansicht nach −Z). Der Gierwinkel `yaw` wächst dabei. Breite des freien Bildes = π.
  So rechnen auch die gängigen Orbit-Steuerungen (three.js OrbitControls, ein Finger dreht).
- Richtung `dir` überall = Richtung im Bild: −1 links (Wischen nach links, Button links,
  ArrowLeft), 1 rechts; `dir = −1` lässt `yaw` wachsen. Die Buttons zeigen gebogene Dreh-Pfeile,
  nicht die geraden Pfeile der Gasse (Konzept Regel 40: sie wirken anders als beim Wechseln der
  Box).
- Vier Blickrichtungen (`yaw` 0 = Gassenseite, π/2 = Schweif, π = Wandseite, 3π/2 = Kopf, jeweils
  modulo 2π). Ein Button führt zur nächsten Blickrichtung in seiner Richtung; liegt die Kamera schon
  auf einer Blickrichtung (Abstand < 0,05 rad), zur folgenden.
- Kein Zustand im Automaten: Der Gierwinkel ist Lage der Kamera, keine Fachregel, und wird nicht
  gespeichert. `application/stable-flow.js` bleibt unverändert (in einer offenen Auswahl wirkt
  `arrow` dort schon heute nicht); die Pfeiltasten meldet `stable-keys.js` bei offener Auswahl
  „Putzen" als `orbit` statt `arrow`, in den anderen Auswahlen bleibt es bei `arrow` ohne Wirkung.
- Druck-Art beim Beginn: auf dem Pferd (Filter `horse` von `pick`) = Putzen; auf einem Button =
  Button; sonst Herumgehen-Kandidat. Ein Kandidat wird zum Herumgehen, sobald er weiter als
  `strokeMinTravel` gezogen ist und dabei mehr waagrecht als senkrecht; dann dreht nur der
  waagrechte Anteil. Ein überwiegend senkrechter Zug und ein Druck unter der Mindeststrecke
  bewirken nichts. Beginnt ein Wischen, während die Kamera gleitet, endet das Gleiten; die Kamera
  folgt ab der aktuellen Lage.
- Zwei neue Reaktionen in `domain/stable/care.js` (Liste `REACTIONS` mit 20 Kennungen; Konzept
  Regel 41, Review-Runde 1): `spotClean` (Stelle fertig, Werkzeug hat noch offene Stellen) und
  `toolClean` (Werkzeug fertig, Sauberkeit noch offen); `alreadyClean` nur noch, wenn die
  Sauberkeit nicht offen ist. Zuordnung in `reactions.js` für alle drei wie bisher `alreadyClean`
  (keine Bewegung, Klang `brush`, kein Staub), je mit eigenem Text.
- Hinweis rein (`orbitHint`): Für jede offene Stelle des Werkzeugs zählt der `yaw`, aus dem die
  Kamera genau auf sie blickt (Winkel ihres Punkts aus `scene.spotPoints(box)` um die Mitte des
  Pferdes). „Im Blick" heißt: ein Strahl von der Kamera zu ihrem Punkt trifft mit `pick` (Filter
  `spot`, Werkzeug, `open`) genau diese Stelle (Konzept Regel 41: nach Regel 40 „Treffen" zu
  treffen; bleibt so, Ticket-Review F-3). Liegt eine offene Stelle im Blick, ist der Hinweis die
  Stelle (bei mehreren die, deren Punkt im Bild dem Punkt der bearbeiteten Stelle am nächsten
  liegt, `dist` in Pixeln; Ticket-Review F-2); ein Ring um ihren Punkt (`scene.project`) leuchtet `hintS`
  lang auf (DOM in der Zeiger-Fläche, kein 3D). Sonst ist der Hinweis der Button mit dem kürzeren
  Drehweg zur nächsten offenen Stelle; gleich lang (Abstand < 0,05 rad) → rechts.

## Scope

- In:
  - `src/domain/stable/care.js` (+ Test): Reaktionen `spotClean` und `toolClean`.
  - `src/adapters/ui/screens/stable/orbit.js` (neu, rein, + Test): `ORBIT_STOPS`, `swipeYaw`,
    `nextStop`, `pressKind`, `orbitIntent`, `orbitHint`.
  - `src/adapters/view3d/stable/stable-camera.js` (+ Test): `orbitShot`, `cutPlane`.
  - `src/adapters/view3d/stable/stable-scene.js` (+ Test): `setOrbit(yaw, { animate })`,
    `orbitYaw()`, Schnittebene an den Materialien, Nachbarpferde aus, `debugState().orbit`.
  - `src/adapters/ui/screens/stable/stable-hud.js`, `stable-layout.js`, `stable-icons.js`,
    `stable-keys.js`, `stable-pointer.js`, `stable-screen.js`, `reactions.js`, `stable-help.js`,
    `selections/groom.js` (je + Test).
  - `src/adapters/ui/i18n/stable.js` (DE + EN), `src/adapters/ui/styles/stable.css`.
  - `src/domain/sim/tuning.js`: `TUNING.stable.orbit` (siehe „Spielwerte").
  - `src/adapters/platform/render-harness.js` (+ Tests): Schritte `groom-orbit`, `groom-orbit-tail`.
  - `tests/smoke/stable-orbit.spec.js` (neu).
  - Architektur „Welle 9", Tabelle „Reaktionen", `REACTIONS` 20; dieses Dokument; Ticket.
- Out: `application/stable-flow.js`, Spielstand, Stellen und Spielwerte des Putzens, Pferde-Modell,
  `hit-volumes.js` (die Treffer bleiben, wie STA-019 sie liefert), Führen (Welle 8).

## Spielwerte (`TUNING.stable.orbit`, nur dort)

| Name | Wert | Bedeutung |
| --- | --- | --- |
| `swipeTurn` | π | Gierwinkel für ein Wischen über die ganze Breite des freien Bildes |
| `stopGlideS` | 0,6 | Gleiten zur nächsten Blickrichtung bzw. zurück in die Nahansicht |
| `tailClearM` | 2,0 | kleinster Abstand der Kamera zur Hinterhand |
| `hintS` | 1,5 | Dauer des Aufleuchtens (Button oder Ring) |
| `cutMarginM` | 1,1 | Abstand der Schnittebene hinter dem nächsten Punkt des Pferdes, ins Pferd hinein (Anpassung 2026-12-11, siehe „Anpassungen bei der Umsetzung") |
| `swipeStripPx` | 44 | kleinste Breite des freien Streifens zum Wischen neben dem Pferd |

Die Mindeststrecke eines Wischens ist `strokeMinTravel` des Strichs (kein eigener Wert).

## Verträge

```js
// orbit.js (pure)
export const ORBIT_STOPS = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]; // aisle, tail, wall, head
swipeYaw(yaw, dx, freeWidth, turn = TUNING.stable.orbit.swipeTurn) -> yaw // yaw - (dx / freeWidth) * turn
nextStop(yaw, dir /* -1 left | 1 right */) -> yaw // unbounded (no jump at 2π); dir -1: yaw grows
pressKind({ onButton, onHorse }) -> 'button' | 'groom' | 'orbit'
orbitIntent(start, now, minTravel) -> 'pending' | 'orbit' | 'none'
orbitHint(yaw, open /* [{ spot, yaw, inView, dist }] */) -> { spot } | { dir: -1 | 1 } | null

// stable-camera.js (pure)
orbitShot(layout, box, size, viewRect, yaw) -> { position, target } // yaw 0 = closeShot
cutPlane(pose, box, size, margin) -> { normal, constant } // three.js Plane form

// stable-scene.js
setOrbit(yaw, { animate = false } = {}) -> boolean // only in the close view of a horse (not in a run); while the camera glides it takes a round yaw (0 with animate: the glide walks back on the circle) or, in the glide of a resize at a side view, any yaw; a side yaw during a glide that flies in from the aisle side returns false (the camera would cross the wall); 0 with animate returns to the nearest whole round
orbitYaw() -> number
orbitSpots(box) -> { centre: { x, z } | null, spots: { [spot]: { x, y, z } } } // for the hint
debugState().orbit -> { yaw, cut: boolean, hiddenHorses: number[], turning: boolean }
```

- `orbitShot`: die Lage der Nahansicht (`closeShot`, Lage und Ziel), um die senkrechte Achse durch
  die Mitte der Eckpunkte des Pferdes (`horseCorners`) um `yaw` gedreht. Bei `yaw = 0` ist sie
  genau `closeShot`; Öffnen und Zurück springen nicht. Liegen dabei nicht alle Eckpunkte des Pferdes
  mit 4 Prozent Rand in `viewRect`, ist der Abstand zur Hinterhand kleiner als `tailClearM` oder
  bleibt kein freier Streifen zum Wischen (siehe „Oberfläche"), rückt die Kamera auf dem Strahl von
  der Mitte nach außen (Schritte von 0,02 m), bis alles gilt; näher heran rückt sie nie.
- `cutPlane`: Normale = waagrechte Blickrichtung von der Kamera zur Mitte des Pferdes; Abstand so,
  dass die Ebene `cutMarginM` hinter dem der Kamera nächsten Eckpunkt des Pferdes liegt (im Pferd;
  das Pferd selbst wird nie geschnitten, es hängt an keinem Material mit Ebene). Was zwischen
  Kamera und Ebene liegt, ist weg. Auf der Gassenseite wirkt die Ebene nicht (siehe `cutEngage`).
- `orbit-cut.js` (neu, rein): `cutEngage(yaw)` (0 auf der Gassenseite, glatt bis 1 ab 0,3 rad, damit
  nichts springt), `blendedCutPlane(pose, box, size, engage)` (die Ebene von 0,5 m hinter der Kamera
  bis an ihren Platz), `hiddenBoxes(pose, box, size, sizes)` (Nachbarpferde, deren Mitte vor der
  Ebene durch den nächsten Punkt des Pferdes liegt) und `UNCUT_MATERIALS` (`paving`, `rubber`; dazu
  ungeschnitten: `bedding`, `manure`, `straw`).
- `orbitHint` liefert `null` nur, wenn das Werkzeug keine offene Stelle hat.
- Zwischenlagen beim Wischen: `setOrbit(yaw)` ohne Gleiten, die Kamera folgt sofort; beim Gleiten
  (`animate: true`) läuft der Winkel in `stopGlideS` von der aktuellen Lage aus; mit der
  Systemeinstellung „Bewegung reduzieren" in `GLIDE.reduced` aus `stable-camera.js` (0,15 s, wie
  beim Wechsel der Box; Konzept Regel 40, Review-Runde 2). Lage und Ziel kommen in jedem Bild aus
  `orbitShot` (kein Gleiten auf der Sehne, das würde das Pferd durchqueren). Ein `setOrbit` ohne `animate` beendet ein laufendes Gleiten.
- `setFocus(box, 'close', …)` mit anderem Rechteck (Drehen des Geräts) behält den Winkel;
  `setFocus` mit anderer Box oder `'aisle'` setzt ihn auf 0.
- Gleiten aus einer Seitenansicht: Die Kamera gleitet nie auf der Sehne (sie läge im Pferd und in der
  Wand). Verlässt `setFocus` die Nahansicht (andere Box oder `'aisle'`) bei einem Winkel ungleich 0,
  geht sie zuerst auf dem Kreis (`orbitShot` in jedem Bild, `stopGlideS`, reduziert `GLIDE.reduced`)
  zur Gassenseite, danach gleitet sie wie sonst; der Schnitt blendet dabei mit dem Winkel aus. Ein
  neues Rechteck bei einem Seitenwinkel (Drehen des Geräts) gleitet ohne die Klemme auf den Gang
  (`glidePose`, `corridor: false`), weil beide Lagen auf dem Kreis liegen.

## Oberfläche

- HUD (`hudPlan`): Bei `view === 'close'` und `selection === 'groom'` ersetzen `orbitLeft` und
  `orbitRight` die Buttons `prev`/`next` (gleiche Plätze in `stable-layout.js`, Variante `arrow`,
  Labels `stable.orbitLeft`/`stable.orbitRight` als `aria-label`, nie ausgegraut). Symbole
  `orbitLeft`/`orbitRight` in `stable-icons.js` (gebogener Dreh-Pfeil, nicht der gerade Pfeil).
- Layout: In jeder Lage bleibt links oder rechts vom Bild des Pferdes ein freier Streifen zum
  Wischen, mindestens `swipeStripPx` breit und so hoch wie die halbe freie Fläche, ohne Button
  (Konzept Regel 36). Das freie Rechteck für `orbitShot` ist dasselbe wie für `closeShot`.
- Zeiger (`stable-pointer.js`): `pressKind` entscheidet beim `down`. `groom`: wie bisher
  (Strich-Auswertung). `orbit`: Die Strich-Auswertung bekommt diesen Druck nicht; nach
  `orbitIntent === 'orbit'` meldet die Zeiger-Fläche jede Bewegung an `swipeYaw`. Ein zweiter Zeiger
  bleibt wie bisher ohne Wirkung.
- Bildschirm (`stable-screen.js`): Beim Öffnen von „Putzen" `setOrbit(0)`; bei `back` aus der
  Auswahl `setOrbit(0, { animate: true })` vor dem Zurück in die Nahansicht; bei `orbit`
  (Button, Taste) `setOrbit(nextStop(…), { animate: true })`. Herumgehen sendet keine Pflege, kein
  Geräusch, keinen Text.
- Auswahl „Putzen" (`selections/groom.js`): Bei `spotClean` aus dem Pflege-Weg ruft sie
  `orbitHint`. Ergebnis `{ dir }`: der Button leuchtet `hintS` lang (`data-hint="true"`, CSS wie
  der Vorschlag des Werkzeugs); `{ spot }`: Ring an der Stelle. Ein beginnendes Herumgehen beendet
  die Spiel-Striche eines Tipps (`ghost.cancel()`), wie ein neuer Druck; die Stelle bleibt fertig.
  Ein Button bzw. eine Pfeiltaste beendet sie nicht.
  Reaktion und gehobener Huf laufen weiter.
- Tasten (`stable-keys.js`): Bei offener Auswahl „Putzen" liefern ArrowLeft/ArrowRight
  `{ type: 'orbit', dir: -1 | 1 }`, sonst wie bisher.
- Texte (DE / EN):
  - `stable.bubble.spotClean`: „Hier ist es schon sauber" / „This spot is already clean".
  - `stable.bubble.toolClean`: „Alles fertig mit diesem Werkzeug" / „All done with this tool" (DE
    am 2026-12-11 gekürzt: der Test `reactions.test.js` begrenzt eine Sprechblase auf 32 Zeichen,
    „Mit diesem Werkzeug ist alles fertig" hat 36).
  - `stable.bubble.alreadyClean` bleibt: „Hier ist alles sauber" / „All clean here".
  - `stable.orbitLeft`: „Pferd nach links drehen" / „Turn the horse to the left"; `stable.orbitRight`:
    „Pferd nach rechts drehen" / „Turn the horse to the right" (für Vorlese-Programme; das Pferd
    steht, das Bild dreht sich wie beim Wischen).
  - `help.stable.touch.orbit`: „Beim Bürsten: neben dem Pferd wischen oder die runden Pfeile – so
    siehst du es von allen Seiten" / „When brushing: swipe beside the horse or use the round
    arrows to see it from all sides".
  - `help.stable.kb.orbit`: „Beim Bürsten: neben dem Pferd ziehen oder Pfeiltasten – um das Pferd
    gehen" / „When brushing: drag beside the horse or use the arrow keys to walk around it".
    („Bürsten" und „brushing" statt „Putzen" und „grooming": der Test `i18n/stable.test.js` N3
    verbietet die Bedürfniswörter in Texten außerhalb von `stable.*`; die Tipps stehen unter
    `help.stable.*`.)

## Tests

- `care.test.js`: `spotClean` an fertiger Stelle mit offenen Stellen des Werkzeugs (Strich und
  Tipp), `toolClean` bei fertigem Werkzeug und offener Sauberkeit, `alreadyClean` bei `grooming ===
  null`; das Pferd bleibt in allen drei Fällen unverändert (die Decke wie bisher), `REACTIONS` 20.
- `orbit.test.js`: `swipeYaw` (Richtung, ganze Breite = π, Breite 0 → unverändert), `nextStop`
  (beide Richtungen, auf und knapp neben einer Blickrichtung, viermal rechts = −2π), `pressKind`,
  `orbitIntent` (waagrecht, schräg, senkrecht, zu kurz), `orbitHint` (im Blick → kleinste `dist`,
  sonst kürzerer Weg, Gleichstand → rechts, über 2π hinweg, keine offene Stelle → `null`).
- `orbit-camera.test.js` (neu statt `stable-camera.test.js`, das allein schon über 30 s braucht):
  `orbitShot(…, 0)` gleich `closeShot`; für 16 Winkel, Pferd und Pony, Box
  1 und 8, 1024 × 768 und 568 × 320: Eckpunkte im Rechteck, Kamera-Höhe `CLOSE_Y`, Höhe des Pferdes
  im Bild 0,8- bis 1,25-fach der Nahansicht, Abstand zur Hinterhand ≥ `tailClearM`, freier Streifen
  zum Wischen. `cutPlane`: alle Eckpunkte des Pferdes und die Einstreu der eigenen Box auf der
  sichtbaren Seite; die Sichtstrahlen von der Kamera zu den 14 Stellen schneiden kein Teil aus
  `stableParts` und `decorParts` und keine Krippe oder Tränke, das auf der sichtbaren Seite der
  Ebene liegt.
- `hit-volumes.test.js`: mit echtem Pferd aus `orbitShot` (Gassenseite, Schweif, Wandseite, Kopf):
  jede Stelle, zu der `spotPoints` einen Punkt gibt, wird dort getroffen und liegt im freien Bereich
  (aus Gasse, Wand und Kopf mindestens 11 von 14); von der Wandseite aus trifft für jede der 14
  Stellen eine Fläche von Bildpunkten genau sie; an den Pixeln, an denen das echte Pferd von der
  Wandseite ein Bein oder einen Huf zeigt, treffen Hufe zu mehr als 75 Prozent und jedes Bein ohne
  Kenntnis der offenen Stellen zu mindestens der Hälfte; mit der vollen Liste offener Stellen eines
  frischen Werkzeugs treffen von der Wandseite `legFR`, `legHR`, `hoofFR`, `hoofHR` und von der
  Gassenseite `legFL` und `legHL` zu mehr als 80 Prozent, alle Hufe zu mehr als 75 Prozent, in allen
  8 Boxen (Zahlen im Anhang); Kern-Regel und Kamera-Abhängigkeit siehe „Anpassungen".
- `stable-scene.test.js`: die Ebene hängt von Anfang an an den Materialien (nicht an Boden und
  Einstreu), `localClippingEnabled`; `setOrbit` setzt Lage und Ebene, blendet Nachbarpferde aus und
  wieder ein, `setFocus` auf andere Box oder `'aisle'` setzt 0, ein anderes Rechteck behält ihn; Gleiten mit und ohne „Bewegung reduzieren", Ende des
  Gleitens durch `setOrbit` ohne `animate`; die Zahl der Shader-Programme ist vor und nach
  `setOrbit(π)` gleich (Ebene von Anfang an gesetzt).
- `stable-hud.test.js`, `stable-layout.test.js`, `stable-keys.test.js`, `stable-pointer.test.js`,
  `stable-screen.test.js`, `reactions.test.js`, `groom.test.js`, `stable-help.test.js`,
  `i18n/stable.test.js`: wie in den Akzeptanzkriterien des Tickets.
- `render-harness*.test.js`: Schritte `groom-orbit` (Box 2, Winkel π) und `groom-orbit-tail`
  (Winkel π/2) in der Tour; Budgets je Stufe.
- Smoke `tests/smoke/stable-orbit.spec.js`, Tablet 1024 × 768 mit Touch und PC mit Maus; ein Block
  `@variant` für 568 × 320. Warum kein Unit-Test reicht: Nur der echte Browser zeigt, dass ein
  echtes Wischen mit Touch-Zeiger die Kamera dreht, ohne dass der Browser scrollt oder zoomt, und
  dass im echten WebGL-Bild die Wandseite ohne Wand vor dem Pferd erscheint (Bildpunkte des Pferdes
  über `__zhfTest.stable()` und ein Bild). Inhalt: Wischen nach links → `debugState().orbit.yaw`
  wächst; Tipp auf `legFR` von der Wandseite → Strich zählt; Zurück → Nahansicht, `yaw` 0. (Die vier
  Drehungen zurück auf die Gassenseite prüfen `orbit.test.js` und `stable-screen.test.js`.)

## Tasks (Reihenfolge für die Umsetzung)

1. Rot→grün: `spotClean` und `toolClean` in `care.js`; `REACTIONS` 20; Architektur-Tabelle
   „Reaktionen".
2. Rot→grün: `reactions.js` und Texte `stable.bubble.spotClean`, `stable.bubble.toolClean` (DE +
   EN).
3. Rot→grün: `orbit.js` (alle reinen Funktionen) und `TUNING.stable.orbit`.
4. Rot→grün: `orbitShot` und `cutPlane` in `stable-camera.js`.
5. Rot→grün: `stable-scene.js` – Ebene an den Materialien von Anfang an, `setOrbit`, `orbitYaw`,
   Gleiten auf dem Kreis, Nachbarpferde, `debugState().orbit`, Programme unverändert.
6. Rot→grün: `hit-volumes.test.js` mit echtem Pferd aus `orbitShot` (nur Test; schlägt er fehl,
   ist das ein Befund für den Koordinator, keine stille Änderung an `hit-volumes.js`).
7. Rot→grün: HUD, Layout, Symbole, Tasten (Buttons `orbitLeft`/`orbitRight`, Pfeiltasten).
8. Rot→grün: Zeiger und Bildschirm (`pressKind`, `orbitIntent`, Wischen, Öffnen, Zurück, Buttons,
   Wischen während des Gleitens).
9. Rot→grün: `groom.js` – Hinweis nach `spotClean` (Button oder Ring), `ghost.cancel()` beim
   Herumgehen.
10. Stall-Tipps (Texte, `stable-help.test.js`).
11. Prüf-Seite: Schritte `groom-orbit`, `groom-orbit-tail`; Budgets je Stufe.
12. Smoke `stable-orbit.spec.js` (mit `@variant`-Block), dann Gates im Umfang von CLAUDE.md.
13. Messung am Tablet (falls ein Gerät da ist), Anhang unten; Nachweise im Ticket je Kriterium.

## Anhang: Messwerte

Leer; wird bei der Umsetzung gefüllt (Dreiecke, Draw Calls, Programme je Stufe in beiden neuen
Schritten; fps am Tablet).

## Anpassungen bei der Umsetzung (2026-12-11)

- `cutMarginM` ist 1,1 und die Schnittebene liegt im Pferd (nicht davor): Bei 0,25 m vor dem Pferd
  blieben Wände und die Krippe im Bild. `cutEngage` (Überblendung über 0,3 rad) und `hiddenBoxes`
  (Rand 0) kommen in `orbit-cut.js`.
- Text `toolClean` (DE): „Alles fertig mit diesem Werkzeug" (32 Zeichen), weil der Test für Sprechblasen
  höchstens 32 Zeichen erlaubt. Die Stall-Tipps sagen „Beim Bürsten:" bzw. „When brushing:" (Wortregel N3).
- Tests der Kamera liegen in `orbit-camera.test.js` statt `stable-camera.test.js`.
- Ein Tipp auf einen Dreh-Button während des Gleitens zählt von der aktuellen Lage (`orbitYaw()`).
- Beim Gleiten zurück in die Gasse (Zurück oder Esc aus einer Seitenansicht) bleiben Schnitt und
  ausgeblendete Nachbarpferde bis zum Ende des Gleitens und blenden dabei aus (`orbit.hold` in
  `stable-scene.js`), damit keine Wand ins Bild springt. `setOrbit` wirkt auch während eines Gleitens
  der Kamera (Größenänderung): Es setzt den Winkel sofort und lenkt das Gleiten auf die Aufnahme dieses
  Winkels um.
- Die Überblendbreite des Schnitts ist `TUNING.stable.orbit.cutEngageRad`; die Dauer des Drehens mit
  „Bewegung reduzieren" ist die des Kamera-Gleitens (`GLIDE.reduced`).
- Die Ebene (Aus-Ebene) liegt nur auf den Materialien des Stalls, nicht auf denen der Pferde;
  `renderer.localClippingEnabled` wird beim Entsorgen zurückgesetzt.
- Treffen der Beine: Ohne die Kern-Regel verlor das nahe Bein mit voller Liste offener Stellen einen
  großen Teil seiner Bildpunkte an das Bein dahinter, von beiden Seiten (Zahlen im Anhang). Eine Regel „abgewandtes Bein
  wächst" in Abhängigkeit von der Kamera brachte nichts: Sie machte das nahe Bein schlechter. Darum
  behält in `hit-volumes.js` das zuerst getroffene Bein den Strahl im Kern seiner Kapsel (`NEAR_CORE`),
  wenn Werkzeug und offene Stellen bekannt sind (Hufe ausgenommen); `FAR_GROW` bleibt wie bisher.
  Die Tests: `hit-volumes.test.js` prüft mit der vollen Liste von der Wandseite die Beine und Hufe
  der rechten Seite über 0,8 und von der Gassenseite die nahen Beine über 0,8 und alle Hufe über
  0,75; Hufe über 0,75 und jedes Bein ab 0,5 ohne Werkzeugwissen. Das abgewandte Bein zeigt nur eine
  dünne Sichel und wird geputzt, sobald das nahe fertig ist (STA-019).

## Anhang: Messwerte (Ergänzung)

Dreiecke, Draw Calls und Programme der Schritte `groom-orbit` und
`groom-orbit-tail` prüft `tests/smoke/stable-harness.spec.js` gegen die Budgets je Stufe; fps am Tablet:
offen für STA-027.

Treffen der Beine und Hufe mit der vollen Liste eines frischen Werkzeugs (Tablet 1024 × 768, alle
8 Boxen, Anteil der Bildpunkte, an denen das echte Pferd die Stelle zeigt und der Tipp sie trifft;
in Klammern die schlechteste Box):

- Wandseite (yaw π): `legFR` 93 Prozent (89), `legHR` 92 (92), `hoofFR` 91 (85), `hoofHR` 82 (81); das
  abgewandte `legFL` 35 (31), `legHL` 55 (55) zeigen nur 158 bzw. 479 Bildpunkte.
- Gassenseite (yaw 0): `legFL` 87 (87), `legHL` 86 (85), `hoofFL` 91, `hoofFR` 100, `hoofHL` 81 (80),
  `hoofHR` 88; das abgewandte `legFR` 46 (33), `legHR` 61 (55).
- Vor der Kern-Regel (Boxen 1 und 2, Tablet): Wandseite `legFR` 53 bis 62, `legHR` 80 bis 83; Gassenseite
  `legFL` 52, `legFR` 66, `legHL` 75, `legHR` 73. Von der Wandseite gingen rund 29 Prozent der
  Bildpunkte von `legFR` an `legFL`. Eine Kamera-abhängige Regel „abgewandtes Bein wächst" gab von der
  Wandseite `legFR` 53 (schlechter als vorher).

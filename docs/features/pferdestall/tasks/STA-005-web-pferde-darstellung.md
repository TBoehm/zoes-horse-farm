---
id: STA-005
title: Pferde-Darstellung – geteilte Geometrie, ruhige Stufe, Pflege-Haken
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [SRT-017]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Im Stall stehen bis zu 8 Pferde gleichzeitig im Bild (Konzept Pferdestall, Regeln 2, 4
und 9). Die Pferde-Darstellung ist bisher für ein einzelnes Reitpferd gebaut.

Welle 1 laut Architektur (PR „Grundlagen"), parallel zu STA-002, STA-003, STA-004 und STA-006.
Dieses Ticket teilt mit keinem von ihnen eine Datei; die Engine und die Szene des Reitplatzes
gehören STA-004 und bleiben hier unberührt. Für das Kind unsichtbar: Reitpferd und Koppel-Pferde
sehen aus wie vorher. „Wie vorher" meint den Stand zu Beginn dieses Tickets (mit SRT-017). Der
Stall, der die neuen Stufen nutzt, kommt mit STA-013 (Stall-Pferde, Prüf-Seite) und STA-016
(Stall-Bildschirm).

Diagnose (Ist):
- Jedes Pferd baut seine eigene Geometrie auf (`createHorse` in
  `src/adapters/view3d/horse/index.js`), auch jedes grasende Pferd der Koppel. Acht Pferde im Stall
  bräuchten achtmal den Grafikspeicher für dieselbe Form.
- Es gibt nur die voll animierte Darstellung. Eine ruhige, eingefrorene Stufe fehlt.
- Das Pferd selbst hat keine feste Hüllkugel: Es wird immer gezeichnet, auch außerhalb des Bildes.
  Nur die Koppel setzt ihren grasenden Pferden von außen eine eigene Hüllkugel
  (`src/adapters/view3d/horse/grazing.js`).
- Für Pflege-Optik (Schmutz, Decke, Sattel) und Pflege-Bewegung gibt es am Pferd keine
  Andockstellen.

Soll:

| | Ist | Soll |
| --- | --- | --- |
| Geometrie | je Pferd eine eigene | geteilt je Größe und Detailstufe, mit Zähler |
| Darstellungs-Stufen | nur voll animiert | „voll" und „ruhig" (eine Pose, eingefroren, vereinfacht) |
| Zeichnen außerhalb des Bildes | Reitpferd immer; Koppel mit eigener Hüllkugel | feste Hüllkugel am Pferd; ruhige Pferde werden außerhalb des Bildes nicht gezeichnet |
| Pflege am Pferd | keine Andockstellen | Haken für Pflege-Optik, Decke, Sattel, Pflege-Haltung und Reaktionen, noch ohne Wirkung |
| Welches Pferd ist voll dargestellt, mit welcher Detailstufe | nicht geregelt | reine Stufen-Regel je Grafikstufe (Regel 9; Architektur, Tabelle „Darstellungs-Stufen") |

Stufen-Regel laut Architektur (Tabelle „Darstellungs-Stufen"):

| | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| Pferd vor der Kamera | voll, niedrige Detailstufe | voll, mittlere Detailstufe | voll, hohe Detailstufe |
| übrige Pferde | ruhig, niedrige Detailstufe | ruhig, niedrige Detailstufe | bewegt, mittlere Detailstufe |

Steht die Kamera vor einer freien Box (Regel 4 erlaubt das), gibt es kein Pferd vor der Kamera:
Dann zählen alle Pferde zu den übrigen.

Die Architektur nennt in derselben Tabelle für die übrigen Pferde auf „Hoch" zusätzlich die halbe
Bildrate. Sie gehört nicht zur Stufen-Regel dieses Tickets: Die Regel liefert nur „bewegt" und die
Detailstufe; die halbe Bildrate ist ein Akzeptanzkriterium von STA-013. Dieselbe Tabelle nennt in
der Zeile „Schatten" einen weichen Schatten-Fleck je Stall-Pferd. Auch er gehört zu STA-013 und
nicht zur Pferde-Darstellung dieses Tickets.

## Ziel
Viele Pferde lassen sich gleichzeitig zeigen, ohne mehr Grafikspeicher für ihre Form und ohne
Rechenaufwand für die Pferde, die gerade nicht im Mittelpunkt stehen. Die Tickets für Pony,
Pflege-Optik und Pflege-Bewegung finden am Pferd feste Andockstellen vor.

## Scope
- In:
  - Regel 9: ruhige, vereinfachte Pferde auf „Niedrig" und „Mittel", alle Pferde bewegt auf „Hoch";
    welche Detailstufe ein Pferd auf welcher Grafikstufe hat; viele Pferde ohne mehr Grafikspeicher
    für ihre Form.
  - Andockstellen am Pferd für Pflege-Optik, Decke, Sattel, Pflege-Haltung und Reaktionen
    (Vorbereitung für die Regeln 15, 17, 22 und 28), noch ohne Wirkung.
  - Module laut Architektur (Abschnitte „Pferd (`view3d/horse/`)" und „Stall-Szene
    (`view3d/stable/`)", Tabelle „Darstellungs-Stufen"):
    - `src/adapters/view3d/horse/geometry-cache.js`: geteilte Geometrie, Schlüssel
      (Teil, Detail, Größe), mit Zähler.
    - `src/adapters/view3d/horse/index.js`: `createHorse({ tier, geometryCache, size })` und
      `setAppearance({ size })` kennen die Größe, lassen vorerst aber nur `horse` zu;
      `setTier('full' | 'calm')`, feste Hüllkugel (`boundingSphere`), Zugriff auf die Knochen
      (`bones`; daran hängt STA-014 die Treffer-Volumen), Haken `setLook`, `setBlanket`, `setTack`,
      `setCare`, `emote` (alle noch ohne Wirkung). `emote(kind)` liefert schon die Dauer der
      Reaktions-Bewegung in Sekunden; in diesem Ticket ist das 0, STA-011 füllt den Haken
      (Architektur, Festlegungen zur Schnittstelle).
    - Datei-Ownership von `horse/index.js` laut Architektur: STA-005 legt alle Haken an. Danach
      füllen STA-009 (Größe `pony`), STA-010 (`setLook`, `setBlanket`, `setTack`) und STA-011
      (`setCare`, `emote`) nacheinander je ihr eigenes Modul (Kette STA-009 → STA-010 → STA-011).
      So hat die Datei zu jeder Zeit genau einen Besitzer.
    - `src/adapters/view3d/stable/stable-lod.js` (rein): `horseTier({ level, box, focusBox })`
      liefert je Pferd Darstellungs-Stufe und Detailstufe.
  - Kennzahlen der Pferde-Darstellung als abrufbare Werte (nicht nur als Text im PR): Dreiecke
    eines Pferdes je Detailstufe, voll dargestellt und ruhig, und welche Geometrie je Größe und
    Detailstufe geteilt wird. STA-012 rechnet damit die Speicher-Abschätzung und die Obergrenzen
    des Stalls. Die Körpermaße des Pferdes ändert dieses Ticket nicht: Sie bleiben die aus SRT-017;
    STA-012 prüft damit Krippe und Tränke am Layout.
  - Tests: Unit-Tests für Stufen-Regel, geteilte Geometrie (Zähler, Freigabe) und Kennzahlen. Die
    bestehenden Tests und Smoke-Tests zu Reitpferd und Koppel bleiben grün. Eine eigene Smoke-Datei
    braucht dieses Ticket nicht: Im Browser ist nichts Neues erreichbar. Stall-Pferde im Bild prüft
    STA-013 über die Prüf-Seite.
- Out:
  - Regel 15 (vereinfacht dargestellte Pferde zeigen keine Bedürfnisse; nur das voll dargestellte
    Pferd zeigt sie): STA-013 gibt den Pflege-Zustand aus dem Bestand nur an die Pferde weiter, die
    ihn zeigen sollen. In diesem Ticket sind die Haken ohne Wirkung; ein Nachweis wäre hier leer.
  - Pony-Körperbau und Größe `pony` (STA-009).
  - Schmutz, Schweiß, nasses Fell, Glanz, Decke und Sattel am Pferd, auch die Decke am ruhig
    dargestellten Pferd (STA-010). Dass ruhig dargestellte Pferde kein nasses Fell zeigen: STA-010
    (Darstellung), STA-013 (welches Pferd welchen Wert bekommt).
  - Fressen, Trinken, Huf geben, Reaktionen (STA-011). Fressen am Heu nur, solange kein Hunger
    offen ist (Regel 9): STA-011 (Bewegung), STA-013 (aus dem Bestand gesetzt).
  - Pferde im Stall anordnen, Kamera, Anwenden der Stufen-Regel beim Wechsel der Box (STA-013).
  - Halbe Bildrate der übrigen Pferde auf „Hoch" (Regel 9; Architektur, Tabelle
    „Darstellungs-Stufen"): STA-013, dort als Akzeptanzkriterium.
  - Weicher Schatten-Fleck unter jedem Stall-Pferd (Architektur, Tabelle „Darstellungs-Stufen",
    Zeile „Schatten"): STA-013. Er ist kein Teil des Pferdes, und die Kennzahlen dieses Tickets
    nennen ihn nicht; STA-013 zählt ihn im Dreiecks-Budget des Pferdes mit. Er hat keine eigene
    Textur und deshalb keinen Anteil in der Speicher-Abschätzung.
  - Treffer-Volumen an den Knochen des Pferdes (STA-014).
  - Speicher-Abschätzung und Budgets des Stalls (STA-012; rechnet mit den Kennzahlen der Pferde aus
    diesem Ticket: Dreiecke je Detailstufe, geteilte Geometrie je Größe und Detailstufe). Nachweis
    mit acht echten Pferden: STA-013.
  - Bedürfnisse am voll dargestellten Pferd und als Symbole (STA-010, STA-011, STA-013, STA-016).

## Design (SSoT)
Kein UI. Es ändert sich nur, wie Pferde intern dargestellt werden; am Bild von Reitpferd und Koppel
ändert sich nichts.

## Akzeptanzkriterien
### Stufen-Regel
- [x] Auf den Grafikstufen „Niedrig" und „Mittel" gilt höchstens ein Pferd als voll dargestellt und
  animiert: das Pferd, vor dessen Box die Kamera steht bzw. dessen Nahansicht offen ist. Alle
  übrigen Pferde gelten als ruhig und vereinfacht (Regel 9). (Nachweis:
  src/adapters/view3d/stable/stable-lod.test.js › horseTier › level low / level medium › keeps only
  the horse in front of the camera full (8 horses) / (3 horses): jede belegte Box als Fokus, genau
  dieses Pferd `full`, alle übrigen `calm` mit Detail `low`. Die Regel nimmt die Box vor der Kamera
  (`focusBox`) entgegen; dass die offene Nahansicht dieselbe Box meldet, wendet STA-013 an)
- [x] Steht die Kamera auf „Niedrig" oder „Mittel" vor einer freien Box, gilt kein Pferd als voll
  dargestellt: Alle Pferde gelten als ruhig und vereinfacht (Regel 9). (Nachweis:
  src/adapters/view3d/stable/stable-lod.test.js › horseTier › level low / level medium › shows no
  full horse in front of a free box, null or undefined (8 horses) / (3 horses))
- [x] Wechselt das Pferd vor der Kamera, gilt auf „Niedrig" und „Mittel" danach das bisherige Pferd
  als ruhig und das neue als voll dargestellt (Regel 9). (Nachweis:
  src/adapters/view3d/stable/stable-lod.test.js › horseTier › level low / level medium › swaps the
  roles when the horse in front of the camera changes (3 to 7))
- [x] Das voll dargestellte Pferd hat auf „Niedrig" die niedrige und auf „Mittel" die mittlere
  Detailstufe (Regel 9). (Nachweis: src/adapters/view3d/stable/stable-lod.test.js › horseTier ›
  level low / level medium › keeps only the horse in front of the camera full (Detail des vollen
  Pferdes gleich der Grafikstufe))
- [x] Auf der Grafikstufe „Hoch" gilt kein Pferd als ruhig: Alle Pferde sind bewegt (Regel 9).
  (Nachweis: src/adapters/view3d/stable/stable-lod.test.js › horseTier › level high › never shows a
  calm horse)
- [x] Auf „Hoch" hat nur das Pferd vor der Kamera die hohe Detailstufe; alle übrigen Pferde haben
  die mittlere Detailstufe. Steht die Kamera vor einer freien Box, hat kein Pferd die hohe
  Detailstufe (Regel 9). (Nachweis: src/adapters/view3d/stable/stable-lod.test.js › horseTier ›
  level high › gives only the horse in front of the camera the high detail / gives no horse the
  high detail in front of a free box)

### Ruhiges Pferd
- [x] Ein ruhiges Pferd steht in einer natürlichen Stand-Pose still: Körper, Beine, Kopf, Ohren,
  Mähne und Schweif bewegen sich nicht (Regel 9). (Nachweis:
  src/adapters/view3d/horse/tiers.test.js › calm tier › stands still: no bone, no vertex and no
  random number moves (600 Bilder mit Halt, Schritt und Grasen: Knochen und Vertices unverändert) /
  is the pose of a new horse at a halt: on its hooves, head up / is the same pose whatever the seed
  / shows one static mesh and nothing that is skinned (Körper, Beine, Kopf, Ohren, Mähne und
  Schweif sind ein einziges starres Mesh))
- [x] Ein ruhiges Pferd wird nicht in jedem Bild neu berechnet: Für seine Pose fällt je Bild keine
  Animations-Rechnung an (Regel 9). (Nachweis: src/adapters/view3d/horse/tiers.test.js › calm tier
  › stands still: no bone, no vertex and no random number moves (kein Zufallswert, kein Knochen,
  kein Huftritt über 600 Bilder) / shows one static mesh and nothing that is skinned (kein
  Skinning, keine Knochen-Textur))
- [x] Ein ruhiges Pferd ist vereinfacht: Es hat nicht mehr Dreiecke als ein Pferd auf der
  Grafikstufe „Niedrig" (Regel 9). (Nachweis: src/adapters/view3d/horse/tiers.test.js › calm tier ›
  costs one draw call and the triangles of the low horse, also with tack (1 Draw Call, 3202
  Dreiecke auf allen drei Detailstufen, mit und ohne Sattelzeug))
- [x] Wechselt ein Pferd zwischen ruhig und voll dargestellt, gibt es keinen sichtbaren Sprung der
  Pose: Die Bewegung beginnt aus der ruhigen Pose heraus und endet in ihr (Regel 9, SRT-Regel 24).
  (Nachweis: src/adapters/view3d/horse/tiers.test.js › transitions between the tiers › glides
  without a jump after standing for 10 s / in the middle of a blink / out of the walk (je Bild
  höchstens 0,1 rad und 0,01 m je Knochen, Ende genau in der ruhigen Pose) / goes back to full at
  once and continues from the calm pose / runs the glide to its end when full is asked for
  meanwhile, and goes on animating. Hinweis: Die Pose springt nicht; ein Fokus-Pferd mit Detail
  „Mittel" oder „Hoch" wechselt beim Umschalten auf das Mesh der Detailstufe „Niedrig" (Regel 9),
  dabei erscheinen die gemalten Beinwickel des Fell-Materials `low` – als bindende Übergabe an
  STA-010 in der Architektur festgehalten)
- [x] Ein ruhiges Pferd, das ganz außerhalb des Bildes steht, wird nicht gezeichnet. Ragt es ins
  Bild, ist es vollständig zu sehen und verschwindet nicht am Bildrand (Regel 9). (Nachweis:
  src/adapters/view3d/horse/tiers.test.js › calm tier › is not drawn outside the view and drawn
  whole at the edge (frustum) (Prüfung mit `THREE.Frustum.intersectsObject`, wie sie der Renderer
  nutzt; vorderster, hinterster, höchster, tiefster und seitlichster Vertex) / shows one static
  mesh and nothing that is skinned (`frustumCulled`, genaue Hüllkugel der gebackenen Geometrie);
  Sichtprüfung der Reviewer an Bildern mit Pferden am Bildrand)

### Geteilte Geometrie
- [x] Acht Pferde derselben Größe und derselben Detailstufe teilen sich die Geometrie: Im
  Grafikspeicher liegt sie einmal, nicht achtmal (Regel 9). (Nachweis:
  src/adapters/view3d/horse/tiers.test.js › shared geometry › gives 8 full horses one geometry
  object and the GPU one upload / gives 8 calm horses one geometry object and the GPU one upload
  (Zähler 8, im GPU-Tracker 1 Geometrie); src/adapters/view3d/horse/geometry-cache.test.js ›
  geometry cache › builds once per key and hands out the same object; Messung im Browser
  (Buchführung von three.js): 8 ruhige Pferde, 1 Geometrie)
- [x] Pferde mit geteilter Geometrie zeigen weiter jedes seine eigene Fellfarbe und sein eigenes
  Kopfabzeichen (Regeln 9, 11). (Nachweis: src/adapters/view3d/horse/tiers.test.js › shared
  geometry › keeps a coat and a marking for each horse / gives each calm horse its own coat too)
- [x] Wird ein Pferd entfernt, bleibt die geteilte Geometrie für die übrigen Pferde erhalten. Erst
  wenn das letzte Pferd entfernt ist, das sie nutzt, ist sie aus dem Grafikspeicher freigegeben
  (Regel 9). (Nachweis: src/adapters/view3d/horse/tiers.test.js › shared geometry › keeps the
  geometry until the last user is gone and frees it exactly once;
  src/adapters/view3d/horse/geometry-cache.test.js › geometry cache › counts the users / frees the
  geometry when the last user lets go, exactly once / ignores a release that has no user or no
  entry)
- [x] Ein Wechsel der Grafikstufe und die Wiederherstellung nach einem Verlust der 3D-Darstellung
  funktionieren mit geteilter Geometrie wie vorher: Danach sind alle Pferde vollständig zu sehen
  (Regel 9, SRT-Regel 4). (Nachweis: src/adapters/view3d/horse/tiers.test.js › context loss with
  shared geometry › draws every horse whole after the restore and never disposes what the loss took
  away / shared geometry › shares the geometry per detail level when the levels differ /
  transitions between the tiers › holds back the full geometries in calm and takes them again for
  the remembered level; src/adapters/view3d/horse/geometry-cache.test.js › geometry cache › does
  not dispose an object that was reported lost before the loss (GPU epoch); unverändert grün:
  src/adapters/view3d/horse/grazing.test.js › grazing horses › releases every geometry and material
  through the release hook (GPU epoch), src/adapters/view3d/world-budget.test.js › grazing horses
  and hoof dust › follows the level: the dust pool and the horses go with a switch to low and back;
  tests/smoke/graphics.spec.js › graphics level switch during a ride (rule 4) › after changing the
  level in both directions the ride stays steerable und › WebGL context loss (rule 4) › the ride
  pauses on loss and can go on after the restore)

### Kennzahlen
- [x] Abrufbar ist, wie viele Dreiecke ein voll dargestelltes Pferd auf jeder Detailstufe und ein
  ruhiges Pferd haben. Die Angaben stimmen mit den gezeichneten Pferden überein (Regel 9).
  (Nachweis: src/adapters/view3d/horse/render-metrics.test.js › HORSE_GEOMETRY › matches the real
  body and tack geometries on every detail level / describes the calm body as the low body without
  the skin attributes und › triangles and draw calls; src/adapters/view3d/horse/tiers.test.js ›
  metrics match the drawn horses › count triangles and draw calls for every tier, detail and tack /
  has the row of the calm body of the baked geometry (voll: 3202 / 8330 / 17316 Dreiecke, ruhig:
  3202))

### Haken für Pflege
- [x] Jedes Pferd nimmt Angaben zu Schmutz, Schweiß und Nässe, zur Decke, zum Sattel, zur
  Pflege-Haltung (Kopf, Fressen, Huf) und zu Reaktionen schon entgegen. Sie lösen keinen Fehler aus
  und ändern in diesem Ticket nichts am Bild (Regeln 15, 17, 22, 28). (Nachweis:
  src/adapters/view3d/horse/tiers.test.js › care hooks › takes any argument and changes nothing on
  a full horse / on a calm horse (`setLook`, `setBlanket`, `setTack`, `setCare`, `emote` mit
  vollständigen, teilweisen, leeren und fehlenden Angaben: kein Fehler; Knochen, Uniform-Werte,
  sichtbare Meshes, Draw Calls und Dreiecke unverändert))
- [x] Jede Reaktion nennt schon die Dauer ihrer Bewegung in Sekunden. In diesem Ticket ist das 0,
  weil sich noch nichts bewegt (Regel 17). (Nachweis: src/adapters/view3d/horse/tiers.test.js ›
  care hooks › names the duration 0 for every reaction on a full horse / on a calm horse)

### Bestehendes bleibt
- [x] Das Reitpferd sieht auf allen drei Grafikstufen aus wie vorher und bewegt sich wie vorher.
  Dreiecke und Draw Calls von Pferd und Reiter sind auf keiner Stufe höher als vorher (SRT-Regeln
  3, 4, 24). (Nachweis: src/adapters/view3d/horse/ride-guard.test.js › riding horse guard (start
  commit) › has the same draw calls and triangles on every level (4 / 5904, 4 / 15782, 4 / 31638) /
  has the same object tree / moves the bones as before (gaitLadder) / (leadChange) / (jump); die
  Sollwerte gelten für den Ausgangs-Commit c13700f (derselbe Test ist dort mit unverändertem Code
  grün); Bildvergleich der Prüf-Seite `dev/horse.html` vor und nach der Änderung: 8 von 8 Bildern
  Byte für Byte gleich (Halt, Galopp, Sprung auf allen Stufen); horse.test.js, continuity.test.js,
  knock.test.js, anatomy-metrics.test.js, poses.test.js und tests/smoke/ride.spec.js unverändert
  grün)
- [x] Die grasenden Pferde der Koppel sehen aus und bewegen sich wie vorher und brauchen nicht mehr
  Grafikspeicher als vorher (SRT-Regeln 3, 4). (Nachweis:
  src/adapters/view3d/horse/ride-guard.test.js › paddock guard (start commit) › has the same
  horses, poses and cost (Lage, Drehung, Posen-Prüfsumme, 3 Draw Calls, 24990 Dreiecke wie bei
  c13700f); src/adapters/view3d/horse/tiers.test.js › shared geometry › has the paddock load one
  geometry for its horses instead of one each (vorher eine je Pferd);
  src/adapters/view3d/horse/grazing.test.js und src/adapters/view3d/world-budget.test.js › grazing
  horses and hoof dust unverändert grün)

## Links
- Konzept: [../concept.md](../concept.md) Regel 9 (dazu 2, 4, 11; Andockstellen für die Regeln 15,
  17, 22, 28)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Pferd (`view3d/horse/`)", „Stall-Szene (`view3d/stable/`)" (Schnittstelle
  `StableHorse`, Tabelle „Darstellungs-Stufen"), „Umsetzungswellen und Datei-Ownership"
  (`horse/index.js`)
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 3, 4, 24
- Vorgänger: [SRT-017](../../springreiten-trainer/tasks/SRT-017-web-pferde-anatomie.md)
- Nachfolger: STA-009 (Pony), STA-010 (Pflege-Optik), STA-011 (Pflege-Bewegung), STA-012
  (Kennzahlen für Abschätzung und Obergrenzen), STA-013 (Stufen-Regel anwenden, halbe Bildrate,
  Schatten-Fleck je Pferd), STA-014 (Treffer-Volumen)
- Gleiche Welle, parallel: STA-002, STA-003, STA-004, STA-006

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: alle 20 Akzeptanzkriterien oben mit
  Test- und Gate-Nachweis abgehakt)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: eigener Lauf von gates.sh full auf
  dem Stand 6762d2d: lint, format, test (1944 von 1944), build und smoke (98 von 98) grün; 3
  Review-Runden durch frische Opus-Reviewer (Code, Standards, Sicht), nach der letzten Runde 0
  blocker/major offen)
- [x] Konzept/Doku nachgezogen (Nachweis: docs/specs/pferdestall/architecture.md, „Festlegungen zur
  Pferde-Darstellung (STA-005)" mit Übergabe an STA-010;
  docs/specs/springreiten-trainer/architecture.md, Verweis bei `createHorse`;
  docs/specs/pferdestall/STA-005-pferde-darstellung.md; am Konzept ändert dieses Ticket keine
  Regel)
- [ ] PR/MR gemerged

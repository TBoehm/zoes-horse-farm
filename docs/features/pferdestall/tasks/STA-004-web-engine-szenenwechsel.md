---
id: STA-004
title: Engine – Stall und Reitplatz nie gleichzeitig im Grafikspeicher
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [SRT-013, SRT-014, SRT-016, SRT-017]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Regel 9 verlangt, dass Stall und Reitplatz nie gleichzeitig im Grafikspeicher liegen.
Das Android-Tablet hat schon zweimal gezeigt, wie knapp der Grafikspeicher ist: Das 3D-Bild
verschwand (SRT-008), und „Mittel" stürzte ab, weil beim Stufenwechsel Neues aufgebaut wurde,
solange das Alte noch belegt war (SRT-013). Ein Stall, der zusätzlich zum Reitplatz im Speicher
liegt, würde dasselbe Problem wieder auslösen.

Welle laut Architektur: 1 (PR „Grundlagen"), parallel zu STA-002, STA-003, STA-005 und STA-006.
Dieses Ticket teilt mit keinem von ihnen eine Datei.

Sichtbar für das Kind: nichts. Den Stall gibt es noch nicht. Zum Nachweis dient eine minimale zweite
Test-Szene, die nur über den Testzugang erreichbar ist und für den späteren Stall steht. Sie ist
schon unter der Kennung des Stalls angemeldet; STA-012 ersetzt später nur diesen einen Eintrag durch
die Stall-Szene. Im Spiel wechselt später nur der Stall-Bildschirm die Szene: beim Öffnen zum Stall
und beim Verlassen zurück zum Reitplatz (STA-016). Alle anderen Bildschirme bleiben unverändert;
außerhalb des Stalls ist immer der Reitplatz aktiv.

Vergleichsbasis: „Vor diesem Ticket" meint überall den Stand des Basis-Branches zu Beginn dieses
Tickets. SRT-016 (Abwurf sichtbar) und SRT-017 (Pferde-Anatomie) ändern das Pferd auf dem Reitplatz
und sind dann schon auf `main`; deshalb stehen beide in depends_on.

| | Ist | Soll |
| --- | --- | --- |
| Szenen | Die Engine baut beim Start genau eine Welt (Reitplatz mit Pferd) und hält sie dauerhaft im Grafikspeicher | Die Engine kennt mehrere Szenen und hält höchstens eine im Grafikspeicher |
| Wechsel | gibt es nicht | Erst wird die verlassene Szene freigegeben, dann die Zielszene aufgebaut |
| Wechsel angefordert, während ein anderer läuft | gibt es nicht | Die Wechsel laufen nacheinander; am Ende ist die zuletzt angeforderte Szene aktiv |
| Verlust der 3D-Darstellung | fest mit dem Reitplatz verdrahtet | gilt für die Szene, die gerade aktiv ist; ein Verlust mitten im Wechsel lässt den Wechsel nicht hängen |
| Automatik | misst beim Reiten | misst weiter nur beim Reiten; die aktive Szene nutzt die geltende Stufe |

## Ziel
Die Engine kann zwischen dem Reitplatz und einer zweiten Szene wechseln, ohne dass je beide im
Grafikspeicher liegen, und sie übersteht dabei den Verlust der 3D-Darstellung, auch mitten im
Wechsel. Für das Kind bleibt das Reiten unverändert; der Stall (STA-012, STA-016) kann danach
gefahrlos dazukommen.

## Scope
- In:
  - Regel 9 (Teile): Stall und Reitplatz nie gleichzeitig im Grafikspeicher; Freigabe vor Aufbau;
    die aktive Szene nutzt die geltende Grafikstufe; keine Messung und kein Umstufen außerhalb des
    Reitens.
  - Regel 9 (Teil „nie gleichzeitig", mehrere Anforderungen): Wird ein Wechsel angefordert, während
    ein anderer noch läuft, laufen die Wechsel nacheinander. Nie liegen beide Szenen im
    Grafikspeicher, am Ende ist die zuletzt angeforderte Szene aktiv, und jede Anforderung meldet
    ihr Ende oder einen Fehler (Architektur, „Engine: Szenen-Slots").
  - Regel 10 (Teile): Verlust und Wiederherstellung der 3D-Darstellung gelten für die aktive
    Szene; Folgen für die Grafikstufe wie SRT-Regel 4. Der Hinweis, die Grafik niedriger zu
    stellen (manuell gewählte Stufe über Niedrig), wird hier nur vorgemerkt.
  - Regel 10 (Teil „auch während der Stall geladen wird"): Geht die 3D-Darstellung mitten im
    Szenenwechsel verloren (verlassene Szene schon freigegeben, Zielszene noch im Aufbau), wird der
    Wechsel nach der Wiederherstellung zu Ende geführt; `useScene` löst erst danach auf. Kommt die
    Darstellung nicht zurück oder schlägt der Aufbau fehl, lehnt `useScene` ab. „Kommt nicht
    zurück" heißt: nicht innerhalb der Wartezeit des bestehenden Wiederherstellungs-Wächters
    (`createRestoreWatchdog`), nach der das Spiel beim Reiten „Bitte lade die Seite neu" zeigt. Es
    gibt dafür keine zweite, eigene Wartezeit.
  - Beim Start ist wie bisher der Reitplatz aktiv. Kein bestehender Bildschirm fordert eine Szene
    an: Hauptmenü, `ride-screen.js` und „Mein Pferd" werden dafür nicht geändert.
  - Module: `view3d/scene-slot.js`, `view3d/arena-scene.js` (der Reitplatz als Szenen-Modul),
    Umbau `view3d/engine.js` (`useScene`, `engine.scene`, `engine.stable`, Ereignis `sceneChanged`,
    Freigabe über `evictGpu`, Verlust und Wiederherstellung unabhängig von der Szene).
  - Anmeldung der Szenen (Architektur, „Engine: Szenen-Slots"): Die Szenen sind in
    `scene-slot.js` in einer Tabelle angemeldet, unter den Kennungen `arena` (Reitplatz) und
    `stable`. Unter `stable` meldet dieses Ticket eine kleine Test-Szene an. `stable` ist schon die
    Kennung des späteren Stalls: `useScene('stable')` und `engine.stable` liefern, was dort
    angemeldet ist. STA-012 ersetzt nur diesen Eintrag durch die Stall-Szene; `engine.js` wird
    dafür nicht mehr geändert.
  - Die Test-Szene ist minimal, erfüllt die Schnittstelle einer Szene (`SceneModule` der
    Architektur) und ist nur über den Testzugang erreichbar. Sie steht für die zweite Szene der
    Engine, bis STA-012 ihren Eintrag ersetzt. Ihr Aufbau liegt bei ihrem Eintrag in
    `scene-slot.js` (keine eigene Datei) und entfällt mit dem Ersetzen.
  - Testhaken in `platform/test-hooks.js`: `gpuMemory()` und ein Zugang zum Szenenwechsel (zur
    zweiten Szene und zurück, über die Kennungen `stable` und `arena`). Die Datei ändern laut
    Architektur nacheinander dieses Ticket, danach STA-013 (Einstieg `harness=stable`: meldet die
    Prüf-Seite `render-harness.js` als Bildschirm an und öffnet sie unmittelbar nach dem Start
    anstelle des Startbildschirms; der Einstieg liegt ganz in `test-hooks.js`, `src/main.js`
    bleibt unverändert) und danach STA-016 (`stable()`, `stableEnter()`); spätere Tickets ändern
    sie nicht. In Welle 1 ändert sie nur dieses Ticket.
  - `engine.world` und `engine.horse` bleiben für den Ride-Screen und „Mein Pferd" nutzbar. Alle
    bestehenden Grafik-Smokes (`graphics.spec.js`, `graphics-crash.spec.js`,
    `graphics-upgrade.spec.js`) bleiben grün.
  - Eigene Smoke-Datei `tests/smoke/graphics-scenes.spec.js` (Wechsel hin und zurück, zehn
    Wechsel, Verlust in der zweiten Szene und mitten im Wechsel, Wechsel während eines laufenden
    Wechsels). Kein anderes Ticket der Welle 1 ändert diese Datei. Der Smoke-Test hängt nicht vom
    Inhalt der zweiten Szene ab: Er bleibt gültig und grün, wenn STA-012 die Test-Szene durch die
    Stall-Szene ersetzt (der Wechsel über den Testzugang bleibt dabei bestehen, mit denselben
    Kennungen). Er wartet auf das gemeldete Ende eines Wechsels, nicht auf feste Zeiten.
  - Datei-Ownership: `engine.js` gehört laut Architektur diesem Ticket; `scene-slot.js` und
    `arena-scene.js` sind neu. In `scene-slot.js` ändert danach nur STA-012 den Eintrag `stable`.
    `test-hooks.js` ändern nacheinander dieses Ticket, STA-013 und STA-016 (siehe oben).
    `src/main.js` ändert dieses Ticket nicht: Die Engine entsteht in `engine.js`, und der
    Testzugang erreicht sie über die Dienste der App.
  - SRT-Konzept anpassen: Regel 4 (Stall und Reitplatz liegen nie gleichzeitig im Grafikspeicher).
    Regel 4 ist auf drei Tickets verteilt, die nacheinander laufen: Dieses Ticket ergänzt nur
    diesen Satz und lässt die übrigen Sätze der Regel stehen. Danach ergänzen STA-012 (die
    Speicher-Abschätzung gilt auch für den Stall) und STA-016 (Verlust der 3D-Darstellung im
    Stall, Bildraten-Anzeige im Stall) je ihre Sätze.
- Out:
  - Stall-Szene (Gasse, Boxen, Waschplatz) und Speicher-Abschätzung des Stalls samt Anpassung von
    SRT-Regel 4 dazu: STA-012. STA-012 ersetzt dafür nur den Eintrag `stable` in `scene-slot.js`.
  - Prüf-Seite des Stalls (`render-harness.js`) und ihr Einstieg `harness=stable`, der ganz in
    `test-hooks.js` liegt: STA-013 (Ergänzung der Prüf-Seite: STA-024, ohne Änderung an
    `test-hooks.js`). Testhaken des Stalls (`stable()`, `stableEnter()`): STA-016.
  - Pferde mit geteilter Geometrie und ruhiger Stufe: STA-005. Stall-Pferde, Kamera, Bewegung
    aller Pferde auf „Hoch": STA-013.
  - Wer im Spiel wann die Szene wechselt: nur der Stall-Bildschirm, beim Öffnen (Schleier, Stall
    laden) und beim Verlassen (Schleier, Reitplatz laden, Ziel öffnen): STA-016. Die neuen Wege in
    den Stall und aus dem Stall (Wahl nach „Reiten", „Zum Stall", „Zurück" aus der
    Parcours-Auswahl) nutzen denselben Weg: STA-021.
  - Stall-Bildschirm mit Schleier während des Wechsels, Absturzschutz im Stall, Hinweis-Ebene bei
    Verlust der 3D-Darstellung (auch während der Stall geladen wird und wenn der Wechsel einen
    Fehler meldet), „im selben Zustand weiter bedienbar", Bildraten-Anzeige im Stall, dazu die
    Anpassung von SRT-Regel 4 für diese Teile: STA-016.
  - Anzeige des vorgemerkten Hinweises, die Grafik niedriger zu stellen, in der Hinweis-Ebene des
    Stalls: STA-016. Beim Reiten zeigt ihn der Reit-Bildschirm wie bisher.
  - Folgen eines Verlusts für laufendes Trockenführen, Abspritzen und einen laufenden Einzug
    (Regel 10): STA-003 (Navigation), STA-020, STA-022.
  - Mindestens 50 fps im Stall, Messung am Gerät: STA-024.

## Design (SSoT)
Kein UI. Die zweite Szene ist eine Test-Szene ohne Bedienelemente; den Schleier während des
Wechsels und die Hinweis-Ebene (auch für einen Fehler beim Wechsel) zeigt später der
Stall-Bildschirm (STA-016).

## Akzeptanzkriterien
„Zweite Szene" meint die Test-Szene dieses Tickets; sie steht für den späteren Stall. „Vor diesem
Ticket" meint den Stand des Basis-Branches zu Beginn dieses Tickets (mit SRT-016 und SRT-017).
Geprüft wird über den Testzugang.

Wechsel:

- [x] Beim Wechsel vom Reitplatz zur zweiten Szene ist der Reitplatz aus dem Grafikspeicher
  freigegeben, bevor die zweite Szene dort aufgebaut wird. Zu keinem Zeitpunkt des Wechsels liegen
  beide gleichzeitig im Grafikspeicher (Regel 9). (Nachweis: src/adapters/view3d/scene-slot.test.js
  › createSceneSlot switching › frees, announces, builds, activates and announces in this order; ›
  never lets two scenes hold GPU objects; tests/smoke/graphics-scenes.spec.js › S1 (Grafikspeicher
  beim Ereignis `sceneEvicted` frei, bevor die zweite Szene aufgebaut wird))
- [x] Nach dem Wechsel liegen vom Reitplatz (samt Pferd, Reiter, Hindernissen und Umgebung) keine
  Geometrien und keine Texturen mehr im Grafikspeicher (Regel 9). (Nachweis:
  src/adapters/view3d/arena-scene.test.js › giving the arena back › leaves nothing on the GPU and
  disposes every texture, at every level; › also frees what a downgrade from high to low detached
  from the scene; src/adapters/view3d/world-budget.test.js › gpuObjects after a downgrade;
  tests/smoke/graphics-scenes.spec.js › S1 (Niedrig) und S4 (Mittel): nach der Freigabe 0 Geometrien
  und kein Programm der Szene; höchstens eine Textur bleibt, die DFG-Tabelle von three.js, die zu
  keiner Szene gehört)
- [x] Beides gilt genauso für den Rückweg von der zweiten Szene zum Reitplatz (Regel 9). (Nachweis:
  src/adapters/view3d/scene-slot.test.js › createSceneSlot switching › goes back without building
  the scene a second time (Freigabe vor Aktivierung); › test scene (replaced by STA-012) › puts
  geometries and a texture on the GPU and gives all of them back;
  tests/smoke/graphics-scenes.spec.js › S1 (Rückweg: Grafikspeicher bei `sceneEvicted` frei))
- [x] Nach dem Rückweg zeigt der Reitplatz dasselbe wie vor dem Wechsel: die geltende Grafikstufe
  (ohne Verlust dazwischen dieselbe wie vorher), dieselben Hindernisse, dasselbe Pferd mit seinem
  Aussehen. Es lässt sich sofort reiten (Regel 9). (Nachweis: tests/smoke/graphics-scenes.spec.js ›
  S1 (Stufe und Hindernisse wie vorher, Bildprobe, Reiten direkt danach);
  src/adapters/view3d/scene-slot.test.js › goes back without building the scene a second time
  (dieselbe Instanz von Welt und Pferd, das Aussehen bleibt am Pferd);
  src/adapters/view3d/arena-scene.test.js › looks the same after the next compile as before it was
  given back. Das Fell wird im Browser nicht eigens verglichen)
- [x] Nach zehn Wechseln hin und zurück liegt nicht mehr im Grafikspeicher als nach dem ersten Hin
  und Zurück: Die Zahl der Geometrien, Texturen und Shader-Programme wächst nicht (Regel 9).
  (Nachweis: tests/smoke/graphics-scenes.spec.js › S1: nach zehn weiteren Hin-und-Zurück sind
  Geometrien, Texturen, Programme und Schatten-Programme je ≤ dem Stand nach dem ersten Hin und
  Zurück)

Grafikstufe:

- [x] Die zweite Szene wird in der Grafikstufe dargestellt, die gerade gilt: die beim Reiten
  automatisch erreichte oder die eingestellte (Regel 9). (Nachweis:
  src/adapters/view3d/scene-slot.test.js › activates with setQuality(preset, { gpu: true }) and the
  preset it is given then; › waits for the restore before it activates and uses the preset of that
  moment; src/adapters/view3d/engine.js: `currentPreset()` liefert das Preset der geltenden Stufe
  (`fitFor(level)`) samt ihrer Auflösung; tests/smoke/graphics-scenes.spec.js › S3 (Niedrig nach dem
  Verlust), S4 (Mittel). Die Test-Szene hat selbst keinen stufenabhängigen Inhalt; den bringt
  STA-012)
- [x] Solange die zweite Szene aktiv ist, misst die Automatik nicht und stuft nicht um, auch nicht
  bei dauerhaft niedriger oder dauerhaft hoher Bildrate (Regel 9). (Nachweis:
  src/adapters/view3d/scene-slot.test.js › measuresRiding › is true only while measuring, in the
  arena, with no switch running; tests/smoke/graphics-scenes.spec.js › S2 (dauerhaft hohe Bildrate:
  Stufe und Spielstand bleiben Niedrig, 0 gemessene Sekunden), S3 (dauerhaft niedrige Bildrate:
  Stufe bleibt Mittel, 0 gemessene Sekunden))
- [x] Nach dem Rückweg zum Reitplatz misst die Automatik beim Reiten wieder wie bisher. Bilder aus
  der Zeit in der zweiten Szene und aus dem Wechsel zählen nicht mit (Regel 9, SRT-Regel 4).
  (Nachweis: tests/smoke/graphics-scenes.spec.js › S2 (gemessene Zeit bleibt 0 bis zur Rückkehr und
  wächst erst wieder auf dem Reitplatz); src/adapters/view3d/scene-slot.test.js › measuresRiding
  (ein laufender Wechsel zählt nicht); src/adapters/view3d/engine.js verwirft bei `sceneChanged` die
  laufende Messung (`interruptQuality`); tests/smoke/graphics-upgrade.spec.js unverändert grün)

Verlust der 3D-Darstellung:

- [x] Geht die 3D-Darstellung verloren, während die zweite Szene aktiv ist, zeigt das Spiel nach der
  Wiederherstellung wieder die zweite Szene, vollständig (Regel 10). (Nachweis:
  tests/smoke/graphics-scenes.spec.js › S3: nach der Wiederherstellung ist `stable` aktiv, es werden
  Bilder gezeichnet, die Szene hat wieder Programme im Grafikspeicher, keine Fehler- oder
  WebGL-Meldung)
- [x] Die Folgen für die Grafikstufe sind dabei dieselben wie beim Reiten: Bei „Automatisch" geht
  die Stufe auf Niedrig und ist gespeichert, und die Stufe, auf der der Verlust geschah, ist für das
  Hochstufen gesperrt (gespeichert, bis „Automatisch" neu gewählt wird): Die Automatik stuft beim
  Reiten danach nicht wieder auf sie hoch. Bei manuell gewählter Stufe über Niedrig bleibt die
  Stufe, und der Hinweis, die Grafik niedriger zu stellen, ist vorgemerkt. Ein Verlust im
  Hintergrund oder kurz nach der Rückkehr ändert nichts: keine andere Stufe, keine Sperre, kein
  Hinweis (Regel 10, SRT-Regel 4). (Nachweis: tests/smoke/graphics-scenes.spec.js › S3 (Automatik,
  Verlust in der zweiten Szene: Niedrig gespeichert, Mittel gesperrt, kein Hinweis), S4 (manuell
  Mittel: Stufe bleibt, Hinweis erscheint beim Weiterreiten; die Verluste liegen dort auf dem
  Reitplatz und im Wechsel); der Stufen-Block im Verlust-Handler von src/adapters/view3d/engine.js
  ist gegenüber c13700f unverändert und hängt nicht von der Szene ab;
  src/adapters/view3d/quality-upgrade.test.js › nextUpgradeLevel › never goes to a blocked level,
  and does not jump over it; src/adapters/view3d/quality.test.js › levelAfterContextLoss
  (Hintergrund, kurz nach der Rückkehr), beide unverändert)
- [x] Nach einem Verlust in der zweiten Szene und der Wiederherstellung funktioniert der Rückweg zum
  Reitplatz: Der Reitplatz ist vollständig da, in der dann geltenden Grafikstufe, und es lässt sich
  reiten (Regel 10). (Nachweis: tests/smoke/graphics-scenes.spec.js › S3: Rückweg nach dem Verlust,
  Grafikspeicher dazwischen frei, Stufe Niedrig, Bildprobe, Reiten)
- [x] Geht die 3D-Darstellung beim Reiten verloren, verhält sich das Spiel wie vor diesem Ticket:
  Pause, Wiederherstellung, weiterspielbar, dieselben Folgen für die Grafikstufe (SRT-Regel 4).
  (Nachweis: tests/smoke/graphics.spec.js › WebGL context loss (rule 4) › the ride pauses on loss
  and can go on after the restore und tests/smoke/graphics-crash.spec.js, beide unverändert und
  grün; tests/smoke/graphics-scenes.spec.js › S4 (Verlust beim Reiten, Wiederherstellung, wieder
  Bilder); Stufen-Block im Verlust-Handler von src/adapters/view3d/engine.js unverändert)

Verlust der 3D-Darstellung mitten im Wechsel:

- [x] Geht die 3D-Darstellung verloren, nachdem die verlassene Szene freigegeben ist und bevor die
  Zielszene fertig aufgebaut ist, wird der Wechsel nach der Wiederherstellung zu Ende geführt:
  Danach ist die Zielszene vollständig aktiv, nicht die verlassene Szene und kein leeres Bild (Regel
  10). (Nachweis: src/adapters/view3d/scene-slot.test.js › createSceneSlot with a lost context ›
  waits for the restore before it activates and uses the preset of that moment; › activates again
  when the context is lost while the shaders compile; › activates again when loss and restore both
  happen while the shaders compile; tests/smoke/graphics-scenes.spec.js › S4 (nach der
  Wiederherstellung ist die Zielszene aktiv und zeichnet))
- [x] Das gilt in beiden Richtungen: vom Reitplatz zur zweiten Szene und zurück. Nach dem Rückweg
  lässt sich reiten (Regel 10). (Nachweis: tests/smoke/graphics-scenes.spec.js › S4: Verlust bei
  `sceneEvicted` auf dem Weg zur zweiten Szene und auf dem Rückweg, danach Bildprobe und Reiten)
- [x] Der Wechsel meldet sein Ende erst, wenn die Zielszene nach der Wiederherstellung vollständig
  aktiv ist, nicht schon beim Verlust (Regel 10). (Nachweis: src/adapters/view3d/scene-slot.test.js
  › waits for the restore before it activates and uses the preset of that moment (Promise offen bis
  `contextRestored()`); tests/smoke/graphics-scenes.spec.js › S4 (Anforderung `pending` und keine
  aktive Szene, solange die Darstellung verloren ist; `done` erst danach))
- [x] Die Folgen für die Grafikstufe sind dieselben wie bei jedem anderen Verlust: Bei „Automatisch"
  geht die Stufe auf Niedrig und ist gespeichert, die Zielszene erscheint in dieser Stufe, und die
  Stufe, auf der der Verlust geschah, ist für das Hochstufen gesperrt (gespeichert, bis
  „Automatisch" neu gewählt wird): Die Automatik stuft beim Reiten danach nicht wieder auf sie hoch.
  Bei manuell gewählter Stufe über Niedrig bleibt die Stufe, und der Hinweis, die Grafik niedriger
  zu stellen, ist vorgemerkt. Ein Verlust im Hintergrund oder kurz nach der Rückkehr ändert Stufe,
  Sperre und Hinweis nicht; der Wechsel wird auch dann zu Ende geführt (Regel 10, SRT-Regel 4).
  (Nachweis: src/adapters/view3d/scene-slot.test.js › activates again when the context is lost while
  the shaders compile (Zielszene mit dem dann geltenden Preset; der Slot führt jeden Wechsel zu
  Ende, gleich wie der Verlust gewertet wird); tests/smoke/graphics-scenes.spec.js › S4 (manuell
  Mittel: Stufe bleibt, Hinweis beim Weiterreiten), S3 (derselbe, unveränderte Stufen-Block bei
  Automatik: Niedrig gespeichert, Mittel gesperrt); src/adapters/view3d/quality.test.js ›
  levelAfterContextLoss und src/adapters/view3d/quality-upgrade.test.js › nextUpgradeLevel
  unverändert. Automatik mit Verlust mitten im Wechsel läuft nicht als eigener Browser-Ablauf; der
  Nachweis setzt sich aus diesen Teilen zusammen)
- [x] Auch nach einem Verlust mitten im Wechsel liegt von der verlassenen Szene nichts im
  Grafikspeicher, und es liegt dort nicht mehr als nach einem Wechsel ohne Verlust auf derselben
  Grafikstufe (Regeln 9, 10). (Nachweis: tests/smoke/graphics-scenes.spec.js › S4: Grafikspeicher
  bei jedem `sceneEvicted` frei; nach dem Wechsel mit Verlust Geometrien, Texturen und Programme der
  Szene je ≤ dem Wert desselben Wechsels ohne Verlust auf Mittel;
  src/adapters/view3d/resilience.test.js › detachFromLostContext › lets the epoch release the object
  normally after the restore)
- [x] Kommt die 3D-Darstellung nach einem Verlust mitten im Wechsel nicht innerhalb der Wartezeit
  zurück, nach der das Spiel beim Reiten „Bitte lade die Seite neu" zeigt, meldet der Wechsel einen
  Fehler, statt ohne Ende zu warten (Regel 10). (Nachweis: src/adapters/view3d/scene-slot.test.js ›
  gives up after the time of the restore watchdog, and works again afterwards (nach 7999 ms offen,
  nach 8000 ms Fehler); src/adapters/view3d/scene-slot.js nutzt `createRestoreWatchdog` ohne eigene
  Wartezeit, denselben Wächter wie src/adapters/ui/screens/ride-screen.js;
  src/adapters/view3d/resilience.test.js › createRestoreWatchdog › waits about 8 s by default)
- [x] Schlägt der Aufbau der Zielszene fehl, meldet der Wechsel ebenfalls einen Fehler (Regel 10).
  (Nachweis: src/adapters/view3d/scene-slot.test.js › createSceneSlot failures › rejects when the
  build throws, and builds again with the next request; › frees the target and has no active scene
  when the activation throws without a loss)

Wechsel angefordert, während ein anderer läuft:

- [x] Wird ein Wechsel angefordert, während ein anderer noch läuft (z. B. zurück zum Reitplatz,
  solange die zweite Szene noch aufgebaut wird oder nach einem Verlust auf die Wiederherstellung
  wartet), liegen auch dann zu keinem Zeitpunkt beide Szenen gleichzeitig im Grafikspeicher (Regel
  9). (Nachweis: src/adapters/view3d/scene-slot.test.js › runs four requests made without waiting in
  order, one scene on the GPU at a time; › keeps a request made while it waits for the restore in
  line; tests/smoke/graphics-scenes.spec.js › S1 (Grafikspeicher bei jedem `sceneEvicted` frei) und S4 (auch über einen Verlust hinweg); der frühere Smoke S5 entfiel: die Reihenfolge der Anforderungen beweisen die Unit-Tests oben)
- [x] Sind die so angeforderten Wechsel abgearbeitet, ist die zuletzt angeforderte Szene vollständig
  aktiv, auch wenn das die Szene ist, die vor dem ersten Wechsel aktiv war (Regel 9). (Nachweis:
  src/adapters/view3d/scene-slot.test.js › runs four requests made without waiting in order, one
  scene on the GPU at a time; src/adapters/platform/test-hooks.test.js › numbers the requests and follows their state from pending to done or failed; Bildprobe und Reiten danach: tests/smoke/graphics-scenes.spec.js › S1 und S4)
- [x] Jede dieser Anforderungen meldet ein Ende oder einen Fehler; keine bleibt ohne Meldung (Regel
  9). (Nachweis: src/adapters/view3d/scene-slot.test.js › runs four requests made without waiting in
  order, one scene on the GPU at a time; › does not stop the next request when one fails; › gives up
  after the time of the restore watchdog, and works again afterwards;
  test-hooks.test.js › numbers the requests and follows their state from pending to done or failed)

Reiten unverändert:

- [x] Beim Reiten verhalten sich die Automatik (Herunterstufen und Hochstufen), der Stufenwechsel in
  den Einstellungen ohne Neustart und die Absturz-Erkennung wie vor diesem Ticket (SRT-Regel 4).
  (Nachweis: tests/smoke/graphics.spec.js, tests/smoke/graphics-upgrade.spec.js und
  tests/smoke/graphics-crash.spec.js unverändert und grün; src/adapters/view3d/quality.js,
  quality-upgrade.js, quality-stages.js mit ihren Tests und src/application gegenüber c13700f
  unverändert)
- [x] Der Reitplatz braucht je Grafikstufe nicht mehr Dreiecke, Draw Calls, Shader-Programme und
  geschätzten Grafikspeicher als auf dem Basis-Branch zu Beginn dieses Tickets, auf dem SRT-016 und
  SRT-017 schon enthalten sind (SRT-Regeln 3, 4). (Nachweis:
  src/adapters/view3d/world-budget.test.js › the world per level (bestehende Tests und
  Vergleichswerte unverändert, grün) und src/adapters/view3d/world-stages.test.js unverändert;
  src/adapters/view3d/world.js: nur `gpuObjects()` und Kommentare geändert;
  src/adapters/view3d/horse/* und die Speicher-Abschätzung in src/adapters/view3d/quality.js
  unverändert; src/adapters/view3d/arena-scene.js baut Welt und Pferd wie zuvor engine.js)
- [x] „Mein Pferd" zeigt das Pferd in der Vorschau wie vor diesem Ticket (SRT-Regel 43). (Nachweis:
  tests/smoke/profile.spec.js › my horse (Vorschau mit Bildprobe) unverändert und grün (Hinweis 2026-12-09: „Mein Pferd" und dieser Smoke-Test entfielen mit STA-016a; die Pferde-Ansicht mit Bildprobe prüft heute tests/smoke/stable.spec.js › "Look/Name" › a change of the coat shows on the horse in the box at once);
  src/adapters/ui gegenüber c13700f unverändert; src/adapters/view3d/arena-scene.test.js › exposes
  the world and the horse, and the horse hangs in the scene)
- [x] Für das Kind ändert sich nichts Sichtbares: Das Hauptmenü hat dieselben Einträge wie bisher,
  und die zweite Szene ist im normalen Spiel nicht erreichbar (SRT-Regel 53). (Nachweis:
  tests/smoke/profile.spec.js › main menu entries › all entries of rule 53 in the order of the
  booted app und tests/smoke/app.spec.js unverändert und grün; src/main.js,
  src/adapters/ui und die i18n-Dateien unverändert; `useScene` wird in src nur von
  src/adapters/platform/test-hooks.js aufgerufen, das es nur mit `?testhooks` gibt)
- [x] Nach dem Start des Spiels ist der Reitplatz die aktive Szene: Hauptmenü, Reiten und „Mein
  Pferd" zeigen ihn wie vor diesem Ticket (Regel 9). (Nachweis:
  src/adapters/view3d/scene-slot.test.js › createSceneSlot start › builds the initial scene at once
  and makes it active without an activation; tests/smoke/graphics-scenes.spec.js › S1 bis S4 (vor
  der ersten Anforderung ist `arena` aktiv); tests/smoke/ride.spec.js, tests/smoke/profile.spec.js
  und tests/smoke/app.spec.js unverändert und grün)

## Links
- Konzept: [../concept.md](../concept.md) Regeln 9, 10; Abschnitt „Auswirkungen auf den
  Springreiten-Trainer" (Regel 4)
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regel 4 (wird
  angepasst: Stall und Reitplatz liegen nie gleichzeitig im Grafikspeicher); Regeln 3, 43, 53
  (dieses Ticket ändert sie nicht; Bezug der Akzeptanzkriterien)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Leitideen" (2), „Engine: Szenen-Slots" (auch: Anmeldung der Szenen in
  `scene-slot.js`, Verlust mitten im Szenenwechsel, Wechsel nacheinander, Wartezeit), „Oberfläche"
  (Ablauf beim Öffnen und Verlassen, Laden, 3D-Verlust: alles in STA-016; Testhaken: Reihenfolge
  an `test-hooks.js`), „Tests" (Smoke-Datei `graphics-scenes.spec.js`), „Entscheidungen"
  (Szenen-Slots mit GPU-Freigabe; ein Renderer, eine Kamera), „Umsetzungswellen und
  Datei-Ownership" (`engine.js` gehört STA-004; SRT-Konzept: jedes Ticket ändert nur seine Sätze)
- Architektur Springreiten-Trainer:
  [../../../specs/springreiten-trainer/architecture.md](../../../specs/springreiten-trainer/architecture.md)
  (Engine, Grafikstufen, Absturzwächter)
- Vorgänger: [SRT-013](../../springreiten-trainer/tasks/SRT-013-web-mittel-absturz.md),
  [SRT-014](../../springreiten-trainer/tasks/SRT-014-web-automatik-hocharbeiten.md),
  [SRT-016](../../springreiten-trainer/tasks/SRT-016-web-abwurf-sichtbar.md),
  [SRT-017](../../springreiten-trainer/tasks/SRT-017-web-pferde-anatomie.md) (beide ändern das
  Pferd auf dem Reitplatz; ihr Stand ist die Vergleichsbasis dieses Tickets)
- Vorgeschichte: [SRT-008](../../springreiten-trainer/tasks/SRT-008-web-grafik-verschwindet.md)
- Nachfolger (bauen direkt auf den Szenen-Slots auf): STA-012 (ersetzt den Eintrag `stable` in
  `scene-slot.js`: aus der Test-Szene wird die Stall-Szene), STA-016 (wechselt die Szene beim
  Öffnen und Verlassen des Stalls)
- Reihenfolge an `test-hooks.js`: dieses Ticket, danach STA-013 (Einstieg der Prüf-Seite), danach
  STA-016 (Testhaken des Stalls)
- Gleiche Welle, parallel: STA-002, STA-003, STA-005, STA-006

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: alle 27 Akzeptanzkriterien oben sind
  mit Nachweis abgehakt; voller Gate-Lauf grün, siehe nächste Zeile)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: gates.sh full auf af8cf8f, 2. Lauf:
  lint, format, test (1897 Tests), build und smoke (103 Tests) grün. Im 1. Lauf lief
  src/adapters/view3d/arena-scene.test.js › giving the arena back › leaves nothing on the GPU and
  disposes every texture, at every level unter paralleler Last ins 5-s-Zeitlimit (5,3 s, kein
  fehlgeschlagener Vergleich; allein gestartet 1,8 s), die anderen vier Gates waren grün. 1
  Review-Runde mit frischen Opus-Reviewern (Code, Standards), danach 0 blocker/major offen)
- [x] Konzept/Doku nachgezogen (Nachweis: docs/features/springreiten-trainer/concept.md Regel 4
  (neuer Punkt: Stall und Reitplatz nie gleichzeitig im Grafikspeicher);
  docs/specs/pferdestall/architecture.md („Festlegungen zum Szenenwechsel (STA-004)", Engine-API,
  Testhaken); docs/specs/springreiten-trainer/architecture.md (Engine-API, Freigabe nach einem
  Kontextverlust); docs/specs/pferdestall/STA-004-engine-szenenwechsel.md)
- [ ] PR/MR gemerged

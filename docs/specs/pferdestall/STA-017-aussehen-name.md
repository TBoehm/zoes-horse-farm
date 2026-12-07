# STA-017 – Aussehen/Name: Größe wählen, Vorgaben nach dem Einzug bestätigen (Mini-Spec)

Ticket `docs/features/pferdestall/tasks/STA-017-web-aussehen-name.md` · Welle 3 (Release 2), parallel zu STA-021 · Worktree `zoes-horse-farm-sta-017`. Vertrag: Architektur „Oberfläche" (feste Schnittstelle `appearance-editor.js`, „Festlegungen zum Stall-Bildschirm (STA-016a)", „Festlegungen zu „Aussehen/Name" (STA-017)"), „stable-flow.js", „stable-service.js", „Fachlogik" (`BOXES`), „i18n", „Tests", „Release 2 – reduziertes Verhalten". `<scratch>` = `/tmp/claude-0/s/349728683545/scratchpad/sta/STA-017`.

## Outcome

- „Aussehen/Name" zeigt je Pferd Name, Größe (Pferd/Pony), 7 Fellfarben, 4 Kopfabzeichen; jede Wahl ist sofort gespeichert (`renameHorse`, `setHorseAppearance`) und nach `reconcile()` sofort am Pferd in der Box (Größe mit Kamerafahrt der Szene auf die neue Nahansicht).
- Fassung `edit` (aus der Nahansicht): „Zurück" (`editorBack`, sendet `back`). Fassung `afterMoveIn`: Vorgaben der Box vorgewählt, nur „Weiter" (`editorContinue`, grün, sendet `editorDone`); Esc wirkt über den Bildschirm als `back` = „Weiter" (Automat).
- Solange „Aussehen/Name" offen ist, verlangt die Datei vom Pferd das Kopf-Ziel `camera` („zum Kind"); danach gilt wieder das Kopf-Ziel des Bestands. Sichtbar wird die Kopfdrehung mit STA-011; die Abzeichen zeigt bis dahin das Kopfbild von vorn (siehe Entscheidung „Abzeichen im Bild").
- Smoke `tests/smoke/stable-appearance.spec.js` belegt jedes Kriterium außer dem sichtbaren Abzeichen; alle fünf Gates grün, Review ohne blocker/major, Commit `STA-017`.

## Scope

- In: `src/adapters/ui/screens/stable/head-preview.js` + Test (Kopfbild von vorn); `src/adapters/ui/screens/stable/appearance-editor.js` (Größe, Fassung `afterMoveIn`, Kopf-Ziel) + neuer Test `appearance-editor.test.js` (jsdom); `appearanceOptions()` liefert zusätzlich `sizes` (`application/horse-service.js` + Test); Abschnitt STA-017 in `i18n/stable.js` (`stable.editor.size`, `stable.editor.continue`) und in `styles/stable.css`; Smoke `stable-appearance.spec.js`; Ticket (Nachweise, „Offene Punkte"); Architektur-Nachträge (mit dieser Spec erledigt).
- Out: Einzug im Spiel, Reihenfolge, Ankündigung, Zeichen, Animation (STA-022a/b); Bewegung des Kopf-Ziels `camera` (STA-011); Kamera, Standposition, Körperbau (STA-013a, STA-012, STA-009); Navigation, Tastatur, Testhaken, Layout, Bildschirm (STA-003, STA-016a/b); Speicherformat und Vorgabe-Name im Spielstand (STA-007); alles in `ride-choice.js` und auf den Ritt-Wegen (STA-021).

## Constraints

- MUST: Schichten laut CLAUDE.md; die Datei enthält keine Fachregel: Namensregeln (`renameHorse` mit `defaultName`, `isValidName`), gültige Größen/Farben/Abzeichen (`setHorseAppearance`, `appearanceOptions`), Esc = „Weiter" und Fortsetzung der Reihenfolge (`reduceStable`) bleiben in application. Neuer Application-Code nur mit rotem Test zuerst.
- MUST NOT: `stable-screen.js`, `stable-hud.js`, `stable-layout.js`, `stable-places.js`, `platform/test-hooks.js`, `ride-choice.js`, `move-in.js`, `src/main.js`, `view3d/**` (auch `horse/**`, `stable-scene.js`, `stable-camera.js`, `layout.js`, `STABLE_LIMITS`), `domain/**`, `stable-flow.js`, `stable-service.js`, `tests/smoke/helpers.js`, `stable.spec.js`, `stable-release2.spec.js` ändern; keine Asset-Dateien, keine Spielwerte.
- MUST: Texte nur im Abschnitt STA-017 von `i18n/stable.js` (DE + EN), Styles nur im Abschnitt STA-017 von `stable.css`; Code, Kommentare, Testnamen englisch.
- MUST: Jeder Button über den Platz mit Kennung (`slot.add` bzw. `slot.register`), sonst fehlt er im Testhaken; `stable.spec.js` (STA-016a) bleibt grün (prüft nur „enthält" seine Kennungen).
- MUST: Smoke wartet nur auf `view`/`settled` aus `__zhfTest.stable()`, nie auf feste Zeiten; vorbereitete Spielstände mit `settings.stableHelpSeen: true`; Helfer lokal in der eigenen Datei.
- Entscheidung (Abzeichen im Bild, Kriterium „Aus STA-013a übernommen"): Eine eigene Kamera-Pose kann es nicht leisten. Das Pferd steht im Profil, die Stirnseite liegt dicht vor der Kopfwand; Box 1 hat als Kopfwand die Eingangswand bis zur Decke, Box 2–8 eine Trennwand mit Gitter. Der Prüf-Lauf (Winkel zwischen Stirn-Normale und Blickrichtung über den Kamera-Korridor) steht mit Zahlen im Anhang. Zudem setzt `stable-screen.js` die Kamera bei jedem `present()` (STA-016a/b), eine Pose ließe sich aus dieser Datei gar nicht einsetzen. Lösung: Kopf-Ziel `camera` (Vertrag `StableHorse.setCare`, Bewegung STA-011) – das Pferd dreht den Kopf zum Kind. STA-017 setzt es jetzt, weil nach STA-017 kein Ticket `appearance-editor.js` mehr ändert. Damit die Abzeichen trotzdem im Bild zu sehen sind (Review-Runde 2, 2026-12-07), zeigt `appearance-editor.js` neben dem Namensfeld ein Kopfbild von vorn (`head-preview.js`, Inline-SVG, Farben aus `view3d/horse/coats.js`, Pony etwas kleiner) mit Fellfarbe und gewähltem Abzeichen; es wird bei jeder Wahl sofort neu gezeichnet und ist in jeder Box gleich. Release-2-Zeile R11 in der Architektur nachgetragen.
- Entscheidung (Schnittstelle, additiv, in der Architektur nachgetragen): Die Datei nutzt aus `deps` zusätzlich `scene` (nur `scene.horse(box)?.setCare({ head })`) und `service.horseView(box)`. Beim Öffnen merkt sie die Box (`openBox`); `open` → `setCare({ head: 'camera' })`, danach nicht erneut (der Abgleich in `stable-horses.js` ruft `setCare` nur bei geändertem Kopf-Ziel des Bestands auf und lässt das Ziel des Pferdes stehen); `close` → `setCare({ head })` mit dem Kopf-Ziel des Bestands aus `rosterTargets([{ box: openBox, horse: service.horseView(openBox) }])` (`view3d/stable/stable-horses.js`, eine Regel), auch wenn `deps.box()` schon eine andere Box nennt. Ohne Pferd (`horse(box) === null`) nichts.
- Entscheidung (Fassung): `flow.state().editorMode` wird in `open()` gelesen; der Automat wechselt den Modus nie bei offener Ansicht (nur über `close`/`open`). `edit` → `slot.add({ id: 'editorBack', icon: 'back', labelKey: 'common.back', variant: 'back', onTap: → send({ type: 'back' }) })` (unverändert). `afterMoveIn` → `slot.add({ id: 'editorContinue', icon: 'next', labelKey: 'stable.editor.continue', variant: 'continue', onTap: → send({ type: 'editorDone' }) })`, kein `editorBack`.
- Entscheidung (Größe): Gruppe `choiceGroup({ name: 'size', label: t('stable.editor.size'), value: horse.size, options: sizes → t('size.<s>') })` als erste der Liste (Reihenfolge R11: Größe, Fellfarbe, Abzeichen); Kennungen über die vorhandene Schleife: `size-horse`, `size-pony`. `onChange` → `service.setAppearance(box, { size })`, `reconcile()`. Die Szene gleitet selbst zur Nahansicht der neuen Größe (`setRoster`, STA-013a); das freie Rechteck des Editors ist unabhängig vom Inhalt.
- Entscheidung (Texte): `stable.editor.size` „Größe"/„Size", `stable.editor.continue` „Weiter"/„Next" (Schlüssel im Aufbau `stable.editor.*` wie STA-016a, Abweichung 3; Architektur-Liste „i18n" von `editor.continue` umgestellt). Gruppen-Überschrift nötig wie bei Fellfarbe und Abzeichen.
- Entscheidung (Styles): `.stable-editor .stable-btn-continue` wie `.stable-btn-ride` (`--c-positive`, `--c-positive-ink`, Rand `--c-positive-dark`), `flex: none`, volle Breite, 44 px hoch, am Platz von „Zurück" unter der Liste; Kontrast ≥ 4,5 : 1.
- Entscheidung (Name nach dem Einzug): kein eigener Code – das Feld zeigt `displayName` (null → Vorgabe-Name der Sprache), gespeichert wird je Eingabe nur Gültiges, `defaultName` = `t(horse.nameKey)`; „Weiter"/Esc schließt ohne weiteres Speichern (letzter gültiger Name gilt).
- Entscheidung (Smoke-Prüfweg Einzug): Spielstand wie STA-016a: `stable.horses = { 1 }`, `metBoxes: [2]`, Parcours 1 beendet, Box 2 frei; `__zhfTest.stableEnter('menu', { pending: [2] })` → `view === 'editor'`. „Pony kleiner": Verhältnis der projizierten Höhen `(bedding.y − pet.y) / (bedding.y − manger.y)` beim Pony < 0,92 × Pferd (Krippe fest auf 0,85 m, unabhängig vom Bildausschnitt); Bilder beider Größen nach `<scratch>`.

## Files

- Owns: `src/adapters/ui/screens/stable/appearance-editor.js`, `appearance-editor.test.js` (neu), `tests/smoke/stable-appearance.spec.js` (neu), Abschnitt STA-017 in `src/adapters/ui/i18n/stable.js` und `src/adapters/ui/styles/stable.css`, diese Spec, Ticket STA-017.
- Changes (additiv): `src/application/horse-service.js` + `horse-service.test.js` (`appearanceOptions().sizes`); `docs/specs/pferdestall/architecture.md` (Nachträge oben, erledigt).
- Reads: `application/{stable-flow,stable-service,horse-service}.js`, `domain/stable/boxes.js`, `domain/horse/appearance.js`, `ui/settings-screen.js` (`choiceGroup`), `screens/stable/{stable-screen,stable-hud,stable-places,stable-layout,stable-icons}.js`, `view3d/stable/{stable-horses,stable-scene}.js`, `platform/test-hooks.js`, `tests/smoke/helpers.js`, `tests/smoke/stable.spec.js` (Vorbild der Helfer), `tests/support/color.js`.
- Forbidden: siehe MUST NOT; Worktrees anderer Tickets (`zoes-horse-farm-sta-021`).

## Tasks

1. Gate `fast` als Ausgangslage; `mkdir -p <scratch>`.
2. Rot/grün `horse-service.test.js`: `appearanceOptions().sizes` = `['horse', 'pony']` (neue Liste je Aufruf, wie `coats`) → `horse-service.js`.
3. Rot `appearance-editor.test.js` (jsdom, falsche `deps`: Slot mit `add`/`register`/`clear`, Dienst-Spione, `flow`, `scene.horse(box).setCare`-Spion, `t` = Schlüssel): `edit` → Gruppen `size`, `coat`, `marking` in dieser Reihenfolge, `size-<aktuell>` `aria-checked`, `editorBack` sendet `back`, kein `editorContinue`.
4. Rot: `afterMoveIn` → nur `editorContinue` (Variante `continue`, Text `stable.editor.continue`), Tipp sendet genau `editorDone`.
5. Rot: Tipp `size-pony` → `setAppearance(box, { size: 'pony' })`, `reconcile` genau einmal; Name, Fellfarbe, Abzeichen unberührt.
6. Rot: Kopf-Ziel: `open` → `{ head: 'camera' }`; nach Wahl kein weiterer Aufruf; `close` → Kopf-Ziel des Bestands der geöffneten Box (Hunger → `manger`, nur Durst → `trough`, sonst `null`), auch nach geändertem `deps.box()`; Box ohne Pferd ohne Aufruf.
7. Rot: Name ungültig (leer, 17 Zeichen) → kein `renameHorse`-Erfolg, Hinweis sichtbar; gültig → gespeichert (Verhalten aus STA-016a festgehalten).
8. Grün: `appearance-editor.js` nach den Entscheidungen; Kopf-Kommentar der Datei nachführen; Gate `fast`.
9. i18n DE/EN + Styles in den eigenen Abschnitten; `i18n`-Tests grün; Gate `fast`.
10. Smoke `stable-appearance.spec.js` (Blöcke je Abschnitt der Kriterien unten, 640 × 400 und 568 × 320); einzeln laufen lassen über Gate `full`.
11. Ticket: je Kriterium Nachweis, Haken, „Offene Punkte" (Abzeichen sichtbar erst mit STA-011, Bildschirmfotos für Zoe); Gate `full` im Vordergrund, Commit `STA-017`.

## Verification

Smoke = `tests/smoke/stable-appearance.spec.js` (Chromium, Testhaken, wartet auf `view`/`settled`), Einzug = Smoke mit Prüfweg-Spielstand und `stableEnter`; Unit = `appearance-editor.test.js`, `horse-service.test.js`.
- A1 öffnet mit Name/Größe/Fellfarbe/Abzeichen vorgewählt: Smoke (Feld-Wert, `aria-checked` je Gruppe, jedes Pferd eines 8-Pferde-Stands) + Unit (Task 3).
- A2 2 Größen, 7 Fellfarben, 4 Abzeichen: Smoke (`data-value`-Listen, Kennungen `size-*`, `coat-*`, `marking-*` in `buttons`) + Unit (Task 2).
- A3 Pony sofort kleiner, zurück zum Pferd, Rest gleich: Smoke (`horses[].size`, Höhen-Verhältnis aus `anchors`, `store('stable')` Name/Fellfarbe/Abzeichen unverändert; Bilder nach `<scratch>`) + Unit (Task 5); Pony-Merkmale: STA-009-Tests, Sicht durch Zoe.
- A4 ganzes Pferd/Pony nach Größenwechsel, nichts verdeckt: `stable-layout.test.js` (STA-016a: `closeShot` aller `closePoints` im Editor-Rechteck, Pferd und Pony, Boxen 1–8) + Smoke (nach `settled`: `mouth`, `pet`, `manger`, `bedding` sichtbar, im Fenster, außerhalb `.stable-slot-editor`).
- A5 Fellfarbe/Abzeichen sofort am Pferd, Pferd und Pony: Smoke (Helligkeit am `pet`-Anker Rappe vs. Palomino für Pferd und Pony; Abzeichen: `store` + Übergabe an das Pferd `stable-horses.test.js`; im Bild: Kopfbild von vorn, Unit `head-preview.test.js` + `appearance-editor.test.js`, Smoke „the front view of the head shows each marking at once …").
- A6 Kopf von vorn, Stern/Blesse/Schnippe erkennbar, jede Box: Kopfbild von vorn im Bedienfeld (`head-preview.js`), Unit `head-preview.test.js`, `appearance-editor.test.js`, Smoke in Box 1 und Box 4 für Pferd und Pony; Unit Task 6 (Kopf-Ziel) und der Nachweis im Anhang, dass eine Pose allein es nicht kann; die 3D-Kopfdrehung kommt mit STA-011.
- A7 Name 1–16, getrimmt, ungültig nicht gespeichert, auch nach „Zurück"/„Weiter": Smoke (`store`, beide Fassungen) + Unit (Task 7).
- A8 sofort gespeichert, Neuladen: Smoke (je Angabe ändern, `page.reload()`, Stall öffnen, `store` und Feld/Markierung).
- A9 jederzeit, jedes Pferd, gewähltes Pferd, offene Bedürfnisse: Smoke (Spielstand: Box 1 gewählt mit Hunger/Durst, Box 3 Pony; alle vier Angaben an beiden).
- R1 „Zurück"/Esc → Nahansicht desselben Pferdes mit neuen Werten: Smoke (`view === 'close'`, `box`, `horses[].size`, Name).
- R2 „Zurück" hell mit Rahmen: Smoke (berechneter Stil von `editorBack`: Rand ≥ 2 px solid, Hintergrund hell, Text).
- E1 Vorgaben Box 2 DE „Sonne", Pony, Palomino, Blesse vorgewählt und am Pferd: Einzug (`lang: 'de'`, Feld-Wert, `aria-checked`, `horses[]`, `store`).
- E2 alle vier dort änderbar: Einzug (je Angabe, `store`).
- E3 kein „Zurück", nur „Weiter", grün: Einzug (`buttons` ohne `editorBack`, mit `editorContinue`; Grün überwiegt, Kontrast ≥ 4,5) + Unit (Task 4).
- E4 Esc wirkt wie „Weiter", auch mit Fokus im Feld: Einzug (Feld fokussiert, Esc → `view === 'aisle'`, `box` = gewähltes Pferd).
- E5 „Weiter" übernimmt angezeigte Werte: Einzug (ändern, „Weiter", `horses[]` und `store` Box 2).
- E6 ungültiger Name bei „Weiter": letzter gültiger bzw. Vorgabe-Name, Ansicht schließt: Einzug (leeren, „Weiter" → `aisle`, `store.name === null`, Anzeige „Sonne"; zweiter Fall nach gültigem Namen).
- E7 Neuladen bei offener Fassung: Pferd mit letzten Werten bzw. Vorgaben: Einzug (zwei Fälle, `page.reload()`, Stall öffnen, `horses[]`, `store`, `view === 'aisle'`).
- E8 später aus der Nahansicht wieder „Zurück", alles änderbar: Einzug (nach „Weiter" Box 2 öffnen, `editorBack` da, `editorContinue` fehlt, eine Angabe ändern).
- V1 unveränderter Vorgabe-Name folgt der Sprache (Sonne → Sunny): Smoke (`setLanguage('en')`, `horses[].name`, `store.name === null`).
- V2 genau den Vorgabe-Namen eingeben zählt nicht als eigener: Smoke (eigenen Namen, dann „Sonne" tippen → `store.name === null`, Sprachwechsel → „Sunny").
- V3 abweichender Name bleibt beim Sprachwechsel: Smoke („Wolke" in Box 2 auf Englisch → bleibt „Wolke").
- V4 alle 8 Boxen, Startpferd Blitz/Flash: Smoke (8-Pferde-Stand, je Box Vorgabe tippen, Sprachwechsel, `horses[].name` gegen `BOXES`-Vorgaben).
- G1 ≥ 44 × 44 für „Zurück"/„Weiter" und alle Wahl-Buttons: Smoke (`buttons`-Rechtecke, beide Fassungen, 640 × 400 und 568 × 320).
- G2 568 × 320: nur die Liste scrollt; Button, Feld, Pferd sichtbar; beide Fassungen, Pferd und Pony: Smoke (`scrollX/Y` 0, Rechtecke im Fenster, Liste überlappt Button nicht, Anker außerhalb des Panels).
- G3 jeder Wahl-Button bei 568 × 320 erreichbar: Smoke (`scrollIntoViewIfNeeded` je Button, innerhalb der Liste).
- G4 Größen und „Weiter" in DE und EN: Smoke (Texte „Pferd"/„Pony"/„Weiter", „Horse"/„Pony"/„Next", Wechsel per `setLanguage` bei offener Ansicht) + `i18n`-Tests (Schlüssel DE = EN).

## References

- Ticket STA-017; Konzept R7, R11, R12, R26, R27, R32, R36, Grenzfall „Spielstand ohne Pferdenamen"; SRT-Konzept R6, R10, R43, R57; Architektur (siehe Kopf); Mini-Specs STA-016a (Abweichungen 2, 3), STA-013a (Anhang: Abzeichen auf der Stirnseite), STA-009.
- Abzeichen liegen vorn am Kopf (Stern auf der Stirn zwischen den Augen, Blesse die Nase hinunter, Schnippe zwischen den Nüstern): gängige Definition, z. B. quizlet.com/955453406/horse-markings-flash-cards; `MARKING_REGIONS` in `view3d/horse/coats.js` (Breite 4–8 cm, nur Stirnseite).
- Halsbeweglichkeit: das Pferd biegt Kopf und Hals seitlich bis zur Flanke (Übersicht „The equine neck and its function during movement and locomotion", researchgate.net/publication/279635161) – Kopf zum Kind ist ohne Schritt möglich.
- WAI-ARIA Radio Group (`role="radiogroup"`, `aria-checked`) für die Wahl-Buttons; WCAG 2.2: 1.4.1 (nicht nur Farbe), 1.4.3 (4,5 : 1), 2.5.5 (44 × 44).

## Anhang: Umsetzung (2026-12-07)

- Abweichung ohne Änderung am Vertrag: Die Kopfzeile von `appearance-editor.js` nennt `service.horseView` und `scene.horse` als zusätzliche `deps` (schon in der Entscheidung „Schnittstelle" und der Architektur). Der Kopf-Zielwert des Bestands kommt aus `rosterTargets` (`view3d/stable/stable-horses.js`), eine Regel.
- Smoke-Prüfung der Fassung `afterMoveIn` nach Neuladen: Der Einzug gilt mit Beginn als gespeichert; nach dem Neuladen öffnet der Stall in `aisle` (E7).
- Schwellen im Smoke (Pony < 0,92 × Pferd, Helligkeit schwarz gegen Palomino > 0,2, Kontrast ≥ 4,5) stehen als Konstanten in `stable-appearance.spec.js`; Bilder beider Größen schreibt der Smoke bei gesetzter Umgebungsvariable `STA017_PICTURES` in diesen Ordner.

### Messung „Abzeichen im Bild" (Prüf-Skript `facing.mjs`)

Das Skript liegt im Scratch-Ordner (nicht im Repo); es rechnet im Raster von 5 cm über den
Kamera-Korridor (x 0,8 bis 28 m, y 0,9 bis 2,5 m, z 0,5 bis 3,8 m) den kleinsten Winkel zwischen der
mittleren Stirn-Normalen (−0,90; 0,45; 0) und der Blickrichtung vom Stirnpunkt (0,16 m vor der
Kopfwand, Höhe 1,7 m, z −2,35 m) zur Kamera. Eine Sichtlinie gilt als frei, wenn sie die Kopfwand
durch die offene Front (z ≥ 0,06 m) oder oberhalb der Gitterkante (2,2 m) verlässt.

| Fall | bester Winkel |
|---|---|
| Box 1 (Eingangswand bis zur Decke) | 92° (nur die Rückseite des Kopfes) |
| Box 2–8, freie Sichtlinie durch die offene Front | 79° |
| Box 2–8, nur durch Trenngitter und über die Nachbarfront | ca. 44° |

Kein Fall erreicht eine frontale Sicht (Winkel nahe 0°). Eine Kamera-Pose allein genügt daher nicht.

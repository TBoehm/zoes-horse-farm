# STA-024 – Mini-Spec: Abschluss – Leistung, Speicher, Gesamt-Prüfung, Doku

Ticket `docs/features/pferdestall/tasks/STA-024-web-abschluss.md`; Regeln 3, 4, 6, 8–29, 32, 36, 37, Nicht-Ziele, Grenzfälle; SRT 3, 4, 5, 7, 43, 46. Messwerte stehen nur in `STA-024-messwerte.md` (Anhang) und im PR.

## Outcome

- Die Prüf-Seite fährt je Stufe die Tour mit Putzen (`groom-2`) und zeigt je Ansicht Bildrate, Bildzeit, Draw Calls, Dreiecke und `estimateStableMB`; mit `shot=…` misst sie je feste Kamera Messbild A, B, Bild mit Bestand und Programme.
- `stable-budget.js` rechnet Decke, Sattel und Zaum mit den echten Kennzahlen (`render-metrics.js`); der feste Ansatz bleibt als Vergleichswert; Grenzen und Speicher ≤ Reitplatz halten.
- `tests/smoke/stable-overall.spec.js` weist Kreis, Grenzfälle, Nicht-Ziele, Absturzschutz, Größen, Szenenwechsel und Sicht-Prüfung am fertigen Spiel nach; `ride-session.test.js` belegt „Pflege beeinflusst das Reiten nicht".
- `scripts/check-stable-docs.mjs` ist grün; README, CLAUDE.md, SRT-Architektur und SRT-Konzept sind nachgezogen; Folge-Ticket STA-027 (Messung am Tablet) ist angelegt; alle Gates grün.

## Scope

- In: `render-harness.js` (+ Test), `engine.js` (nur `frameInfo()`), `stable-budget.js` (+ Test), additive `debugState`-Felder (`stable-horses.js`, `stable-scene.js`), `i18n/debug.js` (Messzeile DE + EN), `ride-session.test.js`, `crash-guard.test.js` (falls der Fall fehlt), Smokes `stable-overall.spec.js` (neu) und `stable-harness.spec.js` (ergänzt), `scripts/check-stable-docs.mjs` (+ `package.json`-Skript `check:stable-docs`), Doku (README, CLAUDE.md, SRT-Architektur, SRT-Konzept bei Lücken, Architektur Stall), Ticket STA-024, neues Ticket STA-027 + `tasks/README.md`, Anhang `STA-024-messwerte.md`; Koordinator-Zusatz: Tablet-Touch-Ritt (Smoke), Kommentare in `care-runner.test.js` und `care-motion.test.js`, Kommentar `newHorses` in `ride-session.js`.
- Out: neue Funktionen; Fehler, die die Prüfung findet, behebt das Modul ihres Tickets (Vermerk dort, nicht hier); `test-hooks.js` und `main.js` (unverändert); Smoke-Dateien anderer Tickets (außer `stable-harness.spec.js`); Messung am Tablet selbst (STA-027); STA-026; nativer Port.

## Constraints

- MUST: Englisch in Code, Kommentaren, Testnamen; Texte nur in i18n (DE + EN); Planungs-Doku deutsch. Schichten laut CLAUDE.md; Spielwerte nur in `tuning.js` (Pacing-Konstanten der Prüf-Seite sind Darstellungs-Konstanten in `render-harness.js`).
- MUST: Rot → Grün für jeden reinen Helfer (`render-harness.test.js`, `stable-budget.test.js`, `check-stable-docs` über reine Funktionen mit Test in `tests/build/check-stable-docs.test.js`); Smokes warten auf `settled`, Spielzeit (`__zhfTest.scene().seconds`, `runTime`) oder Polling, nie auf enge Wanduhr-Grenzen; GPU-Speicher erst lesen, wenn die Szene Bilder gezeichnet hat (`scene().frames` gestiegen).
- MUST NOT: `test-hooks.js`, `main.js`, `tests/smoke/stable.spec.js` und die übrigen Smoke-Dateien ändern; keine Grenze in `STABLE_LIMITS` anheben; keinen Test abschwächen oder überspringen; keine Asset-Datei aufnehmen.
- MUST: 568 × 320 ist Smartphone → eigener `describe` mit Tag `@variant` (nur CI); Tablet 1024 × 768 (`hasTouch`, `isMobile`) und PC 1280 × 800 ohne Tag. `stable-overall.spec.js` setzt `test.describe.configure({ mode: 'parallel' })`, nur Chromium (WebGL/CDP).
- MUST: Ein Fehler, den die Gesamt-Prüfung findet, wird im Modul seines Tickets minimal behoben und im Ticket mit verletzter Regel datiert vermerkt; braucht der Fix eine Vertragsänderung, erst Koordinator fragen.
- Entscheidung (Engine): Die Prüf-Seite liest Draw Calls und Dreiecke über neu `engine.frameInfo() → { calls, triangles }` (liest `renderer.info.render` des zuletzt gezeichneten Bildes, keine Allokation je Bild, kein Eingriff in `loop`); einzige Änderung an `engine.js`. Architektur angepasst.
- Entscheidung (Tour): Schritt `groom-2` nach `unsaddle-3` (auf jeder Stufe, auch „Niedrig"): Nahansicht Box 2; je Werkzeug aus `TOOLS` nach `GROOM_TOOL_S` = 0,8 s Spielzeit ein Roster mit dem Putz-Fortschritt aus `grooming.js` (Domain, keine eigene Regel), danach `emote('content')`; `groomBusy` hält `settled` falsch. Der Beispiel-Bestand bleibt; `roster-8` setzt ihn wieder ganz.
- Entscheidung 2026-12-09 (Product Owner, Offene Punkte STA-024): Die Bilder der Tour werden nicht als Referenzbilder für einen Bildvergleich abgelegt; Zoes Abnahme am Tablet ist die Referenz, die Bilder bleiben Anhang des Testlaufs. Der Putz-Fortschritt für `groom-2` kommt aus `groomingAfterTools` (Domain, `horse-record.js`). Im Beispiel-Bestand hat Box 2 den hellen Palomino-Fellton (Schmutz und Schweiß sind dort gut zu sehen), der Fuchs steht in Box 7. Die Zeilen der Prüf-Seite folgen dem Zahlenformat der Sprache; Messwerte stehen in einer Spalte unter der Bildraten-Anzeige, deren Liste bei kleinen Fenstern scrollt.
- Entscheidung (Messwerte): je Schritt `metrics = { fps, frameMs, calls, triangles, estimateMB, arenaMB }` in `data-state`: `fps`/`frameMs` Mittel aus `rawDt` über die Haltezeit, `calls`/`triangles` Maximum aus `frameInfo()`, `estimateMB` = `estimateStableMB(QUALITY_PRESETS[level], { cssWidth, cssHeight, devicePixelRatio, pixelRatio, antialias } aus `diagnostics()`/Fenster, { horses: stableHorses(...) })` (nie `engine.currentPreset()`: das leert die Stufen-Warteschlange), `arenaMB` = `diagnostics().gpuEstimateMB`. Sichtbar als eine Messzeile unter der fps-Zeile (i18n `debug.harnessMetrics`) und nach jeder Runde als Liste je Schritt (`data-summary`), damit das Protokoll am Tablet abgelesen werden kann.
- Entscheidung (shot): `?testhooks&harness=stable&level=…&shot=aisle|boxes|wash|entrance|close-2|close-3|close-6` (unbekannt → normale Tour). Kameras wie STA-025a „Feste Kameras" (Auge, Ziel, Bildwinkel; `close-b` = `setFocus(b, 'close', { immediate })`), eigener Bestand `shotBoxes()` (1 Brauner, 2 Fuchs, 3 Schimmel, 4 Palomino-Pony, 5 Schecken-Pony, 6 Rappe, 7/8 frei; Krippe/Tränke nur 2, 3, 5 voll; Tür 4 offen; `boxes` blendet Front 4 und 5 aus). Phasen in fester Reihenfolge, je nach mindestens 2 gezeichneten Bildern: `bare` (leerer Bestand, 3 s → A-Dreiecke), `effects` (`burst` Staub/Halme/Wasser, 0,2 s → B-Calls), `programs` (`gpuMemory().programs − shadowPrograms`, vor den Pferden), `roster` (1 s → Dreiecke, Calls); Ergebnis als JSON in `data-shot`, dann `data-settled='true'`. `wash` ohne geführtes Pferd, Wasser am Waschplatz.
- Entscheidung (Budget): `horseLoad(horses, { gear = 'real' })`: `'real'` zählt jedes Pferd mit `blanket: true`, das Fokus-Pferd mit `tack: true` über `horseTriangles`/`horseDrawCalls`/`horseGeometryBytes` (Decke einmal je Größe/Stufe wie in `render-metrics.js`); `'allowance'` rechnet wie bisher mit `GEAR_ALLOWANCE` (bleibt exportiert als „fester Ansatz"). Grenz-Tests prüfen das Fokus-Pferd zusätzlich mit Decke statt Sattel.
- Entscheidung (debugState): additiv je Pferd `size`, `tier` (aus `horseTier`) und `bounds` (Welt-AABB, nur in `debugState` gerechnet); die Prüf-Seite schreibt dazu je Box `inner` (Innenmaße aus `layout.js`). Sicht-Kriterien lesen diese Felder auf der Prüf-Seite, weil `stable()` im Testhaken unverändert bleibt.
- Entscheidung (Smoke-Aufteilung): `stable-harness.spec.js` trägt die Messkriterien (Tour mit Messwerten, `shot`), obwohl das Ticket sie „nur bei Bruch" anpasst – die Kriterien nennen sie als Nachweis, die Architektur nennt STA-024 als Besitzer. Ergebnisanzeige und Pausemenü bei 568 × 320 prüft `stable-overall.spec.js` über DOM-Rechtecke (dort gibt es kein `buttons` im Testhaken).
- Entscheidung (Kreis): zwei Durchläufe – Tablet mit Finger und Pferd (Pflege per Antippen), PC mit Maus/Tastatur und Pony (Pflege per Ziehen); der Parcours-Ritt darin fährt `rideCourseOne` (Tastatur-Bot), das Reiten mit dem Finger belegt der Tablet-Touch-Ritt (Joystick, Pause, weiter).
- Entscheidung (Zeit/Erlaubnis): Datum vorstellen mit `page.clock.setFixedTime(jetzt + 5 Tage)` vor dem Neuladen (Timer laufen weiter); `addInitScript` ersetzt `Notification.requestPermission`, `PushManager.prototype.subscribe` und `ServiceWorkerRegistration.prototype.showNotification` durch Zähler, der Smoke verlangt 0 Aufrufe.
- Entscheidung (Doku-Skript): „erledigt" heißt `status: in-review` oder `done` – alle Stall-Tickets stehen bis zum Release-PR auf `in-review`; Kernsätze je SRT-Regel und Ticket aus `git log -p --follow docs/features/springreiten-trainer/concept.md` (Commits mit Ticket-ID), Text „Ritt" aus dem Elternstand des ersten STA-001-Commits; Suche nach `\bNotification\b|requestPermission|showNotification|PushManager` in `src/`, nach `streak|getDay\(|getDate\(|toDateString` in `src/domain/` und `src/application/` (ohne `*.test.js`).
- Entscheidung (Folge-Ticket): Kein Tablet im Container → `tasks/STA-027-web-messung-tablet.md` (`status: ready-for-dev`, Welle 7, `depends_on: [STA-024]`, ein AK: Protokoll ≥ 50 fps im Mittel auf der automatisch erreichten Stufe); fehlende Messung im PR genannt. Der Anhang hält die Container-Werte nur als Software-Rendering-Bezug.
- Entscheidung (Ride-Test): Charakterisierungs-Test (heutiges Verhalten ist richtig, also kein Rot möglich); seine Empfindlichkeit wird einmal lokal mit einer Mutation (Bedürfnisse in `createRideSession` lesen) gezeigt und im PR genannt, nicht committet.

## Files

- Owns: `src/adapters/platform/render-harness.js`, `render-harness.test.js`; `src/adapters/view3d/stable/stable-budget.js`, `stable-budget.test.js`; `src/adapters/view3d/engine.js` (nur `frameInfo`); `src/adapters/view3d/scene-slot.js`, `scene-slot.test.js` (nur der reine Helfer `frameInfoOf`); `stable-horses.js`/`stable-scene.js` (nur `debugState`); `src/adapters/ui/i18n/debug.js` (ein Schlüssel); `tests/smoke/stable-overall.spec.js`, `tests/smoke/stable-harness.spec.js`; `scripts/check-stable-docs.mjs`, `tests/build/check-stable-docs.test.js`; `package.json` (Skript); `README.md`, `CLAUDE.md`, `docs/specs/springreiten-trainer/architecture.md`, `docs/features/springreiten-trainer/concept.md` (nur Lücken); `docs/specs/pferdestall/architecture.md`, `STA-024-abschluss.md`, `STA-024-messwerte.md`; Ticket STA-024, STA-027, `tasks/README.md`.
- Owns (Koordinator-Zusatz, nur Kommentare/Tests): `src/application/ride-session.js` (Kommentar `newHorses`), `ride-session.test.js`, `src/application/crash-guard.test.js`, `src/adapters/ui/screens/stable/care-runner.test.js`, `src/adapters/view3d/horse/care-motion.test.js`.
- Reads: `quality.js` (`estimateStableMB`, `QUALITY_PRESETS`), `stable-lod.js`, `horse/render-metrics.js`, `layout.js`, `stable-camera.js`, `grooming.js`, `stable-service.js`, `tests/smoke/helpers.js`, `tests/support/*`, alle Stall-Smokes als Vorlage, `STA-025-messwerte.md`, beide Konzepte.
- Forbidden: `src/adapters/platform/test-hooks.js`, `src/main.js`, `tests/smoke/helpers.js`, `tests/smoke/stable.spec.js` und alle übrigen Smoke-Dateien, `src/domain/**` (außer Bugfix nach Constraint), `src/domain/sim/tuning.js`, `public/media/**`, `assets/**`, Worktrees außer `zoes-horse-farm-sta-024`.

## Tasks

1. Scratch-Ordner `/tmp/claude-0/s/349728683545/scratchpad/sta/STA-024/` anlegen; Kommentare `care-runner.test.js`/`care-motion.test.js` („default of vitest.config.js, 30 s") und `newHorses` in `ride-session.js` („the ride screen shows one toast per box, STA-022b") berichtigen; Gate fast.
2. Rot/Grün `ride-session.test.js` „care does not change the ride (R16)": `createCourseRider` + `seededRng(7)` + `fixedClock`, Parcours 1, Store mit allen vier Bedürfnissen und schmutziger Box gegen ganz versorgt; Sprünge, Zeit, Fehlerpunkte, `finished`-Parameter (ohne `newHorses`) gleich; Mutation lokal zeigen.
3. Rot/Grün `crash-guard.test.js` (nur falls der Fall fehlt): eine Lease aus `markRendering` des Stalls ohne `release` zählt bei `checkPreviousRun()` des nächsten Starts wie ein Absturz; nach `markBackground()` (normales Schließen) nicht.
4. Rot/Grün `stable-budget.test.js`: `horseLoad` mit `gear: 'real'` gleich der Summe aus `render-metrics.js`; `'allowance'` wie bisher; Grenzen und Speicher ≤ Reitplatz mit echten Kennzahlen (8 Pferde, Mischungen, Fokus mit Sattel und mit Decke); Abweichung Ansatz − echt je Stufe ausgerechnet (Testname nennt sie) → `stable-budget.js`.
5. Rot/Grün `render-harness.test.js`: `HARNESS_STEPS` mit `groom-2`, `stepPlan('groom-2')`, `groomPlan(t)` (Werkzeug-Folge, Ende), `createStepMetrics()` (Mittel/Maximum, Reset je Schritt), `harnessSearch` mit `shot`, `SHOTS` (Tabelle), `shotBoxes()`, `createShotPhases()` (Reihenfolge, Bild-Zählung) → `render-harness.js`.
6. `engine.frameInfo()` mit Unit-Test (falscher Renderer: liest `info.render`), `debugState` additiv (`size`, `tier`, `bounds`) mit Unit-Tests in `stable-horses.test.js`/`stable-scene.test.js`; Gate fast.
7. Screen der Prüf-Seite: Messzeile (i18n `debug.harnessMetrics` DE + EN), `data-summary`, `shot`-Modus mit fester Kamera (Bildwinkel beim Beenden zurück); Gate fast.
8. `stable-harness.spec.js` ergänzen: `groom-2` in `STEPS` (Dirt sinkt, `emote` zufrieden), je Schritt `metrics` vollständig, `triangles ≤ STABLE_LIMITS[level].triangles`, `estimateMB ≤ arenaMB`; neuer Block je Stufe × Kamera × (geladen | `media/stable` gesperrt) für `shot` (A, B, Bestand, Programme ≤ 12 bzw. ≤ 13, gesperrt = geladen).
9. `stable-overall.spec.js` Teil 1 – Kreis und neue Pferde (`circle`, `new horse`, `first open`, `last need sweaty`), Teil 2 – Nicht-Ziele (`time`, `no reminder`, `nothing outside`), Teil 3 – Grenzfälle (je ein `test` E1–E13).
10. Teil 4 – Szenen und Stufe (`scene paths` mit `scene().switches[].between`, `ten switches`, `level kept` Auto/manuell, `fps in every view`, `riding after the stable`, `tablet touch ride` 1024 × 768).
11. Teil 5 – Absturzschutz (`lost in every view`, `lost while loading` je Einstieg, `restored state`, `lost in a run`, `lost in a move-in`, `level after loss`, `crash mark in the stable` über Marke im `localStorage` wie `graphics-crash.spec.js`).
12. Teil 6 – Größen (Tablet, PC ohne Tag; 568 × 320 mit `@variant`): `buttons`, `spots`, `anchors`, Aussehen/Name, Ergebnisanzeige/Pausemenü über DOM-Rechtecke, 64/44 px.
13. Teil 7 – Sicht-Prüfung: Tour der Prüf-Seite je Stufe `stepwise`, je Schritt `testInfo.attach` (PNG), Prüfungen über `data-state.scene` (Größe, `bounds` in `inner`, `tier`, `front`, `blanketVisible`, Krippe/Tränke-Anker frei); Wahl nach „Reiten" mit Decke: `saddled`, `blanketVisible: false`.
14. `scripts/check-stable-docs.mjs` (Node, ohne Abhängigkeiten) mit reinen Funktionen + Test zuerst; Lücken im SRT-Konzept nachziehen, bis das Skript grün ist; `npm run check:stable-docs`.
15. Doku: README (Stall, Prüf-Seite mit `level`, `stepwise`, `shot` und Ablesen der Messwerte unter „Auf echten Geräten testen", Speicherstand v2 mit Pferden und Stall), CLAUDE.md (Schichten nennen Stall), SRT-Architektur (Szenen-Slots, Spielstand v2 + Migration, Tipps-Abschnitte, Stall-Atmosphäre, `estimateStableMB`), Architektur Stall (Verträge dieser Spec).
16. STA-027 + `tasks/README.md`; Anhang `STA-024-messwerte.md` (Abweichung Ansatz/echt, Tour-Messwerte je Stufe, `shot`-Tabelle, Laufzeiten); Bilder in den Scratch-Ordner.
17. Ticket: jedes AK abhaken mit Nachweis (Test-/Smoke-Titel), „Offene Punkte" (medium und kleiner), Status `in-review`; Gate `… ticket tests/smoke/stable-overall.spec.js tests/smoke/stable-harness.spec.js tests/smoke/stable-details.spec.js` (im Hintergrund); ein Commit.

## Verification

- G1 Kreis: `stable-overall` › `circle on the tablet (finger, horse)` und `circle on the PC (mouse and keys, pony)`: Ergebnis → „Zum Stall" → vier Bedürfnisse → „Reiten" → zweiter Ritt, `watchPage` ohne Fehler.
- G2/G3: dieselben Tests: nach dem Ritt `open` = 4 Bedürfnisse, Box `dirty`, `shown == open`, jede Auswahl `available: true`, Symbole sichtbar; nach dem letzten `reaction`/Emote zufrieden, keine Symbole, `caredCount` + 1.
- G4: Unit `care-runner.test.js` › `wash and dryWalk wait for runEnded before content (W8, W14)` und `stable-service.test.js` › `only "sweaty" open: dry walk and wash both count (A33)`; Smoke `stable-overall` › `circle › circle on the tablet (finger, horse)`: Trockenführen als letztes Bedürfnis, danach `run` null, nichts offen, `caredCount` 1.
- G5/G6: die beiden Kreis-Tests (Finger + Antippen, Joystick, Pause und Weiter bzw. Maus/Tastatur + Ziehen; Pferd bzw. Pony); der Tablet-Kreis enthält den Tablet-Touch-Ritt (Joystick bewegt das Pferd, Pause-Button im Fenster, Pause und Weiter).
- G7: `new horse earned`: Parcours 1 → Ankündigung, Zeichen am Menüeintrag, Einzug Box 2, Aussehen/Name „Weiter", Ritt mit Box 2 (`ridingUnit().box`).
- G8: Unit `stable-flow.test.js` › `help comes first for every entry, also with pending move-ins`, `helpDone before a move-in yields markHelpSeen then moveIn` und `plays the whole sequence help, moveIn 2, editor 2, moveIn 5, editor 5, aisle` (Folge der Schritte); Smoke `new horse earned` (Einzug, „Aussehen/Name", „Weiter" im echten Stall).
- N1/N4: Unit `stable-save.test.js` › `time passing (N1, N4) › five days later the stable is exactly as it was: needs, extras, box state and blankets`, `i18n/stable.test.js` › `what the stable does not show (STA-024 N1, N3, N4) › no text of the app names days, streaks or a series, in German and English (N1, N4)`; Smoke `edge cases › E9, N1: reload during the dry walk five days later - …` (Datum + 5 Tage im echten Browser); Skript-Suche grün.
- N2: `node scripts/check-stable-docs.mjs` (Suche nach Benachrichtigungen im Code) und `tests/build/check-stable-docs.test.js` › `search in the code › finds notifications in the sources and counting of days only in domain and application`; der Smoke mit den Zählern der Erlaubnis-/Push-Aufrufe entfiel, weil die Suche jeden Aufruf im Code ausschließt.
- N3: Unit `i18n/stable.test.js` › `what the stable does not show (STA-024 N1, N3, N4) › the need texts and the need symbols are used by the stable screens only (N3)` (kein Bildschirm außerhalb des Stalls kennt Bedürfnis-Text oder Symbol), `… › no text outside the stable keys names a need or the state of a box (N3)` und `menu.test.js` › `menu: mark for pending move-ins (rule 53)` (Zeichen am „Stall" nur mit anstehendem Einzug).
- N5: Unit `ride-session.test.js` › `care does not change the ride (R16)`.
- E1–E13: je Grenzfall der Nachweis, der ihn vollständig belegt, ein Smoke nur, wo ein Browser nötig ist: E1 `start-flow.test.js`, `name-prompt.test.js`, `stable-screen-editor.test.js` (Standardname „Flash"/„Blitz"); E2 `stable-screen.test.js` (Gang bis Box 8), `stable-service.test.js`, `visual tour on <level>` (acht echte Pferde im Schritt `roster-8`); E3 bis E5 `stable-move-in.spec.js`; E6/E8 Smoke `edge cases › E6, E8: reload during the ride and during the grooming - …`; E7 `riding-unit.test.js`; E9 Smoke `edge cases › E9, N1: reload during the dry walk five days later - …` und `stable-save.test.js` › `… a dry walk counts at its start …`; E10 `stable-hud.test.js`, `stable-flow.test.js`; E11 `stable-save.test.js` › `… without a working storage the changes stay in memory and the notice shows once (A18)` und `… a horse is cared for to the end and counted although nothing can be written (E11)`; E12 `main.test.js`, `app.spec.js`; E13 Smoke `edge cases › E13: offline - …`.
- L1: `stable-harness` › `the stable page runs its tour on <level>` mit `groom-2` und `metrics` je Schritt sichtbar und vollständig.
- L2/L3/L6/L7: Unit `stable-budget.test.js` (Grenzen und Speicher mit echten Kennzahlen, beide Werte gerechnet) und Tour-Prüfungen `triangles`/`estimateMB ≤ arenaMB`; Zahl der Abweichung im PR.
- L4/L5: `stable-harness` › `shot <camera> on <level> (files | blocked)`: A ≤ `staticTriangles`, B ≤ `drawCalls`, Bestand ≤ `triangles`, Programme ≤ 12 („Niedrig") bzw. ≤ 13, gesperrt gleich geladen; `stable-details.spec.js` unverändert grün.
- L8/L9: `stable-overall` › `scene paths` (drei Wege hinein, drei hinaus: `between` ohne Objekte der verlassenen Szene) und `ten switches` (nach dem zehnten ≤ nach dem ersten, gelesen nach gezeichneten Bildern).
- L10/L13: Unit `stable-screen.test.js` › `shows the level of the engine and never writes the settings`, `crash-guard.test.js`, `scene-slot.test.js` › `measuresRiding › is true only while measuring, in the arena, with no switch running`; Smoke `scenes and level › riding after the stable: the arena is complete and the level is as before; a normal reload leaves no crash mark` (Reitplatz vollständig, Stufe und Automatik wie davor).
- L11: Smoke `circle › circle on the PC (mouse and keys, pony)` (Gasse, Nahansicht, Auswahl, Ablauf, Wahl nach „Reiten": `[data-hud="fps"]` sichtbar mit Zahl); Unit `fps-display.test.js`.
- L12: STA-027 angelegt, fehlende Tablet-Messung im PR benannt.
- A1–A6: Smoke `context loss › lost in every view and state: …` (Tipps, Gasse, Nahansicht, Auswahl mit Werkzeug, Ablauf, „Aussehen/Name": Hinweis-Ebene, Zustand gleich nach `restoreContext`, Ablauf endet wie „Zurück") und `context loss › lost while loading and in the ride choice: …` (Laden je Einstieg, gesattelt ohne Decke); Einzug `stable-move-in.spec.js` › `S12 …`; Grafikstufe `quality.test.js`, `stable-screen.test.js`.
- A7: Unit `crash-guard.test.js` (Stall-Marke) und `stable-screen.test.js` › `marks rendering when the stable is ready and releases it on destroy`; Smoke `scenes and level › riding after the stable: …` (Marke gesetzt, echtes Neuladen ohne Absturz).
- S1/S4/S5/S6/S7: `stable-overall` › `sizes on tablet|PC › the stable on <size>: buttons and spots, selections, ride choice, aisle and editor are inside the window, apart, and big enough` und `sizes on a phone › stable at 568 x 320, horse|pony: …` (`@variant`): Buttons im Fenster, nicht überdeckt, 14 Stellen/Maul/Tränke/Box frei und erreichbar, 64/44 px, „Reiten" am größten.
- S2/S3: derselbe Test für „Aussehen/Name" (Tablet, PC) und `sizes on a phone › results and pause at 568 x 320: …` (`@variant`, DOM-Rechtecke, `scrollHeight == clientHeight` außer Liste).
- V1/V3/V4/V8: Anhänge je Stufe und Schritt aus `stable-overall` › `visual tour on <level>`; Sicht-Prüfung (Fellfarben, Box-Zustände, Krippe/Tränke) durch den QA-Agenten im PR.
- V10: Anker Krippe/Tränke frei in `sizes on tablet|PC › the stable on <size>: …` und `sizes on a phone › stable at 568 x 320, horse|pony: …` (`elementFromPoint`).
- V2/V5/V6/V7/V9: derselbe Test über `data-state.scene`: Pony-`bounds` niedriger, `bounds` in `inner`, `tier` calm/full je Stufe, `front` 0 in der Nahansicht, `blanketVisible`; `context loss › lost while loading and in the ride choice: …` (`saddled`, kein `blanketVisible`).
- D1–D6: `node scripts/check-stable-docs.mjs` Exit 0 (Tabelle, Liste, Kernsätze, Begriffe, Verweise, Stichwörter, Code-Suche) und `tests/build/check-stable-docs.test.js`.

## References

- Ticket STA-024; Konzept Stall (Regeln, Nicht-Ziele, Grenzfälle, „Auswirkungen"); Architektur Stall („3D", „Oberfläche", „Tests", „Umsetzungswellen", „Release 2 – reduziertes Verhalten"); SRT-Architektur; CLAUDE.md.
- Kameras und Messbilder: Ticket STA-025a „Feste Kameras", `STA-025-messwerte.md` („Ausgangswerte", „Gemessene Werte nach STA-025b"); Scratch `render-sta025.mjs`.
- Playwright `Clock.setFixedTime` („Makes Date.now and new Date() return fixed fake time at all times, keeps all the timers running", `node_modules/playwright-core/types/types.d.ts`); Touch-Vorlage `ride.spec.js` (`createFinger`).
- three.js `WebGLRenderer.info.render` (`calls`, `triangles`, `autoReset` je `render()`), wie `engine.gpuMemory()`.

## Abweichungen bei der Umsetzung (Stand 2026-12-09, nach Prüfrunde 2)

- Kreis: `stable-overall.spec.js` fährt auf dem PC einen echten Parcours-Ritt (`rideCourseOne`) und
  putzt mit allen 6 Werkzeugen; der Tablet-Kreis fährt frei (der Bot des Parcours-Ritts steuert mit
  Tasten und folgt im Touch-Modus nicht) und bedient jeden Button per Antippen. Das Pony liegt im
  PC-Kreis absichtlich in Box 2: Der Parcours-Ritt bringt dort keinen Einzug dazwischen. Dass
  Parcours 1 ein Pferd bringt, belegt `stable-move-in.spec.js` › `S1 a course ride`.
- Gestrichen, weil Unit-Tests sie vollständig abdecken (CLAUDE.md, Browser-Tests sind die
  Ausnahme): das Zeichen am Menüeintrag (`menu.test.js`), E10 nur ein Pferd (`stable-hud.test.js`,
  `stable-flow.test.js`), E12 ohne WebGL (`main.test.js`, `app.spec.js`) und der doppelte Test
  `ride choice with a blanket` (die erste Hälfte von `lost in the ride choice`).
- Absturzschutz (Teil 5): `lost in every view` für Gasse, Nahansicht, Tipps und „Aussehen/Name",
  `lost while loading` für die drei Einstiege (Hauptmenü, „Zum Stall", „Zurück" der
  Parcours-Auswahl), `lost in a run`, `lost in the ride choice`, `lost with the groom selection open`
  und `crash mark in the stable`. Der Verlust während eines Einzugs steht in
  `stable-move-in.spec.js` › `S12`. Die Folgen für die Grafikstufe belegen `quality.test.js` und
  `stable-screen.test.js`; `stable-overall` hat dafür kein eigenes `level after loss`.
- V10 (Anker Krippe und Tränke frei) steht nicht in der Sicht-Tour, sondern in den Größen-Tests
  (`sizes on tablet|PC`, `sizes on a phone`): dort mit `elementFromPoint` gegen die Buttons; dass das
  Pferd sie nicht verdeckt, belegt `stable-layout.test.js` (Rechnung der Ansicht).
- `stable-harness.spec.js`: Auf „Niedrig" prüft der Test die Schritte bis `groom-2` einzeln; die
  übrigen Schritte der Tour werden durchlaufen (Messwerte vorhanden), damit die Liste der Runde alle
  20 Schritte hat. Die Zustände der Schritte liest `render-harness-screen.test.js` (jsdom); im
  Browser bleiben die Messwerte der echten Bilder und die Bilder selbst. Seit der Prüfrunde 2 hat die
  Tour den Schritt `close-4` (ausgemistete Box 4 ohne Vorderwand), damit die Bilder alle drei Zustände
  der Box zeigen.
- Pre-existing, nicht von diesem Ticket: `stable-details.spec.js` › `D1` (drei Tests) schlägt in
  diesem Container schon auf dem Stand vor STA-024 fehl, weil Chromium dreimal „GPU stall due to
  ReadPixels" als Warnung schreibt und `KNOWN_BROWSER_WARNINGS` (`tests/smoke/helpers.js`, gesperrt)
  sie nicht kennt.

## Umstellung auf Unit-Tests (Stand 2026-12-09, nach Prüfrunde 3)

Nach CLAUDE.md („Browser-Tests sind die Ausnahme", Entscheidung des Users 2026-12-08) hält
`stable-overall.spec.js` nur noch, was ein Unit-Test nachweislich nicht abdeckt; jeder Smoke nennt im
Kommentar „Why a browser test". Gestrichen oder in Unit-Tests überführt, mit dem belegenden Test in
der Verification oben: `last need sweaty`, `time passes` (Unit `stable-save.test.js` + i18n-Test, der
Browser-Teil ging in `E9, N1`), `no reminder` (Skript-Suche), `nothing outside the stable` (i18n-Test),
E1, E2, E7, E11, `level kept`, `tablet touch ride` (ging im Tablet-Kreis auf), `fps in every view`
(ging im PC-Kreis auf), `crash mark in the stable` (Unit + Neuladen in `riding after the stable`).
Zusammengelegt: E6 + E8 (ein Neuladen im Ritt, eins im Putzen), `lost in every view` + Auswahl + Ablauf
(eine Sitzung), die drei `lost while loading` + `lost in the ride choice` (eine Sitzung), die drei Tests
je Größe von Tablet und PC (ein Test je Größe).

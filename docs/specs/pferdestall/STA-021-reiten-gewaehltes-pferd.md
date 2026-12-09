# STA-021 – Reiten mit dem gewählten Pferd: Satteln, Wahl, „Zum Stall" (Mini-Spec)

Ticket `docs/features/pferdestall/tasks/STA-021-web-reiten-gewaehltes-pferd.md`; Vertrag: Architektur „Oberfläche" (feste Schnittstelle `ride-choice.js`, „Festlegungen zum Stall-Bildschirm (STA-016a)", neu „Festlegungen zum Reiten mit dem gewählten Pferd (STA-021)"), „stable-flow.js" (Zeilen `close`/`rideChoice`), „ride-origin.js", „Stall-Szene" (`play('saddleUp')`, `setTack`, „Sattel und Decke", STA-013a), „i18n", „Tests", „Umsetzungswellen und Datei-Ownership", „Release 2 – reduziertes Verhalten". Basis: Branch `work/sta-016a` (vor dem ersten Code und vor den letzten Gates mergen).

## Outcome

„Reiten" in der Nahansicht macht das Pferd zum gewählten Pferd (sofort gespeichert), startet `play('saddleUp')` und zeigt im selben Schritt die Wahl mit „Freier Modus" und „Parcours" (grün, ≥ 64 × 64) plus „Zurück"; die Wahl wirkt beim ersten Tipp, auch mitten im Satteln. „Zurück" bricht das Satteln ab (Pferd ohne Sattel, Decke wieder sichtbar); „Freier Modus"/„Parcours" setzen den Sattel unter dem sofort deckenden Schleier zurück, merken `rideOrigin.leftStable()` und verlassen den Stall über den einen Weg aus STA-016a. Ergebnisanzeige und Pausemenü bieten „Zum Stall" (Nahansicht des gerittenen Pferdes), „Zurück" der Parcours-Auswahl führt nach einem Verlassen über die Wahl in den Stall, die Parcours-Auswahl zeigt zur Bestleistung den aktuellen Pferdenamen, die Ergebnisanzeige den Namen aus `summarizeResult().horse`. SRT-Konzept Regeln 35, 38, 40, 54, 55 sind nachgezogen.

## Scope

- In: `src/adapters/ui/screens/stable/ride-choice.js` (Inhalt) + neuer Test `ride-choice.test.js`; Abschnitt STA-021 in `i18n/stable.js` (`stable.ride.{title,free,course}`, `results.toStable`, `pause.toStable`, `courses.bestHorse`) und in `styles/stable.css` (Wahl).
- In: `src/main.js` (Dienst `rideOrigin`, Bildschirmwechsel an `onScreen`), `courses/screens.js` („Zurück", Name zur Bestleistung, „Zum Stall", Name aus `summary.horse`), `ride-screen.js` („Zum Stall" im Pausemenü, ein Aussehen-Schnappschuss), additiv `styles/courses.css`/`styles/ride.css` nur falls 568 × 320 es verlangt.
- In: Smoke `tests/smoke/stable-ride.spec.js` (neu), `courses.spec.js` (brechende Stellen + neue Namens-Fälle), `ride.spec.js` (nur Zahl der Pause-Buttons); `fixed-files.test.js` (nur Block „ride choice (empty content)" weg); SRT-Konzept R35, R38, R40, R54, R55 (nur Sätze zu diesem Verhalten); Ticket-Nachweise.
- Out: alles aus Ticket-„Out": Navigations-Logik (STA-003, unverändert), Rahmen/Testhaken/Schleier/Szenenwechsel (STA-016a, STA-004), Ablauf und Kamera des Satteln (STA-013a), Sattel/Decke-Optik (STA-010), Reiteinheit und Decke ab (STA-008), Pony auf dem Reitplatz (STA-015), Decke im Spiel (STA-020), Einzüge/Ankündigung (STA-022a/b), Stall-Tipps (STA-023), Klang (STA-006).

## Constraints

- MUST: Schichten wie CLAUDE.md; kein neuer Domain-/Application-Code (Regeln liegen schon in `stable-flow.js`, `ride-origin.js`, `stable-service.js`, `course-catalog.js`, `result-summary.js`); Bildschirme rufen nur diese auf. TDD für `ride-choice.js` über reine Fakes (Vitest, `environment: 'node'`).
- MUST: feste Schnittstelle `createRideChoice(deps) → { open(slot), close(), select(box), leave(to), notify(msg), dispose() }` unverändert; Buttons nur über `slot.add({ id, … })`; Symbole aus `stable-icons.js` (`rideFree`, `rideCourse`); „Zurück"/Esc bleibt beim HUD.
- MUST NOT: `stable-screen.js`, `stable-hud.js`, `stable-layout.js`, `stable-places.js`, `stable-icons.js`, `platform/test-hooks.js`, `src/adapters/view3d/**` (auch `horse/**`, `STABLE_LIMITS`), `ride-session.js`, `src/application/**`, `src/domain/**`, `tests/smoke/stable.spec.js`, `stable-release2.spec.js`, `helpers.js` ändern; keine Szene anfordern außerhalb des Stall-Bildschirms; keine Assets; keine Spielwerte.
- MUST: `leave` setzt den Sattel im selben synchronen Aufruf zurück, in dem `leaveStable(to)` den Schleier zeigt (kein Bild dazwischen); `setBlanket` wird nie gerufen.
- MUST: Smoke wartet nur auf `settled`/Zustände des Testhakens, nie auf feste Zeiten.
- Entscheidung (Buttons der Wahl): Kennungen `rideFree`/`rideCourse` (nicht in `OWN_IDS` von `stable.spec.js`, die Datei bleibt grün), `variant: 'ride'` (grün wie „Reiten"), Texte `stable.ride.free|course`; `slot.el` bekommt beim Öffnen `role="group"` + `aria-label` = `t('stable.ride.title')`, beim Schließen entfernt (der Titel ist nur Bedienhilfe, das Design zeigt keinen Titel).
- Entscheidung (Anordnung): nur CSS im Abschnitt STA-021: `.stable-slot-strip:has(> .stable-btn-ride)` als Size-Container mit Flex-Wrap und 8 px Abstand; Buttons `flex: 1 1 0`, min. 64 × 64; per `@container (aspect-ratio < 1)` `flex-basis: 100 %` (übereinander, bei 568 × 320 je 136 × 136), sonst nebeneinander. Kein Eingriff in Layout/HUD.
- Entscheidung (Satteln): `select(box)` = `service.selectHorse(box)`, dann `handle = scene.play('saddleUp', box)`; wirft `play`, dann `console.error` + `scene.horse(box).setTack(1)`. Taps senden sofort `flow.send({ type: 'ride', mode })`, unabhängig vom Satteln; nach `notify({type:'lost'})` bis `restored` ignoriert (Tastatur-Fokus unter der Hinweis-Ebene).
- Entscheidung (Rückwege): `close()` und `dispose()` (nur bei offener Wahl): `handle?.cancel()`, `scene.horse(box)?.setTack(0)`, Gruppe entfernen, `slot.clear()`. `leave(to)`: `handle?.cancel()`, `setTack(0)`, `deps.app.services.rideOrigin?.leftStable()`, `deps.leaveStable(to)`. `notify('restored')` bei offener Wahl: `setTack(1)`; sonst, und für `reconciled`/`cancelRun`, ohne Wirkung.
- Entscheidung (Verdrahtung): in `main.js` inline `app.services.rideOrigin = createRideOrigin()` und `app.on('screen', ({ name }) => …onScreen(name))` (Verdrahtung wie beim Riding-Unit-Gate, kein neues Modul). Parcours-Auswahl: `const target = services.rideOrigin?.courseSelectBack() ?? { screen: 'menu' }; app.go(target.screen, target.params)`.
- Entscheidung („Zum Stall"): Button `data-action="toStable"`, `btn btn-secondary`, in der Ergebnisanzeige hinter „Zur Auswahl", im Pausemenü hinter „Zur Auswahl"/„Zum Menü"; Ziel `app.go('stable', { entry: 'toStable' })` ohne weitere Logik (Abbruch ohne Wertung wie `quit`, weil die Wertung nur am Ziel entsteht).
- Entscheidung (Pferdename): Ergebnisanzeige liest `summary.horse` statt `selectedHorse`; Parcours-Auswahl: nur bei `best` eine Zeile `span.course-best[data-best-horse]` mit `t('courses.bestHorse', { name: displayName(bestHorse, t(bestHorse.nameKey)) })`; Schlüssel neu (Architektur-i18n ergänzt), im Abschnitt STA-021 von `i18n/stable.js`.
- Entscheidung (Texte DE/EN): `stable.ride.title` „Wie möchtest du reiten?"/„How do you want to ride?", `stable.ride.free` „Freier Modus"/„Free Riding" (wie `menu.free`), `stable.ride.course` „Parcours"/„Courses" (wie `menu.courses`), `results.toStable` und `pause.toStable` „Zum Stall"/„To stable" (wie „To menu"), `courses.bestHorse` „mit {name}"/„with {name}".
- Entscheidung (`ride-screen.js`): `const rider = selectedHorse(store)` einmal direkt nach dem Erzeugen der Sitzung; `setAppearance({ coat: rider.coat, marking: rider.marking, size: session.horseSize })`; der Kommentar „STA-021 must unify" wird ersetzt (eine Quelle je Ritt; `ride-session.js` bleibt unberührt).
- Entscheidung (Tests anderer Tickets): `fixed-files.test.js` verliert nur den Block der Wahl (ersetzt durch den Schnittstellen-Test in `ride-choice.test.js`; Regel in der Architektur); `ride.spec.js` nur `toHaveCount(5)` → `6`; `courses.spec.js` bekommt neue Fälle für die Namens-Kriterien, weil das Ticket sie dort als Nachweis verlangt (Architektur-Ownership ergänzt). Platzbedarf bei 568 × 320 nur additiv in den Querformat-Blöcken von `courses.css`/`ride.css`.
- Entscheidung (Smoke „mitten im Satteln"): Tipp per `element.click()` im selben Seiten-Task, in dem `stable().settled === false` und `saddled === true` gelesen werden (`waitForFunction`, Polling `raf`); Ergebnis im selben Task prüfen (Ansicht, `saddled`, Schleier).
- Entscheidung (Aussehen auf dem Reitplatz): Größe über `ride().horseSize`/`horseSize()`, Fellfarbe über Bild-Helligkeit (Vorbild `ride-pony.spec.js`: graues Pony vs. schwarzes Pferd), Abzeichen über `store('stable').selectedBox` + Weg aus STA-007 (`ride.spec.js`); ein Testhaken für das Abzeichen kommt nicht dazu (`test-hooks.js` ist gesperrt). „Gepflegt": Reitpferd ohne `care` (`care-display.test.js`) + Smoke mit Schmutz/Schweiß/Decke.

## Files

- Owns: `src/adapters/ui/screens/stable/ride-choice.js`, `ride-choice.test.js` (neu), `tests/smoke/stable-ride.spec.js` (neu), Abschnitte STA-021 in `i18n/stable.js` und `styles/stable.css`, diese Spec, Ticket-Haken.
- Changes (nur das Genannte): `src/main.js`, `src/adapters/ui/screens/courses/screens.js`, `src/adapters/ui/screens/ride-screen.js`, ggf. `styles/courses.css`/`styles/ride.css` (additiv, Querformat-Block), `stable/fixed-files.test.js` (ein Block), `tests/smoke/courses.spec.js`, `tests/smoke/ride.spec.js` (eine Zahl), `docs/features/springreiten-trainer/concept.md` (R35, R38, R40, R54, R55), Architektur (Festlegungen-Block STA-021, i18n, Ownership; schon in diesem Schritt eingetragen).
- Reads: `stable-screen.js`, `stable-hud.js`, `stable-places.js`, `stable-layout.js`, `stable-icons.js`, `application/{ride-origin,stable-flow,stable-service,course-catalog,result-summary,horse-service,riding-unit}.js`, `view3d/stable/{sequences,stable-scene}.js`, `platform/test-hooks.js`, `tests/smoke/{helpers,stable,ride-pony,ride}.spec.js`, `tests/support/color.js`.
- Forbidden: siehe MUST NOT; dazu `appearance-editor.js`, `selections/**`, `move-in.js`, `stable-help.js` (STA-017, STA-022a parallel/später).

## Tasks

1. `git merge --no-edit work/sta-016a`; Gates `fast` grün als Ausgangslage.
2. Rot/grün `ride-choice.test.js`: Schnittstelle; `open(slot)` legt genau `rideFree`, `rideCourse` (Symbol, Text, `variant 'ride'`) an, setzt Gruppe/Label; Block in `fixed-files.test.js` entfernen.
3. Rot/grün: `select(box)` ruft `selectHorse(box)` vor `play('saddleUp', box)`; `play` wirft → `setTack(1)`, Fehler geloggt.
4. Rot/grün „Wahl sofort bedienbar während des Sattelns": Fake-Szene mit nie endendem `done`; Tap auf beide Buttons sendet sofort `ride`/`free` bzw. `course`; nach `lost` nichts, nach `restored` wieder.
5. Rot/grün „Zurück mitten im Satteln": `close()` bei laufendem Satteln → `cancel()`, `setTack(0)`, `slot.clear()`, Gruppe weg, kein `setBlanket`.
6. Rot/grün `leave('free'|'course')`: Reihenfolge `cancel` → `setTack(0)` → `leftStable` → `leaveStable(to)`, alles synchron; ohne `rideOrigin` kein Fehler.
7. Rot/grün `notify`: `restored` offen → `setTack(1)`, geschlossen → nichts; `dispose()` offen wie `close()`.
8. Rot/grün (in `ride-choice.test.js`): die sechs Schlüssel DE und EN vorhanden und nicht leer; dann Texte in `i18n/stable.js` (Abschnitt STA-021).
9. CSS der Wahl im Abschnitt STA-021 von `stable.css`.
10. `main.js`: `rideOrigin` + `screen`-Listener; `courses/screens.js`: „Zurück", Zeile `data-best-horse`, „Zum Stall", `summary.horse`.
11. `ride-screen.js`: `toStable` im Pausemenü (Text in `renderTexts`), Aussehen-Schnappschuss.
12. Gates `fast`; Smoke `courses.spec.js` (brechende Stellen, neue Namens-Fälle), `ride.spec.js` (6).
13. Smoke `stable-ride.spec.js` je Kriterium (unten; Hilfen wie `snap`, `settled`, `openStable`, Helligkeits-Fenster lokal in der Datei, `helpers.js` bleibt); bei 568 × 320 ggf. additive Regeln in `courses.css`/`ride.css`.
14. SRT-Konzept R35, R38, R40, R54, R55; Ticket: Nachweis je Kriterium; Messwerte (Lage/Größe der Wahl-Buttons, Höhen von Ergebnisanzeige und Pausemenü bei 568 × 320) in einen Anhang dieser Spec bzw. den PR.
15. Merge `work/sta-016a` erneut; Gates `full` (Hintergrund, auf Abschluss warten); Commit `STA-021`.

## Verification

Vorbereitete Spielstände (v2, `stableHelpSeen: true`): mehrere Pferde (Box 1 Pferd, Box 2 graues Pony, Box 3 schwarzes Pferd mit `blanket: true`), offene Bedürfnisse und schmutzige Box. Smoke = `stable-ride.spec.js`, wenn nicht anders genannt.

- „Reiten": V1 Tipp → `store('stable').selectedBox` = Box, nach `page.reload()` gleich (Smoke) · V2 zweites Pferd „Reiten" → nur dieses gewählt (Smoke) · V3 nach dem Tipp `settled === false` und `horses[b].saddled === true`, später `settled` und weiter gesattelt; kein weiterer Tipp nötig (Smoke) · V4 im selben Task wie der Tipp: `view === 'rideChoice'`, Buttons genau `back`, `rideFree`, `rideCourse` (Smoke) · V5 Klick auf `rideFree`, `rideCourse`, `back` je bei `settled === false` wirkt sofort (Smoke, Polling `raf`; Unit `ride-choice.test.js` Task 4) · V6 `boxes[b-1].front === false`, `anchors.mouth/pet/bedding.visible` und außerhalb aller `buttons` (Smoke) · V7 Pferd mit allen Bedürfnissen + schmutzige Box: „Reiten" nicht ausgegraut, Wahl erscheint, kein Hinweis-Text (Smoke) · V8 `audio().ambience === 'stable'`, `ambiencePlaying`, `!musicPlaying` in der Wahl (Smoke).
- Decke/Sattel: V9 Box 3 mit Decke: ab dem Tipp `saddled && !blanketVisible` (Smoke) · V10 nach „Zurück" `blanketVisible`, `store` Decke noch `true` (Smoke; Unit Task 5) · V11 „Parcours" → Parcours-Auswahl → „Zurück": Decke im `store` weiter `true`, `blanketVisible` (Smoke) · V12 `loseContext` mitten im Satteln, `restoreContext` → `settled`, `saddled && !blanketVisible`, die drei Buttons sichtbar, `rideCourse` wirkt (Smoke; Unit Task 7) · V13 Verlassen mitten im Satteln; zurück über Hauptmenü, „Zum Stall", „Zurück" der Parcours-Auswahl: `saddled === false`, `blanketVisible` (Smoke).
- „Zurück" aus der Wahl: V14 Zurück und Esc → `close`, gleiche Box, `saddled === false`, `selectedBox` unverändert (Smoke) · V15 mitten im Satteln: im selben Task `saddled === false` (Smoke; Unit Task 5) · V16 Ansichten je Bild aufgezeichnet: nach „Zurück" direkt `close`, nie `help`/`moveIn`, kein Schleier (Smoke).
- Vom Stall auf den Reitplatz: V17 `rideFree` → `screen() === 'ride'`, `ride().mode === 'free'`, Box 2 (graues Pony): `horseSize === 'pony'`, Helligkeit > 0,45 (Fenster und Grenze aus `ride-pony.spec.js`, in die eigene Datei kopiert), `ridingUnit().box === 2` (Smoke) · V18 `rideCourse` → `courseSelect`, `musicPlaying`, `ambience === null` (Smoke) · V19 Parcours 1 starten: `horseSize` und `ridingUnit().box` im Vorstart (nach „Los") und im Ritt (Smoke) · V20 im selben Task wie der Klick: Schleier sichtbar, Übergang `0s`/Deckkraft 1, `saddled === false` (Smoke; Unit Task 6) · V21 Spielstand mit Schmutz, Schweiß, Decke: Ritt startet, Decke im `store` mit Beginn der Reiteinheit ab (Smoke) + `care-display.test.js` „does nothing without care" · V22 Recorder je Bild auf allen vier neuen Wegen: nie Stall-Bildschirm ohne Schleier bei `scene().kind !== 'stable'` oder `switching`, nie anderer Bildschirm bei `kind === 'stable'`/`switching` (Smoke).
- „Zurück" der Parcours-Auswahl: V23 nach `rideCourse` → `stable`, `view === 'close'`, Box = gewähltes Pferd (Smoke) · V24 dort `saddled === false`, gewählt, Decke sichtbar (Smoke) · V25 nach Ritt über „Zur Auswahl" aus Ergebnisanzeige (`__zhfTest.go('results', …)` nach Verlassen über die Wahl) und aus dem Pausemenü → Stall (Smoke) · V26 nach Besuch von Hauptmenü bzw. Stall → „Zurück" führt ins Menü (Smoke + `ride-origin.test.js`) · V27 Parcours-Auswahl aus dem Hauptmenü → Menü (Smoke + `courses.spec.js` bestehender Fall) · V28 nach Verlassen über die Wahl: Pause „Zum Menü" im freien Modus → `menu` (Smoke).
- „Zum Stall": V29 Ergebnisanzeige zeigt `again`, `next`, `toSelect`, `toStable` (Smoke) · V30 Pausemenü `toStable` im Vorstart, im Parcours-Ritt, im freien Modus (Smoke) · V31 je einmal nach Start über die Wahl und über das Hauptmenü (Smoke) · V32 `toStable` → `stable`, `close`, Box des gerittenen Pferdes, keine Tipps/Einzüge (Smoke) · V33 nach Start-Linie und einem Sprung: Pause → `toStable` → `progress` ohne Sterne/Bestleistung/Freischaltung/`finishedRides`, Sprungzähler erhöht (Smoke, Vorbild `courses.spec.js` „aborting") · V34 übrige Buttons wie bisher (`courses.spec.js`, `ride.spec.js` mit 6 Pause-Buttons).
- Hauptmenü: V35 nach „Reiten" bei Box 3 (schwarz) → Menü → „Freier Modus" bzw. Parcours 1: `horseSize === 'horse'`, Helligkeit < 0,35 (Fenster aus `ride.spec.js`, kopiert), `ridingUnit().box === 3` (Smoke) · V36 dabei kein `stable` in den Bildschirmen, keine Szene `stable` in `scene().switches`, kein `saddleUp` (Smoke).
- Pferdename: V37 `.results-horse` enthält den Namen aus `horseBox` (`courses.spec.js`) · V38 `[data-course="1"] [data-best-horse]` „with Sunny" bei `horseBox: 2` (`courses.spec.js`) · V39 Umbenennen im Stall-Editor, dann Parcours-Auswahl: neuer Name; Vorgabe-Name nach `setLanguage('de')` „mit Sonne" (Smoke) · V40 Bestleistung ohne `horseBox` → „with Blitz" (`courses.spec.js`, vorbereiteter Spielstand) · V41 offener Parcours ohne Bestleistung: kein `[data-best-horse]` (`courses.spec.js`).
- Farben/Größen/Texte: V42 `rideFree`/`rideCourse` Hintergrund = der von `ride` (grün), je Symbol (`svg`) und nicht leerer Text; `back` hell mit Rahmen (Smoke, berechnete Styles, `tests/support/color.js` Kontrast ≥ 4,5) · V43 `buttons`: beide ≥ 64 × 64, Abstand > 0, `back` ≥ 44 × 44 (Smoke) · V44 `toStable` hat dieselbe Klasse/Hintergrund/Rahmen wie `toSelect`, Text, ≥ 44 × 44 (Smoke) · V45 568 × 320: Wahl-Buttons im Fenster, paarweise disjunkt, Mittelpunkt per `elementFromPoint` trifft sie, kein Scrollen (Smoke) · V46 568 × 320: Ergebnisanzeige (mit sechs Auszeichnungen) und Pausemenü: jedes `[data-action]` im Fenster und per `elementFromPoint` getroffen, `scrollHeight <= clientHeight` (Smoke) · V47 DE/EN: „Freier Modus"/„Free Riding", „Parcours"/„Courses", „Zum Stall"/„To stable" (Smoke mit `setLanguage`; Unit Task 8).

## References

- Ticket STA-021; Konzept R6–R10, R15, R16, R22, R27–R32, R35, R36; SRT-Konzept R6, R10, R35, R38–R40, R51, R54, R55, R57; Architektur (s. oben); Mini-Specs STA-003, STA-008, STA-013a, STA-015, STA-016a.
- Satteln als kurze, nicht abzuwartende Animation (Darstellung `SADDLE_UP_S = 1,2 s`, `sequences.js`, STA-013a); `restoreAfterContextLoss` setzt ein laufendes Satteln auf sein Ziel (`settle()`).
- MDN „CSS container queries" / `container-type: size` (Größen-Abfragen auf einen Container mit fester Größe, Baseline seit 2023): https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/container-type
- WCAG 2.2: 1.4.1 (nicht nur Farbe), 1.4.3 (Kontrast 4,5 : 1), 2.5.5 (44 × 44); WAI-ARIA `role="group"` mit `aria-label` für zusammengehörige Buttons.

## Anhang: Umsetzungsstand und Nachweise

Abweichungen von dieser Spec: die Anordnung der Wahl-Buttons (Entscheidung „Anordnung") ist seit Review-Runde 1
anders umgesetzt, quadratische Buttons mit `width: max(64px, min(100cqw, 136px, (100cqh - 8px) / 2))` statt
`flex-basis: 100 %` (siehe unten); sonst keine inhaltlichen. `ride-choice.js` ruft `rideOrigin.leftStable()` nur
über `deps.app.services.rideOrigin` (wie festgelegt); `notify('restored')` setzt den Sattel nur, wenn die
Wahl offen ist und ein Pferd gesattelt wird. Nach `leave` ist der Sattel-Zustand der Datei geleert, ein
späteres `dispose()` fasst die Szene nicht mehr an.

Review-Runde 1 (2026-12-07): Die Wahl-Buttons sind in einem schmalen Streifen (Spalte rechts, 1024 × 768,
1280 × 800) quadratisch statt schmaler Säulen (Abschnitt STA-021 in `stable.css`: Container-Abfrage
`aspect-ratio < 1`, Breite `max(64px, min(100cqw, 136px, (100cqh - 8px) / 2))`, Schrift und Symbol nach
Breite, Beschriftung umbrechend); die Aktionszeile der Ergebnisanzeige ist im Querformat kompakter
(`courses.css`, `max-height: 520px`: Abstand 6 px, Button-Innenabstand 4 × 9 px, 0,95 rem), damit
„Zum Stall" auf Deutsch bei 568 × 320 in derselben Reihe bleibt und die Auszeichnungen nicht überdeckt.

Nachweise (Unit: `ride-choice.test.js`; Smoke: `tests/smoke/stable-ride.spec.js` = SR, `courses.spec.js` = CS,
`ride.spec.js` = RS). Spalte „Test" nennt den Titel (Anfang) im Smoke:

| Kriterium (Ticket-Abschnitt) | Test |
| --- | --- |
| „Reiten" speichert, gilt nach Neuladen, nur ein gewähltes Pferd, Wahl im selben Schritt | SR „chooses the horse for good, saddles it …" |
| Satteln ohne weiteres Zutun; Wahl bedienbar mitten im Satteln | SR „the choice works at the first tap while saddling still runs …", „"Courses" opens …"; Unit Task 4 |
| Pferd bis zu den Hufen frei, Vorderwand weg (V6) | SR „with open needs and a dirty box …" (`front`, Anker `mouth`/`pet`/`bedding` sichtbar und außerhalb der Buttons) |
| „Reiten" bei offenen Bedürfnissen und schmutziger Box, kein Hinweis (V7) | SR „with open needs and a dirty box …" |
| Keine Musik, Stall-Atmosphäre in der Wahl (V8) | SR „with open needs and a dirty box …" (`ambience`, `ambiencePlaying`, `!musicPlaying`) |
| Decke ab ab dem Tipp, zurück nach „Zurück", im Store weiter da (V9, V10) | SR „a black horse with a blanket: the blanket is gone from the first tap …" |
| Decke bleibt bis zur Reiteinheit (V11) | SR „"Courses" opens the course selection …" |
| Verlust des Kontexts in der Wahl und mitten im Satteln (V12) | SR „a lost graphics context in the middle of the choice …", „… in the middle of saddling …" |
| Kein Sattel auf jedem Rückweg nach Verlassen mitten im Satteln (V13) | SR „left in the middle of saddling: back at the stable by the menu …" |
| „Zurück"/Esc: Nahansicht, kein Sattel, gewählt, keine Einstiegs-Schritte, kein Schleier (V14, V16) | SR „"Back" leads straight …", „"Esc" leads straight …" (Ansicht je Bild) |
| Zurück mitten im Satteln in derselben Aufgabe (V15) | SR „a black horse with a blanket …"; Unit Task 5 |
| „Freier Modus": Größe, Fell, Abzeichen (V17) | SR „the choice works at the first tap … free riding with the pony" (Größe, Helligkeit > 0,45, Abzeichen im Store) |
| „Parcours": Menü-Melodie, keine Atmosphäre (V18) | SR „"Courses" opens the course selection with music …" |
| Kurs nach der Wahl mit diesem Pferd, Vorstart und Ritt (V19) | SR „a course started after the choice is ridden with this horse …" |
| Schleier sofort, Sattel ab (V20) | SR „the choice works at the first tap …" (`veil`, `0s`); Unit Task 6 |
| Pferd auf dem Reitplatz gepflegt, Decke ab mit Reiteinheit (V21) | SR „the four new ways …" und „… rides the chosen black horse, groomed …"; `care-display.test.js` „does nothing without care" |
| Szene immer vollständig, vier neue Wege (V22) | SR „the four new ways never show a half built scene …" (Aufzeichnung je Bild) |
| „Zurück" der Parcours-Auswahl in den Stall, kein Sattel, gewählt, Decke (V23, V24) | SR „"Courses" opens the course selection …" |
| … auch nach „Zur Auswahl" aus Ergebnisanzeige und Pausemenü; nach Hauptmenü- und Stall-Besuch ins Menü (V25, V26) | SR „"Back" of the course selection leads to the stable after "To courses" …"; `ride-origin.test.js` |
| „Zurück" aus dem Hauptmenü-Weg ins Menü (V27) | CS (bestehender Fall), SR „"Courses" opens …" |
| „Zum Menü" nach Verlassen über die Wahl (V28) | SR „after riding through the choice the pause menu still says "To menu" …" |
| Ergebnisanzeige mit vier Buttons, Farben wie „Zur Auswahl", ≥ 44 × 44 (V29, V44) | SR „the results screen offers "To stable" next to the other buttons" |
| Pausemenü „Zum Stall": freier Modus, Vorstart, Parcours-Ritt (V30), Farben/Größe (V44) | SR „the pause menu of free riding leads to …", „a course started after the choice …" |
| „Zum Stall" nach Start über die Wahl und über das Hauptmenü (V31, V32) | SR „the four new ways …", „… rides the chosen black horse …", „the pause menu of free riding …" |
| Abbruch ohne Wertung, Sprung gezählt (V33) | SR „"To stable" from the course ride counts as an abort without a rating …" |
| Übrige Buttons unverändert (V34) | CS, RS (6 Pause-Buttons) |
| Hauptmenü reitet mit dem gewählten Pferd, ohne Satteln und ohne Stall (V35, V36) | SR „riding from the main menu … rides the chosen black horse …" (Größe, Helligkeit < 0,35, Reiteinheit, nie Stall-Bildschirm oder -Szene) |
| Pferdename Ergebnisanzeige, Bestleistung, ohne Pferd, ohne Bestleistung (V37, V38, V40, V41) | CS |
| Umbenennen, danach Parcours-Auswahl; Vorgabename je Sprache (V39) | SR „the name of the horse … renamed in the stable …", „the default name of a horse follows the language …" |
| Wahl: grün wie „Reiten", Symbol und Text, „Zurück" hell mit Rahmen, Abstand, Größen (V42, V43) | SR „the choice buttons are green, big enough …" |
| Wahl und Pausemenü bei 568 × 320 (V45); Ergebnisanzeige mit sechs Auszeichnungen EN und DE (V46) | SR „568 x 320: the choice and the buttons …", „results at 568 x 320" (en, de; jede Auszeichnung und jeder Button getroffen) |
| Wahl auf Tablets 1024 × 768 und 1280 × 800, EN und DE: quadratisch, Beschriftung ganz | SR „the choice on tablets …" |
| Texte DE/EN (V47) | SR „German texts of the choice, of the results and of the pause menu"; Unit Task 8 |

Messwerte (Chromium, SwiftShader, Spielstand mit Box 1 bis 3; Lage x, y, Breite × Höhe in CSS-Pixeln):

- Symbole der Wahl: 30 % der Button-Breite (26 bis 44 px). Deutscher „Zurück"-Text der Wahl im 104-px-Button
  knapp (scrollWidth 103 > 98). Ergebnisanzeige bei 1024 × 768: „Zum Stall" allein in zweiter Reihe, 44 px hoch.
  Wahl-Buttons auf dem Tablet 64 × 64 mit 10,9 px Schrift, auf 568 × 320 136 × 136 mit 17,6 px.

- 640 × 400: `rideFree` 496, 60, 136 × 136; `rideCourse` 496, 204, 136 × 136 (Abstand 8 px); `back` 8, 8, 104 × 44;
  Ergebnisanzeige (sechs Auszeichnungen) 287 hoch, Inhalt ohne Scrollen (211/211), Buttons 44 hoch in einer Reihe.
- 568 × 320: `rideFree` 424, 20, 136 × 136; `rideCourse` 424, 164, 136 × 136; `back` 8, 8, 104 × 44;
  Ergebnisanzeige 287 (EN) bzw. 288 (DE) hoch, Inhalt 211/211, vier Buttons in einer Reihe (Breiten EN 67/114/106/92,
  DE 90/162/118/94 px), alle sechs Auszeichnungen per `elementFromPoint` getroffen; Pausemenü (6 Buttons) 271 hoch,
  Inhalt 265/265. Vor der Änderung der Review-Runde war die deutsche Ergebnisanzeige hier 288 hoch mit Scrollen
  (156/211) und ohne getroffene Auszeichnungen.
- 1024 × 768 und 1280 × 800: `rideFree`/`rideCourse` je 64 × 64 (Abstand 8 px) in der Spalte rechts, Beschriftung
  (EN „Free Riding"/„Courses", DE „Freier Modus"/„Parcours") nicht abgeschnitten. Vorher 64 × 285 bzw. 64 × 275 mit
  abgeschnittenem „Courses" und „Parcours".

## Nachtrag 2026-12-08: Browser-Tests nur für das, was kein Unit-Test belegt
`tests/smoke/stable-ride.spec.js` wurde auf das verkleinert, was nur der echte Browser zeigt (3D-Pferd
gesattelt, Pixel, Layout, Schleier-Rekorder, WebGL-Verlust, Weg über mehrere Bildschirme). Alles
andere belegen Unit-Tests: `courses/screens.test.js` (neu: Parcours-Auswahl und Ergebnisanzeige),
`i18n/stable.test.js` (Texte DE/EN), `ride-choice.test.js`, `stable-flow.test.js`, `ride-origin.test.js`,
`riding-unit.test.js`, `ride-session.test.js`. Die Nachweise im Ticket nennen die jeweiligen Tests.

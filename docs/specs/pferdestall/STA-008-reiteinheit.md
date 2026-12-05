# STA-008 – Reiteinheit (Mini-Spec)

Ticket: `docs/features/pferdestall/tasks/STA-008-web-reiteinheit.md` · Welle 2 · Ausgangs-Commit `f94d60f`. `Rn` = Regel im Stall-Konzept, `SRT-Rn` = Regel im Springreiten-Trainer-Konzept, `An` = n-tes Akzeptanzkriterium des Tickets in dessen Reihenfolge: Bedürfnisse A1–A13, Reine Reitzeit und Reiteinheit A14–A22, Decke A23–A24, Bestleistung A25–A30, Neue Pferde A31–A40, Stall nicht sichtbar A41–A42, Bestehendes A43–A44.

## Outcome

- `src/application/riding-unit.js` führt die Reiteinheit (Beginn beim Betreten des Reitplatzes, Ende in Hauptmenü/Stall/Neuladen) mit summierter reiner Reitzeit; beim beendeten Parcours-Ritt oder ab `TUNING.stable.minRidingTimeS` (45 s) öffnet sie je Reiteinheit einmal die Bedürfnisse des gerittenen Pferdes (sofort gespeichert), zu Beginn nimmt sie die Decke ab.
- Die Ritt-Sitzung meldet reine Reitzeit und beendete Ritte, speichert `horseBox` je neuer Bestleistung und vermerkt erfüllte Einzugs-Bedingungen sofort (`syncMoveIns`): mitten im Reiten als Kommando `newHorses`, bei Rittende in `finished.params.newHorses`.
- `result-summary.js` und `course-catalog.js` liefern Pferd und neue Pferde als Daten; sichtbar ändert sich nichts (keine Ankündigung, Ergebnisanzeige wie bisher).
- SRT-Konzept nennt bei den Begriffen „Reiteinheit" und „reine Reitzeit" mit Verweis; alle fünf Gates grün.

## Scope

- In: neu `riding-unit.js` (+Test), neu `ui/riding-unit-gate.js` (+Test); `ride-session.js` (`ridingUnit`, `horseBox`, `newHorses`); `domain/progress/progress.js` (`horseBox`, `bestHorseBox`); `progress-service.js` (`finishRide(…, { horseBox })`); `result-summary.js`; `course-catalog.js`; `main.js` (Dienst + Gate); `ride-screen.js` (nur Übergabe); `test-hooks.js` (nur `ridingUnit()`); `tests/support/autopilot.js` (nur Option `ridingUnit`); Smoke `courses.spec.js` (zwei bestehende Tests ergänzt); SRT-Konzept (nur Begriffe); Architektur-Nachtrag „Festlegungen zur Reiteinheit (STA-008)" (schon eingetragen).
- Out: Fachlogik der Bedürfnisse und Dienst `applyRideNeeds`/`takeOffBlanket` (STA-002/STA-007, fertig); Versorgt-Bedingungen Box 7/8 (STA-007); Auswerten von `newHorses`, Ankündigung, Zeichen, Einzug, i18n-Texte (STA-022); Pferdename in Parcours-Auswahl/Ergebnisanzeige aus den neuen Angaben, `courses/screens.js`, „Zum Stall" (STA-021); Größe/`tuningForSize` (STA-015); Stall-Darstellung (STA-010/011/013/016); Ticket-Status und -Index (Koordination).

## Constraints

1. MUST: Schichten laut CLAUDE.md (ESLint). `riding-unit.js` importiert nur `application`, `domain`, `shared`; Stall-Schreibzugriffe nur über `stable-service.js` (`selectedHorse`, `applyRideNeeds`, `takeOffBlanket`, `syncMoveIns`, `horseView`); kein `store.update('stable', …)` außerhalb von `stable-service.js`.
2. MUST: TDD (Test zuerst rot) für `progress.js`, `progress-service.js`, `riding-unit.js`, `ride-session.js`, `result-summary.js`, `course-catalog.js`; `riding-unit-gate.js` mit Unit-Test über einen Fake-`app`; `main.js`, `ride-screen.js`, `test-hooks.js` sichert der Smoke-Test.
3. MUST: Spielwert nur `TUNING.stable.minRidingTimeS` (existiert schon); `tuning.js` und i18n bleiben unverändert. Kein `Date.now()`/`Math.random()`; die Reiteinheit braucht keine Uhr (Zeit kommt nur als `dt`).
4. MUST: Verträge genau wie `architecture.md` „riding-unit.js", „ride-session.js (Erweiterung)" samt „Festlegungen zur Reiteinheit (STA-008)"; weitere Änderungen nur additiv und im selben Schritt dort.
5. MUST NOT: Dateien außerhalb „Owns" ändern, vor allem `stable-service.js`, `stable-schema.js`, `domain/stable/**`, `tuning.js`, `i18n/*`, `courses/screens.js`, `horse/index.js` und alle `view3d/horse/*` (STA-005), `engine.js`. `ride-screen.js`: nur das Argument `ridingUnit: services.ridingUnit` in `createRideSession(…)`. `main.js`: nur Import, Anlegen des Dienstes, Gate. `test-hooks.js`: nur der Eintrag `ridingUnit`.
6. MUST NOT: etwas Sichtbares ändern; `ride-screen.js` ignoriert `newHorses` (unbekannte Kommandos wirken schon heute nicht).
7. MUST: Code, Kommentare, Testnamen englisch; keine Assets, keine neue Abhängigkeit. Kein Test wird abgeschwächt; nur die vier Erwartungen in Task 1/2, deren Verhalten das Ticket ändert, bekommen `horseBox: 1` dazu.
8. MUST: nach jedem Schritt `gates.sh … fast`, vor dem Commit `gates.sh … full` im Hintergrund (nie zwei Läufe zugleich).

- Entscheidung: `createRidingUnit({ store, tuning = TUNING })` hält `active`, `box`, `ridingTimeS`, `opened` im Arbeitsspeicher (Neuladen = neue Reiteinheit, R14 Grenzfall). `onScreen(name)`: `'ride'` und keine läuft → `active`, `box = selectedHorse(store).box`, Zeit 0, `opened = false`, `takeOffBlanket(store, box)`; `'menu'`/`'stable'` → alles zurück (`box: null`); jeder andere Name (`prestart`, `courseSelect`, `results`, `settings`, `controlsHelp`, `null`, …) ändert nichts. Beendet ohne laufende Reiteinheit: nichts.
- Entscheidung: `addRidingTime(dt)`: nur bei `active` und endlichem `dt > 0`; `ridingTimeS += dt` (zählt auch nach dem Öffnen weiter, nur für Tests/Haken); erreicht `ridingTimeS >= tuning.stable.minRidingTimeS` und `!opened` → öffnen. `courseFinished()`: bei `active && !opened` → öffnen. Öffnen = `opened = true`, `applyRideNeeds(store, box)` (Versorgt-Zähler bleibt, Domain R24).
- Entscheidung: Bildschirm-Namen statt eigener Aufrufe: Vorstart-Karte ist `prestart`, Vorstart nach „Los" ist schon `ride` (Kurs-Phase `prestart`). Eine gesperrte Strecke leitet vor dem Ereignis `screen` um, beginnt also keine Reiteinheit. `app.go` erzeugt den Ritt-Bildschirm vor dem Ereignis `screen`; der erste `step` kommt erst im nächsten Frame, also nach `onScreen('ride')`.
- Entscheidung: Reine Reitzeit = Summe der `dt` aller `step`-Aufrufe der Sitzung (bis `TUNING.sim.maxDt` = 0,1 s begrenzt). Pause, Kontextverlust, verdeckter Bildschirm (`app.current !== 'ride'`) und Hintergrund rufen `step` nicht auf (`ride-screen.js` pausiert bei `visibilitychange`, und `requestAnimationFrame` ruht im Hintergrund).
- Entscheidung: `ridingUnit` ist in `createRideSession` optional (Vorgabe: eingefrorenes Nichts-Objekt), damit Autopilot und bestehende Tests unverändert laufen; die App übergibt ihn immer (Smoke prüft das). `createCourseRider(courseId, { ridingUnit })` reicht ihn durch (additiv).
- Entscheidung: `step(dt)`: nach der Prüfung `finished` zuerst `ridingUnit.addRidingTime(dt)`, dann wie bisher. Nach Sofort-Auszeichnungen (`ids.length > 0`): `const boxes = syncMoveIns(store)`, bei nicht leer `{ type: 'newHorses', boxes }` direkt nach `badges`. `finish()`: `finishRide(store, clock, result, { horseBox })`, `ridingUnit.courseFinished()`, `newHorses = syncMoveIns(store)`, dann `finishSignal` wie bisher und `finished` mit `params: { ...params, result, ...outcome, horseBox, newHorses }`.
- Entscheidung: `horseBox = selectedHorse(store).box`, einmal beim Erzeugen der Sitzung gelesen (das gewählte Pferd ändert sich nur im Stall, der die Reiteinheit beendet; STA-015 liest dort ebenso `size`).
- Entscheidung: Domain `applyFinishedRide(progress, result, { horseBox } = {})`: neue Bestleistung → Eintrag `{ ...previous, faults, timeCs, stars, horseBox: validBox }` mit `validBox` = ganze Zahl 1–`BOX_COUNT` (Import aus `domain/stable/boxes.js`), sonst 1; keine neue Bestleistung → `horseBox` des alten Eintrags bleibt (auch fehlend). Freischaltung, Sterne, Zähler hängen nicht von `horseBox` ab (R31). `bestHorseBox(entry)`: gültiges `entry.horseBox`, sonst 1 (R31 „vor dem Stall = Startpferd"). `sanitizeProgress` bleibt (unbekannte Felder bleiben ohnehin).
- Entscheidung: Pferd als Daten = `{ box, name, nameKey }` aus `horseView` (aktueller Name, `null` = Vorgabe-Name über `nameKey`, Text bleibt in der UI). `summarizeResult`: `horse` aus `horseView(store, horseBox)`, bei fehlender/ungültiger/freier Box aus `selectedHorse(store)`; `newHorses`: ganze Zahlen 2–8 aus `finished.newHorses`, eindeutig, aufsteigend, sonst `[]`. `listCourses`: `bestHorse` = `null` ohne Bestleistung, sonst Pferd von `bestHorseBox(entry)`, freie Box → Box 1. `best` bleibt `{ faults, timeCs }`.
- Entscheidung: `installRidingUnitGate(app, ridingUnit)` = `app.on('screen', ({ name }) => ridingUnit.onScreen(name))`, liefert die Abmelde-Funktion. `main.js` direkt nach `createApp`: `app.services.ridingUnit = createRidingUnit({ store })`, `installRidingUnitGate(app, app.services.ridingUnit)`.
- Entscheidung: Testhaken `ridingUnit: () => { const u = app.services.ridingUnit; return u ? { active: u.active, box: u.box, ridingTimeS: u.ridingTimeS } : null; }` (nötig für A15 im Browser).
- Entscheidung: `careFor` in `stable-service.js` bleibt unverändert; sein Filter auf den Zähler-Anstieg ist mit sofortigem Vermerk der Parcours-Bedingungen nur noch Absicherung, schadet aber nicht.
- Entscheidung: Zwei Bedingungen „im selben Moment mitten im Reiten" kommen mit den Sofort-Auszeichnungen (`firstJump`, `jumpMouse`; höchstens +2) nur vor, wenn zugleich eine ältere Bedingung noch nicht vermerkt war; nachgewiesen wird die Bündelung strukturell (ein `syncMoveIns`, eine Meldung, aufsteigend).
- Entscheidung: SRT-Konzept, Tabelle „Begriffe", neue Zeile direkt nach „Vorstart": `| Reiteinheit, reine Reitzeit | Siehe Begriffe im [Pferdestall-Konzept](../pferdestall/concept.md). Der Begriff „Ritt" bleibt wie oben (nur Parcours). |`. Keine Regel ändert sich.
- Entscheidung: Ein Commit `feat(STA-008): riding unit, needs from riding, horse per best result, new horses noted at once` mit Spec, Architektur-Nachtrag und SRT-Begriff.

## Files

- Owns (neu): diese Spec; `src/application/riding-unit.js`, `riding-unit.test.js`; `src/adapters/ui/riding-unit-gate.js`, `riding-unit-gate.test.js`.
- Owns (ändern): `src/domain/progress/progress.js`, `progress.test.js`; `src/application/progress-service.js`, `progress-service.test.js`, `ride-session.js`, `ride-session.test.js`, `result-summary.js`, `result-summary.test.js`, `course-catalog.js`, `course-catalog.test.js`; `src/main.js`, `src/adapters/ui/screens/ride-screen.js`, `src/adapters/platform/test-hooks.js` (Constraint 5); `tests/support/autopilot.js` (nur Option `ridingUnit`); `tests/smoke/courses.spec.js`; `docs/features/springreiten-trainer/concept.md` (nur Begriffe); `docs/specs/pferdestall/architecture.md` (nur der STA-008-Nachtrag).
- Reads: `src/application/stable-service.js`, `stable-schema.js`, `domain/stable/{care,boxes,unlocks,roster}.js`, `domain/progress/badges.js`, `application/modes/*`, `adapters/ui/app.js`, `music-gate.js` (+Test, Muster für das Gate), `shared/events.js`, `tests/support/test-ports.js`, `tests/smoke/helpers.js`, `STA-007-spielstand-mehrere-pferde.md`.
- Forbidden: alles andere, besonders `stable-service.js`, `stable-schema.js`, `domain/stable/**`, `tuning.js`, `i18n/*`, `courses/screens.js`, `view3d/**`, `audio/*`, `helpers.js`, `test-ports.js`, Pferdestall-Konzept, Tickets und Index, `package.json`, andere Worktrees.

## Tasks

Nach jedem Schritt `/tmp/claude-0/s/349728683545/scratchpad/bin/gates.sh /home/user/zoes-horse-farm-sta-008 fast`; einzelne Dateien mit `npx vitest run <datei>`. Je Schritt zuerst Tests (rot gesehen), dann Code.

1. `progress.test.js` → `progress.js`: `horseBox` bei neuer Bestleistung, ungültig → 1, nicht-Bestleistung behält, Freischaltung/Sterne/Zähler unabhängig; `bestHorseBox`; Erwartungen Z. 148, 155, 177 um `horseBox: 1` ergänzen.
2. `progress-service.test.js` → `finishRide(store, clock, result, { horseBox })`; Erwartung Z. 45 um `horseBox: 1` ergänzen.
3. `riding-unit.test.js` → `riding-unit.js` (fakeStore + echter `stable-service`): Beginn/Ende je Bildschirm, Decke, Zeit, Schwelle, einmal je Reiteinheit, nur gerittenes Pferd, Neuladen.
4. `course-catalog.test.js` → `bestHorse`; `result-summary.test.js` → `horse`, `newHorses`.
5. `ride-session.test.js` mit Spy-Reiteinheit → `ride-session.js`: `addRidingTime` je `step` (auch Vorstart, nicht nach Rittende), `courseFinished` nur bei beendetem Ritt, `horseBox`, `newHorses`-Kommando und `finished.params`; `autopilot.js` Option `ridingUnit`.
6. `ride-session.test.js` mit echter Reiteinheit (Integration): beendeter Ritt öffnet Bedürfnisse; Abbruch nur über Zeit; „Nochmal"/„Neu starten" gleiche Reiteinheit; offene Bedürfnisse reiten gleich.
7. `riding-unit-gate.test.js` → `riding-unit-gate.js`.
8. `main.js`, `ride-screen.js`, `test-hooks.js` (Entscheidungen Gate/Haken); Smoke `courses.spec.js` (Verification `CO1`, `CO2`).
9. SRT-Konzept Begriffe; Prüfbefehle aus „Verification"; `gates.sh … full`; Commit.

## Verification

Kürzel: `PG` progress.test, `PS` progress-service.test, `RU` riding-unit.test (fakeStore mit echtem `stable-service`; „Neuladen" = neue `createRidingUnit` auf demselben Store), `RS` ride-session.test (Spy bzw. echte Reiteinheit, Autopilot), `CC` course-catalog.test, `SU` result-summary.test, `GT` riding-unit-gate.test, `CO1` erweiterter Smoke „a complete ride of course 1", `CO2` erweiterter Smoke „pre-start, HUD and pause in a course".

- A1: `RU` `onScreen('ride')`, `courseFinished()` → Box 1: vier Bedürfnisse offen, `boxState` `dirty`, `extrasGiven` 0; `RS` Autopilot Parcours 1 mit echter Reiteinheit ebenso; `CO1` nach dem Ritt `stable.horses[1].needs` offen, `boxState` `dirty`.
- A2: `RU` `addRidingTime(0.5)` × 89 → unverändert, × 90 (45,0 s) → offen; `RS` freier Modus 45 s Schritte → offen.
- A3: `RU` Zeit ≥ 45 s ohne `courseFinished` → offen; `RS` Parcours-Ritt abgebrochen nach < 45 s → unverändert, `courseFinished` nie gerufen; Fortsetzung bis 45 s → offen.
- A4: `RU` Pferd mit Teilfortschritt (`grooming` teils fertig, Heu gegeben) → `needs.grooming` = `freshGrooming()`, alle offen.
- A5: `RU` direkt nach dem Öffnen `store.data.stable` geändert (sofort geschrieben), Neuladen ändert nichts zurück; `CO1` nach `page.reload()` Bedürfnisse offen, `boxState` `dirty`, `extrasGiven` 0.
- A6: `RU` Stall Boxen 1 und 3, `selectedBox` 3: nur Box 3 geändert, Box 1 tief gleich.
- A7: `RU` 44,5 s, `onScreen('menu')` → `stable` tief gleich dem Anfang (Decke war ab).
- A8: `RU` nach dem Öffnen Box 1 versorgen (`careFor` Heu), weitere 60 s und `courseFinished()` → `hunger` bleibt erfüllt.
- A9: `RU` zwei Reiteinheiten mit je `courseFinished()` → Zustand tief gleich wie nach einer.
- A10: `RU` nach dem Öffnen zwei Bedürfnisse erfüllen, neue Reiteinheit, `courseFinished()` → alle vier offen.
- A11: `RU` `caredCount` vor/nach jeder Reiteinheit gleich.
- A12: `RU` Folge `menu`, `courseSelect`, `prestart`, `settings`, `controlsHelp`, `results`, `null` ohne Zeit → `stable` tief gleich; Modul hat keinen Uhr-Port (`grep -n "clock\|Date" src/application/riding-unit.js` leer).
- A13: `RS` gleicher Seed und gleiche Eingaben, Pferd mit allen offenen Bedürfnissen vs. Grundzustand → identische Pferdezustände und Ereignisse.
- A14: `RS` Spy: im Parcours ab Phase `prestart` und im freien Modus je `step` `addRidingTime(dt)`; `CO2` nach „Los" (Phase `prestart`) steigt `ridingUnit().ridingTimeS`.
- A15: `CO2` Vorstart-Karte: `ridingUnit().active` `false`; `setTabHidden(page, true)` (Helfer aus `helpers.js`) → Ritt pausiert, `ridingTimeS` nach 1 s unverändert; pausiert über Esc ebenso; nach „Zur Auswahl" (Parcours-Auswahl) unverändert; `RS` Spy: nach `finished` keine weiteren Aufrufe (Ergebnisanzeige).
- A16: `RU` 30 s, `onScreen('results')`, `courseSelect`, `prestart`, `ride`, 15 s → offen; `RS` zwei abgebrochene Ritte (neue Sitzungen, gleiche echte Reiteinheit) zusammen 45 s → offen.
- A17: `RU` Folge `ride`, `results`, `courseSelect`, `prestart`, `ride`, `ride` (freier Modus) bleibt `active` mit gleicher Zeit; `GT` `screen`-Ereignisse kommen bei `onScreen` an.
- A18: `RS` echte Reiteinheit: 30 s, `session.restart()`, 15 s → offen; `CO2` nach „Neu starten" `ridingTimeS` ≥ vorher.
- A19: `RU`/`RS` nach beendetem Ritt `results`, `prestart`, `ride`, Heu geben, zweiter beendeter Ritt (neue Sitzung, gleiche Reiteinheit) → `hunger` bleibt erfüllt.
- A20: `RU` 30 s, `menu`, `ride`, 30 s → unverändert; `stable` beendet ebenso; `CO2` nach „Zurück" ins Menü `active` `false`.
- A21: `RU` 30 s, Neuladen (neue Einheit): `active` `false`, Zeit 0, `stable` unverändert; schon geöffnete Bedürfnisse bleiben; `CO1` Neuladen.
- A22: `grep -n "Reiteinheit, reine Reitzeit" docs/features/springreiten-trainer/concept.md` → Zeile mit Verweis; Zeile „Ritt" unverändert (`git diff`).
- A23: `RU` Box mit `blanket: true`: nach `onScreen('ride')` `false` in `store.data`; Neuladen bleibt `false`.
- A24: `RU` `courseSelect`, `menu`, `prestart`, `results` ohne `ride` → `blanket` bleibt `true`.
- A25: `PG`/`PS` neue Bestleistung mit `horseBox: 3` gespeichert; `RS` `finished` mit `selectedBox` 3 → `progress.courses['1'].horseBox` 3; `CO1` `progress.courses[1].horseBox` 1, auch nach Neuladen.
- A26: `PG` Box 3 Bestleistung, dann bessere mit Box 2 → 2; schlechtere mit Box 5 → bleibt 2 (Sterne dürfen steigen).
- A27: `PG` `bestHorseBox` ohne Feld/ungültig → 1; `CC` alter Eintrag ohne `horseBox` → `bestHorse.box` 1.
- A28: `CC` Bestleistung Box 3 mit Namen „Stern", nach `renameHorse(store, 3, 'Wirbel')` → `bestHorse.name` neu; ohne Namen → `name: null`, `nameKey` `horse.default.box3`; ohne Bestleistung `null`.
- A29: `PG`/`RS` gleicher Ritt mit `horseBox` 3 und 1 → `unlocked`, `stars`, `finishedRides`, `jumps`, `badges` gleich.
- A30: `SU` `horseBox` 3 → `horse` = Box 3 (`name`, `nameKey`); fehlend → gewähltes Pferd.
- A31: `RS` Autopilot Parcours 1 erstmals beendet → `stable.metBoxes` enthält 2, `pendingMoveIns` enthält 2; `CO1` `stable.metBoxes` enthält 2.
- A32: `RS` `finished.params.newHorses` enthält 2, kein Kommando `newHorses`; `SU` `newHorses` übernommen.
- A33: `RS` 2 Auszeichnungen, erster Sprung → `firstJump` → `metBoxes` enthält 5 (freier Modus, Vorstart, danach abgebrochener Ritt je ein Fall).
- A34: `RS` Kommandos `badges` dann direkt `newHorses` `[5]`; danach beendeter Ritt → `finished.params.newHorses` ohne 5.
- A35: `RS` Rittende: Parcours 1 erstmals + Rittende-Auszeichnungen bis 3 → `newHorses` `[2, 5]`; mitten im Reiten (Entscheidung „Zwei Bedingungen"): unvermerkte Box 2 + `firstJump` → ein Kommando `[2, 5]`.
- A36: `RS` `firstJump` als 3. Auszeichnung (Kommando `[5]`), Rittende Parcours 1 → `finished.params.newHorses` `[2]`.
- A37: `RS` erst Box 5 (Sofort), dann Box 2 (Rittende) → `pendingMoveIns` `[2, 5]`.
- A38: `RS` zweiter beendeter Ritt Parcours 1 → `newHorses` `[]`, kein Kommando.
- A39: `RS` Abbruch nach dem ersten Sprung → `metBoxes` ohne 2.
- A40: `RS` 3 Auszeichnungen ohne Parcours 3 → Box 5 vermerkt, Box 3 nicht.
- A41: `grep -rn "newHorses" src/adapters` leer, kein neuer i18n-Schlüssel (`git diff --stat src/adapters/ui/i18n` leer); `CO1` Ergebnisanzeige-Erwartungen unverändert grün.
- A42: `CO1` nach Neuladen `stable.metBoxes` enthält 2, `stable.horses` nur `'1'` (Einzug steht an); `RU`/`RS` Werte in `store.data` (sofort geschrieben).
- A43: alle bestehenden Tests grün, einzige Änderungen: `horseBox: 1` in den vier Erwartungen (Task 1, 2) und Spy/Option in `RS`; Abbruch-Tests in `RS` unverändert.
- A44: `git diff --stat` ohne `courses/screens.js`; bestehende Ergebnisanzeige-Smokes in `courses.spec.js` unverändert grün.
- Gesamt: `grep -rn "store.update('stable'" src` nur `stable-service.js`; `git diff --stat` nur Dateien aus „Owns"; `gates.sh … full` grün.

## References

- Ticket: `docs/features/pferdestall/tasks/STA-008-web-reiteinheit.md`
- Konzept: `docs/features/pferdestall/concept.md` Begriffe „Reiteinheit", „Reine Reitzeit"; R8, R14, R16, R22, R24–R26, R28, R30–R32; Grenzfälle „App während des Reitens geschlossen", „Pferd mit offenen Bedürfnissen wird erneut geritten", „Zwei Bedingungen gleichzeitig"; SRT-Konzept Begriffe „Ritt", „Vorstart", SRT-R35, R39, R40, R44, R49
- Architektur: `docs/specs/pferdestall/architecture.md` „riding-unit.js", „ride-session.js (Erweiterung)" mit „Festlegungen zur Reiteinheit (STA-008)", „stable-service.js", „Datenformat", „Tests", „Umsetzungswellen und Datei-Ownership"; `docs/specs/springreiten-trainer/architecture.md` (Schichten, Engine-Schleife)
- Vorgänger: `docs/specs/pferdestall/STA-007-spielstand-mehrere-pferde.md` (`syncMoveIns`-Fakten, `applyRideNeeds`, `takeOffBlanket`)
- Recherche: `requestAnimationFrame` ruht in Hintergrund-Tabs (MDN, „Window: requestAnimationFrame()" bzw. „CSS and JavaScript animation performance") – Reitzeit aus Frame-`dt` enthält daher keine Hintergrundzeit; Muster „Gate am `screen`-Ereignis" wie `music-gate.js`.

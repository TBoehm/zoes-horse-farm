# STA-007 – Spielstand mit mehreren Pferden (Mini-Spec)

Ticket: `docs/features/pferdestall/tasks/STA-007-web-spielstand-mehrere-pferde.md` · Welle 2 · Ausgangs-Commit `30a5c82`. `Rn` = Regel im Stall-Konzept, `SRT-Rn` = Regel im Springreiten-Trainer-Konzept, `An` = n-tes Akzeptanzkriterium des Tickets in dessen Reihenfolge: Übernahme A1–A8, Neuer Spielstand A9–A11, Speichern A12–A18, Fehlerhafte Daten A19–A23, Name A24–A27, Gewähltes Pferd A28–A31, Versorgt-Zähler und Einzüge A32–A42, Fortschritt löschen A43–A50.

## Outcome

- Der Spielstand hat `SAVE_VERSION` 2 und den Bereich `stable` (bis zu 8 Pferde, gewähltes Pferd, Versorgt-Zähler, erfüllte Bedingungen, `nameAnswered`); `settings.stableHelpSeen` ist ein Einstellungsfeld. Ein Spielstand der Version 1 wird beim Lesen einmal übernommen: Sein Pferd ist das Startpferd in Box 1, nichts geht verloren, `raw.horse` bleibt unverändert stehen.
- `src/application/stable-service.js` ist der einzige Schreiber von `stable` und speichert jede Änderung sofort; `syncMoveIns` läuft beim App-Start still. „Fortschritt löschen" setzt auch den Stall zurück (R33).
- Begrüßung, Ergebnisanzeige und Reiten nutzen das gewählte Pferd; „Mein Pferd" und Namensfrage arbeiten auf Box 1. Für das Kind sieht alles aus wie vorher.
- SRT-Konzept Regeln 44 und 48 sind nachgezogen; alle fünf Gates sind grün.

## Scope

- In: `save-schema.js` (`SAVE_VERSION`, `registerMigration`, `migrateSave`), neu `stable-schema.js` (Bereich, Bereinigung, Migration 2, `stableHelpSeen`), neu `stable-service.js` (ganzer Vertrag laut Architektur inkl. Festlegungen STA-007), `local-store.js` (Migration beim Lesen), `horse-service.js`, `progress-service.js` (`resetProgress`), `settings-schema.js` (Bereich `horse` nicht mehr registriert), Leser in UI (`profile/register.js`, `profile/my-horse-screen.js`, `courses/screens.js`, `ride-screen.js` nur Lesezugriff), `main.js` (nur `syncMoveIns` beim Start), `tests/support/test-ports.js`, Smoke `profile.spec.js` und `ride.spec.js`, SRT-Konzept Regeln 44 und 48 (nur Sätze zu diesem Verhalten).
- Out: Pflege-Regeln und Bereinigung eines Pferdes (STA-002, fertig); wann Bedürfnisse entstehen, Decke ab, `syncMoveIns` aus der Ritt-Sitzung, `horseBox` (STA-008); Pony beim Reiten (STA-015); Stall-Oberfläche, Wegfall „Mein Pferd" (STA-016); Größe wählen (STA-017); Ankündigung, Zeichen am Menü, Einzug im Bild, Text der Sicherheitsabfrage (STA-022); Setzen von `stableHelpSeen` (STA-023); nasses Fell, Krippe/Tränke (STA-013); Testhaken (`test-hooks.js` bleibt unverändert); Ticket-Status und Ticket-Index (Koordination).

## Constraints

1. MUST: Schichten laut CLAUDE.md (ESLint). `stable-schema.js` und `stable-service.js` importieren nur `domain`, `application`, `shared`; Pflege-, Namens- und Einzugsregeln kommen nur aus `domain/stable/*` und `domain/horse/*` (`sanitizeHorse`, `createStartHorse`, `isCared`, `openNeeds`, `roster`, `unlocks`, `cleanName`), nichts wird nachgebaut. Spielwerte nur über `TUNING.stable`.
2. MUST: TDD für `save-schema`, `stable-schema`, `stable-service`, `horse-service`, `start-flow`, `progress-service` und für `local-store` (zuerst Test rot sehen). UI-Leser und `main.js` sichert der Smoke-Test ab.
3. MUST: `store.update('stable', …)` steht nur in `stable-service.js`. `horse-service.js`, `progress-service.js` und die UI rufen dessen Funktionen auf. MUST NOT: `raw.horse` schreiben oder löschen.
4. MUST: Namen, Parameter und Rückgaben genau wie in `architecture.md` („Spielstand v2", „Migration v1 → v2", „stable-service.js" samt „Festlegungen zum Spielstand (STA-007)", die mit dieser Spec ergänzt sind). Weitere Vertragsänderungen nur additiv und im selben Schritt dort.
5. MUST NOT: Dateien außerhalb von „Owns" ändern, vor allem `src/domain/**`, `tuning.js`, `i18n/*`, `test-hooks.js`, `tests/smoke/helpers.js`, `courses.spec.js`, `engine.js` (STA-004), `horse/index.js` (STA-005), `audio/*` (STA-006), `ride-session.js` (STA-008). `ride-screen.js`: nur Import und die Zeile `horse.setAppearance(…)`. `main.js`: nur Import und Aufruf von `syncMoveIns`.
6. MUST: nichts Sichtbares ändern: keine neuen Texte, Menü-Einträge oder Bildschirme; „Mein Pferd" bleibt.
7. MUST: Code, Kommentare, Testnamen und Dateinamen englisch; keine Asset-Dateien, keine neue Abhängigkeit.
8. MUST: nach jedem Schritt `gates.sh … fast`, vor jedem Commit `gates.sh … full` im Hintergrund (nie zwei Läufe zugleich). Kein Test wird abgeschwächt oder übersprungen; ersetzt werden nur die in Schritt 13 und 14 genannten Tests, deren Verhalten das Ticket ändert.

- Entscheidung: Migrations-Muster wie redux-persist (alle Migrationen über der gespeicherten Version, aufsteigend). `registerMigration({ toVersion, migrate })`: `toVersion` ganze Zahl ≥ 2, sonst `Error`; zweite Migration derselben Version → `Error`. `migrateSave(raw)` ist rein: kein Objekt → `{}`; `from` = `raw.version`, wenn ganze Zahl ≥ 1, sonst 1; wendet jede Migration mit `toVersion > from` aufsteigend an; Ergebnis neues Objekt mit `version = max(from, SAVE_VERSION)`.
- Entscheidung: `local-store.js` migriert jedes Lesen des gespeicherten Stands: beim Start `migrateSave(readStored(…) ?? {})` vor der Bereichs-Schleife, in `updateThrough` den gelesenen `stored`. Grund: Ein Herzschlag (`updateThrough('crashGuard')`) auf einem v1-Stand (z. B. von einem alten Tab überschrieben) würde ihn sonst als Version 2 ohne `stable` speichern, und das Pferd ginge beim nächsten Start verloren. Architektur angepasst.
- Entscheidung: Migration 2 wirkt nur, wenn `raw.stable === undefined` und `raw.horse` ein Objekt ist: `stable = { horses: { 1: createStartHorse(raw.horse) }, selectedBox: 1, caredCount: 0, metBoxes: [], nameAnswered: raw.horse.nameAnswered === true }`; alles andere (auch `raw.horse`) bleibt. Sonst bleibt `raw` bis auf `version` gleich. Schon erfüllte Bedingungen trägt nicht die Migration ein, sondern `syncMoveIns` beim Start (Architektur).
- Entscheidung: `sanitizeStable(raw)` (Export von `stable-schema.js`, auch Bereichs-`sanitize`) liefert ein neues Objekt: kein Objekt → `stableDefaults()`; unbekannte Felder bleiben. `horses`: Box 1 = `sanitizeHorse(horses['1'], 1)` (fehlt/unlesbar → Startpferd mit Vorgaben); Boxen 2–8 nur, wenn der Wert ein Objekt ist (`sanitizeHorse(value, box)`), sonst entfällt der Eintrag (Box frei); andere Schlüssel bleiben unverändert stehen (SRT-R47; die Architektur sagte „entfallen", angepasst), zählen aber nie als Pferd. `selectedBox`: ganze Zahl 1–8 mit Pferd, sonst 1. `caredCount`: endliche Zahl ≥ 0 → abgerundet, sonst 0. `metBoxes`: ganze Zahlen 2–8 aus der Liste ∪ jede belegte Box 2–8, aufsteigend, eindeutig (kein Array → nur die belegten). `nameAnswered`: nur Boolean, sonst `false`.
- Entscheidung: `stableDefaults()` = `{ horses: { 1: createStartHorse() }, selectedBox: 1, caredCount: 0, metBoxes: [], nameAnswered: false }` (neues Objekt). `stable-schema.js` registriert beim Import Bereich `stable` (`defaults: stableDefaults`, `sanitize: sanitizeStable`), Migration 2 und `addSettingsFields({ stableHelpSeen: field.bool(false) })`. `stable-service.js` importiert `stable-schema.js`; `main.js` bekommt die Registrierung über den Import von `syncMoveIns` (vor `createStore`, da Imports zuerst laufen).
- Entscheidung: `stable-service.js` liest immer `sanitizeStable(store.get('stable'))` (robust auch gegen `fakeStore`) und schreibt mit `store.update('stable', () => next)` nur, wenn sich etwas ändert (erkannt an der Objekt-Identität der Domain-Ergebnisse bzw. an einem geänderten Wert; `resetStable` schreibt immer). Namenskonflikte mit der Domain: `import * as roster from '../domain/stable/roster.js'`, `applyRideNeeds as openRideNeeds`, `metBoxes as conditionsMet` (nie eine Variable `metBoxes` neben dem Feld).
- Entscheidung: `HorseView`: `box`, `name` (eigener Name oder `null`), `nameKey` aus `BOXES[box-1].defaults`, `size`, `coat`, `marking`, `open = openNeeds(horse)`, `grooming` (Kopie oder `null`), `toolsDone` für jedes Werkzeug aus `TOOLS`, `suggestedTool`, `spotDirt` für jede Stelle aus `SPOTS`, `extrasLeft = extrasLimit − extrasGiven`, `boxState`, `canBedDown`, `blanket`. `stableView`: `boxes` immer 8 Einträge mit Kopie von `condition` (Box 1: `null`), `pending = roster.pendingMoveIns`, dazu `nameAnswered` (additiv). `horseView` → `null` für freie oder ungültige Box.
- Entscheidung: Box ohne Pferd und ungültige Werte: wie in „Festlegungen zum Spielstand (STA-007)" der Architektur. `selectHorse` nur auf belegte Box. `renameHorse`: `cleanName(input)`; `null` → `false` ohne Speichern; gleich `defaultName` → `name: null`; sonst der bereinigte Name. `setHorseAppearance`: nur Werte aus `SIZES`/`COATS`/`MARKINGS`, Rückgabe `{ size, coat, marking }` nach dem Speichern. `setNameAnswered`: `nameAnswered: true` (keine Schreibung, wenn schon gesetzt).
- Entscheidung: `careFor` bildet ab: `feed`→`feed(h, food)`, `water`, `groomStroke`/`groomSpot`→(`tool`, `spot`), `pet`, `muckOut`, `bedDown`, `dryWalk`/`wash`→`startAftercare(h, type)`, `blanket`→`setBlanket(h, on)`; unbekannter `type` → leeres Ergebnis ohne Speichern. `cared = isCared(result)`; dann steigt `caredCount` um 1 im selben `update` wie das Pferd. `blanketRemoved` ⇔ vorher `blanket`, nachher nicht (auch bei `blanket`/`on: false`). Nach `cared`: `newHorses = syncMoveIns(store)` ohne die Boxen aus `conditionsMet(facts mit dem alten Zähler)` – so meldet nur die Aktion, die 5 bzw. 15 erreicht, Box 7 bzw. 8 (A38), auch solange STA-008 Parcours-Bedingungen noch nicht sofort vermerkt.
- Entscheidung: Fakten für `syncMoveIns`: `finishedCourses` = Parcours 1–5 (`COURSE_IDS`) mit Objekt-Eintrag in `progress.courses`, als Zahlen; `badgeCount` = Zahl der `BADGE_IDS` mit eigenem Eintrag in `progress.badges`; `caredCount` aus `stable`. Neu = `conditionsMet(facts)` ohne `stable.metBoxes`; nur wenn nicht leer, wird `metBoxes` (aufsteigend vereinigt) geschrieben. Rückgabe: die neuen Boxen aufsteigend. `moveIn`: `roster.moveIn`; schreibt nur bei Änderung.
- Entscheidung: `horse-service.js` bleibt die Schnittstelle für Namensfrage und „Mein Pferd", immer Box 1: `needsNamePrompt` ⇔ `!stableView.nameAnswered && horseView(1).name === null`; `answerName` = `rename` = `renameHorse(store, 1, …)`, bei Erfolg `setNameAnswered`; `skipName` = nur `setNameAnswered` (die Frage erscheint nur ohne eigenen Namen, also bleibt der Vorgabe-Name wie bisher); `setAppearance(store, { coat, marking })` → `setHorseAppearance(store, 1, …)`, Rückgabe weiter `{ coat, marking }`; `displayName`, `isValidName`, `appearanceOptions` unverändert. `start-flow.js` bleibt unverändert (nutzt `needsNamePrompt`).
- Entscheidung: UI: Begrüßung (`register.js`) und Ergebnisanzeige (`courses/screens.js`) zeigen `displayName(v, t(v.nameKey))` mit `v = selectedHorse(store)`; `ride-screen.js`: `const { coat, marking } = selectedHorse(store); horse.setAppearance({ coat, marking })` (Größe erst STA-015); `my-horse-screen.js` liest `horseView(store, 1)` statt `store.get('horse')`. `main.js`: `syncMoveIns(store)` direkt nach `store.flush()`, Ergebnis ignoriert (ohne WebGL startet nichts, also kein Schreiben).
- Entscheidung: `progress-service.resetProgress`: erst `progress` wie bisher, dann `resetStable(store)` aus `stable-service.js` (Domain `roster.resetStable`); Einstellungen bleiben unberührt.
- Entscheidung: `fakeStore({ settings, stable, progress })`: `stable` wird flach über `stableDefaults()` gelegt; der Parameter `horse` entfällt (Schritt 11; bis dahin bleiben beide). `settings-schema.js` verliert `registerSection('horse', …)` und die nicht mehr genutzten Importe.
- Entscheidung: Smoke-Spielstände der Version 2 werden über `openGame(page, { save: { version: 2, stable: {…} } })` vorbereitet (`version` überschreibt die 1 aus `helpers.js`); gelesen wird über `storeSection(page, 'stable')`. Bestehende v1-Spielstände (`NAMED`, `horse: {…}`) bleiben und prüfen so die Übernahme im Browser.
- Entscheidung: SRT-Konzept Regel 44: „Pferd (Name, Fellfarbe, Kopfabzeichen)" wird zu „die Pferde und der Zustand des Stalls (alle Werte nach Regel 32 des Stall-Konzepts, auch das Pferd je Bestleistung)". Regel 48: „Einstellungen und Pferd bleiben erhalten" wird zu „Einstellungen bleiben erhalten; vom Stall bleibt nur das Startpferd mit Name, Größe und Aussehen, alle anderen Pferde ziehen aus, und Versorgt-Zähler, erfüllte Einzugs-Bedingungen und Zustand des Startpferds sind wie beim ersten Start (Regel 33 des Stall-Konzepts)". Der Satz zur Sicherheitsabfrage bleibt für STA-022.
- Abweichung (umgesetzt): Da `horse-service.js` und `progress-service.js` ohne den Bereich `horse` nicht lauffähig sind, gehören die Schritte 11–14 mit in Commit 1 (Code, Tests, Smoke, Spec, Architektur); Commit 2 enthält nur das SRT-Konzept (Schritt 15). Jeder Commit hat alle fünf Gates grün.
- Entscheidung (ursprünglich): Zwei Commits (Schritte 10 und 16). Diese Spec und der Architektur-Nachtrag liegen uncommittet im Worktree und gehören in Commit 1.

## Files

- Owns (neu): diese Spec; `src/application/stable-schema.js`, `stable-schema.test.js`, `stable-service.js`, `stable-service.test.js`; `src/adapters/storage/stable-save.test.js` (Zusammenspiel echter Store + Schema + Dienst).
- Owns (ändern): `src/application/save-schema.js`, `save-schema.test.js`, `settings-schema.js`, `settings-schema.test.js`, `horse-service.js`, `horse-service.test.js`, `start-flow.test.js`, `progress-service.js`, `progress-service.test.js`; `src/adapters/storage/local-store.js`; `src/adapters/ui/screens/profile/register.js`, `profile/my-horse-screen.js`, `courses/screens.js`, `ride-screen.js` (Constraint 5); `src/main.js` (Constraint 5); `tests/support/test-ports.js`; `tests/smoke/profile.spec.js`, `tests/smoke/ride.spec.js`; `docs/features/springreiten-trainer/concept.md` (nur Regeln 44, 48); `docs/specs/pferdestall/architecture.md` (nur die mit dieser Spec gemachten Stellen).
- Reads: `src/domain/stable/*`, `src/domain/horse/*`, `src/domain/progress/*`, `src/application/start-flow.js`, `src/adapters/storage/local-store.test.js` (Muster `memoryStorage`, `failingStorage`; in `stable-save.test.js` lokal nachbauen), `src/adapters/platform/test-hooks.js`, `tests/smoke/helpers.js`, `tests/smoke/courses.spec.js` (`RESULT`), `src/adapters/ui/i18n/profile.js`, `i18n/stable.js`, `STA-002-stall-fachlogik.md`.
- Forbidden: alles andere, besonders `src/domain/**`, `tuning.js`, `i18n/*`, `test-hooks.js`, `helpers.js`, `courses.spec.js`, `engine.js`, `horse/index.js`, `audio/*`, `ride-session.js`, `local-store.test.js`, Pferdestall-Konzept, Ticket-Dateien und -Index, `package.json`, andere Worktrees.

## Tasks

Nach jedem Schritt `/tmp/claude-0/s/349728683545/scratchpad/bin/gates.sh /home/user/zoes-horse-farm-sta-007 fast`; einzelne Dateien mit `npx vitest run <datei>`. In jedem Schritt zuerst die Tests (rot gesehen), dann der Code.

1. `save-schema.test.js` → `save-schema.js`: `SAVE_VERSION` 2, `registerMigration` (Prüfungen), `migrateSave` (Reihenfolge, nur `toVersion > from`, `version`, rein, kein Objekt, Zukunftsversion 5 bleibt).
2. `stable-schema.test.js` → `stable-schema.js`: `stableDefaults`, `sanitizeStable` als Tabelle je Feld (A19–A23), Registrierung von `stable` und `stableHelpSeen` (A17).
3. `stable-schema.test.js` → `stable-schema.js`: Migration 2 über `migrateSave` (mit/ohne gültigen Namen, `nameAnswered`, Fellfarben inkl. `dun`/`palomino`, `horse` kein Objekt, `stable` vorhanden, zweimal angewandt, `raw.horse` und `progress` unverändert; A1–A3, A5–A8).
4. `stable-save.test.js` → `local-store.js`: v1-Spielstand mit echtem `createStore` (A1–A4, A8), `updateThrough` auf gespeichertem v1-Stand legt `stable` an.
5. `stable-service.test.js` → `stable-service.js`: `stableView`, `horseView`, `selectedHorse` (A9, A10, A21, A24).
6. → `selectHorse`, `renameHorse`, `setHorseAppearance`, `setNameAnswered` (A12, A25–A27).
7. → `careFor`: jede Aktion, `cared`, Zähler, `blanketRemoved`, ungültige Aktion, freie Box, kein Schreiben ohne Änderung (A13, A14, A32–A36).
8. → `applyRideNeeds`, `takeOffBlanket` (A35 mehrmals geritten).
9. → `syncMoveIns`, `pendingMoveIns`, `moveIn`, `resetStable`, `careFor.newHorses` (A37–A39, A41, A42, A43–A46, A48).
10. `test-ports.js` um `stable` ergänzen; `stable-save.test.js`: Neuladen nach jeder Dienst-Änderung, Speichern unmöglich, unbekannte Daten (A12–A18, A22, A50). `gates.sh … full`, Commit 1 `feat(STA-007): save version 2 with the stable area and the stable service`.
11. `horse-service.test.js`, `start-flow.test.js` → `horse-service.js` auf `stable` (A6, A7, A11, A25, A27, A31); `fakeStore` ohne `horse`.
12. `progress-service.test.js` → `progress-service.js`: `resetProgress` setzt auch den Stall zurück, Einstellungen bleiben (A43–A49).
13. `settings-schema.test.js` → `settings-schema.js`: `horse` nicht mehr registriert (ersetzt „horse section"; der dun/palomino-Teil steckt in Schritt 3); Testname „rule 48 resets progress only" → „settings survive delete progress".
14. UI-Leser und `main.js` (Entscheidung „UI"); Smoke: `profile.spec.js` und `ride.spec.js` lesen `stable` statt `horse` (ersetzt nur diese Zugriffe) und bekommen die neuen Tests aus „Verification".
15. SRT-Konzept Regeln 44 und 48 (Entscheidung „SRT-Konzept").
16. Prüfbefehle aus „Verification" ausführen, `gates.sh … full`, Commit 2 `feat(STA-007): read the selected horse everywhere and reset the stable with the progress`.

## Verification

Kürzel: `SA` save-schema.test, `SS` stable-schema.test, `SV` stable-service.test, `HS` horse-service.test, `SF` start-flow.test, `PS` progress-service.test, `ST` `src/adapters/storage/stable-save.test.js` (echter `createStore` mit `memoryStorage`; „Neuladen" = zweiter `createStore` auf demselben Speicher), `PR` `tests/smoke/profile.spec.js`, `RI` `tests/smoke/ride.spec.js`. Smoke-Saves v2 nach Entscheidung „Smoke".

- A1–A3: `SS` Migration: `horses[1]` = Name, Fellfarbe, Abzeichen aus `horse`, Größe `horse`, nichts offen, `extrasGiven` 0, `clean`, keine Decke, `selectedBox` 1; `ST` dasselbe nach `createStore`; `PR` v1-Save `{ name: 'Blitz', coat: 'black', marking: 'snip' }` → `stable.horses[1]` passend, Begrüßung „Blitz".
- A4: `ST` v1-Save mit `unlocked`, Kursen, Sternen, Auszeichnungen mit Datum, Zählern und Einstellungen: `get('progress')`, `get('settings')` gleich dem Original (bis auf neue Vorgabefelder).
- A5: `ST` nach Migration `renameHorse`/`setHorseAppearance` Box 1, Neuladen → geänderte Werte (Version 2, keine zweite Übernahme); `SS` zweite Anwendung ändert nichts.
- A6, A7: `HS`/`SF` `needsNamePrompt` für `nameAnswered: true`, gültigen Namen ohne Merker, ohne Namen und Merker (dann `true`, bis beantwortet/übersprungen); `PR` Namensfrage-Tests mit v1-Save.
- A8: `ST` nach `flush` und einer Dienst-Änderung steht `horse` im gespeicherten JSON tief gleich dem Original.
- A9, A10: `SV`/`SS` neuer Stand: genau Box 1 (`name: null`, `bay`, `star`, `horse`, Grundzustand), `selectedBox` 1, `caredCount` 0, `metBoxes` [], `pending` []; `PR` Erststart: Begrüßung „Flash"/„Blitz".
- A11: `SF` Reihenfolge `namePrompt`, `controlsHelp`, `menu`; `PR` bestehende Tests „name question" (Beantworten, Überspringen, Neuladen).
- A12: `SV` + `ST` Name, Größe, Fellfarbe, Abzeichen einer Box 3 ändern, Neuladen → vorhanden.
- A13: `ST` Teilfortschritt (`groomStroke` an 2 Paaren, `feed` Heu) → nach Neuladen `needs` tief gleich.
- A14: `ST` Extras, `boxState` (`dirty`/`mucked`/`clean`) und Decke → nach Neuladen gleich.
- A15: `ST` `selectHorse`, `caredCount`, `metBoxes`, `pending` nach Neuladen gleich.
- A16: `ST` jede Dienst-Funktion schreibt sofort (Neuladen ohne `flush` sieht die Änderung).
- A17: `SS` `stableHelpSeen` Vorgabe `false`, `true` bleibt, falscher Typ → `false`; `ST` `true` übersteht Neuladen.
- A18: `ST` mit `failingStorage`: `careFor`, `renameHorse`, `selectHorse` wirken in `get('stable')`, `canSave` `false`, `shouldShowSaveNotice()` genau einmal `true`.
- A19: `SS` Tabelle: je Feld unlesbar (Typ, Bereich) → Vorgabe, Rest bleibt; `ST` Save mit kaputtem `stable` startet.
- A20: `SS` `horses` fehlt, `null`, Liste, `horses['1']` fehlt/Text → Box 1 mit Vorgaben (Name aus lesbarem Feld bleibt).
- A21: `SS` `selectedBox` auf freie Box, 0, 9, `'3'` → 1; `SV` `selectedHorse` → Box 1.
- A22: `SS` unbekannte Felder in `stable`, je Pferd, in `needs` und Schlüssel `'9'` in `horses` bleiben; `ST` unbekannter Bereich und `raw.horse` bleiben im gespeicherten JSON.
- A23: `SS` Pferd in Box 4 ohne Eintrag in `metBoxes` → `metBoxes` enthält 4, `pending` ohne 4.
- A24: `SV` freie Namen → `name: null`, `nameKey` der Box (`horse.defaultName`, `horse.default.box3`); `PR` v2-Save Box 3 gewählt ohne Namen: Begrüßung „Comet", nach Sprachwechsel „Komet".
- A25: `SV`/`HS` Eingabe gleich `defaultName` → `name: null`.
- A26: `PR` v2-Save Box 3 gewählt mit Namen „Sternschnuppe": Begrüßung bleibt nach Sprachwechsel gleich.
- A27: `SV`/`HS` leer, nur Leerzeichen, 17 Zeichen, kein Text → `false`, letzter Name bleibt; `PR` „a changed name is saved…".
- A28: `PR` v2-Save, Box 3 gewählt: Begrüßung zeigt deren Namen.
- A29: `PR` derselbe Save, `__zhfTest.go('results', RESULT)` (Kopie aus `courses.spec.js`): `.results-horse` zeigt deren Namen.
- A30: `SV` `selectedHorse` liefert Fellfarbe/Abzeichen der gewählten Box; `RI` v2-Saves mit Box 4 (`grey`) bzw. Box 3 (`black`) gewählt: Helligkeit eines Fensters am Pferd im freien Modus und im Parcours ist bei `grey` deutlich höher (Fenster und Schwelle auf dem Software-Renderer gemessen, Werte als Kommentar wie bei `bodyBrightness` in `profile.spec.js`).
- A31: `HS` alle Funktionen wirken auf Box 1, auch wenn Box 3 gewählt ist; `PR` v2-Save mit Box 3 gewählt: „Mein Pferd" zeigt den Namen von Box 1, Fellfarbe ändern → `horses[1]` geändert, `horses[3]` gleich; bestehende „my horse"-Tests lesen `stable.horses[1]`.
- A32: `SV` letztes offenes Bedürfnis → `cared: true`, `caredCount` +1 im Store.
- A33: `SV` nur `sweaty` offen, `dryWalk` bzw. `wash` → Zähler +1 mit dem Aufruf.
- A34: `SV` zwei Pferde je einmal versorgt → +2.
- A35: `SV` `applyRideNeeds` dreimal, dann alles erfüllt → +1.
- A36: `SV` Tabelle: Aktion an Pferd mit zwei offenen Bedürfnissen und jede Aktion an Pferd ohne offene → Zähler gleich, `cared: false`.
- A37: `SV` Zähler 4 → 5 bzw. 14 → 15: `metBoxes` enthält 7 bzw. 8, `pending` ebenso; `ST` nach Neuladen.
- A38: `SV` genau diese Aktion meldet `newHorses: [7]` bzw. `[8]`, die nächste `[]`; auch wenn Parcours 1 beendet, aber Box 2 noch nicht vermerkt ist.
- A39: `SV` `syncMoveIns` mit Parcours 1 und 3 und 3 Auszeichnungen → `[2, 3, 5]`, `pending` [2, 3, 5]; `PR` gleicher v1-Save → `stable.metBoxes` [2, 3, 5].
- A40: `PR` derselbe Start zeigt keinen Toast (`[data-toast]` Anzahl 0) und landet im Menü; `SV` `syncMoveIns` schreibt nur `metBoxes`.
- A41: `SV` zweiter `syncMoveIns` → `[]`; nach Einzug in Box 2 bleibt 2 in `metBoxes`, `pending` ohne 2.
- A42: `SV` `moveIn(store, 5)` → Vorgaben von Box 5, Grundzustand, `pending` ohne 5; `ST` nach Neuladen gleich.
- A43–A46: `SV`/`PS` Stall mit Boxen 1, 3, 7, Box 1 mit offenen Bedürfnissen, Decke, `dirty`, Extras, `selectedBox` 3, Zähler 7: danach nur Box 1 mit Name/Größe/Aussehen, Grundzustand, `selectedBox` 1, Zähler 0, `metBoxes` [], `pending` []; `PR` gleicher v2-Save über die Einstellungen gelöscht.
- A47: `PS` `settings` unverändert (inkl. `stableHelpSeen: true`); `PR` ebenso.
- A48: `SV` nach `resetStable` und erneut erfüllter Bedingung liefert `syncMoveIns` die Box wieder.
- A49: `PS` und `PR` „delete progress": Fortschritts-Felder wie bisher zurückgesetzt.
- A50: `ST` Neuladen nach `resetProgress` gleich; `PR` Neuladen nach dem Löschen → gleicher `stable`, kein Namensfrage-Bildschirm.
- Gesamt: `grep -rn "store.update('stable'" src` nur in `stable-service.js`; `grep -rnE "(get|update|registerSection)\('horse'" src` leer; `git diff --stat` nur Dateien aus „Owns"; `gates.sh … full` grün.

## References

- Ticket: `docs/features/pferdestall/tasks/STA-007-web-spielstand-mehrere-pferde.md`
- Konzept: `docs/features/pferdestall/concept.md` R2, R3, R11, R16, R22, R24–R27, R30, R32, R33, Grenzfälle „Spielstand ohne Pferdenamen", „Speichern nicht möglich"; SRT-Konzept `docs/features/springreiten-trainer/concept.md` R43, R44, R46–R48, R56
- Architektur: `docs/specs/pferdestall/architecture.md` „Datenformat", „stable-service.js" (mit „Festlegungen zum Spielstand (STA-007)"), „Tests", „Umsetzungswellen und Datei-Ownership", „Entscheidungen"; `docs/specs/springreiten-trainer/architecture.md` (Schichten, Speicher)
- Vorgänger: `docs/specs/pferdestall/STA-002-stall-fachlogik.md` (`sanitizeHorse`, `isCared`, `roster`, `metBoxes`)
- Recherche: Versionierte Migrationen wie redux-persist `createMigrate` (alle Migrationen über der gespeicherten Version, aufsteigend): github.com/rt2zz/redux-persist, `docs/migrations.md`

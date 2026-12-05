# STA-002 – Stall-Fachlogik (Mini-Spec)

Ticket: `docs/features/pferdestall/tasks/STA-002-web-stall-fachlogik.md` · Welle 1 · Branch `work/sta-002` · Ausgangs-Commit `c13700f` (Gates `fast` grün, 1847 Unit-Tests). `Rn` = Regel im Stall-Konzept, `SRT-Rn` = Regel im Springreiten-Trainer-Konzept, `An` = n-tes Akzeptanzkriterium des Tickets in dessen Reihenfolge: Startzustand A1–A4, Bedürfnisse entstehen A5–A9, Füttern und Tränken A10–A17, Putzen A18–A29, Streicheln A30, Box A31–A36, Nach dem Ritt und Decke A37–A40, Pflege ohne offenes Bedürfnis A41–A42, Versorgt A43–A48, Einzugs-Bedingungen A49–A54, Bestand A55–A60.

## Outcome

- Alle Regeln zu Startzustand, Bedürfnissen, Pflege, „versorgt", Einzugs-Bedingungen und Bestand liegen als reine, getestete Funktionen in `src/domain/stable/` vor: `horse-record.js`, `care.js`, `unlocks.js`, `roster.js` (neu) und vier Fortschritts-Funktionen in `grooming.js`.
- Jede Pflege-Funktion liefert `{ horse, reaction, satisfied }` mit genau einer Reaktion aus der geschlossenen Liste `REACTIONS` (18 Kennungen), bei unzulässiger Eingabe `reaction: null`. Keine Folge von Pflege-Aktionen öffnet ein Bedürfnis oder macht eine Box schmutzig.
- Außer Tests ruft noch niemand diese Funktionen auf: Für das Kind ändert sich nichts; Spielstand (`SAVE_VERSION` 1), Reiten und alle Bildschirme verhalten sich wie vorher.
- Die Architektur nennt die Festlegungen dieses Tickets (Absatz „Festlegungen zur Fachlogik (STA-002)"). Alle fünf Gates sind grün.

## Scope

- In: `horse-record.js` (R3, R27, SRT-R47): `NEEDS`, `freshGrooming`, `createStartHorse`, `createMoveInHorse`, `sanitizeHorse`, `openNeeds`, `hasOpenNeeds`. `grooming.js` (R19): `spotDone`, `toolDone`, `suggestedTool`, `spotDirt`. `care.js` (R14, R16–R24): `REACTIONS`, `EXTRAS`, `applyRideNeeds`, `feed`, `water`, `groomStroke`, `groomSpot`, `pet`, `muckOut`, `bedDown`, `canBedDown`, `startAftercare`, `setBlanket`, `isCared`. `unlocks.js` (R25): `metBoxes`. `roster.js` (R8, R25, R27, R33): `pendingMoveIns`, `moveIn`, `resetStable`.
- In: Unit-Tests je Datei (TDD), der Eigenschafts-Test `care-property.test.js`, der Architektur-Nachtrag.
- Out: Speichern, Versorgt-Zähler erhöhen, Lesemodell, Bereinigung des ganzen Bereichs `stable`, Migration, `syncMoveIns` (STA-007); wann Bedürfnisse entstehen und Decke ab zu Beginn der Reiteinheit (STA-008); Navigation (STA-003); Darstellung, Bewegung, Klang, Texte `stable.bubble.*`, Bedienung (STA-006, STA-010 bis STA-020); Ankündigung und Einzug im Spiel (STA-022); Smoke-Tests (nichts Sichtbares); Ticket-Status und Ticket-Index (Koordination).

## Constraints

1. MUST: `src/domain/stable/*` importiert nur `domain` und `shared` (ESLint), hält keinen Zustand und nutzt weder Zeit noch Zufall, Speicher, DOM oder Texte. Jede Funktion ist rein.
2. MUST: TDD. In jedem Schritt entsteht zuerst der Test und wird rot gesehen, dann der minimale Code, dann wird aufgeräumt. Kein Export ohne Test. Einzige Ausnahme ist der als „Wächter" markierte Eigenschafts-Test (Schritt 9, mit Gegenprobe).
3. MUST: Namen, Parameter-Reihenfolge und Rückgabeform genau wie in der Architektur, Abschnitt „Fachlogik (domain/stable)". Ergänzt werden nur die Exporte `NEEDS`, `freshGrooming`, `EXTRAS`, `isCared` (stehen im Architektur-Nachtrag). Jede weitere Vertragsänderung nur additiv und im selben Schritt in der Architektur.
4. MUST: Spielwerte kommen nur über den Parameter `tuning` bzw. `strokesPerSpot`. MUST NOT: `tuning.js` ändern (alle Werte liegen seit STA-001 vor) oder eine Grenze als Zahl in `domain/stable` schreiben.
5. MUST NOT: in `grooming.js`, `grooming.test.js` und `boxes.js` Bestehendes ändern. `grooming.js` bekommt nur die vier Funktionen (dazu Import und angepasster Kopfkommentar), `grooming.test.js` nur neue `describe`-Blöcke (dazu die erweiterte Import-Zeile).
6. MUST: Code, Kommentare, Testnamen und Dateinamen sind englisch. Es entstehen keine nutzersichtbaren Texte (Reaktionen sind Kennungen), keine Asset-Dateien und keine neue Abhängigkeit in `package.json`.
7. MUST NOT: Dateien außerhalb von „Owns" ändern, auch nicht die heiklen Dateien mit festem Besitzer (`engine.js` STA-004, `horse/index.js` STA-005, `main.js`, `ride-session.js`, `ride-screen.js`). Nicht pushen, nicht rebasen, keine bestehenden Commits ändern, Branch nicht wechseln.
8. MUST: Nach jedem Schritt `gates.sh … fast`, vor jedem Commit `gates.sh … full` (im Hintergrund starten, auf die Meldung warten, nie zwei Läufe zugleich). Kein Commit mit rotem Gate. Kein Test wird abgeschwächt, übersprungen oder gelöscht.
9. MUST: Regeln stehen nur in der Domain. Kein Aufrufer muss eine Regel nachbauen: „versorgt" über `isCared`, wählbares Einstreuen über `canBedDown`, offene Bedürfnisse über `openNeeds`.

- Entscheidung: `tuning` ist überall der Block `TUNING.stable`; gelesen werden nur `tuning.extrasLimit` und `tuning.strokesPerSpot`. Der Parameter hat den Vorgabewert `TUNING.stable` (`feed`, `groomStroke`, `groomSpot`, `sanitizeHorse`); die vier Putz-Funktionen haben `strokesPerSpot = TUNING.stable.strokesPerSpot`. Alle übrigen Funktionen haben keinen `tuning`-Parameter.
- Entscheidung: Keine Funktion verändert ihre Eingabe (die Tests frieren Eingaben tief ein). Ändert eine Pflege-Funktion nichts, ist `result.horse` dasselbe Objekt wie die Eingabe (`toBe`); ebenso liefert `moveIn` dann dasselbe `stable`. Unbekannte Felder von Pferd, `needs` und `stable` bleiben erhalten (SRT-R47). Vorbedingung aller Funktionen außer `sanitizeHorse`, `createStartHorse`, `createMoveInHorse` und `metBoxes`: bereinigte Eingabe (`HorseRecord` bzw. Bereich `stable` laut Architektur „Datenformat").
- Entscheidung: `NEEDS = ['hunger', 'thirst', 'grooming', 'sweaty']` (eingefroren). `openNeeds(horse)` liefert die offenen Bedürfnisse in dieser Reihenfolge (`grooming` offen ⇔ `needs.grooming !== null`); `hasOpenNeeds(horse)` ⇔ diese Liste ist nicht leer. `boxState`, `extrasGiven` und `blanket` zählen nie dazu.
- Entscheidung: Form eines neuen Pferdes: `{ name: null, size, coat, marking, needs: { hunger: false, thirst: false, sweaty: false, grooming: null }, extrasGiven: 0, boxState: 'clean', blanket: false }`. `createMoveInHorse(box)`: für eine ganze Zahl 1–8 mit `size`, `coat`, `marking` aus `BOXES[box - 1].defaults` (ohne `nameKey`), sonst `null`; für Box 1 gleich `createStartHorse()`.
- Entscheidung: `createStartHorse(source)`: fehlt `source` oder ist es kein Objekt, gelten die Vorgaben von Box 1. Sonst je Feld: `name` bleibt, wenn `cleanName(name) === name` (die Prüfung des bisherigen Bereichs `horse`), sonst `null`; `coat` aus `COATS` und `marking` aus `MARKINGS` bleiben, sonst Vorgabe; `size` ist immer `'horse'` (R3). Andere Felder von `source` (z. B. `nameAnswered`, `size`) werden nicht übernommen.
- Entscheidung: Offene Sauberkeit hat immer die volle Form: jedes Werkzeug aus `TOOLS` mit jeder seiner Stellen aus `TOOL_SPOTS`, Wert = ganze Zahl 0..`strokesPerSpot`. `freshGrooming()` liefert sie mit 17 × 0 als neues, nicht eingefrorenes Objekt. Die vier Putz-Funktionen lesen trotzdem tolerant: fehlender oder ungültiger Eintrag = 0 Striche, Wert ≥ `strokesPerSpot` = fertig.
- Entscheidung: `spotDone` und `toolDone` sind für ein unbekanntes Werkzeug bzw. ein Paar außerhalb von `TOOL_SPOTS` immer `false`, sonst bei `grooming === null` `true`. `suggestedTool` ist `null` bei `grooming === null` und bei vollständigem Fortschritt (so prüfen `care.js` und `sanitizeHorse` „alle 17 Paare fertig"). `spotDirt(grooming, spot)` = 1 − Σ min(Striche, `strokesPerSpot`) / (`strokesPerSpot` × Zahl der Werkzeuge dieser Stelle); 0 bei `grooming === null` und bei unbekannter Stelle.
- Entscheidung: `sanitizeHorse(raw, box, tuning)` liefert immer ein neues, vollständiges Pferd. Ist `box` keine ganze Zahl 1–8, gilt Box 1. `raw` kein Objekt → `createMoveInHorse(box)`. Sonst je Feld: `name` wie bei `createStartHorse`; `size`, `coat`, `marking` aus `SIZES`, `COATS`, `MARKINGS`, sonst Vorgabe der Box; `needs` kein Objekt → nichts offen; `hunger`, `thirst`, `sweaty` nur Boolean, sonst `false`; `extrasGiven`: endliche Zahl → abgerundet und auf 0..`extrasLimit` begrenzt, sonst 0; `boxState` einer der drei Werte, sonst `'clean'`; `blanket` nur Boolean, sonst `false`. `needs.grooming`: `null` bleibt; ein Objekt wird zur vollen Form (nur bekannte Paare; endliche Zahl → abgerundet und auf 0..`strokesPerSpot` begrenzt; alles andere 0) und, wenn danach alle 17 Paare fertig sind, zu `null`; jeder andere Typ (fehlt, Zahl, Text, Liste, `true`) → `null`.
- Entscheidung: `REACTIONS` ist eine eingefrorene Liste in der Reihenfolge der Ticket-Tabelle: `eats`, `full`, `drinks`, `notThirsty`, `dirtFalls`, `spotDone`, `toolDone`, `alreadyClean`, `enjoysPet`, `mucked`, `bedded`, `boxTidy`, `needsBedding`, `needsMucking`, `walkStart`, `washStart`, `blanketOn`, `blanketOff`. `EXTRAS = ['oats', 'carrot', 'apple']` (eingefroren).
- Entscheidung: Unzulässige Eingabe → `{ horse: dasselbe Objekt, reaction: null, satisfied: null }`, auch die Decke bleibt: Futter außer `'hay'` und `EXTRAS`, `kind` außer `'dryWalk'` und `'wash'`, `on` kein Boolean, unbekanntes Werkzeug, Stelle außerhalb von `TOOL_SPOTS[tool]` (z. B. `curry` an `head`).
- Entscheidung: `applyRideNeeds(horse)` liefert ein neues Pferd mit `hunger`, `thirst`, `sweaty` = `true`, `grooming: freshGrooming()`, `boxState: 'dirty'`, `extrasGiven: 0`. Name, Aussehen und `blanket` bleiben (die Decke nimmt STA-008 zu Beginn der Reiteinheit ab).
- Entscheidung: `feed`: `'hay'` bei offenem Hunger → `hunger: false`, `eats`, `satisfied: 'hunger'`, sonst `full` ohne Änderung. Extra: `extrasGiven < extrasLimit` → `extrasGiven + 1`, `eats`, sonst `full` ohne Änderung; `satisfied` ist dabei immer `null`. `water`: offener Durst → `thirst: false`, `drinks`, `satisfied: 'thirst'`, sonst `notThirsty` ohne Änderung.
- Entscheidung: `groomStroke` und `groomSpot` prüfen in dieser Reihenfolge: (1) kein Paar → unzulässige Eingabe; (2) Werkzeug aus `BODY_TOOLS` und `blanket` → `blanket: false`; (3) Sauberkeit nicht offen oder Stelle für dieses Werkzeug fertig → `alreadyClean`; (4) Strich: Wert + 1, Antippen: Wert = `strokesPerSpot`; Reaktion `toolDone`, wenn danach das Werkzeug fertig ist, sonst `spotDone`, wenn die Stelle fertig ist, sonst `dirtFalls`; (5) sind danach alle 17 Paare fertig → `needs.grooming = null`, `satisfied: 'grooming'` (die Reaktion ist dann `toolDone`).
- Entscheidung: `pet` → `enjoysPet`, dasselbe Objekt. `muckOut`: `dirty` → `mucked` (Reaktion `mucked`), `mucked` → `needsBedding`, `clean` → `boxTidy`. `bedDown`: `mucked` → `clean` (Reaktion `bedded`), `dirty` → `needsMucking`, `clean` → `boxTidy`. `canBedDown(horse)` ⇔ `boxState !== 'dirty'`. `satisfied` ist bei diesen vier immer `null`.
- Entscheidung: `startAftercare(horse, kind)`: Reaktion immer `walkStart` (`'dryWalk'`) bzw. `washStart` (`'wash'`); offenes `sweaty` → `false` und `satisfied: 'sweaty'`, sonst `satisfied: null`; `'wash'` setzt außerdem `blanket: false`. `setBlanket(horse, on)`: `blanket = on`, Reaktion `blanketOn` bzw. `blanketOff`, auch wenn die Decke schon so liegt (dann dasselbe Objekt); `satisfied: null`.
- Entscheidung: „Versorgt" hat eine einzige Definition: `isCared(result)` ⇔ `result.satisfied !== null && !hasOpenNeeds(result.horse)`. STA-007 nutzt sie für `CareOutcome.cared`.
- Entscheidung: `metBoxes(facts)` liest die Bedingungen aus `BOXES`: `course` ⇔ `finishedCourses.includes(value)` (Parcours-Nummern als Zahlen 1–5; Texte wie `'1'` zählen nicht), `badges` ⇔ `badgeCount >= value`, `cared` ⇔ `caredCount >= value`. Ergebnis: neue Liste der Boxen 2–8, aufsteigend. Fehlende oder ungültige Fakten (`facts` kein Objekt, keine Liste, keine endliche Zahl) zählen als „nichts beendet" bzw. 0.
- Entscheidung: `pendingMoveIns(stable)`: die Boxen 2–8, aufsteigend und eindeutig, die in `stable.metBoxes` stehen und kein Pferd haben (belegt ⇔ `stable.horses[box]` ist ein Objekt). `moveIn(stable, box)` wirkt nur, wenn `box` in `pendingMoveIns(stable)` steht: `horses[box] = createMoveInHorse(box)`; `selectedBox`, `caredCount`, `metBoxes` und die anderen Pferde (dieselben Objekte) bleiben. In jedem anderen Fall (Box belegt, Box 1, Bedingung nicht vermerkt, ungültige Box) kommt dasselbe `stable` zurück.
- Entscheidung: `resetStable(stable)` → `{ ...stable, horses: { 1: Startpferd }, selectedBox: 1, caredCount: 0, metBoxes: [] }`. Startpferd = `sanitizeHorse(stable.horses[1], 1)` (behält Name, Größe, Fellfarbe, Abzeichen und unbekannte Felder) mit `hunger`, `thirst`, `sweaty` = `false`, `grooming: null`, `extrasGiven: 0`, `boxState: 'clean'`, `blanket: false`. `nameAnswered` und unbekannte Felder des Bereichs bleiben.
- Entscheidung: Der Eigenschafts-Test braucht keine neue Abhängigkeit, er nutzt `createRng(seed)` aus `domain/sim/rng.js`: Seeds 1–200, je 300 Aktionen, Zeitlimit des Tests 30 s. Start: `createMoveInHorse` einer zufälligen Box, in 70 % der Fälle mit `applyRideNeeds`, dazu zufällig `blanket`, `boxState` und `extrasGiven` 0–3. Je Schritt gleich wahrscheinlich eine von 12 Aktionen: `feed` (zufällig aus `'hay'`, `EXTRAS`, `'bread'`), `water`, `groomStroke` und `groomSpot` mit zufälligem Werkzeug × zufälliger Stelle (meist kein Paar), `pet`, `muckOut`, `bedDown`, `startAftercare` (zufällig), `setBlanket` (zufällig), `groomStroke` an einem gültigen Paar, zweimal `groomSpot` an einem gültigen Paar. Jede Fehlermeldung nennt Seed und Schritt.
- Entscheidung: Zwei Commits (Schritte 9 und 12). Diese Spec und der Architektur-Nachtrag liegen uncommittet im Worktree und gehören in Commit 1.

## Files

- Owns (neu): diese Spec; in `src/domain/stable/`: `horse-record.js`, `horse-record.test.js`, `care.js`, `care.test.js`, `care-property.test.js`, `unlocks.js`, `unlocks.test.js`, `roster.js`, `roster.test.js`.
- Owns (ändern): `src/domain/stable/grooming.js`, `grooming.test.js` (beide nur wie in Constraint 5), `docs/specs/pferdestall/architecture.md` (nur der Absatz „Festlegungen zur Fachlogik (STA-002)").
- Reads: `src/domain/stable/boxes.js`, `boxes.test.js` (Test-Stil), `src/domain/horse/appearance.js`, `horse-name.js`, `src/domain/sim/tuning.js`, `rng.js`, `src/shared/math.js` (`isPlainObject`), `src/application/save-schema.js` (`objectSection`: Muster der Bereinigung), `settings-schema.js` (heutige Prüfung des Namens), `src/domain/progress/progress.js` (Muster: unveränderlich, unbekannte Felder bleiben).
- Forbidden: alles andere, vor allem `src/domain/sim/tuning.js`, `src/domain/stable/boxes.js`, `src/application/**`, `src/adapters/**` (auch `ui/i18n/*`, `view3d/engine.js`, `view3d/horse/index.js`, `audio/*`), `src/main.js`, `tests/**`, `package.json`, `eslint.config.js`, die Ticket-Dateien, die Konzepte, andere Worktrees.

## Tasks

Nach jedem Schritt `/tmp/claude-0/s/349728683545/scratchpad/bin/gates.sh /home/user/zoes-horse-farm-sta-002 fast`; zwischendurch einzelne Dateien mit `npx vitest run <datei>`. In jedem Schritt zuerst die Tests (rot gesehen), dann der Code. Testhelfer (tiefes Einfrieren, Pferd mit offenen Bedürfnissen, Liste der 17 Paare) stehen lokal in der jeweiligen Testdatei.

1. `grooming.test.js`, dann `grooming.js`: `spotDone`, `toolDone`, `suggestedTool`, `spotDirt` (A19, A20, A24–A26; dazu `null`, frischer, teilweiser und vollständiger Fortschritt, fehlende Einträge, Wert über der Grenze, unbekanntes Werkzeug, Nicht-Paar, unbekannte Stelle, `strokesPerSpot` 1 und 2).
2. `horse-record.test.js`, dann `horse-record.js`: `NEEDS`, `freshGrooming`, `createMoveInHorse` (alle 8 Boxen gegen `BOXES`; 0, 9, 2,5, `'2'` → `null`), `createStartHorse` (ohne Quelle, `null`, gültige Quelle, je Feld ungültig, Quelle mit `size: 'pony'` und `nameAnswered`), `openNeeds`, `hasOpenNeeds` (A1, A2, A36).
3. `horse-record.test.js`, dann `horse-record.js`: `sanitizeHorse` als Tabelle je Feld (A3, A4); dazu: `raw` kein Objekt, unbekannte Felder bleiben, Eingabe unverändert, ein gültiges Pferd kommt gleich zurück (`toEqual`), `tuning` `{ extrasLimit: 2, strokesPerSpot: 2 }`.
4. `care.test.js`, dann `care.js`: `REACTIONS`, `EXTRAS`, `applyRideNeeds` (A5–A8).
5. `care.test.js`, dann `care.js`: `feed`, `water` (A10–A16; von A17 der Teil „`applyRideNeeds` macht die Grenze frei"), auch mit `extrasLimit: 2`.
6. `care.test.js`, dann `care.js`: `groomStroke`, `groomSpot` (A18–A23, A27–A29), auch mit `strokesPerSpot` 1 und 2.
7. `care.test.js`, dann `care.js`: `pet`, `muckOut`, `bedDown`, `canBedDown`, `startAftercare`, `setBlanket` (A30–A40) und die unzulässigen Eingaben.
8. `care.test.js`, dann `care.js`: `isCared`; Tabellen-Tests über alle Aktionen (A41–A48 und von A17 der Teil „keine Aktion macht die Grenze frei").
9. `care-property.test.js` (Wächter, von Anfang an grün; A9). Gegenprobe: in `water` vorübergehend im Zweig ohne Durst `thirst: true` setzen → der Test ist rot und nennt Seed und Schritt; Änderung zurücknehmen. Dann `gates.sh … full`, Commit 1 `feat(STA-002): horse record, grooming progress and care rules`.
10. `unlocks.test.js`, dann `unlocks.js`: `metBoxes` (A49–A54).
11. `roster.test.js`, dann `roster.js`: `pendingMoveIns`, `moveIn`, `resetStable` (A55–A60).
12. Prüfbefehle aus „Verification" (Zeile „Gesamt") ausführen, `gates.sh … full`, Commit 2 `feat(STA-002): move-in conditions and roster`.

## Verification

Kürzel: `GR` = `grooming.test.js`, `HR` = `horse-record.test.js`, `CA` = `care.test.js`, `CP` = `care-property.test.js`, `UN` = `unlocks.test.js`, `RO` = `roster.test.js`. „Jede Aktion" = 4 Futter, Wasser, 17 Paare × Strich und Antippen, Streicheln, Ausmisten, Einstreuen, beide Abläufe, Decke auf und ab.

- A1 (Startpferd): `HR` – `createStartHorse()` ist `name: null`, `horse`, `bay`, `star`, nichts offen, `extrasGiven: 0`, `clean`, `blanket: false`; mit `{ name: 'Bella', coat: 'grey', marking: 'snip' }` nur diese drei Werte anders; `openNeeds` leer.
- A2 (Einzug Boxen 2–8): `HR` – `createMoveInHorse(box)` je Box: `size`, `coat`, `marking` gleich `BOXES`, `name: null`, kein `nameKey`, Zustand wie A1.
- A3 (lesbar machen): `HR` – Tabelle `sanitizeHorse`: je Feld bleibt der lesbare Wert, der unlesbare wird zur Vorgabe der Box; Putz-Stand mit fremdem Werkzeug, fremder Stelle und den Werten 9, −1, 1,9 → nur bekannte Paare mit 3, 0, 1; alles fertig → `needs.grooming === null`.
- A4 (Extras begrenzt): `HR` – `extrasGiven` 7 → 3, −2 → 0, 1,7 → 1, `'2'`, `NaN`, fehlt → 0; mit `extrasLimit: 2` wird 7 zu 2.
- A5 (alle vier offen): `CA` – nach `applyRideNeeds`: `openNeeds` gleich `NEEDS`, `boxState: 'dirty'`, `extrasGiven: 0` (vorher 3).
- A6 (Teilfortschritt verfällt): `CA` – nach Teilfortschritt und `applyRideNeeds`: `needs.grooming` gleich `freshGrooming()`, `toolDone` für alle 6 `false`, `spotDone` für alle 17 Paare `false`, `spotDirt` für alle 14 Stellen 1.
- A7 (mehrmals): `CA` – `applyRideNeeds` zwei- und dreimal `toEqual` einmal.
- A8 (Teil erfüllt, erneut): `CA` – Heu und Wasser, dann `applyRideNeeds` → `openNeeds` gleich `NEEDS`.
- A9 (keine Folge öffnet etwas): `CP` – nach jedem Schritt: kein Bedürfnis offen, das vorher erfüllt war; `boxState` geht nie zurück (`dirty` < `mucked` < `clean`); `spotDirt` keiner Stelle steigt; Eingaben tief eingefroren.
- A10 (Heu bei Hunger): `CA` – `hunger: false`, `eats`, `satisfied: 'hunger'`; `thirst`, `grooming`, `sweaty` unverändert.
- A11 (Heu ohne Hunger): `CA` – dasselbe Objekt, `full`, `satisfied: null`.
- A12 (Wasser bei Durst): `CA` – `thirst: false`, `drinks`, `satisfied: 'thirst'`; `hunger`, `grooming`, `sweaty` unverändert.
- A13 (Wasser ohne Durst): `CA` – dasselbe Objekt, `notThirsty`, `satisfied: null`.
- A14 (Extras erfüllen nichts): `CA` – jedes der drei Extras bei offenem Hunger: `eats`, `needs` unverändert, `satisfied: null`.
- A15 (gemeinsame Grenze): `CA` – Hafer, Karotte, Apfel: `extrasGiven` 1, 2, 3; danach jede Sorte: `full`, dasselbe Objekt, weiter 3; mit `extrasLimit: 2` schon das dritte `full`.
- A16 (zählen immer gleich): `CA` – dieselbe Folge an Pferd mit und ohne offene Bedürfnisse: gleiche Reaktionen, gleiches `extrasGiven`.
- A17 (Grenze bleibt): `CA` – bei erreichter Grenze jede Aktion einmal: `extrasGiven` bleibt 3; `applyRideNeeds` → 0, das nächste Extra `eats`. `CP`: `extrasGiven` sinkt nie und übersteigt die Grenze nie.
- A18 (Strich zählt für ein Paar): `CA` – ein Strich `curry` an `neckShoulder`: nur dieser Wert ist 1, die anderen 16 sind 0 (auch `body.neckShoulder`); `dirtFalls`.
- A19 (Stelle fertig): `CA` – Striche 1 und 2 `dirtFalls`, Strich 3 `spotDone`; `GR`: `spotDone` erst nach dem dritten Strich `true`.
- A20 (Werkzeug fertig): `CA` – letzter Strich an der letzten offenen Stelle eines Werkzeugs `toolDone`; `sponge`: dritter Strich `toolDone`; `GR`: `toolDone` ⇔ alle seine Stellen fertig.
- A21 (Antippen): `CA` – `groomSpot` bei 0, 1 und 2 gezählten Strichen: Wert 3, `spotDone`; an der letzten offenen Stelle des Werkzeugs `toolDone`.
- A22 (17 Paare): `CA` – nach 16 getippten Paaren `needs.grooming !== null`, `satisfied: null`; das 17.: `null`, `satisfied: 'grooming'`, `toolDone`; mit Strichen genau beim 51.
- A23 (Reihenfolge frei): `CA` – die vorgeschlagene und 50 mit `createRng` gemischte Reihenfolgen der 51 Striche: gleicher Endzustand, erfüllt genau beim 51. Strich, je 34 × `dirtFalls`, 11 × `spotDone`, 6 × `toolDone`.
- A24 (Vorschlag): `GR` – frisch `curry`, danach der Reihe nach `dandy`, `body`, `sponge`, `comb`, `hoofPick`; `dandy` und `hoofPick` zuerst fertig → weiter `curry`; `null` → `null`.
- A25 (Werkzeug ablesbar): `GR` – `toolDone` je Werkzeug am Fortschritt `false` bzw. `true`; `toolDone(null, tool)` für alle 6 `true`.
- A26 (Schmutz je Stelle): `GR` – `spotDirt` frisch 1 für alle 14; `head` 1 → 2/3 → 1/3 → 0; `neckShoulder` in Sechsteln über `curry` und `body`, 0 erst, wenn beide fertig sind; `null` → 0 für alle 14.
- A27 (nur eigene Stellen): `CA` – jedes der 67 Nicht-Paare (6 × 14 − 17) mit Strich und Antippen: dasselbe Objekt, `reaction: null`, `satisfied: null`; `curry` an `head` lässt die Decke.
- A28 (schon sauber): `CA` – Strich und Antippen an fertiger Stelle (Sauberkeit offen) und an jedem Paar bei `grooming === null`: `needs` unverändert, `alreadyClean`.
- A29 (Decke beim Putzen): `CA` – mit `blanket: true`, Strich und Antippen, in drei Lagen (Stelle offen, Stelle fertig, Sauberkeit nicht offen): `curry` und `body` → `blanket: false`; `dandy`, `sponge`, `comb`, `hoofPick` → bleibt `true`.
- A30 (Streicheln): `CA` – `pet` an Pferd mit und ohne offene Bedürfnisse: `enjoysPet`, dasselbe Objekt, `satisfied: null`.
- A31 (Ausmisten): `CA` – `muckOut` bei `dirty` → `boxState: 'mucked'`, Reaktion `mucked`.
- A32 (Einstreuen): `CA` – `bedDown` bei `mucked` → `boxState: 'clean'`, Reaktion `bedded`.
- A33 (nicht wählbar): `CA` – `canBedDown`: `dirty` `false`, `mucked` und `clean` `true`; `bedDown` bei `dirty`: dasselbe Objekt, `needsMucking`.
- A34 (saubere Box): `CA` – `muckOut` und `bedDown` bei `clean`: dasselbe Objekt, `boxTidy`.
- A35 (schon ausgemistet): `CA` – `muckOut` bei `mucked`: dasselbe Objekt, `needsBedding`.
- A36 (Box ist kein Bedürfnis): `CA` – beide Aktionen in allen drei Zuständen, mit und ohne offene Bedürfnisse: `needs` unverändert, `satisfied: null`; `HR`: `openNeeds` ist bei `dirty`, `mucked` und `clean` gleich.
- A37 (Start erfüllt „verschwitzt"): `CA` – `'dryWalk'` → `sweaty: false`, `walkStart`, `satisfied: 'sweaty'`; `'wash'` → `washStart`, `needs` danach gleich.
- A38 (ohne „verschwitzt"): `CA` – `walkStart` bzw. `washStart`, `needs` unverändert, `satisfied: null`.
- A39 (Decke beim Abspritzen): `CA` – `'wash'` mit `blanket: true` → `false`, mit und ohne offenes `sweaty`; `'dryWalk'` lässt `true`.
- A40 (Decke jederzeit): `CA` – `setBlanket(h, true)` und `(h, false)` an Pferd mit und ohne offene Bedürfnisse, auch wenn die Decke schon so liegt: `blanketOn` bzw. `blanketOff`, `needs` unverändert, `satisfied: null`.
- A41 (jede Aktion möglich): `CA` – jede Aktion am neu eingezogenen Pferd: `reaction` steht in `REACTIONS` (nie `null`), `needs` unverändert, `satisfied: null`.
- A42 (Extras, Box, Decke wie sonst): `CA` – dieselbe Folge aller Aktionen an Pferd mit und ohne offene Bedürfnisse (gleicher `boxState`, gleiche Decke am Start): `extrasGiven`, `boxState` und `blanket` nach jedem Schritt gleich.
- A43 (meldet das Bedürfnis): `CA` – am Pferd mit vier offenen Bedürfnissen: Heu `'hunger'`, Wasser `'thirst'`, jeder der zwei Abläufe `'sweaty'`, das 17. getippte Paar `'grooming'`, jede andere Aktion `null`; `CP`: je Schritt ist „vorher offen, danach erfüllt" genau `[satisfied]` bzw. leer.
- A44 (genau bei der letzten): `CA` – alle 24 Reihenfolgen der vier Erfüllungen (Heu, Wasser, 17 Paare getippt, Ablauf): `isCared` ist nur bei der Aktion `true`, die das letzte Bedürfnis erfüllt.
- A45 („verschwitzt" zuletzt): `CA` – nur `sweaty` offen: `isCared(startAftercare(h, 'dryWalk'))` und mit `'wash'` sind `true`.
- A46 (ohne offene Bedürfnisse nie): `CA` – jede Aktion am Pferd ohne offene Bedürfnisse: `isCared` `false`.
- A47 (unabhängig von der Box): `CA` – letztes Bedürfnis bei `boxState: 'dirty'` erfüllt: `isCared` `true`, Box bleibt `dirty`; `muckOut` und `bedDown` in jedem Zustand: `isCared` `false`.
- A48 (genau einmal): `CA` – `applyRideNeeds`, Heu, Wasser, `applyRideNeeds`, dann alle vier erfüllen: `isCared` genau einmal `true`; `CP`: je Folge höchstens einmal, und genau einmal, wenn am Start etwas offen war und am Ende nichts.
- A49 (Parcours): `UN` – `finishedCourses` `[1]` → `[2]`, `[3]` → `[3]`, `[5]` → `[4]`, `[2, 4]` → `[]`.
- A50 (Auszeichnungen): `UN` – `badgeCount` 2 → `[]`; 3, 4, 5 → `[5]`; 6 und 8 → `[5, 6]`.
- A51 (Versorgt-Zähler): `UN` – `caredCount` 4 → `[]`; 5 und 14 → `[7]`; 15 und 40 → `[7, 8]`.
- A52 (nur die eigene Bedingung): `UN` – nur `badgeCount: 3` → genau `[5]`; nur `finishedCourses: [5]` → genau `[4]`.
- A53 (Reihenfolge): `UN` – `{ finishedCourses: [5, 1], badgeCount: 7, caredCount: 4 }` → `[2, 4, 5, 6]`; alles erfüllt → `[2, 3, 4, 5, 6, 7, 8]`.
- A54 (nichts erfüllt): `UN` – `{ finishedCourses: [], badgeCount: 0, caredCount: 0 }`, `{}` und `undefined` → `[]`.
- A55 (Einzug steht an): `RO` – `metBoxes: [7, 2]`, nur Box 1 belegt → `pendingMoveIns` `[2, 7]`; `metBoxes: []` → `[]`.
- A56 (Einzug belegt die Box): `RO` – `moveIn(stable, 7)`: `horses[7]` `toEqual` `createMoveInHorse(7)`, `pendingMoveIns` danach `[2]`, `horses[1]` dasselbe Objekt, `selectedBox`, `caredCount`, `metBoxes` gleich, Eingabe unverändert.
- A57 (genau ein Pferd): `RO` – Box belegt und weiter in `metBoxes` → nicht in `pendingMoveIns`; alle 8 belegt → `[]`.
- A58 (belegte Box): `RO` – `moveIn` in eine Box mit umbenanntem, umgefärbtem Pferd mit offenen Bedürfnissen: dasselbe `stable`; ebenso Box 1, Box ohne vermerkte Bedingung, ungültige Box.
- A59 (Zurücksetzen): `RO` – 4 Pferde, `selectedBox: 5`: danach `Object.keys(horses)` gleich `['1']`, `selectedBox: 1`; Startpferd (Pony, Falbe, Blesse, „Bella") behält `name`, `size`, `coat`, `marking`.
- A60 (wie beim ersten Start): `RO` – danach `caredCount: 0`, `metBoxes: []`, `pendingMoveIns` `[]`; Startpferd (vorher alles offen, 2 Extras, `dirty`, Decke) ohne offene Bedürfnisse, `extrasGiven: 0`, `clean`, `blanket: false`; `nameAnswered` und unbekannte Felder bleiben.
- Gesamt: `gates.sh … full` grün; `git status` und `git diff --stat c13700f` nennen nur Dateien aus „Owns"; `git diff c13700f -- src/domain/stable/grooming.js src/domain/stable/grooming.test.js | grep '^-[^-]'` zeigt höchstens Zeilen des Kopfkommentars und der Import-Zeile; `grep -rnE "(application|adapters)/" src/domain/stable` ist leer; jede Kennung aus `REACTIONS` ist in `CA` mindestens einmal die erwartete Reaktion; `CP` prüft am Ende, dass alle 18 Reaktionen vorkamen und mindestens eine Folge versorgt wurde.

## References

- Ticket und Konzept: R3, R8, R14, R16–R25, R27, R33; Begriffe „Bedürfnis", „Zustand der Box", „Extras", „Pflege-Aktion", „Versorgt"; Grenzfälle „Pferd mit offenen Bedürfnissen wird erneut geritten", „Alle 8 Boxen belegt", „Zwei Bedingungen gleichzeitig erfüllt"; SRT-R43, SRT-R47.
- Architektur `docs/specs/pferdestall/architecture.md`: „Leitideen" (3, 5), „Begriffe im Code", „Datenformat" (`HorseRecord`, Bereinigung), „Fachlogik (domain/stable)" mit Tabelle „Reaktionen" und dem Absatz „Festlegungen zur Fachlogik (STA-002)", „stable-service.js" (`HorseView`, `CareOutcome`: Abnehmer in STA-007), „Tests". Vorgänger: `docs/specs/pferdestall/STA-001-grundlagen.md` (Konstanten, eingefrorene Listen, `TUNING.stable`).
- Eigenschafts-Test mit festem Seed (jeder Lauf prüft dieselben Folgen, ein Fehler ist über den Seed wiederholbar) – https://fast-check.dev/docs/introduction/why-property-based/ ; zufällige Folgen von Kommandos gegen einen Zustand – https://fast-check.dev/docs/advanced/model-based-testing/
- Putz-Reihenfolge (Striegel zuerst, danach Wurzelbürste) – https://www.htanimalsupply.com/blogs/pet-tips-advice/best-horse-grooming-tools
- Nach dem Reiten an der Hand im Schritt führen (langsam abkühlen und trocknen); Decke erst auf das abgekühlte, trockene Pferd – https://www.sstack.com/blogs/blanketing/should-you-blanket-a-wet-horse ; stark verschwitztes Pferd abspritzen – https://www.weatherbeeta.com/blog/cool-out-your-hot-horse-safely-this-winter/
- Messung (Scratch, kein Vorbild für den Code; die Umsetzung entsteht testgetrieben): `/tmp/claude-0/s/349728683545/scratchpad/sta/STA-002/prototype3.mjs` – 200 Seeds × 300 Schritte nach den Entscheidungen oben: kein Verstoß, alle 18 Reaktionen, 81 von 134 Folgen mit offenem Start versorgt, rund 1 s.

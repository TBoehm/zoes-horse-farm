# Pferdestall – Architektur-Vertrag (technische Spec)

Gilt für STA-001 bis STA-024. Fachliches „Was": `docs/features/pferdestall/concept.md` (Regeln Rn,
bei Verweisen auf den Springreiten-Trainer „SRT-Rn") und die Tickets in
`docs/features/pferdestall/tasks/`. Dieses Dokument regelt das „Wie": Module, Schnittstellen,
Datenformat, Datei-Ownership. Es ergänzt `docs/specs/springreiten-trainer/architecture.md` (Stack,
Koordinaten, Schichten, Grafikstufen, Engine, Absturzwächter gelten unverändert, soweit hier nichts
anderes steht). Abweichungen erst hier ändern, dann im Code.

Entstanden aus drei unabhängigen Entwürfen (Daten zuerst, Rendering zuerst, Bedienung zuerst); die
Entscheidungen stehen in „Entscheidungen" am Ende.

## Leitideen

1. **Ein Bildschirm `stable`, innere Ansichten per reinem Zustandsautomaten.** Gasse, Nahansicht,
   Auswahlen, „Aussehen/Name", Wahl nach „Reiten", Stall-Tipps und Einzug sind Ansichten desselben
   Bildschirms. 3D-Szene, Kamera und Stall-Atmosphäre laufen dabei durch; jeder Wechsel ist eine
   Kamerafahrt, kein Neuaufbau. Die Navigation (`application/stable-flow.js`) ist reine Logik und
   vollständig per Unit-Test geprüft; der Bildschirm stellt nur ihren Zustand dar.
2. **Der Stall ist eine zweite Szene derselben Engine.** Ein Renderer, eine Kamera. Die Engine hält
   höchstens eine Szene im Grafikspeicher: Beim Wechsel gibt sie die GPU-Seite der alten Szene
   frei (R9), bevor die neue aufgebaut bzw. hochgeladen wird.
3. **Pflege ist Fachlogik.** Jede Pflege-Aktion läuft über genau einen Anwendungs-Aufruf
   (`careFor`), der den neuen Zustand speichert und eine `reaction` zurückgibt. Die Oberfläche bildet
   Reaktionen auf Animation, Klang und Darstellung ab und enthält keine Regeln.
4. **Keine Asset-Dateien** (wie bisher): Stall, Schmutz, Decke, Symbole und Klänge entstehen zur
   Laufzeit (Geometrie, Shader, Inline-SVG, WebAudio).
5. **Pferde-ID = Box-Nummer** (1–8). Boxen sind fest, Pferde ziehen nie aus (außer „Fortschritt
   löschen").

## Begriffe im Code

| Konzept | Code |
| --- | --- |
| Stall, Box, Gasse, Nahansicht | `stable`, `box` (1–8), `aisle`, `close` |
| Startpferd, gewähltes Pferd | Box 1, `selectedBox` |
| Pferd / Pony | `size: 'horse' \| 'pony'` |
| Falbe, Palomino | `coat: 'dun'`, `'palomino'` |
| Bedürfnisse | `needs.hunger`, `needs.thirst`, `needs.sweaty` (boolean, `true` = offen), `needs.grooming` (`null` = sauber) |
| Zustand der Box | `boxState: 'dirty' \| 'mucked' \| 'clean'` |
| Extras | `extrasGiven` (Zähler), `EXTRAS = ['oats','carrot','apple']` |
| Decke | `blanket: boolean` |
| Versorgt-Zähler | `caredCount` |
| Einzugs-Bedingung erfüllt / Einzug steht an | `metBoxes` / `pendingMoveIns()` |
| Einzug | `moveIn` |
| Reiteinheit, reine Reitzeit | `ridingUnit`, `ridingTimeS` |
| Auswahl (Füttern, Putzen, Box, Nach dem Ritt) | `selection: 'feed' \| 'groom' \| 'box' \| 'afterRide'` |
| Hand / Werkzeug / Futter gewählt | `held: 'hand' \| ItemId` |
| Trockenführen, Abspritzen | `dryWalk`, `wash` (Ablauf: `run`) |
| Körperstelle | `spot` |

## Schichten und neue Module

Die Schichtregeln aus CLAUDE.md gelten unverändert. Neue bzw. geänderte Dateien:

### domain (rein, kein three.js/DOM/Storage, Zeit/Zufall nur injiziert)

| Datei | Inhalt |
| --- | --- |
| `domain/horse/appearance.js` (ändern) | `COATS` + `'dun'`, `'palomino'`; `SIZES = ['horse','pony']`; `DEFAULT_APPEARANCE` + `size: 'horse'` |
| `domain/stable/boxes.js` | `BOX_COUNT = 8`, `BOXES`: je Box Einzugs-Bedingung und Vorgaben (R2, R25, R27) |
| `domain/stable/grooming.js` | `TOOLS`, `SPOTS`, `TOOL_SPOTS`, Fortschritts-Funktionen (R19) |
| `domain/stable/horse-record.js` | `createStartHorse`, `createMoveInHorse`, `sanitizeHorse`, `openNeeds`, `hasOpenNeeds` |
| `domain/stable/care.js` | Pflege-Zustandsautomat je Pferd (R14, R16–R23), `REACTIONS` |
| `domain/stable/unlocks.js` | `metBoxes(facts)` – welche Boxen ihre Bedingung erfüllen (R25) |
| `domain/stable/roster.js` | Bestand: Nachbar-Boxen, anstehende Einzüge, Einzug, Zurücksetzen (R4, R6, R8, R33) |
| `domain/sim/tuning.js` (ändern) | `TUNING.stable`, `TUNING.sizes`; einzige Stelle für Spielwerte |
| `domain/sim/size-tuning.js` | `tuningForSize(size, base = TUNING)` – längenabhängige Abstände (R12, R13) |
| `domain/progress/progress.js` (ändern) | Bestleistung merkt sich `horseBox` (R31) |

### application (Ports als Parameter: `store`, `clock`, `rng`)

| Datei | Inhalt |
| --- | --- |
| `application/save-schema.js` (ändern) | `SAVE_VERSION = 2`, `registerMigration`, `migrateSave` |
| `application/stable-schema.js` | Bereich `stable` (Bereinigung, Vorgaben), Migration v1→v2, Einstellungsfeld `stableHelpSeen` |
| `application/stable-service.js` | einziger Schreiber des Bereichs `stable`; Lesemodell für UI und 3D |
| `application/horse-service.js` (ändern) | Namensfrage beim ersten Start und Anzeige-Name auf Basis des Stall-Bereichs |
| `application/stable-flow.js` | Navigations-Zustandsautomat des Stall-Bildschirms (R4, R6–R8, R20, R22, R26, R28) |
| `application/ride-origin.js` | merkt (nur im Arbeitsspeicher), ob der Stall über die Wahl nach „Reiten" verlassen wurde (R28) |
| `application/riding-unit.js` | Reiteinheit: reine Reitzeit, Bedürfnisse höchstens einmal (R14), Decke ab (R22) |
| `application/ride-session.js` (ändern) | Abhängigkeit `ridingUnit`, Größen-Spielwerte, Kommando `newHorses` |
| `application/progress-service.js` (ändern) | `finishRide` speichert `horseBox`; `resetProgress` setzt auch den Stall zurück (R33) |
| `application/result-summary.js` (ändern) | neue Pferde und Name des gerittenen Pferdes für die Ergebnisanzeige |
| `application/course-catalog.js` (ändern) | Pferd zur Bestleistung (R31) |
| `application/help-sections.js` | welcher Tipp-Abschnitt und welcher Umschalter je Herkunft (R37) |

### adapters

| Bereich | Dateien |
| --- | --- |
| `view3d/engine.js` (ändern), `view3d/scene-slot.js`, `view3d/arena-scene.js` | Szenen-Slots, GPU-Freigabe, szenen-unabhängiger Kontextverlust |
| `view3d/stable/` | `layout.js` (rein), `stable-scene.js`, `bedding.js`, `props.js`, `particles.js`, `stable-horses.js`, `stable-lod.js` (rein), `stable-camera.js` (rein), `walk-path.js` (rein), `sequences.js`, `pick-math.js` (rein), `hit-volumes.js`, `stable-budget.test.js` |
| `view3d/horse/` | `geometry-cache.js`, `profile.js` (Größenprofil), `material.js`/`coats.js` (Schmutz, Schweiß, nass, Falbe, Palomino), `blanket.js`, `care-motion.js` (rein) |
| `view3d/quality.js` (ändern) | `estimateStableMB` |
| `ui/screens/stable/` | `register.js`, `stable-screen.js`, `stable-hud.js`, `selections.js`, `appearance-editor.js`, `ride-choice.js`, `move-in.js`, `box-signs.js`, `reactions.js` (rein), `stable-layout.js` (rein), `stable-icons.js`, `drag-ghost.js` |
| `ui/` | `graphics-lost-overlay.js` (geteilt), `announce-toast.js` (verallgemeinerter Auszeichnungs-Toast), `screens/help/help-panel.js`, `i18n/stable.js`, `styles/stable.css`, `menu.js` (Zeichen am Eintrag), `music-gate.js` (auch Atmosphäre), `riding-unit-gate.js` |
| `input/` | `pointer-surface.js`, `stroke-gesture.js` (rein) |
| `audio/` | `sfx.js` (+ Stall-Geräusche), `ambience.js` |
| `platform/` | `test-hooks.js` (`stable()`, `gpuMemory()`), `render-harness.js` |

`src/main.js` bleibt reine Verdrahtung (Registrierung, Dienste `ridingUnit`, `rideOrigin`).

## Datenformat

### Spielstand v2

```js
// Bereich 'stable' (application/stable-schema.js)
stable: {
  horses: {                       // Schlüssel = Box-Nummer '1'..'8'; '1' ist immer vorhanden
    '1': HorseRecord,
  },
  selectedBox: 1,                 // gewähltes Pferd (R28, R30); immer eine belegte Box
  caredCount: 0,                  // Versorgt-Zähler (R24)
  metBoxes: [],                   // Boxen 2..8, deren Bedingung je erfüllt war (aufsteigend, eindeutig)
  nameAnswered: false,            // Namensfrage beim ersten Start beantwortet/übersprungen (SRT-R43)
}
HorseRecord = {
  name: null,                     // null = Vorgabe-Name der Sprache; sonst 1–16 Zeichen (R11, R27)
  size: 'horse',                  // SIZES
  coat: 'bay', marking: 'star',   // COATS, MARKINGS
  needs: {
    hunger: false, thirst: false, sweaty: false,   // true = offen
    grooming: null,               // null = sauber; sonst Fortschritt { [tool]: { [spot]: strokes } }
  },
  extrasGiven: 0,                 // 0..TUNING.stable.extrasLimit (R18)
  boxState: 'clean',              // 'dirty' | 'mucked' | 'clean' (R21)
  blanket: false,                 // R22
}
// Einstellungen
settings.stableHelpSeen: false    // Abschnitt „Stall" der Tipps mit „Verstanden" geschlossen (R37)
// Fortschritt
progress.courses[id].horseBox: 1  // Pferd der Bestleistung (R31); fehlt = 1 (Startpferd)
```

- Anstehende Einzüge werden abgeleitet: `metBoxes` ohne die Boxen, die schon ein Pferd haben
  (aufsteigend). Damit sind „erfüllte Bedingungen" und „anstehende Einzüge" (R32) gespeichert, ohne
  dass zwei Listen auseinanderlaufen können.
- Bereinigung (`sanitize`): Box-Schlüssel außerhalb 1–8 entfallen; Box 1 wird aus den Vorgaben neu
  erzeugt, falls sie fehlt oder unlesbar ist; jedes Feld einzeln mit Rückfall auf die Vorgabe;
  `grooming` nur mit bekannten Werkzeugen/Stellen, Striche auf `0..strokesPerSpot` begrenzt, ein
  vollständiger Fortschritt wird zu `null`; `selectedBox` ohne Pferd → 1; `metBoxes` nur 2–8,
  sortiert, eindeutig, und enthält jede belegte Box ≥ 2; unbekannte Felder bleiben erhalten.
- Gespeichert wird sofort bei jeder Änderung über `store.update('stable', …)` (R32).

### Migration v1 → v2

- `save-schema.js`: `registerMigration({ toVersion, migrate(raw) -> raw })`, `migrateSave(raw)`
  wendet alle Migrationen mit `toVersion > (raw.version ?? 1)` in Reihenfolge an und setzt
  `version`. Migrationen sind rein und idempotent und sehen den **ganzen** rohen Spielstand.
- `storage/local-store.js` ruft `migrateSave` einmal nach dem Lesen und vor der Bereinigung der
  Bereiche auf.
- Migration 2 (`stable-schema.js`): Fehlt `raw.stable` und ist `raw.horse` ein Objekt, entsteht
  `stable` mit dem Startpferd aus `raw.horse` (Name, Fellfarbe, Abzeichen; Größe Pferd, keine
  Bedürfnisse, keine Extras, saubere Box, keine Decke; R3), `selectedBox: 1`, `caredCount: 0`,
  `metBoxes: []`, `nameAnswered` aus `raw.horse.nameAnswered`. `raw.horse` bleibt unverändert im
  Spielstand (Rückweg zur alten Version), wird aber nicht mehr gelesen; der Bereich `horse` ist
  nicht mehr registriert. Bestleistungen ohne `horseBox` gelten als Box 1 (keine Datenänderung
  nötig).
- Schon erfüllte Bedingungen eines bestehenden Spielstands trägt `syncMoveIns(store)` beim
  App-Start in `metBoxes` ein (ohne Ankündigung, R25/R26).

## Fachlogik (domain/stable)

```js
// boxes.js
BOXES = [
  { box: 1, condition: null, defaults: { nameKey: 'horse.defaultName', size: 'horse', coat: 'bay', marking: 'star' } },
  { box: 2, condition: { kind: 'course', value: 1 }, defaults: { nameKey: 'horse.default.box2', size: 'pony',  coat: 'palomino', marking: 'blaze' } },
  { box: 3, condition: { kind: 'course', value: 3 }, defaults: { nameKey: 'horse.default.box3', size: 'horse', coat: 'black',    marking: 'star'  } },
  { box: 4, condition: { kind: 'course', value: 5 }, defaults: { nameKey: 'horse.default.box4', size: 'horse', coat: 'grey',     marking: 'none'  } },
  { box: 5, condition: { kind: 'badges', value: 3 }, defaults: { nameKey: 'horse.default.box5', size: 'pony',  coat: 'pinto',    marking: 'snip'  } },
  { box: 6, condition: { kind: 'badges', value: 6 }, defaults: { nameKey: 'horse.default.box6', size: 'horse', coat: 'chestnut', marking: 'blaze' } },
  { box: 7, condition: { kind: 'cared',  value: 5 }, defaults: { nameKey: 'horse.default.box7', size: 'pony',  coat: 'dun',      marking: 'star'  } },
  { box: 8, condition: { kind: 'cared',  value: 15 }, defaults: { nameKey: 'horse.default.box8', size: 'horse', coat: 'black',   marking: 'snip'  } },
]
// grooming.js
TOOLS = ['curry', 'dandy', 'body', 'sponge', 'comb', 'hoofPick']   // vorgeschlagene Reihenfolge (R19)
SPOTS = ['neckShoulder', 'backBelly', 'croup',                     // Körper
         'legFL', 'legFR', 'legHL', 'legHR', 'head', 'mane', 'tail',
         'hoofFL', 'hoofFR', 'hoofHL', 'hoofHR']                   // 14
TOOL_SPOTS = { curry: [3 Körperstellen], dandy: [4 Beine], body: [3 Körperstellen],
               sponge: ['head'], comb: ['mane', 'tail'], hoofPick: [4 Hufe] }   // 17 Paare
BODY_TOOLS = ['curry', 'body']                                     // nehmen die Decke ab (R22)
spotDone(grooming, tool, spot, strokesPerSpot) -> boolean
toolDone(grooming, tool, strokesPerSpot) -> boolean     // grooming === null: jedes Werkzeug fertig
suggestedTool(grooming, strokesPerSpot) -> ToolId | null // erstes nicht fertiges Werkzeug
spotDirt(grooming, spot, strokesPerSpot) -> 0..1          // sichtbarer Schmutz einer Stelle (Mittel über ihre Werkzeuge)
// care.js – jede Funktion: (horse, …, tuning) -> { horse, reaction, satisfied }
applyRideNeeds(horse) -> horse            // R14: alle vier offen, Fortschritt weg, Box schmutzig, Extras 0
feed(horse, food /* 'hay'|'oats'|'carrot'|'apple' */, tuning)
water(horse)
groomStroke(horse, tool, spot, tuning)    // ein Strich
groomSpot(horse, tool, spot, tuning)      // Antippen: Stelle für dieses Werkzeug ganz fertig (R23)
pet(horse)
muckOut(horse)  bedDown(horse)  canBedDown(horse) -> boolean
startAftercare(horse, kind /* 'dryWalk'|'wash' */)   // „verschwitzt" mit dem Start erfüllt (R22)
setBlanket(horse, on)
// unlocks.js
metBoxes(facts /* { finishedCourses: number[], badgeCount, caredCount } */) -> number[]
// roster.js
neighbourBox(horses, box, dir /* -1|1 */, { occupiedOnly }) -> number | null
pendingMoveIns(stable) -> number[]
moveIn(stable, box) -> stable             // legt das Pferd aus den Vorgaben an (R27)
resetStable(stable) -> stable             // R33
```

Reaktionen (`REACTIONS`, geschlossene Liste; jede Pflege-Funktion liefert genau eine):

| Aktion | offenes Bedürfnis / möglich | sonst (freundlich, ohne Änderung des Bedürfnisses; R16) |
| --- | --- | --- |
| Heu | `eats` (Hunger erfüllt) | `full` |
| Extra | `eats` (`extrasGiven` + 1) | `full` (Grenze erreicht) |
| Wasser | `drinks` (Durst erfüllt) | `notThirsty` |
| Strich | `dirtFalls`, bei fertiger Stelle `spotDone`, bei fertigem Werkzeug `toolDone` | `alreadyClean` (Sauberkeit nicht offen oder Stelle schon fertig) |
| Streicheln | `enjoysPet` | – |
| Ausmisten | `mucked` | `boxTidy` |
| Einstreuen | `bedded` | `boxTidy` (sauber) bzw. `needsMucking` (schmutzig; Button ist dann ausgegraut) |
| Trockenführen / Abspritzen | `walkStart` / `washStart` | dieselbe Reaktion |
| Decke | `blanketOn` / `blanketOff` | – |

`satisfied` nennt das Bedürfnis, das durch die Aktion erfüllt wurde, oder `null`. Ein Strich mit
`curry` oder `body` und der Start von `wash` nehmen die Decke ab, auch ohne offenes Bedürfnis
(R16, R22). Ein Werkzeug an einer Stelle, die nicht zu ihm gehört, ändert nichts und liefert keine
Reaktion (`null`); die Oberfläche bietet solche Stellen gar nicht an.

Spielwerte (`TUNING.stable`): `minRidingTimeS: 45`, `extrasLimit: 3`, `strokesPerSpot: 3`,
`aftercareDurationS: 12`, `strokeMinTravel: 0.08` (Anteil der kürzeren Bildschirmseite je Strich),
`autoStrokeS: 0.45` (Dauer eines vom Spiel ausgeführten Strichs). Richtwert-Prüfung R19: 17 Paare
× 3 Striche = 51 Striche (Ziehen ≤ 2 min); Antippen 17 × 3 × 0,45 s ≈ 23 s plus Bedienung
(≤ 1 min). `TUNING.sizes = { horse: {…}, pony: {…} }` enthält nur die längenabhängigen Werte
(`horse.radius`, `horse.rearLength`, daraus folgend Stopp- und Rückwärts-Abstände);
`tuningForSize('horse')` liefert exakt die bisherigen Werte.

## Anwendungs-Dienste

### stable-service.js (Funktionen mit `store` als erstem Parameter, wie die übrigen Dienste)

```js
stableView(store) -> { selectedBox, caredCount, pending: number[],
  boxes: [{ box, condition, horse: HorseView | null }] }          // immer 8 Einträge
horseView(store, box) -> HorseView | null
HorseView = { box, name /* string|null */, nameKey, size, coat, marking,
  open: NeedId[] /* 'hunger'|'thirst'|'grooming'|'sweaty' */, grooming, toolsDone: {[tool]: boolean},
  suggestedTool, spotDirt: {[spot]: 0..1}, extrasLeft, boxState, canBedDown, blanket }
selectedHorse(store) -> HorseView
selectHorse(store, box) -> void                                   // R28
renameHorse(store, box, input, { defaultName }) -> boolean        // Vorgabe-Name = kein eigener Name (R27)
setHorseAppearance(store, box, { size?, coat?, marking? }) -> { size, coat, marking }
careFor(store, box, action) -> CareOutcome
applyRideNeeds(store, box) -> void                                // R14, sofort gespeichert
takeOffBlanket(store, box) -> void                                // Beginn einer Reiteinheit (R22)
syncMoveIns(store) -> number[]                                    // neu erfüllte Boxen, aufsteigend
pendingMoveIns(store) -> number[]
moveIn(store, box) -> HorseView                                   // Einzug (R8, R26, R27)
resetStable(store) -> void                                        // R33
CareAction = { type: 'feed', food } | { type: 'water' } | { type: 'groomStroke', tool, spot }
  | { type: 'groomSpot', tool, spot } | { type: 'pet' } | { type: 'muckOut' } | { type: 'bedDown' }
  | { type: 'dryWalk' } | { type: 'wash' } | { type: 'blanket', on: boolean }
CareOutcome = { reaction: ReactionId | null, satisfied: NeedId | null,
  cared: boolean,          // letztes offenes Bedürfnis erfüllt (R17, R24): caredCount ist gestiegen
  blanketRemoved: boolean, // Decke wurde durch die Aktion abgenommen (R22)
  newHorses: number[] }    // dadurch neu erfüllte Einzugs-Bedingungen (R26)
```

`syncMoveIns` liest Fortschritt (`finishedCourses`, Zahl der Auszeichnungen) und `caredCount`,
ergänzt `metBoxes` und liefert nur die neu hinzugekommenen Boxen. Aufrufer: App-Start (Ergebnis
wird ignoriert), `careFor` (nach einem `cared`), Ritt-Sitzung (nach Sprung-Auszeichnungen und nach
einem beendeten Ritt).

### riding-unit.js

```js
createRidingUnit({ store, tuning = TUNING }) -> {
  onScreen(name),        // 'ride' beginnt eine Reiteinheit (falls keine läuft); 'menu' und 'stable' beenden sie
  addRidingTime(dt),     // von der Ritt-Sitzung, nur wenn geritten werden kann
  courseFinished(),      // von der Ritt-Sitzung bei beendetem Parcours-Ritt
  get active(), get box(),
}
```

Beginn: liest `selectedBox`, nimmt die Decke ab (R22). Bedürfnisse entstehen höchstens einmal je
Reiteinheit: bei `courseFinished()` oder sobald die Summe aus `addRidingTime` den Wert
`minRidingTimeS` erreicht (R14). Die Ritt-Sitzung ruft `addRidingTime(dt)` in `step(dt)` auf,
außer in der Vorstart-Phase eines Parcours; Pause, Ergebnisanzeige, Parcours-Auswahl und
Hintergrund zählen von selbst nicht, weil `step` dann nicht läuft. `ui/riding-unit-gate.js` meldet
Bildschirmwechsel (`app` Ereignis `screen`) an `onScreen`; welche Bildschirme beginnen und beenden,
entscheidet `riding-unit.js`.

### ride-session.js (Erweiterung)

`createRideSession({ mode, store, clock, rng, ridingUnit })`. Neu:
- Sim mit `tuningForSize(selectedHorse.size)` (R12, R13).
- Nach Sofort-Auszeichnungen: `syncMoveIns` → Kommando `{ type: 'newHorses', boxes }` direkt nach
  `{ type: 'badges', ids }` (R26).
- Bei beendetem Ritt: `finishRide(store, clock, result, { horseBox })`, `ridingUnit.courseFinished()`,
  `syncMoveIns` → `finished.params.newHorses` (R26; keine Einblendung).

### stable-flow.js (rein)

```js
enterStable({ entry /* 'menu' | 'toStable' | 'courseBack' */ }, facts) -> FlowState
reduceStable(state, event, facts) -> { state, effects: Effect[] }
facts = { occupied: number[], selectedBox, pending: number[], helpSeen: boolean }
FlowState = {
  view: 'help' | 'moveIn' | 'editor' | 'aisle' | 'close' | 'rideChoice',
  box,                                   // Box, vor der die Kamera steht
  queue: Step[],                         // noch anstehende Schritte des Einstiegs (R8)
  selection: null | 'feed' | 'groom' | 'box' | 'afterRide',
  held: 'hand' | ItemId,                 // R20: immer genau eines gewählt
  run: null | 'dryWalk' | 'wash',        // laufender Ablauf (R22)
  editorMode: 'edit' | 'afterMoveIn',
  helpReturn: null | FlowState,          // Tipps über den ?-Button: danach zurück
}
Event = { type: 'back' } | { type: 'arrow', dir: -1 | 1 } | { type: 'enter' } | { type: 'tapBox', box }
  | { type: 'open', selection } | { type: 'pick', item } | { type: 'openEditor' } | { type: 'openRide' }
  | { type: 'ride', mode: 'free' | 'course' } | { type: 'helpOpen' } | { type: 'helpDone' }
  | { type: 'moveInDone' } | { type: 'editorDone' } | { type: 'runStart', kind } | { type: 'runEnd' }
Effect = { type: 'markHelpSeen' } | { type: 'moveIn', box } | { type: 'select', box }
  | { type: 'leave', to: 'menu' | 'free' | 'course' } | { type: 'cancelRun' }
SELECTION_ITEMS = { feed: ['hay', 'water', 'oats', 'carrot', 'apple'], groom: TOOLS,
  box: ['fork', 'straw'], afterRide: ['dryWalk', 'wash', 'blanket'] }
```

Übergänge (Esc ≡ `back`; Pfeiltasten ≡ `arrow`):

| Ansicht | `back` | `arrow` | `enter` / `tapBox` | sonst |
| --- | --- | --- | --- | --- |
| `help` (automatisch) | – | – | – | `helpDone` → `markHelpSeen`, nächster Schritt der Reihenfolge |
| `help` (?-Button) | – | – | – | `helpDone` → `markHelpSeen`, zurück zu `helpReturn` |
| `moveIn(box)` | – | – | – | `moveInDone` → `editor` (`afterMoveIn`) |
| `editor` (`afterMoveIn`) | wie `editorDone` (Esc = „Weiter", R26) | – | – | `editorDone` → nächster Einzug, sonst Ziel |
| `aisle(box)` | `leave` → Menü | Box ± 1, auch frei; an Box 1/8 wirkungslos | `enter`: `close`, wenn belegt, sonst nichts; `tapBox`: belegt → `close(box)`, frei → `aisle(box)` | `helpOpen`; `open…` wirkungslos |
| `close(box)`, keine Auswahl | → `aisle(box)`; stehen Einzüge an: erst `moveIn` je Box (aufsteigend), danach `aisle` vor der zuletzt bezogenen Box (R8) | nächstes belegtes Pferd in der Richtung; sonst wirkungslos | – | `open` → Auswahl, `held = 'hand'`; `openEditor` → `editor` (`edit`); `openRide` → `select`, `rideChoice`; `helpOpen` |
| `close`, Auswahl offen | Auswahl schließen, `held = 'hand'` | wirkungslos (Pfeile sind ersetzt, R6) | – | `pick` wählt Futter/Werkzeug (`held`); in `afterRide` startet der Bildschirm den Ablauf und meldet `runStart` |
| `close`, `run` läuft | `cancelRun`, Auswahl geschlossen, `held = 'hand'` | wirkungslos | – | `pick` wirkungslos; `runEnd` → Auswahl geschlossen, `held = 'hand'` |
| `editor` (`edit`) | → `close` | – | – | – |
| `rideChoice` | → `close` (kein Einzug) | – | – | `ride` → `leave` (`free` bzw. `course`) |

Einstieg (R8): `queue = [help, falls !helpSeen] + [moveIn(b) für b in pending aufsteigend] + Ziel`;
Ziel ist `aisle(selectedBox)` bei `menu`, sonst `close(selectedBox)`. Nach `moveIn` folgt immer der
Editor im Modus `afterMoveIn`. „Zurück" aus `rideChoice` und der Wechsel zum Nachbarpferd lösen
keinen Einzug aus.

### ride-origin.js

```js
createRideOrigin() -> { leftStable(), onScreen(name), courseSelectBack() -> { screen, params } }
```

`leftStable()` wird beim Verlassen über die Wahl nach „Reiten" gerufen. `courseSelectBack()` liefert
danach `{ screen: 'stable', params: { entry: 'courseBack' } }`, sonst `{ screen: 'menu' }`. Der Merker
wird gelöscht, sobald `onScreen('menu')` oder `onScreen('stable')` gemeldet wird (R28).

## 3D

### Engine: Szenen-Slots (`engine.js`, `scene-slot.js`, `arena-scene.js`)

```js
await engine.useScene(kind /* 'arena' | 'stable' */) -> SceneModule
engine.scene            // aktive Szene oder null
engine.world, engine.horse        // Reitplatz wie bisher (Ride-Screen bleibt unverändert nutzbar)
engine.stable           // Stall-Szene (nach dem ersten useScene('stable'))
engine.on('contextLost' | 'contextRestored' | 'sceneChanged', fn)
SceneModule = { kind, scene, compileRoot, setQuality(preset, opts), applyQualityStage(id, preset),
  syncAnisotropy(preset), restoreAfterContextLoss(), evictGpu(), gpuObjects(), update(dt, camera),
  dispose() }
```

- `useScene` gibt zuerst die GPU-Seite der bisher aktiven Szene frei (`evictGpu`: `dispose()` aller
  Geometrien, Texturen, Materialien, Umgebungs- und Schatten-Ziele; die CPU-Daten bleiben, three.js
  lädt sie beim nächsten Rendern wieder hoch), dann wird die Zielszene aufgebaut bzw. wieder
  hochgeladen und vorkompiliert. Das Promise löst erst danach auf; der aufrufende Bildschirm zeigt
  bis dahin einen Schleier. Freigabe und Wiederaufbau nutzen denselben Weg wie die Wiederherstellung
  nach Kontextverlust.
- Nach einer Freigabe meldet `renderer.info.memory` für die freigegebene Szene keine Geometrien und
  Texturen mehr (Test mit `gpu-tracker`, Smoke über `__zhfTest.gpuMemory()`).
- Die aktuelle Grafikstufe gilt für die aktive Szene; beim Wechsel bekommt die Zielszene die Stufe
  per `setQuality`. Im Stall ruft niemand `governor.frame` auf: keine Messung, kein Umstufen (R9).
- Kontextverlust, Wiederherstellung und die Folgen für die Stufe (SRT-R4) gelten für die jeweils
  aktive Szene. Der Lease des Absturzwächters bleibt Sache des Bildschirms (wie im Ride-Screen).
- `engine.run(fn)` rendert die aktive Szene.

### Stall-Szene (`view3d/stable/`)

Layout (`layout.js`, Meter): Stallgasse entlang +X, 4,0 m breit, 3,6 m hoch; 8 Boxen in einer Reihe
auf der −Z-Seite, je 3,5 × 3,5 m, Box 1 am Eingang (`x = 1,75 + 3,6 · (box − 1)`); Waschplatz
4 × 4 m am Ende der Gasse. Boxfront: untere Holzwand, darüber Gitter, Schiebetür in der Mitte.
Krippe mit Heu an einer Seitenwand, Tränke an der anderen, Einstreu auf dem Boden. Das Pferd steht
parallel zur Front, eine Körperseite zur Gasse, Kopf zur Krippe: Alle 14 Stellen sind von der Tür
aus ohne Drehen erreichbar (R19); die abgewandten Beine und Hufe bekommen vergrößerte
Treffer-Volumen.

```js
createStableScene(renderer, { quality, release, rng }) -> SceneModule & {
  layout,
  setRoster(boxes),                 // StableView.boxes: Pferde anlegen/ändern/entfernen
  setFocus(box, mode /* 'aisle' | 'close' | 'run' */, { viewRect, immediate }),   // Kamera und Stufen
  onSettled(fn),                    // Kamera angekommen
  horse(box) -> StableHorse | null,
  setBoxState(box, state, { animate }),
  anchors(box) -> { sign, door, manger, trough, bedding, mouth, closeTarget },    // Weltkoordinaten
  project(point) -> { x, y, visible },                                            // auf den Bildschirm
  pick(ray, filter) -> Hit | null,
  play(kind /* 'dryWalk' | 'wash' | 'moveIn' | 'saddleUp' */, box, opts) -> { done: Promise, cancel() },
  burst(kind /* 'dust' | 'straw' | 'water' */, point, strength),
}
Hit = { kind: 'box', box } | { kind: 'spot', spot, point } | { kind: 'pet', point }
    | { kind: 'mouth' | 'trough' | 'bedding', point }
StableHorse = { setAppearance({ coat, marking, size }), setTier('full' | 'calm'),
  setLook({ dirt: {[spot]: 0..1}, sweat: 0..1, wet: 0..1 }), setBlanket(on), setTack(t /* 0..1 */),
  setCare({ head: 'manger' | 'trough' | 'camera' | null, eating: boolean, hoof: SpotId | null }),
  emote(kind /* 'content' | 'snort' | 'nudge' | 'whinny' | 'full' | 'chew' | 'drink' */) }
```

Darstellungs-Stufen (`stable-lod.js`, rein: `horseTier({ level, box, focusBox })`):

| | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| Pferd vor der Kamera | `full`, Detail `low`, animiert | `full`, Detail `medium`, animiert | `full`, Detail `high`, animiert |
| übrige Pferde | `calm`: Detail `low`, eine ruhige Pose, eingefroren, kein Zeichen von Bedürfnissen (R15) | wie Niedrig | animiert, Detail `medium`, halbe Bildrate; Fressen nur ohne offenen Hunger (R9) |
| Schatten | keine Echtzeit-Schatten, ein weicher Fleck je Pferd | wie Niedrig | wie Niedrig |
| Dreiecke gesamt (Obergrenze) | 40 000 | 50 000 | 110 000 |
| Draw Calls statisch | ≤ 20 | ≤ 24 | ≤ 30 |

- `calm`-Pferde teilen sich eine Geometrie je Größe (`horse/geometry-cache.js`, Schlüssel
  `(Teil, Detail, Größe)`, mit Zähler) und werden außerhalb des Sichtkegels nicht gezeichnet.
- Statischer Stall: zusammengefasste Geometrie mit Vertex-Farben je Material, `InstancedMesh` für
  Gitter, Türen, Krippen, Tränken, Einstreu, Mist, Heu.
- Speicher (`quality.js`): `estimateStableMB(preset, ctx, { horses })`. Ein Test hält für alle drei
  Stufen und für die Ergebnisse von `fitPresetToBudget` fest:
  `estimateStableMB(stufe) ≤ estimateGpuMemoryMB(reitplatz, stufe)` (R9).
- Kamera (`stable-camera.js`, rein): `aisleShot(layout, box)`, `closeShot(layout, box, size,
  viewRect)` (Abstand so, dass das Pferd in das freie Rechteck der Oberfläche passt, R36),
  `followShot`, `glidePose(from, to, t)`; Fahrtdauer `0,45 + 0,12 · |Δbox|` s (höchstens 1,2 s), bei
  `prefers-reduced-motion` 0,15 s.
- Abläufe (`walk-path.js`, `sequences.js`): reine Zeitleisten `t → { Pferde-Pose, Kamera, Requisiten }`
  für Trockenführen (Gasse hin und zurück), Abspritzen (zum Waschplatz, Wasserstrahl, zurück),
  Einzug (vom Eingang in die Box) und Satteln. Dauer aus `TUNING.stable.aftercareDurationS`;
  `cancel()` stellt das Pferd sofort in seine Box (R22).

### Pferd (`view3d/horse/`)

```js
createHorse({ coat, marking, size = 'horse', quality, rider, tack, tier = 'full', geometryCache, … })
horse.setAppearance({ coat, marking, size })   // Größe wechselt die Geometrie (nicht mitten im Bild)
horse.setTier(tier)  horse.setLook(look)  horse.setBlanket(on)  horse.setTack(t)
horse.setCare(care)  horse.emote(kind)  horse.bones  horse.boundingSphere
```

- Größe als Profil an der Quelle (`profile.js`: Ruhepose und Geometrie-Tabellen je Größe), nicht als
  Skalierung des Objekts (Reiter, IK-Reichweiten und absolute Maße würden sonst nicht stimmen).
  Pony: Widerrist 1,40 m, Brusttiefe/Widerrist 0,50–0,55, Körperlänge 1,0–1,1 × Widerrist, dichtere
  und längere Mähne, längerer Schweif (R12); geprüft über `anatomy-metrics.js` (SRT-017).
- Pflege-Optik im bestehenden Fell-Shader ohne UVs: Schmutz als Uniform-Feld von Flecken im
  Ruheraum, jeder Fleck gehört zu einer Stelle (`setLook().dirt`), dazu Schweiß und „nass". Die
  Pflege-Optik ist eine eigene Programm-Variante (`#define`), das Reitpferd behält sein bisheriges
  Programm und sieht immer gepflegt aus (R15).
- Treffer (`pick-math.js`, `hit-volumes.js`): analytische Strahl-Tests gegen Kapseln/Quader, die an
  Knochen hängen; kein `THREE.Raycaster` gegen die Skinned-Mesh.

## Oberfläche (`ui/screens/stable/`)

- `app.register('stable', factory)`; `app.go('stable', { entry })`. Der Bildschirm liefert
  `{ el, music: false, ambience: 'stable', rerenderOnLang: false, destroy }` und zeichnet Texte bei
  Sprachwechsel selbst neu. Ablauf beim Öffnen: Schleier → `engine.useScene('stable')` →
  `enterStable` → Darstellung.
- Aufbau: Bühne (`.stable-stage`, durchsichtig, nimmt Zeiger-Ereignisse für die 3D-Szene) und HUD.
  HUD der Gasse: „Zurück", „?", zwei Pfeile, Box-Schilder (DOM, an 3D-Ankern ausgerichtet). HUD der
  Nahansicht: „Zurück", Name, Bedürfnis-Symbole, „?", zwei Pfeile, sieben Buttons. Eine offene
  Auswahl **ersetzt** die sieben Buttons und die Pfeile durch ihre Buttons plus „Zurück" (R6).
- `stable-layout.js` (rein) berechnet aus der Fenstergröße Reihen/Spalten der Buttons und das freie
  Rechteck für das Pferd; die Kamera richtet sich danach (`closeShot`). Smoke prüft bei 568 × 320,
  dass kein Button verdeckt ist und kein Button eine Körperstelle, das Maul, die Tränke oder die
  Box überdeckt (R36; Bildschirm-Koordinaten über `__zhfTest.stable()`).
- Symbole: Inline-SVG (`stable-icons.js`) plus kurze Beschriftung aus i18n; keine Dateien.
- Zeiger: `input/pointer-surface.js` (Pointer Events mit Capture, `touch-action: none` auf der
  Bühne), `input/stroke-gesture.js` (rein: ein Strich = zusammenhängender Weg von mindestens
  `strokeMinTravel` × kürzere Bildschirmseite auf derselben Stelle). Das gewählte Werkzeug/Futter
  folgt dem Zeiger als DOM-Symbol (`drag-ghost.js`); beim Antippen führt das Spiel die Bewegung an
  der Stelle selbst aus (R23).
- `reactions.js` (rein): `ReactionId → { emote, sfx, burst, bubbleKey }`; vollständig für alle
  `REACTIONS` (Test). Texte neutral-freundlich (R15).
- Tastatur: eigener `keydown`-Handler des Bildschirms (nur solange `app.current === 'stable'`,
  nicht in Eingabefeldern): Pfeil links/rechts, Enter, Esc.
- 3D-Verlust: `ui/graphics-lost-overlay.js` (Hinweis; nach `createRestoreWatchdog` „Bitte lade die
  Seite neu" mit Button), Zustand des Automaten bleibt im Speicher (R10). Lease des Absturzwächters
  und fps-Anzeige wie im Ride-Screen (R9, R10).
- Ankündigungen: `announce-toast.js` (aus `badge-toast.js` verallgemeinert) für „neues Pferd";
  Ergebnisanzeige zeigt neue Pferde als Zeile; Menü-Eintrag `stable` trägt ein Zeichen, solange
  `pendingMoveIns` nicht leer ist (R26).
- Tipps: `screens/help/help-panel.js` (aus `controls-help.js` herausgelöst) zeigt den Abschnitt
  `ride` oder `stable`; im Stall als Ansicht `help`, im Menü mit Umschalter (R37).
- Testhaken: `__zhfTest.stable()` → `{ view, box, selection, held, run, settled, lost, level,
  horses, spots, anchors, buttons }`; `__zhfTest.gpuMemory()`; Harness
  `?testhooks&harness=stable&level=…` mit fester Tour für Sicht-QA und Geräte-Messung.

## Klang (`audio/`)

- Neue Effekte: `chew`, `brush`, `dirtFall`, `water`, `snort`, `whinny`, `straw` (in `SFX_NAMES`,
  `sfx.js`, `audio.sfx.*`); folgen dem Effekte-Regler (R34).
- `audio.setAmbience('stable' | null)`: leise, synthetisierte Stall-Atmosphäre als geplante
  Einzelklänge auf dem Effekte-Bus (folgt Regler, Stummschaltung, Pause, Hintergrund);
  `getState().ambience`. `music-gate.js` setzt sie aus dem Bildschirm-Deskriptor (`ambience`) (R35).

## i18n

Neuer Bereich `i18n/stable.js` (DE + EN, in `STRING_AREAS`): `menu.stable`, `menu.stableNew`,
`stable.prevBox`, `stable.nextBox`, `stable.prevHorse`, `stable.nextHorse`, `stable.boxLabel`,
`stable.free.{course,badges,cared}`, `stable.action.{feed,groom,pet,box,afterRide,looks,ride}`,
`stable.item.*` (Futter, Werkzeuge, Mistgabel, Stroh, Trockenführen, Abspritzen, Decke auf/ab),
`stable.need.{hunger,thirst,grooming,sweaty}`, `stable.bubble.<reactionId>`, `stable.moveIn`,
`stable.announce`, `stable.ride.{title,free,course}`, `stable.loading`, `editor.continue`,
`horse.default.box2`…`box8`, `size.{horse,pony}`, `coat.{dun,palomino}`, `results.toStable`,
`results.newHorse`, `pause.toStable`, `help.section.{ride,stable}`, `help.stable.*`,
`reset.question` (ergänzt). `menu.horse` und `myHorse.*` entfallen mit „Mein Pferd".

## Tests

- **Domain/Application (Vitest, TDD):** Pflege-Tabellen (jede Aktion mit und ohne offenes
  Bedürfnis), Extras-Grenze, Teilfortschritt, „versorgt" genau beim Übergang, Box-Zustände,
  Einzugs-Bedingungen („mindestens", Reihenfolge), Bereinigung, Migration v1→v2 (mit/ohne Namen,
  mit Fortschritt, defekte Daten), Zustandsautomat (ganze Übergangstabelle, jede Einstiegsart,
  Einzug während des Besuchs, Esc = „Weiter"), Reiteinheit (45 s reine Reitzeit über mehrere Ritte,
  Vorstart/Pause zählen nicht, höchstens einmal), Zurücksetzen. Eigenschafts-Test: Beliebige Folgen
  von Pflege-Aktionen erzeugen nie ein Bedürfnis (R14).
- **Adapter (reine Helfer):** Layout, Kamera (Pony und Pferd passen bei 568 × 320 ins freie
  Rechteck), Wege, Treffer-Mathematik, Strich-Erkennung, Reaktions-Tabelle, Stufen-Regel,
  Budget (`stable-budget.test.js`: Dreiecke/Draw Calls je Stufe, Speicher ≤ Reitplatz, Freigabe
  hinterlässt keine GPU-Objekte), Pony-Maße, Klang mit falschem AudioContext.
- **Smoke (`tests/smoke/stable.spec.js`):** Einstieg, Gasse, Nahansicht, Pflege per Antippen,
  Rückwege, Reiten/Zum Stall, Einzug, Tipps, Kontextverlust, Szenenwechsel ohne GPU-Reste,
  Atmosphäre an / Musik aus, 568 × 320.
- **Sicht-QA:** Harness-Tour je Stufe, Screenshots, Prüfung durch einen frischen Opus-QA-Agenten
  (Proportionen Pony, Schmutz erkennbar, nichts ragt durch Gitter/Türen, alle Stellen erreichbar).
- **Bildrate (R9):** Im Container gibt es nur Software-Rendering; ≥ 50 fps auf dem Tablet wird über
  die Harness-Seite am Gerät gemessen. Bis dahin sichern Budgets und Speicher-Tests die Regel ab.

## Umsetzungswellen und Datei-Ownership

| Welle | Tickets | Inhalt | Auslieferung |
| --- | --- | --- | --- |
| 0 | STA-001 | Verträge: Konstanten, Spielwerte, Fellfarben | PR „Grundlagen" (unsichtbar bis auf zwei neue Fellfarben in „Mein Pferd") |
| 1 | STA-002, 003, 004, 005, 006 | Fachlogik, Navigation, Engine-Slots, Pferde-Stufen, Klang | PR „Grundlagen" |
| 2 | STA-007, 008, 009, 010, 011, 012, 013, 014, 015 | Spielstand v2, Reiteinheit, Pony-Körperbau, Pflege-Optik, Pflege-Bewegung, Stall-Szene, Stall-Pferde/Kamera/Abläufe, Zeigen & Wischen, Pony beim Reiten | PR „Grundlagen" |
| 3 | STA-016, 017 | Stall-Bildschirm (ersetzt „Mein Pferd"), „Aussehen/Name" | PR „Stall" |
| 4 | STA-018, 019, 020, 021, 022, 023 | Füttern/Streicheln, Putzen, Box/Nach dem Ritt, Reiten, neue Pferde, Tipps | PR „Stall" |
| 5 | STA-024 | Abschluss: Leistung, Gesamt-Smoke, Sicht-QA, Doku | PR „Stall" |

- Die Wellen 0–2 ändern nichts Sichtbares außer den zwei neuen Fellfarben; sie werden gemeinsam
  nach `main` gebracht. Der Stall wird erst mit dem zweiten PR sichtbar (dann vollständig).
- Heikle Dateien haben zu jeder Zeit genau einen Besitzer: `engine.js` (STA-004), `horse/index.js`
  (STA-005 legt alle Haken an; STA-009–011 füllen je ihr eigenes Modul), `ride-session.js`
  (STA-008, danach STA-015), `ride-screen.js` (STA-007 nur Lesezugriff auf das gewählte Pferd,
  danach STA-015, danach STA-021), `stable-screen.js` (STA-016; spätere Tickets ergänzen eigene
  Module und je eine Registrierzeile), `main.js` (nie parallel).

## Entscheidungen

| Entscheidung | Grund | Verworfen |
| --- | --- | --- |
| Ein Bildschirm mit reinem Zustandsautomaten | Kamera/Atmosphäre laufen durch; Navigation voll testbar | je Ansicht ein eigener App-Bildschirm (Neuaufbau, Esc-Sonderfälle) |
| Pferde-ID = Box-Nummer | Boxen fest, keine IDs zu erzeugen | UUIDs (bräuchten Zufall/Zeit, kein Nutzen) |
| Migration auf Speicher-Ebene, `SAVE_VERSION 2` | Startpferd kommt aus einem anderen Bereich; Bereiniger sehen nur ihren Bereich | Übernahme erst beim ersten Stall-Besuch (zwei Schreiber, Randfälle) |
| Anstehende Einzüge abgeleitet aus `metBoxes` | eine Quelle, kein Auseinanderlaufen | eigene Liste `pending` |
| Putz-Fortschritt als Striche je Werkzeug und Stelle | genau R19/R23, speichert Teilfortschritt (R32) | stufenlose Schmutzmenge |
| Pflege liefert `reaction` | eine Quelle für Animation, Klang, Text; UI ohne Regeln | UI leitet Reaktion aus Zustandsvergleich ab |
| Szenen-Slots mit GPU-Freigabe, CPU-Daten bleiben | R9 „nie gleichzeitig", schneller Rückweg, gleicher Weg wie Kontext-Wiederherstellung | Stall versteckt in der Reitplatz-Szene; vollständiger Neuaufbau bei jedem Wechsel |
| Ein Renderer, eine Kamera | Kantenglättung steht bei Kontext-Erzeugung fest; zweiter Kontext verdoppelt Speicher | zweiter Renderer/Canvas |
| Keine Echtzeit-Schatten im Stall | Speicher sicher ≤ Reitplatz (R9); Innenlicht ist ohnehin weich | Schatten-Karten je Box |
| Pony als Profil an der Quelle | Reiter, IK, absolute Maße bleiben richtig | `object.scale` |
| Schmutz als Uniform-Flecken im Fell-Shader | keine UVs nötig, kein Neu-Kompilieren, Skinning-fest | Schmutz-Textur je Pferd; Decals |
| Analytische Treffer gegen Knochen-Volumen | deterministisch, in Node testbar, schnell | `THREE.Raycaster` gegen Skinned-Mesh; Farb-Picking |
| Box-Schilder und Symbole als DOM | scharfe Schrift, Sprachen, Bedienhilfen | Text-Texturen in 3D |
| Werkzeug folgt dem Zeiger als DOM-Symbol | keine Werkzeug-Modelle, gleich für Ziehen und Antippen | 3D-Werkzeuge an der Oberfläche |
| Atmosphäre auf dem Effekte-Bus | folgt Regler/Stumm/Pause von selbst (R35) | Variante der Menü-Musik |
| Auslieferung in zwei PRs, Grundlagen zuerst | heikle Umbauten (Engine, Spielstand) werden früh und getrennt geprüft; kein halber Stall sichtbar | ein einziger großer PR; sichtbare Zwischenstände |

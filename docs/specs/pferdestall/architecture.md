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
4. **Prozedural zuerst, freie Assets nur mit Register** (geändert am 2026-12-06, Entscheidung
   des Product Owners; vorher „Keine Asset-Dateien"): Pferde, Schmutz, Decke, Symbole und Klänge
   entstehen weiter zur Laufzeit (Geometrie, Shader, Inline-SVG, WebAudio). Für Modelle und
   Texturen der Stall-Szene dürfen freie Assets aus dem Internet genutzt werden, aber nur nach den
   Regeln im Abschnitt „Freie Assets" (Lizenz, Register, Pipeline, Budgets, Ersatz bei Fehlern).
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
| Extras | `extrasGiven` (Zähler), `EXTRAS = ['oats','carrot','apple']` (ab STA-032b `['treat','carrot','apple']`, „Leckerli“) |
| Decke | `blanket: boolean` |
| Versorgt-Zähler | `caredCount` |
| Einzugs-Bedingung erfüllt / Einzug steht an | `metBoxes` / `pendingMoveIns()` |
| Einzug | `moveIn` |
| Reiteinheit, reine Reitzeit | `ridingUnit`, `ridingTimeS` |
| Auswahl (Füttern, Putzen, Box, Nach dem Ritt) | `selection: 'feed' \| 'groom' \| 'box' \| 'afterRide'` |
| Hand / Werkzeug / Futter gewählt | `held: 'hand' \| ItemId` |
| Trockenführen, Abspritzen | `dryWalk`, `wash` (Ablauf: `run`) |
| Körperstelle | `spot` |
| Reiterin zu Fuß, Führen (R38) | `leader`, `lead` (ab STA-028) |
| Halfter, Führstrick | `halter`, `leadRope` (ab STA-028) |
| Hof mit Führweg, Tor des Reitplatzes | `yard`, `YARD`, `stable-outdoor`, `gate` (ab STA-028) |
| Fertigmachen, Führen zum Reitplatz (R39) | Ansichten `tackUp`, `leadOut`; Ablauf `rideLead` (ab STA-030) |
| Futterplatz, Kraftfutter, Wirkung (R46–R48) | `feedStand`, `concentrate` (`'oats' \| 'muesli' \| 'pellets'`), `HorseRecord.boost`, Ablauf `feedWalk`, Ansicht `feedChoice`, `progress.courses[id].boosted` (ab STA-032a/b) |
| Koppel, Paddock-Tür, Ort, Koppel-Ansicht, Stall-Zeit (R42–R45) | `pasture`, `PASTURE`, `pastureDoor`, `HorseRecord.place: 'box' \| 'pasture'`, Ansicht `pasture`, Abläufe `turnOut`/`bringIn`, `stableTimeS` (Szene ab STA-033a, Ort und Abläufe ab STA-033b) |
| Verhalten auf der Koppel (R45) | `activity: 'graze' \| 'walk' \| 'look' \| 'drink' \| 'doze' \| 'roll' \| 'groom' \| 'play'` (ab STA-033a/033c) |

## Schichten und neue Module

Die Schichtregeln aus CLAUDE.md gelten unverändert. Neue bzw. geänderte Dateien:

### domain (rein, kein three.js/DOM/Storage, Zeit/Zufall nur injiziert)

| Datei | Inhalt |
| --- | --- |
| `domain/horse/appearance.js` (ändern) | `COATS` + `'dun'`, `'palomino'`; `SIZES = ['horse','pony']`; `DEFAULT_APPEARANCE` + `size: 'horse'` |
| `domain/stable/boxes.js` | `BOX_COUNT = 8`, `BOXES`: je Box Einzugs-Bedingung und Vorgaben (R2, R25, R27); `neighbourBox` (R4, R6) |
| `domain/stable/grooming.js` | `TOOLS`, `SPOTS`, `TOOL_SPOTS`, `BODY_TOOLS` (R19, R22), Fortschritts-Funktionen (R19) |
| `domain/stable/horse-record.js` | `createStartHorse`, `createMoveInHorse`, `sanitizeHorse`, `openNeeds`, `hasOpenNeeds` |
| `domain/stable/care.js` | Pflege-Zustandsautomat je Pferd (R14, R16–R23), `REACTIONS` |
| `domain/stable/unlocks.js` | `metBoxes(facts)` – welche Boxen ihre Bedingung erfüllen (R25) |
| `domain/stable/roster.js` | Bestand: anstehende Einzüge, Einzug, Zurücksetzen (R8, R33) |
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
| `view3d/resilience.js`, `view3d/world.js` (nur ergänzen, STA-004) | `detachFromLostContext`; `world.gpuObjects()` nennt auch die Material-Paare samt Texturen |
| `view3d/stable/` | `layout.js` (rein), `stable-scene.js`, `bedding.js`, `props.js`, `particles.js`, `stable-horses.js`, `stable-lod.js` (rein), `stable-camera.js` (rein), `walk-path.js` (rein), `sequences.js`, `pick-math.js` (rein), `hit-volumes.js`, `stable-budget.js` (rein, STA-012), `stable-budget.test.js`; ab STA-025a `stable-asset-plan.js` (rein), ab STA-025b `decor-plan.js` (rein), `decor.js`, `baked-light.js` (rein) |
| `view3d/assets/` (ab STA-025a) | `asset-loader.js` (`assetUrl` rein, einzige URL-Bildung; `loadAssets` rein mit eingespritztem `load`, Zeitlimit, nie ablehnend; `loadTexture` mit `TextureLoader`; `loadStableTier(level)`); ab STA-026 der Modell-Pfad (`GLTFLoader` + `MeshoptDecoder` per dynamischem `import()`, `toStableGeometry`) |
| `view3d/horse/` | `geometry-cache.js` (rein), `calm-geometry.js`, `render-metrics.js` (rein), `profile.js` (Größenprofil), `material.js`/`coats.js` (Schmutz, Schweiß, nass, Falbe, Palomino), `care-look.js` (rein), `blanket.js`, `blanket-check.js` und `noise-reference.js` (nur für Tests; JS-Referenz des Shader-Rauschens), `care-motion.js` (rein; spielt nur die übergebenen Haltungen), `care-solve.js` (Löser, memoisiert), `care-rig.js` (Vorwärtsrechnung, Ziele), `care-neck.js` (Halsaufteilung, einzige Quelle); nur für Tests und Prüf-Skripte: `care-check.js` (Mess-Hilfen, wie `blanket-check.js`) |
| `view3d/quality.js` (ändern) | `estimateStableMB` |
| `ui/screens/stable/` | `register.js`, `stable-screen.js`, `stable-hud.js`, `care-runner.js`, `selections.js` (Rahmen), `selections/feed.js`, `selections/groom.js`, `selections/box.js`, `selections/after-ride.js`, `appearance-editor.js`, `ride-choice.js`, `move-in.js`, `stable-help.js`, `stable-places.js` (rein; Owner STA-016a: welche feste Datei in welchen Platz des HUD kommt), `box-signs.js`, `reactions.js` (rein), `stable-layout.js` (rein), `stable-pointer.js` (rein, ab der Umplanung 2026-12-06), `stable-icons.js`, `drag-ghost.js` |
| `ui/` | `graphics-lost-overlay.js` (nur Stall; der Ritt-Bildschirm behält seinen bisherigen Hinweis), `announce-toast.js` (verallgemeinerter Auszeichnungs-Toast), `screens/help/help-panel.js`, `i18n/stable.js`, `styles/stable.css`, `menu.js` (Zeichen am Eintrag), `music-gate.js` (auch Atmosphäre), `riding-unit-gate.js` |
| `input/` | `pointer-surface.js`, `stroke-gesture.js` (rein) |
| `audio/` | `sfx.js` (+ Stall-Geräusche), `ambience.js` |
| `platform/` | `test-hooks.js` (`stable()`, `stableEnter()`, `stableTestSelection()`, `gpuMemory()`, `useScene()`, `scene()`, `ridingUnit()`), `render-harness.js` |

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
- Bereinigung (`sanitize`): Schlüssel von `horses` außerhalb `'1'`–`'8'` bleiben unverändert
  stehen (SRT-R47), zählen aber nicht als Pferd (STA-007); Box 1 wird aus den Vorgaben neu
  erzeugt, falls sie fehlt oder unlesbar ist; jedes Feld einzeln mit Rückfall auf die Vorgabe;
  `grooming` nur mit bekannten Werkzeugen/Stellen, Striche auf `0..strokesPerSpot` begrenzt, ein
  vollständiger Fortschritt wird zu `null`; `selectedBox` ohne Pferd → 1; `metBoxes` nur 2–8,
  sortiert, eindeutig, und enthält jede belegte Box ≥ 2; unbekannte Felder bleiben erhalten.
- Gespeichert wird sofort bei jeder Änderung über `store.update('stable', …)` (R32).

### Migration v1 → v2

- `save-schema.js`: `registerMigration({ toVersion, migrate(raw) -> raw })`, `migrateSave(raw)`
  wendet alle Migrationen mit `toVersion > (raw.version ?? 1)` in Reihenfolge an und setzt
  `version`. Migrationen sind rein und idempotent und sehen den **ganzen** rohen Spielstand.
- `storage/local-store.js` ruft `migrateSave` nach jedem Lesen des gespeicherten Spielstands auf
  (beim Start vor der Bereinigung der Bereiche und in `updateThrough` auf den gelesenen Stand), damit
  kein Schreibweg einen Spielstand der Version 1 ohne Übernahme als Version 2 speichert (STA-007).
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
// Nachbar einer Box: in der Gasse Box ± 1 (auch frei), in der Nahansicht das nächste belegte Pferd.
// Liegt bei den Daten (STA-001), damit Fachlogik (STA-002) und Navigation (STA-003) parallel starten.
neighbourBox(occupied /* number[] */, box, dir /* -1|1 */, { occupiedOnly }) -> number | null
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
feed(horse, food /* 'hay'|'treat'|'carrot'|'apple' */, tuning)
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
| Strich | `dirtFalls`, bei fertiger Stelle `spotDone`, bei fertigem Werkzeug `toolDone` | `alreadyClean` (Sauberkeit nicht offen oder Stelle schon fertig); ab STA-031 `alreadyClean` nur bei nicht offener Sauberkeit, sonst `spotClean` (Stelle fertig, Werkzeug hat noch offene Stellen) bzw. `toolClean` (Werkzeug fertig, Sauberkeit offen; Regel 41) |
| Streicheln | `enjoysPet` | – |
| Ausmisten | `mucked` (schmutzig) | `boxTidy` (sauber) bzw. `needsBedding` (schon ausgemistet: freundlicher Hinweis auf frisches Stroh, R21) |
| Einstreuen | `bedded` | `boxTidy` (sauber) bzw. `needsMucking` (schmutzig; Button ist dann ausgegraut) |
| Trockenführen / Abspritzen | `walkStart` / `washStart` | dieselbe Reaktion |
| Decke | `blanketOn` / `blanketOff` | – |

`satisfied` nennt das Bedürfnis, das durch die Aktion erfüllt wurde, oder `null`. Ein Strich mit
`curry` oder `body` und der Start von `wash` nehmen die Decke ab, auch ohne offenes Bedürfnis
(R16, R22). Ein Werkzeug an einer Stelle, die nicht zu ihm gehört, ändert nichts und liefert keine
Reaktion (`null`); die Oberfläche bietet solche Stellen gar nicht an.

Spielwerte (`TUNING.stable`): `minRidingTimeS: 45`, `extrasLimit: 3`, `strokesPerSpot: 3`,
`aftercareDurationS: 15` (bis STA-013b 12; Wege aus der Box und zurück brauchen die Obergrenze aus R22, Mini-Spec STA-013b; ab STA-029 nur noch für das Abspritzen), `dryWalkDurationS: 25` (ab STA-029, Richtwert; Fenster 15–30, R22), `rideLeadDurationS: 20` (Fenster 15–25, R39), `leadStartDelayS: 1`, `leadSkipLockS: 1` (ab STA-030, R39; Mini-Spec STA-028 bis STA-030), `strokeMinTravel: 0.08` (Anteil der kürzeren Bildschirmseite je Strich),
`autoStrokeS: 0.45` (Dauer eines vom Spiel ausgeführten Strichs). Richtwert-Prüfung R19: 17 Paare
× 3 Striche = 51 Striche (Ziehen ≤ 2 min); Antippen 17 × 3 × 0,45 s ≈ 23 s plus Bedienung
(≤ 1 min). `TUNING.sizes = { horse: {…}, pony: {…} }` enthält nur die längenabhängigen Werte
(`horse.radius`, `horse.rearLength`, daraus folgend Stopp- und Rückwärts-Abstände);
`tuningForSize('horse')` liefert exakt die bisherigen Werte.

Festlegungen zu den Konstanten und Spielwerten (STA-001):

- `neighbourBox`: Der vierte Parameter ist optional; ohne ihn gilt `occupiedOnly: false` (Regel der
  Gasse). `occupied` darf unsortiert sein und wird nicht verändert; Werte außerhalb 1–8 zählen
  nicht. Die Startbox muss nicht belegt sein und ist nie das Ergebnis. Ist `box` keine ganze Zahl
  von 1 bis 8 oder `dir` weder −1 noch 1, ist das Ergebnis `null`.
- `BOXES`, `TOOLS`, `SPOTS`, `TOOL_SPOTS`, `BODY_TOOLS` und `SIZES` sind eingefroren (auch die
  verschachtelten Objekte und Listen). Wer daraus einen Zustand baut, kopiert die Werte.
- Die Vorgaben von Box 1 (Größe, Fellfarbe, Abzeichen) kommen aus `DEFAULT_APPEARANCE`
  (`domain/horse/appearance.js`), damit das Vorgabe-Aussehen nur an einer Stelle steht.
- `TUNING.sizes[size]` hat genau die Schlüssel `radius` und `rearLength`; sie ersetzen
  `TUNING.horse.radius` bzw. `TUNING.horse.rearLength`. Pferd: 0,8 und 1,5 (die bisherigen Werte).
  Pony vorläufig: 0,68 und 1,27 (Werte des Pferdes × 1,40 / 1,65, auf 0,01 m gerundet); STA-015
  hat sie endgültig festgelegt (0,90 und 1,29, siehe „Festlegungen zum Pony beim Reiten
  (STA-015)“). `size-tuning.js` (STA-015) liest `TUNING.sizes`.

Festlegungen zur Fachlogik (STA-002; Einzelheiten in `STA-002-stall-fachlogik.md`):

- Signaturen in `horse-record.js`: `createStartHorse({ name, coat, marking } = {})` (Größe immer
  `'horse'`, R3; jedes ungültige Feld fällt auf die Vorgabe von Box 1), `createMoveInHorse(box)
  -> HorseRecord | null` (`null` außerhalb 1–8), `sanitizeHorse(raw, box, tuning) -> HorseRecord`,
  `openNeeds(horse) -> NeedId[]`, `hasOpenNeeds(horse) -> boolean`.
- Zusätzliche Exporte: `horse-record.js`: `NEEDS = ['hunger', 'thirst', 'grooming', 'sweaty']`
  (Reihenfolge von `openNeeds` und `HorseView.open`) und `freshGrooming()`; `care.js`:
  `EXTRAS` und `isCared(result) -> boolean`. `REACTIONS` ist eine eingefrorene Liste der 18 (ab STA-031: 20, mit `spotClean` und `toolClean`)
  Kennungen der Tabelle „Reaktionen".
- `tuning` ist in `domain/stable` der Block `TUNING.stable` (gelesen werden `extrasLimit` und
  `strokesPerSpot`); der Parameter hat `TUNING.stable` als Vorgabewert, `strokesPerSpot` der vier
  Putz-Funktionen entsprechend `TUNING.stable.strokesPerSpot`.
- „Versorgt" (`CareOutcome.cared`) hat eine Definition: `isCared(result)` ⇔ `satisfied !== null`
  und das Pferd hat danach kein offenes Bedürfnis.
- Offene Sauberkeit hat immer die volle Form: jedes Werkzeug mit jeder seiner Stellen, Striche als
  ganze Zahl `0..strokesPerSpot` (`freshGrooming()`: 17 × 0). Die Bereinigung ergänzt fehlende
  Paare mit 0. Die Putz-Funktionen lesen tolerant (fehlender Eintrag = 0, mehr Striche = fertig);
  für ein Paar außerhalb von `TOOL_SPOTS` sind `spotDone` und `toolDone` immer `false`.
- Keine Funktion verändert ihre Eingabe. Ändert eine Pflege-Aktion nichts, ist `result.horse`
  dasselbe Objekt wie die Eingabe (ebenso `moveIn` → dasselbe `stable`). Unbekannte Felder von
  Pferd, `needs` und Bereich bleiben erhalten (SRT-R47).
- Unzulässige Eingaben (unbekanntes Futter, unbekannter Ablauf, `on` kein Boolean, unbekanntes
  Werkzeug, Stelle außerhalb von `TOOL_SPOTS[tool]`) ändern nichts und liefern `reaction: null`.
- `sanitizeHorse` begrenzt `extrasGiven` auf `0..extrasLimit` (endliche Zahl abgerundet, sonst 0)
  und liefert für ein unlesbares Pferd die Vorgaben seiner Box.
- `metBoxes(facts)`: `finishedCourses` enthält Parcours-Nummern als Zahlen; fehlende oder ungültige
  Fakten zählen als 0 bzw. leer; Ergebnis aufsteigend.
- `moveIn(stable, box)` wirkt nur für einen anstehenden Einzug (`box` in `pendingMoveIns(stable)`);
  sonst bleibt alles, wie es ist. `resetStable` behält vom Startpferd Name, Größe, Fellfarbe,
  Abzeichen sowie `nameAnswered` und unbekannte Felder des Bereichs.

## Anwendungs-Dienste

### stable-service.js (Funktionen mit `store` als erstem Parameter, wie die übrigen Dienste)

```js
stableView(store) -> { selectedBox, caredCount, pending: number[], nameAnswered,
  boxes: [{ box, condition, horse: HorseView | null }] }          // immer 8 Einträge
horseView(store, box) -> HorseView | null
HorseView = { box, name /* string|null */, nameKey, size, coat, marking,
  open: NeedId[] /* 'hunger'|'thirst'|'grooming'|'sweaty' */, grooming, toolsDone: {[tool]: boolean},
  openSpots: {[tool]: SpotId[]} /* offene Stellen je Werkzeug, 2026-12-10 */,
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
setNameAnswered(store) -> void                                    // SRT-R43 (STA-007)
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

Festlegungen zum Spielstand (STA-007; Einzelheiten in `STA-007-spielstand-mehrere-pferde.md`):

- Additiv: `stableView(store)` liefert zusätzlich `nameAnswered: boolean`; neu ist
  `setNameAnswered(store) -> void` (Namensfrage beantwortet/übersprungen, SRT-R43). Damit bleibt
  `stable-service.js` einziger Schreiber; `horse-service.js` ruft nur diese Funktionen auf.
- Box ohne Pferd: `selectHorse`, `applyRideNeeds`, `takeOffBlanket` ändern nichts,
  `renameHorse` liefert `false`, `setHorseAppearance` liefert `null`, `careFor` liefert
  `{ reaction: null, satisfied: null, cared: false, blanketRemoved: false, newHorses: [] }`.
  `moveIn` liefert die `HorseView` der Box nach dem Aufruf (`null`, wenn die Box frei bleibt).
- Geschrieben wird nur, wenn sich der Bereich ändert. `blanketRemoved` ⇔ vorher Decke, nachher
  keine. `newHorses` enthält nur Boxen, deren Bedingung erst durch den gestiegenen `caredCount`
  erfüllt ist; andere dabei vermerkte Bedingungen bleiben still (wie beim App-Start).
- Fakten für `syncMoveIns`: `finishedCourses` = Parcours 1–5 mit Eintrag in `progress.courses`,
  `badgeCount` = Zahl der bekannten Auszeichnungen in `progress.badges`.
- `registerMigration` verlangt eine ganze Zahl `toVersion >= 2`, je Version höchstens eine
  Migration. `migrateSave` ist rein; `raw.version` gilt nur als ganze Zahl ≥ 1 (sonst 1), das
  Ergebnis trägt `version = max(raw.version, SAVE_VERSION)`.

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
`minRidingTimeS` erreicht (R14). Die Ritt-Sitzung ruft `addRidingTime(dt)` in jedem `step(dt)`
auf, in dem geritten werden kann: im Vorstart nach „Los", im Parcours-Ritt und im freien Modus
(Begriff „reine Reitzeit" des Konzepts). Vorstart-Karte, Pause, Ergebnisanzeige, Parcours-Auswahl
und Hintergrund zählen von selbst nicht, weil `step` dann nicht läuft. `ui/riding-unit-gate.js` meldet
Bildschirmwechsel (`app` Ereignis `screen`) an `onScreen`; welche Bildschirme beginnen und beenden,
entscheidet `riding-unit.js`.

### ride-session.js (Erweiterung)

`createRideSession({ mode, store, clock, rng, ridingUnit })`. Neu:
- Sim mit `tuningForSize(selectedHorse.size)` (R12, R13).
- Nach Sofort-Auszeichnungen: `syncMoveIns` → Kommando `{ type: 'newHorses', boxes }` direkt nach
  `{ type: 'badges', ids }` (R26).
- Bei beendetem Ritt: `finishRide(store, clock, result, { horseBox })`, `ridingUnit.courseFinished()`,
  `syncMoveIns` → `finished.params.newHorses` (R26; keine Einblendung).

Festlegungen zur Reiteinheit (STA-008; Einzelheiten in `STA-008-reiteinheit.md`), alle additiv:

- `riding-unit.js`: `onScreen('ride')` beginnt nur, wenn keine Reiteinheit läuft (`box` =
  `selectedBox`, reine Reitzeit 0, Decke ab); `'menu'` und `'stable'` beenden sie (`box: null`,
  Zeit 0); jeder andere Name (auch `null`) ändert nichts. `addRidingTime(dt)` und
  `courseFinished()` wirken nur in einer laufenden Reiteinheit; `dt` zählt nur als endliche Zahl
  `> 0`. Zusätzlicher Getter `ridingTimeS` (summiert, solange die Reiteinheit läuft). Bedürfnisse
  über `stable-service.applyRideNeeds(store, box)`, Decke über `takeOffBlanket(store, box)`.
- `ride-session.js`: `ridingUnit` ist optional (ohne ihn, z. B. im Autopiloten, entstehen keine
  Bedürfnisse); `addRidingTime(dt)` steht am Anfang jedes `step`, der nicht nach dem Rittende
  kommt. Das Pferd des Ritts ist `selectedHorse(store).box` beim Erzeugen der Sitzung;
  `finished.params` enthält zusätzlich `horseBox`.
- `domain/progress/progress.js`: `applyFinishedRide(progress, result, { horseBox } = {})` schreibt
  bei neuer Bestleistung `horseBox` (ganze Zahl 1–8, sonst 1); ohne neue Bestleistung bleibt das
  gemerkte Pferd. Neu `bestHorseBox(entry) -> 1..8` (fehlt/ungültig = 1). `sanitizeProgress`
  bleibt unverändert.
- `result-summary.js`: zusätzlich `horse: { box, name, nameKey }` (Box aus `horseBox`, sonst das
  gewählte Pferd) und `newHorses: number[]`. `course-catalog.js`: je Parcours zusätzlich
  `bestHorse: { box, name, nameKey } | null` (Box nach `bestHorseBox`; freie Box → Box 1).
- `ui/riding-unit-gate.js`: `installRidingUnitGate(app, ridingUnit) -> off`. `main.js` legt den
  Dienst als `app.services.ridingUnit` an; `test-hooks.js` liest ihn mit `ridingUnit()` →
  `{ active, box, ridingTimeS } | null`.

Festlegungen zum Pony beim Reiten (STA-015; Einzelheiten in `STA-015-pony-reiten.md`), alle
additiv:

- `domain/sim/size-tuning.js`: `tuningForSize(size, base = TUNING)` liefert für `'horse'` und jede
  unbekannte Größe `base` selbst (dasselbe Objekt, das Reitpferd bleibt bitgleich), für `'pony'`
  ein eingefrorenes `{ ...base, horse: { ...base.horse, ...base.sizes.pony } }`. Endgültige
  Pony-Werte: `radius: 0.90` (korrigiert von 0,68: gemessen über die Leerlauf-Gesten im Halt am Zaun und
  über Stopp-Übergänge aus Trab, Canter und Galopp, mit Reiter, Seeds 1–3), `rearLength: 1.29` (korrigiert von
  1,27). Der Pony-Radius ist damit größer als der des Pferdes: der tiefer getragene Pony-Kopf senkt sich in den
  Leerlauf-Gesten und beim Stopp tiefer als der des Pferdes.
- Messung der Abstände (statt „Nasenspitze bis Zaun > 0"): Das Pferd reicht schon heute im Stand
  mit dem Kopf 0,19 m über die Zaun-Innenseite (Kopf über, nicht durch den Zaun). Zaun-Innenseite
  = `ARENA/2 + FENCE.offset − FENCE.post/2`, Oberkante = Pfostenhöhe `FENCE_HEIGHT.arena`
  (`arena.js` exportiert die Konstante). Gemessen wird mit Reiter, Seeds 1–3, schlechtester Frame:
  60 s Leerlauf-Gesten im Halt (alle 6 Frames) und Stopp-Übergänge aus Trab, Canter und Galopp bei
  sieben Schrittphasen (1 s nach dem Stopp, jeder Frame). Geprüft wird: nichts jenseits der
  Innenseite liegt tiefer als die Oberkante + 0,03 m; Abstand des vordersten Punkts unterhalb der Oberkante > 0 und beim
  Pony ≤ Pferd; Überstand der Nasenspitze beim Pony ≤ Pferd; Abstand des hintersten Punkts
  (`standingLength().rear`) zu Zaun-Innenseite bzw. Stangen-Oberfläche > 0 und beim Pony ≤ Pferd.
- `ride-session.js`: Größe und Box des Ritts kommen aus `selectedHorse(store)` beim Erzeugen;
  neu die Eigenschaft `horseSize` (`'horse' | 'pony'`). Modi und Wertung behalten `TUNING`.
- `view3d/camera-math.js`: `followFraming(size)` (rein) → `{ back, height, lookAhead,
  lookHeight, stiffness }`; Pony = Werte des Pferdes, `height` und `lookHeight` um die tiefere
  Sitzhöhe (`SADDLE_SEAT[1] − profileFor(size).seat[1]`) gesenkt. `camera.js`:
  `cameraRig.setSize(size)` (ändert den Modus nicht); die Reiter-Sicht folgt dem Ohr-Anker ohne
  eigene Werte.
- `ride-screen.js` setzt `horse.setAppearance({ coat, marking, size: session.horseSize })` und
  `cameraRig.setSize(session.horseSize)`; `my-horse-screen.js` gibt die Größe von Box 1 mit.
  `test-hooks.js`: `ride()` zusätzlich `horseSize` und `camera` (Position), neu `horseSize()`.
- Gemessene Werte (`view3d/size-distances.test.js`, Reitpferd / Pony): tiefster Punkt jenseits der
  Innenseite 1,290 m / 1,474 m (Limit 1,28 m); vorderster Punkt unterhalb der Zaun-Oberkante 0,334 m /
  0,008 m vor der Innenseite; Überstand der Nasenspitze 0,19 m / −0,077 m (je mit Reiter, 60 s
  Leerlauf-Gesten und Stopp-Übergänge aus Trab, Canter, Galopp bei sieben Schrittphasen, Seeds 1–3,
  schlechtester Frame);
  Hinterhand zur Zaun-Innenseite 0,392 m / 0,381 m, zur Stangen-Oberfläche 0,272 m / 0,261 m. Der
  Pony-Schweif reicht mit `rearLength` 1,29 höchstens 0,01 m weiter hinter den Hinterpunkt als der
  des Pferdes (mit 1,27 reichte er 0,022 m zu weit: der Wert wurde deshalb von 1,27 auf 1,29 angehoben).
- Die Sitz-Absenkung des Ponys gegenüber dem Pferd beträgt 0,254 m: Standard-Kamera des Ponys
  `height` 3,346 m, `lookHeight` 0,846 m. `tests/support/knock-helper.js` reitet mit `tuningForSize`
  der Größe des Szenarios; `knock`-, `continuity`- und `jump-clearance`-Tests laufen damit unverändert
  grün (keine Korrektur in `profile.js`, `poses.js`, `motion.js` nötig).
- Smoke `tests/smoke/ride-pony.spec.js` nutzt einen vorbereiteten Spielstand (Box 2 = Pony, gewählt).
- `profile.cadence` des Ponys bleibt 1.

### stable-flow.js (rein)

```js
enterStable({ entry /* 'menu' | 'toStable' | 'courseBack' */ }, facts) -> { state, effects: Effect[] }
reduceStable(state, event, facts) -> { state, effects: Effect[] }
facts = { occupied: number[], selectedBox, pending: number[], helpSeen: boolean }
FlowState = {
  view: 'help' | 'moveIn' | 'editor' | 'aisle' | 'close' | 'rideChoice'
    | 'tackUp' | 'leadOut',              // ab STA-030 (R39)
  box,                                   // Box, vor der die Kamera steht
  queue: Step[],                         // noch anstehende Schritte des Einstiegs (R8)
  selection: null | 'feed' | 'groom' | 'box' | 'afterRide',
  held: 'hand' | ItemId,                 // R20: immer genau eines gewählt
  run: null | 'dryWalk' | 'wash' | 'rideLead',   // laufender Ablauf (R22; 'rideLead' ab STA-030)
  mode: null | 'free' | 'course',        // ab STA-030: gewählter Modus in tackUp/leadOut
  tack: null | { halter, saddle },       // ab STA-030: angelegte Teile in tackUp/leadOut (R39)
  editorMode: 'edit' | 'afterMoveIn',
  helpReturn: null | FlowState,          // Tipps über den ?-Button: danach zurück
}
Event = { type: 'back' } | { type: 'arrow', dir: -1 | 1 } | { type: 'enter' } | { type: 'tapBox', box }
  | { type: 'open', selection } | { type: 'pick', item } | { type: 'openEditor' } | { type: 'openRide' }
  | { type: 'ride', mode: 'free' | 'course' } | { type: 'helpOpen' } | { type: 'helpDone' }
  | { type: 'moveInDone' } | { type: 'editorDone' } | { type: 'runStart', kind } | { type: 'runEnd' }
  | { type: 'place', item } | { type: 'leadStart' } | { type: 'skip' }   // ab STA-030
Effect = { type: 'markHelpSeen' } | { type: 'moveIn', box } | { type: 'select', box }
  | { type: 'leave', to: 'menu' | 'free' | 'course' } | { type: 'cancelRun' }
  | { type: 'tack', item } | { type: 'untack' }                          // ab STA-030
SELECTION_ITEMS = { feed: ['hay', 'water', 'treat', 'carrot', 'apple'], groom: TOOLS,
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
| `rideChoice` | → `close` (kein Einzug) | – | – | `ride` → `leave` (`free` bzw. `course`); ab STA-030: `ride` → `tackUp` (Mode merken), kein `leave` |
| `tackUp` (ab STA-030) | `untack`, → `close` | wirkungslos | – | `pick`/`place` von `halter`/`saddle` (R39); beides angelegt → `leadOut` (Wartesekunde, `run: null`) |
| `leadOut` (ab STA-030) | `cancelRun` (falls `run`), `untack`, → `close` | wirkungslos | – | `leadStart` → `run: 'rideLead'`; `skip`, `runEnd` → `leave` (`mode`) |

Ergänzende Festlegungen:

- `helpOpen` wirkt nur in `aisle` und in `close` ohne offene Auswahl; bei offener Auswahl und
  laufendem Ablauf gibt es den ?-Button nicht (R6, R37).
- `pick` in `afterRide`: `dryWalk` und `wash` starten den Ablauf, `blanket` schaltet die Decke um;
  keiner der drei ändert `held` (die Hand bleibt gewählt, R20). Ein ausgegrauter Button
  (Einstreuen in schmutziger Box) sendet kein `pick`.
- Der Effekt `moveIn` entsteht beim Eintritt in die Ansicht `moveIn(box)`, also mit dem Beginn der
  Einzugs-Animation; der Einzug ist damit sofort gespeichert (R26). Beginnt der Einstieg direkt mit
  einem Einzug, liefert schon `enterStable` diesen Effekt. `moveInDone` meldet nur das Ende der
  Animation. Geht während eines Einzugs die 3D-Darstellung verloren, meldet `move-in.js` das Ende
  des Schritts, und der Bildschirm sendet `moveInDone` (der Einzug gilt als abgeschlossen, R10);
  nach der Wiederherstellung steht das Pferd in seiner Box.
- `openRide` → `select`, `rideChoice`: Die Wahl ist sofort bedienbar; „Zurück" bricht ein noch
  laufendes Satteln ab (`play('saddleUp').cancel()`, R28). Ab STA-030 sattelt `rideChoice` nicht
  mehr; Fertigmachen und Führen zum Reitplatz folgen der Tabelle oben, Einzelheiten (Normalform,
  Wartesekunde, Sperrzeit, Verlust) in der Mini-Spec STA-028 bis STA-030, Abschnitt „Ablauf im
  Automaten".
- Geht während `run` die 3D-Darstellung verloren, sendet die Auswahl „Nach dem Ritt"
  (`selections/after-ride.js`, sie hat den Ablauf gestartet) `back` (Ablauf endet wie mit „Zurück",
  R10, R22); der Bildschirm reicht nur die Meldung „Verlust" weiter und sendet selbst kein `back`.
  Die zufriedene Reaktion nach einem so beendeten Ablauf kommt erst nach der Wiederherstellung
  (R17); die Meldung „Wiederherstellung" erreicht die Auswahl-Datei deshalb auch dann, wenn die
  Auswahl schon geschlossen ist. Im Hintergrund (Fenster versteckt) läuft keine Zeit; der Ablauf
  geht danach weiter.

Einstieg (R8): `queue = [help, falls !helpSeen] + [moveIn(b) für b in pending aufsteigend] + Ziel`;
Ziel ist `aisle(selectedBox)` bei `menu`, sonst `close(selectedBox)`. Nach `moveIn` folgt immer der
Editor im Modus `afterMoveIn`. „Zurück" aus `rideChoice` und der Wechsel zum Nachbarpferd lösen
keinen Einzug aus.

Festlegungen zur Navigation (STA-003):

- `Step = { view: 'help' } | { view: 'moveIn', box } | { view: 'aisle' | 'close', box }`. Der letzte
  Schritt einer Folge ist immer ihr Ziel; „Aussehen/Name" nach dem Einzug ist kein eigener Schritt.
  Eine begonnene Folge steht fest: Spätere Fakten ändern `queue` nicht. `pending` wird aufsteigend
  sortiert, sonst übernimmt der Automat die Fakten ungeprüft. Ein fehlendes oder unbekanntes
  `entry` zählt als `'menu'`.
- Normalform: Jeder Zustand hat alle acht Felder. Außerhalb von `close` gilt `selection: null`,
  `held: 'hand'`, `run: null`; außerhalb von `editor` gilt `editorMode: 'edit'`; `helpReturn` ist
  nur in `help` über den ?-Button gesetzt; `queue` ist außerhalb einer Folge leer. In `help` beim
  Einstieg ist `box` die Box des gewählten Pferdes.
- „Wirkungslos" heißt: derselbe Zustand (dieselbe Referenz) und `effects: []`. Das gilt auch für
  unbekannte Ereignisse und ungültige Werte (Box außerhalb 1–8, unbekannte Auswahl, Item einer
  anderen Auswahl, unbekannter Modus oder Ablauf), für `editorDone` im Modus `edit` und für
  `runEnd` ohne laufenden Ablauf.
- `pick` wählt nur ein Item der offenen Auswahl `feed`, `groom` oder `box`; das schon gewählte Item
  erneut anzutippen ändert nichts (kein Abwählen). In `afterRide` ändert `pick` den Zustand nie und
  hat keinen Effekt; ob dort ein Button wirkt, liest die Auswahl-Datei aus `run` (während eines
  Ablaufs keiner). `runStart` wirkt nur bei offener Auswahl `afterRide` ohne laufenden Ablauf, mit
  `kind` `dryWalk` oder `wash`.
- Effekte stehen in der Reihenfolge ihres Entstehens (`helpDone` vor einem Einzug: `markHelpSeen`,
  dann `moveIn`). Mit `leave` bleibt der Zustand, wie er ist; der Bildschirm führt `leave` einmal
  aus und sendet danach keine Ereignisse mehr.
- Fakten je Aufruf: `enterStable` liest `selectedBox`, `pending` und `helpSeen`; `reduceStable`
  liest `occupied` (`aisle`: `enter`, `tapBox`; `close`: `arrow`) und `pending` (nur `back` aus
  `close` ohne offene Auswahl).

### ride-origin.js

```js
createRideOrigin() -> { leftStable(), onScreen(name), courseSelectBack() -> { screen, params } }
```

`leftStable()` wird beim Verlassen über die Wahl nach „Reiten" gerufen. `courseSelectBack()` liefert
danach `{ screen: 'stable', params: { entry: 'courseBack' } }`, sonst `{ screen: 'menu' }`. Der Merker
wird gelöscht, sobald `onScreen('menu')` oder `onScreen('stable')` gemeldet wird (R28).
Festlegungen (STA-003): `courseSelectBack()` fragt nur ab und ändert den Merker nicht; das Ziel
Hauptmenü hat kein Feld `params` (Aufruf: `app.go(target.screen, target.params)`). Jeder andere
Name an `onScreen` (auch `null`) lässt den Merker stehen. `leftStable()` wird unmittelbar vor dem
Verlassen des Stalls gerufen; mehrfach gerufen wirkt es wie einmal.

## 3D

### Engine: Szenen-Slots (`engine.js`, `scene-slot.js`, `arena-scene.js`)

```js
await engine.useScene(kind /* 'arena' | 'stable' */) -> SceneModule
engine.scene            // aktive Szene oder null
engine.world, engine.horse        // Reitplatz wie bisher (Ride-Screen bleibt unverändert nutzbar)
engine.stable           // Stall-Szene (nach dem ersten useScene('stable'))
engine.on('contextLost' | 'contextRestored' | 'sceneChanged', fn)
engine.on('sceneEvicted', fn)     // STA-004: alte Szene freigegeben, Zielszene noch nicht aufgebaut
                                  // sceneEvicted und sceneChanged tragen { from, to } (Kennung oder null)
engine.sceneState() -> { kind, switching, frames }                        // STA-004
engine.gpuMemory() -> { geometries, textures, programs, shadowPrograms }  // STA-004
engine.frameInfo() -> { calls, triangles }  // STA-024: renderer.info.render des zuletzt gezeichneten
                                            // Bildes, nur lesen (Prüf-Seite), kein Eingriff in loop
SceneModule = { kind, scene, compileRoot, setQuality(preset, opts), applyQualityStage(id, preset),
  syncAnisotropy(preset), restoreAfterContextLoss(), evictGpu(), gpuObjects(), update(dt, camera),
  dispose() }
```

- Die Szenen sind in `scene-slot.js` in einer Tabelle angemeldet (`arena`, `stable`). STA-004
  meldet unter `stable` eine kleine Test-Szene an; STA-012 ersetzt nur diesen Eintrag durch die
  Stall-Szene. `engine.js` wird dafür nicht geändert.
- Vorbereiten (ab STA-025a, Abschnitt „Freie Assets"): `createSceneSlot({ …, prepare })` mit einer
  zweiten Tabelle `PREPARE` (`stable: (level) => loadStableTier(level)` mit der Stufe, die die
  Szene beim Aufbau bekommt). Ein Wechsel zu einer noch
  nie gebauten Szene ruft zuerst `prepare(kind)` auf (Netz bzw. Service-Worker-Cache und Parsen,
  nur CPU-Daten), danach wie bisher `evictGpu` der alten Szene, `sceneEvicted` und `build(kind,
  prepared)`. `prepare` läuft je Szene höchstens einmal je Seitenaufruf, lehnt nie ab (Fehler und
  Zeitlimit von 8 s ergeben Ersatzteile) und hält einen Wechsel, der danach angefordert wird, in
  der Reihenfolge. Der Schleier steht während `prepare` wie während des Aufbaus.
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
- Geht die 3D-Darstellung mitten in einem Szenenwechsel verloren (alte Szene schon freigegeben,
  Zielszene noch im Aufbau), wird der Wechsel nach der Wiederherstellung zu Ende geführt: Danach
  ist die Zielszene vollständig aktiv, das Promise von `useScene` löst auf, die Folgen für die
  Stufe sind die eines normalen Verlusts (R10). Schlägt der Aufbau fehl oder kommt die Darstellung
  nicht zurück, lehnt das Promise ab; der aufrufende Bildschirm zeigt die Hinweis-Ebene (R10).
- Wird ein Wechsel angefordert, während ein anderer läuft, laufen die Wechsel nacheinander: Nie
  liegen beide Szenen im Grafikspeicher, am Ende ist die zuletzt angeforderte Szene aktiv, und jede
  Anforderung meldet ihr Ende oder einen Fehler. „Kommt nicht zurück" heißt: nach der Wartezeit des
  bestehenden Wiederherstellungs-Wächters (wie beim Reiten).
- `engine.run(fn)` rendert die aktive Szene.

Festlegungen zum Szenenwechsel (STA-004, Messungen in `docs/specs/pferdestall/STA-004-engine-szenenwechsel.md`):

- Tabelle und Aufbau: `SCENES = { arena, stable }` in `scene-slot.js`; jeder Eintrag ist
  `(renderer, { quality, release }) -> SceneModule` (`quality`: das an das Speicher-Budget
  angepasste Preset der geltenden Stufe, `release`: `gpuEpoch.release`). Der Reitplatz wird beim
  Start der Engine gebaut und ist sofort aktiv, jede andere Szene beim ersten `useScene`. Gebaute
  Szenen bleiben als Objekt erhalten (CPU-Seite, z. B. ein gesetzter Sattel), nur ihre GPU-Seite
  wird freigegeben; `engine.stable` ist bis zum ersten Aufbau `null`. Braucht eine Szene Zufall,
  erzeugt ihr Tabellen-Eintrag den festen Generator selbst (die Engine reicht keinen durch).
- Ablauf eines Wechsels (`createSceneSlot`, Ablauf-Logik ohne three.js, mit Tests): (1) `evictGpu()`
  der aktiven Szene, `engine.scene` ist danach `null`; (2) Ereignis `sceneEvicted`; (3) Zielszene
  bauen, falls noch nicht gebaut; (4) aktivieren: `setQuality(preset, { gpu: true })` mit dem Preset
  der dann geltenden Stufe, `restoreAfterContextLoss()`, `syncAnisotropy(preset)`, Shader
  vorkompilieren (`renderer.compileAsync(compileRoot, camera, scene)`, höchstens
  `COMPILE_HOLD_MAX_MS`); (5) Szene aktiv, Ereignis `sceneChanged`, das Promise löst mit dem
  `SceneModule` auf. Geometrien und Texturen lädt three.js erst mit dem ersten gezeichneten Bild
  hoch; „vorkompiliert" meint nur die Shader.
- Anforderungen laufen streng nacheinander in der Reihenfolge der Aufrufe, ohne Überspringen und
  ohne Zusammenfassen. Eine Anforderung für die Szene, die zu ihrem Zeitpunkt schon aktiv ist, löst
  ohne Freigabe und ohne Ereignisse auf. Eine unbekannte Kennung lehnt sofort ab, ohne etwas
  freizugeben.
- Fehler: Schlägt Aufbau oder Aktivierung fehl oder kommt die Darstellung nicht innerhalb der Zeit
  von `createRestoreWatchdog` (Standardwert, gezählt ab Beginn des Wartens) zurück, lehnt das Promise
  ab. Die Zielszene wird wieder freigegeben, `engine.scene` bleibt `null` (nichts wird gezeichnet,
  keine automatische Rückkehr zur alten Szene), und die nächste Anforderung läuft normal (ein
  fehlgeschlagener Aufbau wird dabei neu versucht). Ein Fehler der Aktivierung, während die
  Darstellung verloren ist, ist kein Fehlschlag: Der Slot wartet auf die Wiederherstellung und
  aktiviert erneut. Den Verlust erkennt der Slot schon vor dem Ereignis (`gl.isContextLost()`).
- Freigabe nach einem Verlust: Beim Verlust meldet die Engine die GPU-Objekte der Szene ab, die
  gerade welche haben kann (aktive Szene, oder Zielszene ab ihrem Aufbau):
  `detachFromLostContext(objects)` in `resilience.js` ruft `dispose()`, solange der Kontext verloren
  ist. Die GL-Aufrufe sind dann wirkungslos, three.js entfernt aber seine `dispose`-Listener; nach
  der Wiederherstellung werden die Objekte neu hochgeladen und lassen sich später normal freigeben.
  Die Engine übergibt `gpuEpoch.contextLost()` deshalb keine Objekte mehr. Das ersetzt die „bekannte
  Grenze" der Springreiten-Architektur (ein Objekt, das einen Verlust überlebt, bliebe sonst bei der
  Freigabe auf der GPU; R9 wäre nach jedem Verlust verletzt). `createGpuEpoch` bleibt unverändert.
- `gpuObjects()` einer Szene nennt alles, was auf der GPU liegen kann, auch was gerade an keinem
  Objekt der Szene hängt (Reitplatz: beide Varianten jedes Material-Paars samt Texturen, also auch
  Normal-Maps, die eine niedrigere Stufe abgehängt hat).
- Reste von three.js: Nach einer Freigabe bleiben die DFG-Tabelle von three.js (eine Textur
  16 × 16, sobald ein Standard-Material gezeichnet wurde) und die Tiefen-Programme des
  Schattenpasses bis zum nächsten Kontextverlust im Speicher. Sie gehören keiner Szene und wachsen
  nicht mit der Zahl der Wechsel (gemessen 4 bis 12 Programme, je nachdem, was der Schattenpass seit
  der letzten Wiederherstellung gezeichnet hat). `engine.gpuMemory()` liest `renderer.info` bei
  jedem Aufruf neu; `shadowPrograms` zählt die Programme vom Typ `MeshDepthMaterial` und
  `MeshDistanceMaterial`. „Freigegeben" heißt deshalb:
  `geometries === 0`, `textures <= 1`, `programs - shadowPrograms === 0`. Eine Szene darf keine
  weiteren GPU-Objekte in three.js selbst entstehen lassen (z. B. keine Textur als
  `scene.background`).
- Stufe und Automatik: Jede Szene bekommt das Preset, das `fitPresetToBudget` für den Reitplatz
  liefert (der Stall braucht je Stufe höchstens so viel, siehe `estimateStableMB`). Die Engine misst
  in `governor.frame` nur, wenn der Reitplatz aktiv ist und kein Wechsel läuft (zusätzlich dazu,
  dass im Stall niemand `governor.frame` aufruft); jeder Wechsel unterbricht die Messung. Ein
  Stufenwechsel ohne aktive Szene oder während eines Wechsels wird auf einmal angewendet.
  Einstellungen am gemeinsamen Renderer (z. B. `renderer.shadowMap.enabled`) setzt jede Szene in
  ihrem `setQuality` selbst; es läuft bei jeder Aktivierung (der Reitplatz tut das schon).
- `SceneModule.update(dt, camera)` ruft der Bildschirm auf, dem die Szene gehört (wie der
  Ride-Screen `world.update`), nicht die Engine-Schleife.
- `engine.sceneState()`: `kind` ist `null` zwischen zwei Szenen und nach einem fehlgeschlagenen
  Wechsel; `frames` zählt die gezeichneten Bilder der aktiven Szene seit ihrer Aktivierung bzw. seit
  der letzten Wiederherstellung.
- Testzugang (`test-hooks.js`; braucht eine Engine, sonst `null` bzw. `false`): `gpuMemory()`;
  `useScene(kind, { loseContextAt: 'evicted' })` startet einen Wechsel und liefert sofort die
  Nummer der Anforderung (mit `loseContextAt` geht die Darstellung beim nächsten `sceneEvicted` mit
  diesem Ziel verloren); `scene()` → `{ kind, switching, frames, requests: [{ n, kind, state:
  'pending' | 'done' | 'failed', error }], switches: [{ from, to, between }] }` (`between`:
  `gpuMemory()` im Augenblick von `sceneEvicted`). Browser-Tests warten auf `state`, nicht auf Zeiten.

### Stall-Szene (`view3d/stable/`)

Layout (`layout.js`, Meter): Stallgasse entlang +X, 4,0 m breit, 3,6 m hoch; 8 Boxen in einer Reihe
auf der −Z-Seite, je 3,5 × 3,5 m, Box 1 am Eingang (`x = 1,75 + 3,6 · (box − 1)`); Waschplatz
4 × 4 m am Ende der Gasse. Boxfront: untere Holzwand 1,2 m hoch, darüber Gitter bis 2,2 m,
Schiebetür in der Mitte (öffnet für Trockenführen, Abspritzen und Einzug). Einstreu auf dem Boden.

Stellung in der Box (für alle Boxen gleich): Das Pferd steht parallel zur Front, eine Körperseite
zur Gasse, Kopf in Richtung Eingang (−X). Die Seitenwand vor dem Kopf heißt Kopfwand. Die Krippe
hängt an der Kopfwand mittig vor dem Pferd, die Tränke in der hinteren Ecke der Kopfwand
(Kopfwand/Rückwand), getrennt von der Krippe. Das Maul erreicht beide, ohne dass ein Huf den Boden
verlässt oder das Pferd sich dreht (Pferd und Pony; R18, R19); Krippe und Tränke sind zwei
unterscheidbare Kopf-Ziele (R15). Höhe und Lage sind so gewählt, dass in der Nahansicht weder
Krippe noch Tränke vom Pferd oder Pony verdeckt werden (R36). `layout.js` liefert die Standposition
je Größe: Die Brust steht bei Pferd und Pony im selben Abstand zur Kopfwand. STA-012 prüft
Erreichbarkeit und Verdeckung rechnerisch (Pony = Maße des Pferdes × 1,40 / 1,65); scheitert der
Nachweis mit dem echten Pferd oder Pony in STA-013a, STA-011 oder STA-013b, passt dieses Ticket die
Werte in `layout.js` an. STA-013a passt zuerst an, dann STA-011, dann STA-013b (nie parallel), so
ändert immer nur ein Ticket die Werte; die Nachweise aus STA-012, STA-013a und STA-011 bleiben als
Tests bestehen und müssen danach grün sein.

Schnittansicht (R6): In der Nahansicht und in `rideChoice` ist die Front der gezeigten Box (Holzwand,
Gitter, Tür) ausgeblendet; die Kamera steht in der Gasse und sieht das ganze Pferd bis zu den Hufen,
die Krippe und die Tränke. Die Front blendet beim Hineingleiten aus und beim Zurückgleiten in die
Gasse wieder ein (bei `prefers-reduced-motion` ohne Übergang). In der Gasse steht jede Front; Pferd
und Pony sind über der Holzwand durch das Gitter zu erkennen (R4). Alle 14 Stellen sind so ohne
Drehen erreichbar (R19); die abgewandten Beine und Hufe bekommen vergrößerte Treffer-Volumen.

```js
createStableScene(renderer, { quality, release, rng }) -> SceneModule & {
  layout,
  setRoster(boxes, { animate }),    // StableView.boxes: Pferde anlegen/ändern/entfernen (animate ab STA-013a, additiv)
  setFocus(box, mode /* 'aisle' | 'close' | 'run' */, { viewRect, immediate, cameraSize }),   // Kamera und Stufen
  onSettled(fn),                    // Kamera angekommen
  horse(box) -> StableHorse | null,
  setBoxState(box, state, { animate }),
  setSupplies(box, { hay, water }, { animate }),   // Krippe mit/ohne Heu, Tränke gefüllt/fast leer (R15)
  setFront(box, shown, { animate }),   // STA-012: Front (Holzwand, Gitter, Tür) ein-/ausblenden (R6)
  setDoor(box, open, { animate }),     // STA-012: Schiebetür öffnen/schließen (R22, R26)
  anchors(box) -> { sign, door, manger, trough, bedding, mouth, pet, closeTarget },   // Weltkoordinaten; pet ab STA-013a
  spotPoints(box) -> { [SpotId]: point | null },   // je Stelle ein Punkt, an dem ein Tipp genau sie trifft (STA-014b)
  project(point) -> { x, y, visible },                                            // auf den Bildschirm
  pick(ray, filter, { box, tool, open }) -> Hit | null,  // Treffer box ab STA-014a, alle übrigen ab STA-014b (Optionen additiv, STA-014b; open 2026-12-10)
  rayAt(x, y) -> Ray | null,        // STA-014a: Strahl durch einen Punkt der Zeichenfläche (CSS-Pixel ab oben links)
  play(kind /* 'dryWalk' | 'wash' | 'moveIn' | 'saddleUp' | 'halterOn' | 'rideLead' */, box, opts) -> { done: Promise, cancel() },
                                    // 'saddleUp' ab STA-013a, die übrigen ab STA-013b; 'halterOn',
                                    // 'rideLead' (zusätzlich skip()) und saddleUp mit { bridle: false } ab STA-030;
                                    // Reiterin, Halfter und Strick in den Wegen ab STA-028
                                    // 'wash' zusätzlich onJet(fn): 'start' und 'end' des Wasserstrahls
  debugState() -> { cameraMoving, runPlaying,
    horses: { [box]: { saddled, blanketVisible, wet, hoof, dirt, sweat } },   // dirt, sweat: R38
    boxes: { [box]: { state, hay, water } },
    assets: { requested, loaded, failed, pending } },   // assets ab STA-025a
                                    // nur lesen, für Testhaken und Prüf-Seite (STA-013a)
  burst(kind /* 'dust' | 'straw' | 'water' */, point, strength, { from }),   // STA-012; from: Anfang des Wasserstrahls
  boxInfo(box),                        // STA-012: { state, hay, water, front, door } (Zielwerte; Tests, debugState in STA-013a)
}
Hit = { kind: 'box', box } | { kind: 'spot', spot, point } | { kind: 'pet', point }
    | { kind: 'horse', point } | { kind: 'mouth' | 'trough' | 'bedding', point }
Ray = { origin: { x, y, z }, direction: { x, y, z } }   // STA-014a; ein THREE.Ray passt ebenfalls
StableHorse = { setAppearance({ coat, marking, size }), setTier('full' | 'calm'),
  setLook({ dirt: {[spot]: 0..1}, sweat: 0..1, wet: 0..1 }), setBlanket(on), setTack(t /* 0..1 */, { bridle } /* ab STA-028 */),
  setHalter(t /* 0..1, ab STA-028 */),
  setCare({ head: 'manger' | 'trough' | 'camera' | null, eating: boolean, hoof: SpotId | null }),
  emote(kind /* 'content' | 'snort' | 'nudge' | 'whinny' | 'full' | 'chew' | 'drink' */)
    -> seconds }
```

Festlegungen zur Schnittstelle:

- Umplanung 2026-12-06: STA-013a liefert `setRoster`, `setFocus` mit `aisle` und `close`, `onSettled`,
  `horse`, `anchors` (mit `pet`: Punkt an Hals und Schulter, folgt den Knochen; additive Erweiterung
  für das Streicheln per Button in STA-016a), `project`, `debugState` und `play('saddleUp')`. Jede
  andere Art von `play` weist die Szene bis STA-013b ab, ohne etwas zu ändern. STA-013b liefert
  `play('dryWalk' | 'wash' | 'moveIn')`, `onJet` und `setFocus(…, 'run')`. `pick` kennt ab STA-014a
  den Treffer `box` (grobes Volumen von Pferd und Pony aus dem Layout); die übrigen Treffer und
  `spotPoints` liefert STA-014b. `setRoster` legt ab STA-013a ein neues Pferd im Bestand sofort in
  seiner Box an (Einzug ohne Animation in Release 2); zum Zusammenspiel mit `play('moveIn')` ab
  STA-013b siehe „Einzug und `setRoster`".
- `play('wash')` meldet über `onJet` höchstens ein `start` und zu jedem `start` genau ein `end`,
  auch bei `cancel()`. Wird der Ablauf abgebrochen, bevor der Strahl beginnt, kommt keine Meldung.
  Der Aufrufer schaltet damit das Wasser-Geräusch.
- `play('moveIn', box, { appearance })` bekommt in `opts` das Aussehen des neuen Pferdes
  (`{ size, coat, marking }` aus dem Lesemodell) und legt damit das Pferd am Eingang der Gasse an;
  ohne diese Angabe gibt es keinen Einzug.
- `debugState().runPlaying` ist wahr vom Start eines mit `play` gestarteten Ablaufs, bis `done`
  auflöst oder `cancel()` gerufen wurde. `play('wash').done` löst auf, sobald das Pferd wieder in
  der Box steht; das Trocknen des Fells danach gehört nicht zum Ablauf.
- `emote(kind)` liefert die Dauer der Reaktions-Bewegung in Sekunden (bei `content` nur die
  Bewegung, ohne das Ausklingen des Glanzes). Den Haken legt STA-005 an (liefert 0), STA-011
  füllt ihn.
- Verlust der 3D-Darstellung: Die Stall-Szene stellt Pferde, Sattel, Decke, Haltung, gehobenen
  Huf, Schatten-Flecken, Kamera und Schnittansicht selbst wieder her (`restoreAfterContextLoss`);
  ein neues `setRoster` ist dafür nicht nötig (R10).
- `setCare` übernimmt nur die übergebenen Felder. Das Zusammenführen liegt im Stall-Pferd in
  `stable-horses.js` (STA-013a): Es merkt sich `head`, `eating` und `hoof` und ruft den Haken des
  Pferdes aus STA-005 immer mit dem ganzen Stand auf; STA-011 setzt dahinter nur die Bewegung.
  `setRoster` setzt nur Kopfziel und Fressen
  (`head`, `eating`), nie den gehobenen Huf. Den Huf (`hoof`) hebt allein die Putz-Auswahl
  (`selections/groom.js`, STA-019) über `stable.horse(box).setCare({ hoof })` und setzt ihn
  wieder ab: beim Wechsel der Stelle oder des Werkzeugs, beim Schließen der Auswahl und beim
  Verlassen der Nahansicht. Das Stall-Pferd (`StableHorse`) merkt sich die zuletzt gesetzten
  Werte; daraus liest `debugState()`.
- `setLook` übernimmt ebenfalls nur die übergebenen Werte. `setRoster` setzt nur `dirt` und
  `sweat`, nie `wet`; `wet` setzt allein die Zeitleiste des Abspritzens. Ein Nachführen des
  Bestands ändert den Stand der Nässe nicht.
- `setRoster` ist der einzige Weg, auf dem der Pflege-Zustand in die Szene kommt
  (`stable-horses.js`, STA-013): Es setzt je Pferd Aussehen, `setLook().dirt` (aus `spotDirt`),
  Schweiß, Decke und die Ruhe-Haltung (`setCare().head`: `'manger'` bei offenem Hunger, sonst
  `'trough'` bei offenem Durst, sonst `null`; `eating` nur ohne offenen Hunger, R9, R15) sowie je
  Box `setBoxState` (Zustand der Box aus dem Spielstand, R21) und `setSupplies` (Heu sichtbar,
  solange kein Hunger offen ist; Tränke gefüllt, solange kein Durst offen ist; freie Box: Krippe
  leer, Tränke im Stand „wenig Wasser"; in jeder Box, unabhängig von der Grafikstufe).
- Einzug und `setRoster` (Umplanung 2026-12-06): In Release 2 (STA-013a) legt `setRoster` ein
  Pferd, das im Bestand steht und in der Szene fehlt, sofort an seinem Platz in der Box an (Einzug
  ohne Animation, STA-022a). Ab STA-013b erscheint ein Einzug über `play('moveIn')` (Pferd startet
  am Eingang der Gasse): Der Aufrufer ruft zwischen dem Dienst `moveIn` und `play('moveIn')` kein
  `setRoster` auf und führt den Bestand erst nach dem Einzug nach (`setRoster`), damit sind Krippe
  und Tränke der neuen Box gefüllt. Wird `play('moveIn')` für ein Pferd gestartet, das schon in
  seiner Box steht, übernimmt der Ablauf dieses Pferd (es geht vom Eingang der Gasse aus); es gibt
  nie zwei Pferde für dieselbe Box.
- Fronten während der Abläufe: Bei Trockenführen, Abspritzen und Einzug (Kamera in der Gasse)
  stehen alle Fronten; die Tür der Box steht offen, solange das Pferd hindurchgeht, und ist am Ende
  zu. Zurück in der Nahansicht blendet die Front wieder aus.
- Treffer: In der Gasse gehört das Pferd zum Treffer-Volumen seiner Box (`kind: 'box'`, R4).
  In der Nahansicht liefert `pick` je nach Filter: mit Werkzeug die Stelle (`spot`), mit der Hand
  `pet` (Hals und Schulter, auch auf der Decke), mit Futter `mouth` (großzügiges Volumen um den
  ganzen Kopf, Ziel beim Ziehen) oder `horse` (irgendeine Stelle des Pferdes, Ziel beim Antippen;
  R18), mit Wasser `trough`, mit Mistgabel oder Stroh `bedding`.
- „Nass" gehört zur Zeitleiste des Abspritzens: `wet` steigt, sobald der Wasserstrahl das Pferd
  trifft, und ist am Ende des Ablaufs 1 (bei vorzeitigem Ende bleibt der erreichte Wert); danach
  trocknet das Fell in fester Zeit (Darstellungs-Konstante in `sequences.js`, etwa 25 s). Es wird nicht
  gespeichert; nach Verlassen des Stalls oder Neuladen ist das Fell trocken (R22). Ruhig
  dargestellte Pferde zeigen kein nasses Fell.
- Glanz: `emote('content')` lässt das Fell für einige Sekunden glänzen und klingt ohne Sprung aus
  (R17); kein eigenes Feld in `setLook`.
- Sattel und Decke: Solange `setTack(t)` mit `t > 0` gilt, wird die Decke nicht gezeichnet (R28);
  `setBlanket` bleibt davon unberührt. Die Decke bedeckt Rücken, Bauch, Kruppe und Schulter; Kopf,
  Hals, Beine, Hufe, Mähne und Schweif bleiben frei. Auch ruhig dargestellte Pferde zeigen sie.
- Zufriedene Reaktion nach Trockenführen/Abspritzen: Der Bildschirm zeigt sie, sobald `play().done`
  auflöst oder der Ablauf abgebrochen wurde und das Pferd wieder in der Box steht (R17).

Darstellungs-Stufen (`stable-lod.js`, rein: `horseTier({ level, box, focusBox })`):

| | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| Pferd vor der Kamera | `full`, Detail `low`, animiert | `full`, Detail `medium`, animiert | `full`, Detail `high`, animiert |
| übrige Pferde | `calm`: Detail `low`, eine ruhige Pose, eingefroren, kein Zeichen von Bedürfnissen (R15) | wie Niedrig | animiert, Detail `medium`, halbe Bildrate; Fressen nur ohne offenen Hunger (R9) |
| Schatten | keine Echtzeit-Schatten, ein weicher Fleck je Pferd (`stable-horses.js`, STA-013: folgt dem Pferd in den Abläufen, zählt im Dreiecks-Budget des Pferdes; ohne eigene Textur, deshalb kein Anteil in `estimateStableMB`) | wie Niedrig | wie Niedrig |
| Dreiecke gesamt (Obergrenze) | 40 000 (ab STA-025a: 42 500) | 50 000 (ab STA-025a: 51 500) | 110 000 (ab STA-025a: 110 500) |
| Draw Calls des Stalls ohne Pferde, mit laufenden Effekten | ≤ 20 (ab STA-025a: ≤ 22) | ≤ 24 (ab STA-025a: ≤ 26) | ≤ 30 |
| Ausstattung (ab STA-025b) | Prio A | Prio A + B | Prio A + B + C |
| Freie Assets (ab STA-025a) | 4 Texturen 128² | 7 Texturen 256² | 4 Texturen 512² + 3 Texturen 256² |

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
  für Trockenführen (Gasse, Runde auf dem Führweg des Hofes und zurück, ab STA-029), Abspritzen (zum Waschplatz, Wasserstrahl, zurück),
  Einzug (vom Eingang in die Box) und Satteln. Trockenführen hat seine natürliche Länge im Schritt
  und liegt im Fenster 15–30 s (`TUNING.stable.dryWalkDurationS` ist nur der Richtwert, die Tests prüfen das Fenster); die Dauer des Abspritzens aus `TUNING.stable.aftercareDurationS`; der Einzug dauert so lange wie sein Weg, das Satteln
  `SADDLE_UP_S` (STA-013b, 2026-12-07); `cancel()` stellt das Pferd sofort in seine Box (R22).

Festlegungen zur Stall-Szene (STA-012, Mini-Spec `docs/specs/pferdestall/STA-012-stall-szene.md`):

- Layout (`layout.js`, rein, Meter, Boden y = 0): `STABLE_LAYOUT`, `boxLayout(box)`, `horsePlace(box,
  size)`, `stableParts()` (feste Bauteile als Quader); ungültige Box wirft. Box `b` innen `x ∈ [3,6·(b−1), 3,6·(b−1) + 3,5]`, `z ∈ [−3,5, 0]`;
  Trennwände 0,1 m (unten Holz bis 1,2 m, oben Gitter bis 2,2 m). Gasse `z ∈ [0, 4,0]`, `x` vom
  Eingang (`x = 0`) bis 28,8; Waschplatz `x ∈ [28,8, 32,8]`, `z ∈ [0, 4,0]` als Ende der Gasse
  (Abfluss in der Mitte, Schlauch an der Seitenwand gegenüber den Boxen). Kopfwand = Wand bei `x0 = 3,6·(box−1)`.
  Front in `z ∈ [0, 0,06]`; Türöffnung 1,2 m breit mittig, Laufschiene in 2,4 m Höhe (lichte Höhe
  ≥ 1,4 × Widerristhöhe); das Türblatt (1,26 × 2,2 m) läuft auf der Gassenseite und öffnet um 1,23 m (damit das offene Blatt ganz außerhalb der Öffnung von 1,2 m liegt)
  Richtung +X. Krippe an der Kopfwand mittig vor dem Pferd (Rand 0,85 m), Selbsttränke hinten an der
  Rückwand, 0,62 m von der Kopfwand (Rand 0,75 m; so verdeckt die Krippe sie aus der Gasse nicht). Platz je Größe: Brust 0,95 m vor der Kopfwand, Kopf Richtung −X
  (`heading = −π/2` für `horse.object`); Startwerte und Prüf-Modelle für Erreichen und Verdecken in der
  Mini-Spec. STA-013a, STA-011 und STA-013b passen nur Werte an, nie Namen.
- Schnittstelle: `setBoxState`, `setSupplies` (`hay`, `water` als Wahrheitswerte, nur übergebene Felder),
  `setFront`, `setDoor` und `burst` ändern nur ihre Box bzw. ihren Effekt; `animate` fehlt = sofort.
  `boxInfo(box)` ergänzt additiv die Zielwerte einer Box (STA-013 baut `debugState()` darauf).
  Vorgaben: sauber, Krippe leer, wenig Wasser, Front steht, Tür zu. Übergänge laufen in `update(dt)`;
  `evictGpu()` und `restoreAfterContextLoss()` setzen laufende Übergänge sofort auf ihr Ziel. Front
  und Tür sind unabhängig: eine ausgeblendete Front verbirgt auch ihre Tür, deren Stellung bleibt.
  `burst` legt STA-012 an (Effekte sind Akzeptanzkriterium dort); STA-013 löst ihn nur aus.
- Darstellung: alle Meshes `frustumCulled = false` (kleiner Innenraum, Hochladen unabhängig von der
  Kamera), keine Echtzeit-Schatten (`setQuality` setzt `renderer.shadowMap.enabled = false`), kein
  `scene.environment`, Hintergrund nur als Farbe, Lambert (Wasser: Lambert mit Eigenleuchten, deckend), zwei prozedurale Texturen (dazu eine 32-px-Punkt-Textur der Effekte, in `STABLE_STATIC_MB` enthalten)
  (Holz, Stroh; ab STA-025a ersetzt durch die Textur-Dateien aus „Freie Assets", die prozeduralen
  bleiben als Ersatz) je Stufe 128² / 256² / 512². Ausblenden der Front: geordnetes Dithern über ein
  Instanz-Attribut (kein Transparenz-Durchgang, keine zusätzlichen Draw Calls), ganz ausgeblendet
  Null-Matrix. Effekte sind immer sichtbar mit leerem Zeichenbereich (werden mit vorkompiliert).
- Budget (`stable-budget.js`, rein): `STABLE_LIMITS` (Tabelle oben; `drawCalls` sind die Draw
  Calls des Stalls ohne Pferde, mit laufenden Effekten; Pferde, Sattelzeug, Decken und
  Schatten-Flecken aus `stable-horses.js` zählen dort nicht, sie gehen über `horseLoad` in die
  Dreiecke gesamt ein; dazu Dreiecke des Stalls ohne
  Pferde: 5 500 / 8 000 / 9 000, ab STA-025a 8 000 / 9 500 / 9 500), `GEAR_ALLOWANCE` (fester Ansatz je Pferd und Detailstufe: `blanket`
  für jedes Pferd, `saddle` = Sattel und Zaum statt Decke für das Pferd vor der Kamera; Satteln gibt es
  nur dort, R28), `gearAllowance`, `stableHorses`, `horseLoad`. `estimateStableMB(preset, ctx,
  { horses })` (`horses`: `[{ size, tier, detail, focus }]`) zählt Bildpuffer und Grundanteil wie der
  Reitplatz, dazu Stall-Texturen, Geometrie und Effekte des Stalls, Pferde je Größe mit geteilter
  Geometrie und den Ansatz; Schatten-Karte, Umgebungs-Karte und `ctx.textures` zählen nicht.
- Anmeldung: `SCENES.stable = (renderer, opts) => createStableScene(renderer, { ...opts, rng:
  createRng(STABLE_SEED) })`; die Test-Szene aus STA-004 entfällt.
- Stall-Details (STA-025a und STA-025b, gemeinsame Mini-Spec
  `docs/specs/pferdestall/STA-025-stall-details.md`): STA-025a legt Oberflächen mit den Texturen
  aus „Freie Assets" an, STA-025b die Ausstattung als Dekoration (Konzept R4) und das Licht.
  Materialien (alle Lambert mit Vertex-Farben, Karten mit Meter-UVs und `RepeatWrapping`):
  `stable-wood` und `stable-front-wood`/`stable-door` mit der Holz-Textur, `stable-bedding` und
  `stable-hay` mit der Stroh-Textur (Heu grüner getönt, STA-025b), neu (STA-025a) `stable-paving`
  (Gassenboden, ab STA-025b auch Hof; auf „Niedrig" auch der Waschplatz-Boden) und `stable-brick`
  (Sockel), ab „Mittel" `stable-shell` mit der Putz-Textur, neu `stable-tiles`
  (Waschplatz-Fliesen) und `stable-rubber` (Waschplatz-Boden). Neue Meshes von STA-025b:
  `stable-front-decor` (8 Instanzen, Material der Gitterstäbe, blendet mit der Front aus; die
  Halfter-Farbe je Box über die Attribute `aTint` (je Instanz) und `aTintMask` (je Vertex) im
  Reveal-Patch, gleicher Programm-Schlüssel `REVEAL_KEY`, jedes Reveal-Mesh trägt beide Attribute
  ausdrücklich), ab „Mittel" `stable-bales` (Ballen im Hof, Lambert mit `stable-straw`) und
  `stable-glow` (Lichtschein als flache Bodenflecken und Ringe über 2,6 m, additiv), auf „Hoch"
  `stable-dust` (Punkte über 2,6 m mit dem Material der Effekt-Punkte). Die Katze ist statisch in
  `stable-metal`. Modelle gibt es erst ab STA-026; sie werden dann in `stable-metal` (Lambert,
  Vertex-Farben, ohne Karte) zusammengefasst und kosten keinen Draw Call. Der Ausblick hinter
  Fenstern und Eingang ist Geometrie mit Vertex-Farben im unbeleuchteten Material von
  `stable-lamps`. Licht in Vertex-Farben gebacken (`baked-light.js`), mit Schnittlinien des
  Rasters an den Mitten der Lichtflecken (Gassenboden in Spalten an x0 und x0 + 1,8, Zeilen an z
  0; 0,3; 2,0; 3,6; 4,0), weiter ohne Echtzeit-Schatten, Punktlichter, Nebel, Normal-Karten und
  Umgebungs-Karte. Stufen-Regel: gleiche Teile auf jeder Stufe, außer Halme, Effekt-Pools, Raster
  der Putz-, Holz- und Deckenflächen (auf „Niedrig" gröber), Dekoration der Stufen B und C,
  Texturen je Stufe und die Formvarianten einzelner Teile (`levelPart` in `decor-plan.js`: Halfterleisten
  mit 2 / 3 Halftern, Eimer mit 8 / 12 Seiten, Feuerlöscher ohne / mit Hebel, Ausblick mit 1 / 2
  Hügelketten; Rinnengitter und Ring um den Abfluss erst ab „Mittel"). Ab STA-025a: statische Dreiecke 8 000 / 9 500 / 9 500, Dreiecke gesamt 42 500
  / 51 500 / 110 500, Draw Calls des Stalls ohne Pferde, mit laufenden Effekten 22 / 26 / 30
  (STA-025b erhöht sie nicht); `estimateStableMB` zählt die Texturen der Stufe aus
  `stableAssetPlan(level)`. Shader-Programme: alle neuen Materialien nutzen Programme, die es schon
  gibt (Lambert mit Karte und Vertex-Farben wie `stable-wood`, Reveal, Basic mit Vertex-Farben,
  Effekt-Punkte), außer `stable-glow` (+ 1 ab „Mittel").
  `SCENES.stable = (renderer, opts, prepared) => createStableScene(renderer, { ...opts, rng:
  createRng(STABLE_SEED), assets: prepared, loadTier: loadStableTier })`; `assets = null` und
  `loadTier = null` bauen den vollständigen Stall des jeweiligen Stands, jede Fläche mit ihrer
  Ersatz-Textur (Verhalten beim Stufenwechsel: Abschnitt „Freie Assets", „Lader und
  Lebenszyklus").

Festlegungen zu Stall-Pferden und Kamera (STA-013a, Mini-Spec
`docs/specs/pferdestall/STA-013a-stall-pferde-kamera.md`; additiv zum Vertrag oben):

- `setRoster(boxes, { animate = false })`: Boxen ohne Eintrag oder mit `horse: null` gelten als frei.
  `animate` reicht nur an `setBoxState`/`setSupplies` weiter. Ändert sich die Größe des Pferdes,
  dessen Nahansicht gerade gilt, gleitet die Kamera zur Nahansicht der neuen Größe; verschwindet
  dieses Pferd, gleitet sie in die Gasse vor derselben Box.
- Kamera: Bildwinkel immer der der Engine-Kamera (`CAMERA_FOV = 58`); die Szene ändert `camera.fov`
  nie. Jede Pose liegt im Korridor `x ∈ [0,8; 31,0]`, `y ∈ [0,9; 2,5]`, `z ∈ [0,5; 3,8]` (frei von
  Fronten, Türen und Dekor der Gassenwand; `x > 28` nur für den Einzug in die letzte Box
  (`pastBoxRow`), dort kann ein Pferd stehen). `viewRect = { x, y, width, height, viewWidth,
  viewHeight }` in CSS-Pixeln ab oben links; fehlt es, gilt die ganze Zeichenfläche
  (`renderer.getSize`). `glidePose(from, to, t)`: kubische Hermite-Kurve für Position und Blickziel,
  Anfangsgeschwindigkeit = `from.velocity` (Wechsel mitten in der Fahrt ohne Knick), Endgeschwindigkeit
  0, danach auf den Korridor begrenzt; `glideSeconds(fromX, toBox, { reducedMotion })` mit `|Δbox|`
  ab der aktuellen Kamera-x. `setFocus(box, 'close')` für eine freie Box wirft `Error`.
  `onSettled(fn)` (liefert Abmelde-Funktion) ruft am Ende des `update`, in dem die Kamera ankommt;
  mit `immediate` im nächsten `update`. `createStableScene({ …, reducedMotion })`: Funktion, Vorgabe
  `matchMedia('(prefers-reduced-motion: reduce)')`.
- `project(point)` rechnet mit der Kamera des letzten `update(dt, camera)` und `renderer.getSize`
  (CSS-Pixel ab oben links; `visible` = im Sichtkegel, ohne Verdeckung); vor dem ersten `update`
  `{ x: NaN, y: NaN, visible: false }`. `anchors(box)`: `mouth` = Mitte der beiden Gebiss-Ringe
  (`bitRingPoint`) am Knochen `head`, `pet` = Mitte der Stelle `neckShoulder` auf der Gassenseite am
  Knochen `neck1`, `bedding` = Mitte der Einstreu in ihrer gezeigten Höhe, `door` = Mitte des
  Türblatts, `closeTarget` = Blickziel von `closeShot`; an einer freien Box `mouth` und `pet` `null`.
- `play('saddleUp', box)`: Dauer `SADDLE_UP_S` (Darstellungs-Konstante in `sequences.js`), `t > 0`
  ab dem Start; `done` löst mit `{ cancelled }` auf; `cancel()` wirkt auch nach `done` (`setTack(0)`).
  `play` wirft synchron und ändert nichts für jede andere Art (bis STA-013b), eine freie Box und
  während ein anderer Ablauf läuft. `evictGpu`/`restoreAfterContextLoss` setzen Kamerafahrt und
  laufendes Satteln sofort auf ihr Ziel.
- `debugState()`: `horses` nur für belegte Boxen; `saddled` = `t > 0`; `water`/`hay` als
  Wahrheitswerte wie `setSupplies` (aus `boxInfo`); `hoof` = gemerkter Wert.
- Ruhig dargestellte Pferde: Der Haken `setCare` des Pferdes bekommt `{ head: null, eating: false,
  hoof: null }`, die gemerkten Werte des Stall-Pferds bleiben (R15). Auf „Hoch" rechnet `update`
  die übrigen Pferde in jedem zweiten Bild mit der summierten Zeit.
- Schatten-Fleck: ein `InstancedMesh` `stable-horse-shadow` (Ellipse aus 16 Dreiecken je Pferd,
  RGBA-Vertex-Farben, `MeshBasicMaterial` transparent ohne Tiefe-Schreiben, keine Textur) knapp über
  der gezeigten Einstreu; nur sichtbar mit mindestens einem Pferd. `SHADOW_TRIANGLES` zählt je Pferd
  in `horseLoad`. Mit Pferden kommen Programme dazu (Pferd mit Pflege-Optik, Decke, Schatten-Fleck);
  die Programm-Zahlen aus STA-025b gelten für den Stall ohne Pferde.
- Prüf-Seite: `installTestHooks` meldet mit `harness=stable` den Bildschirm `stableHarness` an und
  leitet genau den ersten `app.go` dorthin um (Startbildschirm wird nie aufgebaut). Die Seite setzt
  die Stufe über `settings.setGraphicsLevel(level)` und meldet ihren Stand über Attribute ihres
  Wurzel-Elements (`data-step`, `data-settled`, `data-state` = JSON aus `debugState()` und
  projizierten Ankern der gezeigten Box); mit `stepwise` geht sie erst auf das Dokument-Ereignis
  `zhf-harness-next` weiter. Kein eigener Text außer der Bildraten-Anzeige.

Festlegungen zu den Stall-Abläufen (STA-013b, Mini-Spec
`docs/specs/pferdestall/STA-013b-stall-ablaeufe.md`; additiv zum Vertrag oben, 2026-12-07):

- Wege (`walk-path.js`, rein): Drehpunkt = Mitte zwischen Vorder- und Hinterhufen der Ruhe-Pose;
  Bögen mit stetiger Krümmung und Drehen auf der Stelle, Geschwindigkeit und Drehrate stetig (Schritt,
  höchstens 2,0 rad/s). Abspritzen und Einzug dürfen lange Wege in der Gasse unter einer kurzen
  Blende (Mesh `stable-veil`, 0,3 s aus, 0,3 s ein, kein neues Shader-Programm) überspringen;
  das Trockenführen (ab STA-029) hat eine Blende in der Gasse (ab Box 2) und eine nach der Runde vor der Box-Tür. Grund: Vom Waschplatz zu Box 1 sind es knapp 30 m, im Schritt
  in `aftercareDurationS` nicht hin und zurück zu gehen. Aus der Box und wieder hinein braucht das
  Pferd zusammen etwa 9 s; deshalb ist `aftercareDurationS` 15 s (Obergrenze des Richtwerts aus R22).
- `play(kind, box, opts)` übernimmt die Kamera: `followShot` (rein, `stable-camera.js`, im Korridor
  aus STA-013a), am Anfang und am Ende je 1,0 s weich übergeblendet; `setFocus` während eines Ablaufs
  bewegt die Kamera nicht, sondern ersetzt das Ziel nach dem Ende (Vorgabe: Nahansicht der Box bei
  Trockenführen und Abspritzen, Gasse vor der Box beim Einzug). `setFocus(box, 'run')` ist nur für
  die Box des laufenden Ablaufs erlaubt und ändert nichts, sonst wirft es `Error`.
- `play('wash')` liefert zusätzlich `onJet(fn)` (gibt die Abmelde-Funktion zurück). `cancel()`,
  `restoreAfterContextLoss()`, `evictGpu()` und `dispose()` beenden einen Ablauf sofort mit
  `{ cancelled: true }`: Pferd stehend an seinem Platz, Tür zu, Strahl und Blende aus, Kamera sofort
  auf dem Ziel nach dem Ende (ein so beendeter Einzug gilt als abgeschlossen, R10).
- `setRoster` während eines Ablaufs: Für die Box des geführten Pferdes wird „frei" nicht angewandt
  (das Pferd bleibt, bis ein späteres `setRoster` die Box frei meldet), ein anderes Aussehen erst
  nach dem Ende; Pflege-Zustand, Decke, Box-Zustand und Vorräte wirken sofort. Das geführte Pferd
  bekommt am Haken `setCare` den ruhigen Stand, seine gemerkten Werte gelten nach dem Ende wieder.
- `debugState()` ergänzt `run: null | { kind, box, s, seconds, jet, veil }` (Sekunden seit dem
  Start, geplante Dauer, Strahl an, Deckung der Blende 0..1). Der Schatten-Fleck liegt außerhalb der
  Box auf dem Boden (y = 0), in der Box auf der gezeigten Einstreu. `particles.clear(kind)` beendet
  laufende Partikel einer Art sofort.

Festlegungen zu Box-Treffer und Zeiger-Fläche (STA-014a, Mini-Spec
`docs/specs/pferdestall/STA-014a-zeiger-box-treffer.md`; additiv zum Vertrag oben):

- `pick-math.js` (rein): je Box ein achsenparalleles Volumen `boxVolume(box)`, `x ∈ [x0 − 0,05,
  x1 + 0,05]` (halbe Trennwand je Seite, die Reihe hat keine Lücke), `y ∈ [0, railY + 0,06]`
  (Oberkante der Laufschiene, 2,46 m), `z ∈ [−3,5, 0,15]` (Front mit allem, was nach der Regel
  `front` aus `decor-plan.js` an ihr sitzen darf). Es umfasst Box, Front, geschlossene Tür mit
  Riegel, Brett, Haken, Halfter und die Hülle von Pferd und Pony über dem Boden an ihrem Platz
  (`HORSE_EXTENTS`, `horsePlace`; Tests halten das fest). Nur die Laufschiene der Tür ragt um den
  Weg der Tür (0,13 m) über die Trennwand; ein Tipp auf diesen Streifen trifft die Nachbarbox. Strahl gegen Quader nach dem Slab-Verfahren; Treffer ist das
  Volumen, in das der Strahl zuerst eintritt (bei gleichem Abstand die kleinere Box-Nummer).
- `pick(ray, 'box')` hängt nur vom Strahl ab, nicht von Belegung, Front, Tür, Stufe, Dekor oder
  Ansicht; welcher Filter in welcher Ansicht gilt, entscheidet der Aufrufer (`stable-pointer.js`).
  Die Filter `spot`, `pet`, `horse`, `mouth`, `trough`, `bedding` liefern bis STA-014b `null`, jeder
  andere Filter wirft `Error`. `rayAt(x, y)` rechnet wie `project` mit der Kamera des letzten
  `update` und `renderer.getSize` (Richtung normiert), vor dem ersten `update` `null`.
- `input/pointer-surface.js`: `createPointerSurface(element, { minTravel })` → `{ on(type, fn) → off,
  dispose() }` mit `down` `{ x, y, travel: 0, threshold, pointerType }`, `move` und `cancel` `{ x, y,
  travel, pointerType }`, `up` `{ x, y, travel, inside, pointerType }` und danach `tap` `{ x, y,
  pointerType }` (nur bei `inside` und `travel < threshold`). `x`, `y` in CSS-Pixeln ab der oberen
  linken Ecke des Elements; `travel` = Länge des Weges seit dem Drücken; `threshold` =
  `minTravel` (Vorgabe `TUNING.stable.strokeMinTravel`) × kürzere Seite des Elements beim Drücken.
  Ausgewertet wird nur der erste gedrückte Zeiger (Maus nur mit der Haupttaste); alle Meldungen
  kommen synchron im Handler des Browser-Ereignisses, ohne Warteschlange. Die Fläche setzt
  `touch-action: none` und `user-select: none` am Element und nimmt sie mit `dispose` zurück.

Festlegungen zu Körperstellen-Treffern und Strich-Auswertung (STA-014b, Mini-Spec
`docs/specs/pferdestall/STA-014b-koerperstellen-treffer.md`; additiv zum Vertrag oben, 2026-12-07):

- `pick(ray, filter, { box, tool, open } = {})`: Fehlt `box`, gilt die Box der Nahansicht (letztes
  `setFocus(b, 'close')`); in Gasse, Ablauf oder vor dem ersten `setFocus` liefern `spot`, `pet`,
  `horse`, `mouth`, `trough`, `bedding` `null`. `tool` (Kennung aus `TOOLS`) beschränkt `spot` auf
  `TOOL_SPOTS[tool]`; ohne `tool` zählt jede Stelle; ein unbekanntes Werkzeug wirft `Error`. `box`
  bleibt wie in STA-014a (nur der Strahl zählt).
- Regeln: `spot` und `pet` = erstes Eintreten unter den Volumen der 14 Stellen (`pet` nur bei
  `neckShoulder`); trifft der Strahl zuerst ein Bein oder einen Huf, gewinnt unter den getroffenen Bein-
  und Huf-Kapseln die, an deren Achse er (in Radien) deutlich näher vorbeiläuft, ein Huf nur von Hufen herausgefordert (Mini-Spec „Bein- und
  Huf-Wahl", Änderung 2026-12-07); `horse` = erstes Eintreten unter den 14 Stellen und dem Maul-Volumen; `mouth`,
  `trough`, `bedding` = nur das eigene Volumen, nichts verdeckt es (Kopf gilt vor Krippe und Tränke,
  mit Wasser gilt die Tränke auch hinter dem Kopf, der Boden auch hinter dem Pferd). Front, Wände,
  Krippe, Decke und Dekor sind nie Ziel und verdecken nie. `point` = Eintrittspunkt.
- Offene Stellen (Nachtrag 2026-12-10, Fehler „Wurzelbürste wird nie fertig“): `open` (Liste der
  Stellen des Werkzeugs, die noch nicht fertig sind; `HorseView.openSpots[tool]`, gefragt von
  `stable-pointer.js` `pickQuery(state, { dragged, horse })`) gilt nur mit `spot` und `tool`. Ist die
  gewählte Kapsel ein Bein oder Huf des Werkzeugs, dessen Stelle fertig ist, gewinnt unter den Bein-
  und Huf-Kapseln offener Stellen des Werkzeugs, in die der Strahl ebenfalls eintritt, die mit dem
  kleinsten Achsabstand ÷ Radius. Grund: Das abgewandte Vorderbein steht in der Nahansicht fast ganz
  hinter dem nahen (fast ganz verdeckt; Messwerte im Anhang der Mini-Spec STA-014b); ein Wischen über das
  saubere nahe Bein muss das verdeckte abgewandte erreichen. Ohne `open` (oder mit leerer Liste)
  gilt die Wahl wie oben.
- `view3d/stable/hit-volumes.js`: Kapseln je Stelle im Bezugsraum des Pferdes (Grenzen wie `spotAt`
  in `care-look.js`), je an einem Knochen, bei jedem Aufruf über `bone.localToWorld` in die Welt
  (folgt jeder Bewegung, Pony über `restPoint`); die abgewandten Beine und Hufe (`legFR`, `legHR`,
  `hoofFR`, `hoofHR`) etwas vergrößert; Maul-Volumen = Kopf mit Zuschlag;
  `trough` und `bedding` als Quader aus `layout.js` (Einstreu bis zur gezeigten Höhe). Reine Teile:
  `pickHit`, `spotPointsFrom`, `fixtureVolumes`; `pick-math.js` bekommt additiv `rayHitsCapsule`.
- `spotPoints(box)`: je Stelle der Eintrittspunkt eines Strahls aus der Kamera des letzten `update`,
  der zuerst diese Stelle trifft und im Rechteck der Nahansicht liegt (Kandidaten und Reihenfolge in
  der Mini-Spec); vor dem ersten `update`, in einer freien Box oder ohne Kandidaten `null`. Tränke
  und Boden der Box sind über `anchors(box).trough` bzw. `.bedding` antippbar (nichts verdeckt sie).
- `input/pointer-surface.js` (additiv): `registerDragStart(button, id) → off` meldet einen Button als
  Start eines Ziehens an (gleiche Inline-Stile und `preventDefault` wie an der Bühne, Capture am
  Button, `click` des Buttons bleibt); `down` von dort trägt `button: id`, `move` trägt `inside`.
  Ein `down` von der Bühne bleibt unverändert.
- `input/stroke-gesture.js` (rein): `createStrokeGesture({ resolve, isFoodPress }) → { handle(type,
  message), on(type, fn) → off, reset() }` mit den Meldungen `stroke`, `tap`, `drop` (Ziel beim
  Loslassen nach Strich oder gezogenem Futter) und `cancel`; `resolve(x, y, { dragged })` liefert das
  Ziel (`Hit` von `pick`). Kleines Zittern unter `SLOP_PX` (Eingabe-Konstante, kein Spielwert)
  zählt nicht. Welcher Filter für `resolve` gilt, entscheidet `stable-pointer.js` (STA-016b).

### Pferd (`view3d/horse/`)

```js
createHorse({ coat, marking, size = 'horse', quality, rider, tack, tier = 'full', geometryCache,
  care = false, … })                            // care: Stall-Pferd mit Pflege-Optik (STA-010)
horse.setAppearance({ coat, marking, size })   // Größe wechselt die Geometrie (nicht mitten im Bild)
horse.setTier(tier)  horse.setLook(look)  horse.setBlanket(on)  horse.setTack(t)
horse.setCare(care)  horse.emote(kind)  horse.bones  horse.boundingSphere
horse.shine()  horse.careState()               // STA-010: Glanz starten (Aufrufer emote('content')), Stand lesen
```

- Größe als Profil an der Quelle (`profile.js`: Ruhepose und Geometrie-Tabellen je Größe), nicht als
  Skalierung des Objekts (Reiter, IK-Reichweiten und absolute Maße würden sonst nicht stimmen).
  Pony: Widerrist 1,40 m, Brusttiefe/Widerrist 0,50–0,55, Körperlänge 1,0–1,1 × Widerrist, dichtere
  und längere Mähne, längerer Schweif (R12); geprüft über `anatomy-metrics.js` (SRT-017).
- Pflege-Optik im bestehenden Fell-Shader ohne UVs: Schmutz nach Höhe im Ruheraum (Matsch-Strümpfe
  an den Beinen, weiche Tönung an Bauch und Flanke, dünner Staubfilm an Rücken, Hals, Kopf und Haar),
  jeder Schmutz gehört zu einer Stelle (Stelle je Pixel aus Ruhelage und Material, Menge je Stelle
  als Uniform-Feld aus `setLook().dirt`; STA-010), dazu Schweiß und „nass". Die
  Pflege-Optik ist eine eigene Programm-Variante (`#define`), das Reitpferd behält sein bisheriges
  Programm und sieht immer gepflegt aus (R15).
- Treffer (`pick-math.js`, `hit-volumes.js`): analytische Strahl-Tests gegen Kapseln/Quader, die an
  Knochen hängen; kein `THREE.Raycaster` gegen die Skinned-Mesh.

Festlegungen zur Pferde-Darstellung (STA-005):

- Ein Pferd ohne die neuen Angaben verhält sich wie vor dem Stall (Reitpferd): eigener, privater
  Geometrie-Cache, immer gezeichnet. Neue Angaben von `createHorse`: `tier`, `geometryCache`,
  `size` und `cull = false`. Mit `cull: true` werden Körper und Sattelzeug mit der festen Hüllkugel
  außerhalb des Sichtkegels nicht gezeichnet; Koppel und Stall setzen es.
- `horse.boundingSphere`: feste `THREE.Sphere` im Bezugssystem von `horse.object`, Mittelpunkt
  `(0, 1,0, −0,7)`, Radius 2,3 m (umschließt Stand mit Gesten, Grasen, Schritt und Wenden mit
  0,19 m Reserve; die Pflege-Haltungen aus STA-011 müssen darin bleiben). `horse.bones`: Karte
  Name → Knochen des Skeletts, nur zum Lesen. `horse.tier` und `horse.size` nennen den Stand.
- Größe: Bis STA-009 wird jede Größe als `horse` dargestellt (`horse.size` ist `'horse'`), ohne
  Fehler.
- `geometry-cache.js`: `createGeometryCache({ release, retain = false })` mit `acquire({ part,
  detail, size }, build)`, `release(key)`, `count(key)`, `entries()`, `dispose()`. Teile: `body`,
  `tack`, `calmBody`, `blanket`, `calmBlanket` (STA-010); Zügel und Reiter sind nicht geteilt. Gibt
  der letzte Nutzer frei, verlässt die Geometrie den Grafikspeicher. Mit `retain` bleiben ihre
  Daten im Arbeitsspeicher für die nächste Nutzung; der Stall setzt es, damit ein Wechsel des
  Pferdes vor der Kamera nichts neu aufbaut (ein Aufbau dauert 40–50 ms). Der Besitzer des Caches
  ruft nach dem `dispose()` der Pferde `dispose()` des Caches.
- `calm`: ein statisches Mesh `horse-calm` ohne Skinning. Seine Geometrie ist die `low`-Geometrie
  des Körpers, in der ruhigen Pose gebacken (`calm-geometry.js`: `bakeSkinnedGeometry(geometry,
  mesh)`; Teil `calmBody`), immer Detail `low`, 1 Draw Call, 3202 Dreiecke, mit genauer Hüllkugel.
  Es zeigt nur den Körper; die Decke am ruhigen Pferd backt STA-010 mit derselben Funktion. Das
  Fell-Material `low` ohne Skinning ist eine eigene Programm-Variante: STA-012/013 kompilieren sie
  vor und übergeben dem Vorab-Kompilieren nur sichtbare Objekte (versteckte Meshes ruhiger Pferde
  bekämen sonst Programme). In `calm` rechnet `update()` nichts.
- Ruhige Pose: der Stand eines frisch erzeugten Pferdes im ersten Bild (Halt, Kopf oben, Augen
  offen, keine Geste). `full` → `calm`: Die Knochen gleiten in 0,4 s in diese Pose, dann wird
  umgeschaltet; so lange braucht das Pferd weiter `update(dt)`. `calm` → `full`: sofort, die
  Bewegung beginnt in der ruhigen Pose. Aufrufer setzen erst die Detailstufe (`setQuality`), dann
  `setTier`; in `calm` wird die Detailstufe nur gemerkt.
- `stable-lod.js`: `horseTier({ level, box, focusBox })` liefert `{ tier, detail }`. Vor der Kamera
  steht das Pferd mit `box === focusBox`; `focusBox` darf `null` oder eine freie Box sein (dann
  zählt jedes Pferd zu den übrigen). Übrige Pferde auf „Hoch": `full` mit Detail `medium`; die
  halbe Bildrate ist kein Teil des Ergebnisses (STA-013). `level` ist der Name der Grafikstufe.
- `render-metrics.js` (rein): `HORSE_GEOMETRY[size][part][detail] = { vertices, triangles,
  bytes }`, `HORSE_EXTRAS`, `horseParts`, `horseTriangles`, `horseDrawCalls`,
  `horseGeometryBytes(horses)` (jede Geometrie je `(Teil, Detail, Größe)` einmal, dazu je voll
  dargestelltem Pferd 4096 B Knochen-Textur). Ohne Reiter und ohne Schatten-Fleck. STA-009 trägt
  die Zeilen für `pony` nach.
- Übergabe an STA-010 (bindend, `material.js` gehört nicht zu STA-005): Das Fell-Material `low`
  malt die weißen Beinwickel immer, auch ohne Sattelzeug. Ein Stall-Pferd hat `tack: false`; ruhige
  Pferde (`calm`, immer `low`) und Pferde mit Detail `low` zeigen die Wickel dadurch, das
  Fokus-Pferd (`full`/`medium`) nicht, und beim Wechsel des Fokus erscheinen und verschwinden die
  Wickel. STA-010 (`setTack`, `material.js`) schaltet die gemalten Wickel mit einem Schalter am
  Fell-Material (z. B. `uWraps`) ab, wenn das Pferd kein Sattelzeug hat; das Mesh `horse-calm`
  nutzt denselben Schalter. So sehen ruhige und volle Pferde im Stall gleich aus. Prüfung bei
  STA-010 und STA-013 (siehe dort).

Festlegungen zum Pony-Körperbau (STA-009, ergänzt die Zeile „Größe als Profil an der Quelle"):

- `horse/profile.js` (rein, kein three.js, kein Zustand): `PROFILES.horse`, `PROFILES.pony`
  (tief eingefroren), `profileFor(size)` (unbekannte Größe → `horse`). Ein Profil nennt `size`,
  `rest` (Ruhepose wie `REST` aus `anatomy.js`), `seat` (Sitzpunkt des Reiters), `place`, die
  Haar-Werte (`hair`), die Ohrlänge (`earScale`, Faktor, Pony 0,85), die Bein- und Takt-Werte der
  Bewegung (`legScale`, `cadence`, `softReach`) und die Sprung-Werte (`jump`). Das Pferd ist das
  Bezugs-Profil: `place === null`, alle Werte sind die
  bisherigen Konstanten (das Reitpferd bleibt bitgleich).
- „Geometrie-Tabellen je Größe" heißt: Die Form-Tabellen (Rumpf, Hals, Kopf, Beine, Sattelzeug)
  gibt es einmal, im Bezugsraum des Pferdes. Das Pony entsteht beim Bau aus ihnen über
  `place(p, out)`, eine glatte, umkehrbare Abbildung des Bezugsraums auf die Pony-Ruhelage
  (Höhe je Band: Hufe, Beine kürzer, Körper darüber nur verschoben; Länge und Breite je eigener
  Faktor; Kopf um das Genick verkleinert). `MeshBuilder` (`loft.js`) wendet sie auf jeden Punkt an,
  bevor Normalen berechnet werden; Gewichte, Flächen-Orientierung und Naht-Glättung rechnen im
  Bezugsraum. Mähne, Schopf und Schweif haben je Profil eigene Haar-Werte (Dicke, Fall, Länge),
  aber dieselbe Zahl an Ringen und Segmenten: Ein Pony hat genau so viele Dreiecke wie ein Pferd.
  Skelett, Bein-Rigs, Sitz, Zügel- und Ohr-Anker kommen aus `profile.rest` bzw. `place`; nichts
  wird über `object.scale` skaliert.
- `aRest` ist bei jeder Größe die Lage im Bezugsraum des Pferdes. Fellmuster, Abzeichen, gemalte
  Wickel und alles, was STA-010 im Ruheraum festlegt (Schmutz nach Höhe je Stelle, Aalstrich),
  sitzen damit ohne eigene Pony-Werte an denselben Körperstellen. Neue Geometrie der Folge-Tickets
  (Decke, Stall-Sattel) baut über `MeshBuilder` mit `place` des Profils.
- Bewegung und Sprung: `createMotion({ rng, profile })`; Gangarten, Huf-Modell und Posen lesen
  ihre Meter-Werte aus dem Profil (Vorgabe Pferd). Winkel bleiben gleich. Der Takt ist ein
  Profil-Faktor (`cadence`); beim Pony ist er 1 (gemessen: ein höherer Takt verletzt die
  Gelenk-Grenzen aus Regel 24), STA-015 darf ihn stellen. Die weiche Reichweite der Bein-IK hat
  einen Profil-Faktor (`softReach`). Flughöhe, Zeitpunkt und Lage der Stangenberührung liefert die
  Reit-Simulation für beide Größen gleich (R13); das Pony erreicht die Stange mit seinen eigenen
  Sprung-Werten.
- Größenwechsel: `setAppearance({ size })` stellt Skelett-Ruhelage, Bindung, Rigs, Sitz, Anker und
  Geometrie (Cache-Schlüssel mit der neuen Größe) sofort um und setzt das Tier in die ruhige Pose
  der neuen Größe (frischer Animations-Zustand; ein ruhiges Pferd wird neu gebacken, eine laufende
  Blende endet sofort in `calm`). Fellfarbe und Abzeichen bleiben. `horse.size` nennt `'pony'`.
- Hüllkugel des Ponys: Radius und Mittelpunkt im Rig wie beim Pferd (2,3 m, `(0, 1,0, 0)`), im
  Bezugssystem von `horse.object` also um den Bezugspunkt des Ponys verschoben.
- `anatomy-metrics.js`: Die Mess-Funktionen nehmen zusätzlich ein Profil (Vorgabe Pferd, Werte
  unverändert); neu `standingLength(size)` → `{ total, front, rear, rearTail }` in m (ruhige Pose,
  Körper ohne Haar; `front`/`rear` vom Bezugspunkt der Reit-Simulation aus, `rearTail` mit
  Schweif) und Haar-Maße. STA-015 prüft daran die Abstände je Größe.
- `tests/support/knock-helper.js` nimmt `scenario.size` (Vorgabe `horse`); `knock.test.js` und
  `continuity.test.js` laufen für beide Größen mit denselben Grenzen.

Festlegungen zur Pflege-Optik (STA-010; Einzelheiten in `STA-010-pflege-optik.md`):

- `createHorse({ care: true })` ist das Stall-Pferd: Fell-Programm mit `#define HORSE_CARE`
  (Schlüssel `zhf-horse-coat-low-care` / `-std-care`), Sattelzeug mit Einblende-Programm
  (`zhf-tack-part-low` / `-std`, seit STA-028 mit dem Vertex-Attribut `part`: Sattel 0, Trense 1). Ohne `care` bleiben `setLook`, `setBlanket`, `setTack` und
  `shine` ohne Wirkung (Reitpferd, Koppel, „Mein Pferd"; R15, R22). STA-013 legt Stall-Pferde mit
  `rider: false, tack: false, care: true` an; `tack` nennt bei `care` nur den Anfangswert von `t`.
- Reine Teile in `horse/care-look.js` (kein three.js): Zonen der 14 Stellen im Ruheraum
  (`spotAt`), Schmutz-, Schweiß-, Nässe- und Glanz-Werte, Decken-Farben, Sichtbarkeit von Decke und
  Sattelzeug. Darstellungs-Konstanten, keine Spielwerte. Der Shader-Text entsteht aus denselben
  Konstanten.
- Ruhige Stufe: `horse-calm` behält das Fell-Programm `low` ohne `HORSE_CARE` (kein Schmutz,
  Schweiß, Nass, Glanz). Neue Uniforms für alle Pferde: `uWraps` (gemalte Wickel, Vorgabe 1;
  beim Stall-Pferd = Einblendung des Sattelzeugs) und `uDorsal` (Aalstrich des Falben, R11, auch
  beim Reitpferd).
- Glanz: `horse.shine()` startet ihn (Hülle in `care-look.js`, etwa 5 s, ohne Sprung, auch beim
  erneuten Auslösen); er läuft mit `update(dt)` und endet beim Wechsel nach `calm`. STA-011 ruft
  ihn aus `emote('content')`; `emote` liefert weiter nur die Dauer der Bewegung.
- `horse.careState()` liefert eine Kopie des Stands (`dirt`, `sweat`, `wet`, `shine`, `blanket`,
  `tack`, `blanketVisible`, `tackVisible`), nur zum Lesen (Tests, Prüf-Bilder). Ein Pferd ohne `care`
  (Reitpferd) hat keine Pflege-Optik und meldet nur sein Sattelzeug (`tack` 1 und `tackVisible`, wenn
  `tack` an ist).
- Decke (`blanket.js`): Schale über dem Rumpf-Loft (`makeTorso`, aus `geometry.js` exportiert), mit
  `place` des Profils (`loft.js` `buildShell({ inset })`: Zahl oder Funktion (su, sv), STA-010,
  additiv), Gewichte des Rumpfs; Mesh `horse-blanket` (Cache-Teil `blanket`, je Detail) und am
  ruhigen Pferd `horse-calm-blanket` (Teil `calmBlanket`, `low`, mit `bakeSkinnedGeometry`
  gebacken). Je ein Draw Call. Solange `t > 0`, ist keines davon sichtbar.
- Sattelzeug am Stall-Pferd: dieselbe Geometrie `tack` und Zügel wie am Reitpferd (ohne Reiter liegen die Zügel über dem Hals, `rein-drape.js`: vom Gebiss in einer weichen Schlaufe an der Halsseite entlang bis auf den Kamm vor dem Widerrist, nie durch die Haut), erst ab `t > 0`
  geholt bzw. angelegt; bei `t = 0` wird `tack` freigegeben. Bei `t = 1` gleicht es Bild für Bild
  dem Reitpferd ohne Reiter. Das Einblenden (8 × 8-Dither) läuft nur zwischen `t` 0,35 und 0,72
  (`TACK_FADE`); die gemalten Wickel von `low` blenden mit demselben Dither ein; Sattelzeug und
  Zügel werfen ihren Schatten erst, wenn sie vollständig da sind (der Schattenpass hat keinen
  Dither).
- `render-metrics.js` (additiv): Zeilen `blanket` (je Detail) und `calmBlanket` (`low`) je Größe,
  Angabe `blanket` in `horseParts`/`horseTriangles`/`horseDrawCalls`/`horseGeometryBytes` (gezählt
  nur ohne Sattelzeug) und `gearMetrics({ size, detail, tier })` → `{ blanket, saddle }` mit je
  `{ triangles, drawCalls, bytes }` (`saddle` = `tack` + Zügel), passend zu `GEAR_ALLOWANCE`
  (STA-012); STA-024 vergleicht beide. Gemessen (Pferd = Pony): Decke 728 / 1320 / 2944 Dreiecke
  (`low` / `medium` / `high`; 26 208 / 47 520 / 105 984 Byte), gebackene Decke 728 Dreiecke, 17 472 Byte;
  Sattelzeug = Sattel + Zügel (2 Draw Calls, in `calm` 0).
- Programme für das Vorab-Kompilieren (STA-012/013): Fell `low`/`std` mit `HORSE_CARE` (mit
  Skinning), Sattelzeug-Einblendung `low`/`std` (mit Skinning), Decke `vertexColors` mit Skinning
  (wie das Sattelzeug des Reitpferds) und ohne Skinning (`horse-calm-blanket`).
- Übergabe an STA-011: Die Pflege-Haltungen (Kopf zu Krippe und Tränke, gehobener Huf) halten den
  Decken-Test `blanket-fit.test.js` grün (kein Fell durch die Decke, Beine frei).

Festlegungen zur Pflege-Bewegung (STA-011, Mini-Spec
`docs/specs/pferdestall/STA-011-pflege-bewegung.md`; additiv zum Vertrag oben):

- `horse/care-motion.js` (rein, kein three.js, kein Löser): Grundhaltung aus `head`/`eating` (Stehen
  mit Kopfdrehung und Ohrenspiel, Zeigen zu Krippe, Tränke oder Kamera, Fress-Runden mit Zufall;
  ändern sich `eating`/`head`/`hoof`, endet eine laufende Runde sofort), gehobener Huf und die sieben
  Reaktionen als Funktion der Zeit; Zeit über `dt`, Zufall über `rng`, Konstanten sind
  Darstellungs-Konstanten. Die Haltungen zu den Zielen bekommt es als `goal(name)` (vier Winkel)
  hineingereicht und spielt sie nur ab.
- `horse/care-solve.js` (Levenberg–Marquardt, memoisiert) löst die Haltungen je Größe einmal, wenn
  `index.js` das Stall-Pferd baut (`solveAllGoals(size)`, nie im Bild), aus `horse/care-rig.js`
  (Halskette aus `profile.rest`, Maul = Mitte der Gebiss-Ringe, Stirn, Ziele aus `layout.js` und
  `closeShot` im Rahmen von `horse.object`; in jeder Box gleich). So folgen die Haltungen jeder
  späteren Anpassung der Werte in `layout.js` ohne Änderung am Pferd. `horse/care-neck.js` ist die
  einzige Quelle der Halsaufteilung (`index.js` und `care-motion.js` nutzen sie).
- Skelett: neuer Knochen `jaw` (Kind von `head`, Drehpunkt am Kiefergelenk), die untere Hälfte des
  Kopf-Lofts zum Maul hin ist weich an ihn gebunden; nur die Pflege-Bewegung dreht ihn (Kauen,
  Wiehern). In Ruhe bleibt er bei 0: Reitpferd, Koppel und ruhiges Mesh sehen aus wie vorher; 42
  Knochen, die Knochen-Textur bleibt 16 × 16 (4096 B, `HORSE_EXTRAS` unverändert). `horse.bones`
  nennt ihn (additiv; Treffer-Volumen aus STA-014b dürfen ihn nutzen).
- Nur das Stall-Pferd (`care: true`) bewegt sich so; ohne `care` wirken `setCare` und `emote` nicht,
  `emote` liefert 0. Mit `care` liefert `emote` die Dauer auch in `calm`, dort ohne Bewegung; eine
  unbekannte Art liefert 0. `setCare` des Pferdes übernimmt wie `StableHorse` nur übergebene Felder.
- Das Stall-Pferd hat keine Gesten aus `motion.js` (kein Scharren, kein Kopfschlagen; `createMotion`
  ohne `rng`); Kopfdrehung und Ohrenspiel kommen aus `care-motion.js` mit eigenem Zufallsstrom aus
  `seed`. Blinzeln, Atmen, Mähne und Schweif laufen weiter.
- Stehen und Fress-Runden bleiben in `HORSE_EXTENTS` (Kamera, Box-Treffer); Zeigen, Reaktionen und
  gehobener Huf bleiben in `boundingSphere` und im Box-Volumen (`pick-math.js`). `emote('content')`
  ruft `shine()` genau einmal; keine andere Reaktion löst den Glanz aus.

## Freie Assets

Entscheidung vom 2026-12-06: Der Product Owner hat entschieden, dass freie Assets aus dem Internet
(3D-Modelle, Texturen) genutzt werden dürfen; nicht alles muss selbst gebaut werden. Das ersetzt
die frühere Leitidee 4 „Keine Asset-Dateien" und die gleichlautende Regel im
Springreiten-Trainer-Vertrag. Erster Nutzer ist STA-025a (Asset-Weg, nur Texturen; das frühere
STA-025 ist im Ticket-Review Runde 2 in STA-025a „Asset-Weg für Texturen und Stil-Prüfpunkt" und
STA-025b „Ausstattung und Licht" geteilt); den
Modell-Pfad legt erst STA-026 an, sobald ein konkretes Modell sichtbar mehr bringt als seine
prozedurale Form (Ticket-Review STA-025, Runde 1: die einzige passende Schaufel trug ihn nicht).
Was unten zu Modellen steht, gilt ab dann. Prozedural bleibt der
Normalfall, wo eine eigene Form genauso gut aussieht; ein Asset wird genommen, wenn es sichtbar
besser ist oder Arbeit spart und in Budget und Stil passt. Pferde, Reiter, Schmutz, Decke,
Symbole, Klänge und Schrift bleiben unverändert prozedural bzw. Systemschrift.

**Lizenzen**

- Bevorzugt CC0 1.0 (`CC0-1.0`): keine Namensnennung nötig; das Register nennt die Quelle trotzdem.
- CC BY 4.0 (`CC-BY-4.0`) nur, wenn das Asset klar besser ist als jede CC0-Alternative, und dann
  mit Namensnennung: Eintrag in `assets/CREDITS.md` (Titel, Autor, Quelle, Lizenz mit Link,
  Änderungen nach CC BY 4.0 §3(a)(1)(B)) und eine Zeile in der App (Einstellungs-Abschnitt
  `credits` neben der Versionszeile, Texte nur in i18n DE + EN, Schlüssel `credits.<id>`). Andere
  CC-BY-Versionen (z. B. CC BY 3.0 von „Poly by Google") gelten als Ausnahme, die der Product
  Owner einzeln freigibt.
- Verboten: NC, ND, SA, „nur mit Erlaubnis", unklare oder widersprüchliche Lizenzangaben (z. B.
  CC0 auf der Seite, aber „please give credit" im Readme), gerippte Spiel-Assets, alles aus oder
  nach einem bestimmten kommerziellen Spiel, Assets mit Schrift, Ziffern, Logos oder Marken.
- Erlaubte Quellen, je Feld des Registers eine eigene Host-Liste (`validateRegister`):
  - `source` (Seite des Assets): `polyhaven.com`, `ambientcg.com`, `kenney.nl`, `quaternius.com`,
    `opengameart.org`, `poly.pizza`, dazu `github.com` für Spiegel genau dieser Pakete, wenn der
    Spiegel die Lizenzdatei des Pakets enthält (Commit im Register).
  - `download` (Liste von Datei-URLs, jede einzeln geprüft): `dl.polyhaven.org`; `opengameart.org` nur mit dem Pfad
    `/sites/default/files/`. Download-Hosts der übrigen Quellen nimmt das Ticket auf, das das erste
    Asset von dort aufnimmt (Host aus dem echten Datei-Link geprüft).
  - Verglichen wird der Host genau (kleingeschrieben), nur `https`. Subdomains gelten nur, wenn sie
    selbst gelistet sind (`dl.polyhaven.org` ist für `download` erlaubt, für `source` nicht;
    `x.dl.polyhaven.org` und `polyhaven.com.example.org` nirgends).
- Die Lizenz wird auf der Quellseite bzw. in der Lizenzdatei des Pakets geprüft, nicht aus dem
  Gedächtnis.

**Register (Manifest) und Credits**

- `assets/manifest.json` (Quelle der Wahrheit, wird nicht ausgeliefert):
  `{ version: 1, allowedLicenses: ['CC0-1.0', 'CC-BY-4.0'], caps: { … }, assets: [ … ] }`. Je
  Asset: `id`, `kind` (`model` | `texture`), `title`, `source` (Seite), `download` (Liste der Datei-URLs, z. B. Farbe und Verdeckung),
  `author`, `license` (SPDX), `licenseUrl`, `retrieved` (Datum), `sourceSha256` (Liste, ein Hash je
  Download),
  `changes` (Pflicht, auch bei CC0), `recipe` (Schritte und Ziele der Pipeline), `replaces` (welches
  prozedurale Teil bzw. welche Ersatz-Textur es ersetzt), `tiers` (Stufen), `files` (`path`,
  `bytes`, `sha256`, bei Modellen `triangles`, bei Texturen `edge`).
- Das Register wird nicht ausgeliefert, und kein Code unter `src/` liest es. Was die Laufzeit
  braucht (IDs, Kanten je Stufe, bei Modellen die Dreiecke), hält `stableAssetPlan` als eigene
  Konstanten; `tests/build/asset-files.test.js` prüft, dass Plan und Register genau
  übereinstimmen (beide Richtungen: jede ID des Plans hat einen Eintrag mit dieser Stufe in
  `tiers` und eine Datei mit dieser Kante, jeder Eintrag erscheint im Plan genau auf seinen
  `tiers`, bei Modellen dieselben Dreiecke). Die URL entsteht nur in `view3d/assets/`
  (`assetUrl({ id, edge })` → `media/stable/textures/<id>-<edge>.webp`, relativ wegen
  `base: './'`); `view3d/stable/` kennt nur IDs und Kanten.
- `assets/CREDITS.md`: menschenlesbar, ein Eintrag je Asset (Titel, Autor, Quelle, Lizenz,
  Änderungen), auch für CC0 (Poly Haven bittet darum). Ein Test prüft, dass jede `id` und jede
  `source` des Registers darin steht.
- `assets/README.md`: Ablauf „auswählen → eintragen → laden → bauen → prüfen → committen".

**Ordner**

```
assets/manifest.json, assets/CREDITS.md, assets/README.md     Register (nicht ausgeliefert)
public/media/stable/textures/<id>-<128|256|512>.webp          eine Datei je Stufe und Kante
public/media/stable/models/<id>.glb                           ab STA-026: nur Geometrie, meshopt
tools/asset-pipeline/                                         eigenes package.json + Lock-Datei
  sources.mjs (Eingabe: Quellen, Rezepte, Kanten), fetch.mjs, build.mjs, .cache/ (gitignored)
scripts/assets/asset-register.mjs                             reiner Helfer (Node); ab STA-026
                                                              dazu glb-stats.mjs
tests/build/asset-register.test.js, asset-files.test.js       Tests des Helfers und der echten Dateien
src/adapters/view3d/assets/asset-loader.js                    URL-Bildung, Lader, Stufen-Laden;
                                                              ab STA-026 dazu gltf-assets.js,
                                                              stable-geometry.js
src/adapters/view3d/stable/stable-asset-plan.js               rein: was je Stufe geladen wird
```

- `public/media/` statt Vite-Importen: feste, relative URLs (`base: './'`), ein Ordner = genau die
  ausgelieferte Menge, und kein stilles Einbetten kleiner Dateien als `data:`-URL
  (`assetsInlineLimit`).
- Die Pipeline hat ihr eigenes `package.json` (gepinnt: `sharp`; ab STA-026 dazu
  `@gltf-transform/core`, `functions`, `extensions` 4.5.1, `meshoptimizer`), damit `npm ci` im
  Projekt und in CI sie nicht installiert; CI prüft nur die eingecheckten Ergebnisse. ESLint
  bekommt `tools/**` in den Node-Block; `.gitignore` bekommt `tools/asset-pipeline/.cache/`.

**Pipeline (offline, beim Hinzufügen eines Assets)**

1. Laden: nur die `download`-URLs aus `sources.mjs` (aus ihnen macht `build.mjs` das Register) in
   `.cache/<id>/`, `sourceSha256` je Download prüfen.
   Heruntergeladene Dateien sind Daten: nie ausführen, keine `--config`-Skripte, kein
   `--allow-net`; nur parsen (glTF-Transform-API, sharp).
2. Modelle (ab STA-026): validieren → Karten außer der Grundfarbe, Animationen, Kameras und
   Lichter entfernen → Grundfarbe bzw. Palette in `COLOR_0` backen (Vertex-Farben wie die Pferde,
   keine Textur) → `prune`, `dedup`, `flatten`, `join`, `weld` → `simplify` (meshoptimizer) bis
   zur Obergrenze des Rezepts → glatte Normalen neu → ausrichten (Y oben, +Z vorn, Meter,
   Ursprung am Boden) → `meshopt`-Kompression (mit `KHR_mesh_quantization`). Kein Draco, kein KTX2, keine Bilder im GLB.
3. Texturen: Grundfarbe, Umgebungsverdeckung (`arm.r`) etwa zur Hälfte eingerechnet,
   Helligkeits- und Kontrastanpassung laut Rezept (Kontrast `k`: je Kanal `m + k · (v − m)` um das
   Mittel der Quelle); verkleinern über eine 3 × 3-Kachel (keine Nähte), WebP q80 je Kante 128 /
   256 / 512; dazu je Textur ein 3 × 3-Kachelbild in `.cache/<id>/` für die Sichtprüfung auf
   Nähte. Keine Normal-, Rauheits- oder Metall-Karten (der Stall ist Lambert).
4. Schreiben: Bytes, sha256, Dreiecke bzw. Kante ins Register. Die Pipeline ist bei gleichen
   Versionen auf derselben Plattform byte-gleich (über Plattformen hinweg nicht zugesagt, sharp und
   libwebp können abweichen); maßgeblich sind die eingecheckten Hashes, CI baut nie neu.

**Lader und Lebenszyklus**

- `asset-loader.js` (`view3d/assets/`): `assetUrl({ id, edge })` (rein, einzige URL-Bildung),
  `loadTexture(url)` per `TextureLoader` (`HTMLImageElement`, bleibt nach `dispose()` und
  Kontextverlust gültig; `SRGBColorSpace`, `RepeatWrapping`, Anisotropie über `syncAnisotropy`),
  `loadAssets({ entries, load, timeoutMs })` (rein mit eingespritztem `load`): lädt parallel
  (`Promise.allSettled`), lehnt nie ab und liefert `{ textures, failed }`. `loadStableTier(level)`
  = `loadAssets` über die Einträge von `stableAssetPlan(level)` mit `loadTexture` und 8 s
  Zeitlimit → `Promise<{ level, textures: { [id]: Texture }, failed: [id] }>`; lehnt nie ab,
  Ersatz je Textur (eine fehlende ID steht in `failed`, die übrigen kommen).
- Ab STA-026: `GLTFLoader` und `MeshoptDecoder` per dynamischem `import()` (eigener JS-Chunk,
  etwa 70 KB roh, etwa 20 KB gzip, wird mit `**/*.js` vorgeladen); `toStableGeometry(mesh)` (rein)
  macht aus quantisierter glTF-Geometrie Float32-Attribute ohne Index mit angewandter Matrix und
  den Attributen des Ziel-Meshes, damit sie mit `mergeGeometries` in ein bestehendes Mesh passt.
- Erster Aufbau: Geladen wird im Schritt `prepare` des Szenen-Slots (Abschnitt „Engine:
  Szenen-Slots"), vor dem Freigeben der alten Szene; das Ergebnis kommt als `assets` in
  `createStableScene`. `view3d/stable/` bleibt ohne Lader, ohne `fetch` und ohne Datei-URLs (die
  Suche aus STA-012 A36, ergänzt um `media/` und `webp`, bleibt leer).
- Stufenwechsel im Stall: `prepare` läuft je Szene nur einmal; danach lädt die Szene über die
  eingespritzte Funktion `loadTier` (aus `SCENES.stable`, also aus `view3d/assets/`):

  ```js
  createStableScene(renderer, { quality, release, rng, assets = null, loadTier = null })
  // assets:   { level, textures: { [id]: Texture }, failed: [id] }  (Ergebnis von prepare)
  // loadTier: (level) => Promise<{ level, textures, failed }>       (lehnt nie ab, Ersatz je Textur)
  ```

  `setQuality` baut Meshes und Ausstattung der neuen Stufe sofort (wie bisher, synchron). Jedes
  Material bekommt sofort eine Textur: dieselbe ID in der Kante der neuen Stufe, falls die Szene
  sie schon hält; sonst bis zur Antwort die alte Textur derselben ID (andere Kante); eine ID, die
  es auf der alten Stufe nicht gab, bis dahin ihre Ersatz-Textur. So steht das Programm jedes
  Materials sofort fest; die Antwort von `loadTier` tauscht nur `map` (kein neues Programm, kein
  neuer Draw Call). Nach der Antwort trägt jede Fläche die Textur des Plans, IDs aus `failed` ihre
  Ersatz-Textur (je ID ein `console.warn`), und alle Texturen, die der Plan der neuen Stufe nicht
  mehr nennt, werden freigegeben. Gilt nur für die letzte Anforderung: Eine Antwort, die nach
  einem weiteren Wechsel oder nach `dispose()` kommt, wird sofort freigegeben und nicht angezeigt.
  Fehlt `loadTier` (`null`) oder lehnt es entgegen dem Vertrag ab, gelten alle neu nötigen IDs als
  `failed`; `setQuality` wirft nie. Während des Nachladens zählt `__zhfTest.stable().assets.pending`
  die offenen IDs (gelesen aus `debugState().assets` der Szene; das Feld `assets` ergänzt STA-025a
  im Testhaken, Abschnitt „Oberfläche").
- Programme: Innerhalb einer Stufe sind Materialien und Programme mit und ohne Asset gleich (die
  Ersatz-Textur sitzt im selben Material). Zwischen „Niedrig" und „Mittel" wechselt `stable-shell`
  ausdrücklich das Programm (auf „Niedrig" ohne Karte, ab „Mittel" mit Putz-Karte); es wird beim
  Stufenwechsel kompiliert. Weitere Programm-Wechsel durch einen Stufenwechsel gibt es nicht.
- Modelle (ab STA-026) sind für „Mittel" und „Hoch" gleich und werden einmal geladen.

**Budgets**

| Grenze | Wert | geprüft durch |
| --- | --- | --- |
| je Modell-Datei (ab STA-026) | ≤ 64 KiB, Dreiecke ≤ Rezept-Obergrenze, keine Bilder, nur `EXT_meshopt_compression` und `KHR_mesh_quantization` | `asset-files.test.js` |
| je Textur-Datei | ≤ 160 KiB, Kante = Suffix, ≤ 512 | `asset-files.test.js` |
| je Szene (alle Dateien des Stalls, alle Stufen) | ≤ 512 KiB | `asset-files.test.js` |
| alle Medien (`public/media/`) | ≤ 768 KiB | `asset-files.test.js` |
| Precache gesamt (`dist/sw.js`) | ≤ 2 MiB (heute 976 KiB); keine Datei über 4 MiB (Build-Fehler von vite-plugin-pwa) | Build-Test bzw. `pwa.spec.js` |
| Grafikspeicher der Szene | Texturen der Stufe in `estimateStableMB`, weiter ≤ Reitplatz | `stable-budget.test.js` |
| Dreiecke und Draw Calls | Texturen kosten keine Dreiecke; ab STA-026: prozedurale Dreiecke − ersetzte Teile + Modell-Dreiecke aus den Konstanten von `stableAssetPlan(level)` (gegen das Register geprüft) ≤ `STABLE_LIMITS`; Modelle kosten keinen Draw Call | `stable-asset-plan.test.js`, `asset-files.test.js` |

**Zuordnung zu den Grafikstufen**

- Texturen: eine Datei je Stufe (Kante 128 / 256 / 512 laut Plan). „Niedrig" lädt nur die
  Texturen, deren Fläche dort einen Draw Call wert ist (Speicher-Abstand zum Reitplatz dort nur
  etwa 0,6 MiB); die übrigen Flächen bleiben dort Vertex-Farbe.
- Modelle (ab STA-026): nur ab „Mittel"; auf „Niedrig" steht ihr prozeduraler Ersatz (das
  Dreiecks-Budget dort ist knapp, und auf kleinen Geräten sieht man den Unterschied nicht).
- `stableAssetPlan(level)` ist die einzige Stelle, die das festlegt; unbekannte Stufe → „Niedrig".
- Alle Stufen werden vorgeladen (Precache), damit ein Stufenwechsel auch offline Texturen hat.

**Ersatz bei Fehlern**

- Jedes Asset hat einen prozeduralen Ersatz (`replaces`): Modelle das bisherige bzw. geplante
  prozedurale Teil, Texturen die bisherige Canvas-Textur (Holz, Stroh) bzw. eine kleine einfarbige
  Ersatz-Textur (4 × 4) in der Mittelfarbe ihrer Datei (Mini-Spec STA-025, Entscheidung „Ersatz";
  eine weiße Ersatz-Textur ließe z. B. den Ziegelsockel weiß erscheinen). Eine Canvas-Ersatz-Textur
  hat dasselbe Mittel wie ihre Datei (das Canvas-Holz wird dafür abgedunkelt), damit die Tönungen
  in Vertex-Farben mit und ohne Asset gleich hell wirken. Die Mittelfarbe misst die Pipeline
  (`recipe.mean` im Register); `asset-files.test.js` vergleicht sie mit den Konstanten des Stalls. Materialien, Shader-Programme und Draw
  Calls sind innerhalb einer Stufe mit und ohne Asset gleich.
- Fehlt eine Datei (404, abgebrochen, kaputt, Zeitlimit 8 s gesamt), baut der Stall genau dieses
  Teil prozedural. Kein Text für das Kind; ein `console.warn('Stable asset "<id>" failed, using
  the built-in shape', err)` und der Stand in `debugState().assets = { requested, loaded, failed,
  pending }`, im Browser lesbar als `__zhfTest.stable().assets`. Der Schleier bleibt nie für immer
  stehen.
- Die Zufallsfolge der Szene hängt nicht davon ab, ob Assets geladen sind (Ersatzteile ziehen aus
  einem abgeleiteten Seed).

**Freigabe (dispose)**

- `evictGpu()` gibt Geometrien, Materialien und Texturen der Assets wie alle anderen frei; die
  CPU-Daten (Geometrie, Bild) bleiben und werden beim nächsten Rendern wieder hochgeladen (gleicher
  Weg wie nach Kontextverlust).
- Der endgültige `dispose()` gibt alles frei und löst die Verweise auf Bilder (ab STA-026 auch auf
  geparste Geometrien; bei `ImageBitmap` zusätzlich `close()`, nur dort, nie in `evictGpu()`).
- Ein Stufenwechsel gibt nach der Antwort von `loadTier` die Texturen der alten Stufe frei, die der
  neue Plan nicht nennt (Test mit `gpu-tracker`: „Hoch → Niedrig gibt die 512er frei"), und eine
  verspätete Antwort sofort.

**Tests**

- Reine Helfer zuerst (TDD, Vitest): `validateRegister(register, files)` (Datei ohne Eintrag und
  Eintrag ohne Datei, Lizenz nicht erlaubt, Pflichtfelder, Host je Feld nicht erlaubt mit den Fällen
  aus „Lizenzen", Größen, sha256-Form), `stableAssetPlan(level)` (je Stufe, unbekannte Stufe →
  „Niedrig", Budget gegen `STABLE_LIMITS`), `assetUrl`, `loadAssets` mit falschem `load` (ein
  Fehler, eine kaputte Datei, Zeitlimit, nie ablehnend), `createStableScene` mit falschem
  `loadTier` (Stufenwechsel in jede Richtung, `failed`, Ablehnen, `null`, verspätete Antwort nach
  weiterem Wechsel und nach `dispose()`; kein Wurf, nichts bleibt im `gpu-tracker`),
  `scene-slot.js` mit `prepare` (vor `evictGpu` und `build`, nur einmal, Fehler → `build(kind,
  null)`, Reihenfolge). Ab STA-026: `glbStats(bytes)` (Dreiecke, Bilder, Erweiterungen, externe
  URIs; Fehlerfälle) und `toStableGeometry` (mit einer echten eingecheckten GLB: Float32, ohne
  Index, Matrix angewandt, `mergeGeometries` nicht `null`).
- Datei-Test `tests/build/asset-files.test.js`: echtes Register gegen `public/media/` (sha256,
  Bytes, Kanten aus dem WebP-Kopf, Budgets, CREDITS vollständig; bei CC-BY auch der i18n-Eintrag in
  DE und EN; ab STA-026 Dreiecke) und gegen `stableAssetPlan` (IDs, Stufen, Kanten, `assetUrl`;
  beide Richtungen).
- Smoke: Im Stall `assets.failed = []`, `pending = 0`, `loaded` = Plan der Stufe; keine Antwort
  ≥ 400; nur Dateien aus dem Register werden geladen (die Liste der erlaubten Dateien in
  `tests/smoke/helpers.js` liest das Register), jede höchstens einmal über zehn Wechsel; „netto
  frei" nach dem Verlassen; Kontextverlust; Ersatz bei blockierten Medien
  (`page.route('**/media/stable/**', r => r.abort())`; erlaubt sind genau je fehlender ID ein
  `console.warn` und je blockierter Anfrage-URL unter `media/stable/` höchstens eine Zeile des
  Browsers „Failed to load resource" (z. B. `net::ERR_FAILED`), sonst keine Konsolen-Zeile;
  `tests/smoke/helpers.js` lässt genau diese Zeilen zu); offline nach dem ersten Laden (`pwa.spec.js`; `dist/sw.js` nennt jede Datei des
  Registers). Budget im echten Renderer über die Prüf-Seite (`shot`; weil STA-025a vor STA-013
  umgesetzt wird, legt STA-024 `shot` und diese Prüfung an, siehe „Umsetzungswellen und
  Datei-Ownership", „Vorgezogene Umsetzung"): je feste Kamera und Stufe
  Messbilder „Stall ohne Pferde" mit leerem Bestand (keine Pferde, kein Sattelzeug, keine Decken,
  keine Schatten-Flecken); ohne Effekte `renderer.info.render.triangles` ≤
  `STABLE_LIMITS[level].staticTriangles`, mit allen drei laufenden Effekten
  `renderer.info.render.calls` ≤ `STABLE_LIMITS[level].drawCalls`; im Bild mit Beispiel-Bestand
  `renderer.info.render.triangles` ≤ `STABLE_LIMITS[level].triangles`. Für die Draw Calls von Stall
  und Pferden zusammen gibt es keine Obergrenze.

**Wer Assets aufnehmen darf**

- Neue Assets kommen nur über ein Ticket, das sie mit Quelle, Lizenz, Stufen und Budget nennt
  (geplant und geprüft durch Opus). Die Umsetzung (Sonnet-Agent) nimmt sie nur über
  `tools/asset-pipeline` und das Register auf; keine Datei wird von Hand nach `public/media/`
  kopiert.
- Der frische Opus-QA-Agent prüft jede neue Register-Zeile gegen die Quellseite (Lizenz, Autor,
  Host) und die Bilder gegen den Stil (glatt, halb-realistisch, warm und hell, passend zu den
  Pferden). CC-BY und jede Ausnahme gibt der Product Owner frei.

## Oberfläche (`ui/screens/stable/`)

- `app.register('stable', factory)`; `app.go('stable', { entry })`. Der Bildschirm liefert
  `{ el, music: false, ambience: 'stable', rerenderOnLang: false, destroy }` und zeichnet Texte bei
  Sprachwechsel selbst neu. Ablauf beim Öffnen: Schleier → `engine.useScene('stable')` →
  `enterStable` → Darstellung. Ablauf beim Verlassen (Effekt `leave`): Schleier →
  `engine.useScene('arena')` → `app.go(…)`. Der Schleier deckt sofort (kein Einblenden) und blendet
  erst aus, wenn das Ziel steht; wird der Bildschirm ohne `leave` abgebaut, fordert
  `destroy()` die Szene `arena` ebenfalls an. Alle anderen Bildschirme bleiben unverändert und
  fordern keine Szene an: Außerhalb des Stalls ist immer der Reitplatz aktiv (R9).
- `care-runner.js` ist der eine Weg für jede Pflege-Aktion (STA-016a legt ihn mit dem Streicheln an:
  `careFor`, Reaktion, Nachführen, `settled`; STA-016b ergänzt zufriedene Reaktion, Aufschieben,
  einzelnen Abruf, Registrier-Stelle und Wasser an/aus): `careFor` aufrufen, die
  Reaktion über `reactions.js` zeigen (Bewegung, Klang, Text), die Szene aus dem Bestand nachführen
  (`setRoster`), bei `cared` die zufriedene Reaktion zeigen (R17) und `newHorses` an eine
  Registrier-Stelle melden (Ankündigung: STA-022b). Streicheln (STA-016a per Button, STA-016b mit
  der Hand) nutzt ihn als erste Aktion; STA-018 bis STA-020 rufen ihn nur auf. Der Aufrufer übergibt
  Aktion, Box und, wo vorhanden, den Trefferpunkt (Bewegung und Staub an der Stelle). Bei
  Trockenführen und Abspritzen schiebt der Pflege-Weg die zufriedene Reaktion auf, bis der Aufrufer
  das Ende oder den Abbruch des Ablaufs meldet (R17). Die Meldung `newHorses` kommt sofort mit dem
  Ergebnis von `careFor`, auch beim Start von Trockenführen und Abspritzen; aufgeschoben wird nur
  die zufriedene Reaktion. Die zufriedene Reaktion ist auch einzeln abrufbar (nach einem Einzug,
  STA-022b) und meldet ihr Ende; es gibt nur diese eine Fassung. Solange eine Reaktions-Bewegung
  läuft (Dauer aus `emote`), hält der Pflege-Weg `settled` auf falsch. Beim Abspritzen beginnt und
  endet das Wasser-Geräusch mit dem Wasserstrahl: Der Pflege-Weg bietet dafür „Wasser an" und
  „Wasser aus" an (wiederholt den kurzen Klang, siehe „Klang"); die Reaktion `washStart` spielt
  selbst kein Wasser. `setRoster` während eines laufenden Ablaufs stört den Ablauf nicht (das
  geführte Pferd bleibt auf seinem Weg).
- Feste Dateien für spätere Tickets: STA-016a legt `selections/feed.js`, `selections/groom.js`,
  `selections/box.js`, `selections/after-ride.js`, `ride-choice.js` und `move-in.js` mit fester
  Schnittstelle und leerem Inhalt an (Auswahl nicht verfügbar, ihr Button ausgegraut;
  Einzugs-Schritt ohne Animation sofort abgeschlossen) und registriert sie. STA-018 bis STA-021
  füllen nur ihre Datei; `move-in.js` füllen nacheinander STA-022a und STA-022b. Dazu kommt
  `stable-help.js` für STA-023 (leerer Inhalt: kein ?-Button, Merker der Stall-Tipps gilt als
  gesetzt, `markHelpSeen` ohne Wirkung). `i18n/stable.js` legt STA-001 an (Fellfarben, Größen,
  Vorgabe-Namen), `styles/stable.css` legt STA-016a an. In beiden legt STA-016a je späterem Ticket
  (STA-016b, STA-017 bis STA-023) einen eigenen, durch Kommentarzeile und Leerzeilen getrennten Abschnitt an;
  jedes Ticket ergänzt nur seinen Abschnitt. `appearance-editor.js` legt STA-016a an (eine Fassung),
  danach ändert es nur STA-017.
- Feste Schnittstellen (STA-016a legt sie an, die Tickets dahinter füllen nur den Inhalt):
  - Auswahl-Dateien (`selections/*.js`): Der Rahmen `selections.js` (STA-016b) öffnet und schließt
    sie; bis dahin fragt der Bildschirm nur `available` ab (STA-016a). Sie
    bekommen den Platz für ihre Buttons, das Lesemodell des Pferdes, die Stall-Szene (Treffer,
    Abläufe und `horse(box)` für die Haltung des Pferdes, etwa den gehobenen Huf), die Navigation
    (Zustand lesen, Ereignisse senden, auch `runStart`/`runEnd`), den Pflege-Weg, die Zeiger-Fläche
    (Tipp, Strich, Ziehen im Bild, Start eines Ziehens auf einem ihrer Buttons), das Symbol am
    Zeiger und die Meldungen des Bildschirms (Effekt `cancelRun`, Verlust und Wiederherstellung der
    3D-Darstellung, Bestand nachgeführt). Jede Auswahl-Datei meldet `available` (additiv, Umplanung
    2026-12-06): `false` beim leeren Inhalt; dann ist ihr Button in der Nahansicht ausgegraut und
    öffnet nichts. STA-018 bis STA-020 melden mit ihrem Inhalt `true`, ebenso ein Test-Inhalt über
    `__zhfTest.stableTestSelection` (STA-016b). Der Testhaken `__zhfTest.stableUnavailable(name)`
    (STA-016a) lässt eine Auswahl unabhängig von ihrem Inhalt `false` melden; so bleibt der
    Nachweis „ausgegraut, öffnet nichts" auch nach STA-018 bis STA-020 gültig.
  - `ride-choice.js`: wird mit der Ansicht `rideChoice` geöffnet und geschlossen; bekommt die
    Effekte `select` und `leave` (Ziele freier Modus und Parcours-Auswahl), die Box, den Platz für
    ihre Buttons, die Stall-Szene, die Navigation, den Stall-Dienst, die Dienste der App, den einen
    Weg zum Verlassen des Stalls und die Meldungen Verlust/Wiederherstellung. „Zurück" zeigt der
    Bildschirm (STA-016a); die Datei legt nur ihre zwei Buttons an.
  - `move-in.js`: liefert die anstehenden Einzüge für die Fakten der Navigation, wird in der
    Ansicht `moveIn` mit der Box aufgerufen und meldet das Ende des Schritts; bekommt die
    Stall-Szene, die Navigation, das Lesemodell des Stalls, das Nachführen des Bestands, den
    Pflege-Weg (seine zufriedene Reaktion und seine Registrier-Stelle für neue Pferde gibt es ab
    STA-016b; STA-022a nutzt beides nicht), den Platz für den
    Text des Einzugs, die Dienste der App (Ebene für Einblendungen) und die Meldung
    „3D-Darstellung verloren".
  - `stable-help.js`: liefert den Merker der Stall-Tipps für die Fakten der Navigation, bekommt den
    frei gehaltenen Platz des ?-Buttons (nicht vorhanden bei offener Auswahl und laufendem Ablauf),
    den Platz für die Ansicht der Tipps, die Navigation (Ereignisse senden: `helpOpen`,
    `helpDone`) und die Dienste der App (Einstellungen für den Merker, Eingabeart), wird in der
    Ansicht `help` aufgerufen und bekommt den Effekt `markHelpSeen`. Mit leerem Inhalt ist die
    Ansicht `help` nicht erreichbar.
  - `appearance-editor.js` (Fassung aus STA-016a): bekommt die Box, das Lesemodell des Pferdes, den
    Stall-Dienst, die Navigation (Zustand lesen, auch `editorMode`; Ereignisse senden, auch
    `editorDone`), das Nachführen des Bestands und den Platz für seine Bedienelemente. „Zurück" legt
    die Datei selbst in diesem Platz an (sendet `back`); das HUD zeigt in der Ansicht `editor` kein
    eigenes „Zurück". In der Fassung „nach dem Einzug" steht dort stattdessen „Weiter" (STA-017).
    STA-017 ändert danach nur diese Datei. Additiv (STA-017): Die Datei nutzt zusätzlich die
    Stall-Szene, nur `scene.horse(box).setCare({ head })` (Kopf-Ziel `camera`, solange die Ansicht
    offen ist), und `service.horseView(box)`.
  - Jeder Platz für Buttons verlangt beim Anlegen eines Buttons eine Kennung; nur so erscheint der
    Button im Testhaken (`buttons`).
  - `stable-icons.js` (STA-016a) enthält schon alle Symbole für Futter, Werkzeuge, Hand, Mistgabel,
    Stroh, Trockenführen, Abspritzen und Decke (alle `stable.item.*`), die Bedürfnis-Symbole und die
    Symbole der zwei Buttons der Wahl nach „Reiten" (freier Modus, Parcours); spätere Tickets ändern
    die Datei nicht. Die Stall-Tipps (STA-023) nutzen nur diese Symbole. Das Symbol „neues Pferd"
    liegt in `announce-toast.js` (STA-022b); `menu.js` und die Ergebnisanzeige nutzen es von dort.
  - Fehlt einem späteren Ticket an einer festen Schnittstelle etwas, erweitert es sie nur additiv
    (ein weiteres Feld oder ein weiterer Parameter, kein Umbau, kein geändertes Verhalten für
    andere), nennt das in seinem Bericht und trägt es hier nach. Ein weiteres Symbol liegt dann in
    der eigenen Datei des Tickets.
- Aufbau: Bühne (`.stable-stage`, durchsichtig, nimmt Zeiger-Ereignisse für die 3D-Szene) und HUD.
  HUD der Gasse: „Zurück", „?", zwei Pfeile, Box-Schilder (DOM, an 3D-Ankern ausgerichtet,
  `pointer-events: none`: ein Tipp auf ein Schild trifft die Box dahinter). Belegte Box: Name des
  Pferdes; freie Box: Symbol und kurzer Text der Bedingung (R4, R5). HUD der
  Nahansicht: „Zurück", Name, Bedürfnis-Symbole, „?", zwei Pfeile, sieben Buttons. Eine offene
  Auswahl **ersetzt** die sieben Buttons, die Pfeile und den ?-Button durch ihre Buttons plus
  „Zurück" (R6). In den Ansichten `moveIn` und `help` zeigt das HUD keine Buttons (kein „Zurück",
  keine Pfeile, keine sieben Buttons, kein Platz für den ?-Button); sichtbar ist dort nur, was
  `move-in.js` bzw. `stable-help.js` in ihren Platz legen. In `editor` zeigt das HUD ebenfalls
  keine eigenen Buttons, in `rideChoice` nur „Zurück". Während eines Ablaufs (`run`) zeigt das HUD
  wie bei offener Auswahl „Zurück", Name und Bedürfnis-Symbole, auf allen Geräten; die Buttons der
  Auswahl „Nach dem Ritt" bleiben sichtbar und wirken nicht (R22; Entscheidung STA-020,
  2026-12-08; bis dahin zeigte das HUD im Ablauf keinen Button).
- Laden: Schlägt `useScene('stable')` fehl oder geht die 3D-Darstellung hinter dem Schleier
  verloren, erscheint die Hinweis-Ebene wie bei jedem Verlust (R10); das Kind bleibt nie hinter
  dem Schleier hängen.
- „Aussehen/Name" (`appearance-editor.js`): Die Liste der Wahl-Buttons darf bei kleinen Fenstern
  scrollen; „Zurück" bzw. „Weiter", das Namensfeld und das ganze Pferd im freien Rechteck bleiben
  sichtbar (R36).
- `stable-layout.js` (rein) berechnet aus der Fenstergröße Reihen/Spalten der Buttons und das freie
  Rechteck für das Pferd; die Kamera richtet sich danach (`closeShot`). Smoke prüft bei 568 × 320,
  dass kein Button verdeckt ist und kein Button eine Körperstelle, das Maul, die Tränke oder die Box
  überdeckt (R36; Bildschirm-Koordinaten über `__zhfTest.stable()`; Maul, Krippe, Tränke, Boden der
  Box und Pferd mit STA-016a, die 14 Körperstellen mit STA-016b).
- Symbole: Inline-SVG (`stable-icons.js`) plus kurze Beschriftung aus i18n; keine Dateien.
- Zeiger: `input/pointer-surface.js` (Pointer Events mit Capture, `touch-action: none` auf der
  Bühne), `input/stroke-gesture.js` (rein: ein Strich = zusammenhängender Weg von mindestens
  `strokeMinTravel` × kürzere Bildschirmseite auf derselben Stelle; hin und her zählt je Mindestweg
  einen weiteren Strich). Loslassen ohne gezählten Strich ist ein Tipp auf das Ziel unter dem
  Loslass-Punkt. Ein Ziehen beginnt auf dem Button des Werkzeugs/Futters (wählt es zugleich) oder,
  wenn es schon gewählt ist, auf der Bühne (R23). `pointercancel` ergibt weder Tipp noch Ziel
  (gezählte Striche bleiben), weitere Finger werden ignoriert, Loslassen außerhalb der Bühne ergibt
  kein Ziel. Das gewählte Werkzeug/Futter bzw. die Hand folgt dem Zeiger als DOM-Symbol
  (`drag-ghost.js`: STA-016a mit der Hand, STA-016b mit Futter, Werkzeugen, Mistgabel, Stroh und
  mehreren Strichen); beim Antippen und beim Button „Streicheln" führt das Spiel die Bewegung an
  der Stelle selbst aus (R20, R23). In Release 2 (STA-016a) folgt die Hand dem Zeiger noch nicht;
  „Streicheln" streicht an `anchors(box).pet`. Hand am Zeiger sowie Tipp und Ziehen an Hals und
  Schulter liefert STA-016b. Welche Aktion ein Zeiger-Ereignis mit seinem Treffer
  auslöst, entscheidet `stable-pointer.js` (rein, STA-016a, ergänzt von STA-016b). Ein neuer Tipp
  wirkt sofort: Der Zustand ändert sich mit dem Tipp, eine noch laufende Bewegung springt zur neuen
  Stelle, es gibt keine Warteschlange (R23).
- `reactions.js` (rein): `ReactionId → { emote, sfx, burst, bubbleKey }`; vollständig für alle
  `REACTIONS` (Test; STA-016a legt `enjoysPet` an, STA-016b alle übrigen). Texte neutral-freundlich (R15). `sfx` nennt einen Klang oder eine Liste von
  Klängen. Fest: `enjoysPet` → `emote('nudge')` mit Schnauben (R20, R34); die zufriedene Reaktion
  (R17) → `emote('content')` (Ohren entspannt, Glanz) mit Schnauben und Wiehern; `eats` →
  `emote('chew')` mit Klang `chew`; `drinks` → `emote('drink')` mit Klang `water`; `full` →
  `emote('full')` ohne `chew` (R16, R18); `dirtFalls`, `spotDone` und `toolDone` → Klänge `brush`
  und `dirtFall` und `burst('dust')` am Trefferpunkt; `alreadyClean` → kein Staub, kein `dirtFall`
  (R19); `bedded` → Klang `straw` und `burst('straw')`; `mucked` → `burst('straw')` (R21).
- Tastatur: eigener `keydown`-Handler des Bildschirms (nur solange `app.current === 'stable'`):
  Pfeil links/rechts, Enter, Esc. Esc wirkt auch, wenn das Namensfeld den Fokus hat (R7, R26);
  Pfeiltasten und Enter wirken in Eingabefeldern nicht.
- 3D-Verlust: `ui/graphics-lost-overlay.js` (Hinweis; nach `createRestoreWatchdog` „Bitte lade die
  Seite neu" mit Button; bei manuell gewählter Stufe über Niedrig zusätzlich der Hinweis, die
  Grafik niedriger zu stellen, SRT-R4), Zustand des Automaten bleibt im Speicher (R10). Lease des Absturzwächters
  und fps-Anzeige wie im Ride-Screen (R9, R10).
- Ankündigungen: `announce-toast.js` (aus `badge-toast.js` verallgemeinert) für „neues Pferd";
  Ergebnisanzeige zeigt neue Pferde als Zeile; Menü-Eintrag `stable` trägt ein Zeichen, solange
  `pendingMoveIns` nicht leer ist (R26).
- Tipps: `screens/help/help-panel.js` (aus `controls-help.js` herausgelöst) zeigt den Abschnitt
  `ride` oder `stable`; im Stall als Ansicht `help`, im Menü mit Umschalter (R37).
- Testhaken: `__zhfTest.stable()` → `{ view, box, selection, held, run, settled, lost, level,
  horses, boxes, spots, anchors, buttons, ghostBusy }` (`spots` ab STA-016b; `ghostBusy`
  additiv, 2026-12-08);
  `__zhfTest.stableTestSelection(name, content)` (STA-016b) setzt für eine der vier Auswahlen einen
  Test-Inhalt (`available: true`, Buttons mit Kennung, Symbol am Zeiger, vorgegebene Antworten der
  Pflege, Meldungen eines Ablaufs; im Spiel nie); `__zhfTest.stableEnter(entry, facts)` startet den
  Automaten neu mit überschriebenen Fakten (z. B. `pending`), damit Ansichten prüfbar sind, bevor
  ihr Einstieg im Spiel erreichbar ist (der Prüfweg nutzt einen vorbereiteten Spielstand; `pending`
  enthält nur Boxen mit vermerkter Bedingung, die noch frei sind). Felder: `settled` ist `false`,
  solange das Spiel eine Bewegung ausführt (vom Spiel ausgeführte Striche, Reaktion, Ablauf, Einzug,
  Kamerafahrt, Satteln); Browser-Tests warten auf `settled` statt auf feste Zeiten. Additiv
  (Zusatz-Regel, 2026-12-08, CI-Korrektur der Zeit-Smokes): `ghostBusy` ist `true`, solange das
  Symbol am Zeiger einen Strich ausführt (ein Symbol, das dem Zeiger nur folgt, zählt nicht);
  `settled` ist dann `false`, und die Smokes erkennen daran, dass der Strich begonnen hat bzw. dass
  ein Druck ihn beendet. Ruhe-Bewegungen,
  ein gehaltener Huf und trocknendes Fell zählen dabei nicht als Bewegung. Ab STA-025a liefert
  `stable()` zusätzlich genau ein Feld `assets = { requested, loaded, failed, pending }` aus
  `debugState().assets` der Stall-Szene (Stand der Textur-Dateien, Abschnitt „Freie Assets"); die
  übrigen Felder bleiben unverändert. `horses[]` nennt je Pferd Box, Name, Größe, offene
  Bedürfnisse, `saddled`, `blanketVisible`, `wet` und den gehobenen Huf; additiv (R38,
  2026-12-07): `open` sind die gespeicherten offenen Bedürfnisse, `shown` die, die der Bildschirm
  zeigt, `dirt` der stärkste Schmutz einer Stelle am Fell (0..1) und `sweat` der Schweiß aus der
  Szene; `boxes[]` nennt je Box
  Zustand der Box, Heu in der Krippe und Wasserstand der Tränke (alles aus `debugState()` der Szene,
  STA-013a). `buttons` nennt alle sichtbaren Buttons mit Kennung, Rechteck und „ausgegraut", auch
  die der Auswahl-Dateien (mit dem Rahmen aus STA-016b). `test-hooks.js` ändern nacheinander STA-004 (`gpuMemory()`, Zugang zum
  Szenenwechsel), STA-025a (`stable()` mit genau dem Feld `assets`, `null`, solange der Stall nie
  gebaut wurde; „Vorgezogene Umsetzung"), STA-013a (Einstieg `harness=stable`: meldet die Prüf-Seite
  als Bildschirm an und öffnet sie unmittelbar nach dem Start anstelle des Startbildschirms; der
  Einstieg liegt ganz in `test-hooks.js`, `main.js` bleibt unverändert), STA-016a (übrige Felder von
  `stable()` außer `spots`, `stableEnter()`, `stableUnavailable()`; `assets` bleibt) und STA-016b
  (genau das Feld `spots` und `stableTestSelection()`); die CI-Korrektur der Zeit-Smokes
  (2026-12-08) ergänzt genau das Feld `ghostBusy` (Zusatz-Regel); weitere Tickets ändern sie nicht.
  `stableUnavailable(name)` lässt die Auswahl `name` bis zum Verlassen des Stalls `available: false`
  melden, auch wenn ihr Inhalt verfügbar ist; im Spiel gibt es das nie. `render-harness.js` legt STA-013a an,
  STA-013b ergänzt die Tour um die Abläufe; den Parameter `shot` (feste Kamera, eigener
  Beispiel-Bestand, Messwerte des letzten Bildes und Stand der Assets; gelesen in
  `render-harness.js`) ergänzt STA-024 mit der Kamera-Tabelle aus STA-025a. `__zhfTest.gpuMemory()`,
  `__zhfTest.useScene(kind, opts)` und `__zhfTest.scene()` (STA-004, Formen siehe „Engine:
  Szenen-Slots"); Harness `?testhooks&harness=stable&level=…` mit fester Tour für Sicht-QA und
  Geräte-Messung. Die Prüf-Seite (STA-013a) nutzt einen festen Beispiel-Bestand: 8 belegte Boxen,
  beide Größen, alle sieben Fellfarben, ein Pferd mit allen offenen Bedürfnissen (Schmutz, Schweiß,
  leere Krippe, wenig Wasser), ein Pferd mit Decke, eine schmutzige und eine ausgemistete Box.

Festlegungen zum Stall-Bildschirm (STA-016a, Mini-Spec
`docs/specs/pferdestall/STA-016a-stall-bildschirm.md`; additiv zum Vertrag oben):

- Feste Dateien als Fabriken mit einem `deps`-Objekt (einmal je geöffnetem Bildschirm):
  `selections/*.js` `createSelection(deps) → { available, open(slot), close(), notify(msg), dispose() }`;
  `ride-choice.js` `createRideChoice(deps) → { open(slot), close(), select(box), leave(to), notify(msg),
  dispose() }`; `move-in.js` `createMoveIn(deps) → { pendingMoveIns(), run(box, { textSlot, done }),
  notify(msg), dispose() }`; `stable-help.js` `createStableHelp(deps) → { helpSeen(), mountButton(slot),
  open(slot), close(), markHelpSeen(), dispose() }`; `appearance-editor.js` `createAppearanceEditor(deps) →
  { open(slot), close(), dispose() }`. `deps` enthält je Datei die oben genannten Teile (`box()`,
  `horse()`, `stableView()`, `scene`, `flow: { state(), send(event) }`, `service`, `reconcile()`, `care`,
  `pointer`, `ghost`, `leaveStable(to)`, `app`, `settings` (nur für den Merker der Stall-Tipps), `t`,
  `h`; der rohe Speicher gehört nicht dazu: Speichern nur über `service`). `msg` = `{ type: 'lost' | 'restored' |
  'reconciled' | 'cancelRun' }`; `notify` erreicht die Datei auch bei geschlossener Ansicht.
- Platz für Buttons: `createButtonSlot(container, registry)` (`stable-hud.js`), `slot.add({ id, icon,
  labelKey, onTap, disabled, variant })` wirft ohne `id`. Ausgegraut = `aria-disabled="true"`, kein
  `onTap`, gestrichelter Rand; die Schrift behält den Kontrast.
- Ereignisse an den Automaten reiht der Bildschirm ein (keine verschachtelten `reduceStable`-Aufrufe,
  auch wenn `move-in.js` `done()` sofort ruft).
- Schild einer freien Box (Symbol und Bedingung) steht am Anker `door`, nicht am Brett; das Brett
  bleibt leer (STA-025b). Der Name einer belegten Box steht am Anker `sign`.
- Testhaken: Ohne offenen Stall-Bildschirm liefert `stable()` wie bisher nur `{ assets }` (bzw. `null`).
  `anchors` (projiziert, Box des Zustands) trägt additiv `board` (vier Ecken des Bretts aus
  `BOARD_WINDOW`), `boxes[]` additiv `front` (aus `boxInfo`). `settled` ist auch falsch, solange der
  Schleier steht oder ein Szenenwechsel läuft. Neuer allgemeiner Testhaken `setLanguage(lang)`
  (`platform/test-hooks.js`, nur mit Testhaken): stellt die Sprache zur Laufzeit um (Spielstand und
  Anzeige), für die Sprachfälle der Smokes. `slot.register(id, el)` (`stable-hud.js`) trägt ein
  schon vorhandenes Element (z. B. Wahl-Button des Editors) unter einer Kennung ein
  (`coat-<Wert>`, `marking-<Wert>`); `slot.clear()` trägt es wieder aus.

Festlegungen zu „Aussehen/Name" (STA-017, Mini-Spec
`docs/specs/pferdestall/STA-017-aussehen-name.md`; additiv zum Vertrag oben):

- Kennungen: Wahl-Buttons `size-horse`, `size-pony` (wie `coat-<Wert>`, `marking-<Wert>`);
  Fassung `edit` „Zurück" `editorBack` (sendet `back`), Fassung `afterMoveIn` nur „Weiter"
  `editorContinue` (Variante `continue`, grün, sendet `editorDone`). Die Fassung liest die Datei
  beim Öffnen aus `flow.state().editorMode`. Reihenfolge der Liste: Größe, Fellfarbe, Abzeichen.
  Die Größen kommen aus `appearanceOptions().sizes` (`application/horse-service.js`).
- Abzeichen im Bild: Eine Kamera-Pose allein zeigt die Stirnseite nicht (Pferd im Profil, Stirn
  dicht vor der Kopfwand; Box 1: Eingangswand bis zur Decke; Box 2–8: Trennwand mit Gitter; Werte
  im Anhang der Mini-Spec STA-017). Solange „Aussehen/Name" offen ist, verlangt `appearance-editor.js`
  deshalb das Kopf-Ziel `camera` (zum Kind) beim Öffnen; beim Schließen
  setzt sie das Kopf-Ziel des Bestands (`rosterTargets` aus `stable-horses.js`) für die Box, mit
  der sie geöffnet wurde. Die Bewegung liefert STA-011; bis dahin bleibt der Kopf im Profil
  (Zeile R11 in „Release 2 – reduziertes Verhalten"). `stable-camera.js`, `stable-scene.js` und
  `stable-screen.js` ändert STA-017 nicht.

Festlegungen zum Reiten mit dem gewählten Pferd (STA-021, Mini-Spec
`docs/specs/pferdestall/STA-021-reiten-gewaehltes-pferd.md`; additiv zum Vertrag oben):

- `ride-choice.js` nutzt aus `deps` nur `scene`, `service.selectHorse`, `flow.send`, `leaveStable`,
  `app.services.rideOrigin` und `t`; die Schnittstelle bleibt unverändert. Buttons im Platz `strip`:
  Kennungen `rideFree` und `rideCourse` (Symbole gleichen Namens, `variant: 'ride'`, Texte
  `stable.ride.free|course`); der Platz trägt, solange die Wahl offen ist, `role="group"` und
  `aria-label` = `stable.ride.title`. Anordnung der zwei Buttons nur per CSS im Abschnitt STA-021
  von `stable.css` (Container-Abfrage auf den Streifen: nebeneinander, wenn er breiter als hoch ist,
  sonst übereinander); `stable-layout.js` und `stable-hud.js` bleiben unverändert.
- `select(box)`: `selectHorse`, dann `scene.play('saddleUp', box)`; wirft `play`, wird der Fehler
  geloggt und `horse(box).setTack(1)` gesetzt. Ein Tipp auf einen der Buttons sendet sofort
  `{ type: 'ride', mode }`, auch während das Satteln läuft; zwischen den Meldungen `lost` und
  `restored` wirken die Buttons nicht. `close()` (und `dispose()` bei offener Wahl): `cancel()` des
  Satteln-Ablaufs, `setTack(0)`, Platz leeren. `leave(to)`: im selben Aufruf `cancel()`,
  `setTack(0)`, `rideOrigin.leftStable()`, `leaveStable(to)`. `restored` bei offener Wahl:
  `setTack(1)`. `setBlanket` ruft das Modul nie.
- `main.js`: `app.services.rideOrigin = createRideOrigin()` und
  `app.on('screen', ({ name }) => rideOrigin.onScreen(name))`. Parcours-Auswahl: „Zurück" →
  `app.go(target.screen, target.params)` mit `target = rideOrigin.courseSelectBack()`.
- Ergebnisanzeige und Pausemenü: Button `data-action="toStable"`, Klasse `btn btn-secondary`, direkt
  hinter „Zur Auswahl" bzw. „Zum Menü"; Ziel `app.go('stable', { entry: 'toStable' })`. Die
  Ergebnisanzeige liest den Namen aus `summarizeResult(…).horse`. Die Parcours-Auswahl zeigt bei
  vorhandener Bestleistung eine Zeile `courses.bestHorse` („mit {name}") aus `bestHorse`.
- Eine Datei, die eine feste Datei füllt, entfernt in `stable/fixed-files.test.js` nur den Fall
  ihres leeren Inhalts und prüft ihre Schnittstelle in ihrem eigenen Test.

Festlegungen zum Einzug ohne Animation (STA-022a, Mini-Spec
`docs/specs/pferdestall/STA-022a-einzug-ohne-animation.md`; additiv zum Vertrag oben):

- `move-in.js` (Inhalt Release 2): `pendingMoveIns()` liest bei jedem Aufruf `deps.stableView().pending`;
  `run(box, { done })` ruft `done()` genau einmal und synchron, schreibt nichts in `textSlot` und ruft
  weder Dienst, Szene, `reconcile` noch `flow.send`. Speichern (Dienst `moveIn`), `setRoster` über
  `reconcile()` und `moveInDone` bleiben beim Bildschirm (STA-016a). Keine Texte, kein CSS; die
  Abschnitte STA-022a in `i18n/stable.js` und `styles/stable.css` bleiben leer.
- STA-022a entfernt aus `fixed-files.test.js` (STA-016a) genau Import und Block „move-in (empty
  content)" und prüft den Inhalt in `move-in.test.js` neben der Datei.
- Die Einstiege „Zum Stall" und „Zurück" aus der Parcours-Auswahl mit echten anstehenden Einzügen
  prüft der Smoke über `__zhfTest.go('stable', { entry })` aus dem Hauptmenü; `stableEnter` setzt
  einen offenen Stall voraus, dessen Öffnen die Einzüge schon verbraucht hat.

Festlegungen zu neuen Pferden: Ankündigung, Einzug als Ablauf, Zeichen am Menü (STA-022b, Mini-Spec
`docs/specs/pferdestall/STA-022b-neue-pferde-ankuendigung.md`; additiv zum Vertrag oben):

- `ui/announce-toast.js` (aus `profile/badge-toast.js`; der Test steht jetzt in `announce-toast.test.js`): `showAnnounceToast(layer,
  { id, icon, text }, durationMs = 3200)`, `showNewHorseToast(layer)` (`id 'newHorse'`, Text `stable.announce`),
  `newHorseIcon(h)` (Pferdekopf mit Stern, kein Rot), `setToastArea(layer, fn | null)` (`fn() → { x, maxWidth,
  bottom } | null`, hat Vorrang vor der Lücke der Touch-Steuerung), rein `toastSlots`, `stackOffsets(heights, gap,
  base = 0)`, `toastGap`. Die Klasse bleibt `badge-toast` (Aussehen aus `profile.css`), `role="status"`,
  `data-toast` = Auszeichnung bzw. `newHorse`. `profile/badge-toast.js` behält nur `showBadgeToast` als Hülle.
- `move-in.js` (Inhalt Release 3): `createMoveIn(deps) → { pendingMoveIns(), run(box, { textSlot, done }),
  notify(msg), dispose() }`; rein `toastArea(layout) → { x, maxWidth, bottom }` (Mitte von `free`, Breite minus
  16, Abstand zum unteren Rand; `setToastArea` bekommt es aus `stableLayout` der aktuellen Ansicht). In der
  Ansicht `moveIn` bleibt die Einblendung über dem Platz des Einzugs-Texts (`bottom` ist dann mindestens der
  Abstand vom Fensterrand bis zur Oberkante dieses Platzes plus ein fester Rand; die Einblendung deckt den
  Text nie). `run` zeigt
  `stable.moveIn` als `p.stable-move-in-text[role=status]` in `textSlot.el`, spielt `scene.play('moveIn', box,
  { appearance })` (Aussehen `{ size, coat, marking }` aus `stableView().boxes`), danach `reconcile()` und
  `care.content(box, { done })`; erst dessen Ende ruft `done()` (genau einmal). Zwischen dem Dienst `moveIn` und
  `play` kein `reconcile`, nie `setSupplies`. `play` wirft: `console.error`, `reconcile()`, Ende. Verlust (`lost`):
  im Weg `cancel()`, `reconcile()`, Ende; in der Reaktion sofort Ende; ein `run` bei Verlust spielt nichts
  (`restored` löscht den Merker). Ein neues `run` verwirft ein laufendes ohne dessen `done`; `dispose()` bricht
  ab ohne `done`. Die Einblendung im Stall hängt an `care.onNewHorses` (eine je Box).
- Reiten: das Kommando `newHorses` der Ritt-Sitzung blendet je Box eine `newHorse`-Einblendung nach den
  Auszeichnungen ein (`ride-screen.js`); die Ergebnisanzeige zeigt `ul.new-horses[data-result="newHorses"]` mit
  je Box einem `li.new-horse` (Symbol und `results.newHorse`, ohne Box-Nummer). `menu.js`: der Eintrag `stable`
  bekommt bei nicht leerem `pendingMoveIns(store)` die Klasse `has-mark` und `span.menu-mark[data-mark="newHorse"]`.
- Erster Start: kein Merker, keine Migration. Angekündigt wird nur, was `syncMoveIns` im Ritt oder `careFor`
  neu meldet; früher Vermerktes wird nie angekündigt, das Zeichen kommt aus `pendingMoveIns`.

Festlegungen zu Streicheln mit der Hand und Pflege-Rahmen (STA-016b, Mini-Spec
`docs/specs/pferdestall/STA-016b-streicheln-hand.md`; additiv zum Vertrag oben):

- `selections.js`: `createSelectionsFrame({ factories, deps, slot }) → { available(name),
  show(state, layout), notify(msg), cancelRun(name), replace(name, make), dispose() }`. Der Rahmen
  erzeugt die vier Auswahl-Dateien einmal mit `deps` und öffnet bei `view === 'close'` und
  `selection !== null` genau diese Datei mit einem Platz, der den Platz `strip` umhüllt: Der n-te
  angelegte Button steht in `layout.cells[n]` (höchstens sechs, ein siebter wirft), am Streifen steht
  `data-selection`, solange die Auswahl offen ist. Schließen: `close()` der Datei, dann `clear()` des
  Platzes. `notify` erreicht alle vier Dateien, offen oder nicht; `cancelRun(name)` nur die Datei der
  Auswahl, die offen war.
- `deps` (additiv): `gesture.on(type, fn) → off` liefert `tap`, `stroke`, `drop`, `cancel` aus
  `stroke-gesture.js` mit dem Ziel schon aufgelöst (Filter aus `stable-pointer.js`); der Bildschirm
  leitet sie nur bei offener Auswahl, ohne Ablauf und mit gewähltem Futter oder Werkzeug weiter (die
  Hand streichelt der Bildschirm selbst). Ziehen ab einem Button: `deps.pointer.registerDragStart(el,
  item)` mit der Kennung des Items; ein `down` mit `button` sendet sofort `{ type: 'pick', item }`.
- `stable-pointer.js`: `pickQuery(state, { dragged })` ersetzt `pickFilterFor`: Gasse `box`;
  Nahansicht ohne Ablauf je `held`: Hand `pet`, Werkzeug `spot` mit `tool`, Heu, Leckerli, Karotte, Apfel
  gezogen `mouth`, angetippt `horse`, Wasser `trough`, Mistgabel und Stroh `bedding`; sonst `null`.
  `pointerAction(state, event, hit, { busy })` liefert zusätzlich `{ type: 'pet', point, strokes }`.
- `care-runner.js`: `run(action, box, point, { outcome })` (`outcome` ersetzt `careFor`, nur der
  Test-Inhalt), `content(box, { done })`, `runEnded()`, `waterOn()`, `waterOff()`,
  `onNewHorses(fn) → off`, `update(dt)`, `cancel()`, `busy`; `deps.burst(kind, point)` additiv.
  `reactions.js` hat zusätzlich den Schlüssel `content` (zufriedene Reaktion) und optional `sfxAtS`
  (Startzeit je Klang in s).
- `drag-ghost.js`: `hold(item)`, `follow(x, y)`, `unfollow()`, `stroke(point, { strokes })`,
  `cancel()`, `update(dt)`, `busy`. Ein Strich = ein Weg von `TUNING.stable.autoStrokeS` (STA-016a:
  hin und zurück); Streicheln führt zwei Striche aus (hin und zurück, im Bild wie bisher).
- Testhaken: `spots` = `{ [spot]: project(p) | null }` aus `spotPoints(state.box)`.
  `stableTestSelection(name, content)` setzt einen Test-Inhalt aus `platform/test-selection.js`
  (neu, nur STA-016b; Format in der Mini-Spec); ohne `content` liefert es dessen Protokoll.

Festlegungen zum Putzen (STA-019, Mini-Spec `docs/specs/pferdestall/STA-019-putzen.md`; additiv,
die feste Schnittstelle bleibt unverändert):

- `selections/groom.js` nutzt aus `deps` nur `box`, `horse`, `flow`, `scene` (`horse(box).setCare({ hoof })`,
  `project`, `spotPoints`), `care.run`, `pointer` (`on('down')`, `registerDragStart`), `gesture.on`, `ghost`
  (`stroke`, `cancel`) und `t`. Buttons im Platz `strip`: Kennung = `ToolId` in der Reihenfolge
  `TOOLS`, Symbol gleichen Namens, Text `stable.item.<ToolId>`; Zustände als `aria-pressed`
  (gewählt), `data-suggested`, `data-done` (je `"true"|"false"`), Optik nur im Abschnitt STA-019
  von `stable.css`.
- Reine Exporte neben `createSelection`: `toolStates(view, held)`, `tapStrokes(grooming, tool,
  spot)` (übrige Striche der Stelle, mindestens 1) `hoofAfter(raised, event)` (Huf-Regel: Treffer
  des Hufkratzers an einem Huf hebt ihn; anderes Werkzeug und Schließen der Auswahl setzen ab) und
  `ghostPointOf(scene, box, spot, point)` (Punkt des Spiel-Symbols: an einem Huf folgt es dem Huf über
  `scene.spotPoints`, sonst oder ohne Treffer der Weltpunkt des Tipps). Ein Hufkratzer-Zug über einen
  Huf hebt den Huf erst am Ende des Zuges (`drop`), nicht unter dem Finger; ein abgebrochener Zug
  (`cancel`) hebt nichts; ein neuer Druck, `lost` und `cancelRun` verwerfen einen offenen Zug. Ein Tipp
  hebt sofort. `platform/test-hooks.js` bleibt für STA-019 unverändert (STA-019 braucht kein neues Feld; das Feld
  `ghostBusy` kam am 2026-12-08 als Zusatz-Regel aus der CI-Korrektur, nicht aus STA-019).
- Ein Druck auf einen Werkzeug-Button und `close()` beenden einen Spiel-Strich (`ghost.cancel()`);
  `care.cancel()` ruft die Datei nicht. Striche zählen unabhängig von `care.busy`.

Festlegungen zu Box und Nach dem Ritt (STA-020, Mini-Spec
`docs/specs/pferdestall/STA-020-box-nach-dem-ritt.md`; additiv zum Vertrag oben, keine Änderung
der festen Schnittstellen):

- Kennungen: `selections/box.js` `fork`, `straw`; `selections/after-ride.js` `dryWalk`, `wash`,
  `blanket` (Symbol und Text `stable.item.blanketOn|blanketOff` zeigen, was der Tipp tut). Texte
  `stable.item.{fork,straw,dryWalk,wash,blanketOn,blanketOff}` im Abschnitt STA-020.
- Gewähltes Item: `aria-pressed` am Button; Markierung (nicht nur Farbe) per CSS im Abschnitt
  STA-020. Einstreuen ist ausgegraut, solange `HorseView.canBedDown` falsch ist, und nur dann bei
  der Zeiger-Fläche als Start eines Ziehens angemeldet (sonst sendete der Bildschirm `pick`).
- Box: Treffer `bedding` der Box des Zustands; `tap` → zwei Striche des Symbols und `care.run` mit
  Trefferpunkt; beim Ziehen wirkt nur der erste Strich eines Drucks. Buttons werden nie entfernt,
  nur umgestellt (`setDisabled`, `setLabelKey`, Symbol im Element getauscht).
- Ablauf: `care.run({ type: kind })` → `runStart` → `scene.play`; `wash` verbindet `onJet` mit
  `waterOn`/`waterOff`; `done` → `runEnd` (falls noch laufend), dann `care.runEnded()`, nach einem
  Verlust erst bei `restored`. `close()` lässt einen Ablauf laufen; beendet wird er nur über den
  Effekt `cancelRun` (→ `cancel()` des Ablaufs), über `back` bei `lost` oder `dispose()`; nie über
  `care.cancel()` (löscht die aufgeschobene zufriedene Reaktion). Im Ablauf sind die drei Buttons
  ausgegraut.
- `stable-hud.js`: STA-020 ändert in `hudPlan` nur den Fall „Ablauf" (siehe „Aufbau").
  Geändert am 2026-12-09 (Entscheidung des Product Owners, offener Punkt STA-020#22): `hudPlan` liefert
  zusätzlich `strip`; im Ablauf ist es `false`, der Stall zeigt dann nur „Zurück", Name und Bedürfnisse
  und blendet die ausgegraute Leiste der Auswahl aus (alle Geräte).

Festlegungen zu Füttern und Tränken (STA-018, Mini-Spec
`docs/specs/pferdestall/STA-018-fuettern-traenken.md`; additiv zum Vertrag oben, die
Schnittstelle bleibt unverändert):

- `selections/feed.js` nutzt aus `deps` nur `box`, `flow`, `scene.project`, `care.run`,
  `pointer.registerDragStart`, `pointer.on('down')`, `gesture.on` und `ghost.stroke`. Buttons in der
  Reihenfolge `SELECTION_ITEMS.feed`, Kennung und Symbol = Item, Text `stable.item.<item>`.
- Gewähltes Item: `aria-pressed="true"` am Button von `flow.state().held` (abgeglichen beim Öffnen,
  nach dem eigenen Tipp, nach `pointer` `down`, nach jeder Geste und bei `reconciled`/`restored`);
  CSS im Abschnitt STA-018 (Hintergrund `--c-choice-on` und innerer Ring, nicht nur Farbe).
- Ziel → Aktion (`feedAction`, rein, in `feed.js`): Tipp mit Heu/Extra auf `horse` bzw. Ablegen auf
  `mouth` → `{ type: 'feed', food }`; Tipp oder Ablegen mit Wasser auf `trough` → `{ type: 'water' }`;
  sonst nichts. Ein Tipp lässt das Symbol zwei Striche am Trefferpunkt ausführen; `care.run` bekommt
  Aktion, Box und Trefferpunkt.
- Tests: STA-018 entfernt außer seinem Block in `stable-release2.spec.js` und seinem Fall in
  `fixed-files.test.js` genau die Release-2-Zeile „no content yet" (`feed` ausgegraut) im Test
  „R1, R3, …" von `stable-selections.spec.js` (STA-016b), weil sein Inhalt diesen Zustand aufhebt.
  In `stable-pet.spec.js` (STA-016b) entfällt in `SAVE` das Bedürfnis von Box 1, weil das Pferd
  offene Bedürfnisse nun zeigt (Kopf zur Krippe) und der Test „a resting horse" sonst an der Schwelle
  scheitert (Mini-Spec STA-018, Entscheidung 14).

Festlegungen zu den Stall-Tipps (STA-023, Mini-Spec `docs/specs/pferdestall/STA-023-stall-tipps.md`;
additiv zum Vertrag oben):

- `application/help-sections.js` (rein): `HELP_SECTIONS = ['ride', 'stable']`, `HELP_ORIGINS =
  ['firstStart', 'menu', 'pause', 'stable']`, `helpSectionsFor(origin) → { sections, initial, toggle,
  done }` (`done`: `'startSequence' | 'menu' | 'pause' | 'stableFlow'`; unbekannte Herkunft wie
  `firstStart`), `HELP_SEEN_FIELD = { ride: 'controlsHelpSeen', stable: 'stableHelpSeen' }`.
  `application/settings-service.js` bekommt additiv `markHelpSectionSeen(section)` (setzt nur das Feld
  dieses Abschnitts; unbekannter Abschnitt: nichts); `markControlsHelpSeen()` bleibt.
- `screens/help/help-panel.js`: `createHelpPanel({ h, t, sections, section, toggle, mode, titleKey,
  onDone }) → { el, section(), mode(), controls() }`; `controls()` nennt die Buttons des Panels
  (`done`, je Eingabeart, je Abschnitt). „Verstanden" ruft `onDone(section)`; das Panel speichert nichts.
  Der Menü-Eintrag `help` öffnet `controlsHelp` mit `{ origin: 'menu' }`; `{ fromPause: true }` bleibt.
- Feste Schnittstelle `stable-help.js` (Zusatz-Regel): `deps` des Stall-Bildschirms enthält additiv
  `inputMode` (die Eingabeart aus dem App-Kontext, die der Vertrag oben schon nennt). Kennungen im
  Testhaken: ?-Button `help`; in der Ansicht `help` `helpDone`, `helpKeyboard`, `helpTouch`.
  Der ?-Button trägt als Symbol einen in `stable-help.js` gezeichneten Ring (`stable-icons.js` bleibt
  unverändert), weil `stable.spec.js` an jedem Stall-Button ein `svg` verlangt.
- Tests: `fixed-files.test.js` (nur noch der leere Inhalt von `stable-help.js`) und
  `tests/smoke/stable-release2.spec.js` entfallen. `tests/smoke/colors.spec.js` (SRT-010) zählt in der
  Übersicht aus dem Hauptmenü vier statt zwei Wahl-Buttons (zwei Umschalter).

Festlegungen zum Abschluss (STA-024, Mini-Spec `docs/specs/pferdestall/STA-024-abschluss.md`;
additiv zum Vertrag oben, 2026-12-08):

- Prüf-Seite: Tour mit Schritt `groom-2` nach `unsaddle-3` (Putz-Fortschritt je Werkzeug über
  `grooming.js`, danach `emote('content')`). Je Schritt `metrics = { fps, frameMs, calls, triangles,
  estimateMB, arenaMB }` in `data-state` (Draw Calls und Dreiecke aus `engine.frameInfo()`,
  `estimateMB` aus `estimateStableMB`, `arenaMB` aus `diagnostics().gpuEstimateMB`), sichtbar als
  Messzeile unter der Bildraten-Anzeige (i18n `debug.harnessMetrics`) und nach jeder Runde als Liste
  je Schritt (`data-summary`). Das ist die Ausnahme zu „kein eigener Text außer der Bildraten-Anzeige".
- `shot=aisle|boxes|wash|entrance|close-2|close-3|close-6`: feste Kamera aus STA-025a, eigener
  Bestand (`shotBoxes()`), Phasen `bare` (Messbild A), `effects` (Messbild B), `programs` (vor den
  Pferden), `roster`; Ergebnis als JSON in `data-shot`. Geprüft in `tests/smoke/stable-harness.spec.js`.
- `debugState()` der Stall-Szene nennt je Pferd zusätzlich `size`, `tier` und `bounds` (Welt-AABB);
  `__zhfTest.stable()` meldet je Pferd dadurch zusätzlich `size` und `tier` (`bounds` nur auf Anfrage, die
  Sicht-Prüfung liest sie auf der Prüf-Seite); `test-hooks.js` bleibt unverändert.
- `horseLoad(horses, { gear = 'real' })` rechnet Decke (jedes Pferd) und Sattelzeug (Fokus-Pferd)
  mit den Kennzahlen aus `render-metrics.js`; `gear: 'allowance'` und `GEAR_ALLOWANCE` bleiben als
  fester Ansatz zum Vergleich.
- Zusätze der Umsetzung (STA-024, Abweichung nur im Detail der Mini-Spec): `debugState({ bounds })`
  der Stall-Szene lässt mit `bounds: false` die Welt-Boxen weg (die Prüf-Seite ruft es je Bild so
  auf; die Boxen rechnet nur der Stand, der in `data-state` geschrieben wird). Die Prüf-Seite
  schreibt in `data-state` zusätzlich `inner` (Innenmaße je Box aus `layout.js`: `{ min, max }`),
  `metrics` und im Schritt `groom-2` `groom = { toolsDone, emoteS }` (`emoteS` = Rückgabe von
  `emote('content')`, größer 0 heißt: das Pferd zeigt die Reaktion). `data-summary` (JSON-Liste,
  eine Zeile je Schritt) steht nach jeder Runde, `data-shot` (JSON `{ shot, level, a, b, programs,
  roster: { triangles, calls }, assets }`) nach dem Ende der Phasen von `shot`; Kamera und Bildwinkel
  setzt die Seite nach jedem `update` der Szene selbst und stellt den Bildwinkel beim Verlassen
  zurück. `engine.frameInfo()` liefert immer dasselbe Objekt (kein Anlegen je Bild).

## Klang (`audio/`)

- Neue Effekte: `chew`, `brush`, `dirtFall`, `water`, `snort`, `whinny`, `straw` (in `SFX_NAMES`,
  `sfx.js`, `audio.sfx.*`); folgen dem Effekte-Regler (R34).
- Alle Effekte sind einmalige Klänge; es gibt keine Start/Stopp-Schnittstelle. `water` klingt
  mindestens 0,5 s und blendet am Ende aus. Für das Abspritzen wiederholt der Pflege-Weg
  (`care-runner.js`, STA-016) den Klang, solange der Wasserstrahl läuft, im Abstand einer benannten
  Konstante neben dem Klang (0,4 s, STA-006): durchgehend Wasser ohne Lücke und ohne Knacken, Ende
  mit dem Strahl (auch bei vorzeitigem Ende). Beginn und Ende des Strahls meldet die Auswahl „Nach
  dem Ritt" (STA-020).
- `audio.setAmbience('stable' | null)`: leise, synthetisierte Stall-Atmosphäre als geplante
  Einzelklänge auf dem Effekte-Bus (folgt Regler, Stummschaltung, Pause, Hintergrund);
  `getState().ambience`. `music-gate.js` setzt sie aus dem Bildschirm-Deskriptor (`ambience`) (R35).

Festlegungen zum Klang (STA-006):

- `adapters/audio/index.js` exportiert zusätzlich `SFX_NAMES` (eingefroren; die sechs bisherigen
  Namen, dann `chew`, `brush`, `dirtFall`, `water`, `snort`, `whinny`, `straw`) und
  `WATER_REPEAT_S = 0.4` (definiert in `sfx.js` neben `water`). `care-runner.js` (STA-016) nimmt
  den Abstand von dort; `reactions.js` kann seine Klang-Namen gegen `SFX_NAMES` prüfen.
- `audio.sfx.<name>()` der sieben neuen Klänge hat keine Parameter. `water` dauert 0,6 s (0,2 s
  einblenden, 0,2 s halten, 0,2 s ausblenden). Alle `WATER_REPEAT_S` wiederholt, bleibt der Pegel
  gleich; kommt ein Aufruf bis zu 0,05 s zu früh oder zu spät, bleibt Wasser ohne Lücke zu hören
  (Pegel mindestens 75 %). Nach dem letzten Aufruf ist nach 0,6 s Stille.
- `audio.setAmbience(kind)`: `'stable'` oder `null`; jeder andere Wert zählt als `null`; derselbe
  Wert noch einmal startet nichts neu. `getState()` liefert zusätzlich `ambience` (verlangte
  Atmosphäre, `'stable' | null`) und `ambiencePlaying` (läuft gerade, wie `musicPlaying`). Die
  Atmosphäre läuft, solange sie verlangt ist, die App im Vordergrund ist, keine Pause gilt und die
  Effekte nicht stumm sind; bei Effekte-Regler 0 läuft sie unhörbar weiter. Ihre Klänge zählen
  nicht in `sfxCounts`.
- Bildschirm-Deskriptor: `ambience?: 'stable'`. Das Ereignis `screen` (`app.js`) trägt zusätzlich
  `ambience` (`'stable' | null`). Verlangt ein Bildschirm eine Atmosphäre, spielt er keine
  Menü-Melodie, auch wenn er `music: true` angibt. `createMusicGate(setWanted, setAmbience)`; der
  zweite Parameter ist optional.

## i18n

Neuer Bereich `i18n/stable.js` (DE + EN, in `STRING_AREAS`): `menu.stable`, `menu.stableNew`,
`stable.prevBox`, `stable.nextBox`, `stable.prevHorse`, `stable.nextHorse`, `stable.boxLabel`,
`stable.free.{course,badges,cared}`, `stable.action.{feed,groom,pet,box,afterRide,looks,ride}`,
`stable.item.*` (Futter, Werkzeuge, Mistgabel, Stroh, Trockenführen, Abspritzen, Decke auf/ab),
`stable.need.{hunger,thirst,grooming,sweaty}`, `stable.bubble.<reactionId>`, `stable.moveIn`,
`stable.announce`, `stable.ride.{title,free,course}`, `stable.loading`,
`stable.editor.{title,name,coat,marking}` (STA-016a), `stable.editor.{size,continue}` (STA-017),
`horse.default.box2`…`box8`, `size.{horse,pony}`, `coat.{dun,palomino}`, `results.toStable`,
`courses.bestHorse` (STA-021),
`results.newHorse`, `pause.toStable`, `help.section.{ride,stable}`, `help.stable.*`,
`menu.horse` und `myHorse.*` entfallen mit „Mein Pferd". Der Text der Sicherheitsabfrage beim
Zurücksetzen (`reset.question`) bleibt in `i18n/profile.js` und wird dort von STA-022 ergänzt.

## Tests

- **Domain/Application (Vitest, TDD):** Pflege-Tabellen (jede Aktion mit und ohne offenes
  Bedürfnis), Extras-Grenze, Teilfortschritt, „versorgt" genau beim Übergang, Box-Zustände,
  Einzugs-Bedingungen („mindestens", Reihenfolge), Bereinigung, Migration v1→v2 (mit/ohne Namen,
  mit Fortschritt, defekte Daten), Zustandsautomat (ganze Übergangstabelle, jede Einstiegsart,
  Einzug während des Besuchs, Esc = „Weiter"), Reiteinheit (45 s reine Reitzeit über mehrere Ritte,
  Vorstart nach „Los" zählt, Vorstart-Karte/Pause zählen nicht, höchstens einmal), Zurücksetzen. Eigenschafts-Test: Beliebige Folgen
  von Pflege-Aktionen erzeugen nie ein Bedürfnis (R14).
- **Adapter (reine Helfer):** Layout, Kamera (Pony und Pferd passen bei 568 × 320 ins freie
  Rechteck), Wege, Treffer-Mathematik, Strich-Erkennung, Reaktions-Tabelle, Stufen-Regel,
  Budget (`stable-budget.test.js`: Dreiecke/Draw Calls je Stufe, Speicher ≤ Reitplatz, Freigabe
  hinterlässt keine GPU-Objekte), Pony-Maße, Klang mit falschem AudioContext.
- **Smoke (`tests/smoke/stable.spec.js` von STA-016; jedes spätere Ticket legt eine eigene Datei
  `tests/smoke/stable-<thema>.spec.js` an, damit parallele Tickets keine Datei teilen):** Einstieg,
  Gasse, Nahansicht, Pflege per Antippen, Rückwege, Reiten/Zum Stall, Einzug, Tipps, Kontextverlust,
  Szenenwechsel ohne GPU-Reste, Atmosphäre an / Musik aus, 568 × 320. Dateien je Ticket: STA-004
  `graphics-scenes.spec.js`, STA-012 `stable-scene.spec.js`, STA-013a `stable-harness.spec.js`
  (ergänzt von STA-013b und STA-024), STA-015 `ride-pony.spec.js`, STA-025a `stable-assets.spec.js`
  (und `pwa.spec.js`, Offline-Fall), STA-025b `stable-details.spec.js`, STA-016a `stable.spec.js`,
  STA-016a zusätzlich `stable-release2.spec.js` (siehe unten), STA-016b `stable-pet.spec.js` und
  `stable-selections.spec.js`, STA-017
  `stable-appearance.spec.js`, STA-018 `stable-feed.spec.js`,
  STA-019 `stable-groom.spec.js`, STA-020 `stable-box-after-ride.spec.js`, STA-021
  `stable-ride.spec.js`, STA-022a `stable-move-in.spec.js` (ergänzt von STA-022b; ihr Block
  „release 2" – Einzug sofort, ohne Text und Freude, keine Ankündigung, kein Zeichen – ersetzt
  STA-022b), STA-023
  `stable-help.spec.js`, STA-024 `stable-overall.spec.js`. Bestehende Dateien ändern nacheinander:
  `profile.spec.js` (STA-001, STA-007, STA-016a, STA-022a, STA-022b), `courses.spec.js` (STA-008,
  STA-021), `ride.spec.js` (STA-007; danach STA-021 nur die Zahl der Pause-Buttons),
  `audio.spec.js` (STA-006), `help.spec.js` (STA-023),
  `ride-pony.spec.js` (STA-015, danach STA-016a nur: der Fall zu „Mein Pferd" entfällt).
  STA-002, 003, 005, 009, 010, 011, 014a und 014b haben keine Smoke-Datei (Unit-Tests, Bilder; im
  Browser erst über spätere Tickets erreichbar). Die Smoke-Dateien von STA-018 bis STA-020 weisen
  auch nach, dass ein Ziehen ab dem Button die Seite nicht scrollt und nicht zoomt (R23, R36).
  Release-2-Stand (Review-Runde 2 der Umplanung, 2026-12-06): `stable.spec.js` prüft nur
  Verhalten, das im Endstand gilt; ausgegraute Buttons prüft es mit dem Testhaken
  `__zhfTest.stableUnavailable(name)`, der eine Auswahl `available: false` melden lässt. Was nur in
  Release 2 gilt, prüft eine eigene Datei `stable-release2.spec.js` (STA-016a), je Zustand ein
  eigener `test`-Block: „Füttern", „Putzen", „Box" und „Nach dem Ritt" ausgegraut, Einzugs-Schritt
  ohne Animation sofort abgeschlossen, kein ?-Button, Bedürfnisse ausgegrauter Pflege als erfüllt
  gezeigt (R38). Das Ticket, das einen Zustand aufhebt,
  entfernt genau dessen Block: STA-018 („Füttern"), STA-019 („Putzen"), STA-020 („Box", „Nach dem
  Ritt"), STA-022b (Einzug ohne Animation), STA-023 (kein ?-Button; danach ist die Datei leer, und
  STA-023 löscht sie). Der Block zu R38 prüft je Button und bleibt grün, wenn eine Auswahl
  verfügbar wird; ihn entfernt das letzte der Tickets STA-018 bis STA-020.
- **Freie Assets (ab STA-025a):** Register- und Datei-Tests in `tests/build/`, Plan- und
  Lader-Tests, Smoke für Laden, Ersatz und Offline; Einzelheiten im Abschnitt „Freie Assets".
- **Sicht-QA:** Harness-Tour je Stufe, Screenshots, Prüfung durch einen frischen Opus-QA-Agenten
  (Proportionen Pony, Schmutz erkennbar, nichts ragt durch Gitter/Türen, alle Stellen erreichbar).
- **Bildrate (R9):** Im Container gibt es nur Software-Rendering; ≥ 50 fps auf dem Tablet wird über
  die Harness-Seite am Gerät gemessen. Bis dahin sichern Budgets und Speicher-Tests die Regel ab.

## Umsetzungswellen und Datei-Ownership

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen): Nach STA-010 und
Zwischen-Release 1 folgt Release 2 „Stall ansehen, Pferd wählen und reiten": Hauptmenü → Stallgasse
mit den Pferden, von Box zu Box, Nahansicht, Pferd wählen, reiten, zurück in den Stall. Dafür sind
vier Tickets geteilt. Teil a gehört zu Release 2, Teil b folgt mit der Pflege in Release 3:

| bisher | Teil a (Release 2) | Teil b (Release 3) |
| --- | --- | --- |
| STA-013 | STA-013a: Pferde in den Boxen, Bestand, Kamera für Gasse und Nahansicht, Schnittansicht, Stufen, Budget mit acht Pferden, Satteln, Anker (mit `pet`), `debugState`, Prüf-Seite | STA-013b: Trockenführen, Abspritzen mit nassem Fell, Einzug als Ablauf, Folge-Kamera, Fronten und Tür in den Abläufen, Ruhe-Haltung im Bild |
| STA-014 | STA-014a: Box-Treffer in der Gasse, Zeiger-Fläche mit Tipp, Abbruch, zweitem Zeiger, ohne Scrollen und Zoomen (`pick-math.js`, `pointer-surface.js`) | STA-014b: Treffer am Pferd (`hit-volumes.js`; `spot`, `pet`, `horse`, `mouth`, `trough`, `bedding`), `spotPoints`, Strich-Auswertung (`stroke-gesture.js`: Striche je Stelle, Wechsel der Stelle, Futter gezogen, Ziehen ab angemeldetem Button) |
| STA-016 | STA-016a: Stall-Bildschirm mit Streicheln per Button, Pflege-Weg mit Streicheln, feste Dateien mit `available`, Testhaken ohne `spots`, `stable-pointer.js` | STA-016b: Hand am Zeiger, Streicheln mit Tipp und Ziehen, Rahmen der Auswahlen, Pflege-Weg vollständig (zufriedene Reaktion, Aufschieben, Wasser, Registrier-Stelle), Zuordnung aller Reaktionen, Symbol am Zeiger für Futter und Werkzeuge, `stableTestSelection`, Feld `spots`, Körperstellen frei bei 568 × 320 |
| STA-022 | STA-022a: Einzug ohne Animation beim Öffnen des Stalls, „Aussehen/Name" mit „Weiter", Sicherheitsabfrage | STA-022b: Ankündigung, Zeichen am Menüeintrag, Einzug als Ablauf mit Freude, Einzug während eines Besuchs |

Verweise auf STA-013, STA-014, STA-016 und STA-022 ohne Buchstaben in dieser Spec meinen den Teil,
der laut dieser Tabelle das genannte Verhalten liefert. Die Regeln des Konzepts gelten im Endstand
unverändert; was Release 2 reduziert zeigt, steht je Regel in „Release 2 – reduziertes Verhalten".

| Welle | Tickets | Inhalt | Auslieferung |
| --- | --- | --- | --- |
| 0 | STA-001 | Verträge: Konstanten, Spielwerte, Fellfarben | Zwischen-Release 1 (PR #10, in `main`) |
| 1 | STA-002, 003, 004, 005, 006 | Fachlogik, Navigation, Engine-Slots, Pferde-Stufen, Klang | Zwischen-Release 1 |
| 2 | STA-007, 008, 009, 010, 012, 015 | Spielstand v2, Reiteinheit, Pony-Körperbau, Pflege-Optik, Stall-Szene, Pony beim Reiten | Zwischen-Release 1 |
| 3 | STA-025a, 025b, 013a, 014a, 016a, 017, 021, 022a | Asset-Weg und Stall-Details (vorgezogen), Stall-Pferde und Kamera, Zeiger und Box-Treffer, Stall-Bildschirm mit Streicheln per Button, „Aussehen/Name", Reiten mit dem gewählten Pferd, Einzug ohne Animation | Release 2 „Stall ansehen, Pferd wählen und reiten" |
| 4 | STA-011, 013b, 014b, 016b | Pflege-Bewegung, Stall-Abläufe, Körperstellen-Treffer, Streicheln mit der Hand | Release 3 |
| 5 | STA-018, 019, 020, 022b, 023 | Füttern/Tränken, Putzen, Box/Nach dem Ritt, Ankündigung und Einzug als Ablauf, Tipps | Release 3 |
| 6 | STA-024 | Abschluss: Leistung, Gesamt-Smoke, Sicht-QA, Doku | Release 3 |

- Reihenfolge in Welle 3: erst die Kette STA-025a → STA-025b (vorgezogen, siehe unten). Danach
  STA-013a; seine reinen Module (`stable-camera.js`, die rechnerischen Teile von `stable-horses.js`)
  dürfen schon während STA-025b beginnen, `stable-scene.js` und `layout.js` ändert es erst nach dem
  Merge von STA-025b. STA-014a nach STA-013a; `pick-math.js` und `pointer-surface.js` dürfen
  parallel zu STA-013a beginnen. Die Strich-Auswertung (`stroke-gesture.js`) braucht erst Release 3
  und liegt deshalb in STA-014b (Review-Runde 2 der Umplanung, 2026-12-06); sie verlängert den Weg
  zu Release 2 nicht. Dann STA-016a, danach parallel STA-017
  und STA-021 (keine gemeinsamen Dateien), danach STA-022a (braucht die Fassung „nach dem Einzug"
  aus STA-017).
- STA-017 gehört zu Release 2 (Review-Runde 1 der Umplanung, 2026-12-06): Mit STA-022a ziehen in
  Release 2 verdiente Pferde ein, und nach dem Einzug verlangt Regel 26 „Aussehen/Name" mit den
  Vorgaben der Box und „Weiter". Ohne STA-017 bliebe dort die Fassung mit „Zurück", die die
  Reihenfolge nur als Zwischenstand fortsetzt; das wäre ein weiteres reduziertes Verhalten ohne
  Nutzen für den kürzeren Weg. Der kritische Pfad bleibt kurz: Die Kette STA-017 (M) → STA-022a (S)
  läuft parallel zu STA-021 (L) und ist nicht länger. Menü-Eintrag „Stall", Gasse, Nahansicht,
  Pferd wählen und reiten hängen nur an STA-016a und STA-021.
- Was nur Release 3 dient, liegt nicht in STA-016a (Review-Runde 1 der Umplanung, 2026-12-06): Den
  Rahmen der Auswahlen, den Pflege-Weg über das Streicheln hinaus (zufriedene Reaktion, Aufschieben
  bei Abläufen, Wasser an und aus, Registrier-Stelle für neue Pferde), die Zuordnung der Reaktionen
  zu Füttern, Putzen und Box, das Symbol am Zeiger für Futter und Werkzeuge und den Test-Inhalt für
  eine Auswahl liefert STA-016b. STA-016b läuft ohnehin vor STA-018 bis STA-020; die festen Dateien
  mit leerem Inhalt legt weiter STA-016a an.
- Reihenfolge in Welle 4: STA-011 darf nach STA-013a beginnen, parallel zum Rest der Welle 3. Am
  Layout gilt STA-013a → STA-011 → STA-013b (nur ein Ticket zur Zeit passt `layout.js` an).
  STA-014a ändert `layout.js` nicht und darf parallel zu STA-011 laufen. Passt STA-011 Werte in
  `layout.js` an, bleiben alle bis dahin gemergten Unit- und Smoke-Tests grün, insbesondere
  `stable.spec.js` (Maul, Krippe und Tränke frei bei 568 × 320) und die Smoke-Dateien von STA-017
  und STA-021 (STA-011 weist das nach). Wird STA-014a nach STA-011 gemergt, prüft STA-014a gegen
  das Layout zum Zeitpunkt seines Merges. Danach STA-013b, dann STA-014b, dann STA-016b. Ist STA-011 vor dem PR von Release 2 fertig, darf es mit
  Release 2 ausgeliefert werden; dann entfallen in „Release 2 – reduziertes Verhalten" die Teile,
  die nur STA-011 aufhebt.
- Reihenfolge in Welle 5: STA-018, STA-019 und STA-020 parallel (je eigene feste Datei), danach
  STA-022b, danach STA-023. Welle 6: STA-024 allein.
- Auslieferung: Zwischen-Release 1 (Wellen 0–2) ist mit PR #10 in `main`; sichtbar sind dort nur die
  neuen Fellfarben und das Pony beim Reiten. Release 2 bringt den Stall mit reduziertem Verhalten
  (Welle 3) in einem PR, Release 3 die Pflege und den Abschluss (Wellen 4–6). Einzugs-Bedingungen,
  die vor Release 2 erfüllt wurden, sind still vermerkt; ihre Pferde ziehen beim ersten Öffnen des
  Stalls ohne Animation ein (STA-022a). Bedingungen, die in Release 2 erfüllt werden, werden nicht
  angekündigt, auch später nicht; steht ihr Einzug beim ersten Start von Release 3 noch an, trägt
  nur der Menüeintrag „Stall" das Zeichen (STA-022b, R26). Das ist eine dauerhafte
  Übergangs-Ausnahme zu R26 (Konzept, Änderungs-Eintrag 2026-12-06); die Bestätigung des Product
  Owners steht aus. Bis dahin steht sie als offener Punkt in STA-022a und STA-022b; STA-022a beginnt
  erst nach der Entscheidung (Review-Runde 2 der Umplanung, 2026-12-06).
- Heikle Dateien haben zu jeder Zeit genau einen Besitzer: `engine.js` (STA-004; in Welle 6 STA-024
  nur der Lesezugriff `frameInfo()`, dazu in `scene-slot.js` der reine Helfer `frameInfoOf` mit seinem
  Test; `debugState` des Stall-Szene liefert Größe, Stufe und – nur auf Wunsch (`bounds: true`) – die
  Weltbox je Pferd, der Haken `__zhfTest.stable()` bleibt ohne Weltboxen), `horse/index.js`
  (STA-005 legt alle Haken an; STA-009–011 füllen je ihr eigenes Modul), `ride-session.js` (STA-008,
  danach STA-015), `ride-screen.js` (STA-007 nur Lesezugriff auf das gewählte Pferd, danach STA-008
  nur die Übergabe von `ridingUnit` an die Ritt-Sitzung, danach STA-015, danach STA-021, danach
  STA-022b), `stable-screen.js` (STA-016a, danach STA-016b; spätere Tickets füllen nur ihre feste
  Datei), `stable-pointer.js`, `care-runner.js`, `reactions.js` und `drag-ghost.js` (je STA-016a,
  danach STA-016b), `selections.js` (nur STA-016b), `stable-hud.js` (STA-016a, danach STA-020 nur
  `hudPlan` im Ablauf), `main.js` (nie parallel; in Welle 3 STA-016a mit
  der Registrierung des Stall-Bildschirms, danach STA-021),
  `view3d/stable/{layout,props,bedding,particles,stable-scene,stable-budget}.js` und `quality.js`
  (`estimateStableMB`): STA-012, STA-025a, STA-025b, STA-013a, dann STA-014a und STA-011 (STA-011
  nur Werte in `layout.js`, STA-014a nie `layout.js`; daher parallel erlaubt), dann STA-013b,
  STA-014b; Tickets der Welle 5 erst danach; in Welle 6 STA-024 nur `horseLoad` mit den echten
  Kennzahlen in `stable-budget.js` und additive Felder in `debugState` (`stable-scene.js`,
  `stable-horses.js`; Mini-Spec STA-024). In Welle 3 ändert
  nur STA-025a die Dateien des Asset-Wegs: `view3d/scene-slot.js` (`prepare`), `vite.config.js`
  (`globPatterns`), `eslint.config.js`, `.gitignore`, `tests/smoke/helpers.js` und
  `tests/smoke/pwa.spec.js`.
- `platform/test-hooks.js`: STA-004, STA-025a (genau das Feld `assets` in `__zhfTest.stable()`,
  gelesen aus `debugState().assets`), STA-013a (Einstieg `harness=stable`), STA-016a (übrige Felder
  außer `spots`, `stableEnter()`, `stableUnavailable()`), STA-016b (genau das Feld `spots` und
  `stableTestSelection()`); additiv, 2026-12-08 (Zusatz-Regel, CI-Korrektur der Zeit-Smokes
  `tests/smoke/helpers.js`): genau das Feld `ghostBusy` mit seinem Unit-Test; kein weiteres Ticket.
  `platform/render-harness.js`: STA-013a, STA-013b,
  STA-024 (Schritt `groom-2`, Messwerte, `shot`; Festlegungen siehe „Festlegungen zum Abschluss"). STA-011 ändert weder `render-harness.js` noch `test-hooks.js`: Seine
  Bildfolgen entstehen mit einem Prüf-Skript im Scratch-Ordner (eigener Renderer mit der
  Stall-Szene, wie die Bilder von STA-012 und STA-025), nicht über die Prüf-Seite.
  `tests/smoke/stable.spec.js`: nur STA-016a. `tests/smoke/stable-release2.spec.js`: STA-016a legt
  sie an; danach entfernen STA-018, STA-019, STA-020 (je nur den eigenen Block, auch parallel),
  STA-022b und STA-023 ihren Block; STA-023 löscht die leere Datei. `input/pointer-surface.js`:
  STA-014a, danach STA-014b (nur additiv: angemeldete Buttons für ein Ziehen ab dem Button).
  `input/stroke-gesture.js`: nur STA-014b.
  `view3d/stable/sequences.js` und `tests/smoke/stable-harness.spec.js`: STA-013a, STA-013b (die
  Smoke-Datei danach noch STA-024). `move-in.js` und `tests/smoke/stable-move-in.spec.js`: STA-022a,
  STA-022b. `tests/smoke/profile.spec.js`: STA-001, STA-007, STA-016a, STA-022a, STA-022b.
  `courses/screens.js`: STA-021, STA-022b. `styles/courses.css` und `styles/ride.css`: in Welle 3
  nur STA-021 (nur additive Regeln für „Zum Stall" bei 568 × 320).
- Vorgezogene Umsetzung (Koordination, 2026-12-06; mit der Umplanung angepasst): STA-025a und
  STA-025b werden im Worktree `zoes-horse-farm-sta-025` auf dem Stand nach STA-012 und STA-015
  umgesetzt, also vor STA-011, STA-013a/b, STA-014a/b und STA-016a/b (nacheinander, je mit eigenem
  Review und Commit; Mini-Spec STA-025). Ihre `depends_on` nennen deshalb nur STA-012 und STA-015
  bzw. STA-012 und STA-025a. Folgen: STA-025a legt `__zhfTest.stable()` mit nur `assets` und
  `debugState()` der Stall-Szene mit nur `assets` an (STA-013a und STA-016a ergänzen ihre Felder);
  STA-025a ändert in `engine.js` genau die Weitergabe von `prepare` und `prepared` an den
  Szenen-Slot; feste Kameras, Bilder und Messbilder entstehen bis dahin mit einem Skript im
  Scratch-Ordner (wie die Bilder von STA-012), `shot` und die Budget-Prüfung im echten Renderer je
  Kamera legt STA-024 an. Kriterien von STA-025b, die Module späterer Tickets brauchen, prüfen diese
  Tickets gegen den Stand mit Ausstattung: STA-011 Fressen und Trinken ohne Vertex in einem
  Dekor-Teil; STA-013a Sichtstrahlen aus `aisleShot`/`closeShot` zu Maul, Krippe, Tränke,
  Füllstandsanzeige, Einstreu und Schild-Anker (Pferd und Pony, 568 × 320 und 1280 × 800) sowie
  Werkzeugleiste und Ballen in keiner Nahansicht; STA-013b Abläufe Trockenführen, Abspritzen und
  Einzug frei von Dekor, Wenden und Waschplatz ohne Durchdringen, B1 in den ersten 1,5 s der
  Einzugs-Kamera; STA-014a Tipp auf Teile an der Front trifft die Box, Tipp auf Dekor in der Gasse ohne eigene
  Wirkung; STA-014b Treffer-Volumen frei von Dekor, Tipp auf Dekor in der Nahansicht ohne eigene
  Wirkung, Sichtstrahlen zu den 14 Körperstellen; STA-016a Mitte des Namens-Schilds im Bild des
  Bretts (alle 8 Boxen, nach Umbenennen und Sprachwechsel), Brett an einer freien Box leer; STA-024
  Smoke je fester Kamera (`shot`) mit Dekor und Shader-Programmen.
  Rückt dabei ein Dekor-Teil, ändert das Ticket nur dessen Lage in `decor-plan.js` innerhalb der
  Grundregeln aus STA-025b. `layout.js` bekommt in STA-025b nur additive Felder und Werte von Wänden, Decke und Fenstern
  (Raster-Seite und Öffnungen der Flächen, Holzverkleidung der Rückwand bis 2,2 m, Decke und Balken
  aus `wood`, Gassenwand am Waschplatz mit Fliesen, Fenster-Teile als Ausblick hinter der Öffnung;
  Mini-Spec STA-025, Entscheidung „layout"); Krippe, Tränke, Platz, Front, Tür und Schild-Anker
  bleiben, STA-013a, STA-011 und STA-013b behalten ihre Werte dort.
  Constraint (Koordinator-Entscheid 2026-12-06): Nach STA-025b ist die Dreiecks-Reserve des Stalls
  auf „Hoch“ fast aufgebraucht (Zahlen im Anhang der Mini-Spec STA-025). Spätere Tickets mit
  Änderungen in `view3d/stable` (STA-013a, STA-016a, STA-020) bleiben in den unveränderten
  `STABLE_LIMITS`; brauchen sie Dreiecke, vereinfachen sie zuerst an anderer Stelle (Formvarianten
  je Stufe wie in `levelPart`), statt die Grenzen zu erhöhen.
- SRT-Konzept: Jedes Ticket ändert nur die Sätze zu seinem Verhalten und lässt die übrigen Sätze
  einer Regel stehen. Parallele Tickets ändern nie dieselbe Regel (Regel 24: erst STA-009, danach
  STA-015). Die Begriffe „Reiteinheit" und „reine Reitzeit" trägt STA-008 als Verweis ein. STA-024
  prüft jede Zeile der Liste „Auswirkungen auf den Springreiten-Trainer" gegen den Endstand.
- Fällt die Prüfung im Ritt (STA-015) wegen des Körperbaus oder der Sprung-Bewegung des Ponys
  durch, behebt STA-015 das nur in den Modulen aus STA-009 (`horse/profile.js`, Posen, Bewegung),
  nie in `horse/index.js`; braucht die Korrektur `horse/index.js`, folgt sie nach STA-011.

### Welle 8: Führen, Führweg und Fertigmachen (STA-028 bis STA-030)

Konzept-Änderung vom 2026-12-10 (Regeln 38 und 39 neu; Entscheidungen dort). Plan und Verträge im
Einzelnen: Mini-Spec `STA-028-fuehren-und-fertigmachen.md`. Kurzfassung der Verträge:

- **Eine Szene:** Hof, Führweg und Tor des Reitplatzes gehören zur Stall-Szene (R9: nie zwei
  Szenen im Grafikspeicher). Alle Teile im Freien bilden ein Mesh `stable-outdoor` mit
  Vertex-Farben (1 Draw Call, kein neues Shader-Programm); es ersetzt die Kulisse vor dem Eingang
  (`entrance.outlook*`, `yard.meadow*`, `entrance.tree.*`). `layout.js` bekommt `YARD`,
  `LEAD_FREE`, `YARD_CAMERA` als einzige Quelle der Lage.
- **Budget:** `STABLE_LIMITS[level].outdoorTriangles` (3000 / 4500 / 7000) ist ein neues Feld;
  die übrigen Grenzen bleiben unverändert (Constraint vom 2026-12-06). Solange die Kamera draußen
  steht, sind alle Pferde außer dem geführten aus. Führerin, Halfter und Strick zählen als
  `LEAD_LOAD`; Speicher bleibt ≤ Reitplatz.
- **Führerin:** `createRider` mit neuer Haltung `updateOnFoot` (Reiten unverändert); reine Module
  `lead-figure.js` (Lage, Gang, Hände) und `lead-rope.js` (Kurve des Stricks); Adapter
  `leader.js`, `rope-mesh.js`.
- **Pferd:** `buildHalterGeometry`, `setHalter(t)`, Anker `halterRing`; Sattelzeug mit Teilen
  Sattel und Trense (`setTack(t, { bridle })`).
- **Kamera:** `outdoorShot` (schräg vorn auf der Seite der Reiterin), Übergang am Eingang;
  `followShot` drinnen unverändert.
- **Wege:** `dryWalkPlan` neu (STA-029), `rideLeadPlan` (STA-030), Führerin in `washPlan` und
  `moveInPlan` (STA-028); jeder Plan liefert `leader` und `outdoors` je Zeitpunkt.
- **Datei-Ownership:** STA-028 zuerst allein. Danach STA-029 und STA-030 parallel in eigenen
  Worktrees; `walk-path.js`, `sequences.js`, `sequences.test.js`, `walk-path.test.js`,
  `tuning.js` und `tests/smoke/stable-harness.spec.js` ändern STA-029 und danach STA-030
  (nacheinander, STA-030 baut auf dem Stand von STA-029 auf). Nur STA-030 ändert
  `application/stable-flow.js`, `ride-choice.js`, `stable-hud.js`, `stable-layout.js`,
  `stable-keys.js`, `stable-icons.js`, die Stall-Tipps und legt `tack-up.js` an. Nur STA-028 ändert
  `rider.js`, `horse/geometry.js`, `horse/index.js`, `layout.js`, `decor-plan.js`,
  `stable-camera.js`, `stable-budget.js`, das SRT-Konzept (Nicht-Ziel Gelände) und
  `scripts/check-stable-docs.mjs` (Eintrag dazu).
- **Smoke:** `stable-lead.spec.js` (STA-028, neu), `stable-box-after-ride.spec.js` (STA-029,
  Dauer und Runde draußen), `stable-tack-up.spec.js` (STA-030, neu; Smartphone-Block `@variant`),
  `stable-ride.spec.js` (STA-030, nur die Tests zum Satteln), `stable-harness.spec.js` (Schritte
  `drywalk-out`, `lead-gate`).

### Welle 9: Rundum-Ansicht beim Putzen (STA-031)

Konzept-Änderung vom 2026-12-10 (Regeln 40 und 41 neu; Entscheidungen dort). Plan und Verträge im
Einzelnen: Mini-Spec `STA-031-rundum-putzen.md`. Kurzfassung der Verträge:

- **Kamera:** `orbitShot(layout, box, size, viewRect, yaw)` ist die Nahansicht, um die senkrechte
  Achse durch die Mitte des Pferdes gedreht (`yaw = 0` = `closeShot`); `cutPlane(pose, box, size,
  margin)` liefert die Schnittebene; sie liegt `cutMarginM` (1,1 m, Umsetzung 2026-12-11) hinter dem
  nächsten Punkt des Pferdes, also im Pferd, damit auch Wand und Krippe dicht am Pferd wegfallen.
  Beide rein in `stable-camera.js`; `orbit-cut.js` (rein) blendet die Ebene mit `cutEngage` über 0,3 rad
  ein und liefert `hiddenBoxes` (Nachbarpferde) und `UNCUT_MATERIALS`.
- **Szene:** `setOrbit(yaw, { animate })` (liefert `true`, wenn angenommen), `orbitYaw()`, `orbitSpots(box)`,
  `debugState().orbit` (`yaw`, `cut`, `hiddenHorses`, `turning`); der Testhaken `stable()` nennt `orbit` und `hint`. Die Schnittebene
  (three.js „local clipping") hängt von Anfang an an den Materialien von Gebäude und Ausstattung,
  auch an Krippe und Tränke, nicht an Boden, Einstreu und Pferden; Nachbarpferde auf der Seite der Kamera sind
  aus. Kein neuer Draw Call, kein neues Shader-Programm während des Spiels.
- **Treffen:** `pick` und `hit-volumes.js` bleiben (inklusive der offenen Stellen aus STA-019,
  „Fehlerbehebung 2026-12-10"); der Strahl kommt aus der gedrehten Kamera.
- **Fachlogik:** neue Reaktionen `spotClean` und `toolClean` (Regel 41) in `care.js`; Zuordnung
  in `reactions.js` wie `alreadyClean`, je eigener Text.
- **Oberfläche:** reine Helfer in `ui/screens/stable/orbit.js` (`swipeYaw`, `nextStop`,
  `pressKind`, `orbitIntent`, `orbitHint`); Buttons `orbitLeft`/`orbitRight` an den Plätzen
  von `prev`/`next` bei offener Auswahl „Putzen"; Pfeiltasten melden dann `orbit`. Der Gierwinkel
  ist Lage der Kamera, keine Fachregel: `application/stable-flow.js` bleibt unverändert, nichts wird
  gespeichert.
- **Spielwerte:** `TUNING.stable.orbit` (`swipeTurn`, `stopGlideS`,
  `tailClearM`, `hintS`, `cutMarginM`, `swipeStripPx`).
- **Datei-Ownership:** STA-031 läuft nicht parallel zu Welle 8; beide ändern `stable-camera.js`,
  `stable-scene.js`, `stable-hud.js`, `stable-layout.js`, `stable-keys.js`, `stable-icons.js`,
  `i18n/stable.js`, die Stall-Tipps und die Regeln 36 und 37 des Konzepts. Wer später kommt, setzt
  auf dem Stand des anderen auf. Nur STA-031 legt `orbit.js` und `tests/smoke/stable-orbit.spec.js`
  an und ändert `care.js` und `reactions.js`.
- **Prüf-Seite:** Schritte `groom-orbit` (Wandseite) und `groom-orbit-tail` (Schweif).

### Welle 10: Futterplatz und Kraftfutter (STA-032a, STA-032b)

Konzept-Änderung vom 2026-12-12 (Regeln 46 bis 48 neu; Entscheidungen dort, überarbeitet nach dem
Konzept-Review Runde 1). Plan und Verträge im Einzelnen: Mini-Spec
`STA-032-futterplatz-kraftfutter.md` (legt STA-032a an). Kurzfassung der Verträge:

- **Fachlogik:** `HorseRecord.boost: boolean` (unverbrauchtes Kraftfutter, R47), Vorgabe `false`,
  Rückfall in `sanitizeHorse`; `CONCENTRATES = ['oats','muesli','pellets']` in
  `domain/stable/feed.js` (rein) mit `giveConcentrate(record, kind)` → `{ record, reaction }`
  (`reaction`: `'concentrate'` bzw. `'alreadyBoosted'` ohne Änderung). Kein neuer
  `SAVE_VERSION`: neue Felder sind additiv, Bereinigung mit Rückfall (Muster `blanket`).
- **Spielwerte:** `TUNING.boost` (`speedFactor` 1,10, `accelFactor` 1,10, `extraClearanceM`
  0,18; Fenster 1,05–1,15 bzw. 0,15–0,20 m, geprüft im Tuning-Test) und `TUNING.stable.feedWalk`
  (`outS` 12 mit Fenster 8–15, `eatS` 6). `domain/sim/boost-tuning.js`:
  `tuningForBoost(base = TUNING)` nach dem Muster von `tuningForSize`: skaliert `trotMedium`,
  `trotMax`, `canterMedium`, `canterMax`, `control.speedUp`, `control.canterDepart`, erhöht
  `jump.flight.clearance` und `jump.hop.height` und setzt `jump.speedBand.scale = speedFactor`
  (Vorgabe 1). `speedBand()` in `jump.js` multipliziert Unter- und Obergrenze (auch
  `crossMin`/`crossMax`) mit `scale`; die Obergrenze bleibt durch das skalierte `canterMax`
  begrenzt; `selfMinSpeed` folgt über `speedBand` (`crossSelfMin` ebenfalls × `scale`) (Entscheidung
  des Users A1). Formel-Kriterium: für jedes Element gilt `speedBand(el, boosted) = scale ×
  speedBand(el, base)`. `jump.zone`, `jump.window`, `jump.risk`, `refusal`, Gangart-Grenzen
  (`walkMax`, `trotMin`, `canterMin`) und Wendigkeit bleiben **dasselbe Objekt** (Test auf
  Identität). Die erlaubte Zeit (`scoring.allowedTime`, `course.allowedTimeS`) rechnet immer mit
  dem Basis-`TUNING`: dieselben Zahlen mit und ohne Kraftfutter (Test). Zusammensetzung in
  `ride-session.js`: `tuningForBoost(tuningForSize(size))` nur, wenn die Reiteinheit `boosted`
  ist. `view3d/horse/gaits.js` liest seine Tempo-Grenzen heute aus `TUNING.speeds`; es MUSS
  Kadenz und Schrittlänge bis `canterMax × speedFactor` ohne Rutschen der Hufe liefern (Test über
  die Haftung der Hufe bis zum erhöhten Höchsttempo, SRT-Regel 24).
- **Anwendung:** `stable-service.giveConcentrate(store, box, kind)` (einziger Schreiber);
  `riding-unit.js` verbraucht beim Beginn der Reiteinheit (`boost` → `false`, sofort gespeichert)
  und meldet `boosted` für die ganze Reiteinheit, auch auf dem Weg über das Hauptmenü;
  `progress-service.finishRide` speichert `courses[id].boosted` mit der Bestleistung (fehlt =
  `false`); `result-summary.js` liefert `boosted`; `course-catalog.js` liefert das Merkmal zur
  Bestleistung. Die Ergebnisanzeige und die Parcours-Auswahl zeigen nur an (keine Regel im UI).
  Der Ritt-Bildschirm zeigt beim Betreten des Reitplatzes mit `boosted` die Einblendung
  „<Name> ist heute voller Schwung!" (über `announce-toast.js`) und in der Anzeige ein kleines
  Symbol mit dem Pferdenamen (SRT-Regel 34); das Hauptmenü zeigt das Symbol neben dem Namen,
  solange das gewählte Pferd `boost` hat (Lesemodell aus `stable-service`).
- **Ablauf im Stall (STA-032b):** `stable-flow.js`: Button `feedStand` in der Auswahl `feed`,
  Ablauf `feedWalk` mit Ansicht `feedChoice` (drei Sorten, „Zurück"); der Start setzt
  `selectedBox` (wie „Reiten"); `walk-path.js`:
  `feedWalkPlan(box, size)` (Box → Gasse mit Blende ab Box 2 → Hof → Futterplatz, Rückweg = eine
  Blende vor die Tür der Box, wie `dryWalkPlan`); `sequences.js` spielt Hinweg, Fressen
  (Kau-Bewegung aus STA-011, Portion im Trog) und Rückweg. `layout.js` bekommt `FEED_STAND`
  (Lage, Trog, Haltepunkt des Paares) und erweitert `LEAD_FREE`; der Futterplatz liegt im Mesh
  `stable-outdoor` (kein neuer Draw Call, kein neues Shader-Programm), die Portion im Trog nutzt
  vorhandene Materialien. Kamera am Futterplatz: `outdoorShot` (Seite der Reiterin).
- **Leckerli:** Das Extra `oats` heißt im Code `treat` (`EXTRAS = ['treat','carrot','apple']`,
  Auswahl `feed`, Symbol, i18n-Schlüssel `stable.item.treat` „Leckerli"/„Treat", Tests); nicht
  gespeichert (nur `extrasGiven` zählt), daher keine Migration. Owner: STA-032b.
- **Oberfläche:** Button „Zum Futterplatz" in `selections/feed.js` (`done`, solange `boost`), drei
  Buttons in `selections/feed.js` (`sync(state)` zeigt sie nur am Trog), Symbol in der Nahansicht (`stable-hud.js`),
  Symbole in `stable-icons.js`, Texte DE/EN in `i18n/stable.js` bzw. den Texten von Ergebnisanzeige
  und Parcours-Auswahl.
- **Datei-Ownership:** STA-032a zuerst (domain, application, `tuning.js`, `ride-session.js`,
  Ergebnisanzeige, Parcours-Auswahl, SRT-Konzept Regeln 35, 43, 44, 48, 55 und Nicht-Ziel
  „Eigenschaften", Einträge in `scripts/check-stable-docs.mjs`). Danach STA-032b (Stall-Szene,
  `layout.js`, `walk-path.js`, `sequences.js`, `stable-flow.js`, Stall-UI, Stall-Tipps,
  SRT-Nicht-Ziel „Gelände" für den Futterplatz).
- **Smoke:** `stable-feed-stand.spec.js` (STA-032b, neu: Weg, Wahl, Zurück, Neuladen, Hinweis bei
  unverbrauchtem Kraftfutter); `stable-ride.spec.js` (STA-032a, nur was Unit-Tests nicht
  abdecken: Merkmal in Ergebnisanzeige und Parcours-Auswahl nach Neuladen im Browser); der Weg
  über das Hauptmenü ist mit Tests von `riding-unit` belegt. Prüf-Seite Schritt `feedstand`.

### Welle 11: Koppel (STA-033a, STA-033b, STA-033c, STA-033d, Messung STA-034)

Konzept-Änderung vom 2026-12-12 (Regeln 42 bis 45 neu; Entscheidungen dort, überarbeitet nach dem
Konzept-Review Runde 1). Plan und Verträge im Einzelnen: Mini-Spec `STA-033-koppel.md` (legt
STA-033a an). Aufteilung: STA-033a Koppel-Szene (Gelände, Paddock-Türen, Aussichtspunkt,
Bewegung mit Grasen, Stufen, Budget, Vorversuch Wälzen), STA-033b Orte und Wege (Feld `place`,
Stall-Zeit, von selbst und per Button, Koppel-Ansicht als Ansicht des Automaten, Wege durch die
Tür, Speichern), STA-033c Verhalten (Dösen, Wälzen, Fellpflege, Spielen), STA-034 Messung am
Tablet. Kurzfassung der Verträge:

- **Fachlogik:** `HorseRecord.place: 'box' | 'pasture'` (R43), Vorgabe `'box'`, Rückfall in
  `sanitizeHorse`; `domain/stable/pasture.js` (rein, Zufall injiziert): `autoMove({ horses,
  focusBox, pinned, busy }, rng)` → `{ box, to } | null` (wer von selbst wechselt; nie `focusBox`,
  nie `pinned`, höchstens einer, solange `busy`; hinaus nur ohne offene Bedürfnisse, `hasOpenNeeds`) und `pastureTick(state, dt, rng)` für den Takt
  (`TUNING.stable.pasture.autoMoveMeanS` 60). `domain/stable/herd.js` (rein, ab STA-033c):
  `nextActivity({ horse, others, recent }, rng)` wählt die Verhaltensweise und bei `groom`/`play`
  die Partner nach R45 (Anteile, Nachfolge beim Wälzen, Fellpflege nur ab zwei Pferden, Spiel
  selten); Anteile (`shares`), Dauern und Häufigkeiten in `TUNING.stable.herd`, geprüft über viele
  Zufalls-Seeds mit fester Toleranz. Das Verhalten ändert nichts am Spielstand.
- **Anwendung:** `stable-service.sendOut(store, box)`, `bringIn(store, box)`, `autoMove(store, …)`
  (einzige Schreiber von `place`, gespeichert mit dem Beginn des Wechsels); `riding-unit.js` setzt
  `place` des gerittenen Pferdes beim Beginn der Reiteinheit auf `'box'`. Die Stall-Zeit zählt
  `application/stable-time.js` (rein, Uhr als Parameter; läuft nur in den Ansichten nach R43, steht
  bei Abläufen, Tipps, „Aussehen/Name" und App im Hintergrund). `stable-flow.js`: Ansicht
  `pasture`, Abläufe `turnOut`/`bringIn`, Button `toPasture` (achter Button der Nahansicht),
  `bringIn` an der leeren Box und in der Koppel-Ansicht, Ziel nach dem Hereinholen; „Zurück"
  während `turnOut` führt in die Gasse; Warteschlange `bringInQueue` (eines nach dem anderen,
  „Zurück" stellt alle in die Box); `pinned` (vom Kind gebrachte Pferde dieses Besuchs) nur im
  Arbeitsspeicher.
- **Szene:** `layout.js` bekommt `PASTURE` (Fläche, Zaun, Tränke, Unterstand, Wälzplatz,
  Aussichtspunkt `PASTURE_CAMERA`) und je Box `pastureDoor` in der Rückwand (neben `BOX_WINDOW`);
  die Koppel ist ein Mesh `stable-pasture` mit Vertex-Farben (1 Draw Call, kein neues
  Shader-Programm), die Türen gehören zu den schaltbaren Teilen (`props.js`). Stall und Koppel
  bleiben **eine** Szene (R9). Die Pferde auf der Koppel sind auch bei `outdoorShot` (Hof,
  Führweg) an, soweit sie im Bild liegen; das Budget draußen zählt sie mit. Die Deko-Koppel des
  Reitplatzes (`world-layout.js` `PADDOCK`, `horse/grazing.js`) bleibt unverändert und ist keine
  Stall-Koppel (keine Namen, keine Buttons).
- **Bewegung auf der Koppel:** `view3d/stable/pasture-motion.js` (rein) setzt Wege und Lage um
  (Abstand, Zaun, Hindernisse) und baut auf `horse/grazing-logic.js` auf (Grasen, Schritte,
  Abstand der Körper); `pasture-horses.js` (Adapter) spielt die Haltungen. STA-033a bringt Grasen,
  Umhergehen, Umsehen und Trinken; STA-033c ergänzt Dösen (`restLeg`), Wälzen (`lieDown`, `roll`,
  `getUp`, `shake`), gegenseitige Fellpflege (`groom` als Paar-Haltung) und Spielen/Rennen
  (Trab und Galopp aus `motion.js`, `buck`) als neue Haltungen in `horse/` (Muster `care-motion.js`:
  reine Posen-Funktionen, nur vom Adapter gespielt).
- **Umsetzung STA-033c (Stand):** `domain/stable/herd.js` (rein) wählt Verhalten, Partner, Wälzen
  bei Ankunft und Nachfolge; `pasture-motion.js` setzt jede Wahl in Wege um (Routen um Tränke und
  Unterstand, ein Wälzer zur Zeit, Fellpflege als Paar auf einer geraden Bahn, Spiel in Bahnen mit
  einmaligem Bremsen) und gibt `gait`, `doze`, `groomSide`, `groomMate`, `lying`, `lyingFrame`,
  `hop`/`y` aus; `horse/lying-pose.js` (rein: Tabelle von Schlüsselbildern, Zeitlinie, Federn) und
  `horse/index.js` (`setLying(frame)` mit Boden-Kontakt über Sonden-Vertices) stellen das liegende Pferd,
  `horse/care-motion.js` Dösen (`restLeg`, Lid) und Fellpflege (Hals zur Seite); `pasture-horses.js`
  gibt die Haltungen weiter. Es kommen keine neuen Materialien oder Shader-Programme hinzu
  (`stable-budget.test.js`, STA-033c).
- **Stufen und Budget:** `stable-lod.js` bekommt `pastureTier({ level, rank })` (`rank` = Abstand
  zur Kamera; „Hoch": die vier nächsten `full/high`, die übrigen `full/medium`, alle mit voller
  Bildrate; „Mittel" und „Niedrig": alle `full/low`, ab Rang 4 halbe Bildrate (R45); nie `calm`, damit jedes
  Verhalten sichtbar bleibt). `STABLE_LIMITS[level].pastureTriangles` ist ein neues Feld; die
  übrigen Grenzen bleiben (Constraint vom 2026-12-06), mit einer Ausnahme (Entscheidung User
  2026-12-12): `triangles` von „Niedrig" und „Mittel" wurden für die Koppel angehoben (Zahlen im
  Anhang der Mini-Spec `STA-033-koppel.md`). Vom Hof aus zeichnet die Szene nur die Pferde der Koppel,
  die im Bild liegen, solange sie in den Rest von `pastureTriangles` passen (in jedem Bild neu: `pastureTriangles`
  minus das, was ohne sie gezeichnet wird; schon gezeichnete Pferde behalten ihren Platz). In der Koppel-Ansicht sind alle Pferde in
  den Boxen aus, in Gasse und Nahansicht alle Pferde auf der Koppel. Speicher ≤ Reitplatz
  (`estimateStableMB` mit 8 Pferden auf der Koppel).
- **Oberfläche:** Button „Koppel" in der Gasse, „Hereinholen" an der leeren Box
  (`box-signs.js`), Namens-Buttons in `ui/screens/stable/pasture-view.js` (zwei Reihen, unteres
  Drittel), Texte DE/EN, Stall-Tipps.
- **Datei-Ownership:** Welle 11 nach Welle 10, nicht parallel (beide ändern `horse-record.js`,
  `stable-service.js`, `riding-unit.js`, `stable-flow.js`, `layout.js`, `stable-hud.js`,
  `stable-icons.js`, `i18n/stable.js`, die Stall-Tipps). Reihenfolge STA-033a → STA-033b →
  STA-033c. STA-033a besitzt `layout.js` (`PASTURE`, `pastureDoor`), `pasture-plan`/Mesh,
  `pasture-motion.js`, `pasture-horses.js`, `stable-lod.js`, `stable-budget.js`, `quality.js`
  und das SRT-Konzept Regel 4; die Koppel ist dort nur über die Prüf-Seite und den Testhaken zu
  sehen. STA-033b besitzt `pasture.js`, `stable-time.js`, `stable-flow.js`, `stable-service.js`,
  `riding-unit.js`, `horse-record.js`, die Oberfläche und das SRT-Konzept (Regeln 44 und 48 für
  den Ort, Nicht-Ziel „Gelände" für die Koppel) mit den Einträgen in
  `scripts/check-stable-docs.mjs`. Reine Module von STA-033c (`herd.js`, Posen-Funktionen) dürfen
  früher beginnen. STA-034 misst nur.
- **Smoke:** `stable-pasture-scene.spec.js` (STA-033a, neu: `pasture-8` und die Koppel vom Führweg im
  echten Bild), `stable-pasture.spec.js` (STA-033b, neu: Hinaus und Herein per Button, Koppel-Ansicht,
  Ort nach Neuladen, leere Box; Smartphone-Block `@variant`), `stable-pasture-herd.spec.js`
  (STA-033c, neu: das Wälzen im echten Bild, auf dem Tablet/PC und auf dem Handy `@variant`; die Entscheidungen und
  Abläufe der Verhaltensweisen prüfen Unit-Tests); Prüf-Seite Schritte
  `pasture-8` (STA-033a: 8 Pferde auf der Koppel, Bildrate und Budget) und `pasture-roll`
  (STA-033c: Wälzen im Bild).
- **Umsetzung STA-033b (Stand):** Die Wege durch die Paddock-Tür sind Durchgänge der Szene
  (`paddockPass(kind, box)` → `{ done }`, `settlePasses()`, `passBoxes()`; `paddock-pass.js`), nicht Läufe
  der `sequences`; der Bildschirm startet sie einzeln nacheinander und schreibt den Ort mit dem Beginn.
  `setPastureView(on, { veil })` legt den Schnitt von der Tür in die Koppel-Ansicht hinter eine
  Blende. Der Zufall der Stall-Zeit kommt über `registerStable(app, { rng })` von `main.js`; der
  Testhaken schaltet die Stall-Zeit aus (`services.stableTime.off`, `&stabletime` behält sie). Details:
  `STA-033b-koppel-orte.md`.
- **STA-033d Koppel gestalten (geplant 2026-12-13):** Ausstattung und Umgebung nach Regel 42
  (Gras in mehreren Tönen mit Büscheln und Blumen, ausgetretene Stellen, Baum, Heuraufe,
  Salzleckstein, Holz an Zaun und Tor, Hecken, Bäume, Hügel) als Teile der reinen Pläne
  (`pasture-plan.js`, ggf. `outdoor-plan.js`), Lage in `layout.js` `PASTURE`. Vertrag: kein neues
  Shader-Programm, höchstens ein Draw Call mehr, `STABLE_LIMITS` unverändert, Bewegung der Herde
  (`pasture-motion.js`, `herd.js`, `pastureObstacles()`) unverändert; Details in der Mini-Spec
  `STA-033-koppel.md`, Abschnitt „Gestaltung (STA-033d)".
- **Hinweis:** Die Tickets der Wellen 10 und 11 beschreiben den Stand nach den Wellen 8 und 9.
  Sobald STA-028 bis STA-031 in `main` sind, prüft der Koordinator Ist-Stand, Dateinamen und
  Abhängigkeiten der Tickets STA-032a bis STA-034 noch einmal.

## Release 2 – reduziertes Verhalten

Release 2 zeigt den Stall mit Absicht reduziert (Umplanung 2026-12-06, Entscheidung des Users). Die
Regeln des Konzepts gelten unverändert für den Endstand. Diese Tabelle nennt je Regel, was in
Release 2 fehlt, und welches Ticket es aufhebt; STA-024 prüft im Endstand, dass jede Zeile
aufgehoben ist. Geht STA-011 mit Release 2 mit, entfallen die Teile, die nur STA-011 aufhebt.
Die Zustände aus R6, R8 (Einzug ohne Animation), R37 und R38, die nur in Release 2 gelten, prüft
`tests/smoke/stable-release2.spec.js`; das aufhebende Ticket entfernt seinen Block (siehe „Tests").
Für R8 (Einzug ohne Animation) ersetzt STA-022b zusätzlich den Block „release 2" in
`tests/smoke/stable-move-in.spec.js`.

| Regel | In Release 2 | Aufgehoben durch |
| --- | --- | --- |
| R6 | „Füttern", „Putzen", „Box" und „Nach dem Ritt" sind ausgegraut (leerer Inhalt, `available: false`) | STA-018, STA-019, STA-020 |
| R8 | Kein Tipps-Schritt beim Öffnen; Einzüge ohne Animation; kein Einzug während eines Besuchs (ohne Pflege steigt der Versorgt-Zähler nicht) | STA-023; STA-022b; STA-018 bis STA-020 mit STA-022b |
| R9 | Pferde zeigen nur die Ruhe-Bewegungen aus `life.js` (Atmen, Blinzeln, Mähne, Schweif); kein Kopfdrehen, kein Ohrenspiel, kein Fressen am Heu. Die Bildrate am Gerät ist nur über die Prüf-Seite mit Bildraten-Anzeige geprüft, nicht gemessen | STA-011 (Nachweis im Bild STA-013b); STA-024 |
| R11 | Kopfabzeichen (Stern, Blesse, Schnippe) sind am Stall-Pferd nicht von vorn zu sehen: Das Pferd steht im Profil; „Aussehen/Name" verlangt das Kopf-Ziel `camera` (STA-017), die Kopfbewegung dazu fehlt | STA-011 (Nachweis: Sichtstrahl auf die Stirn bei gedrehtem Kopf, jede Box); bis dahin zeigt „Aussehen/Name" ein Kopfbild von vorn (`head-preview.js`, STA-017, 2026-12-07); das Kriterium trägt STA-011 (Koordinator-Entscheid 2026-12-07) |
| R15 | Krippe, Tränke und Zeichen am Pferd zeigen Hunger, Durst und Schmutz erst, wenn die Auswahl dazu verfügbar ist (R38); der Kopf geht noch nicht zum Futter oder zur Tränke | STA-011, STA-013b |
| R16, R18, R19, R21 | Keine Pflege außer Streicheln per Button: Füttern, Tränken, Putzen, Ausmisten und Einstreuen fehlen; offene Bedürfnisse bleiben offen | STA-018, STA-019, STA-020 |
| R17 | „Versorgt" ist nicht erreichbar (Streicheln erfüllt kein Bedürfnis); keine zufriedene Reaktion im Spiel | STA-016b, STA-018 bis STA-020 (Bewegung STA-011) |
| R20 | Streicheln nur per Button an der Streichel-Stelle; das Pferd schnaubt; Ohren entspannt und Stupsen (die Bewegung „stupsen") fehlen; die Hand folgt nicht dem Zeiger, Tipp und Ziehen an Hals und Schulter fehlen | STA-011; STA-016b |
| R22 | Keine Decke, kein Trockenführen, kein Abspritzen | STA-020, STA-013b |
| R23 | Im Spiel nur Antippen (Buttons, Boxen); kein Ziehen und Wischen mit Werkzeug oder Futter | STA-016b, STA-018 bis STA-020 |
| R24, R25 | Der Versorgt-Zähler steigt nicht; die Pferde der Boxen 7 und 8 sind nicht zu verdienen | STA-018 bis STA-020 |
| R26 | Keine Ankündigung, kein Zeichen am Menüeintrag, kein Einzug als Ablauf, keine Freude; Bedingungen aus Release 2 werden auch später nicht angekündigt (dauerhafte Übergangs-Ausnahme, Bestätigung des Product Owners offen) | STA-022b (bis auf die dauerhafte Ausnahme) |
| R34 | Zu hören sind nur Stall-Atmosphäre und Schnauben beim Streicheln | STA-018 bis STA-020, STA-022b |
| R36 | Frei geprüft sind Buttons, Maul, Krippe, Tränke, Boden der Box und Umriss des Pferdes; die 14 Körperstellen erst mit STA-016b | STA-016b |
| R37 | Kein ?-Button im Stall, keine Stall-Tipps | STA-023 |
| R38 (nur Release 2, keine Regel des Konzepts) | Anzeige-Regel (Koordinator-Entscheid 2026-12-07): Solange die Auswahl, die ein Bedürfnis erfüllt, `available: false` meldet, zeigt der Stall das Bedürfnis als erfüllt: kein Symbol, in 3D der versorgte Zustand. „Füttern" → kein Hunger und kein Durst (Heu in der Krippe, Tränke voll, keine Kopfhaltung zum Futter); „Putzen" → kein Schmutz am Fell; „Nach dem Ritt" → kein Schweiß; „Box" → saubere Einstreu. Nur Anzeige: Spielstand, Fachlogik und Anwendungs-Dienste bleiben unverändert, die Bedürfnisse bleiben gespeichert. Grund: Die Reiteinheit öffnet nach jedem Ritt die Bedürfnisse (R14); ohne Pflege sähe das Kind sein Pferd hungrig, verschwitzt und schmutzig und könnte nichts tun. Umsetzung: `present-roster.js` vor `setRoster` und vor den Symbolen; Testhaken `stable()`: `horses[].open` gespeichert, `horses[].shown` angezeigt (Smoke `stable-release2.spec.js`, Block „needs of greyed-out care") | hebt sich je Auswahl selbst auf, sobald STA-018 („Füttern"), STA-019 („Putzen") und STA-020 („Box", „Nach dem Ritt") `available: true` melden; kein Ticket muss dafür Code entfernen |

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
| Schmutz nach Höhe im Fell-Shader (Uniform je Stelle) | keine UVs nötig, kein Neu-Kompilieren, Skinning-fest, wirkt wie echter Matsch statt wie ein Muster | Schmutz-Textur je Pferd; Decals; Flecken-Rauschen |
| Analytische Treffer gegen Knochen-Volumen | deterministisch, in Node testbar, schnell | `THREE.Raycaster` gegen Skinned-Mesh; Farb-Picking |
| Box-Schilder und Symbole als DOM | scharfe Schrift, Sprachen, Bedienhilfen | Text-Texturen in 3D |
| Werkzeug folgt dem Zeiger als DOM-Symbol | keine Werkzeug-Modelle, gleich für Ziehen und Antippen | 3D-Werkzeuge an der Oberfläche |
| Atmosphäre auf dem Effekte-Bus | folgt Regler/Stumm/Pause von selbst (R35) | Variante der Menü-Musik |
| Schnittansicht: Front der Box in der Nahansicht ausgeblendet | alle 14 Stellen, Krippe und Tränke sicher sichtbar und antippbar (R19, R36), auch bei 568 × 320 | offene Tür mit Weitwinkel; niedrige Wand mit hoher Kamera; Front ganz aus Gitter |
| Krippe vor dem Kopf, Tränke in der hinteren Ecke der Kopfwand | Maul erreicht beide ohne Drehen und ohne Schritt; zwei unterscheidbare Kopf-Ziele | Tränke an der gegenüberliegenden Seitenwand (unerreichbar); Pferd dreht sich in der Box um |
| Decke unter dem Sattel nur ausgeblendet | R22 bleibt (Decke geht erst zu Beginn der Reiteinheit ab), kein Sattel auf der Decke | Satteln nimmt die Decke ab; Sattel über der Decke |
| Licht im Stall in Vertex-Farben gebacken (STA-025b), Schnittlinien des Rasters an den Mitten der Lichtflecken (Ticket-Review STA-025, Runde 2) | Lichtflecken, Verläufe und dunklere Ecken ohne Kosten je Fragment, ohne Draw Call, testbar in Node | Punktlichter je Lampe; Licht-Karten als Textur; Echtzeit-Schatten |
| Ausstattung als reine Dekoration in bestehenden Meshes (STA-025b; eigene Meshes nur, wo Material oder Ausblenden es verlangen: `stable-front-decor`, `stable-bales`, `stable-glow`, `stable-dust`) | Pferde bleiben der Blickfang; Treffer, Kamera und Budget bleiben gültig; kein zweiter Zustandsweg | antippbare Dekoration; Ausstattung je nach Belegung; eigene Meshes je Teil |
| Freie Assets nach Register, CC0 bevorzugt (Product Owner, 2026-12-06) | echte Material-Texturen heben den Stall am stärksten; Lizenz, Budget und Offline-Betrieb bleiben prüfbar | alles prozedural; Assets ohne Register; Laufzeit-Download ohne Precache |
| Modelle als GLB (nur Geometrie, Vertex-Farben, meshopt) in `public/media` (ab STA-026), Texturen als WebP je Stufe | kein Decoder-Download, offline über den Precache, quantisierte Geometrie, in Node parsbar | Draco, KTX2/Basis (Transcoder mehrere 100 KB); Bilder im GLB; Vite-Importe mit `?url` (kleine Dateien werden zu `data:`-URLs) |
| Lader im Schritt `prepare` des Szenen-Slots, beim Stufenwechsel über eingespritztes `loadTier` | Szene im ersten Bild vollständig, Stall-Code bleibt ohne Lader, Ersatz pro Asset; der Stufenwechsel braucht keinen zweiten `prepare` | Nachladen nach dem ersten Bild; Laden in `createStableScene`; Stufenwechsel nur mit Ersatz-Texturen |
| Register nicht ausgeliefert, Plan mit eigenen Konstanten, Abgleich im Datei-Test (Ticket-Review STA-025, Runde 1) | kein Register (URLs, Hashes, Rezepte) im Bundle, `src` liest nichts außerhalb von `src`, Abweichungen fallen im Test auf | Plan importiert `assets/manifest.json`; von der Pipeline erzeugtes Modul mit dem Index |
| STA-025 geteilt in STA-025a (Asset-Weg für Texturen, Stil-Prüfpunkt, Obergrenzen) und STA-025b (Ausstattung und Licht) (Ticket-Review STA-025, Runde 2) | jeder Teil ein eigenes Review mit 0 blocker/major, Stil-Prüfpunkt als echte Grenze, kleinere Diffs | ein XL-Ticket mit geplantem Haltepunkt |
| Stand der Assets über ein Feld `assets` in `__zhfTest.stable()` (STA-025a, Ausnahme von der Datei-Regel für `test-hooks.js`) (Ticket-Review STA-025, Runde 2) | die Smoke-Tests ohne Prüf-Seite (Betreten über das Menü, zehn Wechsel, offline) brauchen den Stand; ein Feld, aus `debugState()` gelesen | Stand nur über die Prüf-Seite; eigener Testhaken außerhalb von `stable()` |
| Holz `hinoki_planks` statt `raw_plank_wall`, Alternative `oak_wood_planks` vorab geprüft (Ticket-Review STA-025, Runde 2) | ruhige, gleichmäßige Bretter passen zu „gepflegter Reitstall" und zu den glatten Pferden; der Stil-Prüfpunkt kann ohne neue Planung wechseln | Altholz mit Kontrast-Absenkung; zweite Holz-Textur erst bei Bedarf planen |
| Modell-Pfad erst mit STA-026 (Ticket-Review STA-025, Runde 1) | einziges passendes Modell (Schaufel, 226 statt etwa 20 Dreiecke, klein, nur ab „Mittel") trägt Lader-Chunk, GLB-Prüfung und Umformung nicht | Modell-Pfad in STA-025 für die Schaufel |
| STA-025a und STA-025b vorgezogen vor STA-011, STA-013, STA-014 und STA-016 (Koordination, 2026-12-06; „Vorgezogene Umsetzung") | sichtbarer Schritt beim Stall-Look früh; die Grundregeln der Ausstattung sind rein geometrisch prüfbar, die übrigen Kriterien prüfen die späteren Tickets mit ihren Modulen | Warten auf Welle 3; Prüf-Seite und Testhaken in STA-025 vorwegnehmen |
| Auslieferung in zwei PRs, Grundlagen zuerst (ersetzt am 2026-12-06 durch „Release 2 vorgezogen"; die Grundlagen sind als Zwischen-Release 1 ausgeliefert) | heikle Umbauten (Engine, Spielstand) werden früh und getrennt geprüft; kein halber Stall sichtbar | ein einziger großer PR; sichtbare Zwischenstände |
| Kraftfutter als zusammengesetzte Spielwerte `tuningForBoost(tuningForSize(size))` für eine Reiteinheit (Welle 10, 2026-12-12) | eine Quelle der Werte; das Tempo-Band wächst mit demselben Faktor (`speedBand.scale`), Zone, Risiko und Verweigerung bleiben dasselbe Objekt, die erlaubte Zeit rechnet mit dem Basis-`TUNING`; testbar wie das Pony | Faktor im Simulationsschritt; eigene Pferde-Eigenschaft im Spielstand |
| Koppel hinter dem Stall mit Paddock-Tür je Box, Stall und Koppel eine Szene (Welle 11, 2026-12-12) | Pferde gehen allein nur durch ihre Tür (Führen bleibt Regel), kein zweiter Szenen-Slot, R9 bleibt | Koppel am Führweg (Pferde allein über den Hof); Koppel als eigener Szenen-Slot (Ladezeit, zweiter Speicher) |
| Release 2 vorgezogen: Stall ansehen, Pferd wählen und reiten vor der Pflege (User, 2026-12-06) | Zoe sieht ihren Stall früh, geht von Box zu Box, wählt ein Pferd und reitet es; die Pflege folgt mit Release 3. Reduziertes Verhalten steht je Regel in „Release 2 – reduziertes Verhalten" | Stall erst vollständig mit einem PR „Stall" sichtbar |
| Teilung von STA-013, STA-014, STA-016 und STA-022 in a und b (Umplanung 2026-12-06) | jeder Teil hat einen klaren Umfang, eigene Kriterien und ein kleines Review; Release 2 hängt nicht an STA-011 und an den Treffern am Pferd | nur Abhängigkeiten umhängen und STA-016 als XL mit abgeschalteten Teilen (Vorschlag A) |
| Feld `available` an den Auswahl-Dateien; Buttons ohne Inhalt ausgegraut (Umplanung 2026-12-06) | die sieben Buttons bleiben an ihrem Platz (R6), nichts öffnet ins Leere; additive Erweiterung der festen Schnittstelle | Buttons ausblenden (Layout springt mit Release 3); leere Auswahl mit „Zurück" |
| Streicheln per Button an `anchors(box).pet` in Release 2 (Umplanung 2026-12-06) | Streicheln geht ohne Treffer am Pferd und ohne die Bewegungen aus STA-011; der Weg über den Pflege-Weg bleibt derselbe wie mit der Hand | Streicheln erst mit Release 3 |

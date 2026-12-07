# STA-016b – Streicheln mit der Hand und Pflege-Rahmen (Mini-Spec)

Ticket `docs/features/pferdestall/tasks/STA-016b-web-streicheln-hand.md` · Welle 4 (Release 3), letztes Ticket nach STA-011 → 013b → 014b · Vertrag: Architektur „Oberfläche" mit „Festlegungen zu Streicheln mit der Hand und Pflege-Rahmen (STA-016b)" (mit dieser Spec eingetragen), „stable-flow.js", „Stall-Szene" (STA-014b), „Klang", „Tests", „Release 2 – reduziertes Verhalten". Kürzel der Kriterien in Ticket-Reihenfolge: P1–P7 Streicheln, R1–R8 Rahmen, W1–W14 Pflege-Weg, G1–G3 Symbol am Zeiger, A1–A3 Absturzschutz, K1–K2 Körperstellen. `<scratch>` = `/tmp/claude-0/s/349728683545/scratchpad/sta/STA-016b`.

## Outcome

- In der Nahansicht folgt das Symbol des Gewählten (Hand, 5 Futter, 6 Werkzeuge, Mistgabel, Stroh) dem Zeiger; Tipp und Ziehen an Hals und Schulter streicheln wie der Button („stupsen", Schnauben, Text); ein Tipp lässt das Symbol dort Striche ausführen, ein neuer Tipp springt sofort.
- `selections.js` öffnet eine verfügbare Auswahl im Streifen (bis zu sechs Buttons + „Zurück"), reicht Meldungen an die vier Auswahl-Dateien und hält R38 für alle Auswahlen ohne Inhalt.
- `care-runner.js` ist vollständig (zufriedene Reaktion sofort/aufgeschoben/einzeln, Registrier-Stelle, Wasser an/aus), `reactions.js` ordnet alle 18 Reaktionen plus `content` zu; Testhaken `spots` und `stableTestSelection`.
- Alle fünf Gates grün, Review ohne blocker/major, ein Commit `STA-016b`; im Spiel bleiben die vier Pflege-Buttons ausgegraut (Release-2-Zustand unverändert).

## Scope

- In: `stable-screen.js`, `stable-pointer.js`, `care-runner.js`, `reactions.js`, `drag-ghost.js` (je mit Test), neu `selections.js` + `selections.test.js`, neu `platform/test-selection.js` + Test, `platform/test-hooks.js` (nur `spots`, `stableTestSelection`) + `test-hooks.test.js`, Abschnitt STA-016b in `i18n/stable.js` und `styles/stable.css`, Smoke `tests/smoke/stable-pet.spec.js` und `tests/smoke/stable-selections.spec.js`, Architektur-Block STA-016b, Ticket-Haken.
- Out: Inhalt der Auswahlen und `stable.item.*`-Texte (STA-018–020), Ankündigung an der Registrier-Stelle und zufriedene Reaktion nach dem Einzug (STA-022b), Bewegungen (STA-011), Treffer und Strich-Auswertung (STA-014b), Klang selbst (STA-006), Layout und HUD-Plan (STA-016a), Messung am Gerät.

## Constraints

1. MUST: Englisch in Code, Kommentaren, Testnamen, Meldungen, Dateinamen; Texte nur in `i18n/stable.js` (DE + EN, Abschnitt STA-016b); keine Asset-Dateien; kein neuer Spielwert (Strich-Dauer `TUNING.stable.autoStrokeS`, Wasser-Abstand `WATER_REPEAT_S` aus `audio/index.js`).
2. MUST: TDD für jede reine Funktion und jeden Helfer mit Test (rot sehen, dann Code); Bildschirm-Verdrahtung über Smoke. Tests mit simulierten Sekunden setzen `{ timeout: 10_000 }` oder mehr.
3. MUST: Schichten: alles in `adapters/`; `stable-pointer.js`, `reactions.js` rein; `care-runner.js` ohne DOM, ohne Timer (Zeit nur über `update(dt)`), kein `Date.now()`/`Math.random()`.
4. MUST: Hotspots: `stable-screen.js`, `stable-pointer.js`, `care-runner.js`, `reactions.js`, `drag-ghost.js` gehören nach STA-016a jetzt diesem Ticket und danach keinem mehr; `selections.js` und `platform/test-selection.js` nur dieses Ticket; in `test-hooks.js` nur das Feld `spots` und `stableTestSelection`.
5. MUST NOT: `stable-layout.js`, `stable-hud.js`, `stable-icons.js`, `stable-places.js`, `present-roster.js`, `selections/*.js`, `move-in.js`, `ride-choice.js`, `stable-help.js`, `appearance-editor.js`, `fixed-files.test.js`, `input/**`, `view3d/**`, `domain/**`, `application/**`, `audio/**`, `main.js`, `tuning.js`, `tests/smoke/{stable,stable-release2,helpers}.*` ändern. Release-2-Zustand im Spiel bleibt (vier Buttons ausgegraut, R38 über `present-roster.js`).
6. MUST: Feste Schnittstellen nur additiv (`deps.gesture`, `care.*`, `ghost.*`); bestehende Tests bleiben grün und werden nicht abgeschwächt; geändert werden nur die drei Fälle, die STA-016a ausdrücklich für STA-016b offen ließ (Entscheidungen 1, 2, 10).
7. MUST: Button-Texte passen (`hud.fitLabels()` nach dem Füllen der Plätze); Smokes warten auf `settled`, nie auf feste Zeiten (Ausnahme: kurze Abstände zwischen zwei Tipps).
8. MUST: Gates per `gates.sh`: `fast` nach jedem Schritt, `full` im Hintergrund vor dem Commit, Meldung abwarten; Scratch nur in `<scratch>`.
- Entscheidung 1 (Strich): Ein Strich des Symbols = ein Weg von `autoStrokeS` (Ticket „je Strich", Kommentar in `tuning.js`, Strich-Auswertung zählt je Weg); STA-016a rechnete hin und zurück je Strich. „Streicheln" (Button und Tipp) führt deshalb 2 Striche aus, im Bild wie bisher. In `drag-ghost.test.js` wird „one stroke = two legs" auf „one stroke = one leg" umgestellt (gleiche Prüftiefe).
- Entscheidung 2 (Filter, `stable-pointer.js`): `pickQuery(state, { dragged })` ersetzt `pickFilterFor` (Tabelle im Architektur-Block; Werkzeuge mit `tool`, Futter gezogen `mouth`/angetippt `horse`, Wasser `trough`, Mistgabel/Stroh `bedding`, Ablauf → `null`); `isFoodPress` = `held` ∈ `SELECTION_ITEMS.feed`. Die STA-016a-Fälle „close does not pick" werden zu den neuen Erwartungen. Grund: Nach diesem Ticket ändert niemand mehr die Datei, STA-018–020 brauchen alle Filter.
- Entscheidung 3 (Streicheln mit der Hand): `pointerAction(state, event, hit, { busy })` → `{ type: 'pet', point: hit.point, strokes }` bei `close`, `held === 'hand'`, `run === null`, `hit.kind === 'pet'`: `tap` → `strokes: 2` (Symbol streicht an der Stelle), `stroke` → `strokes: 0` (Symbol folgt dem Finger) und nur, wenn `busy` falsch ist (sonst Schnauben bei jedem 26-px-Weg). Bildschirm: `ghost.stroke` nur bei `strokes > 0`, dann `care.run({ type: 'pet' }, box, point)`.
- Entscheidung 4 (Zeiger im Bildschirm): Gasse bleibt beim Flächen-`tap` aus STA-016a. In `close` läuft eine `createStrokeGesture` mit `resolve = pickQuery → scene.pick(rayAt(x, y), filter, { tool })`; Hand → Entscheidung 3, sonst Weiterleitung über `deps.gesture` an die offene Auswahl (nur ohne Ablauf). `down` mit `button` sendet vorher `{ type: 'pick', item: button }` (der spätere `click` wählt dasselbe ohne Wirkung).
- Entscheidung 5 (Symbol folgt): sichtbar nur in `close` ohne Ablauf, ohne Schleier und Verlust. Position aus `down`/`move` (`inside`) aller Zeigerarten und aus Schweben (`pointermove` mit `buttons === 0`, Maus/Stift) an der Bühne; `pointerleave`, `move` außerhalb und Loslassen eines Fingers → `unfollow`. Ein `down` im Bild bricht einen laufenden Strich ab. Die Strich-Bewegung hat Vorrang vor dem Folgen. `hold(state.held)` in jedem `present()`; `data-item` am Symbol.
- Entscheidung 6 (Abbrechen): `cancelPetting()` nur, wenn sich `view` oder `box` ändert (STA-016a: jeder neue Zustand). Grund: Wählen, Schließen der Auswahl und `runStart`/`runEnd` dürfen die zufriedene Reaktion nicht abschneiden (R17).
- Entscheidung 7 (zufriedene Reaktion): Bei `cared` ohne Ablauf zuerst die Reaktion der Aktion (z. B. Kauen), danach `content`; höchstens eine wartet, ein neuer Tipp spielt seine Reaktion sofort und `content` folgt danach. Bei `dryWalk`/`wash` wartet `content` auf `runEnded()`. `content` = `emote('content')`, `sfx: ['snort', 'whinny']`, `sfxAtS: [0.4, 1.3]` (Schnauben und Kopf-hoch-Phase der Bewegung aus `care-motion.js`), Text `stable.bubble.content`. Fällige Klänge spielen auch nach einer neuen Reaktion; nur `cancel()` löscht sie. `content(box, { done })`: dieselbe Fassung; `done` genau einmal (Ende der Bewegung, Ablösung, `cancel`), nie synchron. `busy` = Bewegung läuft oder `content` wartet (ohne Glanz-Ausklingen).
- Entscheidung 8 (Reihenfolge in `run`): `careFor` (oder `outcome`) → `reconcile()` → `newHorses` an alle Anmelder (`onNewHorses`, nur bei nicht leerer Liste) → Reaktion (Bewegung, Klänge, `burst(kind, point)` nur mit Punkt, Text). Wasser: `waterOn()` spielt `water` sofort und dann alle `WATER_REPEAT_S` in `update`, doppelt ohne Wirkung; `waterOff()` hört auf; `cancel()` schaltet es auch aus.
- Entscheidung 9 (übrige Reaktionen, `emote`/`sfx`/`burst`): `eats` chew/[chew]; `drinks` drink/[water]; `full` full/[snort]; `notThirsty` full/[]; `dirtFalls`, `spotDone`, `toolDone` –/[brush, dirtFall]/dust; `alreadyClean` –/[brush]; `mucked` –/[straw]/straw; `bedded` –/[straw]/straw; `boxTidy`, `needsBedding`, `needsMucking`, `blanketOn`, `blanketOff` snort/[snort]; `walkStart`, `washStart` –/[]; `enjoysPet` unverändert. Texte `stable.bubble.<id>`: kurz, ohne „!" (Test in `i18n/stable.test.js`), ohne „nicht/kein/schade/traurig" bzw. „not/no/sad/sorry".
- Entscheidung 10 (`reactions.test.js`): Der Fall „`eats` has no view yet" entfällt mit der Zuordnung; die übrigen Fälle bleiben.
- Entscheidung 11 (Rahmen): Buttons der Auswahl stehen per Inline-Lage in `layout.cells` (CSS im Abschnitt STA-016b: `.stable-slot-strip[data-selection] > .stable-btn { position: absolute }`), so bleiben `stable-layout.js` und `stable-hud.js` unverändert. Bildschirm: `present()` → `places.show` → `frame.show(state, layout)` → `hud.fitLabels()`; `onAction(feed|groom|box|afterRide)` sendet `{ type: 'open', selection }`, wenn verfügbar; `cancelRun` und `notifyFiles` laufen über den Rahmen.
- Entscheidung 12 (Test-Inhalt): `info().testSelection(name, make)` ersetzt die Datei über `frame.replace` (eine offene wird geschlossen und neu geöffnet), zeigt Bestand und HUD neu; `info().testSelectionLog(name)`. `test-hooks.js` baut `make = (deps) => createTestSelection(deps, content)`. Format (JSON): `{ buttons: [{ id, icon?, labelKey?, disabled?, item?, action?, answer?, strokes?, run?, content? }], endRunOnLost? }` (höchstens sechs; `icon` vorgegeben aus `item`/`run`, sonst `hand`; `labelKey` aus `stable.action.<name>`). `item`: Tipp/Ziehen-Start wählt es; mit diesem Item gewählt: Tipp im Bild mit Ziel → `ghost.stroke(…, { strokes ?? 1 })` + `care.run(action, box, target.point, { outcome: answer })`, Strich → nur `care.run`, ohne `action`/`answer` nur Protokoll. `run`: `care.run({ type: run }, …, { outcome: answer })` → `runStart` → `scene.play(run, box)`, `wash` verbindet `onJet` mit `waterOn`/`waterOff`; `done` → `runEnd` (falls noch laufend), dann `care.runEnded()`, nach einem Verlust erst nach `restored`. `content`: `care.content(box, { done })`. `endRunOnLost`: bei `lost` mit laufendem Ablauf `back`. `cancelRun` → `cancel()` des Ablaufs. Protokoll `{ open, messages, gestures: [{ type, kind, spot }], contentDone, runs: [{ kind, cancelled }] }`.
- Entscheidung 13 (`spots`): `info().spots` = `spotPoints(state.box)` je Stelle über `project`, `null` bleibt `null`; `snapshotStable` reicht `spots` durch (sonst `null`).

## Files

- Owns: `src/adapters/ui/screens/stable/{stable-screen,stable-pointer,care-runner,reactions,drag-ghost,selections}.js` + Tests (`selections.test.js` neu), `src/adapters/platform/test-selection.js` + `test-selection.test.js` (neu), `src/adapters/platform/test-hooks.js` (nur `spots`, `stableTestSelection`) + `test-hooks.test.js` (neuer Block), Abschnitte STA-016b in `src/adapters/ui/i18n/stable.js` und `src/adapters/ui/styles/stable.css`, `tests/smoke/stable-pet.spec.js`, `tests/smoke/stable-selections.spec.js`, diese Spec (Anhang „Messwerte" am Ende), Architektur-Block STA-016b, Ticket-Haken und „Offene Punkte".
- Reads: `application/stable-flow.js` (`SELECTION_ITEMS`, Ereignisse), `application/stable-service.js` (`careFor`), `domain/stable/{care,grooming}.js` (`REACTIONS`, `TOOLS`, `TOOL_SPOTS`, `SPOTS`), `domain/sim/tuning.js`, `shared/events.js`, `input/{pointer-surface,stroke-gesture}.js`, `view3d/stable/stable-scene.js` (`pick`, `spotPoints`, `play`, `burst`, `project`), `view3d/horse/care-motion.js` (Dauern), `audio/index.js`, `ui/screens/stable/{stable-hud,stable-layout,stable-icons,stable-places,present-roster}.js`, Smokes `stable.spec.js` und `stable-release2.spec.js` (Muster).
- Forbidden: Constraint 5; jede fremde Smoke-Datei.

## Tasks

1. `<scratch>` anlegen; Gate `fast` auf dem Ausgangsstand.
2. Rot/grün `reactions.js`: alle `REACTIONS` + `content` (Entscheidungen 7, 9, 10), `sfxAtS`; Texte DE/EN im Abschnitt STA-016b.
3. Rot/grün `stable-pointer.js`: `pickQuery` je `held` und Ansicht, `isFoodPress`, `pointerAction` mit `pet` (Tipp, Strich, `busy`, andere Treffer, Ablauf).
4. Rot/grün `drag-ghost.js`: Strich = ein Weg, `hold` (Hand + 13 Items, `data-item`), `follow`/`unfollow`, Vorrang der Strich-Bewegung, Neustart ohne Warteschlange.
5. Rot/grün `care-runner.js`: `burst`, `newHorses` (W13, W14), `content` nach der Aktion (W7), Aufschieben (W8), `content(box, { done })` (W9), `busy` = Bewegungsdauer (W10).
6. Rot/grün `care-runner.js`: `sfxAtS` in `update`, `waterOn`/`waterOff` (W11, W12), `cancel`, `outcome`-Option.
7. Rot/grün `selections.js` (jsdom): Erzeugen, Öffnen/Schließen nach Zustand, höchstens eine offen, Zellen-Lage, siebter Button wirft, `notify` an alle, `cancelRun`, `replace`, `available`.
8. Rot/grün `platform/test-selection.js` (jsdom, falsche `deps`): Buttons, `pick`, Tipp im Bild, Ablauf mit `onJet`, `content`, `endRunOnLost`, Warten auf `restored`, Protokoll.
9. Rot/grün `test-hooks.js`: `snapshotStable` mit `spots`; `stableTestSelection` setzen/Protokoll.
10. `stable-screen.js` verdrahten (Entscheidungen 3–6, 11–13), Button „Streicheln" mit 2 Strichen; CSS-Abschnitt; Gate `fast`.
11. Smoke `stable-pet.spec.js` (P1–P7, K1, K2) schreiben und einzeln laufen lassen.
12. Smoke `stable-selections.spec.js` (R1–R8, W6–W9, W13, G1–G3, A1–A3) schreiben und einzeln laufen lassen.
13. Refactor, Kopfkommentare (`stable-screen.js`, `drag-ghost.js`, `care-runner.js`, `selections.js`); Gate `fast`.
14. Architektur-Block gegenlesen; Ticket: Nachweis je Kriterium, Haken, „Offene Punkte"; Messwerte (Laufzeiten, Bildvergleich) nur im Anhang hier.
15. Gate `full` im Hintergrund, Meldung abwarten; Commit `STA-016b`.

## Verification

Smoke-Rahmen: `?testhooks`, Spielstand wie in `stable.spec.js` (Box 1 Pferd mit allen offenen Bedürfnissen und schmutziger Box, Box 3 Pony); `stable-pet.spec.js` auf dem Tablet (1024 × 768, `hasTouch`) und bei 568 × 320; Test-Inhalte über `__zhfTest.stableTestSelection`; Klänge über `audio().sfxCounts`.
- P1: Maus schwebt über der Bühne in `close`: `.stable-ghost[data-item="hand"]` sichtbar, Mitte ≤ 2 px vom Zeiger über drei Bewegungen; Finger (CDP) `down`/`move` folgt, nach `up` verborgen; in Gasse und Editor nie sichtbar (Smoke `stable-pet.spec.js`).
- P2: Tipp auf `spots.neckShoulder` und Button „Streicheln": je `snort` +1, `settled` falsch, Bildvergleich um `anchors.mouth` vor und 1,0 s nach dem Tipp über Schwelle (Anhang), Bilder als Test-Anhang (Smoke `stable-pet.spec.js`).
- P3: Finger zieht hin und her über `anchors.pet` (je Weg ≥ 1,5 × Schwelle): `snort` ≥ +1, Bubble sichtbar, danach `settled` (Smoke `stable-pet.spec.js`).
- P4: Tipp auf `spots.neckShoulder`: Symbol während der Bewegung ≤ 6 % der kürzeren Seite + 4 px vom Punkt, `snort` +1 (Smoke `stable-pet.spec.js`); `pointerAction` Tipp → `{ type: 'pet', point, strokes: 2 }` (Unit `stable-pointer.test.js`).
- P5: zwei Tipps im Abstand von 0,3 s an `spots.neckShoulder` und `anchors.pet`: nächstes Bild Symbol bei `anchors.pet`, `snort` +2, `settled` ≤ 2,4 s + 1 s nach dem zweiten Tipp (Smoke `stable-pet.spec.js`).
- P6: Tipp auf die übrigen 13 `spots` und neben das Pferd: kein `snort`, Zustand gleich; Button „Streicheln" streicht an `anchors.pet` (Smoke `stable-pet.spec.js`); andere Treffer, `null`, Ablauf → `null` (Unit `stable-pointer.test.js`).
- P7: Finger wischt über Hals und Schulter (`snort` ≥ +1): `scrollX/Y` 0, `visualViewport.scale` 1, keine Markierung (Smoke `stable-pet.spec.js`).
- R1: Test-Inhalt `feed`, Button `feed` aktiv: Tipp → `selection: 'feed'`, sichtbar nur Test-Buttons + `back`, keine der sieben, keine Pfeile; eine zweite Auswahl erst nach „Zurück" (Smoke `stable-selections.spec.js`; Unit `selections.test.js`).
- R2: offene Auswahl, Box 1 und 3: `boxes[b].front` falsch, `anchors` von Maul, Krippe, Tränke, Boden sichtbar und im Fenster (Smoke `stable-selections.spec.js`).
- R3: keine `prev`/`next` in `buttons`; Pfeiltasten ändern weder `box` noch `selection` (Smoke `stable-selections.spec.js`).
- R4: „Zurück" und Esc führen je in `close` ohne Auswahl (Smoke `stable-selections.spec.js`).
- R5: `held` = `hand` nach Öffnen, `hay` nach Wahl, `hand` nach Schließen und erneutem Öffnen (Smoke `stable-selections.spec.js`).
- R6: bei offener Auswahl `musicPlaying` falsch, `ambience` `stable`, `ambiencePlaying` wahr (Smoke `stable-selections.spec.js`).
- R7: 568 × 320, Box 1 und 3, sechs Test-Buttons: alle Buttons im Fenster, getrennt, Auswahl ≥ 64 × 64, „Zurück" ≥ 44 × 44, kein Scrollen; `anchors` und 14 `spots` nicht unter Buttons, `.stable-name`, `.stable-needs` (Smoke `stable-selections.spec.js`).
- R8: `buttons` nennt jede Test-Kennung mit `rect` und `disabled` (ein Button `disabled: true`) (Smoke `stable-selections.spec.js`).
- W1: jede Id aus `REACTIONS` und `content` zugeordnet; `emote` eine der sieben oder `null`, `sfx` ⊂ `SFX_NAMES`, `burst` ∈ {dust, straw, null}, `sfxAtS` passend, Texte DE/EN freundlich (Unit `reactions.test.js`).
- W2: `content` → `emote: 'content'`, `sfx: ['snort', 'whinny']` (Unit `reactions.test.js`).
- W3: `eats` chew/[chew], `drinks` drink/[water], `full` `emote: 'full'` ohne `chew` (Unit `reactions.test.js`).
- W4: `dirtFalls`, `spotDone`, `toolDone` mit `brush`, `dirtFall`, `burst: 'dust'`; `alreadyClean` ohne `dirtFall`, `burst: null` (Unit `reactions.test.js`).
- W5: `bedded` mit `straw` und `burst: 'straw'`; `mucked` `burst: 'straw'` (Unit `reactions.test.js`).
- W6: Test-Inhalte `feed` (Heu, Wasser), `groom` (Striegel an `neckShoulder`), `box` (Mistgabel) mit echtem `action`: ohne neues Öffnen fehlen die Symbole Hunger/Durst, `boxes[1].hay`/`water` wahr, `horses[].dirt` kleiner, `boxes[1].state` `mucked`, Speicher gleich (Smoke `stable-selections.spec.js`).
- W7: Antwort `cared`: nach der Bewegung der Aktion `emote('content')`, `snort` bei 0,4 s, `whinny` bei 1,3 s, Text (Unit `care-runner.test.js`); Test-Inhalt mit `answer.cared`: `whinny` +1 (Smoke `stable-selections.spec.js`).
- W8: `wash`/`dryWalk` mit `cared`: kein `content` bis `runEnded()` (Unit `care-runner.test.js`); echter Ablauf `wash`: `whinny` gleich bis `run` `null`, danach +1 (Smoke `stable-selections.spec.js`).
- W9: `content(box, { done })` ruft dasselbe wie W7, `done` genau einmal nach der Dauer (Unit `care-runner.test.js`); Test-Button `content`: `whinny` +1, `contentDone` 1 (Smoke `stable-selections.spec.js`).
- W10: `emote` liefert 2: `busy` genau 2 s (Schritte 1/60 s), danach falsch (Unit `care-runner.test.js`).
- W11: `run(wash)` spielt kein `water`; `waterOn` sofort und alle 0,4 s ± 1/60, nach `waterOff` keins mehr (Unit `care-runner.test.js`).
- W12: `run(wash)` und `runEnded()` ohne `waterOn`: kein `water` (Unit `care-runner.test.js`).
- W13: `newHorses: [7]` → Anmelder genau einmal `[7]`, ohne Anmelder kein Fehler (Unit `care-runner.test.js`); Test-Antwort `[7]`: Ansicht und Auswahl bleiben, nächster Tipp wirkt (Smoke `stable-selections.spec.js`).
- W14: `run(wash)` mit `cared` und `[7]`: Anmelder sofort, `content` erst nach `runEnded()` (Unit `care-runner.test.js`).
- G1: Test-Inhalte `feed` (5), `groom` (6), `box` (2): je Wahl `.stable-ghost[data-item]` mit `.stable-icon-<item>`, folgt der Maus, `elementFromPoint` an seiner Mitte ist nicht das Symbol (Smoke `stable-selections.spec.js`; Unit `drag-ghost.test.js`).
- G2: Striegel mit `strokes: 3`, Tipp auf `spots.neckShoulder`: Symbol-x je Bild zeigt ≥ 2 Richtungswechsel, `settled` falsch bis ≥ 3 × `autoStrokeS` − 0,1 s (Smoke `stable-selections.spec.js`; Unit `drag-ghost.test.js`).
- G3: zweiter Tipp nach 0,5 s auf `spots.croup`: nächstes Bild Symbol dort, `settled` nach 3 × `autoStrokeS` ± 0,5 s ab dem zweiten Tipp (Smoke `stable-selections.spec.js`).
- A1: offene Auswahl, `loseContext`/`restoreContext`: dieselbe Box und Auswahl, Test-Buttons sichtbar, Wahl wirkt (Smoke `stable-selections.spec.js`).
- A2: `afterRide`, `endRunOnLost: true`, `wash` läuft, Verlust: Protokoll `lost`, Auswahl zu; nach der Wiederherstellung `restored` im Protokoll, `whinny` +1 erst danach (Smoke `stable-selections.spec.js`).
- A3: `endRunOnLost: false`: während des Verlusts `view` `close`, `selection` `afterRide`, `run` `wash`; danach Ende nur über den Inhalt (Smoke `stable-selections.spec.js`; Unit `test-selection.test.js`).
- K1: 568 × 320, Box 1 und 3, ohne und mit Test-Auswahl: 14 `spots` ≠ `null`, sichtbar, im Fenster, nicht in Buttons, `.stable-name`, `.stable-needs` (Smoke `stable-pet.spec.js`).
- K2: Tipp auf jeden der 14 `spots` mit einem Werkzeug aus `TOOL_SPOTS` (Test-Inhalt `groom` ohne `action`) → letzte Geste `{ kind: 'spot', spot }`; der Punkt wird vor jedem Versuch neu gelesen und ein Fehltreffer höchstens zweimal wiederholt, weil der Schweif schwingt (Smoke `stable-pet.spec.js`; Unit `test-hooks.test.js`).

## References

- Feh & de Mazières (1993), Normando et al. (2003, pubmed 14535480): Kraulen an Widerrist und Hals senkt die Herzfrequenz → Streichel-Stelle Hals/Schulter, Reaktion „stupsen".
- W3C Pointer Events 3 / MDN „Pointer events": `buttons === 0` bei Schweben von Maus und Stift, Touch ohne Schweben → Symbol folgt beim Schweben nur Maus/Stift.
- Projekt: Konzept R6, R7, R10, R15–R23, R26, R34–R36; Architektur (siehe Kopf); Mini-Specs STA-016a, STA-014b (Filter, `spotPoints`, `click` nach Ziehen ab Button), STA-013b (`play`, `onJet`, Abbruch bei Wiederherstellung), STA-011 (`REACTION_DURATIONS_S`, Phasen von `content`), STA-006 (`WATER_REPEAT_S`, `water` 0,6 s).

## Anhang: Messwerte (2026-12-07, Tablet 1024 × 768, SwiftShader)

- Bildvergleich P2 (Ausschnitt um `anchors.mouth`): Rauschen ohne Bewegung 0,0018; 1,0 s nach dem Tipp 0,058; Button „Streicheln" 0,0625. Schwellen im Smoke: bewegt ≥ 0,02, nicht bewegt ≤ 0,01.
- Dauer `settled` nach einem Tipp: 2,45 s (zwei Striche à `autoStrokeS`); Symbol des zweiten Tipps landet bei (396, 370) gegen Streichel-Stelle (398, 370).
- G2: Striegel mit 3 Strichen: 1,50 s Dauer, 3 Richtungswechsel im Abtastverlauf (Schwelle ≥ 2; der Anflug vom Zeiger zum Punkt kann einen weiteren bringen); zweiter Tipp 1,39 s.
- W8: echter Ablauf `wash` dauert ca. 15,3 s; `whinny` während des Ablaufs 0, danach genau 1. Der Smoke wartet mit 240 s Zeitgrenze.
- A2/A3: Verlust bei laufendem `wash`: mit `endRunOnLost` Auswahl `null`, Protokoll `lost`, `cancelRun`, nach der Wiederherstellung `restored` und `whinny` +1; ohne `endRunOnLost` bleiben `afterRide` und `wash` bis zur Wiederherstellung, danach Abbruch durch die Szene.
- K1 (568 × 320, Box 1 und 3, mit und ohne Auswahl): keine verdeckte Körperstelle gefunden.
- P7: Wischen mit dem Finger: `snort` +2, Bubble sichtbar, kein Scrollen, kein Zoomen, keine Markierung.

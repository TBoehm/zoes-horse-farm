# STA-019 – Putzen: sechs Werkzeuge, Schmutz fällt ab (Mini-Spec)

Ticket `docs/features/pferdestall/tasks/STA-019-web-putzen.md`; Vertrag: Architektur „Oberfläche" (feste Schnittstellen, „Festlegungen zu Streicheln mit der Hand und Pflege-Rahmen (STA-016b)", neu „Festlegungen zum Putzen (STA-019)"), „Fachlogik" (`grooming.js`, Reaktionen, Spielwerte), „Stall-Szene" (`setCare` mit `hoof`, `pick`/`spotPoints`, STA-014b), „Tests", „Umsetzungswellen und Datei-Ownership". Parallel zu STA-018 und STA-020 (gleiche Basis).

## Outcome

`selections/groom.js` meldet `available: true`; „Putzen" ist in der Nahansicht nicht mehr ausgegraut und öffnet sechs Werkzeug-Buttons (Striegel … Hufkratzer) mit erkennbarem Vorschlag, „gewählt" und „fertig". Strich oder Tipp mit dem gewählten Werkzeug auf eine seiner Stellen läuft über `care.run` (`groomStroke` / `groomSpot`); Schmutz, Staub, Klänge, Decke, zufriedene Reaktion und Versorgt-Zähler kommen aus dem vorhandenen Pflege-Weg. Der Hufkratzer hebt den getroffenen Huf und nur diese Datei setzt ihn wieder ab. Der Block „Groom is greyed out" in `stable-release2.spec.js` ist entfernt, `stable-groom.spec.js` weist alle Kriterien im Browser nach.

## Scope

- In: Inhalt `src/adapters/ui/screens/stable/selections/groom.js` + neuer Test `selections/groom.test.js` (jsdom); Abschnitt STA-019 in `i18n/stable.js` (`stable.item.<ToolId>`, DE + EN) und in `styles/stable.css` (Vorschlag, gewählt, fertig); in `fixed-files.test.js` nur Import und Zeile `['groom', createGroom]`; in `stable-release2.spec.js` nur der Block `'"Groom" is greyed out and opens nothing'`; neue Smoke `tests/smoke/stable-groom.spec.js`; Architektur-Abschnitt „Festlegungen zum Putzen (STA-019)"; Nachweise im Ticket.
- Out: alles aus Ticket-„Out": Pflege-Regeln und Dauer-Spielwerte (STA-001/002), Speichern (STA-007), Pflege-Weg, Rahmen, Zeiger-Symbol, Reaktions-Tabelle, Testhaken (STA-016a/b), Treffer und Strich-Erkennung (STA-014a/b), Huf-Bewegung und zufriedene Reaktion (STA-011), Schmutz-/Decken-Optik (STA-010), Staub (STA-012), Klänge (STA-006), Decke auflegen (STA-020), ?-Button (STA-023), Einzugs-Ankündigung (STA-022b), Füttern (STA-018). Block „needs of greyed-out care" bleibt unangetastet.

## Constraints

- MUST: feste Schnittstelle `createSelection(deps) → { available: true, open(slot), close(), notify(msg), dispose() }` unverändert; genutzt werden nur `deps.box`, `horse`, `flow`, `scene` (`horse(box).setCare`, `project`, `spotPoints`), `care.run`, `pointer` (`on('down')`, `registerDragStart`), `gesture.on`, `ghost` (`stroke`, `cancel`), `t`. Keine neue Datei unter `src/` außer `groom.test.js`.
- MUST: jede Putz-Aktion über `care.run(action, box, hit.point)` mit `{ type: 'groomStroke' | 'groomSpot', tool, spot }`; kein eigener Pflege-Weg, kein direkter Aufruf von `careFor`, `setRoster`, `burst` oder Audio.
- MUST: Den Huf setzt allein diese Datei über `scene.horse(box)?.setCare({ hoof })`, nur wenn sich der Wert ändert; immer nur das Feld `hoof` (nie `head`/`eating`).
- MUST NOT: `stable-screen.js`, `selections.js`, `care-runner.js`, `reactions.js`, `drag-ghost.js`, `stable-icons.js`, `stable-pointer.js`, `stable-hud.js`, `stable-layout.js`, `platform/test-hooks.js`, `platform/test-selection.js`, `input/**`, `view3d/**`, `src/domain/**`, `src/application/**`, `tuning.js`, `stable.spec.js`, `helpers.js` ändern; keine Assets; keine Spielwerte; keine Texte außerhalb des Abschnitts STA-019.
- MUST: Regeln (fertig, Vorschlag, Zuordnung Werkzeug→Stelle, Decke, versorgt) nur aus dem Lesemodell (`toolsDone`, `suggestedTool`, `grooming`) bzw. dem Ergebnis von `careFor` – die Datei entscheidet keine Fachregel.
- Entscheidung: Button-Kennungen = `ToolId` (`curry`, `dandy`, `body`, `sponge`, `comb`, `hoofPick`), wie der Test-Inhalt von STA-016b; Reihenfolge `TOOLS`; Symbol = ToolId (`stable-icons.js`), Beschriftung `stable.item.<ToolId>` (DE Striegel, Wurzelbürste, Kardätsche, Schwamm, Mähnenkamm, Hufkratzer; EN Curry comb, Dandy brush, Body brush, Sponge, Mane comb, Hoof pick), `variant: 'plain'`, nie ausgegraut.
- Entscheidung: Zustände am Button als Attribute, Label bleibt konstant (WAI-ARIA Toggle): `aria-pressed` = gewählt, `data-suggested`, `data-done` (je `"true"|"false"`). CSS (nur `.stable-slot-strip[data-selection="groom"]`): gewählt = 3-px-Rahmen + eingedrückt (inset-Schatten, `translateY(2px)`); Vorschlag = Dreieck-Marke oben mittig im Button + doppelte Kontur (`outline-style: double`, nie gestrichelt, das ist „ausgegraut"); fertig = runde Haken-Marke oben rechts (CSS-Rahmen gedreht, kein neues Symbol). Das Dreieck und der Haken liegen innerhalb des Buttons, die doppelte Kontur des Vorschlags sitzt knapp außerhalb (1 px Abstand, bleibt im Bild); die Rahmenbreite ändert sich bei „gewählt" nicht, nur die Farbe.
- Entscheidung: Aktualisieren der Buttons (`refresh()`) bei `open`, nach eigenem Tipp, bei `notify({type:'reconciled'})`, bei jedem `gesture`-Ereignis und bei `pointer.on('down')` mit `button` (der Bildschirm hat `pick` dann schon synchron gesendet; Emitter in Anmelde-Reihenfolge, `shared/events.js`). Dabei vergleicht `sync()` `flow.state().held` mit dem zuletzt gesehenen Werkzeug: Wechsel → `ghost.cancel()` und Huf-Regel `tool`.
- Entscheidung: Jeder Druck auf einen Werkzeug-Button (Tipp oder Beginn eines Ziehens) und `close()` beenden einen laufenden Spiel-Strich (`ghost.cancel()`); `care.cancel()` ruft die Datei nie (zufriedene Reaktion läuft weiter, R17). Striche zählen unabhängig von `care.busy` (R23: wirkt sofort).
- Entscheidung: Tipp-Striche `tapStrokes(grooming, tool, spot)` = `strokesPerSpot − bisherige Striche` der Stelle, mindestens 1 (fertige Stelle oder sauberes Pferd: 1 Strich zur Reaktion `alreadyClean`); gelesen vor `care.run` aus `deps.horse().grooming`. Das Symbol streicht an Nicht-Hufen am Trefferpunkt `hit.point` (fester Weltpunkt, wie Streicheln); an einem Huf folgt es dem angehobenen Huf (`ghostPointOf(scene, box, spot, point)` rein; Punkt aus `scene.spotPoints(box)`, nur alle 4 Aufrufe neu gesucht, Rückfall `hit.point`). Entscheid Review-Runde 1, 2026-12-08.
- Entscheidung: Huf-Regel `hoofAfter(raised, event)` (rein): `{type:'hit', tool:'hoofPick', spot∈Hufe}` → `spot`; `{type:'tool', held}` mit `held !== 'hoofPick'` → `null`; `{type:'close'}` → `null`; sonst `raised`. Ausgelöst bei `tap` sofort; bei einem Hufkratzer-Zug über einen Huf (`stroke`) hebt der Huf erst am Ende des Zuges (`drop`), nicht unter dem Finger (sonst verfehlt der Rest des Zuges den Huf); ein abgebrochener Zug (`cancel`) hebt nichts; `down` (neuer Druck), `lost` und `cancelRun` verwerfen einen offenen Zug (Entscheid Review-Runde 1/2, 2026-12-08); das Absetzen vor dem Heben des anderen Hufs macht die Bewegung (STA-011). Verlassen der Nahansicht schließt immer vorher die Auswahl (`close()`); `lost`/`restored` ändern nichts (Szene stellt den Huf selbst wieder her).
- Entscheidung: Dauer-Rechnung nur im Test (`groom.test.js`), Annahmen als benannte Konstanten (`DRAG_STROKE_S = 2`, `TOOL_CHANGE_S = 2`, `TAP_S = 1`); Paare aus `TOOL_SPOTS`, Spiel-Striche über `strokeTotalS({ legS: autoStrokeS, strokes: tapStrokes(freshGrooming(), …) })`. Der Smoke-Durchlauf misst Wanduhr-Zeit (`Date.now()` im Test) mit Spielstand `graphicsAuto: false, graphicsLevel: 'low'`, damit das Software-Rendering des Containers (`maxDt` 0,1 s) die Spielzeit nicht dehnt; gemessene Zahl in den PR.
- Entscheidung: i18n-Nachweis in `groom.test.js` (sechs Schlüssel DE+EN vorhanden, verschieden, ohne „!"); `i18n/stable.test.js` bleibt unverändert (gemeinsame Datei der Welle 5).

## Files

- Owns: `src/adapters/ui/screens/stable/selections/groom.js`, `selections/groom.test.js`, `tests/smoke/stable-groom.spec.js`, Abschnitt `// STA-019: grooming` in `src/adapters/ui/i18n/stable.js` (DE und EN), Abschnitt `/* STA-019: grooming */` in `src/adapters/ui/styles/stable.css`, diese Mini-Spec, Abschnitt „Festlegungen zum Putzen (STA-019)" der Architektur, Ticket STA-019.
- Shared (nur die eigene Zeile/den eigenen Block entfernen): `src/adapters/ui/screens/stable/fixed-files.test.js` (Import `createGroom` + Zeile `['groom', createGroom]`), `tests/smoke/stable-release2.spec.js` (nur `test('"Groom" is greyed out …')`).
- Reads: `stable-screen.js`, `selections.js`, `care-runner.js`, `reactions.js`, `drag-ghost.js` (`strokeTotalS`), `stable-hud.js` (`createButtonSlot`, `createButtonRegistry`), `stable-pointer.js`, `input/stroke-gesture.js`, `input/pointer-surface.js`, `domain/stable/grooming.js`, `domain/stable/horse-record.js` (`freshGrooming`), `application/stable-service.js` (`horseView`), `application/stable-flow.js`, `platform/test-hooks.js`, `tests/smoke/stable-selections.spec.js` und `stable-pet.spec.js` (Muster für Gesten), `tests/smoke/helpers.js`.
- Forbidden: siehe Constraints „MUST NOT"; außerdem Abschnitte STA-018/STA-020 in `i18n/stable.js` und `stable.css`.

## Tasks

1. Rot: `groom.test.js` – Schnittstelle (`available: true`, vier Methoden) und Fixed-Files-Zeile entfernen; grün: Datei-Gerüst.
2. Rot→grün: `toolStates(view, held)` → `[{ tool, suggested, chosen, done }]` in `TOOLS`-Reihenfolge (offene, teilfertige, saubere Ansicht, `null`).
3. Rot→grün: `tapStrokes(grooming, tool, spot)` (frisch 3, nach 1 Strich 2, fertig 1, `null` 1).
4. Rot→grün: `hoofAfter(raised, event)` – Tabelle aller Ereignisse.
5. Rot→grün: Dauer-Rechnung (Ziehen ≤ 120 s, Antippen ≤ 60 s) mit benannten Annahmen.
6. Rot→grün: `open(slot)` legt sechs Buttons mit Kennung, Symbol, Label und Attributen an; `registerDragStart(el, tool)` je Button; Tipp sendet `pick`; `close()` leert Abmeldungen.
7. Rot→grün: `refresh`/`sync` – `reconciled`, `pointer down` mit Button, Gesten aktualisieren Attribute; Werkzeugwechsel → `ghost.cancel()`.
8. Rot→grün: `stroke` → `care.run(groomStroke, box, point)`; `tap` → `ghost.stroke(() => project(point), { strokes })` + `care.run(groomSpot …)`; Ziel `null`/nicht `spot` → nichts; `drop`/`cancel` → nichts.
9. Rot→grün: Huf mit nachgestellter Szene (Fake-Stall-Pferd merkt `setCare`-Felder; Fake-`reconcile` setzt nur `head`/`eating`): heben, halten über Striche + `reconciled`, Wechsel Huf, Werkzeugwechsel, `close`, `dispose`.
10. i18n-Abschnitt (6 Schlüssel DE+EN) + Test aus Entscheidung; CSS-Abschnitt.
11. `stable-release2.spec.js`: nur Block „Groom greyed out" entfernen.
12. `stable-groom.spec.js` (Chromium, tablet 1024 × 768 `hasTouch`, phone 568 × 320); Spielstände mit `freshGrooming()`; warten auf `settled`.
13. Gates fast nach jedem Schritt, full vor dem Commit; Architektur-Abschnitt prüfen, Ticket-Nachweise je Kriterium eintragen.

## Verification

Smoke = `tests/smoke/stable-groom.spec.js`; Zustände der Buttons über `[data-stable-button=<id>]` (`aria-pressed`, `data-suggested`, `data-done`), alles andere über `__zhfTest.stable()` und `__zhfTest.store('stable')`.

- Auswahl: „Putzen" `disabled: false` in `buttons`, Tipp → `selection: 'groom'` (Smoke); Release-2-Block entfernt.
- Reihenfolge: Ids der Buttons im Streifen nach Zellen-Lage = `TOOLS` (Smoke).
- Öffnen wählt nichts: `held === 'hand'`, kein `aria-pressed="true"` (Smoke).
- Vorschlag: genau `suggestedTool` trägt `data-suggested="true"`, `held` bleibt `hand`; nach „Striegel fertig" wandert er (Smoke; Regel: `grooming.test.js`, `toolStates` in `groom.test.js`).
- Tipp wählt, Markierung bleibt bis anderes Werkzeug / „Zurück" (Smoke).
- Freie Reihenfolge: Hufkratzer zuerst → Fortschritt gespeichert, Blase nur mit `dirtFalls`/`spotDone`/`toolDone`-Text (Smoke).
- „Zurück" und Esc schließen, `held === 'hand'` (Smoke).
- Zuordnung: je Werkzeug Tipp auf jede fremde Stelle aus `spots` → Spielstand unverändert, Tipp auf eigene Stelle → fertig (Smoke; Regel: STA-002).
- Strich: Ziehen über eine Stelle → gespeicherte Striche +1, `horses[].dirt` sinkt, `sfxCounts` `brush` und `dirtFall` steigen (Smoke; Staub kommt mit derselben Reaktion, `reactions.test.js`).
- Klang: Zuordnung `reactions.test.js`; Smoke mit `sfxMuted: true` zählt kein `brush`/`dirtFall`, mit `sfxVolume: 0.3` schon.
- Stelle fertig nach 3 Strichen, 4. Strich → `alreadyClean`, kein neues `dirtFall`; Schwamm am Kopf → `data-done` (Smoke).
- Ziehen ab Button wählt; Ziehen im Bild bei gewähltem Werkzeug (Smoke, Maus und Finger).
- Ziehen ab Button per Finger (`createFinger`): `scrollX/Y` und `visualViewport.scale` unverändert (Smoke).
- Tipp: Stelle sofort fertig, Stelle sofort fertig, `settled` false und Symbol sichtbar, bis das Spiel fertig ist (Smoke).
- Neuer Tipp während Spiel-Strichen: beide Stellen sofort fertig, Symbol springt (Mittelpunkt nahe neuer Stelle) (Smoke).
- Werkzeugwechsel / Ziehen / „Zurück" während Spiel-Strichen: sofort, Symbol weg (`.stable-ghost` hidden), Stelle bleibt fertig (Smoke; `ghost.cancel` in `groom.test.js`).
- PC: kompletter Werkzeug-Durchgang nur mit `page.mouse` (Klick und Ziehen) (Smoke).
- „fertig" erst nach allen Stellen eines Werkzeugs (Smoke; Regel STA-002).
- Sauberkeit: nach allen 17 Paaren `open` ohne `grooming`, kein `[data-need="grooming"]`, `dirt === 0`; vorher offen (Smoke).
- Erreichbarkeit: alle 14 `spots` nicht `null`, im freien Rechteck, nicht unter einem Button, Pferd (Box 1) und Pony (Box 3) (Smoke).
- Huf heben (Strich und Tipp), halten, absetzen bei anderem Huf / Werkzeug / „Zurück" / Gasse: `horses[].hoof` (Smoke) und `hoofAfter` + nachgestellte Szene (`groom.test.js`).
- Dauer Ziehen ≤ 120 s und Antippen ≤ 60 s: Rechnung in `groom.test.js`.
- Durchlauf nur Antippen, nach jedem Tipp warten auf `settled`, Wanduhr ≤ 60 s, danach Sauberkeit erfüllt (Smoke).
- Sauberes Pferd: alle Werkzeuge wählbar, alle `data-done`, kein Vorschlag, Blase `alreadyClean`, Bedürfnisse unverändert (Smoke).
- Letztes Bedürfnis: `caredCount` +1, `whinny`/`snort` gezählt, nach `settled` (Smoke).
- Decke: Striegel bzw. Kardätsche (Strich, Tipp) → `blanketVisible: false`, auch bei sauberem Pferd; Wurzelbürste, Schwamm, Mähnenkamm, Hufkratzer → bleibt `true` und wirken (Smoke).
- Stand behalten: Auswahl schließen, Gasse, Neuladen → gleiche `data-done`, gleiche Striche, gleiches `dirt` (Smoke).
- Je Pferd: Putzen an Box 1 ändert Box 3 nicht (Smoke).
- Texte: i18n-Test in `groom.test.js` + vorhandener „kein !"-Test; Smoke liest DE- und EN-Beschriftungen (`setLanguage`).
- Größen: sechs Buttons ≥ 64 × 64 mit Abstand > 0, „Zurück" ≥ 44 × 44 (Smoke über `buttons`).
- 568 × 320: kein Button verdeckt oder außerhalb, kein Scrollen, kein `spot` unter einem Button (Smoke).

## References

- Architektur `docs/specs/pferdestall/architecture.md`: „Oberfläche" (feste Schnittstellen, STA-016b-Festlegungen), „Stall-Szene" (`setCare`/`hoof`), „Fachlogik", „Tests", Datei-Ownership; Konzept R6, R7, R15–R17, R19, R20, R22–R24, R32, R34, R36.
- Mini-Specs STA-014b, STA-016a, STA-016b, STA-011 (Huf-Bewegung `care-motion.js` `stepHoof`).
- Putz-Reihenfolge Striegel → Wurzelbürste → Kardätsche → Gesicht → Mähne (Huf je nach Quelle zuerst oder zuletzt; Konzept legt zuletzt fest): https://www.smartpakequine.com/learn-products/how-to-groom-a-horse-for-beginners, https://www.horseandhound.co.uk/features/how-to-groom-a-horse-776506
- Gewählt-Zustand nicht nur über Farbe, `aria-pressed`, Label konstant: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Attributes/aria-pressed, https://w3.org/WAI/WCAG21/Techniques/aria/ARIA5

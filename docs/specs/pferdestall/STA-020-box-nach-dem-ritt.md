# STA-020 – Box und Nach dem Ritt (Mini-Spec)

Ticket `docs/features/pferdestall/tasks/STA-020-web-box-nach-dem-ritt.md` · Welle 5 (Release 3), parallel zu STA-018/019 · Vertrag: Architektur „Oberfläche" (Aufbau, feste Schnittstellen, Festlegungen STA-016a/016b und „Festlegungen zu Box und Nach dem Ritt (STA-020)", mit dieser Spec eingetragen), „stable-flow.js", „Stall-Szene" (`play`, `onJet`, `pick('bedding')`), „Klang", „Tests". Kürzel der Kriterien in Ticket-Reihenfolge: B1–B18 Box, L1–L22 Trockenführen/Abspritzen, D1–D7 Decke, T1–T3 Texte/Größen. `<scratch>` = `/tmp/claude-0/s/349728683545/scratchpad/sta/STA-020`.

## Outcome

- `selections/box.js` und `selections/after-ride.js` melden `available: true`; in der Nahansicht öffnen „Box" und „Nach dem Ritt" ihre Auswahl (2 bzw. 3 Buttons + „Zurück"); R38 hebt sich für Schweiß und Einstreu von selbst auf.
- Mistgabel/Stroh werden per Tipp oder Ziehen ab Button gewählt (markiert) und wirken per Tipp oder Ziehen auf die Einstreu; Trockenführen/Abspritzen starten mit einem Tipp den Ablauf der Szene, Decke schaltet um; alles über `care-runner.js`.
- Während eines Ablaufs zeigt das HUD „Zurück" auf allen Geräten (Entscheidung 1); Ende regulär, per „Zurück"/Esc oder Verlust der 3D-Darstellung schließt die Auswahl, die zufriedene Reaktion kommt erst mit dem Pferd in der Box.
- Alle fünf Gates grün, Review ohne blocker/major, ein Commit `STA-020`.

## Scope

- In: Inhalt von `selections/box.js`, `selections/after-ride.js` (je mit Test), `hudPlan` in `stable-hud.js` (nur der Fall „Ablauf", Entscheidung 1) + `stable-hud.test.js`, Abschnitt STA-020 in `i18n/stable.js` und `styles/stable.css`, `fixed-files.test.js` (nur die Einträge `box`, `after-ride`), Smoke `tests/smoke/stable-box-after-ride.spec.js` (neu), in `stable-release2.spec.js` genau die Tests „"Box" is greyed out…" und „"After ride" is greyed out…", Architektur-Block STA-020, Ticket-Haken und „Offene Punkte".
- Out: Pflege-Weg, Rahmen, Zeiger-Filter, Reaktionen, Symbol am Zeiger, Testhaken (STA-016b); Abläufe, Nässe, Fronten, Kamera (STA-013b); Treffer (STA-014b); Klang (STA-006); Fachlogik (STA-002); Darstellung Decke/Schweiß/Einstreu (STA-010, STA-012, STA-025b); Block „needs of greyed-out care" (Koordinator); Füttern/Putzen (STA-018/019).

## Constraints

1. MUST: Englisch in Code, Kommentaren, Testnamen, Meldungen; Texte nur in `i18n/stable.js` (DE + EN, Abschnitt STA-020); keine Asset-Dateien, keine neuen Symbole (`fork`, `straw`, `dryWalk`, `wash`, `blanketOn`, `blanketOff` aus `stable-icons.js`); kein neuer Spielwert (Dauer `aftercareDurationS`, Strich `autoStrokeS`, Wasser `WATER_REPEAT_S`).
2. MUST: TDD: zuerst die reinen Helfer und die Verdrahtung mit falschen `deps` (jsdom, Muster `platform/test-selection.test.js`) rot sehen, dann Code; Bildschirm-Wirkung über den eigenen Smoke. Tests mit simulierten Sekunden `{ timeout: 10_000 }`.
3. MUST: Schichten: alles in `adapters/`; keine Fachregel in den Dateien: wählbar/ausgegraut nur aus dem Lesemodell (`horse().canBedDown`, `horse().blanket`), Wirkung nur über `deps.care.run` (`careFor`), nie `service`/`setBoxState`/`setBlanket` direkt; kein `Date.now()`/`Math.random()`.
4. MUST: Feste Schnittstelle unverändert (`createSelection(deps) → { available, open(slot), close(), notify(msg), dispose() }`); genutzt nur `box`, `horse`, `scene` (`play`, `project`), `flow`, `care` (`run`, `runEnded`, `waterOn`, `waterOff`), `pointer.registerDragStart`, `gesture.on`, `ghost.stroke`, `t`.
5. MUST NOT: `stable-screen.js`, `selections.js`, `care-runner.js`, `reactions.js`, `drag-ghost.js`, `stable-pointer.js`, `stable-layout.js`, `stable-icons.js`, `present-roster.js`, `platform/**`, `input/**`, `view3d/**`, `domain/**`, `application/**`, `audio/**`, `main.js`, `tuning.js`, fremde Abschnitte, fremde Smoke-Dateien und den Block „needs of greyed-out care" ändern. Bricht ein fremder Smoke wegen `available: true`, nicht abschwächen, sondern dem Koordinator melden.
6. MUST: Buttons nie entfernen und neu anlegen (der Rahmen zählt angelegte Buttons, ein siebter wirft): Zustand nur über `setDisabled`, `setLabelKey`, Attribute und Tausch des Symbols im Element.
7. MUST: Ein ausgegrauter Button wählt und bewirkt nichts: Stroh nur bei `canBedDown` bei der Zeiger-Fläche anmelden (der Bildschirm sendet bei `down` auf einem angemeldeten Button sofort `pick`).
8. MUST: Smokes warten auf `settled`/Zustand, nie auf feste Zeiten (Ausnahmen: Messfenster in L8, L17); Gates per `gates.sh`: `fast` nach jedem Schritt, `full` im Hintergrund vor dem Commit; Scratch nur in `<scratch>`.
- Entscheidung 1 („Zurück" im Ablauf, Offener Punkt aus STA-016b, 2026-12-08): `hudPlan` zeigt bei `run !== null` wie bei offener Auswahl `back`, Name und Bedürfnis-Symbole (kein ?-Platz), auf allen Geräten (R22: „Zurück" bzw. Esc beendet; Design-Tabelle: „Zurück bleibt sichtbar"). Ende über `back` → Effekt `cancelRun` → `after-ride.js` ruft `cancel()` des Ablaufs → `done` → `care.runEnded()`; nie `care.cancel()` (löscht die aufgeschobene zufriedene Reaktion, R17). `stable-hud.test.js`: „a run in the close view leaves no stable button either" wird „a run in the close view shows only back, name and needs".
- Entscheidung 2 (Buttons): Box: `fork` (Symbol `fork`, `stable.item.fork`), `straw` (`straw`, `stable.item.straw`); Nach dem Ritt: `dryWalk`, `wash`, `blanket` (Symbol und Text `blanketOn`/`blanketOff` = was der Tipp tut). Texte DE „Ausmisten", „Einstreuen", „Trocken­führen" (mit weichem Trennstrich, damit das Wort auf zwei Zeilen umbricht), „Abspritzen", „Decke auf", „Decke ab" (kurz, damit die Rundung des Knopfes die zweite Zeile nicht anschneidet; Review-Runde 1, 2026-12-08); EN „Muck out", „Fresh straw", „Walk dry", „Hose down", „Blanket on", „Blanket off".
- Entscheidung 3 (gewählt markieren): `aria-pressed="true"` am Button von `held` (sonst `false`); Hintergrund bleibt der neutrale (das goldene Strohsymbol ginge auf Gelb unter), der Akzent liegt als innerer Ring; CSS im Abschnitt STA-020 nur unter `.stable-slot-strip[data-selection='box']`: Rand 4 px durchgezogen, innerer Ring und Häkchen-Marke per `::after` (Form, nicht nur Farbe; WCAG 1.4.1). Abgleich nach eigenem `click`, nach eigenem `pointerdown` (über einen aufsteigenden `pointerdown`-Listener am Slot, der nach dem `pick` des Bildschirms läuft) und bei `reconciled`.
- Entscheidung 4 (Stroh): `disabled = !horse().canBedDown`; bei `open` und jeder Meldung `reconciled` (offen) neu: `setDisabled`, An-/Abmelden des Ziehens. Ein Tipp auf ausgegrautes Stroh tut nichts (Slot), ein dort begonnenes Ziehen auch (nicht angemeldet).
- Entscheidung 5 (Gesten Box): nur Treffer `kind === 'bedding'` mit `point` und `box === deps.box()`; Aktion nach `held`: `fork` → `{ type: 'muckOut' }`, `straw` → `{ type: 'bedDown' }`. `tap` → `ghost.stroke(() => scene.project(point), { strokes: BEDDING_TAP_STROKES })` + `care.run(action, box, point)`; erster `stroke` eines Drucks → nur `care.run` (Symbol folgt dem Finger); weitere `stroke` desselben Drucks nichts; `drop`/`cancel`/`tap` beenden den Druck. Andere Ziele: nichts, das Gewählte bleibt.
- Entscheidung 6 (Anzeige-Konstante): `BEDDING_TAP_STROKES = 2` in `box.js` (eine Gabel hin und zurück, wie `PET_BUTTON_STROKES`), kein Spielwert: der Zustand ändert sich sofort mit dem Tipp (R23).
- Entscheidung 7 (Ablauf starten, `after-ride.js`): nur ohne laufenden Ablauf (`flow.state().run === null`), ohne Verlust: `care.run({ type: kind }, box, null)` → `flow.send({ type: 'runStart', kind })` → `scene.play(kind, box)`; `wash`: `handle.onJet(w => w === 'start' ? care.waterOn() : care.waterOff())`. `done` → `runEnd`, falls `run` noch läuft, dann `care.runEnded()` (nach einem Verlust erst bei `restored`). Wirft `play`: `console.error`, `runEnd`, `runEnded()`. Kein `pick` (wirkt in `afterRide` nicht).
- Entscheidung 8 (Lebenszeit des Ablaufs): `close()` lässt den Ablauf laufen (bei „Zurück" schließt der Rahmen die Auswahl vor dem Effekt `cancelRun`); `notify({ type: 'cancelRun' })` → `cancel()`; `lost` mit laufendem Ablauf → `flow.send({ type: 'back' })` (nur dieses Modul); `dispose()` → `cancel()`, `waterOff()`.
- Entscheidung 9 (ohne Wirkung; geändert am 2026-12-09, Entscheidung des Product Owners: Während eines Ablaufs blendet `stable-hud.js` die Leiste der Auswahl ganz aus, `hudPlan().strip`; die Buttons bleiben für den Zustand ausgegraut): Während eines Ablaufs sind die drei Buttons ausgegraut (`setDisabled(true)`) und Tipps wirken nicht; zwischen `lost` und `restored` wirken Tipps beider Dateien nicht (wie `ride-choice.js`).
- Entscheidung 10 (Decke): Tipp → `care.run({ type: 'blanket', on: !horse().blanket }, box, null)`; bei `open` und `reconciled`: `setLabelKey`, Symbol im Element per `createIcon` tauschen, danach `fitLabels(slot.el, '.stable-btn-label', { container: '.stable-btn' })` (`ui/fit-text.js`), weil `reconciled` nach `hud.fitLabels()` kommt.
- Entscheidung 11 (Nachweise ohne neues Testhaken-Feld): `test-hooks.js` ist geschlossen (nur STA-016b). Wasser am Strahl: Unit `after-ride.test.js` mit falschem `onJet` + Smoke über `sfxCounts.water`; Dauer: Smoke-Wandzeit 10–20 s (Review-Runde 1, 2026-12-08: obere Grenze von 18 auf 20 s wegen gleichzeitiger Builds, Zahlen im Anhang „Messwerte"), die Spielzeit (15 s) belegt `sequences.test.js` (STA-013b); Hintergrund: `setTabHidden(true)` (Ereignisse) und ein Block des Seiten-Threads von 4 s (`while`-Schleife in `page.evaluate`), dann `setTabHidden(false)`; der Motor begrenzt `dt` auf `maxDt`, also springt der Ablauf nicht vor (Abweichung vom ersten Entwurf: CDP `Page.setWebLifecycleState({ state: 'frozen' })` hielt `requestAnimationFrame` in Headless-Chromium nicht an, Messung im Anhang; 2026-12-08).
- Entscheidung 12 (Texte prüfen): DE/EN-Vollständigkeit und „freundlich" der sechs `stable.item.*` im eigenen `box.test.js`/`after-ride.test.js`; `i18n/stable.test.js` bleibt (deckt „!" schon ab).

## Files

- Owns: `src/adapters/ui/screens/stable/selections/{box,after-ride}.js` + `{box,after-ride}.test.js` (neu, jsdom), `stable-hud.js` (nur `hudPlan`, Fall Ablauf) + `stable-hud.test.js` (der eine Fall), `fixed-files.test.js` (Import und Eintrag `box`, `after-ride`), Abschnitte STA-020 in `src/adapters/ui/i18n/stable.js` und `src/adapters/ui/styles/stable.css`, `tests/smoke/stable-box-after-ride.spec.js`, zwei Tests in `tests/smoke/stable-release2.spec.js`, Abweichung von Constraint 5 (2026-12-08, Review-Runde 1): vier Erwartungslisten im Test W6 von `tests/smoke/stable-selections.spec.js` (STA-016b) um `'sweaty'` ergänzt, weil mit `available: true` R38 das Bedürfnis zeigt (nicht abgeschwächt; dem Koordinator zum Merge gemeldet), diese Spec (Anhang „Messwerte"), Architektur-Block STA-020, Ticket-Haken und „Offene Punkte".
- Reads: `stable-screen.js` (deps, Gesten, `cancelRun`, Esc), `selections.js`, `care-runner.js`, `reactions.js`, `drag-ghost.js`, `stable-hud.js` (Slot: `setDisabled`, `setLabelKey`), `stable-icons.js` (`createIcon`), `ui/fit-text.js`, `platform/test-selection.js` (Muster Ablauf), `application/stable-flow.js` (`SELECTION_ITEMS`), `application/stable-service.js` (`HorseView`), `view3d/stable/stable-scene.js` (`play`, `onJet`, `pick`), Smokes `stable-selections.spec.js`, `stable-release2.spec.js`, `helpers.js` (`setTabHidden`, `createFinger`, `sfxCounts`).
- Forbidden: Constraint 5.

## Tasks

1. `<scratch>` anlegen; Gate `fast` auf dem Ausgangsstand.
2. Rot/grün `stable-hud.test.js` → `hudPlan` im Ablauf (Entscheidung 1).
3. Rot/grün `box.test.js`: Helfer `boxButtons(horse, held)` (Kennungen, Texte, `disabled`, `pressed`) und Texte DE/EN.
4. Rot/grün `box.test.js` (falsche `deps`): `available`, `open` legt 2 Buttons an, `pick` per Tipp, Markierung, Stroh aus/an mit `reconciled` und Anmeldung des Ziehens, `close` meldet alles ab.
5. Rot/grün `box.test.js`: Gesten (Tipp mit Strichen und Punkt, ein `care.run` je Druck, fremde Ziele/Box ignoriert), Verlust/Wiederherstellung.
6. Rot/grün `after-ride.test.js`: Helfer `afterRideButtons(horse, run)` (Decke auf/ab, ausgegraut im Ablauf), Texte DE/EN.
7. Rot/grün `after-ride.test.js`: Start (Reihenfolge `care.run` → `runStart` → `play`), zweiter Start ignoriert, `play` wirft, `done` → `runEnd` + `runEnded`.
8. Rot/grün `after-ride.test.js`: `onJet` → `waterOn`/`waterOff`, Abbruch vor dem Strahl ohne Wasser, `cancelRun`, `close` ohne Abbruch, `lost` → `back`, `runEnded` erst nach `restored`, `dispose`, Decke umschalten mit Symbol-Tausch.
9. `fixed-files.test.js` kürzen; i18n- und CSS-Abschnitt; Gate `fast`.
10. Smoke `stable-box-after-ride.spec.js` schreiben (Tablet 1024 × 768 `hasTouch`; Block 568 × 320), Blöcke einzeln laufen lassen; die zwei Release-2-Tests entfernen.
11. Refactor, Kopfkommentare beider Dateien; Gate `fast`.
12. Architektur-Block gegenlesen; Ticket: Nachweis je Kriterium, Haken, „Offene Punkte"; Messwerte (Dauer, Wasser-Zählung, Hintergrund) nur im Anhang hier.
13. Gate `full` im Hintergrund, Meldung abwarten; Commit `STA-020`.

## Verification

Smoke-Rahmen `stable-box-after-ride.spec.js`: `?testhooks`, Spielstände: `NEEDY` (Box 1 alle vier Bedürfnisse, `boxState: 'dirty'`; Box 3 ohne Bedürfnisse), `SWEATY_ONLY` (Box 1 nur `sweaty` offen), `CLEAN`, `MUCKED`; Audio per Klick entsperrt; Klänge über `sfxCounts`; Zustand über `__zhfTest.stable()`, Spielstand über `store('stable')`.
- B1: `buttons` `box`/`afterRide` `disabled: false`, Tipp → `selection` `box` bzw. `afterRide`; Release-2-Gegenprobe bleibt in `stable.spec.js` über `stableUnavailable` (Smoke).
- B2: offene Box-Auswahl: `buttons` genau `back`, `fork`, `straw` (Smoke; Unit `box.test.js`).
- B3: nach Öffnen `held` `hand`; „Zurück" und Esc → `close`, `selection` null, `held` `hand` (Smoke).
- B4: Tipp `fork` → `held` `fork`, `aria-pressed` true, Rand ≥ 4 px; Tipp `straw` → Wechsel; Schließen → `hand` (Smoke; Unit `box.test.js`).
- B5: `NEEDY`, Tipp `fork`, Tipp `anchors.bedding` → `boxes[1].state` `mucked`, Speicher `mucked`; Bild als Anhang (Smoke).
- B6: `MUCKED`, Stroh, Tipp `anchors.bedding` → `clean` in `boxes` und Speicher (Smoke).
- B7: `NEEDY`: `straw` `disabled`; Klick (force) und Finger-Ziehen ab `straw` in die Box → `held` `hand`, Zustand gleich; nach Ausmisten `disabled: false` (Smoke; Unit `box.test.js`).
- B8: `CLEAN`: Gabel und Stroh je Tipp → Sprechblase `boxTidy`, `state` `clean`, Speicher gleich (Smoke).
- B9: `MUCKED`, Gabel-Tipp → Sprechblase `needsBedding`, `state` `mucked` (Smoke).
- B10: `NEEDY`: Weg A Tipp/Tipp, Weg B Ziehen ab `fork` bis `anchors.bedding` → je `mucked`; Symbol bewegt sich an der Stelle (Smoke liest das Symbol `.stable-ghost` im DOM; `ghostBusy` steht nicht im geschlossenen Testhaken, Review-Runde 2) (Smoke; Unit `box.test.js`).
- B11: Finger-Ziehen ab `fork` → `held` `fork` und `mucked`; gewählt: Ziehen im Bild über die Einstreu wirkt (`MUCKED` + Stroh → `clean`) (Smoke).
- B12: Finger (CDP) ab `fork`/`straw` in die Box: `scrollX/Y` 0, `visualViewport.scale` 1 (Smoke).
- B13: Gabel-Tipp, sofort `straw` wählbar, Stroh-Tipp ≤ 0,3 s später → `clean`, solange `settled` noch falsch (Smoke).
- B14: B5/B6/B10 mit der Maus (Klick und `mouse.down/move/up`) (Smoke).
- B15: Einstreuen → `straw` +1; mit `sfxMuted: true` und mit `sfxVolume: 0` +0 (Smoke; Unit `reactions.test.js`).
- B16: `NEEDY`: nach Ausmisten/Einstreuen `horses[1].open` und `caredCount` gleich, Symbole gleich (Smoke).
- B17: Spielstände `dirty`/`mucked`/`clean` → `boxes[1].state` gleich nach dem Öffnen (Smoke).
- B18: nach B5 und B6 sofort Neuladen → `boxes[1].state` wie davor (Smoke).
- L1: offene Auswahl: `buttons` genau `back`, `dryWalk`, `wash`, `blanket` (Smoke; Unit `after-ride.test.js`).
- L2: Tipp auf jeden der drei → `held` `hand` (Smoke).
- L3: ohne Ablauf „Zurück" und Esc → `close`, `selection` null (Smoke).
- L4: Tipp → `run` gesetzt; ohne weitere Eingabe `run` null nach 10–20 s Wandzeit (Smoke; Spielzeit `sequences.test.js`).
- L5: `dryWalk`: in Stichproben `run` `dryWalk`, `boxes[].front` alle true, `anchors.mouth` in ≥ 80 % der Stichproben im Fenster; am Ende Box-Front false (Smoke).
- L6: `wash`: dasselbe, `horses[1].wet` > 0 am Ende (Smoke).
- L7: `water` +0 direkt nach dem Tipp, > 0 im Lauf, ab `run` null keine Zunahme (Smoke; Unit `after-ride.test.js`, `care-runner.test.js`).
- L8: „Zurück", sobald `water` steigt: 1 s danach Zählung unverändert (Smoke; Unit `after-ride.test.js`).
- L9: Abbruch vor `start` von `onJet`: kein `waterOn` (Unit `after-ride.test.js`, `care-runner.test.js`).
- L10: `NEEDY`: Speicher `needs.sweaty` false direkt nach dem Tipp, für beide Abläufe (Smoke).
- L11: `CLEAN`: beide Abläufe laufen, `open` und `caredCount` gleich (Smoke).
- L12: im Ablauf `dryWalk`/`wash`/`blanket` `disabled`, Tipp ändert `run` und Decke nicht (Smoke; Unit `after-ride.test.js`).
- L13: `back` im Ablauf sichtbar, ≥ 44 × 44; Tipp (Finger) bzw. Esc → im nächsten Bild `run` null, `view` `close`, `boxes[1].front` false, `anchors.mouth` im Fenster; `sweaty` bleibt erfüllt (Smoke; Unit `stable-hud.test.js`).
- L14: nach regulärem Ende und Abbruch: `selection` null, sieben Buttons, `held` `hand`, kein `[data-need="sweaty"]` (Smoke).
- L15: Neuladen im Ablauf → Nahansicht Box 1: `run` null, `anchors.mouth` im Fenster, `sweaty` erfüllt (Smoke).
- L16: `loseContext` im Ablauf → `selection` null, `run` null; nach `restoreContext` `view` `close`, Box 1, `settled` (Smoke).
- L17: Ablauf A ohne, Ablauf B mit 4 s angehaltenem Seiten-Thread (Entscheidung 11): `run` direkt danach gesetzt, Dauer B ≥ Dauer A + 3 s (Smoke).
- L18: nach `wash`: `wet` > 0, sinkt ohne Eingabe auf 0 (≤ 40 s) (Smoke).
- L19: `wet` > 0, dann Neuladen → `wet` 0, `open` gleich (Smoke).
- L20: `SWEATY_ONLY`: regulär und mit „Zurück": `whinny` +0 bis `run` null, danach +1 (Smoke; Unit `after-ride.test.js`).
- L21: `SWEATY_ONLY`, Verlust im Ablauf: `whinny` +0 bis nach `restoreContext`, dann +1 (Smoke; Unit `after-ride.test.js`).
- L22: `SWEATY_ONLY`: `caredCount` +1 direkt nach dem Tipp, auch nach „Zurück" genau +1 (Smoke).
- D1: Tipp `blanket` → Speicher `blanket` true, Text/Symbol `blanketOff`; erneut → false, `blanketOn`; auch in `CLEAN` (Smoke; Unit `after-ride.test.js`).
- D2: Decke Box 3, dann Nahansicht Box 1 und Gasse: `horses[3].blanketVisible` true; dasselbe mit `graphicsLevel: 'low'` (Smoke).
- D3: Decke auf, „Reiten" → Freier Modus: Speicher `blanket` false; zurück im Stall `blanketVisible` false (Smoke).
- D4: Auf/Ab: `open`, `caredCount`, Symbole gleich (Smoke).
- D5: Decke auf, `CLEAN`, `wash` → `blanketVisible` false und Speicher false direkt nach dem Tipp (Smoke).
- D6: Decke auf, `dryWalk` → im Lauf und danach `blanketVisible` true (Smoke).
- D7: Auf, sofort Neuladen → `blanketVisible` true; Ab, Neuladen → false (Smoke).
- T1: Unit `box.test.js`/`after-ride.test.js` (DE/EN je Text, kein „!", keine Wörter „nicht/kein/schade" bzw. „not/no/sorry") + `i18n/strings.test.js`; Smoke: sichtbare Texte in DE und EN (`setLanguage`).
- T2: Tablet: Auswahl-Buttons ≥ 64 × 64, paarweise ≥ 4 px Abstand, `back` ≥ 44 × 44 und Klasse `stable-btn-back` (Smoke).
- T3: 568 × 320, Box 1 und 3, beide Auswahlen: alle `buttons` im Fenster, ohne Scrollen, getrennt; `anchors.bedding` nicht unter Buttons, `.stable-name`, `.stable-needs` (Smoke).

## References

- Pflegepraxis: ridersdeal.com „Pferd abkühlen nach dem Reiten" (10–15 min Schritt führen, dann abspritzen); Pferdepflege-Ratgeber: Abspritzen von den Hufen aufwärts; Ausmisten: Äpfel und nasse Stellen raus, dann frisches Stroh → zwei Schritte, Stroh erst nach dem Ausmisten.
- WAI-ARIA APG „Button" (`aria-pressed` für Umschalter), WCAG 2.2 SC 1.4.1 (nicht nur Farbe) → Markierung der Wahl.
- Chrome „Page Lifecycle API" und CDP `Page.setWebLifecycleState` (geprüft, in Headless ohne Wirkung auf `requestAnimationFrame`) → Hintergrund-Nachweis L17 über angehaltenen Seiten-Thread.
- Projekt: Konzept R6, R7, R10, R15–R17, R20–R24, R32, R34, R36; Architektur (siehe Kopf); Mini-Specs STA-016b (Entscheidungen 4, 7, 8, 11, 12, Anhang W8/A2), STA-013b (`play`, `onJet`, `cancel`, Nässe 25 s), STA-014b (Ziehen ab Button), STA-006 (`WATER_REPEAT_S`, `water` 0,6 s).

## Anhang: Messwerte

Gemessen im Headless-Chromium mit SwiftShader (`tests/smoke/stable-box-after-ride.spec.js`, Tablet 1024 × 768), 2026-12-08.

- Dauer Trockenführen vom Tipp bis `run` null (Wandzeit, L4, L17): rund 15,5 s (Spielzeit 15 s laut `sequences.test.js`).
- Zeit des ganzen Smoke-Tests: Trockenführen 25 s, Abspritzen 46 s (mit Warten auf trockenes Fell, L18).
- L17: Ablauf mit 4 s angehaltenem Seiten-Thread dauert mindestens 3 s länger als ohne (Prüfung im Test).
- Gesamte Smoke-Datei: 25 Tests, rund 9,5 Minuten bei geteilter Maschine.
- Obere Grenze 20 s (Review-Runde 1): bei vier gleichzeitigen Builds wurden 18,4 s gemessen.
- CDP `frozen`: Dauer mit und ohne "Einfrieren" gleich (2026-12-08).
- Abweichung zum Entwurf: Hintergrund-Nachweis (L17) mit angehaltenem Seiten-Thread statt CDP `frozen` (siehe Entscheidung 11).

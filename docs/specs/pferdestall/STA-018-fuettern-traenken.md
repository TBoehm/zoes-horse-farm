# STA-018 – Füttern und Tränken (Mini-Spec)

Ticket `docs/features/pferdestall/tasks/STA-018-web-fuettern-traenken.md` · Welle 5 (Release 3), parallel zu STA-019, STA-020 · Vertrag: Architektur „Oberfläche" (feste Schnittstellen, „Festlegungen … (STA-016b)" und „Festlegungen zu Füttern und Tränken (STA-018)", mit dieser Spec eingetragen), „Fachlogik" (Reaktionen, `extrasLimit`), „Stall-Szene" (`pick`, `anchors`), „Klang", „Tests". Kürzel der Kriterien in Ticket-Reihenfolge: S1–S6 Auswahl, F1–F14 Füttern und Tränken, H1–H7 Hunger und Durst, E1–E4 Extras, B1–B4 ohne Bedürfnis/letztes Bedürfnis, T1–T4 Speichern, Texte, Größen. `<scratch>` = `/tmp/claude-0/s/349728683545/scratchpad/sta/STA-018`.

## Outcome

- `selections/feed.js` meldet `available: true`; „Füttern" öffnet die Auswahl mit Heu, Wasser, Hafer, Karotte, Apfel (+ „Zurück"); das gewählte Futter ist markiert (`aria-pressed`, Rahmen) und folgt dem Zeiger.
- Antippen (Pferd bzw. Tränke), Ziehen ab Button und Ziehen im Bild (Kopf bzw. Tränke) rufen den Pflege-Weg mit `{ type: 'feed', food }` bzw. `{ type: 'water' }`, Box und Trefferpunkt; Fehltreffer bewirken nichts.
- Hunger und Durst sind wieder sichtbar (R38 hebt sich für „Füttern" selbst auf); Krippe, Tränke, Kopf, Symbole, Kauen/Wasser, Extras-Grenze, zufriedene Reaktion und Versorgt-Zähler sind Ende zu Ende im Browser belegt.
- Alle fünf Gates grün, Review ohne blocker/major, ein Commit `STA-018`.

## Scope

- In: Inhalt `selections/feed.js` + neu `selections/feed.test.js` (jsdom), Fall „feed (empty content)" aus `fixed-files.test.js`, Abschnitt STA-018 in `i18n/stable.js` (fünf `stable.item.*`) und `styles/stable.css` (Markierung), neu `tests/smoke/stable-feed.spec.js`, Block „"Feed" is greyed out" aus `stable-release2.spec.js`, eine Zeile in `stable-selections.spec.js` (Entscheidung 8), Architektur-Block STA-018, Ticket-Haken und „Offene Punkte".
- Out: Pflege-Weg, Reaktions-Zuordnung, Symbol am Zeiger, Filter und Strich-Auswertung, Rahmen, Testhaken (STA-016b, STA-014b); Fachlogik/Spielstand (STA-002, STA-007); Bewegungen, Glanz, Klänge, Krippe/Tränke, Kopf-Ziel aus dem Bestand (STA-011, STA-010, STA-006, STA-012, STA-013a); Ankündigung neuer Pferde (STA-022b); ?-Button (STA-023); Block „needs of greyed-out care" (Koordinator).

## Constraints

1. MUST: Englisch in Code, Kommentaren, Testnamen, Meldungen, Dateinamen; Texte nur im Abschnitt STA-018 von `i18n/stable.js` (DE + EN); keine Asset-Dateien; kein neuer Spielwert (Grenze `TUNING.stable.extrasLimit`, Strich-Dauer `autoStrokeS`).
2. MUST: TDD: zuerst rote Fälle in `feed.test.js` (reine Funktion `feedAction`, dann die Datei mit falschen `deps`), dann Code; Verdrahtung im Browser nur über den Smoke.
3. MUST: Schichten: nur `adapters/`; `feed.js` importiert nur `application/stable-flow.js` (`SELECTION_ITEMS`) und eigene Helfer; kein `Date.now()`, kein Timer, kein three.js.
4. MUST: Feste Schnittstelle unverändert nutzen: `createSelection(deps) → { available, open(slot), close(), notify(msg), dispose() }`; nur `deps.box`, `flow`, `scene.project`, `care.run`, `pointer.registerDragStart`, `pointer.on('down')`, `gesture.on`, `ghost.stroke`. Jede Fütter-Aktion läuft über `care.run(action, box, point)`; kein eigener Weg, keine eigene Reaktion, kein eigener Klang.
5. MUST NOT ändern: `stable-screen.js`, `selections.js`, `care-runner.js`, `reactions.js`, `drag-ghost.js`, `stable-pointer.js`, `stable-icons.js`, `stable-hud.js`, `stable-layout.js`, `present-roster.js`, `platform/**`, `input/**`, `view3d/**`, `audio/**`, `domain/**`, `application/**`, `main.js`, `tuning.js`, `selections/{groom,box,after-ride}.js`, `tests/smoke/{stable,helpers}.*`, von `stable-pet.spec.js` außer der Zeile aus Entscheidung 14, im Smoke `stable-release2.spec.js` den Block „release 2: needs of greyed-out care".
6. MUST: Gemeinsame Dateien nur im eigenen Abschnitt (`i18n/stable.js`, `stable.css`); in `fixed-files.test.js`, `stable-release2.spec.js` und `stable-selections.spec.js` nur die genannten Zeilen; kein Test wird abgeschwächt.
7. MUST: Smokes warten auf `settled` und `expect.poll`, nie auf feste Zeiten (Ausnahme: 0,3 s zwischen zwei Tipps, F7); Spielstand setzen nur über `openGame({ save })`, lesen nur über `storeSection`.
8. MUST: Gates per `gates.sh`: `fast` nach jedem Schritt, `full` im Hintergrund vor dem Commit, Meldung abwarten; Scratch nur in `<scratch>`; eigener Vorschau-Server nur auf einem Port über 5000 und danach beenden.
- Entscheidung 1 (Buttons): Reihenfolge `SELECTION_ITEMS.feed` (`hay`, `water`, `oats`, `carrot`, `apple`); `slot.add({ id: item, icon: item, labelKey: 'stable.item.<item>', onTap })`, `onTap` sendet `{ type: 'pick', item }`; je Button `deps.pointer.registerDragStart(el, item)`; die `off`-Funktionen gibt `close()` frei. „Zurück" bleibt der HUD-Button.
- Entscheidung 2 (Markierung, R20): `aria-pressed="true"` genau am Button von `flow.state().held`, sonst `"false"` (Hand: keiner). Abgleich beim Öffnen, nach dem eigenen `onTap`, in `deps.pointer.on('down')` (beim Öffnen angemeldet, also nach dem Bildschirm; dessen `pick` ist dann schon verarbeitet), nach jeder Geste und bei `notify` `reconciled`/`restored`. CSS (Abschnitt STA-018): `.stable-slot-strip[data-selection='feed'] > .stable-btn[aria-pressed='true']` mit Hintergrund `--c-choice-on`, Schrift `--c-choice-on-ink` und innerem Ring `box-shadow: inset 0 0 0 3px var(--c-choice-on-ink)` (Rahmen, nicht nur Farbe; wie `.btn-choice[aria-checked]` im übrigen Spiel).
- Entscheidung 3 (Ziel → Aktion, rein): `feedAction(held, type, target)` in `feed.js`: `tap` + Heu/Extra + `target.kind === 'horse'` → `{ type: 'feed', food: held }`; `drop` + Heu/Extra + `kind === 'mouth'` → dasselbe; `tap`/`drop` + `water` + `kind === 'trough'` → `{ type: 'water' }`; alles andere (`stroke`, `cancel`, `target` oder `point` fehlt, falscher `kind`, `held` außerhalb `SELECTION_ITEMS.feed`) → `null`. Die Filter selbst wählt `stable-pointer.js` (gezogen `mouth`, angetippt `horse`, Wasser `trough`).
- Entscheidung 4 (Ausführen): Ist `feedAction` nicht `null` und gilt `flow.state()` mit `selection === 'feed'` und `run === null`: bei `tap` zuerst `ghost.stroke(() => scene.project(target.point), { strokes: 2 })` (lokale Konstante `TAP_STROKES = 2` wie beim Streicheln: hin und zurück, 2 × `autoStrokeS`; Darstellung, kein Spielwert), dann `care.run(action, deps.box(), target.point)`; bei `drop` nur `care.run` (das Symbol ist schon am Finger). `null` → nichts: kein Symbol-Strich, kein `care.run`, keine Meldung; `held` bleibt. Ein neuer Tipp ruft sofort wieder `ghost.stroke` und `care.run` (beide starten neu, keine Warteschlange, R23).
- Entscheidung 5 (Punkt): `care.run` bekommt den Trefferpunkt (Ticket, Architektur „Pflege-Weg"); die Lage der Sprechblase bleibt bei `stable-screen.js` (STA-016b, danach ohne Eigentümer). Verdeckt die Blase im Bildschirmfoto Kopf oder Tränke, kommt das als Befund unter „Offene Punkte" (kein Kriterium des Tickets).
- Entscheidung 6 (Texte): nur die fünf Beschriftungen `stable.item.hay|water|oats|carrot|apple` (DE Heu, Wasser, Hafer, Karotte, Apfel; EN Hay, Water, Oats, Carrot, Apple); die Reaktions-Texte stehen schon (STA-016b). Kein Hinweis- oder Titeltext (Tipps: STA-023). Den Test der fünf Texte (beide Sprachen, nicht leer, ohne „!", ohne „nicht/kein/schade/traurig" bzw. „not/no/sad/sorry") hält `feed.test.js`, nicht `i18n/stable.test.js` (keine gemeinsame Datei mit STA-019/020).
- Entscheidung 7 (`fixed-files.test.js`): Import `createFeed` und Zeile `['feed', createFeed]` entfallen (Regel „Eine Datei, die eine feste Datei füllt …", Architektur STA-021); die Schnittstelle prüft `feed.test.js`.
- Entscheidung 8 (`stable-selections.spec.js`, STA-016b): Die Zeile `expect(button(s, 'feed').disabled, 'no content yet').toBe(true)` im Test „R1, R3, …" beschreibt den Release-2-Stand, den dieses Ticket aufhebt (wie der Block in `stable-release2.spec.js`); sie entfällt, sonst nichts. Architektur „Tests" ist mit dieser Spec ergänzt.
- Entscheidung 9 (Meldungen): `lost` und `cancelRun` ohne Wirkung (kein Ablauf); `dispose()` = `close()`. Beim Schließen bleiben keine Listener und keine `registerDragStart`-Stile zurück.
- Entscheidung 10 (Smoke-Spielstände): `FEED_SAVE` = Box 1 „Blitz" (Pferd, `needs: { hunger: true, thirst: true }`, sonst offen nichts), Box 3 „Sturm" (Pony, nie geritten, keine Bedürfnisse), `selectedBox: 1`, `caredCount: 0`, `metBoxes: [3]`, `nameAnswered`, `settings: { lang: 'en', stableHelpSeen: true }`; Abwandlungen nur Hunger, nur Durst, `sfxVolume: 0`, `sfxMuted: true`. Nur Hunger und Durst offen, damit Heu + Wasser „versorgt" auslösen (R17, R24).
- Entscheidung 11 (Kopf-Richtung, H5/H6; mehrfach geändert nach Gate-Läufen): Der Pixelvergleich um `anchors.mouth` (20 % × 20 %) maß Hunger gegen Durst nur 0,0006 Unterschied. Ursache war ein Fehler im Smoke, nicht der Szene: `openGame` schreibt einen Spielstand nur in einen leeren Speicher, die Haltungen „nur Durst" und „beides" liefen deshalb auf dem Stand der ersten Schleifenrunde (gleiche Haltung); ebenso prüfte F14 Lautstärke 0 und Stumm auf einem schon versorgten Pferd (Heu ohne Hunger kaut nie, +0 war leer erfüllt). Beide Tests nutzen jetzt je Variante einen neuen Browser-Kontext (`freshPage`). Das Ticket verlangt für H5/H6 „Unit-Test und Smoke mit Bildschirmfoto"; die Richtung belegt der Unit-Test (`stable-horses.test.js`, STA-013a: Kopf-Ziel `manger`/`trough`/`manger`). Der Smoke liest die angezeigten Bedürfnisse (`shown`: nur Hunger, nur Durst, beides, nach dem Heu nur Durst), hängt je ein Bildschirmfoto an und vergleicht den Ausschnitt um `anchors.mouth` je Haltung (eigener Browser-Kontext je Haltung): Hunger gegen Durst größer als `MOVED` (0,02); bei beidem näher an nur Hunger als an nur Durst; nach dem Heu näher an nur Durst als an beidem. Die Werte hängt der Smoke als Annotation `measure` an (Anhang). Die Abnahme der Kopfdrehung am Gerät macht Zoe (Offene Punkte).
- Entscheidung 12 (Lautstärke, F14): `sfxCounts` zählt nur hörbare Effekte; der Smoke zeigt `chew`/`water` +1 bei Standard, +0 bei `sfxVolume: 0` und bei `sfxMuted: true`. Die Verstärkung je Lautstärke belegen die Unit-Tests von STA-006.
- Entscheidung 13 (Fehltreffer-Punkte, F6): auf dem Pony in Box 3 (keine Bedürfnisse, Kopf ohne Ziel; ein Treffer gäbe eine Reaktion mit Blase und wäre sichtbar). „Daneben" = der erste Punkt aus `anchors.trough` (nur für Futter), `anchors.manger`, den vier Punkten der Bühne bei 10 %/90 % von Breite und Höhe, der von jedem `spots`-Punkt und von `anchors.mouth` (für Wasser: von `anchors.trough`) mindestens 15 % der kürzeren Fensterseite entfernt ist; der Smoke bricht mit Meldung ab, wenn keiner passt.
- Entscheidung 14 (Abweichung, `stable-pet.spec.js`): Mit diesem Ticket zeigt das Pferd offene Bedürfnisse wieder (R38 gilt für „Füttern" nicht mehr); der Kopf zeigt dann zur Krippe und bewegt sich leicht. Der Test P2 („a resting horse", Schwelle 0,01) maß so 0,0103 und schlug fehl. Der Spielstand dort braucht keine Bedürfnisse, darum entfällt in `SAVE` an Box 1 genau `needs: { hunger: true, thirst: true }` (Schwelle und Test unverändert).
- Entscheidung 15 (Abweichung, Reihenfolge): Der Testhaken listet „Zurück" zuerst (`back, hay, water, oats, carrot, apple`); S2 prüft die fünf Futter in dieser Reihenfolge nach „Zurück".

## Files

- Owns: `src/adapters/ui/screens/stable/selections/feed.js` + `feed.test.js` (neu), Abschnitt STA-018 in `src/adapters/ui/i18n/stable.js` und `src/adapters/ui/styles/stable.css`, `tests/smoke/stable-feed.spec.js` (neu), in `fixed-files.test.js` nur Entscheidung 7, in `tests/smoke/stable-release2.spec.js` nur der Test „"Feed" is greyed out and opens nothing", in `tests/smoke/stable-selections.spec.js` nur Entscheidung 8, in `tests/smoke/stable-pet.spec.js` nur Entscheidung 14, diese Spec (Anhang „Messwerte"), Architektur-Block STA-018, Ticket.
- Reads: `application/stable-flow.js` (`SELECTION_ITEMS`, `pick`, `back`), `application/stable-service.js` (`careFor`), `domain/stable/care.js` (`feed`, `water`, `EXTRAS`, `REACTIONS`), `domain/sim/tuning.js`, `selections.js`, `stable-screen.js` (Weiterleitung der Gesten, `deps`), `stable-pointer.js` (`pickQuery`, `isFoodPress`), `care-runner.js`, `reactions.js`, `drag-ghost.js`, `stable-hud.js` (`slot.add`), `input/{pointer-surface,stroke-gesture}.js`, `view3d/stable/{stable-scene,hit-volumes}.js`, `platform/{test-hooks,test-selection}.js` (Muster), Smokes `stable-pet.spec.js`, `stable-selections.spec.js`, `helpers.js` (`createFinger`, `storeSection`, `sfxCounts`).
- Forbidden: Constraint 5; jede andere Smoke-Datei, jeder andere Abschnitt der gemeinsamen Dateien.

## Tasks

1. `<scratch>` anlegen; Gate `fast` auf dem Ausgangsstand.
2. Rot/grün `feedAction` (Entscheidung 3): alle fünf Items × `tap`/`drop`/`stroke`/`cancel` × `horse`/`mouth`/`trough`/`spot`/`null`, fehlender Punkt.
3. Rot/grün `createSelection` mit falschen `deps` (jsdom, `createButtonSlot` + Registry): `available` wahr, fünf Buttons in Reihenfolge mit Kennung, Symbol, `labelKey`; `registerDragStart` je Button; Tipp sendet `pick`.
4. Rot/grün Gesten: Tipp → `ghost.stroke` (2 Striche, Punkt) + `care.run`; `drop` → nur `care.run`; Fehltreffer, `run !== null`, andere Auswahl → nichts; zwei Tipps → zweimal sofort.
5. Rot/grün Markierung (Entscheidung 2) und Aufräumen (`close`/`dispose` geben Gesten, `down`-Listener und Drag-Starts frei; `notify` aller vier Typen wirft nicht).
6. Rot/grün Texte der fünf Items (Entscheidung 6) in `feed.test.js`; Texte im Abschnitt STA-018 eintragen.
7. `fixed-files.test.js` (Entscheidung 7); CSS-Abschnitt STA-018; Gate `fast`.
8. Smoke `stable-feed.spec.js` Teil Auswahl, Zeiger, Maus, Finger (S1–S6, F1–F8, F12–F14, T2–T3) schreiben, einzeln laufen lassen.
9. Smoke-Teil Bedürfnisse, Extras, Versorgt, Speichern (F9–F11, H1–H7, E1–E4, B1–B4, T1), einzeln laufen lassen.
10. Smoke-Teil 568 × 320 (T4); Block in `stable-release2.spec.js` und Zeile in `stable-selections.spec.js` entfernen; beide einzeln laufen lassen.
11. Refactor, Kopfkommentar von `feed.js` (Inhalt statt „empty content"); Gate `fast`.
12. Architektur-Block gegenlesen; Ticket: Nachweis je Kriterium, Haken, „Offene Punkte" (Befunde ≤ medium, Blase); Messwerte nur im Anhang hier.
13. Gate `full` im Hintergrund, Meldung abwarten; Commit `STA-018`.

## Verification

Smoke-Rahmen: `?testhooks`, `FEED_SAVE` (Entscheidung 10), Tablet 1024 × 768 mit `hasTouch`, Chromium; Stand über `__zhfTest.stable()`, Klänge über `audio().sfxCounts`, Spielstand über `store('stable')`; `box(n)`/`horse(n)` = Eintrag von `boxes`/`horses` mit `box === n`; „nichts ändert sich" = `horses`, `boxes`, `held`, Spielstand und `sfxCounts` gleich, `.stable-bubble` verborgen. Unit = `feed.test.js`.
- S1: vor dem Füttern `buttons.feed.disabled` falsch; Tipp → `selection: 'feed'` (Smoke); Release 2 belegt die Historie (Block entfernt, `stableUnavailable` in `stable.spec.js` bleibt).
- S2: `buttons` der offenen Auswahl = genau `back, hay, water, oats, carrot, apple` (Entscheidung 15), je mit Symbol `.stable-icon-<item>` (Smoke; Unit Task 3).
- S3: nach dem Öffnen `held` = `hand`, kein Button mit `aria-pressed="true"` (Smoke).
- S4: Tipp auf `carrot` → `held` `carrot`, genau dieser Button `aria-pressed="true"` und `box-shadow` mit `inset`; Tipp auf `hay` wechselt; nie zwei markiert (Smoke; Unit Task 5).
- S5: nach dem Füttern mit Tipp und mit Ziehen bleibt `held` und die Markierung (Smoke).
- S6: „Zurück" und Esc → `selection` `null`, `view` `close`, `held` `hand`; erneut öffnen: `hand` (Smoke).
- F1: Maus zieht `hay`, `oats`, `carrot`, `apple` je vom Button zu `anchors.mouth` → Aktion wirkt (Hunger weg bzw. `extrasGiven` +1); Ziehen auf `spots.head` zählt ebenso (Smoke; Unit Task 2 `drop`+`mouth`).
- F2: `water` vom Button zu `anchors.trough` gezogen → `thirst` weg, `box(1).water` wahr (Smoke).
- F3: Ziehen ab Button wählt das Item (`held` schon nach `down`); mit gewähltem `carrot` Ziehen von einem freien Punkt im Bild zu `anchors.mouth` → `extrasGiven` +1 (Smoke).
- F4: Finger (CDP) von `buttons.hay` in 12 Schritten zu `anchors.mouth`: `scrollX/Y` 0, `visualViewport.scale` 1, keine Markierung von Text, Hunger weg (Smoke).
- F5: Tipp `carrot`, dann Tipp auf `spots.croup` → `extrasGiven` +1, Symbol strich an der Stelle (`settled` falsch, `.stable-ghost` ≤ 6 % der kürzeren Seite + 4 px vom Punkt); Tipp `water`, dann `anchors.trough` → Durst weg (Smoke; Unit Task 4).
- F6: Box 3, Entscheidung 13: `hay` und `carrot` daneben und am Trog (`anchors.trough`) angetippt und von ihrem Button dorthin gezogen, `hay` auf `spots.croup` gezogen (Körper statt Kopf); `water` auf `spots.croup` und daneben angetippt und gezogen (je von seinem Button): nichts ändert sich, `held` bleibt (Smoke; Unit Task 2/4).
- F7: `carrot`, zwei Tipps im Abstand 0,3 s auf `spots.croup` und `spots.back`: gleich nach dem zweiten Tipp `extrasGiven` 2 im Spielstand, `chew` +2, nächstes Bild Symbol am zweiten Punkt (Smoke).
- F8: mit `page.mouse` allein: Klick-Klick (Item, Pferd) und Ziehen (Button → Maul) wirken je einmal (Smoke).
- F9: Heu bei Hunger + Durst → `horse(1).shown` ohne `hunger`, mit `thirst`; `[data-need="hunger"]` 0, `[data-need="thirst"]` 1 (Smoke).
- F10: Wasser bei Hunger + Durst → ohne `thirst`, mit `hunger`; Symbole entsprechend (Smoke).
- F11: `oats`, `carrot`, `apple` bei Hunger + Durst → `open` unverändert, Symbole beide da (Smoke).
- F12: je Fressen (Heu, Extra) `chew` +1, `settled` kurz falsch, Bildvergleich um `anchors.mouth` über Schwelle (Smoke; Zuordnung Unit `reactions.test.js`, STA-016b).
- F13: Wasser auffüllen → `water` +1 (Smoke; Zuordnung Unit `reactions.test.js`).
- F14: Entscheidung 12: Standard +1, `sfxVolume: 0` und `sfxMuted: true` je +0 für `chew` und `water` (Smoke).
- H1: Hunger offen → `box(1).hay` falsch; ohne Hunger (Pony Box 3) wahr (Smoke).
- H2: Durst offen → `box(1).water` falsch; ohne Durst wahr (Smoke).
- H3: nach Heu `box(1).hay` wahr, nach Wasser `water` wahr; Bildschirmfotos vor/nach als Anhang (Smoke).
- H4: Heu ohne Hunger, Wasser ohne Durst, drei Extras → `boxes` unverändert (Smoke „F9 …": nach den Extras und nach Heu und Wasser ohne Bedürfnis; „E1 …": Pony vor und nach Heu, Wasser, Karotte).
- H5: Spielstände nur Hunger / nur Durst / beides: Bildschirmfotos der Nahansicht als Anhang (Smoke); Kopf-Ziel `manger`/`trough`/`manger` (Unit `stable-horses.test.js`, STA-013a).
- H6: Hunger + Durst, Heu → Entscheidung 11 (Bildausschnitt um das Maul), Bildschirmfoto (Smoke; Unit `stable-horses.test.js`).
- H7: Heu geben, Seite neu laden, Stall öffnen: `open` = `['thirst']`, `hay` wahr, `water` falsch, ein Symbol `thirst` (Smoke).
- E1: drei Extras gemischt (`oats`, `carrot`, `apple`) → je `chew` +1, `extrasGiven` 3 (Smoke; Regel Unit STA-002).
- E2: viertes Extra jeder Art → `extrasGiven` 3, `chew` +0, `snort` +1, Blase `stable.bubble.full` (Smoke).
- E3: Box 1 an der Grenze; „Zurück", Pfeil zu Box 3, Auswahl öffnen: `carrot` → `extrasGiven` von Box 3 = 1 (Smoke).
- E4: Pony ohne Bedürfnis: Extra zählt (`extrasGiven` 1); Heu und Wasser lassen `extrasGiven` gleich (Smoke).
- B1: Pony: Heu → `snort` +1, Blase „I'm full", `open` leer; Wasser → Blase „Had enough to drink" (Smoke).
- B2: nie gerittenes Pony (Box 3) bekommt Heu, Wasser, Extra ohne Fehler (`watchPage().errors` leer) (Smoke).
- B3: Box 1 Heu, dann Wasser → `whinny` +1 und `snort` +1 nach dem Kauen bzw. Trinken, Blase „I'm happy" (Smoke).
- B4: `caredCount` 0 → 1 genau nach dem Wasser; Extras, Heu/Wasser ohne Bedürfnis danach → bleibt 1 (Smoke, Spielstand).
- T1: nach jedem Schritt (Heu, Extra) sofort neu laden: `needs`, `extrasGiven` wie davor (Smoke).
- T2: Texte DE/EN der fünf Items vorhanden und freundlich (Unit, Entscheidung 6; `strings.test.js` gleiche Schlüssel); Smoke mit `setLanguage('de')`: Beschriftungen „Heu … Apfel", Blasen ohne „!".
- T3: `buttons` der Auswahl ≥ 64 × 64, paarweise getrennt; `back` ≥ 44 × 44 mit Klasse wie in der Nahansicht (Smoke).
- T4: 568 × 320, Box 1 und Box 3 (Pony): alle sechs Buttons im Fenster, getrennt, kein Scrollen; `anchors.mouth`, `anchors.trough` und 14 `spots` nicht unter Buttons (Smoke).

## References

- Nutrena „The Do's and Don'ts of Feeding Horse Treats" und Mad Barn „Safe Treats for Horses": Leckerli nur wenige Stücke (1–2 Karotten) → gemeinsame Grenze 3 Extras je Runde (`extrasLimit`) passt.
- WAI-ARIA APG „Button Pattern" (Toggle-Button mit `aria-pressed`) → Markierung des gewählten Futters; W3C Pointer Events §10 (`click` nach Capture) → Abgleich über Zustand, nicht über `click`.
- Projekt: Konzept R6, R7, R15–R18, R20, R23, R24, R32, R34, R36, Nicht-Ziel „Kein schädliches Futter"; Architektur (siehe Kopf); Mini-Specs STA-016b (Entscheidungen 2, 4, 7, 9, 12), STA-014b (`registerDragStart`, `click` nach Ziehen), STA-013a (`rosterTargets`), STA-006 (`chew`, `water`).

## Anhang: Messwerte

Aus den Smoke-Läufen (Annotationen `measure` `STA-018 …` des Testberichts):
- H5: Unterschied des Ausschnitts um `anchors.mouth` (Skala 0..1): Hunger gegen Durst 0,1432; beides gegen Hunger 0,0132, beides gegen Durst 0,1433. H6 nach dem Heu: gegen nur Durst 0,0081, gegen beides 0,1439. Die frühere Messung 0,0006 war ein Fehler des Smokes (Entscheidung 11).
- Laufzeit der Smoke-Datei im Lauf mit zwei parallelen Läufen auf dem Rechner: Tablet-Tests je 6 bis 47 s, 568 × 320 6 s.

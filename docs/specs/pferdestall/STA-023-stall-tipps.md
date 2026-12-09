# STA-023 – Mini-Spec: Stall-Tipps – eigener Abschnitt, ?-Button, Umschalter

Ticket `docs/features/pferdestall/tasks/STA-023-web-stall-tipps.md`; Regeln 6, 8, 18, 20–23, 32, 33, 35–37; SRT 6, 10, 51, 56, 57.

## Outcome

- Die Bedienungs-Tipps haben die Abschnitte `ride` und `stable` (`help-panel.js`, Zeilen aus `help-content.js`); welcher Abschnitt,
  welcher Umschalter und welches Ziel „Verstanden" je Herkunft hat, entscheidet `help-sections.js` (rein, getestet).
- Im Stall erscheint der Abschnitt „Stall" von selbst, solange `settings.stableHelpSeen` falsch ist, und über den ?-Button in Gasse
  und Nahansicht ohne Auswahl/Ablauf; „Verstanden" sendet `helpDone`, der Effekt `markHelpSeen` setzt nur `stableHelpSeen`.
- Die Übersicht aus dem Hauptmenü hat den Umschalter „Reiten"/„Stall" (beim Öffnen „Reiten"); erster Start und Pause wie bisher.
  `stable-release2.spec.js` ist gelöscht, SRT-Regel 56 nachgezogen, alle Gates grün.

## Scope

- In: `application/help-sections.js` (+ Test), `settings-service.js` (`markHelpSectionSeen`), `screens/help/help-panel.js` (+ Test),
  `controls-help.js`, `help-content.js` (+ Test), Inhalt von `stable/stable-help.js` (+ Test), eine Zeile `deps` in
  `stable-screen.js`, Abschnitte STA-023 in `i18n/stable.js` und `styles/stable.css`, Umschalter-Regeln in `styles/help.css`,
  Smokes `stable-help.spec.js` (neu), `help.spec.js`, eine Zeile `colors.spec.js`, Löschen von `stable-release2.spec.js` und
  `fixed-files.test.js`, SRT-Konzept R56, Ticket, diese Spec.
- Out: Navigation (`stable-flow.js`, STA-003: Übergänge `help`, `helpReturn`, Pfeile/Enter/Esc wirkungslos), Speicherfeld
  (STA-007), Einstiege (STA-021), Einzüge (STA-022), HUD/Layout/Platz des ?-Buttons/Testhaken (STA-016a), Auswahlen
  (STA-018–020), Klang (STA-006), Hinweis bei 3D-Verlust (STA-016a/STA-024), Inhalt der Übersicht zum Reiten (SRT-012).

## Constraints

- MUST: Test zuerst für `help-sections.js` und `settings-service.js`; Adapter über `help-panel.test.js`, `stable-help.test.js`,
  `help-content.test.js` (jsdom wie `menu.test.js`) und Smoke. Code, Tests, Kennungen englisch; Texte nur in i18n (DE + EN).
- MUST: `createStableHelp(deps) → { helpSeen(), mountButton(slot), open(slot), close(), markHelpSeen(), dispose() }` bleibt;
  `stable-places.js` ruft `mountButton(slots.help)` einmal, `open(slots.tips)` in `help`, `close()` + `slots.tips.clear()` danach.
- MUST NOT: `stable-flow.js`, `stable-hud.js`, `stable-layout.js`, `stable-places.js`, `stable-icons.js`, `test-hooks.js`,
  `register.js`, `ride-screen.js`, `main.js`, `domain/**`, Smokes `stable.spec.js` und andere `stable-*.spec.js` ändern;
  in `stable-screen.js` nur die eine Zeile unten. Kein Rot, keine Spielwerte, keine Asset-Dateien, kein Test abgeschwächt.
- MUST: Smokes warten nur auf Zustände (`settled`, `view`, `box`, Polling); keine engen Wanduhr-Grenzen (CI-Uhr läuft nach).
  Handy-Ansichten (568 × 320) mit Tag `@variant`; Tablet (1024 × 768) und PC ohne Tag.
- Entscheidung (`help-sections.js`): `HELP_SECTIONS`, `HELP_ORIGINS`, `helpSectionsFor(origin)` → `firstStart`: `{ sections:
  ['ride'], initial: 'ride', toggle: false, done: 'startSequence' }`; `menu`: `['ride','stable']`, `'ride'`, `true`, `'menu'`;
  `pause`: `['ride']`, `'ride'`, `false`, `'pause'`; `stable`: `['stable']`, `'stable'`, `false`, `'stableFlow'`; unbekannt wie
  `firstStart`; Ergebnisse eingefroren. `HELP_SEEN_FIELD = { ride: 'controlsHelpSeen', stable: 'stableHelpSeen' }`.
- Entscheidung (Speichern; es gab keinen Schreibweg für `stableHelpSeen`): `settings-service.js` additiv
  `markHelpSectionSeen(section)` → `patch({ [HELP_SEEN_FIELD[section]]: true })`, unbekannt: kein Schreiben.
  „Verstanden" setzt immer den Merker des gezeigten Abschnitts (R37), egal von wo.
- Entscheidung (Herkunft): Menü-Eintrag `help` → `app.go('controlsHelp', { origin: 'menu' })`; `fromPause` → `pause`; sonst
  `firstStart`. `done`: `startSequence` → `app.go(nextStartScreen(store))`, `menu` → `app.go('menu')`, `pause` → `app.pop()`.
  Musik wie bisher (`music: !fromPause`). Der Umschalter steht bei jedem Öffnen auf `initial` (Zustand nur im Screen).
- Entscheidung (`help-panel.js`): `createHelpPanel({ h, t, sections, section, toggle, mode, titleKey, onDone })` →
  `{ el, section(), mode(), controls() }`. Aufbau wie bisher: `section.panel.panel-help[data-help-section]`, `.help-head` mit
  `h2` (`titleKey`), bei `toggle` `choiceGroup` `name 'helpSection'` (Werte `ride`/`stable`, Texte `help.section.*`, Gruppen-Text
  `help.stable.switch`) vor `helpMode`, `ul.help-list` mit `li.help-row[data-help]`, „Verstanden" `button.btn.btn-menu
  [data-action="help-done"]` → `onDone(section)`. Wechsel des Abschnitts behält die Eingabeart. Fokus beim Öffnen auf der
  gewählten Option von `helpMode` (bestehender Smoke bleibt gültig). Titel: Menü/Start/Pause `help.title`, Stall `help.stable.title`.
- Entscheidung (Zeilen): `STABLE_KEYBOARD_ROWS`, `STABLE_TOUCH_ROWS` mit `{ id, icons, keys?, textKey }`; `icons` nur aus
  `ICON_IDS` (`stable-icons.js`, `createIcon`), Tasten als `kbd.keycap`. Ids und Symbole: `boxes` (`prev`, `next`; Tastatur dazu
  ← →), `open` (`action-box`; Tastatur dazu Enter), `items` (`hay`, `curry`), `pet` (`action-pet`), `ride` (`action-ride`).
  `rowsFor(mode, section = 'ride')` (bisherige Aufrufe gültig). Größe der Symbole (40 px, Handy 34 px) im Abschnitt STA-023.
- Entscheidung (Texte, für eine 3. Klasse): `help.section.ride` Reiten/Riding, `help.section.stable` Stall/Stable,
  `help.stable.switch` „Tipps für"/„Tips for", `help.stable.title` „Tipps für den Stall"/„Stable tips", `help.stable.button` „?",
  `help.stable.open` „Stall-Tipps zeigen"/„Show stable tips"; `help.stable.{kb,touch}.{boxes,open,items,pet}`, `help.stable.ride`
  nach der Tabelle des Tickets (z. B. DE „Pfeil-Buttons oder Pfeiltasten: Box wechseln", „Box antippen: nah zum Pferd").
  Genannte Buttons tragen exakt deren Text (`stable.action.pet`, `stable.action.ride`, `stable.ride.free`, `stable.ride.course`).
- Entscheidung (?-Button): `mountButton(slot)` → `slot.add({ id: 'help', icon: null, labelKey: 'help.stable.button', variant:
  'help', onTap: () => flow.send({ type: 'helpOpen' }) })`, `aria-label`/`title` = `help.stable.open` (folgt `onLangChange`). Änderung bei der Umsetzung: `stable.spec.js`
  (`buttonProblems`, STA-016, bleibt unverändert) verlangt an jedem Stall-Button ein `svg` und ein Label, das nicht abgeschnitten
  ist; deshalb setzt `stable-help.js` einen gezeichneten Ring (eigenes Inline-`svg`, kein Eintrag in `stable-icons.js`) hinter
  das „?".
  Sichtbar ist er nur, wo das HUD den Platz zeigt (Gasse, Nahansicht ohne Auswahl/Ablauf); ohne Platz bleibt er versteckt, nicht
  ausgegraut. CSS: hell mit Rahmen wie „Zurück", füllt den 44-px-Platz, „?" groß und fett.
- Entscheidung (Ansicht `help`): `open(slot)` legt `div.stable-help` (ganzes Fenster, Schleier, fängt Zeiger) mit dem Panel
  (`helpSectionsFor('stable')`, `mode` = `defaultHelpMode(inputMode.touch)`) in `slot.el` und trägt „Verstanden" und die zwei
  Eingabeart-Buttons mit `slot.register` als `helpDone`, `helpKeyboard`, `helpTouch` ein. `onDone` → `flow.send({ type:
  'helpDone' })` (speichert selbst nicht). `markHelpSeen()` → `settings.markHelpSectionSeen('stable')`; `helpSeen()` →
  `settings.get().stableHelpSeen === true`. Sprachwechsel bei offener Ansicht baut das Panel mit Abschnitt und Eingabeart neu.
- Entscheidung (Zusatz-Regel, feste Schnittstelle): `deps` in `createFiles()` von `stable-screen.js` bekommt additiv
  `inputMode: ctx.inputMode` (der Vertrag nennt die Eingabeart, STA-016a gab sie nicht mit); in `architecture.md` nachgetragen.
- Entscheidung (fremde Tests): `fixed-files.test.js` (nur leerer Inhalt) und `stable-release2.spec.js` (letzter Block) werden
  gelöscht; `colors.spec.js` erwartet in der Menü-Übersicht 4 statt 2 `btn-choice` (Kommentar: zwei Umschalter).
  `help.css` bekommt nur eine Regel, damit Titel und beide Umschalter bei `max-height: 560px` umbrechen statt zu überlaufen.
- Entscheidung (Einstieg „Zurück" aus der Parcours-Auswahl): Mit ungesetztem Merker im Spiel nicht erreichbar (vorher stehen die
  Tipps). Nachweis über `__zhfTest.go('stable', { entry: 'courseBack' })`, genau der Aufruf des Buttons (`ride-origin.js`).
- Entscheidung (Einstieg „Zum Stall“ aus dem Ergebnis): H3 ruft ebenfalls `__zhfTest.go('stable', { entry: 'toStable' })` auf, genau der Aufruf der Buttons (`courses/screens.js`, `ride-screen.js`).
- H10 (kein `?` im Einzug): der Rekorder in H4 tastet die Ansicht `moveIn` ab und verlangt, dass nie ein `?` (Platz oder Button) sichtbar ist.

## Files

- Owns: `src/application/help-sections.js` (+ `.test.js`), `src/application/settings-service.js` (+ Test, nur die Methode),
  `src/adapters/ui/screens/help/help-panel.js` (+ `.test.js`), `screens/controls-help.js`, `screens/help-content.js` (+ Test),
  `screens/stable/stable-help.js` (+ `stable-help.test.js`), `stable-screen.js` (eine Zeile), `i18n/stable.js` und
  `i18n/stable.test.js` (je Abschnitt STA-023), `styles/stable.css` (Abschnitt STA-023), `styles/help.css` (eine Regel);
  `tests/smoke/stable-help.spec.js`, `help.spec.js`, `colors.spec.js` (eine Zeile); Löschen `fixed-files.test.js`,
  `stable-release2.spec.js`; `docs/features/springreiten-trainer/concept.md` R56; `architecture.md` (Festlegungen STA-023); Ticket.
- Reads: `stable-flow.js` (+ Test), `stable-places.js`, `stable-hud.js` (`createButtonSlot`, `hudPlan`), `stable-layout.js`
  (`SMALL`, `help`), `stable-icons.js`, `settings-screen.js` (`choiceGroup`), `start-flow.js`, `ride-origin.js`, `test-hooks.js`,
  Smokes `stable.spec.js`, `stable-move-in.spec.js` (S8, `deleteProgress`), `stable-box-after-ride.spec.js`, `audio.spec.js`.
- Forbidden: alles unter MUST NOT; alles außerhalb von Owns.

## Tasks

1. Rot → Grün: `help-sections.test.js` (je Herkunft Abschnitte, Umschalter, Start, Ziel; unbekannt; eingefroren; Merker-Feld), dann Modul; Fast-Gate.
2. Rot → Grün: `settings-service.test.js` (`markHelpSectionSeen` je Abschnitt nur ein Feld, unbekannt kein Schreiben), dann Methode; Fast-Gate.
3. Rot → Grün: `help-content.test.js` (Stall-Zeilen beider Eingabearten: Ids, Symbole ∈ `ICON_IDS`, Tasten ← → Enter nur Tastatur, Texte DE/EN), dann Daten.
4. Rot → Grün: `i18n/stable.test.js` Block STA-023 (Schlüssel DE = EN, Button-Namen in den Texten exakt), dann Texte; Fast-Gate.
5. Rot → Grün: `help-panel.test.js` (Titel, Umschalter nur bei `toggle`, Start-Abschnitt, Zeilen, Wechsel behält Eingabeart, `onDone(section)`, `controls()`), dann Panel.
6. `controls-help.js` auf Panel + `helpSectionsFor` umstellen, Menü-Eintrag mit `origin: 'menu'`; `help.css`-Regel; Fast-Gate.
7. Rot → Grün: `stable-help.test.js` (fake `settings`, `flow`, `inputMode`, Slot aus `createButtonSlot`): ?-Button, `helpOpen`, Panel, Kennungen, `helpDone`, `markHelpSeen`, Sprache, `close`, `dispose`); `fixed-files.test.js` löschen; Inhalt; `deps`-Zeile.
8. CSS Abschnitt STA-023 (?-Button, Schleier, Panel im Stall, Symbole); Fast-Gate.
9. Smoke `stable-help.spec.js` (H1–H16), `help.spec.js` (M1–M6), `colors.spec.js`; `stable-release2.spec.js` löschen; Bilder nach `/tmp/claude-0/s/349728683545/scratchpad/sta/STA-023/`.
10. SRT-Konzept R56: Satz zum Abschnitt „Stall" mit eigenem Merker und zum Umschalter (nur Hauptmenü, steht auf „Reiten"); übrige Sätze bleiben.
11. Ticket-Gate `… ticket tests/smoke/stable-help.spec.js tests/smoke/help.spec.js tests/smoke/colors.spec.js tests/smoke/stable.spec.js`; Haken mit Nachweis, Offene Punkte; Laufzeiten im Anhang; ein Commit.

## Verification

Smoke `stable-help.spec.js` (Chromium, 1024 × 768, Spielstand mit `stableHelpSeen` falsch, wenn nicht anders genannt; `watchPage` ohne Fehler):
H1 Tastatur EN und DE: Menü → `view 'help'`, `[data-help-section="stable"]`, kein `[data-name="helpSection"]`, Zeilen `boxes, open,
items, pet, ride`, je Zeile Symbol bzw. `kbd` und Text = i18n; `boxes` mit ← →, `open` mit Enter; Umschalter → Touch-Zeilen ohne `kbd`,
zurück. H2 `hasTouch`: Touch vorgewählt, Touch-Texte. H3 Einstiege: Menü → `help` → „Verstanden" → `aisle(selectedBox)`; Ergebnis
„Zum Stall" → `help` → `close(selectedBox)`; `go('stable', { entry: 'courseBack' })` → `help` → `close`. H4 `pending [2]`: Rekorder der
Ansichten `help` → `moveIn 2` → `editor` → „Weiter" → `aisle 1` (der Einstieg endet vor der gewählten Box, der Einzug ändert sie nicht), kein `moveIn` vor `helpDone`. H5 Neuladen vor „Verstanden" → wieder
`help`, Merker falsch; danach Merker wahr, `controlsHelpSeen` unverändert; Neuladen + Stall: Rekorder sieht nie `help`. H6 v1-Spielstand
(Übersicht geschlossen, kein Stall-Merker) → `help`. H7 in `help`: Esc, ←, →, Enter → `view`, `box` gleich; `buttons` ⊆ {`helpDone`,
`helpKeyboard`, `helpTouch`}. H8 ?-Button (`help` in `buttons`) in Gasse (Box 1 und freie Box 2) und Nahansicht (Box 3, Pony): Tipp →
`help`, kein Abschnitts-Umschalter; „Verstanden" → gleiche Ansicht und Box; Merker wahr. H9 Auswahlen `feed`, `groom`, `box`, `afterRide`
offen: kein `help`, `[data-slot="help"]` versteckt; „Zurück" → wieder da; Trockenführen und Abspritzen: kein `help` solange `run`, nach
`runEnd` wieder da. H10 `editor`, `rideChoice`, `moveIn`: kein `help`. H11 wie S8 (`stable-move-in.spec.js`): Einzug steht in der
Nahansicht an → ? → „Verstanden" → `close` gleiche Box, nie `moveIn`; „Zurück" → `moveIn`. H12 von selbst und über ?: `ambience
'stable'`, `ambiencePlaying`, `musicPlaying` falsch. H13 Merker wahr → „Fortschritt löschen" → wahr; Stall ohne `help`. H14 Menü-Übersicht
auf „Stall" → „Verstanden" → Stall ohne `help`; Menü-Übersicht auf „Reiten" → „Verstanden" → Stall mit `help`. H15 Tablet: „Verstanden" Hintergrund
`--c-positive`, kein Button rot, gewählte Option `aria-checked` + andere Randfarbe; alle Bedienelemente ≥ 44 × 44, im Fenster, Mitte
per `elementFromPoint` im Element; ?-Button ∩ andere Buttons, Name, Bedürfnisse = ∅, kein Punkt aus `spots`, `mouth`, `trough`,
`manger`, `bedding`, `door`, `board` darin (Box 1 Pferd, Box 3 Pony). H16 `@variant` 568 × 320: H15 in Gasse, Nahansicht und `help`.
`help.spec.js`: M1 Menü: `helpSection` steht auf `ride`, Reiten-Zeilen unverändert; `stable` → Zeilen und Texte wie H1/H2; erneut öffnen
→ wieder `ride`. M2 „Verstanden" in beiden Stellungen → Menü; `ride` setzt nur `controlsHelpSeen`, `stable` nur `stableHelpSeen`.
M3 erster Start, Pause: kein `helpSection` (bestehende Tests + Zählung 0). M4 Menü mit `stable`: `musicPlaying` wahr. M5 Farben wie H15.
M6 `@variant` 568 × 320 (bestehender Test erweitert): beide Umschalter und „Verstanden" ≥ 44, im Fenster, ohne Scrollen.

Je Kriterium des Tickets in Reihenfolge (Nummer im Abschnitt → Nachweis):

| Abschnitt im Ticket | Nachweis |
| --- | --- |
| Abschnitt „Stall" (9) | 1 H1, H2, `help-content.test.js` · 2 H1, H2, `help-content.test.js` · 3 H1, H2, `help-panel.test.js` · 4 H1 · 5 H1 · 6 H2 · 7 H1, H2 · 8 H1, H2, `i18n/stable.test.js` · 9 `i18n/stable.test.js`, `strings.test.js`, H1 |
| Von selbst beim Öffnen (8) | 1 H3, H4 · 2 H3 · 3 H1, H3 · 4 H4, `stable-flow.test.js` · 5 H3 · 6 H5 · 7 H5 · 8 H6, H14 |
| Schließen nur mit „Verstanden" (3) | 1 H7 · 2 H7 · 3 H7 |
| ?-Button (9) | 1 H8 · 2 H8 · 3 H8, `stable-flow.test.js` · 4 H9 · 5 H9 · 6 H10 · 7 H11 · 8 H8, H15, H16 · 9 H15 (Tablet), H16 (`@variant`, nur CI) |
| Übersicht Hauptmenü, Start, Pause (7) | 1 M1 · 2 M1, `help-sections.test.js` · 3 M1 · 4 M2 · 5 M3 · 6 M3 · 7 M1, M3 (bestehende Tests) |
| Merker (4) | 1 H5, H8, M2, `settings-service.test.js` · 2 M2, H14 · 3 H14, M2 · 4 H13, `progress-service.test.js` |
| Klang, Farben, Größen (4) | 1 H12 · 2 M4 · 3 H15, M5, `colors.spec.js` · 4 H15, H16, M6 (`@variant` nur CI) |

## References

- Architektur: „stable-flow.js (rein)" (Zeilen `help`, Einstieg R8), „Oberfläche" (feste Schnittstellen `stable-help.js`, HUD je
  Ansicht, Testhaken, Festlegungen STA-016a und STA-023), „Datenformat" (`stableHelpSeen`), „i18n", „Tests", Welle 5.
- W3C WAI-ARIA APG, Radio Group Pattern (`role="radio"`, `aria-checked`) – so sind beide Umschalter (`choiceGroup`) gebaut.
- NN/g „Onboarding Tutorials vs. Contextual Help": einmalige Tipps plus jederzeit erreichbare Hilfe am Ort. Apple HIG: 44 pt Ziele.

## Anhang – gemessene Laufzeiten (Smoke, Chromium, lokal, 2026-12-08)

Ticket-Gate mit `stable-help.spec.js`, `help.spec.js`, `colors.spec.js`, `stable.spec.js`: 80 Tests grün in 5,7 min (ohne `@variant`).
Einzelne Tests in `stable-help.spec.js`: 3 bis 22 s, der Test mit Einzug (H4) und die Läufe Trockenführen/Abspritzen (H9) am längsten.

## Nachtrag 2026-12-08: Browser-Tests nur für das, was kein Unit-Test belegt
In `stable-help.spec.js` und `help.spec.js` bleiben nur echtes Layout, echte Tasten und Touch-Geräte,
das „?" gegen die 3D-Stellen, echtes Neuladen mit localStorage und der Weg über mehrere Bildschirme.
H3, H4, H6, H9 (Läufe), H11, H12, H13, H14 und M1, M2, M4 sowie die Zeilen- und Textprüfungen von H1/H2
sind Unit-Tests: `help-panel.test.js`, `controls-help.test.js`, `stable-help.test.js`,
`stable-hud.test.js`, `stable-flow.test.js`, `stable-save.test.js`, `settings-service.test.js`,
`progress-service.test.js`, `profile/register.test.js`. Die Nachweise im Ticket nennen die Tests.

# STA-022a – Mini-Spec: Einzug ohne Animation, Sicherheitsabfrage „Fortschritt löschen"

Ticket `docs/features/pferdestall/tasks/STA-022a-web-einzug-ohne-animation.md`; Konzept-Regeln 4, 5, 8,
15, 25–27, 32, 33, 36; SRT-Regel 48.

## Outcome

- `move-in.js` liefert die echten anstehenden Einzüge (`stableView().pending`) an die Navigation; jeder
  Einstieg (Menü, „Zum Stall", „Zurück" aus der Parcours-Auswahl) zieht sie vor dem Ziel ein, aufsteigend.
- Jeder Einzug endet sofort ohne Animation, Text und Freude; das Pferd steht über den schon vorhandenen
  Weg des Bildschirms (Dienst `moveIn` → `done()` → `reconcile()`/`setRoster` → `moveInDone`) in seiner Box,
  danach „Aussehen/Name" (`afterMoveIn`) mit „Weiter".
- `reset.question` (DE + EN) sagt, dass die anderen Pferde ausziehen; SRT-Regel 48 nennt das.
- Alle Gates grün; die Smoke-Dateien von STA-016a und STA-017 bleiben unverändert grün.

## Scope

- In: Inhalt von `move-in.js` (Release 2); Umzug seines Unit-Tests aus `fixed-files.test.js` in
  `move-in.test.js`; `reset.question` in `i18n/profile.js`; Unit-Test `i18n/profile.test.js`; Smoke
  `tests/smoke/stable-move-in.spec.js` (neu); Ergänzungen in `tests/smoke/profile.spec.js`; Satz zur
  Sicherheitsabfrage in SRT-Regel 48; Ticket-Haken, Offene Punkte, Anhang dieser Spec.
- Out (STA-022b): Ankündigung (Ergebnisanzeige, Einblendung, `announce-toast.js`), Zeichen am
  Menüeintrag, `play('moveIn')`, Text `stable.moveIn`, Freude, Einzug während eines Besuchs, Verlust der
  3D-Darstellung während eines Einzugs, Block „Einzug" in `stable-release2.spec.js`.
- Out: Fachlogik, Spielstand, Navigation, Editor, Bestand (STA-002, 003, 007, 008, 013a, 017) – alles
  vorhanden und getestet; kein neuer Domain- oder Application-Code.

## Constraints

- MUST: `createMoveIn(deps)` behält die feste Schnittstelle `{ pendingMoveIns(), run(box, { textSlot,
  done }), notify(msg), dispose() }`. `pendingMoveIns()` liest bei jedem Aufruf frisch
  `deps.stableView().pending` (aufsteigend, nur noch freie Boxen mit vermerkter Bedingung; kein Cache).
- MUST: `run` ruft `done()` genau einmal und synchron; es schreibt nichts in `textSlot` und ruft weder
  `service`, `scene`, `reconcile`, `care` noch `flow.send` (Speichern, `setRoster` und `moveInDone`
  macht `stable-screen.js` schon, Architektur „Einzug und `setRoster`", STA-016a „Entscheidung (Ablauf)").
  `notify` und `dispose` bleiben ohne Wirkung.
- MUST NOT: `stable-screen.js`, `care-runner.js`, `appearance-editor.js`, `test-hooks.js`, `menu.js`,
  `ride-screen.js`, `courses/screens.js`, `ride-choice.js`, `main.js`, `view3d/**` (besonders
  `view3d/horse/**`), `domain/**`, `application/**` ändern. Fehlt dort etwas: anhalten, melden.
- MUST NOT: `tests/smoke/stable.spec.js`, `stable-release2.spec.js`, `stable-appearance.spec.js` ändern.
  Sie rufen nach dem Öffnen über das Menü `stableEnter('menu', { pending: [2] })`; ab jetzt zieht Box 2
  schon beim Öffnen ein, der zweite Dienst-Aufruf `moveIn` ist wirkungslos (Box belegt) und der Editor
  erscheint wie bisher. Sie MÜSSEN unverändert grün bleiben; sonst anhalten und melden.
- MUST: Nutzertext nur in i18n, neu nur `reset.question`; keine Spielwerte, kein `Date.now()`/`Math.random()`. Abschnitt STA-022a in
  `i18n/stable.js` und `styles/stable.css` bleibt leer (Entscheidung: der Einzug ohne Animation hat
  weder Text noch eigenes Aussehen).
- Entscheidung (Text): DE „Wirklich alles löschen? Parcours, Sterne und Auszeichnungen gehen verloren,
  und deine anderen Pferde ziehen aus. Dein erstes Pferd bleibt bei dir." EN „Really delete everything?
  Courses, stars and badges will be lost, and your other horses move out. Your first horse stays with
  you." Ohne Platzhalter (kein Name des Startpferds), damit `reset-section.js` unverändert bleibt; nennt
  die Folge konkret und freundlich (NN/g). Passt er bei 568 × 320 nicht, wird nur der Text gekürzt.
- Entscheidung (Einstiege im Smoke): „Zum Stall" und „Zurück" aus der Parcours-Auswahl prüft der Smoke
  über `__zhfTest.go('stable', { entry: 'toStable' | 'courseBack' })` aus dem Hauptmenü – derselbe Aufruf
  wie die Buttons aus STA-021. `stableEnter` taugt dafür nicht: Es braucht einen offenen Stall, und
  dessen Öffnen über das Menü hat die anstehenden Einzüge schon verbraucht (Abweichung vom Ticket-Text).
- Entscheidung (Release-2-Nachweis): Was nur in Release 2 gilt (sofort, kein Text, keine Freude, keine
  Ankündigung, kein Zeichen), steht in `stable-move-in.spec.js` in einem eigenen
  `test.describe('release 2: …')`, den STA-022b ersetzt; Endstand-Verhalten steht in den übrigen Blöcken.
- Entscheidung (`fixed-files.test.js`): Das Ticket entfernt dort genau Import und Block „move-in (empty
  content)" (die Datei hat keinen leeren Inhalt mehr) und prüft den Inhalt in `move-in.test.js`
  (Architektur ergänzt). STA-021 ändert dieselbe Datei parallel: Konflikt nur an benachbarten Zeilen.

## Files

- Owns: `src/adapters/ui/screens/stable/move-in.js`, `move-in.test.js` (neu), in `fixed-files.test.js`
  nur Import und Block „move-in"; `src/adapters/ui/i18n/profile.js` (nur `reset.question`),
  `src/adapters/ui/i18n/profile.test.js` (neu); `tests/smoke/stable-move-in.spec.js` (neu),
  `tests/smoke/profile.spec.js` (nur ergänzen); SRT-Konzept Regel 48 (ein Satz); `docs/specs/pferdestall/architecture.md` (Festlegungen
  STA-022a, Tests-Liste, Einleitung „Release 2 – reduziertes Verhalten"); Ticket; diese Spec.
- Reads: `stable-screen.js` (`runMoveIn`, `facts`, `reconcile`), `application/stable-service.js`
  (`stableView`, `moveIn`), `application/stable-flow.js`, `appearance-editor.js`, `box-signs.js`,
  `stable-hud.js`, `platform/test-hooks.js`, `domain/stable/boxes.js`, `tests/smoke/helpers.js`
  (`openGame`, `storeSection`, `rideCourseOne`, `jumpOverCross`, `startFreeRide`, `watchPage`),
  `profile/reset-section.js`, `profile/badge-toast.js`.
- Forbidden: siehe Constraints (MUST NOT) und alles außerhalb von Owns.

## Tasks

1. Rot: `move-in.test.js` – `pendingMoveIns()` gibt `stableView().pending` zurück und liest bei jedem Aufruf neu; `run` ruft `done` genau einmal synchron, `textSlot.add` nie; `notify` aller vier Meldungen und `dispose` werfen nicht.
2. Grün: Inhalt von `move-in.js` (Kopfkommentar auf den Inhalt STA-022a anpassen); Block und Import „move-in" aus `fixed-files.test.js` entfernen. Fast-Gate.
3. Rot: `i18n/profile.test.js` – `reset.question` DE enthält „anderen Pferde ziehen aus", EN „other horses move out"; beide behalten Parcours/Sterne/Auszeichnungen bzw. courses/stars/badges.
4. Grün: `reset.question` DE + EN wie in „Entscheidung (Text)". Fast-Gate (`strings.test.js` prüft Gleichstand DE/EN).
5. Smoke `profile.spec.js`: Text der Abfrage = i18n (DE und EN); „Abbrechen" mit `stableSave()` lässt Pferde 1, 3, 4 und `metBoxes` unverändert; Test 568 × 320 zusätzlich mit `lang: 'de'`.
6. Smoke `stable-move-in.spec.js` Teil 1 (Einstieg Menü, Spielstand „mindestens"): Tests A, B, C, D aus „Verification".
7. Smoke Teil 2: Tests E, F (Einstiege, Neuladen), dann G, H, R (Reiten, Löschen, Release 2).
8. SRT-Konzept Regel 48: Satz „Die Sicherheitsabfrage sagt, dass die anderen Pferde ausziehen." ergänzen.
9. Full-Gate; Messwerte (Laufzeiten der Smokes) in einen Anhang am Ende dieser Spec; Ticket-Haken mit Nachweis; Offene Punkte.

## Verification

Smoke-Tests in `tests/smoke/stable-move-in.spec.js` (Chromium, 640 × 400, Warten nur auf `view` und
`settled` aus `__zhfTest.stable()`, `watchPage` ohne Fehler). Spielstände v2 mit `stableHelpSeen: true`:

- A „mindestens": nur Box 1 (gewählt), `metBoxes: []`, Fortschritt Parcours 1 + 3 Auszeichnungen
  (`clean`, `busy`, `allOpen`). Der App-Start vermerkt [2, 5]; Menü → Stall: Editor Box 2 (Vorgaben
  „Sunny", Pony, Palomino, Blesse; nur `editorContinue`) → „Weiter" → Editor Box 5 → Esc → `aisle` Box 1;
  `selectedBox` bleibt 1; Schilder `[data-box-sign]`: 2 und 5 `data-kind="name"` mit Namen, 3 und 4 `free`.
- B nach dem Einzug: in A Pfeil zu Box 2, Enter → `close` Box 2; `horses[2].open` leer, kein
  `.stable-needs [data-need]`, `blanketVisible` falsch, `boxes[2]` `state: 'clean'`, `hay`/`water` wahr.
- C einmal: Menü → Stall erneut: direkt `aisle` ohne Editor; nach Neuladen dieselben Werte (R32).
- D alle Boxen (`lang: 'de'`): Box 1, `metBoxes` 2–8, `caredCount: 15`: sieben Editoren nacheinander, je
  Name/Größe/Fellfarbe/Abzeichen = `BOXES[b-1].defaults` (Box 7 „Karamell", Pony, Falbe, Stern); danach
  kein Schild `free`, 8 Pferde; Pfeil bis Box 8, Enter → `close` Box 8.
- E Einstiege: je `toStable` und `courseBack` über `__zhfTest.go`; Pferde in Box 1 und 3 („Sturm"),
  `selectedBox: 3`, `metBoxes: [2, 3]`: Editor Box 2 → „Weiter" → `close` Box 3 (nicht 2), `selectedBox` 3.
- F Neuladen: nur Box 1, `metBoxes: [2, 5]`; im Editor Box 2 hat der Spielstand schon `horses[2]` und
  `metBoxes` [2, 5] (Beginn = gespeichert); Fellfarbe ändern, neu laden, Stall: Box 2 mit der gewählten
  Farbe, kein Editor für 2, Editor Box 5 erscheint (nicht begonnener Einzug blieb); zweiter Fall ohne
  Änderung: Box 2 mit Vorgaben.
- G Ritt (Release 2, `aidCourse: true`): Box 1 und Box 2 („Wolke", grau), Parcours 1 beendet → Einstellungen
  → Löschen → Stall: nur Box 1, Schilder 2–8 `free` → Parcours 1 reiten (`rideCourseOne`), Ergebnisanzeige
  prüfen (R), neu laden → Stall: Box 2 zieht mit Vorgaben ein (nicht „Wolke").
- H Freier Modus: Auszeichnungen `clean`, `busy` → `jumpOverCross` (3. Auszeichnung sofort) → neu laden →
  Stall: Editor Box 5 („Cookie").
- R (`describe('release 2: …')`): Vor dem Öffnen zeichnet ein `requestAnimationFrame`-Rekorder je Bild
  `view`, Boxen der Pferde, `.stable-bubble` und `[data-slot="text"]` auf: keine Ansicht `moveIn` über ein
  Bild, im ersten Bild mit `editor` steht das Pferd schon, nie Blase oder Text, `sfxCounts.snort` und
  `whinny` unverändert. In G/H: alle `[data-toast]` sind Auszeichnungs-Kennungen (MutationObserver), die Ergebnisanzeige
  hat nur die bisherigen `[data-result]`, `[data-entry="stable"]` hat kein Kind-Element.

| Kriterium (Ticket, in Reihenfolge) | Nachweis |
| --- | --- |
| vor Release 2 erfüllt: erstes Öffnen, Box-Reihenfolge, „mindestens" | Smoke A |
| Release-2-Bedingung: keine Ankündigung, Einzug beim nächsten Öffnen | Smoke G, H, R |
| alle Einzüge vor dem Ziel, drei Einstiege | Smoke A (Menü), E (`toStable`, `courseBack`) |
| sofort, ohne Animation, mit Vorgaben, ohne Freude und Text | Smoke R, A; `stable-release2.spec.js` (unverändert) |
| genau die Box der Bedingung (Box 5, 3 und 4 frei) | Smoke A |
| „Aussehen/Name" mit Vorgaben und „Weiter"; „Weiter"/Esc setzt fort | Smoke A, D |
| Ziel wie ohne Einzug; gewähltes Pferd bleibt | Smoke A, E |
| zwei Bedingungen gleichzeitig: erst 2, dann 5 | Smoke A, F |
| genau einmal | Smoke C |
| gilt mit Beginn; Neuladen nach Beginn (auch Editor offen); nicht begonnener bleibt | Smoke F |
| Box belegt, Schild mit Namen, Nahansicht öffnet | Smoke A, B, D |
| Vorgaben je Box 2–8 (Box 7 „Karamell"); alle 8 Boxen belegt | Smoke D |
| ohne Bedürfnisse, saubere Box, keine Decke; Krippe und Tränke gefüllt | Smoke B (`horses[]`, `boxes[].state/hay/water`) |
| bleibt gespeichert nach „Weiter" und Neuladen | Smoke C, F |
| Abfrage sagt „andere Pferde ziehen aus"; Abbrechen lässt alle Pferde | `profile.spec.js` (Task 5) |
| nach Löschen nur Startpferd, Boxen 2–8 mit Bedingung; neu verdienen | `profile.spec.js` (STA-007-Test), Smoke G |
| Text DE + EN, freundlich | Unit `i18n/profile.test.js`, `strings.test.js`; `profile.spec.js` |
| Abfrage bei 568 × 320 vollständig sichtbar | `profile.spec.js` (568 × 320, EN und DE) |

## References

- Architektur `docs/specs/pferdestall/architecture.md`: „stable-flow.js (rein)" (Einstieg R8),
  „Einzug und `setRoster`", feste Schnittstelle `move-in.js`, Festlegungen STA-016a/STA-017/STA-022a,
  „Tests", „Release 2 – reduziertes Verhalten" (R8, R26).
- Bestehende Unit-Tests: `application/stable-flow.test.js` („entry sequence"), `stable-service.test.js`,
  `domain/stable/roster.test.js`, `unlocks.test.js`.
- NN/g, „Confirmation Dialogs Can Prevent User Errors" (Folge konkret benennen):
  https://www.nngroup.com/articles/confirmation-dialog/


## Anhang: Messwerte (Lauf vom 2026-12-07, Chromium, Software-Rendering, zwei Smoke-Läufe parallel auf dem Rechner)

| Smoke-Test (`stable-move-in.spec.js`) | Laufzeit |
| --- | --- |
| A, B, C: Boxen 2 und 5, Box 2 öffnen, nicht wieder, Neuladen | 11,2 s |
| D: alle acht Boxen (sieben Editoren) | 16,0 s |
| E: `toStable` / `courseBack` | 4,0 s / 3,8 s |
| F: Neuladen mit Änderung / ohne Änderung | 8,0 s / 7,0 s |
| H: Freier Modus, dritte Auszeichnung | 15,1 s |
| G: Löschen, Parcours 1 reiten, Neuladen | 33,1 s |
| R: Bild-für-Bild-Aufzeichnung ohne `moveIn`, Blase, Text, Ton | 4,4 s |
| `profile.spec.js`: Text DE/EN, 568 × 320 EN/DE, Abbrechen | je unter 0,5 s |

Ganzer Smoke-Lauf (239 Tests): 14,0 min. Fast-Gate Unit-Tests: 4038 Tests, rund 2,5 min.

## Abweichungen

- Der Smoke wartet im Test C nach „Zurück" auf `aisle` und prüft die Schilder über `data-kind`
  (Konstante der Schilder, `box-signs.js`); kein neuer Haken nötig.
- Test „a ride in release 2 …" hängt Löschen, Reiten und Einzug in einer Folge an, damit der Ritt
  (der teuerste Schritt) nur einmal läuft.

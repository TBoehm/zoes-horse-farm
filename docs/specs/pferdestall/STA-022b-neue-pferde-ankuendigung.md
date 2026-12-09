# STA-022b – Mini-Spec: Neue Pferde – Ankündigung, Einzug als Ablauf, Zeichen am Menü

Ticket `docs/features/pferdestall/tasks/STA-022b-web-neue-pferde-ankuendigung.md`; Regeln 8, 10, 15, 17, 24–27, 32, 33, 36; SRT 35, 49, 53.

## Outcome

- Neu erfüllte Einzugs-Bedingungen werden angekündigt wie Auszeichnungen: Zeile in der Ergebnisanzeige (Rittende), Einblendung
  nach der Auszeichnung (mitten im Reiten) bzw. im Stall (Versorgt-Zähler); „Stall" im Menü trägt ein Zeichen, solange
  `pendingMoveIns` nicht leer ist. `move-in.js` spielt den Einzug als Ablauf (Text, `play('moveIn')`, Bestand, zufriedene
  Reaktion) und meldet erst danach das Ende; ein Verlust der 3D-Darstellung beendet ihn sofort als abgeschlossen. Gates grün.

## Scope

- In: `announce-toast.js` (aus `badge-toast.js`, Symbol „neues Pferd"), Inhalt Release 3 von `move-in.js`, `ride-screen.js`,
  `courses/screens.js`, `menu.js`, Abschnitte STA-022b in `i18n/stable.js` und `styles/stable.css`, Smokes
  (`stable-move-in.spec.js`, Block „move-in" in `stable-release2.spec.js`), SRT-Regeln 35, 49, 53.
- Out: Fachlogik, Spielstand, Navigation, Szene, Pflege-Weg, Bildschirm, Testhaken, Editor (STA-002/003/007/008/013b/016a/016b/017).

## Constraints

- MUST: `createMoveIn(deps) → { pendingMoveIns(), run(box, { textSlot, done }), notify(msg), dispose() }` bleibt; `pendingMoveIns()`
  liest je Aufruf `stableView().pending`. Aus `deps` nur `stableView`, `scene.play`, `reconcile`, `care.content`,
  `care.onNewHorses`, `flow.state`, `app.layers.overlay`, `t`, `h`.
- MUST: zwischen Dienst `moveIn` (ruft der Bildschirm vor `run`) und `play('moveIn')` kein `reconcile`; `setSupplies` nie; `done()`
  genau einmal, erst nach dem Ende der zufriedenen Reaktion (bei Verlust sofort).
- MUST NOT: `stable-screen.js`, `care-runner.js`, `stable-icons.js`, `stable-hud.js`, `stable/register.js`, `test-hooks.js`,
  `main.js`, `application/**`, `domain/**`, `view3d/**`, `profile.css`, `courses.css`, Smokes `stable.spec.js`,
  `stable-appearance.spec.js`, `stable-assets.spec.js` ändern; kein neuer Domain-/Application-Code. Fehlt etwas: anhalten, melden.
- MUST: Test zuerst; Texte nur in i18n, CSS nur im Abschnitt STA-022b; kein Rot, kein Blinken, keine Spielwerte, keine Assets; kein
  Test wird abgeschwächt (Laufzeit-Grenzen dürfen steigen: ein Einzug dauert jetzt etwa 11 s plus Reaktion).
- Entscheidung (erster Start): kein Merker, keine Migration. Angekündigt wird nur, was `syncMoveIns` im Ritt (`newHorses`,
  `finished.params.newHorses`) oder `careFor` neu meldet; beim App-Start wird es ignoriert. Früher Vermerktes (v1,
  Zwischen-Release 1, Release 2) wird so nie angekündigt; das Zeichen kommt aus `pendingMoveIns`.
- Entscheidung (`announce-toast.js`): `showAnnounceToast(layer, { id, icon, text }, durationMs = 3200)`, `showNewHorseToast(layer)`
  (`id 'newHorse'`, Text `stable.announce`), `newHorseIcon(h)` (Pferdekopf mit Stern), `setToastArea(layer, fn | null)`, rein
  `toastSlots`, `stackOffsets(heights, gap, base = 0)`, `toastGap`. Klasse bleibt `badge-toast` (Aussehen aus `profile.css`,
  `profile.spec.js` gültig), `role="status"`, `data-toast` = Auszeichnung bzw. `newHorse`. `badge-toast.js` behält nur
  `showBadgeToast` als Hülle (der Test steht in `announce-toast.test.js`). Je Box eine Einblendung: beim Reiten nach `badges`, im Stall aus `care.onNewHorses`.
- Entscheidung (Platz im Stall, sonst läge sie auf dem Button-Streifen): `move-in.js` setzt `setToastArea(overlay, …)` (`dispose()`
  löscht ihn); rein `toastArea(layout)` → `{ x: Mitte von free, maxWidth: free.width − 16, bottom: height − (free.y + free.height) }`
  aus `stableLayout({ innerWidth, innerHeight, view: layoutViewOf(flow.state()) })`.
- Entscheidung (Ergebnisanzeige): nach `.new-badges` `ul.new-horses[data-result="newHorses"]`, je Box ein `li.new-horse` mit Symbol
  und `results.newHorse`, ohne Box-Nummer im DOM; CSS `grid-column: 1 / -1`, bei `max-height: 520px` kompakt wie `.badge-chip`.
- Entscheidung (Zeichen): `menu.js` gibt dem Eintrag `stable` bei nicht leerem `pendingMoveIns(ctx.store)` Klasse `has-mark` und
  Kind `span.menu-mark[data-mark="newHorse"]` (Symbol, unsichtbarer Text `menu.stableNew`): heller Punkt oben rechts, Gold/Creme.
- Entscheidung (`run`): Text `p.stable-move-in-text[role=status]` = `stable.moveIn` in `textSlot.el` (folgt `onLangChange`);
  Aussehen `{ size, coat, marking }` aus `stableView().boxes[box − 1].horse` (fehlt: `console.error`, Ende); `play` wirft:
  `console.error`, `reconcile()`, Ende; `done` → `reconcile()` → `care.content(box, { done: finish })`; `finish` leert den Text,
  ruft `done()`; `{ cancelled: true }` ohne Verlust: `reconcile()`, Ende ohne Reaktion.
- Entscheidung (Verlust): `lost` setzt einen Merker (`restored` löscht ihn); im Weg: `cancel()`, `reconcile()`, Ende; in der
  Reaktion: sofort Ende; `run` mit Merker: kein `play`, `reconcile()`, Ende. Neues `run` (Testhaken `restart`) verwirft einen
  laufenden ohne dessen `done`; `dispose()`: `cancel()`, kein `done`, alles abmelden.
- Entscheidung (Texte): `stable.announce` = `results.newHorse` = DE „Ein neues Pferd zieht in deinen Stall ein!", EN „A new horse
  is moving into your stable!"; `stable.moveIn` DE „Willkommen, dein neues Pferd zieht ein.", EN „Welcome, your new horse is
  moving in."; `menu.stableNew` DE „Ein neues Pferd kommt", EN „A new horse is coming".
- Entscheidung (Nachweis): Aussehen, Ohren, Glanz im Einzug zeigt der unveränderte Testhaken nicht: Unit (`move-in.test.js`,
  `sequences.test.js` P2, `reactions.test.js`) plus S10; Vorstart, abgebrochener Ritt, zwei Bedingungen: `ride-session.test.js`.
- Entscheidung (`stable-release2.spec.js`): entfernt werden Test „the move-in step ends at once…", die nur dort genutzte Konstante
  `MOVE_IN_SAVE` und der Satz zum Einzug im Kopfkommentar; der `describe` heißt danach „release 2: help".

## Files

- Owns: `ui/announce-toast.js` (+ Test), `profile/badge-toast.js`, `stable/move-in.js` (+ Test), `ride-screen.js` (Kommando
  `newHorses`), `courses/screens.js` (Block `newHorses`), `ui/menu.js` (+ `menu.test.js`), Abschnitte STA-022b in `i18n/stable.js`,
  `styles/stable.css`, `describe` in `i18n/stable.test.js`; Smokes `stable-move-in.spec.js`, `stable-release2.spec.js` (Entfernen),
  `profile.spec.js` (nur falls Selektoren brechen); SRT-Konzept R35, R49, R53; `architecture.md` (Festlegungen); Ticket; Spec.
- Reads: `stable-screen.js` (`runMoveIn`, `facts`, `reconcile`, `notifyFiles`, `cancelPetting`), `care-runner.js`, `reactions.js`,
  `stable-layout.js`, `stable-hud.js`, `stable-icons.js` (`hueOf`), `application/*`, `test-hooks.js`, `stable-scene.js`.
- Forbidden: MUST NOT oben; alles außerhalb von Owns.

## Tasks

1. Rot: `announce-toast.test.js` – Helfer aus `badge-toast.test.js`, `stackOffsets(…, base)`; jsdom: Klasse, `role`, `data-toast`, Symbol, Text, `setToastArea`; Symbol ohne Rot.
2. Grün: `announce-toast.js`, `badge-toast.js` als Hülle; Fast-Gate.
3. Rot → Grün: `i18n/stable.test.js` (vier Schlüssel DE/EN, DE exakt, `results.newHorse` = `stable.announce`, ohne Platzhalter/Ziffern), dann Texte; Fast-Gate.
4. Rot: `move-in.test.js` (Block „release 2" ersetzen) – `toastArea` (Streifen unten, rechts, Editor), `run`/`notify`/`dispose` wie entschieden, Einblendung je Box.
5. Grün: `move-in.js` (Kopfkommentar Release 3); Fast-Gate.
6. Rot → Grün: `menu.test.js` (jsdom, `fakeStore`: Zeichen nur bei `pending` ≠ [], nur am Eintrag `stable`), dann `menu.js`; Fast-Gate.
7. `ride-screen.js` (Kommando `newHorses`), `courses/screens.js` (Block), CSS Abschnitt STA-022b; Fast-Gate.
8. `stable-release2.spec.js` wie entschieden; Smoke S1–S12 (Kopfkommentar); Ticket-Gate; Bilder in `/tmp/claude-0/s/349728683545/scratchpad/sta/STA-022b/`.
9. SRT-Konzept R35 („neue Pferde (Stall-Regel 26)"), R49, R53 je ein Satz; Architektur: Absatz „Festlegungen … (STA-022b)" (additiv).
10. Ticket-Gate; Ticket-Haken mit Nachweis, Offene Punkte; Laufzeiten der Smokes im Anhang dieser Spec; ein Commit.

## Verification

Smoke `stable-move-in.spec.js` (Chromium, 640 × 400, `observeToasts`, `watchPage` ohne Fehler, nur auf Zustände warten):

- S1 Ritt (`aidCourse`, `clean`, `busy`, `jumps 0`): Einblendungen in Folge `firstJump`, `newHorse` (`stable.announce`); danach
  steigt `timeCs`, Pferd bewegt sich; Rechteck ∩ Buttons/HUD = ∅, weg ≤ 6 s; Ergebnis: genau 1 `li.new-horse` (Box 2, nicht 5), keine
  weitere `newHorse`-Einblendung; Menü `[data-mark="newHorse"]`. S2 frei (DE, `clean`, `busy`): `jumpOverCross` → `firstJump`,
  `newHorse` (DE), Pferd läuft weiter; Neuladen: Zeichen bleibt.
- S3 `__zhfTest.go('results', …)` (`RESULT` wie `courses.spec.js`), 3 Auszeichnungen, `newHorses [2, 5]`, 640 × 400 und
  1280 × 800: 2 Zeilen ohne Name/Ziffer; `@variant` 568 × 320: Body scrollt nicht, Buttons im Bild und frei (`elementFromPoint`),
  mit 6 Auszeichnungen und 3 Pferden Buttons im Bild und frei. S4 Pferd 2 eingezogen, Parcours 1 erneut: kein Zeichen, kein Block.
- S5 erster Start (a) v1 mit Parcours 1, (b) v2 `metBoxes [2]` ohne Pferd 2: keine Einblendung, Zeichen (auch nach Neuladen); nach
  Einzug und „Weiter" kein Zeichen. S6 8 Boxen, `caredCount 15`, Box 1 nur Durst: kein Zeichen; Tränken → 16, keine Einblendung.
  S7 Test „delete progress…" ergänzt: danach kein Zeichen; nach Parcours 1 Zeile und Zeichen.
- S8 Stall (DE, Box 1 nur Durst, Box 3 Pony, `caredCount 4`): Tränken → `newHorse`, Rechteck ∩ `buttons` = ∅, „Heu" wirkt dabei,
  weg ≤ 6 s; Nachbar, Auswahl auf/zu, „Aussehen/Name", „Reiten" je mit „Zurück": nie `moveIn`; „Zurück" → `moveIn` 7 → Editor 7 →
  „Weiter" → `aisle` 7. S9 Box 1 nur Schweiß: Trockenführen → Einblendung bei `run === 'dryWalk'`, Ablauf läuft; „Zurück" bricht
  ab, kein `moveIn`; „Reiten" → frei → Menü: Zeichen → Stall: zuerst Einzug 7.
- S10 Bild-Rekorder (ersetzt „release 2"), Spielstand „mindestens": in `moveIn`-Bildern `buttons` leer, Text `stable.moveIn`,
  `settled` falsch, `anchors.mouth` in ≥ 70 % sichtbar und wandert > 25 % der Breite; Blase vor dem ersten `editor`-Bild; `snort`,
  `whinny` je +1; Esc, Pfeile, Enter, Tipp ändern `view` nicht; dann Editor mit Vorgaben. S11 Neuladen in `moveIn` 2 → Editor 5,
  Box 2 mit Vorgaben. S12 `loseContext` in `moveIn` → `editor`; `restoreContext` → Editor 2, `boxes[2]` `hay`, `water` wahr.

| Kriterium (Ticket, in Reihenfolge) | Nachweis |
| --- | --- |
| Rittende → Ergebnisanzeige | S1, S3 |
| dabei keine Einblendung | S1 |
| mitten im Reiten: Einblendung nach Auszeichnung | S1, S2 |
| unterbricht das Reiten nicht | S1 (`timeCs`), S2 |
| Vorstart, abgebrochen, frei | S2, S1; `ride-session.test.js` (pre-start, aborted) |
| eingeblendet → nicht in der Ergebnisanzeige | S1; `ride-session.test.js` |
| zwei Bedingungen eines Ritts | S3; `ride-session.test.js` („reported in one list") |
| früher erfüllt → nicht erneut | S4 |
| Versorgt 5/15 → Einblendung im Stall | S8; `move-in.test.js` |
| mit dem Start von Trockenführen/Abspritzen | S9 |
| unterbricht die Pflege nicht | S8 |
| Text ohne Name/Box, DE exakt | S1, S2, S3, S8; `i18n/stable.test.js` |
| Zeichen, solange ein Einzug ansteht | S1, S5 |
| kein Zeichen / weg nach dem letzten Einzug | S5, S6 |
| Zeichen übersteht Neuladen | S2, S5 |
| erster Start: keine Ankündigung, nur Zeichen | S5 |
| vor dem Stall / Zwischen-Release / Release 2; eingezogen nicht | S5, S4 |
| Pferd kommt sichtbar in die Box | S10 |
| Vorgaben schon während des Einzugs | `move-in.test.js`, `sequences.test.js` P2; S10 |
| Freude sichtbar und hörbar | S10; `move-in.test.js`, `reactions.test.js` |
| läuft von selbst, keine Buttons, Tasten/Tipp wirkungslos | S10 |
| danach „Aussehen/Name" mit „Weiter" | S10; STA-022a-Tests A, D |
| Editor erst nach dem Ende der Reaktion | `move-in.test.js`; S10 |
| Neuladen während des Ablaufs | S11 |
| Verlust → abgeschlossen, Editor | S12; `move-in.test.js` |
| Einzug beim Wechsel Nahansicht → Gasse | S8 |
| Kamera vor der zuletzt bezogenen Box | S8; `stable-flow.test.js` („pending [8, 2]") |
| andere Wege lösen keinen Einzug aus | S8, S9 |
| über „Reiten" verlassen → nächstes Öffnen, Zeichen | S9 |
| nach Verlust Krippe und Tränke gefüllt | S12 |
| alle 7 erfüllt → keine Ankündigung, kein Zeichen | S6 |
| nach dem Löschen kein Zeichen | S7 |
| nach dem Löschen erneut angekündigt | S7 |
| Texte DE + EN, freundlich | `i18n/stable.test.js`, `strings.test.js`; S2 |
| Einblendung verdeckt nichts, verschwindet | S1, S8 |
| 568 × 320 Ergebnisanzeige | S3 (`@variant`) |

## References

- Architektur: „Oberfläche" (feste Schnittstellen, `care-runner.js`, Ankündigungen, Testhaken, Festlegungen 016a/016b/022a),
  „stable-flow.js (rein)", „3D" („Einzug und `setRoster`", STA-013b), „i18n", „Tests".
- Stomp et al. 2018, PLoS ONE 13(7) e0197898 (Schnauben = positive Stimmung); Material Design 3, Badges und Snackbar.

## Anhang – gemessene Laufzeiten (Smoke, Chromium, lokal, 2026-12-08)

`stable-move-in.spec.js` und `stable-release2.spec.js` zusammen: 22 Tests in 9,0 min. Ein Test mit einem Einzug
dauert 18–40 s (S10 18 s, S11 20 s); „alle acht Boxen" (sieben Einzüge nacheinander) 1,9 min; S1 (Parcours-Ritt mit
Einblendung) 29 s, S8 27 s, S9 25 s. Der `@variant`-Test von S3 (568 × 320) läuft nur in GitHub CI.

## Anhang – Optik-Messwerte aus Review-Runde 2 (2026-12-08)

- Smartphone (568 × 320, Touch), freier Ritt: Die gestapelten Einblendungen (Auszeichnung und neues
  Pferd) decken Pferd und Reiter etwa 3 s ab.
- Smartphone (568 × 320): Schriftgröße der Zeilen der neuen Pferde auf dem Ergebnis 10,9 px;
  Vorschlag etwa 0,75 rem und zwei Zeilen.
- Zeichen am Menüeintrag „Stall": 26 px; Vorschlag 32–36 px.

## Abweichungen von der Spec bei der Umsetzung

- `move-in.js` fragt die Sprache über `onLangChange` aus `i18n.js` ab (kein Eintrag in `deps` nötig).
- `i18n/stable.test.js`: die Regel „kein „!" in `stable.*`-Texten" nimmt jetzt `stable.announce` neben der Blase
  `stable.bubble.enjoysPet` aus (der Wortlaut der Ankündigung steht im Ticket). Der Willkommenstext `stable.moveIn` hat kein „!".
- `.new-horses` ist eine einzelne Reihe, deren Chips sich die Breite teilen und deren Text umbricht (Rundenfund 1: auf
  568 × 320 reichte die frühere Reihe mit umbrechenden Chips nicht). Dazu sind Tabelle und Abstände der Ergebnisanzeige bei
  `max-height: 520px` etwas enger, nur für Ergebnisse mit neuem Pferd (`:has(.new-horses)`, in `stable.css`;
  `courses.css` bleibt unverändert, Runde 2).
- Runde 2: Eine noch sichtbare Einblendung „Neues Pferd" bleibt im Einzug über dem Textfeld
  (`toastArea` nutzt `slot.y` der Ansicht `moveIn`); Nachweis: `move-in.test.js` und Smoke S8b.

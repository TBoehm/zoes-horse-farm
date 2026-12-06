# STA-001 – Grundlagen (Mini-Spec)

Ticket: `docs/features/pferdestall/tasks/STA-001-web-grundlagen.md` · Welle 0 · Branch `work/sta-001` · Ausgangs-Commit `5b1886e` (Gates grün, 1591 Unit-Tests). `Rn` = Regel im Stall-Konzept, `SRT-Rn` = Regel im Springreiten-Trainer-Konzept, `An` = n-tes Akzeptanzkriterium des Tickets.

## Outcome

- „Mein Pferd" bietet 7 Fellfarben. Falbe (`dun`) und Palomino (`palomino`) sind wählbar, sofort gespeichert und in Vorschau und Ritt zu sehen. Die fünf bisherigen Fellfarben, die Abzeichen und jeder bestehende Spielstand sind unverändert.
- Die festen Stall-Daten liegen getestet vor: `SIZES`, `DEFAULT_APPEARANCE.size`, `BOX_COUNT`, `BOXES`, `neighbourBox`, `TOOLS`, `SPOTS`, `TOOL_SPOTS`, `BODY_TOOLS`, `TUNING.stable`, `TUNING.sizes`, Texte in `i18n/stable.js` (DE + EN).
- Boxen, Putz-Daten, Größen und die neuen Spielwerte liest außer Tests noch niemand: Reiten, Spielstand-Format (`SAVE_VERSION` 1) und alle übrigen Bildschirme verhalten sich wie vorher.
- SRT-Konzept Regel 43 nennt 7 Fellfarben. Alle fünf Gates sind grün.

## Scope

- In: `COATS` um `dun`, `palomino` erweitert, `SIZES`, `DEFAULT_APPEARANCE.size` (R3, R11); Palette für `dun` und `palomino` in `coats.js` (Fell, Mähne, Schweif).
- In: `domain/stable/boxes.js` mit `BOX_COUNT`, `BOXES` (Bedingungen R25, Vorgaben R27) und `neighbourBox` (R4, R6); `domain/stable/grooming.js` nur mit `TOOLS`, `SPOTS`, `TOOL_SPOTS`, `BODY_TOOLS` (R19, R22).
- In: `TUNING.stable` (R14, R18, R19, R22) und `TUNING.sizes` (R12) in `tuning.js`.
- In: `i18n/stable.js` mit 11 Texten, aufgenommen in `STRING_AREAS`; Smoke `profile.spec.js`; SRT-Konzept Regel 43 (nur die Liste der Fellfarben).
- Out: Aalstrich und dunkle Beine des Falben (STA-010); Größe am Pferd (STA-005, STA-009), im Spielstand (STA-007), in der Auswahl (STA-017); `size-tuning.js` und endgültige Pony-Werte (STA-015); Fortschritts-Funktionen, Pflege, Einzug, Bestand (STA-002); Navigation (STA-003); alle übrigen Stall-Texte (ab STA-016); Ticket-Status und Ticket-Index (Koordination).

## Constraints

1. MUST: `domain/horse/appearance.js` und `domain/stable/*` importieren nur `domain` und `shared`, halten keinen Zustand und nutzen weder Zeit noch Zufall; `neighbourBox` ist eine reine Funktion.
2. MUST: Code, Kommentare, Testnamen und Dateinamen sind englisch. Nutzersichtbare Texte stehen nur in `i18n/stable.js` (DE + EN, gleiche Schlüssel). Keine Asset-Dateien.
3. MUST: TDD. In jedem Schritt entsteht zuerst der Test und wird rot gesehen, dann der Code (auch für Palette und Texte). Ausnahme sind Tests, die bestehendes Verhalten festhalten; sie sind in den Schritten als „Wächter" markiert und von Anfang an grün.
4. MUST: `tuning.js` wird rein additiv geändert: zwei neue Blöcke `stable` und `sizes` am Ende des `TUNING`-Literals (nach `course`). Keine bestehende Zeile wird geändert, verschoben oder umformatiert (SRT-016/017 ändern die Datei parallel).
5. MUST: Namen, Kennungen und Formen genau wie in der Architektur, Abschnitt „Fachlogik (domain/stable)" samt „Festlegungen zu den Konstanten und Spielwerten (STA-001)": Form von `BOXES`, Kennungen der Werkzeuge und Stellen, Schlüssel von `TUNING.stable`.
6. MUST NOT: die fünf bisherigen `PALETTE`-Einträge, `WHITE`, `MARKING_REGIONS`, den Fell-Shader und `GRAZING_COATS` ändern. `COATS` behält die fünf alten Werte vorn, `dun` und `palomino` kommen hinten dazu.
7. MUST NOT: das Spielstand-Format ändern. Der Bereich `horse` bleibt `{ coat, marking, name, nameAnswered }`, ohne Größe.
8. MUST: `tests/smoke/profile.spec.js` ist die einzige geänderte Smoke-Datei; es entsteht keine neue. Bestehende Tests werden nicht abgeschwächt, übersprungen oder gelöscht (nur 5 → 7).
9. MUST: Spielwerte stehen nur in `tuning.js`; jeder Wert aus `TUNING.stable` steht dort genau einmal und sonst nirgends. Regel-Konstanten (`BOX_COUNT`, Schwellen der Einzugs-Bedingungen) stehen in `boxes.js`.
10. MUST NOT: Dateien außerhalb von „Owns" ändern; nicht pushen, nicht rebasen, keine bestehenden Commits ändern.

- Entscheidung: `neighbourBox(occupied, box, dir, { occupiedOnly = false } = {})`. Ohne vierten Parameter gilt die Regel der Gasse (`box + dir`, auch frei, `null` jenseits 1 und 8). Mit `occupiedOnly: true` ist das Ergebnis die nächste Box aus `occupied` in Richtung `dir`, sonst `null`. `occupied` darf unsortiert sein und wird nicht verändert; Werte außerhalb 1–8 zählen nicht. Die Startbox muss nicht belegt sein und ist nie das Ergebnis. `box` keine ganze Zahl von 1 bis 8 oder `dir` weder −1 noch 1 → `null`.
- Entscheidung: `BOXES`, `TOOLS`, `SPOTS`, `TOOL_SPOTS`, `BODY_TOOLS` und `SIZES` sind mit `Object.freeze` eingefroren, auch verschachtelt. `COATS` und `MARKINGS` bleiben einfache Listen wie bisher.
- Entscheidung: Die Vorgaben von Box 1 sind `{ nameKey: 'horse.defaultName', ...DEFAULT_APPEARANCE }`; der Text „Blitz"/„Flash" bleibt in `i18n/profile.js`. Die Boxen 2–8 stehen wörtlich wie in der Architektur.
- Entscheidung: `TUNING.sizes = { horse: { radius: 0.8, rearLength: 1.5 }, pony: { radius: 0.68, rearLength: 1.27 } }`. Die Pony-Werte sind die des Pferdes × 1,40 / 1,65, auf 0,01 m gerundet. Die Werte des Pferdes stehen als Zahl im Block; ein Test hält sie gleich `TUNING.horse.radius` bzw. `TUNING.horse.rearLength`.
- Entscheidung: `TUNING.stable = { minRidingTimeS: 45, extrasLimit: 3, strokesPerSpot: 3, aftercareDurationS: 12, strokeMinTravel: 0.08, autoStrokeS: 0.45 }`. Die Tests halten 45, 3 und 3 genau fest, die übrigen Werte über ihre Grenzen aus den Akzeptanzkriterien.
- Entscheidung: Palette `dun`: `base [0.66, 0.53, 0.36]`, `dark [0.52, 0.41, 0.27]`, `belly [0.74, 0.62, 0.45]`, `hair [0.05, 0.04, 0.035]`, `points 0`, `pointColor [0.06, 0.05, 0.045]`, `muzzle [0.16, 0.11, 0.09]`, `hoof [0.13, 0.11, 0.1]`, `white WHITE`, `dapple 0`, `pinto 0`. `points` bleibt 0, bis STA-010 Aalstrich und dunkle Beine ergänzt.
- Entscheidung: Palette `palomino`: `base [0.78, 0.57, 0.25]`, `dark [0.66, 0.46, 0.19]`, `belly [0.86, 0.68, 0.38]`, `hair [0.93, 0.89, 0.78]`, `points 0`, `pointColor [0.7, 0.5, 0.22]`, `muzzle [0.3, 0.2, 0.15]`, `hoof [0.24, 0.19, 0.15]`, `white WHITE`, `dapple 0`, `pinto 0`.
- Entscheidung: Beide Paletten sind an Bildern geprüft (Referenz in `…/sta/STA-001/renders/`). Zeigt der Sicht-Nachweis trotzdem einen Mangel, werden Werte nur innerhalb der Test-Relationen aus Schritt 2 geändert und im Bericht genannt.
- Entscheidung: „Erkennbar" (A4) wird gemessen: Gegen jede andere Fellfarbe ist der sRGB-Abstand (euklidisch, 0..1) von `base` mindestens 0,3 oder der von `hair` mindestens 0,5. Die Kandidaten erreichen mindestens 0,41 bzw. 1,43.
- Entscheidung: `normalizeAppearance`, `createHorse`, `appearanceOptions`, `setAppearance` und der Bereich `horse` bleiben unverändert. `DEFAULT_APPEARANCE.size` hat noch keinen Leser; `createHorse({ ...DEFAULT_APPEARANCE })` in `engine.js` übergeht das zusätzliche Feld.
- Entscheidung: Texte (Schlüssel: DE / EN): `coat.dun` Falbe / Dun; `coat.palomino` Palomino / Palomino; `size.horse` Pferd / Horse; `size.pony` Pony / Pony; `horse.default.box2` bis `box8` Sonne / Sunny, Komet / Comet, Wolke / Cloud, Keks / Cookie, Flamme / Flame, Karamell / Caramel, Luna / Luna. `stable` steht als letzter Bereich in `STRING_AREAS`. In `de` und `en` beginnt der Block mit der Kommentarzeile `// STA-001: coats, sizes, default names of the boxes`.
- Entscheidung: Die Bildprobe des Smoke-Tests ist eine lokale Hilfsfunktion in `profile.spec.js` (liest das Canvas in einem `requestAnimationFrame` wie `canvasColorStats`); `helpers.js` und `test-hooks.js` bleiben unverändert. Sie belegt hell gegen dunkel (`black` ↔ `dun`, `black` ↔ `palomino`); das Fenster liegt eng auf dem Rumpf, damit Hintergrund und Kamerafahrt nicht stören. Dass sich Falbe und Palomino im Bild voneinander unterscheiden, belegen Unit-Test und Sicht-Nachweis. Bleibt die Probe instabil, wird das Fenster angepasst und der Fall im Bericht genannt; die Probe entfällt nicht stillschweigend.
- Entscheidung: Kein CSS wird geändert. Sieben Buttons brechen um, die Liste scrollt wie bisher, `.btn` sichert 44 × 44 Pixel.
- Entscheidung: Im SRT-Konzept ändert sich nur die Klammer mit den Fellfarben in Regel 43. Die Statuszeile bleibt stehen (SRT-016/017 ändern sie).

## Files

- Owns (neu): diese Spec, `src/domain/horse/appearance.test.js`, `src/domain/stable/boxes.js`, `boxes.test.js`, `grooming.js`, `grooming.test.js`, `src/adapters/ui/i18n/stable.js`, `stable.test.js`.
- Owns (ändern): `src/domain/horse/appearance.js`, `src/domain/sim/tuning.js`, `tuning.test.js`, `src/adapters/view3d/horse/coats.js`, `coats.test.js`, `src/adapters/ui/i18n/index.js`, `src/application/horse-service.test.js` und `settings-schema.test.js` (nur neue Tests), `tests/smoke/profile.spec.js`, `docs/features/springreiten-trainer/concept.md` (Regel 43), `docs/specs/pferdestall/architecture.md` (nur bei weiterer Vertragsänderung, additiv).
- Reads: `my-horse-screen.js`, `settings-screen.js` (`choiceGroup`), `horse-service.js`, `settings-schema.js`, `material.js` (`applyAppearance`, `createCoatUniforms`), `ride-screen.js`, `engine.js`, `tests/smoke/helpers.js`, `dev/horse.js`, `i18n/badges.test.js` (Muster).
- Forbidden: `src/adapters/view3d/horse/{geometry,poses,motion,index,anatomy,gaits,material}.js` und `horse.test.js`; `src/domain/sim/{riding-sim,jump,movement,rein-back}.js`; `horse-service.js`, `settings-schema.js`, `save-schema.js`, `my-horse-screen.js`, `i18n/profile.js`, `styles/*`, `world.js`, `engine.js`, `main.js`, `test-hooks.js`, `tests/smoke/helpers.js`, alle anderen Smoke-Dateien, die Ticket-Dateien, andere Worktrees.

## Tasks

Nach jedem Schritt `gates.sh /home/user/zoes-horse-farm-sta-001 fast`. `<scratch>` = `/tmp/claude-0/s/349728683545/scratchpad/sta/STA-001`.

1. Rot: `appearance.test.js` (neu: `COATS` sind die 7 in Reihenfolge, `MARKINGS` unverändert, `SIZES` ist `['horse', 'pony']` und eingefroren, `DEFAULT_APPEARANCE` ist `{ coat: 'bay', marking: 'star', size: 'horse' }` und eingefroren); `horse-service.test.js` (`appearanceOptions().coats` sind die 7; `setAppearance` speichert `dun` und `palomino`); `settings-schema.test.js` (Bereich `horse` behält `dun` und `palomino`; Wächter: seine `defaults` haben kein `size`).
2. Rot: `coats.test.js`: erster Test auf 7 Fellfarben; neu: `dun` (r > g > b, `lum(base)` 0,4–0,7, `lum(hair)` < 0,08, `points` 0), `palomino` (r > g > b, b < 0,5 · r, `lum(hair)` > 0,8, `points` 0), Sättigung `dun` < `palomino`, Unterscheidbarkeit (Entscheidung oben), Abzeichen-Kontrast `lum(white) − lum(base)` > 0,25 für beide, `applyAppearance(createCoatUniforms(), { coat })` setzt für jede Fellfarbe aus `COATS` ihre Palette (`uBase` je Fellfarbe verschieden), Wächter: `base`, `hair`, `points`, `dapple`, `pinto` der fünf alten Fellfarben mit ihren heutigen Werten.
3. Grün: `appearance.js` (`COATS`, `SIZES`, `DEFAULT_APPEARANCE`, Kopfkommentar) und `coats.js` (zwei `PALETTE`-Einträge nach `pinto`, Werte aus den Entscheidungen).
4. Rot, dann Grün: `i18n/stable.test.js` (gleiche Schlüssel in `de` und `en`; die 11 Texte genau; jede Kennung aus `COATS`, `MARKINGS`, `SIZES` hat `coat.*`, `marking.*` bzw. `size.*` in `STRING_AREAS`; jeder Vorgabe-Name ist nach `cleanName` gültig), dann `i18n/stable.js` und `index.js`.
5. Sicht-Nachweis: Dev-Server `npx vite --port <frei, über 5000> --strictPort` im Worktree, `node <scratch>/render.mjs <port> <scratch>/renders-final <coat>…` für alle 7 Fellfarben (`high`) und `dun:blaze:threequarter:low`, `palomino:blaze:threequarter:low`; Bilder ansehen (Falbe sandfarben mit dunkler Mähne, Palomino golden mit heller Mähne, Blesse sichtbar), mit `<scratch>/renders/` vergleichen, Server beenden.
6. Smoke `profile.spec.js`: (a) bestehender Test: 7 statt 5, `data-value` in Reihenfolge; (b) neuer Test bei 640 × 400, `lang: 'en'`, `test.setTimeout(150_000)`: Texte `Dun` und `Palomino`; Bildprobe `black` → `dun` → `black` → `palomino`: mittlere Helligkeit eines Fensters auf dem Rumpf des Pferdes (etwa 14 % × 12 % des Bildes um den Punkt 77 % / 47 %, vorab an einem Scratch-Bild ausrichten), mit `expect.poll`; hell und dunkel liegen mindestens um die Hälfte des kleinsten gemessenen Abstands auseinander (gemessen direkt nach dem Öffnen und nach 6 s und 12 s Kamerafahrt, Messwerte als Kommentar; stabil in `--repeat-each 10`); für `dun` und `palomino` jedes der 4 Abzeichen klicken und `storeSection('horse')` sowie `aria-checked` prüfen; `page.reload()` → Auswahl steht noch; freier Ritt startet; `page.reload()` → Parcours 1 → `[data-action="go"]` → `waitForRide(page, 'course')`; `watch.errors` leer; (c) neuer Block `my horse on a phone (touch mode)` (568 × 320, `hasTouch`, `isMobile`, `lang: 'de'`, Firefox übersprungen): Texte der 7 Buttons, jeder nach `scrollIntoViewIfNeeded()` mindestens 44 × 44, `tap()` auf `dun` und `palomino` wählt und speichert.
7. SRT-Konzept Regel 43: Klammer zu „(Fuchs, Brauner, Rappe, Schimmel, Schecke, Falbe, Palomino)"; sonst nichts.
8. `gates.sh … full`, dann Commit 1 `feat(STA-001): coats dun and palomino in "My horse"`; er enthält auch diese Spec und die Architektur-Ergänzung (liegen uncommittet im Worktree).
9. Rot, dann Grün: `boxes.test.js` (Prüfungen A11–A13, A15, A16, A30, A31; eingefroren; `nameKey` eindeutig), dann `boxes.js`; `stable.test.js` ergänzen: jedes `BOXES[].defaults.nameKey` hat Text in `STRING_AREAS`, Namen je Box wie R27 (DE: Blitz, Sonne, Komet, Wolke, Keks, Flamme, Karamell, Luna; EN: Flash, Sunny, Comet, Cloud, Cookie, Flame, Caramel, Luna).
10. Rot, dann Grün: `grooming.test.js` (A17–A21, A26; eingefroren), dann `grooming.js` (nur die vier Exporte; gemeinsame Stellen-Listen als nicht exportierte Konstanten).
11. Rot, dann Grün: `tuning.test.js` (A22–A25, A27, A28), dann die Blöcke `stable` und `sizes` in `tuning.js` mit englischen Kommentaren (Regel, Einheit, Herleitung 17 × 3 × 0,45 s ≈ 23 s; Pony-Werte vorläufig bis STA-015).
12. Prüfbefehle aus „Verification" (A8, A27, A29) ausführen, `gates.sh … full`, dann Commit 2 `feat(STA-001): stable constants, neighbour rule and tuning values`.

## Verification

- A1 (7 Fellfarben): `appearance.test.js`, `horse-service.test.js` (`appearanceOptions`), Smoke (a).
- A2 (wählbar, sofort in der Vorschau, beim Reiten in beiden Modi): Smoke (b) mit Bildprobe, freiem Ritt und Parcours 1 ohne Konsolenfehler; `coats.test.js` (`applyAppearance` je Fellfarbe). Vorschau und Ritt nutzen dasselbe `engine.horse`.
- A3 (sofort gespeichert, nach Neuladen gewählt): Smoke (b) (`storeSection` direkt nach dem Klick, `aria-checked` nach `page.reload()`); `horse-service.test.js`, `settings-schema.test.js`.
- A4 (als eigene Fellfarben erkennbar): `coats.test.js` (Relationen, Unterscheidbarkeit); Bilder aus Schritt 5 für die Sicht-QA.
- A5 (4 Abzeichen mit Falbe und Palomino): Smoke (b) (8 Kombinationen gespeichert); `coats.test.js` (Kontrast).
- A6 (Namen DE und EN): `stable.test.js`, `strings.test.js`; Smoke (b) englisch, (c) deutsch.
- A7 (44 × 44, Touch): Smoke (c).
- A8 (alte Fellfarben, Abzeichen, Spielstand unverändert): `coats.test.js` (Wächter der fünf alten Fellfarben, bestehende Tests unverändert); `git diff 5b1886e -- src/adapters/view3d/horse/coats.js | grep '^-[^-]'` ist leer; `git diff --quiet 5b1886e -- src/adapters/view3d/horse/material.js`; bestehende Smoke-Tests (`grey`/`blaze`, Spielstand `black`/`snip`) grün; Bilder aus Schritt 5.
- A9 (Größen, Vorgabe Pferd): `appearance.test.js`.
- A10 (Größen-Namen DE und EN): `stable.test.js`.
- A11 (8 Boxen, Box 1 ohne Bedingung, sonst je eine): `boxes.test.js`.
- A12 (Einzugs-Bedingungen): `boxes.test.js` (Tabelle `kind`/`value` je Box genau).
- A13 (Vorgaben je Box, kein Zufall): `boxes.test.js` (Tabelle genau; Konstanten ohne `rng`).
- A14 (Vorgabe-Namen DE und EN): `stable.test.js`.
- A15 (Vorgaben Box 1): `boxes.test.js` (`horse.defaultName`, Aussehen gleich `DEFAULT_APPEARANCE`), `stable.test.js` (Blitz / Flash).
- A16 (nur wählbare Werte): `boxes.test.js` (jede Vorgabe in `SIZES`, `COATS`, `MARKINGS`).
- A17 (6 Werkzeuge in Reihenfolge): `grooming.test.js`.
- A18 (14 Körperstellen): `grooming.test.js` (Liste genau, eindeutig).
- A19 (Werkzeug zu Stellen, 17 Paare): `grooming.test.js` (`TOOL_SPOTS` genau, Schlüssel gleich `TOOLS`, Summe 17).
- A20 (jede Stelle bei mindestens einem Werkzeug): `grooming.test.js`.
- A21 (Decke: Striegel und Kardätsche): `grooming.test.js` (`BODY_TOOLS` ist `['curry', 'body']` und genau die Werkzeuge der drei Körper-Stellen).
- A22 (Mindest-Reitzeit): `tuning.test.js` (`minRidingTimeS` ist 45).
- A23 (Extras-Grenze): `tuning.test.js` (`extrasLimit` ist 3, ganze Zahl).
- A24 (Striche je Stelle): `tuning.test.js` (`strokesPerSpot` ist 3, ganze Zahl).
- A25 (Dauer 10–15 s): `tuning.test.js` (`aftercareDurationS` in [10, 15]).
- A26 (Putzen mit Antippen unter 1 Minute): `grooming.test.js` (Paare × `strokesPerSpot` × `autoStrokeS` < 60; heute 22,95 s).
- A27 (eine Stelle, nirgends doppelt): `tuning.test.js` (`TUNING.stable` hat genau die sechs Schlüssel); `grep -rnE "minRidingTimeS|extrasLimit|strokesPerSpot|aftercareDurationS|strokeMinTravel|autoStrokeS" src` trifft außerhalb von Tests nur `tuning.js`.
- A28 (Abstände je Größe): `tuning.test.js` (Schlüssel gleich `SIZES`; je `radius` und `rearLength`; Pferd `===` `TUNING.horse.*`; Pony `toBeCloseTo(Pferd * 1.4 / 1.65, 2)` und kleiner).
- A29 (Reiten unverändert): `git diff --stat 5b1886e -- src/domain/sim` nennt nur `tuning.js` und `tuning.test.js`; `git diff 5b1886e -- src/domain/sim/tuning.js | grep '^-[^-]'` ist leer; `grep -rnE "\.sizes\b|\.stable\b" src/domain src/application` trifft keine Produktionsdatei; bestehende Sim-Tests und `ride.spec.js` unverändert grün.
- A30 (Nachbar in der Gasse): `boxes.test.js` (jede Box, beide Richtungen, auch mit leerem `occupied`; `null` jenseits 1 und 8).
- A31 (Nachbar in der Nahansicht): `boxes.test.js` (`[1, 3, 7]` in beide Richtungen, freie Startbox 4, `[1]` → zweimal `null`, unsortierte Liste, ungültige `box` und `dir` → `null`).
- Gesamt: `gates.sh … full` grün; `git status` und `git diff --stat 5b1886e` nennen nur Dateien aus „Owns".

## References

- Ticket und Konzept: R2, R3, R4, R6, R11, R12, R14, R18, R19, R22, R25, R27; Grenzfall „Nur ein Pferd im Stall"; SRT-R6, SRT-R9, SRT-R10, SRT-R24, SRT-R43, SRT-R45, SRT-R57.
- Architektur `docs/specs/pferdestall/architecture.md`: „Begriffe im Code", „Schichten und neue Module", „Fachlogik (domain/stable)" mit den neuen „Festlegungen … (STA-001)", „i18n", „Tests", „Umsetzungswellen und Datei-Ownership".
- Falbe: heller, sandfarbener bis goldener Körper mit schwarzer Mähne und schwarzem Schweif – https://en.wikipedia.org/wiki/Dun_gene
- Palomino: goldenes Fell mit weißer bis cremefarbener Mähne und ebensolchem Schweif – https://en.wikipedia.org/wiki/Palomino
- Putzzeug (curry comb, dandy brush, body brush, sponge, mane comb, hoof pick) – https://horseandcountry.tv/en-us/horse-grooming-101-a-guide-for-beginners
- Scratch (`<scratch>`, siehe „Tasks"): `render.mjs` (Bilder über `dev/horse.html`), `palette-srgb.mjs` und `palette-distance.mjs` (Abstände), `renders/` (Referenzbilder der Kandidaten-Palette).

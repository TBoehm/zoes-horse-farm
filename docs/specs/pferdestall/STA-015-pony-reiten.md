# STA-015 – Pony beim Reiten (Mini-Spec)

Ticket: `docs/features/pferdestall/tasks/STA-015-web-pony-reiten.md` · Welle 2 · Basis `8b84721`. `Rn` = Stall-Regel,
`SRT-Rn` = Regel des Springreiten-Trainers, `A1`–`A13` = Akzeptanzkriterien des Tickets in ihrer Reihenfolge.

## Outcome

- Die Ritt-Sitzung simuliert mit `tuningForSize(size)` des gewählten Pferdes; beim Pony sind nur `horse.radius`
  (0,90) und `horse.rearLength` (1,29) anders, alles andere (Sprung, Tempo, Wendigkeit, Wertung) ist dasselbe Objekt.
- Auf dem Reitplatz steht das gewählte Pferd in seiner Größe, Fellfarbe und seinem Abzeichen; Standard-Kamera und
  Reiter-Sicht passen zur Größe; die gewählte Kamera gilt für beide Größen.
- Unit-Tests messen die Abstände an den Körpermaßen beider Größen; das Reitpferd bleibt bitgleich; alle fünf Gates grün.

## Scope

- In: `size-tuning.js` (neu), endgültige Pony-Werte in `TUNING.sizes`, `ride-session.js` (Größe), `ride-screen.js`
  (Größe an Pferd und Kamera), Kamera je Größe (`camera-math.js`, `camera.js`), Mess-Tests, Prüfung des Pony-Sprungs im
  Ritt (`knock-helper.js` reitet mit den Werten der Größe), Smoke `tests/smoke/ride-pony.spec.js`, Test-Haken,
  SRT-Konzept (Nicht-Ziel, Regeln 9, 13, 14, 24), Vergleichsbilder für den PR.
- In, nur wenn die Prüfung im Ritt am Körperbau/Sprung scheitert: Korrektur in `horse/profile.js`, `poses.js`, `motion.js`.
- Out: Pony-Körperbau, Sattel, Sitz, Sprung-Bewegung bauen (STA-009); Größe wählen (STA-017); anderes Pferd reiten,
  „Zum Stall" (STA-021); Namen in Begrüßung/Ergebnis; Reiteinheit (STA-008); Reitplatz nach Stall laden (STA-016);
  jede Änderung an Absprungzone, Risiko, Tempo, Wendigkeit, Wertung; `profile.cadence` (bleibt 1); Ticket-Index.

## Constraints

1. MUST: Schichten laut CLAUDE.md (ESLint); `camera-math.js` bleibt rein (nur `horse/profile.js`, `horse/anatomy.js`).
2. MUST: TDD für `size-tuning.js`, `tuning.js`, `ride-session.js`; Kamera über `followFraming` (Test) und `camera.test.js`;
   `ride-screen.js`, `my-horse-screen.js`, `test-hooks.js` sichert der Smoke.
3. MUST: Spielwerte nur in `tuning.js`; Wert-Änderungen `TUNING.sizes.pony.radius` 0.68 → 0.90 und
   `rearLength` 1.27 → 1.29 (+ Kommentar). Kamera-Werte sind Darstellungs-Konstanten und bleiben in
   `view3d` (wie heute in `camera.js`).
4. MUST: Reitpferd bitgleich (A13): `tuningForSize('horse') === TUNING`; `followFraming('horse')` = heutige Zahlen;
   bestehende Tests (`movement`, `riding-sim`, `knock`, `continuity`, `jump-clearance`, SRT-016/017, `ride.spec.js`)
   bleiben unverändert grün. Test-Änderungen nur: der STA-001-Test „preliminary pony values …" in `tuning.test.js`
   wird durch „final pony values (STA-015)" ersetzt (das Ticket legt die Werte fest), und `test-hooks.test.js`: der bestehende
   Snapshot-Test wird um die Fixture `engine.camera`/`horseSize` und zwei Erwartungen ergänzt (nötig, da `snapshotRide`
   die Kamera liest), neue Tests für `horseSize()`; nichts entfernt oder gelockert.
5. MUST: Verträge laut `architecture.md` Block „Festlegungen zum Pony beim Reiten (STA-015)" (schon eingetragen);
   weitere Erweiterungen additiv und im selben Schritt dort.
6. MUST NOT: `horse/index.js` ändern (Besitz STA-009 → 010 → 011); braucht eine Korrektur diese Datei: anhalten,
   Koordinator melden (folgt nach STA-011). Keine Dateien von STA-010 (`horse/material.js`, `coats.js`, `blanket.js`)
   oder STA-012 (`view3d/stable/**`); nicht `engine.js`, `main.js`, `stable-service.js`, Modi, `course-run.js`, i18n.
7. MUST: Geteilte Dateien klein und additiv: `arena.js` nur `export` vor `FENCE_HEIGHT`; `test-hooks.js` nur die drei
   Einträge; `my-horse-screen.js` nur `size: horseData.size`; `knock-helper.js` nur `tuning` an `makeSim`.
8. MUST: Englisch in Code/Tests; keine Assets; kein Test abgeschwächt; Scratch nur im Scratch-Ordner STA-015;
   nach jedem Schritt `gates.sh … fast`, vor dem Commit `gates.sh … full` im Hintergrund.

- Entscheidung (Widerspruch A2): Das Pferd reicht heute im Stand mit der Nasenspitze 0,19 m über die
  Zaun-Innenseite (Nase 1,11 m vor dem Bezugspunkt in 1,48 m Höhe, Pfosten 1,25 m): „Abstand Nase–Zaun > 0 und
  ≤ Pferd" ist mit A13 unerfüllbar. Geprüft wird stattdessen (je Größe, Reittier mit Reiter, frontal, Bezugspunkt
  bei `ARENA/2 − radius`, schlechtester Frame über die Seeds 1–3; Stichproben: Halt mit Leerlauf-Gesten über 60 s,
  alle 6 Frames, und Stopp aus Trab, Canter und Galopp bei sieben Schrittphasen, 1 s nach dem Stopp, jeder Frame):
  (a) kein Punkt von Körper, Haar, Zaum, Zügeln liegt jenseits der Zaun-Innenseite
  (`ARENA/2 + FENCE.offset − FENCE.post/2`) tiefer als `FENCE_HEIGHT.arena + 0.03` (Kopf über, nie durch den Zaun);
  (b) Abstand des vordersten Punkts unterhalb `FENCE_HEIGHT.arena` (Brust/Hals) zur Innenseite > 0, Pony ≤ Pferd;
  (c) Überstand der Nasenspitze (`standingLength().front`) über die Innenseite: Pony ≤ Pferd.
- Entscheidung (Review Runde 2 und 3): `radius` des Ponys 0,90 (nicht 0,8 × front-Verhältnis 0,849 =
  0,68). Ursache: der tiefer getragene Pony-Kopf senkt sich in den Leerlauf-Gesten und beim Stopp
  aus Canter/Galopp (die Simulation hält den Bezugspunkt sofort an, die Animation steht noch in der
  Gangart-Pose) tiefer als der des Pferdes. Kleinster Wert in 0,01-Schritten, der (a)–(c) für
  Leerlauf und Stopp-Übergänge erfüllt: 0,89 → (a) 1,209 m (rot), 0,90 → (a) 1,474 m. Gemessen mit
  0,90: Pony (a) 1,474 m (Grenze 1,28 m), (b) 0,008 m (feiner abgetastet bis 0,006 m, die Marge ist
  klein: Änderungen an Canter-/Stopp-Posen des Ponys brechen (b) zuerst), (c) −0,077 m; Pferd (a)
  1,290 m, (b) 0,334 m, (c) 0,19 m. Der Pony-Radius ist damit größer als der des Pferdes. Verlauf:
  0,84 galt nur für den Leerlauf; der Stopp aus Canter/Galopp ließ den Pony-Kopf dort bis 5 cm durch
  den Zaun ragen (tiefster Punkt jenseits 1,17 m).
- Entscheidung: `rearLength` des Ponys 1,29: Hinterhand (`standingLength().rear`) zur Zaun-Innenseite (Hinterpunkt
  `rearMargin` innen) Pony 0,381 ≤ Pferd 0,392, zur Stangen-Oberfläche (`rearClearance − POLE_RADIUS`) 0,261 ≤ 0,272;
  zusätzlich reicht der längere Pony-Schweif (`rearTail`) höchstens 0,01 m weiter hinter den Hinterpunkt als beim Pferd
  (1,27: 0,022 m zu weit). Kein Pony-Wert für `rearMargin`, `rearClearance`, `halfWidth`, `frontMargin` (R13).
- Entscheidung: `tuningForSize`: `'horse'`/unbekannt → `base` selbst; `'pony'` → `Object.freeze({ ...base, horse:
  Object.freeze({ ...base.horse, ...base.sizes.pony }) })`. Modi und `course-run` bekommen weiter `TUNING` (R13).
- Entscheidung: `createRideSession` liest `selectedHorse(store)` einmal (wie `horseBox`), gibt `horseSize` heraus;
  `ride-screen.js` nimmt die Größe von dort (gleiche Größe baut nichts neu: `applySize` kehrt sofort zurück).
- Entscheidung: Standard-Kamera Pony = Pferd, nur `height` (3,6) und `lookHeight` (1,1) um die Sitz-Absenkung
  `SADDLE_SEAT[1] − profileFor('pony').seat[1]` (≈ 0,254 m) gesenkt: Reiter und Blickrichtung wie beim Pferd, Pony
  kleiner im Bild. `back`, `lookAhead`, `stiffness` gleich. Reiter-Sicht: keine eigenen Werte, sie hängt am Ohr-Anker
  des Ponys (gemessen: Auge 0,26 m tiefer, ≥ 0,28 m Abstand zu Kopf/Hals/Mähne in Halt, Trab, Galopp).
- Entscheidung: `cameraRig.setSize(size)` merkt nur die Größe (unbekannt → Pferd), ändert `mode` nicht (A12: eine
  Einstellung `settings.camera` für beide Größen); `ride-screen.js` ruft es vor dem ersten `restart()`.
- Entscheidung: Das Arena-Pferd ist geteilt: „Mein Pferd" (Box 1) setzt die Größe mit (`size: horseData.size`).
- Entscheidung: „Prüfung im Ritt" = `knock-helper.js` reitet mit `tuningForSize(scenario.size)`; damit laufen
  `knock.test.js`, `continuity.test.js`, `jump-clearance.test.js` mit den echten Ritt-Werten des Ponys; dazu Smoke
  (Pony springt das Kreuz) und Vergleichsbilder (sauber, Abwurf). Restrisiko notiert: Die Messung deckt Halt und Stopp
  aus Trab, Canter und Galopp frontal ab; ein Stopp aus anderen Gangarten oder Winkeln (schräg) ist nicht gemessen,
  dort gilt die Zaun-Berührung der Simulation unverändert wie beim Pferd.

## Files

- Owns: neu `src/domain/sim/size-tuning.js`, `size-tuning.test.js`, `pony-ride.test.js`; `src/domain/sim/tuning.js`
  (nur `sizes.pony.radius`/`rearLength` + Kommentar), `tuning.test.js` (nur der STA-001-Pony-Test); `src/application/
  ride-session.js`, `ride-session.test.js`; `src/adapters/view3d/camera-math.js`, `camera-math.test.js`, `camera.js`,
  neu `camera.test.js`, neu `size-distances.test.js`; `arena.js` (nur Export); `src/adapters/ui/screens/ride-screen.js`;
  `ui/screens/profile/my-horse-screen.js` (eine Zeile); `src/adapters/platform/test-hooks.js`, `test-hooks.test.js` (beide additiv);
  `tests/support/knock-helper.js` (eine Zeile); neu `tests/smoke/ride-pony.spec.js`;
  `docs/features/springreiten-trainer/concept.md` (Nicht-Ziel, Regeln 9, 13, 14, 24: nur Sätze ergänzen);
  `docs/specs/pferdestall/architecture.md` (Block STA-015). Bedingt: `horse/profile.js`, `poses.js`, `motion.js`.
- Reads: `horse/anatomy-metrics.js` (`standingLength`), `horse/{profile,anatomy,index}.js`, `world-layout.js` (`FENCE`,
  `POLE_RADIUS`, `polesOf`), `domain/sim/{movement,riding-sim,jump}.js`, `stable-service.js`, `tests/support/*`, Smoke-Helfer.
- Forbidden: `horse/index.js`, `horse/material.js`, `coats.js`, `blanket.js`, `geometry.js`, `loft.js`,
  `anatomy-metrics.js`, `view3d/stable/**`, `engine.js`, `main.js`, `application/modes/**`, `domain/course/**`,
  `stable-service.js`, `stable-schema.js`, `domain/stable/**`, `i18n/**`, `tests/smoke/ride.spec.js`, andere Smoke-Dateien.

## Tasks

1. Rot: `size-tuning.test.js` (horse/unbekannt → dasselbe `base`; pony: nur `horse.radius`/`rearLength` aus
   `base.sizes.pony`, alle übrigen Blöcke `toBe` identisch, eingefroren; eigenes `base` wird genutzt). Grün: `size-tuning.js`.
2. Rot: `tuning.test.js` „final pony values (STA-015)": `radius` 0.90, `rearLength` 1.29 (`rearLength` < Pferd). Grün: `tuning.js`.
3. `size-distances.test.js` (Mess-Test nach Entscheidung A2/rearLength, inkl. Schweif-Kriterium; mit 1,27 rot, mit 1,29
   grün): Front (a)–(c) für beide Größen und Vergleich, Hinterhand zu Zaun und Stange > 0 und Pony ≤ Pferd.
4. `pony-ride.test.js` (Domain, `makeSim(…, { tuning: tuningForSize(s) })`): A4 frontal (Bezugspunkt `ARENA/2 −
   radius`, `fenceStop`, `gallopEnded`, Halt), schräg (Tempo gleich), rückwärts an Zaun und Steilsprung (Hinterpunkt
   `rearMargin` bzw. `rearClearance`, Rückwärtsgehen endet); A5 Raster (Kreuz/Steil/Oxer × Tempo × Abstand in/außer Zone
   × Winkel × 3 Seeds): Ereignisse und Pferde-Zustand je Schritt Pferd = Pony; A6 10-s-Eingabefolge auf freier Fläche.
5. Rot: `ride-session.test.js`: `horseSize` je gewähltem Pferd (Box 2 = `createMoveInHorse(2)`, Pony); Pony stoppt im
   freien Modus frontal bei z = 35 − 0,90, Pferd bei 35 − 0,8; A7/A8: `createCourseRider` Parcours 1–5, Seeds 1–3, mit
   `jitterS` (Abwürfe/Verweigerungen) → Pony und Pferd: gleiche Sprung-Ereignisse, Fehler, Zeit, Zeitfehler, Sterne.
   Grün: `ride-session.js` (`tuningForSize(selected.size)`, `horseSize`).
6. Rot: `camera-math.test.js` `followFraming` (horse = 7.5/3.6/6/1.1/5 exakt, pony gesenkt um Sitz-Absenkung, unbekannt →
   horse, eingefroren). Grün: `FOLLOW` nach `camera-math.js`, `followFraming`.
7. Rot: `camera.test.js` (A10–A12, siehe Verification). Grün: `camera.js` `setSize`, Follow aus `followFraming`.
8. `knock-helper.js`: `makeSim([el], { rng, tuning: tuningForSize(scenario.size) })`; `knock.test.js`, `continuity.test.js`,
   `jump-clearance.test.js` einzeln laufen lassen. Rot → Ursache klären: Längen-Werte (hier korrigieren) oder Körperbau/
   Bewegung (nur `profile.js`/`poses.js`/`motion.js`; `index.js` nötig → anhalten, melden).
9. `arena.js` Export; `ride-screen.js` (`cameraRig.setSize`, `setAppearance` mit `size`); `my-horse-screen.js`;
   `test-hooks.js`: `ride().horseSize`, `ride().camera` ([x, y, z] gerundet), `horseSize()` (Arena-Pferd oder `null`).
10. Smoke `ride-pony.spec.js` (siehe Verification); vorbereiteter Spielstand wie STA-007 in `ride.spec.js`
    (`stable.horses` mit Box 2 `{ size: 'pony', coat, marking }`, `selectedBox: 2`, `metBoxes: [2]`).
11. SRT-Konzept: Nicht-Ziel „… Ausnahme: beim Pony passen Stopp an der Umzäunung und Rückwärtsrichten zu seinem
    Körper (Stall-Regel R12, präzisiert nach A2)"; R9 Satz zu Hindernis/Umzäunung beim Pony; R13 Kamera passend zu Größe und Sitzhöhe des
    Ponys; R14 Reiter-Sicht tiefer zwischen den Pony-Ohren, gewählte Kamera gilt für beide Größen; R24 (Fassung STA-009
    behalten) nur ein Satz: Stopp-Abstand vor der Umzäunung passt beim Pony zu seinem Körper (Stall-Regel R12).
12. Vergleichsbilder (Playwright-Skript im Scratch, Port > 5000, Server danach stoppen): Pferd/Pony frontal am Zaun,
    rückwärts am Steilsprung und Zaun, beide Kameras, sauberer Sprung, Abwurf (Anritt am Zonenrand bis `railDown`).
13. Architektur-Block mit den gemessenen Werten abgleichen; `gates.sh … full`; Commit.

## Verification

- A1: Smoke: frei und Parcours (Vorstart-Karte vor „Los" und nach „Los") `ride().horseSize` = `'pony'` mit Box 2,
  `'horse'` mit Box 1; Helligkeits-Probe grau vs. schwarz gefärbtes Pony (Fenster am Pony vermessen, wie STA-007).
- A2: `size-distances.test.js` (a)–(c); Smoke: Pony frontal an den Zaun → Halt, Galopp aus, `horse.z` = 35 − 0,90 ± 0,01.
- A3: `size-distances.test.js` Hinterhand zu Zaun/Stange > 0, Pony ≤ Pferd; `pony-ride.test.js` rückwärts an Zaun/Hindernis.
- A4: `pony-ride.test.js` frontal/schräg/rückwärts. A5: Sprung-Raster identisch; `size-tuning.test.js` (Blöcke `toBe`).
- A6: `pony-ride.test.js` freie Fläche identischer Weg. A7, A8: `ride-session.test.js` Parcours 1–5 Pony = Pferd.
- A9: `knock.test.js`, `continuity.test.js`, `jump-clearance.test.js` über `knock-helper` mit Pony-Ritt-Werten grün;
  Smoke: Pony springt das Kreuz im freien Modus (`jumpOverCross`, Sprung gezählt, keine Seitenfehler); Bilder im PR.
- A10: `camera.test.js` Follow je Größe (Halt, Seitenverhältnis 4:3 und 16:9): alle Punkte von Pferd/Pony, Sattelzeug
  und Reiter projizieren in |NDC| ≤ 0,95; Steilsprung 12 m voraus im Bild, sichtbarer Anteil der oberen Stange (Abtastung,
  Bildschirm-Rechteck von Tier und Reiter) Pony ≥ Pferd − 0,02; Smoke: Kamera-y Pony < Pferd − 0,2.
- A11: `camera.test.js` Reiter-Sicht je Größe (Halt, Trab, Galopp): Kamera ≥ 0,2 m von jedem Pferde-Punkt, über der
  Mähne (Umkreis 0,12 m), Ohrspitzen und Hindernis 12 m voraus im Bild; Pony-Auge um die Sitz-Absenkung ± 0,05 m tiefer.
- A12: `camera.test.js` `setSize` ändert `mode` nicht; Smoke: C im Pony-Ritt → `cameraMode` `'rider'`, gespeichert,
  nach Neuladen mit Box 1 (Pferd) weiter `'rider'`.
- A13: `tuningForSize('horse') === TUNING`; `followFraming('horse')` exakt; alle bestehenden Tests und `ride.spec.js`
  unverändert grün; Smoke: nach Pony-Ritt zeigt „Mein Pferd" `horseSize()` = `'horse'`.

## References

- Konzept R12, R13, R30, „Auswirkungen auf den Springreiten-Trainer"; SRT-Konzept Nicht-Ziele, R9, R13, R14, R23, R24.
- `architecture.md` „ride-session.js (Erweiterung)" mit Block STA-015, „Pferd", „Tests", „Umsetzungswellen …";
  `STA-008-reiteinheit.md`, `STA-009-pony-koerperbau.md`; Messungen: Scratch `measure*.mjs` auf Basis `8b84721`.
- Zaun etwa auf Augenhöhe des Pferdes, der Kopf reicht darüber: walworth.extension.wisc.edu/files/2015/02/Safe_fencing-IL-extension.pdf
- Third-Person-Kamera relativ zur Figur: docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineThirdPersonFollow.html

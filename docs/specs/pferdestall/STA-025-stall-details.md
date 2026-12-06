# STA-025 – Stall-Details (Mini-Spec für STA-025a und STA-025b)

Tickets: `docs/features/pferdestall/tasks/STA-025a-web-asset-weg.md` (Phase A) und `STA-025b-web-stall-details.md` (Phase B) · Worktree `zoes-horse-farm-sta-025`, Branch `work/sta-025`, Ausgangs-Commit `f0a9f59` (Code = `096735b`: STA-001 bis STA-009, STA-012, STA-015). Messwerte, Methoden, Asset-Prüfung und alle offenen Nachweise stehen im Anhang [STA-025-messwerte.md](STA-025-messwerte.md) („Anhang"). `aN` / `bN` = N-tes Akzeptanzkriterium von STA-025a / STA-025b in Ticket-Reihenfolge. `Rn` = Regel im Stall-Konzept. `<scratch>` = `/tmp/claude-0/s/349728683545/scratchpad/sta/STA-025`, `<scratchpad>` = `/tmp/claude-0/s/349728683545/scratchpad`. Gates: `<scratchpad>/bin/gates.sh /home/user/zoes-horse-farm-sta-025 fast|full`.

## Outcome

- Phase A: Sieben CC0-Texturen (Holz, Stroh, Pflaster, Ziegel, Putz, Fliesen, Gummi) kommen über Register, Pipeline und Precache geprüft und offline in die App und liegen auf den Flächen der Szene aus STA-012; fehlt eine Datei, steht dieselbe Szene mit Ersatz-Textur. Neue Obergrenzen des Gesamtplans; Stil-Prüfpunkt mit den echten Pferden bestanden.
- Phase B: Gasse, Boxen, Waschplatz und Hof wirken wie ein gepflegter echter Reitstall: gebackenes warmes Licht, Ziegelsockel, Holzdecke, Fenster mit Ausblick, Namensschild-Brett und Halfter an jeder Box, ausgestatteter Waschplatz, Einstreu mit weichem Rand, Dekoration je Stufe A / A + B / A + B + C.
- Die Pferde bleiben der Blickfang; Krippe, Tränke, Platz, Front, Tür und Schild-Anker unverändert; jede Stufe in `STABLE_LIMITS` (statisch 8 000 / 9 500 / 9 500, gesamt 42 500 / 51 500 / 110 500, Draw Calls 22 / 26 / 30).
- Vorher-/Nachher-Bilder derselben Kameras liegen als `<scratch>/before-*.png`, `after-a-*.png`, `after-*.png` vor; alle fünf Gates grün, je Phase ein Commit nach QA ohne blocker/major.

## Scope

- In (Phase A): alles aus STA-025a „Scope/In" außer Prüf-Seite `shot` und Smoke über die Prüf-Seite (Entscheidung „Vorgänger"): Register `assets/`, Pipeline `tools/asset-pipeline/`, `scripts/assets/asset-register.mjs`, `view3d/assets/asset-loader.js`, `stable-asset-plan.js`, `prepare` im Szenen-Slot, Texturen auf den Flächen, Ersatz, Stufenwechsel, Obergrenzen, `estimateStableMB`, Testhaken `stable().assets`, Smoke `stable-assets.spec.js`, Offline in `pwa.spec.js`, Stil-Prüfpunkt.
- In (Phase B, erst nach bestandenem Stil-Prüfpunkt und Commit von Phase A): alles aus STA-025b „Scope/In" (A1–A20, B1–B2, C1–C4, Bausteine, `decor-plan.js`, `decor.js`, `baked-light.js`, Einstreu-Rand, Lichtstimmung); Smoke `stable-details.spec.js` über `useScene`.
- In (beide): Scratch-Skript `<scratch>/render-sta025.mjs` für Bilder und Messungen; Anhang mit Ausgangswerten, Messwerten, Stil-Befund, geänderten Test-Erwartungen, Vereinfachungen.
- Out: Prüf-Seite `render-harness.js` und `shot` (STA-013/STA-024); `closeShot`, Abläufe, Bestand in der Szene (STA-013); Treffer (STA-014); Stall-Bildschirm, DOM-Schilder, Menü-Eintrag (STA-016); Fress-/Trink-Posen (STA-011); Modelle und Modell-Pfad (STA-026); CC-BY, Credits-Zeile, Normal-Karten, KTX2; Assets am Reitplatz; Messung am Gerät (STA-024); Ticket-Status und Index (Koordination).

## Constraints

1. MUST: Englisch in Code, Kommentaren, Testnamen, Meldungen, Dateinamen; kein nutzersichtbarer Text (keine i18n-Änderung). TDD: in jedem Schritt erst der Test, rot gesehen, dann Code. Kein `Math.random`/`Date.now` in `src/adapters/view3d/{stable,assets}`; Zufall nur aus der Szenen-`rng` oder festen abgeleiteten Seeds.
2. MUST: Verträge der Architektur „Freie Assets", „Engine: Szenen-Slots", „Stall-Szene" einhalten: `createStableScene(renderer, { quality, release, rng, assets = null, loadTier = null })`, `loadStableTier(level)` und `loadAssets` lehnen nie ab, `debugState().assets = { requested, loaded, failed, pending }`, `PREPARE.stable`, `SCENES.stable(renderer, opts, prepared)`.
3. MUST NOT: in `src/adapters/view3d/stable/` Lader, `fetch`, Datei-URLs oder `media/`; kein Code unter `src/` liest `assets/manifest.json`; URLs entstehen nur in `assetUrl` (`view3d/assets/`).
4. MUST: Dateien unter `public/media/` nur aus der Pipeline mit Register (genau die sieben Texturen; Holz `hinoki_planks`, `oak_wood_planks` nur nach dem Stil-Prüfpunkt); Downloads nur lesen, nie ausführen; Pipeline-Abhängigkeiten nur in `tools/asset-pipeline/package.json` (`sharp` exakt 0.35.6) mit eigener Lock-Datei; danach `npx prettier --write assets` (Prettier prüft `assets/`).
5. MUST: Bestehende Tests grün; geändert werden nur die Erwartungen aus a26 und b43, jede mit alt → neu und Grund im Anhang „Geänderte Test-Erwartungen"; der Vertrag aus `props.test.js` („jedes Dreieck liegt in einem Quader seines Materials") wird um neue Teile erweitert, nie abgeschwächt; bestehende Fälle in `layout.test.js` und `placement.test.js` bleiben unverändert grün (neue Fälle erlaubt).
6. MUST: In `layout.js` ändern sich nur Wände, Böden, Decke und Fenster (Material-Kennungen, Teilung an Materialgrenzen, Öffnungen, Holzverkleidung bis 2,2 m, Boxenfenster); Krippe, Tränke, `horsePlace`, Front, Tür und `sign` bleiben zahlengleich. `tuning.js` unberührt (keine Spielwerte); Darstellungs-Konstanten in ihren Modulen.
7. MUST: Shader-Programme nach Phase A je Stufe gleich dem Ausgangswert, nach Phase B „Niedrig" gleich, „Mittel"/„Hoch" + 1 (`stable-glow`); innerhalb einer Stufe mit und ohne Assets gleich. `STABLE_LIMITS` setzt Phase A, Phase B ändert es nicht.
8. MUST NOT ändern: `view3d/horse/**` (STA-010 läuft parallel; Lesen und Importieren erlaubt), `main.js`, `ui/**`, `domain/**`, `application/**`, `tuning.js`, i18n, `arena-scene.js`, `world*.js`, `resilience.js`, `stable-lod.js`, `tests/support/**`, Ticket-Dateien, andere Worktrees; `engine.js` nur wie in Entscheidung „Slot"; kein `render-harness.js` anlegen.
9. MUST NOT: pushen, rebasen, Commits ändern, Branch wechseln, Scratch ins Repo legen; Dev-/Vorschau-Server nur auf Port > 5000 und danach beenden; nie zwei Gate-Läufe zugleich, `full` im Hintergrund.

- Entscheidung: „Vorgänger" – STA-011/013/014/016 fehlen im Worktree. Ersatzwege: Bilder und Messbilder mit `render-sta025.mjs` (eigener Renderer, Muster `render-stable.mjs` aus STA-012), Browser-Smokes über `__zhfTest.useScene('stable')` statt Menü und Prüf-Seite, Stufe fest wie in `stable-scene.spec.js` (`graphicsAuto: false`), Ausgangswerte der Programme als Konstanten mit Verweis auf den Anhang; Kriterien, die deren Module brauchen, prüfen jetzt Ersatz-Tests (Verification) und später diese Tickets (Architektur „Vorgezogene Umsetzung", in diesem Schritt eingetragen).
- Entscheidung: „Phasen" – A und B nacheinander in diesem Worktree, je Phase `full`-Gates, frischer Opus-QA, eigener Commit. Phase B beginnt erst nach bestandenem Stil-Prüfpunkt; fällt er auch mit `oak_wood_planks` durch: Halt, Meldung an die Koordination.
- Entscheidung: „Slot" – `scene-slot.js` exportiert `PREPARE = { stable: (level) => loadStableTier(level) }`; `createSceneSlot({ …, prepare = async () => null })` ruft für eine nie gebaute Szene `await prepare(kind)` vor `evictGpu` der alten Szene (Fehler → `null`), dann `build(kind, prepared)`. `engine.js` genau zwei Stellen: `build: (kind, prepared) => SCENES[kind](renderer, {…}, prepared)` und `prepare: (kind) => PREPARE[kind]?.(fitFor(level).level) ?? null`.
- Entscheidung: „Testhaken" – `__zhfTest.stable()` = `{ assets }` aus `app.services.engine?.stable?.debugState().assets`, sonst `null`; `stable-scene.js` bekommt `debugState()` mit nur `assets` (`requested`, `loaded`, `failed` = ID-Listen in Plan-Reihenfolge, `pending` = Zahl offener IDs). STA-013/016 ergänzen ihre Felder.
- Entscheidung: „Plan" – `stableAssetPlan(level)` → eingefrorene Liste `[{ id, edge }]` in der Reihenfolge wood, straw, paving, brick, plaster, tiles, rubber (Stufen und Kanten aus STA-025a); unbekannte Stufe → „Niedrig". Meter je Wiederholung als `TEXTURE_REPEAT_M` in `props.js` (1,9 / 1,0 / 2,0 / 2,0 / 2,5 / 2,5 / 2,0; bei Oak Holz 1,2), UVs in Metern.
- Entscheidung: „Ersatz" – Ersatz-Texturen entstehen nur für fehlende IDs, jede mit eigenem festem Seed (`FALLBACK_SEED` in `props.js`; die Szenen-`rng` zieht dafür nichts mehr): Canvas-Holz und Canvas-Stroh aus STA-012 in der Kante des Plans, Grundton auf die Mittelfarbe der Datei gesetzt (Holz rgb(155, 121, 82) für Hinoki); übrige IDs eine 4 × 4-`DataTexture` in der Mittelfarbe der Datei. Mittelfarben als `FALLBACK_MEAN` in `props.js`; die Pipeline schreibt sie als `recipe.mean` (sRGB 0–1, drei Werte, 3 Nachkommastellen) ins Register; `asset-files.test.js` vergleicht (± 1/255). Architektur „Ersatz bei Fehlern" in diesem Schritt angepasst.
- Entscheidung: „Laden" – `loadAssets` mit einem gemeinsamen Zeitlimit von 8 s für alle Einträge; was danach noch ankommt, wird sofort freigegeben. `loadTexture` = `TextureLoader.loadAsync`, `SRGBColorSpace`, `RepeatWrapping`, Mipmaps; Anisotropie über `syncAnisotropy` für alle Datei-Texturen.
- Entscheidung: „Stufen" – `setQuality` baut die stufenabhängigen Geometrien (`stable-shell`, `stable-paving`, `stable-tiles`, `stable-rubber`, Raster, Dekor der Stufe) sofort neu und gibt die alten über `release` frei; `stable-shell` setzt `map` (Putz ab „Mittel", `null` auf „Niedrig") mit `needsUpdate = true`. Meshes, die eine Stufe nicht hat, bleiben im Szenengraph mit `visible = false`.
- Entscheidung: „Kameras" – Tabelle aus STA-025a „Feste Kameras" (`aisle`, `boxes`, `wash`, `entrance`); statt `closeShot` `close-<b>` für Box 2, 3, 6: Front ausgeblendet, Auge (Box-Mitte; 1,6; 3,6), Ziel (Box-Mitte; 1,0; −2,0), 62°. Bestand wie `<scratchpad>/shots/stall.mjs` (`createHorse({ tier: 'calm' })` an `horsePlace`, Beispiel-Bestand aus STA-025a); 1280 × 800, Pixel-Verhältnis 1, ACES, sRGB. Messbild A/B ohne Pferde über `renderer.info.render`; Programme zusätzlich in der App (`?testhooks`, `useScene('stable')`, `gpuMemory()`).
- Entscheidung: „Ersatz-Prüfungen Phase B" – Sichtstrahlen, Gitterband und Blick in die Box mit den Kameras der STA-012-Tests (x = Box-Mitte, y ∈ {1,3; 1,7}, z ∈ {2,5; 3,9}) und dem Prüf-Modell aus `placement.test.js`; „nicht in der Nahansicht" (b32) über die Sichtkegel von `close-<b>` und der STA-012-Kameras (58°, Seitenverhältnis 568/320 und 1280/800). Treffer, Abläufe, Einzugs-Kamera, Fress-Posen und DOM-Schild-Mitte prüfen STA-014 / STA-013 / STA-011 / STA-016.
- Entscheidung: „Precache" – `pwa.spec.js` summiert die Größen aller Dateien des Precache-Manifests aus `dist/sw.js` (≤ 2 MiB) und prüft, dass jede Register-Datei darin steht.
- Entscheidung: „Halfter-Farben" – 8 Akzentfarben `HALTER_COLORS` in `decor.js` (mäßig gesättigt: rot, blau, grün, violett, orange, türkis, pink, gelb), Box b → Farbe b; Brett, Haken und Riegel `aTintMask` = 0.

## Files

- Owns (neu): diese Spec, Anhang `STA-025-messwerte.md` (aus dem Entwurf dieser Datei verschoben); `assets/{manifest.json,CREDITS.md,README.md}`; `tools/asset-pipeline/{package.json,package-lock.json,sources.mjs,fetch.mjs,build.mjs}`; `public/media/stable/textures/*.webp`; `scripts/assets/asset-register.mjs`; `tests/build/{asset-register,asset-files}.test.js`; `src/adapters/view3d/assets/asset-loader.js` + Test; in `view3d/stable/`: `stable-asset-plan.js`, `decor-plan.js`, `decor.js`, `baked-light.js` je mit Test; `tests/smoke/{stable-assets,stable-details}.spec.js`.
- Owns (ändern): `view3d/stable/{props,stable-scene,bedding,layout,stable-budget}.js` und ihre Tests, `placement.test.js` (nur neue Fälle); `view3d/scene-slot.js` + Test; `view3d/engine.js` (zwei Stellen); `view3d/quality.js` (nur `estimateStableMB`); `platform/test-hooks.js` + Test (nur `stable()`); `vite.config.js` (`globPatterns` + `webp`), `eslint.config.js` (`tools/**` im Node-Block), `.gitignore` (`tools/asset-pipeline/.cache/`), `tests/smoke/helpers.js` (erlaubte Dateien aus dem Register, erlaubte Konsolen-Zeilen), `tests/smoke/pwa.spec.js`; `docs/specs/pferdestall/architecture.md` (schon ergänzt; weitere Änderungen nur mit Eintrag hier).
- Reads: Tickets STA-025a/b, Konzept, beide Architekturen, Spec STA-012, `horse/{index,coats}.js`, `textures.js`, `resilience.js`, `flower-geometry.js`, `tests/support/{fake-canvas,gpu-tracker,scene-stats}.js`, `tests/smoke/stable-scene.spec.js`, `<scratch>/research-*.md`, `<scratchpad>/assets-dl/` (nur parsen), `<scratchpad>/shots/stall.mjs`.
- Forbidden: alles aus Constraint 8, Projekt-`package.json`/`package-lock.json`, `playwright.config.js`, `vitest.config.js`.

## Tasks

Nach jedem Schritt `gates.sh … fast`; vor jedem Commit `full` im Hintergrund.

1. A0: `<scratch>/render-sta025.mjs` schreiben; vor jeder Änderung: `before-*.png` (vier Kameras und `close-2` × drei Stufen, `close-3`/`close-6` auf „Mittel"/„Hoch"), Messbilder A/B, Programme, Tränken-Ecke, Streuung rechtes Drittel; Zahlen in den Anhang „Ausgangswerte".
2. A1 Rot → Grün: `asset-register.test.js` (Fälle aus a4 und a5, Pflichtfelder inkl. `recipe.mean`) → `validateRegister(register, files)`.
3. A2 Rot → Grün: `stable-asset-plan.test.js` (Stufen, Kanten, Reihenfolge, unbekannt → „Niedrig", eingefroren) → `stable-asset-plan.js`.
4. A3 Rot → Grün: `asset-loader.test.js` (`assetUrl`; `loadAssets` mit falschem `load`: fehlend, kaputt, Zeitlimit mit Fake-Timern, verspätete Antwort freigegeben, nie ablehnend) → `asset-loader.js`.
5. A4: Pipeline (`fetch.mjs`: nur `download`-URLs, sha256 prüfen; `build.mjs`: Rezept, 3 × 3-Kachel, WebP q80, `recipe.mean`, Register schreiben, Kachelbild in `.cache/<id>/`); `npm ci` nur dort; ausführen; `CREDITS.md`, `README.md`; Prettier über `assets/`.
6. A5 Rot → Grün: `asset-files.test.js` (a1–a3, a6–a9, `FALLBACK_MEAN` gegen `recipe.mean`, Kante aus VP8/VP8L/VP8X) gegen die echten Dateien.
7. A6 Rot → Grün: `scene-slot.test.js` (`prepare` vor `evictGpu` und `build`, je Szene einmal, Fehler → `build(kind, null)`, Reihenfolge) → `scene-slot.js`, `engine.js`.
8. A7 Rot → Grün: `props.test.js` (Materialien und Programm-Schlüssel je Stufe, Flächen-Schnitte, Meter-UVs, Ersatz-Texturen mit Seeds und Mittel, Tönung Ziel 0,45 unter 1,2 m) → `props.js`, `layout.js` (Material-Kennungen und Teilung in `stableParts`).
9. A8 Rot → Grün: `stable-scene.test.js` (a17, a18, a20–a23, a27, a28, `debugState`) → `stable-scene.js`.
10. A9 Rot → Grün: `stable-budget.test.js` (neue `STABLE_LIMITS`, mit/ohne Assets, Front- und Tür-Fälle, Speicher mit Plan) → `stable-budget.js`, `quality.js`.
11. A10 Rot → Grün: `test-hooks.test.js` (`stable()` = `{ assets }` bzw. `null`) → `test-hooks.js`; dann `vite.config.js`, `eslint.config.js`, `.gitignore`, `helpers.js`, Kopf-Kommentar in `props.js`.
12. A11: `stable-assets.spec.js` und `pwa.spec.js` (Offline, Precache) schreiben; `full`-Gates.
13. A12: `after-a-*.png` (alle Stufen; `aisle`/`wash` „Hoch" mit blockierten Medien), Messwerte und Tränken-Ecke in den Anhang; Stil-Prüfpunkt durch frischen Opus-QA (Bilder und Kachelbilder); bei Befund Rezept, dann Oak; Befund in den Anhang; Commit Phase A.
14. B1 Rot → Grün: `baked-light.test.js` (`gridCells` mit `extra`, Faktoren für Lichtflecken, Kanten, Ecken) → `baked-light.js`.
15. B2 Rot → Grün: `decor-plan.test.js` (freie Zonen Gasse, Hof, Eingang, Waschplatz, Kopf; Brett-Fenster; Teile je Stufe; je Box gleich relativ zu x0; erlaubte Arten je Ort) → `decor-plan.js`.
16. B3 Rot → Grün: `decor.test.js` (Bausteine mit Maßen, ohne Zustand, freigebbar; Halfter-Farben) → `decor.js`.
17. B4 Rot → Grün: `layout.test.js` neue Fälle (Fenster-Öffnungen, Verkleidung 2,2 m, Boxenfenster) → `layout.js`.
18. B5 Rot → Grün: `props.test.js` (Schnittlinien, gebackenes Licht an Vertices, Decke in `stable-wood`, Lampen, Fenster, Ausblick, Hof, Heu-Tönung, Band ≤ 0,178, `aTint`/`aTintMask` im Reveal-Patch auf dem echten Lambert-Shader) → `props.js`.
19. B6 Rot → Grün: `bedding.test.js` (Rand je Zustand, Höhe innerhalb des Rands) → `bedding.js`.
20. B7 Rot → Grün: `stable-scene.test.js` (Teile je Stufe, Ausblenden mit der Front, Textur-Tausch neuer Meshes, Freigabe, Lichtstimmung, Bestrahlung ≥ 0,55) → `stable-scene.js`.
21. B8 Rot → Grün: Sicht-, Verdeckungs- und Körper-Tests (Entscheidung „Ersatz-Prüfungen Phase B") in `placement.test.js`/`stable-scene.test.js`; `stable-budget.test.js` gegen unveränderte Grenzen, bei Bedarf Vereinfachungen in der Reihenfolge aus STA-025b.
22. B9: `stable-details.spec.js`; `after-*.png`, Streuung, Tränken-Ecke, Messwerte, Vereinfachungen und geänderte Erwartungen in den Anhang; Sicht-QA durch frischen Opus; `full`-Gates; Commit Phase B.

## Verification

- a1, a2, a3, a6, a7: `tests/build/asset-files.test.js` (Register ↔ Dateien ↔ Plan in beiden Richtungen, CREDITS, sha256, Bytes, Kante); a7 dazu `grep -rn "manifest.json" src` leer.
- a4, a5: `tests/build/asset-register.test.js` (je Fehlerfall ein Test, Host-Fälle aus a5).
- a8: `asset-files.test.js` (Datei ≤ 160 KiB, Stall ≤ 512 KiB, Medien ≤ 768 KiB); `pwa.spec.js` (Precache ≤ 2 MiB nach dem Build).
- a9: `asset-files.test.js` (Lock-Datei in `tools/asset-pipeline/`, kein `sharp` im Projekt-`package.json`); `assets/README.md` im QA.
- a10: `test-hooks.test.js` (Schlüssel von `stable()` = `['assets']`; STA-016 ergänzt).
- a11, a12, a14, a15, a24: `stable-assets.spec.js` über `useScene('stable')` je Stufe (geladen; zehn Wechsel; blockierte Medien mit erlaubten Konsolen-Zeilen; Geometrien und Programme geladen = blockiert; Verlust und Wiederaufnahme).
- a13: `pwa.spec.js` (offline je Stufe `assets.failed` leer; `dist/sw.js` nennt jede Register-Datei).
- a16: `asset-loader.test.js`. a17, a18, a20, a21, a22, a23, a27: `stable-scene.test.js` (mit `gpu-tracker`, falschem `loadTier`, Programm-Schlüsseln der Materialien).
- a19: `stable-scene.test.js` (Tracker nach `evictGpu`/`dispose` leer, Texturen = Plan + 1); `stable-assets.spec.js` (netto frei, nach zehn Wechseln ≤ nach dem ersten).
- a25: `grep -rnE "Loader|fetch\(|media/|\.(png|jpe?g|webp|glb|gltf|woff2?)" src/adapters/view3d/stable` leer.
- a26, b43: alle Gates grün; Anhang „Geänderte Test-Erwartungen" nennt jede Änderung; Test-Diff im QA.
- a28: `props.test.js`/`stable-scene.test.js` (`map` je Mesh und Stufe; „Niedrig": Putz und Waschplatz-Wände ohne Karte).
- a29: `props.test.js` (Begrenzungen von Gasse, Boxen, Waschplatz, Eingang gleich; Quader-Vertrag); „view into a box" in `stable-scene.test.js` und `placement.test.js` grün (Tests aus STA-013/014 gibt es noch nicht).
- a30, b6: `render-sta025.mjs` (Tränken-Ecke ≥ 0,3 je Stufe, mit und ohne Medien), Zahlen im Anhang.
- a31: frischer Opus-QA an `after-a-*` und den Kachelbildern; Befund im Anhang. a32, b1: Bilder in `<scratch>` (vorher, nach A, nach B, blockiert).
- a33, a34, b37, b38, b40: `stable-budget.test.js` (Grenzen, alle Belegungen und Fokus-Boxen, Front- und Tür-Fälle, mit/ohne Assets, Speicher ≤ Reitplatz im Raster aus STA-012).
- a35, b39: Node-Zählung in `stable-budget.test.js` (Gate); echter Renderer je Kamera und Stufe mit `render-sta025.mjs`, Werte im Anhang; Programme in `stable-assets.spec.js`/`stable-details.spec.js` („Niedrig" = Ausgangswert, „Mittel"/„Hoch" ≤ + 1); Smoke je Kamera folgt mit `shot` in STA-024.
- a36: `stable-budget.test.js` (`estimateStableMB` zählt die Kanten aus `stableAssetPlan`).
- b2, b4, b7: `decor-plan.test.js` (Teile je Stufe vorhanden) und Sicht-QA an `after-aisle-*`, `after-boxes-*`, `after-wash-*`.
- b3: `render-sta025.mjs` (Standardabweichung ≥ 2 × Ausgangswert je Stufe), Zahlen im Anhang.
- b5: `props.test.js` (Mittel × Tönung des Bands ≤ 0,178 für Datei- und Canvas-Holz, gegen `base` aus `horse/coats.js`).
- b8: `stable-scene.test.js` (Sichtbarkeit bzw. Zeichenbereich je Stufe: A, A + B, A + B + C); Bild `entrance`.
- b9, b15, b16, b17, b19, b26: jetzt `decor-plan.test.js` (Hof-, Gassen-, Waschplatz- und Kopf-Zonen; Front-Dekor nur linke Platte und Türblatt; Brett am Anker); voller Nachweis in STA-013 / STA-014 / STA-011 / STA-016 (Architektur „Vorgezogene Umsetzung").
- b10: frischer Opus-QA an allen `after-*`. b11, b12, b21, b31: `decor-plan.test.js`.
- b13, b14, b22: `placement.test.js`/`stable-scene.test.js` mit den STA-012-Kameras (Krippe, Tränke, Füllstand, Einstreu-Ecken, Wände, Kopf-Umrisse; Schild-Anker nur durch das Brett).
- b18: bestehende Fälle von `layout.test.js` und `placement.test.js` grün; Werte von Krippe, Tränke, `horsePlace`, Front, Tür, `sign` gleich (Test gegen die Zahlen von `f0a9f59`).
- b20: `placement.test.js` (ruhig am Platz und auf dem Waschplatz kein Vertex in einem Dekor-Teil); Wenden und Hinausführen in STA-013.
- b23: `bedding.test.js` (Leuchtdichte, Mist und Höhe innen unverändert; Rand je Zustand).
- b24, b25, b27, b28: `decor.test.js`/`stable-scene.test.js` (Lage, Fenster x0 + 0,40 … 0,70 / y 1,90–2,12, z < 0,10, keine Zusatz-Geometrie, Null-Matrix bei ausgeblendeter Front); b25 Texturen ohne Schrift im QA.
- b29, b33: `stable-scene.test.js` (Dekor gleich relativ zu x0, unverändert durch `setBoxState`/`setSupplies`/`setDoor`; gleicher Seed mit und ohne Assets).
- b30: `props.test.js` (Farbe je Box, `REVEAL_KEY`, Attribute an jedem Reveal-Mesh, Patch auf echtem Lambert).
- b32: `decor-plan.test.js` (kein Vertex von Werkzeugleiste und Ballen in den Sichtkegeln der Nah-Kameras); `closeShot` in STA-013.
- b34: `stable-scene.test.js` (keine Schatten, Punktlichter, Nebel, Umgebungs-Karte; Bestrahlung ≥ 0,55). b35, b36: `props.test.js`/`baked-light.test.js` an den gebauten Meshes.
- b41: Anhang „Vereinfachungen". b42: `stable-scene.test.js` (`assets = null`, `loadTier = null`). b44: `decor.test.js`.

## References

- Tickets STA-025a, STA-025b; Konzept R4, R5, R6, R9, R10, R15, R18, R19, R21, R22, R26, R36, SRT-R2; Architektur „Freie Assets", „Engine: Szenen-Slots", „Stall-Szene", „Oberfläche", „Umsetzungswellen und Datei-Ownership" (Punkt „Vorgezogene Umsetzung"), „Entscheidungen"; Spec STA-012 (Muster `render-stable.mjs`, Tränken-Methode); Anhang STA-025-messwerte.md.
- Recherche der Planung (`<scratch>/research-*.md`), Quellen in den Tickets; Lizenz Poly Haven https://polyhaven.com/license, OpenGameArt „Hay" https://opengameart.org/content/hay-0.
- WebP-Kopf (VP8X-Leinwand je 24 Bit „Minus One") – https://developers.google.com/speed/webp/docs/riff_container; VP8-Rahmenkopf (14 Bit Breite/Höhe nach Startcode `9d 01 2a`) – RFC 6386 §9.1.
- three.js Freigabe – https://threejs.org/manual/en/how-to-dispose-of-objects.html; `TextureLoader.loadAsync`, `Material.needsUpdate` beim Wechsel von `map` – https://threejs.org/docs/; sharp 0.35.6 (npm, Stand 2026-12-06).


## Abweichungen der Umsetzung von STA-025a

- Das Register führt `download` und `sourceSha256` als Listen (eine Quelldatei je Eintrag, z. B.
  Farbe und Umgebungsverdeckung); der Prüfer verlangt je Download einen Hash.
- Der Ziegelsockel läuft an der ganzen Gassenwand, auch auf dem Stück der Waschbox.
- Pipeline-Eingabe ist `tools/asset-pipeline/sources.mjs` (Quellen, Rezepte, Kanten je Stufe);
  `build.mjs` macht daraus die Dateien und das Register `assets/manifest.json`. `fetch.mjs` liest
  ebenfalls `sources.mjs`, nicht das Register. Rezept-Schritte neben Helligkeit und Kontrast:
  `crop` (Ausschnitt der Quelle), `healVertical` (Randzeilen abschneiden und überblenden), `rotate`
  (Vierteldrehung nach den Farbschritten, der Mittelwert bleibt gleich) und `quality` (WebP-Qualität).
- Die Pipeline und der Prüfer tragen Lizenz-Liste (`CC0-1.0`, `CC-BY-4.0`) und Größen-Obergrenzen
  fest im Code (`scripts/assets/asset-register.mjs`); die Kopien im Register werden nur
  verglichen, ein Register kann sie nicht erweitern.
- Holzflächen mit Datei bleiben bis auf die Verkleidung unter 1,2 m und die Boxen-Platten
  (Tönung 1) getönt: Trennwand-Streben und -Sockel mit `COLORS.rail`, das Türblatt mit
  `0xf2d9b0`. Grund: Die dunkleren Streben heben das helle Brett optisch ab; STA-025b darf das mit
  dem Holz-Material ändern.
- Stroh-Wiederholung 3,4 je Meter wegen der UV der Einstreu (3,4 m breite Fläche, 1 m je
  Wiederholung wie vorgegeben; keine Abweichung im Maß). Die Seitenflächen der Einstreu-Platte
  zeigen nur 4 % der Texturhöhe (`SIDE_STRIP` in `bedding.js`), sonst wären sie gestreckt.
- Fliesen: Wiederholung 2,4 m je Ausschnitt. Der Ausschnitt ist um 90 Grad gedreht (`rotate: 90`,
  Kontrast 0,3): 5 Spalten × 16 Reihen liegende Fliesen, etwa 48 × 15 cm und damit etwas größer als
  echte (25 × 7,5 cm), damit sie sich in der Entfernung der Kamera als Fliesen lesen und nicht als
  Zaun oder Gitter (siehe Anhang, „Runde 3, Fliesen").
- `createStableTextures` nimmt eine vorbereitete Datei nur, wenn ihre Kante der Kante des Plans der
  Stufe entspricht (die Stufe kann sich während des Ladens ändern); alle nicht benutzten
  vorbereiteten Texturen werden dort freigegeben, und der Szenen-Slot gibt sie frei, wenn der Bau
  der Szene wirft.
- Tönung = Zielfarbe / Mittelwert der Textur (linear); Ersatztexturen tragen den Mittelwert aus
  `recipe.mean` (±1/255 geprüft).
- STA-025b (Dekor, gebackenes Licht, Fenster, Schilder, Halfter) ist nicht umgesetzt.

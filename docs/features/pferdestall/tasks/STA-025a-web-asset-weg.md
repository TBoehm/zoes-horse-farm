---
id: STA-025a
title: Asset-Weg für Texturen und Stil-Prüfpunkt – echte Material-Texturen im Stall
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-011, STA-012, STA-013, STA-014, STA-016]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Urteil des Product Owners zu den Bildern der Stall-Szene aus STA-012 (2026-12-06):
„Stallgasse und Ställen fehlt es noch massiv an Details." Befund an den Bildern und Ausstattung:
[STA-025b](STA-025b-web-stall-details.md).

Neue Entscheidung des Product Owners (2026-12-06): Freie Assets aus dem Internet (3D-Modelle,
Texturen) sind erlaubt; nicht alles muss selbst gebaut werden. Die Regeln dazu stehen in der
Architektur, Abschnitt „Freie Assets" (Lizenz CC0 bevorzugt, CC BY 4.0 nur mit Namensnennung,
sonst nichts; Register; Pipeline; Budgets; prozeduraler Ersatz). Dieses Ticket ist ihr erster
Nutzer und legt den Asset-Weg für Texturen an.

Teilung (Ticket-Review Runde 2, 2026-12-06): Das frühere STA-025 (XL) ist geteilt, damit jeder Teil
ein eigenes Review mit 0 blocker/major bekommt und der Stil-Prüfpunkt eine echte Grenze ist:
- STA-025a (dieses Ticket): Asset-Weg für Texturen (Register, Pipeline, Prüfung, Plan, Lader,
  Vorbereiten im Szenen-Slot, Stufenwechsel, PWA und Offline, Smoke), Prüf-Seite mit festen
  Kameras (`shot`) und Ausgangswerten, Texturen auf den Flächen der Szene aus STA-012, neue
  Obergrenzen für den Gesamtplan, Stil-Prüfpunkt.
- [STA-025b](STA-025b-web-stall-details.md): Ausstattung und Licht (Dekoration, gebackenes Licht,
  Raster, Fenster, Einstreu-Rand, Heu-Tönung). Welle 4 hängt von STA-025b ab.

Modelle (Entscheidung der Planung, Ticket-Review Runde 1, 2026-12-06): Der Product Owner hat
Modelle erlaubt, nicht verlangt. Die Planung hat 55 freie Modelle im Stall gerendert; ins Budget
und in den Stil passt nur eine Schaufel (226 Dreiecke) statt einer prozeduralen mit etwa 20
Dreiecken, klein an der Gassenwand und nur ab „Mittel". Dafür lohnt der Modell-Pfad (Lader-Chunk,
GLB-Prüfung, Umformung der Geometrie, Modell-Zweig in Register, Plan und Smoke) nicht. Er ist
deshalb in das Folge-Ticket [STA-026](STA-026-web-modell-pfad.md) verschoben (Entwurf). Der
Product Owner kann das beim Abnehmen der Bilder von STA-025b umstoßen; dann wird STA-026 vor
Welle 4 eingeplant.

Ist (Stand nach STA-012 bis STA-016):
- STA-012 hat die Szene gebaut: Gasse, 8 Boxen mit Front, Tür, Krippe, Tränke, Einstreu, Waschplatz,
  Licht ohne Echtzeit-Schatten, zwei Canvas-Texturen (Holz, Stroh), Budget-Tests. Gemessen (ohne
  Pferde, Stand `096735b`): statische Dreiecke 5 470 / 5 534 / 5 630 bei Obergrenzen 5 500 / 8 000
  / 9 000, Draw Calls 16 (mit laufenden Effekten 17) bei 20 / 24 / 30; kleinster Speicher-Abstand
  zum Reitplatz 0,618 MiB auf „Niedrig". Einzelwerte und Methoden: Mini-Spec.
- STA-013 setzt Pferde, Kamera, Abläufe und die Prüf-Seite `?testhooks&harness=stable`; STA-014
  die Treffer; STA-016 den Stall-Bildschirm, die Box-Schilder als DOM und den Testhaken
  `__zhfTest.stable()` mit fester Form (`test-hooks.js`).
- Heute lädt die App keine Bild- oder Modell-Dateien: `vite.config.js` lädt nur
  `js,css,html,svg,png,webmanifest` vor, `tests/smoke/helpers.js` verbietet `glb`, `gltf`, `webp`,
  `ktx2`; `scene-slot.js` baut Szenen synchron; GLTFLoader ist nicht im Bundle.
- Materialien heute (`props.js`): `stable-wood` ist schon Lambert mit Karte und Vertex-Farben
  (`vertexColors: true`), `stable-front-wood` und `stable-door` teilen ein Reveal-Material mit
  Holz-Karte, `stable-bedding` und `stable-hay` tragen die Canvas-Stroh-Textur, `stable-shell`
  (Boden, Wände, Decke, Balken, Waschplatz) ist Lambert mit Vertex-Farben ohne Karte.

Konzept: SRT-Regel 2 erlaubt seit 2026-12-06 freie Modelle und Texturen; Stall-Konzept Regel 4
(Ausstattung, gepflegter echter Reitstall), Regel 9 (Budget, Speicher), Regel 10 (Ersatz).

### Recherche (Kurzfassung)
Messwerte und Methoden stehen in der Mini-Spec; die vollständigen Berichte liegen im Scratch-Ordner
der Planung.
- Freie Texturen: Poly Haven deckt fast alle Flächen mit CC0-Texturen ab
  ([Lizenz](https://polyhaven.com/license)); für Stroh gibt es dort nichts Brauchbares, dafür
  „Hay" auf OpenGameArt (CC0). Schon 128 px Holz und Pflaster heben den Stall deutlich (Test-Bilder
  der Recherche); dunkle Foto-Texturen (altes Holz, Fischgrät-Pflaster, rohes Gummi) passen nicht
  zum hellen, warmen Kinder-Look. Normal-Karten wirken unter dem weichen Stall-Licht kaum.
- Holz (Ticket-Review Runde 2): Das zuerst gewählte `raw_plank_wall` ist Altholz aus Paletten (Poly
  Haven: „weathered, chipped, damaged, discolored, roughhewn"): kurze Bretter, Stoßfugen,
  grün-graue Schlieren, einzelne dunkle Bretter. In den Test-Bildern (`tex-set-high-box.png`,
  `tex-set-high.png`) beherrscht es jede Holzfläche und passt weder zu „gepflegter Reitstall" noch
  zu den glatten, halb-realistischen Pferden; auch eine Kontrast-Absenkung ließe das Flickwerk von
  Brett zu Brett stehen. Die Planung hat 11 Poly-Haven-Holztexturen verglichen (Mittel,
  Leuchtdichte, Streuung zwischen Brettern; Mini-Spec). Gewählt ist „Hinoki Planks": lange,
  gleichmäßige, waagerechte Bretter, Streuung zwischen Brettern ein Drittel von `raw_plank_wall`.
  Vorab freigegebene Alternative für den Stil-Prüfpunkt: „Oak Wood Planks".
- Asset-Weg: Texturen als WebP je Stufe, geladen mit dem `TextureLoader` aus three (kein eigener
  Chunk); KTX2 bräuchte zusätzliche Transcoder-Dateien von mehreren 100 KB. Vite-Importe mit `?url`
  betten Dateien unter 4 KiB als `data:`-URL ein, deshalb `public/media/`. Für STA-026 notiert: GLB
  nur mit Geometrie und Vertex-Farben, meshopt-komprimiert; GLTFLoader und MeshoptDecoder als
  eigener Chunk etwa 70 KB roh (etwa 20 KB gzip).
- Texturen kosten Speicher, Draw Calls (ein Material je Textur, kein Atlas: wiederholte Texturen in
  einem Atlas geben Nähte an den Kachelgrenzen) und, beim Zerschneiden von Flächen an
  Materialgrenzen, Dreiecke. Auf „Niedrig" waren nur 30 statische Dreiecke frei; deshalb setzt
  dieses Ticket die Obergrenzen des Gesamtplans (STA-025a + STA-025b) schon jetzt.

## Ziel
Freie CC0-Texturen kommen geprüft, verzeichnet und offline verfügbar in die App und liegen auf den
Flächen der bestehenden Stall-Szene: Holz, Stroh, Pflaster, Ziegelsockel, Putz, Fliesen und
Gummiboden. Fehlt eine Datei, sieht der Stall nur etwas einfacher aus. Vor der Ausstattung
(STA-025b) ist der Stil mit den echten Pferden geprüft, und Obergrenzen, Ausgangswerte und feste
Kameras stehen, an denen STA-025b gemessen wird. Der Stall läuft auf jeder Grafikstufe im Budget
des Tablets.

## Scope
- In:
  - Schritt 1 der Umsetzung, vor jeder Änderung an der Szene: Prüf-Seite `render-harness.js`
    (STA-013) additiv um den Parameter `shot=<name>` erweitern (feste Kamera aus der Liste unten,
    Beispiel-Bestand, Messwerte des letzten Bildes: Draw Calls, Dreiecke, Programme, Stand der
    Assets; je Kamera zusätzlich die Messbilder „Stall ohne Pferde", Abschnitt „Feste Kameras").
    Damit Ausgangsbilder (vier feste Kameras und `closeShot` von Box 2 × drei Stufen) und
    Ausgangswerte messen und als Zahlen in die Mini-Spec eintragen (Abschnitt „Ausgangswerte").
  - Asset-Weg für Texturen nach Architektur „Freie Assets":
    - Register `assets/manifest.json`, `assets/CREDITS.md`, `assets/README.md`.
    - Pipeline `tools/asset-pipeline/` (eigenes `package.json` und Lock-Datei; `fetch.mjs`,
      `build.mjs`) und die Dateien unter `public/media/stable/textures/` nur aus ihr; sie schreibt
      je Textur ein 3 × 3-Kachelbild nach `.cache/<id>/` für die Prüfung auf Nähte.
    - Reiner Helfer `scripts/assets/asset-register.mjs` (`validateRegister`) mit Tests in
      `tests/build/`; Datei-Test `tests/build/asset-files.test.js`.
    - Reiner Plan `src/adapters/view3d/stable/stable-asset-plan.js` (`stableAssetPlan(level)`):
      hält IDs und Kanten je Stufe als eigene Konstanten und importiert das Register nicht (es
      wird nicht ausgeliefert). `asset-files.test.js` prüft, dass Plan und Register genau
      übereinstimmen (Architektur „Freie Assets", „Register").
    - Lader `src/adapters/view3d/assets/asset-loader.js`: `assetUrl({ id, edge })` (rein, die
      einzige Stelle, an der aus ID und Kante die URL `media/stable/textures/<id>-<edge>.webp`
      entsteht), `loadAssets({ entries, load, timeoutMs })` (rein mit eingespritztem `load`,
      parallel, lehnt nie ab), `loadTexture(url)` (`TextureLoader`) und
      `loadStableTier(level)` → `Promise<{ level, textures, failed }>`, lehnt nie ab, Ersatz je
      Textur.
    - Schritt `prepare` in `src/adapters/view3d/scene-slot.js` und Anmeldung `PREPARE.stable`
      (`loadStableTier` mit der Stufe des Aufbaus); `SCENES.stable` übergibt
      `createStableScene(…, { assets: prepared, loadTier: loadStableTier })`. `assets = null` und
      `loadTier = null` bauen den vollständigen Stall dieses Tickets, jede Fläche mit ihrer
      Ersatz-Textur (keine Fläche und kein Mesh fehlt). Verhalten beim Stufenwechsel siehe
      Architektur „Freie Assets", „Lader und Lebenszyklus".
    - `vite.config.js`: `globPatterns` um `webp`; `eslint.config.js`: `tools/**` im Node-Block;
      `.gitignore`: `tools/asset-pipeline/.cache/`; `tests/smoke/helpers.js`: erlaubte Dateien aus
      dem Register (alles andere bleibt verboten, auch `glb`, `gltf`, `ktx2`); Kopf-Kommentar in
      `props.js` („Everything is made at run time") anpassen.
  - Testhaken (Ausnahme von der Regel aus STA-016, dass spätere Tickets `test-hooks.js` nicht
    ändern; in Architektur und STA-016 vermerkt): `__zhfTest.stable()` bekommt genau ein neues
    Feld `assets = { requested, loaded, failed, pending }`, gelesen aus `debugState().assets` der
    Stall-Szene (additiv in `stable-scene.js`). Alle übrigen Felder und ihre Form bleiben. So
    lesen auch die Smoke-Tests ohne Prüf-Seite (Betreten des Stalls über das Menü, zehn Wechsel,
    offline) den Stand der Assets. `main.js` bleibt unverändert.
  - Texturen auf den Flächen der Szene aus STA-012 (Form unverändert, Flächen nur an den
    Materialgrenzen geschnitten; Raster, gebackenes Licht, Fenster und Ausstattung kommen erst
    mit STA-025b):
    - `stable-wood` (Trennwände, Holzverkleidung der Rückwand, Leisten) und das Reveal-Material
      von `stable-front-wood`/`stable-door` mit der Holz-Textur; `stable-bedding` und
      `stable-hay` mit der Stroh-Textur.
    - neue Meshes `stable-paving` (Gassenboden; auf „Niedrig" auch der Waschplatz-Boden,
      anthrazit getönt), `stable-brick` (Sockel bis 1,2 m an Gassenwand, Innenseite der
      Eingangswand und Endwand der Boxenreihe), ab „Mittel" `stable-tiles` (Waschplatz-Wände bis
      1,6 m) und `stable-rubber` (Waschplatz-Boden); ab „Mittel" `stable-shell` mit der
      Putz-Textur. Auf „Niedrig" bleiben Putz und Waschplatz-Wände Vertex-Farbe wie heute.
    - Holz-Tönung in Vertex-Farben nach Ziel-Leuchtdichte (Mini-Spec, „Holz-Tönungen"): in diesem
      Ticket nur die Holzverkleidung der Rückwand unter 1,2 m auf das Ziel 0,45, damit die
      Tränken-Ecke so hell bleibt wie heute; alle übrigen Holzflächen Tönung 1.
  - Ersatz: Canvas-Holz und Canvas-Stroh aus STA-012 bleiben als Ersatz und ziehen ihren Zufall aus
    einem abgeleiteten Seed (die Zufallsfolge der Szene hängt nicht davon ab, ob Assets geladen
    sind). Das Canvas-Holz bekommt das Mittel der Datei-Textur `stable-wood` (Mini-Spec,
    „Canvas-Holz"), damit die Tönungen mit und ohne Assets gleich wirken; dazu eine kleine neutrale
    Ersatz-Textur für Pflaster, Ziegel, Putz, Fliesen und Gummi. Reitplatz unverändert.
  - Stufenwechsel im Stall mit Tausch der Texturen über `loadTier`, Anisotropie, Freigabe,
    Kontextverlust (Architektur „Freie Assets").
  - Regel 9 (Teil): neue Obergrenzen des Gesamtplans STA-025a + STA-025b für statische Dreiecke,
    Dreiecke gesamt und Draw Calls in `stable-budget.js` (Tabellen „Stufen, Materialien und
    Draw Calls" und „Budget"); Speicher-Abschätzung mit den Texturen der Stufe aus
    `stableAssetPlan(level)` (`quality.js`, `estimateStableMB`). STA-025b erhöht sie nicht weiter.
  - Stil-Prüfpunkt (nach dem Asset-Weg, vor STA-025b): Bilder der Kameras `aisle` und `boxes` und
    die Nahansicht (`closeShot`) von Box 2 (Fuchs), Box 3 (Schimmel) und Box 6 (Rappe) auf
    „Mittel" und „Hoch", mit dem Beispiel-Bestand. Ein frischer Opus-QA-Agent prüft sie (Kriterium
    „Stil-Prüfpunkt"). Fällt die Prüfung durch, passt die Umsetzung zuerst das Rezept an (Kontrast,
    Helligkeit). Reicht das beim Holz nicht, wechselt sie ohne neue Planung auf die vorab
    freigegebene Alternative „Oak Wood Planks" (Abschnitt „Freie Assets dieses Tickets"; gleiche
    Stufen und Kanten, Tönungen über die Ziel-Leuchtdichten neu gerechnet, Speicher unverändert).
    Erst wenn auch das durchfällt, hält die Umsetzung an und Opus ergänzt das Ticket.
  - Tests zuerst (TDD) für die reinen Module und Helfer; Erweiterung der Tests aus STA-012 bis
    STA-014 um die neuen Meshes (Gasse frei, Durchdringen, Budget, Freigabe).
  - Eigene Smoke-Datei `tests/smoke/stable-assets.spec.js` (Laden, Ersatz, Budget im echten
    Renderer über die Prüf-Seite mit `shot`; gegen `vite preview` wie alle Smoke-Tests);
    Erweiterung von `tests/smoke/pwa.spec.js` um den Offline-Fall.
  - Bilder für den PR: vier feste Kameras und `closeShot` von Box 2 × „Niedrig", „Mittel",
    „Hoch", dazu dieselben vom Stand vor diesem Ticket (Schritt 1) und die Gassen-Übersicht und den
    Waschplatz auf „Hoch" mit blockierten Medien (Ersatz).
  - Mini-Spec `docs/specs/pferdestall/STA-025-stall-details.md` (gemeinsam für STA-025a und
    STA-025b): Ausgangswerte, Stil-Prüfpunkt, gemessene Werte dieses Tickets; Outcome, Scope,
    Constraints, Files, Tasks und Verification nach dem Muster der übrigen Mini-Specs.
- Out:
  - Alles aus STA-025b: Ausstattung, Namensschild-Bretter, Halfter, Raster und gebackenes Licht,
    Lichtstimmung, Fensteröffnungen und Ausblick, Lampen-Umbau, Decke aus Holz, Hof, Einstreu-Rand,
    Heu-Tönung, dunkleres Holzband hinter Kopf und Hals, `stable-front-decor`, `stable-bales`,
    `stable-glow`, `stable-dust`.
  - Modelle und der ganze Modell-Pfad: GLTFLoader- und MeshoptDecoder-Chunk, `glbStats`,
    `toStableGeometry`, Modell-Zweig in Register, Plan, Datei-Test und Smoke, `glb` in
    `globPatterns` (STA-026, Entwurf).
  - Assets am Reitplatz; CC-BY-Assets und damit die Credits-Zeile in der App (nur nötig, sobald ein
    CC-BY-Asset aufgenommen wird); Normal-Karten; KTX2.
  - Werte von Krippe, Tränke, Platz des Pferdes, Front, Tür und Schild-Anker (nur STA-011, STA-013).
  - Messung ≥ 50 fps am Gerät und Sicht-QA des ganzen Stalls (STA-024).

## Design (SSoT)
Kein UI. Maßgeblich sind die Tabellen unten, die Architektur (Abschnitte „Stall-Szene" und „Freie
Assets") und die Bilder der festen Kameras. Koordinaten wie in `layout.js`: Meter, Boden y = 0,
Gasse entlang +X vom Eingang (x = 0) bis 28,8, Boxen bei z −3,5 … 0, Gasse z 0 … 4, Gassenwand bei
z = 4, Waschplatz x 28,8 … 32,8; Box b beginnt bei x0 = 3,6 · (b − 1).

### Freie Assets dieses Tickets
Alle CC0 1.0 (keine Namensnennung nötig; Eintrag in Register und `assets/CREDITS.md` trotzdem). Die
Lizenz ist auf der Quellseite geprüft (Poly Haven: „Our assets are all licensed as CC0",
polyhaven.com/license; Autor je Asset über `api.polyhaven.com/info/<id>`; OpenGameArt: Lizenzfeld
der Seite „CC0"). Download-Dateien: Poly Haven
`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<id>/<id>_diff_1k.jpg` (und
`_arm_1k.jpg` für die eingerechnete Verdeckung), OpenGameArt die Datei-Links der Seite
(`https://opengameart.org/sites/default/files/…`). Host-Prüfung im Register je Feld (Architektur
„Freie Assets", „Lizenzen"): `source` gegen die Seiten-Hosts (`polyhaven.com`, `opengameart.org`),
`download` gegen die Download-Hosts (`dl.polyhaven.org`; `opengameart.org` nur mit dem Pfad
`/sites/default/files/`).

Texturen (WebP je Stufe, Meter-UVs, `RepeatWrapping`; Tönung je Fläche über Vertex-Farben):

| ID | Asset, Quelle, Autor | Flächen | m je Wiederholung | Niedrig | Mittel | Hoch | Ersatz |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `stable-wood` | „Hinoki Planks", <https://polyhaven.com/a/hinoki_planks>, Charlotte Baglioni | alle Holzflächen: Box-Fronten, Türen, Trennwände, Holzverkleidung der Rückwand, Leisten; ab STA-025b auch Decke und Balken | 1,9 | 128 | 256 | 512 | Canvas-Holz aus STA-012, auf das Mittel dieser Datei abgedunkelt |
| `stable-straw` | „Hay" (`haytexture_loopable.png`), <https://opengameart.org/content/hay-0>, RedBirdTheCardinal | Einstreu, Heu in der Krippe; ab STA-025b Ballen im Hof | 1,0 | 128 | 256 | 512 | Canvas-Stroh aus STA-012 |
| `stable-paving` | „Rectangular Paving", <https://polyhaven.com/a/rectangular_paving>, Dimitrios Savva | Gassenboden; auf „Niedrig" auch der Waschplatz-Boden (anthrazit getönt); ab STA-025b Hof (grauer getönt) | 2,0 | 128 | 256 | 512 | neutrale Ersatz-Textur |
| `stable-brick` | „Large Red Bricks", <https://polyhaven.com/a/large_red_bricks>, Rob Tuytel | Sockel bis 1,2 m an Gassenwand, Eingangswand und Endwand der Boxenreihe | 2,0 | 128 | 256 | 512 | neutrale Ersatz-Textur |
| `stable-plaster` | „Painted Plaster Wall", <https://polyhaven.com/a/painted_plaster_wall>, Amal Kumar | Putz über dem Sockel, obere Wände (×1,15 wärmer) | 2,5 | – | 256 | 256 | neutrale Ersatz-Textur |
| `stable-tiles` | „Long White Tiles", <https://polyhaven.com/a/long_white_tiles>, Jenelle van Heerden, Sergej Majboroda | Waschplatz-Fliesen bis 1,6 m | 2,5 | – | 256 | 256 | neutrale Ersatz-Textur |
| `stable-rubber` | „Rubber Tiles", <https://polyhaven.com/a/rubber_tiles>, Amal Kumar | Waschplatz-Boden (×3 aufgehellt, mittelgrau) | 2,0 | – | 256 | 256 | neutrale Ersatz-Textur |

- „–" = auf dieser Stufe keine Textur, die Fläche ist Vertex-Farbe wie heute (Putz in
  `stable-shell`, Waschplatz-Wände in `stable-shell`).
- Pipeline je Textur: Grundfarbe, Verdeckung (`arm.r`) zur Hälfte eingerechnet, Helligkeit laut
  Tabelle, Kontrast laut Rezept, Verkleinern über eine 3 × 3-Kachel, WebP q80. Keine Normal-,
  Rauheits- oder Metall-Karten.
- Kontrast (Rezept-Schritt `contrast`): je Kanal in sRGB `m + k · (v − m)` um das Mittel `m` der
  Quelle; das Mittel bleibt. `stable-wood`: `k = 0,8` (dämpft die kleinen Astlöcher). Übrige
  Texturen `k = 1`, außer der Stil-Prüfpunkt verlangt mehr.
- Nähte: Die Pipeline schreibt je Textur ein 3 × 3-Kachelbild; der Opus-QA-Agent prüft es auf
  sichtbare Kanten, vor allem `stable-straw` (der Autor schreibt nur „should be loopable").
- Vorab freigegebene Alternative für `stable-wood` (nur über den Stil-Prüfpunkt, Scope): „Oak Wood
  Planks", <https://polyhaven.com/a/oak_wood_planks>, Dimitrios Savva, CC0 (Poly Haven, geprüft wie
  oben), 1,2 m je Kachel, `k = 1`; Quell-Dateien 1k `diff` 696 814 B, `arm` 959 397 B; WebP q80
  etwa 1 / 5 / 22 KB (128 / 256 / 512). Gleiche ID, Stufen und Kanten wie „Hinoki Planks"; Speicher
  und Draw Calls bleiben gleich, die Datei-Summe bleibt unter 0,30 MB. Die Tönungen ergeben sich
  aus den Ziel-Leuchtdichten (Mini-Spec), das Canvas-Holz aus dem Mittel der gewählten Datei.
- Verworfen (Ticket-Review Runde 2): „Raw Plank Wall" (`raw_plank_wall`, Dimitrios Savva, CC0):
  Altholz-Flickwerk (Kontext, „Recherche"). Dunkle Holztexturen (`plank_flooring_04`,
  `stained_pine`, `wooden_gate`, `wood_table`) liegen bei einer linearen Leuchtdichte unter 0,07 und
  passen nicht zum hellen Look; `japanese_cedar_planks` und `plank_flooring_02` sind stark
  orange-gelb gesättigt.
- Modelle: keine in diesem Ticket (Kontext, „Modelle"). Die geprüfte Schaufel „shovel01" aus „Low
  Poly Tools" (<https://opengameart.org/content/low-poly-tools>, Squareish Design, CC0 laut
  `Licence.txt` im Paket, 226 Dreiecke, als GLB 5,9 KB) steht als Kandidat in der Mini-Spec und in
  STA-026.

### Flächen dieses Tickets
Nur Schnitte an Materialgrenzen, keine neue Form: Der Gassenboden wandert aus `stable-shell` in
`stable-paving`; Gassenwand, Innenseite der Eingangswand und Endwand der Boxenreihe werden bei
1,2 m geteilt (unten `stable-brick`, oben `stable-shell`); ab „Mittel" werden die beiden
Waschplatz-Wände bei 1,6 m geteilt (unten `stable-tiles`) und der Waschplatz-Boden wandert in
`stable-rubber`. Die Messung der Dreiecke dieses Stands steht in der Mini-Spec; STA-025b ersetzt
diese Flächen durch das Raster.

### Stufen, Materialien und Draw Calls (Gesamtplan STA-025a + STA-025b)

| | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| Texturen aus Dateien | wood, straw, paving, brick je 128² | wie Niedrig je 256², dazu plaster, tiles, rubber je 256² | wood, straw, paving, brick je 512², plaster, tiles, rubber je 256² |

Draw Calls des Stalls ohne Pferde, mit laufenden Effekten (das ist die Größe
`STABLE_LIMITS[level].drawCalls`; Pferde, Sattelzeug, Decken und Schatten-Flecken aus
`stable-horses.js` zählen nicht mit, für sie gilt das Dreiecks-Budget gesamt). Alle Materialien
Lambert mit Vertex-Farben, außer wo genannt:

| Mesh (neu) | Material | Ticket | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- | --- | --- |
| `stable-paving` | Lambert + `stable-paving` | 025a | 1 | 1 | 1 |
| `stable-brick` | Lambert + `stable-brick` | 025a | 1 | 1 | 1 |
| `stable-tiles` | Lambert + `stable-tiles` | 025a | – | 1 | 1 |
| `stable-rubber` | Lambert + `stable-rubber` | 025a | – | 1 | 1 |
| `stable-front-decor` (8 Instanzen) | Material der Gitterstäbe (Reveal, Dithern) | 025b | 1 | 1 | 1 |
| `stable-bales` (Ballen im Hof) | Lambert + `stable-straw` | 025b | – | 1 | 1 |
| `stable-glow` | Basic, additiv, ohne Tiefe | 025b | – | 1 | 1 |
| `stable-dust` | Material der Effekt-Punkte | 025b | – | – | 1 |
| Ausblick, Katze, übriges Dekor | in `stable-metal`, `stable-lamps`, `stable-shell`, `stable-wood` | 025b | 0 | 0 | 0 |
| ohne Effekte: heute 16 → nach STA-025a | | | 18 | 20 | 20 |
| ohne Effekte → nach STA-025b | | | 19 | 23 | 24 |
| mit laufenden Effekten (heute 17) → nach STA-025a | | | 19 | 21 | 21 |
| mit laufenden Effekten → nach STA-025b | | | 20 | 24 | 25 |
| Obergrenze (bisher 20 / 24 / 30), ab STA-025a | | | **22** | **26** | **30** |
| Reserve nach STA-025b (spätere Stall-Teile) | | | 2 | 2 | 5 |

Shader-Programme (echte Liste; Ausgangswert = Messung in Schritt 1):
- `stable-paving`, `stable-brick`, `stable-tiles`, `stable-rubber`, ab „Mittel" `stable-shell` mit
  Putz-Karte und `stable-bales` (STA-025b): Lambert mit Karte und Vertex-Farben, einseitig. Das ist
  das Programm, das `stable-wood` heute schon nutzt (`props.js`: `map` und `vertexColors: true`):
  + 0.
- `stable-shell` auf „Niedrig" bleibt Lambert mit Vertex-Farben ohne Karte (wie `stable-metal`):
  + 0. Zwischen „Niedrig" und „Mittel" wechselt `stable-shell` ausdrücklich das Programm (auf
  „Niedrig" ohne Karte, ab „Mittel" mit Putz-Karte); beide Programme gibt es auf jeder Stufe
  ohnehin. Das ist der einzige Programm-Wechsel durch einen Stufenwechsel.
- STA-025b: `stable-front-decor` nutzt das Reveal-Material der Gitterstäbe; die Farbe der Halfter
  je Box kommt über ein Instanz-Attribut im Reveal-Patch (STA-025b, A14), kein neues Programm:
  + 0. Ausblick, Leuchtstreifen der Lampen: `stable-lamps` (Basic mit Vertex-Farben): + 0. Katze
  und übriges Dekor in bestehenden Materialien: + 0. `stable-dust`: Programm der Effekt-Punkte:
  + 0. `stable-glow` (Basic, additiv, nicht deckend): + 1 ab „Mittel".
- Summe: nach STA-025a auf jeder Stufe gleich dem Ausgangswert; nach STA-025b „Niedrig" gleich,
  „Mittel" und „Hoch" Ausgangswert + 1. Innerhalb einer Stufe mit und ohne Assets gleich (die
  Ersatz-Texturen sitzen in denselben Materialien, auch während des Nachladens beim
  Stufenwechsel).
- Begründung der höheren Draw-Call-Grenzen: Echte Material-Texturen brauchen je Textur ein Material
  (kein Atlas). Der Reitplatz hat auf denselben Stufen 60 / 100 / 150 Draw Calls; der Stall bleibt
  bei höchstens 37 % / 26 % / 20 % davon und weit unter dem Richtwert von etwa 100 für
  Mobilgeräte.

### Budget (Gesamtplan STA-025a + STA-025b)

| | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| Statische Dreiecke heute | 5 470 | 5 534 | 5 630 |
| Plan nach STA-025b (Mini-Spec, Prototyp) | ≈ 7 790 | ≈ 8 420 | ≈ 8 670 |
| Obergrenze statische Dreiecke, ab STA-025a | 5 500 → **8 000** | 8 000 → **9 500** | 9 000 → **9 500** |
| Reserve nach STA-025b | ≈ 210 | ≈ 1 080 | ≈ 830 |
| Obergrenze Dreiecke gesamt (Stall + 8 Pferde), ab STA-025a | 40 000 → **42 500** | 50 000 → **51 500** | 110 000 → **110 500** |
| Draw Calls des Stalls ohne Pferde, mit laufenden Effekten, ab STA-025a | 20 → **22** | 24 → **26** | **30** (bleibt) |
| Textur-Speicher der Stufe (RGBA, Mipmaps) | 4 × 128² = 0,33 MiB (heute 0,17) | 7 × 256² = 2,33 MiB (heute 0,67) | 4 × 512² + 3 × 256² = 6,33 MiB (heute 2,67) |
| kleinster Speicher-Abstand zum Reitplatz | 0,618 → ≈ 0,45 MiB | 15,7 → ≈ 14 MiB | 11,8 → ≈ 8,1 MiB |

Dateien (Obergrenzen nach Architektur „Freie Assets"; Planwerte aus der Recherche, WebP q80):

| | Plan | Obergrenze |
| --- | --- | --- |
| je Textur-Datei | größte: Stroh 512 ≈ 129 KB | 160 KiB |
| alle Stall-Dateien, alle Stufen | ≈ 0,29 MB (Holz 23, Stroh 168, Pflaster 12, Ziegel 74, Putz 1, Fliesen 8, Gummi 1 KB) | 512 KiB |
| alle Medien (`public/media/`) | ≈ 0,29 MB | 768 KiB |
| Precache gesamt (`dist/sw.js`) | heute 976 KiB + ≈ 0,29 MB Medien ≈ 1,23 MiB (kein Lader-Chunk: `TextureLoader` gehört zu three) | 2 MiB |

Begründung:
- Die Obergrenzen gehören zum Gesamtplan; dieses Ticket setzt sie, weil schon das Zerschneiden der
  Flächen an den Materialgrenzen auf „Niedrig" mehr als die 30 freien Dreiecke braucht und die
  neuen Meshes Draw Calls kosten. STA-025b füllt sie und erhöht sie nicht.
- Die Gesamt-Obergrenze steigt genau um die Anhebung der Stall-Obergrenze. So bleibt der Abstand
  zwischen Stall, ungünstigster Belegung mit 8 Pferden (34 016 / 41 344 / 100 626 Dreiecke) und
  Gesamt-Obergrenze gleich (484 / 656 / 374), den STA-013 (Schatten-Fleck) und STA-024 (echte
  Werte von Decke, Sattel, Zaum) brauchen.
- „Mittel" und „Hoch" bekommen 9 500, weil dort die Bäume im Ausblick und die Dekoration der
  Stufen B und C dazukommen und die Planwerte der Rasterung nur ein Prototyp sind. Ein späteres
  Modell (STA-026) muss in diese Grenzen passen; sie werden dafür nicht erhöht.
- Der Stall bleibt bei höchstens 71 % / 57 % / 44 % der Dreiecke des Reitplatzes (60 000 / 90 000
  / 250 000 am Tablet-Profil). Die Last im Stall entsteht durch Flächen (Fragmente); deshalb
  bleiben Lichtquellen und Normal-Karten tabu.
- Speicher: gleiche Zahl und Kanten der Texturen wie in der ersten Planung; der Wechsel des Holzes
  auf „Hinoki Planks" (oder die Alternative) ändert ihn nicht.

### Feste Kameras für die Bilder
Bild 1280 × 800, Pixel-Verhältnis 1, über die Prüf-Seite `?testhooks&harness=stable&level=…&shot=…`.
Beispiel-Bestand: Box 1 Brauner, 2 Fuchs, 3 Schimmel, 4 Palomino-Pony, 5 Schecken-Pony, 6 Rappe,
7 und 8 frei; Krippe und Tränke in Box 2, 3, 5 gefüllt; Tür von Box 4 offen.
- `aisle` Gassen-Übersicht: Auge (0,5; 1,7; 3,3), Ziel (11; 1,3; −0,3), Bildwinkel 78°.
- `boxes` Box-Nahansicht: Fronten von Box 4 und 5 ausgeblendet, Auge (x0 von Box 4 + 3,55; 1,45;
  3,7), Ziel (x0 von Box 4 + 3,55; 1,25; −2), Bildwinkel 80°.
- `wash` Waschplatz: Pferd auf dem Waschplatz, Wasser-Effekt, Auge (26,8; 1,8; 3,4), Ziel (31; 0,9;
  1,8), Bildwinkel 75°.
- `entrance` Eingang und Hof: Auge (6,0; 1,6; 2,2), Ziel (−3,0; 1,0; 2,4), Bildwinkel 70°.
- Dazu die Nahansicht von STA-013 (`closeShot`) für Box 2, 3 und 6, ebenfalls 1280 × 800.
- Messbilder „Stall ohne Pferde" je fester Kamera und Stufe (nur gemessen, nicht gezeigt):
  dieselbe Kamera, Fronten und Tür von Box 4 wie im Bild, leerer Bestand (`setRoster` mit 8 freien
  Boxen: keine Pferde, kein Sattelzeug, keine Decken, keine Schatten-Flecken); danach wieder der
  Beispiel-Bestand. Messbild A ohne Effekte (gelesen: `renderer.info.render.triangles`), Messbild B
  mit allen drei laufenden Effekten (`burst` für Staub, Halme und Wasser; gelesen:
  `renderer.info.render.calls`). Die Prüf-Seite meldet das Bild mit Bestand und beide Messbilder
  getrennt, dazu die Zahl der Shader-Programme und den Stand der Assets.

## Akzeptanzkriterien
### Freie Assets: Lizenz, Register, Dateien
- [x] Jede Datei unter `public/media/` hat genau einen Eintrag in `assets/manifest.json`, und jeder
  Eintrag hat seine Dateien. Die Assets sind genau die sieben Texturen aus „Freie Assets dieses
  Tickets"; es gibt kein Modell (Datei-Test `tests/build/asset-files.test.js`) (SRT-Regel 2). (Nachweis: `tests/build/asset-files.test.js` („contains exactly the seven stable textures and no model“, „has no validation errors“), Gate test)
- [x] Jeder Eintrag nennt Titel, Quelle, Download-URL, Autor, Lizenz `CC0-1.0` mit Link,
  Abrufdatum, sha256 der Quelle, Änderungen, Rezept, Ersatz, Stufen und je Datei Pfad, Bytes,
  sha256 und Kante (`validateRegister` am echten Register ohne Fehler) (SRT-Regel 2). (Nachweis: `tests/build/asset-files.test.js` („has no validation errors“), Pflichtfelder in `scripts/assets/asset-register.mjs` (`REQUIRED`), Gate test)
- [x] `assets/CREDITS.md` nennt jede ID und jede Quelle des Registers (Datei-Test) (SRT-Regel 2). (Nachweis: `tests/build/asset-files.test.js` („lists every id and source in CREDITS.md“))
- [x] `validateRegister` meldet als Fehler (je Fall ein Unit-Test): Datei ohne Eintrag, Eintrag ohne
  Datei, eine Lizenz außer `CC0-1.0` und `CC-BY-4.0` (z. B. NC, ND, unbekannt), ein fehlendes
  Pflichtfeld, eine Datei oder Summe über der Obergrenze, einen sha256 in falscher Form
  (SRT-Regel 2). (Nachweis: `tests/build/asset-register.test.js` (je Fehlerfall ein Test), Gate test)
- [x] Hosts: `validateRegister` prüft `source` nur gegen die Seiten-Hosts und `download` nur gegen
  die Download-Hosts der Architektur, genau und nur über `https`; Subdomains gelten nur, wenn sie
  selbst gelistet sind. Unit-Tests: `download` auf `dl.polyhaven.org` gilt, `source` auf
  `dl.polyhaven.org` ist ein Fehler, `download` auf `polyhaven.com.example.org`, auf
  `x.dl.polyhaven.org`, über `http` und auf `opengameart.org` außerhalb von
  `/sites/default/files/` sind Fehler (SRT-Regel 2). (Nachweis: `tests/build/asset-register.test.js`, Block „validateRegister hosts“)
- [x] Die eingecheckten Dateien stimmen mit dem Register überein (sha256, Bytes), und jede
  WebP-Datei hat die Kante ihres Namens (aus dem RIFF-Kopf) (Datei-Test) (SRT-Regel 2). (Nachweis: `tests/build/asset-files.test.js` („matches bytes and sha256 of every file“, „gives every WebP file the edge of its name and of the register“))
- [x] Plan und Register stimmen genau überein: Für jede Stufe nennt `stableAssetPlan(level)` genau
  die IDs, deren Eintrag diese Stufe in `tiers` hat, mit der Kante der Datei für diese Stufe, und
  für jeden Eintrag des Plans ist `public/` + `assetUrl({ id, edge })` eine Datei des Registers
  (Datei-Test, beide Richtungen). Kein Code unter `src/` liest `assets/manifest.json`
  (`grep -rn "manifest.json" src` leer) (Regel 9, SRT-Regel 2). (Nachweis: `tests/build/asset-files.test.js` („agrees with stableAssetPlan in both directions“, „registers exactly the files…“, „is not read by any code under src“); `grep -rn "manifest.json" src` leer)
- [x] Größen: jede Textur-Datei ≤ 160 KiB, alle Stall-Dateien zusammen ≤ 512 KiB, alle Medien
  ≤ 768 KiB (Datei-Test), der Precache nach `npm run build` ≤ 2 MiB (Regel 9). (Nachweis: `tests/build/asset-files.test.js` („keeps the size limits“); Smoke `pwa.spec.js` „the precache names every file of the asset register and stays under 2 MiB“ nach Gate build)
- [x] Die Pipeline läuft nur aus `tools/asset-pipeline/` mit eigener Lock-Datei; `npm ci` im
  Projekt installiert sie nicht; heruntergeladene Dateien werden nur gelesen. `assets/README.md`
  beschreibt den Ablauf (SRT-Regel 2). (Nachweis: `tests/build/asset-files.test.js` („keeps the pipeline apart: own lock file, sharp not in the project“); `tools/asset-pipeline/fetch.mjs` liest Downloads nur; Ablauf in `assets/README.md`)

### Freie Assets: Laden, Offline, Ersatz, Freigabe
- [x] Testhaken: `__zhfTest.stable()` liefert zusätzlich genau das Feld `assets = { requested,
  loaded, failed, pending }` aus `debugState().assets` der Stall-Szene; alle übrigen Felder aus
  STA-016 sind unverändert (Unit-Test in `test-hooks.test.js`: Schlüssel von `stable()` = die
  aus STA-016 plus `assets`) (Regel 10). (Nachweis: `src/adapters/platform/test-hooks.test.js`, Block „stable hook (STA-025a)“; da STA-016 noch fehlt, ist der Schlüssel-Satz heute genau `assets` (Architektur „Vorgezogene Umsetzung“))
- [x] Beim Betreten des Stalls über das Menü auf jeder Stufe meldet `__zhfTest.stable().assets`:
  `failed` leer, `pending` 0, `loaded` = `stableAssetPlan(level)`; keine Antwort hat einen Status
  ≥ 400; es werden nur Dateien aus dem Register geladen, alle anderen Bild-, Modell-, Schrift- und
  Klang-Dateien bleiben verboten (Smoke) (SRT-Regel 2). (Nachweis: Smoke `tests/smoke/stable-assets.spec.js` A1 je Stufe, Gate smoke; Betreten über `__zhfTest.useScene('stable')`, weil der Menü-Eintrag erst mit STA-016 kommt (Mini-Spec, Entscheidung „Vorgänger“))
- [x] Über zehn Wechsel zwischen Reitplatz und Stall wird jede Asset-Datei höchstens einmal
  geladen (Smoke) (Regel 9). (Nachweis: Smoke `tests/smoke/stable-assets.spec.js` A2, Gate smoke)
- [x] Offline: Nach dem ersten Laden mit aktivem Service Worker und danach ohne Netz öffnet der
  Stall auf jeder Stufe mit allen Assets (`__zhfTest.stable().assets.failed` leer); `dist/sw.js`
  nennt jede Datei des Registers (`pwa.spec.js`) (SRT-Regel 2, Konzept „offline"). (Nachweis: Smoke `tests/smoke/pwa.spec.js` („opens the stable with all of its texture files offline on low/medium/high“, „the precache names every file of the asset register…“), Gate smoke)
- [x] Ersatz im Browser (Smoke): Sind alle Medien blockiert
  (`page.route('**/media/stable/**', r => r.abort())`), öffnet der Stall auf jeder Stufe trotzdem:
  Der Wechsel endet, kein Schleier bleibt stehen, `__zhfTest.stable().assets.failed` nennt alle
  IDs des Plans, kein Text für das Kind. Erlaubte Konsolen-Zeilen: je fehlender ID genau ein
  `console.warn` („Stable asset "<id>" failed, using the built-in shape"), dazu je blockierter
  Anfrage-URL unter `media/stable/` höchstens eine Zeile des Browsers „Failed to load resource"
  (z. B. `net::ERR_FAILED`); sonst keine Konsolen-Zeile (die Prüfung in `tests/smoke/helpers.js`
  lässt genau diese Zeilen zu) (Regel 10). (Nachweis: Smoke `tests/smoke/stable-assets.spec.js` A3 je Stufe (erlaubte Zeilen über `KNOWN_BROWSER_WARNINGS` und `allowBlockedMedia` in `tests/smoke/helpers.js`), Gate smoke)
- [x] (→ STA-024, Koordinator-Entscheid 2026-12-06: dort als eigenes Kriterium geführt) Ersatz gleichwertig (Smoke, blockierte Medien gegen geladene Medien, je Stufe und feste
  Kamera): Dreiecke von Messbild A, Draw Calls von Messbild B („Stall ohne Pferde") und die Zahl
  der Shader-Programme sind gleich (Regel 10). (Offen: Der Smoke A3 vergleicht je Stufe nur die Zahl der Geometrien und der Shader-Programme; den Vergleich von Messbild A und B je fester Kamera gibt es nur als Messung im Scratch-Renderer (`render-sta025.mjs`, Anhang der Mini-Spec), nicht als Smoke. Die Kamera-Smokes mit `shot` legt laut Architektur „Vorgezogene Umsetzung“ STA-024 an)
- [x] Ersatz je Textur (Unit-Tests von `loadAssets` mit falschem `load`): eine fehlende, eine
  kaputte Datei und das Zeitlimit von 8 s ergeben je genau diese ID in `failed`, die übrigen in
  `textures`; `loadAssets` lehnt nie ab (Regel 10). (Nachweis: `src/adapters/view3d/assets/asset-loader.test.js` (fehlend, kaputt, gemeinsames Zeitlimit 8 s, nie ablehnend))
- [x] Ersatz in der Szene (Unit-Test von `createStableScene` mit `assets` mit einer ID in `failed`):
  Diese Fläche trägt ihre Ersatz-Textur; Materialien, Meshes und Dreiecke sind dieselben wie ohne
  `failed`, und die zufallsgesteuerten Teile (Heu, Halme, Mist, Canvas-Holz und -Stroh) sind
  dieselben (Regeln 4, 10). (Nachweis: `src/adapters/view3d/stable/stable-scene.test.js`, Block „texture files and stand-ins“ („reports loaded ids and failed ids…“, „keeps meshes, materials, triangles and the random parts the same…“))
- [x] Ohne Assets (Unit-Test): `createStableScene` mit `assets = null` und `loadTier = null` baut
  den vollständigen Stall dieses Tickets (alle Meshes der Tabelle „Stufen, Materialien und Draw
  Calls" mit Ticket 025a, dieselben Dreiecke wie mit Assets), jede Fläche mit ihrer Ersatz-Textur
  (Regel 10). (Nachweis: `src/adapters/view3d/stable/stable-scene.test.js` („builds the full stable without assets and without loadTier, with stand-ins on every surface“))
- [x] Freigabe: Nach dem Verlassen des Stalls liegen von ihm keine Geometrien, Materialien und
  Texturen mehr im Grafikspeicher, auch nicht von Assets und neuen Meshes; nach zehn Wechseln
  liegt nicht mehr im Grafikspeicher als nach dem ersten; im Stall mit allen Assets ist die Zahl
  der Texturen = Plan der Stufe plus die Punkt-Textur der Effekte (Ersatz-Texturen entstehen nur
  für fehlende IDs und werden freigegeben, sobald die Datei-Textur sie ersetzt) (Regel 9). (Nachweis: `stable-scene.test.js` („frees every texture on evictGpu…, and has the plan plus one“, „frees every texture on dispose…“), `scene-slot.test.js` („puts geometries and textures on the GPU and gives all of them back“), Smoke `stable-assets.spec.js` A2)
- [x] Stufenwechsel im Stall (Unit-Tests mit falschem `loadTier` und `gpu-tracker`): Ein Wechsel
  zwischen „Niedrig", „Mittel" und „Hoch" in jede Richtung zeigt sofort die Meshes der neuen
  Stufe; Texturen derselben ID behalten bis zur Antwort von `loadTier` die alte Kante, neue IDs
  zeigen bis dahin ihre Ersatz-Textur; nach der Antwort trägt jede Fläche die Textur des Plans der
  neuen Stufe, und Texturen und Geometrie der alten Stufe sind freigegeben („Hoch → Niedrig gibt
  die 512er frei") (Regel 9). (Nachweis: `stable-scene.test.js` („shows the new level at once, keeps the old texture of an id until the answer…“, „starts ids that were not in the old plan as stand-ins…“, „works in every direction…“))
- [x] Stufenwechsel mit Fehlern (Unit-Tests): Meldet `loadTier` eine ID in `failed`, lehnt es
  entgegen dem Vertrag ab oder fehlt es (`null`), trägt jede betroffene Fläche ihre Ersatz-Textur;
  `setQuality` wirft nicht, je betroffener ID genau ein `console.warn`. Kommt eine Antwort, nachdem
  schon ein weiterer Wechsel oder `dispose()` lief, werden ihre Texturen sofort freigegeben und
  nicht angezeigt. In allen Fällen bleibt keine Textur im `gpu-tracker` zurück (Regeln 9, 10). (Nachweis: `stable-scene.test.js` („shows stand-ins and warns once per id when loadTier reports a failure“, „does not throw when loadTier rejects…“, „frees the textures of a late answer…“))
- [x] Programme beim Stufenwechsel: Die Zahl der Shader-Programme ist während und nach dem
  Nachladen dieselbe; der einzige Programm-Wechsel ist der von `stable-shell` zwischen „Niedrig"
  (ohne Karte) und „Mittel"/„Hoch" (mit Putz-Karte); jedes neue Material hat den Programm-Schlüssel
  eines Materials, das es heute schon gibt (Unit-Test über die Material-Schlüssel) (Regel 9). (Nachweis: `props.test.js` („reuses a shader program of today for every new material“), `stable-scene.test.js` („keeps the same number of shader programs per level with and without files“))
- [x] Beim endgültigen Abbau gibt der Stall alle Texturen, Geometrien und Materialien frei, auch
  die der Assets und Ersatz-Texturen, löst die Verweise auf Bilder und setzt die Canvas-Flächen
  seiner Canvas-Texturen auf die Größe 0 (Regel 9). (Nachweis: `stable-scene.test.js` („frees every texture on dispose, also after a change of the level“, „gives back every texture on dispose and sets the canvas of a stand-in to size 0“); `dispose()` in `stable-scene.js` setzt `image = null`)
- [x] Nach einem Verlust der 3D-Darstellung im Stall ist er mit allen Texturen der Stufe wieder
  vollständig zu sehen; Geometrien, Texturen und Programme sind vorher und nachher gleich viele
  (Regel 10). (Nachweis: Smoke `stable-assets.spec.js` A4, `stable-scene.test.js` („survives the loss of the context with the states unchanged“), Gate smoke)
- [x] `src/adapters/view3d/stable/` enthält weiter keinen Lader, kein `fetch` und keine Datei-URL
  (`grep -rnE "Loader|fetch\(|media/|\.(png|jpe?g|webp|glb|gltf|woff2?)" src/adapters/view3d/stable`
  leer); geladen wird nur in `src/adapters/view3d/assets/` (Regel 4). (Nachweis: der genannte `grep` ist leer (geprüft am Stand dieses Commits))
- [x] Bestehende Tests: Die Tests aus STA-012 bis STA-014 sind grün. Angepasst werden nur die
  Erwartungen, die dieses Ticket mit Absicht ändert: die Werte von `STABLE_LIMITS`
  (`stable-budget.test.js`), die Dreiecke je Mesh von `stable-shell` (Boden, Sockel und
  Waschplatz in die neuen Meshes umgezogen), der Material-Test (neue Materialien, `stable-shell`
  ab „Mittel" mit Karte) und der Textur-Test (Canvas-Holz auf das Mittel der Datei abgedunkelt,
  Canvas aus dem abgeleiteten Seed). Kein Test wird abgeschwächt; der Vertrag aus `props.test.js`
  („jedes Dreieck liegt in einem Quader seines Materials") wird um die neuen Meshes erweitert.
  Die Liste der geänderten Erwartungen steht in der Mini-Spec (Regeln 4, 9). (Nachweis: Gate test (3246 Tests grün); Liste der geänderten Erwartungen im Anhang `STA-025-messwerte.md`, „Geänderte Test-Erwartungen“; Tests von STA-013/014 gibt es im Worktree noch nicht)
- [x] Derselbe Seed ergibt mit und ohne Assets dieselben zufallsgesteuerten Teile: Heu, Halme,
  Mist und die Canvas-Texturen Holz und Stroh (Unit-Test) (Regel 4). (Nachweis: `stable-scene.test.js` („draws the same random course whether files are there or not“), `props.test.js` („draws the canvas wood and straw the same with and without files…“))

### Flächen, Kamera und Treffer
- [x] Jede Fläche trägt die Textur der Tabelle „Freie Assets dieses Tickets" auf ihrer Stufe
  (Unit-Test über die Meshes und ihre `map`); auf „Niedrig" sind Putz und Waschplatz-Wände
  Vertex-Farbe ohne Karte (Regel 4). (Nachweis: `stable-scene.test.js` („shows each surface with the texture of its id on every level, and plaster only from medium up“), `layout.test.js` („puts the wash bay on paving on low, tiles and rubber from medium up“))
- [x] Die neuen Meshes ändern keine Form: Gasse, Boxen, Waschplatz und Eingang haben dieselben
  Begrenzungen wie vorher; die bestehenden Prüfungen der freien Gasse, des Durchdringens, der
  Sichtstrahlen und der Treffer aus STA-012 bis STA-014 schließen die neuen Meshes ein und sind
  grün (Regeln 6, 19, 22, 36). (Nachweis: `layout.test.js` („cuts the surfaces along the material borders and changes no outline“), `props.test.js` (Quader-Vertrag), `stable-scene.test.js` („the building is free in the aisle“, „view into a box“); Treffer-Tests aus STA-014 gibt es im Worktree noch nicht)
- [x] Die Tränken-Ecke bleibt hell: Die nach der Methode der Mini-Spec gemessene Leuchtdichte bei
  (x0 + 0,62; 0,6; −3,35) ist auf jeder Stufe mindestens 0,3, mit und ohne Assets (Regel 15). (Nachweis: Messung `render-sta025.mjs` (Anhang „Stil-Prüfpunkt“): mit Dateien 0,425 / 0,425 / 0,425, Medien gesperrt 0,404 / 0,412 / 0,412; dazu `props.test.js` („tints the cladding under 1.2 m to the target luminance 0.45…“))

### Stil-Prüfpunkt
- [x] Nach dem Asset-Weg liegen die Bilder des Stil-Prüfpunkts (Scope) in der Mini-Spec, und ein
  frischer Opus-QA-Agent hat sie freigegeben: Das Holz wirkt ruhig und gepflegt (keine einzelnen
  dunklen Bretter oder Astlöcher, die neben Rappe, Fuchs oder Schimmel stärker auffallen als das
  Pferd), Pflaster und Ziegel wirken hell und warm, die Pferde bleiben der Blickfang, keine
  sichtbaren Kachel-Nähte (auch in den 3 × 3-Kachelbildern der Pipeline). Befund, gewählte
  Rezept-Werte und gegebenenfalls der Wechsel auf die Alternative stehen in der Mini-Spec
  (Regel 4). (Nachweis: Anhang `STA-025-messwerte.md`, „Stil-Prüfpunkt“: frischer Opus-QA (Review Runde 3, Sicht-QA) freigegeben, `hinoki_planks` bleibt; Bilder und Kachelbilder im Scratch-Ordner)
- [x] Für jede der vier festen Kameras und die Nahansicht von Box 2 liegen dem PR je ein Bild auf
  „Niedrig", „Mittel" und „Hoch" bei, dazu dieselben Bilder vom Stand vor diesem Ticket (Schritt
  1) und die Gassen-Übersicht und der Waschplatz auf „Hoch" mit blockierten Medien (Regel 4). (Nachweis: `/tmp/claude-0/s/349728683545/scratchpad/sta/STA-025/before-*.png`, `after-a-*.png` (vier Kameras und `close-2` × drei Stufen), `after-a-aisle-high-blocked.png`, `after-a-wash-high-blocked.png`; bereit zum Anhängen an den PR)

### Stufen, Budget, Speicher
- [x] `STABLE_LIMITS` hat die neuen Werte: statische Dreiecke 8 000 / 9 500 / 9 500, Draw Calls des
  Stalls ohne Pferde mit laufenden Effekten 22 / 26 / 30, Dreiecke gesamt 42 500 / 51 500 /
  110 500. Die Node-Tests in `stable-budget.test.js` halten sie auf jeder Stufe ein, auch mit
  ausgeblendeter, halb ausgeblendeter Front und offener Tür, mit und ohne Assets (Regel 9). (Nachweis: `stable-budget.js`, `stable-budget.test.js` („holds the limits of the architecture per level“, Block „the real stable scene“ mit und ohne Assets, Front- und Tür-Fälle))
- [x] Stall und acht Pferde in jeder Belegung und mit jeder Box vor der Kamera bleiben unter
  42 500 / 51 500 / 110 500 Dreiecken (Regel 9). (Nachweis: `stable-budget.test.js` („eight horses with the stable stay within the limit on %s“, jede Box im Fokus, Pferd/Pony/gemischt))
- [x] (→ STA-024, Koordinator-Entscheid 2026-12-06: dort als eigenes Kriterium geführt) Im Browser (Smoke über die Prüf-Seite, vier feste Kameras, jede Stufe, mit und ohne
  blockierte Medien): Im Messbild A „Stall ohne Pferde" gilt `renderer.info.render.triangles` ≤
  `STABLE_LIMITS[level].staticTriangles`, im Messbild B `renderer.info.render.calls` ≤
  `STABLE_LIMITS[level].drawCalls`; im Bild mit dem Beispiel-Bestand gilt
  `renderer.info.render.triangles` ≤ `STABLE_LIMITS[level].triangles`. Die Zahl der
  Shader-Programme ist auf „Niedrig" höchstens der Ausgangswert aus Schritt 1, auf „Mittel" und
  „Hoch" höchstens Ausgangswert + 1 (Platz für `stable-glow` aus STA-025b); nach diesem Ticket
  gemessen gleich dem Ausgangswert. Alle Werte stehen in der Mini-Spec (Regel 9). (Offen: Es gibt keinen Smoke über die Prüf-Seite mit `shot` je fester Kamera; die Werte sind im Scratch-Renderer gemessen (Anhang „Gemessene Werte nach STA-025a“, alle unter den Grenzen, Programme gleich dem Ausgangswert) und der Smoke prüft nur die Programme je Stufe. Laut Architektur „Vorgezogene Umsetzung“ legt STA-024 `shot` und die Budget-Prüfung je Kamera an)
- [x] Die Speicher-Abschätzung des Stalls zählt die Texturen der Stufe aus `stableAssetPlan(level)`
  in ihrer Kante und bleibt auf jeder Stufe und für jedes Ergebnis der Anpassung an die
  Speicher-Grenze des Geräts höchstens so groß wie die des Reitplatzes; die echte Geometrie
  bleibt im angesetzten Anteil (Regel 9). (Nachweis: `stable-budget.test.js` (Blöcke „estimateStableMB“ und „the stable never needs more memory than the arena (rule 9)“, auch für jedes Ergebnis von `fitPresetToBudget`))

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 9, 10, 15
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regel 2 (am
  2026-12-06 um freie Modelle und Texturen ergänzt), Regel 3
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Engine: Szenen-Slots" (`prepare`), „Stall-Szene (`view3d/stable/`)" (Tabelle
  „Darstellungs-Stufen", Festlegungen zur Stall-Szene), „Freie Assets", „Oberfläche" (Testhaken),
  „Tests", „Entscheidungen", „Umsetzungswellen und Datei-Ownership";
  [../../../specs/springreiten-trainer/architecture.md](../../../specs/springreiten-trainer/architecture.md)
  „Stack" (Asset-Dateien nur nach Register)
- Mini-Specs: [../../../specs/pferdestall/STA-025-stall-details.md](../../../specs/pferdestall/STA-025-stall-details.md)
  (Messwerte, Holz-Vergleich, Ausgangswerte, Stil-Prüfpunkt),
  [../../../specs/pferdestall/STA-012-stall-szene.md](../../../specs/pferdestall/STA-012-stall-szene.md)
  (Punkt „Ab STA-025a und STA-025b")
- Vorgänger: STA-012 (Szene, Layout, Budget), STA-013 (Kamera, Bestand, Prüf-Seite), STA-014
  (Treffer), STA-016 (Stall-Bildschirm, Testhaken `stable()`), STA-004 (Szenen-Slots; `prepare`
  ergänzt dieses Ticket)
- Gleiche Welle, parallel: STA-017 (keine gemeinsamen Dateien)
- Nachfolger: [STA-025b](STA-025b-web-stall-details.md) (Ausstattung und Licht; hängt von diesem
  Ticket ab), [STA-026](STA-026-web-modell-pfad.md) (Modell-Pfad, Entwurf)

## Definition of Ready
- [x] Ziel klar, nutzersichtbares Ergebnis benannt
- [x] Fachlichkeit geplant; UI designt oder "kein UI"
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [x] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand (nach Ticket-Review Runde 2 neu
  bewertet: Der Stand der Assets kommt über das eine neue Feld `assets` in `__zhfTest.stable()`;
  diese Ausnahme von der Datei-Regel steht in der Architektur, in STA-016 und hier. Offen und als
  Schritt 1 geplant sind nur die Ausgangswerte nach STA-016.)
- [x] Akzeptanzkriterien einzeln prüfbar (nach Runde 2 neu bewertet: „ohne Assets" heißt
  vollständiger Stall mit Ersatz-Texturen; geänderte Test-Erwartungen benannt; erlaubte
  Konsolen-Zeilen ausdrücklich; Seed-Kriterium auf die zufallsgesteuerten Teile begrenzt)
- [x] Abhängigkeiten benannt, passend zu depends_on
- [x] Aufwand geschätzt (L: Asset-Weg für Texturen mit Ersatz, Flächen, Obergrenzen, Stil-Prüfpunkt)

## Definition of Done
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (zwei Kriterien (Ersatz gleichwertig je fester Kamera, Browser-Budget je fester Kamera) brauchen `shot` und sind nach STA-024 verschoben)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: `gates.sh … full` grün (lint, format, test 3246, build, smoke 137); 4 Review-Runden frischer Opus-Reviewer (Code, Standards, Sicht), danach 0 blocker/major)
- [x] Konzept/Doku nachgezogen (Nachweis: Architektur „Freie Assets“ und „Vorgezogene Umsetzung“, Mini-Spec `STA-025-stall-details.md` mit „Abweichungen der Umsetzung“, Anhang `STA-025-messwerte.md`, Spec STA-012, `assets/README.md`)
- [ ] PR/MR gemerged

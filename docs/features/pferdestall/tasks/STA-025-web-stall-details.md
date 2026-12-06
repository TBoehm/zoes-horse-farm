---
id: STA-025
title: Stall-Details – Stallgasse und Boxen wirken wie ein echter Stall
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-011, STA-012, STA-013, STA-014, STA-016]
effort: XL
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Urteil des Product Owners zu den Bildern der Stall-Szene aus STA-012 (2026-12-06):
„Stallgasse und Ställen fehlt es noch massiv an Details." Ausgangsbilder (Stufe „Hoch", mit
Beispiel-Pferden, Scratch-Ordner der Planung; die beiden Gassen-Bilder sind 1280 × 800 bei
Pixel-Verhältnis 2, das Box-Bild 1280 × 650 bei Pixel-Verhältnis 2). Für den Vergleich im PR
entstehen die Ausgangsbilder in Schritt 1 neu mit der Prüf-Seite (siehe Scope), alle bei
1280 × 800 und Pixel-Verhältnis 1:
- `01-stall-gasse.png` (Gassen-Übersicht vom Eingang Richtung Waschplatz),
- `01b-stall-waschplatz.png` (Waschplatz aus der Gasse),
- `02-pony-und-pferde-im-stall.png` (Blick in zwei Boxen mit ausgeblendeter Front).

Befund an den Bildern:
- Die Gassenwand gegenüber den Boxen ist eine große, leere, cremefarbene Fläche (etwa ein Drittel
  der Gassen-Übersicht ohne jede Information). Die Fenster sind weiße Rechtecke ohne Rahmen, Sprosse,
  Fensterbank und ohne Blick nach draußen; sie wirken wie Tafeln.
- Licht flach: fast nur Umgebungslicht, keine Lichtflecken, keine Verläufe, keine dunkleren Kanten
  und Ecken; Wände, Boden und Decke liegen im selben blassen Beige.
- Boden einfarbig ohne Muster, Rinne oder Abnutzung; Decke eine graubraune Fläche mit Balken; Lampen
  helle Kästen ohne Schein.
- Boxen kahl: kein Namensschild (das DOM-Schild aus STA-016 hätte nichts, worauf es sitzt), kein
  Halfter, nichts hängt oder steht irgendwo. Die Rückwand hinter den Pferden ist hell wie ein
  Schimmel oder Palomino, helle Pferde verschwimmen davor. Die Einstreu wirkt wie eine Matratze mit
  harter Kante; Heu hat fast die Farbe der Einstreu.
- Waschplatz: drei leere Wände, eine graublaue Bodenfläche, ein Ring, ein grauer Stab als Schlauch.

Neue Entscheidung des Product Owners (2026-12-06): Freie Assets aus dem Internet (3D-Modelle,
Texturen) sind erlaubt; nicht alles muss selbst gebaut werden. Die Regeln dazu stehen in der
Architektur, Abschnitt „Freie Assets" (Lizenz CC0 bevorzugt, CC BY 4.0 nur mit Namensnennung,
sonst nichts; Register; Pipeline; Budgets; prozeduraler Ersatz). Dieses Ticket ist ihr erster
Nutzer und legt den Asset-Weg für Texturen an.

Modelle (Entscheidung der Planung, Ticket-Review Runde 1, 2026-12-06): Der Product Owner hat
Modelle erlaubt, nicht verlangt. Die Planung hat 55 freie Modelle im Stall gerendert; ins Budget
und in den Stil passt nur eine Schaufel (226 Dreiecke) statt einer prozeduralen mit etwa 20
Dreiecken, klein an der Gassenwand und nur ab „Mittel". Dafür lohnt der Modell-Pfad (Lader-Chunk,
GLB-Prüfung, Umformung der Geometrie, Modell-Zweig in Register, Plan und Smoke) nicht. Er ist
deshalb in das Folge-Ticket [STA-026](STA-026-web-modell-pfad.md) verschoben (Entwurf), das
bereit wird, sobald ein konkretes Modell sichtbar mehr bringt. Dieses Ticket baut alles
prozedural außer den Texturen. Der Product Owner kann das beim Abnehmen der Bilder umstoßen; dann
wird STA-026 vor Welle 4 eingeplant.

Ist (Stand nach STA-012 bis STA-016):
- STA-012 hat die Szene gebaut: Gasse, 8 Boxen mit Front, Tür, Krippe, Tränke, Einstreu, Waschplatz,
  Licht ohne Echtzeit-Schatten, zwei Canvas-Texturen (Holz, Stroh), Budget-Tests. Gemessen (ohne
  Pferde, Stand `096735b`): statische Dreiecke 5 470 / 5 534 / 5 630 bei Obergrenzen 5 500 / 8 000
  / 9 000, Draw Calls 16 (mit laufenden Effekten 17) bei 20 / 24 / 30; kleinster Speicher-Abstand
  zum Reitplatz 0,618 MiB auf „Niedrig". Einzelwerte und Methoden: Mini-Spec.
- STA-013 setzt Pferde, Kamera (Gasse, Nahansicht, Folge-Kamera der Abläufe), Abläufe und die
  Prüf-Seite `?testhooks&harness=stable`; STA-014 die Treffer (Volumen an Knochen und Box, keine
  Strahlen gegen Szenen-Meshes); STA-016 die Box-Schilder als DOM am Schild-Anker der Box.
- Heute lädt die App keine Bild- oder Modell-Dateien: `vite.config.js` lädt nur
  `js,css,html,svg,png,webmanifest` vor, `tests/smoke/helpers.js` verbietet `glb`, `gltf`, `webp`,
  `ktx2`; `scene-slot.js` baut Szenen synchron; GLTFLoader ist nicht im Bundle.
- Erst mit STA-016 ist der Stall für das Kind sichtbar (PR „Stall"). Dieses Ticket kommt danach,
  damit Kamera, Treffer und Schilder feststehen und gegen sie geprüft werden kann, und vor Welle 4
  (STA-018 bis STA-021 hängen von STA-025 ab), damit deren Bilder die Ausstattung zeigen.

Konzept: Regel 4 ist um die Ausstattung ergänzt: Gasse, Boxen und Waschplatz wie ein gepflegter
echter Reitstall; die Ausstattung ist Dekoration, reagiert nicht auf Antippen, ist an belegten und
freien Boxen gleich, deutet keine Funktionen an, die es im Spiel nicht gibt (Weide, Tierarzt,
Hufschmied), und zeigt in und an den Boxen nichts, was wie Futter, Wasser, eine Decke, Sattelzeug
oder Pflegezeug aussieht. SRT-Regel 2 erlaubt seit 2026-12-06 freie Modelle und Texturen.

### Recherche (Kurzfassung)
Sieben Recherchen (echter Stall, Kinder-Wirkung, three.js-Praxis, Randbedingungen des Codes, freie
Modelle, freie Texturen, Asset-Pipeline). Messwerte und Methoden, die die Umsetzung braucht, stehen
in der Mini-Spec; die vollständigen Berichte liegen im Scratch-Ordner der Planung.
- Echter Stall: Sockel aus Ziegel oder Putz etwa 1,2 m hoch, darüber Holz oder heller Putz
  ([pferde1.com Stallbau](https://pferde1.com/ratgeber/stallbau)); Boxfront Holz 1,2–1,3 m, Stäbe
  Ø 22 mm, Rahmen verzinkt oder schwarz
  ([Fischer Stalltechnik](https://www.fischer-stalltechnik.com/pferdeboxen-1/),
  [Rombs Ratgeber](https://rombs-gmbh.de/ratgeber/anleitungen-diy/pferdebox-selber-bauen-holz-masse-konstruktion/));
  Feuchtraumleuchten 200–300 lx, Boxenfenster etwa 1,2 × 1,2 m mit Gitter (Rombs); Lichtfirst als
  helles Band in der Decke ([Schlüter Stall](https://www.schlueter-stall.de/stallklima/stallbeleuchtung/));
  Pflaster bzw. Gummipflaster in Gasse und Waschplatz ([WARCO](https://www.warco.at/gummipflasterstein-pferde-vg-anthrazit-3845));
  Halfter und Strick am Haken neben der Box
  ([Horseandharmonie](https://www.horseandharmonie-shop.de/blogs/ratgeber/pferd-fuehren-und-anbinden));
  Namensschild an der Box, oft mit Hufeisen
  ([Regenbogenspuren](https://regenbogenspuren.de/products/boxenschild-pferd-holzoptik-mit-foto));
  Feuerlöscher gut sichtbar
  ([AK Pferd Brandschutz](https://www.ak-pferd.de/5-wichtige-tipps-zum-brandschutz-auf-pferdebetrieben/));
  Waschplatz mit Anbinderingen, Schlauch, Eimer, Schweißmesser
  ([Agrar-Fachversand Waschplatz](https://www.agrar-fachversand.com/pferd/waschplatz/)); Rauchschwalben
  nisten auf Balken im Stall ([Vogelwarte](https://www.vogelwarte.ch/de/ratgeber/hilfe-fuer-die-rauchschwalbe/)).
- Kinder-Wirkung: Gemütlichkeit entsteht aus warmem Licht, vertrauten Materialien und Fenstern nach
  draußen ([Kitfox, Designing for Coziness](https://medium.com/kitfox-games/designing-for-coziness-d33d2519a59e));
  warmes Licht mit kühleren Schatten gibt Tiefe ohne Echtzeit-Schatten
  ([RealismToday](https://realismtoday.com/painting-shadows-warmer-cooler/)); 70/30-Regel: Details an
  wenigen Stellen bündeln, ruhige Flächen dazwischen
  ([80.lv](https://80.lv/articles/environment-design-modularity-color-composition/)); Kinder mögen
  helle, mäßig gesättigte, eher warme Farben
  ([Frontiers in Psychology 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10771309/)); Hintergrund
  ruhiger als das, womit gespielt wird
  ([Game Developer, visual guidance](https://gamedeveloper.com/design/6-elements-of-visual-guidance)).
- three.js: statische Teile je Material zusammenfassen, Wiederholungen je Box als InstancedMesh;
  Licht in Vertex-Farben backen statt Punktlichter
  ([Forum, point lights](https://discourse.threejs.org/t/point-lights-and-performance-revisited/49316));
  wenige große Draw Calls statt vieler kleiner
  ([Arm Mali](https://developer.arm.com/community/arm-community-blogs/b/mobile-graphics-and-gaming-blog/posts/mali-performance-5-an-application-s-performance-responsibilities));
  Richtwerte für Mobilgeräte um 100 Draw Calls und 100 000 Vertices
  ([PlayCanvas](https://developer.playcanvas.com/user-manual/optimization/guidelines/));
  Texturen, Geometrien und Materialien gibt three.js nicht selbst frei
  ([three.js manual](https://threejs.org/manual/en/how-to-dispose-of-objects.html)).
- Freie Texturen: Poly Haven deckt fast alle Flächen mit CC0-Texturen ab
  ([Lizenz](https://polyhaven.com/license)); für Stroh gibt es dort nichts Brauchbares, dafür
  „Hay" auf OpenGameArt (CC0). Schon 128 px Holz und Pflaster heben den Stall deutlich (Test-Bilder
  der Recherche); dunkle Foto-Texturen (altes Holz, Fischgrät-Pflaster, rohes Gummi) passen nicht
  zum hellen, warmen Kinder-Look. Normal-Karten wirken unter dem weichen Stall-Licht kaum. Die
  Test-Bilder zeigen nur einen Kapsel-Platzhalter, nicht die echten Pferde; `raw_plank_wall`
  beschreibt Poly Haven als „weathered, chipped, damaged, discolored", und dieselbe Holz-Textur
  auf allen Holzflächen kann unruhig wirken. Deshalb bekommt das Holz eine Kontrast-Absenkung im
  Rezept, und ein früher Stil-Prüfpunkt mit den echten Pferden steht vor der Ausstattung (Scope).
- Freie Modelle: Geprüft wurden Poly Haven, Kenney, Quaternius, OpenGameArt und Poly Pizza (55
  Kandidaten, alle im Stall gerendert). Poly-Haven-Modelle kosten 2 700–14 300 Dreiecke und 0,4–3,7
  MB je Teil (Foto-PBR, teils mit Schrift), Kenney wirkt wie Spielzeug, Quaternius facettiert und
  mittelalterlich, Poly-Pizza-Stücke sind CC BY 3.0 und hier nicht erlaubt. Eine CC0-Schubkarre,
  eine schlafende Katze oder eine Stall-Leuchte im Budget gibt es nicht. Am besten passen die
  glatten Werkzeuge von Squareish Design (CC0), davon im Stall nur die Schaufel. Automatisches
  Vereinfachen hilft kaum (Poly-Haven-Eimer 5 116 → bestenfalls 370 Dreiecke; Squareish-Eimer
  312 → 312): Modelle passen nur, wenn sie schon an der Quelle wenige Dreiecke haben. Ergebnis:
  kein Modell in diesem Ticket (Kontext, „Modelle"; Modell-Pfad in STA-026).
- Asset-Weg: Texturen als WebP je Stufe, geladen mit dem `TextureLoader` aus three (kein eigener
  Chunk); KTX2 bräuchte zusätzliche Transcoder-Dateien von mehreren 100 KB. Vite-Importe mit `?url`
  betten Dateien unter 4 KiB als `data:`-URL ein, deshalb `public/media/`. Für STA-026 notiert: GLB
  nur mit Geometrie und Vertex-Farben, meshopt-komprimiert (Decoder 7,7 KB gzip im JS); GLTFLoader
  und MeshoptDecoder als eigener Chunk etwa 70 KB roh (etwa 20 KB gzip); Draco bräuchte
  Decoder-Dateien von 60–530 KB.
- Randbedingungen (gemessen am Code): Auf „Niedrig" waren nur 30 statische Dreiecke frei. Die
  Gasse muss frei bleiben (x 0,05–28,75, y 0,02–2,6, z 0,15–3,85). Im Inneren der Box darf nichts
  auf dem Boden stehen und nichts im Bereich des Kopfes (Krippe, Tränke). Die Front darf im
  Gitterband 1,2–2,2 m nichts verdecken außer einem Brett im freien Fenster x0+0,40 … x0+0,70,
  y 1,90–2,12 (der Kopf beginnt im Bild bei x0+0,71). Alles an der Front muss mit ihr ausblenden.

## Ziel
Wer den Stall öffnet, erkennt einen gepflegten, lebendigen, echten Reitstall: warmes Licht,
Ziegelsockel, echtes Holz, Pflaster, Fenster mit Blick nach draußen, an jeder Box ein Namensschild
und ein Halfter, ein ausgestatteter Waschplatz. Die Pferde bleiben der Blickfang; nichts verdeckt
sie, ihre Stellen, Krippe oder Tränke. Freie CC0-Texturen kommen geprüft, verzeichnet und offline
verfügbar in die App; fehlt eine, sieht der Stall nur etwas einfacher aus. Der Stall
läuft auf jeder Grafikstufe im Budget des Tablets.

## Scope
- In:
  - Asset-Weg für Texturen nach Architektur „Freie Assets" (erster Teil der Umsetzung, vor der
    Ausstattung):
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
      `loadTier = null` = heutiger prozeduraler Stall. Verhalten beim Stufenwechsel siehe
      Architektur „Freie Assets", „Lader und Lebenszyklus".
    - `vite.config.js`: `globPatterns` um `webp`; `eslint.config.js`: `tools/**` im Node-Block;
      `.gitignore`: `tools/asset-pipeline/.cache/`; `tests/smoke/helpers.js`: erlaubte Dateien aus
      dem Register (alles andere bleibt verboten, auch `glb`, `gltf`, `ktx2`); Kopf-Kommentar in
      `props.js` („Everything is made at run time") anpassen.
  - Stil-Prüfpunkt (nach dem Asset-Weg, vor der Ausstattung): Bilder der Kameras `aisle` und
    `boxes` und die Nahansicht (`closeShot`) von Box 2 (Fuchs), Box 3 (Schimmel) und Box 6 (Rappe)
    auf „Mittel" und „Hoch", mit dem Beispiel-Bestand und den Texturen auf der Geometrie aus
    STA-012. Ein frischer Opus-QA-Agent prüft sie gegen den Stil (siehe Kriterium
    „Stil-Prüfpunkt"). Fällt die Prüfung durch, passt die Umsetzung zuerst das Rezept an
    (Kontrast, Tönung). Reicht das nicht, hält sie an; Opus ergänzt das Ticket um eine geprüfte,
    ruhigere zweite Holz-Textur für `stable-front-wood` und `stable-door` (eigene Materialien,
    also kein zusätzlicher Draw Call; Speicher auf „Niedrig" neu rechnen), bevor die Ausstattung
    beginnt.
  - Regel 4 (Teil, neu ergänzt): Ausstattung von Gasse, Boxen und Waschplatz nach der Liste unten
    (Abschnitt „Design"), Dekoration ohne Wirkung auf Antippen, an belegten und freien Boxen gleich.
  - Regel 4 (Teil): ein leeres 3D-Brett je Box am Schild-Anker, auf dem das DOM-Schild aus STA-016
    sitzt. Das Brett trägt keine Schrift; Name und Bedingungstext bleiben DOM.
  - Regel 9 (Teil): neue Obergrenzen für statische Dreiecke, Dreiecke gesamt und Draw Calls,
    Speicher-Abschätzung mit den Texturen der Stufe, Stufen-Unterschiede bei Texturen und
    Dekoration.
  - Licht: Lichtstimmung warm/kühl und gebackenes Licht in Vertex-Farben; weiter ohne
    Echtzeit-Schatten, Punktlichter, Nebel, Normal-Karten und Umgebungs-Karte.
  - Einstreu: weicher Rand und Aufschüttung an den Wänden in allen drei Zuständen (Zustände und
    Übergänge unverändert), Stroh-Textur aus Datei; Heu grüner als Stroh.
  - Wiederverwendbare Bausteine (je Baustein eine Funktion, Maße wie in der Liste, ohne Zustand, mit
    Test der Maße): Halfter mit Strick, Namensschild-Brett, Eimer, Heuballen, Strohballen,
    Schubkarre. Spätere Tickets können sie nutzen (zum Beispiel das Halfter am geführten Pferd).
  - Module (Vorschlag, Code englisch):
    - `src/adapters/view3d/stable/decor-plan.js` (rein): Lage, Maße, Stufe und Material jedes
      Dekor-Teils, nur aus `layout.js` abgeleitet; dazu die Regeln für freie Räume als prüfbare
      Funktionen.
    - `src/adapters/view3d/stable/decor.js`: Bausteine und Meshes der Dekoration.
    - `src/adapters/view3d/stable/baked-light.js` (rein): Licht- und Dunkel-Faktor je Punkt und
      Normale (Lichtflecken, Kanten, Ecken), Rasterung großer Flächen (`gridCells`).
    - `props.js`: Rasterung und gebackenes Licht für `shell`/`wood`/`metal`, Decke von `shell` nach
      `wood`, Umbau der Lampen, echte Fensteröffnungen in der Gassenwand, Ausblick-Geometrie, neue
      Meshes `stable-paving`, `stable-brick`, `stable-tiles`, `stable-rubber`, Heu-Farbe. Neue Teile
      ja, Umbenennungen nein; der Vertrag aus `props.test.js` („jedes Dreieck liegt in einem Quader
      seines Materials") wird um die neuen Teile erweitert, nicht abgeschwächt.
    - `bedding.js`: Rand der Einstreu in `beddingLook`/`createBeddingSet` für alle drei Zustände,
      Stroh-Textur aus Datei; die Tests zu Leuchtdichte, Höhe und Mist bleiben grün.
    - `layout.js`: nur additiv bzw. Werte von Wänden und Fenstern (Öffnungen, Höhe der
      Holzverkleidung der Rückwand); Krippe, Tränke, Platz des Pferdes, Front, Tür und Schild-Anker
      bleiben unverändert.
    - `stable-scene.js`: nur additive Zeilen (Assets und `loadTier` annehmen, Meshes anhängen,
      Stufe anwenden, Texturen beim Stufenwechsel tauschen, Anisotropie, Freigabe).
      `stable-budget.js` und `quality.js`: neue Obergrenzen, Texturen aus `stableAssetPlan(level)`.
    - `textures.js` bzw. `props.js`: die Canvas-Texturen Holz und Stroh bleiben als Ersatz; das
      Canvas-Holz bekommt dabei das Mittel der Datei-Textur `stable-wood` (Mini-Spec, „Messwerte
      der Planung", Canvas-Holz), damit die Tönungen mit und ohne Assets gleich wirken; dazu eine
      kleine neutrale Ersatz-Textur für die übrigen Flächen. Reitplatz unverändert.
  - Prüf-Seite: `render-harness.js` (STA-013) bekommt additiv den Parameter `shot=<name>` (feste
    Kamera aus der Liste unten, Beispiel-Bestand, Messwerte des letzten Bildes: Draw Calls,
    Dreiecke, Programme, Stand der Assets) und misst je Kamera zusätzlich ein Messbild „Stall ohne
    Pferde" (Abschnitt „Feste Kameras"). `test-hooks.js` und `main.js` bleiben unverändert.
  - Tests zuerst (TDD) für die reinen Module und Helfer; Erweiterung der Tests aus STA-012 bis
    STA-014 um die neuen Teile (Gasse frei, Verdecken, Durchdringen, Budget, Freigabe).
  - Eigene Smoke-Datei `tests/smoke/stable-details.spec.js` über die Prüf-Seite mit `shot`
    (gegen `vite preview` wie alle Smoke-Tests); Erweiterung von `tests/smoke/pwa.spec.js` um den
    Offline-Fall.
  - Schritt 1 der Umsetzung, vor jeder Änderung an der Szene: Prüf-Seite um `shot` erweitern,
    Ausgangsbilder (vier feste Kameras × drei Stufen) und Ausgangswerte messen und als Zahlen in
    die Mini-Spec eintragen (Abschnitt „Ausgangswerte").
  - Bilder für den PR: vier feste Kameras × „Niedrig", „Mittel", „Hoch", dazu dieselben vom Stand
    vor diesem Ticket und die Gassen-Übersicht und den Waschplatz auf „Hoch" mit blockierten
    Medien (Ersatz).
  - Mini-Spec `docs/specs/pferdestall/STA-025-stall-details.md`: Outcome, Scope, Constraints,
    Files, Tasks und Verification nach dem Muster der übrigen Mini-Specs.
- Out:
  - Alles, was später Tickets bedienbar machen oder aus dem Spielstand zeigen: Heu, Wasser, Hafer,
    Karotte, Apfel, Futtereimer und -tonnen (STA-018; DOM); Putzwerkzeuge und Putzbox (STA-019;
    DOM); Mistgabel, Ausmisten, Einstreuen (STA-020; DOM); Decke am Pferd, Deckenhalter mit Decke
    (STA-013/STA-020); Sattel und Zaum (STA-021); Halfter am geführten Pferd.
  - Schleifen und Rosetten je Pferd aus Erfolgen: braucht eine Fachregel (eigenes späteres Ticket).
  - Schrift in 3D: Namen, Box-Nummern, Bedingungstexte (Entscheidung „Box-Schilder als DOM", STA-016).
  - Sattelkammer oder Futterkammer mit Einblick, Koppel oder Weide im Ausblick (Nicht-Ziel „kein
    Weide-/Koppelbereich"), Tierarzt- oder Hufschmied-Hinweise, Spinnweben, Fliegen, fliegende
    Schwalben, Reaktion der Katze auf Antippen, Klänge (STA-006).
  - Modelle und der ganze Modell-Pfad: GLTFLoader- und MeshoptDecoder-Chunk, `glbStats`,
    `toStableGeometry`, Modell-Zweig in Register, Plan, Datei-Test und Smoke, `glb` in
    `globPatterns`, die Schaufel `tool-shovel` (STA-026, Entwurf).
  - Assets am Reitplatz; CC-BY-Assets und damit die Credits-Zeile in der App (nur nötig, sobald ein
    CC-BY-Asset aufgenommen wird); Normal-Karten; KTX2.
  - Dichtere Gitterstäbe (verdeckten Pferd und Pony; Abdeckung ≤ 25 % aus STA-012 bleibt).
  - Werte von Krippe, Tränke, Platz des Pferdes, Front, Tür und Schild-Anker (nur STA-011, STA-013).
  - Messung ≥ 50 fps am Gerät und Sicht-QA des ganzen Stalls (STA-024).

## Design (SSoT)
Kein UI. Maßgeblich sind die Listen und Tabellen unten, die Architektur (Abschnitte „Stall-Szene"
und „Freie Assets") und die Bilder der festen Kameras. Koordinaten wie in `layout.js`: Meter, Boden
y = 0, Gasse entlang +X vom Eingang (x = 0) bis 28,8, Boxen bei z −3,5 … 0, Gasse z 0 … 4,
Gassenwand bei z = 4, Waschplatz x 28,8 … 32,8; Box b beginnt bei x0 = 3,6 · (b − 1). Eigener Look:
allgemeine Stall-Praxis und eigene Palette (warmes Holz, Ziegelsockel, warmer Putz, verzinktes
Metall, Akzentfarben nur in kleinen Flächen); kein bestimmtes Spiel als Vorbild.

### Freie Assets dieses Tickets
Alle CC0 1.0 (keine Namensnennung nötig; Eintrag in Register und `assets/CREDITS.md` trotzdem). Die
Lizenz ist auf der Quellseite geprüft (Poly Haven: „Our assets are all licensed as CC0",
polyhaven.com/license; OpenGameArt: Lizenzfeld der Seite „CC0"). Download-Dateien: Poly Haven
`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<id>/<id>_diff_1k.jpg` (und
`_arm_1k.jpg` für die eingerechnete Verdeckung), OpenGameArt die Datei-Links der Seite
(`https://opengameart.org/sites/default/files/…`). Host-Prüfung im Register je Feld (Architektur
„Freie Assets", „Lizenzen"): `source` gegen die Seiten-Hosts (`polyhaven.com`, `opengameart.org`),
`download` gegen die Download-Hosts (`dl.polyhaven.org`; `opengameart.org` nur mit dem Pfad
`/sites/default/files/`).

Texturen (WebP je Stufe, Meter-UVs, `RepeatWrapping`; Tönung je Fläche über Vertex-Farben):

| ID | Asset, Quelle, Autor | Flächen | m je Wiederholung | Niedrig | Mittel | Hoch | Ersatz |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `stable-wood` | „Raw Plank Wall", <https://polyhaven.com/a/raw_plank_wall>, Dimitrios Savva | Box-Fronten, Türen, Trennwände, Holzverkleidung der Rückwand, Decke (×1,9 heller), Balken (×0,75, wärmer), Leisten | 2,4 | 128 | 256 | 512 | Canvas-Holz aus STA-012, auf das Mittel dieser Datei abgedunkelt |
| `stable-straw` | „Hay" (`haytexture_loopable.png`), <https://opengameart.org/content/hay-0>, RedBirdTheCardinal | Einstreu, Heu in der Krippe (grüner getönt, Richtung `#b7c06a`), Ballen im Hof | 1,0 | 128 | 256 | 512 | Canvas-Stroh aus STA-012 |
| `stable-paving` | „Rectangular Paving", <https://polyhaven.com/a/rectangular_paving>, Dimitrios Savva | Gassenboden, Hof (grauer getönt), auf „Niedrig" auch der Waschplatz-Boden (anthrazit getönt) | 2,0 | 128 | 256 | 512 | neutrale Ersatz-Textur |
| `stable-brick` | „Large Red Bricks", <https://polyhaven.com/a/large_red_bricks>, Rob Tuytel | Sockel bis 1,2 m an Gassenwand, Eingangswand und Endwand der Boxenreihe | 2,0 | 128 | 256 | 512 | neutrale Ersatz-Textur |
| `stable-plaster` | „Painted Plaster Wall", <https://polyhaven.com/a/painted_plaster_wall>, Amal Kumar | Putz über dem Sockel, obere Wände (×1,15 wärmer) | 2,5 | – | 256 | 256 | neutrale Ersatz-Textur |
| `stable-tiles` | „Long White Tiles", <https://polyhaven.com/a/long_white_tiles>, Jenelle van Heerden, Sergej Majboroda | Waschplatz-Fliesen bis 1,6 m | 2,5 | – | 256 | 256 | neutrale Ersatz-Textur |
| `stable-rubber` | „Rubber Tiles", <https://polyhaven.com/a/rubber_tiles>, Amal Kumar | Waschplatz-Boden (×3 aufgehellt, mittelgrau) | 2,0 | – | 256 | 256 | neutrale Ersatz-Textur |

- „–" = auf dieser Stufe keine Textur, die Fläche ist Vertex-Farbe wie heute (Putz und Fliesen in
  `stable-shell`).
- Pipeline je Textur: Grundfarbe, Verdeckung (`arm.r`) zur Hälfte eingerechnet, Helligkeit laut
  Tabelle, Kontrast laut Rezept, Verkleinern über eine 3 × 3-Kachel, WebP q80. Keine Normal-,
  Rauheits- oder Metall-Karten.
- Kontrast (Rezept-Schritt `contrast`): je Kanal in sRGB `m + k · (v − m)` um das Mittel `m` der
  Quelle. `stable-wood`: `k = 0,6`, damit dunkle Bretter und Astlöcher nicht herausstechen; das
  Mittel bleibt (Rechnung der Rückwand in der Mini-Spec). Übrige Texturen `k = 1`, außer der
  Stil-Prüfpunkt verlangt mehr.
- Nähte: Die Pipeline schreibt je Textur ein 3 × 3-Kachelbild; der Opus-QA-Agent prüft es auf
  sichtbare Kanten, vor allem `stable-straw` (der Autor schreibt nur „should be loopable").

Modelle: keine in diesem Ticket (Kontext, „Modelle"). Die geprüfte Schaufel „shovel01" aus „Low
Poly Tools" (<https://opengameart.org/content/low-poly-tools>, Squareish Design, CC0 laut
`Licence.txt` im Paket, 226 Dreiecke, als GLB 5,9 KB) steht als Kandidat in der Mini-Spec und in
STA-026.

- Bewusst prozedural (Prüfung in der Recherche, kein passendes freies Modell oder kein Gewinn, der
  den Modell-Pfad trägt): Schaufel (siehe oben), Eimer (der
  Squareish-Eimer ist ein achteckiger Kegel mit 312 Dreiecken, den die Vereinfachung nicht
  verkleinert; prozedural mit 12 Seiten etwa 40 Dreiecke und blau), Halfter, Namensschild-Brett,
  Ballen (OpenGameArt-Ballen: Form gut, Textur zu dunkel; prozedural mit `stable-straw`),
  Schubkarre (keine CC0-Schubkarre gefunden), Feuerlöscher (Poly Haven: 9 913 Dreiecke und
  koreanische Schrift), Lampen (Poly-Haven-Wandleuchte: 4 446 Dreiecke je Stück; als Vorbild
  genutzt), Hufeisen, Besen, Hakenleiste, Blumenkübel (mit `flower-geometry.js` vom Reitplatz),
  Katze (keine schlafende CC0-Katze), Schwalbennest.
- Verworfen: alle Kenney-Teile (Spielzeug-Proportionen), Quaternius (facettiert, mittelalterlich),
  Poly-Pizza-Teile von „Poly by Google" (CC BY 3.0, nicht erlaubt ohne Einzelfreigabe), OpenGameArt
  „Lowpoly survival item pack" (CC0 auf der Seite, „please give credit" im Readme: unklar).

### Grundregeln für jedes Dekor-Teil
- Gasse frei: nichts in x 0,05–28,75, y 0,02–2,6, z 0,15–3,85; Teile an der Gassenwand höchstens
  0,15 m tief, zwischen den Fenstern (x0+2,6 … x0+4,8), nicht im Bereich der Kameras vor der Box
  (x0+1,15 … x0+2,35), dort nur flach (≤ 0,05 m). Erlaubt sind nur flache Bodenflecken unter
  y 0,02 (Rinne, Lichtschein, Halme); über der Gasse nur Teile oberhalb von 2,6 m.
- Box: nichts auf dem Boden, nichts im Kopf-Bereich (x0 … x0+1,3, z −3,5 … −1,6, y 0,5–2,2), Wand-Teile
  innen bündig (≤ 3 cm) oder über 2,4 m; die Tränken-Ecke und die Füllstandsanzeige bleiben frei.
- Front: Dekor nur auf der linken Frontplatte (x0 … x0+1,15) bzw. als Teil des Türblatts; Tiefe bis
  z ≤ 0,15; im Gitterband 1,2–2,2 m nur das Namensschild-Brett; nichts auf der Gassenseite der
  rechten Frontplatte (dort liegt die offene Tür) und nichts auf der Laufschiene; alles blendet mit
  der Front aus (Dithern, Null-Matrix) und steht nach dem Einblenden wieder.
- Waschplatz: außerhalb des Pferdes (x 29,1 … 32,5, z 1,5 … 2,5 frei) und außerhalb des
  Wasserstrahls (x 29,5–32,3, z 2,3–3,8, y 0,8–1,6); Halter, Düse und Ring an der Stirnwand bleiben.
- Hof vor dem Eingang: frei bleiben der Weg des Einzugs (x −2,5 … 0, z 1,4–2,6, y < 3) und die
  Eingangsöffnung selbst (x −0,1 … 0,1, z 0,5–3,5, y < 3). Außerhalb davon darf im Hof etwas
  stehen (B1, Blumenkübel); `decor-plan.js` prüft das als Funktion.
- Je Box gleich relativ zu x0 (auch an Box 1 mit Putz-Kopfwand und Box 8 mit Putz-Endwand), an
  belegten und freien Boxen gleich, ändert sich nicht beim Einzug. Abwechslung nur fest nach
  Box-Nummer oder Lücken-Nummer bzw. aus einem abgeleiteten Seed (die Zufallsfolge der bestehenden
  Teile bleibt unverändert, auch wenn Assets fehlen).
- Nichts, was wie etwas Bedienbares aussieht: kein Heu, Wasser, Futter, keine Decke, kein Sattel,
  kein Zaum, keine Putzwerkzeuge und keine Mistgabel in oder an einer Box. Keine Schrift, Ziffern
  oder Logos, auch nicht in Texturen.
- Werkzeug und Ballen außerhalb der Boxen (Entscheidung der Planung, Ticket-Review Runde 1): Besen
  und Schaufel an der Werkzeugleiste der Gassenwand (A16) und die Stroh- und Heuballen im Hof (B1)
  bleiben. Gründe: Ein echter Stall hat sie, und sie machen ihn lebendig. Füttern (STA-018) und
  Ausmisten (STA-020) laufen nur über die DOM-Auswahl in der Nahansicht einer Box, nie über Teile
  der Szene; ein Tipp auf Werkzeug oder Ballen bewirkt nichts Eigenes (Kriterium „Ein Tipp auf ein
  Dekor-Teil"). Konzept-Regel 4 verbietet solche Dinge nur in und an den Boxen, und sie deuten
  keine Funktion an, die es im Spiel nicht gibt. Damit sie nicht wie ein Angebot wirken: keine
  Mistgabel, keine Putzbox, kein Futtereimer; Besen und Schaufel ohne Akzentfarbe (Stiele Holz,
  Blatt grau, Borsten Naturton); die Ballen liegen außen im Hof. In keiner Nahansicht einer Box
  ist eines dieser Teile im Bild (Kriterium unter „Gleich für alle Boxen"). Das ist der Maßstab der
  Sicht-QA.

### Ausstattung (priorisiert)
Prio A gilt auf allen Stufen, B ab „Mittel", C nur auf „Hoch". Dreiecke sind Planwerte (Prototyp
der Zählung in der Mini-Spec).

| # | Teil | Ort und Maße | Prio | Dreiecke |
| --- | --- | --- | --- | --- |
| A1 | Licht-Raster: große Flächen (Gassenboden, Gassenwand, Decke, obere Rückwände, Waschplatz-Boden) in Zellen (1,2 m; auf „Niedrig" Putz, Holz und Decke 2,4 m), damit gebackenes Licht Verläufe zeigt | ganze Szene | A | + 416 / + 638 netto |
| A2 | Gebackenes Licht in Vertex-Farben: warmer Lichtfleck auf dem Boden unter jeder Gassenlampe und vor jedem Gassenfenster; dunklerer Streifen (etwa 0,3 m) an Kanten Boden/Wand und Wand/Decke und in Ecken; Wände unten etwas dunkler als oben; Decke zwischen den Balken etwas dunkler; Innenraum der Boxen etwas heller als die Gasse; Tränken-Ecke nicht dunkler als heute | ganze Szene | A | 0 |
| A3 | Lichtstimmung: Himmelslicht warm, Bodenseite wärmer grau-braun, Hauptlicht warm aus Richtung der Gassenfenster, Aufhelllicht kühler vom Eingang, Umgebungslicht etwas schwächer, damit A2 sichtbar wird | Lichter | A | 0 |
| A4 | Gassenboden: Pflaster (`stable-paving`), flache Ablaufrinne mit Gitter entlang der Fronten (z 0,2–0,32, y ≤ 0,01) | Gasse | A | 2 |
| A5 | Sockel: Ziegel bis 1,2 m (`stable-brick`) an Gassenwand, Eingangswand und Endwand der Boxenreihe; Abschlussleiste aus Holz bei 1,2 m (≤ 3 cm tief); darüber warmer Putz (ab „Mittel" `stable-plaster`) mit Verlauf | Wände | A | 74 |
| A6 | Decke aus Holzbrettern (`stable-wood`, heller getönt), Balken dunkler; Lichtband (Lichtfirst) über der Gassenmitte (z 1,7–2,3), hell, unbeleuchtet | Decke | A | 2 |
| A7 | Gassenlampen (5, bisherige Lage): Feuchtraumleuchte mit dunklem Gehäuse und warm leuchtendem Streifen | über 3 m | A | 0 (Umbau) |
| A8 | Gassenfenster (9, bisherige Lage x0+1,2 … x0+2,6, y 1,5–2,6): echte Öffnung mit Laibung, dunkler Holzrahmen etwa 6 cm, Sprossenkreuz, Fensterbank (y 1,45–1,5; innen höchstens 0,05 m vor der Wand, die Laibung liegt in der Wand); dahinter in 0,3–1 m Abstand der Ausblick | Gassenwand | A | 306 |
| A9 | Ausblick (Geometrie mit Vertex-Farben im unbeleuchteten Material von `stable-lamps`): Himmelsverlauf und Hügelband auf jeder Stufe, Bäume und Hecke ab „Mittel" (B); hell und mäßig gesättigt, weniger gesättigt als die Pferde und die Akzentfarben; keine Koppel, kein Weidetor, keine Pferde draußen | hinter allen Fenstern und dem Eingang | A (Bäume B) | 76 (+ 120 ab „Mittel") |
| A10 | Eingang: Hofpflaster (`stable-paving`, grauer getönt) bis etwa 4 m vor dem Eingang, Ausblick dahinter; Hufeisen (Öffnung nach oben) innen über dem Eingang (y 3,1–3,35) | Eingang | A | 40 |
| A11 | Rückwand jeder Box: Holzverkleidung bis 2,2 m statt 1,2 m (bündig); im Band 1,2–2,2 m hinter Kopf und Hals ein dunklerer Holzton, darunter wie heute hell; Boxenfenster hinter der Kruppe (x0+2,0 … x0+3,0, y 2,3–3,0) als Öffnung mit Rahmen und 3 Stäben, bündig, Ausblick dahinter | Rückwand | A | 160 |
| A12 | Boxenlampe je Box: Feuchtraumleuchte an der Rückwand (Mitte x0+1,75, y 2,9–3,05, ≤ 0,1 m tief) | Rückwand | A | 96 |
| A13 | Namensschild-Brett je Box: 0,24 × 0,16 m, 2 cm dick, Mitte am Schild-Anker (x0+0,575, y 2,0), Vorderseite z < 0,10 (hinter dem Anker); dunkles Holz mit hellem Rand, kleines Hufeisen-Ornament oben (y 2,08–2,12); keine Schrift, keine Ziffern; Baustein | Front links | A | 224 |
| A14 | Halfter mit Strick am Haken je Box: Haken an der linken Frontplatte (x0+0,85, y 1,10), Halfter-Schlaufe etwa 0,25 × 0,30 m bis y 0,8, Strick bis y 0,55, Tiefe z 0,06–0,14; Farbe fest nach Box-Nummer aus 8 Akzentfarben; Baustein | Front links (Holz) | A | 288 |
| A15 | Türriegel am Türblatt (Teil der Tür, fährt mit; y 1,1, z ≤ 0,15) | Tür | A | 64 |
| A16 | Gassenwand zwischen den Fenstern (Lücken 0–7, je 1–2 Teile, ≤ 0,15 m tief): Lücke 0 Feuerlöscher (rot, Ø 0,12 m, 0,5 m hoch, y 0,9–1,4) und Stalltafel (0,9 × 0,6 m, bunte Zettel und Magnete ohne Schrift); Lücke 2 und 5 Hakenleiste mit 3 Halftern und Stricken; Lücke 4 Werkzeugleiste mit Besen und Schaufel (prozedural, Stiele hängend, ohne Akzentfarbe); Lücke 3 und 6 Hufeisen; Lücke 7 Feuerlöscher | Gassenwand | A | 344 |
| A17 | Einstreu mit Rand: an den Wänden leicht aufgeschüttet, weiche, etwas dunklere Kante statt harter Platte; passend zu sauber, ausgemistet, schmutzig | Box-Boden | A | 128 |
| A18 | Heu grüner als Stroh (Tönung der Stroh-Textur Richtung `#b7c06a`) | Krippe | A | 0 |
| A19 | Waschplatz: Fliesen bis 1,6 m an Seitenwand, Stirnwand und Gassenwand des Waschplatzes (ab „Mittel" `stable-tiles`, sonst helle, leicht blaue Vertex-Farbe); Boden ab „Mittel" `stable-rubber`, sonst `stable-paving` anthrazit, dunkler „nasser" Bereich um den Abfluss (gebackenes Licht), Abfluss mit Gitter-Muster; je ein Anbindering an Seitenwand (z = 0) und Gassenwand (z = 4) bei x ≈ 32,4, y 1,7; Wandregal in der Ecke Stirnwand/Seitenwand (x 32,55 … 32,8, z 0,3–1,1, y 1,3) mit 3 bunten Flaschen ohne Etikett und Schwamm; Schweißmesser am Haken; blauer Eimer (Baustein) in der Ecke (x 32,4 … 32,7, z 0,2–0,5); Schlauch grün in seinem bisherigen Quader | Waschplatz | A | 186 |
| A20 | Fronten und Trennwände: dunklere Rahmenkanten, Sockel- bzw. Trittleiste unten als Tönung in Vertex-Farben | Fronten | A | 0 |
| B1 | Hof: Stapel aus 4 Stroh- und 2 Heuballen (je 0,9 × 0,45 × 0,35 m, `stable-straw`) bei x −1,0 … −2,0, z 2,7–3,4; Schubkarre bei x −1,2 … −2,4, z 0,6–1,2; 2 Blumenkübel neben dem Eingang (außen, z < 0,5 bzw. z > 3,5); alles außerhalb der freien Hof-Bereiche (Grundregeln); Lage so, dass die Folge-Kamera des Einzugs sie zu Beginn sieht (siehe Kriterien) | Hof | B | 170 |
| B2 | Lichtschein: flacher, additiver Fleck auf dem Gassenboden unter jeder Gassenlampe und vor dem Eingang (y ≤ 0,015, schreibt keine Tiefe) und ein heller Ring an jeder Lampe über 3 m; keine schrägen Lichtbahnen im Raum der Gasse | Gasse | B | 60 |
| C1 | Staubteilchen (40–60 Punkte), langsam treibend im Licht des Eingangs, nur über 2,6 m (y 2,7–3,5) | Gasse vorn, oben | C | 17 |
| C2 | Schlafende Stallkatze auf dem Strohballen-Stapel, ruhiges Atmen | Hof | C | 70 |
| C3 | Schwalbennest mit Kotbrett unter einem Balken nahe dem Eingang an der Gassenwand (y ≥ 3,0) | Decke | C | 42 |
| C4 | Einzelne Strohhalme flach auf dem Gassenboden vor jeder Tür (y < 0,02) | Gasse | C | 24 |

### Stufen und Materialien

| | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| Ausstattung | A | A + B | A + B + C |
| Texturen aus Dateien | wood, straw, paving, brick je 128² | wie Niedrig je 256², dazu plaster, tiles, rubber je 256² | wood, straw, paving, brick je 512², plaster, tiles, rubber je 256² |
| Lichtschein, Bäume im Ausblick | – | ja | ja |
| Staubteilchen, Katze, Nest, Halme in der Gasse | – | – | ja |

Draw Calls des Stalls ohne Pferde, mit laufenden Effekten (das ist die Größe
`STABLE_LIMITS[level].drawCalls`; Pferde, Sattelzeug, Decken und Schatten-Flecken aus
`stable-horses.js` zählen nicht mit, für sie gilt das Dreiecks-Budget gesamt). Alle Materialien
Lambert mit Vertex-Farben, außer wo genannt:

| Mesh (neu) | Material | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- | --- |
| `stable-paving` | Lambert + `stable-paving` | 1 | 1 | 1 |
| `stable-brick` | Lambert + `stable-brick` | 1 | 1 | 1 |
| `stable-front-decor` (8 Instanzen) | Material der Gitterstäbe (Dithern) | 1 | 1 | 1 |
| `stable-tiles` | Lambert + `stable-tiles` | – | 1 | 1 |
| `stable-rubber` | Lambert + `stable-rubber` | – | 1 | 1 |
| `stable-glow` | Basic, additiv, ohne Tiefe | – | 1 | 1 |
| `stable-dust` | Material der Effekt-Punkte | – | – | 1 |
| Ausblick, übriges Dekor | in `stable-metal`, `stable-lamps`, `stable-shell`, `stable-wood` | 0 | 0 | 0 |
| ohne Effekte: heute 16 → | | 19 | 22 | 23 |
| mit laufenden Effekten (heute 17) → | | 20 | 23 | 24 |
| Obergrenze (bisher 20 / 24 / 30) | | **22** | **26** | **30** |
| Reserve (spätere Stall-Teile) | | 2 | 3 | 6 |

- Shader-Programme: Holz, Pflaster, Ziegel, Fliesen, Gummi und ab „Mittel" `stable-shell` teilen
  ein Programm (Lambert, Karte, Vertex-Farben); höchstens + 1 Programm gegenüber heute auf
  „Niedrig" (falls `stable-wood` bisher ohne Vertex-Farben lief), + 1 für `stable-glow` ab
  „Mittel"; `stable-dust` nutzt das Programm der Effekt-Punkte. Innerhalb einer Stufe mit und
  ohne Assets gleich (die Ersatz-Texturen sitzen in denselben Materialien, auch während des
  Nachladens beim Stufenwechsel). Zwischen „Niedrig" und „Mittel" wechselt `stable-shell`
  ausdrücklich das Programm (auf „Niedrig" ohne Karte, ab „Mittel" mit Putz-Karte); das ist der
  einzige Programm-Wechsel durch einen Stufenwechsel.
- Begründung der höheren Draw-Call-Grenzen: Echte Material-Texturen brauchen je Textur ein Material
  (kein Atlas: wiederholte Texturen in einem Atlas geben Nähte an den Kachelgrenzen). Der Reitplatz
  hat auf denselben Stufen 60 / 100 / 150 Draw Calls; der Stall bleibt bei höchstens 37 % / 26 % /
  20 % davon und weit unter dem Richtwert von etwa 100 für Mobilgeräte.

### Budget

| | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| Statische Dreiecke heute | 5 470 | 5 534 | 5 630 |
| Plan dieses Tickets (Mini-Spec) | ≈ 7 880 | ≈ 8 510 | ≈ 8 760 |
| Obergrenze statische Dreiecke | 5 500 → **8 000** | 8 000 → **9 500** | 9 000 → **9 500** |
| Reserve | ≈ 120 | ≈ 990 | ≈ 740 |
| Obergrenze Dreiecke gesamt (Stall + 8 Pferde) | 40 000 → **42 500** | 50 000 → **51 500** | 110 000 → **110 500** |
| Draw Calls des Stalls ohne Pferde, mit laufenden Effekten | 20 → **22** | 24 → **26** | **30** (bleibt) |
| Textur-Speicher der Stufe (RGBA, Mipmaps) | 4 × 128² = 0,33 MiB (heute 0,17) | 7 × 256² = 2,33 MiB (heute 0,67) | 4 × 512² + 3 × 256² = 6,33 MiB (heute 2,67) |
| kleinster Speicher-Abstand zum Reitplatz | 0,618 → ≈ 0,45 MiB | 15,7 → ≈ 14 MiB | 11,8 → ≈ 8,1 MiB |

Dateien (Obergrenzen nach Architektur „Freie Assets"; Planwerte aus der Recherche, WebP q80):

| | Plan | Obergrenze |
| --- | --- | --- |
| je Textur-Datei | größte: Stroh 512 ≈ 129 KB | 160 KiB |
| alle Stall-Dateien, alle Stufen | ≈ 0,29 MB (Holz 30, Stroh 168, Pflaster 12, Ziegel 74, Putz 1, Fliesen 8, Gummi 1 KB) | 512 KiB |
| alle Medien (`public/media/`) | ≈ 0,29 MB | 768 KiB |
| Precache gesamt (`dist/sw.js`) | heute 976 KiB + ≈ 0,29 MB Medien ≈ 1,23 MiB (kein Lader-Chunk: `TextureLoader` gehört zu three) | 2 MiB |

Begründung:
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
- Reicht der Plan auf „Niedrig" nicht, wird in dieser Reihenfolge vereinfacht, bis er passt (die
  Obergrenzen werden nicht weiter erhöht): 1. Gassenwand über 2,6 m auf „Niedrig" ohne Zellen (≈ − 26),
  2. Hakenleisten an der Gassenwand mit 2 statt 3 Halftern (≈ − 60), 3. Hufeisen-Ornament auf dem
  Namensschild-Brett erst ab „Mittel" (≈ − 80), 4. Strick der Box-Halfter als ein Streifen
  (≈ − 48), 5. Einstreu-Rand mit 4 statt 8 Flächen je Box (≈ − 64). Was vereinfacht wurde, steht
  in der Mini-Spec.
- Geometrie: heute 0,29 MiB echt bei 1,5 / 1,75 / 2 MiB angesetzt; die Dekoration (etwa
  0,33 MiB, Float32 ohne Index) passt in den bestehenden Ansatz.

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
- Dazu die Nahansicht von STA-013 für Box 2 (`closeShot`), ebenfalls 1280 × 800.
- Messbilder „Stall ohne Pferde" je fester Kamera und Stufe (nur gemessen, nicht gezeigt):
  dieselbe Kamera, Fronten und Tür von Box 4 wie im Bild, leerer Bestand (`setRoster` mit 8 freien
  Boxen: keine Pferde, kein Sattelzeug, keine Decken, keine Schatten-Flecken); danach wieder der
  Beispiel-Bestand. Messbild A ohne Effekte (gelesen: `renderer.info.render.triangles`), Messbild B
  mit allen drei laufenden Effekten (`burst` für Staub, Halme und Wasser; gelesen:
  `renderer.info.render.calls`). Die Prüf-Seite meldet das Bild mit Bestand und beide Messbilder
  getrennt.

## Akzeptanzkriterien
### Freie Assets: Lizenz, Register, Dateien
- [ ] Jede Datei unter `public/media/` hat genau einen Eintrag in `assets/manifest.json`, und jeder
  Eintrag hat seine Dateien. Die Assets sind genau die sieben Texturen aus „Freie Assets dieses
  Tickets"; es gibt kein Modell (Datei-Test `tests/build/asset-files.test.js`) (SRT-Regel 2).
- [ ] Jeder Eintrag nennt Titel, Quelle, Download-URL, Autor, Lizenz `CC0-1.0` mit Link,
  Abrufdatum, sha256 der Quelle, Änderungen, Rezept, Ersatz, Stufen und je Datei Pfad, Bytes,
  sha256 und Kante (`validateRegister` am echten Register ohne Fehler) (SRT-Regel 2).
- [ ] `assets/CREDITS.md` nennt jede ID und jede Quelle des Registers (Datei-Test) (SRT-Regel 2).
- [ ] `validateRegister` meldet als Fehler (je Fall ein Unit-Test): Datei ohne Eintrag, Eintrag ohne
  Datei, eine Lizenz außer `CC0-1.0` und `CC-BY-4.0` (z. B. NC, ND, unbekannt), ein fehlendes
  Pflichtfeld, eine Datei oder Summe über der Obergrenze, einen sha256 in falscher Form
  (SRT-Regel 2).
- [ ] Hosts: `validateRegister` prüft `source` nur gegen die Seiten-Hosts und `download` nur gegen
  die Download-Hosts der Architektur, genau und nur über `https`; Subdomains gelten nur, wenn sie
  selbst gelistet sind. Unit-Tests: `download` auf `dl.polyhaven.org` gilt, `source` auf
  `dl.polyhaven.org` ist ein Fehler, `download` auf `polyhaven.com.example.org`, auf
  `x.dl.polyhaven.org`, über `http` und auf `opengameart.org` außerhalb von
  `/sites/default/files/` sind Fehler (SRT-Regel 2).
- [ ] Die eingecheckten Dateien stimmen mit dem Register überein (sha256, Bytes), und jede
  WebP-Datei hat die Kante ihres Namens (aus dem RIFF-Kopf) (Datei-Test) (SRT-Regel 2).
- [ ] Plan und Register stimmen genau überein: Für jede Stufe nennt `stableAssetPlan(level)` genau
  die IDs, deren Eintrag diese Stufe in `tiers` hat, mit der Kante der Datei für diese Stufe, und
  für jeden Eintrag des Plans ist `public/` + `assetUrl({ id, edge })` eine Datei des Registers
  (Datei-Test, beide Richtungen). Kein Code unter `src/` liest `assets/manifest.json`
  (`grep -rn "manifest.json" src` leer) (Regel 9, SRT-Regel 2).
- [ ] Größen: jede Textur-Datei ≤ 160 KiB, alle Stall-Dateien zusammen ≤ 512 KiB, alle Medien
  ≤ 768 KiB (Datei-Test), der Precache nach `npm run build` ≤ 2 MiB (Regel 9).
- [ ] Die Pipeline läuft nur aus `tools/asset-pipeline/` mit eigener Lock-Datei; `npm ci` im
  Projekt installiert sie nicht; heruntergeladene Dateien werden nur gelesen. `assets/README.md`
  beschreibt den Ablauf (SRT-Regel 2).

### Freie Assets: Laden, Offline, Ersatz, Freigabe
- [ ] Beim Betreten des Stalls auf jeder Stufe meldet `__zhfTest.stable().assets`: `failed` leer,
  `pending` 0, `loaded` = `stableAssetPlan(level)`; keine Antwort hat einen Status ≥ 400; es werden
  nur Dateien aus dem Register geladen, alle anderen Bild-, Modell-, Schrift- und Klang-Dateien
  bleiben verboten (Smoke) (SRT-Regel 2).
- [ ] Über zehn Wechsel zwischen Reitplatz und Stall wird jede Asset-Datei höchstens einmal
  geladen (Smoke) (Regel 9).
- [ ] Offline: Nach dem ersten Laden mit aktivem Service Worker und danach ohne Netz öffnet der
  Stall auf jeder Stufe mit allen Assets (`failed` leer); `dist/sw.js` nennt jede Datei des
  Registers (`pwa.spec.js`) (SRT-Regel 2, Konzept „offline").
- [ ] Ersatz im Browser (Smoke): Sind alle Medien blockiert
  (`page.route('**/media/stable/**', r => r.abort())`), öffnet der Stall auf jeder Stufe trotzdem:
  Der Wechsel endet, kein Schleier bleibt stehen, `failed` nennt alle IDs des Plans, je fehlender
  Textur genau ein `console.warn` und sonst keine Konsolen-Zeile, kein Text für das Kind
  (Regel 10).
- [ ] Ersatz gleichwertig (Smoke, blockierte Medien gegen geladene Medien, je Stufe und feste
  Kamera): Dreiecke von Messbild A, Draw Calls von Messbild B („Stall ohne Pferde") und die Zahl
  der Shader-Programme sind gleich (Regel 10).
- [ ] Ersatz je Textur (Unit-Tests von `loadAssets` mit falschem `load`): eine fehlende, eine
  kaputte Datei und das Zeitlimit von 8 s ergeben je genau diese ID in `failed`, die übrigen in
  `textures`; `loadAssets` lehnt nie ab (Regel 10).
- [ ] Ersatz in der Szene (Unit-Test von `createStableScene` mit `assets` mit einer ID in `failed`):
  Diese Fläche trägt ihre Ersatz-Textur, die Materialien und die Zufallsfolge der Szene (Form aller
  Teile aus STA-012) sind dieselben wie ohne `failed` (Regeln 4, 10).
- [ ] Freigabe: Nach dem Verlassen des Stalls liegen von ihm keine Geometrien, Materialien und
  Texturen mehr im Grafikspeicher, auch nicht von Assets und neuen Teilen; nach zehn Wechseln liegt
  nicht mehr im Grafikspeicher als nach dem ersten; im Stall ist die Zahl der Texturen = Plan der
  Stufe (Regel 9).
- [ ] Stufenwechsel im Stall (Unit-Tests mit falschem `loadTier` und `gpu-tracker`): Ein Wechsel
  zwischen „Niedrig", „Mittel" und „Hoch" in jede Richtung zeigt sofort Ausstattung und Meshes der
  neuen Stufe; Texturen derselben ID behalten bis zur Antwort von `loadTier` die alte Kante, neue
  IDs zeigen bis dahin ihre Ersatz-Textur; nach der Antwort trägt jede Fläche die Textur des Plans
  der neuen Stufe, und Texturen und Geometrie der alten Stufe sind freigegeben („Hoch → Niedrig
  gibt die 512er frei") (Regel 9).
- [ ] Stufenwechsel mit Fehlern (Unit-Tests): Meldet `loadTier` eine ID in `failed`, lehnt es
  entgegen dem Vertrag ab oder fehlt es (`null`), trägt jede betroffene Fläche ihre Ersatz-Textur;
  `setQuality` wirft nicht, je betroffener ID genau ein `console.warn`. Kommt eine Antwort, nachdem
  schon ein weiterer Wechsel oder `dispose()` lief, werden ihre Texturen sofort freigegeben und
  nicht angezeigt. In allen Fällen bleibt keine Textur im `gpu-tracker` zurück (Regeln 9, 10).
- [ ] Programme beim Stufenwechsel: Die Zahl der Shader-Programme ist während und nach dem
  Nachladen dieselbe; der einzige Programm-Wechsel ist der von `stable-shell` zwischen „Niedrig"
  (ohne Karte) und „Mittel"/„Hoch" (mit Putz-Karte) (Unit-Test über die Material-Schlüssel)
  (Regel 9).
- [ ] Beim endgültigen Abbau gibt der Stall alle Texturen, Geometrien und Materialien frei, auch
  die der Assets und Ersatz-Texturen, löst die Verweise auf Bilder und setzt die Canvas-Flächen
  seiner Canvas-Texturen auf die Größe 0 (Regel 9).
- [ ] Nach einem Verlust der 3D-Darstellung im Stall ist er mit allen Details und Assets der Stufe
  wieder vollständig zu sehen; Geometrien, Texturen und Programme sind vorher und nachher gleich
  viele (Regel 10).
- [ ] `src/adapters/view3d/stable/` enthält weiter keinen Lader, kein `fetch` und keine Datei-URL
  (`grep -rnE "Loader|fetch\(|media/|\.(png|jpe?g|webp|glb|gltf|woff2?)" src/adapters/view3d/stable`
  leer); geladen wird nur in `src/adapters/view3d/assets/`. `createStableScene` ohne `assets` und
  `loadTier` baut genau den prozeduralen Stall, alle Node-Tests aus STA-012 bis STA-014 laufen so
  unverändert (Regel 4).

### Stil-Prüfpunkt (vor der Ausstattung)
- [ ] Nach dem Asset-Weg und vor dem ersten Teil der Ausstattung liegen die Bilder des
  Stil-Prüfpunkts (Scope) in der Mini-Spec, und ein frischer Opus-QA-Agent hat sie freigegeben:
  Das Holz wirkt ruhig und gepflegt (keine einzelnen dunklen Bretter oder Astlöcher, die neben
  Rappe, Fuchs oder Schimmel stärker auffallen als das Pferd), Pflaster und Ziegel wirken hell und
  warm, die Pferde bleiben der Blickfang, keine sichtbaren Kachel-Nähte. Befund und gewählte
  Rezept-Werte stehen in der Mini-Spec (Regel 4).

### Wirkung im Bild
- [ ] Für jede der vier festen Kameras (Gassen-Übersicht, Box-Nahansicht, Waschplatz, Eingang) und
  die Nahansicht von Box 2 liegen dem PR je ein Bild auf „Niedrig", „Mittel" und „Hoch" bei, dazu
  dieselben Bilder vom Stand vor diesem Ticket (Schritt 1) und die Gassen-Übersicht und der
  Waschplatz auf „Hoch" mit blockierten Medien (Regel 4).
- [ ] Die Gassen-Übersicht zeigt auf jeder Stufe: Ziegelsockel mit Abschlussleiste und warmen Putz
  darüber, Fenster mit Rahmen, Sprosse, Fensterbank und Blick nach draußen, Pflaster in der Gasse
  mit Rinne, Holzdecke mit Lichtband und Lampen, an jeder sichtbaren Box ein Namensschild-Brett
  und ein Halfter, an der Gassenwand Feuerlöscher, Stalltafel, Halfterleiste und Werkzeugleiste
  (Regel 4).
- [ ] Im rechten Drittel der Gassen-Übersicht (die frühere leere Wand) ist die Standardabweichung
  der linearen relativen Leuchtdichte über die Pixel mit x ≥ 2/3 der Breite und y zwischen 20 %
  und 80 % der Höhe mindestens doppelt so groß wie der in Schritt 1 gemessene Ausgangswert
  derselben Kamera und Stufe (Zahl in der Mini-Spec), auf jeder Stufe (Regel 4).
- [ ] Die Box-Nahansicht zeigt: Rückwand mit Holzverkleidung bis 2,2 m, Boxenfenster mit Blick nach
  draußen über der Kruppe, Boxenlampe, Einstreu mit weichem Rand, Heu sichtbar grüner als die
  Einstreu (Regel 4).
- [ ] Ein Schimmel und ein Palomino heben sich von der Rückwand ab: Die Holzverkleidung im Band
  1,2–2,2 m hinter Kopf und Hals hat als Grundfarbe (Mittel der Textur, linear, mal Vertex-Tönung
  ohne gebackenes Licht) eine lineare relative Leuchtdichte von höchstens 0,178, also mindestens
  0,15 unter der Grundfarbe (`base`) von Palomino (0,328) und Schimmel (0,713), mit und ohne
  Assets (mit `stable-wood` und mit dem Canvas-Holz als Ersatz; Rechnung in der Mini-Spec)
  (Regel 4).
- [ ] Die Tränken-Ecke bleibt hell: Die nach der Methode der Mini-Spec gemessene Leuchtdichte bei
  (x0 + 0,62; 0,6; −3,35) ist auf jeder Stufe mindestens 0,3, mit und ohne Assets (Regel 15).
- [ ] Der Waschplatz zeigt: Fliesen bis 1,6 m, Boden mit dunklerem nassem Bereich um den Abfluss,
  Anbinderinge an beiden Seitenwänden und an der Stirnwand, Wandregal mit Flaschen und Schwamm,
  Schweißmesser am Haken, Eimer, grünen Schlauch (Regel 22).
- [ ] Die Teile der Stufen sind genau die der Tabelle: Ein Test über den Szenengraphen (Zeichenbereich
  bzw. Sichtbarkeit je Stufe) zeigt auf „Niedrig" nur A, auf „Mittel" A + B, auf „Hoch" A + B + C;
  das Eingangs-Bild zeigt auf „Mittel" und „Hoch" Ballen,
  Schubkarre und Blumenkübel, auf „Hoch" zusätzlich die Katze (Regel 9).
- [ ] Zu Beginn des Einzugs (Folge-Kamera aus STA-013, die ersten 1,5 s, alle 0,1 s abgetastet)
  liegt auf „Mittel" und „Hoch" mindestens ein Teil von B1 im Bild (Regel 26).
- [ ] Sicht-Prüfung durch einen frischen Opus-QA-Agenten an den Bildern: Der Stall wirkt wie ein
  gepflegter echter Reitstall, hell, warm und freundlich; die Texturen passen im Stil zu den
  Pferden (glatt, halb-realistisch, keine Foto-Fremdkörper, kein Spielzeug-Look); die Pferde
  bleiben der Blickfang; nichts ragt durch Gitter, Türen oder Wände; keine sichtbaren Kachel-Nähte;
  keine Anlehnung an ein bestimmtes Spiel. Die Abnahme durch den Product Owner an denselben
  Bildern ist eine subjektive Abnahme (Regel 4).

### Kamera, Treffer und Wege
- [ ] Kein Teil steht in der freien Gasse vom Eingang bis zum Waschplatz, auch nicht bei offenen
  Türen; erlaubt sind nur flache Teile unter y 0,02 und Teile über 2,6 m; die bestehende Prüfung
  der freien Gasse schließt alle neuen Teile ein (Regel 22).
- [ ] Im Hof liegen alle neuen Teile (B1, Blumenkübel, Hofpflaster als flacher Boden ausgenommen)
  außerhalb der freien Hof-Bereiche: Weg des Einzugs (x −2,5 … 0, z 1,4–2,6, y < 3) und
  Eingangsöffnung (x −0,1 … 0,1, z 0,5–3,5, y < 3) (Test über `decor-plan.js`) (Regeln 22, 26).
- [ ] Aus den Kameras der Gasse und der Nahansicht von STA-013 (für jede Box; Nahansicht für Pferd
  und Pony und für die festen freien Bildbereiche bei 568 × 320 und 1280 × 800) trifft ein
  Sichtstrahl zu jeder Körperstelle, zum Maul, zu Krippe, Tränke, Füllstandsanzeige und Einstreu
  zuerst kein neues Teil; zum Schild-Anker trifft er zuerst kein neues Teil außer dem
  Namensschild-Brett, dessen Vorderseite hinter dem Anker liegt (Regeln 6, 36).
- [ ] In der Gassen-Ansicht verdeckt kein neues Teil das Gitterband (1,2–2,2 m) einer Box außer dem
  Namensschild-Brett in seinem Fenster; die Kopf-Umrisse von Pferd und Pony aus den Prüf-Kameras
  bleiben frei (Regel 4).
- [ ] Die Treffer aus STA-014 sind unverändert: Ihre Tests sind ohne Änderung grün. Kein neues Teil
  schneidet die Treffer-Volumen der Körperstellen, des Mauls, des Streichelns, der Krippe, der
  Tränke und der Einstreu oder die Volumen von Pferd und Pony an ihrem Platz. Teile an der Front
  (Brett, Halfter, Haken, Riegel) dürfen im Treffer-Volumen der Box liegen; ein Tipp dort trifft
  die Box (Regeln 19, 36).
- [ ] Ein Tipp auf ein Dekor-Teil bewirkt nichts Eigenes: Er trifft das, was die Treffer aus STA-014
  dort ohnehin liefern (Box, Einstreu oder nichts) (Regel 4).
- [ ] In den Abläufen Trockenführen, Abspritzen und Einzug liegt, alle 0,1 s abgetastet, kein neues
  Teil zwischen Folge-Kamera und Pferd (Lichtschein-Flecken am Boden und Teile über 2,6 m zählen
  mit), und kein Vertex des Pferdes liegt in einem neuen Teil (Regeln 22, 26).

### Pferd und Pony in der Box
- [ ] Krippe, Tränke, Platz von Pferd und Pony, Front, Tür und Schild-Anker haben dieselben Werte wie
  vor diesem Ticket; die Prüfungen aus STA-011 und STA-012, dass Pferd und Pony Heu und Wasser mit
  dem Maul erreichen, sind unverändert grün (Regel 18).
- [ ] Beim Fressen und Trinken (Posen aus STA-011) liegt kein Vertex von Pferd oder Pony in einem
  neuen Teil; das Pony erreicht die Tränke wie vorher (Regel 18).
- [ ] Ruhig am Platz, beim Wenden und Hinausführen aus der Box (Wege aus STA-013) und auf dem
  Waschplatz liegt kein Vertex von Pferd oder Pony in einem neuen Teil (Regeln 19, 22).
- [ ] Im Inneren jeder Box steht nichts Neues auf dem Boden und nichts im Kopf-Bereich; Wand-Teile
  innen sind bündig (höchstens 3 cm) oder liegen über 2,4 m (Regeln 18, 21).
- [ ] Die Prüfungen aus STA-012 zum Blick in die Box (Krippe, Tränke, Einstreu-Ecken, Seiten- und
  Rückwand, Füllstand) und zu Krippe und Tränke, die das Pferd nicht verdeckt, sind unverändert
  grün (Regeln 6, 15).
- [ ] Die drei Zustände der Box sind mit dem neuen Rand und der Stroh-Textur weiter auf einen Blick
  zu unterscheiden; die Tests der Einstreu aus STA-012 (Leuchtdichte, Höhe, Mist) sind grün, ein
  Wechsel zeigt den Rand passend zum Zustand (Regel 21).

### Namensschilder
- [ ] An jeder der 8 Boxen hängt ein Namensschild-Brett mit der Mitte am Schild-Anker, an derselben
  Stelle relativ zur Box (auch an Box 1 und Box 8), innerhalb x0+0,40 bis x0+0,70 und y 1,90 bis
  2,12, Vorderseite hinter dem Anker (z < 0,10) (Regel 4).
- [ ] Das Brett trägt in 3D keine Schrift, keine Buchstaben und keine Ziffern; keine Textur der
  Szene enthält Schrift (Regel 4).
- [ ] An einer belegten Box zeigt das Schild den Namen des Pferdes: In der Gassen-Ansicht liegt die
  Mitte des Namens-Schilds aus STA-016 innerhalb des Bildes des Bretts, an allen 8 Boxen, auch nach
  einer Namensänderung und nach einem Sprachwechsel (Regel 4).
- [ ] An einer freien Box steht kein Name auf dem Brett; das Brett bleibt leer, Symbol und Text der
  Bedingung aus STA-016 sind unverändert (Regel 5).
- [ ] Brett, Halfter, Haken und Türriegel blenden mit der Front aus und wieder ein, auch während
  eines Übergangs; bei ausgeblendeter Front ist von ihnen nichts gezeichnet (Regel 6).

### Gleich für alle Boxen
- [ ] Die Ausstattung einer Box ist an belegter und freier Box gleich und ändert sich beim Einzug
  nicht; sie hängt nur von der Box-Nummer ab (Regeln 5, 26).
- [ ] In und an keiner Box gibt es Heu außerhalb der Krippe, Wasser außerhalb der Tränke, Futter,
  Decke, Sattel, Zaum, Putzwerkzeug oder Mistgabel als Dekoration (Regeln 15, 18).
- [ ] Werkzeugleiste (A16, Lücke 4) und Ballen (B1) liegen in keiner Nahansicht einer Box im Bild:
  Für jede Box, Pferd und Pony, 568 × 320 und 1280 × 800 liegt kein Vertex dieser Teile im
  Sichtkegel von `closeShot` (Test) (Regeln 4, 18).
- [ ] Derselbe Seed ergibt dieselbe Szene, mit und ohne Assets; alle Teile aus STA-012 haben mit
  diesem Seed dieselbe Form wie vorher (Regel 4).

### Licht
- [ ] Weiterhin keine Echtzeit-Schatten, keine Punktlichter, kein Nebel, keine Normal-Karten, keine
  Umgebungs-Karte; die Bestrahlung jeder Seite (±X, +Y, ±Z) ist mindestens 0,55 der hellsten
  (Regel 9).
- [ ] Unter jeder Gassenlampe und vor jedem Gassenfenster ist der Boden heller als zwischen zwei
  Lampen; an Kanten Boden/Wand und in Ecken ist er dunkler als in der Gassenmitte (Test der
  Vertex-Faktoren aus `baked-light.js`) (Regel 4).

### Stufen, Budget, Speicher
- [ ] Auf jeder Stufe gelten die neuen Obergrenzen: statische Dreiecke höchstens 8 000 / 9 500 /
  9 500, Draw Calls des Stalls ohne Pferde höchstens 22 / 26 / 30 mit laufenden Effekten, auch mit
  ausgeblendeter, halb ausgeblendeter Front und offener Tür, mit und ohne Assets (Node-Tests in
  `stable-budget.test.js` gegen `STABLE_LIMITS`) (Regel 9).
- [ ] Stall und acht Pferde in jeder Belegung und mit jeder Box vor der Kamera bleiben unter
  42 500 / 51 500 / 110 500 Dreiecken (Regel 9).
- [ ] Im Browser (Smoke über die Prüf-Seite, vier feste Kameras, jede Stufe, mit und ohne
  blockierte Medien): Im Messbild A „Stall ohne Pferde" (Abschnitt „Feste Kameras") gilt
  `renderer.info.render.triangles` ≤ `STABLE_LIMITS[level].staticTriangles`, im Messbild B
  `renderer.info.render.calls` ≤ `STABLE_LIMITS[level].drawCalls`; im Bild mit dem
  Beispiel-Bestand gilt `renderer.info.render.triangles` ≤ `STABLE_LIMITS[level].triangles`. Für
  die Draw Calls von Stall und Pferden zusammen gibt es keine eigene Obergrenze; beide Werte stehen
  in der Mini-Spec. Die Zahl der Shader-Programme liegt höchstens 2 über dem Ausgangswert aus
  Schritt 1 (Regel 9).
- [ ] Die Speicher-Abschätzung des Stalls zählt die Texturen der Stufe aus `stableAssetPlan(level)`
  in ihrer Kante und bleibt auf jeder Stufe und für jedes Ergebnis der Anpassung an die
  Speicher-Grenze des Geräts höchstens so groß wie die des Reitplatzes; die echte Geometrie
  bleibt im angesetzten Anteil (Regel 9).
- [ ] Welche Teile auf „Niedrig" vereinfacht wurden (Liste in „Budget"), steht mit den gemessenen
  Dreiecken in der Mini-Spec (Regel 9).

### Bausteine
- [ ] Halfter mit Strick, Namensschild-Brett, Eimer, Heuballen, Strohballen und Schubkarre lassen
  sich einzeln als Baustein erzeugen, haben die Maße aus der Liste, tragen keinen Zustand und
  lassen sich wieder freigeben (Regeln 4, 21).

## Links
- Konzept: [../concept.md](../concept.md) Regel 4 (ergänzt um die Ausstattung als Dekoration),
  Regeln 5, 6, 9, 10, 15, 18, 19, 21, 22, 26, 36; Nicht-Ziele (kein Weide- und Koppelbereich, kein
  Tierarzt, kein Hufschmied)
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regel 2 (am
  2026-12-06 um freie Modelle und Texturen ergänzt), Regel 3
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Leitideen" (4), „Engine: Szenen-Slots" (`prepare`), „Stall-Szene (`view3d/stable/`)"
  (Tabelle „Darstellungs-Stufen", Festlegungen zur Stall-Szene), „Freie Assets", „Oberfläche"
  (Box-Schilder als DOM), „Tests", „Entscheidungen", „Umsetzungswellen und Datei-Ownership";
  [../../../specs/springreiten-trainer/architecture.md](../../../specs/springreiten-trainer/architecture.md)
  „Stack" (Asset-Dateien nur nach Register)
- Mini-Specs: [../../../specs/pferdestall/STA-025-stall-details.md](../../../specs/pferdestall/STA-025-stall-details.md)
  (Messwerte, Prototyp der Zählung, Ausgangswerte),
  [../../../specs/pferdestall/STA-012-stall-szene.md](../../../specs/pferdestall/STA-012-stall-szene.md)
  (Abschnitt „Ab STA-025")
- Vorgänger: STA-012 (Szene, Layout, Budget), STA-011 (Erreichen von Krippe und Tränke mit
  Bewegung), STA-013 (Kamera, Abläufe, Bestand, Prüf-Seite), STA-014 (Treffer), STA-016
  (Box-Schilder als DOM), STA-004 (Szenen-Slots; `prepare` ergänzt dieses Ticket)
- Gleiche Welle, parallel: STA-017 (keine gemeinsamen Dateien)
- Folge-Ticket (Entwurf): [STA-026](STA-026-web-modell-pfad.md) (Modell-Pfad für freie 3D-Modelle,
  aus diesem Ticket verschoben)
- Nachfolger: STA-018, STA-019, STA-020, STA-021 (hängen von STA-025 ab), STA-024 (Budget-Test mit
  echten Werten von Decke, Sattel und Zaum gegen die neuen Obergrenzen; Sicht-QA und Messung am
  Gerät)

## Definition of Ready
- [x] Ziel klar, nutzersichtbares Ergebnis benannt
- [x] Fachlichkeit geplant; UI designt oder "kein UI"
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [x] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand (Konzept-Regel 4, SRT-Regel 2,
  beide Architekturen und die Mini-Spec von STA-012 sind in dieser Planung nachgezogen; offen und
  als Schritt 1 geplant sind nur die Ausgangswerte nach STA-016). Nach Ticket-Review Runde 1 neu
  bewertet: Register und Plan sind getrennt (Plan mit eigenen Konstanten, Abgleich im Datei-Test),
  Schnittstelle für den Stufenwechsel (`loadTier`) und Host-Regeln je Feld stehen in der
  Architektur, der Modell-Pfad ist nach STA-026 verschoben.
- [x] Akzeptanzkriterien einzeln prüfbar (nach Runde 1 neu bewertet: Draw Calls im Browser über das
  Messbild „Stall ohne Pferde" gegen `STABLE_LIMITS`; Register-, Host- und Ersatz-Kriterien in
  Einzelprüfungen mit Nachweis-Art aufgeteilt)
- [x] Abhängigkeiten benannt, passend zu depends_on
- [x] Aufwand geschätzt (XL: Asset-Weg für Texturen und Ausstattung; Umsetzung in drei Schritten:
  zuerst der Asset-Weg mit Ersatz, dann der Stil-Prüfpunkt, dann die Ausstattung)

## Definition of Done
- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

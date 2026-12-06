---
id: STA-025
title: Stall-Details – Stallgasse und Boxen wirken wie ein echter Stall
status: ready-for-dev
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
„Stallgasse und Ställen fehlt es noch massiv an Details." Ausgangsbilder (Hoch, 1280 × 800, mit
Beispiel-Pferden, Scratch-Ordner der Planung; sie werden zum Vergleich mit demselben Skript vom
Stand vor diesem Ticket neu erzeugt, siehe Scope):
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

Ist (Stand nach STA-012 bis STA-016):
- STA-012 hat die Szene gebaut: Gasse, 8 Boxen mit Front, Tür, Krippe, Tränke, Einstreu, Waschplatz,
  Licht ohne Echtzeit-Schatten, zwei Texturen (Holz, Stroh), Budget-Tests. Gemessen (ohne Pferde):
  statische Dreiecke 5 470 / 5 534 / 5 630 bei Obergrenzen 5 500 / 8 000 / 9 000, Draw Calls 16
  (mit laufenden Effekten 17) bei 20 / 24 / 30; kleinster Speicher-Abstand zum Reitplatz 0,618 MiB
  auf „Niedrig".
- STA-013 setzt Pferde, Kamera (Gasse, Nahansicht, Folge-Kamera der Abläufe) und Abläufe; STA-014
  die Treffer (Volumen an Knochen und Box, keine Strahlen gegen Szenen-Meshes); STA-016 die
  Box-Schilder als DOM am Schild-Anker der Box (Name bzw. Symbol und Text der Einzugs-Bedingung).
- Erst mit STA-016 ist der Stall für das Kind sichtbar (PR „Stall"). Dieses Ticket kommt danach,
  damit Kamera, Treffer und Schilder feststehen und gegen sie geprüft werden kann, und bevor die
  Pflege-Tickets der Welle 4 ihre Bilder machen.

Konzept: Regel 4 ist um die Ausstattung ergänzt (diese Planung, siehe Links): Gasse, Boxen und
Waschplatz wie ein gepflegter echter Reitstall; die Ausstattung ist Dekoration, reagiert nicht auf
Antippen, ist an belegten und freien Boxen gleich und zeigt nichts, was es im Spiel nicht gibt.

### Recherche (Kurzfassung)
Vier parallele Recherchen (echter Stall, Kinder-Wirkung, three.js-Praxis, Randbedingungen des
Codes); die vollständigen Berichte liegen im Scratch-Ordner der Planung.
- Echter Stall: Sockel aus Ziegel oder Putz etwa 1,2 m hoch, darüber Holz oder heller Putz
  ([pferde1.com Stallbau](https://pferde1.com/ratgeber/stallbau)); Boxfront Holz 1,2–1,3 m, Stäbe
  Ø 22 mm, Rahmen verzinkt oder schwarz
  ([Fischer Stalltechnik](https://www.fischer-stalltechnik.com/pferdeboxen-1/),
  [Rombs Ratgeber](https://rombs-gmbh.de/ratgeber/anleitungen-diy/pferdebox-selber-bauen-holz-masse-konstruktion/));
  Feuchtraumleuchten 200–300 lx, Boxenfenster etwa 1,2 × 1,2 m mit Gitter (Rombs); Lichtfirst als
  helles Band in der Decke ([Schlüter Stall](https://www.schlueter-stall.de/stallklima/stallbeleuchtung/));
  Gummipflaster in Gasse und Waschplatz ([WARCO](https://www.warco.at/gummipflasterstein-pferde-vg-anthrazit-3845));
  Halfter und Strick am Haken neben der Box, Anbinden in Widerristhöhe
  ([Horseandharmonie](https://www.horseandharmonie-shop.de/blogs/ratgeber/pferd-fuehren-und-anbinden));
  Namensschild an der Box, oft mit Hufeisen
  ([Regenbogenspuren](https://regenbogenspuren.de/products/boxenschild-pferd-holzoptik-mit-foto));
  Feuerlöscher gut sichtbar, Heu und Stroh nur für den Tag im Stall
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
  ([Frontiers in Psychology 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10771309/)); keine
  identischen Sets, sondern Abwechslung ([80.lv, Hozy](https://80.lv/articles/breakdown-come-on-studio-on-creating-the-cozy-sandbox-game-hozy/));
  Hintergrund ruhiger als das, womit gespielt wird
  ([Game Developer, visual guidance](https://gamedeveloper.com/design/6-elements-of-visual-guidance)).
- three.js: statische Teile je Material zusammenfassen, Wiederholungen je Box als InstancedMesh;
  BatchedMesh nicht (ohne `WEBGL_multi_draw` in Firefox kein Gewinn, eigene DataTextures)
  ([three.js-Forum](https://discourse.threejs.org/t/how-to-choose-between-instancedmesh-and-batchedmesh/81221),
  [caniuse](https://caniuse.com/wf-webgl-multi-draw)); Licht in Vertex-Farben backen statt
  Punktlichter (jedes Licht kostet in jedem Fragment)
  ([Forum, per-vertex AO](https://discourse.threejs.org/t/per-vertex-ambient-occlusion/96411),
  [Forum, point lights](https://discourse.threejs.org/t/point-lights-and-performance-revisited/49316));
  Lichtbahnen als additive Flächen ohne Tiefe schreiben
  ([Forum](https://discourse.threejs.org/t/how-to-make-transparent-texture-light-effect/37067));
  wenige große Draw Calls statt vieler kleiner
  ([Arm Mali](https://developer.arm.com/community/arm-community-blogs/b/mobile-graphics-and-gaming-blog/posts/mali-performance-5-an-application-s-performance-responsibilities));
  Richtwerte für Mobilgeräte um 100 Draw Calls und 100 000 Vertices
  ([PlayCanvas](https://developer.playcanvas.com/user-manual/optimization/guidelines/),
  [Unity](https://docs.unity3d.com/2018.2/Documentation/Manual/MobileOptimisation.html)); Texturen,
  Geometrien und Materialien gibt three.js nicht selbst frei
  ([three.js manual](https://threejs.org/manual/en/how-to-dispose-of-objects.html)); Safari hält
  Canvas-Speicher, bis die Größe auf 0 gesetzt wird
  ([pqina](https://www.pqina.nl/blog/total-canvas-memory-use-exceeds-the-maximum-limit/)).
- Randbedingungen (gemessen am Code): Auf „Niedrig" sind nur noch 30 statische Dreiecke frei; ohne
  Anhebung der Obergrenze ist dort keine Geometrie möglich. Die Gasse muss frei bleiben (x 0,05–28,75,
  y 0,02–2,6, z 0,15–3,85), also höchstens 0,15 m tiefe Teile an der Gassenwand und nichts auf dem
  Gassenboden. Im Inneren der Box darf nichts auf dem Boden stehen (Wenden und Hinausführen,
  Hufe, Mist, Einstreu-Treffer) und nichts im Bereich des Kopfes (Krippe, Tränke). Die Front darf im
  Gitterband 1,2–2,2 m nichts verdecken außer einem Brett im freien Fenster x0+0,40 … x0+0,70,
  y 1,90–2,12 (der Kopf beginnt im Bild bei x0+0,71). Alles an der Front muss mit ihr ausblenden.

## Ziel
Wer den Stall öffnet, erkennt einen gepflegten, lebendigen, echten Reitstall: warmes Licht,
Ziegelsockel und Holz, Fenster mit Blick nach draußen, gemusterter Boden, an jeder Box ein
Namensschild und ein Halfter, ein ausgestatteter Waschplatz. Die Pferde bleiben der Blickfang; nichts
verdeckt sie, ihre Stellen, Krippe oder Tränke. Der Stall läuft auf jeder Grafikstufe im Budget des
Tablets.

## Scope
- In:
  - Regel 4 (Teil, neu ergänzt): Ausstattung von Gasse, Boxen und Waschplatz nach der Liste unten
    (Abschnitt „Design"), Dekoration ohne Wirkung auf Antippen, an belegten und freien Boxen gleich.
  - Regel 4 (Teil): ein leeres 3D-Brett je Box am Schild-Anker, auf dem das DOM-Schild aus STA-016
    sitzt. Das Brett trägt keine Schrift; Name und Bedingungstext bleiben DOM.
  - Regel 9 (Teil): neue Obergrenzen für statische Dreiecke und Dreiecke gesamt, Speicher-Abschätzung
    mit den neuen Texturen, Stufen-Unterschiede der Dekoration.
  - Licht: Lichtstimmung warm/kühl und gebackenes Licht in Vertex-Farben; weiter ohne
    Echtzeit-Schatten, ohne Punktlichter, ohne Nebel, ohne Umgebungs-Karte.
  - Einstreu: weicher Rand und Aufschüttung an den Wänden in allen drei Zuständen, in der Optik der
    Einstreu aus STA-012 (Zustände und Übergänge unverändert). Heu grüner als Stroh.
  - Wiederverwendbare Bausteine (je Baustein eine Funktion, Maße wie in der Liste, ohne Zustand, mit
    Test der Maße): Halfter mit Strick, Namensschild-Brett, Eimer, Heuballen, Strohballen,
    Schubkarre, Deckenhalter (leer; dieses Ticket baut ihn nur als Baustein und stellt ihn nirgends
    auf). Spätere Tickets können sie nutzen (zum Beispiel Halfter am Pferd beim Führen, Schubkarre
    vor der Box beim Ausmisten, abgenommene Decke auf dem Deckenhalter).
  - Module (Vorschlag, Code englisch):
    - `src/adapters/view3d/stable/decor-plan.js` (rein): Lage, Maße, Stufe und Material jedes
      Dekor-Teils, nur aus `layout.js` abgeleitet; dazu die Regeln für freie Räume als prüfbare
      Funktionen.
    - `src/adapters/view3d/stable/decor.js`: Bausteine und Meshes der Dekoration.
    - `src/adapters/view3d/stable/baked-light.js` (rein): Licht- und Dunkel-Faktor je Punkt und
      Normale (Lichtflecken, Kanten, Ecken), Rasterung großer Flächen.
    - Neue Canvas-Texturen in `src/adapters/view3d/textures.js` (additiv; Reitplatz unverändert):
      „Mauerwerk" (wiederholbar, grau, mit Fugen; Vertex-Farben tönen sie als Ziegel, Pflaster,
      Fliesen, Gummipflaster) und „Ausblick" (nicht wiederholt: Himmel, Wolken, Hügel, Bäume).
    - `layout.js`: nur additiv bzw. Werte von Wänden und Fenstern (Öffnungen, Höhe der
      Holzverkleidung der Rückwand); Krippe, Tränke, Platz des Pferdes, Front, Tür und Schild-Anker
      bleiben unverändert.
    - `stable-scene.js`: nur additive Zeilen (Meshes anhängen, Stufe anwenden, Anisotropie,
      Freigabe). `stable-budget.js` und `quality.js`: neue Obergrenzen, Zahl der Stall-Texturen als
      benannter Wert.
  - Tests zuerst (TDD) für die reinen Module; Erweiterung der Tests aus STA-012 bis STA-014 um die
    neuen Teile (Gasse frei, Verdecken, Durchdringen, Budget, Freigabe).
  - Eigene Smoke-Datei `tests/smoke/stable-details.spec.js`: baut die Szene im Browser wie die
    Bild-Skripte von STA-012 (eigener Renderer, ohne Änderung am Testzugang), rendert die drei
    festen Kameras auf „Niedrig" und „Hoch", hängt die Bilder an, misst Draw Calls und Dreiecke des
    echten Renderers und die Streuung der Leuchtdichte im rechten Bilddrittel der Gassen-Übersicht;
    prüft „nichts geladen", „netto frei" und Wiederherstellung nach Kontextverlust.
  - Bilder für den PR: drei feste Kameras × „Niedrig" und „Hoch", dazu dieselben Kameras vom Stand
    vor diesem Ticket (Ausgangsbilder) mit demselben Skript.
  - Architektur und Mini-Spec zuerst anpassen (additiv): Tabelle „Darstellungs-Stufen" (neue
    Obergrenzen), „Festlegungen zur Stall-Szene" (neue Meshes, vier Texturen, Licht, Stufen-Regel
    „gleiche Teile auf jeder Stufe, außer Halme, Effekt-Pools und Dekoration der Stufen B und C"),
    „Entscheidungen" (gebackenes Licht statt Lichtquellen; Dekoration statt Interaktion), Wellen-
    und Ownership-Tabelle (STA-025 in Welle 3 nach STA-016, parallel zu STA-017), Mini-Spec
    `docs/specs/pferdestall/STA-012-stall-szene.md` (Mesh-Namen, Stufen-Ausnahmen, Licht-Werte),
    eigene Mini-Spec `docs/specs/pferdestall/STA-025-stall-details.md`.
- Out:
  - Alles, was später Tickets bedienbar machen oder aus dem Spielstand zeigen: Heu, Wasser, Hafer,
    Karotte, Apfel, Futtereimer und -tonnen (STA-018; DOM); Putzwerkzeuge und Putzbox (STA-019;
    DOM); Mistgabel, Ausmisten, Einstreuen (STA-020; DOM); Decke an Pferd und Deckenhalter mit Decke
    (STA-013/STA-020; braucht Zustand aus dem Bestand); Sattel und Zaum (STA-021); Halfter am
    geführten Pferd. Davon baut dieses Ticket nur die Bausteine aus „In", ohne sie aufzustellen
    oder zu schalten.
  - Schleifen und Rosetten je Pferd aus Erfolgen: braucht eine Fachregel, welches Pferd welche
    Schleife hat (Domain/Application); eigenes späteres Ticket.
  - Schrift in 3D: Namen, Box-Nummern, Bedingungstexte (Entscheidung „Box-Schilder als DOM", STA-016).
  - Sattelkammer oder Futterkammer mit Einblick, Solarium, Koppel oder Weide im Ausblick (Nicht-Ziel
    „kein Weide-/Koppelbereich"), Tierarzt- oder Hufschmied-Hinweise, Spinnweben, Fliegen,
    fliegende Schwalben, Reaktion der Katze auf Antippen, Klänge (STA-006).
  - Dichtere Gitterstäbe (verdeckten Pferd und Pony; Abdeckung ≤ 25 % aus STA-012 bleibt).
  - Werte von Krippe, Tränke, Platz des Pferdes, Front, Tür und Schild-Anker (nur STA-011, STA-013).
  - Messung ≥ 50 fps am Gerät, Messwerte auf der Prüf-Seite und Sicht-QA des ganzen Stalls (STA-024).

## Design (SSoT)
Kein UI. Maßgeblich sind die Liste und die Tabellen unten, die Architektur (Layout der Stall-Szene)
und die Bilder der drei festen Kameras. Koordinaten wie in `layout.js`: Meter, Boden y = 0, Gasse
entlang +X vom Eingang (x = 0) bis 28,8, Boxen bei z −3,5 … 0, Gasse z 0 … 4, Gassenwand bei z = 4,
Waschplatz x 28,8 … 32,8; Box b beginnt bei x0 = 3,6 · (b − 1). Eigener Look: allgemeine Stall-Praxis
und eigene Palette (warmes Holz, Ziegelsockel, warmer Putz, verzinktes Metall, Akzentfarben nur in
kleinen Flächen); kein bestimmtes Spiel als Vorbild.

### Grundregeln für jedes Dekor-Teil
- Gasse frei: nichts in x 0,05–28,75, y 0,02–2,6, z 0,15–3,85; Teile an der Gassenwand höchstens
  0,15 m tief, zwischen den Fenstern (x0+2,6 … x0+4,8), nicht im Bereich der Kameras vor der Box
  (x0+1,15 … x0+2,35), dort nur flach (≤ 0,05 m).
- Box: nichts auf dem Boden, nichts im Kopf-Bereich (x0 … x0+1,3, z −3,5 … −1,6, y 0,5–2,2), Wand-Teile
  innen bündig (≤ 3 cm) oder über 2,4 m; die Tränken-Ecke und die Füllstandsanzeige bleiben frei.
- Front: Dekor nur auf der linken Frontplatte (x0 … x0+1,15) bzw. als Teil des Türblatts; Tiefe bis
  z ≤ 0,15; im Gitterband 1,2–2,2 m nur das Namensschild-Brett; nichts auf der Gassenseite der
  rechten Frontplatte (dort liegt die offene Tür) und nichts auf der Laufschiene; alles blendet mit
  der Front aus (Dithern, Null-Matrix) und steht nach dem Einblenden wieder.
- Waschplatz: außerhalb des Pferdes (x 29,1 … 32,5, z 1,5 … 2,5 frei) und außerhalb des
  Wasserstrahls (x 29,5–32,3, z 2,3–3,8, y 0,8–1,6); Halter, Düse und Ring an der Stirnwand bleiben.
- Hof vor dem Eingang: frei bleiben x −2,5 … 0, z 1,4–2,6 (Einzug) und die Öffnung z 0,5–3,5, y < 3.
- Je Box gleich relativ zu x0 (auch an Box 1 mit Putz-Kopfwand und Box 8 mit Putz-Endwand), an
  belegten und freien Boxen gleich, ändert sich nicht beim Einzug. Abwechslung nur fest nach
  Box-Nummer oder Lücken-Nummer bzw. aus einem abgeleiteten Seed (die Zufallsfolge der bestehenden
  Teile bleibt unverändert).
- Nichts, was wie etwas Bedienbares aussieht: kein Heu, Wasser, Futter, keine Decke, kein Sattel,
  kein Zaum, keine Putzwerkzeuge und keine Mistgabel in oder an einer Box.

### Ausstattung (priorisiert)
Prio A gilt auf allen Stufen, B ab „Mittel", C nur auf „Hoch". Dreiecke sind Planwerte.

| # | Teil | Ort und Maße | Prio | Dreiecke |
| --- | --- | --- | --- | --- |
| A1 | Licht-Raster: große Flächen (Gassenboden, Gassenwand, Decke, obere Rückwände, Waschplatz-Boden) in Zellen von etwa 1,2 m, damit gebackenes Licht Verläufe zeigt | ganze Szene | A | 400 |
| A2 | Gebackenes Licht in Vertex-Farben: warmer Lichtfleck auf dem Boden unter jeder Gassenlampe und vor jedem Gassenfenster; dunklerer Streifen (etwa 0,3 m) an Kanten Boden/Wand und Wand/Decke und in Ecken; Wände unten etwas dunkler als oben; Decke zwischen den Balken etwas dunkler; Innenraum der Boxen etwas heller als die Gasse; Tränken-Ecke nicht dunkler als heute | ganze Szene | A | 0 |
| A3 | Lichtstimmung: Himmelslicht warm, Bodenseite wärmer grau-braun, Hauptlicht warm aus Richtung der Gassenfenster, Aufhelllicht kühler vom Eingang, Umgebungslicht etwas schwächer, damit A2 sichtbar wird | Lichter | A | 0 |
| A4 | Gassenboden: Gummipflaster-Muster (Textur „Mauerwerk", anthrazit-grau getönt), flache Ablaufrinne mit Gitter entlang der Fronten (z 0,2–0,32, y ≤ 0,01) | Gasse | A | 0 (in A1) |
| A5 | Sockel: Ziegel bis 1,2 m (Textur „Mauerwerk", ziegelrot getönt) an Gassenwand, Eingangswand und Endwand der Boxenreihe; Abschlussleiste aus Holz bei 1,2 m (≤ 3 cm tief); darüber warmer Putz mit Verlauf | Wände | A | 40 |
| A6 | Decke aus Holzbrettern (Holz-Textur), Balken dunkler; Lichtband (Lichtfirst) über der Gassenmitte (z 1,7–2,3), hell, unbeleuchtet | Decke | A | 4 |
| A7 | Gassenlampen (5, bisherige Lage): Feuchtraumleuchte mit dunklem Gehäuse und warm leuchtendem Streifen | über 3 m | A | 0 (Umbau) |
| A8 | Gassenfenster (9, bisherige Lage x0+1,2 … x0+2,6, y 1,5–2,6): echte Öffnung mit Laibung, dunkler Holzrahmen etwa 6 cm, Sprossenkreuz, Fensterbank (y 1,45–1,5; innen höchstens 0,05 m vor der Wand, die Laibung liegt in der Wand); dahinter in 0,3–1 m Abstand die Ausblick-Kulisse | Gassenwand | A | 360 |
| A9 | Ausblick-Kulisse (Textur „Ausblick"): Himmelsverlauf, Wolken, Hügel, Bäume, Hecke; am kräftigsten gefärbte Fläche im Bild; keine Koppel, kein Weidetor, keine Pferde draußen | hinter allen Fenstern und dem Eingang | A | 30 |
| A10 | Eingang: Hofpflaster bis etwa 4 m vor dem Eingang, große Kulisse dahinter; Hufeisen (Öffnung nach oben) innen über dem Eingang (y 3,1–3,35) | Eingang | A | 30 |
| A11 | Rückwand jeder Box: Holzverkleidung bis 2,2 m statt 1,2 m (mittlerer, etwas dunklerer Holzton, bündig); Boxenfenster hinter der Kruppe (x0+2,0 … x0+3,0, y 2,3–3,0) mit Rahmen und 3 Stäben, bündig, Ausblick dahinter | Rückwand | A | 240 |
| A12 | Boxenlampe je Box: Feuchtraumleuchte an der Rückwand (Mitte x0+1,75, y 2,9–3,05, ≤ 0,1 m tief) | Rückwand | A | 80 |
| A13 | Namensschild-Brett je Box: 0,24 × 0,16 m, 2 cm dick, Mitte am Schild-Anker (x0+0,575, y 2,0), Vorderseite z ≤ 0,10; dunkles Holz mit hellem Rand, kleines Hufeisen-Ornament oben (y 2,08–2,12); keine Schrift, keine Ziffern; Baustein | Front links | A | 160 |
| A14 | Halfter mit Strick am Haken je Box: Haken an der linken Frontplatte (x0+0,85, y 1,10), Halfter-Schlaufe etwa 0,25 × 0,30 m bis y 0,8, Strick bis y 0,55, Tiefe z 0,06–0,14; Farbe fest nach Box-Nummer aus 8 Akzentfarben; Baustein | Front links (Holz) | A | 288 |
| A15 | Türriegel am Türblatt (Teil der Tür, fährt mit; y 1,1, z ≤ 0,15) | Tür | A | 64 |
| A16 | Gassenwand zwischen den Fenstern (Lücken 0–7, je 1–2 Teile, ≤ 0,15 m tief): Lücke 0 Feuerlöscher (rot, Ø 0,12 m, 0,5 m hoch, y 0,9–1,4) und Stalltafel (0,9 × 0,6 m, bunte Zettel und Magnete ohne Schrift); Lücke 2 und 5 Hakenleiste mit 3 Halftern und Stricken; Lücke 4 Werkzeugleiste mit Besen und Schaufel (Stiele hängend); Lücke 3 und 6 Hufeisen; Lücke 7 Feuerlöscher | Gassenwand | A | 316 |
| A17 | Einstreu mit Rand: an den Wänden leicht aufgeschüttet, weiche, etwas dunklere Kante statt harter Platte; passend zu sauber, ausgemistet, schmutzig | Box-Boden | A | 128 |
| A18 | Heu grüner als Stroh (Richtung `#b7c06a`), Einstreu-Stroh mit leichter Fleckung | Krippe, Einstreu | A | 0 |
| A19 | Waschplatz: Fliesen bis 1,6 m an Seitenwand, Stirnwand und Gassenwand des Waschplatzes (hell, leicht blau); Boden Gummipflaster, dunkler „nasser" Bereich um den Abfluss, Abfluss mit Gitter-Muster; je ein Anbindering an Seitenwand (z = 0) und Gassenwand (z = 4) bei x ≈ 32,4, y 1,7; Wandregal in der Ecke Stirnwand/Seitenwand (x 32,55 … 32,8, z 0,3–1,1, y 1,3) mit 3 bunten Flaschen und Schwamm; Schweißmesser am Haken; blauer Eimer in der Ecke (x 32,4 … 32,7, z 0,2–0,5); Schlauch grün in seinem bisherigen Quader | Waschplatz | A | 140 |
| B1 | Hof: Stapel aus 4 Stroh- und 2 Heuballen (je 0,9 × 0,45 × 0,35 m) bei x −1,0 … −2,0, z 2,8–3,6; Schubkarre bei x −1,2 … −2,4, z 0,3–0,9; 2 Blumenkübel neben dem Eingang (außen) | Hof | B | 210 |
| B2 | Lichtschein unter den Gassenlampen (additiv, ohne Textur) und Lichtbahnen schräg vom Eingang auf den Gassenboden, nur wo kein Sichtstrahl zu Pferd, Front oder Treffer-Punkt sie schneidet; fällt kein Ort durch, entfallen die Lichtbahnen | Gasse | B | 70 |
| C1 | Staubteilchen (40–60 Punkte), langsam treibend im Lichtband des Eingangs | Gasse vorn | C | 40 |
| C2 | Schlafende Stallkatze auf dem Strohballen-Stapel, ruhiges Atmen | Hof | C | 90 |
| C3 | Schwalbennest mit Kotbrett unter einem Balken nahe dem Eingang an der Gassenwand (y ≥ 3,0) | Decke | C | 50 |
| C4 | Einzelne Strohhalme flach auf dem Gassenboden vor jeder Tür (y < 0,02) | Gasse | C | 35 |

### Stufen

| | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| Ausstattung | A | A + B | A + B + C |
| Texturen (Holz, Stroh, Mauerwerk, Ausblick) | 128² | 256² | 512² |
| Lichtschein und Lichtbahnen | – | ja | ja |
| Staubteilchen, Katze, Nest, Halme in der Gasse | – | – | ja |
| Neue Draw Calls (Plan, ohne Effekte) | ≤ 3 (Mauerwerk, Front-Dekor, Dekor) | ≤ 4 (+ Lichtschein) | ≤ 5 (+ Staub) |
| Neue Shader-Programme | 0 (Mauerwerk wie Holz: Lambert mit Textur und Vertex-Farben) | + 1 (additiv) | + 1 (Staub wie die Effekt-Punkte) |

Die Stufen-Teile B und C liegen zusammenhängend hinter A, so dass eine Stufe nur ihren Anteil
zeichnet (zum Beispiel Zeichenbereich) oder neu gebaut und alt freigegeben wird.

### Budget

| | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| Statische Dreiecke heute | 5 470 | 5 534 | 5 630 |
| Plan dieses Tickets | + 2 280 → ≈ 7 750 | + 2 560 → ≈ 8 100 | + 2 775 → ≈ 8 400 |
| Obergrenze statische Dreiecke | 5 500 → **8 000** | 8 000 → **9 000** | **9 000** (bleibt) |
| Obergrenze Dreiecke gesamt (Stall + 8 Pferde) | 40 000 → **42 500** | 50 000 → **51 000** | **110 000** (bleibt) |
| Obergrenze Draw Calls (mit laufenden Effekten) | **20** (bleibt) | **24** (bleibt) | **30** (bleibt) |
| Stall-Texturen in der Abschätzung | 2 → 4 | 2 → 4 | 2 → 4 |

Begründung:
- Die Gesamt-Obergrenze steigt genau um die Anhebung der Stall-Obergrenze. So bleibt der Abstand
  zwischen Stall, ungünstigster Belegung mit 8 Pferden (34 016 / 41 344 / 100 626 Dreiecke mit
  festem Ansatz für Decke, Sattel und Zaum) und Gesamt-Obergrenze gleich (484 / 656 / 374) und
  damit der Raum, den STA-013 (Schatten-Fleck) und STA-024 (echte Werte von Decke, Sattel, Zaum)
  brauchen.
- Der Reitplatz hat auf denselben Stufen am Tablet-Profil 60 000 / 90 000 / 250 000 Dreiecke und
  60 / 100 / 150 Draw Calls. Der Stall bleibt bei 71 % / 57 % / 44 % der Dreiecke und höchstens
  einem Drittel der Draw Calls; Richtwerte für Mobilgeräte liegen bei etwa 100 Draw Calls und
  100 000 Vertices (Recherche). Die Last im Stall entsteht durch Flächen (Fragmente), nicht durch
  Vertices; deshalb bleiben die Draw Calls gleich und Lichtquellen tabu.
- Reicht der Plan nicht, werden A-Teile vereinfacht; die Obergrenzen werden nicht weiter erhöht.
- Geometrie: heute 0,29 MiB echt bei 1,5 / 1,75 / 2 MiB angesetzt; die Dekoration (etwa 0,3 MiB)
  passt in den bestehenden Ansatz. Zwei neue Texturen kosten auf „Niedrig" 0,17 MiB; der kleinste
  Abstand zum Reitplatz sinkt von 0,618 auf etwa 0,45 MiB und bleibt positiv.
- Falls STA-013 bis zu diesem Ticket einen statischen Draw Call des Stalls ohne Pferde belegt,
  fasst dieses Ticket Dekor in bestehende Meshes gleichen Materials zusammen, statt die Grenze von
  20 zu erhöhen.

### Feste Kameras für die Bilder
Bild 1280 × 800, Beispiel-Bestand wie in den Ausgangsbildern (Box 1 Brauner, 2 Fuchs, 3 Schimmel,
4 Palomino-Pony, 5 Schecken-Pony, 6 Rappe, 7 und 8 frei; Krippe und Tränke in Box 2, 3, 5 gefüllt;
Tür von Box 4 offen):
- Gassen-Übersicht: Auge (0,5; 1,7; 3,3), Ziel (11; 1,3; −0,3), Bildwinkel 78°.
- Box-Nahansicht: Fronten von Box 4 und 5 ausgeblendet, Auge (x0 von Box 4 + 3,55; 1,45; 3,7),
  Ziel (x0 von Box 4 + 3,55; 1,25; −2), Bildwinkel 80°; dazu die Nahansicht von STA-013 für Box 2
  bei 1280 × 800.
- Waschplatz: Pferd auf dem Waschplatz, Wasser-Effekt, Auge (26,8; 1,8; 3,4), Ziel (31; 0,9; 1,8),
  Bildwinkel 75°.

## Akzeptanzkriterien
### Wirkung im Bild
- [ ] Für jede der drei festen Kameras (Gassen-Übersicht, Box-Nahansicht, Waschplatz) liegen dem PR
  je ein Bild auf „Niedrig" und auf „Hoch" bei, dazu dieselben Kameras vom Stand vor diesem Ticket
  zum Vergleich (Regel 4).
- [ ] Die Gassen-Übersicht zeigt auf „Niedrig" und „Hoch": Ziegelsockel mit Abschlussleiste und
  warmen Putz darüber, Fenster mit Rahmen, Sprosse, Fensterbank und Blick nach draußen, gemusterten
  Gassenboden mit Rinne, Holzdecke mit Lichtband und Lampen, an jeder sichtbaren Box ein
  Namensschild-Brett und ein Halfter, an der Gassenwand Feuerlöscher, Stalltafel, Halfterleiste und
  Werkzeugleiste (Regel 4).
- [ ] Im rechten Drittel der Gassen-Übersicht (die frühere leere Wand) ist die Streuung der
  Leuchtdichte mindestens doppelt so groß wie im Ausgangsbild derselben Kamera, auf „Niedrig" und
  auf „Hoch" (Regel 4).
- [ ] Die Box-Nahansicht zeigt: Rückwand mit Holzverkleidung bis 2,2 m, Boxenfenster mit Blick nach
  draußen über der Kruppe, Boxenlampe, Einstreu mit weichem Rand, Heu sichtbar grüner als die
  Einstreu (Regel 4).
- [ ] Ein Schimmel und ein Palomino heben sich von der Rückwand ab: Die Holzverkleidung hinter Kopf
  und Hals ist in relativer Leuchtdichte mindestens 0,15 dunkler als die Fellfarbe beider Pferde,
  gerechnet mit dem Licht der Szene (Regel 4).
- [ ] Der Waschplatz zeigt: Fliesen bis 1,6 m, Gummiboden mit dunklerem nassem Bereich um den
  Abfluss, Anbinderinge an beiden Seitenwänden und an der Stirnwand, Wandregal mit Flaschen und
  Schwamm, Eimer, grünen Schlauch (Regel 22).
- [ ] Auf „Mittel" und „Hoch" sind zusätzlich der Hof mit Ballen, Schubkarre und Blumenkübeln und
  der Lichtschein unter den Lampen zu sehen, auf „Hoch" zusätzlich Staubteilchen, die Katze, das
  Schwalbennest und Halme vor den Türen; auf „Niedrig" fehlen sie (Regel 9).
- [ ] Sicht-Prüfung durch einen frischen Opus-QA-Agenten an den Bildern: Der Stall wirkt wie ein
  gepflegter echter Reitstall, hell, warm und freundlich, die Pferde bleiben der Blickfang, nichts
  ragt durch Gitter, Türen oder Wände, keine Anlehnung an ein bestimmtes Spiel. Die Abnahme durch
  den Product Owner an denselben Bildern ist eine subjektive Abnahme (Regel 4).

### Kamera, Treffer und Wege
- [ ] Kein Teil steht in der freien Gasse vom Eingang bis zum Waschplatz, auch nicht bei offenen
  Türen; die bestehende Prüfung der freien Gasse schließt alle neuen Teile ein (Regel 22).
- [ ] Aus den Kameras der Gasse und der Nahansicht von STA-013 (für jede Box; Nahansicht für Pferd
  und Pony und für die festen freien Bildbereiche bei 568 × 320 und 1280 × 800) trifft ein
  Sichtstrahl zu jeder Körperstelle, zum Maul, zu Krippe, Tränke, Füllstandsanzeige, Einstreu und
  zum Schild-Anker zuerst kein neues Teil (Regeln 6, 36).
- [ ] In der Gassen-Ansicht verdeckt kein neues Teil das Gitterband (1,2–2,2 m) einer Box außer dem
  Namensschild-Brett in seinem Fenster; die Kopf-Umrisse von Pferd und Pony aus den Prüf-Kameras
  bleiben frei (Regel 4).
- [ ] Die Treffer aus STA-014 sind unverändert: Ihre Tests sind ohne Änderung grün, und kein neues
  Teil schneidet ein Treffer-Volumen von Box, Krippe, Tränke, Einstreu oder Pferd und Pony an ihrem
  Platz (Regeln 19, 36).
- [ ] Ein Tipp auf ein Dekor-Teil bewirkt nichts Eigenes: Er trifft das, was die Treffer aus STA-014
  dort ohnehin liefern (Box, Einstreu oder nichts) (Regel 4).
- [ ] In den Abläufen Trockenführen, Abspritzen und Einzug liegt, alle 0,1 s abgetastet, kein neues
  Teil zwischen Folge-Kamera und Pferd, und kein Vertex des Pferdes liegt in einem neuen Teil
  (Regeln 22, 26).
- [ ] Keine Lichtbahn und kein Lichtschein liegt auf einem der Sichtstrahlen der Gassen- und
  Nahansicht zu Pferd, Front und Treffer-Punkten (Regeln 6, 36).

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
- [ ] Die Tränken-Ecke bleibt hell: Die gemessene Leuchtdichte dort ist auf jeder Stufe mindestens
  0,3 (Regel 15).
- [ ] Die drei Zustände der Box sind mit dem neuen Rand der Einstreu weiter auf einen Blick zu
  unterscheiden; die Tests der Einstreu aus STA-012 (Leuchtdichte, Höhe, Mist) sind grün, ein Wechsel
  zeigt den Rand passend zum Zustand (Regel 21).

### Namensschilder
- [ ] An jeder der 8 Boxen hängt ein Namensschild-Brett mit der Mitte am Schild-Anker, an derselben
  Stelle relativ zur Box (auch an Box 1 und Box 8), innerhalb x0+0,40 bis x0+0,70 und y 1,90 bis
  2,12, Vorderseite höchstens 0,10 m vor der Front (Regel 4).
- [ ] Das Brett trägt in 3D keine Schrift, keine Buchstaben und keine Ziffern; die Szene enthält
  keine Text-Textur (Regel 4).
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
- [ ] Derselbe Seed ergibt dieselbe Szene; alle Teile aus STA-012 sehen mit diesem Seed genauso aus
  wie vorher (Regel 4).

### Licht
- [ ] Weiterhin keine Echtzeit-Schatten, keine Punktlichter, kein Nebel, keine Umgebungs-Karte; die
  Bestrahlung jeder Seite (±X, +Y, ±Z) ist mindestens 0,55 der hellsten (Regel 9).
- [ ] Unter jeder Gassenlampe und vor jedem Gassenfenster ist der Boden heller als zwischen zwei
  Lampen; an Kanten Boden/Wand und in Ecken ist er dunkler als in der Gassenmitte (Regel 4).

### Stufen, Budget, Speicher
- [ ] Auf jeder Stufe gelten die neuen Obergrenzen: statische Dreiecke höchstens 8 000 / 9 000 /
  9 000, Draw Calls höchstens 20 / 24 / 30 mit laufenden Effekten, auch mit ausgeblendeter, halb
  ausgeblendeter Front und offener Tür (Regel 9).
- [ ] Stall und acht Pferde in jeder Belegung und mit jeder Box vor der Kamera bleiben unter 42 500 /
  51 000 / 110 000 Dreiecken (Regel 9).
- [ ] Im Browser bleiben Draw Calls und Dreiecke des echten Renderers in den drei festen Kameras auf
  „Niedrig" und „Hoch" unter den Obergrenzen der Stufe (Regel 9).
- [ ] Die Speicher-Abschätzung des Stalls zählt die vier Stall-Texturen in der Größe der Stufe und
  bleibt auf jeder Stufe und für jedes Ergebnis der Anpassung an die Speicher-Grenze des Geräts
  höchstens so groß wie die des Reitplatzes; die echte Geometrie bleibt im angesetzten Anteil
  (Regel 9).
- [ ] Ein Wechsel der Stufe zwischen „Niedrig" und „Hoch" in beide Richtungen zeigt genau die
  Ausstattung der neuen Stufe und gibt Texturen und Geometrie der alten frei (Regel 9).

### Freigabe und Wiederherstellung
- [ ] Nach dem Verlassen des Stalls liegen von ihm keine Geometrien, Materialien und Texturen mehr
  im Grafikspeicher, auch keine neuen; nach zehn Wechseln zwischen Reitplatz und Stall liegt nicht
  mehr im Grafikspeicher als nach dem ersten (Regel 9).
- [ ] Beim endgültigen Abbau gibt der Stall alle neuen Texturen, Geometrien und Materialien frei und
  setzt die Canvas-Flächen seiner Texturen auf die Größe 0 (Regel 9).
- [ ] Nach einem Verlust der 3D-Darstellung im Stall ist er mit allen Details der Stufe wieder
  vollständig zu sehen (Regel 10).

### Herkunft
- [ ] Alles entsteht zur Laufzeit aus Geometrie, Vertex-Farben und Canvas-Texturen: Es werden keine
  Bild-, Modell-, Schrift- oder Klangdateien geladen, der Diff enthält keine Binärdatei, und die
  Suche nach Ladern und Dateiendungen in der Stall-Szene bleibt leer (SRT-Regel 2).
- [ ] Halfter mit Strick, Namensschild-Brett, Eimer, Heuballen, Strohballen, Schubkarre und
  Deckenhalter lassen sich einzeln als Baustein erzeugen, haben die Maße aus der Liste, tragen
  keinen Zustand und lassen sich wieder freigeben (Regeln 4, 21).

## Links
- Konzept: [../concept.md](../concept.md) Regel 4 (in dieser Planung ergänzt um die Ausstattung als
  Dekoration), Regeln 5, 6, 9, 10, 15, 18, 19, 21, 22, 26, 36; Nicht-Ziele (kein Weide- und
  Koppelbereich, kein Tierarzt, kein Hufschmied)
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regeln 2, 3 (dieses
  Ticket ändert sie nicht)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Stall-Szene (`view3d/stable/`)" (Tabelle „Darstellungs-Stufen", Festlegungen zur
  Stall-Szene), „Oberfläche" (Box-Schilder als DOM), „Tests", „Entscheidungen", „Umsetzungswellen und
  Datei-Ownership" (werden in diesem Ticket zuerst angepasst)
- Mini-Spec der Szene: [../../../specs/pferdestall/STA-012-stall-szene.md](../../../specs/pferdestall/STA-012-stall-szene.md)
- Vorgänger: STA-012 (Szene, Layout, Budget), STA-011 (Erreichen von Krippe und Tränke mit
  Bewegung), STA-013 (Kamera, Abläufe, Bestand; danach ist `layout.js` frei), STA-014 (Treffer),
  STA-016 (Box-Schilder als DOM)
- Gleiche Welle, parallel: STA-017 (keine gemeinsamen Dateien)
- Nachfolger: Welle 4 (Bilder der Pflege mit Ausstattung), STA-024 (Budget-Test mit echten Werten
  von Decke, Sattel und Zaum gegen die neuen Obergrenzen; Sicht-QA und Messung am Gerät)

## Definition of Ready
- [x] Ziel klar, nutzersichtbares Ergebnis benannt
- [x] Fachlichkeit geplant; UI designt oder "kein UI"
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [x] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand
- [x] Akzeptanzkriterien einzeln prüfbar
- [x] Abhängigkeiten benannt, passend zu depends_on
- [x] Aufwand geschätzt

## Definition of Done
- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

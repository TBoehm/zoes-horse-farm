---
id: STA-025b
title: Stall-Details – Ausstattung und Licht – Stallgasse und Boxen wirken wie ein echter Stall
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-012, STA-025a]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Urteil des Product Owners zu den Bildern der Stall-Szene aus STA-012 (2026-12-06):
„Stallgasse und Ställen fehlt es noch massiv an Details." Ausgangsbilder (Stufe „Hoch", mit
Beispiel-Pferden, Scratch-Ordner der Planung; die beiden Gassen-Bilder sind 1280 × 800 bei
Pixel-Verhältnis 2, das Box-Bild 1280 × 650 bei Pixel-Verhältnis 2). Für den Vergleich im PR
entstehen die Ausgangsbilder in Schritt 1 von STA-025a neu mit der Prüf-Seite, alle bei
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
- Boxen kahl: kein Namensschild (das DOM-Schild aus STA-016a hätte nichts, worauf es sitzt), kein
  Halfter, nichts hängt oder steht irgendwo. Die Rückwand hinter den Pferden ist hell wie ein
  Schimmel oder Palomino, helle Pferde verschwimmen davor. Die Einstreu wirkt wie eine Matratze mit
  harter Kante; Heu hat fast die Farbe der Einstreu.
- Waschplatz: drei leere Wände, eine graublaue Bodenfläche, ein Ring, ein grauer Stab als Schlauch.

Teilung (Ticket-Review Runde 2, 2026-12-06): Das frühere STA-025 ist geteilt.
[STA-025a](STA-025a-web-asset-weg.md) legt den Asset-Weg für Texturen an (Register, Pipeline,
Lader, Ersatz, Offline), legt die Texturen auf die Flächen der Szene aus STA-012, erweitert die
Prüf-Seite um feste Kameras (`shot`), misst die Ausgangswerte, setzt die Obergrenzen des
Gesamtplans und hält den Stil-Prüfpunkt. Dieses Ticket baut darauf die Ausstattung und das Licht.
Welle 4 (STA-018 bis STA-021) hängt von diesem Ticket ab.

Ist (Stand nach STA-025a): Freie CC0-Texturen (Holz „Hinoki Planks" oder die im Stil-Prüfpunkt
gewählte Alternative, Stroh, Pflaster, Ziegel, Putz, Fliesen, Gummi) liegen auf den Flächen der
Szene aus STA-012; Meshes `stable-paving`, `stable-brick`, `stable-tiles`, `stable-rubber`;
`STABLE_LIMITS` mit den Werten des Gesamtplans (8 000 / 9 500 / 9 500 statische Dreiecke, 22 / 26 /
30 Draw Calls); Prüf-Seite mit `shot` und Messbildern; Ausgangswerte und Stil-Befund in der
Mini-Spec. Modelle gibt es nicht (Modell-Pfad in [STA-026](STA-026-web-modell-pfad.md), Entwurf).

Konzept: Regel 4 ist um die Ausstattung ergänzt: Gasse, Boxen und Waschplatz wie ein gepflegter
echter Reitstall; die Ausstattung ist Dekoration, reagiert nicht auf Antippen, ist an belegten und
freien Boxen gleich, deutet keine Funktionen an, die es im Spiel nicht gibt (Weide, Tierarzt,
Hufschmied), und zeigt in und an den Boxen nichts, was wie Futter, Wasser, eine Decke, Sattelzeug
oder Pflegezeug aussieht.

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
  Waschplatz mit Anbinderingen, Schlauch, Eimer und Pflegemitteln
  ([Agrar-Fachversand Waschplatz](https://www.agrar-fachversand.com/pferd/waschplatz/); Schwamm und
  Schweißmesser von dort sind bewusst nicht übernommen, siehe A19); Rauchschwalben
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
  ([three.js manual](https://threejs.org/manual/en/how-to-dispose-of-objects.html)). Vertex-Farben
  verlaufen zwischen den Vertices linear (Gouraud); ein Lichtfleck ist nur dort deutlich, wo ein
  Vertex liegt. Deshalb liegen Schnittlinien des Rasters an den Mitten der Lichtflecken (A1).
- Freie Modelle: Geprüft wurden Poly Haven, Kenney, Quaternius, OpenGameArt und Poly Pizza (55
  Kandidaten, alle im Stall gerendert). Poly-Haven-Modelle kosten 2 700–14 300 Dreiecke und 0,4–3,7
  MB je Teil (Foto-PBR, teils mit Schrift), Kenney wirkt wie Spielzeug, Quaternius facettiert und
  mittelalterlich, Poly-Pizza-Stücke sind CC BY 3.0 und hier nicht erlaubt. Eine CC0-Schubkarre,
  eine schlafende Katze oder eine Stall-Leuchte im Budget gibt es nicht. Ergebnis: kein Modell
  (STA-025a, Kontext „Modelle"; Modell-Pfad in STA-026).
- Randbedingungen (gemessen am Code): Die Gasse muss frei bleiben (x 0,05–28,75, y 0,02–2,6,
  z 0,15–3,85). Im Inneren der Box darf nichts auf dem Boden stehen und nichts im Bereich des
  Kopfes (Krippe, Tränke). Die Front darf im Gitterband 1,2–2,2 m nichts verdecken außer einem
  Brett im freien Fenster x0+0,40 … x0+0,70, y 1,90–2,12 (der Kopf beginnt im Bild bei x0+0,71).
  Alles an der Front muss mit ihr ausblenden.

## Ziel
Wer den Stall öffnet, erkennt einen gepflegten, lebendigen, echten Reitstall: warmes Licht,
Ziegelsockel, echtes Holz, Pflaster, Fenster mit Blick nach draußen, an jeder Box ein Namensschild
und ein Halfter, ein ausgestatteter Waschplatz. Die Pferde bleiben der Blickfang; nichts verdeckt
sie, ihre Stellen, Krippe oder Tränke. Der Stall läuft auf jeder Grafikstufe in den Obergrenzen aus
STA-025a.

## Scope
- In:
  - Regel 4 (Teil, neu ergänzt): Ausstattung von Gasse, Boxen und Waschplatz nach der Liste unten
    (Abschnitt „Design"), Dekoration ohne Wirkung auf Antippen, an belegten und freien Boxen gleich.
  - Regel 4 (Teil): ein leeres 3D-Brett je Box am Schild-Anker, auf dem das DOM-Schild aus STA-016a
    sitzt. Das Brett trägt keine Schrift; Name und Bedingungstext bleiben DOM.
  - Regel 9 (Teil): Dekoration und Raster in den Obergrenzen aus STA-025a (sie werden nicht
    erhöht); Stufen-Unterschiede der Dekoration.
  - Licht: Lichtstimmung warm/kühl und gebackenes Licht in Vertex-Farben; weiter ohne
    Echtzeit-Schatten, Punktlichter, Nebel, Normal-Karten und Umgebungs-Karte.
  - Einstreu: weicher Rand und Aufschüttung an den Wänden in allen drei Zuständen (Zustände und
    Übergänge unverändert); Heu grüner als Stroh.
  - Wiederverwendbare Bausteine (je Baustein eine Funktion, Maße wie in der Liste, ohne Zustand, mit
    Test der Maße): Halfter mit Strick, Namensschild-Brett, Eimer, Heuballen, Strohballen,
    Schubkarre. Spätere Tickets können sie nutzen (zum Beispiel das Halfter am geführten Pferd).
  - Module (Vorschlag, Code englisch):
    - `src/adapters/view3d/stable/decor-plan.js` (rein): Lage, Maße, Stufe und Material jedes
      Dekor-Teils, nur aus `layout.js` abgeleitet; dazu die Regeln für freie Räume als prüfbare
      Funktionen.
    - `src/adapters/view3d/stable/decor.js`: Bausteine und Meshes der Dekoration
      (`stable-front-decor`, `stable-bales`, `stable-glow`, `stable-dust`; statische Teile in
      bestehenden Meshes).
    - `src/adapters/view3d/stable/baked-light.js` (rein): Licht- und Dunkel-Faktor je Punkt und
      Normale (Lichtflecken, Kanten, Ecken), Rasterung großer Flächen (`gridCells(rect, step,
      extra)` mit den Schnittlinien aus A1).
    - `props.js`: Rasterung und gebackenes Licht für `shell`/`wood`/`metal`/`paving`/`brick`/
      `tiles`/`rubber`, Decke von `shell` nach `wood`, Umbau der Lampen, echte Fensteröffnungen in
      der Gassenwand, Ausblick-Geometrie, Hof, Heu-Farbe; Reveal-Patch um die Halfter-Farbe
      (A14). Neue Teile ja, Umbenennungen nein; der Vertrag aus `props.test.js` („jedes Dreieck
      liegt in einem Quader seines Materials") wird um die neuen Teile erweitert, nicht
      abgeschwächt.
    - `bedding.js`: Rand der Einstreu in `beddingLook`/`createBeddingSet` für alle drei Zustände;
      die Tests zu Leuchtdichte und Mist bleiben grün.
    - `layout.js`: nur additiv bzw. Werte von Wänden und Fenstern (Öffnungen, Höhe der
      Holzverkleidung der Rückwand); Krippe, Tränke, Platz des Pferdes, Front, Tür und Schild-Anker
      bleiben unverändert.
    - `stable-scene.js`: nur additive Zeilen (Meshes anhängen, Stufe anwenden, neue Meshes mit
      Datei-Textur in den Textur-Tausch aus STA-025a aufnehmen, Freigabe).
  - Prüf-Seite: `render-harness.js` bleibt, wie STA-025a sie erweitert hat; dieses Ticket nutzt
    `shot` und die Messbilder. `test-hooks.js` und `main.js` bleiben unverändert.
  - Tests zuerst (TDD) für die reinen Module und Helfer; Erweiterung der Tests aus STA-012 bis
    STA-014 und STA-025a um die neuen Teile (Gasse frei, Verdecken, Durchdringen, Budget,
    Freigabe).
  - Eigene Smoke-Datei `tests/smoke/stable-details.spec.js` über die Prüf-Seite mit `shot`
    (gegen `vite preview` wie alle Smoke-Tests).
  - Bilder für den PR: vier feste Kameras und `closeShot` von Box 2 × „Niedrig", „Mittel", „Hoch",
    dazu dieselben vom Stand vor STA-025a (Schritt 1 von STA-025a) und vom Stand nach STA-025a,
    und die Gassen-Übersicht und den Waschplatz auf „Hoch" mit blockierten Medien (Ersatz).
  - Mini-Spec `docs/specs/pferdestall/STA-025-stall-details.md` (gemeinsam mit STA-025a):
    gemessene Dreiecke, Vereinfachungen, Outcome, Scope, Constraints, Files, Tasks und
    Verification dieses Tickets.
- Out:
  - Alles aus STA-025a (Asset-Weg, Register, Lader, Obergrenzen, Prüf-Seite `shot`, Testhaken
    `assets`).
  - Alles, was später Tickets bedienbar machen oder aus dem Spielstand zeigen: Heu, Wasser, Hafer,
    Karotte, Apfel, Futtereimer und -tonnen (STA-018; DOM); Putzwerkzeuge und Putzbox (STA-019;
    DOM); Mistgabel, Ausmisten, Einstreuen (STA-020; DOM); Decke am Pferd, Deckenhalter mit Decke
    (STA-013a/STA-020); Sattel und Zaum (STA-021); Halfter am geführten Pferd.
  - Schleifen und Rosetten je Pferd aus Erfolgen: braucht eine Fachregel (eigenes späteres Ticket).
  - Schrift in 3D: Namen, Box-Nummern, Bedingungstexte (Entscheidung „Box-Schilder als DOM", STA-016a).
  - Sattelkammer oder Futterkammer mit Einblick, Koppel oder Weide im Ausblick (Nicht-Ziel „kein
    Weide-/Koppelbereich"), Tierarzt- oder Hufschmied-Hinweise, Spinnweben, Fliegen, fliegende
    Schwalben, eine bewegte oder auf Antippen reagierende Katze, Klänge (STA-006).
  - Modelle und der ganze Modell-Pfad (STA-026, Entwurf).
  - Dichtere Gitterstäbe (verdeckten Pferd und Pony; Abdeckung ≤ 25 % aus STA-012 bleibt).
  - Werte von Krippe, Tränke, Platz des Pferdes, Front, Tür und Schild-Anker (nur STA-011, STA-013a, STA-013b).
  - Messung ≥ 50 fps am Gerät und Sicht-QA des ganzen Stalls (STA-024).

## Design (SSoT)
Kein UI. Maßgeblich sind die Listen und Tabellen unten, die Tabellen aus STA-025a („Freie Assets
dieses Tickets", „Stufen, Materialien und Draw Calls", „Budget"), die Architektur (Abschnitte
„Stall-Szene" und „Freie Assets") und die Bilder der festen Kameras. Koordinaten wie in
`layout.js`: Meter, Boden y = 0, Gasse entlang +X vom Eingang (x = 0) bis 28,8, Boxen bei z −3,5
… 0, Gasse z 0 … 4, Gassenwand bei z = 4, Waschplatz x 28,8 … 32,8; Box b beginnt bei
x0 = 3,6 · (b − 1). Eigener Look: allgemeine Stall-Praxis und eigene Palette (warmes Holz,
Ziegelsockel, warmer Putz, verzinktes Metall, Akzentfarben nur in kleinen Flächen); kein bestimmtes
Spiel als Vorbild.

Holz-Tönungen (Vertex-Farben) als Ziel-Leuchtdichte (linear: Mittel der Holz-Textur mal Tönung,
ohne gebackenes Licht). Die Tönung ist Ziel durch Mittel der im Stil-Prüfpunkt gewählten
Holz-Datei (Mini-Spec, „Holz-Tönungen"); so gilt sie für „Hinoki Planks" und die Alternative
gleich: Band 1,2–2,2 m der Rückwand 0,17; Holzverkleidung unter 1,2 m 0,45 (aus STA-025a); Decke
0,48; Balken 0,19; übrige Holzflächen Tönung 1.

- Bewusst prozedural (Prüfung in der Recherche, kein passendes freies Modell oder kein Gewinn, der
  den Modell-Pfad trägt): Schaufel (CC0-Kandidat in STA-026), Eimer (der Squareish-Eimer ist ein
  achteckiger Kegel mit 312 Dreiecken, den die Vereinfachung nicht verkleinert; prozedural mit 12
  Seiten etwa 40 Dreiecke und blau), Halfter, Namensschild-Brett, Ballen (OpenGameArt-Ballen: Form
  gut, Textur zu dunkel; prozedural mit `stable-straw`), Schubkarre (keine CC0-Schubkarre
  gefunden), Feuerlöscher (Poly Haven: 9 913 Dreiecke und koreanische Schrift), Lampen
  (Poly-Haven-Wandleuchte: 4 446 Dreiecke je Stück; als Vorbild genutzt), Hufeisen, Besen,
  Hakenleiste, Blumenkübel (eigene Blumen im Kübel, Gründe in der Mini-Spec, Entscheidung „Blumenkübel“), Katze (keine schlafende
  CC0-Katze), Schwalbennest.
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
  kein Zaum, keine Putzwerkzeuge und keine Mistgabel in oder an einer Box. Nirgends im Stall ein
  Teil, das wie eines der sechs Putzwerkzeuge aus STA-019 (Konzept R19) aussieht (auch kein
  Schwamm am Waschplatz), und kein Pflegezeug für eine Handlung, die es im Spiel nicht gibt (kein
  Schweißmesser). Keine Schrift, Ziffern oder Logos, auch nicht in Texturen.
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
| A1 | Licht-Raster: große Flächen (Gassenwand, Decke, obere Rückwände, Waschplatz) in Zellen (1,2 m; auf „Niedrig" Putz, Holz und Decke 2,4 m), damit gebackenes Licht Verläufe zeigt. Der Gassenboden (x 0 … 28,8) in Spalten von 1,8 m (Linien an jedem x0 und jeder Box-Mitte x0 + 1,8; die Lampen-Mitte x0 + 1,75 und die Fenster-Mitte x0 + 1,9 liegen höchstens 0,1 m daneben) und Zeilen an z 0; 0,3 (Rand vor den Fronten); 2,0 (Reihe der Lampen); 3,6 (Lichtfleck vor den Fenstern); 4,0. Schnitte über `gridCells(rect, step, extra)` | ganze Szene | A | + 352 / + 574 netto |
| A2 | Gebackenes Licht in Vertex-Farben: warmer Lichtfleck auf dem Gassenboden unter jeder Gassenlampe (Vertex (x0 + 1,8; 2,0)) und vor jedem Gassenfenster (Vertex (x0 + 1,8; 3,6)); dunklerer Rand an Kanten Boden/Wand und Wand/Decke und in Ecken: die Vertices auf der Kante sind dunkler, der Verlauf reicht bis zur nächsten Schnittlinie (am Gassenboden 0,3 m vor den Fronten und 0,4 m vor der Gassenwand, an den Wänden bis zur nächsten Zeile); Wände unten etwas dunkler als oben; Decke zwischen den Balken etwas dunkler; Innenraum der Boxen etwas heller als die Gasse; Tränken-Ecke nicht dunkler als nach STA-025a | ganze Szene | A | 0 |
| A3 | Lichtstimmung: Himmelslicht warm, Bodenseite wärmer grau-braun, Hauptlicht warm aus Richtung der Gassenfenster, Aufhelllicht kühler vom Eingang, Umgebungslicht etwas schwächer, damit A2 sichtbar wird | Lichter | A | 0 |
| A4 | Gassenboden: Pflaster (`stable-paving`, aus STA-025a), flache Ablaufrinne mit Gitter entlang der Fronten (z 0,2–0,32, y ≤ 0,01) | Gasse | A | 2 |
| A5 | Sockel: Ziegel bis 1,2 m (`stable-brick`, aus STA-025a) an Gassenwand, Eingangswand und Endwand der Boxenreihe, gerastert; Abschlussleiste aus Holz bei 1,2 m (≤ 3 cm tief); darüber warmer Putz (ab „Mittel" `stable-plaster`) mit Verlauf | Wände | A | 74 |
| A6 | Decke aus Holzbrettern (`stable-wood`, Ziel-Leuchtdichte 0,48), Balken dunkler (0,19); Lichtband (Lichtfirst) über der Gassenmitte (z 1,7–2,3), hell, unbeleuchtet | Decke | A | 2 |
| A7 | Gassenlampen (5, bisherige Lage): Feuchtraumleuchte mit dunklem Gehäuse und warm leuchtendem Streifen | über 3 m | A | 0 (Umbau) |
| A8 | Gassenfenster (9, bisherige Lage x0+1,2 … x0+2,6, y 1,5–2,6): echte Öffnung mit Laibung, dunkler Holzrahmen etwa 6 cm, Sprossenkreuz, Fensterbank (y 1,45–1,5; innen höchstens 0,05 m vor der Wand, die Laibung liegt in der Wand); dahinter in 0,3–1 m Abstand der Ausblick | Gassenwand | A | 306 |
| A9 | Ausblick (Geometrie mit Vertex-Farben im unbeleuchteten Material von `stable-lamps`): Himmelsverlauf und Hügelband auf jeder Stufe, Bäume und Hecke ab „Mittel" (B); hell und mäßig gesättigt, weniger gesättigt als die Pferde und die Akzentfarben; keine Koppel, kein Weidetor, keine Pferde draußen | hinter allen Fenstern und dem Eingang | A (Bäume B) | 76 (+ 120 ab „Mittel") |
| A10 | Eingang: Hofpflaster (`stable-paving`, grauer getönt) bis etwa 4 m vor dem Eingang, Ausblick dahinter; Hufeisen (Öffnung nach oben) innen über dem Eingang (y 3,1–3,35) | Eingang | A | 40 |
| A11 | Rückwand jeder Box: Holzverkleidung bis 2,2 m statt 1,2 m (bündig); im Band 1,2–2,2 m hinter Kopf und Hals ein dunklerer Holzton (Ziel-Leuchtdichte 0,17), darunter wie nach STA-025a; Boxenfenster hinter der Kruppe (x0+2,0 … x0+3,0, y 2,3–3,0) als Öffnung mit Rahmen und 3 Stäben, bündig, Ausblick dahinter | Rückwand | A | 160 |
| A12 | Boxenlampe je Box: Feuchtraumleuchte an der Rückwand (Mitte x0+1,75, y 2,9–3,05, ≤ 0,1 m tief) | Rückwand | A | 96 |
| A13 | Namensschild-Brett je Box: 0,24 × 0,16 m, 2 cm dick, Mitte am Schild-Anker (x0+0,575, y 2,0), Vorderseite z < 0,10 (hinter dem Anker); dunkles Holz mit hellem Rand, kleines Hufeisen-Ornament oben (y 2,08–2,12); keine Schrift, keine Ziffern; Baustein | Front links | A | 224 |
| A14 | Halfter mit Strick am Haken je Box: Haken an der linken Frontplatte (x0+0,85, y 1,10, z 0,06–0,11), Halfter mit Strick x0+0,70 … x0+1,00 (Breite 0,29 m), Strick in einer Schlinge bis y 0,51, Tiefe z 0,06–0,134; Farbe fest nach Box-Nummer aus 8 Akzentfarben; Baustein. Mechanismus der Farbe: `patchReveal` bekommt ein zweites Instanz-Attribut `aTint` (vec3, je Box) und ein Vertex-Attribut `aTintMask` (0 oder 1); die Vertex-Farbe wird mit `mix(vec3(1.0), aTint, aTintMask)` multipliziert. Der Programm-Schlüssel bleibt `REVEAL_KEY`, es entsteht kein neues Programm. Jedes Mesh mit Reveal-Material bekommt beide Attribute ausdrücklich (`aTint` = 1, `aTintMask` = 0; nur die Vertices von Halfter und Strick in `stable-front-decor` haben `aTintMask` = 1), damit kein Mesh vom Standardwert eines fehlenden Attributs abhängt. Kein `instanceColor` (er färbte die ganze Instanz und gäbe eine eigene Programm-Variante) | Front links (Holz) | A | 288 |
| A15 | Türriegel am Türblatt (Teil der Tür, fährt mit; y 1,1, z ≤ 0,15) | Tür | A | 64 |
| A16 | Gassenwand zwischen den Fenstern (Lücken 0–7, je 1–2 Teile, ≤ 0,15 m tief): Lücke g liegt bei x 2,6 + 3,6 g … 4,8 + 3,6 g; Lücke 0 Feuerlöscher (rot, Ø 0,11 m, 0,5 m hoch, y 0,9–1,4, z 3,86–3,97, Mitte 0,3 m nach Lückenbeginn) und Stalltafel (0,9 × 0,6 m, x 3,5–4,4, y 1,45–2,05, bunte Zettel und Magnete ohne Schrift); Lücke 2 und 5 Hakenleiste (1,0 × 0,72 m, 0,8 … 1,8 m nach Lückenbeginn, y 0,8–1,52) mit 3 Halftern und Stricken (auf „Niedrig“ 2; Farben in den Vertex-Farben); Lücke 4 Werkzeugleiste (0,8 … 1,8 m nach Lückenbeginn, y 0,6–1,68) mit Besen und Schaufel (prozedural, Stiele hängend, ohne Akzentfarbe); Lücke 3 und 6 Hufeisen (Mitte der Lücke, y 1,9–2,12); Lücke 7 Feuerlöscher am fernen Ende (Mitte 1,6 m nach Lückenbeginn) | Gassenwand | A | 344 |
| A17 | Einstreu mit Rand: an den Wänden leicht aufgeschüttet, weiche, etwas dunklere Kante statt harter Platte; passend zu sauber, ausgemistet, schmutzig | Box-Boden | A | 128 |
| A18 | Heu grüner als Stroh (Tönung der Stroh-Textur Richtung `#b7c06a` über die Farbe des Heu-Materials) | Krippe | A | 0 |
| A19 | Waschplatz: Fliesen bis 1,6 m an Seitenwand, Stirnwand und Gassenwand des Waschplatzes (ab „Mittel" `stable-tiles` aus STA-025a, sonst helle, leicht blaue Vertex-Farbe), gerastert; Boden ab „Mittel" `stable-rubber`, sonst `stable-paving` anthrazit, dunkler „nasser" Bereich um den Abfluss (gebackenes Licht), Abfluss mit Gitter-Muster; je ein Anbindering an Seitenwand (z = 0) und Gassenwand (z = 4) bei x ≈ 32,4, y 1,7; Wandregal in der Ecke Stirnwand/Seitenwand (x 32,55 … 32,8, z 0,3–1,1, y 1,3) mit 3 bunten Flaschen ohne Etikett (kein Schwamm, kein Schweißmesser: Grundregeln); blauer Eimer (Baustein) in der Ecke (x 32,4 … 32,7, z 0,2–0,5); Schlauch grün in seinem bisherigen Quader | Waschplatz | A | 160 |
| A20 | Fronten und Trennwände: dunklere Rahmenkanten, Sockel- bzw. Trittleiste unten als Tönung in Vertex-Farben | Fronten | A | 0 |
| B1 | Hof: Stapel aus 4 Stroh- und 2 Heuballen (je 0,9 × 0,45 × 0,35 m, `stable-straw`, Heu über Vertex-Farben grüner) im eigenen Mesh `stable-bales` (nicht in `stable-bedding` oder `stable-hay`: das sind Instanzen je Box, die Ballen kämen 8-mal) in drei Lagen bei x −2,09 … −1,08, z 2,65–3,55, bis 1,05 m hoch; Schubkarre mit der Länge entlang z bei x −3,8 … −3,2, z −0,1 … 1,1; 2 Blumenkübel vor dem Eingang im Bild der Eingangs-Kamera (x −0,95 … −0,45, z 0,6–1,05 und 2,95–3,4, 0,55 m hoch); alles außerhalb der freien Hof-Bereiche (Grundregeln); Lage so, dass die Folge-Kamera des Einzugs sie zu Beginn sieht (siehe Kriterien) | Hof | B | 170 |
| B2 | Lichtschein: flacher, additiver Fleck auf dem Gassenboden unter jeder Gassenlampe und vor dem Eingang (y ≤ 0,015, schreibt keine Tiefe) und ein heller Ring an jeder Lampe über 3 m; keine schrägen Lichtbahnen im Raum der Gasse | Gasse | B | 60 |
| C1 | Staubteilchen (40–60 Punkte), langsam treibend im Licht des Eingangs, nur über 2,6 m (y 2,7–3,5) | Gasse vorn, oben | C | 17 |
| C2 | Schlafende Stallkatze auf dem Strohballen-Stapel, zusammengerollt, ohne Bewegung (statisch, Vertex-Farben im Material von `stable-metal`, kein eigener Draw Call) | Hof | C | 70 |
| C3 | Schwalbennest mit Kotbrett unter einem Balken nahe dem Eingang an der Gassenwand (y ≥ 3,0) | Decke | C | 42 |
| C4 | Einzelne Strohhalme flach auf dem Gassenboden vor jeder Tür (y < 0,02) | Gasse | C | 24 |

### Stufen und Materialien
Texturen, Meshes, Draw Calls, Shader-Programme und Obergrenzen: STA-025a, Tabellen „Stufen,
Materialien und Draw Calls (Gesamtplan STA-025a + STA-025b)" und „Budget". Dieses Ticket baut die
Zeilen mit Ticket 025b (`stable-front-decor`, `stable-bales`, `stable-glow`, `stable-dust`, übriges
Dekor in bestehenden Meshes) und erhöht keine Obergrenze. Danach: Draw Calls des Stalls ohne
Pferde, mit laufenden Effekten 20 / 24 / 25 bei Obergrenzen 22 / 26 / 30; Shader-Programme auf
„Niedrig" gleich dem Ausgangswert, auf „Mittel" und „Hoch" Ausgangswert + 1 (`stable-glow`).

| | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| Ausstattung | A | A + B | A + B + C |
| Lichtschein, Bäume im Ausblick, Ballen | – | ja | ja |
| Staubteilchen, Katze, Nest, Halme in der Gasse | – | – | ja |

### Budget
Obergrenzen aus STA-025a (statisch 8 000 / 9 500 / 9 500, gesamt 42 500 / 51 500 / 110 500). Plan
dieses Tickets (Prototyp in der Mini-Spec): statische Dreiecke ≈ 7 790 / ≈ 8 420 / ≈ 8 670,
Reserve ≈ 210 / ≈ 1 080 / ≈ 830.

- Reicht der Plan auf „Niedrig" nicht, wird in dieser Reihenfolge vereinfacht, bis er passt (die
  Obergrenzen werden nicht weiter erhöht): 1. Gassenwand über 2,6 m auf „Niedrig" ohne Zellen (≈ − 26),
  2. Hakenleisten an der Gassenwand mit 2 statt 3 Halftern (≈ − 60), 3. Hufeisen-Ornament auf dem
  Namensschild-Brett erst ab „Mittel" (≈ − 80), 4. Strick der Box-Halfter als ein Streifen
  (≈ − 48), 5. Einstreu-Rand mit 4 statt 8 Flächen je Box (≈ − 64). Die Schnittlinien der
  Lichtflecken am Gassenboden (A1) werden nicht vereinfacht. Was vereinfacht wurde, steht in der
  Mini-Spec. Entscheidung der Fix-Runde (2026-12-06): statt der Schritte 3 bis 5 gelten die
  Formvarianten je Stufe aus der Mini-Spec (Entscheidung „Vereinfachungen auf Niedrig“); die
  Reihenfolge ist damit abgelöst.
- Geometrie: heute 0,29 MiB echt bei 1,5 / 1,75 / 2 MiB angesetzt; die Dekoration (etwa
  0,33 MiB, Float32 ohne Index) passt in den bestehenden Ansatz.

### Feste Kameras für die Bilder
Die festen Kameras `aisle`, `boxes`, `wash`, `entrance`, die Nahansicht `closeShot` und die
Messbilder „Stall ohne Pferde" (A ohne Effekte, B mit allen drei laufenden Effekten) sind in
STA-025a festgelegt (Abschnitt „Feste Kameras für die Bilder"); dieses Ticket nutzt sie
unverändert.

## Akzeptanzkriterien
### Wirkung im Bild
- [x] Für jede der vier festen Kameras (Gassen-Übersicht, Box-Nahansicht, Waschplatz, Eingang) und
  die Nahansicht von Box 2 liegen dem PR je ein Bild auf „Niedrig", „Mittel" und „Hoch" bei, dazu
  dieselben Bilder vom Stand vor STA-025a (Schritt 1 von STA-025a) und vom Stand nach STA-025a und
  die Gassen-Übersicht und der Waschplatz auf „Hoch" mit blockierten Medien (Regel 4). (Nachweis: Bilder `after-b-*` je Kamera und Stufe (mit Dateien) plus `after-b-blk-*` und `after-b-{aisle,wash}-high-blocked.png` (gesperrte Medien), alle in der letzten Fix-Runde (Ränder des Ausblicks, 2026-12-06) am Stand dieses Commits neu erzeugt, Ablage und Zahlen in `docs/specs/pferdestall/STA-025-messwerte.md` (Abschnitt „Gemessene Werte nach STA-025a und nach STA-025b“); die Vorher-Bilder stammen aus STA-025a)
- [x] Die Gassen-Übersicht zeigt auf jeder Stufe: Ziegelsockel mit Abschlussleiste und warmen Putz
  darüber, Fenster mit Rahmen, Sprosse, Fensterbank und Blick nach draußen, Pflaster in der Gasse
  mit Rinne, Holzdecke mit Lichtband und Lampen, an jeder sichtbaren Box ein Namensschild-Brett
  und ein Halfter, an der Gassenwand Feuerlöscher, Stalltafel, Halfterleiste und Werkzeugleiste
  (Regel 4). (Nachweis: Bilder `after-b-aisle-*`; `src/adapters/view3d/stable/stable-scene.test.js` (Block „details of the stable (STA-025b)“), `src/adapters/view3d/stable/props.test.js`, `src/adapters/view3d/stable/decor-plan.test.js` (auch Test „shows the view outside through every window to the fixed cameras“: jeder Strahl der festen Kameras durch ein Fenster trifft einen Ausblick), `src/adapters/view3d/stable/layout.test.js` (Test „joins the views behind the windows without a gap“))
- [x] Im rechten Drittel der Gassen-Übersicht (die frühere leere Wand) ist die Standardabweichung
  der linearen relativen Leuchtdichte über die Pixel mit x ≥ 2/3 der Breite und y zwischen 20 %
  und 80 % der Höhe mindestens doppelt so groß wie der in Schritt 1 von STA-025a gemessene
  Ausgangswert derselben Kamera und Stufe (Zahl in der Mini-Spec), auf jeder Stufe (Regel 4). (Nachweis: Messung in `docs/specs/pferdestall/STA-025-messwerte.md` (Standardabweichung je Stufe, Faktor gegen den Ausgangswert))
- [x] Die Box-Nahansicht zeigt: Rückwand mit Holzverkleidung bis 2,2 m, Boxenfenster mit Blick nach
  draußen über der Kruppe, Boxenlampe, Einstreu mit weichem Rand, Heu sichtbar grüner als die
  Einstreu (Regel 4). (Nachweis: Bilder `after-b-close-*`; `src/adapters/view3d/stable/decor-plan.test.js` (Tests „shows the view outside through every window to the fixed cameras“ und „joins the views behind the box windows without a gap“), `src/adapters/view3d/stable/bedding.test.js` (`cushionGeometry`), `src/adapters/view3d/stable/props.test.js`, `src/adapters/view3d/stable/stable-scene.test.js`)
- [x] Ein Schimmel und ein Palomino heben sich von der Rückwand ab: Die Holzverkleidung im Band
  1,2–2,2 m hinter Kopf und Hals hat als Grundfarbe (Mittel der Textur, linear, mal Vertex-Tönung
  ohne gebackenes Licht) eine lineare relative Leuchtdichte von höchstens 0,178, also mindestens
  0,15 unter der Grundfarbe (`base`) von Palomino (0,328) und Schimmel (0,713), mit und ohne
  Assets (mit `stable-wood` und mit dem Canvas-Holz als Ersatz; Rechnung in der Mini-Spec)
  (Regel 4). (Nachweis: `src/adapters/view3d/stable/props.test.js` (Block „tints of the wood“, mit und ohne Assets); Zahlen in `docs/specs/pferdestall/STA-025-messwerte.md` (Abschnitt zur Holz-Tönung, Band))
- [x] Die Tränken-Ecke bleibt hell: Die nach der Methode der Mini-Spec gemessene Leuchtdichte bei
  (x0 + 0,62; 0,6; −3,35) ist auf jeder Stufe mindestens 0,3, mit und ohne Assets (Regel 15). Koordinator-Entscheid 2026-12-06: A3 (wärmere Stimmung) geht vor A2 (Tränken-Ecke nicht dunkler als nach STA-025a); es gilt das Kriterium ≥ 0,3, Werte im Anhang der Mini-Spec. (Nachweis: Messung je Stufe und mit/ohne Medien (sechs Werte) in `docs/specs/pferdestall/STA-025-messwerte.md` (Abschnitt „Gemessene Werte nach STA-025a und nach STA-025b“, Tränken-Ecke, und „Entscheidungen der Review-Runde 3“); stützend: `src/adapters/view3d/stable/baked-light.test.js` („never below 1 there“), `src/adapters/view3d/stable/props.test.js` (Block „baked light“, innen nie dunkler als ohne Licht; Block „tints of the wood“, Verkleidung))
- [x] Der Waschplatz zeigt: Fliesen bis 1,6 m, Boden mit dunklerem nassem Bereich um den Abfluss,
  Anbinderinge an beiden Seitenwänden und an der Stirnwand, Wandregal mit Flaschen, Eimer, grünen
  Schlauch; keinen Schwamm, kein Schweißmesser und nichts anderes, das wie ein Putzwerkzeug aus
  STA-019 aussieht (Regeln 4, 22). (Nachweis: Bilder `after-b-wash-*` (Waschplatz mit Pferd) und `after-b-wet-*` (Waschplatz ohne Pferd: Wandregal mit Flaschen und Eimer sind dort frei zu sehen); Messung des Rings um den Abfluss gegen den Boden auf jeder Stufe, mit und ohne Medien, im Anhang (Messung des nassen Bereichs um den Abfluss); `src/adapters/view3d/stable/props.test.js` (Block „baked light“, Boden am Abfluss dunkler als 1,5 m entfernt, kein Lichtschein auf dem Waschplatz), `src/adapters/view3d/stable/baked-light.test.js` (nasser Bereich um den Abfluss), `src/adapters/view3d/stable/decor-plan.test.js` (kein Lichtfleck am Boden des Waschplatzes))
- [x] Die Teile der Stufen sind genau die der Tabelle: Ein Test über den Szenengraphen (Zeichenbereich
  bzw. Sichtbarkeit je Stufe) zeigt auf „Niedrig" nur A, auf „Mittel" A + B, auf „Hoch" A + B + C;
  das Eingangs-Bild zeigt auf „Mittel" und „Hoch" Ballen,
  Schubkarre und Blumenkübel, auf „Hoch" zusätzlich die Katze (Regel 9). (Nachweis: `src/adapters/view3d/stable/stable-scene.test.js` (Block „the same parts on every level“, Zeichenbereich je Stufe), `src/adapters/view3d/stable/decor-plan.test.js` (`decorParts`))
- [x] (→ STA-013b, Koordinator-Entscheid 2026-12-06: dort als eigenes Kriterium geführt) Zu Beginn des Einzugs (Folge-Kamera aus STA-013b, die ersten 1,5 s, alle 0,1 s abgetastet)
  liegt auf „Mittel" und „Hoch" mindestens ein Teil von B1 im Bild (Regel 26). (Plan-Anteil: `decor-plan.test.js` (Block „decorParts“, B1 in Sicht); die Abtastung der Folge-Kamera des Einzugs liegt in STA-013b, dort als „Aus STA-025b übernommen“ (→ STA-013b))
- [x] Sicht-Prüfung durch einen frischen Opus-QA-Agenten an den Bildern: Der Stall wirkt wie ein
  gepflegter echter Reitstall, hell, warm und freundlich; die Texturen passen im Stil zu den
  Pferden (glatt, halb-realistisch, keine Foto-Fremdkörper, kein Spielzeug-Look); die Pferde
  bleiben der Blickfang; nichts ragt durch Gitter, Türen oder Wände; keine sichtbaren Kachel-Nähte;
  keine Anlehnung an ein bestimmtes Spiel. Die Abnahme durch den Product Owner an denselben
  Bildern ist eine subjektive Abnahme (Regel 4). (Nachweis: Bilder `after-b-*` und die Sicht-Linse der frischen QA; abschließende Bild-Prüfung nach der letzten Fix-Runde ohne blocker/major, Koordinator 2026-12-06; die Abnahme der Optik macht Zoe am echten Gerät, siehe „Offene Punkte“.)

### Kamera, Treffer und Wege
- [x] Kein Teil steht in der freien Gasse vom Eingang bis zum Waschplatz, auch nicht bei offenen
  Türen; erlaubt sind nur flache Teile unter y 0,02 und Teile über 2,6 m; die bestehende Prüfung
  der freien Gasse schließt alle neuen Teile ein (Regel 22). (Nachweis: `src/adapters/view3d/stable/stable-scene.test.js` (Block „the aisle stays free“), `src/adapters/view3d/stable/decor-plan.test.js` (Block „free spaces“))
- [x] Im Hof liegen alle neuen Teile (B1, Blumenkübel, Hofpflaster als flacher Boden ausgenommen)
  außerhalb der freien Hof-Bereiche: Weg des Einzugs (x −2,5 … 0, z 1,4–2,6, y < 3) und
  Eingangsöffnung (x −0,1 … 0,1, z 0,5–3,5, y < 3) (Test über `decor-plan.js`) (Regeln 22, 26). (Nachweis: `src/adapters/view3d/stable/decor-plan.test.js` (Block „free spaces“, Hof))
- [x] Hinter der Eingangsöffnung endet die Welt für keine Kamera in der Gasse sichtbar: Jeder
  Sichtstrahl aus der Gasse vor Box 1 durch die Öffnung trifft zuerst ein Teil (Hügelwand,
  Flügel, Pflaster, Wiese oder ein Teil des Hofs), und die Schubkarre liegt in keiner Nahansicht
  einer Box (Regeln 4, 22). (Nachweis: `src/adapters/view3d/stable/decor-plan.test.js` (Test „surrounds the opening of the entrance with the view outside“ mit Kameras an der Boxen- und an der Gassenseite und Block „free spaces“, Nah-Kegel), `src/adapters/view3d/stable/layout.test.js` (Flügel nach Norden und Süden, Test „draws the wings with the ridges of the wall of hills“), `src/adapters/view3d/stable/decor.test.js` (Test „lets the hills of the entrance go on round both corners of the yard“), Bilder `after-b-close-1-*`, `after-b-diag-*` und `after-b-diag2-*` (Nahansicht Box 1 und schräge Blicke zum Eingang))
- [x] (→ STA-013a, Körperstellen → STA-014b, Koordinator-Entscheid 2026-12-06: dort als eigenes Kriterium geführt) Aus den Kameras der Gasse und der Nahansicht von STA-013a (für jede Box; Nahansicht für Pferd
  und Pony und für die festen freien Bildbereiche bei 568 × 320 und 1280 × 800) trifft ein
  Sichtstrahl zu jeder Körperstelle, zum Maul, zu Krippe, Tränke, Füllstandsanzeige und Einstreu
  zuerst kein neues Teil; zum Schild-Anker trifft er zuerst kein neues Teil außer dem
  Namensschild-Brett, dessen Vorderseite hinter dem Anker liegt (Regeln 6, 36). (Teil Nachweis: `decor-plan.test.js` (Block „free spaces“, Sichtstrahlen zu Körper und Gitterband) und `placement.test.js` (Block „the name board and the sign anchor of a front“: je Box und je Kamera der Gasse trifft der Strahl zum Schild-Anker zuerst kein neues Teil, hinter dem Anker liegt das Brett; der Anker liegt im Bild des Bretts) prüfen die Sichtstrahlen aus den festen Kameras der Gasse; die Kameras `aisleShot` und `closeShot` für jede Box, Pferd und Pony, beide Auflösungen, hängen an STA-013a, die Sichtstrahlen zu den Körperstellen an STA-014b (→ STA-013a, → STA-014b))
- [x] In der Gassen-Ansicht verdeckt kein neues Teil das Gitterband (1,2–2,2 m) einer Box außer dem
  Namensschild-Brett in seinem Fenster; die Kopf-Umrisse von Pferd und Pony aus den Prüf-Kameras
  bleiben frei (Regel 4). (Nachweis: `src/adapters/view3d/stable/decor-plan.test.js` (Block „free spaces“, Sichtlinien aus den Prüf-Kameras zum Gitterband und zu den Kopf-Umrissen für die festen Teile), `src/adapters/view3d/stable/placement.test.js` (Block „the name board and the sign anchor of a front“: Front-Teile außer dem Brett liegen nie vor dem Anker; Pferd- und Pony-Vertices gegen `decorParts`))
- [x] (→ STA-014a, → STA-014b, Koordinator-Entscheid 2026-12-06: dort als eigenes Kriterium geführt) Die Treffer aus STA-014a und STA-014b sind unverändert: Ihre Tests sind ohne Änderung grün. Kein neues Teil
  schneidet die Treffer-Volumen der Körperstellen, des Mauls, des Streichelns, der Krippe, der
  Tränke und der Einstreu oder die Volumen von Pferd und Pony an ihrem Platz. Teile an der Front
  (Brett, Halfter, Haken, Riegel) dürfen im Treffer-Volumen der Box liegen; ein Tipp dort trifft
  die Box (Regeln 19, 36). (Teil Nachweis: die Tests der Treffer laufen unverändert grün (Gate test), Dekor-Teile liegen nach `placement.test.js` außerhalb der Treffer-Volumen; die Treffer-Probe über die echte Szene gehört für die Box und die Teile an der Front in STA-014a, für die Treffer-Volumen am Pferd in STA-014b (→ STA-014a, → STA-014b))
- [x] (→ STA-014a, → STA-014b, Koordinator-Entscheid 2026-12-06: dort als eigenes Kriterium geführt) Ein Tipp auf ein Dekor-Teil bewirkt nichts Eigenes: Er trifft das, was die Treffer aus STA-014a und STA-014b
  dort ohnehin liefern (Box, Einstreu oder nichts) (Regel 4). (Dekor-Teile sind Teile der festen Meshes ohne eigene Treffer-Kennung (Aufbau in `stable-scene.js`, `buildParts`); das Verhalten eines Tipps gehört in der Gasse zu den Box-Treffern von STA-014a, in der Nahansicht zu den Treffern von STA-014b (→ STA-014a, → STA-014b))
- [x] (→ STA-013b, Koordinator-Entscheid 2026-12-06: dort als eigenes Kriterium geführt) In den Abläufen Trockenführen, Abspritzen und Einzug liegt, alle 0,1 s abgetastet, kein neues
  Teil zwischen Folge-Kamera und Pferd (Lichtschein-Flecken am Boden und Teile über 2,6 m zählen
  mit), und kein Vertex des Pferdes liegt in einem neuen Teil (Regeln 22, 26). (Die Abtastung der Abläufe Trockenführen, Abspritzen und Einzug mit den Folge-Kameras gehört in STA-013b (→ STA-013b))

### Pferd und Pony in der Box
- [x] Krippe, Tränke, Platz von Pferd und Pony, Front, Tür und Schild-Anker haben dieselben Werte wie
  vor diesem Ticket; die Prüfungen aus STA-011 und STA-012, dass Pferd und Pony Heu und Wasser mit
  dem Maul erreichen, sind unverändert grün (Regel 18). (Nachweis: Tests aus STA-011 und STA-012 unverändert grün (Gate test); Werte von Krippe, Tränke, Front und Anker unverändert (`layout.test.js`, `props.test.js`))
- [x] (→ STA-011, Koordinator-Entscheid 2026-12-06: dort als eigenes Kriterium geführt) Beim Fressen und Trinken (Posen aus STA-011) liegt kein Vertex von Pferd oder Pony in einem
  neuen Teil; das Pony erreicht die Tränke wie vorher (Regel 18). (Teil Nachweis: kein neues Teil im Kopf-Bereich und am Platz (`placement.test.js`); die Posen von Fressen und Trinken aus STA-011 gehören in STA-011 (→ STA-011))
- [x] (→ STA-013b, Koordinator-Entscheid 2026-12-06: dort als eigenes Kriterium geführt) Ruhig am Platz, beim Wenden und Hinausführen aus der Box (Wege aus STA-013b) und auf dem
  Waschplatz liegt kein Vertex von Pferd oder Pony in einem neuen Teil (Regeln 19, 22). (Die Wege aus STA-013b (Wenden, Hinausführen) und der Waschplatz mit den Pferde-Vertices gehören in STA-013b (→ STA-013b))
- [x] Im Inneren jeder Box steht nichts Neues auf dem Boden und nichts im Kopf-Bereich; Wand-Teile
  innen sind bündig (höchstens 3 cm) oder liegen über 2,4 m (Regeln 18, 21). (Nachweis: `src/adapters/view3d/stable/decor-plan.test.js` (`partViolations`, Block „free spaces“: Boden, Kopf-Bereich, Bündigkeit höchstens 3 cm, Wand-Teile über 2,4 m), `src/adapters/view3d/stable/placement.test.js` (kein Vertex von Pferd und Pony in einem Dekor-Teil))
- [x] Die Prüfungen aus STA-012 zum Blick in die Box (Krippe, Tränke, Einstreu-Ecken, Seiten- und
  Rückwand, Füllstand) und zu Krippe und Tränke, die das Pferd nicht verdeckt, sind unverändert
  grün (Regeln 6, 15). (Nachweis: Tests aus STA-012 zum Blick in die Box grün (Gate test); geändert ist nur die Lage der Einstreu-Ziele in „shows the inside of a box without its front, from the aisle“ (Ziele auf der Oberfläche des Kissens, die Ecken auch 0,1 m von den Wänden), siehe Anhang „Geänderte Test-Erwartungen“)
- [x] Die drei Zustände der Box sind mit dem neuen Rand weiter auf einen Blick zu unterscheiden; die
  Tests der Einstreu aus STA-012 zu Leuchtdichte und Mist sind unverändert grün, die Prüfung der
  Höhe gilt weiter für die Fläche innerhalb des Rands; ein Wechsel zeigt den Rand passend zum
  Zustand (Regel 21). (Nachweis: `src/adapters/view3d/stable/bedding.test.js` (Block „cushionGeometry“, Höhe innerhalb des Rands, Zustand passend zum Rand); Tests zu Leuchtdichte und Mist unverändert)

### Namensschilder
- [x] An jeder der 8 Boxen hängt ein Namensschild-Brett mit der Mitte am Schild-Anker, an derselben
  Stelle relativ zur Box (auch an Box 1 und Box 8), innerhalb x0+0,40 bis x0+0,70 und y 1,90 bis
  2,12, Vorderseite hinter dem Anker (z < 0,10) (Regel 4). (Nachweis: `src/adapters/view3d/stable/decor.test.js` (Block „front decoration“), `src/adapters/view3d/stable/decor-plan.test.js` (Block „front decoration“))
- [x] Das Brett trägt in 3D keine Schrift, keine Buchstaben und keine Ziffern; keine Textur der
  Szene enthält Schrift (Regel 4). (Nachweis: `src/adapters/view3d/stable/decor.test.js` und `src/adapters/view3d/stable/stable-scene.test.js` (keine Schrift am Brett, keine Textur mit Schrift, Datei-Test `tests/build/asset-files.test.js` unverändert))
- [x] (→ STA-016a, Koordinator-Entscheid 2026-12-06: dort als eigenes Kriterium geführt) An einer belegten Box zeigt das Schild den Namen des Pferdes: In der Gassen-Ansicht liegt die
  Mitte des Namens-Schilds aus STA-016a innerhalb des Bildes des Bretts, an allen 8 Boxen, auch nach
  einer Namensänderung und nach einem Sprachwechsel (Regel 4). (Das Brett liegt am Anker (`decor-plan.test.js`); dass die Mitte des DOM-Namens im Bild des Bretts liegt, gehört zu den Schildern in STA-016a (→ STA-016a))
- [x] An einer freien Box steht kein Name auf dem Brett; das Brett bleibt leer, Symbol und Text der
  Bedingung aus STA-016a sind unverändert (Regel 5). (Nachweis: `src/adapters/view3d/stable/decor.test.js` und `src/adapters/view3d/stable/stable-scene.test.js` (Brett ohne Inhalt, Ausstattung unabhängig von der Belegung))
- [x] Brett, Halfter, Haken und Türriegel blenden mit der Front aus und wieder ein, auch während
  eines Übergangs; bei ausgeblendeter Front ist von ihnen nichts gezeichnet (Regel 6). (Nachweis: `src/adapters/view3d/stable/stable-scene.test.js` (Block „decoration of the fronts“, Ein- und Ausblenden mit der Front, auch im Übergang); Instanz-Patch `src/adapters/view3d/stable/props.test.js`)

### Gleich für alle Boxen
- [x] Die Ausstattung einer Box ist an belegter und freier Box gleich und ändert sich beim Einzug
  nicht; sie hängt nur von der Box-Nummer ab (Regeln 5, 26). (Nachweis: `src/adapters/view3d/stable/stable-scene.test.js` und `src/adapters/view3d/stable/decor-plan.test.js` (nur von der Box-Nummer abhängig))
- [x] Halfter-Farbe (Unit-Tests): Das Halfter von Box b trägt die Akzentfarbe b aus der festen Liste
  von 8 (über `aTint` und `aTintMask`); Brett, Haken und Riegel tragen ihre eigenen Vertex-Farben
  ohne Tönung; alle Reveal-Materialien haben weiter den Programm-Schlüssel `REVEAL_KEY`, jedes Mesh
  mit Reveal-Material hat `aTint` und `aTintMask` als eigene Attribute, und der Reveal-Patch passt
  weiter auf den echten Lambert-Shader von three (Test aus STA-012 erweitert) (Regeln 4, 9). (Nachweis: `src/adapters/view3d/stable/props.test.js` (Block „tint of the front decoration on the real Lambert shader“, `REVEAL_KEY`), `src/adapters/view3d/stable/stable-scene.test.js` (Block „decoration of the fronts“: jedes Mesh mit Reveal-Material hat `aTint` (instanziert, Größe 3, je Instanz) und `aTintMask` (je Vertex) als eigene Attribute, weiß und 0 außer an `stable-front-decor`), `src/adapters/view3d/stable/decor.test.js`)
- [x] In und an keiner Box gibt es Heu außerhalb der Krippe, Wasser außerhalb der Tränke, Futter,
  Decke, Sattel, Zaum, Putzwerkzeug oder Mistgabel als Dekoration (Regeln 15, 18). (Nachweis: `src/adapters/view3d/stable/decor-plan.test.js` und `src/adapters/view3d/stable/decor.test.js` (Liste der Teile ohne Heu, Wasser, Futter, Decke, Sattel, Zaum, Putzwerkzeug, Mistgabel))
- [x] (→ STA-013a, Koordinator-Entscheid 2026-12-06: dort als eigenes Kriterium geführt) Werkzeugleiste (A16, Lücke 4) und Ballen (B1) liegen in keiner Nahansicht einer Box im Bild:
  Für jede Box, Pferd und Pony, 568 × 320 und 1280 × 800 liegt kein Vertex dieser Teile im
  Sichtkegel von `closeShot` (Test) (Regeln 4, 18). (Teil Nachweis: Werkzeugleiste und Ballen liegen nach `decor-plan.test.js` außerhalb der Box-Nahansicht-Volumen; der Test mit dem Sichtkegel von `closeShot` hängt an STA-013a (→ STA-013a))
- [x] Derselbe Seed ergibt mit und ohne Assets dieselben zufallsgesteuerten Teile: Heu, Halme,
  Mist und die Canvas-Texturen Holz und Stroh (Unit-Test; die Dekoration nutzt nur feste Werte
  nach Box- bzw. Lücken-Nummer oder einen abgeleiteten Seed und verschiebt die Zufallsfolge nicht)
  (Regel 4). (Nachweis: `src/adapters/view3d/stable/stable-scene.test.js` (Block „texture files and stand-ins“ und „details“, gleicher Seed mit und ohne Assets), `src/adapters/view3d/stable/decor.test.js` (Zufallsfolge unverändert))

### Licht
- [x] Weiterhin keine Echtzeit-Schatten, keine Punktlichter, kein Nebel, keine Normal-Karten, keine
  Umgebungs-Karte; die Bestrahlung jeder Seite (±X, +Y, ±Z) ist mindestens 0,55 der hellsten
  (Regel 9). (Nachweis: `src/adapters/view3d/stable/stable-scene.test.js` (Block „light“: keine Schatten, Punktlichter, Nebel, Umgebungs-Karte; Bestrahlung je Seite mindestens 0,55 der hellsten))
- [x] Gebackenes Licht an den gebauten Meshes (Unit-Test über die Vertex-Farben nach dem Aufbau;
  jeder geprüfte Punkt ist ein Vertex des Meshes, nicht interpoliert; verglichen wird die
  Leuchtdichte der Vertex-Farbe): Am Gassenboden (`stable-paving`) ist der Vertex (x0 + 1,8; 0;
  2,0) unter jeder der 4 Gassenlampen über dem Gassenboden (Box 1, 3, 5, 7) heller als der Vertex
  (x0 + 1,8; 0; 2,0) auf halbem Weg zur nächsten Lampe (Box 2, 4, 6); der Vertex (x0 + 1,8; 0; 3,6)
  vor jedem der 8 Gassenfenster über dem Gassenboden ist heller als der Vertex (x0; 0; 3,6)
  zwischen zwei Fenstern; die Vertices auf den Kanten Boden/Wand (z = 0 und z = 4) sind dunkler als
  der Vertex derselben Spalte bei z = 2,0. An der Gassenwand (`stable-brick` unten,
  `stable-shell` oben) sind die Vertices der Kanten zu Boden und Decke dunkler als die Vertices
  derselben Spalte bei y = 1,5 (Regel 4). (Nachweis: `src/adapters/view3d/stable/baked-light.test.js` (`bakedLight`) und `src/adapters/view3d/stable/props.test.js` (Block „baked light“, Vertex-Farben der gebauten Meshes; Block „the wall of the aisle on low/medium“ für den Fuß des Ziegelsockels und die Deckenkante gegen den Putz bei y = 1,5; Vergleichsbasis im Anhang))
- [x] Die Schnittlinien aus A1 liegen in den gebauten Meshes vor: Der Gassenboden hat Vertices an
  jedem x0, jedem x0 + 1,8 und an z 0; 0,3; 2,0; 3,6; 4,0 (Unit-Test über `gridCells` und das
  gebaute Mesh) (Regel 4). (Nachweis: `src/adapters/view3d/stable/baked-light.test.js` (`gridCells`) und `src/adapters/view3d/stable/props.test.js` (Block „cells“, Vertices am gebauten Mesh))

### Stufen, Budget, Speicher
- [x] Auf jeder Stufe gelten die Obergrenzen aus STA-025a unverändert (`STABLE_LIMITS` nicht
  geändert): statische Dreiecke höchstens 8 000 / 9 500 / 9 500, Draw Calls des Stalls ohne Pferde
  höchstens 22 / 26 / 30 mit laufenden Effekten, auch mit ausgeblendeter, halb ausgeblendeter
  Front und offener Tür, mit und ohne Assets (Node-Tests in `stable-budget.test.js`) (Regel 9). (Nachweis: `src/adapters/view3d/stable/stable-budget.test.js` (Block „the real stable scene“); `STABLE_LIMITS` unverändert; Zahlen in `docs/specs/pferdestall/STA-025-messwerte.md` (Abschnitte zu statischen Dreiecken und Draw Calls, Stand der letzten Review-Runde))
- [x] Stall und acht Pferde in jeder Belegung und mit jeder Box vor der Kamera bleiben unter
  42 500 / 51 500 / 110 500 Dreiecken (Regel 9). (Nachweis: `src/adapters/view3d/stable/stable-budget.test.js` (Stall plus acht Pferde unter den Obergrenzen))
- [x] (→ STA-024, Koordinator-Entscheid 2026-12-06: dort als eigenes Kriterium geführt) Im Browser (Smoke `stable-details.spec.js` über die Prüf-Seite, vier feste Kameras, jede
  Stufe, mit und ohne blockierte Medien): Messbild A ≤ `STABLE_LIMITS[level].staticTriangles`,
  Messbild B ≤ `STABLE_LIMITS[level].drawCalls`, Bild mit Beispiel-Bestand ≤
  `STABLE_LIMITS[level].triangles`; die Zahl der Shader-Programme ist auf „Niedrig" höchstens der
  Ausgangswert aus Schritt 1 von STA-025a, auf „Mittel" und „Hoch" höchstens Ausgangswert + 1. Für
  die Draw Calls von Stall und Pferden zusammen gibt es keine eigene Obergrenze; alle Werte stehen
  in der Mini-Spec (Regel 9). (Teil Nachweis: `tests/smoke/stable-details.spec.js` D2 und D4 (kein GPU-Rest, Kontext-Verlust) und `tests/smoke/stable-assets.spec.js` A1 (je Stufe, Programme im Budget, ruhige Konsole) und A3 (je Stufe, blockierte Medien gleiche Geometrien und Programme); die früheren D1 und D3 sind seit 2026-12-08 in A1 und A3 aufgegangen; der Smoke je fester Kamera (`shot`) hängt an STA-024 (→ STA-024))
- [x] Die Speicher-Abschätzung des Stalls bleibt auf jeder Stufe und für jedes Ergebnis der
  Anpassung an die Speicher-Grenze des Geräts höchstens so groß wie die des Reitplatzes; die echte
  Geometrie mit der Dekoration bleibt im angesetzten Anteil (Regel 9). (Nachweis: `src/adapters/view3d/stable/stable-budget.test.js` (Block „the stable never needs more memory than the arena“), Zahlen in `docs/specs/pferdestall/STA-025-messwerte.md`)
- [x] Welche Teile auf „Niedrig" vereinfacht wurden (Liste in „Budget"), steht mit den gemessenen
  Dreiecken in der Mini-Spec (Regel 9). (Nachweis: `docs/specs/pferdestall/STA-025-messwerte.md` (Abschnitt „Vereinfachungen auf Niedrig“ die Abschnitte „Entscheidungen der Review-Runde 1“ bis „4“ und „… der abschließenden Fix-Runde“ sowie die Mini-Spec, Entscheidung „Vereinfachungen auf Niedrig“))
- [x] Ohne Assets (Unit-Test): `createStableScene` mit `assets = null` und `loadTier = null` baut
  den vollständigen Stall dieses Tickets (alle Dekor-Teile der Stufe, Raster, gebackenes Licht,
  Fenster, Lampen, Einstreu-Rand; dieselben Meshes und Dreiecke wie mit Assets), jede Fläche mit
  ihrer Ersatz-Textur (Regel 10). (Nachweis: `src/adapters/view3d/stable/stable-scene.test.js` (Block „texture files and stand-ins“, `assets = null`))
- [x] Bestehende Tests: Die Tests aus STA-012 bis STA-014 und STA-025a sind grün. Angepasst werden
  nur die Erwartungen, die dieses Ticket mit Absicht ändert: die Dreiecke je Mesh von
  `stable-shell`, `stable-wood`, `stable-paving`, `stable-brick`, `stable-tiles`, `stable-rubber`
  und `stable-lamps` (Raster, Fensteröffnungen, Lampen-Umbau, Decke nach `stable-wood`), die
  Geometrie der Einstreu (Rand) und die Liste der Meshes und Attribute (neue Meshes, `aTint`,
  `aTintMask`). Kein Test wird abgeschwächt; die Liste der geänderten Erwartungen steht in der
  Mini-Spec (Regeln 4, 9). (Nachweis: `docs/specs/pferdestall/STA-025-messwerte.md` (Abschnitt „Geänderte Test-Erwartungen“, STA-025b-Liste); kein Test abgeschwächt, geänderte Erwartungen und ein angehobener Test-Timeout stehen dort mit alt → neu und Grund)

### Bausteine
- [x] Halfter mit Strick, Namensschild-Brett, Eimer, Heuballen, Strohballen und Schubkarre lassen
  sich einzeln als Baustein erzeugen, haben die Maße aus der Liste, tragen keinen Zustand und
  lassen sich wieder freigeben (Regeln 4, 21). (Nachweis: `src/adapters/view3d/stable/decor.test.js` (Block „building blocks“: Maße, kein Zustand, `dispose`))

## Offene Punkte

(Nur blocker und major blockieren; alles Weitere steht hier, Entscheidung 2026-12-06.)

- ~~Koordinator-Entscheid 2026-12-06: nach 4 Review-Runden eine abschließende Fix-Runde mit frischer QA.~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-06 im Ticket-Text)
- ~~Koordinator-Entscheid 2026-12-06: A3 (wärmere Stimmung) geht vor A2 (Tränken-Ecke nicht dunkler als
  nach STA-025a); es gilt das Kriterium ≥ 0,3. Werte im Anhang der Mini-Spec.~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-06; Werte im Anhang der Mini-Spec)
- Abnahme der Optik: Zoe prüft den Stall am echten Tablet (Stil, Wärme, Pferde als Blickfang); Optik
  und Geschmacksfragen blockieren das Ticket nicht. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- Optische Feinheit: Das Rinnengitter (`gutterGrate` in `decor-plan.js`, `grateShape` in `decor.js`)
  wirkt wie eine gestrichelte Straßenmarkierung; nicht geändert, Zoe entscheidet am Gerät. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- Offene Befunde aus den Review-Runden 1 bis 4 und der abschließenden Fix-Runde (medium und
  kleiner, Stand 2026-12-06; Entscheidungen und Versuche je Runde in
  `docs/specs/pferdestall/STA-025-messwerte.md`, Abschnitte „Entscheidungen der Review-Runde 1“ bis
  „4“ und „… der abschließenden Fix-Runde“):
  - `props.js` (Trennwand-Rahmen, A20): keine Trittleiste an den Trennwänden (Vereinfachung gegenüber
    A20, Runde 1). Entschieden 2026-12-09: keine Trittleiste (Dreiecksbudget „Hoch“ ist nahezu
    ausgeschöpft: `stable-budget.test.js`, Block „the real stable scene“).
  - ~~Boxenlicht, Tränken-Ecke (A2 gegen A3): etwas dunkler als nach STA-025a, Kriterium ≥ 0,3 hält
    (Runden 2 und 3, Koordinator-Entscheid oben).~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-06 im Ticket-Text, Kriterium ≥ 0,3 hält)
  - ~~`decor-plan.js` (`gutterGrate`, A4): auf „Niedrig“ nur der graue Streifen (Runde 3).~~ erledigt vor 2026-12-09 (Nachweis: Stufen-Vereinfachung angenommen, auf „Niedrig“ nur der graue Streifen)
  - `decor-plan.js` (Wandregal und Eimer, A19): hinter dem Pferd in der Kamera `wash` kaum zu sehen,
    Beleg ist das Bild ohne Pferd (Runde 3). – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
  - ~~`props.js` / `layout.js` (Raster): obere Rückwand und Ziegelsockel von Eingang und Endwand sind
    nicht gerastert (Runde 3).~~ Erledigt 2026-12-09 (Nachweis: `layout.test.js`, Test „cuts the upper
    rear wall and the plinths of the entrance and of the end wall into cells of the baked light“;
    Budget: `stable-budget.test.js`, Block „the real stable scene“).
  - ~~`decor.js` (`treeShape`) und `decor-plan.js` (`entrance.tree.*`): die Bäume im Ausblick wirken wie
    Kugeln auf langem Stab und stehen am Rand des Pflasters; Vorschlag: kürzerer, dickerer Stamm,
    zwei bis drei Kronen, Bäume auf das Hügelband (Zoe entscheidet).~~ Erledigt 2026-12-09 (Nachweis:
    `decor.test.js`, Tests „draws the near trees of the yard with a short, thick trunk and three
    crowns, on the hills“ und „makes the crown of a tree more than half of its height“; die Optik
    nimmt Zoe am Gerät ab).
  - ~~`decor.js` (`catShape`): die Katze wirkt klein und eher wie ein Fuchs; Vorschlag: größer, runder
    eingerollt mit dem Schwanz um den Körper, zweifarbig (Zoe entscheidet).~~ Erledigt 2026-12-09
    (Nachweis: `decor.test.js`, Test „makes the cat big and round, with a white patch on its back and
    its tail round its body“).
  - ~~`decor.js` (`nestShape`): das Schwalbennest wirkt wie eine Tasse auf einem Brett; Vorschlag:
    dunklere, rauere Halbschale dicht unter dem Balken, Brett tiefer.~~ Erledigt 2026-12-09 (Nachweis:
    `decor.test.js`, Test „draws the nest as a dark, rough bowl that reaches the top of its part over
    a small, dark board“; gilt auch für den Punkt „dunkles Brett“ unten).
  - ~~`decor.js` (`planterShape`): die Pflanzen wirken aus dem Eingang wie grüne Pyramiden; Vorschlag:
    weniger, größere Blüten über dem Laub oder ein rundlicher Busch.~~ Erledigt 2026-12-09 (Nachweis:
    `decor.test.js`, Test „makes the flower pot a round bush with a few big blossoms“).
- Koordinator-Entscheid 2026-12-06: Nach Runde 4 und zwei abschließenden Fix-Runden stehen die
  übrigen medium- und kleineren Befunde hier und werden in STA-025b nicht mehr behoben:
  - ~~Holz-Band (A11): mit gebackenem Licht etwas heller als die Obergrenze des Bands ohne Licht;
    angenommen, Schimmel und Palomino heben sich weiter ab (Werte im Anhang der Mini-Spec).~~ erledigt vor 2026-12-09 (Nachweis: angenommen, Werte im Anhang der Mini-Spec)
  - ~~Licht-Test (`stable-scene.test.js`): prüft `STABLE_LIGHTS` nur noch über Regeln (Himmel warm,
    Aufhelllicht kühl, Umgebung < 0,5), nicht mehr über feste Werte.~~ erledigt vor 2026-12-09 (Nachweis: angenommen, der Test prüft `STABLE_LIGHTS` über Regeln)
  - Ziel-Tönungen von Decke und Balken (A6): der Test prüft sie mittelbar über Tönung × Mittel der
    Holz-Textur, nicht an den gezeichneten Pixeln. Offen, geprüft 2026-12-09: Der Canvas-Ersatz der
    Unit-Tests (`tests/support/fake-canvas.js`) zeichnet keine Pixel; ein Pixel-Test bräuchte einen
    echten Canvas (Browser). Gemessen 2026-12-09 in Chromium (Skript im Scratchpad, kein bleibender
    Test): das gezeichnete Holz ist etwas dunkler als der angenommene Mittelwert, das Stroh etwas
    heller; die Ziele sind damit leicht zu hoch angesetzt, die Tests (≥ 0,7 × Ziel) bleiben gültig
    (Zahlen im Anhang der Mini-Spec, Abschnitt „Gezeichnetes Holz und Stroh“). Ein bleibender
    Browser-Test dafür lohnt nicht.
  - Hinweis (2026-12-09): Auf „Hoch“ sind nur noch wenige Dutzend Dreiecke bis zur Grenze frei (Zahl im Anhang der Mini-Spec, Abschnitt „Dreiecks-Reserve“); jede weitere Ausstattung braucht zuerst Budget.
  - ~~Dreiecks-Reserve auf „Hoch“ fast aufgebraucht: die folgenden Tickets mit Änderungen in
    `view3d/stable` (STA-013a, STA-016a, STA-020) müssen in `STABLE_LIMITS` bleiben (auch als
    Constraint in der Architektur, „Vorgezogene Umsetzung“).~~ erledigt vor 2026-12-09 (Nachweis: Constraint in der Architektur „Vorgezogene Umsetzung“; `stable-budget.test.js` hält `STABLE_LIMITS` ein)
  - ~~Stufen-Regeln verteilt auf `layout.js` (`ridges`, Raster-Schritte), `decor-plan.js`
    (`levelPart`, Prios) und `stable-scene.js` (Sichtbarkeit der Meshes); ein gemeinsamer Ort wäre
    übersichtlicher.~~ Erledigt 2026-12-09 (Nachweis: `stable-levels.js` mit der Tabelle
    `STABLE_LEVELS`, `stable-levels.test.js`; `layout.js`, `decor-plan.js` und die Staub-Sichtbarkeit
    in `stable-scene.js` lesen daraus).
  - ~~API nur für Tests: `bake: false` (`props.js`) und `frontDecorParts()` (`decor-plan.js`).~~
    Erledigt 2026-12-09 (Nachweis: beide als `@internal` gekennzeichnet; `frontDecorParts()` liest
    auch die Prüf-Seite `horse/care-check.js`, es bleibt daher in `decor-plan.js`).
  - Halfter an der Front wirkt aus der Entfernung wie ein Verbotsschild (Zoe entscheidet am Gerät). – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
  - ~~Lange Doku-Kommentare in den Köpfen von `layout.js`, `decor.js` und `stable-scene.js`.~~
    erledigt 2026-12-09: Die Köpfe von `stable-scene.js` und `layout.js` nennen nur noch die
    Schnittstelle, Begründungen stehen in den Mini-Specs; der Kopf von `decor.js` ist kurz und bleibt
    so (Zeilenzahlen im Anhang der Mini-Spec, Abschnitt „Datei-Köpfe“).
- ~~Eimer, Feuerlöscher und Leuchten bleiben prozedural (Modell-Pfad: STA-026). Das Aufräumen der
  gemeinsamen Quad-Hilfen in `decor.js` ist erledigt (`rect` und `frame` im Builder, Fix-Runde).~~ erledigt vor 2026-12-09 (Nachweis: Information; Modell-Pfad in STA-026, `rect` und `frame` im Builder von `decor.js`)

- Koordinator-Entscheid 2026-12-06, Ergebnis der abschließenden Bild-Prüfung (nur medium und kleiner, nicht in STA-025b behoben; Optik entscheidet Zoe am Gerät):
  - ~~Schmaler Streifen Ausblick zwischen Fensterrahmen und Laibung, wenn ein Gassenfenster schräg gesehen wird.~~
    Erledigt 2026-12-09 (Nachweis: `decor-plan.test.js`, Test „lets the frame of a window of the aisle
    go through the whole wall“).
  - ~~Benachbarte Gassenfenster zeigen denselben Baum gespiegelt; der Ausblick wirkt wiederholt.~~
    Erledigt 2026-12-09 (Nachweis: `decor-plan.test.js`, Test „shows another tree at every window of
    the aisle“).
  - ~~Auf „Niedrig" endet das nahe Hügelband am Anfang des Hof-Flügels in einem spitzen Keil.~~
    Erledigt 2026-12-09 (Befund im Chromium-Bild, Kamera schräg aus dem Eingang nach Norden: Die
    Flügel der Hügel und die Wiese endeten an der Gebäudeecke, dahinter blitzte der Hintergrund als
    Keil auf; Flügel und Wiese (`yard.meadow.north/south`) reichen jetzt bis x 3. Nachweis: `layout.test.js`, Test „lets both
    wings of the view reach past the corner of the building“, `decor-plan.test.js`, Test „lets the
    meadow of the yard run on past the corners of the building“; die Bäume des Hofs stehen jetzt ab 0,4 m
    auf dem Hügelband).
  - ~~Die Fliesen der Waschecke heben sich kaum von der Wand ab; ihre Kante liegt knapp unter dem Fensterbrett.~~
    Erledigt 2026-12-09 (Nachweis: `layout.test.js`, Test „ends the band of tiles at the sill of the
    window of the wash bay, 10 cm lower than before“; Ton der Fliesen kühler, `props.js` `TILES`; die
    Fugen der Textur-Datei sind unverändert).
  - ~~Das Schwalbennest (nur „Hoch") wirkt wie ein kleines dunkles Brett.~~ Erledigt 2026-12-09
    (Nachweis: siehe `nestShape` oben).

## Links
- Konzept: [../concept.md](../concept.md) Regel 4 (ergänzt um die Ausstattung als Dekoration),
  Regeln 5, 6, 9, 10, 15, 18, 19, 21, 22, 26, 36; Nicht-Ziele (kein Weide- und Koppelbereich, kein
  Tierarzt, kein Hufschmied)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Leitideen" (4), „Stall-Szene (`view3d/stable/`)" (Tabelle „Darstellungs-Stufen",
  Festlegungen zur Stall-Szene), „Freie Assets", „Oberfläche" (Box-Schilder als DOM), „Tests",
  „Entscheidungen", „Umsetzungswellen und Datei-Ownership"
- Mini-Specs: [../../../specs/pferdestall/STA-025-stall-details.md](../../../specs/pferdestall/STA-025-stall-details.md)
  (Messwerte, Holz-Tönungen, Prototyp der Zählung, Ausgangswerte),
  [../../../specs/pferdestall/STA-012-stall-szene.md](../../../specs/pferdestall/STA-012-stall-szene.md)
  (Punkt „Ab STA-025a und STA-025b")
- Vorgänger: [STA-025a](STA-025a-web-asset-weg.md) (Asset-Weg, Texturen, Obergrenzen, feste
  Kameras, Ausgangswerte), STA-012 (Szene, Layout, Budget), STA-011 (Erreichen von Krippe und
  Tränke mit Bewegung), STA-013a und STA-013b (Kamera, Abläufe, Bestand, Prüf-Seite), STA-014a und STA-014b
  (Treffer), STA-016a (Box-Schilder als DOM), STA-019 (die sechs Putzwerkzeuge, die keine Dekoration zeigt)
- Folge-Ticket (Entwurf): [STA-026](STA-026-web-modell-pfad.md) (Modell-Pfad für freie 3D-Modelle)
- Nachfolger: STA-018, STA-019, STA-020, STA-021 (hängen von STA-025b ab), STA-024 (Budget-Test mit
  echten Werten von Decke, Sattel und Zaum gegen die Obergrenzen; Sicht-QA und Messung am Gerät)

## Definition of Ready
- [x] Ziel klar, nutzersichtbares Ergebnis benannt
- [x] Fachlichkeit geplant; UI designt oder "kein UI"
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [x] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand (nach Ticket-Review Runde 2 neu
  bewertet: Konzept-Regel 4 auch am Waschplatz eingehalten, kein Schwamm, kein Schweißmesser;
  jedes Dekor-Teil hat ein Mesh mit gezähltem Draw Call und ein Material mit benanntem Programm,
  Ballen im eigenen Mesh, Katze statisch, Halfter-Farbe über den Reveal-Patch; `test-hooks.js` und
  `main.js` bleiben unverändert)
- [x] Akzeptanzkriterien einzeln prüfbar (nach Runde 2 neu bewertet: Licht an den Vertex-Farben
  der gebauten Meshes mit Schnittlinien an den Lichtflecken; geänderte Test-Erwartungen benannt;
  „ohne Assets" heißt vollständiger Stall mit Ersatz-Texturen)
- [x] Abhängigkeiten benannt, passend zu depends_on
- [x] Aufwand geschätzt (L: Ausstattung, Licht und Einstreu-Rand auf dem Asset-Weg aus STA-025a)

## Definition of Done
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Übergaben an STA-011, STA-013a, STA-013b, STA-014a, STA-014b, STA-016a und STA-024 sind dort als Kriterien eingetragen; Zoes Abnahme der Optik am Gerät steht unter „Offene Punkte“)
- [x] Quality Gates grün, Review ohne blocker/major (Koordinator 2026-12-06: abschließende Bild-Prüfung nach der letzten Fix-Runde ohne blocker/major; alle fünf Gates grün)
- [x] Konzept/Doku nachgezogen (Nachweis: `docs/features/pferdestall/concept.md` (Regel 4, Änderungseintrag 2026-12-06 nennt STA-025b), `docs/specs/pferdestall/architecture.md` (Umsetzungswellen, `layout.js` in STA-025b), `docs/specs/pferdestall/STA-025-stall-details.md` und `docs/specs/pferdestall/STA-025-messwerte.md` (Messwerte, Entscheidungen der Review-Runden, geänderte Test-Erwartungen), Übergaben in den Tickets STA-011, STA-013a, STA-013b, STA-014a, STA-014b, STA-016a und STA-024)
- [ ] PR/MR gemerged

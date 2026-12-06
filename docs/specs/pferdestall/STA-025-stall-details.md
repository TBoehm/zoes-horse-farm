# STA-025 – Stall-Details (Mini-Spec, Planungsstand)

Ticket: `docs/features/pferdestall/tasks/STA-025-web-stall-details.md` · Welle 3 (nach STA-016,
parallel zu STA-017). Diese Datei legt die Planung an: Sie hält die Messwerte und Methoden der
Planung fest, damit sie ohne den Scratch-Ordner der Planung nachvollziehbar sind, den Prototyp
der Dreiecks-Zählung und die Prüfung der freien Assets (Entscheidung des Product Owners vom
2026-12-06, Architektur „Freie Assets"). Die Umsetzung ergänzt Outcome, Scope, Constraints, Files, Tasks und
Verification nach dem Muster der übrigen Mini-Specs und trägt in Schritt 1 die Ausgangswerte ein
(Abschnitt „Ausgangswerte"). `Rn` = Regel im Stall-Konzept.

## Messwerte der Planung

Gemessen am Stand `096735b` (nur STA-012 und STA-015 umgesetzt) in Node: echte Module, falsche
Canvas aus `tests/support/fake-canvas.js`, Zählung mit `tests/support/scene-stats.js` (zählt
`InstancedMesh` mit `count × Dreiecke`, auch verborgene Instanzen mit Null-Matrix; Punkte als
Anzahl / 3). Nach STA-013, STA-014 und STA-016 sind die Werte in Schritt 1 der Umsetzung neu zu
messen; weichen sie ab, gelten die neuen und werden hier nachgetragen.

| Stufe | statische Dreiecke | Obergrenze heute | mit allen drei Effekten | Draw Calls des Stalls ohne Pferde, ohne / mit Effekten | echte Geometrie und Puffer | `STABLE_STATIC_MB` |
| --- | --- | --- | --- | --- | --- | --- |
| Niedrig | 5 470 | 5 500 | 5 494 | 16 / 17 | 0,288 MiB | 1,5 |
| Mittel | 5 534 | 8 000 | 5 558 | 16 / 17 | 0,293 MiB | 1,75 |
| Hoch | 5 630 | 9 000 | 5 654 | 16 / 17 | 0,299 MiB | 2,0 |

- Dreiecke je Mesh (Niedrig): shell 252 (11 Quader zu 12 Dreiecken für Boden, Decke, obere
  Rückwand, Gassenwand, zwei Waschplatz-Wände, drei Eingangs-Teile, Endwand, Waschplatz-Boden; dazu
  10 Balken zu 12), wood 264, metal 1 114 (davon Trennwand-Stäbe 7 × 23 × 6 = 966), lamps 168
  (5 Lampen und 9 Fenster zu 12), front-wood 160, door 368, bars 1 152, rails 448, manger 224,
  hay 360, trough 448, water 80, bedding 96, manure 240, straw 96 / 160 / 256 (Stufe).
- Ungünstigste Belegung mit 8 Pferden (`horseLoad(stableHorses(…))` über alle Mischungen von Pferd
  und Pony und alle Fokus-Boxen, mit `GEAR_ALLOWANCE`): 34 016 / 41 344 / 100 626 Dreiecke. Abstand
  zwischen Stall-Obergrenze plus Pferden und Gesamt-Obergrenze: 40 000 − 34 016 − 5 500 = 484,
  50 000 − 41 344 − 8 000 = 656, 110 000 − 100 626 − 9 000 = 374. Diesen Abstand brauchen STA-013
  (Schatten-Fleck) und STA-024 (echte Werte von Decke, Sattel, Zaum); STA-025 hebt deshalb die
  Gesamt-Obergrenze genau um die Anhebung der Stall-Obergrenze.
- Speicher: kleinster Abstand `estimateGpuMemoryMB(reitplatz) − estimateStableMB` über das Raster von
  `stable-budget.test.js` (Fenster 568 × 320 bis 2 560 × 1 440, DPR 1 / 1,5 / 2 / 3, Kantenglättung
  an/aus, Grenzen 64–1 024 MiB): 0,618 MiB auf „Niedrig" (1 024 × 768, DPR 1, Kantenglättung an,
  Grenze 64 MiB), 15,7 MiB auf „Mittel", 11,8 MiB auf „Hoch". Eine RGBA-Textur 128² mit Mipmaps
  kostet 128² · 4 · 4/3 B = 0,083 MiB.
- Kopf im Gitter (Prüf-Modell aus `placement.test.js`: ruhiges Mesh, Box 2; Pony = Pferd × 1,40 /
  1,65): alle Vertices mit x < x0 + 1,0 aus den vier Prüf-Kameras (x = Box-Mitte, y ∈ {1,3; 1,7},
  z ∈ {2,5; 3,9}) auf die Ebene z = 0,10 projiziert. Pferd x0 + 0,71 … x0 + 1,39, y 1,19–2,00;
  Pony x0 + 0,81 … x0 + 1,39, y 1,09–1,80; Rumpf hinter Tür und rechter Platte x0 + 1,0 …
  x0 + 3,03. Daraus das freie Fenster für das Namensschild-Brett: x0 + 0,40 … x0 + 0,70,
  y 1,90–2,12.
- Erreichen (Modell aus `placement.test.js`, Box 2): Pferd `neck1` bei (x0 + 1,25; 1,36; −2,35),
  0,9 · L = 1,517, Abstand zum Heu 1,065, zum Wasser 1,187; Pony `neck1` bei (x0 + 1,205; 1,154;
  −2,5), 0,9 · L = 1,287, Heu 0,995, Wasser 0,963. Krippe, Tränke und Platz bleiben deshalb
  unverändert.
- Körper (ruhiges Mesh, Box 2): Pferd x0 + 0,04 … x0 + 3,03, bis y 2,19 (Ohren), z −2,64 … −2,06;
  Pony x0 + 0,18 … x0 + 2,72, bis y 1,89, z −2,77 … −2,23. Waschplatz: Pferd Nase x ≈ 32,31,
  Schweif x ≈ 29,32, z 1,71–2,29; Wasserstrahl von der Düse (31,8; 1,2; 3,8) zum Pferd.
- Tränken-Ecke (Methode aus STA-012): Box 3, Front ausgeblendet, Zustand schmutzig, Heu und Wasser
  voll, Kamera (Box-Mitte; 1,7; 3,8) → (Box-Mitte; 0,75; −2,4), Bildwinkel 60°, 1 280 × 800,
  ACES-Tonemapping, Ausgabe sRGB; Mittel der linearen relativen Leuchtdichte (sRGB-Pixel
  linearisiert, 0,2126 R + 0,7152 G + 0,0722 B) über 16 × 16 Pixel um die Projektion von
  (x0 + 0,62; 0,6; −3,35). Gemessen 0,33 auf allen Stufen, gefordert ≥ 0,3. Der Punkt liegt
  unter 1,2 m, also unter dem dunkleren Band der Holzverkleidung (A11).
- Fellfarben (`horse/coats.js`, sRGB): Schimmel `base` [0,86; 0,86; 0,84] → lineare relative
  Leuchtdichte 0,713; Palomino `base` [0,78; 0,57; 0,25] → 0,328. Ein Holzton bis 0,178 (linear)
  ist damit mindestens 0,15 dunkler als beide, zum Beispiel sRGB [0,58; 0,42; 0,27] → 0,172.
- Holz-Textur `raw_plank_wall` (Poly Haven, 1k-Grundfarbe): Mittel sRGB [0,66; 0,51; 0,35],
  lineare relative Leuchtdichte 0,251. Die Kontrast-Absenkung des Rezepts (`k = 0,6` um das
  Mittel) ändert das Mittel nicht. Für ≤ 0,178 im Band 1,2–2,2 m braucht die Vertex-Tönung dort
  etwa × 0,68 (0,251 · 0,68 = 0,171; ohne gebackenes Licht gerechnet, wie im Kriterium).
- Canvas-Holz aus STA-012 (Ersatz, `woodCanvas` in `props.js`): Grundton rgb(214, 176, 122) mal
  Helligkeit je Brett 0,92–1,06 (Mittel 0,99), Maserung nicht gerechnet (sie dunkelt nur ab, die
  Rechnung liegt also auf der sicheren Seite): Mittel sRGB [0,83; 0,68; 0,47], linear 0,457. Mit
  derselben Tönung × 0,68 läge das Band bei 0,311, über 0,178. Deshalb wird das Canvas-Holz als
  Ersatz auf das Mittel der Datei abgedunkelt: Grundton rgb(170, 131, 90) (mal 0,99 →
  sRGB [0,66; 0,51; 0,35], linear 0,25). Mit × 0,68 liegt das Band dann mit und ohne Assets bei
  etwa 0,17.
- Tränken-Ecke mit dem dunkleren Holz: Heute (Canvas-Holz, linear 0,457, Tönung 1,0) gemessen 0,33.
  Mit Mittel 0,25 bekommt die Holzverkleidung unter 1,2 m die Tönung × 1,8 (0,25 · 1,8 = 0,45, so
  hell wie heute; Vertex-Farben als Float32, wie die Decke mit × 1,9). Damit bleibt die Ecke mit
  und ohne Assets so hell wie heute; gemessen wird im Stil-Prüfpunkt und in der Umsetzung.

## Prototyp der Dreiecks-Zählung

Zählung nach Bauregel (nur sichtbare Flächen, je Fläche 2 Dreiecke), nicht an gebauten Meshes. Die
Umsetzung ersetzt sie durch Tests mit den echten Meshes.

- `gridCells(rect, step, extra)`: Zahl der Zellen eines Rechtecks, geschnitten an jedem Vielfachen
  von `step` (absolut, damit die Zellen über alle Flächen gleich liegen) und an den Linien `extra`
  (Fenster, Materialgrenzen); Dreiecke = 2 × Zellen.
- Pflaster-, Gummi- und Fliesen-Flächen (Zelle 1,2 m, jede Stufe): Gassenboden 96 Zellen, Waschplatz-Boden 16,
  Fliesen bis 1,6 m an drei Waschplatz-Wänden 24; Ziegelsockel siehe A5.
- Putz, Holz, Decke (Raster 1,2 m auf „Mittel"/„Hoch", 2,4 m auf „Niedrig"): Gassenwand 1,2–1,5 m
  24 / 12, Fensterband 1,5–2,6 m zwischen den 9 Fenstern 19 / 14, 2,6–3,6 m 28 / 14; Waschplatz-Wände
  über 1,6 m 16 / 8; Eingang 4; obere Rückwände 48 / 32; Kopfwand Box 1 und Endwand Box 8 4; Decke
  (Balken alle 3,6 m; zwei Zellen je Feld, Zeilen Boxen / Gasse vorn / Gasse hinten) 60 / 20;
  Holzverkleidung der Rückwand bis 2,2 m (Grenze bei 1,2 m) 48 / 32; dazu Box-Böden 2 und
  Außenseiten des Eingangs 6 Dreiecke.
- Ergebnis A1: 782 / 560 Dreiecke, abzüglich der ersetzten Quader (11 × 12 shell + 12 wood = 144):
  netto + 638 (Mittel, Hoch) / + 416 (Niedrig).

| Teil | Bauregel | Dreiecke |
| --- | --- | --- |
| A4 Rinne | ein flacher Streifen (Pflaster selbst in A1) | 2 |
| A5 Sockel, Leiste | Ziegel 28 Zellen (Gassenwand 24, Eingang 4), Leiste 3 Stücke zu 6 | 74 |
| A6 Lichtband | ein Streifen | 2 |
| A7 Gassenlampen | Gehäuse 5 Flächen + Leuchtstreifen; ersetzt die 5 Quader | 0 |
| A8 Gassenfenster | je Fenster Laibung 8, Rahmen vorn und innen 16, Sprossenkreuz 12, Fensterbank 10; ersetzt 9 Quader | 9 × 46 − 108 = 306 |
| A9 Ausblick | Geometrie mit Vertex-Farben: Himmel und Hügelband je Gassenfenster 4, Eingang 8, je Boxenfenster 4; ab „Mittel" Bäume und Hecke 120 | 76 (+ 120) |
| A10 Hof, Hufeisen | Pflaster 15 Zellen, Kulisse, Hufeisen 5 Flächen | 40 |
| A11 Boxenfenster | Öffnung in der oberen Rückwand: Rahmen 8, Stäbe 6, Zellgrenzen 2, Laibung 4 je Box | 160 |
| A12 Boxenlampen | Gehäuse 10 + Streifen 2 je Box | 96 |
| A13 Namensschild-Brett | Vorderseite mit Rand 10, Kanten 8, Hufeisen 10 je Box | 224 |
| A14 Halfter am Haken | Haken 6, Halfter 6 Streifen zu 2, Strick 12, Rest 6 je Box | 288 |
| A15 Türriegel | 8 je Box | 64 |
| A16 Gassenwand | 2 Feuerlöscher zu 28, Stalltafel 30, 2 Hakenleisten zu 10 mit je 3 Halftern zu 30, Werkzeugleiste mit Besen und prozeduraler Schaufel 38, 2 Hufeisen zu 10 | 344 |
| A17 Einstreu-Rand | 8 schräge Flächen je Box | 128 |
| A19 Waschplatz | 2 Ringe zu 36, Regal 10, 3 Flaschen zu 18, Schwamm 10, Schweißmesser 10, Haken 6, Eimer 24 | 186 |
| A20 Fronten, Trennwände | nur Vertex-Farben | 0 |
| B1 Hof | 6 Ballen zu 10, Schubkarre 50, 2 Kübel zu 28 | 166 → 170 |
| B2 Lichtschein | 5 Ringe zu 8, Lichtfleck vom Eingang 12, Rest 8 | 60 |
| C1 Staub | 50 Punkte (Zählung Anzahl / 3) | 17 |
| C2 Katze | Körper 48, Kopf 12, Ohren 2, Schwanz 8 | 70 |
| C3 Schwalbennest | Schale 32, Kotbrett 10 | 42 |
| C4 Halme vor den Türen | 3 je Tür, je 1 | 24 |

| | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| heute | 5 470 | 5 534 | 5 630 |
| A1 netto | + 416 | + 638 | + 638 |
| übrige A-Teile | + 1 990 | + 1 990 | + 1 990 |
| B (B1, B2, Bäume im Ausblick) | – | + 350 | + 350 |
| C | – | – | + 153 |
| Plan | ≈ 7 880 | ≈ 8 510 | ≈ 8 760 |
| Obergrenze statisch | 8 000 | 9 500 | 9 500 |
| Reserve | ≈ 120 | ≈ 990 | ≈ 740 |

Ohne Modell (Ticket-Review Runde 1, Modell-Pfad nach STA-026): Die Schaufel bleibt prozedural
(in A16 enthalten); vorher standen + 206 Dreiecke ab „Mittel" im Plan.

Die Reserve auf „Niedrig" ist klein. Liegt die Messung mit den echten Meshes darüber, gilt die
Reihenfolge der Vereinfachungen aus dem Ticket (Abschnitt „Budget"); das Ergebnis steht dann hier.

## Freie Assets: Prüfung in der Planung

Downloads nur in den Scratch-Ordner der Planung, je Asset ein eigener Ordner, nur geparst (three.js
r186 in headless Chromium mit eigenem Server auf einem Port über 5100, danach gestoppt), nie
ausgeführt. Lizenz je Quelle auf der Seite bzw. in der Lizenzdatei gelesen.

| ID | Quelle | Autor | Lizenz (Fundstelle) | Größe 1k-Quelle | Plan nach der Pipeline |
| --- | --- | --- | --- | --- | --- |
| `stable-wood` | <https://polyhaven.com/a/raw_plank_wall> | Dimitrios Savva | CC0 (polyhaven.com/license) | 1,87 m je Kachel | WebP 2 / 7 / 21 KB (128 / 256 / 512), vor der Kontrast-Absenkung gemessen |
| `stable-straw` | <https://opengameart.org/content/hay-0> (`haytexture_loopable.png`, 512²; der Autor schreibt nur „should be loopable", Nahtfreiheit prüft die Pipeline im 3 × 3-Kachelbild) | RedBirdTheCardinal | CC0 (Lizenzfeld der Seite) | – | 7 / 32 / 129 KB |
| `stable-paving` | <https://polyhaven.com/a/rectangular_paving> | Dimitrios Savva | CC0 | 2,0 m | 1 / 2 / 9 KB |
| `stable-brick` | <https://polyhaven.com/a/large_red_bricks> | Rob Tuytel | CC0 | 2,0 m | 4 / 15 / 55 KB |
| `stable-plaster` | <https://polyhaven.com/a/painted_plaster_wall> | Amal Kumar | CC0 | 2,0 m | 256: 1 KB |
| `stable-tiles` | <https://polyhaven.com/a/long_white_tiles> | Jenelle van Heerden, Sergej Majboroda | CC0 | 1,27 m | 256: 8 KB |
| `stable-rubber` | <https://polyhaven.com/a/rubber_tiles> | Amal Kumar | CC0 | 2,0 m | 256: < 1 KB |
| `tool-shovel` (nicht aufgenommen, Kandidat für STA-026) | <https://opengameart.org/content/low-poly-tools> (`shovel01.gltf`) | Squareish Design (sjolle) | CC0 (`Licence.txt` im Paket: „Creative Common zero 1.0") | 226 Dreiecke, 1,39 m | GLB 5,9 KB, 226 Dreiecke |

- Textur-Größen: mit PIL kodiert (WebP q80) aus den 1k-Quellen; die Pipeline mit sharp darf leicht
  abweichen, die Obergrenzen gelten.
- Vereinfachen (Prototyp der Pipeline: glTF-Transform 4.5.1, meshoptimizer, Fehlergrenze 0,05 und
  0,2): Squareish-Eimer `bucket01` bleibt bei 312 Dreiecken (Ziel 150 bzw. 220 nicht erreicht),
  Poly-Haven-Eimer 5 116 → bestenfalls 368. Deshalb bleibt der Eimer prozedural.
- Stil: In den Test-Bildern der Recherche (`tex-set-*.png`, `tex-oga-hay.png`) wirken helle, warme
  Foto-Texturen besser als zu dunkle (altes Holz, Fischgrät-Pflaster, rohes Gummi). Diese Bilder
  zeigen aber nur einen Kapsel-Platzhalter, nicht die echten Pferde; über das Zusammenspiel mit
  den glatten Lambert-Pferden sagen sie nichts. `raw_plank_wall` heißt bei Poly Haven „weathered,
  chipped, damaged, discolored" und wirkt in `tex-set-high-box.png` wie kontrastreiches Altholz mit
  dunklen Brettern und Astlöchern, auf allen Holzflächen zugleich. Deshalb: Kontrast-Absenkung im
  Rezept (`k = 0,6`) und Stil-Prüfpunkt mit den echten Pferden vor der Ausstattung (unten).
- Lizenz-Stichprobe im Ticket-Review Runde 1 ohne Befund: `hay-0` (CC0, RedBirdTheCardinal, Datei
  512² geprüft), `low-poly-tools` (CC0, sjolle), `raw_plank_wall` (CC0, Dimitrios Savva, 1,9 m),
  dazu über die API `large_red_bricks` (Rob Tuytel) und `rectangular_paving` (Dimitrios Savva), beide
  2 m.
- Höhe der Decke im Bild: `raw_plank_wall` an der Decke braucht etwa × 1,9 (die Decke bekommt nur
  die Bodenfarbe des Himmelslichts), Balken × 0,75.

## Ausgangswerte (Schritt 1 der Umsetzung)

Vor jeder Änderung an der Szene, mit der um `shot` erweiterten Prüf-Seite (Ticket, Scope) auf dem
Stand nach STA-016 gemessen und hier als Zahlen eingetragen; die Smoke-Datei vergleicht später mit
diesen Zahlen, nicht mit Bildern außerhalb des Repos.

- Leuchtdichte der Tränken-Ecke (Methode oben) je Stufe: offen (Planung 0,33).
- Draw Calls und Dreiecke des echten Renderers je fester Kamera und Stufe: im Bild mit
  Beispiel-Bestand, im Messbild A „Stall ohne Pferde" ohne Effekte (Dreiecke) und im Messbild B
  mit allen drei laufenden Effekten (Draw Calls) (Ticket, „Feste Kameras"): offen. Die Differenz
  „Bild mit Bestand − Messbild B" (Pferde, Sattelzeug, Decken, Schatten-Flecken) wird nur
  festgehalten; dafür gibt es keine Obergrenze.
- Zahl der Shader-Programme im Stall je Stufe (`gpuMemory().programs − shadowPrograms`): offen.
- Standardabweichung der linearen relativen Leuchtdichte (Pixel x ≥ 2/3 der Breite, y 20–80 %
  der Höhe, 1280 × 800, Pixel-Verhältnis 1) in der Gassen-Übersicht je Stufe: offen. Die
  Ausgangsbilder der Planung (Pixel-Verhältnis 2) gelten dafür nicht.

## Stil-Prüfpunkt (nach dem Asset-Weg, vor der Ausstattung)

Bilder `aisle`, `boxes` und `closeShot` von Box 2 (Fuchs), Box 3 (Schimmel) und Box 6 (Rappe) auf
„Mittel" und „Hoch", Beispiel-Bestand, Texturen auf der Geometrie aus STA-012 (Ticket, Scope).
Prüfung durch einen frischen Opus-QA-Agenten (Ticket, Kriterium „Stil-Prüfpunkt").

- Bilder, Befund und gewählte Rezept-Werte (Kontrast, Tönungen): offen.
- Leuchtdichte der Tränken-Ecke mit Assets und mit blockierten Medien: offen.

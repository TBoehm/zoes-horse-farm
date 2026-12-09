# STA-025 – Messwerte und Nachweise (Anhang zur Mini-Spec)

Anhang zu [STA-025-stall-details.md](STA-025-stall-details.md) (gemeinsame Mini-Spec von STA-025a
und STA-025b). Die Tickets verweisen mit „Mini-Spec" auf die Abschnitte hier: Messwerte der
Planung, Holz-Tönungen, Canvas-Holz, Prototyp der Dreiecks-Zählung, Freie Assets, Holz-Vergleich,
Ausgangswerte, Stil-Prüfpunkt, Geänderte Test-Erwartungen. Die Umsetzung trägt die offenen Werte
hier ein; Methoden und Planwerte bleiben stehen. `Rn` = Regel im Stall-Konzept.

## Messwerte der Planung

Gemessen am Stand `096735b` (nur STA-012 und STA-015 umgesetzt) in Node: echte Module, falsche
Canvas aus `tests/support/fake-canvas.js`, Zählung mit `tests/support/scene-stats.js` (zählt
`InstancedMesh` mit `count × Dreiecke`, auch verborgene Instanzen mit Null-Matrix; Punkte als
Anzahl / 3). Nach STA-013a, STA-014a und STA-016a sind die Werte in Schritt 1 der Umsetzung neu zu
messen (Schritt 1 von STA-025a); weichen sie ab, gelten die neuen und werden hier nachgetragen.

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
  50 000 − 41 344 − 8 000 = 656, 110 000 − 100 626 − 9 000 = 374. Diesen Abstand brauchen STA-013a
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
- Holz-Textur `hinoki_planks` (Poly Haven, 1k-Grundfarbe, auf 256² verkleinert): Mittel sRGB
  [0,60; 0,47; 0,32], Mittel der linearen relativen Leuchtdichte 0,208. Die Kontrast-Absenkung des
  Rezepts (`k = 0,8` um das Mittel) ändert das Mittel nicht. Alternative `oak_wood_planks`:
  [0,64; 0,46; 0,33], 0,214. Zum Vergleich das verworfene `raw_plank_wall`: [0,65; 0,51; 0,34],
  0,251.
- Holz-Tönungen (Ticket STA-025b, „Design"; Vertex-Farben als Float32, Werte über 1 erlaubt):
  festgelegt als Ziel-Leuchtdichte, Tönung = Ziel / Mittel der gewählten Datei. So gelten die
  Kriterien bei einem Wechsel auf die Alternative ohne neue Rechnung.

  | Fläche | Ziel (linear) | Tönung Hinoki (0,208) | Tönung Oak (0,214) | Grund |
  | --- | --- | --- | --- | --- |
  | Band 1,2–2,2 m der Rückwand (STA-025b, A11) | 0,17 | × 0,82 | × 0,79 | ≤ 0,178, Schimmel und Palomino heben sich ab |
  | Holzverkleidung unter 1,2 m (STA-025a) | 0,45 | × 2,2 | × 2,1 | Tränken-Ecke so hell wie heute |
  | Decke (STA-025b, A6) | 0,48 | × 2,3 | × 2,25 | Decke bekommt nur die Bodenfarbe des Himmelslichts |
  | Balken (STA-025b, A6) | 0,19 | × 0,9 | × 0,9 | dunkler als die Decke |
  | übrige Holzflächen | Mittel der Datei | × 1 | × 1 | – |

  Rechnung Band: 0,208 · 0,82 = 0,171 ≤ 0,178 (ohne gebackenes Licht, wie im Kriterium).
- Canvas-Holz aus STA-012 (Ersatz, `woodCanvas` in `props.js`): Grundton rgb(214, 176, 122) mal
  Helligkeit je Brett 0,92–1,06 (Mittel 0,99), Maserung nicht gerechnet (sie dunkelt nur ab, die
  Rechnung liegt also auf der sicheren Seite): Mittel sRGB [0,83; 0,68; 0,47], linear 0,457. Mit
  der Tönung × 0,82 läge das Band bei 0,375, über 0,178. Deshalb wird das Canvas-Holz als Ersatz
  auf das Mittel der Datei abgedunkelt: Grundton rgb(155, 121, 82) (mal 0,99 → sRGB
  [0,60; 0,47; 0,32], linear 0,208). Mit × 0,82 liegt das Band dann mit und ohne Assets bei etwa
  0,17. Bei einem Wechsel auf die Alternative wird der Grundton auf deren Mittel gesetzt.
- Tränken-Ecke mit dem dunkleren Holz: Heute (Canvas-Holz, linear 0,457, Tönung 1,0) gemessen 0,33.
  Mit Mittel 0,208 bekommt die Holzverkleidung unter 1,2 m die Tönung × 2,2 (0,208 · 2,2 = 0,458,
  so hell wie heute). Damit bleibt die Ecke mit und ohne Assets so hell wie heute; gemessen wird
  im Stil-Prüfpunkt und in der Umsetzung.

## Prototyp der Dreiecks-Zählung

Zählung nach Bauregel (nur sichtbare Flächen, je Fläche 2 Dreiecke), nicht an gebauten Meshes. Die
Umsetzung ersetzt sie durch Tests mit den echten Meshes.

- `gridCells(rect, step, extra)`: Zahl der Zellen eines Rechtecks, geschnitten an jedem Vielfachen
  von `step` (absolut, damit die Zellen über alle Flächen gleich liegen) und an den Linien `extra`
  (Fenster, Materialgrenzen); Dreiecke = 2 × Zellen.
- Gassenboden (jede Stufe, Ticket-Review Runde 2): Schnittlinien an den Mitten der Lichtflecken
  statt an Vielfachen von 1,2 m, damit jeder Lichtfleck auf einem Vertex liegt (Gouraud). Spalten
  1,8 m (Linien an jedem x0 und jeder Box-Mitte x0 + 1,8; Lampen-Mitte x0 + 1,75, Fenster-Mitte
  x0 + 1,9) über x 0 … 28,8 = 16 Spalten; Zeilen an z 0; 0,3; 2,0; 3,6; 4,0 = 4 Zeilen; 64 Zellen
  statt 96 im Raster von 1,2 m (− 64 Dreiecke). Der dunklere Rand reicht damit 0,3 m vor den
  Fronten und 0,4 m vor der Gassenwand. An den Wänden gibt es keine eigenen Rand-Zeilen (auf
  „Niedrig" sind nur etwa 200 Dreiecke frei); der Rand verläuft dort bis zur nächsten Zeile.
- Gummi- und Fliesen-Flächen (Zelle 1,2 m, jede Stufe): Waschplatz-Boden 16, Fliesen bis 1,6 m an
  drei Waschplatz-Wänden 24; Ziegelsockel siehe A5.
- Putz, Holz, Decke (Raster 1,2 m auf „Mittel"/„Hoch", 2,4 m auf „Niedrig"): Gassenwand 1,2–1,5 m
  24 / 12, Fensterband 1,5–2,6 m zwischen den 9 Fenstern 19 / 14, 2,6–3,6 m 28 / 14; Waschplatz-Wände
  über 1,6 m 16 / 8; Eingang 4; obere Rückwände 48 / 32; Kopfwand Box 1 und Endwand Box 8 4; Decke
  (Balken alle 3,6 m; zwei Zellen je Feld, Zeilen Boxen / Gasse vorn / Gasse hinten) 60 / 20;
  Holzverkleidung der Rückwand bis 2,2 m (Grenze bei 1,2 m) 48 / 32; dazu Box-Böden 2 und
  Außenseiten des Eingangs 6 Dreiecke.
- Ergebnis A1: 718 / 496 Dreiecke (vor Runde 2 mit dem Gassenboden im Raster von 1,2 m: 782 /
  560), abzüglich der ersetzten Quader (11 × 12 shell + 12 wood = 144): netto + 574 (Mittel, Hoch)
  / + 352 (Niedrig). Die Schnitte an den Materialgrenzen aus STA-025a gehen darin auf.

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
| A19 Waschplatz | 2 Ringe zu 36, Regal 10, 3 Flaschen zu 18, Eimer 24 (Schwamm, Schweißmesser und Haken gestrichen, Ticket-Review Runde 2) | 160 |
| A20 Fronten, Trennwände | nur Vertex-Farben | 0 |
| B1 Hof | 6 Ballen zu 10 (eigenes Mesh `stable-bales`), Schubkarre 50, 2 Kübel zu 28 | 166 → 170 |
| B2 Lichtschein | 5 Ringe zu 8, Lichtfleck vom Eingang 12, Rest 8 | 60 |
| C1 Staub | 50 Punkte (Zählung Anzahl / 3) | 17 |
| C2 Katze | Körper 48, Kopf 12, Ohren 2, Schwanz 8; statisch in `stable-metal` | 70 |
| C3 Schwalbennest | Schale 32, Kotbrett 10 | 42 |
| C4 Halme vor den Türen | 3 je Tür, je 1 | 24 |

| | Niedrig | Mittel | Hoch |
| --- | --- | --- | --- |
| heute | 5 470 | 5 534 | 5 630 |
| A1 netto | + 352 | + 574 | + 574 |
| übrige A-Teile | + 1 964 | + 1 964 | + 1 964 |
| B (B1, B2, Bäume im Ausblick) | – | + 350 | + 350 |
| C | – | – | + 153 |
| Plan | ≈ 7 790 | ≈ 8 420 | ≈ 8 670 |
| Obergrenze statisch | 8 000 | 9 500 | 9 500 |
| Reserve | ≈ 210 | ≈ 1 080 | ≈ 830 |

Ohne Modell (Ticket-Review Runde 1, Modell-Pfad nach STA-026): Die Schaufel bleibt prozedural
(in A16 enthalten); vorher standen + 206 Dreiecke ab „Mittel" im Plan.

Ticket-Review Runde 2: Gassenboden mit Schnittlinien an den Lichtflecken (− 64 je Stufe), A19
ohne Schwamm, Schweißmesser und Haken (− 26). Vorher ≈ 7 880 / 8 510 / 8 760.

Die Reserve auf „Niedrig" ist klein. Liegt die Messung mit den echten Meshes darüber, gilt die
Reihenfolge der Vereinfachungen aus STA-025b (Abschnitt „Budget"); das Ergebnis steht dann hier.

Draw Calls des Stalls ohne Pferde, mit laufenden Effekten (Tabelle in STA-025a): heute 17; nach
STA-025a 19 / 21 / 21; nach STA-025b 20 / 24 / 25 (mit `stable-bales` ab „Mittel"); Obergrenzen
22 / 26 / 30.

## Freie Assets: Prüfung in der Planung

Downloads nur in den Scratch-Ordner der Planung, je Asset ein eigener Ordner, nur geparst (three.js
r186 in headless Chromium mit eigenem Server auf einem Port über 5100, danach gestoppt), nie
ausgeführt. Lizenz je Quelle auf der Seite bzw. in der Lizenzdatei gelesen.

| ID | Quelle | Autor | Lizenz (Fundstelle) | Größe 1k-Quelle | Plan nach der Pipeline |
| --- | --- | --- | --- | --- | --- |
| `stable-wood` | <https://polyhaven.com/a/hinoki_planks> | Charlotte Baglioni | CC0 (polyhaven.com/license; Autor über `api.polyhaven.com/info/hinoki_planks`) | 1,89 m je Kachel; 1k `diff` 527 974 B, `arm` 427 287 B | WebP 2 / 5 / 16 KB (128 / 256 / 512), vor der Kontrast-Absenkung gemessen |
| `stable-wood` (vorab freigegebene Alternative) | <https://polyhaven.com/a/oak_wood_planks> | Dimitrios Savva | CC0 (wie oben) | 1,2 m; 1k `diff` 696 814 B, `arm` 959 397 B | WebP 1 / 5 / 22 KB |
| (verworfen, Runde 2) | <https://polyhaven.com/a/raw_plank_wall> | Dimitrios Savva | CC0 | 1,87 m | WebP 2 / 7 / 22 KB; Altholz-Flickwerk, siehe „Holz-Vergleich" |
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
  den glatten Lambert-Pferden sagen sie nichts. `raw_plank_wall` (Tags „weathered, chipped, worn,
  scratched, discolored, damaged, roughhewn") ist Palettenholz: kurze Bretter, Stoßfugen,
  grün-graue Schlieren, einzelne dunkle Bretter; in `tex-set-high-box.png` und `tex-set-high.png`
  beherrscht es jede Holzfläche. Deshalb in Runde 2 ersetzt (Holz-Vergleich unten) und
  Stil-Prüfpunkt mit den echten Pferden vor der Ausstattung (unten).

### Holz-Vergleich (Ticket-Review Runde 2)

Poly-Haven-Holztexturen, 1k-Grundfarbe, je Datei: Mittel sRGB, Mittel der linearen relativen
Leuchtdichte L, Streuung zwischen Brettern (Standardabweichung von L über 16 × 16 Blöcke, geteilt
durch deren Mittel; je kleiner, desto ruhiger), WebP q80 aus der 1k-Quelle (PIL). Lizenz aller
Poly-Haven-Assets CC0, Autor je Asset über `api.polyhaven.com/info/<id>`.

| ID | Autor | Mittel sRGB | L | Streuung Bretter | Befund |
| --- | --- | --- | --- | --- | --- |
| `hinoki_planks` | Charlotte Baglioni | [0,60; 0,47; 0,32] | 0,208 | 0,06 | gewählt: lange, gleichmäßige waagerechte Bretter, kleine Astlöcher, nahtlos im 3 × 3-Kachelbild |
| `oak_wood_planks` | Dimitrios Savva | [0,64; 0,46; 0,33] | 0,214 | 0,08 | Alternative: ruhig, wirkt eher wie lackierter Boden |
| `raw_plank_wall` | Dimitrios Savva | [0,65; 0,51; 0,34] | 0,251 | 0,18 | verworfen: Altholz-Flickwerk |
| `wooden_floor_02` | Charlotte Baglioni, Rico Cilliers | [0,72; 0,53; 0,38] | 0,296 | 0,18 | verworfen: kurze Stücke, Flickwerk |
| `kitchen_wood` | Rob Tuytel | [0,44; 0,37; 0,28] | 0,121 | 0,19 | verworfen: grau, grob |
| `japanese_cedar_planks` | Charlotte Baglioni, Rico Cilliers | [0,67; 0,38; 0,04] | 0,179 | 0,21 | verworfen: stark orange gesättigt |
| `plank_flooring_02` | Dario Barresi, Dimitrios Savva | [0,60; 0,39; 0,08] | 0,163 | 0,04 | verworfen: gelb gesättigt, große dunkle Astlöcher |
| `wood_table` | Dimitrios Savva | [0,39; 0,25; 0,16] | 0,067 | 0,19 | verworfen: zu dunkel |
| `stained_pine` | Dario Barresi, Jenelle van Heerden | [0,36; 0,20; 0,12] | 0,047 | 0,03 | verworfen: zu dunkel |
| `wooden_gate` | Amal Kumar | [0,26; 0,16; 0,10] | 0,029 | 0,22 | verworfen: zu dunkel |
| `plank_flooring_04` | Dimitrios Savva | [0,25; 0,14; 0,09] | 0,025 | 0,16 | verworfen: zu dunkel |
- Lizenz-Stichprobe im Ticket-Review Runde 2 ohne Befund: über die Poly-Haven-API
  `raw_plank_wall`, `long_white_tiles`, `painted_plaster_wall`, `rubber_tiles`, `large_red_bricks`,
  `rectangular_paving` (CC0, Autoren wie in der Tabelle), `hay-0` auf OpenGameArt (CC0,
  RedBirdTheCardinal, `haytexture_loopable.png` 627 647 B); in der Planung danach `hinoki_planks`
  und `oak_wood_planks` (CC0, Autoren wie oben, Dateien der 1k-Quelle vorhanden).
- Lizenz-Stichprobe im Ticket-Review Runde 1 ohne Befund: `hay-0` (CC0, RedBirdTheCardinal, Datei
  512² geprüft), `low-poly-tools` (CC0, sjolle), `raw_plank_wall` (CC0, Dimitrios Savva, 1,9 m),
  dazu über die API `large_red_bricks` (Rob Tuytel) und `rectangular_paving` (Dimitrios Savva), beide
  2 m.
- Höhe der Decke im Bild: Die Decke bekommt nur die Bodenfarbe des Himmelslichts; mit
  `raw_plank_wall` brauchte sie in den Test-Bildern etwa × 1,9 (Ziel 0,48), die Balken × 0,75
  (Ziel 0,19). Für `hinoki_planks` siehe „Holz-Tönungen".

## Ausgangswerte (Schritt 1 von STA-025a)

Vor jeder Änderung an der Szene gemessen und hier als Zahlen eingetragen; die Smoke-Dateien
vergleichen später mit diesen Zahlen, nicht mit Bildern außerhalb des Repos. Weil STA-025a vor
STA-013a und STA-016a umgesetzt wird (Mini-Spec, Entscheidung „Vorgänger"), misst das
Scratch-Skript `render-sta025.mjs` mit eigenem Renderer (Kamera-Tabelle und `close-<b>` statt
`closeShot`, Mini-Spec) auf dem Stand `f0a9f59` (Code wie `096735b`).

- Leuchtdichte der Tränken-Ecke (Methode oben) je Stufe: niedrig 0,384, mittel 0,391, hoch 0,391
  (Planung 0,33).
- Draw Calls und Dreiecke des echten Renderers je fester Kamera und Stufe: im Bild mit
  Beispiel-Bestand, im Messbild A „Stall ohne Pferde" ohne Effekte (Dreiecke) und im Messbild B
  mit allen drei laufenden Effekten (Draw Calls) (STA-025a, „Feste Kameras"). Die Differenz
  „Bild mit Bestand − Messbild B" (Pferde, Sattelzeug, Decken, Schatten-Flecken) wird nur
  festgehalten; dafür gibt es keine Obergrenze. Gemessen (Messbild A Dreiecke / Messbild B Draw
  Calls): niedrig 5470 / 17, mittel 5534 / 17, hoch 5630 / 17. Gassen-Übersicht mit Bestand:
  24682 / 24746 / 24842 Dreiecke, 22 Draw Calls. Boxen 21480 Dreiecke / 21 Calls; Wasch- und
  Eingangsbereich 8672 / 17; close-2 18278 / 20; close-3 21480 / 21; close-6 15076 / 19.
- Zahl der Shader-Programme im Stall je Stufe (`gpuMemory().programs − shadowPrograms`): 13 auf
  allen drei Stufen im Scratch-Renderer; in der App (Smoke `stable-assets.spec.js`, Konstante
  `BASELINE_PROGRAMS`) 12 auf allen drei Stufen, also ein Programm weniger, nach STA-025a unverändert.
- Standardabweichung der linearen relativen Leuchtdichte (Pixel x ≥ 2/3 der Breite, y 20–80 %
  der Höhe, 1280 × 800, Pixel-Verhältnis 1) in der Gassen-Übersicht je Stufe: Mittelwert 0,651,
  Standardabweichung 0,0903 auf „Niedrig", „Mittel" und „Hoch" (vor STA-025b aus den Bildern
  `before-aisle-*.png` je Stufe nachgerechnet; die Ausgangsbilder der Planung mit Pixel-Verhältnis
  2 gelten dafür nicht).

## Stil-Prüfpunkt (STA-025a, vor STA-025b)

Bilder `aisle`, `boxes` und `closeShot` von Box 2 (Fuchs), Box 3 (Schimmel) und Box 6 (Rappe) auf
„Mittel" und „Hoch", Beispiel-Bestand, Texturen auf den Flächen aus STA-025a (STA-025a, Scope).
Prüfung durch einen frischen Opus-QA-Agenten (STA-025a, Kriterium „Stil-Prüfpunkt").

- Rezept (Skript `tools/asset-pipeline/build.mjs`, Eingaben `sources.mjs`): Basisfarbe × halbe
  Umgebungsverdeckung, Helligkeit, Kontrast um den Mittelwert, 3×3-Mosaik, Mitte beschneiden, WebP
  Qualität 80 (Gummi 90). Mittelwerte (sRGB 0–1, nach dem Rezept): Holz [0,585 0,454 0,315], Stroh
  [0,784 0,631 0,384], Pflaster [0,479 0,407 0,323], Ziegel [0,505 0,344 0,245], Putz
  [0,754 0,718 0,705], Fliesen [0,776 0,751 0,690], Gummi [0,370 0,381 0,427]. Tönung = Zielfarbe /
  Mittelwert (`tintToward`, in linearen Werten gerechnet); Holzverkleidung 0,45 / mittlere
  Holz-Leuchtdichte. Eichenbretter (`oak_wood_planks`) wurden nicht gebraucht: Holz bleibt
  `hinoki_planks`.
- Rezept-Werte nach der Prüfung der Bilder (Runde 2): Gummi Helligkeit × 3 (Tabelle des Tickets;
  vorher 1 mit Tönung × 11, das die WebP-Blöcke sichtbar machte) und Qualität 90; Putz Helligkeit
  × 1,15; Ziegel Kontrast 0,8 und Zielfarbe 0xc4a08c (vorher 0xc89a82, davor 0xd9a58a); Fliesen: Ausschnitt
  von 16 Fugen-Spalten × 5 Reihen der Quelle (498 × 512 Pixel, an Fugen ausgerichtet; vorher die
  ganze Quelle mit 33 Spalten, die bei 256 Pixeln zu einem feinen Gitter wurde), Kontrast 0,45,
  Wiederholung 2,4 m (vorher 2,5 m); Stroh: die unscharfen Randzeilen der Quelle (oben 64, unten 32
  von 512) abgeschnitten und 10 Zeilen übergeblendet, damit die Kachel senkrecht ohne
  Geisterstreifen schließt (Skript `healVertical`).
- Nähte: `tools/asset-pipeline/.cache/<id>/tile3x3.png` aller sieben Texturen angesehen. Holz,
  Pflaster, Ziegel, Putz und Gummi nahtlos. Stroh: vorher breiter heller Streifen an jeder
  Kachelkante (Quelle `haytexture_loopable.png` hat selbst unscharfe Randzeilen), jetzt nur noch eine
  kaum sichtbare dünne Linie. Fliesen: an der Kachelkante springt die Reihenfuge um einen halben
  Stein, wie es die Quelle auch in sich tut; kein Streifen.
- Befund der Selbstprüfung der Bilder von `aisle`, `boxes`, `close-2`, `close-3`, `close-6` auf
  „Mittel" und „Hoch" (`<scratch>/after-a-*.png`): Holz ruhig und gleichmäßig, Pflaster hell und
  warm, Einstreu mit Stroh-Foto ohne Streifen an der Vorderkante (die Seitenflächen der Platte
  zeigen jetzt einen schmalen Streifen der Textur), Gummi mittelgrau mit lesbarem Plattenmuster,
  Fliesen hell und weich, Pferde bleiben der Blickfang (Fuchs, Schimmel und Rappe heben sich von Holz
  und Einstreu ab). Die Bilder `<scratch>/after-a-*.png` und `after-a-measure.json` sind in Runde 3 vom Stand HEAD
(Fliesen mit `rotate: 90`, Kontrast 0,3) neu erzeugt; die Zahlen sind gegenüber Runde 2 unverändert.
**Urteil des frischen Opus-QA (Review Runde 3, Sicht-QA): freigegeben.** Geprüft wurden Gasse, Boxen,
Waschplatz, Eingang und `close-2/3/6` auf Niedrig, Mittel und Hoch mit den echten Dateien sowie Gasse,
Waschplatz und `close-6` auf Hoch mit gesperrten Medien (Bilder `<scratch>/review/r3-visual/rv3-*.png`)
und die 3x3-Kacheln `tools/asset-pipeline/.cache/*/tile3x3.png`: Holz ruhig und gepflegt, die kleinen
Astlöcher ziehen den Blick nicht von Rappe, Fuchs und Schimmel weg; Pflaster hell und warm, Ziegel
warm; Stroh, Holz, Pflaster, Ziegel, Putz und Gummi ohne sichtbare Kachelnaht; die Fliesen liegen
flach und wirken nicht mehr wie ein Zaun; die Pferde bleiben der Blickfang. Entscheidung Holz:
**`hinoki_planks` bleibt** (Eiche ist nicht nötig); keine Rezeptwerte geändert.
- Runde 3, Fliesen: Die Quelle hat hohe, schmale Fliesen (etwa 15 x 48 cm); aus den festen Kameras
  wirkte das Band wie ein weißer Lattenzaun. Das Rezept dreht den Ausschnitt jetzt um 90 Grad
  (`rotate: 90` in `sources.mjs`, Abweichung von der Planung, die nur Zuschnitt und Kontrast kannte)
  und senkt den Kontrast von 0,45 auf 0,3. Neue Bilder `<scratch>/r3-wash-wash-{medium,high}.png`
  und `r3-wash-aisle-medium.png`: liegende, helle Fliesen mit kaum sichtbarer Fuge, kein Zaun- oder
  Gitterbild mehr; Datei `stable-tiles-256.webp` 2378 statt 3230 Bytes. Der Ziegelsockel endet bei
  1,2 m weiterhin mitten in einer Reihe; eine Abdeckleiste folgt in STA-025b.
- Leuchtdichte der Tränken-Ecke je Stufe, mit Dateien und mit gesperrten Medien (Ersatztexturen):

  | Stufe   | mit Dateien | Medien gesperrt |
  | ------- | ----------- | --------------- |
  | niedrig | 0,425       | 0,404           |
  | mittel  | 0,425       | 0,412           |
  | hoch    | 0,425       | 0,412           |

  Alle sechs Werte liegen über 0,3 (STA-025a, a30). Zum Vergleich der Ausgangswert vor
  STA-025a: 0,384 / 0,391 / 0,391.

## Geänderte Test-Erwartungen

Je Ticket die Liste der Erwartungen in bestehenden Tests, die mit Absicht geändert wurden (alt →
neu, Grund); kein Test wird abgeschwächt.

- STA-025a (Dreiecke / Draw Calls / statische Dreiecke je Stufe):
  - `STABLE_LIMITS` niedrig 40000 / 20 / 5500 → 42500 / 22 / 8000, mittel 50000 / 24 / 8000 →
    51500 / 26 / 9500, hoch 110000 / 30 / 9000 → 110500 / 30 / 9500 (zwei bis vier Meshes mehr für
    Pflaster, Ziegel, Fliesen, Gummi und ihre Dreiecke).
  - Material-Satz von `stableParts`: vier Materialien (`shell`, `wood`, `metal`, `light`) → acht
    (dazu `paving`, `brick`, `tiles`, `rubber`); der Boden `floor` → `floor`, `floor.wash`,
    `floor.aisle`; Sockel der Wände als `<name>.lower` (Grund: die Flächen tragen eigene Texturen).
  - Textur-Tests in `props.test.js`: Zeichen-Texturen aus dem Szenen-Zufall → Dateien, Ersatz mit
    eigenem Seed (`FALLBACK_SEED`) statt dem Szenen-Zufall (Grund: der Zufallsverlauf der Szene
    ändert sich, weil die Zeichen-Texturen nicht mehr aus ihm ziehen); Tönung von festen Hex-Farben
    → Zielfarbe / Mittelwert.
  - `estimateStableMB`: zwei Texturen je Stufe (`STABLE_TEXTURES`, entfernt) → die Texturen des
    Plans (`stableAssetPlan(level)`); Kanten-Test in `stable-budget.test.js`: eine Kante je Stufe →
    Kante des Ersatzes je Stufe (128 / 256 / 512); Quader-Vertrag in `props.test.js` auf allen
    Stufen und Materialien.
  - Runde 2: Test „Ausreißer-Seed" in `props.test.js`: Prüfung `createStableTextures.length <= 2`
    → Vergleich der aufgezeichneten Zeichenaufrufe von Holz und Stroh mit und ohne Dateien.
- Runde 3: Test „has a clean light manger inside…" in `props.test.js`: Vergleich mit `COLORS.woodWall`
  (Hex, `0xf4e2c4`) → Vergleich mit der linearen Leuchtdichte, die das Wandholz wirklich hat
  (Maximum aus `WOOD_CLADDING_LUMINANCE` und dem Mittelwert von `stable-wood`). Grund: `woodWall`
  färbt seit STA-025a keine Fläche mehr (Verkleidung und Trennwand-Holz sind getönte Textur); die
  Konstante ist entfernt, der Test prüft gegen die echte Farbe und wurde nicht schwächer.
- STA-025b (alt → neu, Grund; kein Test wurde abgeschwächt, jede Zeile prüft weiter dasselbe oder
  mehr):
  - `stable-scene.test.js`, Test „puts the lights into the scene as announced": feste Werte
    (Himmel `0xfff4e0`, Boden `0xb89a6a`, 1,9, Umgebung 0,5) → Vergleich mit `STABLE_LIGHTS`
    (Himmel `0xffe8c4`, Boden `0xa88760`, 2,0, Umgebung 0,4, Hauptlicht `0xffe6c0` 1,0 bei
    [2, 8, 7], Aufhelllicht `0xdce8ff` 0,55 bei [−10, 3, −4]) plus die Regeln „Himmel und
    Hauptlicht warm (R > B), Aufhelllicht kühl (B > R), Umgebung < 0,5" (Design A3; der
    Bestrahlungs-Test ≥ 0,55 blieb unverändert und ist grün).
  - `stable-scene.test.js`, Test „counts the draw calls of the surfaces": 18 / 20 / 20 → 19 / 23 /
    23 (Mini-Spec nannte 19 / 22 / 22; gemessen: `stable-front-decor` auf jeder Stufe, dazu
    `stable-bales` und `stable-glow` ab „Mittel"; mit `stable-fx-points` und `stable-dust` gibt
    das 20 / 24 / 25 wie in der Planung „≤ 20 / 24 / 25", die Pflicht 22 / 26 / 30 bleibt
    eingehalten).
  - Einstreu-Höhe (Regel „Höhe = Fläche innen"): `stable-scene.test.js` (`Defaults`, „state of the
    box", Übergang, Stufenwechsel, Freigabe; sieben Stellen) und `bedding.test.js` („starts clean",
    „mucked", „transition"): `boundingBox.max.y` der Platte → Höhe der ebenen Fläche innen
    (Vertices mit Normale (0, 1, 0), mal Skalierung y). Der Rand steigt bis 1,3 × Höhe; das Maximum
    wird zusätzlich geprüft (`RIM_HEIGHT`).
  - `bedding.test.js`: Test „maps the thin side faces … to a thin strip" (16 Seitenvertices,
    `SIDE_STRIP`) → Tests von `cushionGeometry` (18 Dreiecke: Fläche innen 2 + Rand 16, keine
    senkrechten Seiten, alle Flächen blicken nach oben auch mit der Skalierung einer echten Box,
    Rand 1,3 × Höhe an Kopf-, Rück- und Trennwand, 0 an der Front, UV in der Ebene, keine
    Vertex-Farben). Grund: die Platte mit Seitenflächen ist durch das Kissen ersetzt (Entscheidung
    „Einstreu"); die Seitenflächen gibt es nicht mehr.
  - `stable-scene.test.js`, „shows the inside of a box without its front, from the aisle": die vier
    Einstreu-Ziele lagen 0,1 m von den Wänden in der festen Höhe 0,12 m; jetzt liegen sie 0,15 m von
    den Wänden auf der Oberfläche des Kissens (`beddingPoint`: ein Strahl von oben auf das Mesh
    `stable-bedding` liefert die Höhe, die am weichen Rand ansteigt). Die Toleranz 0,05 m und alle
    anderen Ziele sind gleich.
  - `bedding.test.js`, „rises to 1.3 times the height …": die Randpunkte der Front (rechte Ecke und
    Mitte liegen um 1,2 % bzw. 3 % der Tiefe zurückgezogen, damit die Vorderkante keine gerade Linie
    ist) zählen nicht mehr zum Rand an Kopf-, Rück- und Trennwand (Prüfung nur noch für z < 0,45).
  - `decor-plan.test.js`, „puts the extinguishers, racks and horseshoes into the gaps": Breite des
    Feuerlöschers 0,12 → 0,11 m (er steht vor der Sockelleiste und ragt nicht mehr hinein).
  - `decor.test.js`, Halfter: Maße 0,25 × 0,30 mit Strick bis 0,55 m → rund, 0,29 m breit, Strick bis
    0,59 m, Tiefe bis z 0,074; Prüfung der Maske auf Höhe ≤ 1,1 → ≤ 1,12 (die Krone liegt über dem
    Haken). „is the geometry of the plan" prüft jetzt jeden Vertex gegen die Quader von
    `frontDecorParts()` (vorher nur zwei Ungleichungen, die nicht scheitern konnten).
  - `stable-scene.test.js`, „shows full water with at least three times the blue …": Zeitgrenze des
    Tests 5 s → 30 s (der Test wirft 8 000 Sichtstrahlen gegen alle Dreiecke; mit +2 400 Dreiecken
    brauchte er allein 4,0 s statt 2,1 s und lief unter Last über die Grenze). Keine Erwartung
    geändert.
  - `props.test.js`: `COLORS.hay` `0xd0c068` → `0xb7c06a` (A18); Test der Verkleidung („tints the
    cladding under 1.2 m …"): Auswahl „z < −3,5 und y ≤ 1,2" (jetzt auch Band und Unterkante der
    Fenster) → Vertices mit Normale +Z bei z ≤ −3,5 (nur die Fläche zur Box), Erwartung
    `WOOD_CLADDING_TINT` × gebackener Faktor der Box (`BAKED_LIGHT.box[0]`, 1,1; Grund: das Licht ist
    jetzt in den Vertex-Farben).
  - `layout.test.js`, „cuts the surfaces along the material borders and changes no outline": Putz
    der Gassenwand 1,2 … 3,6 m → `aisleWall` 1,2 … 2,6 m plus `aisleWall.top` 2,6 … 3,6 m
    (Vereinfachung 1, siehe unten); der Test prüft jetzt beide Teile und dass sie zusammen
    dieselbe Fläche wie vorher bedecken.
  - Neu und ohne alte Erwartung: `baked-light.test.js`, `decor-plan.test.js`, `decor.test.js`,
    `props.test.js` („details of the fixed parts"), `bedding.test.js` (`cushionGeometry`),
    `particles.test.js` (`pointMaterial`), `placement.test.js` („decoration around"),
    `stable-scene.test.js` („details of the stable") und `tests/smoke/stable-details.spec.js`.
  - Fix-Runde: `stable-scene.test.js`, „shows the inside of a box …“: vier Einstreu-Ziele je 0,15 m →
    je 0,1 m und 0,15 m von den Wänden (acht Ziele, beide auf der Kissenfläche); `decor-plan.test.js`,
    „keeps the tools … out of every close view“: Teile 7 → 8 (die Schubkarre kommt dazu). Keine
    Erwartung wurde schwächer.
  - Dreiecke je Mesh in `stable-budget.test.js` und `stable-scene.test.js` sind nirgends fest
    eingetragen (nur die Grenzen, die unverändert blieben); `STABLE_LIMITS` ist nicht geändert.

## Vereinfachungen auf „Niedrig" (STA-025b, „Budget")

Der volle Plan ergab auf „Niedrig" 8 098 statische Dreiecke (Grenze 8 000). Gemessene Schritte
(Node, `scene-stats`):

1. Halfterleiste mit zwei statt drei Halftern (`halters` in `decorParts('low')`, Spec-Vereinfachung
   2) und Feuerlöscher mit 6 statt 8 Seiten: 8 098 → 8 010.
2. Kissen der Einstreu (Fläche innen 2 + Rand 16 = 18 Dreiecke je Box statt 12 der Platte):
   8 010 → 8 058.
3. Gassenwand über 2,6 m ohne Zellen (`aisleWall.top`, Spec-Vereinfachung 1), Flaschen im Regal mit
   4 statt 6 Seiten, Anbinde-Ringe an Seiten- und Gassenwand des Waschplatzes mit 6 statt 8
   Segmenten, Eimer ohne Bodenfläche: 8 058 → 7 938.

Schritt 3 gilt auf allen Stufen (gleiche Teile, nur Mittel und Hoch haben mehr Reserve). Nicht
nötig waren: Ornament nur ab „Mittel", Strick als Streifen, Rand mit vier Flächen.

Weitere Formvarianten auf „Niedrig“ (Runden 1 bis 3 und Fix-Runde, Koordinator-Entscheid 2026-12-06
an Stelle der Schritte 3 bis 5): Eimer mit 8 statt 12 Seiten, Feuerlöscher mit 6 Seiten und ohne Hebel,
Anbinde-Ringe mit 5 Segmenten, Flaschen mit 4 Seiten, Eimer und Feuerlöscher ohne Bodenfläche,
Ausblick mit einer statt zwei Hügelketten (Fix-Runde: − 4 Dreiecke je Ausblick, 19 Teile, etwa − 76
Dreiecke gegen + 12 für Flügel und Wiese; seit der letzten Fix-Runde 20 Teile mit dem Flügel nach
Süden), Rinnengitter und Ring um den Abfluss erst ab „Mittel“. Die Ausblicke der Boxenfenster haben
seit der letzten Fix-Runde auf jeder Stufe nur eine Hügelkette (siehe dort).

Der Rand der Einstreu hat auf allen Stufen 8 Flächen (16 Dreiecke), das Ornament des Bretts ist auf
allen Stufen dabei; die Halfterleiste trägt auf „Mittel" und „Hoch" drei Halfter. Ballen,
Schubkarre, Kübel und Lichtschein gibt es erst ab „Mittel", Katze, Nest, Halme und Staub nur auf
„Hoch".

## Entscheidungen der Review-Runde 1 (STA-025b)

- A15 (Türriegel): flache Stange aus verzinktem Stahl (grau, oben heller), 3 cm hoch (y 1,095 … 1,125),
  steht 0,035 m vor dem Türblatt (z ≤ 0,145), fährt mit dem Blatt; Test in `props.test.js` (Block
  „front set“).
- A20 (Tönung): Platten der Fronten mit dunkleren Kanten und Trittleiste unter 0,09 m (Test in
  `props.test.js`). Trennwände: Rahmen aus dunklem Holz (`PARTITION_FRAME`, Rail und Base, Leuchtdichte
  unter 0,7 × Holz-Mittel, Test); eine Trittleiste an der Trennwand gibt es nicht (ein eigenes Teil
  je Trennwand kostete etwa 90 Dreiecke, die „Niedrig" nicht hat). Das ist eine Vereinfachung gegenüber
  A20.
- Vereinfachungen auf „Niedrig" nach der Runde (Budget, Reserve 30): Eimer mit 8 statt 12 Seiten
  (`sides` in `decorParts('low')`), Feuerlöscher ohne Bodenfläche, Anbinde-Ringe mit 5 statt 6
  Segmenten. Die Halfter an den Fronten und an den Leisten sind für alle Stufen gleich (38 Dreiecke).
- Beleuchtung: kein Lichtschein am Boden des Waschplatzes (Lampe 8), der Fleck
  `glow.entrance` ist auf x 0,05 … 0,8 verkleinert, damit er den Fleck unter Lampe 1 nicht überdeckt.
- Hofpflaster reicht bis zum Ausblick (x −4,2), damit kein Hintergrund durchscheint (Runde 4: bis x 0).
- Die Schubkarre steht mit der Länge entlang z (Rad seitlich sichtbar): Teil x −2,1 … −1,5, z 0,1 …
  1,3.

## Entscheidungen der Review-Runde 2 (STA-025b)

- Blumenkübel: stehen jetzt innerhalb der Öffnung des Eingangs-Bildes, `planter.0` x −0,95 … −0,45,
  z 0,6 … 1,05 (vor der Schubkarre) und `planter.1` x −0,95 … −0,45, z 2,95 … 3,4 (vor dem
  Ballenstapel); sie liegen weder auf dem Ankunftsweg (x −2,5 … 0, z 1,4 … 2,6) noch in der Öffnung
  (x ±0,1). Test in `decor-plan.test.js`: Projektion mit der Eingangs-Kamera, mehr als 90 Prozent der
  Breite jedes Kübels liegen innerhalb der Öffnung.
- Tränken-Ecke (A2 gegen A3): Entscheidung: die wärmere, dunklere Stimmung (A3: Umgebung 0,5 → 0,4,
  Hauptlicht 1,2 → 1,0) geht der Klausel „nicht dunkler als nach STA-025a“ (A2) vor. Gemessen mit
  derselben STA-012-Methode: nach STA-025a 0,425 mit Dateien und 0,404 / 0,412 / 0,412 gesperrt, nach
  STA-025b 0,390 und 0,370 / 0,377 / 0,377 (etwa 8 Prozent dunkler; „niedrig“ gesperrt 0,370 liegt
  auch unter dem Wert vor STA-025a, 0,384). Ein Versuch, den Faktor `BAKED_LIGHT.box` von 1,1 / 1,07 /
  1,03 auf 1,2 / 1,17 / 1,12 anzuheben, brachte nur 0,3855 / 0,3926 / 0,3927 (die Ecke liegt im
  Schatten der Tränke, das Boxenlicht greift dort kaum) und wurde verworfen. Kriterium b6 (alle sechs
  Werte ≥ 0,3) hält mit Abstand. Der Koordinator hat A3 vor A2 entschieden (2026-12-06, siehe Runde 3).
- Rinne ohne Gitter (in Runde 3 ab „Mittel“ ersetzt, siehe oben): Entscheidung: die Rinne (A4) bleibt ein grauer Streifen (2 Dreiecke); ein Gitter
  aus kurzen Abschnitten kostete bei 28,5 m Länge über 400 Dreiecke und füllte die Reserve von
  „mittel“ (455) fast ganz. Das ist eine Vereinfachung gegenüber A4.
- Feuerlöscher: Schlauch (ein dunkler Streifen vom Ventil bis zur halben Höhe, 2 Dreiecke) und auf
  „mittel“ und „hoch“ ein Hebel über dem Ventil (6 Dreiecke); der Rumpf ist etwas schlanker (0,82 des
  Teils), damit der Schlauch im Teil bleibt. Statische Dreiecke danach 7 974 / 9 045 / 9 303, Reserve
  26 / 455 / 197 (gesamt je +4 / +16 / +16 gegenüber der Tabelle oben).
- Türriegel: sitzt jetzt an der Schließkante (−x, `−width/2 + 0,12 … + 0,42`), die Tür gleitet nach +x
  auf. Test in `props.test.js`.
- Staub (Entscheidung „Staub“): die Ausgangslage liegt in x 0,65 … 4 und z 0,8 … 3,2, so dass
  das Treiben (±0,35 m in x, ±0,25 m in z) im Volumen der Spec bleibt (x 0,3 … 6, z 0,5 … 3,5, y
  2,7 … 3,5); der Test prüft das über 60 s.
- Front-Regel: `partViolations` kennt die Regel `front` (z 0 … 0,15): nur auf der linken Platte
  (x0 … x0 + 1,15), höchstens 0,15 m tief, im Gitterband 1,2 … 2,2 m nur das Namensbrett. Die Teile der
  Fronten laufen in einem Test durch diese Regel.
- STA-012-Test „zeigt das Innere einer Box“: die vier Einstreu-Ziele liegen wieder 0,15 m von den
  Wänden, auf der Oberfläche des Kissens (gemessen mit einem Strahl von oben auf `stable-bedding`),
  damit die Ecken der Einstreu geprüft werden.
- Fenster-Koordinaten kommen aus `AISLE_WINDOW` und `BOX_WINDOW` in `layout.js`.
- Draw Calls der Flächen sind 19 / 23 / 23 (die Spec nennt jetzt dieselben Zahlen).

## Entscheidungen der Review-Runde 3 (STA-025b)

- Bilder und Messdateien: alle `after-b-*`-Bilder und beide Mess-Dateien neu erzeugt am Stand dieses
  Commits (Lauf mit `--assets` für `after-b-*`, mit `--block` für `after-b-blk-*` und das gesperrte
  Paar `after-b-{aisle,wash}-high-blocked.png`). Die Zahlen der Tabellen oben sind die dieses Laufs.
  Die Runden-Zahlen 7 970 / 9 029 / 9 287 (Runde 1) und 7 974 / 9 045 / 9 303 (Runde 2) gelten für
  frühere Stände.
- Tränken-Ecke: Werte unverändert gegenüber Runde 2 (0,390 mit Dateien, 0,370 / 0,377 / 0,377
  gesperrt, gegenüber 0,425 und 0,404 / 0,412 / 0,412 nach STA-025a). Der Boxen-Faktor ist nicht die
  Ursache (Versuch in Runde 2). Koordinator-Entscheid 2026-12-06: A3 (wärmere Stimmung) geht vor A2
  (Tränken-Ecke nicht dunkler als nach STA-025a); es gilt das Kriterium ≥ 0,3 (b6), es hält.
- Rinne mit Gitter: Entscheidung: ab „Mittel“ liegt über dem Streifen der Rinne ein Gitter aus
  kurzen Stäben und Schlitzen von 0,5 m (Teil `gutterGrate`, Prio B, Form `grate` mit `cells`, 57
  Zellen = 114 Dreiecke, abwechselnd hellgrau und dunkel). Auf „Niedrig“ bleibt der graue Streifen
  (Budget, Reserve 26); das ist die einzige verbleibende Vereinfachung gegenüber A4.
- Nasser Bereich: ab „Mittel“ hat der Gummiboden des Waschplatzes einen Ring Schnittlinien bei ±0,5 m
  um den Abfluss (Vertices dort, + 48 Dreiecke), und der Abfall des nassen Lichts ist glatt statt
  quadratisch (Plateau statt Spitze). Ring 0,6 m gegen 1,5 m: Faktor 0,67 statt 0,83.
  „Niedrig“ behält nur die Schnittlinien durch den Abfluss (Budget).
- Statische Dreiecke danach 7 974 / 9 207 / 9 465 (Grenzen 8 000 / 9 500 / 9 500).
- Feuerlöscher in Lücke 7 steht am fernen Ende der Lücke (dx 1,6 statt 0,4), damit das Rot im
  Waschplatz-Bild nicht vom Pferd ablenkt. Die Katze hat ein rotes (ingwerfarbenes) Fell
  (`0xc9803a`), damit sie sich vom Stroh und von den Planken abhebt.
- Wandregal und Eimer im Waschplatz bleiben nach A19 in der Ecke Stirnwand/Seitenwand (z 0,3 … 1,1);
  hinter dem Pferd sieht man sie aus der Kamera `wash` kaum. Entscheidung: Beleg ist das Bild ohne
  Pferd (`after-b-wet-*`, `det/washNoHorse-*`); eine Verschiebung wäre eine Änderung von A19
  (Planung).
- Raster: die obere Rückwand (`rearWall.upper`, nur an den Fensterlöchern geschnitten) und die
  Ziegelsockel der Eingangs- und der Endwand werden nicht im Raster von 1,2 m geschnitten, weil das
  Licht dort konstant ist (Boxen z < 0) und die Leibungen klein sind.
- Konstanten: `AISLE_LIGHT_ROWS` in `layout.js` (Zeilen 0,3 / 2,0 / 3,6, `dx` = Teilung / 2) ist
  die einzige Quelle für das Raster des Gassenbodens und die Lichtflecken in `baked-light.js`.
- Nicht umgesetzt (nur Kosmetik, ohne Wirkung auf ein Kriterium): gemeinsame Quad-Hilfen im
  Builder von `decor.js` für Lampen-, Wandlampen- und Schild-Formen (Refactoring der Datei, 1 265
  Zeilen, ohne Verhaltensänderung); als Folge-Aufräumen vermerkt.

## Entscheidungen der Review-Runde 4 (STA-025b)

Nach den drei Runden der Regel (CLAUDE.md) entschied der Koordinator am 2026-12-06 über eine
vierte Runde und danach über eine abschließende Fix-Runde mit frischer QA (siehe Ticket, „Offene
Punkte“). Runde 4 (Commit `f893c0a`):

- Der Boden am Eingang: `yard.paving` reicht jetzt von x −4,2 bis x 0 (vorher bis −0,1), so dass an
  der Schwelle kein Streifen Hintergrund durchscheint; Test „covers the threshold of the entrance“ in
  `layout.test.js`. Die Mini-Spec nennt jetzt dieselben Maße (Entscheidung „Ausblick und Hof“).
- Ticket: Nachweise ohne gemessene Zahlen, neuer Abschnitt „Offene Punkte“, datierte Koordinator-
  Entscheide (A3 vor A2, Review-Grenze).
- Mini-Spec und Anhang: A3 vor A2 festgehalten, die Einstreu-Ziele des STA-012-Tests als tatsächlich
  geändert beschrieben.
- Weitere medium- und kleinere Befunde dieser Runde sind nur als Stand des Commits belegt; die
  offenen stehen im Ticket unter „Offene Punkte“.

## Entscheidungen der abschließenden Fix-Runde (STA-025b)

Koordinator-Auftrag 2026-12-06 (Befunde aus Code-, Standards- und Sicht-QA):

- Ausblick am Eingang: eine Kamera in der Gasse vor Box 1 sah am Rand des 10 m breiten Ausblicks
  vorbei (Hügelkante, Hintergrund bis zum Boden, Pflaster endet im Leeren). Jetzt: `entrance.outlook`
  reicht von z −4,6 bis 7, von y −0,1 bis 12 (Hügel unverändert in der Höhe 4,5 über `horizon`), dazu
  ein Flügel `entrance.outlook.north` bei z −4,6 (x −4,2 … −0,1, beide überlappen an der Ecke und
  liegen unter dem Boden, damit keine Linie Hintergrund zwischen Ausblick und Boden bleibt) und die
  Wiese `yard.meadow` (Teil `light`, z −4,6 … 7, 2 cm unter dem Pflaster). Test in
  `decor-plan.test.js`: aus Kameras x 0,8 … 3,6, z 3,3 … 4,0, y 1,2 … 1,8 trifft jeder Strahl durch
  die Öffnung (z 0,5 … 3,5, y 0,1 … 2,9) hinter der Wand ein Teil; ohne Flügel und Wiese scheitert er.
  Kameras näher als x 0,8 an der Öffnung kommen in der Gasse nicht vor (die Nahansicht steht bei
  x ≥ 1,0). Bilder `after-b-close-1-*` und `after-b-diag-*` zeigen Nahansicht Box 1 und schräge
  Blicke zum Eingang.
- Dreiecke: Flügel und Wiese kosten + 12 Dreiecke; der Flügel hatte auf jeder Stufe nur eine
  Hügelkette (in der letzten Fix-Runde geändert, siehe dort), und auf „Niedrig“ haben alle Ausblicke
  nur eine Hügelkette (`ridges`, Vereinfachung auf Niedrig, siehe dort).
- Hofpflaster ohne gebackenes Licht (`unbaked`): seit der Verlängerung bis x 0 lag die Ecke
  (0, 0, −1) im Kasten des Gebäudes und bekam den Boxen-Faktor, ein warmer Verlauf zog sich diagonal
  über den Hof; Test „leaves the paving of the yard unlit“ in `props.test.js`.
- Schubkarre: neu bei x −3,8 … −3,2, z −0,1 … 1,1 (vorher x −2,1 … −1,5): in der Nahansicht von Box 1
  erschien sie am linken Bildrand und wirkte wie ein Angebot zum Ausmisten; der Test der
  Nah-Kegel („keeps the tools of the aisle wall, the wheelbarrow and the bales out of every close view
  of a box“) schließt sie jetzt ein, die Übergabe in STA-013a ist ergänzt. Der Eingangs-Kamera bleibt
  sie sichtbar.
- Blumenkübel: eigener Samen je Kübel (`seed` 0 und 1), vorher hatten beide dieselben Blumen. Eigene
  Blumen statt `flower-geometry.js`, Begründung in der Mini-Spec (Entscheidung „Blumenkübel“).
- Quad-Hilfen: `rect` und `frame` im Builder von `decor.js` für Lampe, Wandlampe und Namensschild
  (Rand, Mitte, Hufeisen); gleiche Dreiecke, weniger Quellzeilen.
- Gemeinsame Konstanten: `BALE_SIZE` und `TRIM_WOOD` stehen in `decor-plan.js` und werden von
  `decor.js` genutzt; `HALTER_COLORS.length` statt der festen 8; Fenster-Z-Werte und Freiflächen aus
  `STABLE_LAYOUT`, soweit dort vorhanden.
- Kommentare: Katze (ingwerfarben), Gitter (`cells`), Kante des Bodenlichts (z 0 und z 4), Kopf von
  `stable-scene.js` (Dekoration) berichtigt.
- STA-012-Test „shows the inside of a box“: die Einstreu-Ziele liegen jetzt in zwei Abständen von den
  Wänden, 0,1 m und 0,15 m, beide auf der Oberfläche des Kissens (Strahl von oben); die Ecken
  sind damit nicht schwächer geprüft als vor STA-025b.
- Vereinfachungen auf „Niedrig“ (Koordinator-Entscheid 2026-12-06): statt der Schritte 3 bis 5 der
  Liste im Ticket gelten die Varianten aus „Vereinfachungen auf Niedrig“ (Mini-Spec, Entscheidung
  „Vereinfachungen auf Niedrig“); die Architektur nennt sie in der Stufen-Regel.
- Reihenfolge: die Abschnitte der Runden stehen jetzt in der Reihenfolge 1, 2, 3, 4.

## Entscheidungen der letzten Fix-Runde: Ränder des Ausblicks (STA-025b)

Koordinator-Auftrag 2026-12-06 nach der Prüf-Grenze (ein letzter Commit):

- Eingang (major): eine Kamera an der Boxenseite vor Box 1 (z 0,3 … 0,7), die schräg durch den
  Eingang nach Süden blickt, sah hinter dem Ende der Hügelwand (z 7) die Hintergrundfarbe
  (Scratch-Bild vorher `r7/old-boxside*-high.png`, nachher `r7/chk-boxside*-*.png`, Kamera `boxside`
  (2,0; 1,6; 0,4) → (−3; 1,3; 5) und `boxside2` (0,9; 1,4; 0,3) → (−2; 1,6; 6)). Neu ist der Flügel
  `entrance.outlook.south` (x −4,22 … −0,1, z 6,98 … 7, y −0,1 … 12, Blick nach −z), so dass Hügelwand
  und beide Flügel den Hof von drei Seiten schließen. Beide Flügel haben jetzt die Hügelketten der
  Hügelwand (eine auf „Niedrig“, sonst zwei, Höhe `horizon` 4,5); der Nord-Flügel beginnt an der Ecke
  mit den Höhen des Nord-Endes der Hügelwand, der Süd-Flügel ist gespiegelt (`mirror`, neu in
  `outlookShape`: die Gipfel stehen bei 1 − at) und beginnt mit den Höhen des Süd-Endes. Damit
  verschwindet die Pappkanten-Stufe an der Ecke. Tests: `decor-plan.test.js` („surrounds the opening
  …“ jetzt auch mit Kameras bei z 0,3 und 0,7; vorher rot), `layout.test.js` (Süd-Flügel, „draws the
  wings with the ridges of the wall of hills“), `decor.test.js` („mirrors the hills of an outlook“,
  „lets the hills of the entrance go on round both corners of the yard“).
- Fenster (medium): die Ausblicke der Gassenfenster (x ± 0,6 um die Öffnung) waren für schräge feste
  Kameras zu schmal; in `aisle` zeigten die fernen Ränder der Fenster 0 und 1 die Hintergrundfarbe,
  in `wash` der Rand von Fenster 8. Neu liegen die Ausblicke `window.i` lückenlos nebeneinander, je
  eine Box-Teilung breit (Grenzen bei 3,6 · i + 0,1; der erste ab x −0,1, der letzte bis 33,8 hinter
  dem Ende des Gebäudes), jeder zweite gespiegelt, so dass ein schräger Blick durch ein Fenster auf den
  Ausblick des Nachbarn trifft und die Hügel ohne Stufe weiterlaufen. Gleich für die Boxenfenster:
  `boxWindow.b.outlook` je eine Teilung (x0 + 0,7 … x0 + 4,3, der letzte 0,7 m länger), jeder zweite
  gespiegelt. Keine zusätzlichen Dreiecke (nur breitere Quader). Test `decor-plan.test.js` („shows the
  view outside through every window to the fixed cameras“): aus `aisle`, `entrance`, `boxes`, `wash`
  und `close-1` … `close-8`, je bei Seitenverhältnis 1,6 und 568/320, trifft jeder Strahl, der beide
  Flächen der Wand im Fenster passiert und im Sichtkegel liegt, einen Ausblick (vorher rot an
  `window.0`, `window.1`, `window.8` und den Boxenfenstern 5 bis 8). Dazu `layout.test.js` („joins the
  views behind the windows without a gap“), `decor-plan.test.js` („joins the views behind the box
  windows without a gap“) und `decor.test.js` („lets the hills behind the windows go on from one
  window to the next“).
- Budget: Der Süd-Flügel kostet 6 Dreiecke auf „Niedrig“ und 10 auf „Mittel“ und „Hoch“, die zweite
  Hügelkette des Nord-Flügels 4 auf „Mittel“ und „Hoch“. Mit laufenden Effekten lag „Hoch“ vorher bei
  9 497 von 9 500; der Budget-Test schlug mit 9 511 fehl. Ausgleich (Formvariante, keine Änderung der
  Grenzen): Die Ausblicke der Boxenfenster haben auf jeder Stufe eine Hügelkette (`ridges: 1` am
  Teil, `levelPart` setzt keine Hügelketten mehr): Die nahe Kette reicht bis 0,18 der Höhe des
  Ausblicks, also bis 2,17 m, das Fenster beginnt bei 2,3 m, und jede Kamera unter 2,3 m sieht durch
  das Fenster nach oben, also nie auf diese Kette (Test „joins the views behind the box windows …“
  prüft beides); − 4 Dreiecke je Boxenfenster, − 32 auf „Mittel“ und „Hoch“.
- Statische Dreiecke (Node, `scene-stats`, ohne Effekte): 7 910 / 9 215 / 9 473 → 7 916 / 9 197 /
  9 455; mit laufenden Effekten (wie im Budget-Test) 7 934 / 9 239 / 9 497 → 7 940 / 9 221 / 9 479.
  Reserve statisch 84 / 303 / 45, mit Effekten 60 / 279 / 21 (Grenzen 8 000 / 9 500 / 9 500).
- Geänderte Erwartung (Test aus STA-025b): „puts the same things in every box, the same relative to
  x0“ vergleicht in der Familie `boxWindow` die Teile in der Box; der Ausblick hinter dem Fenster
  liegt außerhalb der Box, schließt an die Nachbarn an und ist deshalb nicht mehr in jeder Box gleich
  (gespiegelt bzw. am Ende länger). Seine Lage prüft der neue Test „joins the views behind the box
  windows without a gap“.
- Architektur: „Vorgezogene Umsetzung“ nennt jetzt als Constraint, dass STA-013a, STA-016a und
  STA-020 in den unveränderten `STABLE_LIMITS` bleiben.
- Bilder: alle `after-b-*` neu (siehe „Gemessene Werte nach STA-025a und nach STA-025b“); in keinem
  Bild liegt ein Pixel der Hintergrundfarbe (sRGB 223, 238, 247, ± 1) (Prüf-Skript
  `<scratch>/r7/clear.py`; vorher 7 146 Pixel in `after-b-aisle-*`).

## Phasen-Commits

Phase A (STA-025a) umfasst die Commits `894a6fa` (enthält die ganze Umsetzung, Betreff nennt nur
Runde 1), `2835c8c` (Runde 2) und `b6b20c7` (Runde 3), dazu die Doku-Commits `64a5a2c`, `49543cd`
und `50b75db` (Index). Phase B (STA-025b) beginnt auf `50b75db`.

## Abweichungen der Umsetzung von STA-025a

(Aus der Mini-Spec hierher verschoben, damit die Mini-Spec nur ihre sieben Abschnitte hat.)

- Das Register führt `download` und `sourceSha256` als Listen (eine Quelldatei je Eintrag, z. B.
  Farbe und Umgebungsverdeckung); der Prüfer verlangt je Download einen Hash.
- Der Ziegelsockel läuft an der ganzen Gassenwand, auch auf dem Stück der Waschbox (STA-025b
  ersetzt ihn dort durch Fliesen, Mini-Spec Entscheidung „layout").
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
  Zaun oder Gitter (siehe „Stil-Prüfpunkt", Runde 3, Fliesen).
- `createStableTextures` nimmt eine vorbereitete Datei nur, wenn ihre Kante der Kante des Plans der
  Stufe entspricht (die Stufe kann sich während des Ladens ändern); alle nicht benutzten
  vorbereiteten Texturen werden dort freigegeben, und der Szenen-Slot gibt sie frei, wenn der Bau
  der Szene wirft.
- Tönung = Zielfarbe / Mittelwert der Textur (linear); Ersatztexturen tragen den Mittelwert aus
  `recipe.mean` (±1/255 geprüft).

## Ausgangslage für STA-025b (gemessen auf `50b75db`)

- Streuung der Gassen-Übersicht vor STA-025a, aus `<scratch>/before-aisle-{low,medium,high}.png`
  nachgerechnet (gleiche Methode wie `render-sta025.mjs`): 0,0903 auf allen drei Stufen (Mittel
  0,651). Schwelle für STA-025b (Kriterium „rechtes Drittel"): ≥ 0,181 je Stufe. Nach STA-025a:
  0,157 / 0,158 / 0,160 (reicht noch nicht).
- Dreiecke je Mesh nach STA-025a (Node, `scene-stats`): shell 252, wood 264, metal 1 114, lamps
  168, paving 24 / 12 / 12, brick 48, tiles – / 24 / 24, rubber – / 12 / 12; statisch 5 542 /
  5 630 / 5 726. A1 ersetzt jetzt 216 (Niedrig) bzw. 240 (Mittel, Hoch) Dreiecke statt 144 (die
  Quader von Pflaster, Ziegel, Fliesen und Gummi aus STA-025a gehen im Raster auf). Plan neu:
  5 542 − 216 + 496 + 1 964 ≈ 7 786; 5 630 − 240 + 718 + 1 964 + 350 ≈ 8 422; 5 726 − 240 + 718 +
  1 964 + 350 + 153 ≈ 8 671 (Reserve ≈ 214 / 1 078 / 829, wie geplant).
- Draw Calls Messbild B 19 / 21 / 21 → Plan 20 / 24 / 25; Programme App 12 (alle Stufen), Scratch
  13; Tränken-Ecke 0,425 (Dateien) bzw. 0,404–0,412 (gesperrt).

## Gemessene Werte nach STA-025a und nach STA-025b

Je Stufe und Kamera: Dreiecke Messbild A, Draw Calls Messbild B, Dreiecke mit Beispiel-Bestand,
Shader-Programme, Leuchtdichte der Tränken-Ecke (mit und ohne Medien), Standardabweichung im
rechten Drittel der Gassen-Übersicht (nur nach STA-025b), Datei-Größen und Precache.

Nach STA-025a (Runde 3, in Runde 3 unverändert nachgemessen gegenüber Runde 2, `<scratch>/after-a-measure.json` und `after-a-blocked-measure.json`,
Beispiel-Bestand, 1280 × 800, Pixel-Verhältnis 1). Je Stufe und feste Kamera: Dreiecke Messbild A /
Draw Calls Messbild B (je Stufe gleich für alle Kameras) / Dreiecke und Draw Calls im Bild mit
Beispiel-Bestand / Shader-Programme:

| Stufe   | Messbild A | Messbild B | aisle        | boxes        | wash/entrance | close-2      | close-3      | close-6      | Programme |
| ------- | ---------- | ---------- | ------------ | ------------ | ------------- | ------------ | ------------ | ------------ | --------- |
| niedrig | 5542       | 19         | 24754 / 24   | 21552 / 23   | 8744 / 19     | 18350 / 22   | 21552 / 23   | 15148 / 21   | 13        |
| mittel  | 5630       | 21         | 24842 / 26   | 21640 / 25   | 8832 / 21     | 18438 / 24   | 21640 / 25   | 15236 / 23   | 13        |
| hoch    | 5726       | 21         | 24938 / 26   | 21736 / 25   | 8928 / 21     | 18534 / 24   | 21736 / 25   | 15332 / 23   | 13        |

Vorher (Ausgangswerte): Messbild A 5470 / 5534 / 5630, Messbild B 17, Programme 13. Mit gesperrten
Medien sind alle diese Zahlen gleich (gleiche Meshes und Programme). Texturen im Stall
(`renderer.info.memory.textures`): niedrig 5, mittel 8, hoch 8 (Plan + 1 für den Sprite der
Effekte); Dateien: keine fehlgeschlagen, gesperrt: alle des Plans (4 / 7 / 7).

Leuchtdichte der Tränken-Ecke: siehe „Stil-Prüfpunkt". Standardabweichung der Gassen-Übersicht (rechtes
Drittel, relative Leuchtdichte, vorher 0,0903 auf „Mittel"): niedrig 0,157, mittel 0,158, hoch
0,160, mit gesperrten Medien 0,156. Dateien: 15 WebP, zusammen 254440 Byte (Größen je Datei in
`assets/manifest.json`; über der Obergrenze von 163840 Byte je Datei liegt keine, größte Datei Stroh
512 mit 111232 Byte).

Nach STA-025b, Stand nach der letzten Fix-Runde (Ränder des Ausblicks; HEAD dieses Commits;
`<scratch>/after-b-measure.json` mit Dateien, `after-b-blk-measure.json` mit gesperrten Medien; der
Stand der abschließenden Fix-Runde liegt in `<scratch>/r7/prev/`, die Stände von Runde 3 als
`after-b-measure.round3.json` und `after-b-blk-measure.round3.json`, die Rundenstände 1 und 2 als
`after-b-measure.round1.json`, `after-b-blk-measure.round1.json` und im Ordner `old-r3/`; alle
Bilder `after-b-*.png` stammen aus den Läufen dieser Fix-Runde mit `--assets` bzw. `--assets --block`
und passen zu diesem Stand, auch `after-b-blk-*` und `after-b-{aisle,wash}-high-blocked.png`, dazu
die Kameras `close-1` (Nahansicht Box 1), `diag` und `diag2` (schräge Blicke zum Eingang, aus
`render-r5.mjs`, sonst gleich `render-sta025.mjs`); Beispiel-Bestand, 1280 × 800,
Pixel-Verhältnis 1).
Je Stufe und feste Kamera: Dreiecke Messbild A / Draw Calls Messbild B / Dreiecke und Draw Calls im
Bild mit Beispiel-Bestand / Shader-Programme im Scratch-Renderer (13 / 14 / 14, das sind in der App
12 / 13 / 13 wie bei „Ausgangswerte": der Scratch-Renderer hat ein Programm mehr):

| Stufe   | Messbild A | Messbild B | aisle      | boxes      | wash/entrance | close-2    | close-3    | close-6    | Programme (Scratch) |
| ------- | ---------- | ---------- | ---------- | ---------- | ------------- | ---------- | ---------- | ---------- | ------------------- |
| niedrig | 7916       | 20         | 27128 / 25 | 23926 / 24 | 11118 / 20    | 20724 / 23 | 23926 / 24 | 17522 / 22 | 13                  |
| mittel  | 9197       | 24         | 28409 / 29 | 25207 / 28 | 12399 / 24    | 22005 / 27 | 25207 / 28 | 18803 / 26 | 14                  |
| hoch    | 9455       | 25         | 28667 / 30 | 25465 / 29 | 12657 / 25    | 22263 / 28 | 25465 / 29 | 19061 / 27 | 14                  |

(Nahansicht Box 1 / `close-1`: 17522 / 22, 18803 / 26, 19061 / 27; schräger Blick `diag` wie `wash`.
Vor der letzten Fix-Runde: Messbild A 7910 / 9215 / 9473, alle Spalten um dieselbe Differenz.)

Grenzen (unverändert): statisch 8 000 / 9 500 / 9 500, gesamt 42 500 / 51 500 / 110 500, Draw Calls
22 / 26 / 30; Reserve statisch 84 / 303 / 45, mit laufenden Effekten (Budget-Test) 60 / 279 / 21
(vor der letzten Fix-Runde 90 / 285 / 27, mit Effekten 66 / 261 / 3; nach Runde 3: 26 / 293 / 35; nach Runde 2: 26 / 455 / 197; nach der ersten Umsetzung 62 / 631 / 385; die
Review-Runde 1 hat das Halfter mit Backenstücken, Kehlriemen und D-Ringen, runde Baumkronen, die
Katze, die Flaschen und den Riegel reicher gemacht, Dreiecke je Halfter 32 → 38). Draw Calls der
Flächen: 19 / 23 / 23; mit `stable-fx-points` und `stable-dust` 20 / 24 / 25. Mit gesperrten Medien
sind Messbild A, Messbild B und Programme gleich.

Leuchtdichte der Tränken-Ecke (x0 + 0,62; 0,6; −3,35, Box 3 schmutzig, Front ausgeblendet), je
Stufe, mit und ohne Medien (Kriterium b6, alle sechs Werte ≥ 0,3):

| Stufe   | mit Dateien | mit gesperrten Medien |
| ------- | ----------- | --------------------- |
| niedrig | 0,390       | 0,370                 |
| mittel  | 0,390       | 0,377                 |
| hoch    | 0,390       | 0,377                 |

(Fix-Runden: 0,390 / 0,390 / 0,390 mit Dateien, 0,370 / 0,377 / 0,377 gesperrt, unverändert; zu A2 gegen A3 gilt der Koordinator-Entscheid 2026-12-06,
siehe „Entscheidungen der Review-Runde 3“.)

Standardabweichung der Gassen-Übersicht im rechten Drittel (x ≥ 2/3, y 160 … 640 von 800, lineare
Leuchtdichte; Mittel 0,397 / 0,398 / 0,398): niedrig 0,2517, mittel 0,2526, hoch 0,2531 (≥ 0,181,
vorher 0,0903); gesperrt 0,2524 / 0,2521 / 0,2522. Vor der letzten Fix-Runde 0,2585 / 0,2594 /
0,2598 und gesperrt 0,2592 / 0,2589 / 0,2590: das rechte Drittel zeigt in den Fenstern jetzt Hügel
statt der Hintergrundfarbe. Smoke `stable-details.spec.js` (D3) prüft Messbild A und B
und die Programme mit gesperrten Medien.

Nasser Bereich um den Abfluss (mittlere Leuchtdichte der Pixel auf einem Ring von 0,6 m um den
Abfluss gegen einen Ring von 1,5 m, Kamera `wash` ohne Pferd; Bild `after-b-wash-*`, `x-wet`):

| Stufe   | Ring 0,6 m / Ring 1,5 m mit Dateien | mit gesperrten Medien |
| ------- | ----------------------------------- | --------------------- |
| niedrig | 0,029 / 0,045                       | 0,030 / 0,045         |
| mittel  | 0,103 / 0,154                       | 0,099 / 0,148         |
| hoch    | 0,103 / 0,154                       | 0,099 / 0,148         |

Der Ring um den Abfluss ist auf jeder Stufe dunkler (Faktor 0,65 … 0,67; in Runde 2 war es 0,78 …
0,83, siehe „Entscheidungen der Review-Runde 3“). Ursache des gelben Flecks
in Runde 1: der Lichtschein-Fleck `glow.floor.8` unter der Lampe 8 lag über dem Abfluss; es gibt jetzt
keinen Lichtfleck am Boden des Waschplatzes, und der nasse Bereich ist dunkler (0,45 statt 0,62),
größer (Radius 1,4 m) und kühl (Rot stärker abgedunkelt als Blau).

Vergleichsbasis der Wand-Prüfung (b36, `props.test.js`, Block „the wall of the aisle on low/medium“):
Der Ziegelsockel hat eine Vertex-Farbe, die die dunkle Ziegel-Textur aufhellt (Tönung über dem
Mittel); gezeichnet wird Vertex-Farbe × Mittel der Textur (`FALLBACK_MEAN`, linear). Verglichen wird
deshalb (1) am Ziegelsockel der Vertex bei y = 0 mit dem Vertex derselben Spalte bei y = 1,2 (reine
Vertex-Farben, gleiche Tönung) und (2) die gezeichnete Leuchtdichte (Vertex-Farbe × Mittel der Textur;
auf „Niedrig" hat der Putz keine Textur, dort gilt die Vertex-Farbe) des Fußes gegen den Putz-Vertex
bei y = 1,5 sowie der Deckenkante (y = 3,6) gegen den Putz bei y = 1,5.

Band der Holzverkleidung (1,2 … 2,2 m): Tönung × Mittel der Holz-Textur = 0,170 ≤ 0,178 (gleich für
die Datei und das Canvas-Holz, beide haben den Mittelwert aus `FALLBACK_MEAN`); unter Palomino
(0,328) 0,158, unter Schimmel (0,713) 0,543. Mit dem gebackenen Licht der Box (× 1,07) liegt die
Fläche bei 0,183.

## Nachtrag 2026-12-09 (Werte aus den Tickets verschoben)

**Gezeichnetes Holz und Stroh** (Ziel-Tönungen von Decke und Balken, A6; gemessen in Chromium mit einem Skript im Scratchpad, kein bleibender Test): das gezeichnete Holz ist im Mittel 4,9 % dunkler als der angenommene Mittelwert (Leuchtdichte 0,185 gegen 0,194), das Stroh 2 % heller. Die Ziele 0,48 und 0,19 sind damit um rund 5 % zu hoch angesetzt; die Tests (≥ 0,7 × Ziel) bleiben gültig.

**Datei-Köpfe:** Der Kopf von `stable-scene.js` hat rund 20 statt rund 80 Zeilen; `layout.js` nennt nur noch die Schnittstelle; der Kopf von `decor.js` hat 20 Zeilen.

**Dreiecks-Reserve:** Auf „Hoch“ liegt die statische Reserve bei 45 Dreiecken, mit laufenden Effekten bei 21 (Grenze 9 500 statische Dreiecke); auf „Niedrig“ 84 / 60, auf „Mittel“ 303 / 279 (siehe die Zeilen oben).

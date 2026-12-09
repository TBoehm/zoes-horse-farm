# STA-024 – Messwerte (Anhang der Mini-Spec)

Stand 2026-12-08. Alle Zahlen stammen aus dem Container mit Software-Rendering (SwiftShader, 640 × 400
Pixel, kein GPU). Sie sind ein Bezugswert für Dreiecke, Draw Calls, Programme und Speicher; die
Bildrate und die Bildzeit sagen über ein echtes Gerät nichts. Die Messung am Tablet ist
[STA-027](../../features/pferdestall/tasks/STA-027-web-messung-tablet.md).

Nach Prüfrunde 2 (2026-12-09) hat die Tour den Schritt `close-4` (Nahansicht der ausgemisteten Box 4,
nach `unsaddle-3`). Die Tabellen unten stammen aus dem Lauf vor diesem Schritt (19 Schritte); `close-4`
ist noch nicht gemessen und kommt mit dem nächsten Lauf des Koordinators.

## Abweichung des festen Ansatzes von den echten Kennzahlen (`stable-budget.test.js`)

`horseLoad(horses, { gear: 'real' })` rechnet Decke (jedes Pferd) und Sattelzeug (Fokus-Pferd) mit den
Kennzahlen aus `render-metrics.js`; `gear: 'allowance'` ist der feste Ansatz aus STA-012. Für 8 Boxen
(Pferde und Ponys gemischt), je Stufe, gleich für jede Fokus-Box (Ansatz minus echt):

| Stufe | Dreiecke | Draw Calls | Bytes |
| --- | --- | --- | --- |
| Niedrig | 1916 | 0 | 326208 |
| Mittel | 1980 | 0 | 326536 |
| Hoch | 8360 | 0 | 832744 |

Mit den echten Kennzahlen (Fokus-Box 1, gemischt): Niedrig 32228 Dreiecke / 17 Draw Calls / 510268
Bytes, Mittel 39492 / 17 / 849884, Hoch 92394 / 17 / 2137360. Der Ansatz war damit auf jeder Stufe
größer als der echte Wert; die Grenzen aus `STABLE_LIMITS` und `estimateStableMB` (nie größer als der
Reitplatz) halten mit beiden Werten.

## Tour der Prüf-Seite je Stufe (`stable-harness.spec.js` › `the stable page runs its tour on <level>`)

Die Spalten sind die Werte, die die Seite je Schritt in der Messzeile zeigt (Mittel über die Haltezeit des
Schritts). `Speicher` ist die Abschätzung des Stalls, `Reitplatz` die des Reitplatzes derselben Stufe.
Die Draw Calls der Tour enthalten Pferde, Decke und Sattel; die Grenze `drawCalls` aus `STABLE_LIMITS`
gilt für das Messbild B (Stall ohne Pferde, siehe unten).


### Niedrig

| Schritt | fps | Bildzeit (ms) | Draw Calls | Dreiecke | Speicher (MB) | Reitplatz (MB) |
| --- | --- | --- | --- | --- | --- | --- |
| aisle-1 | 24.2 | 41.4 | 23 | 17650 | 21.25 | 22.01 |
| aisle-2 | 42 | 23.8 | 25 | 21580 | 21.25 | 22.01 |
| aisle-3 | 42.6 | 23.5 | 26 | 24782 | 21.25 | 22.01 |
| aisle-4 | 46.9 | 21.3 | 26 | 24782 | 21.25 | 22.01 |
| aisle-5 | 45.5 | 22 | 24 | 20852 | 21.25 | 22.01 |
| aisle-6 | 43.4 | 23 | 25 | 24054 | 21.25 | 22.01 |
| aisle-7 | 46.7 | 21.4 | 24 | 20852 | 21.25 | 22.01 |
| aisle-8 | 49.3 | 20.3 | 22 | 14448 | 21.25 | 22.01 |
| close-2 | 39 | 25.7 | 24 | 18378 | 21.25 | 22.01 |
| close-3 | 36.5 | 27.4 | 24 | 18378 | 21.25 | 22.01 |
| saddle-3 | 38.2 | 26.2 | 25 | 19038 | 21.25 | 22.01 |
| unsaddle-3 | 36.8 | 27.2 | 25 | 19038 | 21.25 | 22.01 |
| groom-2 | 37 | 27 | 24 | 18378 | 21.25 | 22.01 |
| drywalk-2 | 33.1 | 30.2 | 24 | 18378 | 21.25 | 22.01 |
| wash-6 | 31.8 | 31.5 | 23 | 17650 | 21.25 | 22.01 |
| dry-6 | 38.6 | 25.9 | 23 | 17650 | 21.25 | 22.01 |
| free-8 | 60 | 16.7 | 21 | 11230 | 21.04 | 22.01 |
| movein-8 | 52.2 | 19.2 | 22 | 14448 | 21.04 | 22.01 |
| roster-8 | 54 | 18.5 | 22 | 14448 | 21.25 | 22.01 |

Größte Werte der Tour: 24782 Dreiecke, 26 Draw Calls.

### Mittel

| Schritt | fps | Bildzeit (ms) | Draw Calls | Dreiecke | Speicher (MB) | Reitplatz (MB) |
| --- | --- | --- | --- | --- | --- | --- |
| aisle-1 | 15.9 | 63 | 27 | 24059 | 30.66 | 45.23 |
| aisle-2 | 24.2 | 41.3 | 29 | 27989 | 30.66 | 45.23 |
| aisle-3 | 23.8 | 42.1 | 30 | 31783 | 30.66 | 45.23 |
| aisle-4 | 24.2 | 41.3 | 30 | 31191 | 30.66 | 45.23 |
| aisle-5 | 23.8 | 42 | 28 | 27261 | 30.66 | 45.23 |
| aisle-6 | 25.1 | 39.8 | 29 | 30463 | 30.66 | 45.23 |
| aisle-7 | 23.8 | 42 | 28 | 27261 | 30.66 | 45.23 |
| aisle-8 | 27.5 | 36.4 | 26 | 20857 | 30.66 | 45.23 |
| close-2 | 20.1 | 49.6 | 28 | 24787 | 30.66 | 45.23 |
| close-3 | 19.6 | 51.1 | 28 | 25379 | 30.66 | 45.23 |
| saddle-3 | 19.6 | 51.1 | 29 | 27583 | 30.66 | 45.23 |
| unsaddle-3 | 20.5 | 48.8 | 29 | 27583 | 30.66 | 45.23 |
| groom-2 | 20.7 | 48.2 | 28 | 24787 | 30.66 | 45.23 |
| drywalk-2 | 20.7 | 48.4 | 28 | 24787 | 30.66 | 45.23 |
| wash-6 | 17.4 | 57.5 | 27 | 24059 | 30.66 | 45.23 |
| dry-6 | 19.7 | 50.8 | 27 | 24059 | 30.66 | 45.23 |
| free-8 | 31.2 | 32.1 | 25 | 12511 | 30.12 | 45.23 |
| movein-8 | 26.1 | 38.4 | 26 | 20857 | 30.12 | 45.23 |
| roster-8 | 28.9 | 34.6 | 26 | 20857 | 30.66 | 45.23 |

Größte Werte der Tour: 31783 Dreiecke, 30 Draw Calls.

### Hoch

| Schritt | fps | Bildzeit (ms) | Draw Calls | Dreiecke | Speicher (MB) | Reitplatz (MB) |
| --- | --- | --- | --- | --- | --- | --- |
| aisle-1 | 10.6 | 94.7 | 29 | 44879 | 36.14 | 73.94 |
| aisle-2 | 13.2 | 75.8 | 30 | 53209 | 36.14 | 73.94 |
| aisle-3 | 15.3 | 65.1 | 31 | 63163 | 36.14 | 73.94 |
| aisle-4 | 14.5 | 68.9 | 31 | 61539 | 36.14 | 73.94 |
| aisle-5 | 14 | 71.4 | 31 | 61539 | 36.14 | 73.94 |
| aisle-6 | 13.8 | 72.2 | 30 | 60219 | 36.14 | 73.94 |
| aisle-7 | 16.6 | 60.3 | 29 | 51889 | 36.14 | 73.94 |
| aisle-8 | 17.1 | 58.3 | 28 | 43559 | 36.14 | 73.94 |
| close-2 | 13.6 | 73.3 | 29 | 44879 | 36.14 | 73.94 |
| close-3 | 12.9 | 77.8 | 29 | 46503 | 36.14 | 73.94 |
| saddle-3 | 13.3 | 75 | 30 | 50959 | 36.14 | 73.94 |
| unsaddle-3 | 13.8 | 72.2 | 30 | 50959 | 36.14 | 73.94 |
| groom-2 | 12.5 | 79.9 | 29 | 44879 | 36.14 | 73.94 |
| drywalk-2 | 12.3 | 81.2 | 29 | 44879 | 36.14 | 73.94 |
| wash-6 | 12.7 | 78.5 | 28 | 43559 | 36.14 | 73.94 |
| dry-6 | 14.3 | 69.9 | 28 | 43559 | 36.14 | 73.94 |
| free-8 | 21 | 47.5 | 27 | 26227 | 35.04 | 73.94 |
| movein-8 | 16 | 62.5 | 28 | 43559 | 35.04 | 73.94 |
| roster-8 | 16.9 | 59.3 | 28 | 43559 | 36.14 | 73.94 |

Größte Werte der Tour: 63163 Dreiecke, 31 Draw Calls.

## Feste Kameras (`shot`, `stable-harness.spec.js` › `shot <camera> on <level> (files | blocked)`)

A = gezeichnete Dreiecke im Messbild „Stall ohne Pferde" (Grenze `staticTriangles`), B = Draw Calls im
Messbild B (Grenze `drawCalls`), Bestand = Dreiecke mit dem Beispiel-Bestand (Grenze `triangles`),
Programme = Shader-Programme der App (Grenze 12 auf „Niedrig", 13 auf „Mittel" und „Hoch"). Mit
blockierten Medien sind A, B, die Programme und der Bestand gleich wie mit geladenen.

| Stufe | Kamera | A | B | Programme | Bestand (Dreiecke) |
| --- | --- | --- | --- | --- | --- |
| Niedrig | aisle | 7916 | 20 | 12 | 27224 |
| Niedrig | boxes | 7916 | 20 | 12 | 24022 |
| Niedrig | wash | 7916 | 20 | 12 | 8012 |
| Niedrig | entrance | 7916 | 20 | 12 | 11214 |
| Niedrig | close-2 | 7916 | 20 | 12 | 17618 |
| Niedrig | close-3 | 7916 | 20 | 12 | 17618 |
| Niedrig | close-6 | 7916 | 20 | 12 | 14416 |
| Mittel | aisle | 9197 | 24 | 13 | 33633 |
| Mittel | boxes | 9197 | 24 | 13 | 30431 |
| Mittel | wash | 9197 | 24 | 13 | 9293 |
| Mittel | entrance | 9197 | 24 | 13 | 12495 |
| Mittel | close-2 | 9197 | 24 | 13 | 24027 |
| Mittel | close-3 | 9197 | 24 | 13 | 24027 |
| Mittel | close-6 | 9197 | 24 | 13 | 20825 |
| Hoch | aisle | 9455 | 25 | 13 | 68517 |
| Hoch | boxes | 9455 | 25 | 13 | 60187 |
| Hoch | wash | 9455 | 25 | 13 | 9551 |
| Hoch | entrance | 9455 | 25 | 13 | 17881 |
| Hoch | close-2 | 9455 | 25 | 13 | 43527 |
| Hoch | close-3 | 9455 | 25 | 13 | 43527 |
| Hoch | close-6 | 9455 | 25 | 13 | 35197 |

Grenzen: Niedrig A ≤ 8000, B ≤ 22, Bestand ≤ 42500; Mittel A ≤ 9500, B ≤ 26, Bestand ≤ 51500; Hoch
A ≤ 9500, B ≤ 30, Bestand ≤ 110500.

## Laufzeiten im Container (Software-Rendering, geteilte Maschine)

- Prüf-Seite, ganze Tour (19 Schritte) je Stufe: Niedrig etwa 1,1 min, Mittel 1,6 min, Hoch 1,8 min.
- `shot`-Test je Kamera und Stufe (geladen und blockiert): 13 bis 20 s.
- `stable-overall.spec.js`: Kreis auf dem Tablet etwa 1,1 min, auf dem PC etwa 1 min; die Grenzfälle
  je 1 bis 20 s; alle Tests laufen parallel (`mode: 'parallel'`).

## Nachweis der Mutation (R16)

`ride-session.test.js` › `care does not change the ride (R16)`: Ändert man die Ritt-Sitzung so, dass
offene Bedürfnisse die Zeitschritte um den Faktor 1,5 verändern, wird der Test rot (Zeit, Sprünge und
Fehlerpunkte weichen ab). Ohne die Änderung ist er grün.

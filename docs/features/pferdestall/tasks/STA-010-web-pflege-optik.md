---
id: STA-010
title: Pflege-Optik – Schmutz, Schweiß, nasses Fell, Decke, Sattel, Falbe
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-001, STA-005, STA-009]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Im Stall sieht man einem Pferd an, was es
braucht: Schmutzflecken und Schweiß (Regel 15). Beim Putzen verschwindet der Schmutz Stelle für
Stelle (Regel 19). Dazu kommen die Decke und das kurz nasse Fell nach dem Abspritzen (Regel 22),
das sichtbare Satteln (Regel 28), das für einige Sekunden glänzende Fell der zufriedenen Reaktion
(Regel 17) und der Aalstrich der neuen Fellfarbe Falbe (Regel 11).

Welle 2 laut Architektur (PR „Grundlagen"), zweites Glied der Kette STA-009 → STA-010 → STA-011 an
der Pferde-Darstellung. Für das Kind unsichtbar, mit einer Ausnahme im selben PR: Der Falbe aus
STA-001 hat ab diesem Ticket Aalstrich und dunkle Beine, auch in „Mein Pferd" und beim Reiten.
Alles andere zeigt erst der Stall (STA-016 und folgende).

Flecken, Decke und Sattel richten sich nach dem Körper des jeweiligen Pferdes. Das Pony liefert
STA-009 (Vorgänger); die Akzeptanzkriterien zum Pony werden damit nachgewiesen.

Prüfweg: Der Stall ist erst mit STA-016 im Browser erreichbar, die Pferde im Stall stellt STA-013
auf (Nachfolger; folgt auf STA-011). Dieses Ticket weist seine Kriterien deshalb am einzelnen Pferd
nach: mit Unit-Tests und mit Bildern und Bildfolgen je Zustand, die dem PR beiliegen. STA-013 prüft
seine Kriterien später mit den echten Darstellungen dieses Tickets und zeigt sie auf seiner
Prüf-Seite im Bild.

Ist:
- Das Fell kennt Fellfarbe und Kopfabzeichen (`src/adapters/view3d/horse/material.js`,
  `coats.js`). Schmutz, Schweiß, nasses Fell und Glanz gibt es nicht.
- Sattel und Zaum sind an einem Pferd entweder von Anfang an da oder gar nicht. Einen Übergang gibt
  es nicht.
- Eine Decke gibt es nicht.
- STA-005 hat am Pferd die Haken für Pflege-Optik, Decke und Sattel angelegt. Sie sind noch leer.
- STA-001 hat Falbe und Palomino als Farben ergänzt (Fell, Mähne, Schweif). Dem Falben fehlen
  Aalstrich und dunkle Beine.

Soll (Aussehen je Zustand):

| Zustand | Zu sehen am Pferd im Stall |
| --- | --- |
| Schmutz an einer Körperstelle | Flecken im Fell dieser Stelle (bei Mähne, Schweif und Hufen an Haar und Huf); die Menge nimmt mit dem Putz-Fortschritt in Stufen ab |
| verschwitzt | Fell an Sattellage und Hals dunkler und feucht |
| nass (beim und nach dem Abspritzen) | Fell am ganzen Körper dunkler mit nassem Glanz; stufenlos zwischen trocken und ganz nass |
| Glanz (zufriedene Reaktion) | sauberes Fell mit deutlichen Glanzlichtern, für einige Sekunden; klingt von selbst und ohne Sprung aus |
| Decke aufgelegt | Decke über Rücken, Bauch, Kruppe und Schulter; Kopf, Hals, Beine, Hufe, Mähne und Schweif frei |
| gesattelt | Sattel und Zaum wie beim Reitpferd; sie erscheinen in einem weichen Übergang; eine aufgelegte Decke ist vom Beginn des Sattelns an nicht zu sehen (sie verschwindet auf einmal, ohne eigenen Übergang) und ist nach dem vollständigen Abnehmen von Sattel und Zaum auf einmal wieder da |
| ruhig und vereinfacht dargestellt | nur die Decke; kein Schmutz, kein Schweiß, kein nasses Fell |
| Falbe | sandfarbenes Fell, dunkler Aalstrich, dunkle Beine, Mähne und Schweif dunkel |
| auf dem Reitplatz | immer gepflegt: nur Fellfarbe, Abzeichen, Sattel und Zaum |

Das Konzept nennt Schmutzflecken, Schweiß, glänzendes Fell, nasses Fell und Decke, legt ihr genaues
Aussehen aber nicht fest. Die Tabelle folgt dem Aussehen echter Pferde und der Architektur (Schnitt
der Decke, Decke unter dem Sattel nur ausgeblendet).

Wer was steuert (Festlegungen der Architektur):
- Glanz: Dieses Ticket liefert die Darstellung, also wie stark das Fell glänzt, wie lange (einige
  Sekunden) und wie der Glanz ausklingt. Ausgelöst wird er mit der zufriedenen Reaktion; den
  Auslöser baut STA-011. Geprüft wird hier an der Darstellung selbst.
- Nass: Dieses Ticket liefert nur die Darstellung des Werts „nass" (stufenlos zwischen trocken und
  ganz nass). Den Wert steuert die Zeitleiste des Abspritzens in STA-013: Er steigt, sobald der
  Wasserstrahl das Pferd trifft, und ist am Ende des Abspritzens ganz nass; bei vorzeitigem Ende
  bleibt der erreichte Wert. Danach trocknet das Fell von selbst in etwa 25 Sekunden. Nass wird
  nicht gespeichert; nach dem Verlassen des Stalls ist das Fell trocken.
- Sattel: Dieses Ticket liefert das Aussehen von „ohne" bis „ganz aufgelegt". Dauer und
  Zurücknehmen des Sattelns steuert STA-013, den Auslöser „Reiten" baut STA-021.
- Decke: Ob eine Decke aufgelegt ist, steht im Bestand (STA-002, STA-007) und kommt über STA-013
  an das Pferd. Solange das Pferd gesattelt ist, wird die Decke nur nicht gezeichnet; aufgelegt
  bleibt sie. Die Decke bekommt beim Satteln keinen eigenen Übergang: Sie ist weg, sobald das
  Satteln beginnt, und wieder da, sobald Sattel und Zaum ganz abgenommen sind.
- Ruhig dargestellte Pferde: Die ruhige, vereinfachte Darstellung zeigt nur die Decke. Schmutz,
  Schweiß und nasses Fell zeigt sie nicht, auch wenn für das Pferd Werte dafür gesetzt sind.
  Welches Pferd wann voll oder ruhig dargestellt ist und welche Werte es bekommt, regelt STA-013.

## Ziel
Man sieht einem Pferd im Stall an, was es braucht und was das Kind schon geschafft hat: Schmutz
verschwindet Stelle für Stelle, Schweiß und nasses Fell sind erkennbar, die Decke liegt passend auf,
und der Sattel erscheint sichtbar. Auf dem Reitplatz sieht jedes Pferd weiter gepflegt aus.

## Scope
- In:
  - Regel 15 (Teil): Schmutzflecken und Schweiß am Pferd; auf dem Reitplatz immer gepflegt;
    Darstellung neutral-freundlich.
  - Regel 17 (Teil): für einige Sekunden glänzendes Fell als Darstellung, die von selbst und ohne
    Sprung ausklingt.
  - Regel 19 (Teil): Schmutz je Körperstelle, der beim Putzen sichtbar weniger wird (14 Stellen).
  - Regel 22 (Teil): Decke am Pferd, nur im Stall sichtbar, auch am ruhig dargestellten Pferd;
    nasses Fell als Darstellung des Werts „nass" (nicht am ruhig dargestellten Pferd).
  - Regel 28 (Teil): Sattel und Zaum erscheinen sichtbar am Pferd; eine Decke ist nicht zu sehen,
    solange das Pferd gesattelt ist.
  - Regel 11 (Teil): Falbe mit Aalstrich und dunklen Beinen; alle 7 Fellfarben mit allen 4
    Kopfabzeichen stimmig, auch unter Schmutz.
  - Module laut Architektur (Abschnitte „Pferd (`view3d/horse/`)" und „Stall-Szene", Festlegungen
    zur Schnittstelle):
    - `src/adapters/view3d/horse/material.js`, `coats.js`: Schmutz nach Höhe je Körperstelle
      (Matschstrümpfe, Tönung, Staubfilm) im Fell-Shader (ohne Textur je Pferd), Schweiß, nasses Fell, Aalstrich; Glanz als
      Material-Funktion mit eigenem Ausklingen (kein eigenes Feld in `setLook`; aufgerufen von
      `emote('content')`, das STA-011 füllt).
    - `src/adapters/view3d/horse/blanket.js`: Decke über Rücken, Bauch, Kruppe und Schulter, für
      Pferd und Pony, auch am ruhig dargestellten Pferd.
    - Füllt die Haken `setLook({ dirt, sweat, wet })`, `setBlanket(on)` und `setTack(t)` aus
      STA-005. Solange `setTack(t)` mit `t > 0` gilt, wird die Decke nicht gezeichnet;
      `setBlanket` bleibt davon unberührt.
    - `setLook` übernimmt nur die übergebenen Werte (Architektur, Festlegungen zur Schnittstelle).
      Der Bestand setzt nur Schmutz und Schweiß, nie den Wert „nass"; „nass" setzt allein die
      Zeitleiste des Abspritzens (beide STA-013). Ein Nachführen des Bestands ändert den Stand der
      Nässe nicht.
    - Die Pflege-Optik ist eine eigene Programm-Variante nur für Stall-Pferde. Das Reitpferd behält
      sein bisheriges Programm.
    - In der ruhigen Stufe (`setTier('calm')`) zeigt das Pferd die Werte aus `setLook` nicht (kein
      Schmutz, kein Schweiß, kein nasses Fell); `setBlanket` wirkt auch dort.
  - Datei-Ownership laut Architektur: `src/adapters/view3d/horse/index.js` hat zu jeder Zeit genau
    einen Besitzer (Kette STA-009 → STA-010 → STA-011, nach STA-005). Dieses Ticket ist das zweite
    Glied: Es füllt seine eigenen Module und bindet dort nur `setLook`, `setBlanket` und `setTack`
    an. Die Haken `setCare` und `emote` bleiben ohne Wirkung (`emote` liefert weiter die Dauer 0
    aus STA-005); STA-011 füllt sie und ruft aus `emote('content')` die Glanz-Funktion dieses
    Tickets auf. Die Module aus STA-009 (`profile.js`, Posen, Bewegung) liest dieses Ticket nur:
    Dort korrigiert bei Bedarf STA-015 (parallel, Prüfung im Ritt).
  - Nasses Fell und Glanz sind reine Darstellung. Sie sind kein Bedürfnis und stehen nicht im
    Spielstand.
  - Kennzahlen: Dreiecke und Draw Calls von Decke, Sattel und Zaum je Detailstufe sind abrufbar,
    so wie die Kennzahlen der Pferde aus STA-005, und im PR genannt. STA-012 rechnet in seiner
    Abschätzung mit einem festen Ansatz dafür (benannter Wert), weil es parallel läuft; STA-013
    zählt mit demselben Ansatz. STA-024 rechnet den Budget-Test mit den echten Kennzahlen dieses
    Tickets und nennt die Abweichung zum Ansatz.
  - Tests: Unit-Tests für die reinen Teile (Schmutz je Körperstelle und Stufe, Ausklingen des
    Glanzes, Decke nicht gezeichnet, solange gesattelt, ruhige Stufe ohne Schmutz, Schweiß und
    Nässe, Kennzahlen). Eine eigene Smoke-Datei braucht dieses Ticket nicht: Im Browser ist außer
    den Details des Falben nichts Neues erreichbar, und diese werden an Bildern geprüft. Die
    bestehenden Smoke-Tests bleiben unverändert und grün (`tests/smoke/profile.spec.js` und
    `tests/smoke/ride.spec.js` ändert in Welle 2 nur STA-007).
- Out:
  - Wann ein Bedürfnis offen ist, Putz-Fortschritt, wann die Decke abgenommen wird (Regeln 14, 19,
    22): STA-002. Speichern: STA-007. Bedürfnisse durch Reiten: STA-008.
  - Welche Pferde im Stall ihre Zeichen bekommen (voll oder ruhig je Grafikstufe) und die
    Weitergabe aus dem Bestand an das Pferd: STA-013. Dort wird auch geprüft, dass das Nachführen
    des Bestands den Stand der Nässe nicht ändert.
  - Glanz auslösen: Auslöser in der zufriedenen Reaktion (Regel 17): STA-011. Wann die zufriedene
    Reaktion kommt: gemeinsamer Pflege-Weg des Stall-Bildschirms (STA-016), den STA-018 bis STA-020
    nur aufrufen; nach Trockenführen und Abspritzen zeigt er sie erst, wenn STA-020 das Ende oder
    den Abbruch des Ablaufs meldet; beim Einzug: STA-022.
  - Wann das Fell nass wird, wie nass es nach einem vorzeitigen Ende bleibt und wie lange es
    trocknet (Zeitleiste des Abspritzens, etwa 25 Sekunden; nicht gespeichert, nach dem Verlassen
    des Stalls trocken; Regel 22): STA-013. Start und Folgen des Abspritzens: STA-020.
  - Kopf zu Futter und Tränke, Ohren, Schnauben, Wiehern, Huf geben (Regeln 15, 17, 19, 20):
    STA-011.
  - Ablauf Satteln (Dauer, Zurücknehmen): STA-013. Auslöser „Reiten" und Rückweg aus der Wahl:
    STA-021.
  - Streicheln an Hals und Schulter zählt auch auf der Decke (Treffer, Regel 20): STA-014. Putzen
    der freien Stellen bei aufgelegter Decke: STA-019.
  - Staub beim Putzen: STA-012 (Effekt), STA-013 (Auslösen an der Szene), ausgelöst über den
    gemeinsamen Pflege-Weg (STA-016) beim Putzen (STA-019). Geräusche: STA-006.
  - Putzen bedienen: STA-019. Decke auflegen und abnehmen bedienen: STA-020.
  - Symbole offener Bedürfnisse in der Nahansicht: STA-016.
  - Speicher-Abschätzung und Obergrenzen des Stalls einschließlich Decken, Sattel und Zaum
    (Regel 9): STA-012 (Abschätzung mit festem Ansatz), STA-013 (Nachweis mit echten Pferden;
    Decken, Sattel und Zaum mit demselben Ansatz), STA-024 (Budget-Test mit den echten Kennzahlen
    dieses Tickets; Messwerte der Tour, darunter ein Pferd mit Decke und das Satteln).
  - Pony-Körperbau: STA-009. Palette von Falbe und Palomino (Fell, Mähne, Schweif): STA-001.

## Design (SSoT)
Kein UI. Es ändert sich nur das Aussehen des Pferdes; Referenz sind die Tabelle im Kontext und
Bilder je Zustand (alle Fellfarben, Grafikstufen „Niedrig" und „Hoch"), die dem PR beiliegen, dazu
je eine Bildfolge für das Ausklingen des Glanzes, für das Nasswerden und Trocknen und für das
Erscheinen von Sattel und Zaum (ohne und mit aufgelegter Decke).

## Akzeptanzkriterien
### Schmutz
- [x] Jede der 14 Körperstellen aus Regel 19 (Hals und Schulter, Rücken und Bauch, Kruppe, die vier
  Beine, Kopf, Mähne, Schweif, die vier Hufe) kann für sich schmutzig sein. Schmutz an einer Stelle
  erscheint nur dort und ändert keine andere Stelle (Regeln 15, 19).
  (Nachweis: `care-look.test.js` „puts the vertices of the horse/pony on low/medium/high into
  their spots“ (Knochen-Orakel, Pferd und Pony) und „puts a hoof/the lower leg in its quarter …“,
  `care-look-glsl.test.js` „gives the same spot …“ (Shader = JS); Uniform je Stelle in
  `care-display.test.js` „writes a look into the uniforms in the order of the spots“)
- [x] Der Schmutz einer Stelle ist als Flecken im Fell dieser Stelle zu sehen, bei Mähne, Schweif
  und Hufen an Haar und Huf (Regel 15).
  (Nachweis: `care-look.test.js` „sends long hair to the mane … and to the tail“, „puts a hoof in
  its quarter“, „lays a thin dust film on the top line, the neck, the head and the hair, and mud
  nowhere there“, „makes the hooves solid mud that grows with the amount“; Schmutz je Stelle im
  Sinne der Koordinations-Entscheidung 2026-12-06 (Matschstrümpfe, Tönung und Staub nach Höhe,
  kein Fleckenmuster); Bild-Prüfung `render-care.mjs` am Stand dieses Commits (Scratch `final12`)
  (je Stelle allein schmutzig, `checks2`: Mähne ≥ 270 (Kamera `side1`), Hufe ≥ 241 (Körperseite, kleinster Wert), Schweif ≥ 1716 geänderte Pixel (Körperseite)))
- [x] Die Schmutzmenge einer Stelle folgt dem Putz-Fortschritt in Stufen: Nach jedem Strich ist dort
  sichtbar weniger Schmutz. Ist die Stelle für alle ihre Werkzeuge fertig (Richtwert 3 Striche je
  Werkzeug und Stelle), ist dort kein Schmutz mehr (Regel 19).
  (Nachweis: `care-look.test.js` „shows nothing without dirt, and a little more with every stroke
  on every spot“ (alle echten Werte von `spotDirt`, 3 Striche, 1 und 2 Werkzeuge, kein Schmutz bei
  0, die bedeckte Fläche wächst streng, an keiner Höhe nimmt eine Menge etwas weg), „makes every
  stroke show: each adds a tenth of the full dirt, the first one a quarter“; Bild-Prüfung
  `render-care.mjs` am Stand dieses Commits (Scratch `final12`) `checks2` Stufen (Braune, `high`):
  `backBelly` 2626/3809/6671/7365/7512/7640, `neckShoulder` 2785 … 16 929, `croup` 1092 … 4597,
  `legFL` 893/1586/2142, `head` 9138/11 999/13 420 geänderte Pixel (jede Stufe mehr als die davor,
  jede Stelle mindestens 218 Pixel auf der niedrigsten Stufe), Schmutz 0 bitgleich sauber;
  Koordinations-Entscheidung 2026-12-06 (Runde 9): Auf Kopf, Mähne, Schweif und Hufen zählt ein
  schwächer werdender Film bzw. ein schwächerer Matsch je Strich als „sichtbar weniger Schmutz“,
  denn Staubfilm und Hufmatsch haben kein sinnvolles Flächenwachstum; Hufe: nur 4 bis 9 Pixel
  mehr je Stufe (hoofFL 326/335/341), die Stufen sind dort kaum zu unterscheiden. Der Test
  `makes every stroke show` bleibt: jeder Strich senkt die sichtbare Menge auf jeder Stelle)
- [x] Steht ein Pferd ohne Decke mit einer Körperseite zur Kamera, ist der Schmutz jeder der 14
  Stellen im Bild zu erkennen, auch an den abgewandten Beinen und Hufen (Regeln 15, 19).
  (Nachweis: Bild-Prüfung `render-care.mjs` am Stand dieses Commits (Scratch `final12`): Kamera auf einer Körperseite
  (die abgewandten Beine und Hufe sind in dieser Kamera ebenfalls im Bild), Pferd, 7 Farben,
  `low`/`high`, jede Stelle allein auf 1, alle 14 Stellen aus derselben Kamera „Körperseite“ (`bodyside`, auch Kopf und Mähne): jede Stelle ≥ 196 geänderte Pixel (Minimum Kopf 196, Mähne 239, Hufe ≥ 241); mit den Nahkameras der Kontrolle `checks2` (Kopf aus `headSide`, Mähne aus `side1`, die übrigen 12 Stellen aus der Körperseite) Kopf ≥ 12 629, Mähne ≥ 270, Hufe ≥ 241; Pony (`ponyspots`, Braune, Schimmel, Rappe, Körperseite für alle Stellen): Kopf ≥ 790, Mähne ≥ 969, Hufe ≥ 189; die Kamera von rechts
  (im Schatten, nur Messwert) zeigt die abgewandten linken Beine und Hufe mit `legFL` ≥ 86,
  `legHL` ≥ 93, `hoofFL` ≥ 51, `hoofHL` ≥ 91 Pixeln, Kopf und Schweif von rechts teils 0)
- [x] Ein Pferd ohne Schmutz zeigt keinen einzigen Fleck. Ohne Schweiß und Nässe sieht es dann aus
  wie das gepflegte Pferd beim Reiten, nur ohne Sattel und Zaum (Regeln 15, 19).
  (Nachweis: Bild-Prüfung `render-care.mjs` am Stand dieses Commits (Scratch `final12`): Schmutz 0 bitgleich zum sauberen
  Pferd (`zeroIsClean` 0 auf allen 7 Farben), sauberes Stall-Pferd gegen Reitpferd ohne Sattel und
  Zaum auf `medium`/`high` 0 Abweichung; auf `low` fehlen nur die gemalten Wickel, die laut
  Architektur (STA-005/STA-010) zum Sattelzeug gehören)
- [x] Schmutzflecken sind auf jeder der 7 Fellfarben zu erkennen, auch auf Rappe und Schimmel
  (Regeln 11, 15).
  (Schmutz im Sinne der Koordinations-Entscheidung 2026-12-06: Matsch, Tönung und Staub, kein
  Fleckenmuster. Nachweis: `care-look.test.js` „shows on every colour of every coat: mud at full opacity, tint,
  and the thinnest dust at every stroke“ (Erde bei Deckkraft 0,85 auf Grund-, Bauch-, Haar-,
  Abzeichen- und Hufe-Farbe jeder Farbe ΔE76 ≥ 15; Staub im schwächsten Fall, Rauschen am
  dünnsten, ≥ 6 am Rumpf und ≥ 8 an Kopf und Mähne bei vollem Schmutz, ≥ 3 beim ersten Strich;
  erster Strich Matsch am Bein ≥ 8); Bild-Prüfung `render-care.mjs` am Stand dieses Commits
  (Scratch `final12`) `checks2`: jede Stelle auf allen 7 Farben erkennbar (alle Stellen ≥ 241
  geänderte Pixel, der kleinste Wert Hufe `hoofHR` auf Schimmel `low`; Kopf aus `headSide`, Mähne aus `side1`, sonst Körperseite))
- [x] Unter Schmutz bleiben Fellfarbe und Kopfabzeichen erkennbar (Regel 11).
  (Nachweis: `care-look.test.js` „keeps the opacity and the face factor that leave the coat and
  the markings visible“, „keeps the markings free: the face front fades the dust out only on the
  strip of the markings“; Bild-Prüfung `render-care.mjs a7` am Stand dieses Commits (Scratch
  `final12`): alle 14 Stellen schmutzig: 85 % und mehr der Pferde-Pixel (93,2 bis 99,0 %) liegen
  innerhalb ΔE76 25 um ihre saubere Farbe, mittleres ΔE76 8,4 bis 17,5 (Median 8,5 bis 18,0)
  (Abweichung vom früheren
  Richtwert „≥ 55 % unverändert“: 53 bis 93 % der Pixel ändern sich um ΔE76 ≥ 8, die Fellfarbe
  bleibt erkennbar; siehe Spec „Messwerte und Abweichungen“), Abzeichen-Pixel ≥ 99,98 %
  unverändert (21 Kombinationen, `markings`))

### Schweiß und nasses Fell
- [x] Ein verschwitztes Pferd zeigt sichtbar Schweiß: Das Fell an Sattellage und Hals ist dunkler
  und feucht. Ohne „verschwitzt" ist davon nichts zu sehen (Regel 15).
  (Nachweis: `care-look.test.js` „covers the saddle area, the girth, the sides of the neck and the
  chest“, „leaves head, legs, hooves, hair, eyes and the croup alone“, „makes the damp coat
  clearly darker where the mask is 1“, „keeps the sheen cap of the sweat small on every coat
  except black“; Bild-Prüfung `render-care.mjs sweatdark` (alle Farben außer Rappe, `low`/`high`,
  Pferd und Pony, Seitenkamera: mindestens 90 % der geänderten Pixel dunkler, höchstens 10 % mehr
  als 10 % heller); Bilder `sweat` (Sattellage und Hals dunkler mit feuchtem Schimmer))
- [x] Schweiß ist auf jeder der 7 Fellfarben zu erkennen (Regeln 11, 15).
  (Nachweis: Bild-Prüfung `render-care.mjs` am Stand dieses Commits (Scratch `final12`) `checks2`: Schweiß ändert auf allen Farben außer Rappe `low`/`high` sichtbar Pixel (19 961 bis 24 220 mit ΔE76 ≥ 8); Rappe: 250 (`low`) bzw. 350 (`high`) Pixel mit ΔE76 ≥ 8 (dunkler Fleck und ein leiser heller Schimmer; `sweatdark`, Kanalabweichung ≥ 3: `low` 6954 bis 7146, `high` 13 901 bis 14 130 Pixel, davon dunkler 28 bis 38 % bzw. 63 bis 70 %); außer
  Rappe sind mindestens 90 % der geänderten Pixel dunkler (93,0 bis 100 %) und höchstens 10 % mehr als 10 % heller (höchstens 5,8 %)
  (`sweatdark`: 28 von 28 Läufen ok). Mittleres ΔE76 des Schweißes in seiner Maske (`both`, Maske = Pixel mit ΔE76 ≥ 8 gegen sauber): 13,1 bis 22,3 auf allen Farben außer Rappe (≥ 10), Rappe 8,8 bis 9,0 (knapp unter 10: dort ist der Schweiß ein leiser Fleck, siehe Spec „Messwerte und Abweichungen“); Schweiß auf Fell, das überall schmutzig ist: siehe A13)
- [x] Ganz nasses Fell sieht nass aus: am ganzen Körper dunkler und mit nassem Glanz, klar zu
  unterscheiden vom trockenen Fell und vom Schweiß (Regel 22).
  (Nachweis: `care-look.test.js` „darkens every colour of every coat except black at full
  wetness“, „darkens a light coat a good deal at full wetness“, „gives wet fur only small sharp
  glints“; Bild-Prüfung `render-care.mjs` am Stand dieses Commits (Scratch `final12`) `checks2`:
  mittlere Leuchtdichte nass 0,47–0,67 × trocken (Rappe `low` 1,04, Rappe `high` 0,86), nichts
  überstrahlt; `glints`: kleine Glanzpunkte (Pixel ≥ 2 × so hell wie ihre 11 × 11-Umgebung und ≥ 25
  Stufen heller) nass 57–181 auf jeder Farbe und Stufe (auch Rappe und `low`), trocken 0–68, nass
  mindestens 1,8 × trocken; Koordinations-Entscheidung 2026-12-06 (Runde 9): der Glanzfleck auf dem Rücken nassen Fells (Rappe, Brauner) ist kürzer und weicher (`WET.roughness` 0,45), kein Lack-Streifen mehr; Maß geändert: siehe Spec „Messwerte und Abweichungen“)
- [x] Die Nässe lässt sich stufenlos zeigen, in beiden Richtungen: Beim Nasswerden wird das Fell
  gleichmäßig dunkler und bekommt den nassen Glanz, beim Trocknen wird es gleichmäßig heller und
  verliert ihn, jeweils ohne sichtbaren Sprung. Ganz trocken sieht es aus wie ohne Nässe
  (Regel 22).
  (Nachweis: `care-display.test.js` „sets dirt per spot, sweat and wet fur and keeps what is not
  given“; Bild-Prüfung `render-care.mjs` am Stand dieses Commits (Scratch `final12`) Bildfolge Nass 0 → 1 → 0 (60 Bilder):
  monoton, größter Schritt 0,036 der Gesamtänderung, am Ende bitgleich trocken)
- [x] Jeder Stand zwischen trocken und ganz nass lässt sich halten und von dort aus weiter
  trocknen. So sieht ein Pferd aus, dessen Abspritzen vorzeitig beendet wurde (Regel 22).
  (Nachweis: `care-display.test.js` „holds a wet value while time passes and dries on from it“)
- [x] Schmutz und Schweiß lassen sich gleichzeitig zeigen, ohne dass eines das andere unkenntlich
  macht. So sieht ein Pferd nach dem Reiten aus (Regeln 14, 15).
  (Nachweis: Bild-Prüfung `render-care.mjs both` (7 Farben, `low`/`high`; Kopf aus `headSide`, Mähne aus `side1`, die übrigen 12 Stellen aus der Körperseite): Schmutz einer Stelle auf einem schwitzenden Pferd gegen „nur Schweiß“: jede der 14 Stellen ≥ 241 geänderte Pixel (kleinster Wert `hoofHR` auf Schimmel `low`); Schweiß auf überall schmutzigem Pferd gegen „nur Schmutz“: mittleres ΔE76 in der Schweiß-Maske 4,0 bis 14,0 (Messwerte und Abweichung: Spec „Messwerte und Abweichungen“, A13), Leuchtdichte der Maske auf allen Farben außer Rappe 0,74 bis 0,92 × „nur Schmutz“ (Rappe 1,23 bis 1,27: der Schimmer))
- [x] Werden für ein Pferd nur Schmutz oder Schweiß neu vorgegeben, während sein Fell nass ist,
  ändert das den gezeigten Stand der Nässe nicht. Wird nur die Nässe neu vorgegeben, bleiben
  Schmutz und Schweiß, wie sie sind (Regeln 15, 22).
  (Nachweis: `care-display.test.js` „sets dirt per spot, sweat and wet fur and keeps what is not
  given“; `care-look.test.js` „takes the fields that are there and keeps the others“)
- [x] Schmutz, Schweiß und Nässe ändern nur Fell, Haar und Hufe. Körperform und Haltung bleiben
  gleich; das Pferd wirkt nicht krank, mager, traurig oder verwahrlost (Regel 15).
  (Nachweis: `care-display.test.js` „changes only fur, hair and hooves: bones, meshes and counts
  stay as they are“)

### Glanz
- [x] Wird der Glanz der zufriedenen Reaktion ausgelöst, glänzt das Fell sichtbar: Dasselbe saubere
  Pferd hat mit Glanz deutlich hellere Glanzlichter als ohne (Regel 17).
  (Nachweis: Bild-Prüfung `render-care.mjs glints` am Stand dieses Commits (Scratch `final12`):
  Glanz nach 1 s macht 1164 bis 23 429 Pixel um mindestens 12 Stufen heller als ohne (keiner dunkler), auf allen 7 Farben
  `low`/`high` (Rappe `low` 1279, Schimmel 23 429); das 99,5. Perzentil der Leuchtdichte steigt auf
  hellen Fellen nur um 1,05–1,10 (Maß geändert, siehe Spec); `care-display.test.js` „rises, holds
  and ends within five seconds“)
- [x] Der Glanz hält einige Sekunden an und klingt dann von selbst aus, gleichmäßig und ohne
  Sprung. Danach sieht das Fell aus wie vor dem Glanz (Regel 17).
  (Nachweis: `care-look.test.js` „rises to the top in 0.4 s, holds until 2.5 s and has faded out
  at 5 s“, „never jumps by more than 0.05 between two frames of 1/60 s“, „starts again from the
  current level, without a jump“; Bild-Prüfung `render-care.mjs shineseq` am Stand dieses Commits (Scratch `final12`): trockenes Fell, 360 Bilder,
  größter Sprung je Bild 0,0480 der Gesamtänderung (≤ 1/20; vorher 0,063, behoben durch einen
  flacheren Anstieg `0,85·x + 0,15·smoothstep(x)`, Koordinations-Entscheidung 2026-12-06 Runde 9); nach 6 s
  bitgleich zum Bild davor)
- [x] Wird der Glanz ausgelöst, während das Fell noch nass ist (zufriedene Reaktion nach dem
  Abspritzen), gibt es keinen Sprung im Bild. Nach dem Ausklingen zeigt das Fell wieder seinen
  Stand der Nässe (Regeln 17, 22).
  (Nachweis: `care-display.test.js` „on wet fur keeps the wetness and moves in small steps“;
  Bild-Prüfung `render-care.mjs` am Stand dieses Commits (Scratch `final12`) `shineseq`: Nass 0,8 größter Sprung je Bild
  0,0466 der Änderung, am Ende bitgleich zu „nur nass 0,8“)

### Decke
- [x] Eine aufgelegte Decke liegt passend auf dem Pferd: Sie bedeckt Rücken, Bauch, Kruppe und
  Schulter, schwebt nicht und steckt nicht im Körper. Das Fell ragt nirgends durch die Decke
  (Regel 22).
  (Nachweis: `blanket.test.js` „fits the horse/pony on low/medium/high: nothing pokes through, the
  free parts stay free“, `blanket-fit.test.js` (Ruhelage und Bewegung, kein Vertex durch die
  Decke))
- [x] Kopf, Hals, Beine, Hufe, Mähne und Schweif bleiben mit Decke frei und sichtbar (Regel 22).
  (Nachweis: `blanket.test.js` „ends in front of the tail root and behind the neck“ und
  Passungs-Fälle (Kopf, Hals, Beine, Mähne, Schweif frei))
- [x] Unter der Decke scheinen kein Schmutz, kein Schweiß und keine Nässe durch. An den freien
  Stellen bleiben sie zu sehen (Regeln 15, 22).
  (Nachweis: Bild-Prüfung `render-care.mjs` am Stand dieses Commits (Scratch `final12`): alle Werte 1 mit Decke: 0 geänderte
  Pixel auf der Decke (Pferd und Pony, jede Stufe), an den freien Stellen sichtbar geänderte Pixel (insgesamt 23 232–24 171, `checks`))
- [x] Die Decke passt auf Pferd und Pony (Regeln 12, 22).
  (Nachweis: `blanket.test.js` und `blanket-fit.test.js` für Pferd und Pony auf jeder Detailstufe)
- [x] Die Decke hebt sich auf jeder der 7 Fellfarben klar vom Fell ab (Regeln 11, 22).
  (Nachweis: `care-look.test.js` „has a blanket body colour that stands out from every coat, mane
  and tail“)
- [x] Die Decke bewegt sich mit dem Pferd: Beim Atmen, beim Drehen von Kopf und Hals und im Schritt
  beim Trockenführen bleibt sie am Körper, ohne dass Fell durchragt (Regel 22).
  (Nachweis: `blanket-fit.test.js` „fits the horse/pony on low/medium/high: 10 s halt with
  gestures and 6 s walk with turns“)
- [x] Ist die Decke abgenommen, ist sie nicht mehr zu sehen. Das Pferd zeigt darunter seinen
  aktuellen Schmutz und Schweiß (Regel 22).
  (Nachweis: `care-display.test.js` „shows one skinned mesh in the full tier and holds the
  geometry only while it shows“; Bild-Prüfung `render-care.mjs` am Stand dieses Commits (Scratch `final12`): Decke abgenommen
  gegen nie aufgelegt 0 Byte Abweichung)
- [x] Ein ruhig und vereinfacht dargestelltes Pferd zeigt eine aufgelegte Decke, aber keinen
  Schmutz, keinen Schweiß und kein nasses Fell, auch wenn bei ihm Bedürfnisse offen sind oder sein
  Fell gerade noch trocknet (Regeln 9, 15, 22).
  (Nachweis: `care-display.test.js` „gives a calm horse the baked blanket and nothing else of the
  gear“, „runs the care program for the body and the plain low program when calm“; Bild-Prüfung
  `render-care.mjs` am Stand dieses Commits (Scratch `final12`): ruhig mit Decke und allen Werten 1 gegen ohne Werte
  bitgleich)
- [x] Auf dem Reitplatz trägt kein Pferd eine Decke (Regel 22).
  (Nachweis: `care-display.test.js` „only a horse with the option care has a care look“;
  `arena-scene.js` unverändert gegenüber dem Ausgangs-Commit)

### Sattel und Zaum
- [x] Ein Pferd im Stall steht ohne Sattel und Zaum, solange es nicht gesattelt wird (Regel 28).
  (Nachweis: `care-display.test.js` „starts with the leg wraps off and clean values“, „fades the
  saddle gear in from nothing, takes and gives back its geometry“)
- [x] Beim Satteln erscheinen Sattel und Zaum in einem weichen Übergang am Pferd; an Sattel und
  Zaum selbst gibt es dabei keinen Sprung im Bild. Am Ende liegen sie wie beim Reitpferd: der Sattel
  in der Sattellage, der Zaum am Kopf (Regel 28).
  (Nachweis: `care-look.test.js` „fades the saddle gear in steadily inside a short dithered
  phase“, „draws every pixel at fade 1 …“; `care-display.test.js` „looks like the riding horse
  without a rider at t = 1“; Bild-Prüfung `render-care.mjs` am Stand dieses Commits (Scratch `final12`): `t = 1` gegen
  Reitpferd ohne Reiter 0 Byte Abweichung (Pferd und Pony, jede Stufe))
- [x] Sattel und Zaum lassen sich wieder abnehmen, auch mitten im Übergang. Danach steht das Pferd
  ohne Sattel und Zaum da wie zuvor (Regel 28).
  (Nachweis: `care-display.test.js` „fades the saddle gear in from nothing, takes and gives back
  its geometry“ und „takes the saddle gear back from the middle of the fade: nothing is left of it“)
- [x] Sattel und Zaum passen auf Pferd und Pony (Regeln 12, 28).
  (Nachweis: `care-display.test.js` (Pony-Stall-Pferd, Zählung gleich dem Reitpony ohne Reiter);
  Bild-Prüfung `render-care.mjs` am Stand dieses Commits (Scratch `final12`) `saddle` Pony 0 Byte Abweichung)
- [x] Trägt das Pferd eine Decke, ist sie vom Beginn des Sattelns an nicht zu sehen, solange das
  Pferd gesattelt ist: Der Sattel liegt nie auf der Decke (Regel 28).
  (Nachweis: `care-look.test.js` „shows the blanket only at t = 0 …“, „never shows the blanket and
  the saddle gear together“; `care-display.test.js` „hides the blanket while the saddle gear is
  there and brings it back“)
- [x] Die Decke verschwindet mit dem Beginn des Sattelns auf einmal, ohne eigenen Übergang
  (Regel 28).
  (Nachweis: `care-look.test.js` „shows the blanket only at t = 0 and the saddle gear only from t
  > 0“; `care-display.test.js` „hides the blanket while the saddle gear is there and brings it
  back“)
- [x] Sind Sattel und Zaum wieder ganz abgenommen (Rückweg aus der Wahl nach „Reiten"), ist die
  Decke auf einmal wieder zu sehen, ohne eigenen Übergang und ohne dass sie neu aufgelegt wurde
  (Regeln 22, 28).
  (Nachweis: `care-display.test.js` „hides the blanket while the saddle gear is there and brings
  it back“ (ohne neues `setBlanket`))

### Fellfarben
- [x] Der Falbe hat einen dunklen Aalstrich entlang der Rückenlinie und dunkle Beine. Mähne und
  Schweif sind dunkel (Regel 11).
  (Nachweis: `coats.test.js` „dun: sandy body with a black mane and tail, dark legs and a dark
  dorsal stripe“, „only the dun has a dorsal stripe“; Bilder `dun` (Aufsicht mit Aalstrich))
- [x] Der Falbe zeigt Aalstrich und dunkle Beine überall, wo das Pferd zu sehen ist: im Stall, in
  „Mein Pferd" und beim Reiten (Regel 11, SRT-Regel 43).
  (Nachweis: Aalstrich und Beine im gemeinsamen Fell-Programm (`material.js`, `uDorsal`), das
  Stall, Koppel, „Mein Pferd“ und Reiten nutzen; Bilder „Mein Pferd“ und Reiten mit Falbe aus der
  App)
- [x] Der Palomino ist goldfarben mit heller Mähne und hellem Schweif. Er ist klar vom Fuchs und vom
  Falben zu unterscheiden (Regel 11).
  (Nachweis: `coats.test.js` „palomino: golden body with a pale mane and tail“, „dun and palomino
  are recognisable against every other coat“)
- [x] Alle 7 Fellfarben sehen mit jedem der 4 Kopfabzeichen stimmig aus (28 Kombinationen), und zwar
  sauber, schmutzig, verschwitzt und nass (Regel 11).
  (Nachweis: Sichtprüfung der Raster `grid-*` und `grid-markings-*` aus `render-care.mjs` durch die
  Koordination am 2026-12-06 ohne Auffälligkeiten; die Abnahme der Optik durch Zoe am Gerät steht
  unter „Offene Punkte“.)
- [x] Die fünf bisherigen Fellfarben und die vier Kopfabzeichen sehen am sauberen Pferd aus wie vor
  diesem Ticket (Regel 11, SRT-Regel 43).
  (Nachweis: `coats.test.js` „guard: the five original coats keep their values“; Bild-Prüfung
  `render-care.mjs` am Stand dieses Commits (Scratch `final12`): 5 Farben × 4 Abzeichen (40 Bilder) und 7 Reitpferd-Bilder mit Reiter
  byte-gleich zum Ausgangs-Commit; das 8. Bild `bare-low-trot` (ohne Reiter, mit Sattelzeug) weicht seit Runde 11 nur an den Zügeln ab: 444 Pixel in 82 × 41 Pixeln am Hals, weil die Zügel ohne Reiter über dem Hals liegen)
- [x] Ein Wechsel von Fellfarbe, Kopfabzeichen oder Größe ändert Schmutz, Schweiß, Decke und Sattel
  des Pferdes nicht (Regel 11).
  (Nachweis: `care-display.test.js` „keeps the care look and the gear as they are when the coat,
  the marking or the size changes“)

### Reitplatz und Leistung
- [x] Auf dem Reitplatz sieht jedes Pferd immer gepflegt aus, auch wenn bei ihm Bedürfnisse offen
  sind: kein Schmutz, kein Schweiß, kein nasses Fell (Regel 15).
  (Nachweis: `care-display.test.js` „only a horse with the option care has a care look“;
  `ride-guard.test.js`; `arena-scene.js` unverändert (kein `care`))
- [x] Das Reitpferd braucht auf keiner Grafikstufe mehr Dreiecke, Draw Calls oder Shader-Programme
  als vor diesem Ticket (SRT-Regeln 3, 4).
  (Nachweis: `ride-guard.test.js`, `care-display.test.js` „has no care code and the old program
  key on low/high“, „leaves the tack material without a program of its own“; 7 Reitpferd-Bilder mit Reiter
  byte-gleich (das 8. ohne Reiter nur an den Zügeln anders, Runde 11), Programm-Schlüssel gleich der Ausgangslage)
- [x] Auf „Niedrig" sind Schmutz je Stelle, Schweiß, nasses Fell, Glanz, Decke und Sattel erkennbar.
  Die Darstellung ist dort einfacher als auf „Hoch": weniger Feinheiten im Fell, Decke mit
  weniger Dreiecken (Regel 9).
  (Koordinations-Änderung 2026-12-06 (Runde 9): Der Wortlaut „weniger Feinheiten in den Flecken“
  entfällt. Der Schmutz ist seit der Entscheidung vom selben Tag kein Fleckenmuster mehr (Matsch,
  Tönung, Staub nach Höhe mit einer einzigen niederfrequenten Rausch-Oktave) und hat auf keiner
  Stufe eine feine Zeichnung; er ist auf allen Stufen gleich. Die Vereinfachung auf „Niedrig“ steckt
  in dem, was dort wirklich entfällt: im Fell-Shader (`HORSE_LOW`: ohne die feinen Rausch-Oktaven
  `fine` (Tönung des Fells) und ohne die Apfelungs-Flecken `sp` des Schimmels, Lambert statt
  Standard-Material mit eigener Spekular-Berechnung, gemalte statt echte Beinwickel und Lidschlag)
  und in der Decke (728 statt 2944 Dreiecke).
  Nachweis: `care-display.test.js` „has one low-frequency noise octave for the dirt, the same on low
  and on the other levels“ (Schmutz hat dieselbe eine Oktave, die Pflege-Funktion ruft das Rauschen
  dreimal auf: nasse Strähnen, Schaum, Schmutz); `render-metrics.test.js` (Decke `low` 728 <
  `medium` 1320 < `high` 2944 Dreiecke); Bild-Prüfungen auch auf `low` (A4, A8, A10, A16, A21,
  A29).)
- [x] Die Pflege-Optik entsteht zur Laufzeit: Es werden keine Bild- oder Modelldateien geladen, und
  je Pferd kommt keine eigene Textur in den Grafikspeicher (Regel 9, SRT-Regel 2).
  (Nachweis: `care-display.test.js` „uses no textures and gives everything back on dispose“; keine
  Bild-, Modell- oder Tondateien im Diff, kein Loader/`fetch` in `view3d/horse`)
- [x] Sattel und Zaum brauchen am Stall-Pferd nicht mehr Dreiecke und Draw Calls als am Reitpferd
  derselben Detailstufe (Regel 9).
  (Nachweis: `care-display.test.js` „looks like the riding horse without a rider at t = 1“
  (gleiche Dreiecke und Draw Calls je Stufe und Größe))
- [?] Für Decke, Sattel und Zaum am Stall-Pferd lässt sich je Detailstufe abrufen, wie viele
  Dreiecke und Draw Calls sie brauchen. Die Werte sind im PR genannt, damit die
  Speicher-Abschätzung des Stalls sie mitzählen kann (Regel 9).
  (Abrufbar über `gearMetrics` (`render-metrics.test.js` „tells what the gear adds“,
  `care-display.test.js` „counts as the render metrics say“) und in `architecture.md` eingetragen;
  ob die Werte im PR genannt sind, lässt sich erst am PR prüfen, den es noch nicht gibt.)
- [x] Nach einem Wechsel der Grafikstufe und nach der Wiederherstellung einer verlorenen
  3D-Darstellung zeigt das Pferd denselben Schmutz, denselben Schweiß, dieselbe Decke und denselben
  Sattel wie davor (Regel 10, SRT-Regel 4).
  (Nachweis: `care-display.test.js` „shows the same after every change of quality“, „shows the
  same after a round trip through the calm tier“, „keeps the look and gives geometry back through
  the epoch when the 3D context is lost“)

## Offene Punkte
Stand 2026-12-06 nach Review-Runde 12 (Regel „höchstens 3 Runden, nur blocker/major blockieren“
der CLAUDE.md; nichts davon blockiert):
- Abnahme der Optik durch Zoe am Tablet (Schmutz, Schweiß, Nässe, Decke, Zügel am gesattelten
  Pferd ohne Reiter). – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Zügel ohne Reiter: Die Kurve wird nach Parameter statt nach Länge abgetastet; die Schlaufe unter
  dem Kinn wirkt dadurch eckig (V statt U). Der Test prüft die feine Kurve, nicht die gezeichnete.~~
  erledigt 2026-12-09 (Nachweis: `createReinCurve` tastet nach Bogenlänge ab; `rein-drape.test.js`
  „the drawn rings are evenly spaced along the rein“ prüft die Ring-Mitten von `reins.js`).
- ~~Zügel ohne Reiter: `setReinPath` legt je Frame neue Objekte an und doppelt die Ring-Schleife von
  `setRein`; am Mähnenkamm liegen einige Zügel-Punkte knapp an oder hinter der Mähne.~~
  erledigt 2026-12-09 (Nachweis: `reins.js` nutzt einen wiederverwendeten Abtaster und die gemeinsame
  Hilfe `writeRing`; der Ruhepunkt auf dem Kamm liegt 6 cm über der Haut, `rein-drape.test.js`
  „keeps clear of the mane“ verlangt ≥ 5 cm Abstand zu den Mähnen-Eckpunkten, Pferd und Pony).
- ~~`pony-display.test.js` („the anchors of the reins follow the size") rechnet die Erwartung mit
  derselben Funktion wie der Code (`reinBoneRest`).~~
  erledigt 2026-12-09 (Nachweis: `pony-display.test.js` liest die Ruhelage direkt aus `profile.rest`).
- ~~Gurt-Schaum auf Palomino und Schimmel kaum sichtbar.~~
  erledigt 2026-12-09 (Nachweis: `SWEAT.foamOpacity` 0,38; `care-look.test.js` „shows the thinnest
  lather on the damp coat of every coat“: ΔE ≥ 10 auf allen 7 Fellfarben).
- ~~Kleinigkeiten in Tests: Schleifen mit Gleitkomma-Schritt (Gurt-Schaum), überflüssiges
  `isVector3`, Testtitel „ends on the crest in front of the withers" prüft z nicht.~~
  erledigt 2026-12-09 (Nachweis: Ganzzahl-Schleifen in `care-look.test.js`, `care-look-glsl.test.js`;
  `isVector3` entfernt; `rein-drape.test.js` prüft z vor dem Widerrist).
- ~~Spec: die Knochen der Zügel-Punkte heißen `head, head, neck2, neck2, neck1, neck1`.~~ erledigt vor 2026-12-09 (Nachweis: Spec `docs/specs/pferdestall/STA-010-pflege-optik.md` nennt die Knochen `head, head, neck2, neck2, neck1, neck1`; `reinDrape(1)` liefert genau diese)

## Links
- Konzept: [../concept.md](../concept.md) Regeln 11, 15, 17, 19, 22, 28 (dazu 9, 10, 12, 14, 20),
  Nicht-Ziele („Ein ungepflegtes Pferd sieht auf dem Reitplatz nicht schmutzig oder verschwitzt
  aus")
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regeln 2, 3, 4, 43
  (dieses Ticket ändert sie nicht; Bezug der Akzeptanzkriterien)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Pferd (`view3d/horse/`)", „Stall-Szene (`view3d/stable/`)" (Schnittstelle des
  Stall-Pferds; Festlegungen zu Nass, Glanz, Sattel und Decke; Tabelle „Darstellungs-Stufen"),
  „Fachlogik (domain/stable)" (Körperstellen, sichtbarer Schmutz je Stelle), „Entscheidungen"
  (Schmutz nach Höhe im Fell-Shader; Decke unter dem Sattel nur ausgeblendet),
  „Umsetzungswellen und Datei-Ownership"
- Vorgänger: STA-001 (Fellfarben, Körperstellen), STA-005 (Pferde-Darstellung mit Haken und ruhiger
  Stufe), STA-009 (Pony-Körperbau; voriges Glied der Kette)
- Gleiche Welle, parallel: STA-007, STA-008, STA-012, STA-015
- Nachfolger: STA-011 (nächstes Glied der Kette; löst den Glanz aus), danach STA-013, STA-014;
  STA-017, STA-018, STA-019, STA-020, STA-021, STA-024 (Budget-Test mit den Kennzahlen dieses
  Tickets)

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
  (offen: 46 von 47 Kriterien belegt; die Kennzahlen von Decke, Sattel und Zaum stehen erst im PR)
- [x] Quality Gates grün, Review ohne blocker/major
  (Nachweis: alle fünf Gates grün am Stand `933ad45`; Review-Runde 12 durch frische Opus-Reviewer
  (Code, Standards, Optik) ohne blocker/major; übrige Befunde unter „Offene Punkte“.)
- [x] Konzept/Doku nachgezogen
  (Nachweis: `docs/specs/pferdestall/architecture.md` Block „Festlegungen zur Pflege-Optik
  (STA-010)“
  mit Kennzahlen, Satz zu `care` und Aalstrich in `docs/specs/springreiten-trainer/architecture.md`,
  Mini-Spec `STA-010-pflege-optik.md`; das Konzept braucht keine Änderung)
- [ ] PR/MR gemerged

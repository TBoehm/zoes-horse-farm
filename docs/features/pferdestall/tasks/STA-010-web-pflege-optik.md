---
id: STA-010
title: Pflege-Optik – Schmutz, Schweiß, nasses Fell, Decke, Sattel, Falbe
status: ready-for-dev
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
    - `src/adapters/view3d/horse/material.js`, `coats.js`: Schmutz als Flecken je Körperstelle im
      Fell-Shader (ohne Textur je Pferd), Schweiß, nasses Fell, Aalstrich; Glanz als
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
- [ ] Jede der 14 Körperstellen aus Regel 19 (Hals und Schulter, Rücken und Bauch, Kruppe, die vier
  Beine, Kopf, Mähne, Schweif, die vier Hufe) kann für sich schmutzig sein. Schmutz an einer Stelle
  erscheint nur dort und ändert keine andere Stelle (Regeln 15, 19).
- [ ] Der Schmutz einer Stelle ist als Flecken im Fell dieser Stelle zu sehen, bei Mähne, Schweif
  und Hufen an Haar und Huf (Regel 15).
- [ ] Die Schmutzmenge einer Stelle folgt dem Putz-Fortschritt in Stufen: Nach jedem Strich ist dort
  sichtbar weniger Schmutz. Ist die Stelle für alle ihre Werkzeuge fertig (Richtwert 3 Striche je
  Werkzeug und Stelle), ist dort kein Schmutz mehr (Regel 19).
- [ ] Steht ein Pferd ohne Decke mit einer Körperseite zur Kamera, ist der Schmutz jeder der 14
  Stellen im Bild zu erkennen, auch an den abgewandten Beinen und Hufen (Regeln 15, 19).
- [ ] Ein Pferd ohne Schmutz zeigt keinen einzigen Fleck. Ohne Schweiß und Nässe sieht es dann aus
  wie das gepflegte Pferd beim Reiten, nur ohne Sattel und Zaum (Regeln 15, 19).
- [ ] Schmutzflecken sind auf jeder der 7 Fellfarben zu erkennen, auch auf Rappe und Schimmel
  (Regeln 11, 15).
- [ ] Unter Schmutz bleiben Fellfarbe und Kopfabzeichen erkennbar (Regel 11).

### Schweiß und nasses Fell
- [ ] Ein verschwitztes Pferd zeigt sichtbar Schweiß: Das Fell an Sattellage und Hals ist dunkler
  und feucht. Ohne „verschwitzt" ist davon nichts zu sehen (Regel 15).
- [ ] Schweiß ist auf jeder der 7 Fellfarben zu erkennen (Regeln 11, 15).
- [ ] Ganz nasses Fell sieht nass aus: am ganzen Körper dunkler und mit nassem Glanz, klar zu
  unterscheiden vom trockenen Fell und vom Schweiß (Regel 22).
- [ ] Die Nässe lässt sich stufenlos zeigen, in beiden Richtungen: Beim Nasswerden wird das Fell
  gleichmäßig dunkler und bekommt den nassen Glanz, beim Trocknen wird es gleichmäßig heller und
  verliert ihn, jeweils ohne sichtbaren Sprung. Ganz trocken sieht es aus wie ohne Nässe
  (Regel 22).
- [ ] Jeder Stand zwischen trocken und ganz nass lässt sich halten und von dort aus weiter
  trocknen. So sieht ein Pferd aus, dessen Abspritzen vorzeitig beendet wurde (Regel 22).
- [ ] Schmutz und Schweiß lassen sich gleichzeitig zeigen, ohne dass eines das andere unkenntlich
  macht. So sieht ein Pferd nach dem Reiten aus (Regeln 14, 15).
- [ ] Werden für ein Pferd nur Schmutz oder Schweiß neu vorgegeben, während sein Fell nass ist,
  ändert das den gezeigten Stand der Nässe nicht. Wird nur die Nässe neu vorgegeben, bleiben
  Schmutz und Schweiß, wie sie sind (Regeln 15, 22).
- [ ] Schmutz, Schweiß und Nässe ändern nur Fell, Haar und Hufe. Körperform und Haltung bleiben
  gleich; das Pferd wirkt nicht krank, mager, traurig oder verwahrlost (Regel 15).

### Glanz
- [ ] Wird der Glanz der zufriedenen Reaktion ausgelöst, glänzt das Fell sichtbar: Dasselbe saubere
  Pferd hat mit Glanz deutlich hellere Glanzlichter als ohne (Regel 17).
- [ ] Der Glanz hält einige Sekunden an und klingt dann von selbst aus, gleichmäßig und ohne
  Sprung. Danach sieht das Fell aus wie vor dem Glanz (Regel 17).
- [ ] Wird der Glanz ausgelöst, während das Fell noch nass ist (zufriedene Reaktion nach dem
  Abspritzen), gibt es keinen Sprung im Bild. Nach dem Ausklingen zeigt das Fell wieder seinen
  Stand der Nässe (Regeln 17, 22).

### Decke
- [ ] Eine aufgelegte Decke liegt passend auf dem Pferd: Sie bedeckt Rücken, Bauch, Kruppe und
  Schulter, schwebt nicht und steckt nicht im Körper. Das Fell ragt nirgends durch die Decke
  (Regel 22).
- [ ] Kopf, Hals, Beine, Hufe, Mähne und Schweif bleiben mit Decke frei und sichtbar (Regel 22).
- [ ] Unter der Decke scheinen kein Schmutz, kein Schweiß und keine Nässe durch. An den freien
  Stellen bleiben sie zu sehen (Regeln 15, 22).
- [ ] Die Decke passt auf Pferd und Pony (Regeln 12, 22).
- [ ] Die Decke hebt sich auf jeder der 7 Fellfarben klar vom Fell ab (Regeln 11, 22).
- [ ] Die Decke bewegt sich mit dem Pferd: Beim Atmen, beim Drehen von Kopf und Hals und im Schritt
  beim Trockenführen bleibt sie am Körper, ohne dass Fell durchragt (Regel 22).
- [ ] Ist die Decke abgenommen, ist sie nicht mehr zu sehen. Das Pferd zeigt darunter seinen
  aktuellen Schmutz und Schweiß (Regel 22).
- [ ] Ein ruhig und vereinfacht dargestelltes Pferd zeigt eine aufgelegte Decke, aber keinen
  Schmutz, keinen Schweiß und kein nasses Fell, auch wenn bei ihm Bedürfnisse offen sind oder sein
  Fell gerade noch trocknet (Regeln 9, 15, 22).
- [ ] Auf dem Reitplatz trägt kein Pferd eine Decke (Regel 22).

### Sattel und Zaum
- [ ] Ein Pferd im Stall steht ohne Sattel und Zaum, solange es nicht gesattelt wird (Regel 28).
- [ ] Beim Satteln erscheinen Sattel und Zaum in einem weichen Übergang am Pferd; an Sattel und
  Zaum selbst gibt es dabei keinen Sprung im Bild. Am Ende liegen sie wie beim Reitpferd: der Sattel
  in der Sattellage, der Zaum am Kopf (Regel 28).
- [ ] Sattel und Zaum lassen sich wieder abnehmen, auch mitten im Übergang. Danach steht das Pferd
  ohne Sattel und Zaum da wie zuvor (Regel 28).
- [ ] Sattel und Zaum passen auf Pferd und Pony (Regeln 12, 28).
- [ ] Trägt das Pferd eine Decke, ist sie vom Beginn des Sattelns an nicht zu sehen, solange das
  Pferd gesattelt ist: Der Sattel liegt nie auf der Decke (Regel 28).
- [ ] Die Decke verschwindet mit dem Beginn des Sattelns auf einmal, ohne eigenen Übergang
  (Regel 28).
- [ ] Sind Sattel und Zaum wieder ganz abgenommen (Rückweg aus der Wahl nach „Reiten"), ist die
  Decke auf einmal wieder zu sehen, ohne eigenen Übergang und ohne dass sie neu aufgelegt wurde
  (Regeln 22, 28).

### Fellfarben
- [ ] Der Falbe hat einen dunklen Aalstrich entlang der Rückenlinie und dunkle Beine. Mähne und
  Schweif sind dunkel (Regel 11).
- [ ] Der Falbe zeigt Aalstrich und dunkle Beine überall, wo das Pferd zu sehen ist: im Stall, in
  „Mein Pferd" und beim Reiten (Regel 11, SRT-Regel 43).
- [ ] Der Palomino ist goldfarben mit heller Mähne und hellem Schweif. Er ist klar vom Fuchs und vom
  Falben zu unterscheiden (Regel 11).
- [ ] Alle 7 Fellfarben sehen mit jedem der 4 Kopfabzeichen stimmig aus (28 Kombinationen), und zwar
  sauber, schmutzig, verschwitzt und nass (Regel 11).
- [ ] Die fünf bisherigen Fellfarben und die vier Kopfabzeichen sehen am sauberen Pferd aus wie vor
  diesem Ticket (Regel 11, SRT-Regel 43).
- [ ] Ein Wechsel von Fellfarbe, Kopfabzeichen oder Größe ändert Schmutz, Schweiß, Decke und Sattel
  des Pferdes nicht (Regel 11).

### Reitplatz und Leistung
- [ ] Auf dem Reitplatz sieht jedes Pferd immer gepflegt aus, auch wenn bei ihm Bedürfnisse offen
  sind: kein Schmutz, kein Schweiß, kein nasses Fell (Regel 15).
- [ ] Das Reitpferd braucht auf keiner Grafikstufe mehr Dreiecke, Draw Calls oder Shader-Programme
  als vor diesem Ticket (SRT-Regeln 3, 4).
- [ ] Auf „Niedrig" sind Schmutz je Stelle, Schweiß, nasses Fell, Glanz, Decke und Sattel erkennbar.
  Die Darstellung ist dort einfacher als auf „Hoch": weniger Feinheiten in den Flecken, Decke mit
  weniger Dreiecken (Regel 9).
- [ ] Die Pflege-Optik entsteht zur Laufzeit: Es werden keine Bild- oder Modelldateien geladen, und
  je Pferd kommt keine eigene Textur in den Grafikspeicher (Regel 9, SRT-Regel 2).
- [ ] Sattel und Zaum brauchen am Stall-Pferd nicht mehr Dreiecke und Draw Calls als am Reitpferd
  derselben Detailstufe (Regel 9).
- [ ] Für Decke, Sattel und Zaum am Stall-Pferd lässt sich je Detailstufe abrufen, wie viele
  Dreiecke und Draw Calls sie brauchen. Die Werte sind im PR genannt, damit die
  Speicher-Abschätzung des Stalls sie mitzählen kann (Regel 9).
- [ ] Nach einem Wechsel der Grafikstufe und nach der Wiederherstellung einer verlorenen
  3D-Darstellung zeigt das Pferd denselben Schmutz, denselben Schweiß, dieselbe Decke und denselben
  Sattel wie davor (Regel 10, SRT-Regel 4).
- [ ] Gemalte Beinwickel der Stufe `low` hängen am Sattelzeug: Ein Pferd ohne Sattelzeug zeigt sie
  in keiner Detailstufe und auch nicht als ruhiges Pferd (`horse-calm`); `setTack` schaltet sie mit
  dem Sattelzeug (Übergabe aus STA-005, siehe Festlegungen zur Pferde-Darstellung).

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
  (Schmutz als Flecken im Fell-Shader; Decke unter dem Sattel nur ausgeblendet),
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
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

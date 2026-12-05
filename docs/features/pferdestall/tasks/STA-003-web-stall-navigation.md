---
id: STA-003
title: Stall-Navigation – Ansichten, Rückwege, Einstiegs-Reihenfolge
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-001]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Leitidee 1 der Architektur: Der Stall ist ein einziger Bildschirm. Gasse, Nahansicht,
Auswahlen, „Aussehen/Name", die Wahl nach „Reiten", die Stall-Tipps und der Einzug sind Ansichten
dieses Bildschirms. Welche Ansicht auf welche Eingabe folgt, regeln die Regeln 4, 6, 7, 8, 20, 22,
26, 28 und 37 gemeinsam. Sie greifen ineinander (Einstiegs-Reihenfolge, Einzug während eines
Besuchs, Rückweg aus der Parcours-Auswahl). Deshalb entsteht die Navigation zuerst als reine Logik,
die vollständig per Test geprüft ist; der Bildschirm stellt später nur ihren Zustand dar.

Welle laut Architektur: 1 (PR „Grundlagen"), parallel zu STA-002, STA-004, STA-005 und STA-006.
Dieses Ticket teilt mit keinem von ihnen eine Datei.

Sichtbar für das Kind: nichts. Es gibt noch keinen Stall-Bildschirm. STA-001 liefert die Boxen,
die Liste der Putzwerkzeuge und die Nachbar-Regel der Boxen; die Navigation nutzt sie und hat
keine eigene zweite Fassung davon.

## Ziel
Die gesamte Navigation des Stalls liegt als reine, geprüfte Logik vor: Ansichten, Rückwege,
Einstiegs-Reihenfolge, was gerade gewählt ist und der Rückweg aus der Parcours-Auswahl. Für das
Kind ändert sich noch nichts; der Stall-Bildschirm (STA-016) ruft diese Logik auf.

## Scope
- In:
  - Regeln 4, 6, 7, 8, 20, 22, 26, 28 und die Navigations-Teile der Regeln 10 und 37 als
    Zustandsautomat: `application/stable-flow.js` (`enterStable`, `reduceStable`,
    `SELECTION_ITEMS`). Beide Funktionen liefern den neuen Zustand und das, was die Navigation
    verlangt (`{ state, effects }`). Verbindlich sind die Übergangstabelle und die „Ergänzenden
    Festlegungen" im Abschnitt „stable-flow.js (rein)" der Architektur; jede Zeile, jede Zelle
    „wirkungslos" bzw. „–" und jede Festlegung ist durch mindestens ein Akzeptanzkriterium
    abgedeckt.
  - Nachbar in der Gasse und in der Nahansicht (Regeln 4, 6): Der Automat ruft `neighbourBox` aus
    `domain/stable/boxes.js` (STA-001) auf. Er enthält keine eigene Nachbar-Regel.
  - Tipps über den ?-Button (Regeln 6, 37): `helpOpen` wirkt nur in der Gasse und in der
    Nahansicht ohne offene Auswahl. Bei offener Auswahl und bei laufendem Ablauf gibt es den
    ?-Button nicht.
  - Was gewählt ist (Regel 20): In den Auswahlen „Füttern", „Putzen" und „Box" wählt `pick` das
    Futter bzw. Werkzeug. In „Nach dem Ritt" ändert `pick` nie, was gewählt ist: Trockenführen und
    Abspritzen starten den Ablauf, „Decke" legt die Decke auf oder nimmt sie ab. Für einen
    ausgegrauten Button bekommt der Automat kein `pick`.
  - Einzug (Regel 26): Der Effekt `moveIn` entsteht mit dem Eintritt in die Ansicht `moveIn(box)`,
    also mit dem Beginn des Einzugs. Beginnt der Einstieg direkt mit einem Einzug (keine Tipps
    fällig), enthält schon die Rückgabe von `enterStable` diesen Effekt für diese Box. Folgen
    mehrere Einzüge aufeinander, entsteht der Effekt je Box erst mit dem Eintritt in ihren Einzug.
    `moveInDone` meldet nur das Ende und führt zu „Aussehen/Name"; der Effekt entsteht dabei nicht
    noch einmal.
  - Verlust der 3D-Darstellung (Regel 10): Der Automat hat dafür kein eigenes Ereignis. Bei
    laufendem Ablauf sendet nur die Auswahl „Nach dem Ritt" (`selections/after-ride.js`, STA-020)
    `back`; der Bildschirm reicht ihr nur die Meldung „Verlust" weiter und sendet selbst kein
    `back`. Bei laufendem Einzug meldet `move-in.js` (STA-022) das Ende des Schritts, und der
    Bildschirm sendet `moveInDone` (der Einzug gilt als abgeschlossen). Beides steht in den
    „Ergänzenden Festlegungen" der Architektur. Der Automat behandelt beides wie sonst auch.
  - Regel 28 (Rückweg aus der Parcours-Auswahl): `application/ride-origin.js`
    (`createRideOrigin`), Merker nur im Arbeitsspeicher.
  - Der Automat speichert nichts und kennt keine Oberfläche. Er meldet, was zu tun ist
    (`markHelpSeen`, `moveIn`, `select`, `leave`, `cancelRun`); ausgeführt wird das von späteren
    Tickets. Die Fakten (belegte Boxen, gewähltes Pferd, anstehende Einzüge, Tipps-Merker) bekommt
    er bei jedem Aufruf als Eingabe und übernimmt sie, wie sie kommen.
  - Datei-Ownership: `application/stable-flow.js` und `application/ride-origin.js` sind neu und
    gehören nur diesem Ticket. Kein Smoke-Test: Es gibt nichts Sichtbares; geprüft wird per
    Unit-Test (ganze Übergangstabelle, jede Einstiegsart, Einzug während des Besuchs; Abschnitt
    „Tests" der Architektur).
  - Zuordnung der Wörter in den Akzeptanzkriterien:

    | Im Ticket | Architektur |
    | --- | --- |
    | Öffnen des Stalls über das Hauptmenü, „Zum Stall", „Zurück" aus der Parcours-Auswahl | `enterStable` mit `entry` `menu`, `toStable`, `courseBack` |
    | Gasse, Nahansicht | `aisle`, `close` |
    | Tipps-Abschnitt | `help` |
    | Einzug | `moveIn` |
    | „Aussehen/Name" mit „Zurück" / mit „Weiter" | `editor` im Modus `edit` / `afterMoveIn` |
    | Wahl nach „Reiten" | `rideChoice` |
    | offene Auswahl | `selection` |
    | gewählt (Hand, Werkzeug, Futter) | `held` |
    | laufender Ablauf | `run` |
    | „Zurück" (auch Esc), Pfeil (auch Pfeiltasten), Enter, Box antippen | `back`, `arrow`, `enter`, `tapBox` |
    | ?-Button, „Verstanden" | `helpOpen`, `helpDone` |
    | Tipp auf einen Button einer Auswahl | `pick` |
    | Beginn und Ende eines Einzugs | Eintritt in `moveIn` mit Effekt `moveIn` (auch aus `enterStable`), `moveInDone` |
    | „Weiter" | `editorDone` |
    | Start und reguläres Ende eines Ablaufs | `runStart`, `runEnd` |
    | verlangt (Merker setzen, Box beziehen, Pferd wählen, Stall verlassen, Ablauf beenden) | Effekte `markHelpSeen`, `moveIn`, `select`, `leave`, `cancelRun` |
- Out:
  - Nachbar-Regel der Boxen selbst: STA-001.
  - Ansichten zeichnen, Tasten und Zeiger an die Navigation anbinden, Pfeile ausgrauen, Aussehen
    von „Zurück" (Regel 7, SRT-Regel 57): STA-016.
  - Welcher Tipp eine Box trifft (die Box, ihr Namensschild oder das Pferd darin; Regel 4):
    STA-014 (Treffer), STA-016 (Schild). Die Navigation bekommt nur „Box antippen".
  - Kamera-Fahrten zwischen Boxen und in die Nahansicht, Vorderwand der Box in der Nahansicht
    ausblenden (Regel 6): STA-013.
  - Einzug im Bild (Pferd kommt in seine Box): STA-013 (Ablauf), STA-022 (füllt die Ansicht des
    Einzugs). Effekt „Box beziehen" ausführen (Einzug speichern): Dienst aus STA-007, aufgerufen
    vom Stall-Bildschirm (STA-016; dort ist der Einzugs-Schritt bis STA-022 ohne Animation sofort
    abgeschlossen und nur über den Testhaken erreichbar). Anstehende Einzüge an die Navigation
    übergeben, Ankündigung, Zeichen am Menü: STA-022.
  - Testhaken, der die Navigation mit überschriebenen Fakten neu startet: STA-016. Der Prüfweg
    nutzt einen vorbereiteten Spielstand; die überschriebenen anstehenden Einzüge nennen nur Boxen
    mit vermerkter Bedingung, die noch frei sind.
  - Inhalt von „Aussehen/Name": STA-016 (Name, Fellfarbe, Abzeichen; nur die Fassung mit
    „Zurück"), STA-017 (Größe; Fassung nach dem Einzug mit „Weiter", das die angezeigten Werte
    übernimmt).
  - Inhalt der Stall-Tipps, ?-Button zeichnen (auch: bei offener Auswahl nicht vorhanden), Merker
    lesen und setzen, offene Tipps an die Navigation übergeben: STA-023 (Speicherfeld: STA-007).
    STA-023 füllt dafür die feste Datei `stable-help.js`, die STA-016 mit leerem Inhalt anlegt.
    Über ihre feste Schnittstelle meldet sie der Navigation den Tipp auf den ?-Button
    (`helpOpen`) und „Verstanden" (`helpDone`). Bis dahin gilt der Merker für die Navigation als
    gesetzt, es gibt keinen ?-Button (das Layout hält nur seinen Platz frei), „Merker setzen"
    bleibt ohne Wirkung, und die Ansicht der Tipps ist im Stall nicht erreichbar.
  - Wirkung der Pflege: STA-002. Streicheln mit Button und Hand, Rahmen der Auswahlen und der
    gemeinsame Pflege-Weg: STA-016. Inhalt und Bedienung der Auswahlen: STA-018, STA-019, STA-020.
  - Effekt „Stall verlassen" ausführen (Schleier, Reitplatz wieder laden, Ziel öffnen; Regel 9):
    STA-016 (Hauptmenü), STA-021 (freier Modus und Parcours-Auswahl). Mechanik des Szenenwechsels:
    STA-004.
  - Trockenführen und Abspritzen im Bild, Start und reguläres Ende eines Ablaufs an die Navigation
    melden und den Effekt „Ablauf beenden" ausführen (das Pferd steht sofort wieder in seiner Box;
    Regel 22): STA-013 (Ablauf), STA-020 (Auswahl „Nach dem Ritt"). Den Effekt reicht der Rahmen
    der Auswahlen aus STA-016 an die offene Auswahl weiter.
  - Einstreuen ausgrauen, solange die Box schmutzig ist, und dafür nichts an die Navigation melden
    (Regel 21): STA-020.
  - Verlust der 3D-Darstellung erkennen und Hinweis-Ebene zeigen (Regel 10): STA-016. Der
    Navigation melden: bei laufendem Ablauf STA-020 (die Auswahl „Nach dem Ritt" sendet „Zurück"),
    bei laufendem Einzug STA-022 (meldet das Ende des Schritts; der Bildschirm aus STA-016 sendet
    dann das Ende des Einzugs).
  - Gewähltes Pferd speichern: STA-007 (Dienst); ausgeführt wird der Effekt „Pferd wählen" ab
    STA-021.
  - Satteln im Bild (auch: „Zurück" bricht ein noch laufendes Satteln ab; Decke nicht zu sehen,
    solange gesattelt), „Zum Stall", „Zum Menü" und Einbau des Rückwegs in Parcours-Auswahl,
    Ergebnisanzeige und Pausemenü: STA-013 (Ablauf „Satteln"), STA-021.

## Design (SSoT)
Kein UI. Reine Navigations-Logik; die Ansichten zeichnet STA-016 nach dem Abschnitt „Oberfläche"
der Architektur.

## Akzeptanzkriterien
Geprüft wird die Navigations-Logik. Jedes Kriterium nennt Ausgangslage und Eingabe und das
Ergebnis: Ansicht, Box, offene Auswahl, was gewählt ist und was die Navigation verlangt (z. B.
Einzug, Stall verlassen). „Zurück" schließt am PC Esc ein, „Pfeil" die Pfeiltasten.

Einstieg in den Stall:

- [x] Öffnen über das Hauptmenü, wenn weder Tipps noch Einzüge anstehen: Gasse vor der Box des
  gewählten Pferdes (Regel 8). (Nachweis: src/application/stable-flow.test.js › enterStable target ›
  menu leads to the aisle in front of the selected horse)
- [x] Öffnen über „Zum Stall" oder über „Zurück" aus der Parcours-Auswahl, wenn weder Tipps noch
  Einzüge anstehen: Nahansicht des gewählten Pferdes (Regel 8). (Nachweis:
  src/application/stable-flow.test.js › enterStable target › toStable and courseBack lead to the
  close view of the selected horse)
- [x] Wurde der Abschnitt „Stall" der Bedienungs-Tipps noch nie mit „Verstanden" geschlossen,
  erscheint er bei jedem der drei Einstiege zuerst (Regel 8). (Nachweis:
  src/application/stable-flow.test.js › entry sequence › help comes first for every entry, also with
  pending move-ins)
- [x] „Verstanden" verlangt, den Merker des Abschnitts „Stall" zu setzen, und setzt die Reihenfolge
  fort (Regeln 8, 37). (Nachweis: src/application/stable-flow.test.js › entry sequence › helpDone
  marks the help as seen and continues with the next step; › helpDone before a move-in yields
  markHelpSeen then moveIn)
- [x] „Zurück", Pfeile, Enter und ein Tipp auf eine Box bewirken im Tipps-Abschnitt nichts; nur
  „Verstanden" schließt ihn (Regeln 8, 37). (Nachweis: src/application/stable-flow.test.js › inert
  cells › help at entry: all other event types are inert)
- [x] Stehen Einzüge an, folgen sie nach den Tipps (falls diese fällig sind) nacheinander in
  Reihenfolge der Box-Nummer. Zu jedem gehört: Einzug des Pferdes, danach „Aussehen/Name" dieses
  Pferdes mit „Weiter" (Regeln 8, 26). (Nachweis: src/application/stable-flow.test.js › entry
  sequence › move-ins run in ascending order, each followed by the editor (Tipps offen, Einzüge [5,
  2]: Einzug 2, „Aussehen/Name" 2 im Modus `afterMoveIn`, Einzug 5); › plays the whole sequence
  help, moveIn 2, editor 2, moveIn 5, editor 5, aisle)
- [x] Mit dem Beginn eines Einzugs verlangt die Navigation sofort, dass das Pferd seine Box bezieht.
  Der Einzug gilt damit als geschehen, auch wenn er nicht bis zum Ende abläuft (Regel 26).
  (Nachweis: src/application/stable-flow.test.js › entry sequence › the moveIn effect is created on
  entering the step, at all three entries; › helpDone before a move-in yields markHelpSeen then
  moveIn (der Effekt liegt vor, bevor `moveInDone` kommt))
- [x] Beginnt der Einstieg direkt mit einem Einzug (keine Tipps fällig), verlangt die Navigation
  schon mit dem Öffnen des Stalls, dass das Pferd seine Box bezieht, ohne eine weitere Eingabe
  (Regeln 8, 26). (Nachweis: src/application/stable-flow.test.js › entry sequence › the moveIn
  effect is created on entering the step, at all three entries (der Effekt steht schon in der
  Rückgabe von `enterStable`))
- [x] Folgen mehrere Einzüge aufeinander, verlangt die Navigation für jedes Pferd genau einmal, dass
  es seine Box bezieht: je mit dem Beginn seines Einzugs, nicht früher (Regeln 8, 26). (Nachweis:
  src/application/stable-flow.test.js › entry sequence › all effects of two move-ins are moveIn(2)
  and moveIn(5), the second after editorDone; › random walk › keeps all invariants over 200 seeds of
  60 events (Invariante I5))
- [x] Das Ende eines Einzugs führt zu „Aussehen/Name" dieses Pferdes mit „Weiter". Die Navigation
  verlangt dabei nicht noch einmal, dass das Pferd seine Box bezieht (Regel 26). (Nachweis:
  src/application/stable-flow.test.js › entry sequence › move-ins run in ascending order, each
  followed by the editor (`moveInDone` führt zu `editor`/`afterMoveIn` derselben Box, `effects` ist
  leer))
- [x] Gilt ein laufender Einzug nach einem Verlust der 3D-Darstellung als abgeschlossen, wird der
  Navigation sein Ende gemeldet. Es wirkt wie das reguläre Ende: „Aussehen/Name" dieses Pferdes mit
  „Weiter" folgt, und die Navigation verlangt nicht noch einmal, dass das Pferd seine Box bezieht
  (Regeln 10, 26). (Nachweis: src/application/stable-flow.test.js › entry sequence › graphics loss
  during a move-in arrives as moveInDone and counts as finished. Geprüft ist die Navigation; das
  Melden nach dem Verlust liefern STA-022 und STA-016)
- [x] Während eines Einzugs bewirken „Zurück", Pfeile, Enter und ein Tipp auf eine Box nichts; er
  läuft von selbst ab (Regel 26). (Nachweis: src/application/stable-flow.test.js › inert cells ›
  moveIn: all other event types are inert)
- [x] In „Aussehen/Name" nach einem Einzug setzt „Weiter" die Reihenfolge fort: nächster anstehender
  Einzug, danach das Ziel des Einstiegs. Esc wirkt dort wie „Weiter"; einen Rückweg in die
  Nahansicht gibt es dort nicht (Regeln 7, 26). (Nachweis: src/application/stable-flow.test.js ›
  entry sequence › back in the editor after a move-in works like editorDone; › the goal after the
  move-ins is the entry target, never the move-in box; › inert cells › editor after move-in: all
  other event types are inert (kein Weg in die Nahansicht))
- [x] Nach den Einzügen ist das Ziel dasselbe wie ohne Einzüge: über das Hauptmenü die Gasse vor der
  Box des gewählten Pferdes, sonst die Nahansicht des gewählten Pferdes, nicht die eines
  eingezogenen Pferdes (Regel 8). (Nachweis: src/application/stable-flow.test.js › entry sequence ›
  the goal after the move-ins is the entry target, never the move-in box)
- [x] Vollständige Reihenfolge: Tipps noch offen, Einzüge für Box 2 und Box 5 stehen an, Einstieg
  über das Hauptmenü. Es folgen genau: Tipps, Einzug Box 2, „Aussehen/Name" Box 2, Einzug Box 5,
  „Aussehen/Name" Box 5, Gasse vor der Box des gewählten Pferdes (Regel 8). (Nachweis:
  src/application/stable-flow.test.js › entry sequence › plays the whole sequence help, moveIn 2,
  editor 2, moveIn 5, editor 5, aisle (Endzustand und alle Effekte); die Zwischenschritte hält ›
  move-ins run in ascending order, each followed by the editor fest)

Gasse:

- [x] Ein Pfeil stellt die Kamera vor die Nachbarbox, auch wenn sie frei ist (Regel 4). (Nachweis:
  src/application/stable-flow.test.js › aisle › arrow moves to the neighbour box in both directions,
  also to free boxes)
- [x] Vor Box 1 bewirkt der Pfeil zur niedrigeren Box-Nummer nichts, vor Box 8 der Pfeil zur höheren
  nichts (Regel 4). (Nachweis: src/application/stable-flow.test.js › aisle › arrow at the edges
  keeps the very same state)
- [x] Enter vor einer belegten Box öffnet ihre Nahansicht. Enter vor einer freien Box bewirkt nichts
  (Regel 4). (Nachweis: src/application/stable-flow.test.js › aisle › enter opens the close view
  only for an occupied box)
- [x] Antippen einer belegten Box öffnet mit einem Tipp die Nahansicht dieser Box, auch wenn die
  Kamera vor einer anderen Box steht. Für die Navigation ist es gleich, ob die Box, ihr Namensschild
  oder das Pferd darin angetippt wurde (Regel 4). (Nachweis: src/application/stable-flow.test.js ›
  aisle › tapBox on an occupied other box opens its close view. Die Navigation kennt dafür nur das
  eine Ereignis `tapBox` mit der Box)
- [x] Antippen einer freien Box stellt die Kamera in der Gasse vor diese Box; es öffnet sich keine
  Nahansicht (Regel 4). (Nachweis: src/application/stable-flow.test.js › aisle › tapBox on a free
  box moves the aisle view there)
- [x] „Zurück" in der Gasse verlässt den Stall ins Hauptmenü (Regel 7). (Nachweis:
  src/application/stable-flow.test.js › aisle › back leaves to the menu and keeps the state)
- [x] In der Gasse lassen sich die Auswahlen (Füttern, Putzen, Box, Nach dem Ritt), „Aussehen/Name"
  und „Reiten" nicht öffnen; sie gehören zur Nahansicht (Regel 6). (Nachweis:
  src/application/stable-flow.test.js › inert cells › aisle: all other event types are inert (`open`
  für alle vier Auswahlen, `openEditor`, `openRide`))

Nahansicht:

- [x] Beim Öffnen der Nahansicht ist die Hand gewählt und keine Auswahl offen (Regeln 6, 20).
  (Nachweis: src/application/stable-flow.test.js › enterStable target › toStable and courseBack lead
  to the close view of the selected horse; › aisle › enter opens the close view only for an occupied
  box; › close view › every way into the close view ends in the normal form)
- [x] „Zurück" in der Nahansicht ohne offene Auswahl führt in die Gasse vor derselben Box, wenn kein
  Einzug ansteht (Regel 7). (Nachweis: src/application/stable-flow.test.js › close view › back
  without pending move-ins returns to the aisle of the same box)
- [x] Ein Pfeil wechselt zum nächsten belegten Pferd in dieser Richtung; freie Boxen werden
  übersprungen. Die Nahansicht bleibt offen, die Hand bleibt gewählt (Regeln 6, 20). (Nachweis:
  src/application/stable-flow.test.js › close view › arrow jumps to the next occupied horse in the
  direction (belegt 1, 3, 7: von 3 nach 7 und nach 1; Zustand in Normalform, also Hand gewählt))
- [x] Gibt es in einer Richtung kein weiteres Pferd, bewirkt der Pfeil in diese Richtung nichts. Mit
  nur einem Pferd im Stall bewirken beide Pfeile nichts (Regel 6). (Nachweis:
  src/application/stable-flow.test.js › close view › arrow at the edge and with only one horse
  changes nothing)
- [x] Enter bewirkt in der Nahansicht nichts, auch bei offener Auswahl und während eines Ablaufs
  (Regel 4). (Nachweis: src/application/stable-flow.test.js › inert cells › close without selection,
  close with feed, close with groom, close with box, close with afterRide, close with run: all other
  event types are inert (`enter`))
- [x] Ein Tipp auf eine Box bewirkt in der Nahansicht für die Navigation nichts, auch bei offener
  Auswahl und während eines Ablaufs: Ansicht, Box, offene Auswahl und was gewählt ist, bleiben, wie
  sie waren (Regeln 4, 23). (Nachweis: src/application/stable-flow.test.js › inert cells › close
  without selection, close with feed, close with groom, close with box, close with afterRide, close
  with run: all other event types are inert (`tapBox` auf die eigene, eine belegte und eine freie
  Box; dieselbe Zustands-Referenz))

Tipps über den ?-Button:

- [x] Der ?-Button öffnet in der Gasse und in der Nahansicht ohne offene Auswahl den Tipps-Abschnitt
  (Regel 37). (Nachweis: src/application/stable-flow.test.js › help button › helpOpen in the aisle
  and in the close view opens the help with the way back)
- [x] „Verstanden" führt danach zurück in dieselbe Ansicht: Gasse bzw. Nahansicht vor derselben Box
  wie beim Öffnen. In der Nahansicht ist weiter keine Auswahl offen, und die Hand ist gewählt (Regel
  37). (Nachweis: src/application/stable-flow.test.js › help button › helpDone returns to the
  previous state and marks the help as seen)
- [x] Auch dort verlangt „Verstanden", den Merker des Abschnitts „Stall" zu setzen (Regel 37).
  (Nachweis: src/application/stable-flow.test.js › help button › helpDone returns to the previous
  state and marks the help as seen; › helpDone also marks the help when it is already seen)
- [x] Bei offener Auswahl gibt es den ?-Button nicht: Solange eine Auswahl offen ist oder ein Ablauf
  läuft, lässt sich der Tipps-Abschnitt nicht öffnen (Regeln 6, 37). (Nachweis:
  src/application/stable-flow.test.js › inert cells › close with feed, close with groom, close with
  box, close with afterRide, close with run: all other event types are inert (`helpOpen`))
- [x] In „Aussehen/Name", in der Wahl nach „Reiten" und während eines Einzugs lässt sich der
  Tipps-Abschnitt nicht öffnen; den ?-Button gibt es nur in Gasse und Nahansicht (Regel 37).
  (Nachweis: src/application/stable-flow.test.js › inert cells › editor edit, editor after move-in,
  rideChoice, moveIn: all other event types are inert (`helpOpen`))
- [x] Auch im Tipps-Abschnitt, der über den ?-Button geöffnet wurde, bewirken „Zurück", Pfeile,
  Enter und ein Tipp auf eine Box nichts; nur „Verstanden" schließt ihn (Regel 37). (Nachweis:
  src/application/stable-flow.test.js › inert cells › help via ? button from the aisle, help via ?
  button from the close view: all other event types are inert)

Auswahlen:

- [x] Füttern, Putzen, Box und Nach dem Ritt öffnen in der Nahansicht je ihre Auswahl (Regel 6).
  (Nachweis: src/application/stable-flow.test.js › selections › open opens each selection with the
  hand held)
- [x] Die Auswahl „Füttern" enthält Heu, Wasser, Hafer, Karotte und Apfel; „Putzen" die 6 Werkzeuge
  in der Reihenfolge aus Regel 19; „Box" Ausmisten (Mistgabel) und Einstreuen; „Nach dem Ritt"
  Trockenführen, Abspritzen und Decke (Regeln 6, 18, 19, 21, 22). (Nachweis:
  src/application/stable-flow.test.js › SELECTION_ITEMS › lists the items of the four selections;
  Reihenfolge der 6 Werkzeuge: src/domain/stable/grooming.test.js › grooming data › has the six
  tools in the suggested order (STA-001))
- [x] Es ist höchstens eine Auswahl offen: Solange eine Auswahl offen ist, lassen sich keine weitere
  Auswahl, nicht „Aussehen/Name" und nicht „Reiten" öffnen (Regel 6). (Nachweis:
  src/application/stable-flow.test.js › inert cells › close with feed, close with groom, close with
  box, close with afterRide, close with run: all other event types are inert (`open` für alle vier
  Auswahlen, `openEditor`, `openRide`))
- [x] Auch in „Aussehen/Name", in der Wahl nach „Reiten", im Tipps-Abschnitt und während eines
  Einzugs lassen sich die Auswahlen, „Aussehen/Name" und „Reiten" nicht öffnen; sie gehören zur
  Nahansicht (Regel 6). (Nachweis: src/application/stable-flow.test.js › inert cells › editor edit,
  editor after move-in, rideChoice, help at entry, help via ? button from the aisle, help via ?
  button from the close view, moveIn: all other event types are inert (`open` für alle vier
  Auswahlen, `openEditor`, `openRide`))
- [x] Das Öffnen einer Auswahl wählt nichts: Die Hand ist gewählt, bis das Kind dort ein Futter oder
  Werkzeug antippt (Regeln 6, 20). (Nachweis: src/application/stable-flow.test.js › selections ›
  open opens each selection with the hand held)
- [x] Ein Tipp auf ein Futter oder Werkzeug wählt es; ein Tipp auf ein anderes wählt stattdessen
  dieses. Als Futter zählen Heu, Wasser, Hafer, Karotte und Apfel; als Werkzeug zählen die 6
  Putzwerkzeuge, die Mistgabel und das Stroh zum Einstreuen (Regeln 20, 23). (Nachweis:
  src/application/stable-flow.test.js › selections › pick selects every item of feed, groom and box
  (alle 13); › picking another item switches, picking the same again changes nothing)
- [x] Es ist immer genau eines gewählt: die Hand, ein Werkzeug oder ein Futter (Regel 20).
  (Nachweis: `held` ist ein einzelnes Feld des Zustands mit genau einem Wert;
  src/application/stable-flow.test.js › random walk › keeps all invariants over 200 seeds of 60
  events (Invarianten I1, I2); › close view › every way into the close view ends in the normal form)
- [x] Ein Tipp auf „Decke" ändert nicht, was gewählt ist: Die Hand bleibt gewählt, und die Auswahl
  „Nach dem Ritt" bleibt offen (Regeln 6, 20). (Nachweis: src/application/stable-flow.test.js ›
  aftercare run › pick of the three items changes nothing, also blanket)
- [x] Ein ausgegrauter Button wählt nichts (Einstreuen, solange die Box schmutzig ist): Die
  Navigation bekommt für ihn keine Eingabe, und es bleibt gewählt, was vorher gewählt war (Regeln
  20, 21). (Nachweis: Für einen ausgegrauten Button hat der Automat kein Ereignis und kein Feld in
  den Fakten; ohne `pick` bleibt `held`: src/application/stable-flow.test.js › inert cells › close
  with box: all other event types are inert (Zustand mit `held: 'fork'`). Geprüft ist die
  Navigation; dass der Button nichts meldet, liefert STA-020)
- [x] „Zurück" bei offener Auswahl schließt die Auswahl. Die Nahansicht desselben Pferdes bleibt,
  und die Hand ist gewählt (Regeln 7, 20). (Nachweis: src/application/stable-flow.test.js ›
  selections › back closes the selection and puts the hand back)
- [x] Solange eine Auswahl offen ist, bewirken die Pfeile nichts (Regel 6). (Nachweis:
  src/application/stable-flow.test.js › inert cells › close with feed, close with groom, close with
  box, close with afterRide: all other event types are inert (`arrow` in beide Richtungen))

Trockenführen und Abspritzen (laufender Ablauf):

- [x] In der Auswahl „Nach dem Ritt" startet ein Tipp auf Trockenführen oder Abspritzen den Ablauf.
  Dabei wird kein Werkzeug gewählt; die Hand bleibt gewählt (Regeln 20, 22). (Nachweis:
  src/application/stable-flow.test.js › aftercare run › pick of the three items changes nothing,
  also blanket; › runStart sets the run for both kinds and leaves the hand)
- [x] Solange der Ablauf läuft, bewirken die Buttons der Auswahl (Trockenführen, Abspritzen, Decke)
  und die Pfeile nichts (Regel 22). (Nachweis: src/application/stable-flow.test.js › inert cells ›
  close with run: all other event types are inert (`pick`, `arrow` in beide Richtungen); › aftercare
  run › runStart with another kind or while running changes nothing)
- [x] „Zurück" während des Ablaufs verlangt, ihn vorzeitig zu beenden. Danach gilt: Nahansicht
  desselben Pferdes, Auswahl geschlossen, Hand gewählt (Regeln 20, 22). (Nachweis:
  src/application/stable-flow.test.js › aftercare run › back during a run cancels it and closes the
  selection)
- [x] Endet der Ablauf regulär, gilt dasselbe: Nahansicht desselben Pferdes, Auswahl geschlossen,
  Hand gewählt (Regeln 20, 22). (Nachweis: src/application/stable-flow.test.js › aftercare run ›
  runEnd closes the selection without an effect)
- [x] Geht während des Ablaufs die 3D-Darstellung verloren, wird das der Navigation wie „Zurück"
  gemeldet und wirkt genauso: Sie verlangt, den Ablauf vorzeitig zu beenden; danach gilt Nahansicht
  desselben Pferdes, Auswahl geschlossen, Hand gewählt (Regeln 10, 22). (Nachweis:
  src/application/stable-flow.test.js › aftercare run › graphics loss during a run arrives as back
  and ends the run like back; › back during a run cancels it and closes the selection. Geprüft ist
  die Navigation; das Melden nach dem Verlust liefert STA-020)

„Aussehen/Name":

- [x] „Aussehen/Name" in der Nahansicht öffnet es für dieses Pferd mit „Zurück" (nicht mit
  „Weiter"). „Zurück" führt in die Nahansicht desselben Pferdes (Regel 7). (Nachweis:
  src/application/stable-flow.test.js › appearance editor › openEditor opens the editor in edit mode
  in front of the same box; › back returns to the close view without a move-in)
- [x] In „Aussehen/Name" bewirken Pfeile, Enter und ein Tipp auf eine Box nichts, mit „Zurück" wie
  mit „Weiter" (Regeln 7, 26). (Nachweis: src/application/stable-flow.test.js › inert cells › editor
  edit, editor after move-in: all other event types are inert (`arrow`, `enter`, `tapBox`))

„Reiten" und die Wahl:

- [x] „Reiten" in der Nahansicht verlangt, dieses Pferd zum gewählten Pferd zu machen, und zeigt die
  Wahl „Freier Modus" oder „Parcours" (Regel 28). (Nachweis: src/application/stable-flow.test.js ›
  ride choice › openRide selects the box and opens the choice)
- [x] Die Wahl ist sofort bedienbar: „Freier Modus", „Parcours" und „Zurück" wirken, ohne dass die
  Navigation auf das Ende des Sattelns wartet (Regel 28). (Nachweis:
  src/application/stable-flow.test.js › ride choice › ride leaves with free or course and keeps the
  state; › back returns to the close view without effects (beide direkt nach `openRide`; für das
  Ende des Sattelns gibt es kein Ereignis, auf das die Navigation warten könnte))
- [x] „Zurück" aus der Wahl führt in die Nahansicht dieses Pferdes; es bleibt das gewählte Pferd
  (Regel 28). (Nachweis: src/application/stable-flow.test.js › ride choice › back returns to the
  close view without effects (`select` entstand schon mit `openRide`; „Zurück" nimmt es nicht
  zurück))
- [x] „Zurück" aus der Wahl ist kein Öffnen des Stalls: Es erscheinen weder Tipps noch Einzüge
  (Regel 8). (Nachweis: src/application/stable-flow.test.js › ride choice › back with helpSeen false
  and pending move-ins triggers nothing)
- [x] „Freier Modus" verlässt den Stall in den freien Modus, „Parcours" in die Parcours-Auswahl
  (Regel 28). (Nachweis: src/application/stable-flow.test.js › ride choice › ride leaves with free
  or course and keeps the state)
- [x] In der Wahl bewirken Pfeile, Enter und ein Tipp auf eine Box nichts (Regel 28). (Nachweis:
  src/application/stable-flow.test.js › inert cells › rideChoice: all other event types are inert)

Einzug während eines Stallbesuchs:

- [x] Steht ein Einzug an, während die Nahansicht offen ist, findet er statt, sobald das Kind mit
  „Zurück" aus der Nahansicht in die Gasse wechselt: Einzug, „Aussehen/Name" mit „Weiter", danach
  Gasse vor der Box des eingezogenen Pferdes (Regel 8). (Nachweis:
  src/application/stable-flow.test.js › move-in during a visit › back from the close view with
  pending [5] moves that horse in, then the aisle at 5)
- [x] Stehen dabei mehrere Einzüge an, folgen sie in Reihenfolge der Box-Nummer, je mit
  „Aussehen/Name" und „Weiter". Danach steht die Kamera in der Gasse vor der Box des zuletzt
  eingezogenen Pferdes (Regel 8). (Nachweis: src/application/stable-flow.test.js › move-in during a
  visit › pending [8, 2] moves in ascending order and ends in the aisle at 8)
- [x] Der Wechsel zum Nachbarpferd, das Öffnen und Schließen einer Auswahl, „Aussehen/Name" samt
  „Zurück", „Reiten" samt „Zurück" aus der Wahl und die Tipps über den ?-Button samt „Verstanden"
  lösen keinen Einzug aus (Regel 8). (Nachweis: src/application/stable-flow.test.js › move-in during
  a visit › switching horses, the editor and the ride choice trigger no move-in; › help from the
  aisle with a pending move-in returns to the aisle)
- [x] Verlässt das Kind den Stall über die Wahl, während ein Einzug ansteht, findet er beim nächsten
  Öffnen des Stalls statt, nach der Einstiegs-Reihenfolge (Regel 8). (Nachweis:
  src/application/stable-flow.test.js › move-in during a visit › after leaving, enterStable with the
  same pending shows the move-in)

Rückweg aus der Parcours-Auswahl:

- [x] Hat das Kind den Stall über die Wahl verlassen („Parcours" oder „Freier Modus"), ist das Ziel
  von „Zurück" aus der Parcours-Auswahl der Stall, mit dem Einstieg zur Nahansicht des gewählten
  Pferdes (Regeln 8, 28). (Nachweis: src/application/ride-origin.test.js › createRideOrigin › after
  leftStable the course selection leads back to the stable; › enterStable with the params of the way
  back shows the close view of the selected horse. Geprüft ist die Logik; den Einbau in die
  Parcours-Auswahl liefert STA-021)
- [x] Das gilt auch, wenn die Parcours-Auswahl erst nach einem Ritt über „Zur Auswahl" erreicht
  wurde (Regel 28). (Nachweis: src/application/ride-origin.test.js › createRideOrigin › screens of
  the ride path keep the marker, also null in between (courseSelect, prestart, ride, results, wieder
  courseSelect))
- [x] Das gilt, bis das Kind das nächste Mal im Hauptmenü oder im Stall war. Danach ist das Ziel von
  „Zurück" aus der Parcours-Auswahl wieder das Hauptmenü (Regel 28). (Nachweis:
  src/application/ride-origin.test.js › createRideOrigin › reporting the menu or the stable clears
  the marker)
- [x] Wurde der Stall nicht über die Wahl verlassen (z. B. „Parcours" im Hauptmenü gewählt), ist das
  Ziel von „Zurück" aus der Parcours-Auswahl das Hauptmenü (Regel 28). (Nachweis:
  src/application/ride-origin.test.js › createRideOrigin › a fresh origin leads back to the menu
  without params; › without leftStable the course selection leads back to the menu)
- [x] Nach dem Neuladen der Seite ist das Ziel von „Zurück" aus der Parcours-Auswahl das Hauptmenü
  (Regel 28). (Nachweis: Der Merker liegt nur in der Closure von `createRideOrigin`
  (src/application/ride-origin.js importiert nichts und speichert nichts);
  src/application/ride-origin.test.js › createRideOrigin › a fresh origin leads back to the menu
  without params; › every instance has its own marker)

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 6, 7, 8, 10, 20, 21, 22, 23, 26, 28, 37;
  Begriffe „Gasse", „Nahansicht", „Gewähltes Pferd", „Einzug"; Grenzfälle „Zwei Bedingungen
  gleichzeitig erfüllt", „Bedingung in der Nahansicht erfüllt", „Nur ein Pferd im Stall"; Tabelle
  „Plattform-Ausprägungen"
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Leitideen" (1), „Begriffe im Code", „Fachlogik (domain/stable)" (`neighbourBox`),
  „stable-flow.js (rein)" mit der Übergangstabelle und den „Ergänzenden Festlegungen",
  „ride-origin.js", „Oberfläche" (feste Schnittstellen: welche Datei welche Fakten liefert und
  welchen Effekt bekommt), „Tests"
- Vorgänger: STA-001 (Boxen, Werkzeuge, Nachbar-Regel der Boxen)
- Nachfolger (bauen direkt auf dieser Logik auf): STA-016
- Verwandt (binden Teile der Navigation an, über STA-016): STA-020 (laufender Ablauf), STA-021
  (Wahl, Rückweg aus der Parcours-Auswahl), STA-022 (Einzüge), STA-023 (Tipps)
- Gleiche Welle, parallel: STA-002, STA-004, STA-005, STA-006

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: alle 67 Akzeptanzkriterien oben
  abgehakt, Nachweis je Zeile)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: gates.sh full auf fb204a6: lint,
  format, 1929 Unit-Tests, Build und 98 Smoke-Tests grün; 2 Review-Runden mit frischen
  Opus-Reviewern (Blickwinkel Code und Standards), danach 0 blocker/major offen)
- [x] Konzept/Doku nachgezogen (Nachweis: docs/specs/pferdestall/architecture.md „Festlegungen zur
  Navigation (STA-003)" und „Festlegungen (STA-003)" bei ride-origin.js, nur ergänzt;
  docs/specs/pferdestall/STA-003-stall-navigation.md; das Konzept bleibt unverändert, keine Regel
  wurde geändert)
- [ ] PR/MR gemerged

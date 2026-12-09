---
id: STA-016b
title: Streicheln mit der Hand und Pflege-Rahmen – Hand am Zeiger, Auswahlen, vollständiger Pflege-Weg
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016a, STA-014b, STA-011]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 4 laut Architektur, nach
Release 2 (Release 3).

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen; Review-Runde 1 der
Umplanung am selben Tag): STA-016 ist in zwei Tickets geteilt. STA-016a liefert den
Stall-Bildschirm mit Streicheln per Button (Release 2). Dieses Ticket (STA-016b) liefert alles, was
nur Release 3 dient, bevor STA-018 bis STA-020 beginnen: das Streicheln mit der Hand im Bild, den
Rahmen der Auswahlen, den übrigen gemeinsamen Pflege-Weg, die Zuordnung der übrigen Reaktionen, das
Symbol am Zeiger für Futter und Werkzeuge, den Test-Inhalt für eine Auswahl und die Körperstellen im
Testhaken. Die Akzeptanzkriterien stammen unverändert aus STA-016, soweit sie diese Teile betreffen;
nur der Nachweis nennt die Smoke-Dateien dieses Tickets. So bleibt Release 2 kurz, und STA-018 bis
STA-020 finden trotzdem alles fertig vor und füllen nur ihre feste Datei.

Ist (nach STA-016a, STA-014b und STA-011):
- STA-016a: Stall-Bildschirm mit Gasse, Nahansicht und Streicheln per Button. Das Hand-Symbol
  streicht an der Streichel-Stelle (`anchors(box).pet`) über Hals und Schulter; dem Zeiger folgt es
  nicht. Ein Tipp auf das Pferd in der Nahansicht bewirkt nichts (`stable-pointer.js`).
- Die Buttons „Füttern", „Putzen", „Box" und „Nach dem Ritt" sind ausgegraut: Die festen
  Auswahl-Dateien haben leeren Inhalt und melden `available: false`. Einen Rahmen, der eine Auswahl
  öffnet, gibt es noch nicht.
- Der gemeinsame Pflege-Weg (`care-runner.js`) kann Streicheln: Pflege aufrufen, Reaktion zeigen,
  Szene und Anzeige nachführen, `settled` halten. `reactions.js` kennt nur die Reaktion auf
  Streicheln. Das Symbol am Zeiger (`drag-ghost.js`) kennt nur die Hand und eine Streich-Bewegung.
- Der Testhaken `__zhfTest.stable()` nennt Buttons und Anker, aber keine Körperstellen; einen
  Test-Inhalt für eine Auswahl gibt es nicht.
- STA-014b liefert die Treffer am Pferd (`pick` mit `pet`, `spot` und weiteren), `spotPoints(box)`
  und die Strich-Auswertung (`stroke-gesture.js`) für Tipp und Ziehen an Hals und Schulter. STA-011 liefert die Bewegungen hinter `emote` mit ihrer Dauer, auch „stupsen"
  und „zufrieden".

Soll:
- Solange die Hand gewählt ist, folgt ein Hand-Symbol dem Zeiger im Bild. Tipp und Ziehen an Hals
  und Schulter streicheln das Pferd, mit derselben Reaktion wie per Button; das Pferd stupst dabei
  sichtbar mit der Nase.
- Ist der Inhalt einer Auswahl verfügbar, öffnet ihr Button die Auswahl im Rahmen; „Zurück", Esc,
  Größen und Absturzschutz gelten auch bei offener Auswahl.
- Der Pflege-Weg ist vollständig: zufriedene Reaktion bei „versorgt", aufgeschoben bei Abläufen,
  einzeln abrufbar; Registrier-Stelle für neue Pferde; „Wasser an" und „Wasser aus".
- Jede Reaktion der Architektur hat ihre Zuordnung; das Symbol am Zeiger kann alle Futter,
  Werkzeuge, Mistgabel und Stroh und mehrere Striche nacheinander.
- Der Testhaken nennt die Körperstellen und setzt einen Test-Inhalt für eine Auswahl; damit prüft
  dieses Ticket alles oben im Browser, bevor es einen echten Inhalt gibt.

Datei-Ownership laut Architektur:
- `stable-screen.js`, `care-runner.js`, `reactions.js`, `drag-ghost.js` und `stable-pointer.js`
  ändern nacheinander STA-016a und dieses Ticket; danach kein Ticket mehr. `selections.js` legt
  dieses Ticket an; danach ändert sie kein Ticket. `stable-icons.js`, `stable-layout.js`,
  `tests/smoke/stable.spec.js` und `tests/smoke/stable-release2.spec.js` gehören STA-016a und
  bleiben hier unverändert: Dieses Ticket hebt keinen Release-2-Zustand im Spiel auf (die vier
  Buttons bleiben ausgegraut, bis STA-018 bis STA-020 ihren Inhalt liefern; der Test-Inhalt
  `stableTestSelection` gilt nur in den eigenen Smoke-Dateien).
- `src/adapters/platform/test-hooks.js`: nach STA-016a ändert dieses Ticket nur das Feld `spots` in
  `__zhfTest.stable()` und ergänzt `__zhfTest.stableTestSelection()`; danach kein Ticket mehr.
- `i18n/stable.js` und `styles/stable.css`: nur der Abschnitt dieses Tickets (von STA-016a
  angelegt).
- Die festen Auswahl-Dateien ändert dieses Ticket nicht; ihre Schnittstelle legt STA-016a an, ihren
  Inhalt liefern STA-018 bis STA-020.

Aufwand (Review-Runde 2 der Umplanung, 2026-12-06): L statt M. Das Ticket hat 37
Akzeptanzkriterien, zwei neue Smoke-Dateien, mit `selections.js` eine neue Datei und Änderungen an
sechs bestehenden Dateien (`stable-screen.js`, `care-runner.js`, `reactions.js`, `drag-ghost.js`,
`stable-pointer.js`, `test-hooks.js`); das ist fast so viel wie das bisherige STA-016 (L).

## Ziel
Das Kind streichelt sein Pferd direkt mit der Hand im Bild, und alle Körperstellen bleiben auch auf
kleinen Bildschirmen frei. Für die Pflege-Tickets steht der ganze Rahmen bereit: Auswahlen,
Pflege-Weg, Reaktionen und Symbol am Zeiger.

## Scope
- In: Regel 6 (Rahmen einer offenen Auswahl), Regel 7 (Rückweg aus einer Auswahl), Regel 10 (bei
  offener Auswahl und während eines gemeldeten Ablaufs; Meldungen an die Auswahl-Dateien), Regeln 16,
  18, 19 und 21 (je nur: Bewegung, Geräusch und Effekt der Reaktionen fest zuordnen; die Aktionen
  selbst kommen mit STA-018 bis STA-020), Regel 17 (nur: der Pflege-Weg löst die zufriedene Reaktion
  aus, sofort, aufgeschoben oder einzeln), Regel 20 (Streicheln mit der Hand: Tipp und Ziehen an
  Hals und Schulter; Bewegung „stupsen" im Bild; Hand beim Öffnen und Schließen einer Auswahl),
  Regel 23 (Tipp an der Stelle, sofort wirkend; Ziehen über das Pferd ohne Scrollen und Zoomen;
  Symbol am Zeiger für Futter, Werkzeuge, Mistgabel und Stroh mit mehreren Strichen), Regel 26 (nur:
  Registrier-Stelle für neue Pferde), Regel 34 (nur: Geräusch je Reaktion zuordnen und abspielen;
  Beginn und Ende des Wasser-Geräuschs für das Abspritzen anbieten), Regel 35 (bei offener
  Auswahl), Regel 36 (die 14 Körperstellen frei bis 568 × 320 Pixel; offene Auswahl im Browser).
- In: `src/adapters/ui/screens/stable/stable-screen.js` (nach STA-016a): Treffer `pet` aus STA-014b
  für Tipp und Ziehen in der Nahansicht; Hand-Symbol folgt dem Zeiger, solange die Hand gewählt ist;
  der Tipp ruft den Pflege-Weg mit dem Trefferpunkt auf. Rahmen der Auswahlen einbinden: Effekt
  `cancelRun` an die Datei der offenen Auswahl, Meldungen „Verlust" und „Wiederherstellung" an die
  Auswahl-Dateien (auch an eine inzwischen geschlossene, wenn ein Ablauf durch den Verlust endete).
  Bei einem Verlust während eines Ablaufs sendet der Bildschirm selbst kein `back`.
- In: `stable-pointer.js` (nach STA-016a): Zuordnung des Treffers `pet` zur Aktion Streicheln (mit
  Unit-Test).
- In: `selections.js` (neu): Rahmen der Auswahlen. Er ersetzt die sieben Buttons, die Pfeile und den
  Platz des ?-Buttons durch den Platz für die Buttons der Auswahl und „Zurück", öffnet und schließt
  die Datei der Auswahl über ihre feste Schnittstelle (Architektur „Feste Schnittstellen") und gibt
  ihr Platz, Lesemodell, Stall-Szene, Navigation, Pflege-Weg, Zeiger-Fläche, Symbol am Zeiger und
  die Meldungen des Bildschirms. Beim Öffnen und Schließen ist die Hand gewählt. Das Layout der
  offenen Auswahl kommt aus `stable-layout.js` (STA-016a).
- In: `reactions.js` (nach STA-016a): Zuordnung für alle übrigen Reaktionen der Architektur
  einschließlich `needsBedding`, mit kurzem Text auf Deutsch und Englisch. Das Feld `sfx` einer
  Reaktion nennt einen Klang oder mehrere. Die Bewegungen liefert STA-011, die Klänge STA-006, die
  Effekte der Szene STA-012 und STA-013a. Fest zugeordnet, weil Akzeptanzkriterien von STA-018 bis
  STA-020 davon abhängen und diese Tickets die Datei nicht ändern:
  - zufriedene Reaktion: Bewegung „zufrieden" (`emote('content')`: Ohren entspannt, Glanz) mit
    Schnauben und Wiehern (Regel 17).
  - `eats`: Bewegung „Kauen" (`emote('chew')`) mit Klang `chew` (Regeln 18, 34).
  - `drinks`: Bewegung „Trinken" (`emote('drink')`) mit Klang `water` (Regeln 18, 34).
  - `full`: Bewegung „satt" (`emote('full')`), ohne Klang `chew` (Regeln 16, 18).
  - `dirtFalls`, `spotDone` und `toolDone`: Klänge `brush` und `dirtFall`, dazu Staub
    (`burst('dust')`) am Trefferpunkt (Regeln 19, 34).
  - `alreadyClean`: kein Staub und kein Klang `dirtFall` (Regel 19).
  - `bedded`: Klang `straw`, dazu Stroh (`burst('straw')`) am Trefferpunkt (Regeln 21, 34).
  - `mucked`: Stroh (`burst('straw')`) am Trefferpunkt (Regel 21).
  - `washStart`: kein Wasser-Geräusch; es folgt dem Wasserstrahl (siehe unten).
  Alle übrigen Zuordnungen legt dieses Ticket selbst fest.
- In: `care-runner.js` (nach STA-016a), der übrige Pflege-Weg:
  - Bei `cared` zeigt er die zufriedene Reaktion. Bei Trockenführen und Abspritzen schiebt er sie
    auf, bis der Aufrufer das Ende oder den Abbruch des Ablaufs meldet (Regel 17; STA-020 meldet
    es). Endet ein Ablauf durch einen Verlust der 3D-Darstellung, meldet STA-020 den Abbruch erst
    nach der Wiederherstellung; so ist die zufriedene Reaktion zu sehen (Regeln 10, 17).
  - Die zufriedene Reaktion ist auch einzeln abrufbar, ohne Pflege-Aktion (nutzt STA-022b nach
    einem Einzug), und meldet ihr Ende nach der Dauer aus `emote` (bei `content` ohne das
    Ausklingen des Glanzes); es gibt nur diese eine Fassung.
  - Neue Pferde: `newHorses` meldet der Pflege-Weg an die Registrier-Stelle, und zwar sofort mit dem
    Ergebnis von `careFor`, auch beim Start von Trockenführen und Abspritzen. Aufgeschoben wird nur
    die zufriedene Reaktion. Ein Modul meldet sich an der Registrier-Stelle an und bekommt die
    Boxen gemeldet; ohne Anmeldung bleibt die Meldung ohne Wirkung. Sie ist über den Pflege-Weg in
    der festen Schnittstelle von `move-in.js` erreichbar (STA-022b meldet sich an).
  - Wasser-Geräusch beim Abspritzen (Regel 34): Es beginnt und endet mit dem Wasserstrahl. Der
    Pflege-Weg bietet dafür „Wasser an" und „Wasser aus" an und wiederholt dazwischen den Klang
    `water` im Abstand `WATER_REPEAT_S` aus STA-006; einen eigenen Abstand legt dieses Ticket nicht
    fest. Wann der Strahl läuft, meldet STA-020 (Meldungen `start` und `end` aus `onJet` des
    Ablaufs von STA-013b: höchstens ein `start`, zu jedem `start` genau ein `end`, auch beim
    Abbruch). Kommt keine Meldung, bleibt das Wasser aus.
- In: `drag-ghost.js` (nach STA-016a): Das Symbol folgt dem Zeiger im Bild und zeigt die Hand, jedes
  der fünf Futter, jedes der sechs Werkzeuge, die Mistgabel und das Stroh (Symbole aus
  `stable-icons.js`). Nach einem Tipp führt es eine einzelne Bewegung oder eine vorgegebene Zahl
  Striche nacheinander aus (je Strich `TUNING.stable.autoStrokeS`). Ein neuer Aufruf beginnt sofort
  an der neuen Stelle, ohne Warteschlange; solange die Bewegung läuft, ist `settled` falsch.
  STA-018 bis STA-020 rufen die Datei nur auf.
- In: `src/adapters/platform/test-hooks.js` (nach STA-016a):
  - Feld `spots` in `__zhfTest.stable()`: Bildschirm-Koordinaten der Körperstellen aus
    `spotPoints(box)` über `project`.
  - `__zhfTest.stableTestSelection(name, content)` setzt für eine der vier Auswahlen einen
    Test-Inhalt: `available: true`, Buttons mit Kennung, Symbol am Zeiger, vorgegebene Antworten der
    Pflege und Meldungen eines Ablaufs. Die Akzeptanzkriterien mit „Test-Inhalt" prüfen darüber im
    Browser den Rahmen, das Symbol am Zeiger und den Pflege-Weg. Im Spiel gibt es den Test-Inhalt
    nie.
- In: eigene Smoke-Dateien `tests/smoke/stable-pet.spec.js` (Hand am Zeiger, Tipp und Ziehen an
  Hals und Schulter, kein Scrollen und Zoomen beim Streicheln, Körperstellen frei bei 568 × 320
  Pixeln) und `tests/smoke/stable-selections.spec.js` (Rahmen, Pflege-Weg und Symbol am Zeiger mit
  Test-Inhalt, 568 × 320 Pixel bei offener Auswahl). Beide warten auf `settled` statt auf feste
  Zeiten.
- Out: Alles Übrige des Stall-Bildschirms (STA-016a). Treffer und Zeiger-Auswertung (STA-014a,
  STA-014b). Die Bewegungen selbst (STA-011). Wirkung der Pflege (STA-002). Inhalt der Auswahlen
  (STA-018 bis STA-020). Ankündigung an der Registrier-Stelle und zufriedene Reaktion nach dem
  Einzug auslösen (STA-022b). Der Klang selbst, seine Dauer und der Abstand der Wiederholung
  (STA-006).

## Design (SSoT)
Wie STA-016a, Zeilen „Nahansicht, Auswahl offen", „Hand gewählt", „Futter, Werkzeug, Mistgabel oder
Stroh gewählt", „Streicheln" und die drei Zeilen „Zufriedene Reaktion" der Design-Tabelle: Das
Symbol am Zeiger folgt dem Zeiger im Bild und fängt keinen Tipp ab; beim Streicheln streicht die
Hand sichtbar über die angetippte Stelle bzw. die Streichel-Stelle, und das Pferd reagiert mit der
Bewegung „stupsen" und Schnauben. Eine offene Auswahl ersetzt die sieben Buttons, die Pfeile und den
Platz des ?-Buttons durch bis zu sechs Buttons von mindestens 64 × 64 Pixeln und „Zurück".

## Akzeptanzkriterien
Streicheln:
- [x] Solange die Hand gewählt ist, folgt ein Hand-Symbol dem Zeiger im Bild (Regel 20; Nachweis:
  Smoke „P1" mit echter Maus und echtem Finger; Logik: Unit-Test `drag-ghost.test.js` „follows the pointer").
- [x] Beim Streicheln reagiert das Pferd sichtbar mit der Bewegung „stupsen": Ohren entspannt, es
  stupst mit der Nase, beim Streicheln per Button wie mit der Hand (Regel 20; Nachweis: Smoke
  stable-pet.spec.js mit Bildern).
- [x] Solange die Hand gewählt ist, streichelt auch Ziehen über Hals und Schulter das Pferd, mit
  derselben Reaktion (Regel 20; Nachweis: Smoke stable-pet.spec.js).
- [x] Solange die Hand gewählt ist, genügt auch ein Tipp auf Hals oder Schulter: Das Spiel führt die
  Streichel-Bewegung dann an dieser Stelle sichtbar selbst aus, mit derselben Reaktion (Regeln 20,
  23; Nachweis: Smoke stable-pet.spec.js und Unit-Test stable-pointer.test.js).
- [x] Ein neuer Tipp wirkt sofort, auch wenn das Spiel gerade noch streichelt: Die Bewegung beginnt
  an der neuen Stelle, und es wird nichts aufgestaut (Regel 23; Nachweis: Unit-Tests
  `stable-pointer.test.js` „a tap acts even while the game is busy (a new tap jumps at once)",
  `drag-ghost.test.js` „a new call starts over at once, nothing is queued" und `pointer-surface.test.js`
  „V8: at once, nothing held back > has reported the tap when dispatchEvent returns, and two taps in a row give two taps").
- [x] Solange die Hand gewählt ist und kein Treffer an Hals oder Schulter vorliegt, bewirkt ein Tipp
  auf das Pferd in der Nahansicht nichts; ein Tipp auf „Streicheln" streichelt weiter an der
  Streichel-Stelle wie in STA-016a (Regeln 20, 23; Nachweis: Unit-Tests `hit-volumes.test.js` „H3, H4:
  tools and the hand > gives the hand a hit at neck and shoulder only, also at the pet anchor" (an allen
  14 Stellen), `stable-pointer.test.js` „does nothing for other hits, no hit, a held item or a run" und
  `stable-flow.test.js` „inert cells"; „Streicheln" an der Streichel-Stelle: Smoke „P2" (Symbol am
  Streichel-Anker)).
- [x] Ziehen und Wischen mit dem Finger im Bild des Stalls scrollt die Seite nicht, zoomt sie nicht
  und markiert keinen Text, geprüft im Browser beim Streicheln (Regeln 20, 23; Nachweis: Smoke
  stable-pet.spec.js).

Rahmen der Auswahlen:
- [x] Ist der Inhalt einer Auswahl verfügbar, öffnet ihr Button die Auswahl. Eine offene Auswahl
  ersetzt die sieben Buttons und die Pfeile durch ihre eigenen Buttons und „Zurück"; es ist immer
  höchstens eine Auswahl offen (Regel 6; Nachweis: Unit `stable-screen-editor.test.js` „a selection replaces the
  seven buttons, the arrows and the tips; the hand is held after opening“, `selections.test.js`,
  `stable-hud.test.js`).
- [x] Auch bei offener Auswahl ist die Vorderwand der Box ausgeblendet: Das ganze Pferd bis zu den
  Hufen, die Krippe und die Tränke sind frei zu sehen (Regel 6; Nachweis: Unit `stable-screen-editor.test.js`
  „with a selection open the front of the box is cut away …“, `stable-layout.test.js` „1024 x 768
  selection“, `stable-hud.test.js` `layoutViewOf`, `stable-scene.test.js` (S2, S4)).
- [x] Solange eine Auswahl offen ist, sind die Pfeil-Buttons nicht zu sehen, und die Pfeiltasten
  bewirken nichts (Regel 6; Nachweis: Unit `stable-screen-editor.test.js` „the arrows do nothing with a
  selection open …“, `stable-flow.test.js`; Smoke stable-selections.spec.js „R3, R4 …“ mit der echten
  Tastatur).
- [x] „Zurück" führt aus jeder Auswahl in die Nahansicht; am PC wirkt Esc bei offener Auswahl wie
  „Zurück" (Regel 7; Nachweis: Unit `stable-screen-editor.test.js` „the arrows do nothing with a selection
  open; Back and Escape close it with the hand held again“; Smoke stable-selections.spec.js „R3, R4 …“
  mit der echten Esc-Taste).
- [x] Die Hand ist gewählt, wenn eine Auswahl geöffnet wird (bis das Kind dort etwas wählt) und wenn
  eine Auswahl geschlossen wird (Regel 20; Nachweis: Unit `stable-screen.test.js` (Feld held im Zustand), `stable-flow.test.js` „back
  closes the selection and puts the hand back“).
- [x] Bei offener Auswahl läuft keine Musik; die leise Stall-Atmosphäre ist weiter zu hören (Regel
  35; Nachweis: Unit `stable-screen-editor.test.js` „asks for no music and the stable ambience“,
  `audio-wiring.test.js`, `music-gate.test.js`).
- [x] Bis hinunter zu 568 × 320 Pixeln im Querformat ist bei offener Auswahl kein Button verdeckt,
  abgeschnitten oder nur durch Scrollen erreichbar, und weder Buttons noch Name oder
  Bedürfnis-Symbole verdecken das Pferd, das Maul, die Krippe, die Tränke oder den Boden der Box,
  bei Pferd und Pony. Der Rahmen hat dabei Platz für sechs Buttons von mindestens 64 × 64 Pixeln
  und „Zurück" (Regel 36; Nachweis: Smoke stable-selections.spec.js mit Test-Inhalt bei 568 × 320).
- [x] Mit eingeschalteten Testhaken nennt der Stall auch die Buttons einer offenen Auswahl mit
  Kennung, Lage, Größe und der Angabe „ausgegraut" (Regel 36; Nachweis: Unit
  `stable-screen.test.js` (Liste der Buttons mit Rechteck und „disabled“), `selections.test.js`,
  `stable-hud.test.js`).

Gemeinsamer Pflege-Weg:
- [x] Für jede Reaktion der Pflege aus der Liste der Architektur ist festgelegt, welche Bewegung,
  welches Geräusch und welcher kurze Text dazu gehören; keine Reaktion ist ohne Zuordnung, und jeder
  dieser Texte liegt auf Deutsch und Englisch vor (Regeln 15, 34, SRT-Regel 6; Nachweis: Unit-Test
  reactions.test.js).
- [x] Fest zugeordnet ist der zufriedenen Reaktion die zufriedene Haltung (Ohren entspannt,
  glänzendes Fell) mit Schnauben und Wiehern (Regeln 17, 34; Nachweis: Unit-Test
  reactions.test.js).
- [x] Fest zugeordnet sind außerdem beim Füttern und Tränken: dem Fressen das Kauen mit
  Kau-Geräusch; dem Trinken an der aufgefüllten Tränke die Trink-Bewegung mit Wasser-Geräusch; der
  Reaktion „satt" die Bewegung „satt" ohne Kau-Geräusch (Regeln 16, 18, 34; Nachweis: Unit-Test
  reactions.test.js).
- [x] Fest zugeordnet sind außerdem beim Putzen: Fällt bei einem Strich Schmutz ab, sind das Bürsten
  und der abfallende Schmutz zu hören, und an der getroffenen Stelle ist Staub zu sehen. Bei einem
  Strich an einer schon fertigen Stelle gibt es keinen Staub und kein Geräusch von abfallendem
  Schmutz (Regeln 19, 34; Nachweis: Unit-Test reactions.test.js).
- [x] Fest zugeordnet sind außerdem bei der Box: dem Einstreuen das Rascheln von Stroh und fliegende
  Strohhalme an der getroffenen Stelle; dem Ausmisten fliegende Strohhalme an der getroffenen Stelle
  (Regeln 21, 34; Nachweis: Unit-Test reactions.test.js).
- [x] Nach jeder Pflege-Aktion zeigt der Stall ohne neues Öffnen den gespeicherten Stand: am Pferd,
  an Krippe und Tränke, an der Box und an den Bedürfnis-Symbolen der Nahansicht. Geprüft mit einer
  vorgegebenen Pflege-Aktion, die den Spielstand ändert (Regeln 15, 21; Nachweis: Unit
  `stable-screen-editor.test.js` „feeding, grooming and mucking out change the needs, the box and the
  save“; Smoke stable-selections.spec.js „W6 …“ mit echten Klicks ins Bild).
- [x] Meldet eine Pflege-Aktion, dass sie das letzte offene Bedürfnis erfüllt hat, reagiert das
  Pferd sichtbar und hörbar zufrieden: Ohren entspannt, Schnauben, für einige Sekunden glänzendes
  Fell, Wiehern. Geprüft mit einer vorgegebenen Antwort der Pflege (Regel 17; Nachweis: Unit-Test
  care-runner.test.js mit vorgegebener Antwort der Pflege und `stable-screen-editor.test.js` „the satisfied
  reaction follows the last need …“).
- [x] Erfüllt der Start eines Ablaufs (Trockenführen, Abspritzen) das letzte offene Bedürfnis, kommt
  die zufriedene Reaktion nicht beim Start, sondern erst, wenn das Ende oder der Abbruch des Ablaufs
  gemeldet ist und das Pferd wieder in seiner Box steht. Geprüft mit einer vorgegebenen Antwort der
  Pflege (Regel 17; Nachweis: Unit-Test care-runner.test.js mit vorgegebener Antwort der Pflege und
  `stable-screen-editor.test.js` „after the wash the satisfied reaction comes only when the run is over
  (W8)“).
- [x] Die zufriedene Reaktion lässt sich auch ohne Pflege-Aktion auslösen und sieht und klingt dann
  genauso wie nach einer Pflege-Aktion. Sie meldet ihr Ende, sobald ihre Bewegung vorbei ist.
  Geprüft mit einem Test-Aufruf (Regeln 17, 27; Nachweis: Unit-Test care-runner.test.js und
  `stable-screen.test.js` „… comes on its own …“).
- [x] Mit eingeschalteten Testhaken gibt der Stall die zufriedene Reaktion so lange als laufende
  Bewegung an, wie ihre Bewegung dauert; das Ausklingen des Glanzes zählt nicht dazu. Geprüft mit
  einer vorgegebenen Dauer (Regel 17; Nachweis: Unit-Test care-runner.test.js mit vorgegebener
  Dauer).
- [x] Beim Abspritzen ist beim Start der Aktion noch kein Wasser zu hören. Das Wasser-Geräusch ist
  durchgehend zu hören, solange der Wasserstrahl als laufend gemeldet ist; spätestens eine Sekunde
  nach der Meldung seines Endes ist kein Wasser mehr zu hören. Geprüft mit vorgegebenen Meldungen
  (Regel 34; Nachweis: Unit-Test care-runner.test.js mit vorgegebenen Meldungen).
- [x] Wird beim Abspritzen kein Beginn des Wasserstrahls gemeldet (Abbruch, bevor Wasser fließt),
  ist kein Wasser-Geräusch zu hören. Geprüft mit vorgegebenen Meldungen (Regel 34; Nachweis:
  Unit-Test care-runner.test.js mit vorgegebenen Meldungen).
- [x] Erfüllt eine Pflege-Aktion eine Einzugs-Bedingung, wird das genau einmal zur Ankündigung
  weitergemeldet, mit den betroffenen Boxen. Der Stall bleibt dabei ohne Unterbrechung bedienbar,
  auch solange es noch keine Ankündigung gibt. Geprüft mit einer vorgegebenen Antwort der Pflege
  (Regel 26; Nachweis: Unit-Test care-runner.test.js mit vorgegebener Antwort der Pflege und
  `stable-screen.test.js` „… new horses change nothing in the view“).
- [x] Erfüllt der Start eines Ablaufs (Trockenführen, Abspritzen) eine Einzugs-Bedingung, wird das
  sofort mit dem Start weitergemeldet, nicht erst am Ende des Ablaufs; aufgeschoben wird nur die
  zufriedene Reaktion. Geprüft mit einer vorgegebenen Antwort der Pflege (Regeln 17, 26; Nachweis:
  Unit-Test care-runner.test.js mit vorgegebener Antwort der Pflege).

Symbol am Zeiger:
- [x] Das Symbol am Zeiger lässt sich für jedes der fünf Futter, jedes der sechs Werkzeuge, die
  Mistgabel und das Stroh zeigen und folgt dann dem Zeiger im Bild; es fängt keinen Tipp ab.
  Geprüft mit einem Test-Inhalt für eine Auswahl (Regeln 20, 23; Nachweis: Unit `drag-ghost.test.js`
  „shows the hand first and the held item after hold, with its icon and data-item“ (alle 14), „the
  symbol takes no pointer events …“; Smoke stable-selections.spec.js „G1 …“ mit der echten Maus und
  dem echten Treffertest).
- [x] Nach einem Tipp führt das Symbol am Zeiger eine vorgegebene Zahl Striche an der angetippten
  Stelle sichtbar selbst aus, einen nach dem anderen. Bis der letzte Strich ausgeführt ist, gibt der
  Stall an, dass das Spiel eine Bewegung ausführt. Geprüft mit einem Test-Inhalt für eine Auswahl
  (Regel 23; Nachweis: Unit `drag-ghost.test.js` „three strokes change the direction twice and last
  three legs“, „the total time is one leg per stroke“, `test-selection.test.js` „a tap at a target
  with the chosen item strokes and cares with the answer“).
- [x] Kommt ein neuer Tipp, während das Symbol am Zeiger noch Striche ausführt, springt die Bewegung
  sofort zur neuen Stelle und beginnt dort; nichts wird aufgestaut. Geprüft mit einem Test-Inhalt
  für eine Auswahl (Regel 23; Nachweis: Unit `drag-ghost.test.js` „a second call 0.5 s into three
  strokes reaches the new point within 0.3 s and lasts three legs again (G3)“, `stable-screen-editor.test.js`
  „a press in the picture ends a running stroke at once (G3)“).

Absturzschutz bei offener Auswahl:
- [x] Nach einer Wiederherstellung der 3D-Darstellung ist auch eine offene Auswahl wieder da und
  bedienbar, mit derselben Box (Regel 10; Nachweis: Unit `stable-screen-editor.test.js` „an open selection stays open and
  works after the restore“).
- [x] Geht die 3D-Darstellung verloren und kommt zurück, erfährt der Inhalt einer Auswahl von
  beidem. Von der Wiederherstellung erfährt er auch dann, wenn seine Auswahl inzwischen geschlossen
  ist, weil ein Ablauf durch den Verlust endete. Geprüft mit einem Test-Inhalt für eine Auswahl
  (Regeln 10, 17; Nachweis: Unit `stable-screen-editor.test.js` „a run that ends with the loss gives the
  satisfied reaction only after the restore“, `test-selection.test.js` „endRunOnLost sends back at the
  loss …“).
- [x] Geht die 3D-Darstellung verloren, während ein Ablauf als laufend gemeldet ist, beendet der
  Stall ihn nicht von sich aus: Ansicht, Auswahl und Ablauf bleiben, bis der Inhalt der Auswahl das
  Ende verlangt. Geprüft mit einem Test-Inhalt für eine Auswahl (Regeln 10, 22; Nachweis: Unit
  `stable-screen-editor.test.js` „without endRunOnLost the loss changes nothing in the flow; the run ends by
  itself“).

Körperstellen:
- [x] Bis hinunter zu 568 × 320 Pixeln im Querformat verdecken in der Nahansicht weder Buttons noch
  Name oder Bedürfnis-Symbole eine Körperstelle aus Regel 19. Das gilt mit und ohne offene Auswahl
  und für Pferd und Pony, geprüft mit dem echten Layout, der Kamera aus STA-013a und den
  Bildschirm-Koordinaten der Körperstellen im Testhaken (Regel 36; Nachweis: Smoke
  stable-pet.spec.js bei 568 × 320, offene Auswahl mit Test-Inhalt).
- [x] Mit eingeschalteten Testhaken nennt der Stall zusätzlich die Lage jeder Körperstelle auf dem
  Bildschirm, an der ein Tipp genau diese Stelle trifft (Regel 36; Nachweis: Unit-Tests `hit-volumes.test.js` „H3, H4:
  tools and the hand > hits for every tool exactly the spots of the tool, at all 14 spots", `stable-scene.test.js`
  „gives spotPoints for all 14 spots in a close view …" und „rayAt > goes through a point that project() puts at the
  pixel, with a unit direction"; der echte Klick auf die Leinwand: Smoke „P2").

## Offene Punkte
- Optik (Größe und Bewegung des Hand-Symbols, Stupsen, Staub und Stroh) nimmt Zoe am echten Gerät ab. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Timing-Smokes (P5, G2, G3, W8) laufen mit Software-Rendering; die Grenzen sind großzügig gewählt, bei Flackern zuerst die Messwerte im Anhang der Mini-Spec prüfen.~~ erledigt vor 2026-12-09 (Nachweis: Information; die Timing-Smokes warten auf Bewegung oder Ruhe)
- ~~(Review 2026-12-07, medium) Der automatische Bürstenstrich springt am Anfang und Ende um einen halben Strich.~~ erledigt 2026-12-09 (Nachweis: Unit-Test `drag-ghost.test.js` („starts and ends at the point“, „is continuous“); `strokeOffset` beginnt und endet bei 0).
- ~~(Review 2026-12-07, medium) Dunkle Symbole der Pflegesachen sind auf dunklem Fell schwer zu sehen.~~ erledigt 2026-12-09 (Nachweis: `stable.css` `.stable-ghost` mit hellem Halo (zwei weiße `drop-shadow`); Optik am Tablet nimmt Zoe ab)
- ~~(Review 2026-12-07, medium) Eine gewählte Pflegesache zeigt bei Touch keinen sichtbaren Auswahl-Zustand.~~ erledigt vor 2026-12-09 (Nachweis: `stable.css` Stile für `aria-pressed` bei Futter, Putzen und Box)
- ~~(Review 2026-12-07, medium) Der W8-Smoke prüft nur die ersten 3 s des Laufs.~~ überholt 2026-12-09 (W8 ist jetzt ein Unit-Test: `care-runner.test.js` „wash and dryWalk wait for runEnded before content (W8, W14)“ und `stable-screen-editor.test.js`)
- ~~(Review 2026-12-07, important) Während eines Pflege-Laufs gibt es bei Touch keinen „Zurück"-Knopf; entschieden wird das in STA-020 (Notiz dort).~~ erledigt vor 2026-12-09 (Nachweis: Entscheidung STA-020 Nr. 1; `stable-hud.js` `hudPlan` zeigt im Ablauf „Zurück“)
- ~~(Koordinator-Entscheid 2026-12-08) Die CI-Korrektur der Timing-Smokes (P5, G2, G3) lief über die drei Review-Runden hinaus; die letzte Korrektur ist mit Mutations-Proben statt einer vierten Runde belegt.~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-08 im Ticket-Text)

## Links
- Konzept: [../concept.md](../concept.md) Regeln 6, 7, 10, 15, 16, 17, 18, 19, 20, 21, 22, 23, 26,
  34, 35, 36
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" (gemeinsamer Pflege-Weg, feste Schnittstellen der Auswahl-Dateien,
  Aufbau des HUD, Zeiger, `reactions.js`, Testhaken und seine Felder), „Klang" (Wasser beim
  Abspritzen), „Tests", „Umsetzungswellen und Datei-Ownership" (Teilung von STA-016, was nur
  Release 3 dient)
- Vorgänger: STA-016a (Stall-Bildschirm, feste Dateien, erste Fassung von Pflege-Weg, Reaktionen
  und Symbol am Zeiger), STA-014b (Körperstellen-Treffer), STA-011 (Pflege-Bewegung mit Dauer)
- Gleiche Welle (Welle 4): STA-011, STA-013b, STA-014b
- Nachfolger: STA-018 bis STA-020 (Rahmen, Pflege-Weg, Reaktionen, Symbol am Zeiger, `spots` und
  Test-Inhalt), STA-022b (Registrier-Stelle, zufriedene Reaktion einzeln), STA-023
- Herkunft: Teil b von STA-016 (Umplanung 2026-12-06, Review-Runde 1 der Umplanung)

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [x] Quality Gates grün, Review ohne blocker/major
- [x] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

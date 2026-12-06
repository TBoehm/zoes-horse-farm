---
id: STA-016
title: 'Stall-Bildschirm – „Stall" ersetzt „Mein Pferd": Gasse und Nahansicht'
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-003, STA-004, STA-006, STA-007, STA-011, STA-013, STA-014]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 3 laut Architektur, erstes Ticket
des PRs „Stall". Ab hier ist der Stall für das Kind sichtbar. Ausgeliefert wird er erst vollständig
mit dem ganzen PR „Stall" (Wellen 3 bis 5).

Ist:
- Hauptmenü: „Parcours", „Freier Modus", „Mein Pferd", „Auszeichnungen", „Bedienungs-Tipps",
  „Einstellungen".
- „Mein Pferd" zeigt das Startpferd (Box 1) als 3D-Vorschau auf dem Reitplatz, mit Menü-Melodie.
  Name, Fellfarbe (seit STA-001 sieben) und Abzeichen werden dort geändert. Bei kleinen Fenstern
  scrollt dort nur die Liste; „Zurück" bleibt sichtbar.
- Die Bausteine der Wellen 0 bis 2 sind fertig und nach `main` gebracht, aber nirgends zu sehen:
  Navigation (STA-003), Szenen-Wechsel (STA-004), Klang (STA-006), Spielstand mit mehreren Pferden
  und Stall-Dienst (STA-007), Bewegungen des Pferdes zu den Reaktionen (STA-011), Stall-Szene mit
  Pferden, Kamera, Schnittansicht und Abläufen (STA-012, STA-013), Treffer und Zeiger (STA-014).
- Der Bestand steuert die Stall-Szene (STA-013): Pferde, Zeichen offener Bedürfnisse am Pferd,
  Zustand jeder Box, Krippe und Tränke kommen aus dem Spielstand, sobald der Bestand gesetzt wird.
- Die Text-Datei des Stalls (`i18n/stable.js`) gibt es seit STA-001.
- Außerhalb des Stalls ist immer der Reitplatz geladen; kein Bildschirm fordert eine Szene an.

Soll:

| | Ist | Soll |
| --- | --- | --- |
| Menü-Eintrag | „Mein Pferd" | „Stall" an derselben Stelle |
| Pferd ansehen | Vorschau auf dem Reitplatz | 3D-Stall mit Gasse und Nahansicht |
| Name und Aussehen ändern | eigener Bildschirm, ein Pferd | „Aussehen/Name" in der Nahansicht, je Pferd |
| Klang | Menü-Melodie | keine Musik, Stall-Atmosphäre |
| Szene | immer der Reitplatz | der Stall-Bildschirm lädt beim Öffnen den Stall und beim Verlassen wieder den Reitplatz, je hinter einem Schleier |
| Pflege | gibt es nicht | Streicheln; dazu der gemeinsame Pflege-Weg für alle späteren Pflege-Aktionen |

Szenen-Wechsel (Architektur „Oberfläche"): Nur der Stall-Bildschirm wechselt die Szene. Beim Öffnen:
Schleier, Stall laden, Einstieg der Navigation, Darstellung. Beim Verlassen (Effekt `leave` der
Navigation, jedes Ziel): Schleier, Reitplatz laden, Ziel öffnen. Wird der Bildschirm ohne diesen
Effekt abgebaut, fordert sein Abbau den Reitplatz ebenfalls an. Hauptmenü, `ride-screen.js` und alle
anderen Bildschirme bleiben dafür unverändert und fordern keine Szene an.

Gemeinsamer Pflege-Weg (`care-runner.js`): Er ist der eine Weg für jede Pflege-Aktion. Er ruft die
Pflege auf (`careFor`), zeigt die Reaktion (Bewegung, Geräusch, kurzer Text), führt Szene und
Anzeige aus dem Bestand nach, zeigt bei „versorgt" die zufriedene Reaktion und meldet neu erfüllte
Einzugs-Bedingungen an eine Registrier-Stelle. Streicheln ist seine erste Aktion. STA-018 bis
STA-020 rufen ihn nur auf; STA-022 hängt die Ankündigung an die Registrier-Stelle und ruft die
zufriedene Reaktion nach einem Einzug einzeln ab.

Feste Dateien für spätere Tickets: Dieses Ticket legt sieben Dateien mit fester Schnittstelle und
leerem Inhalt an und registriert sie: `selections/feed.js` (füllt STA-018), `selections/groom.js`
(STA-019), `selections/box.js` und `selections/after-ride.js` (STA-020), `ride-choice.js` (STA-021),
`move-in.js` (STA-022), `stable-help.js` (STA-023). Jedes dieser Tickets füllt nur seine Datei,
ergänzt nur seinen Abschnitt in `i18n/stable.js` und `styles/stable.css` und legt eine eigene
Smoke-Datei an. So teilen die parallelen Tickets der Welle 4 keine Datei. Die Schnittstellen stehen
in der Architektur („Feste Schnittstellen"); der Scope unten wiederholt sie. Fehlt einem späteren
Ticket an einer festen Schnittstelle etwas, gilt die Zusatz-Regel dort: Es erweitert sie nur
additiv, nennt das in seinem Bericht und trägt es in der Architektur nach.

Zwischenstand innerhalb des PRs (wird so nicht ausgeliefert):
- „Streicheln" und „Aussehen/Name" funktionieren ganz.
- „Füttern", „Putzen", „Box" und „Nach dem Ritt" öffnen eine noch leere Auswahl mit „Zurück"; ihr
  Inhalt kommt mit STA-018 bis STA-020.
- „Reiten" öffnet die Ansicht der Wahl (`rideChoice`) als leere Ansicht mit „Zurück". Das Pferd wird
  dabei noch nicht zum gewählten Pferd: Den Effekt `select` der Navigation reicht der Bildschirm an
  `ride-choice.js` weiter, und der leere Inhalt tut nichts. Es wird nicht gesattelt, und kein Ritt
  startet. Im Spiel ist deshalb nur das Verlassen zum Hauptmenü erreichbar.
- Der Bildschirm nimmt alle drei Einstiege der Navigation an (`menu`, `toStable`, `courseBack`). Im
  Spiel gibt es bis STA-021 nur den Einstieg über das Hauptmenü.
- Der Einstieg führt direkt zum Ziel: Die Fakten für die Navigation nennen keine anstehenden Einzüge
  (leerer Inhalt von `move-in.js`) und keine offenen Tipps (leerer Inhalt von `stable-help.js`: Der
  Merker gilt als gesetzt). Die Schritte „Einzüge" und „Tipps" der Reihenfolge nach Regel 8 hängen
  STA-022 und STA-023 ein.
- Im Stall gibt es noch keinen ?-Button: Er gehört zum Inhalt von `stable-help.js` (STA-023). Das
  HUD hält nur seinen Platz frei.
- Die zufriedene Reaktion und die Meldung neuer Pferde sind im Spiel noch nicht zu erreichen:
  Streicheln erfüllt kein Bedürfnis (STA-002). Beides wird hier mit vorgegebenen Antworten der
  Pflege geprüft und ist im Spiel ab STA-018 zu sehen. An der Registrier-Stelle ist bis STA-022
  niemand angemeldet.
- Das Symbol am Zeiger zeigt im Spiel nur die Hand. Es kann aber schon alles, was STA-018 bis
  STA-020 brauchen: Futter, Werkzeuge, Mistgabel und Stroh zeigen und mehrere Striche nacheinander
  selbst ausführen. Das wird hier mit einem Test-Inhalt für eine Auswahl geprüft und ist im Spiel
  ab STA-018 bis STA-020 zu sehen.

Prüfweg für den Einzugs-Schritt: Im Spiel ist er bis STA-022 nicht erreichbar. Der Testhaken
`__zhfTest.stableEnter(entry, facts)` startet die Navigation neu mit überschriebenen Fakten. Der
Prüfweg nutzt einen vorbereiteten Spielstand: Die Bedingung einer Box ist dort vermerkt, und diese
Box ist noch frei. `facts.pending` nennt nur solche Boxen. Der Bildschirm führt dann den Effekt
`moveIn` aus (das Pferd wird mit den Vorgaben seiner Box angelegt und gespeichert), `move-in.js`
meldet mit leerem Inhalt sofort das Ende des Schritts, der Bildschirm führt den Bestand nach, und
„Aussehen/Name" für dieses Pferd erscheint. STA-017 prüft damit die Fassung „nach dem Einzug". Bis
STA-017 zeigt „Aussehen/Name" nur eine Fassung; nach dem Einzugs-Schritt setzen dort „Zurück" und
Esc die Reihenfolge der Navigation fort (`editorDone`). Die Fassung „nach dem Einzug" liefert
STA-017, Animation und Einstieg im Spiel liefert STA-022.

Datei-Ownership laut Architektur:
- `stable-screen.js`, `selections.js`, `care-runner.js`, `reactions.js`, `stable-icons.js` und
  `tests/smoke/stable.spec.js` gehören diesem Ticket. Kein späteres Ticket ändert sie, auch STA-023
  nicht: STA-018 bis STA-023 füllen nur ihre feste Datei.
- `appearance-editor.js` legt dieses Ticket an (eine Fassung); danach ändert es nur STA-017.
- `ride-screen.js` ändert dieses Ticket nicht (Kette: STA-007, STA-008, STA-015, STA-021, STA-022).
- `src/adapters/platform/test-hooks.js` ändern nacheinander STA-004 (`gpuMemory()`, Zugang zum
  Szenenwechsel), STA-013 (Einstieg `harness=stable`) und dieses Ticket (`stable()`,
  `stableEnter()`). Spätere Tickets ändern sie nicht, mit einer Ausnahme: STA-025a ergänzt
  `stable()` um genau das Feld `assets` (Stand der Textur-Dateien, gelesen aus
  `debugState().assets` der Stall-Szene; Ticket-Review STA-025, Runde 2). Die übrigen Felder des
  Testhakens tragen deshalb schon hier, was die Smoke-Dateien von STA-017 bis STA-024 brauchen.
- `tests/smoke/profile.spec.js` ändern nacheinander STA-001, STA-007, dieses Ticket und STA-022.
- `i18n/stable.js` hat STA-001 angelegt; `styles/stable.css` legt dieses Ticket an. In beiden legt
  dieses Ticket je späterem Ticket (STA-017 bis STA-023) einen eigenen Abschnitt an; jedes Ticket
  ergänzt nur seinen Abschnitt.
- `src/adapters/ui/graphics-lost-overlay.js` legt dieses Ticket an. Nur der Stall nutzt sie; der
  Ritt-Bildschirm behält seinen bisherigen Hinweis und wird dafür nicht geändert.

## Ziel
Das Kind öffnet über das Hauptmenü seinen Stall, sieht seine Pferde in den Boxen, geht nah an ein
Pferd heran, streichelt es und ändert dort Name und Aussehen.

## Scope
- In: Regeln 1, 4, 5, 6 (Rahmen der Nahansicht mit Schnittansicht, ohne Inhalt der Auswahlen), 7, 8
  (nur das Ziel des Einstiegs über das Hauptmenü), 9 (Grafikstufe, keine Messung, Bildraten-Anzeige,
  Stall und Reitplatz nie zugleich geladen, Reitplatz nach dem Verlassen), 10 (ohne laufenden Ablauf
  und ohne laufenden Einzug; dafür nur die Meldungen „Verlust" und „Wiederherstellung" an die
  festen Dateien), 15 (Bedürfnis-Symbole, neutral-freundliche Texte, Anzeige folgt dem
  gespeicherten Stand), 16, 18, 19 und 21 (je nur: Bewegung, Geräusch und Effekt der Reaktionen
  fest zuordnen; die Aktionen selbst kommen mit STA-018 bis STA-020), 17 (nur: der gemeinsame
  Pflege-Weg löst die zufriedene Reaktion aus, sofort, aufgeschoben oder einzeln), 20 (Streicheln
  per Button und mit der Hand, Reaktion), 23 (im Spiel nur Streicheln: Antippen, Bewegung durch
  das Spiel, sofort wirkende Tipps; dazu das Symbol am Zeiger schon vollständig für Futter,
  Werkzeuge, Mistgabel und Stroh, mit mehreren Strichen nacheinander), 26 (nur: Einzugs-Schritt
  über den Testhaken sofort abschließen), 28 (nur: „Zurück" in der noch leeren Wahl nach
  „Reiten"), 30 (Begrüßung), 32 (nur: Name und Aussehen sofort gespeichert), 34 (nur: Geräusch je
  Reaktion zuordnen und abspielen; Schnauben beim Streicheln; Beginn und Ende des
  Wasser-Geräuschs für das Abspritzen anbieten), 35, 36, 37 (nur: Platz für den ?-Button allein
  in Gasse und Nahansicht; in den Tipps keine Buttons des Stalls); Abschnitt
  „Plattform-Ausprägungen"; Grenzfälle „Nur ein Pferd im Stall" und „Kein 3D möglich".
- In, Module laut Architektur (`src/adapters/ui/screens/stable/`):
  - `register.js` (Bildschirm `stable`, Menü-Eintrag), `stable-screen.js`, `stable-hud.js`,
    `box-signs.js`, `stable-layout.js` (rein), `stable-icons.js`.
  - `reactions.js` (rein): Zuordnung jeder Reaktion zu Bewegung, Geräusch, Effekt und kurzem Text;
    vollständig für alle Reaktionen der Architektur einschließlich `needsBedding`. Fest zugeordnet
    sind: Streicheln (`enjoysPet`) zur Bewegung „stupsen" (`emote('nudge')`) mit Schnauben (Regeln
    20, 34); die zufriedene Reaktion zur Bewegung „zufrieden" (`emote('content')`: Ohren entspannt,
    Glanz) mit Schnauben und Wiehern (Regel 17). Dem Start des Abspritzens (`washStart`) ist kein
    Wasser-Geräusch zugeordnet; es folgt dem Wasserstrahl (siehe Pflege-Weg).
  - Ebenso fest zugeordnet in `reactions.js`, weil Akzeptanzkriterien von STA-018 bis STA-020
    davon abhängen und diese Tickets die Datei nicht ändern. Das Feld `sfx` einer Reaktion nennt
    dafür einen Klang oder mehrere, wie schon bei der zufriedenen Reaktion (Schnauben und
    Wiehern). Die Bewegungen liefert STA-011, die Klänge STA-006, die Effekte der Szene STA-012
    und STA-013. Alle übrigen Zuordnungen legt dieses Ticket selbst fest. Fest sind:
    - `eats`: Bewegung „Kauen" (`emote('chew')`) mit Klang `chew` (Regeln 18, 34).
    - `drinks`: Bewegung „Trinken" (`emote('drink')`) mit Klang `water` (Regeln 18, 34).
    - `full`: Bewegung „satt" (`emote('full')`), ohne Klang `chew` (Regeln 16, 18).
    - `dirtFalls`, `spotDone` und `toolDone`: Klänge `brush` und `dirtFall`, dazu Staub
      (`burst('dust')`) am Trefferpunkt (Regeln 19, 34).
    - `alreadyClean`: kein Staub und kein Klang `dirtFall`; an einer fertigen Stelle fällt kein
      Schmutz mehr ab (Regel 19).
    - `bedded`: Klang `straw`, dazu Stroh (`burst('straw')`) am Trefferpunkt (Regeln 21, 34).
    - `mucked`: Stroh (`burst('straw')`) am Trefferpunkt (Regel 21).
  - `care-runner.js`: der gemeinsame Pflege-Weg. Der Aufrufer übergibt Aktion, Box und, wo
    vorhanden, den Trefferpunkt (Bewegung und Staub an der Stelle). Der Pflege-Weg ruft `careFor`
    aus `src/application/stable-service.js`, zeigt die Reaktion nach `reactions.js` (Bewegung des
    Pferdes, Klang, Effekt der Szene, Text am Pferd), führt die Szene aus dem Bestand nach
    (`setRoster`) und meldet dem Bildschirm, dass Name, Bedürfnis-Symbole und Buttons neu zu
    zeichnen sind. Bei `cared` zeigt er die zufriedene Reaktion. Bei Trockenführen und Abspritzen
    schiebt er sie auf, bis der Aufrufer das Ende oder den Abbruch des Ablaufs meldet (Regel 17;
    STA-020 meldet es). Endet ein Ablauf durch einen Verlust der 3D-Darstellung, meldet STA-020
    den Abbruch erst nach der Wiederherstellung; so ist die zufriedene Reaktion zu sehen (Regeln
    10, 17). Die zufriedene Reaktion ist auch einzeln abrufbar, ohne Pflege-Aktion (nutzt STA-022
    nach einem Einzug), und meldet dann ihr Ende; es gibt nur diese eine Fassung.
  - Dauer einer Reaktion: `emote(kind)` des Stall-Pferds liefert die Dauer der
    Reaktions-Bewegung in Sekunden (STA-011; bei `content` nur die Bewegung, ohne das Ausklingen
    des Glanzes). Solange eine Reaktions-Bewegung läuft, hält der Pflege-Weg `settled` auf
    falsch. Die einzeln abgerufene zufriedene Reaktion meldet ihr Ende nach dieser Dauer;
    STA-022 nutzt das für den Schluss des Einzugs.
  - Neue Pferde: `newHorses` meldet der Pflege-Weg an die Registrier-Stelle, und zwar sofort mit
    dem Ergebnis von `careFor`, auch beim Start von Trockenführen und Abspritzen. Aufgeschoben
    wird nur die zufriedene Reaktion.
  - Wasser-Geräusch beim Abspritzen (Regel 34): Es beginnt und endet mit dem Wasserstrahl, nicht
    mit dem Start der Aktion. Der Pflege-Weg bietet dem Aufrufer dafür „Wasser an" und „Wasser
    aus" an und wiederholt dazwischen den Klang `water` aus STA-006 im dort festgelegten Abstand
    (benannte Konstante neben dem Klang, 0,4 s); einen eigenen Abstand legt dieses Ticket nicht
    fest. Die Reaktion auf den Start des Abspritzens spielt selbst kein Wasser. Wann der
    Wasserstrahl läuft, meldet STA-020 (Meldungen `start` und `end` aus `onJet` des Ablaufs von
    STA-013: höchstens ein `start`, zu jedem `start` genau ein `end`, auch beim Abbruch). Bricht
    der Ablauf ab, bevor der Strahl beginnt, kommt keine Meldung; dann bleibt das Wasser aus.
  - Registrier-Stelle für neue Pferde: Ein Modul meldet sich dort an und bekommt die Boxen
    gemeldet. Ohne Anmeldung bleibt die Meldung ohne Wirkung. Sie ist über die feste Schnittstelle
    von `move-in.js` erreichbar.
  - `selections.js`: Rahmen der Auswahlen. Er ersetzt die sieben Buttons, die Pfeile und den Platz
    des ?-Buttons durch den Platz für die Buttons der Auswahl und „Zurück", öffnet und schließt die
    Datei der Auswahl und reicht ihr den Effekt `cancelRun` weiter.
  - `drag-ghost.js`: das Symbol am Zeiger, vollständig für alle späteren Tickets. Es zeigt am
    Zeiger die Hand, jedes der fünf Futter, jedes der sechs Werkzeuge, die Mistgabel und das Stroh
    (Symbole aus `stable-icons.js`). Nach einem Tipp führt es die Bewegung an der Stelle selbst
    aus: eine einzelne Bewegung (Streicheln, Füttern und Tränken, Ausmisten, Einstreuen) oder eine
    vorgegebene Zahl Striche nacheinander (Putzen; je Strich `TUNING.stable.autoStrokeS`). Ein
    neuer Aufruf beginnt sofort an der neuen Stelle, ohne Warteschlange. Solange die Bewegung
    läuft, ist `settled` im Testhaken falsch. Im Spiel nutzt dieses Ticket das Symbol nur mit der
    Hand. STA-018 bis STA-020 rufen die Datei nur auf und ändern sie nicht.
  - `appearance-editor.js` mit dem bisherigen Umfang von „Mein Pferd" (Name, Fellfarbe, Abzeichen),
    je Pferd. Nach jeder Änderung wird der Bestand nachgeführt. Die Datei bekommt schon hier ihre
    feste Schnittstelle (siehe unten), damit STA-017 danach nur diese Datei ändert.
  - `stable-icons.js` enthält schon alle Symbole für die fünf Futter, die sechs Werkzeuge, Hand,
    Mistgabel, Stroh, Trockenführen, Abspritzen und Decke (alle `stable.item.*`), die
    Bedürfnis-Symbole und die Symbole der zwei Buttons der Wahl nach „Reiten" (freier Modus,
    Parcours; STA-021 nutzt sie). Spätere Tickets ändern die Datei nicht. Die Stall-Tipps
    (STA-023) nutzen nur diese Symbole. Das Symbol „neues Pferd" (Ankündigung, Zeichen am
    Menüeintrag) gehört nicht dazu; STA-022 legt es in `announce-toast.js` an, und `menu.js` und
    die Ergebnisanzeige nutzen es von dort. Braucht ein späteres Ticket doch ein weiteres
    Symbol, liegt es in der eigenen Datei dieses Tickets (Zusatz-Regel, siehe feste
    Schnittstellen).
  - Die sieben festen Dateien mit leerem Inhalt: `selections/feed.js`, `selections/groom.js`,
    `selections/box.js`, `selections/after-ride.js`, `ride-choice.js`, `move-in.js`,
    `stable-help.js`.
- In, feste Schnittstellen der sieben Dateien und von `appearance-editor.js`, wie in der
  Architektur („Feste Schnittstellen") festgelegt (dieses Ticket legt sie an; sie tragen, was
  STA-017 bis STA-023 brauchen, ohne dass diese Tickets andere Dateien dieses Tickets ändern):
  - Auswahl-Dateien: Der Rahmen öffnet und schließt sie. Sie bekommen den Platz für ihre Buttons,
    das Lesemodell des Pferdes, die Stall-Szene (Treffer, Abläufe und `horse(box)` für die
    Haltung des Pferdes, etwa den gehobenen Huf), die Navigation (Zustand lesen, Ereignisse
    senden, auch `runStart` und `runEnd`), den gemeinsamen Pflege-Weg, die Zeiger-Fläche
    (Tipp, Strich und Ziehen im Bild; Start eines Ziehens auf einem ihrer Buttons), das Symbol am
    Zeiger (Symbol zeigen; Bewegung an einer Stelle ausführen, auch mehrere Striche nacheinander)
    und die Meldungen des Bildschirms (Effekt `cancelRun`, Verlust und Wiederherstellung der
    3D-Darstellung, Bestand nachgeführt). Die Meldung „Wiederherstellung" erreicht eine
    Auswahl-Datei auch dann, wenn ihre Auswahl inzwischen geschlossen ist, weil ein Ablauf durch
    den Verlust endete (STA-020 meldet den Abbruch dann erst nach der Wiederherstellung an den
    Pflege-Weg). Bei einem Verlust während eines Ablaufs sendet nur die Auswahl-Datei, die ihn
    gestartet hat (`selections/after-ride.js`, STA-020), der Navigation `back`. Der Bildschirm
    reicht nur die Meldung „Verlust" weiter und sendet selbst kein `back`. Leerer Inhalt: keine
    Buttons, keine Wirkung.
  - `ride-choice.js`: Der Bildschirm öffnet und schließt sie mit der Ansicht `rideChoice`. Er reicht
    ihr den Effekt `select` weiter und den Effekt `leave` mit den Zielen freier Modus und
    Parcours-Auswahl. Sie bekommt die Box, den Platz für ihre Buttons, die Stall-Szene, die
    Navigation, den Stall-Dienst und die Dienste der App, den Weg zum Verlassen des Stalls (siehe
    unten) und die Meldungen „Verlust" und „Wiederherstellung der 3D-Darstellung". „Zurück" zeigt
    der Bildschirm; die Datei legt nur ihre zwei Buttons an. Leerer Inhalt: keine Buttons (nur
    „Zurück" des Bildschirms), beide Effekte ohne Wirkung.
  - `move-in.js`: Der Bildschirm fragt sie nach den anstehenden Einzügen für die Fakten der
    Navigation (leerer Inhalt: keine) und ruft sie in der Ansicht `moveIn` mit der Box auf; sie
    meldet das Ende des Schritts (leerer Inhalt: sofort, ohne Animation). Sie bekommt die
    Stall-Szene, die Navigation, das Lesemodell des Stalls, das Nachführen des Bestands, die
    zufriedene Reaktion des Pflege-Wegs, die Registrier-Stelle für neue Pferde, den Platz für den
    Text des Einzugs, die Dienste der App (Ebene für Einblendungen) und die Meldung
    „3D-Darstellung verloren". Geht während eines Einzugs die 3D-Darstellung verloren, meldet
    die Datei das Ende des Schritts (STA-022); der Bildschirm sendet der Navigation dann
    `moveInDone` wie nach jedem Ende.
  - `stable-help.js`: Der Bildschirm fragt sie nach dem Merker der Stall-Tipps für die Fakten der
    Navigation, gibt ihr den frei gehaltenen Platz des ?-Buttons (nicht vorhanden bei offener
    Auswahl und laufendem Ablauf), den Platz für die Ansicht der Tipps, die Navigation (Ereignisse
    senden: `helpOpen`, `helpDone`) und die Dienste der App (Einstellungen für den Merker,
    Eingabeart), ruft sie in der Ansicht `help` auf und reicht ihr den Effekt `markHelpSeen`
    weiter. Leerer Inhalt: kein ?-Button, der Merker gilt als gesetzt, `markHelpSeen` ohne
    Wirkung. Mit leerem Inhalt ist die Ansicht `help` nicht erreichbar, also bis STA-023 nicht.
    Den Platz des ?-Buttons gibt es nur im HUD von Gasse und Nahansicht (Architektur, Aufbau des
    HUD): In „Aussehen/Name", in der Wahl nach „Reiten", während eines Einzugs und in den Tipps
    gibt es ihn nicht.
  - `appearance-editor.js` (Fassung dieses Tickets): Sie bekommt die Box, das Lesemodell des
    Pferdes, den Stall-Dienst, die Navigation (Zustand lesen, auch `editorMode`; Ereignisse senden,
    auch `editorDone`), das Nachführen des Bestands und den Platz für ihre Bedienelemente.
    „Zurück" legt die Datei selbst in ihrem Platz an, mit Kennung; der Button sendet der
    Navigation `back`. Das HUD zeigt in der Ansicht `editor` keine eigenen Buttons, also auch
    kein eigenes „Zurück". So kann STA-017 in der Fassung „nach dem Einzug" statt „Zurück" den
    Button „Weiter" anlegen, ohne eine andere Datei zu ändern. STA-017 ändert danach nur diese
    Datei.
  - Jeder Platz für Buttons verlangt beim Anlegen eines Buttons eine Kennung. Nur so erscheint der
    Button im Testhaken (`buttons`). STA-017 bis STA-023 legen ihre Buttons deshalb nur über ihren
    Platz und mit Kennung an.
  - Zusatz-Regel der Architektur für alle festen Schnittstellen: Fehlt einem späteren Ticket an
    einer festen Schnittstelle etwas, erweitert es sie nur additiv (ein weiteres Feld oder ein
    weiterer Parameter, kein Umbau, kein geändertes Verhalten für andere), nennt das in seinem
    Bericht und trägt es in der Architektur nach. Ein weiteres Symbol liegt dann in der eigenen
    Datei des Tickets.
- In, Ablauf des Bildschirms (`stable-screen.js`):
  - Öffnen: Schleier, `engine.useScene('stable')`, Bestand setzen (`setRoster` aus `stableView`),
    `enterStable`, Darstellung. Der Bildschirm führt auch die Effekte aus, die schon der Einstieg
    liefert.
  - Schleier beim Öffnen und beim Verlassen: Er deckt sofort (kein Einblenden) und blendet erst
    aus, wenn das Ziel steht. So ist beim Verlassen über die Wahl nach „Reiten" nie zu sehen, wie
    das Pferd abgesattelt wird (STA-021 setzt den Sattel unmittelbar vor diesem Weg zurück).
  - Verlassen: ein Weg für jedes Ziel der Navigation (Hauptmenü, freier Modus, Parcours-Auswahl):
    Schleier, `engine.useScene('arena')`, `app.go(…)`. Den Effekt `leave` zum Hauptmenü führt der
    Bildschirm damit selbst aus. Die Ziele freier Modus und Parcours-Auswahl reicht er an
    `ride-choice.js` weiter; STA-021 setzt dort erst den Sattel des Pferdes zurück und den Merker
    für den Rückweg und ruft dann denselben Weg. Der Bildschirm selbst setzt keinen Sattel und
    nimmt keinen ab; die Stall-Szene behält einen gesetzten Sattel über den Szenenwechsel hinaus
    (STA-013). `destroy()` ohne `leave` fordert die Szene `arena` ebenfalls an. Schlägt ein
    Wechsel fehl, erscheint die Hinweis-Ebene.
  - Effekt `moveIn`: Dienst `moveIn` (gespeichert), dann `move-in.js`. Meldet die Datei das Ende,
    führt der Bildschirm den Bestand nach und meldet der Navigation `moveInDone`. Hat die Datei den
    Bestand schon selbst nachgeführt (STA-022, vor der zufriedenen Reaktion), ändert das zweite
    Nachführen nichts. Das gilt auch, wenn die Datei das Ende wegen eines Verlusts der
    3D-Darstellung meldet: Der Bildschirm sendet dann ebenso `moveInDone`.
  - Effekt `select`: an `ride-choice.js`. Effekt `cancelRun`: an die Datei der offenen Auswahl.
    Effekt `markHelpSeen`: an `stable-help.js` (leerer Inhalt: ohne Wirkung).
  - Bestand nachführen an einer Stelle: Szene (`setRoster`) und Anzeige (Schilder, Name,
    Bedürfnis-Symbole) aus dem Lesemodell. Der Pflege-Weg, „Aussehen/Name" und der Einzugs-Schritt
    nutzen dieselbe Stelle.
  - Fakten für die Navigation an einer Stelle: belegte Boxen und gewähltes Pferd aus `stableView`;
    anstehende Einzüge von `move-in.js`; Merker der Stall-Tipps von `stable-help.js` (leerer
    Inhalt: gilt als gesetzt).
  - Kamera: `setFocus` je Ansicht mit dem freien Rechteck aus `stable-layout.js`; Absturzwächter und
    Bildraten-Anzeige wie im Ritt-Bildschirm.
  - HUD je Ansicht (`stable-hud.js`; Architektur „Oberfläche", Aufbau): Gasse und Nahansicht wie
    in der Design-Tabelle. In den Ansichten `moveIn` und `help` zeigt das HUD keine Buttons: kein
    „Zurück", keine Pfeile, keine sieben Buttons, kein Platz für den ?-Button. Sichtbar ist dort
    nur, was `move-in.js` bzw. `stable-help.js` in ihren Platz legen. In `editor` zeigt das HUD
    ebenfalls keine eigenen Buttons („Zurück" bzw. „Weiter" legt `appearance-editor.js` selbst
    an). In `rideChoice` zeigt es nur „Zurück".
  - Verlust der 3D-Darstellung: Hinweis-Ebene; der Zustand der Navigation bleibt. Der Bildschirm
    reicht die Meldungen „Verlust" und „Wiederherstellung" an die festen Dateien weiter und
    sendet der Navigation dabei selbst kein `back`. Pferde, Sattel, Decke, Haltung, gehobenen
    Huf, Schatten-Flecken, Kamera und Schnittansicht stellt die Stall-Szene selbst wieder her
    (STA-013); der Bildschirm setzt den Bestand dafür nicht neu.
- In, weitere Dateien: `src/adapters/ui/graphics-lost-overlay.js` (auch beim Laden und beim
  Verlassen; Hinweis, die Grafik niedriger zu stellen; nur der Stall nutzt sie, der Ritt-Bildschirm
  behält seinen bisherigen Hinweis und wird nicht geändert), Menü-Eintrag `stable` an der Stelle
  des bisherigen Eintrags `horse`, Stall-Atmosphäre über den Bildschirm-Deskriptor (`music: false`,
  `ambience: 'stable'`).
- In, Testhaken in `src/adapters/platform/test-hooks.js` (nach STA-004 und STA-013; spätere Tickets
  ändern die Datei nicht, außer STA-025a mit genau dem Feld `assets` in `stable()`):
  - `__zhfTest.stable()` liefert `{ view, box, selection, held, run, settled, lost, level, horses,
    boxes, spots, anchors, buttons }` (ab STA-025a zusätzlich `assets`; dieses Ticket legt das
    Feld nicht an).
  - `settled` ist `false`, solange das Spiel eine Bewegung ausführt: vom Spiel ausgeführte Striche,
    Reaktion, Ablauf, Einzug, Kamerafahrt, Satteln. Das gilt auch für Bewegungen, die erst die
    Inhalte der festen Dateien auslösen: Abläufe, Einzug und Satteln laufen über die Stall-Szene,
    vom Spiel ausgeführte Striche über das Symbol am Zeiger, Reaktionen über den Pflege-Weg (für
    die Dauer der Reaktions-Bewegung, die `emote` nennt; bei der zufriedenen Reaktion ohne das
    Ausklingen des Glanzes). Nicht dazu zählen die Ruhe-Bewegungen der Pferde (auch Fressen und
    Kopf an Krippe oder Tränke), ein gehaltener Huf und das Trocknen des Fells. Kamerafahrt und
    Ablauf liest der Testhaken aus `debugState()` der Stall-Szene (`cameraMoving`, `runPlaying`).
    Während das Fell trocknet, meldet die Szene keinen laufenden Ablauf (STA-013); der Testhaken
    rechnet das Trocknen also nicht selbst heraus.
  - `horses[]` nennt je Pferd Box, Name, Größe, offene Bedürfnisse, `saddled`, `blanketVisible`,
    `wet` und den gehobenen Huf. `boxes[]` nennt je Box den Zustand der Box, Heu in der Krippe und
    den Wasserstand der Tränke. Sattel, Decke, Nässe, Huf und alle Angaben je Box kommen aus
    `debugState()` der Stall-Szene (STA-013). Die Smoke-Dateien von STA-018 (Krippe und Tränke),
    STA-019 (gehobener Huf), STA-020 (Zustand der Box) und STA-022 (Krippe und Tränke nach dem
    Einzug) prüfen über diese Felder; Bildschirmfotos kommen dort nur zusätzlich dazu.
  - `buttons` nennt alle sichtbaren Buttons mit Kennung, Rechteck und „ausgegraut", auch die der
    Auswahl-Dateien, der übrigen festen Dateien und von „Aussehen/Name". Dafür verlangt jeder Platz
    für Buttons beim Anlegen eine Kennung (feste Schnittstellen, siehe oben); der Testhaken liest
    alle Buttons des Stalls von dort, ohne die Dateien zu kennen.
  - `spots` nennt die Bildschirm-Koordinaten der Körperstellen (`spotPoints(box)` der Stall-Szene
    aus STA-014, über `project`), `anchors` die der Anker der Box (STA-013).
  - `__zhfTest.stableEnter(entry, facts)` startet die Navigation neu mit überschriebenen Fakten
    (siehe Kontext, Prüfweg für den Einzugs-Schritt).
- In, Texte und Styles: `i18n/stable.js` (von STA-001 angelegt; Deutsch und Englisch; Texte dieses
  Tickets) und `styles/stable.css` (neu). In beiden legt dieses Ticket je späterem Ticket (STA-017
  bis STA-023) einen eigenen Abschnitt an, getrennt durch Kommentarzeile und Leerzeilen.
- In: Box-Schilder als DOM an den Ankern der Szene, mit `pointer-events: none`: Ein Tipp auf ein
  Schild trifft die Box dahinter (Treffer aus STA-014).
- In: Zeiger an die Bühne binden (`input/pointer-surface.js` aus STA-014, `touch-action: none`):
  Tipp auf eine Box, Streicheln mit Tipp und Ziehen. Ziehen und Wischen im Bild scrollt und zoomt
  die Seite nicht.
- In: Tastatur des Stall-Bildschirms: Pfeil links und rechts, Enter, Esc. Esc wirkt auch, wenn das
  Namensfeld den Fokus hat; Pfeiltasten und Enter wirken dort nicht auf den Stall.
- In: „Mein Pferd" entfällt (`my-horse-screen.js`, seine Styles, Texte `menu.horse` und
  `myHorse.*`).
- In, Smoke: `tests/smoke/stable.spec.js` (Einstieg über das Hauptmenü, Gasse, Nahansicht,
  Streicheln mit Button, Tipp und Ziehen, „Aussehen/Name", Rückwege, Verlust der 3D-Darstellung,
  Szenenwechsel ohne Reste im Grafikspeicher, Atmosphäre an und Musik aus, 568 × 320 Pixel,
  Prüfzugang für den Einzugs-Schritt). Sie wartet auf `settled` statt auf feste Zeiten. Sie weist
  für STA-014 Ende zu Ende nach, dass Ziehen im Bild die Seite nicht scrollt und nicht zoomt (mit
  der Hand; ab dem Button: STA-018 bis STA-020). Jedes spätere Ticket legt eine eigene Datei
  `tests/smoke/stable-<thema>.spec.js` an. `tests/smoke/profile.spec.js` anpassen: Menü-Reihenfolge
  mit „Stall"; die Fälle zu „Mein Pferd" entfallen dort, ihr Inhalt wird in der Stall-Smoke geprüft
  (Kette der Datei: STA-001, STA-007, dieses Ticket, STA-022).
- In: SRT-Konzept anpassen: Nicht-Ziel „weitere Spielbereiche … mehrere eigene Pferde" (verweist auf
  das Stall-Konzept), Regel 4 (Verlust der 3D-Darstellung im Stall, Bildraten-Anzeige im Stall),
  Regel 43 (Aussehen je Pferd im Stall, Größe Pferd oder Pony; die Liste der Fellfarben hat STA-001
  schon angepasst), Regel 51 (keine Musik im Stall, Stall-Atmosphäre), Regel 53 (Menü-Eintrag
  „Stall" statt „Mein Pferd"), Regel 54 (Ausnahme: „Stall" ersetzt „Mein Pferd"). Die Regeln 4, 43,
  53 und 54 ändern mehrere Tickets nacheinander (Regel 4: STA-004, STA-012, dieses Ticket; Regel
  43: STA-001, dieses Ticket; Regel 53: dieses Ticket, STA-022; Regel 54: dieses Ticket, STA-021).
  Dieses Ticket ändert in jeder Regel nur die Sätze zu seinem Verhalten und lässt die übrigen Sätze
  stehen.
- Out: Größe wählen und die Fassung von „Aussehen/Name" nach einem Einzug mit „Weiter" (STA-017).
- Out: Inhalt der Auswahlen, Buttons für Futter und Werkzeuge, Ziehen ab Button, auch dessen
  Nachweis im Browser: Füttern und Tränken (STA-018), Putzen (STA-019), Box und Nach dem Ritt
  (STA-020). Zeitpunkt der zufriedenen Reaktion nach Trockenführen und Abspritzen und das
  Wasser-Geräusch mit dem Wasserstrahl Ende zu Ende (STA-020); der Pflege-Weg bietet dafür nur das
  Aufschieben sowie „Wasser an" und „Wasser aus". Der Klang selbst, seine Dauer und der Abstand
  der Wiederholung: STA-006.
- Out: „Reiten" (STA-021, füllt `ride-choice.js`): Pferd wählen (Effekt `select` ausführen),
  Satteln, Wahl mit Start, Merker für den Rückweg, „Zum Stall", „Zurück" aus der Parcours-Auswahl,
  Atmosphäre in der Wahl, Sattel nach einer Wiederherstellung der 3D-Darstellung, Sattel beim
  Verlassen des Stalls über die Wahl zurücksetzen. Das Verlassen zum freien Modus und zur
  Parcours-Auswahl nutzt den Weg dieses Tickets und wird dort Ende zu Ende geprüft.
- Out: Einzug im Spiel (STA-022, füllt `move-in.js`): Animation, zufriedene Reaktion nach dem
  Einzug auslösen, anstehende Einzüge an die Navigation geben, Ankündigung an der
  Registrier-Stelle, Zeichen am Menü-Eintrag.
- Out: Stall-Tipps und ?-Button (STA-023, füllt `stable-help.js`). Bis dahin gibt es im Stall
  keinen ?-Button. Das Layout hält seinen Platz in Gasse und Nahansicht frei; bei offener Auswahl
  und bei laufendem Ablauf gibt es ihn nicht.
- Out: Zeichen offener Bedürfnisse am Pferd, Zustand der Box, Krippe und Tränke in der Szene: Der
  Bestand setzt sie (STA-013; Darstellung STA-010 bis STA-012). Dieses Ticket übergibt nur den
  Bestand.
- Out: Kamera, Aus- und Einblenden der Vorderwand (STA-013). Treffer und Zeiger-Auswertung
  (STA-014). Bewegungen des Pferdes zu den Reaktionen (STA-011), Glanz des Fells (STA-010), die
  Klänge selbst (STA-006).
- Out: Wirkung der Pflege, auch dass Streicheln kein Bedürfnis erfüllt (STA-002). Speichern
  (STA-007).
- Out: Verlust der 3D-Darstellung während Trockenführen oder Abspritzen (STA-020) und während eines
  Einzugs (STA-022); die Navigation dazu liefert STA-003. Mechanik des Szenenwechsels, auch ein
  Verlust mitten im Wechsel (STA-004); dieses Ticket zeigt Schleier und Hinweis-Ebene.
- Out: Messung am Gerät mit mindestens 50 fps (STA-024).

## Design (SSoT)
Kein Design-Werkzeug. Maßgeblich sind die Tabelle unten und der Abschnitt „Oberfläche" der
Architektur. Größen nach Regel 36, Farbsprache der Buttons nach SRT-Regel 57. Alle Buttons haben ein
Symbol und eine kurze Beschriftung.

| Ansicht / Zustand | Sichtbar | Größe und Farbe |
| --- | --- | --- |
| Laden | Schleier mit kurzem Lade-Hinweis; er deckt sofort (kein Einblenden) und blendet erst aus, wenn der Stall aufgebaut ist und das Ziel des Einstiegs steht | keine Buttons |
| Verlassen | Schleier; er deckt sofort (kein Einblenden) und blendet erst aus, wenn der Reitplatz wieder aufgebaut ist und das Ziel steht (in diesem Ticket das Hauptmenü). Was beim Verlassen im Stall noch geschieht (ab STA-021: Absatteln), ist deshalb nie zu sehen | keine Buttons |
| Laden oder Verlassen schlägt fehl, oder die 3D-Darstellung geht dabei verloren | Hinweis-Ebene wie bei jedem Verlust (siehe unten) | wie unten |
| Gasse | 3D-Stall, Kamera vor einer Box, alle Vorderwände stehen; „Zurück"; zwei Pfeil-Buttons; Schild an jeder Box | „Zurück" hell mit Rahmen; „Zurück" und Pfeile mindestens 44 × 44; Platz für den ?-Button bleibt frei, den Button selbst gibt es erst mit STA-023 |
| Gasse, belegte Box | Pferd in der Box; Schild mit dem Namen des Pferdes | Schild fängt keinen Tipp ab: Ein Tipp darauf trifft die Box |
| Gasse, freie Box | Box ohne Pferd; Schild mit Symbol und kurzem Text der Bedingung | kein Fortschrittsbalken, keine Mahnung, kein Rot |
| Gasse, an Box 1 bzw. Box 8 | Pfeil in diese Richtung ausgegraut | bleibt an seinem Platz, ohne Wirkung |
| Nahansicht | Pferd groß in seiner Box, Vorderwand der Box mit Tür ausgeblendet (ganzes Pferd bis zu den Hufen, Krippe und Tränke frei); Name; Symbole der offenen Bedürfnisse; „Zurück"; zwei Pfeil-Buttons; sieben Buttons | sieben Buttons mindestens 64 × 64 mit sichtbarem Abstand, in einer Leiste oder in zwei Reihen bzw. Spalten; „Reiten" am größten und grün; die übrigen hell mit Rahmen; Pferd, Tränke und Boden der Box bleiben frei; Platz für den ?-Button (STA-023) bleibt frei |
| Nahansicht, kein weiteres Pferd in einer Richtung | Pfeil in diese Richtung ausgegraut | wie in der Gasse |
| Nahansicht, Auswahl offen | Name und Bedürfnis-Symbole bleiben; statt der sieben Buttons, der Pfeile und des Platzes für den ?-Button: Buttons der Auswahl und „Zurück" | Platz für bis zu sechs Buttons von mindestens 64 × 64; Inhalt kommt mit STA-018 bis STA-020; den ?-Button gibt es hier nicht |
| Hand gewählt | Hand-Symbol folgt dem Zeiger im Bild | Symbol fängt keinen Tipp ab |
| Futter, Werkzeug, Mistgabel oder Stroh gewählt (hier nur mit Test-Inhalt für eine Auswahl) | Symbol des Gewählten folgt dem Zeiger im Bild; nach einem Tipp führt es die Bewegung an der Stelle selbst aus, beim Putzen mehrere Striche nacheinander | Symbol fängt keinen Tipp ab; im Spiel zu sehen ab STA-018 bis STA-020 |
| Streicheln | Hand-Symbol streicht sichtbar über den Hals bzw. die angetippte Stelle; Pferd reagiert mit der Bewegung „stupsen" (stupst mit der Nase, Ohren entspannt) und Schnauben; kurzer freundlicher Text am Pferd | Text verdeckt keinen Button; Bewegung aus STA-011, Klang aus STA-006 |
| Zufriedene Reaktion (letztes offenes Bedürfnis erfüllt) | Pferd reagiert mit der Bewegung „zufrieden": Ohren entspannt, glänzendes Fell für einige Sekunden; dazu Schnauben und Wiehern; kurzer freundlicher Text | Bewegung aus STA-011, Glanz aus STA-010, Klang aus STA-006; im Spiel zu sehen ab STA-018 |
| Zufriedene Reaktion nach Trockenführen oder Abspritzen | dieselbe Reaktion, aber erst, wenn das Ende oder der Abbruch des Ablaufs gemeldet ist und das Pferd wieder in seiner Box steht | im Spiel zu sehen ab STA-020 |
| Zufriedene Reaktion ohne Pflege-Aktion (einzeln abgerufen) | dieselbe Reaktion, dieselbe Fassung; sie meldet ihr Ende, sobald ihre Bewegung vorbei ist | im Spiel zu sehen ab STA-022 (nach einem Einzug) |
| „Aussehen/Name" | das ganze Pferd bleibt in seiner Box sichtbar; Namensfeld; Liste der Wahl-Buttons für Fellfarbe und Kopfabzeichen; „Zurück". Der Stall selbst zeigt hier keine Buttons: keine Pfeile, keine sieben Buttons, kein Platz für den ?-Button | Wahl-Buttons mindestens 44 × 44; bei kleinen Fenstern scrollt nur die Liste, und es ist erkennbar, dass sie weitergeht (wie bisher in „Mein Pferd"); „Zurück" hell mit Rahmen, im Bedienfeld von „Aussehen/Name" selbst (nicht im HUD); Größe und „Weiter" kommen mit STA-017 |
| „Reiten" (Zwischenstand) | leere Ansicht der Wahl; der Stall zeigt dort nur „Zurück": keine Pfeile, keine sieben Buttons, kein Platz für den ?-Button | Inhalt (zwei Buttons) kommt mit STA-021 |
| Einzugs-Schritt | der Stall zeigt keine Buttons: kein „Zurück", keine Pfeile, keine sieben Buttons, kein Platz für den ?-Button; sichtbar ist nur, was der Inhalt des Einzugs in seinen Platz legt | Inhalt kommt mit STA-022; bis dahin ist der Schritt sofort abgeschlossen |
| Ansicht der Tipps | wie beim Einzugs-Schritt: keine Buttons des Stalls; sichtbar ist nur, was der Inhalt der Tipps in seinen Platz legt | erst mit STA-023 erreichbar |
| 3D-Darstellung verloren | Hinweis-Ebene über dem Stall mit Hinweis; bei manuell gewählter Stufe über „Niedrig" zusätzlich der Hinweis, die Grafik niedriger zu stellen; nach Zeitablauf „Bitte lade die Seite neu" mit Button | Button wie im Pausemenü beim Reiten |
| Bildraten-Anzeige eingeschaltet | Bildrate und Grafikstufe in einer Ecke | verdeckt keinen Button |

## Akzeptanzkriterien
Menü und Einstieg:
- [ ] Das Hauptmenü zeigt „Stall" an der Stelle, an der bisher „Mein Pferd" stand. „Mein Pferd" gibt
  es nicht mehr, weder als Menü-Eintrag noch als Bildschirm (Regel 1).
- [ ] „Stall" im Hauptmenü öffnet die Gasse; die Kamera steht vor der Box des gewählten Pferdes
  (Regeln 4, 8).
- [ ] Beim Öffnen zeigt das Spiel einen Schleier mit kurzem Lade-Hinweis, bis der Stall vollständig
  aufgebaut ist. Der Schleier deckt sofort, ohne Einblenden; ein halb aufgebauter Stall oder der
  Reitplatz ist nie zu sehen (Regel 9).
- [ ] Die Begrüßung im Hauptmenü zeigt den Namen des gewählten Pferdes; nach einer Namensänderung im
  Stall zeigt sie den neuen Namen (Regel 30).

Gasse:
- [ ] Der Stall erscheint als 3D-Szene mit Stallgasse und Boxen; in jeder belegten Box steht das
  Pferd sichtbar. Das Kind steuert keine Figur durch den Stall; es gibt nur die Ansichten Gasse und
  Nahansicht (Regel 4).
- [ ] An jeder belegten Box steht ein Schild mit dem Namen ihres Pferdes. Ein Pferd ohne eigenen
  Namen zeigt dort den Vorgabe-Namen der eingestellten Sprache. Nach einer Namensänderung zeigt das
  Schild den neuen Namen (Regel 4).
- [ ] Die zwei Pfeil-Buttons lassen die Kamera zur Nachbarbox in Pfeilrichtung gleiten, auch zu
  freien Boxen; am PC tun das auch die Pfeiltasten links und rechts (Regel 4).
- [ ] An Box 1 und an Box 8 ist der Pfeil in die Richtung, in der die Reihe endet, ausgegraut und
  ohne Wirkung; die Pfeiltaste in diese Richtung bewirkt dort nichts (Regel 4).
- [ ] Ein Tipp bzw. Klick auf eine belegte Box, auf ihr Namensschild oder auf das Pferd darin lässt
  die Kamera zu dieser Box gleiten und öffnet ihre Nahansicht. Ein Tipp genügt, auch wenn die Kamera
  vorher vor einer anderen Box stand (Regel 4).
- [ ] Am PC öffnet Enter die Nahansicht der Box, vor der die Kamera steht, wenn sie belegt ist
  (Regel 4).
- [ ] Ein Tipp bzw. Klick auf eine freie Box oder auf ihr Schild lässt die Kamera nur zu dieser Box
  gleiten; Enter vor einer freien Box bewirkt nichts (Regel 4).
- [ ] Jede freie Box erscheint ohne Pferd und zeigt ein Symbol und einen kurzen Text mit genau ihrer
  Bedingung aus Regel 25 (Parcours, Auszeichnungen oder Versorgt-Zähler mit der Zahl dieser Box).
  Sie zeigt keinen Fortschrittsbalken und keine Mahnung (Regel 5).

Nahansicht:
- [ ] Die Nahansicht zeigt das Pferd groß in seiner Box, seinen Namen und sieben Buttons: Füttern,
  Putzen, Streicheln, Box, Nach dem Ritt, Aussehen/Name, Reiten. Alle sieben sind immer vorhanden,
  mit und ohne offene Bedürfnisse (Regel 6).
- [ ] In der Nahansicht ist die Vorderwand der Box mit Tür ausgeblendet: Das ganze Pferd bis zu den
  Hufen, die Krippe und die Tränke sind frei zu sehen, auch bei offener Auswahl. Zurück in der Gasse
  steht die Vorderwand wieder (Regel 6).
- [ ] Für jedes offene Bedürfnis des Pferdes (Hunger, Durst, Sauberkeit, verschwitzt) zeigt die
  Nahansicht ein Symbol; ein Pferd ohne offene Bedürfnisse zeigt keines (Regeln 6, 15).
- [ ] Die Bedürfnis-Symbole sind neutral gestaltet (kein Rot, kein Blinken, kein Ausrufezeichen),
  und kein Text im Stall ist traurig, vorwurfsvoll oder drängend (Regel 15).
- [ ] „Füttern", „Putzen", „Box" und „Nach dem Ritt" öffnen je eine Auswahl. Eine offene Auswahl
  ersetzt die sieben Buttons und die Pfeile durch ihre eigenen Buttons und „Zurück"; es ist immer
  höchstens eine Auswahl offen (Regel 6).
- [ ] Die Pfeil-Buttons und am PC die Pfeiltasten wechseln in der Nahansicht zur Nahansicht des
  nächsten belegten Pferdes in dieser Richtung; freie Boxen werden übersprungen (Regel 6).
- [ ] Gibt es in einer Richtung kein weiteres Pferd, ist der Pfeil in diese Richtung ausgegraut und
  ohne Wirkung. Steht nur ein Pferd im Stall, sind beide Pfeile der Nahansicht ausgegraut (Regel 6,
  Grenzfall „Nur ein Pferd im Stall").
- [ ] Solange eine Auswahl offen ist, sind die Pfeil-Buttons nicht zu sehen, und die Pfeiltasten
  bewirken nichts (Regel 6).

Streicheln:
- [ ] Solange die Hand gewählt ist, folgt ein Hand-Symbol dem Zeiger im Bild (Regel 20).
- [ ] Ein Tipp auf „Streicheln" lässt das Spiel das Pferd sichtbar selbst am Hals streicheln: Das
  Hand-Symbol streicht über den Hals. Das Pferd reagiert sichtbar und hörbar (Schnauben, Ohren
  entspannt, stupst mit der Nase) (Regeln 20, 23).
- [ ] Solange die Hand gewählt ist, streichelt auch Ziehen über Hals und Schulter das Pferd, mit
  derselben Reaktion (Regel 20).
- [ ] Solange die Hand gewählt ist, genügt auch ein Tipp auf Hals oder Schulter: Das Spiel führt die
  Streichel-Bewegung dann an dieser Stelle sichtbar selbst aus, mit derselben Reaktion (Regeln 20,
  23).
- [ ] Ein neuer Tipp wirkt sofort, auch wenn das Spiel gerade noch streichelt: Die Bewegung beginnt
  an der neuen Stelle, und es wird nichts aufgestaut (Regel 23).
- [ ] Ziehen und Wischen mit dem Finger im Bild des Stalls scrollt die Seite nicht, zoomt sie nicht
  und markiert keinen Text, geprüft im Browser beim Streicheln (Regeln 20, 23).
- [ ] Die Hand ist gewählt, wenn die Nahansicht geöffnet wird, wenn eine Auswahl geöffnet wird (bis
  das Kind dort etwas wählt) und wenn eine Auswahl geschlossen wird (Regel 20).

Gemeinsamer Pflege-Weg:
- [ ] Für jede Reaktion der Pflege aus der Liste der Architektur ist festgelegt, welche Bewegung,
  welches Geräusch und welcher kurze Text dazu gehören; keine Reaktion ist ohne Zuordnung, und jeder
  dieser Texte liegt auf Deutsch und Englisch vor (Regeln 15, 34, SRT-Regel 6).
- [ ] Fest zugeordnet sind: dem Streicheln das Stupsen mit der Nase und das Schnauben; der
  zufriedenen Reaktion die zufriedene Haltung (Ohren entspannt, glänzendes Fell) mit Schnauben und
  Wiehern (Regeln 17, 20, 34).
- [ ] Fest zugeordnet sind außerdem beim Füttern und Tränken: dem Fressen das Kauen mit
  Kau-Geräusch; dem Trinken an der aufgefüllten Tränke die Trink-Bewegung mit Wasser-Geräusch; der
  Reaktion „satt" die Bewegung „satt" ohne Kau-Geräusch (Regeln 16, 18, 34).
- [ ] Fest zugeordnet sind außerdem beim Putzen: Fällt bei einem Strich Schmutz ab, sind das
  Bürsten und der abfallende Schmutz zu hören, und an der getroffenen Stelle ist Staub zu sehen.
  Bei einem Strich an einer schon fertigen Stelle gibt es keinen Staub und kein Geräusch von
  abfallendem Schmutz (Regeln 19, 34).
- [ ] Fest zugeordnet sind außerdem bei der Box: dem Einstreuen das Rascheln von Stroh und
  fliegende Strohhalme an der getroffenen Stelle; dem Ausmisten fliegende Strohhalme an der
  getroffenen Stelle (Regeln 21, 34).
- [ ] Nach jeder Pflege-Aktion zeigt der Stall ohne neues Öffnen den gespeicherten Stand: am Pferd,
  an Krippe und Tränke, an der Box und an den Bedürfnis-Symbolen der Nahansicht. Geprüft mit einer
  vorgegebenen Pflege-Aktion, die den Spielstand ändert (Regeln 15, 21).
- [ ] Meldet eine Pflege-Aktion, dass sie das letzte offene Bedürfnis erfüllt hat, reagiert das
  Pferd sichtbar und hörbar zufrieden: Ohren entspannt, Schnauben, für einige Sekunden glänzendes
  Fell, Wiehern. Geprüft mit einer vorgegebenen Antwort der Pflege (Regel 17).
- [ ] Erfüllt der Start eines Ablaufs (Trockenführen, Abspritzen) das letzte offene Bedürfnis,
  kommt die zufriedene Reaktion nicht beim Start, sondern erst, wenn das Ende oder der Abbruch des
  Ablaufs gemeldet ist und das Pferd wieder in seiner Box steht. Geprüft mit einer vorgegebenen
  Antwort der Pflege (Regel 17).
- [ ] Die zufriedene Reaktion lässt sich auch ohne Pflege-Aktion auslösen und sieht und klingt dann
  genauso wie nach einer Pflege-Aktion. Sie meldet ihr Ende, sobald ihre Bewegung vorbei ist.
  Geprüft mit einem Test-Aufruf (Regeln 17, 27).
- [ ] Mit eingeschalteten Testhaken gibt der Stall eine Reaktion des Pferdes so lange als laufende
  Bewegung an, wie die Bewegung der Reaktion dauert, danach nicht mehr. Bei der zufriedenen
  Reaktion zählt das Ausklingen des Glanzes nicht dazu. Geprüft mit einer vorgegebenen Dauer
  (Regeln 17, 20).
- [ ] Beim Abspritzen ist beim Start der Aktion noch kein Wasser zu hören. Das Wasser-Geräusch ist
  durchgehend zu hören, solange der Wasserstrahl als laufend gemeldet ist; spätestens eine Sekunde
  nach der Meldung seines Endes ist kein Wasser mehr zu hören. Geprüft mit vorgegebenen Meldungen
  (Regel 34).
- [ ] Wird beim Abspritzen kein Beginn des Wasserstrahls gemeldet (Abbruch, bevor Wasser fließt),
  ist kein Wasser-Geräusch zu hören. Geprüft mit vorgegebenen Meldungen (Regel 34).
- [ ] Erfüllt eine Pflege-Aktion eine Einzugs-Bedingung, wird das genau einmal zur Ankündigung
  weitergemeldet, mit den betroffenen Boxen. Der Stall bleibt dabei ohne Unterbrechung bedienbar,
  auch solange es noch keine Ankündigung gibt. Geprüft mit einer vorgegebenen Antwort der Pflege
  (Regel 26).
- [ ] Erfüllt der Start eines Ablaufs (Trockenführen, Abspritzen) eine Einzugs-Bedingung, wird das
  sofort mit dem Start weitergemeldet, nicht erst am Ende des Ablaufs; aufgeschoben wird nur die
  zufriedene Reaktion. Geprüft mit einer vorgegebenen Antwort der Pflege (Regeln 17, 26).

Aussehen/Name:
- [ ] „Aussehen/Name" zeigt für das Pferd der Nahansicht Name, Fellfarbe und Kopfabzeichen mit
  denselben Möglichkeiten wie bisher „Mein Pferd"; das Pferd bleibt dabei in seiner Box zu sehen
  (Regel 1).
- [ ] Jede Änderung ist sofort am Pferd in der Box sichtbar, sofort gespeichert und gilt nur für
  dieses Pferd (Regeln 1, 32).
- [ ] Für den Namen gelten die bisherigen Regeln: 1 bis 16 Zeichen, Leerzeichen am Anfang und Ende
  werden entfernt; eine leere oder zu lange Eingabe wird nicht übernommen, der letzte gültige Name
  bleibt (SRT-Regel 43).
- [ ] Die Wahl-Buttons für Fellfarbe und Kopfabzeichen sind mindestens 44 × 44 Pixel groß
  (Regel 36).
- [ ] Bei kleinen Fenstern, bis hinunter zu 568 × 320 Pixeln im Querformat, scrollt in
  „Aussehen/Name" nur die Liste der Wahl-Buttons. „Zurück", das Namensfeld und das ganze Pferd
  bleiben dabei sichtbar, und jeder Wahl-Button ist durch Scrollen der Liste erreichbar (Regel 36).

Rückwege:
- [ ] „Zurück" führt aus jeder Auswahl und aus „Aussehen/Name" in die Nahansicht, aus der Nahansicht
  in die Gasse vor dieser Box und aus der Gasse ins Hauptmenü (Regel 7).
- [ ] Am PC wirkt Esc in Gasse, Nahansicht, offener Auswahl und „Aussehen/Name" wie „Zurück", auch
  wenn das Namensfeld gerade den Fokus hat (Regel 7).
- [ ] Solange das Namensfeld den Fokus hat, wechseln die Pfeiltasten kein Pferd, und Enter öffnet
  nichts im Stall (Regeln 4, 6).
- [ ] Ein Tipp auf „Reiten" öffnet die Wahl nach „Reiten". Der Stall zeigt dort „Zurück"; „Zurück"
  und am PC Esc führen von dort in die Nahansicht desselben Pferdes (Regel 28).
- [ ] Welche Buttons der Stall selbst zeigt, folgt der Ansicht: während eines Einzugs und in den
  Tipps keine (kein „Zurück", keine Pfeile, keine der sieben Buttons, kein Platz für den
  ?-Button), in „Aussehen/Name" nur die im Bedienfeld von „Aussehen/Name", in der Wahl nach
  „Reiten" nur „Zurück". Geprüft je Ansicht mit vorgegebenem Zustand der Navigation
  (Regeln 6, 7, 26, 28, 37).
- [ ] „Zurück" sieht aus wie im übrigen Spiel: hell mit Rahmen und beschriftet (Regel 7,
  SRT-Regel 57).

Größen und Farben:
- [ ] Die sieben Buttons der Nahansicht sind mindestens 64 × 64 Pixel groß und haben sichtbaren
  Abstand zueinander; „Reiten" ist der größte. „Zurück" und die Pfeil-Buttons sind mindestens
  44 × 44 Pixel groß (Regel 36).
- [ ] Passen die sieben Buttons nicht in eine Leiste, stehen sie in zwei Reihen bzw. Spalten
  (Regel 36).
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat ist in Gasse, Nahansicht und offener Auswahl
  kein Button verdeckt, abgeschnitten oder nur durch Scrollen erreichbar (Regel 36).
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat verdecken in der Nahansicht weder Buttons noch
  Name oder Bedürfnis-Symbole eine Körperstelle aus Regel 19, das Maul, die Tränke oder den Boden
  der Box. Das gilt mit und ohne offene Auswahl und für Pferd und Pony, geprüft mit dem echten
  Layout und der Kamera aus STA-013 (Regel 36).
- [ ] Der Rahmen einer offenen Auswahl hat bei 568 × 320 Pixeln Platz für sechs Buttons von
  mindestens 64 × 64 Pixeln und „Zurück", ohne dass die beiden Kriterien davor verletzt werden
  (Regel 36).
- [ ] In Gasse und Nahansicht bleibt bis hinunter zu 568 × 320 Pixeln im Querformat ein Platz von
  mindestens 44 × 44 Pixeln für den ?-Button frei, den kein anderer Button belegt. Einen ?-Button
  zeigt der Stall noch nicht (Regel 36).
- [ ] „Reiten" ist grün (Button für das Weitermachen), kein Button des Stalls ist rot, und die
  Schrift auf allen Buttons hat einen Kontrast von mindestens 4,5 : 1. Jeder Button ist an Symbol
  und Beschriftung erkennbar, nicht nur an der Farbe (SRT-Regel 57).
- [ ] Alle Buttons, das Antippen der Boxen und das Streicheln sind mit der Maus allein und mit dem
  Finger allein bedienbar; die Tasten (Pfeiltasten, Enter, Esc) kommen am PC nur dazu, wie im
  Abschnitt „Plattform-Ausprägungen" beschrieben (Regeln 4, 7).

Klang:
- [ ] In Gasse, Nahansicht, offener Auswahl und „Aussehen/Name" läuft keine Musik; stattdessen ist
  die leise Stall-Atmosphäre zu hören (Regel 35).
- [ ] Die Stall-Atmosphäre folgt Lautstärke und Stummschaltung der Effekte; der Musik-Regler ändert
  sie nicht (Regel 35).
- [ ] Zurück im Hauptmenü läuft wieder die Menü-Melodie, und die Stall-Atmosphäre ist aus (Regel 35,
  SRT-Regel 51).

Leistung und Reitplatz:
- [ ] Der Stall erscheint auf der beim Reiten erreichten bzw. eingestellten Grafikstufe (Regel 9).
- [ ] Im Stall misst die Automatik nicht und stuft nicht um: Die Grafikstufe ist beim Verlassen des
  Stalls dieselbe wie beim Öffnen, egal wie lange das Kind dort war und wie hoch die Bildrate war
  (Regel 9).
- [ ] Ist die Bildraten-Anzeige eingeschaltet, zeigt sie Bildrate und Grafikstufe auch im Stall und
  verdeckt dabei keinen Button (Regel 9, SRT-Regel 4).
- [ ] Beim Verlassen des Stalls deckt ein Schleier das Bild sofort, ohne Einblenden. Er blendet
  erst aus, wenn der Reitplatz wieder vollständig aufgebaut ist und das Ziel steht; erst dann
  erscheint das Hauptmenü (Regel 9).
- [ ] Nach dem Verlassen des Stalls zeigen das Hauptmenü und das Reiten (Parcours und freier Modus)
  wieder den Reitplatz, vollständig und wie vor dem Stallbesuch. Der Stall oder ein halb aufgebauter
  Reitplatz ist dort nie zu sehen (Regel 9).
- [ ] Wird der Stall auf einem anderen Weg geschlossen als über „Zurück", ist danach ebenfalls
  wieder der Reitplatz geladen und zu sehen (Regel 9).
- [ ] Stall und Reitplatz sind nie zugleich geladen: Im Stall liegt nichts vom Reitplatz im
  Grafikspeicher, nach dem Verlassen nichts vom Stall, auch nach mehreren Wechseln hin und her
  (Regel 9).

Absturzschutz:
- [ ] Geht im Stall die 3D-Darstellung verloren, erscheint über dem Stall eine Hinweis-Ebene mit
  einem Hinweis. Kommt die Darstellung nicht rechtzeitig zurück, zeigt sie „Bitte lade die Seite
  neu" mit einem Button, der die Seite neu lädt, wie im Pausemenü beim Reiten (Regel 10).
- [ ] Geht die 3D-Darstellung verloren, während der Stall geladen wird, erscheint dieselbe
  Hinweis-Ebene statt des Lade-Schleiers. Kommt die Darstellung zurück, öffnet sich der Stall wie
  sonst (Regel 10).
- [ ] Schlägt der Aufbau des Stalls fehl oder kommt die Darstellung beim Laden nicht zurück, zeigt
  die Hinweis-Ebene „Bitte lade die Seite neu" mit Button. Das Kind bleibt nie hinter dem
  Lade-Schleier hängen (Regel 10).
- [ ] Geht die 3D-Darstellung verloren, während beim Verlassen der Reitplatz geladen wird, erscheint
  dieselbe Hinweis-Ebene statt des Schleiers. Kommt die Darstellung zurück, erscheint das Hauptmenü
  mit dem Reitplatz. Schlägt der Aufbau fehl oder kommt sie nicht zurück, zeigt die Hinweis-Ebene
  „Bitte lade die Seite neu" mit Button; das Kind bleibt nie hinter dem Schleier hängen (Regel 10).
- [ ] Nach der Wiederherstellung verschwindet die Hinweis-Ebene, und der Stall ist im selben Zustand
  weiter bedienbar: dieselbe Ansicht, dieselbe Box, dieselbe offene Auswahl (Regel 10).
- [ ] Geht die 3D-Darstellung verloren und kommt zurück, erfährt der Inhalt einer Auswahl von
  beidem. Von der Wiederherstellung erfährt er auch dann, wenn seine Auswahl inzwischen geschlossen
  ist, weil ein Ablauf durch den Verlust endete. Geprüft mit einem Test-Inhalt für eine Auswahl
  (Regeln 10, 17).
- [ ] Geht die 3D-Darstellung verloren, während ein Ablauf als laufend gemeldet ist, beendet der
  Stall ihn nicht von sich aus: Ansicht, Auswahl und Ablauf bleiben, bis der Inhalt der Auswahl
  das Ende verlangt. Geprüft mit einem Test-Inhalt für eine Auswahl (Regeln 10, 22).
- [ ] Die Folgen für die Grafikstufe sind dieselben wie beim Reiten: Bei „Automatisch" gilt danach
  „Niedrig" (gespeichert). Ein Verlust im Hintergrund oder kurz nach der Rückkehr zählt nicht
  (Regel 10, SRT-Regel 4).
- [ ] Bei manuell gewählter Stufe über „Niedrig" zeigt die Hinweis-Ebene zusätzlich den Hinweis, die
  Grafik niedriger zu stellen; die Stufe bleibt, wie sie ist (Regel 10, SRT-Regel 4).
- [ ] Der Absturzschutz gilt im Stall wie beim Reiten: Wird das Spiel bei offenem Stall unerwartet
  beendet, zählt das beim nächsten Start wie ein Verlust der 3D-Darstellung; normales Schließen und
  ein Ende im Hintergrund zählen nicht (Regel 10, SRT-Regel 4).

Prüfzugang für den Einzugs-Schritt:
- [ ] Mit eingeschalteten Testhaken lässt sich der Stall mit einem vorgegebenen anstehenden Einzug
  öffnen, wenn im vorbereiteten Spielstand die Bedingung dieser Box vermerkt und die Box noch frei
  ist. Der Einzugs-Schritt wird dann ohne Animation sofort abgeschlossen: Das Pferd steht mit den
  Vorgaben seiner Box in seiner Box, ist gespeichert, und „Aussehen/Name" für dieses Pferd erscheint
  (Regel 26).

Prüfzugang für Browser-Tests:
- [ ] Mit eingeschalteten Testhaken gibt der Stall an, ob das Spiel gerade eine Bewegung ausführt:
  während einer Kamerafahrt, einer Reaktion des Pferdes, eines vom Spiel ausgeführten Strichs,
  eines Ablaufs, eines Einzugs und des Sattelns ja, sonst nein. Ruhe-Bewegungen der Pferde, ein
  gehaltener Huf und trocknendes Fell zählen nicht als Bewegung. Die Browser-Tests warten darauf
  statt auf feste Zeiten. Für Ablauf, Einzug und Satteln wird das hier mit vorgegebenen Angaben der
  Stall-Szene geprüft (Regeln 4, 23).
- [ ] Mit eingeschalteten Testhaken nennt der Stall je Pferd Box, Name, Größe und offene
  Bedürfnisse und gibt an, ob das Pferd gesattelt ist, ob seine Decke zu sehen ist, ob sein Fell
  nass ist und welchen Huf es gehoben hat. Die Angaben stimmen mit Bild und Spielstand überein;
  Sattel, Decke unter dem Sattel, nasses Fell und gehobener Huf werden hier mit vorgegebenen
  Angaben der Stall-Szene geprüft (Regeln 15, 19, 22, 28).
- [ ] Mit eingeschalteten Testhaken nennt der Stall je Box, in welchem Zustand sie ist, ob Heu in
  der Krippe liegt und wie voll die Tränke ist. Die Angaben stimmen mit dem Bild überein
  (Regeln 15, 21).
- [ ] Mit eingeschalteten Testhaken nennt der Stall alle sichtbaren Buttons mit Kennung, Lage und
  Größe auf dem Bildschirm und der Angabe „ausgegraut", auch die Buttons einer offenen Auswahl
  (geprüft mit einem Test-Inhalt für eine Auswahl), sowie die Lage jeder Körperstelle, des Mauls,
  der Tränke und des Bodens der Box auf dem Bildschirm (Regel 36).
- [ ] Das Symbol am Zeiger lässt sich für jedes der fünf Futter, jedes der sechs Werkzeuge, die
  Mistgabel und das Stroh zeigen und folgt dann dem Zeiger im Bild wie das Hand-Symbol. Geprüft mit
  einem Test-Inhalt für eine Auswahl (Regeln 20, 23).
- [ ] Nach einem Tipp führt das Symbol am Zeiger eine vorgegebene Zahl Striche an der angetippten
  Stelle sichtbar selbst aus, einen nach dem anderen. Bis der letzte Strich ausgeführt ist, gibt
  der Stall an, dass das Spiel eine Bewegung ausführt. Geprüft mit einem Test-Inhalt für eine
  Auswahl (Regel 23).
- [ ] Kommt ein neuer Tipp, während das Symbol am Zeiger noch Striche ausführt, springt die Bewegung
  sofort zur neuen Stelle und beginnt dort; nichts wird aufgestaut. Geprüft mit einem Test-Inhalt
  für eine Auswahl (Regel 23).

Sprache und Grenzfälle:
- [ ] Alle Texte des Stalls gibt es auf Deutsch und Englisch; sie erscheinen in der eingestellten
  Sprache. Ein Pferd ohne eigenen Namen zeigt den Vorgabe-Namen der eingestellten Sprache
  (SRT-Regeln 6, 43).
- [ ] Kann das Gerät oder der Browser kein 3D darstellen, erscheint wie bisher beim App-Start der
  Hinweis statt der ganzen App; der Stall ist dann nicht erreichbar, wie im Grenzfall „Kein 3D
  möglich" beschrieben (SRT-Regel 7).
- [ ] Aus STA-025b übernommen: An allen 8 Boxen liegt die Mitte des DOM-Namens-Schilds in der
  Gassen-Ansicht innerhalb des Bildes des Namensschild-Bretts (`closeShot`/Anker aus
  `src/adapters/view3d/stable/decor-plan.js`), auch nach einer Namensänderung und einem Sprachwechsel;
  an einer freien Box bleibt das Brett leer (Regeln 4, 5).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 1, 4, 5, 6, 7, 8, 9, 10, 15, 16, 17, 18, 19, 20,
  21, 22, 23, 26, 27, 28, 30, 32, 34, 35, 36, 37; Abschnitte „Grenzfälle",
  „Plattform-Ausprägungen", „Auswirkungen auf den Springreiten-Trainer"
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Leitideen", „Anwendungs-Dienste" (Stall-Dienst; Navigation mit den ergänzenden
  Festlegungen zu Verlust während eines Ablaufs und eines Einzugs), „3D" (Engine: Szenen-Slots;
  Stall-Szene: Schnittansicht, Bestand, Festlegungen zur Schnittstelle), „Oberfläche" (Ablauf
  beim Öffnen und Verlassen mit Schleier, gemeinsamer Pflege-Weg, feste Dateien, feste
  Schnittstellen mit Zusatz-Regel, Aufbau des HUD je Ansicht, Zuordnung der Reaktionen,
  Testhaken und seine Felder), „Klang", „i18n", „Tests", „Umsetzungswellen und Datei-Ownership"
- Springreiten-Trainer-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Nicht-Ziel „weitere Spielbereiche", Regeln 4, 43, 51, 53, 54 (werden angepasst), Regeln 6, 7, 57
  (gelten weiter)
- Vorgänger: STA-003 (Navigation), STA-004 (Szenen-Wechsel), STA-006 (Klang), STA-007 (Spielstand,
  Stall-Dienst), STA-011 (Pflege-Bewegung: Reaktionen des Pferdes), STA-013 (Stall-Pferde, Kamera,
  Abläufe, Bestand), STA-014 (Zeigen und Wischen)
- Nachfolger: STA-017 („Aussehen/Name"), STA-018 (Füttern und Tränken), STA-019 (Putzen), STA-020
  (Box und Nach dem Ritt), STA-021 (Reiten), STA-022 (neue Pferde), STA-023 (Stall-Tipps, füllt
  `stable-help.js`), STA-024 (Abschluss)
- Verwandt: STA-002 (Wirkung der Pflege, Liste der Reaktionen), STA-010 (Glanz, Zeichen am Pferd),
  STA-012 (Stall-Szene),
  [SRT-005](../../springreiten-trainer/tasks/SRT-005-web-pferd-auszeichnungen.md) („Mein Pferd"),
  [SRT-010](../../springreiten-trainer/tasks/SRT-010-web-button-farben.md) (Button-Farben),
  [SRT-013](../../springreiten-trainer/tasks/SRT-013-web-mittel-absturz.md) (Absturz-Erkennung)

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

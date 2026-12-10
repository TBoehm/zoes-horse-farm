---
id: STA-016a
title: 'Stall-Bildschirm – „Stall" ersetzt „Mein Pferd": Gasse, Nahansicht, Streicheln per Button'
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-003, STA-004, STA-006, STA-007, STA-013a, STA-014a]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 3 laut Architektur (Release 2: Stall
ansehen, Pferd wählen und reiten). Ab hier ist der Stall für das Kind sichtbar. Ausgeliefert wird er
mit Release 2 in reduziertem Umfang (Architektur „Release 2 – reduziertes Verhalten"); die Pflege
folgt mit Release 3.

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen; Review-Runde 1 der
Umplanung am selben Tag): STA-016 ist in zwei Tickets geteilt. Dieses Ticket (STA-016a) liefert den
Stall-Bildschirm für Release 2: Menü-Eintrag, Gasse, Nahansicht, Streicheln per Button,
„Aussehen/Name", Rückwege, Klang, Szenenwechsel, Absturzschutz, den gemeinsamen Pflege-Weg in seiner
ersten Fassung (Streicheln), feste Dateien und Testhaken. Es hängt nicht mehr von STA-011 und von
den Treffern am Pferd ab. Was nur Release 3 dient, liefert STA-016b danach, noch vor STA-018 bis
STA-020: Streicheln mit der Hand im Bild (Hand folgt dem Zeiger, Tipp und Ziehen an Hals und
Schulter), den Rahmen der Auswahlen (`selections.js`), den übrigen Pflege-Weg (zufriedene Reaktion,
Aufschieben bei Abläufen, einzelner Abruf, Wasser an und aus, Registrier-Stelle für neue Pferde),
die Zuordnung der übrigen Reaktionen, das Symbol am Zeiger für Futter, Werkzeuge, Mistgabel und
Stroh mit mehreren Strichen, den Test-Inhalt für eine Auswahl (`stableTestSelection`), das Feld
`spots` im Testhaken und die Prüfung der 14 Körperstellen bei 568 × 320 Pixeln. Neu gegenüber
STA-016: Die Auswahl-Dateien melden
über das additive Feld `available`, ob ihr Inhalt verfügbar ist, und die Buttons ohne Inhalt sind
ausgegraut; das Streicheln per Button streicht an der Streichel-Stelle `anchors(box).pet` aus
STA-013a; die reine Hilfsfunktion `stable-pointer.js` ordnet Zeiger und Treffer der Aktion des
Bildschirms zu.

Ist:
- Hauptmenü: „Parcours", „Freier Modus", „Mein Pferd", „Auszeichnungen", „Bedienungs-Tipps",
  „Einstellungen".
- „Mein Pferd" zeigt das Startpferd (Box 1) als 3D-Vorschau auf dem Reitplatz, mit Menü-Melodie.
  Name, Fellfarbe (seit STA-001 sieben) und Abzeichen werden dort geändert. Bei kleinen Fenstern
  scrollt dort nur die Liste; „Zurück" bleibt sichtbar.
- Die Bausteine aus Zwischen-Release 1 (Wellen 0 bis 2) und aus STA-013a und STA-014a sind fertig,
  aber nirgends zu sehen: Navigation (STA-003), Szenen-Wechsel (STA-004), Klang (STA-006),
  Spielstand mit mehreren Pferden und Stall-Dienst (STA-007), Stall-Szene mit Pferden, Kamera,
  Schnittansicht und Satteln (STA-012, STA-013a), Box-Treffer und Zeiger-Fläche mit Tipp (STA-014a).
- Die Bewegungen des Pferdes zu den Reaktionen (STA-011) gibt es noch nicht: `emote` des
  Stall-Pferds liefert die Dauer 0 und zeigt nichts. Die Treffer am Pferd (STA-014b) gibt es noch
  nicht.
- Der Bestand steuert die Stall-Szene (STA-013a): Pferde, Zeichen offener Bedürfnisse am Pferd,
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
| Pflege | gibt es nicht | Streicheln per Button über den gemeinsamen Pflege-Weg (erste Fassung; vollständig mit STA-016b) |

Szenen-Wechsel (Architektur „Oberfläche"): Nur der Stall-Bildschirm wechselt die Szene. Beim Öffnen:
Schleier, Stall laden, Einstieg der Navigation, Darstellung. Beim Verlassen (Effekt `leave` der
Navigation, jedes Ziel): Schleier, Reitplatz laden, Ziel öffnen. Wird der Bildschirm ohne diesen
Effekt abgebaut, fordert sein Abbau den Reitplatz ebenfalls an. Hauptmenü, `ride-screen.js` und alle
anderen Bildschirme bleiben dafür unverändert und fordern keine Szene an.

Gemeinsamer Pflege-Weg (`care-runner.js`): Er ist der eine Weg für jede Pflege-Aktion. Dieses
Ticket legt ihn mit Streicheln als erster Aktion an: Er ruft die Pflege auf (`careFor`), zeigt die
Reaktion (Bewegung, Geräusch, kurzer Text), führt Szene und Anzeige aus dem Bestand nach und hält
`settled` für die Dauer der Reaktions-Bewegung auf falsch. STA-016b ergänzt danach die zufriedene
Reaktion bei „versorgt" (auch aufgeschoben und einzeln abrufbar), die Registrier-Stelle für neu
erfüllte Einzugs-Bedingungen und „Wasser an" und „Wasser aus". STA-018 bis STA-020 rufen ihn nur
auf; STA-022b hängt die Ankündigung an die Registrier-Stelle und ruft die zufriedene Reaktion nach
einem Einzug einzeln ab.

Feste Dateien für spätere Tickets: Dieses Ticket legt sieben Dateien mit fester Schnittstelle und
leerem Inhalt an und registriert sie: `selections/feed.js` (füllt STA-018), `selections/groom.js`
(STA-019), `selections/box.js` und `selections/after-ride.js` (STA-020), `ride-choice.js` (STA-021),
`move-in.js` (STA-022a, danach STA-022b), `stable-help.js` (STA-023). Jedes dieser Tickets füllt nur
seine Datei, ergänzt nur seinen Abschnitt in `i18n/stable.js` und `styles/stable.css` und legt eine
eigene Smoke-Datei an. So teilen die parallelen Tickets der Wellen 3 und 5 keine Datei. Die Schnittstellen
stehen in der Architektur („Feste Schnittstellen"); der Scope unten wiederholt sie. Jede
Auswahl-Datei meldet über das Feld `available`, ob ihr Inhalt verfügbar ist (leerer Inhalt: nicht
verfügbar). Fehlt einem späteren Ticket an einer festen Schnittstelle etwas, gilt die Zusatz-Regel
dort: Es erweitert sie nur additiv, nennt das in seinem Bericht und trägt es in der Architektur
nach.

Stand in Release 2 (wird so ausgeliefert; Architektur „Release 2 – reduziertes Verhalten"). Was
nur in Release 2 gilt (vier Buttons ausgegraut, Einzugs-Schritt sofort abgeschlossen, kein
?-Button), prüft die eigene Smoke-Datei `tests/smoke/stable-release2.spec.js`, je Zustand ein
eigener `test`-Block; das Ticket, das einen Zustand aufhebt, entfernt seinen Block (siehe
Datei-Ownership). `tests/smoke/stable.spec.js` prüft nur Verhalten, das auch im Endstand gilt
(Review-Runde 2 der Umplanung, 2026-12-06):
- „Aussehen/Name" funktioniert ganz. „Streicheln" funktioniert per Button: Das Hand-Symbol streicht
  an der Streichel-Stelle (`anchors(box).pet`, STA-013a) über Hals und Schulter, das Pferd schnaubt,
  und ein kurzer freundlicher Text erscheint. Die Bewegung „stupsen" wird aufgerufen, ist aber erst
  mit STA-011 zu sehen. Streicheln mit der Hand im Bild kommt mit STA-016b.
- „Füttern", „Putzen", „Box" und „Nach dem Ritt" sind ausgegraut: Ihr Inhalt ist leer und meldet
  `available: false`; ein Tipp darauf bewirkt nichts. Den Rahmen, der eine Auswahl öffnet, liefert
  STA-016b (geprüft mit einem Test-Inhalt für eine Auswahl), ihren Inhalt STA-018 bis STA-020.
- „Reiten" öffnet die Ansicht der Wahl (`rideChoice`) als leere Ansicht mit „Zurück". Das Pferd wird
  dabei noch nicht zum gewählten Pferd: Den Effekt `select` der Navigation reicht der Bildschirm an
  `ride-choice.js` weiter, und der leere Inhalt tut nichts. Es wird nicht gesattelt, und kein Ritt
  startet. Bis STA-021 ist im Spiel deshalb nur das Verlassen zum Hauptmenü erreichbar; STA-021
  gehört zu Release 2.
- Der Bildschirm nimmt alle drei Einstiege der Navigation an (`menu`, `toStable`, `courseBack`). Im
  Spiel gibt es bis STA-021 nur den Einstieg über das Hauptmenü.
- Der Einstieg führt direkt zum Ziel: Die Fakten für die Navigation nennen keine anstehenden Einzüge
  (leerer Inhalt von `move-in.js`) und keine offenen Tipps (leerer Inhalt von `stable-help.js`: Der
  Merker gilt als gesetzt). Die Schritte „Einzüge" und „Tipps" der Reihenfolge nach Regel 8 hängen
  STA-022a und STA-023 ein.
- Im Stall gibt es noch keinen ?-Button: Er gehört zum Inhalt von `stable-help.js` (STA-023). Das
  HUD hält nur seinen Platz frei.
- Die zufriedene Reaktion und die Meldung neuer Pferde gibt es in Release 2 nicht: Streicheln
  erfüllt kein Bedürfnis (STA-002), und beides liefert STA-016b. Im Spiel zu sehen ist die
  zufriedene Reaktion ab STA-018.
- Das Symbol am Zeiger zeigt nur die Hand beim Streicheln per Button, an der Streichel-Stelle. Dem
  Zeiger folgen, Futter, Werkzeuge, Mistgabel und Stroh und mehrere Striche nacheinander ergänzt
  STA-016b.

Prüfweg für den Einzugs-Schritt: Im Spiel ist er bis STA-022a nicht erreichbar. Der Testhaken
`__zhfTest.stableEnter(entry, facts)` startet die Navigation neu mit überschriebenen Fakten. Der
Prüfweg nutzt einen vorbereiteten Spielstand: Die Bedingung einer Box ist dort vermerkt, und diese
Box ist noch frei. `facts.pending` nennt nur solche Boxen. Der Bildschirm führt dann den Effekt
`moveIn` aus (das Pferd wird mit den Vorgaben seiner Box angelegt und gespeichert), `move-in.js`
meldet mit leerem Inhalt sofort das Ende des Schritts, der Bildschirm führt den Bestand nach, und
„Aussehen/Name" für dieses Pferd erscheint. STA-017 prüft damit die Fassung „nach dem Einzug". Bis
STA-017 zeigt „Aussehen/Name" nur eine Fassung; nach dem Einzugs-Schritt setzen dort „Zurück" und
Esc die Reihenfolge der Navigation fort (`editorDone`). Die Fassung „nach dem Einzug" liefert
STA-017, den Einstieg im Spiel STA-022a und die Animation STA-022b.

Datei-Ownership laut Architektur:
- `stable-screen.js` ändern nacheinander dieses Ticket und STA-016b (Treffer der Hand, Hand am
  Zeiger, Rahmen der Auswahlen, Weitergabe der Meldungen an die Auswahl-Dateien). Ebenso
  `care-runner.js`, `reactions.js`, `drag-ghost.js` und `stable-pointer.js`: dieses Ticket, danach
  STA-016b (je nur die Teile, die STA-016b laut seinem Scope ergänzt). `selections.js` legt
  STA-016b an. `stable-icons.js`, `stable-layout.js` und `tests/smoke/stable.spec.js` gehören
  diesem Ticket. Kein späteres Ticket ändert diese Dateien, auch STA-023 nicht: STA-017 bis STA-023
  füllen nur ihre feste Datei. `stable.spec.js` prüft deshalb nur Verhalten, das auch nach
  STA-018 bis STA-023 gilt.
- `tests/smoke/stable-release2.spec.js` legt dieses Ticket an, mit je einem eigenen `test`-Block für
  „Füttern ausgegraut", „Putzen ausgegraut", „Box ausgegraut", „Nach dem Ritt ausgegraut",
  „Einzugs-Schritt ohne Animation sofort abgeschlossen" und „kein ?-Button". Danach entfernt jedes
  aufhebende Ticket genau seinen Block: STA-018 („Füttern"), STA-019 („Putzen"), STA-020 („Box",
  „Nach dem Ritt"), STA-022b (Einzugs-Schritt), STA-023 (?-Button; danach ist die Datei leer, und
  STA-023 löscht sie; Hinweis 2026-12-09: erledigt, gelöscht mit Commit 838298a). STA-018 bis STA-020 dürfen das parallel tun, weil jedes nur seinen Block
  ändert.
- `appearance-editor.js` legt dieses Ticket an (eine Fassung); danach ändert es nur STA-017.
- `ride-screen.js` ändert dieses Ticket nicht (Kette: STA-007, STA-008, STA-015, STA-021, STA-022b).
- `src/adapters/platform/test-hooks.js` ändern nacheinander STA-004 (`gpuMemory()`, Zugang zum
  Szenenwechsel), STA-025a (`stable()` mit genau dem Feld `assets`, gelesen aus
  `debugState().assets` der Stall-Szene), STA-013a (Einstieg `harness=stable`), dieses Ticket
  (`stable()` mit allen Feldern außer `spots`, `stableEnter()`, `stableUnavailable()`) und STA-016b
  (das Feld `spots` und `stableTestSelection()`). Die übrigen Felder des Testhakens tragen deshalb schon hier, was die
  Smoke-Dateien von STA-017 bis STA-024 brauchen.
- `tests/smoke/profile.spec.js` ändern nacheinander STA-001, STA-007, dieses Ticket, STA-022a und
  STA-022b.
- `i18n/stable.js` hat STA-001 angelegt; `styles/stable.css` legt dieses Ticket an. In beiden legt
  dieses Ticket je späterem Ticket (STA-016b, STA-017 bis STA-023) einen eigenen Abschnitt an; jedes
  Ticket ergänzt nur seinen Abschnitt.
- `src/main.js` ändern in Welle 3 nacheinander dieses Ticket (Registrierung des Stall-Bildschirms
  über `register.js`, „Mein Pferd" entfällt) und STA-021; nie parallel.
- `src/adapters/ui/graphics-lost-overlay.js` legt dieses Ticket an. Nur der Stall nutzt sie; der
  Ritt-Bildschirm behält seinen bisherigen Hinweis und wird dafür nicht geändert.

## Ziel
Das Kind öffnet über das Hauptmenü seinen Stall, sieht seine Pferde in den Boxen, geht nah an ein
Pferd heran, streichelt es per Button und ändert dort Name und Aussehen.

## Scope
- In: Regeln 1, 4, 5, 6 (Nahansicht mit Schnittansicht und sieben Buttons, die vier ohne Inhalt
  ausgegraut; den Rahmen einer offenen Auswahl liefert STA-016b), 7 (ohne Rückweg aus einer
  Auswahl), 8 (nur das Ziel des Einstiegs über das Hauptmenü), 9 (Grafikstufe, keine Messung,
  Bildraten-Anzeige, Stall und Reitplatz nie zugleich geladen, Reitplatz nach dem Verlassen), 10
  (ohne offene Auswahl, ohne laufenden Ablauf und ohne laufenden Einzug; dafür nur die Meldungen
  „Verlust" und „Wiederherstellung" an `ride-choice.js` und `move-in.js`), 15 (Bedürfnis-Symbole,
  neutral-freundliche Texte, Anzeige folgt dem gespeicherten Stand), 20 (nur Streicheln per Button
  an der Streichel-Stelle mit Schnauben und Text; die Bewegung „stupsen" ist erst mit STA-011 zu
  sehen, Streicheln mit der Hand kommt mit STA-016b), 23 (im Spiel nur Streicheln per Button:
  Bewegung durch das Spiel, sofort wirkende Tipps; Ziehen über die Bühne ohne Scrollen und Zoomen),
  26 (nur: Einzugs-Schritt über den Testhaken sofort abschließen), 28 (nur: „Zurück" in der noch
  leeren Wahl nach „Reiten"), 30 (Begrüßung), 32 (nur: Name und Aussehen sofort gespeichert), 34
  (nur: Schnauben beim Streicheln), 35, 36 (ohne die 14 Körperstellen und ohne Prüfung im Browser
  mit offener Auswahl; beides prüft STA-016b), 37 (nur: Platz für den ?-Button allein in Gasse und
  Nahansicht; in den Tipps keine Buttons des Stalls); Abschnitt „Plattform-Ausprägungen";
  Grenzfälle „Nur ein Pferd im Stall" und „Kein 3D möglich".
- In, Module laut Architektur (`src/adapters/ui/screens/stable/`):
  - `register.js` (Bildschirm `stable`, Menü-Eintrag), `stable-screen.js`, `stable-hud.js`,
    `box-signs.js`, `stable-layout.js` (rein), `stable-icons.js`.
  - `stable-pointer.js` (rein): ordnet einem Zeiger-Ereignis mit seinem Treffer die Aktion des
    Bildschirms zu (in der Gasse: Box öffnen, Kamera zur freien Box oder nichts; in der Nahansicht
    bis STA-016b: nichts). Unit-Test ohne Browser.
  - `reactions.js` (rein): Zuordnung einer Reaktion zu Bewegung, Geräusch, Effekt und kurzem Text.
    Dieses Ticket legt die Datei mit der Reaktion auf Streicheln an: `enjoysPet` zur Bewegung
    „stupsen" (`emote('nudge')`) mit Schnauben und kurzem Text (Regeln 20, 34). Alle übrigen
    Reaktionen der Architektur (zufriedene Reaktion, Füttern, Putzen, Box, Abläufe) ergänzt
    STA-016b.
  - `care-runner.js`: der gemeinsame Pflege-Weg in seiner ersten Fassung. Der Aufrufer übergibt
    Aktion, Box und, wo vorhanden, den Trefferpunkt. Der Pflege-Weg ruft `careFor` aus
    `src/application/stable-service.js`, zeigt die Reaktion nach `reactions.js` (Bewegung des
    Pferdes, Klang, Text am Pferd), führt die Szene aus dem Bestand nach (`setRoster`) und meldet
    dem Bildschirm, dass Name, Bedürfnis-Symbole und Buttons neu zu zeichnen sind. Zufriedene
    Reaktion, Aufschieben bei Abläufen, einzelner Abruf, Registrier-Stelle für neue Pferde und
    „Wasser an" und „Wasser aus" ergänzt STA-016b.
  - Dauer einer Reaktion: `emote(kind)` des Stall-Pferds liefert die Dauer der Reaktions-Bewegung in
    Sekunden (STA-011). Solange eine Reaktions-Bewegung läuft, hält der Pflege-Weg `settled` auf
    falsch. Bis STA-011 ist diese Dauer 0.
  - `drag-ghost.js`: das Symbol am Zeiger in seiner ersten Fassung. Es zeigt die Hand (Symbol aus
    `stable-icons.js`) und führt an einer Stelle eine Streich-Bewegung selbst aus. Ein neuer
    Aufruf beginnt sofort neu, ohne Warteschlange. Solange die Bewegung läuft, ist `settled` im
    Testhaken falsch. Dem Zeiger folgen, Futter, Werkzeuge, Mistgabel und Stroh und eine
    vorgegebene Zahl Striche nacheinander ergänzt STA-016b.
  - `appearance-editor.js` mit dem bisherigen Umfang von „Mein Pferd" (Name, Fellfarbe, Abzeichen),
    je Pferd. Nach jeder Änderung wird der Bestand nachgeführt. Die Datei bekommt schon hier ihre
    feste Schnittstelle (siehe unten), damit STA-017 danach nur diese Datei ändert.
  - `stable-icons.js` enthält schon alle Symbole für die fünf Futter, die sechs Werkzeuge, Hand,
    Mistgabel, Stroh, Trockenführen, Abspritzen und Decke (alle `stable.item.*`), die
    Bedürfnis-Symbole und die Symbole der zwei Buttons der Wahl nach „Reiten" (freier Modus,
    Parcours; STA-021 nutzt sie). Spätere Tickets ändern die Datei nicht. Die Stall-Tipps (STA-023)
    nutzen nur diese Symbole. Das Symbol „neues Pferd" (Ankündigung, Zeichen am Menüeintrag) gehört
    nicht dazu; STA-022b legt es in `announce-toast.js` an, und `menu.js` und die Ergebnisanzeige
    nutzen es von dort. Braucht ein späteres Ticket doch ein weiteres Symbol, liegt es in der
    eigenen Datei dieses Tickets (Zusatz-Regel, siehe feste Schnittstellen).
  - Die sieben festen Dateien mit leerem Inhalt: `selections/feed.js`, `selections/groom.js`,
    `selections/box.js`, `selections/after-ride.js`, `ride-choice.js`, `move-in.js`,
    `stable-help.js`.
- In, feste Schnittstellen der sieben Dateien und von `appearance-editor.js`, wie in der
  Architektur („Feste Schnittstellen") festgelegt (dieses Ticket legt sie an; sie tragen, was
  STA-017 bis STA-023 brauchen, ohne dass diese Tickets andere Dateien dieses Tickets ändern):
  - Auswahl-Dateien: Dieses Ticket legt sie mit der folgenden Schnittstelle und leerem Inhalt an und
    liest nur `available` für das Ausgrauen. Den Rahmen, der sie öffnet und schließt und ihnen die
    Meldungen weiterreicht, liefert STA-016b. Sie bekommen den Platz für ihre Buttons,
    das Lesemodell des Pferdes, die Stall-Szene (Treffer, Abläufe und `horse(box)` für die Haltung
    des Pferdes, etwa den gehobenen Huf), die Navigation (Zustand lesen, Ereignisse senden, auch
    `runStart` und `runEnd`), den gemeinsamen Pflege-Weg, die Zeiger-Fläche (Tipp, Strich und Ziehen
    im Bild; Start eines Ziehens auf einem ihrer Buttons), das Symbol am Zeiger (Symbol zeigen;
    Bewegung an einer Stelle ausführen, auch mehrere Striche nacheinander) und die Meldungen des
    Bildschirms (Effekt `cancelRun`, Verlust und Wiederherstellung der 3D-Darstellung, Bestand
    nachgeführt). Die Meldung „Wiederherstellung" erreicht eine Auswahl-Datei auch dann, wenn ihre
    Auswahl inzwischen geschlossen ist, weil ein Ablauf durch den Verlust endete (STA-020 meldet den
    Abbruch dann erst nach der Wiederherstellung an den Pflege-Weg). Bei einem Verlust während eines
    Ablaufs sendet nur die Auswahl-Datei, die ihn gestartet hat (`selections/after-ride.js`,
    STA-020), der Navigation `back`. Der Bildschirm reicht nur die Meldung „Verlust" weiter und
    sendet selbst kein `back`. Jede Auswahl-Datei meldet `available` (additiv, Umplanung
    2026-12-06): Ist es `false`, ist ihr Button in der Nahansicht ausgegraut und öffnet nichts.
    STA-018 bis STA-020 melden mit ihrem Inhalt `true`. Leerer Inhalt: keine Buttons, keine Wirkung,
    `available: false`.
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
    Stall-Szene, die Navigation, das Lesemodell des Stalls, das Nachführen des Bestands, den
    Pflege-Weg (seine zufriedene Reaktion und seine Registrier-Stelle für neue Pferde ergänzt
    STA-016b; STA-022a nutzt beides nicht), den Platz für den Text des Einzugs, die Dienste der App (Ebene für Einblendungen) und die Meldung „3D-Darstellung
    verloren". Geht während eines Einzugs die 3D-Darstellung verloren, meldet die Datei das Ende des
    Schritts (STA-022b); der Bildschirm sendet der Navigation dann `moveInDone` wie nach jedem Ende.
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
    für den Rückweg und ruft dann denselben Weg. Der Bildschirm selbst setzt keinen Sattel und nimmt
    keinen ab; die Stall-Szene behält einen gesetzten Sattel über den Szenenwechsel hinaus
    (STA-013a). `destroy()` ohne `leave` fordert die Szene `arena` ebenfalls an. Schlägt ein Wechsel
    fehl, erscheint die Hinweis-Ebene.
  - Effekt `moveIn`: Dienst `moveIn` (gespeichert), dann `move-in.js`. Meldet die Datei das Ende,
    führt der Bildschirm den Bestand nach und meldet der Navigation `moveInDone`. Hat die Datei den
    Bestand schon selbst nachgeführt (STA-022a und STA-022b), ändert das zweite Nachführen nichts.
    Das gilt auch, wenn die Datei das Ende wegen eines Verlusts der 3D-Darstellung meldet: Der
    Bildschirm sendet dann ebenso `moveInDone`.
  - Effekt `select`: an `ride-choice.js`. Effekt `cancelRun`: an die Datei der offenen Auswahl
    (über den Rahmen, ab STA-016b).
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
    reicht die Meldungen „Verlust" und „Wiederherstellung" an `ride-choice.js` und `move-in.js`
    weiter (an die Auswahl-Dateien über den Rahmen, ab STA-016b) und sendet der Navigation dabei
    selbst kein `back`. Ende zu Ende nachgewiesen wird die Weitergabe mit den Inhalten dieser
    Dateien: STA-021 (Sattel nach der Wiederherstellung) und STA-022b (Verlust während eines
    Einzugs). Pferde, Sattel, Decke, Haltung, gehobenen Huf,
    Schatten-Flecken, Kamera und Schnittansicht stellt die Stall-Szene selbst wieder her (STA-013a);
    der Bildschirm setzt den Bestand dafür nicht neu.
  - Streicheln per Button: Der Bildschirm ruft den Pflege-Weg mit der Aktion Streicheln, der Box und
    dem Punkt `anchors(box).pet` (STA-013a) auf; das Symbol am Zeiger führt die Streich-Bewegung
    dort aus. Ein neuer Tipp auf „Streicheln" beginnt sofort neu.
- In, weitere Dateien: `src/adapters/ui/graphics-lost-overlay.js` (auch beim Laden und beim
  Verlassen; Hinweis, die Grafik niedriger zu stellen; nur der Stall nutzt sie, der Ritt-Bildschirm
  behält seinen bisherigen Hinweis und wird nicht geändert), Menü-Eintrag `stable` an der Stelle
  des bisherigen Eintrags `horse`, Stall-Atmosphäre über den Bildschirm-Deskriptor (`music: false`,
  `ambience: 'stable'`).
- In, Testhaken in `src/adapters/platform/test-hooks.js` (nach STA-004, STA-025a und STA-013a;
  danach ändert nur STA-016b die Datei, mit dem Feld `spots` und `stableTestSelection()`):
  - `__zhfTest.stable()` liefert `{ view, box, selection, held, run, settled, lost, level, horses,
    boxes, anchors, buttons }` und das schon vorhandene `assets` (STA-025a). Das Feld `spots`
    ergänzt STA-016b.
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
    `debugState()` der Stall-Szene (STA-013a). Die Smoke-Dateien von STA-018 (Krippe und Tränke),
    STA-019 (gehobener Huf), STA-020 (Zustand der Box) und STA-022a (Krippe und Tränke nach dem
    Einzug) prüfen über diese Felder; Bildschirmfotos kommen dort nur zusätzlich dazu.
  - `buttons` nennt alle sichtbaren Buttons mit Kennung, Rechteck und „ausgegraut", auch die der
    Auswahl-Dateien (mit dem Rahmen aus STA-016b), der übrigen festen Dateien und von
    „Aussehen/Name". Dafür verlangt jeder Platz
    für Buttons beim Anlegen eine Kennung (feste Schnittstellen, siehe oben); der Testhaken liest
    alle Buttons des Stalls von dort, ohne die Dateien zu kennen.
  - `anchors` nennt die Bildschirm-Koordinaten der Anker der Box (STA-013a, mit `pet`). `spots`
    (Körperstellen über `spotPoints(box)` aus STA-014b) ergänzt STA-016b.
  - `__zhfTest.stableEnter(entry, facts)` startet die Navigation neu mit überschriebenen Fakten
    (siehe Kontext, Prüfweg für den Einzugs-Schritt).
  - `__zhfTest.stableUnavailable(name)` lässt die Auswahl `name` (`feed`, `groom`, `box`,
    `afterRide`) bis zum Verlassen des Stalls `available: false` melden, auch wenn ihr Inhalt
    verfügbar ist. So prüft `stable.spec.js` „ausgegraut, öffnet nichts" unabhängig davon, ob der
    Inhalt schon da ist; im Spiel gibt es das nie.
- In, Texte und Styles: `i18n/stable.js` (von STA-001 angelegt; Deutsch und Englisch; Texte dieses
  Tickets) und `styles/stable.css` (neu). In beiden legt dieses Ticket je späterem Ticket (STA-016b,
  STA-017 bis STA-023) einen eigenen Abschnitt an, getrennt durch Kommentarzeile und Leerzeilen.
- In: Box-Schilder als DOM an den Ankern der Szene, mit `pointer-events: none`: Ein Tipp auf ein
  Schild trifft die Box dahinter (Treffer aus STA-014a). Kreuzprüfung aus STA-025b (Architektur
  „Vorgezogene Umsetzung"): Die Mitte des Namens-Schilds liegt im Bild des Namensschild-Bretts; an
  einer freien Box bleibt das Brett leer.
- In: Zeiger an die Bühne binden (`input/pointer-surface.js` aus STA-014a, `touch-action: none`):
  Tipp auf eine Box über `stable-pointer.js`. Ziehen und Wischen im Bild scrollt und zoomt die Seite
  nicht. Tipp und Ziehen am Pferd kommen mit STA-016b.
- In: Tastatur des Stall-Bildschirms: Pfeil links und rechts, Enter, Esc. Esc wirkt auch, wenn das
  Namensfeld den Fokus hat; Pfeiltasten und Enter wirken dort nicht auf den Stall.
- In: „Mein Pferd" entfällt (`my-horse-screen.js`, seine Styles, Texte `menu.horse` und
  `myHorse.*`). Registrierung des Stall-Bildschirms in `src/main.js` über `register.js` (Kette der
  Datei in Welle 3: dieses Ticket, danach STA-021).
- In, Smoke: `tests/smoke/stable.spec.js` (Einstieg über das Hauptmenü, Gasse, Nahansicht,
  Streicheln mit Button, „Aussehen/Name", Rückwege, Verlust der 3D-Darstellung, Szenenwechsel ohne
  Reste im Grafikspeicher, Atmosphäre an und Musik aus, 568 × 320 Pixel, Prüfzugang für den
  Einzugs-Schritt). Sie wartet auf `settled` statt auf feste Zeiten. Sie weist für STA-014a Ende zu
  Ende nach, dass Ziehen im Bild die Seite nicht scrollt und nicht zoomt (über die Bühne in Gasse
  und Nahansicht; mit der Hand: STA-016b; ab dem Button: STA-018 bis STA-020). Jedes spätere Ticket
  legt eine eigene Datei `tests/smoke/stable-<thema>.spec.js` an. Dazu legt dieses Ticket
  `tests/smoke/stable-release2.spec.js` an (nur der Stand von Release 2; Blöcke und Kette siehe
  Datei-Ownership). Damit `stable.spec.js` auch nach STA-022a und STA-023 grün bleibt, setzen ihre
  vorbereiteten Spielstände `settings.stableHelpSeen: true` (Feld aus STA-007) und enthalten keine
  erfüllte Bedingung mit freier Box; einzige Ausnahme ist der Prüfzugang für den Einzugs-Schritt.
  `tests/smoke/profile.spec.js`
  anpassen: Menü-Reihenfolge mit „Stall"; die Fälle zu „Mein Pferd" entfallen dort, ihr Inhalt wird
  in der Stall-Smoke geprüft (Kette der Datei: STA-001, STA-007, dieses Ticket, STA-022a, STA-022b).
- In: SRT-Konzept anpassen: Nicht-Ziel „weitere Spielbereiche … mehrere eigene Pferde" (verweist auf
  das Stall-Konzept), Regel 4 (Verlust der 3D-Darstellung im Stall, Bildraten-Anzeige im Stall),
  Regel 43 (Aussehen je Pferd im Stall, Größe Pferd oder Pony; die Liste der Fellfarben hat STA-001
  schon angepasst), Regel 51 (keine Musik im Stall, Stall-Atmosphäre), Regel 53 (Menü-Eintrag
  „Stall" statt „Mein Pferd"), Regel 54 (Ausnahme: „Stall" ersetzt „Mein Pferd"). Die Regeln 4, 43,
  53 und 54 ändern mehrere Tickets nacheinander (Regel 4: STA-004, STA-012, dieses Ticket; Regel 43:
  STA-001, dieses Ticket; Regel 53: dieses Ticket, STA-022b; Regel 54: dieses Ticket, STA-021).
  Dieses Ticket ändert in jeder Regel nur die Sätze zu seinem Verhalten und lässt die übrigen Sätze
  stehen.
- Out: Größe wählen und die Fassung von „Aussehen/Name" nach einem Einzug mit „Weiter" (STA-017).
- Out (STA-016b, nur Release 3, läuft vor STA-018 bis STA-020): Rahmen der Auswahlen
  (`selections.js`) mit allen Rückwegen, Tasten, Größen und dem Absturzschutz bei offener Auswahl;
  zufriedene Reaktion bei „versorgt", aufgeschoben bei Abläufen und einzeln abrufbar;
  Registrier-Stelle für neue Pferde; „Wasser an" und „Wasser aus"; Zuordnung aller übrigen
  Reaktionen in `reactions.js`; Symbol am Zeiger für Futter, Werkzeuge, Mistgabel und Stroh mit
  mehreren Strichen und Folgen des Zeigers; Test-Inhalt für eine Auswahl (`stableTestSelection`);
  Verlust der 3D-Darstellung während eines gemeldeten Ablaufs.
- Out: Inhalt der Auswahlen, Buttons für Futter und Werkzeuge, Ziehen ab Button, auch dessen
  Nachweis im Browser (bis dahin sind die vier Buttons ausgegraut): Füttern und Tränken (STA-018),
  Putzen (STA-019), Box und Nach dem Ritt (STA-020). Zeitpunkt der zufriedenen Reaktion nach
  Trockenführen und Abspritzen und das Wasser-Geräusch mit dem Wasserstrahl Ende zu Ende (STA-020).
  Der Klang selbst, seine Dauer und der Abstand der Wiederholung: STA-006.
- Out: „Reiten" (STA-021, füllt `ride-choice.js`): Pferd wählen (Effekt `select` ausführen),
  Satteln, Wahl mit Start, Merker für den Rückweg, „Zum Stall", „Zurück" aus der Parcours-Auswahl,
  Atmosphäre in der Wahl, Sattel nach einer Wiederherstellung der 3D-Darstellung, Sattel beim
  Verlassen des Stalls über die Wahl zurücksetzen. Das Verlassen zum freien Modus und zur
  Parcours-Auswahl nutzt den Weg dieses Tickets und wird dort Ende zu Ende geprüft.
- Out: Einzug im Spiel (füllt `move-in.js`): anstehende Einzüge an die Navigation geben, Einzug ohne
  Animation (STA-022a); Animation, zufriedene Reaktion nach dem Einzug auslösen, Ankündigung an der
  Registrier-Stelle, Zeichen am Menü-Eintrag (STA-022b).
- Out: Streicheln mit der Hand im Bild: Hand folgt dem Zeiger, Tipp und Ziehen an Hals und Schulter,
  Feld `spots` im Testhaken, die 14 Körperstellen frei bei 568 × 320 Pixeln (STA-016b).
- Out: Stall-Tipps und ?-Button (STA-023, füllt `stable-help.js`). Bis dahin gibt es im Stall
  keinen ?-Button. Das Layout hält seinen Platz in Gasse und Nahansicht frei; bei offener Auswahl
  und bei laufendem Ablauf gibt es ihn nicht.
- Out: Zeichen offener Bedürfnisse am Pferd, Zustand der Box, Krippe und Tränke in der Szene: Der
  Bestand setzt sie (STA-013a; Darstellung STA-010 und STA-012). Dieses Ticket übergibt nur den
  Bestand.
- Out: Kamera, Aus- und Einblenden der Vorderwand (STA-013a). Box-Treffer und Zeiger-Fläche
  (STA-014a); Treffer am Pferd und Strich-Auswertung (STA-014b). Bewegungen des Pferdes zu den Reaktionen (STA-011), Glanz
  des Fells (STA-010), die Klänge selbst (STA-006).
- Out: Wirkung der Pflege, auch dass Streicheln kein Bedürfnis erfüllt (STA-002). Speichern
  (STA-007).
- Out: Verlust der 3D-Darstellung während Trockenführen oder Abspritzen (STA-020) und während eines
  Einzugs (STA-022b); die Navigation dazu liefert STA-003. Mechanik des Szenenwechsels, auch ein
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
| Nahansicht | Pferd groß in seiner Box, Vorderwand der Box mit Tür ausgeblendet (ganzes Pferd bis zu den Hufen, Krippe und Tränke frei); Name; Symbole der offenen Bedürfnisse; „Zurück"; zwei Pfeil-Buttons; sieben Buttons | sieben Buttons mindestens 64 × 64 mit sichtbarem Abstand, in einer Leiste oder in zwei Reihen bzw. Spalten; „Füttern", „Putzen", „Box" und „Nach dem Ritt" ausgegraut, solange ihr Inhalt fehlt (Release 2); „Reiten" am größten und grün; die übrigen hell mit Rahmen; Pferd, Tränke und Boden der Box bleiben frei; Platz für den ?-Button (STA-023) bleibt frei |
| Nahansicht, kein weiteres Pferd in einer Richtung | Pfeil in diese Richtung ausgegraut | wie in der Gasse |
| Nahansicht, Auswahl offen | Name und Bedürfnis-Symbole bleiben; statt der sieben Buttons, der Pfeile und des Platzes für den ?-Button: Buttons der Auswahl und „Zurück" | Platz für bis zu sechs Buttons von mindestens 64 × 64 (hier nur im Layout berechnet); den Rahmen liefert STA-016b (geprüft mit Test-Inhalt), den Inhalt STA-018 bis STA-020; den ?-Button gibt es hier nicht |
| Hand gewählt | ab STA-016b: Hand-Symbol folgt dem Zeiger im Bild | Symbol fängt keinen Tipp ab |
| Futter, Werkzeug, Mistgabel oder Stroh gewählt (ab STA-016b, dort mit Test-Inhalt für eine Auswahl) | Symbol des Gewählten folgt dem Zeiger im Bild; nach einem Tipp führt es die Bewegung an der Stelle selbst aus, beim Putzen mehrere Striche nacheinander | Symbol fängt keinen Tipp ab; im Spiel zu sehen ab STA-018 bis STA-020 |
| Streicheln | Hand-Symbol streicht sichtbar über die Streichel-Stelle an Hals und Schulter (ab STA-016b auch über die angetippte Stelle); Pferd schnaubt, ab STA-011 mit der Bewegung „stupsen" (stupst mit der Nase, Ohren entspannt); kurzer freundlicher Text am Pferd | Text verdeckt keinen Button; Bewegung aus STA-011, Klang aus STA-006 |
| Zufriedene Reaktion (letztes offenes Bedürfnis erfüllt) | Pferd reagiert mit der Bewegung „zufrieden": Ohren entspannt, glänzendes Fell für einige Sekunden; dazu Schnauben und Wiehern; kurzer freundlicher Text | ab STA-016b; Bewegung aus STA-011, Glanz aus STA-010, Klang aus STA-006; im Spiel zu sehen ab STA-018 |
| Zufriedene Reaktion nach Trockenführen oder Abspritzen | dieselbe Reaktion, aber erst, wenn das Ende oder der Abbruch des Ablaufs gemeldet ist und das Pferd wieder in seiner Box steht | ab STA-016b; im Spiel zu sehen ab STA-020 |
| Zufriedene Reaktion ohne Pflege-Aktion (einzeln abgerufen) | dieselbe Reaktion, dieselbe Fassung; sie meldet ihr Ende, sobald ihre Bewegung vorbei ist | ab STA-016b; im Spiel zu sehen ab STA-022b (nach einem Einzug) |
| „Aussehen/Name" | das ganze Pferd bleibt in seiner Box sichtbar; Namensfeld; Liste der Wahl-Buttons für Fellfarbe und Kopfabzeichen; „Zurück". Der Stall selbst zeigt hier keine Buttons: keine Pfeile, keine sieben Buttons, kein Platz für den ?-Button | Wahl-Buttons mindestens 44 × 44; bei kleinen Fenstern scrollt nur die Liste, und es ist erkennbar, dass sie weitergeht (wie bisher in „Mein Pferd"); „Zurück" hell mit Rahmen, im Bedienfeld von „Aussehen/Name" selbst (nicht im HUD); Größe und „Weiter" kommen mit STA-017 |
| „Reiten" (Zwischenstand) | leere Ansicht der Wahl; der Stall zeigt dort nur „Zurück": keine Pfeile, keine sieben Buttons, kein Platz für den ?-Button | Inhalt (zwei Buttons) kommt mit STA-021 |
| Einzugs-Schritt | der Stall zeigt keine Buttons: kein „Zurück", keine Pfeile, keine sieben Buttons, kein Platz für den ?-Button; sichtbar ist nur, was der Inhalt des Einzugs in seinen Platz legt | Animation kommt mit STA-022b; bis dahin ist der Schritt sofort abgeschlossen (im Spiel ab STA-022a) |
| Ansicht der Tipps | wie beim Einzugs-Schritt: keine Buttons des Stalls; sichtbar ist nur, was der Inhalt der Tipps in seinen Platz legt | erst mit STA-023 erreichbar |
| 3D-Darstellung verloren | Hinweis-Ebene über dem Stall mit Hinweis; bei manuell gewählter Stufe über „Niedrig" zusätzlich der Hinweis, die Grafik niedriger zu stellen; nach Zeitablauf „Bitte lade die Seite neu" mit Button | Button wie im Pausemenü beim Reiten |
| Bildraten-Anzeige eingeschaltet | Bildrate und Grafikstufe in einer Ecke | verdeckt keinen Button |

## Akzeptanzkriterien
Menü und Einstieg:
- [x] Das Hauptmenü zeigt „Stall" an der Stelle, an der bisher „Mein Pferd" stand. „Mein Pferd" gibt
  es nicht mehr, weder als Menü-Eintrag noch als Bildschirm (Regel 1; Nachweis: Smoke profile.spec.js und Unit-Test `i18n/stable.test.js`
  und Smoke profile.spec.js).
  (Nachweis: Smoke profile.spec.js „all entries of rule 53 in the order of the booted app“ (Reihenfolge, „Mein Pferd" gibt es nicht), Unit-Test `i18n/stable.test.js` („has the menu entry, the loading text and the arrow labels“); Gate full grün.)
- [x] „Stall" im Hauptmenü öffnet die Gasse; die Kamera steht vor der Box des gewählten Pferdes
  (Regeln 4, 8; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Test `stable-screen.test.js` („opens in front of the selected box and shows the horses“), `stable-flow.test.js` („enterStable target > menu leads to the aisle in front of the selected horse“); Gate full grün.)
- [x] Beim Öffnen zeigt das Spiel einen Schleier mit kurzem Lade-Hinweis, bis der Stall vollständig
  aufgebaut ist. Der Schleier deckt sofort, ohne Einblenden; ein halb aufgebauter Stall oder der
  Reitplatz ist nie zu sehen (Regel 9; Nachweis: Smoke stable.spec.js und Unit-Test `stable-screen.test.js`).
  (Nachweis: Smoke stable.spec.js „the stable opens behind a veil and never shows half built, on one canvas“ (Prüfung je Bild), Unit-Test `stable-screen.test.js` („covers at once and goes only after the first frame of the ready stable“); Gate full grün.)
- [x] Die Begrüßung im Hauptmenü zeigt den Namen des gewählten Pferdes; nach einer Namensänderung im
  Stall zeigt sie den neuen Namen (Regel 30; Nachweis: Unit-Test `profile/register.test.js`).
  (Nachweis: Unit-Tests `profile/register.test.js` („the greeting of the menu“), `appearance-editor.test.js` („saves a valid name with the default name of the language“), `stable-service.test.js` („renameHorse“); Gate full grün.)

Gasse:
- [x] Der Stall erscheint als 3D-Szene mit Stallgasse und Boxen; in jeder belegten Box steht das
  Pferd sichtbar. Das Kind steuert keine Figur durch den Stall; es gibt nur die Ansichten Gasse und
  Nahansicht (Regel 4; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-screen.test.js` („opens in front of the selected box and shows the horses“: Felder `boxes`, `names`, `fronts`), `stable-service.test.js` (`stableView`); Gate full grün.)
- [x] An jeder belegten Box steht ein Schild mit dem Namen ihres Pferdes. Ein Pferd ohne eigenen
  Namen zeigt dort den Vorgabe-Namen der eingestellten Sprache. Nach einer Namensänderung zeigt das
  Schild den neuen Namen (Regel 4; Nachweis: Smoke stable.spec.js und Unit-Test `box-signs.test.js`).
  (Nachweis: Smoke stable.spec.js „all eight signs sit on their name boards, also after a rename and a language change“ (Lage auf dem Brett), Unit-Tests `box-signs.test.js`, `stable-screen.test.js` („a language change updates the signs and the buttons“, „a rename in the editor shows on the box sign after going back to the aisle“); Gate full grün.)
- [x] Die zwei Pfeil-Buttons lassen die Kamera zur Nachbarbox in Pfeilrichtung gleiten, auch zu
  freien Boxen; am PC tun das auch die Pfeiltasten links und rechts (Regel 4; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-screen.test.js` („ArrowLeft/ArrowRight on the page and the arrow buttons move box by box“), `stable-hud.test.js` („aisle: the arrow at the end of the row is greyed out“), `stable-flow.test.js` („aisle > arrow at the edges keeps the very same state“); Gate full grün.)
- [x] An Box 1 und an Box 8 ist der Pfeil in die Richtung, in der die Reihe endet, ausgegraut und
  ohne Wirkung; die Pfeiltaste in diese Richtung bewirkt dort nichts (Regel 4; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-screen.test.js` („ArrowLeft/ArrowRight on the page and the arrow buttons move box by box“), `stable-hud.test.js` („aisle: the arrow at the end of the row is greyed out“), `stable-flow.test.js` („aisle > arrow at the edges keeps the very same state“); Gate full grün.)
- [x] Ein Tipp bzw. Klick auf eine belegte Box, auf ihr Namensschild oder auf das Pferd darin lässt
  die Kamera zu dieser Box gleiten und öffnet ihre Nahansicht. Ein Tipp genügt, auch wenn die Kamera
  vorher vor einer anderen Box stand (Regel 4; Nachweis: Unit-Test stable-pointer.test.js und Smoke
  stable.spec.js).
  (Nachweis: Unit-Tests stable-pointer.test.js und pick-math.test.js (Treffer-Hülle des Pferdes
  zählt als Box), Smoke stable.spec.js „one tap opens an occupied box…“ (Tipp auf Brett bzw.
  Schild); Gate full grün.)
- [x] Am PC öffnet Enter die Nahansicht der Box, vor der die Kamera steht, wenn sie belegt ist
  (Regel 4; Nachweis: Unit-Test `stable-screen.test.js` und Smoke stable.spec.js).
  (Nachweis: Unit-Test `stable-screen.test.js` („Enter on the page opens an occupied box, not a free one“, „Enter whose target is a button is left to the button“), Smoke stable.spec.js „Enter opens the close view after a mouse click on a HUD button…“ (echter Fokus nach echtem Klick); Gate full grün.)
- [x] Ein Tipp bzw. Klick auf eine freie Box oder auf ihr Schild lässt die Kamera nur zu dieser Box
  gleiten; Enter vor einer freien Box bewirkt nichts (Regel 4; Nachweis: Unit-Test
  stable-pointer.test.js und Smoke stable.spec.js).
  (Nachweis: Unit-Test stable-pointer.test.js, `stable-screen.test.js` („Enter on the page opens an occupied box, not a free one“: Enter vor freier Box), Smoke stable.spec.js „one tap opens an occupied box or glides to a free one…“ (echtes Treffen unter dem Zeiger); Gate full grün.)
- [x] Jede freie Box erscheint ohne Pferd und zeigt ein Symbol und einen kurzen Text mit genau ihrer
  Bedingung aus Regel 25 (Parcours, Auszeichnungen oder Versorgt-Zähler mit der Zahl dieser Box).
  Sie zeigt keinen Fortschrittsbalken und keine Mahnung (Regel 5; Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „a free box shows its sign at the door and leaves its board empty“ (Lage außerhalb des Bretts) und
  „the condition texts of free boxes are not clipped“ (568 × 320 und 1280 × 800, Deutsch und
  Englisch: Text wird nicht abgeschnitten, bricht bei Bedarf auf eine zweite Zeile um); Unit-Test
  box-signs.test.js; Gate full grün.)
- [x] Aus STA-025b übernommen (Koordinator-Entscheid 2026-12-06): An jeder belegten Box liegt in
  der Gassen-Ansicht die Mitte des DOM-Namens-Schilds innerhalb des Bildes des Namensschild-Bretts
  aus STA-025b (Brett in decorParts aus src/adapters/view3d/stable/decor-plan.js, Schild am
  Schild-Anker der Szene), an allen 8 Boxen, auch nach einer Namensänderung und nach einem
  Sprachwechsel; an einer freien Box bleibt das Brett leer, ohne Namen (Regeln 4, 5; Nachweis:
  Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „all eight signs sit on their name boards, also after a rename and
  a language change“ und „a free box shows its sign at the door and leaves its board empty“; Gate full
  grün.)

Nahansicht:
- [x] Die Nahansicht zeigt das Pferd groß in seiner Box, seinen Namen und sieben Buttons: Füttern,
  Putzen, Streicheln, Box, Nach dem Ritt, Aussehen/Name, Reiten. Alle sieben sind immer vorhanden,
  mit und ohne offene Bedürfnisse (Regel 6; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-hud.test.js` („close: back, arrows, all seven actions; name and need symbols“), `stable-screen.test.js` („shows the name and the needs it shows, and has the front off in the scene call“); Gate full grün.)
- [x] In der Nahansicht ist die Vorderwand der Box mit Tür ausgeblendet: Das ganze Pferd bis zu den
  Hufen, die Krippe und die Tränke sind frei zu sehen. Zurück in der Gasse steht die Vorderwand
  wieder (Regel 6; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-scene.test.js` („fades the front of the shown box out in the close view and the others stay“), `stable-screen.test.js` („shows the name and the needs it shows, and has the front off in the scene call“); Gate full grün.)
- [x] Für jedes offene Bedürfnis des Pferdes (Hunger, Durst, Sauberkeit, verschwitzt) zeigt die
  Nahansicht ein Symbol; ein Pferd ohne offene Bedürfnisse zeigt keines (Regeln 6, 15; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-hud.test.js` („createStableHud > shows one symbol per open need and none for a horse without needs“), `stable-screen.test.js` („shows the name and the needs it shows…“, „no symbol for a horse without needs“); Gate full grün.)
- [x] Die Bedürfnis-Symbole sind neutral gestaltet (kein Rot, kein Blinken, kein Ausrufezeichen),
  und kein Text im Stall ist traurig, vorwurfsvoll oder drängend (Regel 15; Nachweis: Smoke
  stable.spec.js).
  (Nachweis: Unit-Tests stable-icons.test.js (kein Rot, keine Animation, ruhige Farben) und `i18n/stable.test.js` („no stable text is urgent, sad or reproachful“), Smoke stable.spec.js „nothing red, no animation“ (berechnete Stile); Gate full grün.)
- [x] Meldet eine Auswahl, dass ihr Inhalt nicht verfügbar ist, steht ihr Button an seinem Platz,
  sieht ausgegraut aus, ist an mehr als der Farbe als ausgegraut erkennbar und öffnet nichts; im
  Testhaken steht er als ausgegraut. Geprüft für jeden der vier Buttons „Füttern", „Putzen", „Box"
  und „Nach dem Ritt" (Regel 6; Nachweis: Unit-Test `stable-screen.test.js` und Smoke stable.spec.js mit dem Testhaken
  stableUnavailable).
  (Nachweis: Unit-Tests `stable-screen.test.js` („an unavailable selection is greyed out and opens nothing“, je Button), `stable-hud.test.js`, Smoke stable.spec.js „a button that is not available yet has a dashed border“ (berechneter Rahmen, Testhaken stableUnavailable); Gate full grün.)
- [x] Release 2: Mit dem leeren Inhalt der vier Auswahlen sind „Füttern", „Putzen", „Box" und „Nach
  dem Ritt" im Spiel ausgegraut und öffnen nichts (Regel 6, reduziert bis STA-018 bis STA-020;
  Nachweis: Smoke stable-release2.spec.js, je Button ein eigener Block).
  (Nachweis: Smoke stable-release2.spec.js, vier eigene Blöcke „"Feed"/"Groom"/"Box"/"After ride" is
  greyed out and opens nothing“; Gate full grün.)
- [x] Die Pfeil-Buttons und am PC die Pfeiltasten wechseln in der Nahansicht zur Nahansicht des
  nächsten belegten Pferdes in dieser Richtung; freie Boxen werden übersprungen (Regel 6; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-screen.test.js` („the arrows go to the next horse and the name follows“), `stable-flow.test.js` („close view > arrow jumps to the next occupied horse in the direction“), `stable-hud.test.js`; Gate full grün.)
- [x] Gibt es in einer Richtung kein weiteres Pferd, ist der Pfeil in diese Richtung ausgegraut und
  ohne Wirkung. Steht nur ein Pferd im Stall, sind beide Pfeile der Nahansicht ausgegraut (Regel 6,
  Grenzfall „Nur ein Pferd im Stall"; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-screen.test.js` („with a single horse both arrows are greyed out“), `stable-flow.test.js` („arrow at the edge and with only one horse changes nothing“); Gate full grün.)

Streicheln:
- [x] Ein Tipp auf „Streicheln" lässt das Spiel das Pferd sichtbar selbst am Hals streicheln: Das
  Hand-Symbol streicht über die Streichel-Stelle an Hals und Schulter. Das Pferd schnaubt hörbar,
  und ein kurzer freundlicher Text erscheint am Pferd. Die Bewegung „stupsen" (Ohren entspannt,
  stupst mit der Nase) wird dabei aufgerufen; zu sehen ist sie erst mit STA-011 (Regeln 20, 23;
  Nachweis: Unit-Test `stable-screen.test.js` und Smoke stable.spec.js).
  (Nachweis: Unit-Tests `stable-screen.test.js` („every press pets once at once, and the bubble is placed before it shows“), care-runner.test.js, Smoke stable.spec.js „a tap on "Pet" puts the hand at the pet spot and the bubble inside the window“ (Lage auf dem Bildschirm); Gate full grün.)
- [x] Ein neuer Tipp auf „Streicheln" wirkt sofort, auch wenn das Spiel gerade noch streichelt: Die
  Bewegung beginnt neu an der Streichel-Stelle, und es wird nichts aufgestaut (Regel 23; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Test `stable-screen.test.js` („every press pets once at once…“: drei Tipps, drei Schnauber), drag-ghost.test.js und care-runner.test.js („a new call while busy starts the time again“); Gate full grün.)
- [x] Ziehen und Wischen mit dem Finger über die Bühne des Stalls scrollt die Seite nicht, zoomt sie
  nicht und markiert keinen Text, geprüft im Browser in Gasse und Nahansicht (Regeln 20, 23;
  Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „a finger wiping over the stable (touch): the page does not scroll
  or zoom, and nothing gets selected“; Gate full grün.)
- [x] Die Hand ist gewählt, wenn die Nahansicht geöffnet wird; das gilt auch nach einem Wechsel zu
  einem anderen Pferd (Regel 20; Nachweis: Unit-Test `stable-screen.test.js` über das Feld held).
  (Nachweis: Unit-Tests `stable-screen.test.js` („the hand is held after changing the horse“), `stable-flow.test.js` („close view > every way into the close view ends in the normal form“); Gate full grün.)

Gemeinsamer Pflege-Weg (erste Fassung):
- [x] Dem Streicheln sind die Bewegung „stupsen", das Schnauben und ein kurzer freundlicher Text
  zugeordnet; den Text gibt es auf Deutsch und Englisch (Regeln 15, 20, 34, SRT-Regel 6; Nachweis:
  Unit-Test reactions.test.js).
  (Nachweis: Unit-Test reactions.test.js; Gate full grün.)
- [x] Nach dem Streicheln ruft der Pflege-Weg die Pflege genau einmal auf, führt Szene und Anzeige
  aus dem gespeicherten Stand nach und zeigt die Reaktion; geprüft mit einer vorgegebenen Antwort
  der Pflege (Regeln 15, 20; Nachweis: Unit-Test care-runner.test.js).
  (Nachweis: Unit-Test care-runner.test.js „calls the care exactly once, then refreshes, then shows
  the reaction“; Gate full grün.)
- [x] Mit eingeschalteten Testhaken gibt der Stall eine Reaktion des Pferdes so lange als laufende
  Bewegung an, wie die Bewegung der Reaktion dauert, danach nicht mehr. Geprüft mit einer
  vorgegebenen Dauer (Regel 20; Nachweis: Unit-Test care-runner.test.js mit vorgegebener Dauer).
  (Nachweis: Unit-Test care-runner.test.js „is busy exactly as long as the movement of the reaction
  lasts“; Gate full grün.)

Aussehen/Name:
- [x] „Aussehen/Name" zeigt für das Pferd der Nahansicht Name, Fellfarbe und Kopfabzeichen mit
  denselben Möglichkeiten wie bisher „Mein Pferd"; das Pferd bleibt dabei in seiner Box zu sehen
  (Regel 1; Nachweis: Unit-Test `appearance-editor.test.js`).
  (Nachweis: Unit-Tests `appearance-editor.test.js` („offers horse and pony, seven coats and four markings with stable ids“, „preselects the current size, coat and marking and shows the name“), `stable-service.test.js` („setHorseAppearance“); Gate full grün.)
- [x] Jede Änderung ist sofort am Pferd in der Box sichtbar, sofort gespeichert und gilt nur für
  dieses Pferd (Regeln 1, 32; Nachweis: Unit-Test `appearance-editor.test.js` und Smoke stable.spec.js).
  (Nachweis: Unit-Tests `appearance-editor.test.js` („saves coat and marking choices on their own“), `stable-service.test.js` („setHorseAppearance“: nur die gegebene Box ändert sich), Smoke stable.spec.js „a change of the coat shows on the horse in the box at once“ (Pixel der Zeichenfläche); Gate full grün.)
- [x] Für den Namen gelten die bisherigen Regeln: 1 bis 16 Zeichen, Leerzeichen am Anfang und Ende
  werden entfernt; eine leere oder zu lange Eingabe wird nicht übernommen, der letzte gültige Name
  bleibt (SRT-Regel 43; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `horse-name.test.js` („trims leading and trailing whitespace“, „rejects empty and too-long names“), `stable-service.test.js` („renameHorse“), `stable-screen.test.js` („name rules: 1 to 16 characters, trimmed; an invalid name keeps the last valid one“); Gate full grün.)
- [x] Die Wahl-Buttons für Fellfarbe und Kopfabzeichen sind mindestens 44 × 44 Pixel groß (Regel 36;
  Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „the buttons of "Look/Name" are big enough“ (Größe jedes Buttons); Gate full grün.)
- [x] Bei kleinen Fenstern, bis hinunter zu 568 × 320 Pixeln im Querformat, scrollt in
  „Aussehen/Name" nur die Liste der Wahl-Buttons. „Zurück", das Namensfeld und das ganze Pferd
  bleiben dabei sichtbar, und jeder Wahl-Button ist durch Scrollen der Liste erreichbar (Regel 36;
  Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „"Look/Name" on a phone: only the list scrolls…“; Gate full grün.)

Rückwege:
- [x] „Zurück" führt aus „Aussehen/Name" in die Nahansicht, aus der Nahansicht in die Gasse vor
  dieser Box und aus der Gasse ins Hauptmenü (Regel 7; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-screen.test.js` („by the buttons: editor, close view, aisle, then the riding ground and the menu“), `stable-flow.test.js` („appearance editor > back returns to the close view without a move-in“); Gate full grün.)
- [x] Am PC wirkt Esc in Gasse, Nahansicht und „Aussehen/Name" wie „Zurück", auch wenn das
  Namensfeld gerade den Fokus hat (Regel 7; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-screen.test.js` („by Escape on the page, the same way“, „arrows and Enter in the name field stay in the field, Escape leaves the editor“); Gate full grün.)
- [x] Solange das Namensfeld den Fokus hat, wechseln die Pfeiltasten kein Pferd, und Enter öffnet
  nichts im Stall (Regeln 4, 6; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Test `stable-screen.test.js` („arrows and Enter in the name field stay in the field, Escape leaves the editor“); Gate full grün.)
- [x] Ein Tipp auf „Reiten" öffnet die Wahl nach „Reiten". Der Stall zeigt dort „Zurück"; „Zurück"
  und am PC Esc führen von dort in die Nahansicht desselben Pferdes (Regel 28; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-screen.test.js` („the ride choice opens with only Back; Back and Escape return to the same horse“), `stable-flow.test.js` („ride choice > back returns to the close view without effects“); Gate full grün.)
- [x] Welche Buttons der Stall selbst zeigt, folgt der Ansicht: während eines Einzugs und in den
  Tipps keine (kein „Zurück", keine Pfeile, keine der sieben Buttons, kein Platz für den ?-Button),
  in „Aussehen/Name" nur die im Bedienfeld von „Aussehen/Name", in der Wahl nach „Reiten" nur
  „Zurück". Geprüft je Ansicht mit vorgegebenem Zustand der Navigation (Regeln 6, 7, 26, 28, 37;
  Nachweis: Unit-Test `stable-screen.test.js` für die Wahl nach „Reiten"; Unit-Test
  stable-hud.test.js (`hudPlan` für `moveIn` und `help`) für Einzug und Tipps, weil beide Ansichten
  im Browser erst mit STA-022a bzw. STA-023 erreichbar sind; Entscheidung der Fix-Runde 1
  (2026-12-06), vom Koordinator zu bestätigen).
  (Nachweis: Unit-Test `stable-screen.test.js` („the ride choice opens with only Back…“), Unit-Test
  stable-hud.test.js (hudPlan für editor, moveIn, help, rideChoice); die Bestätigung der
  Nachweis-Form durch den Koordinator steht noch aus; Gate full grün.)
- [x] „Zurück" sieht aus wie im übrigen Spiel: hell mit Rahmen und beschriftet (Regel 7, SRT-Regel
  57; Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „"Ride" is green with enough contrast, "Back" is light with a border and a label“ (berechnete Farben und Rahmen), Unit-Test `stable-hud.test.js` („the back button reads Back in English and Zurück in German“); Gate full grün.)

Größen und Farben:
- [x] Die sieben Buttons der Nahansicht sind mindestens 64 × 64 Pixel groß und haben sichtbaren
  Abstand zueinander; „Reiten" ist der größte. „Zurück" und die Pfeil-Buttons sind mindestens 44 ×
  44 Pixel groß (Regel 36; Nachweis: Unit-Test stable-layout.test.js und Smoke stable.spec.js bei
  568 × 320).
  (Nachweis: Unit-Test stable-layout.test.js, Smoke stable.spec.js „layout on a phone (568 x 320):
  buttons are big enough…“; Gate full grün.)
- [x] Passen die sieben Buttons nicht in eine Leiste, stehen sie in zwei Reihen bzw. Spalten (Regel
  36; Nachweis: Unit-Test stable-layout.test.js und Smoke stable.spec.js bei 568 × 320).
  (Nachweis: Unit-Test stable-layout.test.js „the buttons stand in one strip where it fits, in two
  rows or columns where it does not“, Smoke stable.spec.js bei 568 × 320; Gate full grün.)
- [x] Bis hinunter zu 568 × 320 Pixeln im Querformat ist in Gasse und Nahansicht kein Button
  verdeckt, abgeschnitten oder nur durch Scrollen erreichbar; für die offene Auswahl gilt das im
  berechneten Layout (Regel 36; Nachweis: Unit-Test stable-layout.test.js mit und ohne offene
  Auswahl und Smoke stable.spec.js bei 568 × 320 ohne offene Auswahl).
  (Nachweis: Unit-Test stable-layout.test.js (mit und ohne offene Auswahl), Smoke stable.spec.js
  „buttons are big enough, inside the window, apart…“ bei 568 × 320; Gate full grün.)
- [x] Bis hinunter zu 568 × 320 Pixeln im Querformat verdecken in der Nahansicht weder Buttons noch
  Name oder Bedürfnis-Symbole das Pferd, das Maul, die Krippe, die Tränke oder den Boden der Box.
  Das gilt für Pferd und Pony, geprüft mit dem echten Layout, der Kamera aus STA-013a und den
  Ankern der Box; mit offener Auswahl gilt es im berechneten Layout. Die 14 Körperstellen und die
  offene Auswahl im Browser prüft STA-016b (Regel 36; Nachweis: Unit-Test stable-layout.test.js mit
  und ohne offene Auswahl und Smoke stable.spec.js bei 568 × 320 ohne offene Auswahl).
  (Nachweis: Unit-Test stable-layout.test.js „stableLayout + closeShot: nothing covers the horse,
  manger, trough or floor“, Smoke stable.spec.js „buttons are big enough, inside the window, apart, and cover neither horse nor places“ (Pferd), Unit-Test `stable-layout.test.js` (auch für das Pony); Gate full grün.)
- [x] Das Layout einer offenen Auswahl hat bei 568 × 320 Pixeln Platz für sechs Buttons von
  mindestens 64 × 64 Pixeln und „Zurück", ohne dass die beiden Kriterien davor verletzt werden
  (Regel 36; Nachweis: Unit-Test stable-layout.test.js bei 568 × 320).
  (Nachweis: Unit-Test stable-layout.test.js „568 x 320: the six cells and back fit without touching
  the free area“; Gate full grün.)
- [x] In Gasse und Nahansicht bleibt bis hinunter zu 568 × 320 Pixeln im Querformat ein Platz von
  mindestens 44 × 44 Pixeln für den ?-Button frei, den kein anderer Button des Stalls belegt (Regel
  36; Nachweis: Unit-Test stable-layout.test.js und Smoke stable.spec.js bei 568 × 320).
  (Nachweis: Unit-Test stable-layout.test.js und stable-hud.test.js, Smoke stable.spec.js bei 568 ×
  320; Gate full grün.)
- [x] Release 2: Mit dem leeren Inhalt der Stall-Tipps zeigt der Stall keinen ?-Button (Regel 37,
  reduziert bis STA-023; Nachweis: Smoke stable-release2.spec.js).
  (Nachweis: Smoke stable-release2.spec.js „there is no "?" button in the aisle and the close view;
  its place stays free“; Gate full grün.)
- [x] Der Bildschirm ruft die festen Schnittstellen von `stable-help.js` auf, damit STA-023 nur diese
  Datei füllt: `mountButton(slot)` einmal mit dem frei gehaltenen Platz des ?-Buttons, `open(slot)`
  in der Ansicht `help` mit dem Platz für die Tipps, `close()` und Leeren des Platzes beim
  Verlassen dieser Ansicht (Regel 37; Nachweis: Unit-Test stable-places.test.js).
  (Nachweis: Unit-Test stable-places.test.js; Gate full grün.)
- [x] „Reiten" ist grün (Button für das Weitermachen), kein Button des Stalls ist rot, und die
  Schrift auf allen Buttons hat einen Kontrast von mindestens 4,5 : 1. Jeder Button ist an Symbol
  und Beschriftung erkennbar, nicht nur an der Farbe (SRT-Regel 57; Nachweis: Smoke stable.spec.js,
  Blöcke „button labels" in Deutsch und Englisch bei 568 × 320 und 1024 × 768: Symbol, nicht
  abgeschnittene Beschriftung). Ausnahme: Die vier Pfeil-Buttons (44 × 44) tragen nur das Symbol und
  die Beschriftung als `aria-label` und `title`, weil bei 568 × 320 neben „Zurück", Name,
  Bedürfnissen und ?-Platz keine Textbreite frei ist (Entscheidung der Mini-Spec „Pfeile"; vom
  Koordinator bestätigt, siehe „Offene Punkte").
  (Nachweis: Smoke stable.spec.js („"Ride" is green…“, Blöcke „button labels“, „buttons are big
  enough…“); die Ausnahme für die Pfeil-Buttons ist am 2026-12-06 vom Koordinator bestätigt.)
- [x] Alle Buttons, das Antippen der Boxen und das Streicheln sind mit der Maus allein und mit dem
  Finger allein bedienbar; die Tasten (Pfeiltasten, Enter, Esc) kommen am PC nur dazu, wie im
  Abschnitt „Plattform-Ausprägungen" beschrieben (Regeln 4, 7; Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „the stable can be used with a finger alone“ und die Maus-Abläufe
  der übrigen Blöcke; Gate full grün.)

Klang:
- [x] In Gasse, Nahansicht, „Aussehen/Name" und der Wahl nach „Reiten" läuft keine Musik;
  stattdessen ist die leise Stall-Atmosphäre zu hören (Regel 35; Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „stable ambience instead of music; the menu tune is back after leaving“, Unit-Tests `stable-screen.test.js` („declares the stable ambience and no music, once for all views“), audio-wiring.test.js; Gate full grün.)
- [x] Die Stall-Atmosphäre folgt Lautstärke und Stummschaltung der Effekte; der Musik-Regler ändert
  sie nicht (Regel 35; Nachweis: Smoke stable.spec.js).
  (Nachweis: Unit-Test audio.test.js „a lower effects volume changes the channel at once; the
  ambience keeps running“ (Lautstärke), Unit-Test audio.test.js („muted effects, pause and background switch it off; afterwards it starts again“, „the music volume and the music mute change nothing“); Gate full grün.)
- [x] Zurück im Hauptmenü läuft wieder die Menü-Melodie, und die Stall-Atmosphäre ist aus (Regel 35,
  SRT-Regel 51; Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „stable ambience instead of music; the menu tune is back after leaving“; Gate full grün.)

Leistung und Reitplatz:
- [x] Der Stall erscheint auf der beim Reiten erreichten bzw. eingestellten Grafikstufe (Regel 9;
  Nachweis: Unit-Test `stable-screen.test.js` und Smoke graphics-scenes.spec.js).
  (Nachweis: Unit-Test `stable-screen.test.js` („shows the level of the engine and never writes the settings“); eine Stufe für beide Szenen im Browser: Smoke graphics-scenes.spec.js „S2: the automatic neither measures nor changes the level in the second scene“; Gate full grün.)
- [x] Im Stall misst die Automatik nicht und stuft nicht um: Die Grafikstufe ist beim Verlassen des
  Stalls dieselbe wie beim Öffnen, egal wie lange das Kind dort war und wie hoch die Bildrate war
  (Regel 9; Nachweis: Unit-Test scene-slot.test.js und Smoke graphics-scenes.spec.js).
  (Nachweis: Unit-Test scene-slot.test.js (measuresRiding), Smoke graphics-scenes.spec.js „S2: the automatic neither measures nor changes the level in the second scene“ und „S3…“ (langsamer Bildtakt im Stall, Stufe bleibt); Gate full grün.)
- [x] Ist die Bildraten-Anzeige eingeschaltet, zeigt sie Bildrate und Grafikstufe auch im Stall und
  verdeckt dabei keinen Button (Regel 9, SRT-Regel 4; Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „the frame-rate display sits apart from all buttons“ (echte Lage), Unit-Tests stable-layout.test.js und fps-display.test.js („formatFpsText“); Gate full grün.)
- [x] Beim Verlassen des Stalls deckt ein Schleier das Bild sofort, ohne Einblenden. Er blendet erst
  aus, wenn der Reitplatz wieder vollständig aufgebaut ist und das Ziel steht; erst dann erscheint
  das Hauptmenü (Regel 9; Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „the veil stays up until the arena is there; the menu and the ride
  show the arena“; Gate full grün.)
- [x] Nach dem Verlassen des Stalls zeigen das Hauptmenü und das Reiten (Parcours und freier Modus)
  wieder den Reitplatz, vollständig und wie vor dem Stallbesuch. Der Stall oder ein halb aufgebauter
  Reitplatz ist dort nie zu sehen (Regel 9; Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „the veil stays up until the arena is there; the menu and the ride
  show the arena“; Gate full grün.)
- [x] Wird der Stall auf einem anderen Weg geschlossen als über „Zurück", ist danach ebenfalls
  wieder der Reitplatz geladen und zu sehen (Regel 9; Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „"go menu" from the stable shows the arena…“; Gate full grün.)
- [x] Stall und Reitplatz sind nie zugleich geladen: Im Stall liegt nichts vom Reitplatz im
  Grafikspeicher, nach dem Verlassen nichts vom Stall, auch nach mehreren Wechseln hin und her
  (Regel 9; Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „…three round trips give the memory back“; Gate full grün.)

Absturzschutz:
- [x] Geht im Stall die 3D-Darstellung verloren, erscheint über dem Stall eine Hinweis-Ebene mit
  einem Hinweis. Kommt die Darstellung nicht rechtzeitig zurück, zeigt sie „Bitte lade die Seite
  neu" mit einem Button, der die Seite neu lädt, wie im Pausemenü beim Reiten (Regel 10; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-screen.test.js` („shows the note, hides the veil, and the restore keeps view and box“, „without a return the reload button shows after 8 seconds and the veil does not hang“), graphics-lost-overlay.test.js, resilience.test.js; die echte WebGL-Wiederherstellung der Stall-Szene im Browser: Smoke graphics-scenes.spec.js „S3…“; Gate full grün.)
- [x] Geht die 3D-Darstellung verloren, während der Stall geladen wird, erscheint dieselbe
  Hinweis-Ebene statt des Lade-Schleiers. Kommt die Darstellung zurück, öffnet sich der Stall wie
  sonst (Regel 10; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Test `stable-screen.test.js` („a loss while the stable loads shows the note, not the veil; after the return the aisle shows“); im Browser: Smoke graphics-scenes.spec.js „S4: a loss in the middle of a switch is finished after the restore, both ways“; Gate full grün.)
- [x] Schlägt der Aufbau des Stalls fehl oder kommt die Darstellung beim Laden nicht zurück, zeigt
  die Hinweis-Ebene „Bitte lade die Seite neu" mit Button. Das Kind bleibt nie hinter dem
  Lade-Schleier hängen (Regel 10; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Test `stable-screen.test.js` („the stable fails to load: reload note, and a late restore keeps it“), scene-slot.test.js („gives up after the time of the restore watchdog, and works again afterwards“); Gate full grün.)
- [x] Geht die 3D-Darstellung verloren, während beim Verlassen der Reitplatz geladen wird, erscheint
  dieselbe Hinweis-Ebene statt des Schleiers. Kommt die Darstellung zurück, erscheint das Hauptmenü
  mit dem Reitplatz. Schlägt der Aufbau fehl oder kommt sie nicht zurück, zeigt die Hinweis-Ebene
  „Bitte lade die Seite neu" mit Button; das Kind bleibt nie hinter dem Schleier hängen (Regel 10;
  Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-screen.test.js` („a loss while leaving shows the note, and after the restore the menu comes“, „the riding ground fails while leaving: reload note, a late restore keeps it“); im Browser: Smoke graphics-scenes.spec.js „S4…“; Gate full grün.)
- [x] Nach der Wiederherstellung verschwindet die Hinweis-Ebene, und der Stall ist im selben Zustand
  weiter bedienbar: dieselbe Ansicht, dieselbe Box (Regel 10; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Test `stable-screen.test.js` („shows the note, hides the veil, and the restore keeps view and box“: Tasten und Buttons wirken unter der Hinweis-Ebene nicht); Gate full grün.)
- [x] Die Folgen für die Grafikstufe sind dieselben wie beim Reiten: Bei „Automatisch" gilt danach
  „Niedrig" (gespeichert). Ein Verlust im Hintergrund oder kurz nach der Rückkehr zählt nicht (Regel
  10, SRT-Regel 4; Nachweis: Unit-Test quality.test.js und Smoke graphics-scenes.spec.js).
  (Nachweis: Unit-Tests quality.test.js („levelAfterContextLoss“: Vordergrund und Hintergrund), `stable-screen.test.js` („shows the level of the engine and never writes the settings“), crash-guard.test.js (Schonzeit nach der Rückkehr); der Draht in engine.js im Browser: Smoke graphics-scenes.spec.js „S3: a loss in the second scene, then the way back, with the consequences for the level“; Gate full grün.)
- [x] Bei manuell gewählter Stufe über „Niedrig" zeigt die Hinweis-Ebene zusätzlich den Hinweis, die
  Grafik niedriger zu stellen; die Stufe bleibt, wie sie ist (Regel 10, SRT-Regel 4; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-screen.test.js` („adds the hint to lower the graphics only when the engine hands it out“: die gespeicherte Stufe wird nie geschrieben), quality.test.js („a manual level above low stays and the player gets a hint“), graphics-lost-overlay.test.js; im Browser: Smoke graphics-scenes.spec.js „S4…“; Gate full grün.)
- [x] Der Absturzschutz gilt im Stall wie beim Reiten: Wird das Spiel bei offenem Stall unerwartet
  beendet, zählt das beim nächsten Start wie ein Verlust der 3D-Darstellung; normales Schließen und
  ein Ende im Hintergrund zählen nicht (Regel 10, SRT-Regel 4; Nachweis: Smoke stable.spec.js).
  (Nachweis: Smoke stable.spec.js „closing the page hard with the stable open counts as a crash at
  the next start“; normales Schließen und Ende im Hintergrund über denselben crash-guard: Smoke
  graphics-crash.spec.js „a normal reload during the ride is not a crash (pagehide)“, Unit-Test
  crash-guard.test.js „goes clean in the background…“; Gate full grün.)

Prüfzugang für den Einzugs-Schritt:
- [x] Mit eingeschalteten Testhaken lässt sich der Stall mit einem vorgegebenen anstehenden Einzug
  öffnen, wenn im vorbereiteten Spielstand die Bedingung dieser Box vermerkt und die Box noch frei
  ist. Nach dem Ende des Einzugs-Schritts (die Smoke-Datei wartet auf settled) steht das Pferd mit
  den Vorgaben seiner Box in seiner Box, ist gespeichert, und „Aussehen/Name" für dieses Pferd
  erscheint (Regel 26; Nachweis: Unit-Test `stable-screen.test.js` über den Testhaken für den Einstieg).
  (Nachweis: Unit-Tests `stable-screen.test.js` („a met condition with a free box moves a horse in with the defaults and opens the editor“), stable-flow.test.js (Editor für die Box des Einzugs), `stable-service.test.js` („moveIn gives the box its default horse in the basic state“); Gate full grün.)
- [x] Release 2: Der Einzugs-Schritt wird mit dem leeren bzw. von STA-022a gefüllten Inhalt des
  Einzugs ohne Animation sofort abgeschlossen; es erscheint kein Text des Einzugs (Regel 26,
  reduziert bis STA-022b; Nachweis: Smoke stable-release2.spec.js über den Testhaken für den
  Einstieg).
  (Nachweis: Smoke stable-release2.spec.js „the move-in step ends at once: no animation, no text,
  the editor follows“; Gate full grün.)

Prüfzugang für Browser-Tests:
- [x] Mit eingeschalteten Testhaken gibt der Stall an, ob das Spiel gerade eine Bewegung ausführt:
  während einer Kamerafahrt, einer Reaktion des Pferdes, eines vom Spiel ausgeführten Strichs, eines
  Ablaufs, eines Einzugs und des Sattelns ja, sonst nein. Ruhe-Bewegungen der Pferde, ein gehaltener
  Huf und trocknendes Fell zählen nicht als Bewegung. Die Browser-Tests warten darauf statt auf
  feste Zeiten. Für Ablauf, Einzug und Satteln wird das hier mit vorgegebenen Angaben der
  Stall-Szene geprüft (Regeln 4, 23; Nachweis: Unit-Test `test-hooks.test.js` (`snapshotStable` mit
  vorgegebenen Angaben: Ablauf, Einzug, Satteln) und Unit-Test `stable-scene.test.js` (Kamerafahrt)).
  (Nachweis: Unit-Test test-hooks.test.js (snapshotStable: Ablauf/Satteln über runPlaying, Einzug, Pflege, Hand, „is not settled with a camera glide“), `stable-scene.test.js` („setFocus > glides to the aisle shot… and tells when it arrives“); Gate full grün.)
- [x] Mit eingeschalteten Testhaken nennt der Stall je Pferd Box, Name, Größe und offene Bedürfnisse
  und gibt an, ob das Pferd gesattelt ist, ob seine Decke zu sehen ist, ob sein Fell nass ist und
  welchen Huf es gehoben hat. Die Angaben stimmen mit Bild und Spielstand überein; Sattel, Decke
  unter dem Sattel, nasses Fell und gehobener Huf werden hier mit vorgegebenen Angaben der
  Stall-Szene geprüft (Regeln 15, 19, 22, 28; Nachweis: Unit-Test `test-hooks.test.js`
  (`snapshotStable` mit vorgegebenen Angaben: Sattel, Decke, Nässe, Huf) und Unit-Test `stable-screen.test.js` (Felder gegen den Spielstand)).
  (Nachweis: Unit-Test test-hooks.test.js „reports the fields of the screen and the scene“ und „stays settled with a raised hoof, a wet coat…“, `stable-screen.test.js` („opens in front of the selected box and shows the horses“: Felder gegen den Spielstand); Gate full grün.)
- [x] Mit eingeschalteten Testhaken nennt der Stall je Box, in welchem Zustand sie ist, ob Heu in
  der Krippe liegt und wie voll die Tränke ist. Die Angaben stimmen mit dem Bild überein (Regeln 15,
  21; Nachweis: Unit-Test `stable-screen.test.js`).
  (Nachweis: Unit-Tests `stable-screen.test.js` („opens in front of the selected box and shows the horses“), test-hooks.test.js (snapshotStable); Gate full grün.)
- [x] Mit eingeschalteten Testhaken nennt der Stall alle sichtbaren Buttons mit Kennung, Lage und
  Größe auf dem Bildschirm und der Angabe „ausgegraut", auch die von „Aussehen/Name", sowie die
  Lage der Anker jeder Box auf dem Bildschirm: Schild, Tür, Krippe, Tränke, Boden der Box, Maul und
  Streichel-Stelle (Regel 36; Nachweis: Unit-Test `stable-screen.test.js`; in „Aussehen/Name" stehen die 7
  Fell- und 4 Abzeichen-Buttons als `coat-<Wert>` und `marking-<Wert>` im Testhaken, Review-Runde 2).
  (Nachweis: Unit-Tests `stable-screen.test.js` („has the anchors of the scene and its own buttons back, prev and next“), `appearance-editor.test.js` („offers horse and pony, seven coats and four markings with stable ids“: coat-/marking-Kennungen); Gate full grün.)

Sprache und Grenzfälle:
- [x] Alle Texte des Stalls gibt es auf Deutsch und Englisch; sie erscheinen in der eingestellten
  Sprache. Ein Pferd ohne eigenen Namen zeigt den Vorgabe-Namen der eingestellten Sprache
  (SRT-Regeln 6, 43; Nachweis: Unit-Test der i18n-Vollständigkeit und `stable-screen.test.js`).
  (Nachweis: Unit-Tests i18n/stable.test.js („de and en have the same keys“, „the buttons and the editor title read as the child sees them in each language“) und i18n.test.js, `stable-screen.test.js` („German labels from the start…“, „a language change updates the signs and the buttons“); Gate full grün.)
- [x] Kann das Gerät oder der Browser kein 3D darstellen, erscheint wie bisher beim App-Start der
  Hinweis statt der ganzen App; der Stall ist dann nicht erreichbar, wie im Grenzfall „Kein 3D
  möglich" beschrieben (SRT-Regel 7; Nachweis: Unit-Tests `main.test.js` und `notices.test.js`).
  (Nachweis: Unit-Test `main.test.js` („start without WebGL (rule 7)“: „shows only the "no 3D" notice and no menu“; die Entscheidung liegt in `main.js`), Unit-Test `notices.test.js` („renderNo3dNotice (rule 7)“); Gate full grün.)

## Offene Punkte
Aus Review-Runde 1, nicht blockierend (Abnahme der Optik durch Zoe am Tablet):
- ~~Pfeil-Buttons ohne sichtbare Beschriftung (siehe Akzeptanzkriterium „Symbol und Beschriftung"):
  Koordinator bestätigt die Ausnahme oder verlangt eine sichtbare Kurz-Beschriftung (dann
  Layout-Änderung der oberen Leiste).~~ erledigt vor 2026-12-09 (Nachweis: Ausnahme bestätigt, Koordinator 2026-12-06, siehe den Punkt „Die Pfeil-Buttons bleiben nur Symbol“ unten)
- ~~Die Beschriftungen der sieben Buttons der Nahansicht sind klein; bei 1024 × 768 wäre Platz für
  größere Schrift und Buttons (Werte im Anhang der Mini-Spec).~~ erledigt 2026-12-09 (Nachweis: Unit-Test `stable-layout.test.js` „the cells are 64 px, and 80 px from a window of 650 x 900 (tablet, either orientation)“; Schrift 13 px in `stable.css`; Optik am Tablet nimmt Zoe ab)
- ~~Die Bedürfnis-Symbole „Durst" (ein Tropfen) und „Verschwitzt" (zwei Tropfen) sehen sich ähnlich,
  das Symbol „Hunger" wirkt eher wie eine Krone als wie Heu (Geschmacksfrage; die Symbole werden in
  den Stall-Tipps, STA-023, wieder verwendet).~~ erledigt 2026-12-09 (Nachweis: Unit-Test `stable-icons.test.js` „the four need symbols are different from each other and from hay and water“; Durst = Eimer mit Wasser, Verschwitzt = Pferdekopf mit Schweißperlen, Hunger = Heuballen)
- ~~Das Streicheln per Button ist kurz (ein Hin- und Rückweg, Dauer im Anhang der Mini-Spec) und die Sprechblase sitzt über
  der Streichel-Stelle; zwei bis drei Striche je Tipp wären sichtbarer (Option `strokes`).~~ erledigt 2026-12-09 (Nachweis: `PET_BUTTON_STROKES = 2` in `stable-screen.js`; die Blase sitzt jetzt über dem Kopf: Unit-Test `bubble-place.test.js`).
- Der Name auf dem Schild schneidet lange Namen bei großen Fenstern ab, bei kleinen nicht (Runde 2:
  Breite jetzt in `em`, mit der Schrift skaliert); Optik am Tablet prüfen. (Teil a erledigt vor 2026-12-09: Breite in `em`, `stable.css` `.box-sign`) – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Die Bedürfnis-Symbole sind für ein Kind klein; bei breiten Fenstern wäre Platz für größere
  (Werte im Anhang der Mini-Spec).~~ erledigt 2026-12-09 (Nachweis: `stable.css` (Symbole ab 800 px Breite größer) und `stable-layout.test.js` „the row of need symbols is 28 px high from 800 px width and stays above the free area“)
- `main.css`: `.layer-scene canvas[hidden]` blendet die Szenen-Fläche aus, solange keine
  Frame-Schleife läuft; dadurch zeigt das Hauptmenü nach einem Ritt den Himmel statt des letzten
  Reit-Bildes (sichtbare Änderung, Zoe am Tablet prüfen). – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Nicht als Browser-Test belegt (mittel, Runde 2): normales Schließen und Ende im Hintergrund zählen
  nicht als Absturz (gilt über den Seiten-Lebenszyklus von crash-guard), Stall-Atmosphäre folgt der
  Effekt-Lautstärke (nur Stummschaltung geprüft), Tipp direkt auf das Pferd (geprüft ist das Brett
  bzw. das Schild).~~ erledigt vor 2026-12-09 (Nachweis: `audio.test.js`, `src/application/crash-guard.test.js`, `tests/smoke/graphics-crash.spec.js`, `pick-math.test.js`)
- ~~Das Schild einer freien Box überlappt bei kleinen Fenstern den Türriegel bzw. das Halfter der
  Nachbarbox; ein kleiner senkrechter Versatz oder eine kleinere Maximalbreite würde helfen.~~ erledigt 2026-12-09 (Nachweis: Unit-Test `box-signs.test.js` „signLift“ und „places a sign at its projected anchor“; Schild freier Boxen sitzt 12 px höher; Optik am Tablet nimmt Zoe ab)

Nach Review-Runde 3 (letzte erlaubte Runde, 2026-12-07) blieben 2 blockierende Befunde (major)
offen; Entscheidung des Koordinators siehe „Koordinator-Entscheid 2026-12-06" unten. Beide sind
in einer Abschlussrunde behoben:
- ~~major (Optik): Der Bedingungs-Text freier Boxen wird auf Deutsch mit Auslassungszeichen
  abgeschnitten, je größer das Fenster, desto mehr (feste Höchstbreite von `.box-sign.is-free` in
  `stable.css`, Schrift wächst mit der Fensterbreite). Das Kind kann die Bedingung der Box nicht
  lesen; deshalb ist das Kriterium „Jede freie Box … zeigt … einen kurzen Text mit genau ihrer
  Bedingung" nicht abgehakt. Der Smoke-Block „a free box shows its condition…" prüft nur die
  Textlänge und erkennt das Abschneiden nicht. Behoben: Der Text bricht auf eine zweite Zeile um; neuer Smoke prüft das Abschneiden.~~ erledigt vor 2026-12-09 (Nachweis: Smoke `stable.spec.js` „the condition texts of free boxes are not clipped“)
- ~~major (Standards): `tests/smoke/stable.spec.js` legt im Block zu „Aussehen/Name" die genaue Liste
  der Buttons fest, und `checkAll` im Kontrast-Block sucht jede nicht als `coat-`/`marking-`
  benannte Kennung über `data-stable-button`. Sobald STA-017 die Größen-Buttons ergänzt, wird der
  Smoke rot, und STA-017 darf `stable.spec.js` nicht ändern (Datei-Ownership). Behoben: Der Smoke prüft nur noch, dass die Buttons dieses Tickets enthalten sind und die Regeln einhalten.~~ erledigt vor 2026-12-09 (Nachweis: `stable.spec.js` prüft nur noch Teilmengen der Buttons; die Wahl-Buttons `coat-`, `marking-` und `size-` sind ausgenommen)

Aus Review-Runde 3, nicht blockierend:
- ~~Behoben in der Abschlussrunde: SRT-Regel 43 trägt den Satz zur Größe (Pferd oder Pony).~~ erledigt vor 2026-12-09 (Nachweis: Regel 43 des Konzepts trägt den Satz zur Größe (Pferd oder Pony))
- ~~medium: Drei Kriterien nannten nur `stable.spec.js` als Nachweis, die Smoke deckt sie aber nur
  teilweise (Lautstärke der Atmosphäre, normales Schließen und Ende im Hintergrund, Tipp direkt
  auf das Pferd); beim Abhaken sind die tatsächlichen Nachweise ergänzt (audio.test.js,
  crash-guard.test.js, graphics-crash.spec.js, pick-math.test.js).~~ erledigt vor 2026-12-09 (Nachweis: die tatsächlichen Nachweise sind bei den Kriterien ergänzt: `audio.test.js`, `crash-guard.test.js`, `graphics-crash.spec.js`, `pick-math.test.js`)
- ~~medium: Die Buttons der festen Dateien (z. B. „Zurück" und die Wahl-Buttons in
  „Aussehen/Name") umgehen die Eingabe-Sperre unter Schleier und Hinweis-Ebene; mit Tastatur-Fokus
  auf „Zurück" führt Enter während eines Verlusts danach in die Nahansicht statt in
  „Aussehen/Name".~~ erledigt 2026-12-09 (Nachweis: Unit-Test `stable-screen.test.js` „the buttons of the fixed files (editor back) do nothing under the veil or after a loss“; HUD `inert` plus Capture-Sperre in `stable-screen.js`).
- ~~medium: Der Smoke zum Einzug prüft nicht, dass „Aussehen/Name" für die Box des Einzugs offen ist
  (belegt ist es im Unit-Test stable-flow.test.js).~~ überholt 2026-12-09 (Browser-Test-Regel vom 2026-12-08; Einzug und „Aussehen/Name“ belegt der Unit-Test `stable-flow.test.js`)
- ~~minor: Der Smoke „automatic graphics… slow frame feed" kann nicht fehlschlagen, weil die
  gefütterte Zeit unter Schonzeit plus Messfenster bleibt; der echte Beleg ist measuresRiding in
  scene-slot.test.js.~~ überholt 2026-12-09 (der Smoke „automatic graphics… slow frame feed“ existiert nicht mehr; Beleg `measuresRiding` in `scene-slot.test.js`)
- ~~minor: Der Browser-Check „nichts Rotes, keine Animation, kein Ausrufezeichen" läuft mit einem
  Pferd ohne Bedürfnisse, also ohne angezeigte Bedürfnis-Symbole.~~ erledigt 2026-12-09 (Nachweis: `stable.spec.js` „nothing red, no animation“ läuft mit einem Pferd mit allen vier Bedürfnissen und prüft, dass die vier Symbole in der Seite stehen).
- ~~minor: Die Fakten von `stableEnter` gelten nur für den Einstieg, nicht für die folgenden
  Ereignisse (ein zweiter anstehender Einzug geht verloren).~~ erledigt 2026-12-09 (Nachweis: Unit-Test `stable-screen.test.js` „the facts of an entry (test hook) stay in force until the next entry“; `occupied` und `helpSeen` gelten bis zum nächsten Einstieg, `pending` und `selectedBox` nur für den Einstieg, damit der Einzug nicht erneut startet; JSDoc in `test-hooks.js`; ein Einzug, der erst bei offenem Stall anfällt, geht nicht verloren: Unit-Test `stable-screen.test.js` „a move-in that becomes pending while the stable is open“, die Fakten `pending` liest der Stall bei jedem Ereignis frisch aus dem Spielstand).
- ~~minor: Jede feste Datei bekommt das ganze `deps`-Objekt einschließlich `settings`, obwohl der
  Vertrag `settings` nur den Stall-Tipps gibt.~~ erledigt 2026-12-09 (Nachweis: `stable-screen.js` übergibt `settings` nur an `createStableHelp`; die Unit-Tests der festen Dateien laufen ohne `settings`).
- ~~minor: Die bisherigen offenen Punkte nennen Pixel- und Zeitwerte im Ticket-Text; sie gehören in
  den Anhang der Mini-Spec.~~ erledigt 2026-12-09 (Nachweis: die Werte stehen im Anhang der Mini-Spec `docs/specs/pferdestall/STA-016a-stall-bildschirm.md`, „Werte aus den Offenen Punkten“; die Punkte oben nennen keine Zahlen mehr).
- ~~nitpick: `entry.setDisabled(def.disabled)` wird in `stable-hud.js` zweimal hintereinander
  aufgerufen; die Liste der vier Auswahl-Kennungen steht doppelt (stable-hud.js und
  stable-screen.js).~~ erledigt 2026-12-09 (Nachweis: `stable-hud.js` ruft `setDisabled` einmal auf; `SELECTIONS` wird aus `stable-hud.js` exportiert und von `stable-screen.js` genutzt).
- ~~nitpick: Der Testhaken `horseSize()` hat keinen Nutzer mehr.~~ erledigt vor 2026-12-09 (Nachweis: `horseSize()` wird in `tests/smoke/stable-ride.spec.js` und `tests/smoke/stable-overall.spec.js` benutzt)

Koordinator-Entscheid 2026-12-06 (Abschlussrunde nach Erreichen der Obergrenze von 3 Review-Runden):
- ~~Die beiden major-Befunde (Abschneiden des Bedingungs-Texts freier Boxen; Smoke-Bindung an die
  genaue Button-Liste) werden in einer letzten Runde behoben. Nachweise: Smoke stable.spec.js
  „the condition texts of free boxes are not clipped“ (568 × 320 und 1280 × 800, Deutsch und
  Englisch) und die Teilmengen-Prüfung im Block „Look/Name“ bzw. im Kontrast-Block.~~ erledigt vor 2026-12-09 (Nachweis: Smoke `stable.spec.js` „the condition texts of free boxes are not clipped“ und die Teilmengen-Prüfung; Entscheidung im Ticket-Text)
- Die Pfeil-Buttons bleiben nur Symbol mit `aria-label` und `title`: bei 568 × 320 ist kein Platz
  für eine sichtbare Beschriftung. Ausnahme bestätigt.
- Stand 2026-12-09: Was von den Punkten oben nicht abgehakt ist, bleibt offen (Geräteprüfung durch
  Zoe, siehe Abnahme-Liste); die abgehakten sind erledigt. SRT-Regel 43 trägt jetzt den Satz zur
  Größe (medium behoben).

- Koordinator-Entscheid 2026-12-07, Ergebnis der QA der Abschlussrunde (nicht blockierend, offen):
  - ~~medium: `overflow-wrap: anywhere` am Bedingungstext freier Boxen darf ein langes Wort mitten im
    Wort trennen, wenn die Schrift des Geräts breiter ist („Auszeichnungen"); die neue Smoke erkennt
    das nicht. Auf Zoes Tablet prüfen; sonst Umbruch nur zwischen Wörtern und Breite in em.~~ erledigt 2026-12-09 (Nachweis: `stable.css` `.box-sign.is-free .box-sign-text` mit `overflow-wrap: break-word; hyphens: auto`; Smoke stable.spec.js „the condition texts of free boxes are not clipped“ läuft weiter; Optik auf Zoes Tablet)
  - ~~minor: Die Breite des Schilds freier Boxen ist fest, die Schrift wächst mit dem Fenster; auf
    großen Bildschirmen bricht auch ein kurzer Text um.~~ erledigt 2026-12-09 (Nachweis: `stable.css` `.box-sign.is-free` mit `max-width: 13em`)
  - ~~minor: Die Kontrast-Prüfung überspringt still Buttons ohne Stall-Attribut; ein eigener Button
    dieses Tickets ohne Attribut fiele dort nicht mehr auf.~~ erledigt 2026-12-09 (Nachweis: `stable.spec.js` „"Ride" is green with enough contrast …“: `checkAll` erwartet für jeden Button des Schnappschusses genau ein Element mit `data-stable-button`, außer den Wahl-Buttons `coat-`, `marking-` und `size-`).

Nachträge 2026-12-09 (Prüfung der Nachweise):
- ~~Die drei Release-2-Kriterien („Release 2: …“ ausgegraut, kein ?-Button, Einzug ohne Animation) haben
  keinen Test des reduzierten Zustands mehr: `tests/smoke/stable-release2.spec.js` ist gelöscht (Commit 838298a), und
  STA-018 bis STA-020, STA-022b und STA-023 haben die Zustände im Spiel aufgehoben. Der Mechanismus
  („nicht verfügbar“ ist ausgegraut und öffnet nichts) ist durch Unit-Tests belegt (`stable-screen.test.js` › „an unavailable selection is greyed out and opens nothing“, `stable-hud.test.js` › „the place of "?" exists in the aisle and the close view only“, `move-in.test.js`); der
  Zustand „alle vier Auswahlen leer“, „kein ?-Button mit leerem Inhalt“ und „Einzug ohne Animation“
  ist im Endstand nicht mehr erreichbar und wird nicht mehr geprüft.~~ überholt 2026-12-09 (die Release-2-Zustände sind nicht mehr erreichbar; der Mechanismus ist durch Unit-Tests belegt: `stable-screen.test.js`, `stable-hud.test.js`, `move-in.test.js`)

Rückmeldung der Spielerin 2026-12-10: Die Werkzeug-Symbole (Striegel, Wurzelbürste, Kardätsche, Schwamm,
Mähnenkamm, Hufkratzer) hätten wenig mit dem echten Werkzeug zu tun. Neu gezeichnet am 2026-12-10
(Nachweis: Unit-Test `stable-icons.test.js`, Abschnitt „grooming tools"; Vorher-Nachher-Blatt als PNG im
PR; Optik und Unterscheidbarkeit der Umrisse nimmt Zoe am Tablet ab; der Test prüft nur, dass kein Pfad doppelt vorkommt). Recherche (Quellen: pferdchen.org „Putzzeug", equusvitalis.de „Kleines
Putz-ABC", cavallo.de „4 Bürsten für Pferde im Test", Horse Illustrated „Guide to Grooming Tools",
statelinetack.com „Horse Grooming Kit Essentials", hoovesandpaws.com „Horse Grooming Brushes Guide"):
- Gummistriegel: Gummi mit Noppen/Zähnchen in Ringen, Handschlaufe auf dem Rücken; löst Schmutz und Haar.
  Symbol: runde blaue Scheibe mit gestrichelten Ringen.
- Wurzelbürste: kräftige, lange, steife Borsten, Holz- oder Kunststoffrücken; für groben Schmutz.
  Symbol: kurzer Holzrücken mit Griffmulde, hoher Block heller Borsten mit unebener Kante.
- Kardätsche: meist ovale Naturborsten-Bürste mit Holzboden und Lederschlaufe, dicht und weich.
  Symbol: flaches Oval mit Lederschlaufe, dichte dunkle kurze Borsten.
- Schwamm: poröser gelber Block, für Augen, Maul und Nüstern. Symbol: Block mit Poren und Wassertropfen.
- Mähnenkamm: Kunststoff oder Metall, lange, weit stehende Zähne. Symbol: Rücken mit fünf langen Zähnen.
- Hufkratzer: Metallhaken mit Griff (oft mit Hufpinsel). Symbol: Griff, Metallschaft mit Haken, Pinselchen.
- Behoben 2026-12-10: Der Helfer `line` in `stable-icons.js` ignorierte eine eigene Strichfarbe
  (`stroke="#…"`); er übernimmt sie jetzt. Dadurch zeigen Wasser, Decke an/ab, Pflege und Putzen die
  vorgesehenen hellen Striche, und die Führleine bei „Trockenführen" ist braun (Nachweis: Unit-Test
  `stable-icons.test.js`, „no element repeats an attribute").
- Offen, Optik (Zoe beurteilt am Tablet): Beim Hufkratzer ist der Haken bei der Symbolgröße klein und
  kann wie ein Schraubenschlüssel wirken; das kleine Bürstchen am Griff ist kaum zu sehen.

## Links
- Konzept: [../concept.md](../concept.md) Regeln 1, 4, 5, 6, 7, 8, 9, 10, 15, 20, 23, 26, 28, 30,
  32, 34, 35, 36, 37 (Regeln 19, 21 und 22 nur für die Felder des Testhakens); Abschnitte
  „Grenzfälle",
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
  Stall-Dienst), STA-013a (Stall-Pferde, Kamera, Bestand, Streichel-Stelle), STA-014a (Zeiger und
  Box-Treffer)
- Gleiche Welle (Release 2): STA-025a, STA-025b, STA-013a und STA-014a (Vorgänger), STA-017,
  STA-021, STA-022a
- Nachfolger: STA-016b (Streicheln mit der Hand), STA-017 („Aussehen/Name"), STA-018 (Füttern und
  Tränken), STA-019 (Putzen), STA-020 (Box und Nach dem Ritt), STA-021 (Reiten), STA-022a und
  STA-022b (neue Pferde), STA-023 (Stall-Tipps, füllt `stable-help.js`), STA-024 (Abschluss)
- Herkunft: Teil a von STA-016 (Umplanung 2026-12-06)
- Verwandt: STA-002 (Wirkung der Pflege, Liste der Reaktionen), STA-010 (Glanz, Zeichen am Pferd),
  STA-011 (Bewegungen der Reaktionen, ab Release 3), STA-012 (Stall-Szene), STA-025b
  (Namensschild-Brett),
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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [x] Quality Gates grün, Review ohne blocker/major
  (Koordinator 2026-12-07: QA der Abschlussrunde ohne blocker/major; alle fünf Gates grün.)
- [x] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

---
id: STA-017
title: Aussehen/Name – Größe wählen, Vorgaben nach dem Einzug bestätigen
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016a, STA-009, STA-010]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Das Kind gestaltet jedes Pferd
selbst: Name, Größe (Pferd oder Pony), Fellfarbe und Kopfabzeichen. Neue Pferde ziehen mit festen
Vorgaben ein; das Kind sieht sie direkt nach dem Einzug und kann sie ändern.

Welle 3 laut Architektur (Release 2), nach STA-016a. Für das Kind sichtbar.

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen): STA-016 und STA-022 sind
je in zwei Tickets geteilt. Dieses Ticket baut auf STA-016a auf (Stall-Bildschirm mit
„Aussehen/Name", Testhaken) und gehört zu Release 2; im Spiel erreichbar ist die Fassung „nach dem
Einzug" mit STA-022a (Einzug ohne Animation), den Einzug als Ablauf zeigt STA-022b. Umfang und
Akzeptanzkriterien dieses Tickets bleiben gleich; Verweise sind auf die neuen Tickets umgestellt.
Zum Pflichtumfang von Release 2 gehört dieses Ticket, weil in Release 2 verdiente Pferde einziehen
(STA-022a) und Regel 26 danach „Aussehen/Name" mit den Vorgaben und „Weiter" verlangt. Auf dem
längsten Weg liegt es nicht: Die Kette dieses Ticket → STA-022a läuft parallel zu STA-021
(Architektur „Umsetzungswellen und Datei-Ownership", Review-Runde 1 der Umplanung).

| | Ist (nach STA-016a) | Soll |
| --- | --- | --- |
| Umfang von „Aussehen/Name" | Name, Fellfarbe (7), Kopfabzeichen (4) je Pferd | zusätzlich Größe: Pferd oder Pony |
| Vorschau | Fellfarbe und Abzeichen sofort am Pferd in der Box | auch die Größe sofort am Pferd in der Box |
| Kleine Fenster | die Liste der Wahl-Buttons darf scrollen; „Zurück", Namensfeld und das ganze Pferd bleiben sichtbar | gilt genauso mit den Buttons der Größe und mit „Weiter" |
| Fassungen | nur eine Fassung, mit „Zurück" | zusätzlich die Fassung „nach dem Einzug": Vorgaben der Box vorgewählt, statt „Zurück" nur „Weiter" |

Bis zu diesem Ticket zeigt „Aussehen/Name" nur eine Fassung. Nach dem Einzugs-Schritt, der bis
STA-022a nur über den Testhaken erreichbar ist, setzen dort „Zurück" und Esc die Reihenfolge der
Navigation fort (Zwischenstand aus STA-016a). Die Fassung „nach dem Einzug" liefert dieses Ticket.

Das Pony selbst (Körperbau) liefert STA-009, die Fellfarben am Stall-Pferd liefert STA-010. Den
Moment des Einzugs davor (Pferd kommt in seine Box) zeigt erst STA-022b.

Prüfweg für die Fassung „nach dem Einzug": Im Spiel ist sie erst mit STA-022a erreichbar, weil
STA-016a den Einstieg direkt zum Ziel führt. Bis dahin wird sie über den Testhaken
`__zhfTest.stableEnter(entry, facts)` geprüft (nur mit `?testhooks`, Architektur „Oberfläche"). Der
Prüfweg nutzt einen vorbereiteten Spielstand: Die Bedingung einer Box ist dort vermerkt, und diese
Box ist noch frei. Der Testhaken startet den Stall mit diesem anstehenden Einzug; `facts.pending`
nennt nur solche Boxen. STA-016a schließt den Einzugs-Schritt ohne Animation sofort ab (im Spiel ab
STA-022a) (`move-in.js` mit leerem Inhalt) und legt das Pferd an; danach erscheint „Aussehen/Name"
für dieses Pferd.

Datei-Ownership laut Architektur: `appearance-editor.js` legt STA-016a an (Welle 3, vor diesem
Ticket, eine Fassung); danach ändert nur dieses Ticket die Datei. In `i18n/stable.js` (Datei seit
STA-001) und `styles/stable.css` hat STA-016a für jedes spätere Ticket einen eigenen Abschnitt
angelegt; dieses Ticket ergänzt nur seinen Abschnitt. `stable-screen.js`, `platform/test-hooks.js`
und die Smoke-Datei `tests/smoke/stable.spec.js` gehören STA-016a und bleiben unverändert; dieses
Ticket legt eine eigene Smoke-Datei an. Fehlt an einer festen Schnittstelle doch etwas, gilt die
Zusatz-Regel der Architektur („Feste Schnittstellen"): nur additiv erweitern, im Bericht nennen,
in der Architektur nachtragen; ein weiteres Symbol liegt dann in der eigenen Datei dieses Tickets.

## Ziel
Das Kind bestimmt bei jedem Pferd auch die Größe und sieht die Wahl sofort am Pferd. Bei einem neuen
Pferd bestätigt es die Vorgaben mit einem Tipp auf „Weiter" oder ändert sie vorher.

## Scope
- In:
  - Regel 11: Name, Größe, Fellfarbe und Kopfabzeichen je Pferd wählen und jederzeit ändern. Neu in
    diesem Ticket ist die Größe.
  - Regel 12 (Teil): Das Pony ist in „Aussehen/Name" sofort am Pferd in der Box zu sehen.
  - Regel 26 (Teil): „Aussehen/Name" nach einem Einzug zeigt die Vorgaben, hat nur „Weiter", Esc
    wirkt wie „Weiter", die angezeigten Werte werden übernommen.
  - Regel 27: Der Vorgabe-Name folgt der Sprache; ein unveränderter Vorgabe-Name ist kein eigener
    Name.
  - Regel 7 (Teil): „Zurück" aus „Aussehen/Name" und die Ausnahme nach einem Einzug.
  - Regel 36 (Teil): Wahl-Buttons mindestens 44 × 44 Pixel. Bei kleinen Fenstern scrollt nur die
    Liste der Wahl-Buttons; „Zurück" bzw. „Weiter", das Namensfeld und das ganze Pferd bleiben
    sichtbar. Das gilt auch mit den Buttons der Größe und in der Fassung „nach dem Einzug".
  - Module laut Architektur: `src/adapters/ui/screens/stable/appearance-editor.js` (aus STA-016a;
    hier kommen die Wahl der Größe und der Modus `afterMoveIn` neben `edit` dazu). Gespeichert wird
    über `setHorseAppearance` und `renameHorse` aus `src/application/stable-service.js`. Die Größe
    erscheint am Stall-Pferd auf demselben Weg wie Fellfarbe und Abzeichen in STA-016a: Nach der
    Änderung wird der Bestand nachgeführt (`setRoster`, STA-013a); die Szene setzt daraus Größe und
    Standposition. Die Ansicht folgt dem Zustand `editor` mit `editorMode` aus
    `src/application/stable-flow.js`; „Weiter" meldet `editorDone`, Esc (`back`) wirkt in diesem
    Modus genauso (Navigation aus STA-003). Das freie Rechteck für das Pferd kommt aus
    `stable-layout.js` (STA-016a).
  - Im Stall-Bildschirm ändert dieses Ticket nur `appearance-editor.js`. Die Fassung aus STA-016a
    bekommt über ihre feste Schnittstelle (Architektur „Feste Schnittstellen", angelegt von
    STA-016a) schon, was beide Fassungen brauchen: die Box, das Lesemodell des Pferdes, den
    Stall-Dienst, die Navigation (Zustand lesen, auch `editorMode`; Ereignisse senden, auch
    `editorDone`), das Nachführen des Bestands und den Platz für ihre Bedienelemente. „Zurück" in
    „Aussehen/Name" legt `appearance-editor.js` selbst in diesem Platz an (seit STA-016a, mit
    Kennung), nicht das HUD des Bildschirms; das HUD zeigt in der Ansicht `editor` keine eigenen
    Buttons (STA-016a): kein „Zurück", keine Pfeile, keine sieben Buttons, kein Platz für den
    ?-Button. In der Fassung „nach dem Einzug" legt dieses Ticket dort statt „Zurück" den Button
    „Weiter" an. Auch die Buttons der Größe legt dieses Ticket in diesem Platz an. Jeder Button
    bekommt eine Kennung; nur so erscheint er im Testhaken (`buttons`).
  - Texte und Styles: Texte `stable.editor.size` und `stable.editor.continue` (DE und EN; Namen nach STA-016a, siehe Mini-Spec) im eigenen Abschnitt von `i18n/stable.js`;
    die Bezeichnungen der Größen (`size.horse`, `size.pony`) gibt es seit STA-001. Styles für die
    Buttons der Größe und für „Weiter" im eigenen Abschnitt von `styles/stable.css`.
  - Eigene Smoke-Datei `tests/smoke/stable-appearance.spec.js`: Größe wählen aus der Nahansicht;
    Fassung „nach dem Einzug" über den Testhaken `__zhfTest.stableEnter` mit vorbereitetem
    Spielstand (siehe Kontext); 568 × 320 Pixel. Die Smoke-Datei wartet auf die Ansicht
    „Aussehen/Name" über den Zustand des Testhakens (`view` in `__zhfTest.stable()`), nicht auf eine
    feste Zeit. So bleibt sie gültig, wenn STA-022b den Einzugs-Schritt mit der Animation füllt.
    Nach einem Wechsel der Größe wartet sie auf `settled` (Kamerafahrt beendet). Name und Größe des
    Pferdes liest sie aus `horses`.
- Out:
  - Einzugs-Moment (Pferd kommt in seine Box, Freude), Ankündigung, Zeichen am Menü-Eintrag und die
    Reihenfolge beim Öffnen des Stalls im Spiel (Regeln 8, 26): STA-022a (Reihenfolge, Einzug ohne
    Animation) und STA-022b (Einzugs-Moment, Ankündigung, Zeichen).
  - Der Einzug gilt mit seinem Beginn als geschehen und gespeichert (Regel 26): STA-003
    (Navigation), STA-022a (im Spiel).
  - Testhaken `__zhfTest.stable()` (mit `view`, `settled` und `horses`) und `__zhfTest.stableEnter`
    sowie der ohne Animation sofort abgeschlossene Einzugs-Schritt, der das Pferd anlegt und
    speichert (`move-in.js` mit leerem Inhalt): STA-016a. Einzug im Spiel (füllt `move-in.js`):
    STA-022a, Animation des Einzugs: STA-022b.
  - Was nach „Weiter" folgt (nächster anstehender Einzug, danach das Ziel des Einstiegs, Regeln 8,
    26): Navigation aus STA-003, im Spiel sichtbar mit STA-022a.
  - Tastatur des Stall-Bildschirms, auch Esc im Namensfeld (Regeln 7, 26): STA-016a. Dieses Ticket
    prüft Esc für „Weiter".
  - Liste der Wahl-Buttons, die bei kleinen Fenstern scrollt, mit dem bisherigen Umfang (Regel 36):
    STA-016a.
  - Abschnitte für dieses Ticket in `i18n/stable.js` und `styles/stable.css` anlegen;
    `tests/smoke/stable.spec.js`: STA-016a.
  - Körperbau des Ponys (Regel 12): STA-009. Kamera-Ausschnitt und Standposition in der Box nach
    einem Wechsel der Größe (Regeln 12, 36): STA-013a (Standposition je Größe aus dem Layout,
    STA-012). Abstände, Kamera und Reiter-Sicht des Ponys beim Reiten (Regeln 12, 13, 30): STA-015.
  - Darstellung der 7 Fellfarben und der Abzeichen am Stall-Pferd (Regel 11): STA-001 (Farben),
    STA-010 (Falbe mit Aalstrich und dunklen Beinen).
  - Namensfrage beim ersten Start, Speicherformat, Vorgabe-Name im Spielstand (Regeln 27, 32,
    SRT-Regel 43): STA-007.
  - Stall-Atmosphäre in „Aussehen/Name" (Regel 35), Name des gewählten Pferdes in der Begrüßung
    (Regel 30): STA-016a.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle und der Abschnitt „Oberfläche" der
Architektur. „Aussehen/Name" ist eine Ansicht des Stall-Bildschirms: Das Pferd steht weiter in
seiner Box und dient als Vorschau.

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| „Aussehen/Name", aus der Nahansicht geöffnet | das ganze Pferd in seiner Box; Namensfeld mit dem aktuellen Namen; Liste der Wahl-Buttons: Größe (Pferd, Pony), 7 Fellfarben, 4 Kopfabzeichen; die aktuellen Werte sind markiert; „Zurück" | „Zurück" hell mit Rahmen, mindestens 44 × 44 Pixel. Wahl-Buttons mindestens 44 × 44 Pixel (Regel 36), jeweils mit Beschriftung. Der gewählte Wert ist nicht nur an der Farbe erkennbar. |
| „Aussehen/Name" direkt nach einem Einzug | wie oben; vorgewählt sind die Vorgaben der Box (Regel 27); statt „Zurück" nur „Weiter" | „Weiter" grün, mindestens 44 × 44 Pixel |
| Größe gewechselt | Pferd in der Box wechselt sofort zwischen Pferd und Pony; das ganze Pferd bleibt sichtbar | Die Kamera passt den Ausschnitt an die neue Größe an (STA-013a) |
| Fellfarbe oder Abzeichen gewechselt | Pferd in der Box zeigt die Wahl sofort | |
| Name ungültig (leer oder zu lang) | Eingabe wird nicht gespeichert; das Pferd behält den letzten gültigen Namen | Hinweis am Feld wie bisher in „Mein Pferd" |
| Kleines Fenster, bis hinunter zu 568 × 320 Pixeln im Querformat | Nur die Liste der Wahl-Buttons scrollt. „Zurück" bzw. „Weiter", das Namensfeld und das ganze Pferd bleiben sichtbar. | Die Wahl-Buttons bleiben mindestens 44 × 44 Pixel groß; sie werden nicht verkleinert, damit alles ohne Scrollen passt. |

## Akzeptanzkriterien
Nachweis: je Kriterium in der Klammer. Seit 2026-12-08 (Entscheid „Browser-Tests sind die Ausnahme")
belegen Unit-Tests alles, was kein echtes WebGL-Bild, kein echtes Layout, keine echte Tastatur und
kein echtes Neuladen braucht: `stable-screen.test.js` (echter Bildschirm, echter Dienst und echte
Stall-Szene mit Fake-Renderer, jsdom), `appearance-editor.test.js`, `stable-service.test.js`,
`stable-flow.test.js`, `stable-save.test.js`, `i18n/stable.test.js`. In stable-appearance.spec.js
bleiben nur Pixel, berechnetes CSS, echte Größen, Esc im Namensfeld und das Neuladen.

### Aussehen und Name ändern
- [x] In der Nahansicht jedes Pferdes öffnet „Aussehen/Name" eine Ansicht mit Name, Größe, Fellfarbe
  und Kopfabzeichen dieses Pferdes; die aktuellen Werte sind vorgewählt (Regel 11; Nachweis: Unit
  `stable-screen-editor.test.js` „opens in front of every box with the looks and the name of that horse",
  `appearance-editor.test.js` „preselects the current size, coat and marking and shows the name").
- [x] Zur Wahl stehen 2 Größen (Pferd, Pony), 7 Fellfarben (Fuchs, Brauner, Rappe, Schimmel,
  Schecke, Falbe, Palomino) und 4 Kopfabzeichen (keins, Stern, Blesse, Schnippe) (Regel 11;
  Nachweis: Unit `appearance-editor.test.js` „offers horse and pony, seven coats and four markings with
  stable ids", `horse-service.test.js` `appearanceOptions`).
- [x] Wählt das Kind „Pony", steht in der Box sofort ein sichtbar kleineres Pferd mit Pony-Merkmalen
  (dichtere, längere Mähne, längerer Schweif); wählt es „Pferd", steht dort sofort wieder das große
  Pferd. Name, Fellfarbe und Abzeichen bleiben dabei gleich (Regeln 11, 12; Nachweis: Unit
  `stable-scene.test.js` „draws the pony clearly smaller than the horse in the close view and the
  horse big again (STA-017)" und „changes size, coat and marking of one horse and leaves the others
  alone (P3)", `appearance-editor.test.js` „saves a size choice at once …"; die Pony-Merkmale Mähne und
  Schweif belegen die Pony-Tests aus STA-009 und die Optik-Abnahme durch Zoe).
- [x] Nach einem Wechsel der Größe ist das ganze Pferd bzw. Pony weiter zu sehen; nichts ist
  abgeschnitten oder vom Bedienfeld verdeckt (Regel 36; Nachweis: Smoke stable-appearance.spec.js
  „Look/Name at 640 x 400 / 568 x 320" (vier Anker außerhalb des echten Bedienfelds); Unit
  `stable-layout.test.js` mit `closeShot` aller `closePoints` für Pferd und Pony).
- [x] Eine neue Fellfarbe ist sofort am Pferd in der Box zu sehen, bei Pferd und Pony (Regel 11;
  Nachweis: Smoke stable-appearance.spec.js „a new coat shows on the horse and on the pony at once"
  (Helligkeit im echten Bild); Unit `stable-scene.test.js` (P3)).
- [x] Ein neues Kopfabzeichen ist sofort zu sehen, bei Pferd und Pony (Regel 11; Nachweis: Unit
  `head-preview.test.js` und `appearance-editor.test.js` „shows the marking … at once after the
  choice", Smoke stable-appearance.spec.js „the front view of the head is drawn in a real size …"
  (echte Größe und sichtbare Form)). Das
  Abzeichen erscheint sofort im Kopfbild von vorn im Bedienfeld (siehe nächstes Kriterium) und wird
  gespeichert und an das Pferd übergeben (`appearance-editor.test.js` „saves coat and marking choices
  on their own", `stable-horses.test.js`). Am 3D-Pferd selbst ist
  es erst mit der Kopfdrehung von STA-011 zu sehen (Architektur R11).
- [x] Aus STA-013a übernommen (Koordinator-Entscheid 2026-12-06), umgesetzt am 2026-12-07 als Bild:
  Beim Ändern des Aussehens zeigt die Ansicht den Kopf von vorn so, dass Stern, Blesse und Schnippe
  zu erkennen sind, in jeder Box, auch in Box 1. Eine Kamera-Pose kann das nicht leisten (Anhang der
  Mini-Spec); deshalb zeigt `appearance-editor.js` neben dem Namen ein kleines Kopfbild von vorn
  (`head-preview.js`) mit Fellfarbe und gewähltem Abzeichen (Regel 11; Nachweis: Unit
  `head-preview.test.js`, `appearance-editor.test.js`, `stable-screen.test.js` für alle 8 Boxen,
  Smoke stable-appearance.spec.js „the front view of the head is drawn in a real size …" für Pferd
  und Pony).
- [x] Der Name darf 1 bis 16 Zeichen lang sein; Leerzeichen am Anfang und Ende werden entfernt. Eine
  danach leere oder zu lange Eingabe wird nicht gespeichert: Das Pferd behält den letzten gültigen
  Namen, auch wenn das Kind danach „Zurück" bzw. „Weiter" tippt (Regel 11, SRT-Regel 43; Nachweis:
  Unit `horse-name.test.js`, `stable-service.test.js` „rejects %s and keeps the last name (A27)",
  `stable-screen-editor.test.js` „trims the name, takes 1 to 16 characters and keeps the last valid one …"
  und „an invalid name at "Next" is not taken …").
- [x] Jede Änderung an Name, Größe, Fellfarbe oder Abzeichen ist sofort gespeichert: Wird die Seite
  direkt danach neu geladen, hat das Pferd die geänderten Werte (Regeln 11, 32; Nachweis: Unit
  `stable-save.test.js` „name, size, coat and marking of box 3 survive a reload without a flush
  (A12, A16)", `stable-screen.test.js` (sofort gespeichert); Smoke stable-appearance.spec.js „a
  reload with the view open …" für das echte Neuladen der Seite).
- [x] Alle vier Angaben lassen sich jederzeit wieder ändern, bei jedem Pferd, auch beim gewählten
  Pferd und bei einem Pferd mit offenen Bedürfnissen (Regel 11; Nachweis: Unit `stable-screen-editor.test.js` „saves all four entries at once on a horse with
  open needs and on a pony", `stable-service.test.js` `renameHorse`/`setHorseAppearance`).

### Rückweg
- [x] Aus der Nahansicht geöffnet, führt „Zurück" (am PC auch Esc) in die Nahansicht desselben
  Pferdes; das Pferd zeigt dort die zuletzt gewählten Werte (Regel 7; Nachweis: Unit
  `stable-screen-editor.test.js` „after a size choice and "Back" the close view shows the same box with the
  new size" und „"Escape" from the focused name field …", `stable-flow.test.js`).
- [x] „Zurück" sieht aus wie im übrigen Spiel: hell mit Rahmen (Regel 7, SRT-Regel 57; Nachweis:
  Smoke stable-appearance.spec.js „"Back" is light with a border" (berechnetes CSS)).

### Nach einem Einzug
Prüfweg (auch nach STA-022a, damit der Fall ohne vorbereitete Ritte prüfbar bleibt): Der Stall wird
über den Testhaken mit einem vorbereiteten Spielstand und einem anstehenden Einzug gestartet (siehe
Kontext).
- [x] Direkt nach einem Einzug zeigt „Aussehen/Name" die Vorgaben dieser Box aus der Tabelle in
  Regel 27: Der Vorgabe-Name steht in der eingestellten Sprache im Namensfeld, Größe, Fellfarbe und
  Abzeichen sind vorgewählt, und das Pferd in der Box sieht so aus. Beispiel Box 2 auf Deutsch:
  „Sonne", Pony, Palomino, Blesse (Regeln 26, 27; Nachweis: Unit `stable-screen-editor.test.js` „shows the
  defaults of box 2 with only "Next" and no "Back"", `stable-service.test.js` „moveIn gives the box its
  default horse in the basic state (A42)").
- [x] Das Kind kann dort alle vier Angaben ändern, mit denselben Regeln wie aus der Nahansicht
  (Regeln 11, 26; Nachweis: Unit `stable-screen.test.js` „"Next" keeps the shown values of all four
  entries and closes the view").
- [x] Direkt nach einem Einzug gibt es kein „Zurück", nur „Weiter"; „Weiter" ist grün (Regeln 7, 26,
  SRT-Regel 57; Nachweis: Unit `appearance-editor.test.js` „creates only the green "Next" button …",
  `stable-screen.test.js` (ohne „Zurück"); Smoke stable-appearance.spec.js „"Next" is green with a
  readable text" (berechnetes CSS)).
- [x] Am PC wirkt Esc dort wie „Weiter", auch wenn das Namensfeld gerade den Fokus hat (Regel 26;
  Nachweis: Smoke stable-appearance.spec.js „Escape acts like "Next", also from the name field" (echte
  Taste im fokussierten Feld); Unit `stable-screen-editor.test.js` „Escape acts like "Next" …",
  `stable-flow.test.js` „back in the editor after a move-in works like editorDone").
- [x] „Weiter" übernimmt die angezeigten Werte: Das Pferd hat danach im Stall den Namen, die Größe,
  die Fellfarbe und das Abzeichen, die zuletzt angezeigt waren (Regel 26; Nachweis: Unit
  `stable-screen.test.js` „"Next" keeps the shown values of all four entries and closes the view").
- [x] Steht beim Tipp auf „Weiter" eine ungültige Eingabe im Namensfeld (leer oder zu lang), wird
  sie nicht übernommen: Es gilt der letzte gültige Name des Pferdes (ohne gültige Eingabe davor ist
  das der Vorgabe-Name), und „Weiter" schließt „Aussehen/Name" trotzdem (Regel 26, SRT-Regel 43;
  Nachweis: Unit `stable-screen-editor.test.js` „an invalid name at "Next" is not taken …" und „… after a
  valid one …").
- [x] Wird die Seite neu geladen, während „Aussehen/Name" nach einem Einzug offen ist, steht das
  Pferd beim nächsten Öffnen des Stalls in seiner Box, mit den zuletzt gewählten Werten (ohne
  Änderung mit den Vorgaben seiner Box) (Regeln 26, 32; Nachweis: Smoke stable-appearance.spec.js
  „a reload with the view open keeps the horse with the last values or the defaults" (echtes
  Neuladen); Unit `stable-save.test.js` „a moved-in horse has its defaults after a reload and is no
  longer pending (A42)").
- [x] Öffnet das Kind „Aussehen/Name" später aus der Nahansicht dieses Pferdes, gibt es wieder
  „Zurück" statt „Weiter", und alle vier Angaben sind weiter änderbar (Regeln 7, 26; Nachweis: Unit
  `stable-screen-editor.test.js` „later from the close view there is "Back" again and everything can be
  changed", `stable-flow.test.js` „openEditor opens the editor in edit mode in front of the same
  box").

### Vorgabe-Name
- [x] Lässt das Kind den Vorgabe-Namen unverändert, gilt er nicht als eigener Name: Nach einem
  Sprachwechsel heißt das Pferd wie der Vorgabe-Name der neuen Sprache. Beispiel Box 2: aus „Sonne"
  wird „Sunny" (Regeln 26, 27; Nachweis: Unit `stable-screen-editor.test.js` „an open editor shows the
  unchanged default name in the new language; an own name stays").
- [x] Gibt das Kind genau den Vorgabe-Namen der eingestellten Sprache ein, zählt das ebenfalls nicht
  als eigener Name; der Name folgt weiter der Sprache (Regel 27; Nachweis: Unit `stable-service.test.js` „typing the
  default name means "no own name" (A25)", `stable-screen-editor.test.js` „the name that equals the default
  name of the language is no own name (all eight boxes)").
- [x] Ein Name, der sich vom Vorgabe-Namen der eingestellten Sprache unterscheidet, ist ein eigener
  Name und bleibt bei einem Sprachwechsel unverändert (Regel 27; Nachweis: Unit `stable-screen-editor.test.js` „the default
  names follow the language and an own name stays").
- [x] Das gilt für die Pferde aller 8 Boxen, beim Startpferd mit dem Vorgabe-Namen „Blitz" bzw.
  „Flash" (Regel 27, SRT-Regel 43; Nachweis: Unit `stable-screen-editor.test.js` „the start horse without an
  own name is Flash in English and Blitz in German …", `i18n/stable.test.js` „the default names of the
  eight boxes").

### Größen und Texte
- [x] „Zurück" bzw. „Weiter" und alle Wahl-Buttons (Größe, Fellfarbe, Abzeichen) sind mindestens 44
  × 44 Pixel groß (Regel 36, SRT-Regel 10; Nachweis: Smoke stable-appearance.spec.js „Look/Name at 640
  x 400 / 568 x 320" (echte Größen in Pixeln)).
- [x] Bei kleinen Fenstern bis hinunter zu 568 × 320 Pixeln im Querformat scrollt höchstens die
  Liste der Wahl-Buttons. „Zurück" bzw. „Weiter", das Namensfeld und das ganze Pferd sind dabei
  immer sichtbar, ohne Scrollen und ohne Verdeckung. Das gilt aus der Nahansicht und nach einem
  Einzug, für Pferd und Pony (Regel 36; Nachweis: Smoke stable-appearance.spec.js bei 568 × 320).
- [x] Jeder Wahl-Button ist auch bei 568 × 320 Pixeln erreichbar, höchstens durch Scrollen der Liste
  (Regeln 11, 36; Nachweis: Smoke stable-appearance.spec.js bei 568 × 320).
- [x] Die Bezeichnungen der Größen und „Weiter" erscheinen in der eingestellten Sprache, auf Deutsch
  und auf Englisch (Regel 11, SRT-Regel 6; Nachweis: Unit `stable-screen-editor.test.js` „shows sizes and
  "Next" in German and English, also when the language changes while open", `i18n/stable.test.js`).

## Nachweise
Je Kriterium der Test, der es belegt (Smoke = `tests/smoke/stable-appearance.spec.js`, Unit =
`src/adapters/ui/screens/stable/appearance-editor.test.js` bzw. `src/application/horse-service.test.js`).
- Aussehen und Name ändern: Vorwahl, 2/7/4 Wahlmöglichkeiten: Unit `stable-screen-editor.test.js` „opens in
  front of every box …" + „appearance editor (version "edit")", `appearanceOptions`.
- Pony kleiner, Pferd wieder groß: Unit `stable-scene.test.js` „draws the pony clearly smaller …";
  ganzes Pferd sichtbar: Smoke „Look/Name at 640 x 400 / 568 x 320".
- Fellfarbe sofort am Pferd: Smoke „a new coat shows on the horse and on the pony at once" (Pixel).
  Abzeichen: gespeichert und an das Pferd übergeben (`appearance-editor.test.js`,
  `stable-horses.test.js`); im Kopfbild: Unit `head-preview.test.js` + „appearance editor (front view
  of the head)", Smoke „the front view of the head is drawn in a real size …".
- Kopf-Ziel `camera` beim Öffnen gesetzt, beim Schließen gelöst: Unit „appearance editor (head
  target)". Die Drehung des 3D-Kopfes kommt mit STA-011.
- Name 1–16, getrimmt, ungültig nicht gespeichert, sofort gespeichert, jederzeit änderbar: Unit
  `stable-screen.test.js` („the editor "Look/Name" changes") + „appearance editor (name)"; Neuladen:
  `stable-save.test.js` und Smoke „a reload with the view open …".
- Rückweg: Unit `stable-screen.test.js` + `stable-flow.test.js`; „Zurück" hell mit Rahmen: Smoke
  „"Back" is light with a border".
- Nach einem Einzug: Unit `stable-screen-editor.test.js` („the editor after a move-in") + „version
  "afterMoveIn""; „Weiter" grün: Smoke „"Next" is green with a readable text"; Esc im Namensfeld:
  Smoke „Escape acts like "Next" …"; Neuladen: Smoke „a reload with the view open …".
- Vorgabe-Name: Unit `stable-screen.test.js` (Sprachwechsel, alle 8 Boxen, Startpferd),
  `stable-service.test.js`, `horse-service.test.js`.
- Größen und Texte: Smoke „Look/Name at 640 x 400 / 568 x 320"; Unit `stable-screen.test.js` und
  `i18n`-Tests (Schlüssel DE = EN).

## Offene Punkte
- ~~Koordinator-Entscheid 2026-12-07 (nach 3 Review-Runden): Die beiden offenen Befunde betrafen die
  Kopfabzeichen. Das Kopfbild von vorn im Panel (`head-preview.js`) erfüllt beide Kriterien; das ist
  bestätigt. Die Sichtbarkeit der Abzeichen am 3D-Pferd (Kopf dreht sich zum Kind) übernimmt STA-011;
  das Kriterium steht dort.~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-07; `head-preview.test.js`)
- Kopfabzeichen am 3D-Pferd: Die zwei Kriterien oben sind durch das Kopfbild von vorn erfüllt
  (Umsetzung in diesem Ticket, 2026-12-07, nach Review-Runde 2; vom Koordinator bestätigt, das
  3D-Bild geht an STA-011). Das 3D-Pferd zeigt die Abzeichen weiter nicht, solange der
  Kopf im Profil steht; „Aussehen/Name" setzt das Kopf-Ziel `camera`, die Bewegung kommt mit STA-011
  (Architektur R11). Optional für STA-011: Kriterium „Sichtlinie zur Stirn bei gedrehtem Kopf, jede
  Box, auch Box 1". Optik des Kopfbildes (einfache Zeichnung): Abnahme durch Zoe am Tablet. (Teil a erledigt vor 2026-12-09: 3D-Abzeichen über STA-011 A41, `care-motion.test.js`) – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Pony wirkt nach der Wahl durch die Kamerafahrt (STA-013a) im Bild fast so groß wie das Pferd; nur
  gegenüber Krippe und Wand ist es klar kleiner. Für Zoes Tablet-Abnahme; bei Bedarf feste
  Kameradistanz in „Aussehen/Name" (STA-013a/STA-015).~~ entschieden 2026-12-09 (Product Owner): Das
  Pony wird in „Aussehen/Name" aus der Kameradistanz des Pferdes gezeigt, damit der Größenunterschied
  sichtbar ist; erledigt 2026-12-09 (Nachweis: stable-scene.test.js „frames a pony from the distance
  of a horse with cameraSize "horse" (D2)“, stable-screen.test.js „the editor frames the animal from
  the distance of a horse, the close view by its own size (D2)“)
- Bei 568 × 320 Pixeln liegen fast alle Wahl-Buttons unter dem sichtbaren Rand, und kein Hinweis
  zeigt das Scrollen an (Liste von STA-016a, durch die Größen-Gruppe verschärft). Geschmacksfrage:
  halbe Reihe sichtbar lassen oder kleiner Pfeil „mehr unten".
  Offen (nur Smartphone), geprüft 2026-12-09: Die Maske in `stable.css` (`.stable-editor
  .editor-list`) stammt aus der Zeit vor diesem Punkt und ist nicht für ihn geprüft; einen Test dafür
  gibt es nicht (CSS-Maske, nur im echten Browser sichtbar). Nur `minor` am Smartphone, das
  Zielgerät ist das Tablet; Abnahme der Optik durch Zoe.
- ~~„Weiter" nutzt den Winkel-Pfeil (`next`), „Zurück" einen Pfeil mit Schaft; leicht uneinheitlich.~~ erledigt 2026-12-09 (Nachweis: Unit-Test `stable-icons.test.js` „back, previous and next are the same arrow, pointing left or right“)
- Optik von Pferd und Pony in „Aussehen/Name" (Bilder liegen im Scratch-Ordner): Abnahme durch Zoe
  am Tablet. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste

## Links
- Konzept: [../concept.md](../concept.md) Regeln 7, 11, 12, 26, 27, 32, 36; Grenzfall „Spielstand
  ohne Pferdenamen"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 10, 43, 57. Dieses Ticket ändert das SRT-Konzept nicht. Regel 43 passen STA-001 (Liste
  der Fellfarben) und STA-016a (Aussehen je Pferd, Größe) an.
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" („Aussehen/Name", feste Dateien und eigene Abschnitte, Tastatur,
  Testhaken), „Anwendungs-Dienste" (stable-service.js, stable-flow.js), „Datenformat" (HorseRecord),
  „Fachlogik" (Vorgaben je Box), „i18n", „Tests" (eigene Smoke-Datei)
- Vorgänger: STA-016a (Stall-Bildschirm mit „Aussehen/Name", Testhaken und eigenem Abschnitt in
  Texten und Styles), STA-009 (Pony), STA-010 (Fellfarben am Stall-Pferd)
- Nachfolger: STA-022a (Einzug im Spiel, zeigt danach die Fassung „nach dem Einzug")
- Verwandt: STA-001 (Bezeichnungen der Größen), STA-003 (Navigation), STA-007 (Spielstand), STA-013a
  (Kamera in der Nahansicht)
- Bisher „Mein Pferd": [SRT-005](../../springreiten-trainer/tasks/SRT-005-web-pferd-auszeichnungen.md);
  Button-Farben: [SRT-010](../../springreiten-trainer/tasks/SRT-010-web-button-farben.md)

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: Smoke stable-appearance.spec.js,
  Stand 2026-12-07: alle 24 Fälle grün; seit 2026-12-08 nur noch die Fälle, die Pixel, CSS, echte
  Größen, Tastatur oder Neuladen brauchen, der Rest als Unit-Tests oben)
- [x] Quality Gates grün, Review ohne blocker/major (Gate full grün; die nach 3 Review-Runden offenen
  Befunde hat der Koordinator am 2026-12-07 entschieden, siehe Offene Punkte)
- [x] Konzept/Doku nachgezogen (Nachweis: Architektur „Festlegungen zu ‚Aussehen/Name' (STA-017)",
  i18n-Liste und Zeile R11; Mini-Spec `docs/specs/pferdestall/STA-017-aussehen-name.md` mit Anhang)
- [ ] PR/MR gemerged

---
id: STA-017
title: Aussehen/Name – Größe wählen, Vorgaben nach dem Einzug bestätigen
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016, STA-009, STA-010]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Das Kind gestaltet jedes Pferd
selbst: Name, Größe (Pferd oder Pony), Fellfarbe und Kopfabzeichen. Neue Pferde ziehen mit festen
Vorgaben ein; das Kind sieht sie direkt nach dem Einzug und kann sie ändern.

Welle 3 laut Architektur (PR „Stall"). Für das Kind sichtbar.

| | Ist (nach STA-016) | Soll |
| --- | --- | --- |
| Umfang von „Aussehen/Name" | Name, Fellfarbe (7), Kopfabzeichen (4) je Pferd | zusätzlich Größe: Pferd oder Pony |
| Vorschau | Fellfarbe und Abzeichen sofort am Pferd in der Box | auch die Größe sofort am Pferd in der Box |
| Kleine Fenster | die Liste der Wahl-Buttons darf scrollen; „Zurück", Namensfeld und das ganze Pferd bleiben sichtbar | gilt genauso mit den Buttons der Größe und mit „Weiter" |
| Nach einem Einzug | keine eigene Fassung | Vorgaben der Box vorgewählt, statt „Zurück" nur „Weiter" |

Das Pony selbst (Körperbau) liefert STA-009, die Fellfarben am Stall-Pferd liefert STA-010. Den
Moment des Einzugs davor (Pferd kommt in seine Box) zeigt erst STA-022.

Prüfweg für die Fassung „nach dem Einzug": Im Spiel ist sie erst mit STA-022 erreichbar, weil
STA-016 den Einstieg direkt zum Ziel führt. Bis dahin wird sie über den Testhaken
`__zhfTest.stableEnter(entry, facts)` geprüft (nur mit `?testhooks`, Architektur „Oberfläche"). Der
Testhaken startet den Stall mit einem anstehenden Einzug (`facts.pending`). STA-016 schließt den
Einzugs-Schritt bis STA-022 ohne Animation sofort ab; danach erscheint „Aussehen/Name" in der
Fassung „nach dem Einzug".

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
  - Module laut Architektur: `src/adapters/ui/screens/stable/appearance-editor.js` (Wahl der Größe,
    Modus `afterMoveIn` neben `edit`), Vorschau am Stall-Pferd über `setAppearance({ size })`,
    Speichern über `setHorseAppearance` und `renameHorse` aus `src/application/stable-service.js`,
    Text `editor.continue` (DE und EN). Die Ansicht folgt dem Zustand `editor` mit `editorMode` aus
    `src/application/stable-flow.js`. Das freie Rechteck für das Pferd kommt aus `stable-layout.js`
    (STA-016).
  - Prüfung der Fassung „nach dem Einzug" in `tests/smoke/stable.spec.js` über den Testhaken
    `__zhfTest.stableEnter` (siehe Kontext).
- Out:
  - Einzugs-Moment (Pferd kommt in seine Box, Freude), Ankündigung, Zeichen am Menü-Eintrag und die
    Reihenfolge beim Öffnen des Stalls im Spiel (Regeln 8, 26): STA-022.
  - Der Einzug gilt mit seinem Beginn als geschehen und gespeichert (Regel 26): STA-003
    (Navigation), STA-022 (im Spiel).
  - Testhaken `__zhfTest.stableEnter` und der bis STA-022 ohne Animation sofort abgeschlossene
    Einzugs-Schritt: STA-016.
  - Was nach „Weiter" folgt (nächster anstehender Einzug, danach das Ziel des Einstiegs, Regeln 8,
    26): Navigation aus STA-003, im Spiel sichtbar mit STA-022.
  - Tastatur des Stall-Bildschirms, auch Esc im Namensfeld (Regeln 7, 26): STA-016. Dieses Ticket
    prüft Esc für „Weiter".
  - Liste der Wahl-Buttons, die bei kleinen Fenstern scrollt, mit dem bisherigen Umfang (Regel 36):
    STA-016.
  - Körperbau des Ponys (Regel 12): STA-009. Kamera-Ausschnitt nach einem Wechsel der Größe
    (Regel 36): STA-013. Abstände, Kamera und Reiter-Sicht des Ponys beim Reiten (Regeln 12, 13,
    30): STA-015.
  - Darstellung der 7 Fellfarben und der Abzeichen am Stall-Pferd (Regel 11): STA-001 (Farben),
    STA-010 (Falbe mit Aalstrich und dunklen Beinen).
  - Namensfrage beim ersten Start, Speicherformat, Vorgabe-Name im Spielstand (Regeln 27, 32,
    SRT-Regel 43): STA-007.
  - Stall-Atmosphäre in „Aussehen/Name" (Regel 35), Name des gewählten Pferdes in der Begrüßung
    (Regel 30): STA-016.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle und der Abschnitt „Oberfläche" der
Architektur. „Aussehen/Name" ist eine Ansicht des Stall-Bildschirms: Das Pferd steht weiter in
seiner Box und dient als Vorschau.

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| „Aussehen/Name", aus der Nahansicht geöffnet | das ganze Pferd in seiner Box; Namensfeld mit dem aktuellen Namen; Liste der Wahl-Buttons: Größe (Pferd, Pony), 7 Fellfarben, 4 Kopfabzeichen; die aktuellen Werte sind markiert; „Zurück" | „Zurück" hell mit Rahmen, mindestens 44 × 44 Pixel. Wahl-Buttons mindestens 44 × 44 Pixel (Regel 36), jeweils mit Beschriftung. Der gewählte Wert ist nicht nur an der Farbe erkennbar. |
| „Aussehen/Name" direkt nach einem Einzug | wie oben; vorgewählt sind die Vorgaben der Box (Regel 27); statt „Zurück" nur „Weiter" | „Weiter" grün, mindestens 44 × 44 Pixel |
| Größe gewechselt | Pferd in der Box wechselt sofort zwischen Pferd und Pony; das ganze Pferd bleibt sichtbar | Die Kamera passt den Ausschnitt an die neue Größe an (STA-013) |
| Fellfarbe oder Abzeichen gewechselt | Pferd in der Box zeigt die Wahl sofort | |
| Name ungültig (leer oder zu lang) | Eingabe wird nicht gespeichert; das Pferd behält den letzten gültigen Namen | Hinweis am Feld wie bisher in „Mein Pferd" |
| Kleines Fenster, bis hinunter zu 568 × 320 Pixeln im Querformat | Nur die Liste der Wahl-Buttons scrollt. „Zurück" bzw. „Weiter", das Namensfeld und das ganze Pferd bleiben sichtbar. | Die Wahl-Buttons bleiben mindestens 44 × 44 Pixel groß; sie werden nicht verkleinert, damit alles ohne Scrollen passt. |

## Akzeptanzkriterien
### Aussehen und Name ändern
- [ ] In der Nahansicht jedes Pferdes öffnet „Aussehen/Name" eine Ansicht mit Name, Größe, Fellfarbe
  und Kopfabzeichen dieses Pferdes; die aktuellen Werte sind vorgewählt (Regel 11).
- [ ] Zur Wahl stehen 2 Größen (Pferd, Pony), 7 Fellfarben (Fuchs, Brauner, Rappe, Schimmel,
  Schecke, Falbe, Palomino) und 4 Kopfabzeichen (keins, Stern, Blesse, Schnippe) (Regel 11).
- [ ] Wählt das Kind „Pony", steht in der Box sofort ein sichtbar kleineres Pferd mit Pony-Merkmalen
  (dichtere, längere Mähne, längerer Schweif); wählt es „Pferd", steht dort sofort wieder das große
  Pferd. Name, Fellfarbe und Abzeichen bleiben dabei gleich (Regeln 11, 12).
- [ ] Nach einem Wechsel der Größe ist das ganze Pferd bzw. Pony weiter zu sehen; nichts ist
  abgeschnitten oder vom Bedienfeld verdeckt (Regel 36).
- [ ] Eine neue Fellfarbe oder ein neues Abzeichen ist sofort am Pferd in der Box zu sehen, bei
  Pferd und Pony (Regel 11).
- [ ] Der Name darf 1 bis 16 Zeichen lang sein; Leerzeichen am Anfang und Ende werden entfernt. Eine
  danach leere oder zu lange Eingabe wird nicht gespeichert: Das Pferd behält den letzten gültigen
  Namen, auch wenn das Kind danach „Zurück" bzw. „Weiter" tippt (Regel 11, SRT-Regel 43).
- [ ] Jede Änderung an Name, Größe, Fellfarbe oder Abzeichen ist sofort gespeichert: Wird die Seite
  direkt danach neu geladen, hat das Pferd die geänderten Werte (Regeln 11, 32).
- [ ] Alle vier Angaben lassen sich jederzeit wieder ändern, bei jedem Pferd, auch beim gewählten
  Pferd und bei einem Pferd mit offenen Bedürfnissen (Regel 11).

### Rückweg
- [ ] Aus der Nahansicht geöffnet, führt „Zurück" (am PC auch Esc) in die Nahansicht desselben
  Pferdes; das Pferd zeigt dort die zuletzt gewählten Werte (Regel 7).
- [ ] „Zurück" sieht aus wie im übrigen Spiel: hell mit Rahmen (Regel 7, SRT-Regel 57).

### Nach einem Einzug
Prüfweg bis STA-022: Der Stall wird über den Testhaken mit einem anstehenden Einzug gestartet (siehe
Kontext).
- [ ] Direkt nach einem Einzug zeigt „Aussehen/Name" die Vorgaben dieser Box aus der Tabelle in
  Regel 27: Der Vorgabe-Name steht in der eingestellten Sprache im Namensfeld, Größe, Fellfarbe und
  Abzeichen sind vorgewählt, und das Pferd in der Box sieht so aus. Beispiel Box 2 auf Deutsch:
  „Sonne", Pony, Palomino, Blesse (Regeln 26, 27).
- [ ] Das Kind kann dort alle vier Angaben ändern, mit denselben Regeln wie aus der Nahansicht
  (Regeln 11, 26).
- [ ] Direkt nach einem Einzug gibt es kein „Zurück", nur „Weiter"; „Weiter" ist grün (Regeln 7, 26,
  SRT-Regel 57).
- [ ] Am PC wirkt Esc dort wie „Weiter", auch wenn das Namensfeld gerade den Fokus hat (Regel 26).
- [ ] „Weiter" übernimmt die angezeigten Werte: Das Pferd hat danach im Stall den Namen, die Größe,
  die Fellfarbe und das Abzeichen, die zuletzt angezeigt waren (Regel 26).
- [ ] Steht beim Tipp auf „Weiter" eine ungültige Eingabe im Namensfeld (leer oder zu lang), wird
  sie nicht übernommen: Es gilt der letzte gültige Name des Pferdes (ohne gültige Eingabe davor ist
  das der Vorgabe-Name), und „Weiter" schließt „Aussehen/Name" trotzdem (Regel 26, SRT-Regel 43).
- [ ] Wird die Seite neu geladen, während „Aussehen/Name" nach einem Einzug offen ist, steht das
  Pferd beim nächsten Öffnen des Stalls in seiner Box, mit den zuletzt gewählten Werten (ohne
  Änderung mit den Vorgaben seiner Box) (Regeln 26, 32).
- [ ] Öffnet das Kind „Aussehen/Name" später aus der Nahansicht dieses Pferdes, gibt es wieder
  „Zurück" statt „Weiter", und alle vier Angaben sind weiter änderbar (Regeln 7, 26).

### Vorgabe-Name
- [ ] Lässt das Kind den Vorgabe-Namen unverändert, gilt er nicht als eigener Name: Nach einem
  Sprachwechsel heißt das Pferd wie der Vorgabe-Name der neuen Sprache. Beispiel Box 2: aus „Sonne"
  wird „Sunny" (Regeln 26, 27).
- [ ] Gibt das Kind genau den Vorgabe-Namen der eingestellten Sprache ein, zählt das ebenfalls nicht
  als eigener Name; der Name folgt weiter der Sprache (Regel 27).
- [ ] Ein Name, der sich vom Vorgabe-Namen der eingestellten Sprache unterscheidet, ist ein eigener
  Name und bleibt bei einem Sprachwechsel unverändert (Regel 27).
- [ ] Das gilt für die Pferde aller 8 Boxen, beim Startpferd mit dem Vorgabe-Namen „Blitz" bzw.
  „Flash" (Regel 27, SRT-Regel 43).

### Größen und Texte
- [ ] „Zurück" bzw. „Weiter" und alle Wahl-Buttons (Größe, Fellfarbe, Abzeichen) sind mindestens
  44 × 44 Pixel groß (Regel 36, SRT-Regel 10).
- [ ] Bei kleinen Fenstern bis hinunter zu 568 × 320 Pixeln im Querformat scrollt höchstens die
  Liste der Wahl-Buttons. „Zurück" bzw. „Weiter", das Namensfeld und das ganze Pferd sind dabei
  immer sichtbar, ohne Scrollen und ohne Verdeckung. Das gilt aus der Nahansicht und nach einem
  Einzug, für Pferd und Pony (Regel 36).
- [ ] Jeder Wahl-Button ist auch bei 568 × 320 Pixeln erreichbar, höchstens durch Scrollen der Liste
  (Regeln 11, 36).
- [ ] Die Bezeichnungen der Größen und „Weiter" erscheinen in der eingestellten Sprache, auf Deutsch
  und auf Englisch (Regel 11, SRT-Regel 6).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 7, 11, 12, 26, 27, 32, 36; Grenzfall „Spielstand
  ohne Pferdenamen"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 10, 43, 57. Dieses Ticket ändert das SRT-Konzept nicht. Regel 43 passen STA-001 (Liste
  der Fellfarben) und STA-016 (Aussehen je Pferd, Größe) an.
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" („Aussehen/Name", Tastatur, Testhaken), „Anwendungs-Dienste"
  (stable-service.js, stable-flow.js), „Datenformat" (HorseRecord), „Fachlogik" (Vorgaben je Box),
  „i18n"
- Vorgänger: STA-016 (Stall-Bildschirm mit „Aussehen/Name" und Testhaken), STA-009 (Pony), STA-010
  (Fellfarben am Stall-Pferd)
- Verwandt: STA-003 (Navigation), STA-007 (Spielstand), STA-013 (Kamera in der Nahansicht), STA-022
  (Einzug)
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
- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

---
id: STA-007
title: Spielstand – mehrere Pferde, Übernahme des bisherigen Pferdes, Fortschritt löschen
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-002]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept Pferdestall, Regeln 3, 32 und 33. Das Kind hat künftig bis zu 8 Pferde mit
eigenem Zustand. Der Spielstand kennt bisher genau ein Pferd.

Welle 2 laut Architektur (PR „Grundlagen"), erstes Glied der Kette STA-007 → STA-008 → STA-015.
Parallel laufen in Welle 2 STA-009 bis STA-014; mit ihnen teilt dieses Ticket keine Code- und keine
Test-Datei. Das SRT-Konzept ändern in Welle 2 mehrere Tickets, aber nie dieselbe Regel: Die
Regeln 44 und 48 ändert dort nur dieses Ticket. Für das Kind unsichtbar: „Mein Pferd", Begrüßung
und Ergebnisanzeige sehen aus wie vorher. Weitere Pferde kommen erst mit dem Stall dazu (ab
STA-016).

Zwischenstand bis STA-016:
- „Mein Pferd" bleibt bestehen und zeigt und ändert das Startpferd (Box 1). STA-016 ersetzt den
  Bildschirm durch den Stall.
- Begrüßung, Ergebnisanzeige und Reiten lesen schon das gewählte Pferd. Ein anderes Pferd wählen
  kann das Kind erst im Stall (PR „Stall"); bis dahin ist das gewählte Pferd für das Kind das
  Startpferd. Geprüft wird mit vorbereiteten Spielständen.
- Schon erfüllte Einzugs-Bedingungen vermerkt das Spiel beim Start still, ohne Ankündigung
  (Regeln 25, 26). Zu sehen ist davon nichts, bis der Stall mit dem PR „Stall" erscheint; dann
  genügt das Zeichen am Menü-Eintrag (STA-022).

Diagnose (Ist):
- Der Spielstand hat einen Bereich `horse` mit Name, Fellfarbe, Kopfabzeichen und dem Merker, ob
  die Namensfrage beantwortet wurde (`src/application/settings-schema.js`).
- `SAVE_VERSION` ist 1. Es gibt keine Migrationen; jeder Bereich bereinigt nur sich selbst.
- „Fortschritt löschen" setzt nur den Bereich `progress` zurück.
- Begrüßung, Ride-Screen, „Mein Pferd" und Ergebnisanzeige lesen `store.get('horse')`.

Soll:

| | Ist | Soll |
| --- | --- | --- |
| Pferde im Spielstand | eines (Bereich `horse`) | bis zu 8, je Box eines (Bereich `stable`); Box 1 ist immer vorhanden |
| Zustand je Pferd | Name, Fellfarbe, Abzeichen | dazu Größe, Bedürfnisse mit Teilfortschritt, gegebene Extras, Zustand der Box, Decke |
| Stall-Werte | keine | gewähltes Pferd, Versorgt-Zähler, erfüllte Einzugs-Bedingungen (anstehende Einzüge daraus abgeleitet) |
| Version | 1, keine Migration | 2; eine Migration übernimmt das bisherige Pferd als Startpferd |
| „Fortschritt löschen" | setzt den Fortschritt zurück | setzt Fortschritt und Stall zurück (Regel 33) |

## Ziel
Der Spielstand trägt den ganzen Stall. Das bisherige Pferd des Kindes ist ohne Verlust das
Startpferd, jede Änderung an einem Pferd ist sofort gespeichert, und „Fortschritt löschen" setzt
auch den Stall zurück.

## Scope
- In:
  - Regel 3 (Übernahme, Startzustand), Regel 24 (Versorgt-Zähler erhöhen und speichern), Regel 25
    (schon erfüllte Bedingungen als anstehende Einzüge vermerken; Bedingungen über den
    Versorgt-Zähler), Regel 26 (keine Ankündigung für schon erfüllte Bedingungen; ein Einzug ist
    sofort gespeichert), Regel 27 (Vorgabe-Name und eigener Name), Regel 30 (Begrüßung,
    Ergebnisanzeige und Reiten nutzen das gewählte Pferd), Regel 32, Regel 33; Grenzfälle
    „Spielstand ohne Pferdenamen" und „Speichern nicht möglich".
  - Module laut Architektur (Abschnitte „Datenformat", „Migration v1 → v2", „stable-service.js"):
    - `src/application/save-schema.js`: `SAVE_VERSION = 2`, `registerMigration`, `migrateSave`.
      `src/adapters/storage/local-store.js` ruft `migrateSave` einmal nach dem Lesen und vor der
      Bereinigung der Bereiche auf.
    - `src/application/stable-schema.js`: Bereich `stable` (Bereinigung, Vorgaben), Migration 2,
      Einstellungsfeld `stableHelpSeen`. Die Angaben eines einzelnen Pferdes bereinigt die reine
      Funktion `sanitizeHorse` aus STA-002; hier kommt die Bereinigung des ganzen Bereichs dazu
      (Boxen 1 bis 8, Box 1 immer vorhanden, gewähltes Pferd, erfüllte Bedingungen nur für die
      Boxen 2 bis 8 und für jede belegte Box, unbekannte Felder bleiben).
    - `src/application/settings-schema.js`: Der Bereich `horse` ist nicht mehr registriert; seine
      Daten bleiben im Spielstand stehen.
    - `src/application/stable-service.js`: einziger Schreiber des Bereichs `stable` (`stableView`,
      `horseView`, `selectedHorse`, `selectHorse`, `renameHorse`, `setHorseAppearance`, `careFor`,
      `applyRideNeeds`, `takeOffBlanket`, `syncMoveIns`, `pendingMoveIns`, `moveIn`,
      `resetStable`). `syncMoveIns` wird beim App-Start aufgerufen (Ergebnis ignoriert) und in
      `careFor` nach einem „versorgt" (Ergebnis in `CareOutcome.newHorses`); noch nicht aus der
      Ritt-Sitzung (STA-008).
    - Das Lesemodell (`stableView`, `horseView`) ist die Eingabe für den Bestand der Stall-Szene
      (STA-013) und für den Stall-Bildschirm (STA-016). `careFor` liefert `CareOutcome` mit
      `reaction`, `satisfied`, `cared`, `blanketRemoved` und `newHorses`; Aufrufer ist später der
      gemeinsame Pflege-Weg des Stall-Bildschirms (STA-016).
    - `src/main.js`: nur die Verdrahtung des Aufrufs von `syncMoveIns` beim App-Start. `main.js`
      wird nie parallel geändert: in Welle 2 erst dieses Ticket, danach STA-008.
    - `src/application/horse-service.js` und `src/application/start-flow.js` arbeiten auf dem
      Stall-Bereich (Namensfrage, Anzeige-Name).
    - `src/application/progress-service.js`: `resetProgress` setzt auch den Stall zurück.
    - Alle Leser von `store.get('horse')` lesen das gewählte Pferd: Begrüßung
      (`src/adapters/ui/screens/profile/register.js`), `src/adapters/ui/screens/ride-screen.js`
      (nur Lesezugriff), Ergebnisanzeige (`src/adapters/ui/screens/courses/screens.js`). „Mein
      Pferd" (`src/adapters/ui/screens/profile/my-horse-screen.js`) zeigt und ändert bis STA-016
      das Startpferd (Box 1).
    - Datei-Ownership von `ride-screen.js` laut Architektur: STA-007 (nur Lesezugriff auf das
      gewählte Pferd), danach STA-008 (nur die Übergabe der Reiteinheit an die Ritt-Sitzung),
      danach STA-015, STA-021, STA-022.
    - Tests: `tests/support/test-ports.js`. Die Smoke-Tests `tests/smoke/profile.spec.js` und
      `tests/smoke/ride.spec.js` lesen den Bereich `stable` (Box 1 bzw. gewähltes Pferd) statt
      `horse`. Die vorbereiteten Spielstände der Smoke-Tests mit dem Bereich `horse` (auch in
      `tests/smoke/helpers.js`) bleiben als Spielstände der bisherigen Version gültig; sie prüfen
      damit die Übernahme im Browser. Eine eigene Smoke-Datei braucht dieses Ticket nicht.
      Laut Architektur (Abschnitt „Tests") ändern `tests/smoke/profile.spec.js` nacheinander
      STA-001 → STA-007 → STA-016 → STA-022, und `tests/smoke/ride.spec.js` ändert nur dieses
      Ticket (STA-015 lässt sie unverändert).
  - SRT-Konzept anpassen: Regel 44 (Speicherung mehrerer Pferde und des Stall-Zustands; ein Satz
    mit Verweis auf Regel 32 des Stall-Konzepts, der alle dort gespeicherten Werte abdeckt, auch
    das Pferd je Bestleistung; STA-008 ändert Regel 44 deshalb nicht), Regel 48 (Verhalten von
    „Fortschritt löschen": was entfernt, zurückgesetzt und behalten wird). Dieses Ticket ändert in
    beiden Regeln nur die Sätze zu seinem Verhalten und lässt die übrigen Sätze stehen. Regel 48
    ist geteilt: Den Satz zur Sicherheitsabfrage ergänzt später STA-022.
- Out:
  - Vorgaben je Box und Vorgabe-Namen als Daten und Texte (Regel 27): STA-001.
  - Pflege-Regeln selbst (was eine Aktion bewirkt, wann ein Pferd versorgt ist) und die Bereinigung
    der Angaben eines einzelnen Pferdes als reine Funktion: STA-002. Hier nur Speichern, Zähler und
    die Anwendung beim Laden.
  - Wann Bedürfnisse durch Reiten entstehen und wann die Decke abgenommen wird: STA-008.
  - Je Bestleistung das Pferd speichern (Regeln 31, 32): STA-008.
  - Neue Pferde beim Reiten erkennen: STA-008.
  - Größe beim Reiten (Pony): STA-015.
  - Stall-Oberfläche, Wegfall von „Mein Pferd", Name und Aussehen je Pferd im Stall: STA-016.
    Größe wählen: STA-017. Pferd mit „Reiten" wählen und Satteln (Regeln 28, 30): STA-021.
  - Wann ein Einzug beginnt (Regeln 8, 26): STA-003. Den Einzug beim Beginn des Einzugs-Schritts
    speichern lassen (Aufruf des Dienstes): der Stall-Bildschirm, in STA-016 als Zwischenstand über
    den Testhaken, im Spiel mit STA-022. Ankündigung (auch im Stall, wenn der Versorgt-Zähler 5
    bzw. 15 erreicht; die Meldung dieses Tickets nimmt die Registrier-Stelle des gemeinsamen
    Pflege-Wegs aus STA-016 entgegen), Zeichen am Menü-Eintrag, Einzug im Bild und Text der
    Sicherheitsabfrage (Regeln 26, 33): STA-022.
  - Pflege-Zustand, Zustand der Box und Vorräte aus dem Lesemodell in die Stall-Szene setzen
    (Regeln 15, 21): STA-013. Pflege-Aktionen über die Oberfläche auslösen: STA-016 (gemeinsamer
    Pflege-Weg, Streicheln), STA-018 bis STA-020.
  - Nasses Fell nach dem Abspritzen (Regel 22) wird nicht gespeichert; es gehört zur Darstellung
    (STA-013). Krippe und Tränke je Box (Regel 15) folgen den gespeicherten Bedürfnissen und haben
    keinen eigenen Wert im Spielstand (STA-012, STA-013).
  - Setzen des Tipps-Merkers durch „Verstanden" (Regel 37): STA-023.

## Design (SSoT)
Kein UI. „Mein Pferd", Begrüßung und Ergebnisanzeige sehen aus wie bisher; es ändert sich nur,
woher ihre Daten kommen.

## Akzeptanzkriterien
### Übernahme des bisherigen Pferdes
- [x] Ein Spielstand der bisherigen Version zeigt nach dem ersten Start dieser Version sein Pferd
  mit unverändertem Namen, unveränderter Fellfarbe und unverändertem Kopfabzeichen als Startpferd in
  Box 1 (Regel 3). (Nachweis: `stable-save.test.js` › „turns the single horse into the start horse
  in box 1 (A1-A3)"; `stable-schema.test.js` › „makes the horse of a version 1 save the start horse
  in box 1"; Smoke `profile.spec.js` › „a version 1 save boots into the menu, notes the met move-ins silently and is stored as version 2" (Menü als erster Bildschirm))
- [x] Dieses Startpferd hat die Größe Pferd, keine offenen Bedürfnisse, keine gegebenen Extras,
  eine saubere Box und keine Decke (Regel 3). (Nachweis: `stable-schema.test.js` › „makes the
  horse of a version 1 save the start horse in box 1 (A1-A3)"; `stable-save.test.js` › „turns the
  single horse into the start horse in box 1 (A1-A3)")
- [x] Das Startpferd ist das gewählte Pferd (Regel 3). (Nachweis: `stable-save.test.js` › „turns
  the single horse into the start horse in box 1 (A1-A3)", `selectedBox: 1`)
- [x] Der Fortschritt des bisherigen Spielstands ist vollständig da: Freigeschaltete Parcours,
  Sterne, Bestleistungen, Auszeichnungen mit Datum, Zähler und Einstellungen sind unverändert
  (Regel 3, SRT-Regel 47). (Nachweis: `stable-save.test.js` › „keeps progress and settings (A4)";
  `stable-schema.test.js` › „keeps raw.horse, the progress and unknown sections as they were")
- [x] Die Übernahme geschieht nur einmal: Ändert das Kind danach Name oder Aussehen, gelten bei
  jedem weiteren Start die geänderten Werte (Regeln 3, 32). (Nachweis: `stable-save.test.js` › „a
  later change is kept at the next start, with no second takeover (A5)"; `stable-schema.test.js` ›
  „applied twice it changes nothing", „keeps an existing stable area")
- [x] Ein bestehender Spielstand, in dem die Namensfrage schon beantwortet oder übersprungen wurde
  oder der schon einen gültigen Namen hat, fragt nach der Übernahme nicht erneut nach dem Namen
  (Regel 3, SRT-Regel 43). (Nachweis: `horse-service.test.js` › „a migrated save with its name
  answered does not ask again (A6, A7)", „counts an old save with a valid name but no answered
  flag as answered"; Smoke `profile.spec.js` › „a version 1 save boots into the menu, notes the met move-ins silently and is stored as version 2" (kein Namensdialog))
- [x] Ein bestehender Spielstand ohne Pferdenamen und ohne beantwortete Namensfrage: Das Startpferd
  heißt „Blitz" (Englisch: „Flash"), und die Namensfrage erscheint wie bisher bei jedem Start, bis
  sie beantwortet oder übersprungen wurde (SRT-Regel 43). (Nachweis: `stable-schema.test.js` › „a
  name that is not readable becomes "no own name"; a missing flag becomes false";
  `horse-service.test.js` › „still asks when the saved name is not valid and the flag is missing";
  `name-prompt.test.js` › „skipping keeps the default name (no own name), counts as answered and goes on")
- [x] Die Pferde-Daten des bisherigen Spielstands stehen nach dem Speichern mit dieser Version
  unverändert weiter im Spielstand (SRT-Regel 47). (Nachweis: `stable-save.test.js` › „writes
  version 2 with stable and keeps the old horse area (A8)"; Smoke `profile.spec.js` › „a version 1
  save boots into the menu, notes the met move-ins silently and is stored as version 2", gespeichertes `horse`)

### Neuer Spielstand
- [x] Ein neuer Spielstand hat genau ein Pferd: das Startpferd in Box 1 mit dem Vorgabe-Namen der
  Sprache („Blitz" bzw. „Flash"), Fellfarbe Brauner, Kopfabzeichen Stern und Größe Pferd, ohne
  offene Bedürfnisse, ohne gegebene Extras, mit sauberer Box und ohne Decke. Es ist das gewählte
  Pferd (Regeln 2, 3, SRT-Regel 43). (Nachweis: `stable-service.test.js` › „a new save shows eight
  boxes, only box 1 with a horse (A9, A10)", „describes the start horse in its basic state";
  `stable-schema.test.js` › „is exactly the start horse in box 1 and a fresh counter"; `name-prompt.test.js` › „skipping keeps the default name (no own name), counts as answered and goes on")
- [x] In einem neuen Spielstand steht der Versorgt-Zähler auf 0, keine Einzugs-Bedingung gilt als
  erfüllt, und kein Einzug steht an (Regeln 24, 25). (Nachweis: `stable-service.test.js` › „a new
  save shows eight boxes, only box 1 with a horse (A9, A10)"; `stable-schema.test.js` › „is
  exactly the start horse in box 1 and a fresh counter")
- [x] Bei einem neuen Spielstand erscheint die Namensfrage wie bisher vor den Bedienungs-Tipps und
  dem Hauptmenü. Beantworten und Überspringen wirken wie bisher (SRT-Regeln 43, 56). (Nachweis:
  `start-flow.test.js` › „first start: name question, controls help, then the menu (rule 56)";
  `name-prompt.test.js` › „OK is off at the start, for blank and too long names, on for a valid one", „submitting saves the trimmed name, marks the question as answered and goes on", „an invalid name is not saved and does not go on", „skipping keeps the default name (no own name), counts as answered and goes on"; Smoke `profile.spec.js` › „appears before the menu and after a reload, then leads through the help to the menu")

### Speichern
- [x] Je Pferd sind Name, Größe, Fellfarbe und Kopfabzeichen gespeichert: Eine Änderung ist nach dem
  Neuladen vorhanden (Regel 32). (Nachweis: `stable-save.test.js` › „name, size, coat and marking
  of box 3 survive a reload without a flush (A12, A16)"; `stable-service.test.js` ›
  „setHorseAppearance" › „saves size, coat and marking and returns them (A12)")
- [x] Je Pferd ist der Stand jedes Bedürfnisses gespeichert, einschließlich Teilfortschritt beim
  Putzen (z. B. schon fertige Werkzeuge und Körperstellen): Nach dem Neuladen ist er unverändert
  (Regel 32). (Nachweis: `stable-save.test.js` › „partial care progress, extras, box state and
  blanket survive (A13, A14)"; `stable-service.test.js` › „a partial grooming progress is saved
  (A13)")
- [x] Je Pferd sind die gegebenen Extras, der Zustand der Box (schmutzig, ausgemistet, sauber) und
  die Decke gespeichert: Nach dem Neuladen sind sie unverändert (Regel 32). (Nachweis:
  `stable-save.test.js` › „partial care progress, extras, box state and blanket survive (A13,
  A14)", „bedding down leaves a clean box after a reload (A14)")
- [x] Das gewählte Pferd, der Versorgt-Zähler, die erfüllten Einzugs-Bedingungen und die
  anstehenden Einzüge sind gespeichert: Nach dem Neuladen sind sie unverändert (Regel 32).
  (Nachweis: `stable-save.test.js` › „selected box, counter, met boxes and pending move-ins
  survive (A15)", „the care counter … survives a reload (A37)")
- [x] Gespeichert wird sofort bei jeder Änderung, ohne Speichern-Button: Wird die App direkt nach
  einer Änderung geschlossen oder neu geladen, ist die Änderung beim nächsten Start vorhanden
  (Regel 32). (Nachweis: `stable-save.test.js` › „every service change is saved at once
  (A12-A18)", Neuladen ohne `flush`; `stable-service.test.js` › „saves every change at once")
- [x] Der Merker, ob der Abschnitt „Stall" der Bedienungs-Tipps schon mit „Verstanden" geschlossen
  wurde, zählt zu den Einstellungen: Ist er gesetzt, bleibt er nach dem Neuladen gesetzt (Regel 32).
  (Nachweis: `stable-schema.test.js` › „adds the stableHelpSeen settings field …";
  `stable-save.test.js` › „stableHelpSeen survives (A17)")
- [x] Kann der Browser nicht speichern, wirken alle Änderungen am Stall in der laufenden Sitzung
  weiter. Das Spiel bleibt bedienbar und zeigt den bekannten Hinweis einmal je Sitzung
  (SRT-Regel 46). (Nachweis: `stable-save.test.js` › „without a working storage the changes stay
  in memory and the notice shows once (A18)"; `notices-rules.test.js` › „shows a message that the "OK" button removes"; Smoke `app.spec.js` › „saving blocked …: notice once per session, app usable" (Hinweis nach echtem Neuladen nicht erneut)

### Fehlerhafte Daten
- [x] Sind die Stall-Daten teilweise unlesbar, startet das Spiel trotzdem. Lesbare Felder bleiben
  erhalten, unlesbare bekommen ihre Vorgabe (SRT-Regel 47). (Nachweis: `stable-schema.test.js` ›
  „sanitizeStable" (Tabellen je Feld); `stable-save.test.js` › „starts with a broken stable area
  (A19)")
- [x] Das Startpferd in Box 1 ist immer vorhanden, auch wenn seine Daten fehlen oder unlesbar sind
  (Regel 2, SRT-Regel 47). (Nachweis: `stable-schema.test.js` › „%s: box 1 comes back from the
  defaults", „box 1 missing or unreadable: start horse, but readable fields stay")
- [x] Zeigt das gewählte Pferd im Spielstand auf eine Box ohne Pferd, gilt das Startpferd als
  gewählt (SRT-Regel 47). (Nachweis: `stable-schema.test.js` › „selectedBox" › „%s becomes box 1";
  `stable-service.test.js` › „a selected box without a horse falls back to box 1 (A21)")
- [x] Daten im Spielstand, die diese Version nicht kennt, bleiben beim Speichern unverändert
  erhalten (SRT-Regel 47). (Nachweis: `stable-save.test.js` › „unknown data stays (A22)",
  „keeps unknown sections and the old horse area in the stored JSON (A22)";
  `stable-schema.test.js` › „keeps unknown fields in the area, in a horse and in its needs")
- [x] Steht im Spielstand in einer der Boxen 2 bis 8 ein Pferd, ohne dass die Einzugs-Bedingung
  dieser Box als erfüllt vermerkt ist, gilt die Bedingung nach dem Laden als erfüllt: Das Pferd
  bleibt, und für diese Box steht kein Einzug an (Regel 25, SRT-Regel 47). (Nachweis:
  `stable-schema.test.js` › „adds every occupied box from 2 up (A23)"; `roster.test.js` ›
  „skips occupied boxes, box 1, duplicates and invalid entries")

### Name
- [x] Ein Pferd ohne eigenen Namen zeigt den Vorgabe-Namen seiner Box in der eingestellten Sprache.
  Nach einem Sprachwechsel zeigt es den Vorgabe-Namen der neuen Sprache (Regel 27). (Nachweis:
  `stable-service.test.js` › „uses the name key of the box (A24)"; `greeting.test.js` › „shows the selected horse; its default name follows the language")
- [x] Wird als Name genau der Vorgabe-Name der eingestellten Sprache eingegeben, zählt das nicht als
  eigener Name: Der Name folgt weiter der Sprache (Regel 27). (Nachweis: `stable-service.test.js` ›
  „typing the default name means "no own name" (A25)"; `horse-service.test.js` › „typing the
  language default name …"; `name-prompt.test.js` › „typing the language default name keeps it following the language (name stays empty)")
- [x] Ein eigener Name bleibt bei einem Sprachwechsel unverändert (Regel 27). (Nachweis: `greeting.test.js` ›
  „an own name of the selected horse stays in both languages")
- [x] Ein ungültiger Name (nach Entfernen der Leerzeichen am Rand leer oder länger als 16 Zeichen)
  wird nicht gespeichert; es gilt der letzte gültige Name (Regel 11, SRT-Regel 43). (Nachweis:
  `stable-service.test.js` › „rejects %s and keeps the last name (A27)"; `horse-service.test.js`
  › „does not save an invalid name and keeps the last valid one")

### Gewähltes Pferd in Menü und beim Reiten
- [x] Die Begrüßung im Hauptmenü zeigt den Namen des gewählten Pferdes, auch wenn ein anderes Pferd
  als das Startpferd gewählt ist (Regel 30). (Nachweis: `greeting.test.js` › „shows the selected horse; its default name follows the language", „an own name of the selected horse stays in both languages")
- [x] Die Ergebnisanzeige zeigt den Namen des gewählten Pferdes, auch wenn ein anderes Pferd als
  das Startpferd gewählt ist (Regel 30). (Nachweis: `courses/screens-flow.test.js` › „names the horse that rode, not the selected one", „without a horse box it names the selected horse")
- [x] „Parcours" und „Freier Modus" im Hauptmenü reiten mit Fellfarbe und Kopfabzeichen des
  gewählten Pferdes (Regel 30). (Nachweis: `ride-screen.test.js` › „free: the grey horse of box 4 and the black horse of box 3 are shown",
  „course: the grey horse of box 4 and the black horse of box 3 are shown";
  `stable-service.test.js` › „returns the horse of the selected box with its coat and marking
  (A30)")
- [x] „Mein Pferd" zeigt und ändert weiter Name, Fellfarbe und Kopfabzeichen des Startpferdes in
  Box 1. Jede Änderung ist sofort am Pferd sichtbar und gespeichert (Regel 32, SRT-Regel 43).
  (Nachweis: `horse-service.test.js` › „the horse service always works on box 1 (A31)")

### Versorgt-Zähler und Einzüge
- [x] Wird das letzte offene Bedürfnis eines Pferdes erfüllt, steigt der Versorgt-Zähler um 1 und
  ist sofort gespeichert (Regel 24). (Nachweis: `stable-service.test.js` › „the last open need
  counts as "cared" and raises the counter by one (A32)"; `stable-save.test.js` › „the care
  counter … survives a reload (A37)")
- [x] Ist „verschwitzt" das letzte offene Bedürfnis, steigt der Versorgt-Zähler schon mit dem Start
  von Trockenführen bzw. Abspritzen um 1, nicht erst am Ende des Ablaufs (Regeln 22, 24).
  (Nachweis: `stable-service.test.js` › „only "sweaty" open: dry walk and wash both count (A33)")
- [x] Der Versorgt-Zähler gilt über alle Pferde: Werden zwei verschiedene Pferde versorgt, steigt
  er um 2 (Regel 24). (Nachweis: `stable-service.test.js` › „two horses cared for each once: plus
  two (A34)")
- [x] Wurde ein Pferd mehrmals geritten und dann einmal versorgt, steigt der Zähler um 1 (Regel 24).
  (Nachweis: `stable-service.test.js` › „a horse ridden three times and then cared for counts once
  (A35)")
- [x] Eine Pflege-Aktion, die nicht das letzte offene Bedürfnis erfüllt, und jede Pflege-Aktion an
  einem Pferd ohne offene Bedürfnisse ändern den Zähler nicht (Regeln 16, 24). (Nachweis:
  `stable-service.test.js` › „an action on a horse with two or more open needs does not count
  (A36)", „an action on a horse without open needs never counts (A36)")
- [x] Erreicht der Versorgt-Zähler 5 bzw. 15, ist die Einzugs-Bedingung von Box 7 bzw. Box 8 sofort
  als erfüllt gespeichert, und der Einzug steht an (Regeln 25, 32). (Nachweis:
  `stable-service.test.js` › „the action that reaches the count from %s notes box %s and reports
  it"; `stable-save.test.js` › „the care counter %i to the next one meets box %i and survives a
  reload (A37)")
- [x] Die Pflege-Aktion, mit der der Versorgt-Zähler 5 bzw. 15 erreicht, meldet das neue Pferd für
  Box 7 bzw. Box 8 genau einmal. Jede andere Pflege-Aktion meldet kein neues Pferd (Regeln 25, 26).
  (Nachweis: `stable-service.test.js` › „care count moves in horse 7 and 8 (A37, A38)", „a
  condition met earlier but not noted stays silent", „counts below the limit report nothing")
- [x] Ein bestehender Spielstand, der Einzugs-Bedingungen schon erfüllt, hat nach dem Start dieser
  Version genau diese Einzüge als anstehend gespeichert, in Reihenfolge der Box-Nummer. Beispiel:
  Parcours 1 und 3 beendet und 3 Auszeichnungen erhalten ergibt anstehende Einzüge für Box 2, 3
  und 5 (Regel 25). (Nachweis: `stable-service.test.js` › „notes the conditions that are already
  met, silently (A39, A40)"; Smoke `profile.spec.js` › „a version 1 save boots into the menu, notes the met move-ins silently and is stored as version 2", `metBoxes` [2, 3, 5])
- [x] Für diese schon erfüllten Bedingungen erscheint keine Ankündigung: keine Einblendung und kein
  Eintrag in einer Ergebnisanzeige (Regel 26). (Nachweis: Smoke `profile.spec.js` › „a version 1
  save boots into the menu, notes the met move-ins silently and is stored as version 2", kein Toast;
  `stable-service.test.js` › „writes only metBoxes"; `main.js` ignoriert das Ergebnis)
- [x] Eine einmal erfüllte Bedingung bleibt erfüllt und wird kein zweites Mal vermerkt: Jede
  Bedingung bringt genau ein Pferd (Regel 25). (Nachweis: `stable-service.test.js` › „a second
  call finds nothing new and saves nothing (A41)", „keeps a box in metBoxes after the move-in
  (A41)")
- [x] Ein Einzug ist sofort gespeichert: Danach steht das neue Pferd mit den Vorgaben seiner Box
  (Vorgabe-Name, Größe, Fellfarbe, Kopfabzeichen) im Spielstand, ohne offene Bedürfnisse, ohne
  gegebene Extras, mit sauberer Box und ohne Decke. Der Einzug steht nicht mehr an. Wird die App
  direkt danach geschlossen oder neu geladen, ist das unverändert (Regeln 26, 27, 32). (Nachweis:
  `stable-service.test.js` › „moveIn gives the box its default horse in the basic state (A42)";
  `stable-save.test.js` › „a moved-in horse has its defaults after a reload and is no longer
  pending (A42)")

### Fortschritt löschen
- [x] „Fortschritt löschen" entfernt alle Pferde außer dem Startpferd (Regel 33). (Nachweis:
  `progress-service.test.js` › „also resets the stable: only the start horse stays, in the basic
  state (R33)"; `reset-section.test.js` › „confirming resets the stable: only the start horse stays, settings stay")
- [x] Das Startpferd behält dabei Name, Größe, Fellfarbe und Kopfabzeichen und ist danach das
  gewählte Pferd (Regel 33). (Nachweis: `stable-service.test.js` › „only the start horse stays,
  with name and looks, in the basic state"; `roster.test.js` › „keeps name, size, coat and
  marking of the start horse"; `reset-section.test.js` › „confirming resets the stable: only the start horse stays, settings stay")
- [x] Danach sind Versorgt-Zähler, erfüllte Einzugs-Bedingungen und anstehende Einzüge wie beim
  ersten Start: Zähler 0, keine Bedingung erfüllt, kein Einzug steht an (Regel 33). (Nachweis:
  `stable-service.test.js` › „only the start horse stays, with name and looks, in the basic
  state"; `reset-section.test.js` › „confirming resets the stable: only the start horse stays, settings stay")
- [x] Danach ist der Zustand des Startpferds wie beim ersten Start: keine offenen Bedürfnisse,
  keine gegebenen Extras, saubere Box, keine Decke (Regel 33). (Nachweis:
  `progress-service.test.js` › „also resets the stable: …"; `reset-section.test.js` › „confirming resets the stable: only the start horse stays, settings stay")
- [x] Die Einstellungen bleiben erhalten, auch der Merker für den Abschnitt „Stall" der
  Bedienungs-Tipps (Regeln 32, 33). (Nachweis: `progress-service.test.js` › „resets the progress
  fields and leaves the settings alone (rule 48)"; `reset-section.test.js` › „confirming resets the stable: only the start horse stays, settings stay")
- [x] Nach dem Löschen lassen sich die Pferde neu verdienen: Wird eine Einzugs-Bedingung erneut
  erfüllt, steht ihr Einzug wieder an (Regel 33). (Nachweis: `stable-service.test.js` › „a
  condition that is met again is reported again (A48)")
- [x] Parcours-Freischaltung, Bestleistungen, Sterne, Auszeichnungen und Zähler werden wie bisher
  zurückgesetzt (SRT-Regel 48). (Nachweis: `progress-service.test.js` › „resets the progress
  fields and leaves the settings alone (rule 48)"; `reset-section.test.js` › „is not offered from the pause menu", „asks first: the question shows and the safe choice has the focus", „"Cancel" changes nothing", „confirming resets the progress and keeps the settings and the horse")
- [x] Der Zustand nach „Fortschritt löschen" ist sofort gespeichert und nach dem Neuladen derselbe
  (Regeln 32, 33). (Nachweis: `stable-save.test.js` › „deleting the progress resets the stable and
  the reload agrees (A50)"; `reset-section.test.js` › „confirming resets the stable: only the start horse stays, settings stay")

## Links
- Konzept: [../concept.md](../concept.md) Regeln 2, 3, 11, 16, 22, 24, 25, 26, 27, 30, 32, 33;
  Grenzfälle „Spielstand ohne Pferdenamen", „Speichern nicht möglich"
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Datenformat" („Spielstand v2", „Migration v1 → v2"), „Anwendungs-Dienste"
  („stable-service.js"), „Tests" (Reihenfolge für `profile.spec.js`; `ride.spec.js` nur dieses
  Ticket), „Umsetzungswellen und Datei-Ownership" (Zwischenstand zwischen den beiden PRs,
  `ride-screen.js`, `main.js`, SRT-Konzept), „Entscheidungen" (Migration auf Speicher-Ebene;
  anstehende Einzüge abgeleitet)
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 43, 46, 47, 56; anzupassen mit diesem Ticket: Regel 44 und Regel 48 (dort nur das
  Verhalten; den Satz zur Sicherheitsabfrage ergänzt STA-022)
- Vorgänger: STA-002 (Fachlogik und Bereinigung je Pferd); bisheriger Stand aus
  [SRT-005](../../springreiten-trainer/tasks/SRT-005-web-pferd-auszeichnungen.md)
- Nachfolger: STA-008 (Reiteinheit), STA-015 (Pony beim Reiten), STA-016 (Stall-Bildschirm)
- Gleiche Welle, parallel: STA-009, STA-010, STA-011, STA-012, STA-013, STA-014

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: jedes Kriterium oben mit Test bzw.
  Smoke-Test belegt)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: `gates.sh … full` auf `3426ae4`:
  lint, format, test (2204 bestanden), build, smoke (106 bestanden) grün; 2 Review-Runden,
  0 blocker/major)
- [x] Konzept/Doku nachgezogen (Nachweis: SRT-Konzept Regeln 44 und 48, Architektur
  `docs/specs/pferdestall/architecture.md` und Mini-Spec
  `docs/specs/pferdestall/STA-007-spielstand-mehrere-pferde.md` in `3426ae4`)
- [ ] PR/MR gemerged

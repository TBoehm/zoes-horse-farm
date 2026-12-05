---
id: STA-008
title: Reiteinheit – Bedürfnisse entstehen durch Reiten, neue Pferde werden erkannt
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-007]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept Pferdestall, Regel 14. Pferde werden nur durch Reiten hungrig, durstig, schmutzig
und verschwitzt, nie durch Wartezeit. Beim Reiten werden außerdem Einzugs-Bedingungen erfüllt
(Regeln 25, 26), und eine Bestleistung merkt sich ihr Pferd (Regel 31).

Welle 2 laut Architektur (PR „Grundlagen"), zweites Glied der Kette STA-007 → STA-008 → STA-015.
Parallel laufen in Welle 2 STA-009 bis STA-014; mit ihnen teilt dieses Ticket keine Code- und keine
Test-Datei. Das SRT-Konzept ändern in Welle 2 mehrere Tickets, aber nie dieselbe Stelle: Dieses
Ticket ändert dort nur die Begriffe, keine Regel. Für das Kind unsichtbar: Bedürfnisse und neue
Pferde stehen nur im Spielstand. Zu sehen sind die Bedürfnisse erst im Stall (ab STA-016), die
Ankündigung neuer Pferde kommt mit STA-022.

Zwischenstand zwischen den beiden PRs: Der PR „Grundlagen" wird vor dem PR „Stall" ausgeliefert.
Einzugs-Bedingungen, die das Kind in dieser Zeit beim Reiten erfüllt, werden still vermerkt: Sie
sind gespeichert, und der Einzug steht an, aber es gibt keine Ankündigung. Startet das Kind später
zum ersten Mal die Version mit dem Stall, gelten sie als schon erfüllt; dann genügt das Zeichen am
Menü-Eintrag (Regel 26; Architektur, Abschnitt „Umsetzungswellen und Datei-Ownership"). Es geht
kein Pferd verloren.

Diagnose (Ist):
- Die Ritt-Sitzung kennt nur den einzelnen Ritt bzw. den freien Modus. Einen Zeitraum über mehrere
  Ritte hinweg (Reiteinheit) und eine reine Reitzeit gibt es nicht.
- Reiten ändert nichts am Zustand eines Pferdes.
- Eine Bestleistung speichert Fehler, Zeit und Sterne, aber nicht das Pferd.
- Die Angaben für die Ergebnisanzeige enthalten neue Auszeichnungen, aber keine neuen Pferde. Den
  Pferdenamen liest die Ergebnisanzeige selbst aus dem Spielstand.

Soll:

| | Ist | Soll |
| --- | --- | --- |
| Reiteinheit | gibt es nicht | vom Betreten des Reitplatzes bis zur Rückkehr in Hauptmenü oder Stall, mit summierter reiner Reitzeit; „Nochmal" und „Neu starten" beenden sie nicht |
| Bedürfnisse | ändern sich nie | entstehen beim gerittenen Pferd: bei beendetem Parcours-Ritt oder ab der Mindest-Reitzeit (Richtwert 45 Sekunden), je Reiteinheit höchstens einmal |
| Decke | bleibt | ist zu Beginn jeder Reiteinheit abgenommen |
| Bestleistung | Fehler, Zeit, Sterne | dazu das Pferd |
| Neue Pferde | werden nicht erkannt | erfüllte Einzugs-Bedingungen werden gespeichert und gemeldet: bei Rittende in den Angaben der Ergebnisanzeige, mitten im Reiten als eigenes Ereignis |

Reine Reitzeit: Konzept (Begriff „Reine Reitzeit") und Architektur (Abschnitt „riding-unit.js")
stimmen überein. Der Vorstart nach „Los" zählt, weil dort geritten werden kann. Vorstart-Karte,
Pause, Ergebnisanzeige, Parcours-Auswahl und Zeit im Hintergrund zählen nicht.

## Ziel
Reiten hat Folgen für das gerittene Pferd: Nach einer Reiteinheit mit beendetem Ritt oder genug
Reitzeit hat es alle vier Bedürfnisse offen. Neue Pferde, die sich das Kind beim Reiten verdient,
sind sicher vermerkt, und jede Bestleistung kennt ihr Pferd.

## Scope
- In:
  - Regel 14 (Bedürfnisse entstehen nur durch Reiten), Regel 22 (Decke ab zu Beginn jeder
    Reiteinheit), Regel 25 (erfüllte Einzugs-Bedingungen beim Reiten erkennen), Regel 26 (Daten für
    die Ankündigung: bei Rittende oder sofort; keine Ankündigung, solange der Stall nicht sichtbar
    ist), Regel 30 (Name des gerittenen Pferdes als Angabe der Ergebnisanzeige), Regel 31 (Pferd
    zur Bestleistung, gemeinsamer Fortschritt), Regel 32 (je Bestleistung das Pferd speichern);
    Begriffe „Reiteinheit" und „Reine Reitzeit"; Grenzfälle „App während des Reitens geschlossen
    oder neu geladen", „Pferd mit offenen Bedürfnissen wird erneut geritten", „Zwei Bedingungen
    gleichzeitig erfüllt".
  - Module laut Architektur (Abschnitte „riding-unit.js", „ride-session.js (Erweiterung)",
    „Datenformat"):
    - `src/application/riding-unit.js`: `createRidingUnit({ store, tuning })` mit `onScreen`,
      `addRidingTime`, `courseFinished`.
    - `src/adapters/ui/riding-unit-gate.js`: meldet Bildschirmwechsel an die Reiteinheit.
    - `src/application/ride-session.js`: Abhängigkeit `ridingUnit`; `syncMoveIns` nach
      Sofort-Auszeichnungen (Kommando `{ type: 'newHorses', boxes }` direkt nach
      `{ type: 'badges', ids }`) und nach einem beendeten Ritt (`finished.params.newHorses`).
      Datei-Ownership laut Architektur: erst dieses Ticket, danach STA-015 (Spielwerte der Größe).
    - `src/adapters/ui/screens/ride-screen.js`: nur die Übergabe des Dienstes `ridingUnit` an die
      Ritt-Sitzung (die Sitzung entsteht dort, eine Zeile). Reihenfolge der Besitzer laut
      Architektur (Abschnitt „Umsetzungswellen und Datei-Ownership"): STA-007 (nur Lesezugriff auf
      das gewählte Pferd), STA-008 (nur diese Übergabe), STA-015, STA-021, STA-022. Das Kommando
      `newHorses` wertet der Reit-Bildschirm erst mit STA-022 aus.
    - `src/domain/progress/progress.js` und `src/application/progress-service.js`:
      `finishRide(store, clock, result, { horseBox })`, Feld `horseBox` je Bestleistung.
    - `src/application/result-summary.js`: neue Pferde und Name des gerittenen Pferdes.
    - `src/application/course-catalog.js`: Pferd zur Bestleistung als Daten.
    - Verdrahtung in `src/main.js` (Dienst `ridingUnit`, `riding-unit-gate.js`). `main.js` wird nie
      parallel geändert: in Welle 2 erst STA-007, danach dieses Ticket.
  - Tests: Unit-Tests laut Architektur (Abschnitt „Tests": Reiteinheit über mehrere Ritte, Vorstart
    nach „Los" zählt, Vorstart-Karte und Pause zählen nicht, höchstens einmal). Dazu ein Fall im
    bestehenden Smoke-Test `tests/smoke/courses.spec.js`: Nach einem beendeten Parcours-Ritt im
    Browser sind die Bedürfnisse des gerittenen Pferdes im Spielstand offen (sichert die
    Verdrahtung ab). Eine eigene Smoke-Datei braucht dieses Ticket nicht. `courses.spec.js` ändern
    nacheinander STA-008 und, in Welle 4, STA-021 (Architektur, Abschnitt „Tests").
  - SRT-Konzept anpassen: Bei den Begriffen steht ein Verweis auf „Reiteinheit" und „reine
    Reitzeit" im Stall-Konzept; der Begriff „Ritt" bleibt unverändert (Konzept, Abschnitt
    „Auswirkungen auf den Springreiten-Trainer", letzte Zeile; Architektur, Abschnitt
    „Umsetzungswellen und Datei-Ownership"). Eine Regel des SRT-Konzepts ändert dieses Ticket
    nicht. Das Pferd je Bestleistung deckt SRT-Regel 44 über den Verweis auf Regel 32 des
    Stall-Konzepts ab (STA-007).
- Out:
  - Was das Entstehen der Bedürfnisse am Pferd ändert (Fachlogik): STA-002. Speichern am Pferd und
    Abnehmen der Decke als Dienst: STA-007. Hier nur der Zeitpunkt.
  - Einzugs-Bedingungen über den Versorgt-Zähler (Box 7 und 8): STA-007.
  - Einblendung „neues Pferd" beim Reiten (Auswerten des Ereignisses im Reit-Bildschirm), Zeile in
    der Ergebnisanzeige, Text der Ankündigung (ohne Name und Box, Regel 26), Zeichen am
    Menü-Eintrag, Einzug: STA-022. Bis dahin wertet niemand die Meldungen dieses Tickets aus.
  - Anzeige des Pferdenamens zur Bestleistung in der Parcours-Auswahl: STA-021.
  - Die Ergebnisanzeige liest den Pferdenamen bis STA-021 weiter über das gewählte Pferd (Stand
    aus STA-007); STA-021 stellt sie auf die Angaben aus diesem Ticket um und prüft die Anzeige.
    `src/adapters/ui/screens/courses/screens.js` ändert dieses Ticket nicht; hier wird der Name
    nur an den Angaben geprüft (Unit-Test).
  - „Zum Stall" in Ergebnisanzeige und Pausemenü: STA-021.
  - Längenabhängige Abstände und Größe des Ponys beim Reiten: STA-015.
  - Darstellung der Bedürfnisse im Stall: STA-010, STA-011, STA-013, STA-016.

## Design (SSoT)
Kein UI. Die Ergebnisanzeige sieht aus wie bisher. Neue Pferde stehen nur in ihren Daten und in
einem eigenen Ereignis, jeweils als Box-Nummern. Die sichtbare Ankündigung kommt mit STA-022; ihr
Text nennt weder Name noch Box (Regel 26).

## Akzeptanzkriterien
### Bedürfnisse entstehen durch Reiten
- [ ] Wird ein Parcours-Ritt beendet, sind beim gerittenen Pferd (dem gewählten Pferd) Hunger,
  Durst, Sauberkeit und „verschwitzt" offen, seine Box ist schmutzig, und die Grenze für Extras ist
  wieder frei (Regel 14).
- [ ] Im freien Modus gilt dasselbe, sobald die reine Reitzeit der Reiteinheit die Mindest-Reitzeit
  erreicht (Spielwert, Richtwert 45 Sekunden) (Regel 14).
- [ ] Dasselbe gilt im Parcours ohne beendeten Ritt, sobald die reine Reitzeit die Mindest-Reitzeit
  erreicht. Ein abgebrochener Ritt zählt nur über seine Reitzeit, nicht als beendeter Ritt
  (Regel 14).
- [ ] Schon erreichter Teilfortschritt der Pflege verfällt in diesem Moment, z. B. schon fertige
  Putz-Werkzeuge und Körperstellen (Regel 14).
- [ ] Das ist sofort gespeichert: Wird die App direkt danach geschlossen oder neu geladen, sind die
  vier Bedürfnisse beim nächsten Start offen, die Box ist schmutzig und die Grenze für Extras frei
  (Regel 14).
- [ ] Bedürfnisse entstehen nur beim gerittenen Pferd. Der Zustand aller anderen Pferde bleibt
  unverändert (Regel 14).
- [ ] Eine Reiteinheit ohne beendeten Ritt, deren reine Reitzeit unter der Mindest-Reitzeit bleibt,
  ändert an Bedürfnissen, Box und Extras nichts (Regel 14).
- [ ] Je Reiteinheit entstehen Bedürfnisse höchstens einmal: Weitere Reitzeit oder ein weiterer
  beendeter Ritt in derselben Reiteinheit ändern den Zustand des Pferdes nicht noch einmal
  (Regel 14).
- [ ] Mehrmals reiten ohne Versorgung dazwischen addiert nichts: Nach zwei Reiteinheiten ist der
  Zustand des Pferdes derselbe wie nach einer (Regel 14).
- [ ] Wird ein Pferd mit teilweise erfüllten Bedürfnissen erneut geritten und entstehen dabei
  wieder Bedürfnisse, sind wieder alle vier offen (Regel 14).
- [ ] Der Versorgt-Zähler ändert sich durch Reiten nicht (Regel 24).
- [ ] Ohne Reiten entstehen keine Bedürfnisse, und keine Box wird schmutzig: Hauptmenü,
  Parcours-Auswahl, Vorstart-Karte, Einstellungen und vergangene Zeit (auch Tage) ändern daran
  nichts (Regel 14).
- [ ] Ein Pferd mit offenen Bedürfnissen kann jederzeit geritten werden und reitet und springt wie
  ein Pferd ohne offene Bedürfnisse (Regel 16).

### Reine Reitzeit und Reiteinheit
- [ ] Zur reinen Reitzeit zählt die Zeit, in der geritten werden kann: Vorstart nach „Los",
  Parcours-Ritt und freier Modus (Regel 14).
- [ ] Nicht zur reinen Reitzeit zählen: Pause, Vorstart-Karte, Ergebnisanzeige, Parcours-Auswahl
  und Zeit, in der die App im Hintergrund ist (Regel 14).
- [ ] Die reine Reitzeit summiert sich über alle Ritte (beendet oder abgebrochen) und den freien
  Modus derselben Reiteinheit. Beispiel: Zwei abgebrochene Ritte, die zusammen die Mindest-Reitzeit
  erreichen, lassen die Bedürfnisse entstehen (Regel 14).
- [ ] Eine Reiteinheit beginnt mit dem Betreten des Reitplatzes (Vorstart bzw. freier Modus).
  Vorstart, Parcours-Ritte (beendet oder abgebrochen), Ergebnisanzeige, Parcours-Auswahl nach „Zur
  Auswahl" oder „Nächster Parcours" und freier Modus dazwischen gehören zur selben Reiteinheit
  (Regel 14).
- [ ] „Neu starten" im Pausemenü beendet die Reiteinheit nicht: Die bisherige reine Reitzeit bleibt
  erhalten und zählt weiter. Beispiel beim Richtwert 45 Sekunden: 30 Sekunden freier Modus, „Neu
  starten", weitere 15 Sekunden freier Modus lassen die Bedürfnisse entstehen (Regel 14,
  SRT-Regel 39).
- [ ] „Nochmal" in der Ergebnisanzeige beendet die Reiteinheit nicht: Der nächste Ritt gehört zur
  selben Reiteinheit und ändert den Zustand des Pferdes nicht noch einmal (Regel 14, SRT-Regel 35).
- [ ] Eine Reiteinheit endet erst, wenn das Kind ins Hauptmenü oder in den Stall zurückkehrt oder
  die App geschlossen bzw. neu geladen wird. Die nächste Reiteinheit beginnt mit reiner Reitzeit 0.
  Beispiel beim Richtwert 45 Sekunden: 30 Sekunden freier Modus, zurück ins Hauptmenü, wieder
  30 Sekunden freier Modus lassen keine Bedürfnisse entstehen (Regel 14).
- [ ] Wird die App während des Reitens geschlossen oder neu geladen, bleiben schon entstandene
  Bedürfnisse bestehen. Waren noch keine entstanden, sind Bedürfnisse, Box und Extras danach
  unverändert (Regel 14).
- [ ] Das Konzept des Springreiten-Trainers nennt bei seinen Begriffen einen Verweis auf
  „Reiteinheit" und „reine Reitzeit" im Stall-Konzept. Der Begriff „Ritt" steht dort unverändert
  (Regel 14).

### Decke
- [ ] Zu Beginn jeder Reiteinheit ist die Decke des gerittenen Pferdes abgenommen, und das ist
  gespeichert (Regel 22).
- [ ] Ohne Betreten des Reitplatzes bleibt eine aufgelegte Decke aufgelegt, z. B. wenn das Kind die
  Parcours-Auswahl öffnet und mit „Zurück" wieder verlässt (Regeln 22, 28).

### Bestleistung und Pferd
- [ ] Eine neue Bestleistung merkt sich, mit welchem Pferd sie geritten wurde. Das ist gespeichert
  und nach dem Neuladen vorhanden (Regeln 31, 32).
- [ ] Überbietet ein anderes Pferd eine Bestleistung, gehört sie danach diesem Pferd. Ein beendeter
  Ritt, der keine neue Bestleistung ist, ändert das gemerkte Pferd nicht (Regel 31).
- [ ] Bestleistungen aus der Zeit vor dem Stall gehören zum Startpferd (Regel 31).
- [ ] Die Angaben der Parcours-Auswahl enthalten zu jeder Bestleistung den aktuellen Namen ihres
  Pferdes: Wird das Pferd umbenannt, gilt der neue Name auch für seine früheren Bestleistungen
  (Regel 31).
- [ ] Parcours-Freischaltung, Sterne, Bestleistungen, Auszeichnungen und Zähler gelten gemeinsam
  für alle Pferde: Ein beendeter Ritt mit einem anderen Pferd als dem Startpferd schaltet frei,
  zählt und wertet wie ein Ritt mit dem Startpferd (Regel 31).
- [ ] Die Angaben zu einem beendeten Ritt, aus denen die Ergebnisanzeige entsteht, enthalten den
  Namen des Pferdes, mit dem der Ritt geritten wurde. Geprüft an den Angaben, nicht an der Anzeige
  (Regel 30).

### Neue Pferde erkennen
- [ ] Wird mit einem beendeten Ritt eine Einzugs-Bedingung erstmals erfüllt (Parcours 1, 3 oder 5
  beendet; 3 oder 6 Auszeichnungen durch eine Auszeichnung „bei Rittende"), ist sie sofort als
  erfüllt gespeichert, und der Einzug in genau diese Box steht an (Regeln 25, 32).
- [ ] In diesem Fall melden die Angaben der Ergebnisanzeige dieses Ritts das neue Pferd. Ein
  Ereignis für eine Einblendung gibt es dafür nicht (Regel 26).
- [ ] Wird eine Einzugs-Bedingung mitten im Reiten durch eine „sofort" vergebene Auszeichnung
  erstmals erfüllt (auch im Vorstart, im freien Modus und in einem später abgebrochenen Ritt), ist
  sie sofort als erfüllt gespeichert, und der Einzug steht an (Regeln 25, 32).
- [ ] In diesem Fall meldet das Spiel das neue Pferd als eigenes Ereignis direkt nach dem Ereignis
  der Auszeichnung, ohne das Reiten zu unterbrechen. In den Angaben der Ergebnisanzeige eines
  danach beendeten Ritts steht dieses Pferd nicht noch einmal (Regel 26).
- [ ] Werden zum selben Zeitpunkt zwei Bedingungen erfüllt (beide bei Rittende oder beide im selben
  Moment mitten im Reiten), stehen beide Einzüge an, und beide neuen Pferde stehen in derselben
  Meldung, in Reihenfolge der Box-Nummer (Regeln 25, 26).
- [ ] Wird im selben Ritt eine Bedingung mitten im Reiten und eine andere bei Rittende erfüllt,
  wird jedes der beiden Pferde genau einmal gemeldet: das eine als eigenes Ereignis, das andere in
  den Angaben der Ergebnisanzeige (Regel 26).
- [ ] Anstehende Einzüge stehen immer in Reihenfolge der Box-Nummer an, egal in welcher Reihenfolge
  ihre Bedingungen erfüllt wurden. Beispiel: Erst Box 5, dann Box 2 erfüllt ergibt die Reihenfolge
  Box 2, Box 5 (Regel 8).
- [ ] Jede Bedingung wird nur beim ersten Erfüllen erkannt: Ein weiterer beendeter Ritt desselben
  Parcours und eine schon früher erfüllte Bedingung melden kein neues Pferd (Regel 25).
- [ ] Ein abgebrochener Ritt erfüllt keine Bedingung „Parcours beendet" (Regel 25, SRT-Regel 40).
- [ ] Eine Bedingung wird unabhängig davon erkannt, ob Boxen mit kleinerer Nummer noch frei sind:
  Werden z. B. 3 Auszeichnungen erreicht, bevor Parcours 3 beendet ist, steht der Einzug in Box 5 an
  (Regel 25).

### Solange der Stall noch nicht sichtbar ist
- [ ] Solange der Stall noch nicht sichtbar ist (Stand nach diesem Ticket), erscheint für eine beim
  Reiten erfüllte Einzugs-Bedingung keine Ankündigung: keine Einblendung beim Reiten und keine
  Zeile in der Ergebnisanzeige (Regel 26).
- [ ] Solange der Stall noch nicht sichtbar ist, geht dabei nichts verloren: Eine beim Reiten
  erfüllte Einzugs-Bedingung bleibt als erfüllt gespeichert, und ihr Einzug steht auch nach dem
  Neuladen weiter an (Regeln 25, 26, 32).

### Bestehendes bleibt
- [ ] Wertung, Sterne, Freischaltung, Sprungzähler und Auszeichnungen (sofort und bei Rittende)
  verhalten sich wie bisher; ein abgebrochener Ritt bleibt ohne Wertung (SRT-Regeln 35, 40, 49).
- [ ] Die Ergebnisanzeige ist nach diesem Ticket unverändert: Sie sieht aus wie bisher und zeigt
  den Pferdenamen an derselben Stelle wie bisher (Regel 30, SRT-Regel 35).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 8, 14, 16, 22, 24, 25, 26, 28, 30, 31, 32; Begriffe
  „Reiteinheit" und „Reine Reitzeit"; Grenzfälle „App während des Reitens geschlossen oder neu
  geladen", „Pferd mit offenen Bedürfnissen wird erneut geritten", „Zwei Bedingungen gleichzeitig
  erfüllt"
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Anwendungs-Dienste" („stable-service.js", „riding-unit.js", „ride-session.js
  (Erweiterung)"), „Datenformat" („Spielstand v2", Feld `horseBox`), „Tests" (auch Reihenfolge für
  `courses.spec.js`), „Umsetzungswellen und Datei-Ownership" (Zwischenstand zwischen den beiden
  PRs, `ride-session.js`, `ride-screen.js`, `main.js`, SRT-Konzept)
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Begriffe „Ritt" und „Vorstart", Regeln 26, 35, 39, 40, 49; anzupassen mit diesem Ticket: Begriffe
  (Verweis auf „Reiteinheit" und „reine Reitzeit")
- Vorgänger: STA-007 (Spielstand und Stall-Dienst; bringt die Fachlogik aus STA-002 mit)
- Nachfolger: STA-015 (Pony beim Reiten), STA-021 („Zum Stall", Pferdename in Ergebnisanzeige und
  Parcours-Auswahl), STA-022 (Ankündigung neuer Pferde)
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
- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

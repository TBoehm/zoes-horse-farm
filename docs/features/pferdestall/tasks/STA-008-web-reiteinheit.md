---
id: STA-008
title: Reiteinheit – Bedürfnisse entstehen durch Reiten, neue Pferde werden erkannt
status: in-review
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
- [x] Wird ein Parcours-Ritt beendet, sind beim gerittenen Pferd (dem gewählten Pferd) Hunger,
  Durst, Sauberkeit und „verschwitzt" offen, seine Box ist schmutzig, und die Grenze für Extras ist
  wieder frei (Regel 14). (Nachweis: `riding-unit.test.js` › „a finished course ride opens the four
  needs and dirties the box"; `ride-session.test.js` › „riding unit with the real service" › „a
  finished course ride opens the needs of the horse"; Smoke `courses.spec.js` › „a whole ride ends on the results screen; the result is saved and read back")
- [x] Im freien Modus gilt dasselbe, sobald die reine Reitzeit der Reiteinheit die Mindest-Reitzeit
  erreicht (Spielwert, Richtwert 45 Sekunden) (Regel 14). (Nachweis: `riding-unit.test.js` › „riding
  time counts: below the limit nothing opens, at the limit it does", „time without a finished course
  opens the needs too (free riding)"; `ride-session.test.js` › „free riding opens the needs only
  with the minimum riding time"; `tuning.test.js` (`minRidingTimeS` 45))
- [x] Dasselbe gilt im Parcours ohne beendeten Ritt, sobald die reine Reitzeit die Mindest-Reitzeit
  erreicht. Ein abgebrochener Ritt zählt nur über seine Reitzeit, nicht als beendeter Ritt (Regel
  14). (Nachweis: `ride-session.test.js` › „an aborted course ride under the minimum leaves the
  horse as it was", „continuing the same unit after an abort reaches the minimum", „reports a
  finished ride once, after its last step, and aborted rides never")
- [x] Schon erreichter Teilfortschritt der Pflege verfällt in diesem Moment, z. B. schon fertige
  Putz-Werkzeuge und Körperstellen (Regel 14). (Nachweis: `riding-unit.test.js` › „a horse with
  partly done care is opened afresh")
- [x] Das ist sofort gespeichert: Wird die App direkt danach geschlossen oder neu geladen, sind die
  vier Bedürfnisse beim nächsten Start offen, die Box ist schmutzig und die Grenze für Extras frei
  (Regel 14). (Nachweis: `riding-unit.test.js` › „the needs are saved at once and a reload does not
  change them back", „a reload mid-ride forgets the time but keeps what was opened"; Smoke
  `courses.spec.js` › „a whole ride ends on the results screen; the result is saved and read back" (nach `page.reload()`))
- [x] Bedürfnisse entstehen nur beim gerittenen Pferd. Der Zustand aller anderen Pferde bleibt
  unverändert (Regel 14). (Nachweis: `riding-unit.test.js` › „only the ridden horse changes"; Smoke
  `courses.spec.js` › „a whole ride ends on the results screen; the result is saved and read back" (nur Box 1 im Stall))
- [x] Eine Reiteinheit ohne beendeten Ritt, deren reine Reitzeit unter der Mindest-Reitzeit bleibt,
  ändert an Bedürfnissen, Box und Extras nichts (Regel 14). (Nachweis: `riding-unit.test.js` ›
  „leaving to the menu after less than the minimum time changes nothing"; `ride-session.test.js` ›
  „an aborted course ride under the minimum leaves the horse as it was")
- [x] Je Reiteinheit entstehen Bedürfnisse höchstens einmal: Weitere Reitzeit oder ein weiterer
  beendeter Ritt in derselben Reiteinheit ändern den Zustand des Pferdes nicht noch einmal (Regel
  14). (Nachweis: `riding-unit.test.js` › „opens only once per unit, so care given in between stays
  given"; `ride-session.test.js` › „care given after the first finished ride stays given in the
  second one of the unit")
- [x] Mehrmals reiten ohne Versorgung dazwischen addiert nichts: Nach zwei Reiteinheiten ist der
  Zustand des Pferdes derselbe wie nach einer (Regel 14). (Nachweis: `riding-unit.test.js` › „two
  finished units open the same as one")
- [x] Wird ein Pferd mit teilweise erfüllten Bedürfnissen erneut geritten und entstehen dabei wieder
  Bedürfnisse, sind wieder alle vier offen (Regel 14). (Nachweis: `riding-unit.test.js` › „a second
  unit opens the needs again, also when two needs were met meanwhile", „a horse with partly done
  care is opened afresh")
- [x] Der Versorgt-Zähler ändert sich durch Reiten nicht (Regel 24). (Nachweis:
  `riding-unit.test.js` › „does not touch the cared-for counter")
- [x] Ohne Reiten entstehen keine Bedürfnisse, und keine Box wird schmutzig: Hauptmenü,
  Parcours-Auswahl, Vorstart-Karte, Einstellungen und vergangene Zeit (auch Tage) ändern daran
  nichts (Regel 14). (Nachweis: `riding-unit.test.js` › „screens without riding change nothing in
  the stable", „has no clock: it needs only a store" (Modul ohne Uhr, Zeit nur als `dt`))
- [x] Ein Pferd mit offenen Bedürfnissen kann jederzeit geritten werden und reitet und springt wie
  ein Pferd ohne offene Bedürfnisse (Regel 16). (Nachweis: `ride-session.test.js` › „a horse with
  open needs rides exactly like a cared-for one")

### Reine Reitzeit und Reiteinheit
- [x] Zur reinen Reitzeit zählt die Zeit, in der geritten werden kann: Vorstart nach „Los",
  Parcours-Ritt und freier Modus (Regel 14). (Nachweis: `ride-session.test.js` › „reports every step
  of a free ride", „reports the steps of a course ride from the pre-start phase on";
  `ride-screen.test.js` › „starts in the pre-start phase: horse in halt, riding time counts from the first frame")
- [x] Nicht zur reinen Reitzeit zählen: Pause, Vorstart-Karte, Ergebnisanzeige, Parcours-Auswahl und
  Zeit, in der die App im Hintergrund ist (Regel 14). (Nachweis: `ride-screen.test.js` ›
  „a hidden browser tab pauses the ride; paused frames add no riding time", „paused with Esc: no riding time counts";
  `riding-unit.test.js` › „ends at the screen …" (Parcours-Auswahl ohne Zeitzuwachs); `ride-session.test.js` › „reports nothing after the end of the ride (results
  screen)")
- [x] Die reine Reitzeit summiert sich über alle Ritte (beendet oder abgebrochen) und den freien
  Modus derselben Reiteinheit. Beispiel: Zwei abgebrochene Ritte, die zusammen die Mindest-Reitzeit
  erreichen, lassen die Bedürfnisse entstehen (Regel 14). (Nachweis: `riding-unit.test.js` › „short
  rides over several screens add up"; `ride-session.test.js` › „two aborted course rides in new
  sessions add up in one unit")
- [x] Eine Reiteinheit beginnt mit dem Betreten des Reitplatzes (Vorstart bzw. freier Modus).
  Vorstart, Parcours-Ritte (beendet oder abgebrochen), Ergebnisanzeige, Parcours-Auswahl nach „Zur
  Auswahl" oder „Nächster Parcours" und freier Modus dazwischen gehören zur selben Reiteinheit
  (Regel 14). (Nachweis: `riding-unit.test.js` › „the unit survives course select, pre-start, riding
  again and the results screen", „a second riding screen while one runs does not start a new unit";
  `riding-unit-gate.test.js`)
- [x] „Neu starten" im Pausemenü beendet die Reiteinheit nicht: Die bisherige reine Reitzeit bleibt
  erhalten und zählt weiter. Beispiel beim Richtwert 45 Sekunden: 30 Sekunden freier Modus, „Neu
  starten", weitere 15 Sekunden freier Modus lassen die Bedürfnisse entstehen (Regel 14, SRT-Regel
  39). (Nachweis: `ride-session.test.js` › „restarting the session keeps the unit and its time";
  `ride-screen.test.js` › „restart puts the horse back at the start pose and continues")
- [x] „Nochmal" in der Ergebnisanzeige beendet die Reiteinheit nicht: Der nächste Ritt gehört zur
  selben Reiteinheit und ändert den Zustand des Pferdes nicht noch einmal (Regel 14, SRT-Regel 35).
  (Nachweis: `riding-unit.test.js` › „care given between two finished rides of one unit stays";
  `ride-session.test.js` › „care given after the first finished ride stays given in the second one
  of the unit")
- [x] Eine Reiteinheit endet erst, wenn das Kind ins Hauptmenü oder in den Stall zurückkehrt oder
  die App geschlossen bzw. neu geladen wird. Die nächste Reiteinheit beginnt mit reiner Reitzeit 0.
  Beispiel beim Richtwert 45 Sekunden: 30 Sekunden freier Modus, zurück ins Hauptmenü, wieder 30
  Sekunden freier Modus lassen keine Bedürfnisse entstehen (Regel 14). (Nachweis:
  `riding-unit.test.js` › „ends at the screen …", „time before the menu does not count for a later
  unit", „the stable ends the unit as well"; `ride-screen.test.js` › „"To menu" leaves for the menu; settings and help are pushed over the pause")
- [x] Wird die App während des Reitens geschlossen oder neu geladen, bleiben schon entstandene
  Bedürfnisse bestehen. Waren noch keine entstanden, sind Bedürfnisse, Box und Extras danach
  unverändert (Regel 14). (Nachweis: `riding-unit.test.js` › „reloading (a new unit on the same
  store) starts without time or unit", „a reload mid-ride forgets the time but keeps what was
  opened"; Smoke `courses.spec.js` › „a whole ride ends on the results screen; the result is saved and read back" (Neuladen))
- [x] Das Konzept des Springreiten-Trainers nennt bei seinen Begriffen einen Verweis auf
  „Reiteinheit" und „reine Reitzeit" im Stall-Konzept. Der Begriff „Ritt" steht dort unverändert
  (Regel 14). (Nachweis: `docs/features/springreiten-trainer/concept.md`, Tabelle „Begriffe", Zeile
  „Reiteinheit, reine Reitzeit"; Zeile „Ritt" unverändert (`git diff`))

### Decke
- [x] Zu Beginn jeder Reiteinheit ist die Decke des gerittenen Pferdes abgenommen, und das ist
  gespeichert (Regel 22). (Nachweis: `riding-unit.test.js` › „comes off when the unit starts",
  „stays off after a reload", „comes off only for the ridden horse")
- [x] Ohne Betreten des Reitplatzes bleibt eine aufgelegte Decke aufgelegt, z. B. wenn das Kind die
  Parcours-Auswahl öffnet und mit „Zurück" wieder verlässt (Regeln 22, 28). (Nachweis:
  `riding-unit.test.js` › „stays on when the unit does not start (menu, course select, pre-start,
  results)")

### Bestleistung und Pferd
- [x] Eine neue Bestleistung merkt sich, mit welchem Pferd sie geritten wurde. Das ist gespeichert
  und nach dem Neuladen vorhanden (Regeln 31, 32). (Nachweis: `progress.test.js` › „stores the box
  of the horse with a new best"; `ride-session.test.js` › „saves the box of the selected horse with
  a new best and reports it"; Smoke `courses.spec.js` › „a whole ride ends on the results screen; the result is saved and read back" (`horseBox` 1,
  auch nach dem Neuladen))
- [x] Überbietet ein anderes Pferd eine Bestleistung, gehört sie danach diesem Pferd. Ein beendeter
  Ritt, der keine neue Bestleistung ist, ändert das gemerkte Pferd nicht (Regel 31). (Nachweis:
  `progress.test.js` › „a better result replaces the horse, a worse one keeps it (stars may still
  rise)", „a worse ride with more stars keeps the horse of the best result")
- [x] Bestleistungen aus der Zeit vor dem Stall gehören zum Startpferd (Regel 31). (Nachweis:
  `progress.test.js` › „bestHorseBox", „keeps an old entry without horseBox when no new best comes";
  `course-catalog.test.js` › „an entry without horse box counts as the start horse")
- [x] Die Angaben der Parcours-Auswahl enthalten zu jeder Bestleistung den aktuellen Namen ihres
  Pferdes: Wird das Pferd umbenannt, gilt der neue Name auch für seine früheren Bestleistungen
  (Regel 31). (Nachweis: `course-catalog.test.js` › „shows the current name when the horse was
  renamed afterwards", „names box and default name key of the horse of the best result")
- [x] Parcours-Freischaltung, Sterne, Bestleistungen, Auszeichnungen und Zähler gelten gemeinsam für
  alle Pferde: Ein beendeter Ritt mit einem anderen Pferd als dem Startpferd schaltet frei, zählt
  und wertet wie ein Ritt mit dem Startpferd (Regel 31). (Nachweis: `progress.test.js` › „unlock,
  stars and counters do not depend on the horse (R31)"; `ride-session.test.js` › „does not change
  unlock, stars and counters")
- [x] Die Angaben zu einem beendeten Ritt, aus denen die Ergebnisanzeige entsteht, enthalten den
  Namen des Pferdes, mit dem der Ritt geritten wurde. Geprüft an den Angaben, nicht an der Anzeige
  (Regel 30). (Nachweis: `result-summary.test.js` › „names the horse of the ride by its box", „uses
  the current name of that horse")

### Neue Pferde erkennen
- [x] Wird mit einem beendeten Ritt eine Einzugs-Bedingung erstmals erfüllt (Parcours 1, 3 oder 5
  beendet; 3 oder 6 Auszeichnungen durch eine Auszeichnung „bei Rittende"), ist sie sofort als
  erfüllt gespeichert, und der Einzug in genau diese Box steht an (Regeln 25, 32). (Nachweis:
  `ride-session.test.js` › „a first course 1 ride notes box 2 and reports it with the ride, not as a
  command", „the notes are in the store at once (saved, not only in memory)"; Smoke
  `courses.spec.js` › „a whole ride ends on the results screen; the result is saved and read back" (`metBoxes` enthält 2))
- [x] In diesem Fall melden die Angaben der Ergebnisanzeige dieses Ritts das neue Pferd. Ein
  Ereignis für eine Einblendung gibt es dafür nicht (Regel 26). (Nachweis: `ride-session.test.js` ›
  „a first course 1 ride notes box 2 and reports it with the ride, not as a command";
  `result-summary.test.js` › „passes the new horses on, as sorted unique whole boxes from 2 to 8")
- [x] Wird eine Einzugs-Bedingung mitten im Reiten durch eine „sofort" vergebene Auszeichnung
  erstmals erfüllt (auch im Vorstart, im freien Modus und in einem später abgebrochenen Ritt), ist
  sie sofort als erfüllt gespeichert, und der Einzug steht an (Regeln 25, 32). (Nachweis:
  `ride-session.test.js` › „the third badge by the first jump notes box 5 …" (freier Modus), „a jump
  in the pre-start phase notes box 5 at once …", „a box noted mid-ride stays noted when the ride is
  aborted afterwards")
- [x] In diesem Fall meldet das Spiel das neue Pferd als eigenes Ereignis direkt nach dem Ereignis
  der Auszeichnung, ohne das Reiten zu unterbrechen. In den Angaben der Ergebnisanzeige eines danach
  beendeten Ritts steht dieses Pferd nicht noch einmal (Regel 26). (Nachweis: `ride-session.test.js`
  › „the third badge by the first jump notes box 5 and commands it right after the badges", „a box
  noted mid-ride is not reported again at the end of the ride")
- [x] Werden zum selben Zeitpunkt zwei Bedingungen erfüllt (beide bei Rittende oder beide im selben
  Moment mitten im Reiten), stehen beide Einzüge an, und beide neuen Pferde stehen in derselben
  Meldung, in Reihenfolge der Box-Nummer (Regeln 25, 26). (Nachweis: `ride-session.test.js` ›
  „ride-end badges and the course together are reported in one list" ([2, 5]), „two met conditions
  at the same moment mid-ride come as one ascending command")
- [x] Wird im selben Ritt eine Bedingung mitten im Reiten und eine andere bei Rittende erfüllt, wird
  jedes der beiden Pferde genau einmal gemeldet: das eine als eigenes Ereignis, das andere in den
  Angaben der Ergebnisanzeige (Regel 26). (Nachweis: `ride-session.test.js` › „one mid-ride box and
  one ride-end box in the same ride are each reported once")
- [x] Anstehende Einzüge stehen immer in Reihenfolge der Box-Nummer an, egal in welcher Reihenfolge
  ihre Bedingungen erfüllt wurden. Beispiel: Erst Box 5, dann Box 2 erfüllt ergibt die Reihenfolge
  Box 2, Box 5 (Regel 8). (Nachweis: `ride-session.test.js` › „keeps the order of the pending
  move-ins ascending, whichever is noted first")
- [x] Jede Bedingung wird nur beim ersten Erfüllen erkannt: Ein weiterer beendeter Ritt desselben
  Parcours und eine schon früher erfüllte Bedingung melden kein neues Pferd (Regel 25). (Nachweis:
  `ride-session.test.js` › „a second finished ride of course 1 reports nothing new")
- [x] Ein abgebrochener Ritt erfüllt keine Bedingung „Parcours beendet" (Regel 25, SRT-Regel 40).
  (Nachweis: `ride-session.test.js` › „an aborted ride after the first jump does not note box 2")
- [x] Eine Bedingung wird unabhängig davon erkannt, ob Boxen mit kleinerer Nummer noch frei sind:
  Werden z. B. 3 Auszeichnungen erreicht, bevor Parcours 3 beendet ist, steht der Einzug in Box 5 an
  (Regel 25). (Nachweis: `ride-session.test.js` › „three badges without course 3 note box 5 but not
  box 3")

### Solange der Stall noch nicht sichtbar ist
- [x] Solange der Stall noch nicht sichtbar ist (Stand nach diesem Ticket), erscheint für eine beim
  Reiten erfüllte Einzugs-Bedingung keine Ankündigung: keine Einblendung beim Reiten und keine Zeile
  in der Ergebnisanzeige (Regel 26). (Nachweis: `newHorses` wird in `src/adapters` nirgends
  ausgewertet, i18n und `courses/screens.js` unverändert (`git diff`); Smoke `courses.spec.js` › „a
  whole ride ends on the results screen; the result is saved and read back" mit unveränderten Erwartungen an die Ergebnisanzeige grün)
- [x] Solange der Stall noch nicht sichtbar ist, geht dabei nichts verloren: Eine beim Reiten
  erfüllte Einzugs-Bedingung bleibt als erfüllt gespeichert, und ihr Einzug steht auch nach dem
  Neuladen weiter an (Regeln 25, 26, 32). (Nachweis: Smoke `courses.spec.js` › „a whole ride ends on the results screen; the result is saved and read back" (nach dem Neuladen `metBoxes` enthält 2, Stall nur mit Box 1, Einzug steht an);
  `ride-session.test.js` › „the notes are in the store at once (saved, not only in memory)")

### Bestehendes bleibt
- [x] Wertung, Sterne, Freischaltung, Sprungzähler und Auszeichnungen (sofort und bei Rittende)
  verhalten sich wie bisher; ein abgebrochener Ritt bleibt ohne Wertung (SRT-Regeln 35, 40, 49).
  (Nachweis: alle bestehenden Unit-Tests (u. a. `ride-session.test.js` › „abort without credit
  (rules 40, 49)") und Smokes grün, nur Erwartungen um `horseBox: 1` ergänzt; `gates.sh … full`)
- [x] Die Ergebnisanzeige ist nach diesem Ticket unverändert: Sie sieht aus wie bisher und zeigt den
  Pferdenamen an derselben Stelle wie bisher (Regel 30, SRT-Regel 35). (Nachweis:
  `src/adapters/ui/screens/courses/screens.js` und i18n unverändert (`git diff`); bestehende
  Ergebnisanzeige-Smokes in `courses.spec.js` grün)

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: jedes Kriterium oben mit Unit- bzw.
  Smoke-Test belegt)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: `gates.sh … full` auf `c628652`:
  lint, format, test (2482 bestanden), build, smoke (112 bestanden) grün; 2 Review-Runden, 0
  blocker/major)
- [x] Konzept/Doku nachgezogen (Nachweis: SRT-Konzept Begriffe „Reiteinheit, reine Reitzeit",
  Architektur `docs/specs/pferdestall/architecture.md` Abschnitt „Festlegungen zur Reiteinheit
  (STA-008)" und Mini-Spec `docs/specs/pferdestall/STA-008-reiteinheit.md`)
- [ ] PR/MR gemerged

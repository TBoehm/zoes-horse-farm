---
id: STA-022a
title: Neue Pferde ziehen ein – ohne Animation; Fortschritt löschen
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016a, STA-017, STA-008]
effort: S
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Weitere Pferde kommen als Belohnung
dazu: für geschaffte Parcours, für Auszeichnungen und für Pflege. Welle 3 laut Architektur
(Release 2). Für das Kind sichtbar.

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen): STA-022 ist in zwei
Tickets geteilt. Dieses Ticket (STA-022a) lässt in Release 2 verdiente Pferde einziehen, ohne
Animation: Beim Öffnen des Stalls stehen sie sofort in ihrer Box, danach erscheint „Aussehen/Name"
mit „Weiter". Dazu sagt die Sicherheitsabfrage von „Fortschritt löschen", dass die anderen Pferde
ausziehen. STA-022b liefert danach die Ankündigung (Ergebnisanzeige, Einblendungen), das Zeichen am
Menüeintrag „Stall", den Einzug als Ablauf mit Freude und den Einzug während eines Stallbesuchs.
Reduziert in Release 2 (Architektur „Release 2 – reduziertes Verhalten"): Eine Bedingung, die in
Release 2 erfüllt wird, wird nicht angekündigt, auch später nicht; ihr Pferd zieht beim nächsten
Öffnen des Stalls ein. Die Bedingungen der Boxen 7 und 8 (Versorgt-Zähler) sind in Release 2 nicht
erreichbar, weil es außer Streicheln keine Pflege gibt.

Die zwei Punkte, auf denen dieses Ticket aufbaut (siehe „Offene Punkte"), sind per
Koordinator-Entscheid vom 2026-12-06 nach der Vorgabe-Annahme entschieden; das Ticket ist damit
ready-for-dev.

Ist (nach STA-016a, STA-017 und STA-008):
- Erfüllte Einzugs-Bedingungen sind im Spielstand vermerkt, und die Einzüge stehen an (STA-007,
  STA-008). Zu sehen ist davon nichts. Die Boxen 2 bis 8 bleiben frei.
- Der Stall-Bildschirm gibt der Navigation keine anstehenden Einzüge mit (leerer Inhalt von
  `move-in.js`) und führt beim Öffnen direkt zum Ziel des Einstiegs. Die Navigation (STA-003) kennt
  die Reihenfolge mit Einzügen schon.
- Der Einzugs-Schritt ist nur über den Testhaken erreichbar und wird dort ohne Animation sofort
  abgeschlossen (STA-016a). Den Einzug speichert der Stall-Bildschirm schon mit dem Beginn dieses
  Schritts (Dienst `moveIn` aus STA-007). Der Bestand legt ein neues Pferd sofort an seinem Platz
  an und füllt Krippe und Tränke seiner Box (STA-013a).
- „Aussehen/Name" hat die Fassung „nach dem Einzug" mit „Weiter" (STA-017).
- „Fortschritt löschen" entfernt schon alle Pferde außer dem Startpferd (STA-007); die
  Sicherheitsabfrage sagt das noch nicht.

Soll:

| Bedingung erfüllt | Ankündigung in Release 2 | Einzug |
| --- | --- | --- |
| vor Release 2 (Zwischen-Release 1, still vermerkt) | keine | beim ersten Öffnen des Stalls, ohne Animation |
| in Release 2 bei Rittende oder mitten im Reiten | keine | beim nächsten Öffnen des Stalls, ohne Animation |
| im Stall (Versorgt-Zähler) | in Release 2 nicht erreichbar | (STA-022b) |

Datei-Ownership laut Architektur:
- Dieses Ticket füllt `src/adapters/ui/screens/stable/move-in.js` zuerst (danach STA-022b), ergänzt
  nur seinen Abschnitt in `i18n/stable.js` und `styles/stable.css` und legt die Smoke-Datei
  `tests/smoke/stable-move-in.spec.js` an (danach ergänzt sie STA-022b). `stable-screen.js`,
  `care-runner.js`, der Testhaken und `tests/smoke/stable.spec.js` bleiben unverändert.
- Kette von `tests/smoke/profile.spec.js`: STA-001, STA-007, STA-016a, dieses Ticket, STA-022b.
- Der Text der Sicherheitsabfrage (`reset.question`) bleibt in `i18n/profile.js` und wird dort
  ergänzt.
- `ride-screen.js`, `courses/screens.js` und `menu.js` ändert dieses Ticket nicht (STA-022b).

## Ziel
Ein Pferd, das sich das Kind verdient hat, steht beim nächsten Besuch im Stall in seiner Box, und
das Kind gibt ihm gleich Namen und Aussehen.

## Scope
- In:
  - Regel 25: Jede Bedingung bringt ihr Pferd in genau ihre Box; Bedingungen eines bestehenden
    Spielstands („mindestens").
  - Regel 26 (nur): Einzug gilt mit seinem Beginn als geschehen und gespeichert; danach
    „Aussehen/Name" mit „Weiter". Reduziert: ohne Ankündigung, ohne Zeichen am Menüeintrag, ohne
    Ablauf und ohne Freude.
  - Regel 8 (Teil): Schritt 2 der Einstiegs-Reihenfolge (alle anstehenden Einzüge in Reihenfolge
    der Box-Nummer) für alle drei Einstiege.
  - Regel 15 (Teil): Nach dem Einzug sind Krippe und Tränke der bezogenen Box gefüllt.
  - Regel 27: Ein neues Pferd erscheint mit den Vorgaben seiner Box und ohne offene Bedürfnisse,
    mit sauberer Box und ohne Decke.
  - Regel 33 (Teil): Text der Sicherheitsabfrage von „Fortschritt löschen"; Pferde lassen sich
    danach neu verdienen.
  - Grenzfälle „Alle 8 Boxen belegt" (mit vorbereitetem Spielstand), „Zwei Bedingungen gleichzeitig
    erfüllt", „Bedingung im freien Modus erfüllt".
- In, `move-in.js` (feste Schnittstelle aus STA-016a): Die Datei liefert die anstehenden Einzüge aus
  `pendingMoveIns` für die Fakten der Navigation (`facts.pending`), beim Öffnen des Stalls. In der
  Ansicht `moveIn` meldet sie das Ende des Schritts sofort, ohne Animation und ohne Text; der
  Stall-Bildschirm führt den Bestand nach (das Pferd steht über `setRoster` sofort in seiner Box,
  STA-013a; Architektur „Einzug und `setRoster`") und sendet der Navigation `moveInDone`, und „Aussehen/Name" erscheint mit „Weiter".
  An der Registrier-Stelle meldet sich die Datei noch nicht an.
- In, Texte: `reset.question` (Deutsch und Englisch) in `i18n/profile.js` ergänzen. SRT-Konzept:
  Regel 48 (Text der Sicherheitsabfrage; Verweis auf Regel 33 des Stall-Konzepts), nur die Sätze zu
  diesem Verhalten.
- In: Smoke `tests/smoke/stable-move-in.spec.js` (Einzug bei allen drei Einstiegen, zwei Einzüge
  nacheinander, Neuladen nach dem Beginn eines Einzugs, Krippe und Tränke nach dem Einzug, alle 8
  Boxen belegt, Fortschritt löschen und neu verdienen) mit vorbereiteten Spielständen; Zustand über
  `__zhfTest.stable()`, Warten auf `settled`. „Zum Stall" und „Zurück" aus der Parcours-Auswahl
  prüft der Test über den Testhaken für den Einstieg (`stableEnter`), damit dieses Ticket nicht
  auf STA-021 wartet. `tests/smoke/profile.spec.js`: Text der Sicherheitsabfrage.
- Out (STA-022b): Ankündigung in der Ergebnisanzeige und als Einblendung beim Reiten und im Stall,
  `announce-toast.js`, Zeichen am Menüeintrag, Einzug als Ablauf (`play('moveIn')` aus STA-013b)
  mit Text und Freude, Einzug während eines Stallbesuchs, Verlust der 3D-Darstellung während eines
  Einzugs, SRT-Regeln 35, 49 und 53.
- Out: Erkennen und Speichern erfüllter Bedingungen (STA-002, STA-007, STA-008). Navigation
  (STA-003). Inhalt von „Aussehen/Name" nach dem Einzug (STA-017). Was „Fortschritt löschen"
  entfernt (STA-007). Krippe und Tränke aus dem Bestand (STA-013a).

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle und der Abschnitt „Oberfläche" der
Architektur.

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| Einzug (Release 2) | das neue Pferd steht sofort in seiner Box; keine Buttons des Stalls, kein Text; gleich danach erscheint „Aussehen/Name" | kein eigenes Design; Ablauf mit Freude kommt mit STA-022b |
| „Aussehen/Name" nach dem Einzug | Vorgaben der Box vorgewählt; nur „Weiter" | wie in STA-017: „Weiter" grün |
| Box nach dem Einzug | das Pferd steht in seiner Box; in der Krippe liegt Heu, die Tränke ist gefüllt; die Box sieht sauber aus | Krippe und Tränke aus dem Bestand (STA-013a) |
| Gasse nach dem Einzug | das Schild der Box zeigt den Namen des Pferdes statt der Bedingung | Schild aus STA-016a |
| Sicherheitsabfrage „Fortschritt löschen" | bisherige Frage, ergänzt um den Satz, dass die anderen Pferde ausziehen; „Löschen", „Abbrechen" | unverändert: „Löschen" rot, „Abbrechen" hell mit Rahmen; bei 568 × 320 Pixeln vollständig sichtbar |

## Akzeptanzkriterien

> Umstellung der Browser-Tests (Entscheid des Users 2026-12-08): `tests/smoke/stable-move-in.spec.js`
> behält nur, was ein Unit-Test nicht belegen kann (der echte Start mit zwei Einzügen in
> Reihenfolge über das Menü, echtes Neuladen im Editor und in der Sequenz, Fortschritt löschen und
> neu verdienen über mehrere Bildschirme, die Sequenz mit echter 3D-Bewegung und Tasten, Verlust des
> 3D-Bildes). Wo ein Akzeptanzkriterium unten „Nachweis: Smoke stable-move-in.spec.js" nennt und der
> Test entfallen ist, belegen es jetzt diese Unit-Tests: Reihenfolge, Ziel des Einstiegs
> (`toStable`, `courseBack`) und Einzug vor dem Ziel: `stable-flow.test.js` („move-ins run in
> ascending order …", „the goal after the move-ins is the entry target …", „the moveIn effect is
> created …"); Vorgaben der Box und Namen am Schild: `boxes.test.js`, `stable-service.test.js`
> („moveIn gives the box its default horse …"), `box-signs.test.js`, `appearance-editor.test.js`,
> `stable-horses.test.js`; nicht noch einmal und nach Neuladen: `stable-service.test.js`
> („keeps a box in metBoxes …"), `stable-save.test.js` („a moved-in horse has its defaults after a
> reload …"); Bedingung im freien Ritt, Zeichen am Menü: `ride-session.test.js`, `roster.test.js`,
> `menu.test.js`.

### Bedingungen ohne Ankündigung
- [x] Die Pferde zu Bedingungen, die erfüllt waren, bevor der Stall sichtbar wurde, ziehen beim
  ersten Öffnen des Stalls ein, in Reihenfolge der Box-Nummer; das gilt für jeden bestehenden
  Spielstand („mindestens") (Regeln 8, 25; Nachweis: Unit-Test `stable-flow.test.js` („move-ins run
  in ascending order, each followed by the editor"), `stable-service.test.js` („lists the pending
  move-ins"); der echte Start mit vorbereitetem Spielstand: Smoke „at least: two pending move-ins
  happen in box order before the aisle; once; stays saved").
- [x] Zu einer Einzugs-Bedingung, die in Release 2 erfüllt wird, gibt es keine Ankündigung: keine
  Einblendung, keine Zeile in der Ergebnisanzeige und kein Zeichen am Menüeintrag „Stall". Das Pferd
  zieht beim nächsten Öffnen des Stalls ein (Regeln 25, 26; Nachweis: Unit-Test
  `stable-service.test.js` („a second call finds nothing new and saves nothing (A41)"),
  `courses/results-new-horses.test.js` („shows no list without new horses …") und `menu.test.js` („the entry
  "stable" carries the mark while a move-in is pending")).
- [x] Stehen beim Öffnen des Stalls Einzüge an, finden alle vor dem Ziel des Einstiegs statt,
  nacheinander in Reihenfolge der Box-Nummer. Das gilt für alle drei Einstiege: Hauptmenü, „Zum
  Stall" und „Zurück" aus der Parcours-Auswahl (Regel 8; Nachweis: Unit-Test `stable-flow.test.js`
  („move-ins run in ascending order, each followed by the editor", „the moveIn effect is created on
  entering the step, at all three entries", „plays the whole sequence help, moveIn 2, editor 2,
  moveIn 5, editor 5, aisle"); der Einstieg über das Hauptmenü im Browser: Smoke „at least: two
  pending move-ins happen in box order before the aisle; once; stays saved").
- [x] Bei jedem Einzug steht das neue Pferd ohne Animation sofort mit den Vorgaben seiner Box in
  seiner Box; dabei gibt es keine Freude-Reaktion und keinen Text des Einzugs (Regeln 26, 27;
  Nachweis: Unit-Test `stable-service.test.js` („moveIn gives the box its default horse in the basic
  state (A42)") und `stable-flow.test.js` („the moveIn effect is created on entering the step, at
  all three entries"); im Browser: Smoke „at least: two pending move-ins happen in box order before
  the aisle; once; stays saved“ (Reihenfolge und Einmaligkeit). Hinweis 2026-12-09: Seit STA-022b
  läuft der Einzug als Ablauf mit Text und Freude; „ohne Animation, keine Freude-Reaktion, kein
  Text“ gilt im Endstand nicht mehr und wird von keinem Test mehr geprüft, siehe „Offene Punkte“).
- [x] Das Pferd zieht in genau die Box seiner Bedingung ein, auch wenn Boxen mit kleinerer Nummer
  noch frei sind. Beispiel: 3 Auszeichnungen, bevor Parcours 3 beendet ist, lassen ein Pferd in Box
  5 einziehen; die Boxen 3 und 4 bleiben frei (Regel 25; Nachweis: Unit-Test
  `stable-service.test.js` („lists the pending move-ins", „moveIn gives the box its default horse in
  the basic state (A42)") und `boxes.test.js`).
- [x] Nach jedem Einzug erscheint von selbst „Aussehen/Name" dieses Pferdes mit den Vorgaben seiner
  Box und mit „Weiter" statt „Zurück" (Regeln 26, 27; Nachweis: Unit-Test `stable-flow.test.js`
  („move-ins run in ascending order, each followed by the editor", „back in the editor after a
  move-in works like editorDone") und `appearance-editor.test.js`).
- [x] „Weiter" (am PC auch Esc) setzt die Reihenfolge fort: Es folgt der nächste anstehende Einzug,
  nach dem letzten das Ziel des Einstiegs (Regeln 8, 26; Nachweis: Unit-Test `stable-flow.test.js`
  („plays the whole sequence help, moveIn 2, editor 2, moveIn 5, editor 5, aisle", „back in the
  editor after a move-in works like editorDone")).
- [x] Das Ziel ist dasselbe wie ohne Einzüge: über das Hauptmenü die Gasse vor der Box des gewählten
  Pferdes, über „Zum Stall" und „Zurück" aus der Parcours-Auswahl die Nahansicht des gewählten
  Pferdes, nicht die des neuen Pferdes (Regel 8; Nachweis: Unit-Test `stable-flow.test.js` („the
  goal after the move-ins is the entry target, never the move-in box")).
- [x] Werden zwei Bedingungen gleichzeitig erfüllt (z. B. im selben Ritt Parcours 1 beendet und die
  3. Auszeichnung erhalten), ziehen beim nächsten Öffnen des Stalls beide Pferde ein: erst Box 2 mit
  „Aussehen/Name" und „Weiter", dann Box 5 mit „Aussehen/Name" und „Weiter" (Regeln 8, 25; Nachweis:
  Unit-Test `stable-flow.test.js` („all effects of two move-ins are moveIn(2) and moveIn(5), the
  second after editorDone"); echter Start mit zwei Einzügen: Smoke „at least: two pending move-ins
  happen in box order before the aisle; once; stays saved").
- [x] Ein Einzug ändert das gewählte Pferd nicht (Regeln 8, 28; Nachweis: Unit-Test
  `stable-flow.test.js` („the goal after the move-ins is the entry target, never the move-in box")).
- [x] Jeder Einzug findet genau einmal statt: Beim nächsten Öffnen des Stalls erscheint er nicht
  wieder (Regel 25; Nachweis: Unit-Test `stable-service.test.js` („a second call finds nothing new
  and saves nothing (A41)", „keeps a box in metBoxes after the move-in (A41)") und Smoke „at least:
  two pending move-ins happen in box order before the aisle; once; stays saved").
- [x] Ein Einzug gilt als geschehen und ist gespeichert, sobald er beginnt: Von da an ist die Box
  belegt, und dieser Einzug steht nicht mehr an (Regel 26; Nachweis: Unit-Test
  `stable-service.test.js` („keeps a box in metBoxes after the move-in (A41)", „moveIn gives the box
  its default horse in the basic state (A42)") und `stable-save.test.js` („a moved-in horse has its
  defaults after a reload and is no longer pending (A42)")).
- [x] Wird die App nach dem Beginn eines Einzugs geschlossen oder neu geladen, auch während
  „Aussehen/Name" mit „Weiter" für dieses Pferd offen ist, steht das Pferd beim nächsten Öffnen des
  Stalls mit den Vorgaben seiner Box bzw. den zuletzt gewählten Werten in seiner Box. Der Einzug und
  „Aussehen/Name" mit „Weiter" erscheinen für dieses Pferd nicht noch einmal (Regel 26; Nachweis:
  Smoke „reload after the start of a move-in: the horse stays with the chosen look, the next waits"
  (echtes Neuladen im Editor) und Unit-Test `stable-save.test.js` („a moved-in horse has its
  defaults after a reload and is no longer pending (A42)")).
- [x] Ein Einzug, der noch nicht begonnen hat, geht durch Schließen oder Neuladen der App nicht
  verloren: Er steht weiter an und findet beim nächsten Öffnen des Stalls statt (Regeln 8, 32;
  Nachweis: Smoke „reload after the start of a move-in: the horse stays with the chosen look, the
  next waits" und Unit-Test `stable-save.test.js` („selected box, counter, met boxes and pending
  move-ins survive (A15)")).
- [x] Nach dem Einzug ist die Box belegt: In der Gasse steht das Pferd sichtbar in seiner Box, das
  Schild der Box zeigt statt der Bedingung den Namen des Pferdes, und ihre Nahansicht lässt sich
  öffnen (Regeln 4, 5, 25; Nachweis: Unit-Test `box-signs.test.js` („an occupied box shows the name
  of its horse at the sign anchor") und `stable-horses.test.js`).
- [x] Ändert das Kind nach dem Einzug nichts, hat das Pferd Name, Größe, Fellfarbe und Abzeichen
  seiner Box aus der Tabelle in Regel 27; das gilt für jede der Boxen 2 bis 8. Beispiel Box 7 auf
  Deutsch: „Karamell", Pony, Falbe, Stern (Regel 27; Nachweis: Unit-Test `boxes.test.js`,
  `stable-service.test.js` („moveIn gives the box its default horse in the basic state (A42)") und
  `box-signs.test.js` („a horse without an own name shows the default name of the language")).
- [x] Ein neues Pferd beginnt ohne offene Bedürfnisse, mit sauberer Box und ohne Decke: Seine
  Nahansicht zeigt kein Bedürfnis-Symbol, die Box sieht sauber aus, und das Pferd trägt keine Decke
  (Regel 27; Nachweis: Unit-Test `stable-service.test.js` („moveIn gives the box its default horse
  in the basic state (A42)") und `stable-horses.test.js`).
- [x] Nach dem Einzug sind Krippe und Tränke der bezogenen Box gefüllt: In der Krippe liegt Heu, und
  die Tränke ist gefüllt (Regeln 15, 27; Nachweis: Unit-Test `stable-service.test.js` („moveIn gives
  the box its default horse in the basic state (A42)")).
- [x] Der Einzug bleibt gespeichert: Nach „Weiter" und einem Neuladen der Seite steht das Pferd in
  seiner Box, mit den zuletzt gewählten Werten (Regeln 26, 32; Nachweis: Smoke „reload after the
  start of a move-in: the horse stays with the chosen look, the next waits" und Unit-Test
  `stable-save.test.js` („a moved-in horse has its defaults after a reload and is no longer pending
  (A42)")).
- [x] Sind alle 7 Bedingungen erfüllt und alle Einzüge erfolgt, sind alle 8 Boxen belegt: Die Gasse
  zeigt keine freie Box mehr (Regel 25; Nachweis: Unit-Test `stable-service.test.js` („all eight
  boxes taken and noted: the action that reaches 16 reports no new horse") und `box-signs.test.js`).
### Fortschritt löschen
- [x] Die Sicherheitsabfrage von „Fortschritt löschen" sagt, dass die anderen Pferde ausziehen
  (Regel 33; Nachweis: Unit-Test `reset-section.test.js` › „the question says that the other horses move out (de)", „… (en)").
- [x] Wird die Abfrage abgebrochen, bleiben alle Pferde im Stall (Regel 33, SRT-Regel 48; Nachweis:
  Unit-Test `reset-section.test.js` › „cancelling keeps all horses and the met move-ins", „"Cancel" changes nothing").
- [x] Nach dem Löschen steht nur das Startpferd im Stall. Die Boxen 2 bis 8 sind frei und zeigen
  wieder ihre Bedingung (Regel 33; Nachweis: Unit-Test `reset-section.test.js` › „confirming resets the stable: only the start horse stays, settings stay" und Smoke
  stable-move-in.spec.js „delete progress, then earn box 2 again with course 1: it moves in with the box defaults").
- [x] Danach lassen sich die Pferde neu verdienen: Wird eine Bedingung erneut erfüllt, zieht das
  Pferd beim nächsten Öffnen des Stalls mit den Vorgaben seiner Box wieder ein (Regeln 27, 33;
  Nachweis: Smoke „delete progress, then earn box 2 again with course 1: it moves in with the box defaults").

### Texte und Größen
- [x] Den ergänzten Text der Sicherheitsabfrage gibt es auf Deutsch und Englisch; er ist freundlich
  formuliert (Regel 33, SRT-Regel 48; Nachweis: Unit-Test der i18n-Vollständigkeit und `reset-section.test.js` › „the question says that the other horses move out (de)", „… (en)").
- [x] Bis hinunter zu 568 × 320 Pixeln im Querformat ist die Sicherheitsabfrage mit dem ergänzten
  Text vollständig sichtbar (Regel 36; Nachweis: Smoke profile.spec.js bei 568 × 320).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 5, 8, 15, 25, 26, 27, 32, 33, 36; Begriffe
  „Einzug", „Gewähltes Pferd"; Grenzfälle „Alle 8 Boxen belegt", „Zwei Bedingungen gleichzeitig
  erfüllt", „Bedingung im freien Modus erfüllt"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 48, 57. Dieses Ticket passt dort Regel 48 an (siehe Scope).
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" (feste Dateien, „Feste Schnittstellen", Testhaken), „Anwendungs-Dienste"
  („stable-service.js" mit `pendingMoveIns`, `moveIn`; „stable-flow.js (rein)" mit `moveIn`,
  `editor` (`afterMoveIn`) und „Einstieg (R8)"), „Datenformat" (anstehende Einzüge), „Tests",
  „Umsetzungswellen und Datei-Ownership", „Release 2 – reduziertes Verhalten"
- Vorgänger: STA-016a (Stall-Bildschirm mit `move-in.js` und Testhaken), STA-017 („Aussehen/Name"
  nach dem Einzug), STA-008 (neue Pferde beim Reiten erkennen)
- Gleiche Welle (Release 2): STA-013a, STA-014a, STA-021
- Nachfolger: STA-022b (Ankündigung, Einzug als Ablauf), STA-023 (Stall-Tipps vor den Einzügen)
- Herkunft: Teil a von STA-022 (Umplanung 2026-12-06)
- Verwandt: STA-002 (Fachlogik), STA-003 (Navigation), STA-007 (Spielstand, „Fortschritt löschen"),
  STA-013a (Bestand mit Krippe und Tränke),
  [SRT-005](../../springreiten-trainer/tasks/SRT-005-web-pferd-auszeichnungen.md) („Fortschritt
  löschen")

## Offene Punkte
- ~~Koordinator-Entscheid 2026-12-06 (Auftrag des Users: Empfehlungen übernehmen, weniger Rückfragen): Vorgabe-Annahme übernommen, (a) bestätigt, (b) nein. Der User kann das jederzeit ändern; die Folgen stehen unten.~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-06 im Ticket-Text)
- ~~2026-12-06 (Konzept, Änderungs-Eintrag 2026-12-06; aufgenommen in Review-Runde 2 der Umplanung):
  Die Bestätigung des Product Owners steht aus für (a) die dauerhafte Übergangs-Ausnahme zu Regel 26
  (Einzugs-Bedingungen, die in Release 2 erfüllt werden, bekommen keine eigene Ankündigung, auch
  nicht mit Release 3) und (b) die Frage, ob das Zeichen am Menüeintrag „Stall" schon mit Release 2
  kommt.
  - Vorgabe-Annahme dieses Tickets: (a) bestätigt, (b) nein. Die Soll-Tabelle (Spalte „Ankündigung
    in Release 2") und die Kriterien unter „Bedingungen ohne Ankündigung" folgen dieser Annahme.
  - Folge, wenn (b) anders entschieden wird (Zeichen schon in Release 2): Das Zeichen am Menüeintrag
    wandert aus STA-022b in dieses Ticket. Der Scope wächst um `src/adapters/ui/menu.js` (Zeichen am
    Eintrag `stable`, solange `pendingMoveIns` nicht leer ist; Text `menu.stableNew`) und um das
    Symbol „neues Pferd", das dann dieses Ticket anlegt; STA-022b verallgemeinert es danach nur noch
    in `announce-toast.js`. Die Datei-Ketten von `menu.js` und `announce-toast.js` in der
    Architektur werden angepasst, das Kriterium „kein Zeichen am Menüeintrag" wird umgedreht und der
    Aufwand steigt von S auf M.
  - Folge, wenn (a) abgelehnt wird: Die Ankündigung muss schon in Release 2 kommen. Dann wandern die
    Zeile in der Ergebnisanzeige, die Einblendung beim Reiten und `announce-toast.js` aus STA-022b in
    dieses Ticket. Weil STA-021 dieselben Dateien ändert, läuft dieses Ticket dann nach STA-021
    statt in derselben Welle parallel dazu, und der Aufwand steigt auf M.~~ erledigt vor 2026-12-09 (Nachweis: Entscheid 2026-12-06, Folgen im Ticket-Text; durch STA-022b abgelöst)

- ~~2026-12-07 (Umsetzung STA-022a): Der Smoke prüft „Zum Stall" und „Zurück" über
  `__zhfTest.go('stable', { entry })` aus dem Hauptmenü statt über `stableEnter`: `stableEnter` setzt
  einen offenen Stall voraus, dessen Öffnen die anstehenden Einzüge schon verbraucht hat (Abweichung
  vom Text in „Scope"; Mini-Spec „Entscheidung (Einstiege im Smoke)").~~ erledigt vor 2026-12-09 (Nachweis: Abweichung im Ticket-Text und in der Mini-Spec dokumentiert)
- ~~2026-12-07: Die Release-2-Nachweise (kein `moveIn`-Bild, keine Blase, kein Text, kein Ton, keine
  Ankündigung, kein Zeichen) stehen in `stable-move-in.spec.js` im Block „release 2"; STA-022b
  ersetzt ihn (Hinweis 2026-12-09: Der Block „release 2" entfiel mit STA-022b; die Datei prüft
  heute den Einzug als Ablauf, siehe `stable-move-in.spec.js` › new horses in the stable and the
  sequence (STA-022b)).~~ erledigt vor 2026-12-09 (Nachweis: Hinweis 2026-12-09 im Ticket-Text; `stable-move-in.spec.js` prüft den Einzug heute als Ablauf)
- ~~2026-12-07: Die Zeichen-Prüfung am Menüeintrag ist `childElementCount === 0` von
  `[data-entry="stable"]` in den Tests „a course ride ends without an announcement …" und „a
  condition met in the middle of a ride …" (beide im Block „release 2"); sie sagt nur, dass es kein Kind-Element
  gibt, nicht, dass ein späteres Zeichen anders aussähe (Hinweis 2026-12-09: Die beiden Tests entfielen
  mit dem Block „release 2"; das Zeichen am Menüeintrag prüft heute `menu.test.js` › the entry "stable"
  carries the mark while a move-in is pending).~~ erledigt vor 2026-12-09 (Nachweis: `menu.test.js` „the entry "stable" carries the mark while a move-in is pending“)
- ~~2026-12-09 (Prüfung der Nachweise): Das Kriterium „Bei jedem Einzug steht das neue Pferd ohne
  Animation sofort … keine Freude-Reaktion und keinen Text“ beschreibt den Stand von Release 2. Mit
  STA-022b gilt das nicht mehr; die Tests des Release-2-Blocks (kein Bild, keine Blase, kein Text, kein
  Ton) sind entfallen, und kein Test belegt den Stand mehr. Abgedeckt sind weiterhin Reihenfolge,
  Vorgaben, Speichern und Einmaligkeit (siehe die Nachweise oben).~~ überholt 2026-12-09 (das Kriterium „Einzug ohne Animation“ ist durch STA-022b abgelöst)

## Definition of Ready
- [x] Ziel klar, nutzersichtbares Ergebnis benannt
- [x] Fachlichkeit geplant; UI designt oder "kein UI"
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [x] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand (Koordinator-Entscheid
  2026-12-06, siehe „Offene Punkte")
- [x] Akzeptanzkriterien einzeln prüfbar
- [x] Abhängigkeiten benannt, passend zu depends_on
- [x] Aufwand geschätzt

## Definition of Done
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: Full-Gate vom 2026-12-07 grün – Lint,
  Format, Unit-Tests, Build, Smoke; 2 Review-Runden durch frische Opus-Reviewer (Code, Standards),
  nach der letzten Runde 0 blocker/major)
- [x] Konzept/Doku nachgezogen (Nachweis: SRT-Konzept Regel 48 um den Satz zur Sicherheitsabfrage
  ergänzt; Architektur „Festlegungen zum Einzug ohne Animation (STA-022a)", Tests-Liste und
  „Release 2 – reduziertes Verhalten" ergänzt; Mini-Spec
  `docs/specs/pferdestall/STA-022a-einzug-ohne-animation.md`; Stall-Konzept Regel 33 verlangt den
  Satz bereits)
- [ ] PR/MR gemerged

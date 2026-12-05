---
id: STA-022
title: Neue Pferde – Ankündigung, Einzug, Zeichen am Menü, Fortschritt löschen
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016, STA-017, STA-008]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Weitere Pferde kommen als Belohnung
dazu: für geschaffte Parcours, für Auszeichnungen und für Pflege. Das Kind soll merken, dass es ein
Pferd verdient hat, den Einzug miterleben und das neue Pferd gleich selbst gestalten.

Welle 4 laut Architektur (PR „Stall"). Für das Kind sichtbar.

Ist (nach STA-016, STA-017 und STA-008):
- Erfüllte Einzugs-Bedingungen sind im Spielstand vermerkt, und die Einzüge stehen an (STA-007,
  STA-008). Zu sehen ist davon nichts: keine Ankündigung, kein Zeichen, kein Einzug. Die Boxen 2 bis
  8 bleiben frei.
- Die Ritt-Sitzung meldet neue Pferde (bei Rittende in den Angaben der Ergebnisanzeige, mitten im
  Reiten als eigenes Ereignis); die Pflege meldet sie über den Versorgt-Zähler. Niemand zeigt die
  Meldungen an.
- Der Stall führt beim Öffnen direkt zum Ziel des Einstiegs. Die Navigation (STA-003) kennt die
  Reihenfolge mit Einzügen und den Einzug während eines Besuchs schon.
- „Aussehen/Name" hat die Fassung „nach dem Einzug" mit „Weiter" (STA-017). Der Ablauf, in dem das
  Pferd in seine Box kommt, liegt in der Szene vor (STA-013).
- „Fortschritt löschen" entfernt schon alle Pferde außer dem Startpferd (STA-007); die
  Sicherheitsabfrage sagt das noch nicht.

Soll:

| Bedingung erfüllt | Ankündigung | Einzug |
| --- | --- | --- |
| bei Rittende (Parcours beendet oder Auszeichnung „bei Rittende") | Zeile in der Ergebnisanzeige, keine Einblendung | beim nächsten Öffnen des Stalls |
| mitten im Reiten (Auszeichnung „sofort") | kurze Einblendung nach der Einblendung der Auszeichnung | beim nächsten Öffnen des Stalls |
| im Stall (Versorgt-Zähler) | kurze Einblendung | beim Wechsel aus der Nahansicht in die Gasse |
| schon vor dieser Version (bestehender Spielstand) | keine; nur das Zeichen am Menüeintrag | beim ersten Öffnen des Stalls |

## Ziel
Das Kind erfährt sofort, wenn es ein neues Pferd verdient hat, sieht am Menüeintrag „Stall", dass
ein Pferd wartet, erlebt im Stall den Einzug und gibt dem Pferd Namen und Aussehen.

## Scope
- In:
  - Regel 26: Ankündigung wie bei Auszeichnungen (Ergebnisanzeige bzw. Einblendung), Zeichen am
    Menüeintrag „Stall", Einzug im Stall, danach „Aussehen/Name" mit „Weiter".
  - Regel 25: Jede Bedingung bringt ihr Pferd in genau ihre Box; Bedingungen eines bestehenden
    Spielstands („mindestens").
  - Regel 8 (Teil): Schritt 2 der Einstiegs-Reihenfolge (alle anstehenden Einzüge in Reihenfolge der
    Box-Nummer) und Einzug während eines Stallbesuchs.
  - Regel 24 (Teil): Einblendung im Stall, wenn der Versorgt-Zähler eine Bedingung erfüllt.
  - Regel 27: Ein neues Pferd erscheint mit den Vorgaben seiner Box und ohne offene Bedürfnisse, mit
    sauberer Box und ohne Decke.
  - Regel 33 (Teil): Text der Sicherheitsabfrage von „Fortschritt löschen".
  - Grenzfälle „Alle 8 Boxen belegt", „Zwei Bedingungen gleichzeitig erfüllt", „Bedingung im freien
    Modus erfüllt", „Bedingung in der Nahansicht erfüllt".
  - Module laut Architektur:
    - `src/adapters/ui/screens/stable/move-in.js` (Ansicht `moveIn`): startet den Ablauf
      `stable.play('moveIn', box)` aus STA-013, zeigt den Text `stable.moveIn`, meldet danach
      `moveInDone`; angemeldet mit einer Zeile in `stable-screen.js`. Der Effekt `moveIn` der
      Navigation legt das Pferd über `moveIn(store, box)` aus `src/application/stable-service.js`
      an.
    - Einstiegs-Reihenfolge: `enterStable` bekommt die anstehenden Einzüge (`facts.pending` aus
      `pendingMoveIns`); der Stall-Bildschirm stellt die Ansichten `moveIn` und `editor`
      (`afterMoveIn`) dar.
    - `src/adapters/ui/announce-toast.js` (aus `badge-toast.js` verallgemeinert): Einblendung „neues
      Pferd" beim Reiten (Kommando `newHorses` der Ritt-Sitzung) und im Stall
      (`CareOutcome.newHorses`); Text `stable.announce`.
    - Ergebnisanzeige (`src/adapters/ui/screens/courses/screens.js`): Zeile `results.newHorse` aus
      den Angaben von `result-summary.js`.
    - `src/adapters/ui/menu.js`: Zeichen am Eintrag `stable`, solange `pendingMoveIns` nicht leer
      ist; Text `menu.stableNew`.
    - `reset.question` (Deutsch und Englisch) ergänzt.
  - SRT-Konzept anpassen: Regel 35 (Ankündigung neuer Pferde in der Ergebnisanzeige), Regel 48
    (Text der Sicherheitsabfrage; Verweis auf Regel 33 des Stall-Konzepts), Regel 49 (Ankündigung
    erfüllter Einzugs-Bedingungen wie Auszeichnungen), Regel 53 (Zeichen für anstehende Einzüge am
    Menüeintrag „Stall").
- Out:
  - Erkennen und Speichern erfüllter Bedingungen, anstehende Einzüge im Spielstand (Regeln 25, 32):
    STA-002 (Fachlogik), STA-007 (Spielstand, bestehender Spielstand beim Start), STA-008 (beim
    Reiten).
  - Navigations-Logik für Reihenfolge und Einzug während des Besuchs (Regeln 8, 26): STA-003. Dieses
    Ticket bindet sie an.
  - Weg des Pferdes in die Box und Kamera dabei (Regel 26): STA-013.
  - Inhalt von „Aussehen/Name" nach dem Einzug: Vorgaben vorgewählt, „Weiter", Esc wie „Weiter",
    Vorgabe-Name folgt der Sprache (Regeln 26, 27): STA-017.
  - Startzustand „ohne gegebene Extras" (Regel 27): STA-002.
  - Schild der freien Box mit Symbol und Text der Bedingung (Regel 5): STA-016.
  - Schritt 1 der Einstiegs-Reihenfolge (Stall-Tipps vor den Einzügen, Regeln 8, 37): STA-023.
  - Was „Fortschritt löschen" entfernt und zurücksetzt (Regel 33): STA-007.
  - Versorgt-Zähler erhöhen (Regel 24): STA-002, STA-007; sichtbar über STA-018 bis STA-020.
  - „Zum Stall" und „Zurück" aus der Parcours-Auswahl als Einstiege (Regeln 28, 29): STA-021.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle und der Abschnitt „Oberfläche" der
Architektur. Alle Texte sind kurz und neutral-freundlich (Regel 15).

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| Ergebnisanzeige, Bedingung bei Rittende erfüllt | je neuem Pferd eine Zeile mit Symbol und kurzem Text, bei den neuen Auszeichnungen | keine Einblendung; alle Buttons bleiben bei 568 × 320 Pixeln ohne Scrollen erreichbar |
| Reiten (Vorstart, Ritt, freier Modus), Bedingung durch eine Auszeichnung „sofort" erfüllt | kurze Einblendung „neues Pferd", nach der Einblendung der Auszeichnung | sieht aus und verhält sich wie die Einblendung einer Auszeichnung: klein, verschwindet von selbst, verdeckt keine Bedienelemente |
| Stall, Versorgt-Zähler erfüllt eine Bedingung | kurze Einblendung „neues Pferd" | wie oben; verdeckt keinen Button |
| Hauptmenü, mindestens ein Einzug steht an | Eintrag „Stall" mit kleinem Zeichen für ein neues Pferd | Symbol am Eintrag, nicht nur über Farbe erkennbar; freundlich, nicht drängend (kein Rot, kein Blinken). Der Eintrag selbst bleibt wie die übrigen Menü-Einträge |
| Einzug | Kamera vor der Box des neuen Pferdes; das Pferd kommt vom Eingang der Gasse in seine Box; Freude (z. B. fröhlicher kurzer Text, Wiehern) | läuft von selbst ab, keine Buttons; Stall-Atmosphäre |
| „Aussehen/Name" nach dem Einzug | Vorgaben der Box vorgewählt; nur „Weiter" | wie in STA-017: „Weiter" grün |
| Gasse nach dem Einzug | das Pferd steht in seiner Box; das Schild der Box zeigt keine Bedingung mehr | |
| Sicherheitsabfrage „Fortschritt löschen" | bisherige Frage, ergänzt um den Satz, dass die anderen Pferde ausziehen; „Löschen", „Abbrechen" | unverändert: „Löschen" rot, „Abbrechen" hell mit Rahmen; bei 568 × 320 Pixeln vollständig sichtbar |

## Akzeptanzkriterien
### Ankündigung beim Reiten
- [ ] Wird eine Einzugs-Bedingung mit einem beendeten Ritt erfüllt (Parcours 1, 3 oder 5 beendet,
  oder 3 bzw. 6 Auszeichnungen durch eine Auszeichnung „bei Rittende"), kündigt die Ergebnisanzeige
  dieses Ritts das neue Pferd an (Regeln 25, 26).
- [ ] In diesem Fall erscheint keine Einblendung (Regel 26).
- [ ] Wird eine Einzugs-Bedingung mitten im Reiten durch eine „sofort" vergebene Auszeichnung
  erfüllt, erscheint eine kurze Einblendung für das neue Pferd, nach der Einblendung der
  Auszeichnung (Regel 26).
- [ ] Die Einblendung unterbricht das Reiten nicht: Das Pferd läuft weiter, eine laufende Zeit läuft
  weiter, und die Steuerung bleibt bedienbar, wie bei Auszeichnungen (Regel 26, SRT-Regel 49).
- [ ] Das gilt im Vorstart, im Parcours-Ritt (auch in einem später abgebrochenen Ritt) und im freien
  Modus, z. B. bei der 3. Auszeichnung durch „Springmaus" (Regel 26).
- [ ] Ein so eingeblendetes Pferd steht nicht noch einmal in der Ergebnisanzeige eines danach
  beendeten Ritts (Regel 26).
- [ ] Werden mit demselben Ritt zwei Bedingungen erfüllt, kündigt die Ergebnisanzeige beide neuen
  Pferde an (Regeln 25, 26).
- [ ] Eine schon früher erfüllte Bedingung wird nicht noch einmal angekündigt, z. B. wenn Parcours 1
  ein weiteres Mal beendet wird (Regel 25).

### Ankündigung im Stall
- [ ] Erreicht der Versorgt-Zähler durch eine Versorgung 5 bzw. 15, erscheint im Stall eine kurze
  Einblendung für das neue Pferd (Regeln 24, 26).
- [ ] Die Einblendung unterbricht die Pflege nicht: Das Kind kann währenddessen weiter pflegen, und
  die Einblendung verschwindet von selbst (Regel 26, SRT-Regel 49).

### Zeichen am Menüeintrag
- [ ] Solange mindestens ein Einzug ansteht, trägt der Menüeintrag „Stall" im Hauptmenü ein kleines
  Zeichen für ein neues Pferd (Regel 26).
- [ ] Steht kein Einzug an, trägt der Menüeintrag kein Zeichen. Sobald alle anstehenden Einzüge
  stattgefunden haben, ist das Zeichen weg (Regel 26).
- [ ] Das Zeichen übersteht das Schließen und Neuladen der App, solange Einzüge anstehen (Regeln 26,
  32).
- [ ] Ein bestehender Spielstand, der beim ersten Start dieser Version schon Bedingungen erfüllt,
  bekommt dafür keine Ankündigung: keine Einblendung und keine Zeile in einer Ergebnisanzeige. Der
  Menüeintrag „Stall" trägt das Zeichen (Regeln 25, 26).
- [ ] Die Pferde dieses Spielstands ziehen beim ersten Öffnen des Stalls ein, in Reihenfolge der
  Box-Nummer (Regeln 8, 25).

### Einzug beim Öffnen des Stalls
- [ ] Stehen beim Öffnen des Stalls Einzüge an, finden alle vor dem Ziel des Einstiegs statt,
  nacheinander in Reihenfolge der Box-Nummer. Das gilt für alle drei Einstiege: Hauptmenü, „Zum
  Stall" und „Zurück" aus der Parcours-Auswahl (Regel 8).
- [ ] Bei jedem Einzug kommt das neue Pferd sichtbar in seine Box, und das Spiel zeigt dabei Freude
  über das neue Pferd, z. B. mit einem kurzen fröhlichen Text (Regel 26).
- [ ] Das Pferd zieht in genau die Box seiner Bedingung ein, auch wenn Boxen mit kleinerer Nummer
  noch frei sind. Beispiel: 3 Auszeichnungen, bevor Parcours 3 beendet ist, lassen ein Pferd in
  Box 5 einziehen; die Boxen 3 und 4 bleiben frei (Regel 25).
- [ ] Nach jedem Einzug erscheint von selbst „Aussehen/Name" dieses Pferdes mit den Vorgaben seiner
  Box und mit „Weiter" statt „Zurück" (Regeln 26, 27).
- [ ] „Weiter" (am PC auch Esc) setzt die Reihenfolge fort: Es folgt der nächste anstehende Einzug,
  nach dem letzten das Ziel des Einstiegs (Regeln 8, 26).
- [ ] Das Ziel ist dasselbe wie ohne Einzüge: über das Hauptmenü die Gasse vor der Box des gewählten
  Pferdes, über „Zum Stall" und „Zurück" aus der Parcours-Auswahl die Nahansicht des gewählten
  Pferdes, nicht die des neuen Pferdes (Regel 8).
- [ ] Werden zwei Bedingungen gleichzeitig erfüllt (z. B. im selben Ritt Parcours 1 beendet und die
  3. Auszeichnung erhalten), ziehen beim nächsten Öffnen des Stalls beide Pferde ein: erst Box 2 mit
  „Aussehen/Name" und „Weiter", dann Box 5 mit „Aussehen/Name" und „Weiter" (Regeln 8, 25).
- [ ] Ein Einzug ändert das gewählte Pferd nicht (Regel 8).
- [ ] Jeder Einzug findet genau einmal statt: Beim nächsten Öffnen des Stalls erscheint er nicht
  wieder (Regel 25).
- [ ] Ein Einzug, der noch nicht stattgefunden hat, geht durch Schließen oder Neuladen der App nicht
  verloren: Er steht weiter an und findet beim nächsten Öffnen des Stalls statt (Regeln 8, 32).

### Einzug während eines Stallbesuchs
- [ ] Wird eine Bedingung in der Nahansicht erfüllt (5. bzw. 15. Versorgung), findet der Einzug
  statt, sobald das Kind mit „Zurück" aus der Nahansicht in die Gasse wechselt: Einzug, dann
  „Aussehen/Name" mit „Weiter" (Regeln 8, 26).
- [ ] Danach steht die Kamera in der Gasse vor der Box des eingezogenen Pferdes, bei mehreren vor
  der Box des zuletzt eingezogenen (Regel 8).
- [ ] Der Wechsel zum Nachbarpferd, das Öffnen und Schließen einer Auswahl, „Aussehen/Name" und
  „Reiten" samt „Zurück" aus der Wahl lösen keinen Einzug aus (Regel 8).
- [ ] Verlässt das Kind den Stall über die Wahl nach „Reiten", bevor der Einzug stattgefunden hat,
  findet er beim nächsten Öffnen des Stalls statt. Bis dahin trägt der Menüeintrag „Stall" das
  Zeichen (Regeln 8, 26).

### Nach dem Einzug
- [ ] Nach dem Einzug ist die Box belegt: In der Gasse steht das Pferd sichtbar in seiner Box, die
  Box zeigt ihre Einzugs-Bedingung nicht mehr, und ihre Nahansicht lässt sich öffnen (Regeln 4, 5,
  25).
- [ ] Ändert das Kind nach dem Einzug nichts, hat das Pferd Name, Größe, Fellfarbe und Abzeichen
  seiner Box aus der Tabelle in Regel 27; das gilt für jede der Boxen 2 bis 8. Beispiel Box 7 auf
  Deutsch: „Karamell", Pony, Falbe, Stern (Regel 27).
- [ ] Ein neues Pferd beginnt ohne offene Bedürfnisse, mit sauberer Box und ohne Decke: Seine
  Nahansicht zeigt kein Bedürfnis-Symbol, die Box sieht sauber aus, und das Pferd trägt keine Decke
  (Regel 27).
- [ ] Der Einzug ist gespeichert: Nach dem Neuladen der Seite steht das Pferd in seiner Box
  (Regel 32).
- [ ] Sind alle 7 Bedingungen erfüllt und alle Einzüge erfolgt, sind alle 8 Boxen belegt: Die Gasse
  zeigt keine freie Box mehr, es folgt keine weitere Ankündigung, und der Menüeintrag „Stall" trägt
  kein Zeichen (Regeln 25, 26).

### Fortschritt löschen
- [ ] Die Sicherheitsabfrage von „Fortschritt löschen" sagt, dass die anderen Pferde ausziehen
  (Regel 33).
- [ ] Wird die Abfrage abgebrochen, bleiben alle Pferde im Stall (Regel 33, SRT-Regel 48).
- [ ] Nach dem Löschen steht nur das Startpferd im Stall. Die Boxen 2 bis 8 sind frei und zeigen
  wieder ihre Bedingung, und der Menüeintrag „Stall" trägt kein Zeichen (Regel 33).
- [ ] Danach lassen sich die Pferde neu verdienen: Wird eine Bedingung erneut erfüllt, wird das
  Pferd wieder angekündigt und zieht mit den Vorgaben seiner Box wieder ein (Regeln 27, 33).

### Texte und Größen
- [ ] Die Texte der Ankündigungen, des Einzugs und der Sicherheitsabfrage gibt es auf Deutsch und
  Englisch. Ankündigung und Einzug sind freundlich formuliert, nie drängend (Regel 15, SRT-Regel 6).
- [ ] Die Einblendung für ein neues Pferd verhält sich wie die Einblendung einer Auszeichnung: Sie
  verdeckt beim Reiten keine Bedienelemente und im Stall keinen Button und verschwindet von selbst
  (Regel 26, SRT-Regel 49).
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat ist in der Ergebnisanzeige auch mit den Zeilen
  für neue Pferde kein Button verdeckt, und keiner braucht Scrollen; die Sicherheitsabfrage ist mit
  dem ergänzten Text vollständig sichtbar (Regel 36).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 5, 8, 15, 24, 25, 26, 27, 32, 33, 36; Begriffe
  „Einzug", „Versorgt", „Gewähltes Pferd"; Grenzfälle „Alle 8 Boxen belegt", „Zwei Bedingungen
  gleichzeitig erfüllt", „Bedingung im freien Modus erfüllt", „Bedingung in der Nahansicht erfüllt"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 35, 48, 49, 53, 57. Dieses Ticket passt dort an: Regeln 35, 48, 49, 53 (siehe Scope).
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" (Ankündigungen), „Anwendungs-Dienste" („stable-service.js" mit
  `syncMoveIns`, `pendingMoveIns`, `moveIn`; „stable-flow.js (rein)" mit den Zeilen `moveIn`,
  `editor` (`afterMoveIn`) und `close` der Übergangstabelle und „Einstieg (R8)"; „ride-session.js
  (Erweiterung)"), „Datenformat" (anstehende Einzüge), „3D" (Abläufe: Einzug), „i18n"
- Vorgänger: STA-016 (Stall-Bildschirm), STA-017 („Aussehen/Name" nach dem Einzug), STA-008 (neue
  Pferde beim Reiten erkennen)
- Verwandt: STA-002 (Fachlogik), STA-003 (Navigation), STA-007 (Spielstand, „Fortschritt löschen"),
  STA-013 (Ablauf „Einzug"), STA-018 bis STA-020 (Pflege, die den Versorgt-Zähler erhöht), STA-021
  („Zum Stall"), STA-023 (Stall-Tipps vor den Einzügen)
- Bisherige Auszeichnungen und „Fortschritt löschen":
  [SRT-005](../../springreiten-trainer/tasks/SRT-005-web-pferd-auszeichnungen.md); Ergebnisanzeige:
  [SRT-004](../../springreiten-trainer/tasks/SRT-004-web-parcours.md); Button-Farben:
  [SRT-010](../../springreiten-trainer/tasks/SRT-010-web-button-farben.md)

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

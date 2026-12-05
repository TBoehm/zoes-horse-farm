---
id: STA-021
title: 'Reiten mit dem gewählten Pferd – Satteln, Wahl, „Zum Stall"'
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016, STA-008, STA-015, STA-010]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Das Kind wählt im Stall das Pferd,
mit dem es reitet, und kommt vom Reitplatz direkt zu diesem Pferd zurück. Damit schließt sich der
Kreis aus Reiten und Pflegen.

Welle 4 laut Architektur (PR „Stall"), parallel zu STA-018, STA-019 und STA-020. Danach folgen
STA-022 und STA-023. Für das Kind sichtbar.

Ist (nach STA-016, STA-008, STA-015 und STA-010):
- „Reiten" in der Nahansicht öffnet die Wahl als leere Ansicht mit „Zurück" (Zwischenstand aus
  STA-016). Das Pferd wird dabei nicht zum gewählten Pferd, es wird nicht gesattelt, und kein Ritt
  startet.
- Sattel und Zaum am Stall-Pferd (STA-010) und der Ablauf „Satteln" (STA-013) liegen vor. Niemand
  löst sie aus.
- „Parcours" und „Freier Modus" im Hauptmenü reiten mit dem gewählten Pferd (Aussehen und Größe).
  Das gewählte Pferd lässt sich aber noch nicht wechseln.
- Die Ergebnisanzeige bietet „Nochmal", „Nächster Parcours" und „Zur Auswahl". Das Pausemenü bietet
  „Weiter", „Neu starten", „Zur Auswahl" bzw. „Zum Menü", Einstellungen und Bedienungs-Tipps. Vom
  Reitplatz führt kein Weg in den Stall.
- „Zurück" in der Parcours-Auswahl führt immer ins Hauptmenü.
- Jede Bestleistung kennt ihr Pferd (Daten aus STA-008); die Parcours-Auswahl zeigt es nicht.

Soll:

| | Ist | Soll |
| --- | --- | --- |
| „Reiten" in der Nahansicht | leere Wahl ohne Start | Pferd wird gewähltes Pferd und wird sichtbar gesattelt; die Wahl ist sofort bedienbar und startet den freien Modus bzw. öffnet die Parcours-Auswahl |
| Pferd mit Decke in der Wahl | Decke zu sehen | solange das Pferd gesattelt ist, ist die Decke nicht zu sehen; nach „Zurück" ist sie wieder zu sehen |
| „Zurück" in der Parcours-Auswahl | immer Hauptmenü | Nahansicht des gewählten Pferdes, wenn der Stall über die Wahl verlassen wurde; sonst Hauptmenü |
| Ergebnisanzeige und Pausemenü | kein Weg in den Stall | zusätzlich „Zum Stall" |
| Parcours-Auswahl | Bestleistung ohne Pferd | zur Bestleistung der aktuelle Name des Pferdes |

Prüfweg: Mehrere Pferde gibt es im Spiel erst mit STA-022, eine Decke erst mit STA-020 (parallel).
Bis dahin wird mit vorbereiteten Spielständen geprüft: mehrere Pferde im Stall, ein Pony, ein Pferd
mit Decke.

## Ziel
Das Kind reitet mit jedem seiner Pferde: Es tippt im Stall auf „Reiten", sieht, wie das Pferd
gesattelt wird, und wählt freien Modus oder Parcours. Nach dem Reiten kommt es mit „Zum Stall"
direkt zu diesem Pferd zurück.

## Scope
- In:
  - Regel 28: „Reiten" macht das Pferd zum gewählten Pferd, sattelt es sichtbar und zeigt die Wahl.
    Die Wahl ist sofort bedienbar, auch während des Sattelns. Eine Decke ist nicht zu sehen, solange
    das Pferd gesattelt ist. Rückwege aus der Wahl und aus der Parcours-Auswahl; „Zum Menü".
  - Regel 29: „Zum Stall" in Ergebnisanzeige und Pausemenü.
  - Regel 8 (Teil): Einstiege „Zum Stall" und „Zurück" aus der Parcours-Auswahl mit dem Ziel
    Nahansicht des gewählten Pferdes; „Zurück" aus der Wahl ist kein Öffnen des Stalls.
  - Regel 9 (Teil): Wechsel zwischen Stall und Reitplatz auf den neuen Wegen (aus der Wahl, mit „Zum
    Stall", mit „Zurück" aus der Parcours-Auswahl). Die Mechanik liefern STA-004 und STA-016.
  - Regel 16 (Teil): Ein Pferd mit offenen Bedürfnissen ist jederzeit reitbar.
  - Regel 22 (Teil): Satteln und „Zurück" aus der Wahl nehmen eine aufgelegte Decke nicht ab; sie
    bleibt bis zum Beginn der Reiteinheit aufgelegt.
  - Regel 30: Reiten über das Hauptmenü mit dem gewählten Pferd, ohne Sattel-Animation; Pferdename
    in der Ergebnisanzeige.
  - Regel 31 (Teil): Die Parcours-Auswahl zeigt zur Bestleistung den aktuellen Namen des Pferdes.
  - Regel 35 (Teil): Wahl im Stall mit Stall-Atmosphäre; Parcours-Auswahl mit Menü-Melodie.
  - Regel 36 (Teil): Größe der Buttons der Wahl und von „Zum Stall"; 568 × 320 Pixel.
  - Module laut Architektur:
    - `src/adapters/ui/screens/stable/ride-choice.js` (Ansicht `rideChoice`), angemeldet mit einer
      Zeile in `stable-screen.js`; Texte `stable.ride.{title,free,course}`. Kamera und
      ausgeblendete Vorderwand wie in der Nahansicht (STA-013).
    - Satteln über `stable.play('saddleUp', box)` (Ablauf aus STA-013; Sattel, Zaum und die nicht
      gezeichnete Decke aus STA-010). Die Wahl wartet nicht auf das Ende des Ablaufs. Beim Rückweg
      in die Nahansicht wird ein noch laufendes Satteln abgebrochen (`cancel()`), und das Pferd
      steht ohne Sattel (`setTack(0)`). `setBlanket` bleibt dabei unberührt.
    - Effekte der Navigation ausführen: `select` über `selectHorse` aus
      `src/application/stable-service.js`; `leave` (`free`, `course`) mit `rideOrigin.leftStable()`.
    - `src/application/ride-origin.js` (Logik aus STA-003) verdrahten: Dienst `rideOrigin` in
      `src/main.js`, Bildschirmwechsel an `onScreen`; „Zurück" der Parcours-Auswahl über
      `courseSelectBack()`.
    - `src/adapters/ui/screens/courses/screens.js`: „Zurück" der Parcours-Auswahl, Pferdename zur
      Bestleistung (Daten aus `course-catalog.js`), „Zum Stall" in der Ergebnisanzeige
      (`results.toStable`), Pferdename aus `result-summary.js`.
    - `src/adapters/ui/screens/ride-screen.js`: „Zum Stall" im Pausemenü (`pause.toStable`). Die
      Datei gehört laut Architektur nach STA-015 diesem Ticket und danach STA-022.
    - Einstieg in den Stall über `app.go('stable', { entry })` mit `toStable` bzw. `courseBack`.
  - SRT-Konzept anpassen: Regel 35 („Zum Stall" in der Ergebnisanzeige), Regel 38 („Zum Stall" im
    Pausemenü), Regel 40 („Zum Stall" zählt vor dem Ziel als Abbruch), Regel 54 (Ausnahme:
    „Parcours" und „Freier Modus" reiten mit dem gewählten Pferd), Regel 55 (Parcours-Auswahl zeigt
    zur Bestleistung den Pferdenamen).
- Out:
  - Navigations-Logik (Ansichten, Rückwege, Wahl sofort bedienbar, Merker „über die Wahl
    verlassen"): STA-003. Dieses Ticket bindet sie an.
  - Gewähltes Pferd speichern (Regel 32): STA-007.
  - Reiteinheit, Bedürfnisse durch Reiten, Decke ab zu Beginn der Reiteinheit, Pferd zur
    Bestleistung und Name des gerittenen Pferdes als Daten (Regeln 14, 22, 31): STA-008.
  - Aussehen und Größe des gewählten Pferdes auf dem Reitplatz, Abstände und Kamera des Ponys
    (Regeln 12, 13, 30): STA-015. Körperbau des Ponys: STA-009.
  - Aussehen von Sattel und Zaum am Stall-Pferd; dass die Decke nicht gezeichnet wird, solange das
    Pferd gesattelt ist (Regel 28): STA-010.
  - Ablauf „Satteln" in der Szene (Dauer, sofortiges Zurücknehmen), Kamera und ausgeblendete
    Vorderwand in der Wahl (Regeln 6, 28): STA-013.
  - Decke auflegen und abnehmen (Regel 22): STA-020.
  - Begrüßung im Hauptmenü mit dem Namen des gewählten Pferdes (Regel 30): STA-016.
  - Reitplatz nach dem Stall wieder anfordern (Hauptmenü, Reiten, Parcours-Auswahl) und der
    Lade-Schleier des Stalls (Regel 9): STA-016. Freigabe der Szenen: STA-004.
  - Hinweis-Ebene bei Verlust der 3D-Darstellung und „im selben Zustand weiter bedienbar", auch in
    der Wahl (Regel 10): STA-016. Prüfung in der Wahl am fertigen Stall: STA-024.
  - Schritt „Einzüge" der Einstiegs-Reihenfolge, Ankündigung neuer Pferde in der Ergebnisanzeige
    und Einblendung „neues Pferd" beim Reiten (Regeln 8, 26): STA-022. Dort wird auch geprüft, dass
    „Zurück" aus der Wahl bei anstehendem Einzug keinen Einzug auslöst.
  - Schritt „Stall-Tipps" der Einstiegs-Reihenfolge; kein ?-Button in der Wahl (Regeln 8, 37):
    STA-023.
  - Stall-Atmosphäre in Gasse und Nahansicht (Regel 35): STA-016. Klang selbst: STA-006.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle und der Abschnitt „Oberfläche" der
Architektur. Die Wahl ist eine Ansicht des Stall-Bildschirms: Das Pferd steht weiter in seiner Box.

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| Nahansicht, Tipp auf „Reiten" | Die Wahl erscheint sofort. Zugleich wird das Pferd in seiner Box gesattelt (kurze Animation, Sattel und Zaum erscheinen). Das Kind muss das Ende der Animation nicht abwarten | Optik aus STA-010, Ablauf aus STA-013 |
| Wahl nach „Reiten" | Pferd gesattelt in seiner Box, ganz zu sehen wie in der Nahansicht (Vorderwand der Box ausgeblendet); zwei Buttons „Freier Modus" und „Parcours"; dazu „Zurück". Die sieben Buttons und die Pfeile sind nicht zu sehen; einen ?-Button gibt es hier nicht (STA-023) | „Freier Modus" und „Parcours" grün (Buttons für das Weitermachen), mit Symbol und Beschriftung, mindestens 64 × 64 Pixel mit sichtbarem Abstand (sie sind die Buttons der Wahl, Regel 36). „Zurück" hell mit Rahmen, mindestens 44 × 44 Pixel. Keine Musik, Stall-Atmosphäre |
| Wahl, Pferd trägt eine Decke | Vom Beginn des Sattelns an ist die Decke nicht zu sehen; das Pferd zeigt Sattel und Zaum | Die Decke bleibt aufgelegt (Regel 22); sie wird nur nicht gezeichnet (STA-010) |
| „Zurück" aus der Wahl, auch während des Sattelns | Nahansicht mit den sieben Buttons; Pferd sofort ohne Sattel und Zaum; eine aufgelegte Decke ist wieder zu sehen | Ein noch laufendes Satteln endet sofort |
| Parcours-Auswahl | die bekannte Anzeige; bei jedem Parcours mit Bestleistung steht zusätzlich der Name des Pferdes | „Zurück" unverändert hell mit Rahmen. Menü-Melodie |
| Ergebnisanzeige | wie bisher; der Pferdename an der bisherigen Stelle; zusätzlich Button „Zum Stall" | „Zum Stall" hell mit Rahmen wie „Zur Auswahl", mindestens 44 × 44 Pixel |
| Pausemenü (Parcours und freier Modus) | wie bisher; zusätzlich Button „Zum Stall" | „Zum Stall" hell mit Rahmen wie „Zur Auswahl" bzw. „Zum Menü", mindestens 44 × 44 Pixel |
| Nahansicht nach „Zum Stall" bzw. nach „Zurück" aus der Parcours-Auswahl | Nahansicht wie sonst: sieben Buttons, Hand gewählt, keine Auswahl offen, Pferd ohne Sattel | |
| 568 × 320 Pixel im Querformat | Wahl, Ergebnisanzeige und Pausemenü zeigen alle Buttons ohne Scrollen | Passen die Buttons nicht in eine Reihe, stehen sie in zwei Reihen bzw. Spalten |

## Akzeptanzkriterien
### „Reiten" in der Nahansicht
- [ ] Ein Tipp auf „Reiten" in der Nahansicht macht dieses Pferd zum gewählten Pferd. Das ist sofort
  gespeichert und gilt auch nach dem Neuladen der Seite (Regeln 28, 32).
- [ ] Tippt das Kind danach bei einem anderen Pferd auf „Reiten", ist dieses das gewählte Pferd; es
  gibt immer genau ein gewähltes Pferd (Regel 28).
- [ ] Das Pferd wird dabei in seiner Box sichtbar gesattelt, mit einer kurzen Animation: Sattel und
  Zaum erscheinen am Pferd. Das Satteln ist kein eigener Schritt: Das Kind muss dafür nichts tun
  und nichts bestätigen (Regel 28).
- [ ] Die Wahl erscheint mit dem Tipp auf „Reiten". Sie zeigt genau zwei Möglichkeiten, „Freier
  Modus" und „Parcours", und dazu „Zurück" (Regel 28).
- [ ] Die Wahl ist sofort bedienbar, auch während das Pferd noch gesattelt wird: „Freier Modus",
  „Parcours" und „Zurück" wirken beim ersten Tipp, ohne dass das Kind das Ende der Animation
  abwarten muss (Regel 28).
- [ ] In der Wahl ist das Pferd wie in der Nahansicht ganz zu sehen, bis zu den Hufen; die
  Vorderwand der Box verdeckt weder das Pferd noch das Satteln (Regeln 6, 28).
- [ ] „Reiten" geht bei jedem Pferd jederzeit, auch mit offenen Bedürfnissen und schmutziger Box. Es
  gibt keine Pflicht-Pflege davor und keinen Hinweis, das Pferd erst zu versorgen (Regeln 15, 16).
- [ ] In der Wahl läuft keine Musik; die Stall-Atmosphäre ist weiter zu hören (Regeln 28, 35).

### Decke und Sattel
- [ ] Trägt das Pferd eine Decke, ist sie vom Beginn des Sattelns an nicht zu sehen, solange das
  Pferd gesattelt ist: In der Wahl steht es mit Sattel und Zaum und ohne sichtbare Decke
  (Regel 28).
- [ ] Nach „Zurück" aus der Wahl ist die Decke wieder zu sehen. „Reiten" und „Zurück" nehmen die
  Decke nicht ab (Regeln 22, 28).
- [ ] Die Decke bleibt bis zum Beginn der Reiteinheit aufgelegt: Geht das Kind über „Parcours" in
  die Parcours-Auswahl und mit „Zurück" wieder in den Stall, ohne einen Parcours gewählt zu haben,
  trägt das Pferd seine Decke noch (Regeln 22, 28).

### „Zurück" aus der Wahl
- [ ] „Zurück" (am PC auch Esc) aus der Wahl führt in die Nahansicht dieses Pferdes. Das Pferd steht
  dort wieder ohne Sattel und bleibt das gewählte Pferd (Regeln 7, 28).
- [ ] Tippt das Kind „Zurück", während das Pferd noch gesattelt wird, endet das Satteln sofort: Die
  Nahansicht zeigt das Pferd ganz ohne Sattel und Zaum, nicht halb gesattelt (Regel 28).
- [ ] „Zurück" aus der Wahl ist kein Öffnen des Stalls: Es führt direkt in die Nahansicht; die
  Schritte der Einstiegs-Reihenfolge (Stall-Tipps, Einzüge) erscheinen dabei nicht (Regel 8).

### Vom Stall auf den Reitplatz
- [ ] „Freier Modus" in der Wahl startet den freien Modus mit diesem Pferd: Auf dem Reitplatz steht
  es mit seiner Größe, seiner Fellfarbe und seinem Abzeichen (Regeln 28, 30).
- [ ] „Parcours" in der Wahl öffnet die bekannte Parcours-Auswahl. Dort läuft die Menü-Melodie; die
  Stall-Atmosphäre ist dort nicht zu hören (Regeln 28, 35).
- [ ] Ein Parcours, der nach der Wahl in der Parcours-Auswahl gestartet wird, wird mit diesem Pferd
  geritten, im Vorstart und im Ritt (Regeln 28, 30).
- [ ] Auf dem Reitplatz sieht das Pferd immer gepflegt aus, auch wenn im Stall Bedürfnisse offen
  sind: kein Schmutz, kein Schweiß, keine Decke (Regeln 15, 22).
- [ ] Bei jedem Wechsel zwischen Stall und Reitplatz auf den neuen Wegen (aus der Wahl in den
  freien Modus und in die Parcours-Auswahl, mit „Zum Stall", mit „Zurück" aus der Parcours-Auswahl)
  erscheint die neue Szene vollständig. Ein halb aufgebauter Stall oder Reitplatz und Reste der
  anderen Szene sind nie zu sehen (Regel 9).

### „Zurück" aus der Parcours-Auswahl
- [ ] Hat das Kind den Stall über die Wahl verlassen, öffnet „Zurück" aus der Parcours-Auswahl den
  Stall mit dem Ziel Nahansicht dieses Pferdes. Stehen weder Stall-Tipps noch Einzüge an, erscheint
  die Nahansicht direkt (Regeln 8, 28).
- [ ] Das Pferd steht in dieser Nahansicht wieder ohne Sattel und ist weiter das gewählte Pferd
  (Regel 28).
- [ ] Das gilt auch, wenn die Parcours-Auswahl erst nach einem Ritt über „Zur Auswahl" erreicht
  wurde, aus der Ergebnisanzeige oder aus dem Pausemenü (Regel 28).
- [ ] Das gilt, bis das Kind das nächste Mal im Hauptmenü oder im Stall war. Danach führt „Zurück"
  aus der Parcours-Auswahl wieder ins Hauptmenü, bis das Kind den Stall erneut über die Wahl
  verlässt (Regel 28).
- [ ] Wurde die Parcours-Auswahl über „Parcours" im Hauptmenü geöffnet, führt „Zurück" wie bisher
  ins Hauptmenü (Regel 28).
- [ ] „Zum Menü" führt immer ins Hauptmenü, auch wenn der Stall über die Wahl verlassen wurde
  (Regel 28).

### „Zum Stall"
- [ ] Die Ergebnisanzeige bietet zusätzlich zu „Nochmal", „Nächster Parcours" (falls freigeschaltet)
  und „Zur Auswahl" den Button „Zum Stall" (Regel 29).
- [ ] Das Pausemenü bietet zusätzlich zu den bisherigen Optionen den Button „Zum Stall": im
  Vorstart, im Parcours-Ritt und im freien Modus (Regel 29).
- [ ] „Zum Stall" gibt es unabhängig davon, wie das Reiten begonnen hat: über die Wahl im Stall oder
  über „Parcours" bzw. „Freier Modus" im Hauptmenü (Regel 29).
- [ ] „Zum Stall" öffnet den Stall mit dem Ziel Nahansicht des gerittenen Pferdes. Stehen weder
  Stall-Tipps noch Einzüge an, erscheint die Nahansicht direkt (Regeln 8, 29).
- [ ] Im Pausemenü zählt „Zum Stall" vor dem Ziel als Abbruch ohne Wertung, wie „Zur Auswahl": keine
  Sterne, keine Bestleistung, keine Freischaltung, kein Zählen als gerittener Parcours, keine
  Auszeichnungen „bei Rittende". Schon gezählte Sprünge bleiben gezählt (Regel 29, SRT-Regel 40).
- [ ] „Nochmal", „Nächster Parcours", „Zur Auswahl", „Weiter", „Neu starten", Einstellungen und
  Bedienungs-Tipps verhalten sich in Ergebnisanzeige und Pausemenü wie bisher (SRT-Regeln 35, 38,
  39).

### Reiten über das Hauptmenü
- [ ] „Parcours" und „Freier Modus" im Hauptmenü reiten mit dem gewählten Pferd, also mit dem Pferd,
  bei dem zuletzt im Stall „Reiten" getippt wurde: Auf dem Reitplatz steht es mit seiner Größe,
  seiner Fellfarbe und seinem Abzeichen (Regel 30).
- [ ] Über das Hauptmenü gibt es keine Sattel-Animation und keinen Umweg über den Stall (Regel 30).

### Pferdename
- [ ] Die Ergebnisanzeige zeigt an der bisherigen Stelle den Namen des Pferdes, mit dem der Ritt
  geritten wurde (das gewählte Pferd) (Regel 30, SRT-Regel 35).
- [ ] Die Parcours-Auswahl zeigt zu jeder Bestleistung den Namen des Pferdes, mit dem sie geritten
  wurde (Regel 31).
- [ ] Es ist immer der aktuelle Name: Wird das Pferd im Stall umbenannt, zeigt die Parcours-Auswahl
  danach bei seinen Bestleistungen den neuen Namen. Ein Vorgabe-Name erscheint in der eingestellten
  Sprache (Regeln 27, 31).
- [ ] Bei einer Bestleistung aus der Zeit vor dem Stall steht der Name des Startpferdes (Regel 31).
- [ ] Ein Parcours ohne Bestleistung zeigt keinen Pferdenamen (Regel 31, SRT-Regel 55).

### Farben, Größen, Texte
- [ ] In der Wahl sind „Freier Modus" und „Parcours" grün, „Zurück" ist hell mit Rahmen. Jeder
  Button ist beschriftet und nicht nur an der Farbe erkennbar (SRT-Regel 57).
- [ ] „Freier Modus" und „Parcours" sind in der Wahl mindestens 64 × 64 Pixel groß und haben
  sichtbaren Abstand zueinander; „Zurück" ist mindestens 44 × 44 Pixel groß (Regel 36).
- [ ] „Zum Stall" ist in Ergebnisanzeige und Pausemenü hell mit Rahmen wie „Zur Auswahl",
  beschriftet und mindestens 44 × 44 Pixel groß (SRT-Regeln 10, 57).
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat ist in der Wahl kein Button verdeckt, und
  keiner braucht Scrollen (Regel 36).
- [ ] Auch mit dem zusätzlichen Button „Zum Stall" ist bei 568 × 320 Pixeln im Querformat in
  Ergebnisanzeige und Pausemenü kein Button verdeckt, und keiner braucht Scrollen (Regel 36).
- [ ] „Freier Modus", „Parcours" und „Zum Stall" erscheinen in der eingestellten Sprache, auf
  Deutsch und auf Englisch (Regeln 28, 29, SRT-Regel 6).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 6, 7, 8, 9, 15, 16, 22, 27, 28, 29, 30, 31, 32, 35,
  36; Begriffe „Gewähltes Pferd", „Reiteinheit"; Nicht-Ziel „Keine Pflicht-Pflege vor dem Reiten;
  Satteln geschieht automatisch"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 10, 35, 38, 39, 40, 51, 54, 55, 57. Dieses Ticket passt dort an: Regeln 35, 38, 40, 54,
  55 (siehe Scope).
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche", „Anwendungs-Dienste" („stable-flow.js (rein)" mit den Zeilen `close` und
  `rideChoice` der Übergangstabelle, den „Ergänzenden Festlegungen" zu `openRide` und „Einstieg
  (R8)"; „ride-origin.js"; „stable-service.js"), „3D" (Stall-Szene: Schnittansicht,
  `play('saddleUp')`, `setTack`, „Sattel und Decke"), „i18n", „Umsetzungswellen und
  Datei-Ownership" (`ride-screen.js`)
- Vorgänger: STA-016 (Stall-Bildschirm mit „Reiten" und leerer Wahl), STA-008 (Reiteinheit, Pferd
  zur Bestleistung), STA-015 (gewähltes Pferd mit Aussehen und Größe auf dem Reitplatz), STA-010
  (Sattel und Zaum am Stall-Pferd, Decke unter dem Sattel nicht zu sehen)
- Verwandt: STA-003 (Navigation), STA-007 (Spielstand), STA-013 (Ablauf „Satteln", Kamera der
  Wahl), STA-020 (Decke auflegen), STA-022 (Einzüge beim Öffnen, Einblendung beim Reiten), STA-023
  (Stall-Tipps beim Öffnen), STA-024 (Gesamt-Prüfung)
- Bisherige Anzeigen: [SRT-004](../../springreiten-trainer/tasks/SRT-004-web-parcours.md)
  (Parcours-Auswahl, Ergebnisanzeige, Pausemenü); Button-Farben:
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

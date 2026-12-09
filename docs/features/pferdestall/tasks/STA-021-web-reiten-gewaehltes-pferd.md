---
id: STA-021
title: 'Reiten mit dem gewählten Pferd – Satteln, Wahl, „Zum Stall"'
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016a, STA-013a, STA-008, STA-015, STA-010]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Das Kind wählt im Stall das Pferd,
mit dem es reitet, und kommt vom Reitplatz direkt zu diesem Pferd zurück. Damit schließt sich der
Kreis aus Reiten und Pflegen.

Welle 3 laut Architektur (Release 2), nach STA-016a und STA-013a, parallel zu STA-017; danach folgt
STA-022a (nach STA-017), mit dem dieses Ticket keine Datei teilt. Später folgen STA-022b und
STA-023. Für das Kind sichtbar.

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen): STA-021 rückt in Release
2 vor (Stall ansehen, Pferd wählen und reiten). Es baut auf STA-016a (Stall-Bildschirm) und STA-013a
(Satteln, Kamera, Wiederherstellung) auf und hängt nicht mehr direkt von STA-025b ab (STA-013a tut
das schon). Umfang und Akzeptanzkriterien bleiben gleich; Verweise sind auf die neuen Tickets
umgestellt. Eine Decke bekommt ein Pferd im Spiel erst mit STA-020 (Release 3); die Kriterien zur
Decke prüft dieses Ticket mit einem vorbereiteten Spielstand.

Ist (nach STA-016a, STA-008, STA-015 und STA-010):
- „Reiten" in der Nahansicht öffnet die Wahl als leere Ansicht mit „Zurück" (Zwischenstand aus
  STA-016a). Das Pferd wird dabei nicht zum gewählten Pferd, es wird nicht gesattelt, und kein Ritt
  startet. Die Datei dafür (`ride-choice.js`) hat STA-016a mit fester Schnittstelle und leerem
  Inhalt angelegt und registriert.
- Der Stall-Bildschirm lädt beim Verlassen selbst den Reitplatz wieder (Schleier, Reitplatz laden,
  Ziel öffnen; STA-016a). Bisher gibt es nur das Ziel Hauptmenü.
- Sattel und Zaum am Stall-Pferd (STA-010) und der Ablauf „Satteln" (STA-013a) liegen vor. Niemand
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

Prüfweg: Mehrere Pferde gibt es im Spiel erst mit STA-022a (Release 2), eine Decke erst mit STA-020
(Release 3). Bis dahin wird mit vorbereiteten Spielständen geprüft: mehrere Pferde im Stall, ein
Pony, ein Pferd mit Decke.

Datei-Ownership laut Architektur:
- Im Stall-Bildschirm füllt dieses Ticket nur `ride-choice.js`, ergänzt nur seinen Abschnitt in
  `i18n/stable.js` und `styles/stable.css` (Abschnitt von STA-016a angelegt) und legt eine eigene
  Smoke-Datei an. So teilt es keine Datei mit STA-017 (parallel in Welle 3) und mit STA-022a.
  `stable-screen.js` und der Testhaken (`src/adapters/platform/test-hooks.js`) gehören STA-016a und
  bleiben unverändert.
- Außerhalb des Stall-Bildschirms ändert in Welle 3 nach STA-016a nur dieses Ticket Dateien:
  `ride-screen.js`, die Parcours-Auswahl und Ergebnisanzeige (`courses/screens.js`), `src/main.js`
  und den bestehenden Smoke-Test `tests/smoke/courses.spec.js`.
- Kette von `ride-screen.js`: STA-007 (nur lesen), STA-008 (nur die Übergabe der Reiteinheit),
  STA-015, dieses Ticket, danach STA-022b. STA-016a ändert die Datei nicht.
- Kette von `courses/screens.js`: dieses Ticket, danach STA-022b. Kette von
  `tests/smoke/courses.spec.js`: STA-008, danach dieses Ticket.
- SRT-Konzept: Von den Tickets der Welle 3 nach STA-016a (STA-017, dieses Ticket, STA-022a) ändert
  es nur dieses Ticket. Zwei seiner Regeln ändern mehrere Tickets nacheinander: Regel 54 erst
  STA-016a, dann dieses Ticket; Regel 35 erst dieses Ticket, dann STA-022b.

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
    Stall", mit „Zurück" aus der Parcours-Auswahl). Die Mechanik liefern STA-004 (Szenenwechsel)
    und STA-016a (der Stall-Bildschirm lädt beim Öffnen den Stall und beim Verlassen den Reitplatz).
    Dieses Ticket nutzt denselben Weg und fordert selbst keine Szene an.
  - Regel 10 (Teil): Nach einer Wiederherstellung der 3D-Darstellung in der Wahl steht das Pferd
    weiter gesattelt und ohne sichtbare Decke.
  - Regel 16 (Teil): Ein Pferd mit offenen Bedürfnissen ist jederzeit reitbar.
  - Regel 22 (Teil): Satteln und „Zurück" aus der Wahl nehmen eine aufgelegte Decke nicht ab; sie
    bleibt bis zum Beginn der Reiteinheit aufgelegt.
  - Regel 30: Reiten über das Hauptmenü mit dem gewählten Pferd, ohne Sattel-Animation; Pferdename
    in der Ergebnisanzeige.
  - Regel 31 (Teil): Die Parcours-Auswahl zeigt zur Bestleistung den aktuellen Namen des Pferdes.
  - Regel 35 (Teil): Wahl im Stall mit Stall-Atmosphäre; Parcours-Auswahl mit Menü-Melodie.
  - Regel 36 (Teil): Größe der Buttons der Wahl und von „Zum Stall"; 568 × 320 Pixel.
  - Module laut Architektur:
    - Dieses Ticket füllt `src/adapters/ui/screens/stable/ride-choice.js` (Ansicht `rideChoice`:
      Buttons der Wahl, Satteln, Rückweg, Start). `stable-screen.js` und `stable-hud.js` gehören
      STA-016a und bleiben unverändert; STA-016a hat die Datei schon registriert. Was das Modul
      braucht, gibt ihm die feste Schnittstelle aus STA-016a (Architektur, „Feste Schnittstellen"):
      Es wird mit der Ansicht `rideChoice` geöffnet und geschlossen und bekommt die Effekte
      `select` und `leave` (Ziele freier Modus und Parcours-Auswahl), die Box, den Platz für seine
      Buttons, die Stall-Szene, die Navigation, den Stall-Dienst, die Dienste der App, den einen
      Weg zum Verlassen des Stalls und die Meldungen bei Verlust und Wiederherstellung der
      3D-Darstellung.
      „Zurück" zeigt der Bildschirm (STA-016a): Das HUD zeigt in der Ansicht `rideChoice` nur
      „Zurück". Das Modul legt nur seine zwei Buttons an. Es legt sie in dem Platz an, den es
      bekommt, und gibt jedem eine Kennung; nur so nennt sie der Testhaken (`buttons`, STA-016a).
      Die Symbole der zwei Buttons (freier Modus, Parcours) enthält `stable-icons.js` schon
      (STA-016a); das Modul nutzt sie von dort und ändert die Datei nicht. Fehlt an einer festen
      Schnittstelle doch etwas, gilt die Zusatz-Regel der Architektur („Feste Schnittstellen"):
      nur additiv erweitern, im Bericht nennen, in der Architektur nachtragen; ein weiteres Symbol
      liegt dann in der eigenen Datei dieses Tickets. Kamera und ausgeblendete Vorderwand wie in
      der Nahansicht (STA-013a).
    - Satteln über `stable.play('saddleUp', box)` (Ablauf aus STA-013a; Sattel, Zaum und die nicht
      gezeichnete Decke aus STA-010). Die Wahl wartet nicht auf das Ende des Ablaufs. Beim Rückweg
      in die Nahansicht wird ein noch laufendes Satteln abgebrochen (`cancel()`), und das Pferd
      steht ohne Sattel (`setTack(0)`). `setBlanket` bleibt dabei unberührt.
    - Sattel beim Verlassen des Stalls: Beim Effekt `leave` (`free`, `course`) bricht das Modul ein
      noch laufendes Satteln ab (`cancel()`) und setzt den Sattel zurück (`setTack(0)`), bevor es
      den Weg zum Verlassen des Stalls aufruft. Grund: Die Stall-Szene behält ihren Stand beim
      Szenenwechsel (Architektur „Engine: Szenen-Slots"), und `setRoster` setzt keinen Sattel
      (STA-013a); der Stall-Bildschirm nimmt ihn auch nicht ab (STA-016a). So steht das Pferd beim
      nächsten Öffnen des Stalls ohne Sattel in seiner Box, auch nach „Zum Stall" und nach
      „Zurück" aus der Parcours-Auswahl, und eine noch aufgelegte Decke ist wieder zu sehen.
      Zurücksetzen und Aufruf des Wegs geschehen im selben Schritt, ohne ein Bild dazwischen. Der
      Schleier des Wegs deckt sofort (kein Einblenden) und blendet erst aus, wenn das Ziel steht
      (STA-016a). Damit ist das Absatteln beim Verlassen nie zu sehen. `setBlanket` bleibt auch
      hier unberührt.
    - Wiederherstellung in der Wahl: Die Stall-Szene stellt Pferd, Sattel und Zaum und die nicht
      gezeichnete Decke nach einer Wiederherstellung selbst wieder her; der Bestand wird dafür
      nicht neu gesetzt (STA-013a). Das Modul setzt den Sattel nach der Meldung
      „Wiederherstellung" trotzdem noch einmal (`setTack`). So steht das Pferd auch dann
      gesattelt und ohne sichtbare Decke, wenn das Satteln beim Verlust noch lief.
    - Effekte der Navigation ausführen: `select` über `selectHorse` aus
      `src/application/stable-service.js`. `leave` (`free`, `course`): erst den Sattel
      zurücksetzen (siehe oben), dann `rideOrigin.leftStable()`, dann der Weg zum Verlassen des
      Stalls aus STA-016a (Schleier, `engine.useScene('arena')`, Ziel öffnen). Dieses Ticket
      ergänzt nur die Ziele freier Modus und Parcours-Auswahl; es baut keinen zweiten Weg.
    - `src/application/ride-origin.js` (Logik aus STA-003) verdrahten: Dienst `rideOrigin` in
      `src/main.js`, Bildschirmwechsel an `onScreen`; „Zurück" der Parcours-Auswahl über
      `courseSelectBack()`. `main.js` wird nie parallel geändert: In Welle 3 ändern nur STA-016a und
      danach dieses Ticket die Datei.
    - `src/adapters/ui/screens/courses/screens.js`: „Zurück" der Parcours-Auswahl, Pferdename zur
      Bestleistung (Daten aus `course-catalog.js`), „Zum Stall" in der Ergebnisanzeige
      (`results.toStable`), Pferdename aus `result-summary.js` (Angaben aus STA-008; bisher las
      die Ergebnisanzeige das gewählte Pferd).
    - `src/adapters/ui/screens/ride-screen.js`: „Zum Stall" im Pausemenü (`pause.toStable`).
      Reihenfolge der Besitzer siehe Kontext.
    - Einstieg in den Stall über `app.go('stable', { entry })` mit `toStable` bzw. `courseBack`.
      Parcours-Auswahl, Ergebnisanzeige und Reit-Bildschirm fordern dabei keine Szene an; den
      Stall lädt der Stall-Bildschirm beim Öffnen (STA-016a).
    - Texte und Styles: `stable.ride.{title,free,course}`, `results.toStable` und
      `pause.toStable` (DE und EN) im eigenen Abschnitt von `i18n/stable.js`; Styles der Wahl im
      eigenen Abschnitt von `styles/stable.css`.
    - Eigene Smoke-Datei `tests/smoke/stable-ride.spec.js` (Wahl sofort bedienbar, Satteln und
      „Zurück" mitten im Satteln, Decke unter dem Sattel, Start in den freien Modus und in die
      Parcours-Auswahl, „Zurück" aus der Parcours-Auswahl, „Zum Stall" aus Ergebnisanzeige und
      Pausemenü, danach jeweils Pferd ohne Sattel und eine noch aufgelegte Decke sichtbar, Verlust
      der 3D-Darstellung in der Wahl, Atmosphäre in der Wahl, 568 × 320 Pixel).
      Zustand über `__zhfTest.stable()` (STA-016a): Ansicht (`view`), je Pferd `saddled` und
      `blanketVisible`, Lage und Größe der Buttons der Wahl (`buttons`). Der Test wartet auf
      `settled` statt auf feste Zeiten; die Tipps „mitten im Satteln" setzt er, solange `settled`
      noch falsch ist. Im bestehenden `tests/smoke/courses.spec.js` (nach STA-008) wird nur
      angepasst, was durch die neuen Buttons und den Pferdenamen bricht.
  - SRT-Konzept anpassen: Regel 35 („Zum Stall" in der Ergebnisanzeige), Regel 38 („Zum Stall" im
    Pausemenü), Regel 40 („Zum Stall" zählt vor dem Ziel als Abbruch), Regel 54 (Ausnahme:
    „Parcours" und „Freier Modus" reiten mit dem gewählten Pferd), Regel 55 (Parcours-Auswahl zeigt
    zur Bestleistung den Pferdenamen). Dieses Ticket ändert in jeder Regel nur die Sätze zu seinem
    Verhalten und lässt die übrigen Sätze stehen. Regel 54 hat STA-016a schon ergänzt („Stall"
    ersetzt „Mein Pferd"); diese Fassung bleibt stehen. In Regel 35 ergänzt später STA-022b den Satz
    zur Ankündigung neuer Pferde.
- Out:
  - Navigations-Logik (Ansichten, Rückwege, Wahl sofort bedienbar, Merker „über die Wahl
    verlassen"): STA-003. Dieses Ticket bindet sie an.
  - Anlegen und Registrieren von `ride-choice.js` mit fester Schnittstelle, Rahmen des
    Stall-Bildschirms, Anlegen der Abschnitte in `i18n/stable.js` und `styles/stable.css`,
    `tests/smoke/stable.spec.js`, Testhaken mit seinen Feldern (`settled`, `saddled`,
    `blanketVisible`, sichtbare Buttons auch der Wahl): STA-016a.
  - Gewähltes Pferd speichern (Regel 32): STA-007.
  - Reiteinheit, Bedürfnisse durch Reiten, Decke ab zu Beginn der Reiteinheit, Pferd zur
    Bestleistung und Name des gerittenen Pferdes als Daten (Regeln 14, 22, 31): STA-008.
  - Aussehen und Größe des gewählten Pferdes auf dem Reitplatz, Abstände und Kamera des Ponys
    (Regeln 12, 13, 30): STA-015. Körperbau des Ponys: STA-009.
  - Aussehen von Sattel und Zaum am Stall-Pferd; dass die Decke nicht gezeichnet wird, solange das
    Pferd gesattelt ist (Regel 28): STA-010.
  - Ablauf „Satteln" in der Szene (Dauer, sofortiges Zurücknehmen), Kamera und ausgeblendete
    Vorderwand in der Wahl (Regeln 6, 28): STA-013a.
  - Decke auflegen und abnehmen (Regel 22): STA-020.
  - Begrüßung im Hauptmenü mit dem Namen des gewählten Pferdes (Regel 30): STA-016a.
  - Reitplatz beim Verlassen des Stalls wieder laden (Schleier, Reitplatz laden, Ziel öffnen), der
    Lade-Schleier beim Öffnen des Stalls und dass der Schleier sofort deckt und erst ausblendet,
    wenn das Ziel steht (Regel 9): STA-016a (Stall-Bildschirm). Kein anderer Bildschirm fordert
    eine Szene an; `ride-screen.js`, die Parcours-Auswahl und das Hauptmenü werden dafür nicht
    geändert. Freigabe der Szenen und Wechsel nacheinander: STA-004.
  - Hinweis-Ebene bei Verlust der 3D-Darstellung und „im selben Zustand weiter bedienbar" für
    Ansicht und Box, auch in der Wahl (Regel 10): STA-016a. Pferde, Kamera und Schnittansicht nach
    der Wiederherstellung: STA-013a. Dieses Ticket sichert dazu nur den Sattel nach der
    Wiederherstellung ab (siehe In). Prüfung am fertigen Stall: STA-024. Die Hinweis-Ebene
    (`graphics-lost-overlay.js`) nutzt nur der Stall; der Reit-Bildschirm behält seinen bisherigen
    Hinweis und wird dafür nicht geändert.
  - Schritt „Einzüge" der Einstiegs-Reihenfolge, Ankündigung neuer Pferde in der Ergebnisanzeige und
    Einblendung „neues Pferd" beim Reiten (Regeln 8, 26): STA-022a (Reihenfolge der Einzüge) und
    STA-022b (Ankündigungen). Dort wird auch geprüft, dass „Zurück" aus der Wahl bei anstehendem
    Einzug keinen Einzug auslöst.
  - Schritt „Stall-Tipps" der Einstiegs-Reihenfolge; kein ?-Button in der Wahl (Regeln 8, 37):
    STA-023.
  - Stall-Atmosphäre in Gasse und Nahansicht (Regel 35): STA-016a. Klang selbst: STA-006.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle und der Abschnitt „Oberfläche" der
Architektur. Die Wahl ist eine Ansicht des Stall-Bildschirms: Das Pferd steht weiter in seiner Box.

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| Nahansicht, Tipp auf „Reiten" | Die Wahl erscheint sofort. Zugleich wird das Pferd in seiner Box gesattelt (kurze Animation, Sattel und Zaum erscheinen). Das Kind muss das Ende der Animation nicht abwarten | Optik aus STA-010, Ablauf aus STA-013a |
| Wahl nach „Reiten" | Pferd gesattelt in seiner Box, ganz zu sehen wie in der Nahansicht (Vorderwand der Box ausgeblendet); zwei Buttons „Freier Modus" und „Parcours"; dazu „Zurück". Die sieben Buttons und die Pfeile sind nicht zu sehen; einen ?-Button gibt es hier nicht (STA-023) | „Freier Modus" und „Parcours" grün (Buttons für das Weitermachen), mit Symbol und Beschriftung, mindestens 64 × 64 Pixel mit sichtbarem Abstand (sie sind die Buttons der Wahl, Regel 36). „Zurück" hell mit Rahmen, mindestens 44 × 44 Pixel. Keine Musik, Stall-Atmosphäre |
| Wahl, Pferd trägt eine Decke | Vom Beginn des Sattelns an ist die Decke nicht zu sehen; das Pferd zeigt Sattel und Zaum | Die Decke bleibt aufgelegt (Regel 22); sie wird nur nicht gezeichnet (STA-010) |
| „Zurück" aus der Wahl, auch während des Sattelns | Nahansicht mit den sieben Buttons; Pferd sofort ohne Sattel und Zaum; eine aufgelegte Decke ist wieder zu sehen | Ein noch laufendes Satteln endet sofort |
| Wahl, 3D-Darstellung geht verloren und kommt zurück | Hinweis-Ebene über der Wahl (STA-016a). Danach die Wahl wie zuvor: Pferd gesattelt, keine Decke zu sehen, beide Buttons und „Zurück" bedienbar | Regel 10 |
| „Freier Modus" bzw. „Parcours" getippt | Der Schleier deckt das Bild sofort (kein Einblenden) und blendet erst aus, wenn der Reitplatz geladen ist und das Ziel steht; danach der freie Modus bzw. die Parcours-Auswahl. Wie das Pferd abgesattelt wird, ist dabei nie zu sehen | Schleier und Laden aus STA-016a |
| Parcours-Auswahl | die bekannte Anzeige; bei jedem Parcours mit Bestleistung steht zusätzlich der Name des Pferdes | „Zurück" unverändert hell mit Rahmen. Menü-Melodie |
| Ergebnisanzeige | wie bisher; der Pferdename an der bisherigen Stelle; zusätzlich Button „Zum Stall" | „Zum Stall" hell mit Rahmen wie „Zur Auswahl", mindestens 44 × 44 Pixel |
| Pausemenü (Parcours und freier Modus) | wie bisher; zusätzlich Button „Zum Stall" | „Zum Stall" hell mit Rahmen wie „Zur Auswahl" bzw. „Zum Menü", mindestens 44 × 44 Pixel |
| Nahansicht nach „Zum Stall" bzw. nach „Zurück" aus der Parcours-Auswahl | Nahansicht wie sonst: sieben Buttons, Hand gewählt, keine Auswahl offen, Pferd ohne Sattel; eine noch aufgelegte Decke ist zu sehen | Der Sattel wird beim Verlassen des Stalls über die Wahl zurückgesetzt |
| 568 × 320 Pixel im Querformat | Wahl, Ergebnisanzeige und Pausemenü zeigen alle Buttons ohne Scrollen | Passen die Buttons nicht in eine Reihe, stehen sie in zwei Reihen bzw. Spalten |

## Akzeptanzkriterien
Nachweis: je Kriterium in der Klammer. In stable-ride.spec.js gilt der Zustand über den Testhaken;
Bildschirmfotos kommen nur zusätzlich dazu.

### „Reiten" in der Nahansicht
- [x] Ein Tipp auf „Reiten" in der Nahansicht macht dieses Pferd zum gewählten Pferd. Das ist sofort
  gespeichert und gilt auch nach dem Neuladen der Seite (Regeln 28, 32; Nachweis: Unit-Tests `stable-save.test.js` „selected box, counter, met boxes and pending move-ins survive (A15)" und `stable-service.test.js` „selects an occupied box and saves it at once (A12)"; Smoke stable-ride.spec.js „chooses the horse for good, saddles it and shows the choice in the same step" für den Tipp im Browser).
- [x] Tippt das Kind danach bei einem anderen Pferd auf „Reiten", ist dieses das gewählte Pferd; es
  gibt immer genau ein gewähltes Pferd (Regel 28; Nachweis: Unit-Tests `stable-flow.test.js` „openRide selects the box and opens the choice" und `ride-choice.test.js` „chooses the horse before it starts saddling").
- [x] Das Pferd wird dabei in seiner Box sichtbar gesattelt, mit einer kurzen Animation: Sattel und
  Zaum erscheinen am Pferd. Das Satteln ist kein eigener Schritt: Das Kind muss dafür nichts tun und
  nichts bestätigen (Regel 28; Nachweis: Smoke stable-ride.spec.js, weil das 3D-Pferd gesattelt wird).
- [x] Die Wahl erscheint mit dem Tipp auf „Reiten". Sie zeigt genau zwei Möglichkeiten, „Freier
  Modus" und „Parcours", und dazu „Zurück" (Regel 28; Nachweis: Unit-Test `ride-choice.test.js` „adds exactly the two ride buttons and labels the group"; Smoke stable-ride.spec.js für die Anzeige im selben Schritt).
- [x] Die Wahl ist sofort bedienbar, auch während das Pferd noch gesattelt wird: „Freier Modus",
  „Parcours" und „Zurück" wirken beim ersten Tipp, ohne dass das Kind das Ende der Animation
  abwarten muss (Regel 28; Nachweis: Unit-Test `ride-choice.test.js` „sends the ride event at the first tap on each button"; Smoke stable-ride.spec.js für das Tippen während des echten Sattelns).
- [x] In der Wahl ist das Pferd wie in der Nahansicht ganz zu sehen, bis zu den Hufen; die
  Vorderwand der Box verdeckt weder das Pferd noch das Satteln (Regeln 6, 28; Nachweis: Smoke
  stable-ride.spec.js).
- [x] „Reiten" geht bei jedem Pferd jederzeit, auch mit offenen Bedürfnissen und schmutziger Box. Es
  gibt keine Pflicht-Pflege davor und keinen Hinweis, das Pferd erst zu versorgen (Regeln 15, 16;
  Nachweis: Unit-Tests `stable-hud.test.js` „close: a selection that reports "not available" is greyed out; pet, looks and ride never" und `stable-flow.test.js` „openRide selects the box and opens the choice"; Smoke stable-ride.spec.js für das ganze Pferd in der Wahl).
- [x] In der Wahl läuft keine Musik; die Stall-Atmosphäre ist weiter zu hören (Regeln 28, 35;
  Nachweis: Unit-Tests `audio-wiring.test.js` „a screen with an ambience wants it and no melody, even before the audio is unlocked" und `stable-places.test.js`; Smoke stable.spec.js „stable ambience instead of music; the menu tune is back after leaving").

### Decke und Sattel
- [x] Trägt das Pferd eine Decke, ist sie vom Beginn des Sattelns an nicht zu sehen, solange das
  Pferd gesattelt ist: In der Wahl steht es mit Sattel und Zaum und ohne sichtbare Decke (Regel 28;
  Nachweis: Smoke stable-ride.spec.js).
- [x] Nach „Zurück" aus der Wahl ist die Decke wieder zu sehen. „Reiten" und „Zurück" nehmen die
  Decke nicht ab (Regeln 22, 28; Nachweis: Unit-Tests `care-display.test.js` und `sequences.test.js` „cancel after the end takes the gear off as well"; Smoke stable-ride.spec.js für das 3D-Pferd).
- [x] Die Decke bleibt bis zum Beginn der Reiteinheit aufgelegt: Geht das Kind über „Parcours" in
  die Parcours-Auswahl und mit „Zurück" wieder in den Stall, ohne einen Parcours gewählt zu haben,
  trägt das Pferd seine Decke noch (Regeln 22, 28; Nachweis: Unit-Test `riding-unit.test.js` „stays on when the unit does not start (menu, course select, pre-start, results)"; Smoke stable-ride.spec.js für die sichtbare Decke).
- [x] Geht in der Wahl die 3D-Darstellung verloren und kommt zurück, steht das Pferd weiter
  gesattelt und ohne sichtbare Decke in seiner Box, und „Freier Modus", „Parcours" und „Zurück" sind
  weiter bedienbar (Regeln 10, 28; Nachweis: Smoke stable-ride.spec.js).
- [x] Hat das Kind den Stall über die Wahl verlassen, steht das Pferd beim nächsten Öffnen des
  Stalls ohne Sattel und Zaum in seiner Box, auf jedem Weg zurück (Hauptmenü, „Zum Stall", „Zurück"
  aus der Parcours-Auswahl), auch wenn es beim Verlassen noch gesattelt wurde. Trägt es noch eine
  Decke, ist sie wieder zu sehen (Regeln 22, 28; Nachweis: Unit-Tests `ride-choice.test.js` „resets the saddle, remembers the origin, then leaves (course)" und `riding-unit.test.js`; Smoke stable-ride.spec.js für das 3D-Pferd auf jedem Weg zurück).

### „Zurück" aus der Wahl
- [x] „Zurück" (am PC auch Esc) aus der Wahl führt in die Nahansicht dieses Pferdes. Das Pferd steht
  dort wieder ohne Sattel und bleibt das gewählte Pferd (Regeln 7, 28; Nachweis: Unit-Test `stable-flow.test.js` „back returns to the close view without effects"; Smoke stable-ride.spec.js (Esc) und Unit-Test `stable-screen.test.js` („the ride choice opens with only Back; Back and Escape return to the same horse“)).
- [x] Tippt das Kind „Zurück", während das Pferd noch gesattelt wird, endet das Satteln sofort: Die
  Nahansicht zeigt das Pferd ganz ohne Sattel und Zaum, nicht halb gesattelt (Regel 28; Nachweis:
  Smoke stable-ride.spec.js).
- [x] „Zurück" aus der Wahl ist kein Öffnen des Stalls: Es führt direkt in die Nahansicht; die
  Schritte der Einstiegs-Reihenfolge (Stall-Tipps, Einzüge) erscheinen dabei nicht (Regel 8;
  Nachweis: Unit-Tests `stable-flow.test.js` „back returns to the close view without effects" und „back with helpSeen false and pending move-ins triggers nothing"; Smoke stable-ride.spec.js (Esc, ohne Einstiegs-Schritte und Schleier)).

### Vom Stall auf den Reitplatz
- [x] „Freier Modus" in der Wahl startet den freien Modus mit diesem Pferd: Auf dem Reitplatz steht
  es mit seiner Größe, seiner Fellfarbe und seinem Abzeichen (Regeln 28, 30; Nachweis: Unit-Test `ride-choice.test.js` „resets the saddle, remembers the origin, then leaves (free)"; Smoke stable-ride.spec.js für das 3D-Pferd auf dem Reitplatz).
- [x] „Parcours" in der Wahl öffnet die bekannte Parcours-Auswahl. Dort läuft die Menü-Melodie; die
  Stall-Atmosphäre ist dort nicht zu hören (Regeln 28, 35; Nachweis: Unit-Tests `courses/screens.test.js` „wants the menu melody and no ambience" und `audio-wiring.test.js` „a later screen with music replaces the ambience by the melody"; Smoke stable-ride.spec.js für den Weg und `courses/screens-rules.test.js` („wants the menu music and no stable ambience“)).
- [x] Ein Parcours, der nach der Wahl in der Parcours-Auswahl gestartet wird, wird mit diesem Pferd
  geritten, im Vorstart und im Ritt (Regeln 28, 30; Nachweis: Unit-Tests `ride-session.test.js` (horseSize aus dem Speicher); Smoke stable-ride.spec.js für das 3D-Pferd im Vorstart und im Ritt).
- [x] Tippt das Kind in der Wahl auf „Freier Modus" oder „Parcours", deckt der Schleier das Bild
  sofort, ohne Einblenden. Wie das Pferd abgesattelt wird, ist dabei nie zu sehen (Regeln 9, 28;
  Nachweis: Smoke stable-ride.spec.js).
- [x] Auf dem Reitplatz sieht das Pferd immer gepflegt aus, auch wenn im Stall Bedürfnisse offen
  sind: kein Schmutz, kein Schweiß, keine Decke (Regeln 15, 22; Nachweis: Unit-Tests `riding-unit.test.js` „starts when the riding screen is entered, with the selected horse and no time" und „the blanket (R22)", `care-display.test.js` „does nothing without care"; Smoke stable-ride.spec.js für die Verdrahtung in `main.js` und das Bild).
- [x] Bei jedem Wechsel zwischen Stall und Reitplatz auf den neuen Wegen (aus der Wahl in den freien
  Modus und in die Parcours-Auswahl, mit „Zum Stall", mit „Zurück" aus der Parcours-Auswahl)
  erscheint die neue Szene vollständig. Ein halb aufgebauter Stall oder Reitplatz und Reste der
  anderen Szene sind nie zu sehen (Regel 9; Nachweis: Smoke stable-ride.spec.js).

### „Zurück" aus der Parcours-Auswahl
- [x] Hat das Kind den Stall über die Wahl verlassen, öffnet „Zurück" aus der Parcours-Auswahl den
  Stall mit dem Ziel Nahansicht dieses Pferdes. Stehen weder Stall-Tipps noch Einzüge an, erscheint
  die Nahansicht direkt (Regeln 8, 28; Nachweis: Unit-Tests `ride-origin.test.js` „after leftStable the course selection leads back to the stable" und `courses/screens.test.js` „"Back" leads where the ride origin says, to the menu without one"; Smoke stable-ride.spec.js „"Courses" opens the course selection; "Back" leads to the stable again").
- [x] Das Pferd steht in dieser Nahansicht wieder ohne Sattel und ist weiter das gewählte Pferd;
  trägt es eine Decke, ist sie wieder zu sehen (Regeln 22, 28; Nachweis: Smoke stable-ride.spec.js „"Courses" opens the course selection; "Back" leads to the stable again" (3D-Pferd und Decke)).
- [x] Das gilt auch, wenn die Parcours-Auswahl erst nach einem Ritt über „Zur Auswahl" erreicht
  wurde, aus der Ergebnisanzeige oder aus dem Pausemenü (Regel 28; Nachweis: Unit-Tests `ride-origin.test.js` „screens of the ride path keep the marker, also null in between" und `courses/screens.test.js` („To courses" führt zur Parcours-Auswahl)).
- [x] Das gilt, bis das Kind das nächste Mal im Hauptmenü oder im Stall war. Danach führt „Zurück"
  aus der Parcours-Auswahl wieder ins Hauptmenü, bis das Kind den Stall erneut über die Wahl
  verlässt (Regel 28; Nachweis: Unit-Test `ride-origin.test.js` „reporting the menu or the stable clears the marker" und Smoke stable-ride.spec.js `"Courses" opens the course selection; "Back" leads to the stable again` (Verdrahtung in `main.js`: Besuch des Hauptmenüs, dann „Parcours" und „Zurück" führt ins Hauptmenü)).
- [x] Wurde die Parcours-Auswahl über „Parcours" im Hauptmenü geöffnet, führt „Zurück" wie bisher
  ins Hauptmenü (Regel 28; Nachweis: Unit-Tests `ride-origin.test.js` „without leftStable the course selection leads back to the menu" und `courses/screens.test.js`; Smoke courses.spec.js › „course selection, pre-start, Go, HUD chips, pause, back to the menu").
- [x] „Zum Menü" führt immer ins Hauptmenü, auch wenn der Stall über die Wahl verlassen wurde (Regel
  28; Nachweis: Unit-Tests `free-mode.test.js` (quitScreen menu, quitLabelKey `pause.toMenu`), `ride-choice.test.js` „resets the saddle, remembers the origin, then leaves (free)" und `i18n/stable.test.js` „ride choice, results and pause texts (STA-021)"; Smoke ride.spec.js „pause menu: settings keep the pause, "to menu" leaves").

### „Zum Stall"
- [x] Die Ergebnisanzeige bietet zusätzlich zu „Nochmal", „Nächster Parcours" (falls freigeschaltet)
  und „Zur Auswahl" den Button „Zum Stall" (Regel 29; Nachweis: Unit-Test `courses/screens.test.js` „shows the horse of the ride and the four actions in order"; Smoke stable-ride.spec.js für Farbe, Größe und den Weg in den echten Stall).
- [x] Das Pausemenü bietet zusätzlich zu den bisherigen Optionen den Button „Zum Stall": im
  Vorstart, im Parcours-Ritt und im freien Modus (Regel 29; Nachweis: Smoke stable-ride.spec.js „the pause menu of free riding leads to the close view of the ridden horse" (der Bildschirm `ride-screen.js` hat keinen Unit-Test-Rahmen) und „a course started after the choice is ridden with this horse"; Texte: Unit-Test `i18n/stable.test.js`).
- [x] „Zum Stall" gibt es unabhängig davon, wie das Reiten begonnen hat: über die Wahl im Stall oder
  über „Parcours" bzw. „Freier Modus" im Hauptmenü (Regel 29; Nachweis: Smoke stable-ride.spec.js „free"/„course: the main menu rides the chosen black horse" und die Wahl).
- [x] „Zum Stall" öffnet den Stall mit dem Ziel Nahansicht des gerittenen Pferdes. Stehen weder
  Stall-Tipps noch Einzüge an, erscheint die Nahansicht direkt (Regeln 8, 29; Nachweis: Unit-Test `stable-flow.test.js` „toStable and courseBack lead to the close view of the selected horse"; Smoke stable-ride.spec.js).
- [x] Im Pausemenü zählt „Zum Stall" vor dem Ziel als Abbruch ohne Wertung, wie „Zur Auswahl": keine
  Sterne, keine Bestleistung, keine Freischaltung, kein Zählen als gerittener Parcours, keine
  Auszeichnungen „bei Rittende". Schon gezählte Sprünge bleiben gezählt (Regel 29, SRT-Regel 40;
  Nachweis: Unit-Tests `ride-session.test.js` „counts a jump at once, saves it and announces the first-jump badge" und „course ride with the real course mode" („does not finish or save anything on the way"), `progress-service.test.js`; `ride-session.test.js` („abort without credit (rules 40, 49)“: „gives no credit for a ride that was left after the start and a jump“) und `course-hud.test.js` („riding: the time chip shows mm:ss,hh and the faults chip is shown“); Smoke stable-ride.spec.js für den Weg „Zum Stall" im Parcours-Ritt).
- [x] „Nochmal", „Nächster Parcours", „Zur Auswahl", „Weiter", „Neu starten", Einstellungen und
  Bedienungs-Tipps verhalten sich in Ergebnisanzeige und Pausemenü wie bisher (SRT-Regeln 35, 38,
  39; Nachweis: Unit-Tests `courses/screens-flow.test.js` › „shows name, time, penalty points as count x points and the buttons (English)", `ride-screen.test.js` › „restart puts the horse back at the start pose and continues", „"To menu" leaves for the menu; settings and help are pushed over the pause").

### Reiten über das Hauptmenü
- [x] „Parcours" und „Freier Modus" im Hauptmenü reiten mit dem gewählten Pferd, also mit dem Pferd,
  bei dem zuletzt im Stall „Reiten" getippt wurde: Auf dem Reitplatz steht es mit seiner Größe,
  seiner Fellfarbe und seinem Abzeichen (Regel 30; Nachweis: Smoke stable-ride.spec.js (Pixel und 3D-Größe) und Unit-Tests `riding-unit.test.js`).
- [x] Über das Hauptmenü gibt es keine Sattel-Animation und keinen Umweg über den Stall (Regel 30;
  Nachweis: Smoke stable-ride.spec.js).

### Pferdename
- [x] Die Ergebnisanzeige zeigt an der bisherigen Stelle den Namen des Pferdes, mit dem der Ritt
  geritten wurde (das gewählte Pferd) (Regel 30, SRT-Regel 35; Nachweis: Unit-Test `courses/screens-flow.test.js` › „names the horse that rode, not the selected one", „without a horse box it names the selected horse").
- [x] Die Parcours-Auswahl zeigt zu jeder Bestleistung den Namen des Pferdes, mit dem sie geritten
  wurde (Regel 31; Nachweis: Unit-Test `courses/screens-flow.test.js` › „names the horse of the best result; none without a result").
- [x] Es ist immer der aktuelle Name: Wird das Pferd im Stall umbenannt, zeigt die Parcours-Auswahl
  danach bei seinen Bestleistungen den neuen Namen. Ein Vorgabe-Name erscheint in der eingestellten
  Sprache (Regeln 27, 31; Nachweis: Unit-Tests `courses/screens.test.js` „names the horse of the best result: an own name stays, in both languages" und „a horse without an own name shows its default name, which follows the language", `course-catalog.test.js` „shows the current name when the horse was renamed afterwards").
- [x] Bei einer Bestleistung aus der Zeit vor dem Stall steht der Name des Startpferdes (Regel 31;
  Nachweis: Unit-Test `courses/screens-flow.test.js` › „a best result without a horse box names the start horse").
- [x] Ein Parcours ohne Bestleistung zeigt keinen Pferdenamen (Regel 31, SRT-Regel 55; Nachweis:
  Unit-Test `courses/screens-flow.test.js` › „names the horse of the best result; none without a result").

### Farben, Größen, Texte
- [x] In der Wahl sind „Freier Modus" und „Parcours" grün, „Zurück" ist hell mit Rahmen. „Freier
  Modus" und „Parcours" tragen je ein Symbol und eine Beschriftung; kein Button ist nur an der Farbe
  erkennbar (SRT-Regel 57; Nachweis: Smoke stable-ride.spec.js „the choice buttons are green and big enough; "Back" is light with a frame" (berechnete Farben); Unit-Tests `ride-choice.test.js` „adds exactly the two ride buttons and labels the group" (Symbol, Beschriftung) und `stable-hud.test.js` „adds a button with icon and label that calls onTap").
- [x] „Freier Modus" und „Parcours" sind in der Wahl mindestens 64 × 64 Pixel groß und haben
  sichtbaren Abstand zueinander; „Zurück" ist mindestens 44 × 44 Pixel groß (Regel 36; Nachweis:
  Smoke stable-ride.spec.js über die Buttons im Testhaken).
- [x] „Zum Stall" ist in Ergebnisanzeige und Pausemenü hell mit Rahmen wie „Zur Auswahl",
  beschriftet und mindestens 44 × 44 Pixel groß (SRT-Regeln 10, 57; Nachweis: Smoke stable-ride.spec.js (berechnete Farben und Größe); Unit-Test `courses/screens.test.js` „"To stable" looks like "To courses" and has its text in both languages").
- [x] Bis hinunter zu 568 × 320 Pixeln im Querformat ist in der Wahl kein Button verdeckt, und
  keiner braucht Scrollen (Regel 36; Nachweis: Smoke stable-ride.spec.js bei 568 × 320).
- [x] Auch mit dem zusätzlichen Button „Zum Stall" ist bei 568 × 320 Pixeln im Querformat in
  Ergebnisanzeige und Pausemenü kein Button verdeckt, und keiner braucht Scrollen (Regel 36;
  Nachweis: Smoke stable-ride.spec.js bei 568 × 320).
- [x] „Freier Modus", „Parcours" und „Zum Stall" erscheinen in der eingestellten Sprache, auf
  Deutsch und auf Englisch (Regeln 28, 29, SRT-Regel 6; Nachweis: Unit-Tests `i18n/stable.test.js` „ride choice, results and pause texts (STA-021)" und `courses/screens.test.js`; Smoke stable-ride.spec.js „the pause menu of free riding leads to the close view of the ridden horse" für den Schlüssel im Pausemenü).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 6, 7, 8, 9, 10, 15, 16, 22, 27, 28, 29, 30, 31, 32,
  35, 36; Begriffe „Gewähltes Pferd", „Reiteinheit"; Nicht-Ziel „Keine Pflicht-Pflege vor dem
  Reiten; Satteln geschieht automatisch"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 10, 35, 38, 39, 40, 51, 54, 55, 57. Dieses Ticket passt dort an: Regeln 35, 38, 40, 54,
  55 (siehe Scope).
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" (Ablauf beim Öffnen und Verlassen mit Schleier, feste Dateien, „Feste
  Schnittstellen" mit den Symbolen der Wahl und der Zusatz-Regel, HUD je Ansicht, Testhaken mit
  seinen Feldern), „Anwendungs-Dienste" („stable-flow.js (rein)" mit den Zeilen `close` und
  `rideChoice` der Übergangstabelle, den „Ergänzenden Festlegungen" zu `openRide` und „Einstieg
  (R8)"; „ride-origin.js"; „stable-service.js"), „3D" (Engine: Szenen-Slots; Stall-Szene:
  Schnittansicht, `play('saddleUp')`, `setTack`, „Sattel und Decke"), „i18n", „Tests" (Smoke),
  „Umsetzungswellen und Datei-Ownership" (`ride-screen.js`, `main.js`, SRT-Konzept)
- Vorgänger: STA-016a (Stall-Bildschirm mit „Reiten", leerer Wahl in `ride-choice.js`, dem Weg zum
  Verlassen des Stalls und dem Testhaken), STA-008 (Reiteinheit, Pferd zur Bestleistung, Name des
  gerittenen Pferdes in den Angaben zum Ritt), STA-015 (gewähltes Pferd mit Aussehen und Größe auf
  dem Reitplatz), STA-010 (Sattel und Zaum am Stall-Pferd, Decke unter dem Sattel nicht zu sehen),
  STA-013a (Ablauf „Satteln", Kamera der Wahl; über STA-013a steht auch STA-025b mit Ausstattung,
  Licht und Budgets)
- Nachfolger: STA-022a und STA-022b (neue Pferde), STA-023 (Stall-Tipps)
- Gleiche Welle (Release 2): STA-017 (parallel), STA-022a (danach, nach STA-017; keine gemeinsamen Dateien)
- Verwandt: STA-003 (Navigation), STA-004 (Szenenwechsel), STA-007 (Spielstand), STA-020 (Decke
  auflegen), STA-024 (Gesamt-Prüfung)
- Bisherige Anzeigen: [SRT-004](../../springreiten-trainer/tasks/SRT-004-web-parcours.md)
  (Parcours-Auswahl, Ergebnisanzeige, Pausemenü); Button-Farben:
  [SRT-010](../../springreiten-trainer/tasks/SRT-010-web-button-farben.md)

## Offene Punkte

Nachweise je Kriterium: Mini-Spec `docs/specs/pferdestall/STA-021-reiten-gewaehltes-pferd.md`, Anhang
(Tabelle Kriterium → Testtitel in `tests/smoke/stable-ride.spec.js`, `courses.spec.js`, `ride.spec.js`,
`ride-choice.test.js`). Stand 2026-12-07: drei Review-Runden (Code, Standards, Optik), nach Runde 3
keine blocker/major. Die Punkte unten stammen aus den Runden 1 und 2; die nicht blockierenden Punkte
der Runde 3 lagen bei der Abnahme nicht vor und trägt der Koordinator nach. Medium und kleiner, für
Zoes Tablet:

- Symbole der Wahl (Fahne auf dem Grün, Sonne) sind klein bzw. blass; in der Wahl vergrößert (Werte im Anhang
  der Mini-Spec), hellere Symbolfarbe nur auf Zoes Tablet beurteilen. Auf dem Tablet (1024 × 768) sind die
  zwei Wahl-Buttons und ihre Beschriftung am kleinsten (Mindestgröße nach Regel 36 eingehalten, Werte im
  Anhang); ob das genügt, beurteilt Zoe am Tablet. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Auf Handys im Querformat deckt „Parcours" nach dem ersten Tippen die Stelle, an der „Reiten" war; wer
  doppelt tippt, landet direkt in der Parcours-Auswahl. Prüfen auf Zoes Gerät; mögliche Lösung: Wahl so
  anordnen, dass kein Wahl-Button die alte „Reiten"-Stelle überdeckt (Bedienung sofort muss bleiben).~~ erledigt 2026-12-09 (Nachweis: Unit-Test `stable-layout.test.js` „the place of the ride choice keeps away from the old "Ride" button“ (alle Testgrößen))
- „Zurück" der Wahl: der deutsche Text „Zurück" ist im Button knapp (Messwerte im Anhang der Mini-Spec);
  Button und Text gehören zu STA-016a (`stable-hud.js`, nicht in diesem Ticket änderbar).
  Teilweise erledigt 2026-12-09: Der Button ist breiter als die Mindestgröße (`stable-layout.js`
  `BACK_WIDTH`, Rand in `stable.css`; Test `stable-layout.test.js` prüft die Breite von mindestens
  44 px und keine Überdeckung). Dass der Text „Zurück“ in der echten Schrift hineinpasst, belegt
  kein Test (jsdom hat keine Schriftmaße); das prüft Zoe am Tablet. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Ergebnisanzeige bei 1024 × 768: „Zum Stall" steht allein in einer zweiten Reihe unter den drei übrigen
  Buttons (lesbar), sieht wie ein Rest aus.~~ erledigt 2026-12-09 (Nachweis: `courses.css` vier Buttons zwei mal zwei ab 700 px Breite; Optik am Tablet nimmt Zoe ab)
- ~~Beschriftung „Wie möchtest du reiten?" (`stable.ride.title`) ist nur Bedienhilfe (`aria-label`); bei
  Sprachwechsel mitten in der Wahl bleibt sie in der alten Sprache (im Stall nicht erreichbar).~~ überholt 2026-12-09 (im Stall nicht erreichbar, die Sprache wechselt nur in den Einstellungen)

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: je Kriterium in der Klammer; Smoke
  stable-ride.spec.js, courses.spec.js, ride.spec.js, Unit-Tests ride-choice.test.js,
  ride-origin.test.js, care-display.test.js; Gate full grün am 2026-12-07)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: Gate full grün – lint, format, test,
  build, smoke; 3 Review-Runden mit frischen Opus-Reviewern (Code, Standards, Optik), danach 0
  blocker/major)
- [x] Konzept/Doku nachgezogen (Nachweis: SRT-Konzept Regeln 35, 38, 40, 54, 55; Architektur
  `docs/specs/pferdestall/architecture.md` Festlegungen STA-021; Mini-Spec
  `docs/specs/pferdestall/STA-021-reiten-gewaehltes-pferd.md`)
- [ ] PR/MR gemerged

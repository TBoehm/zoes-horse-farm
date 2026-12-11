---
id: STA-030
title: Fertigmachen und zum Reitplatz führen – Halfter und Sattel anlegen, Pferd zum Tor führen
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-028, STA-029]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (Tablet zuerst, PC, Handy); der native Port (Branch `kmp-cmp`)
übernimmt die Regeln später.

Auslöser: Wunsch von Zoe (2026-12-10): „aus dem Stall heraus, wenn es zum Reiten geht, … das
Halfter anlegen … und auch den Sattel aufsatteln und dann das Pferd quasi vom Stall zum Reitplatz
führen." Im echten Stall bekommt das Pferd zum Anbinden das Halfter, gesattelt wird vor dem
Trensen, getrenst oft erst kurz vor dem Aufsteigen (Konzept, Abschnitt „Recherche"). Regeln 28 und
39 sind am 2026-12-10 geändert bzw. neu.

Ist (nach STA-028): „Reiten" in der Nahansicht sattelt das Pferd in der Box automatisch und zeigt
die Wahl „Freier Modus"/„Parcours"; die Wahl verlässt den Stall sofort. Reiterin, Halfter, Strick,
Sattel ohne Trense, Hof mit Weg zum Tor und Kamera draußen gibt es (STA-028).

Technischer Plan: Mini-Spec
[STA-028 bis STA-030](../../../specs/pferdestall/STA-028-fuehren-und-fertigmachen.md), Abschnitte
„Ablauf im Automaten", „Wege" (`rideLeadPlan`), „Abläufe", „Oberfläche", „Testplan",
„Umsetzungsreihenfolge".

## Ziel
Wer im Stall „Reiten" wählt, legt nach der Wahl des Modus Halfter und Sattel selbst an; danach
führt die Reiterin das gesattelte Pferd aus dem Stall über den Führweg zum Tor des Reitplatzes, wo
das Reiten beginnt. Über das Hauptmenü geht es weiter ohne diese Schritte.

## Scope
- In: Wahl ohne automatisches Satteln; Ansicht Fertigmachen (Halfter, Sattel; Ziehen und Antippen;
  Vorschlag der Reihenfolge; Reaktion); Führen zum Reitplatz (Weg, Dauer, Überspringen mit Tipp,
  „Weiter" oder Enter, Blende am Tor, dann freier Modus bzw. Parcours-Auswahl); Rückwege mit
  „Zurück"/Esc; Verhalten bei Schließen der App und Verlust der 3D-Darstellung; Größen bis
  568 × 320; Zeile in den Stall-Tipps; Texte DE/EN; Schritt der Prüf-Seite „am Tor".
- Out: Reiterin, Halfter, Strick, Gelände, Kamera draußen (STA-028); Trockenführen (STA-029);
  Zurückführen nach dem Ritt (Nicht-Ziel); Änderungen auf dem Reitplatz (die Trense kommt dort wie
  bisher mit dem gesattelten Pferd); neue Geräusche (Konzept: keine).

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle, das Konzept (Regeln 28, 36, 39) und
die Mini-Spec. Symbole sind Inline-Grafiken mit kurzer Beschriftung.

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| Wahl nach „Reiten" | wie bisher „Freier Modus" und „Parcours" mit „Zurück"; das Pferd steht ohne Sattel | unverändert (STA-021) |
| Fertigmachen, nichts angelegt | zwei Buttons Halfter und Sattel, Halfter hervorgehoben; „Zurück", Name und Bedürfnis-Symbole wie bei einer Auswahl; keine sieben Buttons, keine Pfeile, kein ?-Button; ganzes Pferd frei | Buttons mindestens 64 × 64 Pixel; Hervorhebung nicht nur über Farbe |
| Teil gewählt | Button als gewählt markiert, das Teil folgt dem Zeiger | wie beim Füttern |
| Teil angelegt | Halfter bzw. Sattel (mit Satteldecke) erscheint kurz animiert am Pferd, Pferd schnaubt, Ohren nach vorn; Button mit Haken, ohne Wirkung; der andere Button hervorgehoben | keine Trense |
| Beides angelegt | nach etwa 1 Sekunde beginnt das Führen | |
| Führen zum Reitplatz | Reiterin führt das gesattelte Pferd aus der Box, durch die Gasse (Blende ab Box 3), hinaus und auf dem Weg zum Tor; „Zurück", „Weiter", Name und Bedürfnis-Symbole wie bei jedem Ablauf | „Weiter" mindestens 64 × 64 Pixel |
| Am Tor oder nach „Weiter" | kurze Blende, dann freier Modus bzw. Parcours-Auswahl mit Menü-Melodie | |
| 568 × 320 Pixel im Querformat | alle Buttons ohne Scrollen sichtbar; das ganze Pferd frei | zwei Reihen bzw. Spalten, falls nötig |

## Akzeptanzkriterien
- [x] „Reiten" in der Nahansicht macht das Pferd zum gewählten Pferd und zeigt die Wahl „Freier
      Modus"/„Parcours" im Stall; das Pferd steht dabei ohne Sattel (Regel 28; Nachweis:
      Automaten-Tests, Tests der Wahl, Smoke stable-tack-up).
      Beleg: `stable-flow.test.js` („ride choice“: „ride goes to getting ready with the mode, nothing put on, the hand held, and does not leave“), `ride-choice.test.js` („chooses the horse and does nothing else (it stays without saddle, rule 28)“), `stable-screen.test.js` („getting ready and the gate of the arena“), Smoke `stable-ride.spec.js` („chooses the horse for good, saddles nothing and leads on to getting ready“).
- [x] Nach der Wahl zeigt die Nahansicht die Buttons Halfter und Sattel mit „Zurück", Name und
      Bedürfnis-Symbolen; beim Führen sind „Zurück", „Weiter", Name und Bedürfnis-Symbole zu
      sehen; Halfter und Sattel ersetzen die sieben Buttons, die Pfeile und den ?-Button, und die
      Hand ist gewählt (Regeln 6, 20 und 39; Nachweis: Automaten- und HUD-Tests, Smoke stable-tack-up).
      Beleg: `stable-hud.test.js` („tackUp (STA-030): only back, name and needs, the strip, no "?"“), `stable-layout.test.js` („tackUp and leadOut keep a 64 px strip“), `stable-flow.test.js` („starts with nothing put on and the hand held“), `tack-up.test.js` („shows the two pieces as buttons of the tack variant and labels the group“, „leadOut view: shows one button, Next“).
- [x] Mit der gewählten Hand bewirken Antippen und Streichen am Pferd beim Fertigmachen nichts
      (keine Streichel-Reaktion), und am PC wechseln die Pfeiltasten das Pferd nicht (Regeln 4, 20
      und 39; Nachweis: Automaten-Tests, Tests der Datei Fertigmachen).
      Beleg: `stable-flow.test.js` („arrows, care, help, move-in and the editor do nothing“), `tack-up.test.js` („tackAction: does nothing for the hand, a stroke, other targets …“, „the hand does nothing and a piece that is on is inert“), `stable-pointer.test.js` („tackUp asks for the horse only“).
- [x] Halfter und Sattel lassen sich je durch Ziehen zum Pferd oder durch Antippen des Buttons und
      dann des Pferdes anlegen; jede Stelle des Pferdes zählt, am PC genügt die Maus (Regeln 23 und
      39; Nachweis: Tests der Datei Fertigmachen, Smoke stable-tack-up mit Touch und Maus).
      Beleg: `tack-up.test.js` („a tap or drop at the horse with a piece chosen sends place“, „a tap on a button picks the piece“), `stable-screen.test.js` („each piece goes on by a tap on its button and a tap on the horse“), Smoke `stable-tack-up.spec.js` („a finger drags the halter and then the saddle …“ mit Touch, „a tap on the piece and a tap on the horse put it on …“ mit Maus).
- [x] Ein Ziehen, das woanders endet, und ein Tipp woanders bewirken nichts; das Teil bleibt
      gewählt (Regel 39; Nachweis: Tests der Datei Fertigmachen).
      Beleg: `tack-up.test.js` („tackAction: does nothing for the hand, a stroke, other targets, no choice …“), Smoke `stable-tack-up.spec.js` („a tap on the piece and a tap on the horse put it on; beside the horse …“).
- [x] Ein angelegtes Teil erscheint mit kurzer Animation an seinem Platz, das Pferd reagiert
      freundlich, danach ist wieder die Hand gewählt; der Button ist als fertig markiert, und das
      Teil lässt sich weder antippen noch ziehen (Regeln 20 und 39; Nachweis: Automaten-Tests,
      Tests der Datei Fertigmachen, Smoke stable-tack-up).
      Beleg: `tack-up.test.js` („tack plays the halter and the saddle (without bridle) and the horse reacts“, „suggests the halter first and marks a piece that is on as done“, „a done piece gives up its drag start“), `sequences.test.js` („saddleUp without the bridle and halterOn (STA-030, rule 39)“), Smoke `stable-tack-up.spec.js` („a finger drags … data-done“).
- [ ] Der Sattel erscheint mit Satteldecke und geschlossenem Gurt, ohne Trense und ohne Zügel;
      Halfter und Sattel passen bei Pferd und Pony (Regeln 12 und 39; Nachweis: Tests des
      Sattelzeugs aus STA-028, Sicht-QA).
      Beleg: `sequences.test.js` („saddleUp without the bridle and halterOn (STA-030, rule 39)“), Tests des Sattelzeugs aus STA-028. Offen: Sicht-QA durch Zoe am Gerät (Passform von Halfter und Sattel bei Pferd und Pony).
- [x] Zuerst ist das Halfter hervorgehoben, nach dem Halfter der Sattel; die andere Reihenfolge ist
      erlaubt und führt zum selben Ergebnis (Regel 39; Nachweis: Tests der Datei Fertigmachen).
      Beleg: `tack-up.test.js` („suggestedItem: is the halter first, then the saddle, then nothing“), `stable-flow.test.js` („both pieces in either order lead to the same state“).
- [x] Fertigmachen ändert keine Bedürfnisse und nicht den Versorgt-Zähler und geht auch mit
      offenen Bedürfnissen (Regel 39; Nachweis: Automaten-Tests, Smoke stable-tack-up).
      Beleg: `stable-flow.test.js` („changes no care state and asks for nothing but the tack effect“), Smoke `stable-ride.spec.js` („with open needs and a dirty box the horse is fully in view while getting ready …“, Box mit offenen Bedürfnissen).
- [x] Etwa 1 Sekunde nach dem Anlegen des zweiten Teils (dessen Animation darf noch laufen) führt die Reiterin das gesattelte Pferd
      aus der Box durch die Gasse (Blende ab Box 3) und über den Führweg bis zum Tor des
      Reitplatzes (Regeln 38 und 39; Nachweis: Wege- und Ablauf-Tests, Smoke stable-tack-up).
      Beleg: `tack-up.test.js` („waits leadStartDelayS and then starts the lead once“), `stable-flow.test.js` („the wait before the start belongs to leading“), `sequences.test.js` („a piece of gear that still fades in when the next run starts (STA-030)“), `walk-path.test.js` („the lead to the gate of the arena“: Weg, Blende nur in der Gasse ab Box 3), Smoke `stable-tack-up.spec.js` („the lead takes 15 to 25 s …“).
- [x] Die Dauer des Führens ist ein Spielwert; für jede Box und Pferd wie Pony dauert es 15 bis
      25 Sekunden (Richtwert 20), gemessen vom Ende der Wartesekunde bis zur Ankunft am Tor (Weg einschließlich
      Eintritt der Reiterin) (Regel 39; Nachweis: Tuning- und Wege-Tests).
      Beleg: `tuning.test.js` („leading to the arena has the guide value 20 seconds, within 15 to 25 (rule 39, STA-030)“), `walk-path.test.js` („takes 15 to 25 seconds in every one of the 16 cases …“, „has the guide value of the tuning inside the window of the plans“), Smoke `stable-tack-up.spec.js` (Dauer des Laufs 15–25 s). Das Fenster wurde am 2026-12-11 von 10–15 s auf 15–25 s geändert (Offene Punkte).
- [x] „Weiter" oder am PC Enter überspringt den Rest des Weges sofort, auch im kurzen Moment vor
      dem Start; ein Tipp ins Bild überspringt ihn nur, wenn er nach der Sperrzeit (Spielwert,
      Richtwert 1 Sekunde) nach dem Start beginnt, ein früherer Tipp bewirkt nichts (Regel 39;
      Nachweis: Tuning-Tests, Tests der Datei Fertigmachen, Smoke stable-tack-up).
      Beleg: `stable-flow.test.js` („skip leaves for the chosen mode, in the wait and during the run“, „enter acts like skip“), `tack-up.test.js` („a press into the picture skips only after leadSkipLockS of the lead“), `tuning.test.js` („the wait before leading is 1 second and the lock on a tap into the picture is 1 second“), Smoke `stable-tack-up.spec.js` („… "Next" leads to the courses“).
- [x] Am Tor bzw. nach dem Überspringen folgt eine kurze Blende, die „Zurück" und Esc nicht mehr
      abbrechen; danach beginnt der freie Modus bzw. erscheint die Parcours-Auswahl mit
      Menü-Melodie (Regeln 28 und 39; Nachweis: Automaten-Tests, Smoke stable-tack-up).
      Beleg: `stable-screen.test.js` („"Next" raises the veil at the gate, requests the arena and then leaves; Back and Escape no longer act“), `stable-flow.test.js` („runEnd (the horse stands at the gate) leaves for the chosen mode“), Smoke `stable-tack-up.spec.js` („the lead takes 15 to 25 s … ends at the gate with the veil and the arena“), `stable-ride.spec.js` („getting ready and the lead end in free riding with the pony“).
- [x] Eine aufgelegte Decke ist zu sehen, bis der Sattel angelegt ist, danach nicht mehr (auch
      beim Führen); nach „Zurück" ist sie wieder zu sehen (Regel 28; Nachweis: Tests der Datei
      Fertigmachen, Smoke stable-tack-up).
      Beleg: `stable-horses.test.js` („shows the blanket on every horse, calm ones too, and hides it with the saddle (B8)“), `tack-up.test.js` („untack cancels the runs and takes the gear off“), Smoke `stable-ride.spec.js` („"Esc" while getting ready leads straight to the close view; the gear is off and the blanket is back“).
- [x] Die Reiteinheit beginnt erst mit dem Vorstart bzw. dem freien Modus: Eine aufgelegte Decke
      bleibt gespeichert aufgelegt, wenn das Kind aus der Parcours-Auswahl mit „Zurück" in den
      Stall geht (Regeln 22 und 39; Nachweis: Smoke stable-tack-up).
      Beleg: `riding-unit.test.js` („the blanket (R22)“), Smoke `stable-ride.spec.js` („"Courses" opens the course selection; "Back" leads to the stable again“: Decke nach „Zurück“ gespeichert und sichtbar).
- [x] Für das Führen zum Reitplatz gelten die Führ-, Wege- und Kamera-AKs von STA-028: Reiterin
      links an der Schulter, Strick nie am Boden, Wenden weg von der Reiterin, nie im Pferd oder
      in einer Wand, Kamera drinnen und draußen (schräg vorn auf der Seite der Reiterin) zeigt
      beide bei 1024 × 768 und 568 × 320 (Regel 38; Nachweis: Figur-, Wege- und Kamera-Tests für
      diesen Plan).
      Beleg: `walk-path.test.js` („the lead to the gate of the arena“: Wege in `LEAD_FREE`, nur Rechtswenden draußen), `lead-run.test.js` („leadRun to the gate (STA-030, stay)“), `lead-figure.test.js` und `stable-camera.test.js` und `outdoor-camera.test.js` (Fälle für `rideLeadPlan`, „the lead to the gate outdoors (STA-030)“).
- [x] Das Bild auf dem Weg zum Tor bleibt in den Grenzen der Mini-Spec; die Prüf-Seite hat den
      Schritt „am Tor" (Regel 9; Nachweis: Budget-Tests, Smoke stable-harness).
      Beleg: `stable-budget.test.js` (Budget), Smoke `stable-lead.spec.js` („the lead to the gate ends outdoors with the leader, the halter and the rope and no hole in the yard“, `leadgate-6`, `expectRunInBudget`), `render-harness.test.js` („the step of the lead to the gate (STA-030)“). Der Schritt heißt `leadgate-N` (nicht in der Tour); ein Schritt in `stable-harness.spec.js` entstand nicht.
- [x] „Zurück" bzw. Esc aus der Wahl, aus dem Fertigmachen und aus dem Führen (auch im kurzen
      Moment vor dem Start) führt in die Nahansicht; das Pferd steht sofort ohne Halfter und Sattel
      in seiner Box und bleibt das gewählte Pferd, die Reiterin ist sofort fort; kein Einzug
      (Regeln 8, 28 und 38; Nachweis: Automaten-Tests, Smoke
      stable-tack-up).
      Beleg: `stable-flow.test.js` („back takes everything off at once and returns to the close view of the same box“, „back during the run stops the run, then takes everything off“), `stable-screen.test.js` („Back while getting ready returns to the close view of the same horse with everything off“), Smoke `stable-tack-up.spec.js` („"Back" during the lead and a reload …“), `stable-ride.spec.js` („"Esc" while getting ready leads straight to the close view …“).
- [x] Wird die App beim Fertigmachen oder Führen geschlossen bzw. neu geladen, steht das Pferd beim
      nächsten Öffnen ohne Halfter und Sattel in seiner Box und ist das gewählte Pferd (Regeln 32
      und 39; Nachweis: Smoke stable-tack-up).
      Beleg: Smoke `stable-tack-up.spec.js` („"Back" during the lead and a reload during the lead both give an ungeared horse“).
- [ ] Nach einem Verlust der 3D-Darstellung bleiben angelegte Teile angelegt; ein laufendes Führen
      (auch im kurzen Moment vor dem Start) gilt als beendet wie mit „Weiter", nach der Wiederherstellung geht es zum Reitplatz bzw. zur
      Parcours-Auswahl; ein Verlust in der Blende am Tor folgt dem Laden des Reitplatzes, danach
      beginnt der gewählte Modus (Regel 10; Nachweis: Tests der Datei Fertigmachen).
      Beleg: `tack-up.test.js` („restored re-applies the gear that is on“, „loss and restore during the lead count as Next“, „does not count time while the picture is lost“), Smoke `stable-ride.spec.js` („a lost graphics context while getting ready …“). Das Laden des Reitplatzes in der Blende nach einem Verlust folgt dem bestehenden `leaveStable` (Test „back from the aisle raises the veil …“); ein eigener Test für den Verlust in der Blende am Tor fehlt.
- [x] „Parcours" und „Freier Modus" im Hauptmenü und „Nochmal", „Nächster Parcours" und „Zur
      Auswahl" nach einem Ritt reiten ohne Fertigmachen und ohne Führen (Regeln 30 und 39;
      Nachweis: bestehende Smokes courses und ride, Smoke stable-tack-up).
      Beleg: `stable-flow.test.js` (nur Stall-Ansichten ändern sich), Smoke `stable-ride.spec.js` („riding from the main menu“), `courses.spec.js` (unverändert).
- [x] Hat das Kind den Stall über das Tor verlassen, führt „Zurück" aus der Parcours-Auswahl in die
      Nahansicht dieses Pferdes, ohne Halfter und Sattel; „Zum Stall" nach dem Ritt zeigt das
      Pferd ebenso (Regel 28; Nachweis: Smoke stable-ride, Smoke stable-tack-up).
      Beleg: Smoke `stable-ride.spec.js` („"Courses" opens the course selection; "Back" leads to the stable again“, „left while getting ready …“, „"To stable" from the riding ground“).
- [x] Die Buttons Halfter, Sattel und „Weiter" sind mindestens 64 × 64 Pixel groß; bis 568 × 320
      Pixel ist kein Button verdeckt, nichts muss scrollen, und das ganze Pferd bleibt frei für
      Ziehen und Antippen (Regel 36; Nachweis: Layout- und HUD-Tests, Smoke stable-tack-up mit
      Smartphone-Variante).
      Beleg: `stable-layout.test.js` („tackUp and leadOut keep a 64 px strip“, bis 568 × 320), `stable-hud.test.js`, Smoke `stable-tack-up.spec.js` („getting ready and the lead keep their buttons at 64 px and the horse free of them“, `@variant`, läuft nur in der CI), Tablet: „a finger drags the halter …“.
- [x] Der Abschnitt „Stall" der Bedienungs-Tipps nennt das Fertigmachen (Halfter und Sattel ziehen
      oder antippen), in Deutsch und Englisch (Regel 37; Nachweis: Tests der Stall-Tipps und der
      Texte).


      Beleg: `help-content.test.js`, `help-panel.test.js`, `stable-help.test.js` (Zeile `tackUp` in beiden Eingabearten), `i18n/stable.test.js` (Texte DE/EN).

## Offene Punkte
- Entscheidung (Empfehlung übernommen), 2026-12-10, Ticket-Review Runde 1: Fertigmachen und
  Führen zeigen Name und Bedürfnis-Symbole wie eine Auswahl bzw. ein Ablauf (Regel 39 „wie eine
  Auswahl"). Die gewählte Hand bewirkt beim Fertigmachen am Pferd nichts, weil Streicheln Pflege
  ist und es beim Fertigmachen keine Pflege gibt; die Pfeiltasten wirken nicht.
- Entscheidung (Empfehlung übernommen), 2026-12-10: Die Bildrate draußen (Runde auf dem Führweg,
  Weg zum Tor; Regel 9) misst kein Ticket von Welle 8 am Gerät, weil der Container nichts über das
  Tablet aussagt. Nach STA-030 läuft eine Messung am Tablet mit dem Verfahren von STA-027 und den
  Schritten drywalk-out und lead-gate der Prüf-Seite; der Koordinator legt dafür ein Ticket an,
  sobald STA-027 abgeschlossen ist. STA-027 bleibt unverändert, damit der bestehende Stall nicht
  später gemessen wird.
- Entscheidung (Empfehlung übernommen), 2026-12-11: Die Dauer des Führens zum Reitplatz ist 15 bis
  25 Sekunden (Richtwert 20) statt 10 bis 15; Regel 39 und die Mini-Spec sind angepasst. Grund: Der
  Hof aus STA-028 und das Schritt-Tempo (Pferd 1,5 m/s, Pony 1,4 m/s) lassen nichts unter 17 s zu;
  eine Blende draußen wurde verworfen. Die Zahlen stehen im Anhang „Messwerte“ der Mini-Spec.
- Die Prüf-Seite hat den Schritt `leadgate-N` (außerhalb der Tour, wie `leadyard-N`); er ist in
  `stable-lead.spec.js` belegt, nicht in `stable-harness.spec.js`. Der Schritt `drywalk-out` entfiel
  (STA-029 hat ihn in `drywalk-2` aufgenommen).
- Ein Test für den Verlust der 3D-Darstellung in der Blende am Tor fehlt; der Pfad ist der bestehende
  `leaveStable` (siehe Beleg des Verlust-AKs).
- Das Bild der Blende am Tor ist nicht als Bild belegt (die Blende steht nur Bruchteile einer Sekunde);
  belegt ist, dass sie steht und danach der Reitplatz erscheint.
- Für Zoe am Tablet: Optik der neuen Buttons (Halfter, Sattel, „Weiter“), Passform von Halfter und
  Sattel bei Pferd und Pony, Eindruck des Führens (Tempo, Dauer), und die Bildrate draußen (siehe
  die Entscheidung vom 2026-12-10 oben).

## Links
- Konzept: [Pferdestall](../concept.md), Regeln 6, 8, 9, 10, 12, 20, 22, 23, 28, 30, 32, 36, 37, 38,
  39; Abschnitt „Recherche".
- Mini-Spec: [STA-028 bis STA-030](../../../specs/pferdestall/STA-028-fuehren-und-fertigmachen.md).
- Grundlage: [STA-028](STA-028-web-fuehren-fuehrweg.md); [STA-029](STA-029-web-trockenfuehren-fuehrweg.md)
  ändert vorher `walk-path.js` und `sequences.js`; bisheriges Reiten aus dem Stall: STA-021.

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

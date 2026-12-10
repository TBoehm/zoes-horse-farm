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
- [ ] „Reiten" in der Nahansicht macht das Pferd zum gewählten Pferd und zeigt die Wahl „Freier
      Modus"/„Parcours" im Stall; das Pferd steht dabei ohne Sattel (Regel 28; Nachweis:
      Automaten-Tests, Tests der Wahl, Smoke stable-tack-up).
- [ ] Nach der Wahl zeigt die Nahansicht die Buttons Halfter und Sattel mit „Zurück", Name und
      Bedürfnis-Symbolen; beim Führen sind „Zurück", „Weiter", Name und Bedürfnis-Symbole zu
      sehen; Halfter und Sattel ersetzen die sieben Buttons, die Pfeile und den ?-Button, und die
      Hand ist gewählt (Regeln 6, 20 und 39; Nachweis: Automaten- und HUD-Tests, Smoke stable-tack-up).
- [ ] Mit der gewählten Hand bewirken Antippen und Streichen am Pferd beim Fertigmachen nichts
      (keine Streichel-Reaktion), und am PC wechseln die Pfeiltasten das Pferd nicht (Regeln 4, 20
      und 39; Nachweis: Automaten-Tests, Tests der Datei Fertigmachen).
- [ ] Halfter und Sattel lassen sich je durch Ziehen zum Pferd oder durch Antippen des Buttons und
      dann des Pferdes anlegen; jede Stelle des Pferdes zählt, am PC genügt die Maus (Regeln 23 und
      39; Nachweis: Tests der Datei Fertigmachen, Smoke stable-tack-up mit Touch und Maus).
- [ ] Ein Ziehen, das woanders endet, und ein Tipp woanders bewirken nichts; das Teil bleibt
      gewählt (Regel 39; Nachweis: Tests der Datei Fertigmachen).
- [ ] Ein angelegtes Teil erscheint mit kurzer Animation an seinem Platz, das Pferd reagiert
      freundlich, danach ist wieder die Hand gewählt; der Button ist als fertig markiert, und das
      Teil lässt sich weder antippen noch ziehen (Regeln 20 und 39; Nachweis: Automaten-Tests,
      Tests der Datei Fertigmachen, Smoke stable-tack-up).
- [ ] Der Sattel erscheint mit Satteldecke und geschlossenem Gurt, ohne Trense und ohne Zügel;
      Halfter und Sattel passen bei Pferd und Pony (Regeln 12 und 39; Nachweis: Tests des
      Sattelzeugs aus STA-028, Sicht-QA).
- [ ] Zuerst ist das Halfter hervorgehoben, nach dem Halfter der Sattel; die andere Reihenfolge ist
      erlaubt und führt zum selben Ergebnis (Regel 39; Nachweis: Tests der Datei Fertigmachen).
- [ ] Fertigmachen ändert keine Bedürfnisse und nicht den Versorgt-Zähler und geht auch mit
      offenen Bedürfnissen (Regel 39; Nachweis: Automaten-Tests, Smoke stable-tack-up).
- [ ] Etwa 1 Sekunde nach dem Anlegen des zweiten Teils (dessen Animation darf noch laufen) führt die Reiterin das gesattelte Pferd
      aus der Box durch die Gasse (Blende ab Box 3) und über den Führweg bis zum Tor des
      Reitplatzes (Regeln 38 und 39; Nachweis: Wege- und Ablauf-Tests, Smoke stable-tack-up).
- [ ] Die Dauer des Führens ist ein Spielwert; für jede Box und Pferd wie Pony dauert es 10 bis
      15 Sekunden, gemessen vom Ende der Wartesekunde bis zur Ankunft am Tor (Weg einschließlich
      Eintritt der Reiterin) (Regel 39; Nachweis: Tuning- und Wege-Tests).
- [ ] „Weiter" oder am PC Enter überspringt den Rest des Weges sofort, auch im kurzen Moment vor
      dem Start; ein Tipp ins Bild überspringt ihn nur, wenn er nach der Sperrzeit (Spielwert,
      Richtwert 1 Sekunde) nach dem Start beginnt, ein früherer Tipp bewirkt nichts (Regel 39;
      Nachweis: Tuning-Tests, Tests der Datei Fertigmachen, Smoke stable-tack-up).
- [ ] Am Tor bzw. nach dem Überspringen folgt eine kurze Blende, die „Zurück" und Esc nicht mehr
      abbrechen; danach beginnt der freie Modus bzw. erscheint die Parcours-Auswahl mit
      Menü-Melodie (Regeln 28 und 39; Nachweis: Automaten-Tests, Smoke stable-tack-up).
- [ ] Eine aufgelegte Decke ist zu sehen, bis der Sattel angelegt ist, danach nicht mehr (auch
      beim Führen); nach „Zurück" ist sie wieder zu sehen (Regel 28; Nachweis: Tests der Datei
      Fertigmachen, Smoke stable-tack-up).
- [ ] Die Reiteinheit beginnt erst mit dem Vorstart bzw. dem freien Modus: Eine aufgelegte Decke
      bleibt gespeichert aufgelegt, wenn das Kind aus der Parcours-Auswahl mit „Zurück" in den
      Stall geht (Regeln 22 und 39; Nachweis: Smoke stable-tack-up).
- [ ] Für das Führen zum Reitplatz gelten die Führ-, Wege- und Kamera-AKs von STA-028: Reiterin
      links an der Schulter, Strick nie am Boden, Wenden weg von der Reiterin, nie im Pferd oder
      in einer Wand, Kamera drinnen und draußen (schräg vorn auf der Seite der Reiterin) zeigt
      beide bei 1024 × 768 und 568 × 320 (Regel 38; Nachweis: Figur-, Wege- und Kamera-Tests für
      diesen Plan).
- [ ] Das Bild auf dem Weg zum Tor bleibt in den Grenzen der Mini-Spec; die Prüf-Seite hat den
      Schritt „am Tor" (Regel 9; Nachweis: Budget-Tests, Smoke stable-harness).
- [ ] „Zurück" bzw. Esc aus der Wahl, aus dem Fertigmachen und aus dem Führen (auch im kurzen
      Moment vor dem Start) führt in die Nahansicht; das Pferd steht sofort ohne Halfter und Sattel
      in seiner Box und bleibt das gewählte Pferd, die Reiterin ist sofort fort; kein Einzug
      (Regeln 8, 28 und 38; Nachweis: Automaten-Tests, Smoke
      stable-tack-up).
- [ ] Wird die App beim Fertigmachen oder Führen geschlossen bzw. neu geladen, steht das Pferd beim
      nächsten Öffnen ohne Halfter und Sattel in seiner Box und ist das gewählte Pferd (Regeln 32
      und 39; Nachweis: Smoke stable-tack-up).
- [ ] Nach einem Verlust der 3D-Darstellung bleiben angelegte Teile angelegt; ein laufendes Führen
      (auch im kurzen Moment vor dem Start) gilt als beendet wie mit „Weiter", nach der Wiederherstellung geht es zum Reitplatz bzw. zur
      Parcours-Auswahl; ein Verlust in der Blende am Tor folgt dem Laden des Reitplatzes, danach
      beginnt der gewählte Modus (Regel 10; Nachweis: Tests der Datei Fertigmachen).
- [ ] „Parcours" und „Freier Modus" im Hauptmenü und „Nochmal", „Nächster Parcours" und „Zur
      Auswahl" nach einem Ritt reiten ohne Fertigmachen und ohne Führen (Regeln 30 und 39;
      Nachweis: bestehende Smokes courses und ride, Smoke stable-tack-up).
- [ ] Hat das Kind den Stall über das Tor verlassen, führt „Zurück" aus der Parcours-Auswahl in die
      Nahansicht dieses Pferdes, ohne Halfter und Sattel; „Zum Stall" nach dem Ritt zeigt das
      Pferd ebenso (Regel 28; Nachweis: Smoke stable-ride, Smoke stable-tack-up).
- [ ] Die Buttons Halfter, Sattel und „Weiter" sind mindestens 64 × 64 Pixel groß; bis 568 × 320
      Pixel ist kein Button verdeckt, nichts muss scrollen, und das ganze Pferd bleibt frei für
      Ziehen und Antippen (Regel 36; Nachweis: Layout- und HUD-Tests, Smoke stable-tack-up mit
      Smartphone-Variante).
- [ ] Der Abschnitt „Stall" der Bedienungs-Tipps nennt das Fertigmachen (Halfter und Sattel ziehen
      oder antippen), in Deutsch und Englisch (Regel 37; Nachweis: Tests der Stall-Tipps und der
      Texte).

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

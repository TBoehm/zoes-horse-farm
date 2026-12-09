---
id: STA-023
title: Stall-Tipps – eigener Abschnitt, ?-Button, Umschalter
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016a, SRT-012, STA-021, STA-022b]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05), Regel 37. Der Stall wird anders
bedient als das Reiten: Boxen wechseln, nah an ein Pferd herangehen, Werkzeug oder Futter ziehen
oder antippen. Das Kind soll das beim ersten Besuch erfahren und jederzeit nachschauen können.

Welle 5 laut Architektur (Release 3), nach STA-022b und damit letztes Ticket der Welle. Für das Kind
sichtbar.

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen): STA-013, STA-014, STA-016
und STA-022 sind je in zwei Tickets geteilt; der Stall-Bildschirm kommt mit Release 2 vor der
Pflege. Verweise in diesem Ticket auf die alten Nummern meinen: STA-013 → STA-013a (Pferde in den
Boxen, Bestand, Kamera für Gasse und Nahansicht, Satteln, Anker, `debugState`, Prüf-Seite) bzw.
STA-013b (Trockenführen, Abspritzen, Einzug als Ablauf, Folge-Kamera, nasses Fell, `onJet`); STA-014
→ STA-014a (Box-Treffer, Zeiger-Fläche mit Tipp) bzw. STA-014b (Treffer am Pferd, `spotPoints`,
Strich-Auswertung mit Ziehen ab Button); STA-016
→ STA-016a (Stall-Bildschirm, Streicheln per Button, Pflege-Weg mit Streicheln, feste Dateien,
Testhaken) bzw. STA-016b (Hand am Zeiger, Streicheln mit der Hand, Rahmen der Auswahlen, übriger
Pflege-Weg mit zufriedener Reaktion, Aufschieben, Wasser und Registrier-Stelle, Zuordnung der
übrigen Reaktionen, Symbol am Zeiger für Futter und Werkzeuge, `stableTestSelection`, Feld `spots`);
STA-022 → STA-022a (Einzug ohne Animation, Sicherheitsabfrage) bzw. STA-022b (Ankündigung, Einzug
als Ablauf, Zeichen am Menüeintrag). In Release 2 gibt es im Stall keinen ?-Button und keinen
Tipps-Schritt; dieses Ticket hebt das auf.

Ist (nach STA-016, SRT-012, STA-021 und STA-022):
- Die Bedienungs-Tipps sind eine Übersicht zum Reiten. Sie erscheint beim ersten Start von selbst
  und lässt sich über das Hauptmenü und das Pausemenü öffnen. Sie hat einen Merker („Verstanden").
- Der Stall hat keine Tipps. Gasse und Nahansicht halten den Platz für den ?-Button frei, zeigen ihn
  aber nicht (STA-016). Die Datei dafür (`stable-help.js`) hat STA-016 mit fester Schnittstelle und
  leerem Inhalt angelegt und registriert: kein ?-Button, der Merker der Stall-Tipps gilt als
  gesetzt, und der Effekt `markHelpSeen` bleibt ohne Wirkung.
- Die drei Einstiege in den Stall gibt es: Hauptmenü (STA-016), „Zum Stall" und „Zurück" aus der
  Parcours-Auswahl (STA-021). Beim Öffnen folgen die anstehenden Einzüge und danach das Ziel des
  Einstiegs (STA-022). Offene Tipps gibt der Stall-Bildschirm der Navigation noch nicht mit.
- Die Navigation (STA-003) kennt den Schritt „Tipps" und den Weg über den ?-Button schon. Das
  Speicherfeld für den eigenen Merker gibt es seit STA-007.

Datei-Ownership laut Architektur:
- Im Stall-Bildschirm füllt dieses Ticket nur `stable-help.js` (Ansicht der Tipps, ?-Button,
  Merker). STA-016 hat die Datei schon registriert. `stable-screen.js`, die übrigen Dateien des
  Stall-Bildschirms und der Testhaken (`src/adapters/platform/test-hooks.js`) gehören STA-016 und
  bleiben unverändert. Den Platz des ?-Buttons hält das Layout aus STA-016 schon frei. Bei offener
  Auswahl ersetzt der Rahmen der Auswahlen aus STA-016 diesen Platz durch die Buttons der Auswahl.
  Fehlt an einer festen Schnittstelle doch etwas, gilt die Zusatz-Regel der Architektur („Feste
  Schnittstellen"): nur additiv erweitern, im Bericht nennen, in der Architektur nachtragen; ein
  weiteres Symbol liegt dann in der eigenen Datei dieses Tickets.
- Es ergänzt nur seinen Abschnitt in `i18n/stable.js` und `styles/stable.css` (Abschnitt von
  STA-016 angelegt) und legt eine eigene Smoke-Datei an. `tests/smoke/stable.spec.js` gehört
  STA-016.
- `tests/smoke/stable-release2.spec.js` (STA-016a, Stand von Release 2): Dieses Ticket entfernt dort
  den letzten Block „kein ?-Button", weil es den ?-Button bringt. Die Blöcke der übrigen Zustände
  haben STA-018 bis STA-020 und STA-022b schon entfernt; die Datei ist danach leer, und dieses
  Ticket löscht sie (Review-Runde 2 der Umplanung, 2026-12-06). (Hinweis 2026-12-09: erledigt, Commit 838298a.)
- Außerhalb des Stall-Bildschirms ändert dieses Ticket die Dateien der Bedienungs-Tipps
  (`controls-help.js`, daraus herausgelöst `help-panel.js`; `help-content.js`; neu
  `help-sections.js`) und die bestehende Smoke-Datei `tests/smoke/help.spec.js`. Diese ändert im
  Feature nur dieses Ticket.
- Dieses Ticket läuft in Welle 5 als letztes (nach STA-022b). Es gibt keine parallele Änderung an
  den Dateien der Bedienungs-Tipps, an `tests/smoke/help.spec.js` und am SRT-Konzept. SRT-Regel 56
  ändert im Feature nur dieses Ticket.

Soll:

| Geöffnet | Zeigt | Umschalter „Reiten"/„Stall" | „Verstanden" führt |
| --- | --- | --- | --- |
| von selbst beim Öffnen des Stalls, solange der Abschnitt „Stall" noch nie mit „Verstanden" geschlossen wurde | nur den Abschnitt „Stall" | nein | weiter in der Einstiegs-Reihenfolge (Einzüge, dann Ziel) |
| über den ?-Button in Gasse oder Nahansicht (nicht bei offener Auswahl) | nur den Abschnitt „Stall" | nein | zurück in dieselbe Ansicht |
| über „Bedienungs-Tipps" im Hauptmenü | Übersicht zum Reiten und Abschnitt „Stall" | ja; steht beim Öffnen auf „Reiten" | ins Hauptmenü (wie bisher) |
| beim ersten Start und aus dem Pausemenü | nur das Reiten (wie bisher) | nein | wie bisher |

## Ziel
Das Kind weiß beim ersten Stallbesuch, wie es den Stall bedient, und kann die Stall-Tipps jederzeit
über den ?-Button oder das Hauptmenü wieder ansehen.

## Scope
- In:
  - Regel 37: eigener Abschnitt „Stall" der Bedienungs-Tipps mit eigenem Merker; erscheint von
    selbst beim Öffnen des Stalls; ?-Button in Gasse und Nahansicht, „Verstanden" führt zurück in
    dieselbe Ansicht; kein ?-Button bei offener Auswahl; Umschalter „Reiten"/„Stall" in der
    Übersicht aus dem Hauptmenü, der beim Öffnen auf „Reiten" steht.
  - Regel 6 (Teil): Eine offene Auswahl ersetzt auch den ?-Button.
  - Regel 8 (Teil): Schritt 1 der Einstiegs-Reihenfolge.
  - Regel 35 (Teil): Stall-Atmosphäre statt Musik in den Stall-Tipps, wenn sie aus dem Stall
    geöffnet werden.
  - Regel 36 (Teil): Größe und Platz des ?-Buttons.
  - Regel 32 (Teil): Der Merker des Abschnitts „Stall" wird gespeichert und zählt zu den
    Einstellungen.
  - Module laut Architektur:
    - `src/adapters/ui/screens/help/help-panel.js` (aus `controls-help.js` herausgelöst): zeigt den
      Abschnitt `ride` oder `stable`.
    - `src/adapters/ui/screens/help-content.js`: Zeilen des Abschnitts „Stall" je Eingabeart. Die
      Symbole der Zeilen kommen nur aus `stable-icons.js` (STA-016); dieses Ticket ändert die
      Datei nicht und braucht dafür keine eigenen Symbole. Tasten zeigt der Abschnitt als
      Tastenkappen wie die bestehende Übersicht.
    - `src/application/help-sections.js`: welcher Abschnitt und welcher Umschalter je Herkunft
      (erster Start, Hauptmenü, Pausemenü, Stall) und welches Ziel „Verstanden" hat. Test zuerst:
      Unit-Test je Herkunft für Abschnitt, Umschalter und Ziel von „Verstanden".
    - Dieses Ticket füllt `src/adapters/ui/screens/stable/stable-help.js`. `stable-screen.js`
      bleibt unverändert; STA-016 hat die Datei schon registriert. Die feste Schnittstelle aus
      STA-016 (Architektur, „Feste Schnittstellen"): Die Datei liefert den Merker der Stall-Tipps
      für die Fakten der Navigation, bekommt den frei gehaltenen Platz des ?-Buttons (nicht
      vorhanden bei offener Auswahl und laufendem Ablauf), den Platz für die Ansicht der Tipps,
      die Navigation (Ereignisse senden: `helpOpen`, `helpDone`) und die Dienste der App
      (Einstellungen für den Merker, Eingabeart), wird in der Ansicht `help` aufgerufen und
      bekommt den Effekt `markHelpSeen`. Mit leerem Inhalt war die Ansicht `help` nicht
      erreichbar (STA-016).
    - Inhalt der Datei: Sie liefert den Merker aus `settings.stableHelpSeen` (`facts.helpSeen`; Feld
      aus STA-007; bis zu diesem Ticket galt er fest als gesetzt). Sie setzt den ?-Button an den
      frei gehaltenen Platz in Gasse und Nahansicht und gibt ihm eine Kennung (so nennt ihn der
      Testhaken, STA-016); ein Tipp darauf meldet der Navigation `helpOpen`. Gibt es den Platz
      nicht, gibt es auch den ?-Button nicht (nicht vorhanden, nicht ausgegraut): bei offener
      Auswahl und laufendem Ablauf und in den übrigen Ansichten („Aussehen/Name", Wahl nach
      „Reiten", Einzug und die Ansicht der Tipps selbst; das HUD aus STA-016 gibt den Platz nur in
      Gasse und Nahansicht). In der Ansicht `help` (von selbst über `enterStable`, solange der
      Merker nicht gesetzt ist, oder über den ?-Button) zeigt sie über `help-panel.js` den
      Abschnitt `stable`; „Verstanden" meldet der Navigation `helpDone`. Das HUD aus STA-016 zeigt
      in der Ansicht `help` keine Buttons (kein „Zurück", keine Pfeile, keine sieben Buttons, kein
      Platz für den ?-Button); sichtbar ist dort nur, was diese Datei in ihren Platz für die
      Ansicht der Tipps legt. Den Effekt `markHelpSeen` führt sie aus: Merker setzen und speichern
      (bis zu diesem Ticket ohne Wirkung, STA-016).
    - Texte `help.section.{ride,stable}` und `help.stable.*` (Deutsch und Englisch) im eigenen
      Abschnitt von `i18n/stable.js`; Styles für den ?-Button und die Ansicht der Tipps im Stall im
      eigenen Abschnitt von `styles/stable.css`.
    - Eigene Smoke-Datei `tests/smoke/stable-help.spec.js` (Abschnitt von selbst bei allen drei
      Einstiegen, vor einem anstehenden Einzug, ?-Button in Gasse und Nahansicht, kein ?-Button bei
      offener Auswahl und laufendem Ablauf, „Verstanden" führt zurück, Merker getrennt, Atmosphäre,
      568 × 320 Pixel). Zustand über `__zhfTest.stable()` (STA-016): Ansicht (`view`), Box, offene
      Auswahl, laufender Ablauf und die sichtbaren Buttons mit Kennung und Rechteck (`buttons`;
      der ?-Button steht dort, solange er zu sehen ist). Der Test wartet auf `settled` statt auf
      feste Zeiten. Im bestehenden `tests/smoke/help.spec.js` kommt der Umschalter
      „Reiten"/„Stall" der Übersicht aus dem Hauptmenü dazu; erster Start und Pausemenü bleiben
      dort unverändert geprüft.
  - SRT-Konzept anpassen: Regel 56 (Abschnitt „Stall" mit eigenem Merker und Umschalter). Dieses
    Ticket ändert nur die Sätze zu seinem Verhalten und lässt die übrigen Sätze der Regel stehen.
- Out:
  - Navigations-Logik für den Schritt „Tipps", den Rückweg nach dem ?-Button und dafür, dass
    „Zurück", Pfeile und Enter im Tipps-Abschnitt nichts bewirken (Regeln 8, 37): STA-003. Dieses
    Ticket bindet sie an.
  - Speicherfeld des Merkers im Spielstand (Regel 32): STA-007. Dieses Ticket liest und setzt den
    Merker.
  - Schritt 2 der Einstiegs-Reihenfolge (Einzüge, Regeln 8, 26): STA-022.
  - Die Einstiege „Zum Stall" und „Zurück" aus der Parcours-Auswahl (Regeln 28, 29): STA-021.
  - Gasse, Nahansicht und ihr Layout mit freiem Platz für den ?-Button (Regeln 4, 6, 36), Rahmen
    der Auswahlen, Anlegen und Registrieren von `stable-help.js` mit fester Schnittstelle, kein
    Platz für den ?-Button bei offener Auswahl und laufendem Ablauf, HUD ohne Buttons in der
    Ansicht der Tipps und während eines Einzugs, die Symbole in `stable-icons.js`, Testhaken mit
    seinen Feldern (`settled`, sichtbare Buttons), Anlegen der Abschnitte in `i18n/stable.js` und
    `styles/stable.css`, `tests/smoke/stable.spec.js`: STA-016.
  - Buttons der Auswahlen, die den ?-Button ersetzen (Regel 6): STA-018 bis STA-020.
  - Stall-Atmosphäre als Klang (Regel 35): STA-006; in Gasse und Nahansicht: STA-016.
  - Hinweis-Ebene bei Verlust der 3D-Darstellung, auch während die Stall-Tipps offen sind
    (Regel 10): STA-016; Prüfung am fertigen Stall: STA-024.
  - Inhalt und Verhalten der Übersicht zum Reiten (SRT-Regel 56): bleibt wie in SRT-012.
  - Die Bedienung selbst (Pfeile, Antippen, Ziehen, Streicheln, „Reiten"): STA-014, STA-016,
    STA-018 bis STA-021.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabellen und der Abschnitt „Oberfläche" der
Architektur. Der Abschnitt „Stall" sieht aus wie die bestehende Übersicht zum Reiten: Überschrift,
Umschalter der Eingabeart, Liste aus Zeilen „Symbol bzw. Tastenkappe und kurzer Text", unten
„Verstanden". Ein „Zurück" gibt es dort wie in der bestehenden Übersicht nicht.

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| Abschnitt „Stall", von selbst beim Öffnen des Stalls | Überschrift, Umschalter der Eingabeart (aktuelle vorgewählt), Zeilen des Abschnitts, „Verstanden". Kein Umschalter „Reiten"/„Stall", kein „Zurück". Vom Stall sind dabei keine Buttons zu sehen: keine Pfeile, keine sieben Buttons, kein ?-Button | „Verstanden" grün, mindestens 44 × 44 Pixel. Keine Musik, Stall-Atmosphäre. Esc schließt den Abschnitt nicht |
| Abschnitt „Stall", über den ?-Button | wie oben | wie oben |
| Gasse und Nahansicht (keine Auswahl offen) | ?-Button an dem Platz, den STA-016 frei hält | ?-Button hell mit Rahmen (zurückhaltender Button), mindestens 44 × 44 Pixel; verdeckt keine Körperstelle, nicht das Maul, die Tränke oder die Box |
| Nahansicht mit offener Auswahl | Den ?-Button gibt es hier nicht: Die Buttons der Auswahl ersetzen ihn, wie die sieben Buttons und die Pfeile (Regel 6) | Er ist nicht vorhanden, also weder ausgegraut noch verdeckt. Nach dem Schließen der Auswahl ist er wieder da |
| Trockenführen oder Abspritzen läuft | Den ?-Button gibt es hier nicht (die Auswahl „Nach dem Ritt" ist noch offen) | wie oben. Nach dem Ablauf ist die Auswahl geschlossen und der ?-Button wieder da |
| „Aussehen/Name", Wahl nach „Reiten", Einzug | kein ?-Button | Regel 37 nennt den ?-Button nur für Gasse und Nahansicht |
| Übersicht aus dem Hauptmenü | Umschalter „Reiten"/„Stall", Umschalter der Eingabeart, Zeilen des gewählten Abschnitts, „Verstanden" | Der Umschalter steht beim Öffnen auf „Reiten" (Regel 37). Er sieht aus wie der bestehende Umschalter der Eingabeart; der gewählte Wert ist nicht nur an der Farbe erkennbar. Menü-Melodie wie bisher |
| Übersicht beim ersten Start und aus dem Pausemenü | wie bisher: nur das Reiten, kein Umschalter „Reiten"/„Stall" | unverändert |
| 568 × 320 Pixel im Querformat | „Verstanden" und alle Umschalter ohne Scrollen sichtbar | wie die bestehende Übersicht |

Zeilen des Abschnitts „Stall" (Inhalt nach Regel 37 und dem Abschnitt „Plattform-Ausprägungen" des
Konzepts; die Texte werden kurz formuliert, für eine 3. Klasse lesbar):

| Thema | Tastatur/Maus | Touch |
| --- | --- | --- |
| Boxen wechseln | Pfeil-Buttons oder Pfeiltasten ← → | Pfeil-Buttons |
| Nahansicht öffnen | Box anklicken oder Enter | Box antippen |
| Werkzeug bzw. Futter | mit der Maus zum Pferd, zur Tränke oder in die Box ziehen; oder anklicken, dann die Stelle anklicken | mit dem Finger zum Pferd, zur Tränke oder in die Box ziehen; oder antippen, dann die Stelle antippen |
| Streicheln | mit der Maus über Hals und Schulter ziehen oder dort klicken; oder Button „Streicheln" | mit dem Finger über Hals und Schulter streichen oder dort tippen; oder Button „Streicheln" |
| Reiten | Button „Reiten", dann „Freier Modus" oder „Parcours" | wie Tastatur/Maus |

## Akzeptanzkriterien
Jedes Kriterium nennt seinen Nachweis (Review-Runde 2 der Umplanung, 2026-12-06). Smoke-Tests
lesen den Zustand über den Testhaken; Bildschirmfotos kommen nur zusätzlich dazu.

### Abschnitt „Stall"
- [x] Die Bedienungs-Tipps haben einen eigenen Abschnitt „Stall". Er erklärt genau diese fünf
  Themen: Boxen wechseln, Nahansicht öffnen, Werkzeug bzw. Futter ziehen oder antippen, streicheln,
  Reiten (Regel 37; Nachweis: Unit-Tests `help-panel.test.js` „help panel: texts and rows per language, input type and section" und `help-content.test.js`; Smoke stable-help.spec.js H1 für das echte Öffnen)
- [x] Jede Zeile besteht aus einem Symbol (am PC bei Tasten: Tastenkappen) und einem kurzen Text
  (Regel 37; Nachweis: Unit-Test `help-panel.test.js` „help panel: texts and rows per language, input type and section")
- [x] Der Abschnitt zeigt die Bedienung der aktuellen Eingabeart: Ist der Touch-Modus aktiv, ist
  Touch vorgewählt, sonst Tastatur/Maus (Regel 37; Nachweis: Unit-Test `stable-help.test.js` „preselects the input type of the device"; Smoke stable-help.spec.js H2 (echtes Touch-Gerät))
- [x] Ein Umschalter zeigt die Bedienung der anderen Eingabeart und wieder zurück, wie in der
  Übersicht zum Reiten (Regel 37, SRT-Regel 56; Nachweis: Unit-Tests `help-panel.test.js` „switching the section changes the rows and keeps the input type" und `stable-help.test.js` „a language change rebuilds the panel and keeps the input type")
- [x] Für Tastatur/Maus nennt der Abschnitt: Pfeil-Buttons oder Pfeiltasten zum Wechseln der Boxen
  und Box anklicken oder Enter für die Nahansicht (Regel 37; Nachweis: Unit-Test `help-panel.test.js` „help panel: texts and rows per language, input type and section")
- [x] Für Touch nennt der Abschnitt: Pfeil-Buttons zum Wechseln der Boxen und Box antippen für die
  Nahansicht (Regel 37; Nachweis: Unit-Test `help-panel.test.js` „help panel: texts and rows per language, input type and section")
- [x] Zu Werkzeug und Futter nennt der Abschnitt beide Wege: zum Pferd, zur Tränke oder in die Box
  ziehen (mit der Maus bzw. mit dem Finger), oder anklicken bzw. antippen und dann die Stelle
  (Regeln 18, 21, 23, 37; Nachweis: Unit-Test `help-panel.test.js` „help panel: texts and rows per language, input type and section")
- [x] Zum Streicheln nennt der Abschnitt: über Hals und Schulter ziehen, dort tippen bzw. klicken
  oder den Button „Streicheln" (Regeln 20, 23, 37; Nachweis: Unit-Tests `help-panel.test.js` „help panel: texts and rows per language, input type and section" und `i18n/stable.test.js`)
- [x] Alle Texte des Abschnitts gibt es auf Deutsch und Englisch; sie erscheinen in der
  eingestellten Sprache (Regel 37, SRT-Regel 6; Nachweis: Unit-Tests `i18n/stable.test.js`, `strings.test.js` und `help-panel.test.js` „help panel: texts and rows per language, input type and section" (beide Sprachen))

### Von selbst beim Öffnen des Stalls
- [x] Öffnet das Kind den Stall und hat den Abschnitt „Stall" noch nie mit „Verstanden" geschlossen,
  erscheint der Abschnitt von selbst, vor den Einzügen und vor dem Ziel des Einstiegs (Regeln 8, 37;
  Nachweis: Unit-Tests `stable-flow.test.js` „help comes first for every entry, also with pending move-ins" und `stable-help.test.js` „reads stableHelpSeen from the settings"; Smoke stable-help.spec.js H1 für den echten Stall)
- [x] Das gilt bei jedem der drei Einstiege: über das Hauptmenü, über „Zum Stall" und über „Zurück"
  aus der Parcours-Auswahl (Regel 8; Nachweis: Unit-Tests `stable-flow.test.js` „help comes first for every entry, also with pending move-ins" und „toStable and courseBack lead to the close view of the selected horse"; `ride-origin.test.js` „enterStable with the params of the way back shows the close view of the selected horse")
- [x] Dabei erscheint nur der Abschnitt „Stall": nicht die Übersicht zum Reiten und kein Umschalter
  „Reiten"/„Stall" (Regel 37; Nachweis: Unit-Test `stable-help.test.js` „opens only the stable section, no section switch, with the veil")
- [x] Stehen auch Einzüge an, erscheint der Abschnitt vor dem ersten Einzug. Nach „Verstanden"
  folgen die Einzüge und danach das Ziel des Einstiegs (Regel 8; Nachweis: Unit-Tests `stable-flow.test.js` „helpDone before a move-in yields markHelpSeen then moveIn" und „plays the whole sequence help, moveIn 2, editor 2, moveIn 5, editor 5, aisle"; der echte Einzug: Smoke stable-move-in.spec.js)
- [x] Stehen keine Einzüge an, folgt nach „Verstanden" das Ziel des Einstiegs: über das Hauptmenü
  die Gasse vor der Box des gewählten Pferdes, sonst die Nahansicht des gewählten Pferdes (Regel 8;
  Nachweis: Unit-Tests `stable-flow.test.js` „menu leads to the aisle in front of the selected horse" und „toStable and courseBack lead to the close view of the selected horse")
- [x] Nach „Verstanden" erscheint der Abschnitt beim Öffnen des Stalls nicht mehr von selbst, auch
  nicht nach dem Neuladen der Seite (Regeln 32, 37; Nachweis: Unit-Test `stable-help.test.js` „markHelpSeen sets only the stable section flag"; Smoke stable-help.spec.js H5 (echtes Neuladen und localStorage))
- [x] Wird die App geschlossen oder neu geladen, ohne dass „Verstanden" getippt wurde, erscheint der
  Abschnitt beim nächsten Öffnen des Stalls wieder von selbst (Regel 37; Nachweis: Smoke stable-help.spec.js H5 (echtes Neuladen und localStorage); Unit-Test `stable-save.test.js` „keeps progress and settings (A4)")
- [x] Der Abschnitt erscheint beim ersten Öffnen des Stalls auch dann von selbst, wenn die Übersicht
  zum Reiten längst mit „Verstanden" geschlossen wurde, z. B. bei einem bestehenden Spielstand
  (Regel 37; Nachweis: Unit-Tests `stable-save.test.js` „keeps progress and settings (A4)" (Spielstand der Version 1 bekommt `stableHelpSeen: false`), `stable-help.test.js` „reads stableHelpSeen from the settings" und `stable-flow.test.js` „help comes first for every entry, also with pending move-ins")

### Schließen nur mit „Verstanden"
- [x] Der Abschnitt „Stall" im Stall (von selbst oder über den ?-Button geöffnet) hat kein „Zurück".
  Esc schließt ihn nicht; geschlossen wird er nur mit „Verstanden" (Regeln 8, 37; Nachweis: Smoke stable-help.spec.js H1/H7 (echte Tasten Esc, Pfeile, Enter))
- [x] Solange der Abschnitt im Stall offen ist, sind vom Stall keine Buttons zu sehen: kein
  „Zurück", keine Pfeile, keine sieben Buttons und kein ?-Button. Zu sehen sind nur die
  Bedienelemente des Abschnitts (Regeln 8, 37; Nachweis: Unit-Test `stable-hud.test.js` „editor: the stable shows no button, no name and no place for "?"" (auch Ansicht `help`); Smoke stable-help.spec.js H1/H7 (Liste der Buttons im Testhaken))
- [x] Solange der Abschnitt im Stall offen ist, wechseln die Pfeiltasten keine Box, und Enter öffnet
  keine Nahansicht (Regeln 8, 37; Nachweis: Smoke stable-help.spec.js H1/H7 (echte Tasten, view und Box im Testhaken))

### ?-Button
- [x] Die Gasse und die Nahansicht ohne offene Auswahl zeigen einen ?-Button (Regel 37; Nachweis: Unit-Test `stable-hud.test.js` „the place of "?" exists in the aisle and the close view only"; Smoke stable-help.spec.js H8)
- [x] Der ?-Button öffnet nur den Abschnitt „Stall": nicht die Übersicht zum Reiten und kein
  Umschalter „Reiten"/„Stall" (Regel 37; Nachweis: Unit-Tests `stable-help.test.js` „a tap sends helpOpen" und „opens only the stable section, no section switch, with the veil")
- [x] Nach „Verstanden" ist das Kind wieder in der Ansicht, aus der es den Abschnitt geöffnet hat:
  in der Gasse vor derselben Box bzw. in der Nahansicht desselben Pferdes (Regel 37; Nachweis: Unit-Tests `stable-flow.test.js` „helpOpen in the aisle and in the close view opens the help with the way back" und „helpDone returns to the previous state and marks the help as seen"; Smoke stable-help.spec.js H8 (ein echter Durchlauf))
- [x] Bei offener Auswahl gibt es den ?-Button nicht: Solange „Füttern", „Putzen", „Box" oder „Nach
  dem Ritt" offen ist, ist er nicht zu sehen, auch nicht ausgegraut. Das gilt auch während
  Trockenführen und Abspritzen (Regeln 6, 37; Nachweis: Unit-Tests `stable-hud.test.js` „close with the open selection %s: only back; name and needs stay, no arrows, no "?"" (feed, groom, box, afterRide), „a run in the close view shows only back, name and needs" und „the place of "?" exists in the aisle and the close view only" (auch Trockenführen und Abspritzen); Smoke stable-help.spec.js H9 (CSS wirklich verborgen))
- [x] Ist die Auswahl geschlossen (mit „Zurück" oder nach Trockenführen bzw. Abspritzen), ist der
  ?-Button wieder da (Regeln 6, 22, 37; Nachweis: Unit-Test `stable-hud.test.js` „the place of "?" exists in the aisle and the close view only" (nach Auswahl und nach dem Lauf wieder da); Smoke stable-help.spec.js H9)
- [x] In „Aussehen/Name", in der Wahl nach „Reiten" und während eines Einzugs gibt es keinen
  ?-Button (Regel 37; Nachweis: Unit-Tests `stable-hud.test.js` „editor: the stable shows no button, no name and no place for "?"" (editor, moveIn, help), „rideChoice: only back, name and needs stay, no place for "?"" und „the place of "?" exists in the aisle and the close view only")
- [x] Der ?-Button samt „Verstanden" löst keinen Einzug aus: Steht in der Nahansicht ein Einzug an,
  ist das Kind nach „Verstanden" wieder in der Nahansicht; der Einzug folgt erst beim Wechsel in die
  Gasse (Regeln 8, 37; Nachweis: Unit-Tests `stable-flow.test.js` „switching horses, the editor and the ride choice trigger no move-in", „help from the aisle with a pending move-in returns to the aisle" und „back from the close view with pending [5] moves that horse in, then the aisle at 5"; Smoke stable-move-in.spec.js „S8 the care in the stable announces the horse; the move-in starts only when the close view is left")
- [x] Der ?-Button ist mindestens 44 × 44 Pixel groß (Regel 36; Nachweis: Smoke stable-help.spec.js
  über buttons im Testhaken). (Nachweis: H8, H15; Ticket-Gate 2026-12-08 grün)
- [x] Bis hinunter zu 568 × 320 Pixeln im Querformat ist der ?-Button nicht verdeckt und verdeckt
  selbst keinen anderen Button, keine Körperstelle aus Regel 19, nicht das Maul, nicht die Tränke
  und nicht die Box; das gilt für Pferd und Pony (Regel 36; Nachweis: Smoke stable-help.spec.js bei
  568 × 320 über buttons und spots im Testhaken). (Nachweis: H8, H15 auf dem Tablet im Ticket-Gate 2026-12-08 grün; H16 bei 568 × 320 mit Tag `@variant` läuft nur in GitHub CI, lokal gleichwertig nachgestellt mit dem Prüf-Skript `variant-check.mjs` (Scratch, Gasse Box 1, Nahansicht Pferd Box 1 und Pony Box 3), grün)

### Übersicht aus dem Hauptmenü, beim ersten Start und aus der Pause
- [x] Die Übersicht, die über „Bedienungs-Tipps" im Hauptmenü geöffnet wird, hat einen Umschalter
  „Reiten"/„Stall" (Regel 37; Nachweis: Unit-Tests `controls-help.test.js` „controls help screen: the switch in the main menu (M1)" und `help-panel.test.js`; Smoke help.spec.js „desktop: opened from the menu, the keyboard focus is on the keyboard option" (echter Fokus))
- [x] Beim Öffnen steht der Umschalter auf „Reiten", bei jedem Öffnen aus dem Hauptmenü, auch wenn
  zuletzt „Stall" gewählt war (Regel 37; Nachweis: Unit-Tests `controls-help.test.js` „starts on "Riding", shows the stable rows on "Stable" and starts on "Riding" again" und `help-sections.test.js`)
- [x] Mit dem Umschalter auf „Stall" zeigt sie den Abschnitt „Stall" mit demselben Inhalt wie im
  Stall; mit dem Umschalter auf „Reiten" zeigt sie die Übersicht zum Reiten (Regel 37; Nachweis: Unit-Tests `controls-help.test.js` „controls help screen: the switch in the main menu (M1)" und `help-panel.test.js`)
- [x] „Verstanden" führt in beiden Stellungen des Umschalters ins Hauptmenü (Regel 37, SRT-Regel 56;
  Nachweis: Unit-Tests `controls-help.test.js` „main menu: switch on "Riding", "Got it" marks the riding flag and goes to the menu" und „main menu on "Stable": "Got it" marks only the stable flag")
- [x] Beim ersten Start zeigt die Übersicht wie bisher nur das Reiten, ohne Umschalter
  „Reiten"/„Stall" (Regel 37, SRT-Regel 56; Nachweis: Unit-Tests `controls-help.test.js` „first start: no section switch, goes on with the start sequence" und `help-sections.test.js`; Smoke help.spec.js „name question, then the controls help, then the menu; not again after a reload" für die Verdrahtung in `main.js`)
- [x] Aus dem Pausemenü geöffnet zeigt die Übersicht wie bisher nur das Reiten, ohne Umschalter
  „Reiten"/„Stall"; „Verstanden" führt zurück in die Pause (Regel 37, SRT-Regel 56; Nachweis: Unit-Tests `controls-help.test.js` „pause: no section switch, no menu music, "Got it" pops back to the pause" und `help-sections.test.js`; Smoke help.spec.js „pause menu: the help opens on top, "Got it" returns to the open pause menu")
- [x] Die Übersicht zum Reiten hat denselben Inhalt wie bisher (SRT-Regel 56; Nachweis: Unit-Tests `help-panel.test.js` („de, keyboard: the rows and the key caps are exactly these", „en: the title, "Got it" and the jump glyph of the touch controls") und `help-content.test.js`)

### Merker
- [x] „Verstanden" im Abschnitt „Stall" setzt nur den Merker des Abschnitts „Stall", egal von wo der
  Abschnitt geöffnet wurde: von selbst, über den ?-Button oder über das Hauptmenü mit dem Umschalter
  auf „Stall" (Regel 37; Nachweis: Unit-Tests `stable-help.test.js` „markHelpSeen sets only the stable section flag", `controls-help.test.js` „main menu on "Stable": "Got it" marks only the stable flag" und `settings-service.test.js` „marks only the flag of the given section"; Smoke stable-help.spec.js H5 (Speichern im Browser))
- [x] Beispiel: Schließt das Kind den Abschnitt „Stall" im Hauptmenü mit „Verstanden", bevor es den
  Stall zum ersten Mal öffnet, erscheint der Abschnitt beim ersten Öffnen des Stalls nicht von
  selbst (Regel 37; Nachweis: Unit-Tests `controls-help.test.js` „main menu on "Stable": "Got it" marks only the stable flag" und `stable-flow.test.js` „menu leads to the aisle in front of the selected horse" (Merker gesetzt gibt die Gasse, keine Tipps))
- [x] „Verstanden" in der Übersicht zum Reiten setzt nur deren Merker: Der Abschnitt „Stall"
  erscheint danach beim ersten Öffnen des Stalls trotzdem von selbst (Regel 37; Nachweis: Unit-Tests `controls-help.test.js` „main menu: switch on "Riding", "Got it" marks the riding flag and goes to the menu" (genau ein Aufruf) und `stable-flow.test.js` „help comes first for every entry, also with pending move-ins")
- [x] Der Merker des Abschnitts „Stall" zählt zu den Einstellungen: „Fortschritt löschen" lässt ihn
  unverändert (Regeln 32, 33; Nachweis: Unit-Tests `progress-service.test.js` „resets the progress fields and leaves the settings alone (rule 48)" und `stable-save.test.js` „deleting the progress keeps the settings and the old horse area")

### Klang, Farben, Größen
- [x] Wird der Abschnitt „Stall" aus dem Stall geöffnet (von selbst oder über den ?-Button), läuft
  keine Musik; die Stall-Atmosphäre ist zu hören (Regel 35; Nachweis: Unit-Tests `stable-help.test.js` „opening, "Got it" and closing never change the app screen, so its ambience stays", `stable-places.test.js` „opens the tips in the tips place in the view help and clears it when the view is left" und `audio-wiring.test.js` „a screen with an ambience wants it and no melody, even before the audio is unlocked"; der echte Klang: Smoke stable.spec.js „stable ambience instead of music; the menu tune is back after leaving")
- [x] In der Übersicht aus dem Hauptmenü läuft die Menü-Melodie wie bisher, auch mit dem Umschalter
  auf „Stall" (Regel 35, SRT-Regel 51; Nachweis: Unit-Tests `controls-help.test.js` (`music` ist wahr, der Umschalter verlässt den Bildschirm nicht) und `music-gate.test.js`; `menu.test.js` („wants the menu melody and no stable ambience“))
- [x] „Verstanden" ist grün, und kein Button der Tipps ist rot. Der gewählte Wert jedes Umschalters
  ist nicht nur an der Farbe erkennbar (SRT-Regel 57; Nachweis: Smoke stable-help.spec.js und Smoke
  help.spec.js). (Nachweis: H15, M5; colors.spec.js; Ticket-Gate 2026-12-08 grün)
- [x] „Verstanden" und alle Umschalter sind mindestens 44 × 44 Pixel groß. Bis hinunter zu 568 × 320
  Pixeln im Querformat ist keiner dieser Buttons verdeckt, und keiner braucht Scrollen; das gilt im
  Stall und in der Übersicht aus dem Hauptmenü (Regel 36, SRT-Regel 10; Nachweis: Smoke
  stable-help.spec.js und Smoke help.spec.js bei 568 × 320). (Nachweis: H15 auf dem Tablet im Ticket-Gate 2026-12-08 grün; H16 und M6 bei 568 × 320 mit Tag `@variant` laufen nur in GitHub CI, lokal gleichwertig nachgestellt mit dem Prüf-Skript `variant-check.mjs` (Scratch, Stall-Tipps von selbst und über den ?-Button, Übersicht aus dem Hauptmenü in beiden Abschnitten und beiden Eingabearten), grün)

## Links
- Konzept: [../concept.md](../concept.md) Regeln 6, 8, 18, 20, 21, 22, 23, 32, 33, 35, 36, 37;
  Abschnitt „Plattform-Ausprägungen"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 10, 51, 56, 57. Dieses Ticket passt dort an: Regel 56 (siehe Scope).
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" (Tipps, feste Dateien mit `stable-help.js`, „Feste Schnittstellen" mit
  den Symbolen und der Zusatz-Regel, HUD je Ansicht, Abschnitte in `i18n/stable.js` und
  `styles/stable.css`, Testhaken mit seinen Feldern), „Anwendungs-Dienste" („stable-flow.js
  (rein)" mit den Zeilen `help` der Übergangstabelle, der „Ergänzenden Festlegung" zu `helpOpen`
  und „Einstieg (R8)"), „Schichten und neue Module" (`help-sections.js`, `help-panel.js`),
  „Datenformat" (`settings.stableHelpSeen`), „i18n", „Tests" (Smoke, `help.spec.js`),
  „Umsetzungswellen und Datei-Ownership" (Reihenfolge in Welle 5, `stable-screen.js`,
  SRT-Konzept)
- Vorgänger: STA-016a (Stall-Bildschirm, Layout mit Platz für den ?-Button, `stable-help.js` mit
  fester Schnittstelle und leerem Inhalt, Testhaken, Abschnitte in Texten und Styles);
  [SRT-012](../../springreiten-trainer/tasks/SRT-012-web-bedienungs-tipps.md)
  (Bedienungs-Tipps); STA-021 („Zum Stall", „Zurück" aus der Parcours-Auswahl); STA-022 (Einzüge
  nach den Tipps)
- Nachfolger: STA-024 (Gesamt-Prüfung)
- Verwandt: STA-003 (Navigation), STA-006 (Klang), STA-007 (Speicherfeld des Merkers), STA-018 bis
  STA-020 (Auswahlen, die den ?-Button ersetzen)
- Button-Farben: [SRT-010](../../springreiten-trainer/tasks/SRT-010-web-button-farben.md)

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: Ticket-Gate 2026-12-08 grün; Smartphone-Varianten H16/M6 per Prüf-Skript `variant-check.mjs` nachgestellt, grün)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: Ticket-Gate 2026-12-08 grün – Lint, Format, Unit-Tests, Build, Smoke colors.spec.js, help.spec.js, stable-help.spec.js; 2 Review-Runden durch frische Opus-Reviewer (Code, Standards, Optik), danach 0 blocker/major offen)
- [x] Konzept/Doku nachgezogen (Nachweis: SRT-Konzept Regel 56, Architektur-Absatz STA-023, Mini-Spec `docs/specs/pferdestall/STA-023-stall-tipps.md`)
- [ ] PR/MR gemerged

## Offene Punkte
- 2026-12-08 (Umsetzung): Die Smartphone-Prüfungen H16 und M6 (568 × 320, Tag `@variant`) laufen lokal nicht,
  sondern erst in der CI auf GitHub. – nur in der CI prüfbar (`@variant`, GitHub), siehe Abnahme-Liste
- 2026-12-08 (Umsetzung): Der ?-Button trägt als Symbol einen gezeichneten Ring um das „?" (eigenes `svg` in
  `stable-help.js`), weil `stable.spec.js` an jedem Stall-Button ein Symbol verlangt; Änderung steht in Mini-Spec und
  Architektur. Ob der Ring gefällt, entscheidet Zoe am Tablet. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~2026-12-08 (Review 1): Der Kamerawechsel beim Öffnen der Tipps in der Nahansicht (Flur-Kamera hinter dem Schleier, dann zurück) kommt aus `stable-screen.js` (STA-016a: `close = ['close','rideChoice','editor']` ohne `help` mit Rückkehr `close`); Folge-Punkt für STA-016a/STA-024.~~ erledigt 2026-12-09 (Nachweis: Unit-Test `stable-screen.test.js` „the tips opened from the close view keep the close camera“; `present()` nutzt die Rückkehr-Ansicht der Tipps).
- ~~2026-12-08 (Review 1): Smartphone, mittel oder kleiner: schmale Textspalten und teils abgeschnittene Zeilen im Abschnitt „Stall“ (568 × 320); die zwei Umschalter stehen in EN in einer Zeile ohne Beschriftung und wirken wie eine Gruppe.~~ erledigt 2026-12-09 (Nachweis: `help.css` (unter 600 px Breite eine Spalte, Beschriftung der Umschalter bleibt sichtbar))
- ~~2026-12-08 (Review 1): Der Kommentar in `tests/smoke/stable.spec.js` (Zeile 575) verweist noch auf das gelöschte `stable-release2.spec.js`; die Datei darf dieses Ticket nicht ändern; STA-024 räumt auf.~~ erledigt vor 2026-12-09 (Nachweis: kein Verweis auf `stable-release2.spec.js` mehr in `tests/` und `src/`)
- Optik (Größe der Symbole, Umbruch der Zeilen auf dem Smartphone, Schleier hinter den Tipps): Abnahme durch Zoe am echten Gerät. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste

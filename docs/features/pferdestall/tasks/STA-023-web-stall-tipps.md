---
id: STA-023
title: Stall-Tipps – eigener Abschnitt, ?-Button, Umschalter
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016, SRT-012]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05), Regel 37. Der Stall wird anders
bedient als das Reiten: Boxen wechseln, nah an ein Pferd herangehen, Werkzeug oder Futter ziehen
oder antippen. Das Kind soll das beim ersten Besuch erfahren und jederzeit nachschauen können.

Welle 4 laut Architektur (PR „Stall"). Für das Kind sichtbar.

Ist (nach STA-016 und SRT-012):
- Die Bedienungs-Tipps sind eine Übersicht zum Reiten. Sie erscheint beim ersten Start von selbst
  und lässt sich über das Hauptmenü und das Pausemenü öffnen. Sie hat einen Merker („Verstanden").
- Der Stall hat keine Tipps. Gasse und Nahansicht halten den Platz für den ?-Button frei, zeigen ihn
  aber nicht.
- Der Stall führt beim Öffnen direkt zum Ziel des Einstiegs. Die Navigation (STA-003) kennt den
  Schritt „Tipps" und den Weg über den ?-Button schon; das Speicherfeld für den eigenen Merker gibt
  es seit STA-007.

Soll:

| Geöffnet | Zeigt | Umschalter „Reiten"/„Stall" | „Verstanden" führt |
| --- | --- | --- | --- |
| von selbst beim Öffnen des Stalls, solange der Abschnitt „Stall" noch nie mit „Verstanden" geschlossen wurde | nur den Abschnitt „Stall" | nein | weiter in der Einstiegs-Reihenfolge (Einzüge, dann Ziel) |
| über den ?-Button in Gasse oder Nahansicht | nur den Abschnitt „Stall" | nein | zurück in dieselbe Ansicht |
| über „Bedienungs-Tipps" im Hauptmenü | Übersicht zum Reiten und Abschnitt „Stall" | ja | ins Hauptmenü (wie bisher) |
| beim ersten Start und aus dem Pausemenü | nur das Reiten (wie bisher) | nein | wie bisher |

## Ziel
Das Kind weiß beim ersten Stallbesuch, wie es den Stall bedient, und kann die Stall-Tipps jederzeit
über den ?-Button oder das Hauptmenü wieder ansehen.

## Scope
- In:
  - Regel 37: eigener Abschnitt „Stall" der Bedienungs-Tipps mit eigenem Merker; erscheint von
    selbst beim Öffnen des Stalls; ?-Button in Gasse und Nahansicht; Umschalter „Reiten"/„Stall" in
    der Übersicht aus dem Hauptmenü.
  - Regel 8 (Teil): Schritt 1 der Einstiegs-Reihenfolge.
  - Regel 35 (Teil): Stall-Atmosphäre statt Musik in den Stall-Tipps, wenn sie aus dem Stall
    geöffnet werden.
  - Regel 36 (Teil): Größe und Platz des ?-Buttons.
  - Regel 32 (Teil): Der Merker des Abschnitts „Stall" wird gespeichert und zählt zu den
    Einstellungen.
  - Module laut Architektur:
    - `src/adapters/ui/screens/help/help-panel.js` (aus `controls-help.js` herausgelöst): zeigt den
      Abschnitt `ride` oder `stable`.
    - `src/adapters/ui/screens/help-content.js`: Zeilen des Abschnitts „Stall" je Eingabeart.
    - `src/application/help-sections.js`: welcher Abschnitt und welcher Umschalter je Herkunft
      (erster Start, Hauptmenü, Pausemenü, Stall).
    - Stall-Bildschirm: Ansicht `help` (von selbst über `enterStable` mit `facts.helpSeen`, über den
      ?-Button mit `helpOpen`; `helpDone` mit dem Effekt `markHelpSeen`), ?-Button im HUD von Gasse
      und Nahansicht; eigenes Modul plus eine Registrierzeile in `stable-screen.js`.
    - Merker `settings.stableHelpSeen` (Feld aus STA-007) lesen und setzen.
    - Texte `help.section.{ride,stable}` und `help.stable.*` (Deutsch und Englisch).
  - SRT-Konzept anpassen: Regel 56 (Abschnitt „Stall" mit eigenem Merker und Umschalter).
- Out:
  - Navigations-Logik für den Schritt „Tipps" und den Rückweg nach dem ?-Button (Regeln 8, 37):
    STA-003. Dieses Ticket bindet sie an.
  - Speicherfeld des Merkers im Spielstand (Regel 32): STA-007. Dieses Ticket liest und setzt den
    Merker.
  - Schritt 2 der Einstiegs-Reihenfolge (Einzüge, Regeln 8, 26): STA-022.
  - Gasse, Nahansicht und ihr Layout mit freiem Platz für den ?-Button (Regeln 4, 6, 36): STA-016.
  - Stall-Atmosphäre als Klang (Regel 35): STA-006; in Gasse und Nahansicht: STA-016.
  - Inhalt und Verhalten der Übersicht zum Reiten (SRT-Regel 56): bleibt wie in SRT-012.
  - Die Bedienung selbst (Pfeile, Antippen, Ziehen, Streicheln, „Reiten"): STA-014, STA-016,
    STA-018 bis STA-021.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabellen und der Abschnitt „Oberfläche" der
Architektur. Der Abschnitt „Stall" sieht aus wie die bestehende Übersicht zum Reiten: Überschrift,
Umschalter der Eingabeart, Liste aus Zeilen „Symbol bzw. Tastenkappe und kurzer Text", unten
„Verstanden".

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| Abschnitt „Stall", von selbst beim Öffnen des Stalls | Überschrift, Umschalter der Eingabeart (aktuelle vorgewählt), Zeilen des Abschnitts, „Verstanden". Kein Umschalter „Reiten"/„Stall" | „Verstanden" grün, mindestens 44 × 44 Pixel. Keine Musik, Stall-Atmosphäre |
| Abschnitt „Stall", über den ?-Button | wie oben | wie oben |
| Gasse und Nahansicht | ?-Button neben „Zurück" bzw. an dem Platz, den STA-016 frei hält | ?-Button hell mit Rahmen (zurückhaltender Button), mindestens 44 × 44 Pixel; verdeckt keine Körperstelle, nicht das Maul, die Tränke oder die Box |
| Nahansicht mit offener Auswahl oder laufendem Ablauf | der ?-Button ist dort nicht bedienbar (ausgegraut oder ausgeblendet): Die Navigation aus STA-003 öffnet dort keine Tipps | Das Konzept regelt diesen Fall nicht; maßgeblich ist die Übergangstabelle der Architektur |
| „Aussehen/Name", Wahl nach „Reiten", Einzug | kein ?-Button | Regel 37 nennt den ?-Button nur für Gasse und Nahansicht |
| Übersicht aus dem Hauptmenü | Umschalter „Reiten"/„Stall", Umschalter der Eingabeart, Zeilen des gewählten Abschnitts, „Verstanden" | Umschalter wie der bestehende Umschalter der Eingabeart, gewählter Wert nicht nur an der Farbe erkennbar. Vorschlag: „Reiten" ist vorgewählt, weil die Übersicht bisher das Reiten zeigt (das Konzept legt die Vorauswahl nicht fest). Menü-Melodie wie bisher |
| Übersicht beim ersten Start und aus dem Pausemenü | wie bisher: nur das Reiten, kein Umschalter „Reiten"/„Stall" | unverändert |
| 568 × 320 Pixel im Querformat | „Verstanden" und alle Umschalter ohne Scrollen sichtbar | wie die bestehende Übersicht |

Zeilen des Abschnitts „Stall" (Inhalt nach Regel 37 und dem Abschnitt „Plattform-Ausprägungen" des
Konzepts; die Texte werden kurz formuliert, für eine 3. Klasse lesbar):

| Thema | Tastatur/Maus | Touch |
| --- | --- | --- |
| Boxen wechseln | Pfeil-Buttons oder Pfeiltasten ← → | Pfeil-Buttons |
| Nahansicht öffnen | Box anklicken oder Enter | Box antippen |
| Werkzeug bzw. Futter | mit der Maus zum Pferd ziehen; oder anklicken, dann die Stelle anklicken | mit dem Finger zum Pferd ziehen; oder antippen, dann die Stelle antippen |
| Streicheln | mit der Maus über Hals und Schulter ziehen oder dort klicken; oder Button „Streicheln" | mit dem Finger über Hals und Schulter streichen oder dort tippen; oder Button „Streicheln" |
| Reiten | Button „Reiten", dann „Freier Modus" oder „Parcours" | wie Tastatur/Maus |

## Akzeptanzkriterien
### Abschnitt „Stall"
- [ ] Die Bedienungs-Tipps haben einen eigenen Abschnitt „Stall". Er erklärt genau diese fünf
  Themen: Boxen wechseln, Nahansicht öffnen, Werkzeug bzw. Futter ziehen oder antippen, streicheln,
  Reiten (Regel 37).
- [ ] Jede Zeile besteht aus einem Symbol (am PC bei Tasten: Tastenkappen) und einem kurzen Text
  (Regel 37).
- [ ] Der Abschnitt zeigt die Bedienung der aktuellen Eingabeart: Ist der Touch-Modus aktiv, ist
  Touch vorgewählt, sonst Tastatur/Maus (Regel 37).
- [ ] Ein Umschalter zeigt die Bedienung der anderen Eingabeart und wieder zurück, wie in der
  Übersicht zum Reiten (Regel 37, SRT-Regel 56).
- [ ] Für Tastatur/Maus nennt der Abschnitt: Pfeil-Buttons oder Pfeiltasten zum Wechseln der Boxen,
  Box anklicken oder Enter für die Nahansicht, Ziehen mit der Maus oder Anklicken und dann die
  Stelle (Regel 37).
- [ ] Für Touch nennt der Abschnitt: Pfeil-Buttons zum Wechseln der Boxen, Box antippen für die
  Nahansicht, Ziehen mit dem Finger oder Antippen und dann die Stelle (Regel 37).
- [ ] Alle Texte des Abschnitts gibt es auf Deutsch und Englisch; sie erscheinen in der
  eingestellten Sprache (Regel 37, SRT-Regel 6).

### Von selbst beim Öffnen des Stalls
- [ ] Öffnet das Kind den Stall und hat den Abschnitt „Stall" noch nie mit „Verstanden" geschlossen,
  erscheint der Abschnitt von selbst, vor allem anderen (Regeln 8, 37).
- [ ] Das gilt bei jedem der drei Einstiege: über das Hauptmenü, über „Zum Stall" und über „Zurück"
  aus der Parcours-Auswahl (Regel 8).
- [ ] Dabei erscheint nur der Abschnitt „Stall": nicht die Übersicht zum Reiten und kein Umschalter
  „Reiten"/„Stall" (Regel 37).
- [ ] Stehen auch Einzüge an, erscheint der Abschnitt vor dem ersten Einzug. Nach „Verstanden"
  folgen die Einzüge und danach das Ziel des Einstiegs (Regel 8).
- [ ] Stehen keine Einzüge an, folgt nach „Verstanden" das Ziel des Einstiegs: über das Hauptmenü
  die Gasse vor der Box des gewählten Pferdes, sonst die Nahansicht des gewählten Pferdes (Regel 8).
- [ ] Nach „Verstanden" erscheint der Abschnitt beim Öffnen des Stalls nicht mehr von selbst, auch
  nicht nach dem Neuladen der Seite (Regeln 32, 37).
- [ ] Wird die App geschlossen oder neu geladen, ohne dass „Verstanden" getippt wurde, erscheint der
  Abschnitt beim nächsten Öffnen des Stalls wieder von selbst (Regel 37).
- [ ] Der Abschnitt erscheint beim ersten Öffnen des Stalls auch dann von selbst, wenn die Übersicht
  zum Reiten längst mit „Verstanden" geschlossen wurde, z. B. bei einem bestehenden Spielstand
  (Regel 37).

### ?-Button
- [ ] Gasse und Nahansicht zeigen einen ?-Button (Regel 37).
- [ ] Der ?-Button öffnet nur den Abschnitt „Stall": nicht die Übersicht zum Reiten und kein
  Umschalter „Reiten"/„Stall" (Regel 37).
- [ ] Nach „Verstanden" ist das Kind wieder in der Ansicht, aus der es den Abschnitt geöffnet hat:
  in der Gasse vor derselben Box bzw. in der Nahansicht desselben Pferdes (Regel 37).
- [ ] Der ?-Button ist mindestens 44 × 44 Pixel groß (Regel 36).
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat ist der ?-Button nicht verdeckt und verdeckt
  selbst keinen anderen Button, keine Körperstelle aus Regel 19, nicht das Maul, nicht die Tränke
  und nicht die Box; das gilt für Pferd und Pony (Regel 36).

### Übersicht aus dem Hauptmenü, beim ersten Start und aus der Pause
- [ ] Die Übersicht, die über „Bedienungs-Tipps" im Hauptmenü geöffnet wird, hat einen Umschalter
  „Reiten"/„Stall" (Regel 37).
- [ ] Mit dem Umschalter auf „Stall" zeigt sie den Abschnitt „Stall" mit demselben Inhalt wie im
  Stall; mit dem Umschalter auf „Reiten" zeigt sie die Übersicht zum Reiten (Regel 37).
- [ ] Beim ersten Start zeigt die Übersicht wie bisher nur das Reiten, ohne Umschalter
  „Reiten"/„Stall" (Regel 37, SRT-Regel 56).
- [ ] Aus dem Pausemenü geöffnet zeigt die Übersicht wie bisher nur das Reiten, ohne Umschalter
  „Reiten"/„Stall"; „Verstanden" führt zurück in die Pause (Regel 37, SRT-Regel 56).
- [ ] Die Übersicht zum Reiten hat denselben Inhalt wie bisher (SRT-Regel 56).

### Merker
- [ ] „Verstanden" im Abschnitt „Stall" setzt nur den Merker des Abschnitts „Stall", egal von wo der
  Abschnitt geöffnet wurde: von selbst, über den ?-Button oder über das Hauptmenü mit dem Umschalter
  auf „Stall" (Regel 37).
- [ ] Beispiel: Schließt das Kind den Abschnitt „Stall" im Hauptmenü mit „Verstanden", bevor es den
  Stall zum ersten Mal öffnet, erscheint der Abschnitt beim ersten Öffnen des Stalls nicht von
  selbst (Regel 37).
- [ ] „Verstanden" in der Übersicht zum Reiten setzt nur deren Merker: Der Abschnitt „Stall"
  erscheint danach beim ersten Öffnen des Stalls trotzdem von selbst (Regel 37).
- [ ] Der Merker des Abschnitts „Stall" zählt zu den Einstellungen: „Fortschritt löschen" lässt ihn
  unverändert (Regeln 32, 33).

### Klang, Farben, Größen
- [ ] Wird der Abschnitt „Stall" aus dem Stall geöffnet (von selbst oder über den ?-Button), läuft
  keine Musik; die Stall-Atmosphäre ist zu hören (Regel 35).
- [ ] In der Übersicht aus dem Hauptmenü läuft die Menü-Melodie wie bisher, auch mit dem Umschalter
  auf „Stall" (Regel 35, SRT-Regel 51).
- [ ] „Verstanden" ist grün, und kein Button der Tipps ist rot. Der gewählte Wert jedes Umschalters
  ist nicht nur an der Farbe erkennbar (SRT-Regel 57).
- [ ] „Verstanden" und alle Umschalter sind mindestens 44 × 44 Pixel groß. Bis hinunter zu 568 × 320
  Pixeln im Querformat ist keiner dieser Buttons verdeckt, und keiner braucht Scrollen; das gilt im
  Stall und in der Übersicht aus dem Hauptmenü (Regel 36, SRT-Regel 10).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 8, 32, 33, 35, 36, 37; Abschnitt
  „Plattform-Ausprägungen"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 10, 51, 56, 57. Dieses Ticket passt dort an: Regel 56 (siehe Scope).
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" (Tipps, HUD von Gasse und Nahansicht), „Anwendungs-Dienste"
  („stable-flow.js (rein)" mit den Zeilen `help` der Übergangstabelle und „Einstieg (R8)"),
  „Schichten und neue Module" (`help-sections.js`, `help-panel.js`), „Datenformat"
  (`settings.stableHelpSeen`), „i18n"
- Vorgänger: STA-016 (Stall-Bildschirm);
  [SRT-012](../../springreiten-trainer/tasks/SRT-012-web-bedienungs-tipps.md) (Bedienungs-Tipps)
- Verwandt: STA-003 (Navigation), STA-006 (Klang), STA-007 (Speicherfeld des Merkers), STA-022
  (Einzüge nach den Tipps)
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
- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

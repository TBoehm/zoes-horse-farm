---
id: STA-019
title: Putzen – sechs Werkzeuge, Schmutz fällt ab
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016, STA-010, STA-011, STA-014]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Nach dem Reiten ist das Pferd
schmutzig. Das Kind putzt es mit den sechs Werkzeugen aus dem echten Putzkasten, in der Reihenfolge,
die es aus dem Reitstall kennt.

Welle 4 laut Architektur (PR „Stall"). Für das Kind sichtbar.

Ist (nach STA-016): Der Button „Putzen" der Nahansicht öffnet eine leere Auswahl mit „Zurück". Die
Bausteine sind vorhanden, aber nicht verbunden: Putz-Fortschritt je Werkzeug und Körperstelle
(STA-002), Speichern (STA-007), Geräusche (STA-006), Schmutz je Körperstelle und Decke (STA-010),
Huf geben und Reaktionen als Bewegung (STA-011), Treffer der Körperstellen und Erkennung eines
Strichs (STA-014).

Soll: Die Auswahl „Putzen" zeigt die sechs Werkzeuge. Das Kind wischt über das Pferd oder tippt die
Stellen an; der Schmutz fällt Stelle für Stelle ab, bis das Pferd sauber ist.

## Ziel
Das Kind putzt sein Pferd wie im echten Stall und sieht und hört bei jedem Strich, wie es sauberer
wird.

## Scope
- In:
  - Regel 19: sechs Werkzeuge, Reihenfolge als Vorschlag, Körperstellen je Werkzeug, Striche je
    Stelle, „fertig" je Werkzeug, Dauer eines vollständigen Putzens.
  - Regel 20 (Teil): In der Auswahl ist ein Werkzeug statt der Hand gewählt; die Hand ist beim
    Öffnen und nach dem Schließen gewählt.
  - Regel 22 (Teil): Striegel und Kardätsche nehmen die Decke ab.
  - Regel 23: Antippen einer Körperstelle macht sie für das gewählte Werkzeug ganz fertig.
  - Regeln 16, 17 für Sauberkeit: freundliche Reaktion beim sauberen Pferd, zufriedene Reaktion
    beim letzten Bedürfnis.
  - Regel 34 (Teil): Bürsten und abfallender Schmutz sind zu hören.
  - Regel 32 (Teil) und Grenzfall „Pflege abgebrochen": Der Teilfortschritt bleibt.
  - Module laut Architektur: eigenes Modul `src/adapters/ui/screens/stable/groom-selection.js`,
    angemeldet in `selections.js`; Pflege über `careFor` (`groomStroke`, `groomSpot`) aus
    `src/application/stable-service.js`; Anzeige aus `toolsDone`, `suggestedTool` und `spotDirt` des
    Lesemodells; Reaktion über `reactions.js` auf Bewegung (`emote`, `setCare` mit `hoof`: Das Pferd
    hebt beim Hufkratzer den Huf), Optik (`setLook`), Staub (`burst('dust')`) und Klang (`brush`,
    `dirtFall`); Striche aus `input/stroke-gesture.js`; gewähltes Werkzeug am Zeiger über
    `drag-ghost.js`.
- Out:
  - Regeln des Putz-Fortschritts (Stelle fertig, Werkzeug fertig, Vorschlag, „versorgt"): STA-002.
    Speichern: STA-007.
  - Wann Sauberkeit offen wird und ein Teilfortschritt verfällt (Regel 14): STA-002, STA-008.
  - Aussehen des Schmutzes je Körperstelle, glänzendes Fell, Decke am Pferd (Regeln 15, 17, 22):
    STA-010. Huf geben und Reaktionen als Bewegung: STA-011. Die Klänge selbst (Regel 34): STA-006.
  - Treffer der Körperstellen (auch abgewandte Beine und Hufe) und was als Strich zählt (Regel 19):
    STA-014.
  - Sieben Buttons, Bedürfnis-Symbole, Streicheln mit Hand und Button (Regeln 6, 15, 20): STA-016.
  - Decke auflegen und abnehmen, Decke ab beim Abspritzen (Regel 22): STA-020. Decke ab zu Beginn
    jeder Reiteinheit (Regel 22): STA-008.
  - Einblendung „neues Pferd", wenn der Versorgt-Zähler eine Einzugs-Bedingung erfüllt (Regeln 24,
    26): STA-022.
  - Füttern und Tränken: STA-018.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle und der Abschnitt „Oberfläche" der
Architektur. Symbole sind Inline-Grafiken mit kurzer Beschriftung. Ein Button kann drei Dinge
zeigen, die sich klar unterscheiden müssen: Vorschlag, gewählt, fertig.

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| Auswahl „Putzen" offen, nichts gewählt | sechs Buttons in dieser Reihenfolge: Striegel, Wurzelbürste, Kardätsche, Schwamm, Mähnenkamm, Hufkratzer; dazu „Zurück". Sie ersetzen die sieben Buttons und die Pfeile. Die Hand ist gewählt. | Werkzeug-Buttons mindestens 64 × 64 Pixel mit sichtbarem Abstand. „Zurück" hell mit Rahmen, mindestens 44 × 44 Pixel. |
| Vorschlag | das nächste nicht fertige Werkzeug der Reihenfolge ist hervorgehoben | Hervorhebung nicht nur über Farbe (zum Beispiel Rahmen oder Pfeil); sie sieht anders aus als „gewählt" |
| Werkzeug gewählt | der Button ist als gewählt markiert; das Werkzeug folgt dem Zeiger | Markierung nicht nur über Farbe |
| Strich an einer Stelle des Werkzeugs | Schmutz fällt ab (Staub), die Stelle zeigt weniger Schmutz | |
| Antippen einer Stelle des Werkzeugs | das Spiel führt die Striche an dieser Stelle selbst aus | |
| Hufkratzer an einem Huf | das Pferd hebt diesen Huf (Bewegung aus STA-011) | |
| Werkzeug fertig | Zeichen „fertig" am Button | Zeichen mit eigener Form (zum Beispiel Haken), nicht nur Farbe |
| Pferd sauber | alle sechs Buttons zeigen „fertig", keiner ist hervorgehoben; Putzen zeigt eine kurze freundliche Reaktion | Texte neutral-freundlich (Regel 15) |
| Decke aufgelegt, Striegel oder Kardätsche benutzt | die Decke wird abgenommen | |
| 568 × 320 Pixel im Querformat | alle Buttons ohne Scrollen sichtbar; alle Körperstellen frei | Passen die Buttons nicht in eine Leiste, stehen sie in zwei Reihen bzw. Spalten |

## Akzeptanzkriterien
### Auswahl und Werkzeuge
- [ ] Die Auswahl „Putzen" zeigt 6 Werkzeuge in dieser Reihenfolge: Striegel, Wurzelbürste,
  Kardätsche, Schwamm, Mähnenkamm, Hufkratzer (Regel 19).
- [ ] Das Öffnen der Auswahl wählt noch nichts: Die Hand ist gewählt, bis das Kind ein Werkzeug
  antippt (Regel 20).
- [ ] Das nächste Werkzeug der Reihenfolge, das noch nicht fertig ist, ist als Vorschlag
  hervorgehoben. Die Hervorhebung wählt das Werkzeug nicht (Regeln 19, 20).
- [ ] Ein Tipp auf ein Werkzeug wählt es. Das gewählte Werkzeug ist erkennbar markiert und bleibt
  gewählt, bis das Kind ein anderes wählt oder die Auswahl schließt (Regel 20).
- [ ] Das Kind kann jedes Werkzeug jederzeit wählen und benutzen, auch gegen die vorgeschlagene
  Reihenfolge. Das wird nicht bestraft: Kein Fortschritt geht verloren, und es gibt keine tadelnde
  Meldung (Regel 19).
- [ ] „Zurück" (am PC auch Esc) schließt die Auswahl und führt in die Nahansicht; danach ist wieder
  die Hand gewählt (Regeln 7, 20).

### Putzen
- [ ] Jedes Werkzeug wirkt nur an seinen Körperstellen: Striegel und Kardätsche an Hals und Schulter,
  Rücken und Bauch, Kruppe; Wurzelbürste an den vier Beinen; Schwamm am Kopf; Mähnenkamm an Mähne und
  Schweif; Hufkratzer an den vier Hufen (Regel 19).
- [ ] Wischt das Kind mit dem gewählten Werkzeug über eine seiner Stellen, die noch nicht fertig ist,
  fällt dort Schmutz sichtbar ab, und die Stelle zeigt danach weniger Schmutz (Regel 19).
- [ ] Dabei sind das Bürsten und der abfallende Schmutz zu hören; beide Geräusche folgen Lautstärke
  und Stumm der Effekte (Regeln 19, 34).
- [ ] Eine Körperstelle ist für ein Werkzeug fertig, wenn es dort die feste Zahl Striche ausgeführt
  hat (Richtwert 3 Striche je Stelle); weitere Striche dort lassen keinen Schmutz mehr abfallen.
  Beispiel: Der Schwamm hat nur den Kopf als Stelle und zeigt nach dieser Zahl Striche am Kopf
  „fertig" (Regel 19).
- [ ] Ohne Ziehen: Tippt das Kind mit gewähltem Werkzeug eine seiner Stellen an, führt das Spiel dort
  alle Striche selbst aus, und die Stelle ist für dieses Werkzeug ganz fertig (Regel 23).
- [ ] Am PC geht das Putzen allein mit der Maus, durch Ziehen oder durch Anklicken (Regel 23).
- [ ] Hat ein Werkzeug alle seine Stellen fertig bearbeitet, zeigt sein Button „fertig"; vorher nicht
  (Regel 19).
- [ ] Sauberkeit ist erfüllt, sobald alle 6 Werkzeuge alle ihre Stellen fertig bearbeitet haben: Das
  Symbol für Sauberkeit verschwindet aus der Nahansicht, und am Pferd sind keine Schmutzflecken mehr
  zu sehen. Solange ein Werkzeug nicht fertig ist, bleibt Sauberkeit offen (Regeln 15, 19).
- [ ] Alle Körperstellen aus Regel 19 sind in der Nahansicht erreichbar, ohne das Pferd zu drehen,
  bei Pferd und Pony (Regel 19).
- [ ] Ein vollständiges Putzen eines Pferdes mit offener Sauberkeit (alle 6 Werkzeuge, alle Stellen)
  ist nur mit Ziehen in höchstens etwa 2 Minuten zu schaffen (Regel 19).
- [ ] Dasselbe Putzen ist nur mit Antippen in höchstens etwa 1 Minute zu schaffen (Regeln 19, 23).

### Sauberes Pferd, letztes Bedürfnis, Decke
- [ ] Ist Sauberkeit nicht offen (zum Beispiel bei einem neuen, noch nie gerittenen Pferd), sind alle
  Werkzeuge wählbar und benutzbar. Das Pferd reagiert dann freundlich (zeigt, dass es schon sauber
  ist), und kein Bedürfnis ändert sich (Regel 16).
- [ ] Erfüllt das Putzen das letzte offene Bedürfnis des Pferdes, reagiert es sichtbar zufrieden
  (Ohren entspannt, Schnauben, glänzendes Fell, Wiehern), und der Versorgt-Zähler steigt um genau 1
  (Regeln 17, 24).
- [ ] Trägt das Pferd eine Decke und benutzt das Kind Striegel oder Kardätsche am Pferd (Strich oder
  Antippen), wird die Decke automatisch abgenommen. Das gilt auch, wenn Sauberkeit nicht offen ist
  (Regeln 16, 22).
- [ ] Wurzelbürste, Schwamm, Mähnenkamm und Hufkratzer nehmen die Decke nicht ab (Regel 22).

### Stand behalten
- [ ] Jeder Fortschritt ist sofort gespeichert. Schließt das Kind mitten im Putzen die Auswahl,
  verlässt es die Nahansicht oder den Stall oder lädt es die Seite neu, bleibt der erreichte Stand:
  Fertige Werkzeuge zeigen weiter „fertig", fertige Körperstellen bleiben fertig, und der Schmutz
  sieht aus wie vorher (Regel 32).
- [ ] Der Stand gilt je Pferd: Putzen an einem Pferd ändert kein anderes Pferd (Regel 32).

### Texte und Größen
- [ ] Alle Texte der Auswahl und der Reaktionen sind neutral-freundlich, nie traurig, vorwurfsvoll
  oder drängend; es gibt sie auf Deutsch und Englisch (Regel 15, SRT-Regel 6).
- [ ] Die sechs Werkzeug-Buttons sind mindestens 64 × 64 Pixel groß und haben sichtbaren Abstand.
  „Zurück" ist mindestens 44 × 44 Pixel groß und sieht aus wie im übrigen Spiel (Regel 36,
  SRT-Regel 57).
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat ist bei offener Auswahl kein Button verdeckt,
  keiner braucht Scrollen, und keine Körperstelle aus Regel 19 ist von Buttons verdeckt (Regel 36).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 7, 15, 16, 17, 19, 20, 22, 23, 24, 32, 34, 36;
  Grenzfall „Pflege abgebrochen"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 57. Dieses Ticket ändert das SRT-Konzept nicht.
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche", „Fachlogik" (grooming.js, Tabelle „Reaktionen", Spielwerte mit
  Richtwert-Prüfung zu Regel 19), „Anwendungs-Dienste" (stable-service.js, stable-flow.js), „3D"
  (Stall-Szene, Pferd), „Klang"
- Vorgänger: STA-016 (Stall-Bildschirm), STA-010 (Pflege-Optik), STA-011 (Pflege-Bewegung), STA-014
  (Zeigen und Wischen)
- Verwandt: STA-002 (Fachlogik), STA-006 (Klang), STA-007 (Spielstand), STA-020 (Decke), STA-022
  (neue Pferde)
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

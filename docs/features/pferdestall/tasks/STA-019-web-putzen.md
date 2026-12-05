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

Welle 4 laut Architektur (PR „Stall"), parallel zu STA-018, STA-020 und STA-021. Für das Kind
sichtbar.

Ist (nach STA-016): Der Button „Putzen" der Nahansicht öffnet eine leere Auswahl mit „Zurück". Die
Bausteine sind vorhanden, aber nicht verbunden:
- Putz-Fortschritt je Werkzeug und Körperstelle (STA-002), Speichern (STA-007), Geräusche (STA-006).
- Schmutz je Körperstelle, Decke und Glanz des Fells (STA-010); Huf geben und Reaktionen als
  Bewegung (STA-011).
- Der Bestand steuert die Szene: Das Pferd zeigt seinen Schmutz schon beim Öffnen des Stalls
  (STA-013).
- Treffer der Körperstellen, Erkennung eines Strichs, Ziehen ab Button oder im Bild (STA-014).
- Symbol am Zeiger, das beim Antippen die Bewegung selbst ausführt, und Zuordnung jeder Reaktion zu
  Bewegung, Geräusch und Text (STA-016).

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
  - Regel 23: Antippen einer Körperstelle macht sie für das gewählte Werkzeug ganz fertig; Ziehen ab
    dem Button des Werkzeugs oder, wenn es schon gewählt ist, direkt im Bild; ein neuer Tipp wirkt
    sofort.
  - Regeln 16, 17 für Sauberkeit: freundliche Reaktion beim sauberen Pferd, zufriedene Reaktion
    beim letzten Bedürfnis.
  - Regel 24: Der Versorgt-Zähler steigt, wenn das Putzen das letzte offene Bedürfnis erfüllt.
  - Regel 34 (Teil): Bürsten und abfallender Schmutz sind zu hören.
  - Regel 32 (Teil) und Grenzfall „Pflege abgebrochen": Der Teilfortschritt bleibt.
  - Module laut Architektur: eigenes Modul `src/adapters/ui/screens/stable/groom-selection.js`,
    angemeldet mit einer Zeile in `selections.js`; Pflege über `careFor` (`groomStroke`,
    `groomSpot`) aus `src/application/stable-service.js`; Anzeige aus `toolsDone`, `suggestedTool`
    und `spotDirt` des Lesemodells; Reaktion über `reactions.js` (STA-016) auf Bewegung (`emote`),
    Staub (`burst('dust')`) und Klang (`brush`, `dirtFall`); meldet `careFor` `cared`, folgt die
    zufriedene Reaktion (`emote('content')`, löst den Glanz mit aus).
  - Nach jeder Aktion bekommt die Szene den neuen Bestand (`setRoster`): Schmutz je Körperstelle und
    Decke folgen daraus (STA-013, Optik STA-010).
  - Zeiger: Striche aus `input/stroke-gesture.js`; die Werkzeug-Buttons sind Startpunkt eines
    Ziehens (`input/pointer-surface.js`, STA-014); das gewählte Werkzeug folgt dem Zeiger über
    `drag-ghost.js` (STA-016). Beim Antippen führt das Symbol die Striche an der Stelle selbst aus
    (`TUNING.stable.autoStrokeS` je Strich); ein neuer Tipp lässt die Bewegung zur neuen Stelle
    springen, ohne Warteschlange.
  - Darstellung „Huf heben": Beim Hufkratzer hebt das Pferd den Huf (`setCare` mit `hoof`, Bewegung
    aus STA-011). Dafür gibt es kein eigenes Akzeptanzkriterium; Regel 19 verlangt es nicht.
  - Nachweis der Dauer (Regel 19): Unit-Test der Rechnung mit `TUNING.stable.strokesPerSpot` und
    `TUNING.stable.autoStrokeS`. Die Annahmen der Rechnung stehen als Konstanten im Test, nicht in
    den Spielwerten: 2 Sekunden je Strich beim Ziehen, 2 Sekunden je Werkzeug-Wechsel, 1 Sekunde je
    Tipp. Dazu ein Durchlauf nur mit Antippen mit Zeitmessung in `tests/smoke/stable.spec.js`.
  - Beschriftungen der sechs Werkzeuge (`stable.item.*`, DE und EN).
- Out:
  - Regeln des Putz-Fortschritts (Stelle fertig, Werkzeug fertig, Vorschlag, „versorgt"): STA-002.
    Speichern: STA-007.
  - Wann Sauberkeit offen wird und ein Teilfortschritt verfällt (Regel 14): STA-002, STA-008.
  - Aussehen des Schmutzes je Körperstelle und der Decke am Pferd (Regeln 15, 22): STA-010.
    Glänzendes Fell (Regel 17): Darstellung STA-010, ausgelöst mit der zufriedenen Reaktion aus
    STA-011. Schmutz und Decke aus dem Bestand setzen, auch beim Öffnen des Stalls (Regel 15):
    STA-013. Huf geben und Reaktionen als Bewegung: STA-011. Die Klänge selbst (Regel 34): STA-006.
  - Treffer der Körperstellen (auch abgewandte Beine und Hufe); was als Strich zählt (hin und her
    zählt je Mindest-Weg einen weiteren Strich); Ziehen ab Button oder im Bild; abgebrochener
    Zeiger, zweiter Finger, Loslassen außerhalb des Bildes (Regeln 19, 23): STA-014.
  - Sieben Buttons, Bedürfnis-Symbole, Streicheln mit Hand und Button, Symbol am Zeiger, Zuordnung
    Reaktion zu Bewegung, Geräusch und Text, ausgeblendete Vorderwand in der Nahansicht (Regeln 6,
    15, 20): STA-016.
  - Kein ?-Button bei offener Auswahl (Regeln 6, 37): STA-023.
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
| Auswahl „Putzen" offen, nichts gewählt | sechs Buttons in dieser Reihenfolge: Striegel, Wurzelbürste, Kardätsche, Schwamm, Mähnenkamm, Hufkratzer; dazu „Zurück". Sie ersetzen die sieben Buttons, die Pfeile und den ?-Button (kommt mit STA-023). Die Hand ist gewählt. | Werkzeug-Buttons mindestens 64 × 64 Pixel mit sichtbarem Abstand. „Zurück" hell mit Rahmen, mindestens 44 × 44 Pixel. |
| Vorschlag | das nächste nicht fertige Werkzeug der Reihenfolge ist hervorgehoben | Hervorhebung nicht nur über Farbe (zum Beispiel Rahmen oder Pfeil); sie sieht anders aus als „gewählt" |
| Werkzeug gewählt | der Button ist als gewählt markiert; das Werkzeug folgt dem Zeiger | Markierung nicht nur über Farbe |
| Strich an einer Stelle des Werkzeugs | Schmutz fällt ab (Staub), die Stelle zeigt weniger Schmutz | |
| Antippen einer Stelle des Werkzeugs | die Stelle ist sofort fertig; das Spiel führt die Striche an dieser Stelle selbst aus | |
| Neuer Tipp, während das Spiel noch Striche ausführt | der neue Tipp wirkt sofort; die Bewegung des Spiels wechselt zur neuen Stelle | nichts wird aufgestaut |
| Hufkratzer an einem Huf | das Pferd hebt diesen Huf (Bewegung aus STA-011) | nur Darstellung, kein Akzeptanzkriterium |
| Werkzeug fertig | Zeichen „fertig" am Button | Zeichen mit eigener Form (zum Beispiel Haken), nicht nur Farbe |
| Pferd sauber | alle sechs Buttons zeigen „fertig", keiner ist hervorgehoben; Putzen zeigt eine kurze freundliche Reaktion | Texte neutral-freundlich (Regel 15) |
| Letztes offenes Bedürfnis erfüllt | zufriedene Reaktion: Ohren entspannt, Schnauben, für einige Sekunden glänzendes Fell, Wiehern | |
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
- [ ] Jedes Werkzeug wirkt nur an seinen Körperstellen: Striegel und Kardätsche an Hals und
  Schulter, Rücken und Bauch, Kruppe; Wurzelbürste an den vier Beinen; Schwamm am Kopf; Mähnenkamm
  an Mähne und Schweif; Hufkratzer an den vier Hufen. An anderen Stellen des Pferdes bewirkt es
  nichts (Regel 19).
- [ ] Wischt das Kind mit dem gewählten Werkzeug über eine seiner Stellen, die noch nicht fertig
  ist, fällt dort Schmutz sichtbar ab, und die Stelle zeigt danach weniger Schmutz (Regel 19).
- [ ] Dabei sind das Bürsten und der abfallende Schmutz zu hören; beide Geräusche folgen Lautstärke
  und Stumm der Effekte (Regeln 19, 34).
- [ ] Eine Körperstelle ist für ein Werkzeug fertig, wenn es dort die feste Zahl Striche ausgeführt
  hat (Richtwert 3 Striche je Stelle); weitere Striche dort lassen keinen Schmutz mehr abfallen.
  Beispiel: Der Schwamm hat nur den Kopf als Stelle und zeigt nach dieser Zahl Striche am Kopf
  „fertig" (Regel 19).
- [ ] Ein Ziehen darf auf dem Button eines Werkzeugs beginnen; das wählt dieses Werkzeug zugleich.
  Ist ein Werkzeug schon gewählt, darf das Ziehen auch direkt im Bild beginnen (Regel 23).
- [ ] Ohne Ziehen: Tippt das Kind mit gewähltem Werkzeug eine seiner Stellen an, ist die Stelle für
  dieses Werkzeug sofort ganz fertig, und das Spiel führt dort alle Striche selbst aus (Regel 23).
- [ ] Ein neuer Tipp wirkt sofort, auch während das Spiel noch Striche ausführt: Tippt das Kind
  gleich die nächste Stelle an, ist auch sie sofort fertig, und die Bewegung des Spiels wechselt zu
  ihr. Kein Tipp geht verloren, und nichts wird aufgestaut (Regel 23).
- [ ] Wählt das Kind ein anderes Werkzeug, beginnt es zu ziehen oder tippt es „Zurück", während das
  Spiel noch Striche ausführt, wirkt auch das sofort; die angetippte Stelle bleibt fertig
  (Regel 23).
- [ ] Am PC geht das Putzen allein mit der Maus, durch Ziehen oder durch Anklicken (Regel 23).
- [ ] Hat ein Werkzeug alle seine Stellen fertig bearbeitet, zeigt sein Button „fertig"; vorher
  nicht (Regel 19).
- [ ] Sauberkeit ist erfüllt, sobald alle 6 Werkzeuge alle ihre Stellen fertig bearbeitet haben: Das
  Symbol für Sauberkeit verschwindet aus der Nahansicht, und am Pferd sind keine Schmutzflecken mehr
  zu sehen. Solange ein Werkzeug nicht fertig ist, bleibt Sauberkeit offen (Regeln 15, 19).
- [ ] Alle Körperstellen aus Regel 19 sind in der Nahansicht erreichbar, ohne das Pferd zu drehen,
  bei Pferd und Pony (Regel 19).

### Dauer
- [ ] Ein vollständiges Putzen eines Pferdes mit offener Sauberkeit (alle 6 Werkzeuge, alle Stellen)
  dauert nur mit Ziehen höchstens etwa 2 Minuten. Nachweis durch Rechnung mit den Spielwerten: Die
  Zahl der nötigen Striche (17 Paare aus Werkzeug und Stelle mal Striche je Stelle; mit dem
  Richtwert 51 Striche) zu je 2 Sekunden plus 6 Werkzeug-Wechsel zu je 2 Sekunden ergibt höchstens
  120 Sekunden (Regel 19).
- [ ] Dasselbe Putzen dauert nur mit Antippen höchstens etwa 1 Minute. Nachweis durch Rechnung mit
  den Spielwerten: 23 Tipps (6 Werkzeuge, 17 Stellen) zu je 1 Sekunde plus die Dauer aller Striche,
  die das Spiel selbst ausführt, ergeben höchstens 60 Sekunden (Regeln 19, 23).
- [ ] Ein automatischer Durchlauf, der ein Pferd mit offener Sauberkeit nur mit Antippen vollständig
  putzt, ist in höchstens 60 Sekunden fertig; danach ist Sauberkeit erfüllt (Regeln 19, 23).

### Sauberes Pferd, letztes Bedürfnis, Decke
- [ ] Ist Sauberkeit nicht offen (zum Beispiel bei einem neuen, noch nie gerittenen Pferd), sind
  alle Werkzeuge wählbar und benutzbar. Das Pferd reagiert dann freundlich (zeigt, dass es schon
  sauber ist), und kein Bedürfnis ändert sich (Regel 16).
- [ ] Erfüllt das Putzen das letzte offene Bedürfnis des Pferdes, reagiert es sichtbar zufrieden
  (Ohren entspannt, Schnauben, für einige Sekunden glänzendes Fell, Wiehern), und der
  Versorgt-Zähler steigt um genau 1 (Regeln 17, 24).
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
- Konzept: [../concept.md](../concept.md) Regeln 6, 7, 15, 16, 17, 19, 20, 22, 23, 24, 32, 34, 36;
  Grenzfall „Pflege abgebrochen"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 57. Dieses Ticket ändert das SRT-Konzept nicht.
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" (Zeiger, Reaktionen), „Fachlogik" (grooming.js, Tabelle „Reaktionen",
  Spielwerte mit Richtwert-Prüfung zu Regel 19), „Anwendungs-Dienste" (stable-service.js,
  stable-flow.js), „3D" (Stall-Szene: `setRoster`, Treffer; Pferd), „Klang"
- Vorgänger: STA-016 (Stall-Bildschirm), STA-010 (Pflege-Optik), STA-011 (Pflege-Bewegung), STA-014
  (Zeigen und Wischen)
- Verwandt: STA-002 (Fachlogik), STA-006 (Klang), STA-007 (Spielstand), STA-013 (Bestand in der
  Szene), STA-020 (Decke), STA-022 (neue Pferde), STA-023 (?-Button)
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

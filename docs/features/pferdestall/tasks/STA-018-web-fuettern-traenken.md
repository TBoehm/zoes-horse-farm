---
id: STA-018
title: Füttern und Tränken – Heu, Wasser und Extras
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

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Nach dem Reiten hat das Pferd
Hunger und Durst. Das Kind gibt ihm Heu und Wasser wie im echten Stall, dazu kleine Extras (Hafer,
Karotte, Apfel).

Welle 4 laut Architektur (PR „Stall"). Für das Kind sichtbar.

Ist (nach STA-016): Der Button „Füttern" der Nahansicht öffnet eine leere Auswahl mit „Zurück". Die
Bausteine sind vorhanden, aber nicht verbunden: Fachlogik der Pflege (STA-002), Speichern (STA-007),
Geräusche (STA-006), glänzendes Fell (STA-010), Kauen, Trinken und Reaktionen als Bewegung (STA-011),
Treffer für Maul, Pferd und Tränke (STA-014).

Soll: Die Auswahl „Füttern" zeigt Heu, Wasser, Hafer, Karotte und Apfel. Das Kind füttert und tränkt
durch Ziehen oder Antippen; das Pferd reagiert sichtbar und hörbar.

## Ziel
Das Kind stillt Hunger und Durst seines Pferdes selbst, verwöhnt es mit ein paar Extras und sieht
und hört, wie das Pferd frisst und zufrieden ist.

## Scope
- In:
  - Regel 18: Heu, Hafer, Karotte und Apfel geben, Wasser auffüllen; Ziehen oder Antippen; nur Heu
    stillt den Hunger, nur Wasser den Durst; Grenze für Extras; Kauen.
  - Regel 20 (Teil): In der Auswahl ist ein Futter statt der Hand gewählt; die Hand ist beim Öffnen
    und nach dem Schließen gewählt.
  - Regel 23: Füttern und Tränken ohne Ziehen.
  - Regeln 15, 16, 17 für Hunger und Durst: Offener Hunger bzw. Durst ist am Pferd und als Symbol zu
    sehen und verschwindet nach Heu bzw. Wasser; freundliche Reaktion ohne offenes Bedürfnis;
    zufriedene Reaktion beim letzten Bedürfnis; neutral-freundliche Texte.
  - Regel 24: Der Versorgt-Zähler steigt, wenn Heu oder Wasser das letzte offene Bedürfnis erfüllt.
  - Regel 34 (Teil): Kauen und Wasser sind zu hören.
  - Module laut Architektur: eigenes Modul `src/adapters/ui/screens/stable/feed-selection.js`,
    angemeldet in `selections.js`; Pflege über `careFor` (`feed`, `water`) aus
    `src/application/stable-service.js`; Reaktion über `reactions.js` auf Bewegung (`emote`,
    `setCare`), Klang (`chew`, `water`) und Sprechblase; gewähltes Futter am Zeiger über
    `drag-ghost.js`; Treffer `mouth` und `trough` über `stable.pick`. Heu in der Krippe und der
    Wasserstand der Tränke sind in der Szene sichtbar.
- Out:
  - Fachlogik (welche Reaktion, Grenze für Extras, „versorgt"): STA-002. Speichern und
    Versorgt-Zähler im Spielstand: STA-007.
  - Wann Hunger und Durst entstehen und wann die Grenze für Extras wieder frei wird (Regeln 14, 18):
    STA-002, STA-008.
  - Kauen, Trinken, Kopfbewegung und zufriedene Reaktion als Bewegung (Regeln 15, 17, 18): STA-011.
    Glänzendes Fell (Regel 17): STA-010. Die Klänge selbst (Regel 34): STA-006.
  - Treffer für Maul, Pferd und Tränke; Ziehen ohne Scrollen der Seite (Regel 18): STA-014.
  - Sieben Buttons, Bedürfnis-Symbole, Streicheln mit Hand und Button (Regeln 6, 15, 20): STA-016.
  - Einblendung „neues Pferd", wenn der Versorgt-Zähler eine Einzugs-Bedingung erfüllt (Regeln 24,
    26): STA-022.
  - Putzen: STA-019. Box und Nach dem Ritt: STA-020.
  - Reiten trotz offener Bedürfnisse (Regel 16): STA-021.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle und der Abschnitt „Oberfläche" der
Architektur. Symbole sind Inline-Grafiken mit kurzer Beschriftung.

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| Auswahl „Füttern" offen, nichts gewählt | fünf Buttons in dieser Reihenfolge: Heu, Wasser, Hafer, Karotte, Apfel; dazu „Zurück". Sie ersetzen die sieben Buttons und die Pfeile. Die Hand ist gewählt. | Futter-Buttons mindestens 64 × 64 Pixel mit sichtbarem Abstand. „Zurück" hell mit Rahmen, mindestens 44 × 44 Pixel. |
| Futter gewählt | der Button ist als gewählt markiert; das Futter folgt dem Zeiger | Markierung nicht nur über Farbe (Rahmen oder Zeichen) |
| Pferd frisst (Heu oder Extra) | Pferd kaut; kurzer freundlicher Text | Text als Sprechblase, verdeckt weder Maul noch Tränke |
| Tränke aufgefüllt | Wasser in der Tränke; Symbol für Durst verschwindet | |
| Heu gegeben bei offenem Hunger | Heu in der Krippe; Symbol für Hunger verschwindet | |
| Satt, kein Durst oder Grenze für Extras erreicht | freundliche Reaktion des Pferdes, kurzer Text; sonst keine Änderung | Texte neutral-freundlich, nie drängend (Regel 15) |
| Letztes offenes Bedürfnis erfüllt | zufriedene Reaktion: Ohren entspannt, Schnauben, glänzendes Fell, Wiehern | |
| 568 × 320 Pixel im Querformat | alle Buttons ohne Scrollen sichtbar; Maul und Tränke frei | Passen die Buttons nicht in eine Leiste, stehen sie in zwei Reihen bzw. Spalten |

## Akzeptanzkriterien
### Auswahl
- [ ] Die Auswahl „Füttern" zeigt genau fünf Futter-Buttons: Heu, Wasser, Hafer, Karotte und Apfel.
  Anderes Futter gibt es nicht (Regel 18).
- [ ] Das Öffnen der Auswahl wählt noch nichts: Die Hand ist gewählt, bis das Kind ein Futter antippt
  (Regel 20).
- [ ] Ein Tipp auf ein Futter wählt es. Das gewählte Futter ist erkennbar markiert; es ist immer
  genau eines gewählt: die Hand oder ein Futter (Regel 20).
- [ ] Ein gewähltes Futter bleibt gewählt, bis das Kind ein anderes wählt oder die Auswahl schließt
  (Regel 20).
- [ ] „Zurück" (am PC auch Esc) schließt die Auswahl und führt in die Nahansicht; danach ist wieder
  die Hand gewählt (Regeln 7, 20).

### Füttern und Tränken
- [ ] Zieht das Kind Heu, Hafer, Karotte oder Apfel zum Maul des Pferdes, bekommt das Pferd dieses
  Futter (Regel 18).
- [ ] Zieht das Kind Wasser zur Tränke, wird die Tränke aufgefüllt (Regel 18).
- [ ] Ohne Ziehen: Tippt das Kind erst ein Futter und dann das Pferd an, bekommt das Pferd dieses
  Futter; bei Wasser tippt es danach die Tränke an. Das Spiel führt die Bewegung dann selbst aus
  (Regeln 18, 23).
- [ ] Am PC geht beides allein mit der Maus, durch Ziehen oder durch Anklicken (Regel 23).
- [ ] Heu stillt den Hunger: Das Symbol für Hunger verschwindet aus der Nahansicht. Der Durst bleibt,
  wie er war (Regeln 15, 18).
- [ ] Wasser stillt den Durst: Das Symbol für Durst verschwindet aus der Nahansicht. Der Hunger
  bleibt, wie er war (Regeln 15, 18).
- [ ] Hafer, Karotte und Apfel stillen weder Hunger noch Durst (Regel 18).
- [ ] Ist bei einem Pferd nur Hunger offen, dreht es in der Nahansicht den Kopf zum Futter; ist nur
  Durst offen, dreht es ihn zur Tränke (Regel 15).
- [ ] Frisst das Pferd Heu oder ein Extra, kaut es sichtbar und hörbar (Regeln 18, 34).
- [ ] Beim Auffüllen der Tränke ist Wasser zu hören (Regel 34).
- [ ] Kauen und Wasser folgen Lautstärke und Stumm der Effekte (Regel 34).

### Extras
- [ ] Hafer, Karotte und Apfel haben je Pferd eine gemeinsame Grenze (Richtwert 3). Bis dahin frisst
  das Pferd jedes Extra (Regel 18).
- [ ] Ist die Grenze erreicht, zeigt das Pferd freundlich, dass es satt ist, und nimmt kein Extra
  mehr, egal welches (Regel 18).
- [ ] Die Grenze gilt je Pferd: Ein anderes Pferd nimmt weiter Extras bis zu seiner eigenen Grenze
  (Regel 18).
- [ ] Extras gehen auch ohne offenes Bedürfnis und zählen dann genauso auf die Grenze. Heu und Wasser
  zählen nicht auf die Grenze (Regeln 16, 18).

### Ohne offenes Bedürfnis und letztes Bedürfnis
- [ ] Heu ohne offenen Hunger und Wasser ohne offenen Durst sind möglich: Das Pferd reagiert
  freundlich (zeigt zum Beispiel, dass es satt ist), und kein Bedürfnis ändert sich (Regel 16).
- [ ] Auch ein neues, noch nie gerittenes Pferd kann gefüttert und getränkt werden (Regel 16).
- [ ] Stillt Heu oder Wasser das letzte offene Bedürfnis des Pferdes, reagiert es sichtbar zufrieden:
  Ohren entspannt, Schnauben, glänzendes Fell, Wiehern (Regel 17).
- [ ] In diesem Moment steigt der Versorgt-Zähler um genau 1. Extras sowie Heu und Wasser ohne offenes
  Bedürfnis erhöhen ihn nicht (Regel 24).

### Speichern, Texte, Größen
- [ ] Nach jedem Füttern und Tränken ist der neue Stand sofort gespeichert: Wird die Seite direkt
  danach neu geladen, sind Hunger, Durst und gegebene Extras dieses Pferdes wie davor (Regel 32).
- [ ] Alle Texte der Auswahl und der Reaktionen sind neutral-freundlich (Beispiel: „Möchtest du Heu
  geben?"), nie traurig, vorwurfsvoll oder drängend; es gibt sie auf Deutsch und Englisch (Regel 15,
  SRT-Regel 6).
- [ ] Die fünf Futter-Buttons sind mindestens 64 × 64 Pixel groß und haben sichtbaren Abstand.
  „Zurück" ist mindestens 44 × 44 Pixel groß und sieht aus wie im übrigen Spiel (Regel 36,
  SRT-Regel 57).
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat ist bei offener Auswahl kein Button verdeckt,
  keiner braucht Scrollen, und Maul und Tränke sind nicht von Buttons verdeckt (Regel 36).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 7, 15, 16, 17, 18, 20, 23, 24, 32, 34, 36; Begriff
  „Extras"; Nicht-Ziel „Kein schädliches Futter"; Grenzfall „Pflege abgebrochen"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 57. Dieses Ticket ändert das SRT-Konzept nicht.
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche", „Fachlogik" (Tabelle „Reaktionen", Spielwerte), „Anwendungs-Dienste"
  (stable-service.js, stable-flow.js), „3D" (Stall-Szene), „Klang"
- Vorgänger: STA-016 (Stall-Bildschirm), STA-010 (Pflege-Optik), STA-011 (Pflege-Bewegung), STA-014
  (Zeigen und Wischen)
- Verwandt: STA-002 (Fachlogik), STA-006 (Klang), STA-007 (Spielstand), STA-022 (neue Pferde)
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

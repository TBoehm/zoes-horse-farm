---
id: STA-012
title: Stall-Szene – Stallgasse, 8 Boxen, Waschplatz
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-001, STA-004]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Der Stall erscheint als 3D-Szene (Regel 4)
mit 8 Boxen (Regel 2) entlang einer Stallgasse und einem Waschplatz am Ende (Regel 22). Er darf auf
keiner Grafikstufe mehr Grafikspeicher brauchen als der Reitplatz (Regel 9).

Welle 2 laut Architektur (PR „Grundlagen"). Für das Kind unsichtbar: Der Stall ist erst mit STA-016
über das Hauptmenü erreichbar. Bis dahin ist die Szene nur über den Testzugang zu sehen.

Ist:
- Es gibt eine 3D-Szene: den Reitplatz (`src/adapters/view3d/world.js`).
- STA-004 liefert die Szenen-Slots der Engine und zum Nachweis eine minimale Test-Szene.
- Die Speicher-Abschätzung der Grafikstufen (`estimateGpuMemoryMB` in
  `src/adapters/view3d/quality.js`) kennt nur den Reitplatz.
- STA-001 hat die Zahl der Boxen festgelegt.

Soll (Teile der Szene; Maße und Lage stehen im Layout der Architektur):

| Teil | Zu sehen |
| --- | --- |
| Stallgasse | gerade Gasse, Eingang bei Box 1, vom Eingang bis zum Waschplatz frei |
| 8 Boxen | in einer Reihe an einer Seite der Gasse, in Reihenfolge der Box-Nummer |
| Boxfront | unten Holzwand, darüber Gitter, Schiebetür in der Mitte |
| in jeder Box | Krippe mit Heu an einer Seitenwand, Tränke an der anderen, Einstreu auf dem Boden |
| Box schmutzig | Mist und dunkle Einstreu |
| Box ausgemistet | kein Mist, nur wenig alte Einstreu |
| Box sauber | frische, helle Einstreu, kein Mist |
| Waschplatz | am Ende der Gasse hinter Box 8, Platz für ein Pferd |
| Licht | hell und freundlich, ohne Echtzeit-Schatten |
| Effekte | Staub, Strohhalme und Wasser als kurze Effekte |

Das Konzept nennt die drei Zustände der Box, legt ihr Aussehen aber nicht fest. Die Tabelle folgt
echter Stall-Praxis und der Architektur (Einstreu, Mist, Heu).

## Ziel
Es gibt einen hellen, freundlichen Stall als 3D-Szene, in dem man die 8 Boxen, ihre Ausstattung und
ihren Zustand klar erkennt. Er braucht auf keiner Grafikstufe mehr Grafikspeicher als der Reitplatz.

## Scope
- In:
  - Regel 2 (Teil): 8 Boxen als Orte der Szene.
  - Regel 4 (Teil): Stall als 3D-Szene mit Stallgasse und Boxen.
  - Regel 9 (Teil): Speicher-Abschätzung für den Stall, auf jeder Stufe höchstens so groß wie die
    des Reitplatzes; Obergrenzen für Dreiecke und Draw Calls je Stufe.
  - Regel 18 (Teil): Krippe und Tränke in jeder Box.
  - Regel 21 (Teil): Die drei Zustände der Box sind in der Szene sichtbar.
  - Regel 22 (Teil): Waschplatz am Ende der Stallgasse.
  - Module laut Architektur (Abschnitte „Stall-Szene (`view3d/stable/`)" und „Engine:
    Szenen-Slots"):
    - `src/adapters/view3d/stable/layout.js` (rein): Maße und Lage von Gasse, Boxen, Türen,
      Krippen, Tränken, Einstreu, Schildern und Waschplatz.
    - `src/adapters/view3d/stable/stable-scene.js`: Szenen-Modul für `engine.useScene('stable')`
      mit Grafikstufe, Freigabe und Wiederherstellung; `setBoxState(box, state, { animate })`.
    - `src/adapters/view3d/stable/bedding.js`: Einstreu und Mist je Zustand der Box.
    - `src/adapters/view3d/stable/props.js`: Boxfronten, Gitter, Türen, Krippen mit Heu, Tränken.
    - `src/adapters/view3d/stable/particles.js`: Staub, Stroh, Wasser.
    - Licht ohne Echtzeit-Schatten (Abschnitt „Entscheidungen").
    - `estimateStableMB` in `src/adapters/view3d/quality.js`.
    - `src/adapters/view3d/stable/stable-budget.test.js`: Dreiecke und Draw Calls je Stufe, Speicher
      höchstens wie der Reitplatz, Freigabe ohne Reste im Grafikspeicher.
  - Die Stall-Szene ersetzt die Test-Szene aus STA-004 als zweite Szene der Engine. Sie bleibt nur
    über den Testzugang erreichbar.
  - Bilder des leeren Stalls je Grafikstufe für die Sicht-Prüfung.
  - SRT-Konzept anpassen: Regel 4 (Die Speicher-Abschätzung gilt auch für den Stall).
- Out:
  - Pferde in den Boxen, Kamera für Gasse und Nahansicht, Abläufe (Trockenführen, Abspritzen,
    Einzug, Satteln), Auslösen der Effekte, Lage der Anker auf dem Bildschirm, Prüf-Seite mit fester
    Tour: STA-013.
  - Treffer für Boxen, Maul, Tränke und Einstreu: STA-014.
  - Stall-Bildschirm, Box-Schilder mit Name bzw. Einzugs-Bedingung (Regel 5), Schleier beim Wechsel,
    Hinweis-Ebene bei Verlust der 3D-Darstellung, Bildraten-Anzeige: STA-016.
  - Wann eine Box welchen Zustand hat (Regeln 14, 21): STA-002, STA-007, STA-008. Ausmisten und
    Einstreuen bedienen: STA-020.
  - Heu-Menge in der Krippe und Wasserstand der Tränke je nach Hunger und Durst: STA-018.
  - Stall und Reitplatz nie gleichzeitig im Grafikspeicher als Mechanik der Engine: STA-004.
  - Geteilte Geometrie und ruhige Stufe der Pferde: STA-005.
  - Mindestens 50 fps im Stall, Messung am Gerät (Regel 9): STA-024.
  - Stall-Atmosphäre (Regel 35): STA-006.

## Design (SSoT)
Kein UI. Die Szene hat keine Bedienelemente; Referenz sind die Tabelle im Kontext, das Layout im
Abschnitt „Stall-Szene (`view3d/stable/`)" der Architektur und Bilder je Grafikstufe (Gasse, Blick
in eine Box je Zustand, Waschplatz), die dem PR beiliegen.

## Akzeptanzkriterien
### Aufbau
- [ ] Der Stall ist eine 3D-Szene mit einer geraden Stallgasse und genau 8 Boxen in einer Reihe an
  einer Seite der Gasse (Regeln 2, 4).
- [ ] Box 1 liegt am Eingang der Gasse, Box 8 am anderen Ende der Reihe. Die Boxen folgen in der
  Reihenfolge ihrer Nummer (Regeln 2, 4).
- [ ] Am Ende der Stallgasse, hinter Box 8, liegt der Waschplatz. Er ist groß genug, dass ein Pferd
  ganz darauf steht (Regel 22).
- [ ] Die Stallgasse ist vom Eingang bis zum Waschplatz frei: Kein Bauteil steht einem Pferd im Weg,
  das durch die Gasse geht (Regel 22).
- [ ] Jede Box hat eine Front zur Gasse mit einer Tür (Regel 4).
- [ ] Durch die Front ist das Innere jeder Box von der Gasse aus zu sehen: Ein Pferd und auch ein
  Pony (Widerristhöhe etwa 1,40 m) wären dahinter erkennbar (Regeln 4, 12).
- [ ] Jede Tür lässt sich einzeln öffnen und schließen. Die offene Tür gibt eine Öffnung frei, durch
  die ein Pferd passt, ohne Tür oder Wand zu durchdringen (Regeln 22, 26).
- [ ] Jede Box ist so groß, dass ein Pferd der Größe Pferd mit einer Körperseite zur Gasse darin
  steht, ohne Wände, Krippe oder Tränke zu durchdringen (Regeln 4, 19).

### Ausstattung der Box
- [ ] In jeder der 8 Boxen gibt es eine Krippe mit Heu, eine Tränke und Einstreu auf dem Boden
  (Regeln 18, 21).
- [ ] Krippe und Tränke stehen an verschiedenen Seiten der Box und sind klar voneinander zu
  unterscheiden (Regel 18).
- [ ] Von der Tür aus gesehen sind Krippe, Tränke und Boden der Box frei zu sehen. Kein Bauteil der
  Box verdeckt sie (Regeln 18, 21).

### Zustand der Box
- [ ] Jede Box kann genau einen von drei Zuständen zeigen: schmutzig, ausgemistet, sauber
  (Regel 21).
- [ ] Schmutzig zeigt Mist und dunkle Einstreu. Ausgemistet zeigt keinen Mist und nur wenig alte
  Einstreu. Sauber zeigt frische, helle Einstreu ohne Mist (Regel 21).
- [ ] Die drei Zustände sind auf einen Blick zu unterscheiden: aus der Gasse und von der Tür aus,
  auf jeder der drei Grafikstufen (Regel 21).
- [ ] Jede Box zeigt ihren Zustand unabhängig von den anderen Boxen (Regel 21).
- [ ] Ein Wechsel des Zustands lässt sich als kurzer, sichtbarer Übergang zeigen (Mist verschwindet,
  frisches Stroh breitet sich aus). Beim Aufbau der Szene steht jede Box sofort im richtigen
  Zustand, ohne Übergang (Regel 21).
- [ ] Eine Box, für die kein Zustand gesetzt ist, sieht sauber aus. So steht eine freie Box bereit,
  und ein neues Pferd beginnt mit sauberer Box (Regeln 5, 27).
- [ ] Eine schmutzige Box sieht nach Stall-Alltag aus und wirkt nicht abstoßend (Regel 15).

### Effekte
- [ ] Die Szene kann an einer beliebigen Stelle drei kurze Effekte zeigen: Staub für abfallenden
  Schmutz, fliegende Strohhalme und Wasser als Strahl mit Spritzern (Regeln 19, 21, 22).
- [ ] Jeder Effekt endet von selbst und hinterlässt danach nichts im Bild (Regeln 19, 21, 22).

### Licht und Wirkung
- [ ] Der Stall wirkt hell und freundlich: Gasse, Inneres der Boxen, Krippe, Tränke und Einstreu
  sind auf jeder Grafikstufe gut zu erkennen. Es gibt keine dunklen Ecken (Regeln 4, 15).
- [ ] Holz, Gitter, Stroh, Heu und Wasser sind als solche zu erkennen (SRT-Regel 3).
- [ ] Alles im Stall entsteht zur Laufzeit. Es werden keine Bild-, Modell- oder Schriftdateien
  geladen (SRT-Regel 2).
- [ ] Der Stall lässt sich auf jeder der drei Grafikstufen aufbauen und zeigt auf jeder dieselben
  Teile: Gasse, 8 Boxen mit Ausstattung, Waschplatz. Unterschiede gibt es nur in den Feinheiten
  (Regel 9).

### Speicher und Obergrenzen
- [ ] Für den Stall gibt es je Grafikstufe eine Speicher-Abschätzung. Sie zählt alles mit, was der
  Stall in den Grafikspeicher lädt: Bildpuffer, Gebäude, Ausstattung, Einstreu, Effekte und die
  Pferde (Regel 9, SRT-Regeln 3, 4).
- [ ] Auf jeder der drei Grafikstufen ist der abgeschätzte Grafikspeicher des voll belegten Stalls
  (8 Pferde, beide Größen) nicht größer als der des Reitplatzes auf derselben Stufe (Regel 9).
- [ ] Das gilt auch, nachdem eine Stufe an die vorsichtige Speicher-Grenze des Geräts angepasst
  wurde (geringere Auflösung, Schattenqualität, Dichte der Umgebung), und zwar für jedes Ergebnis
  dieser Anpassung (Regel 9, SRT-Regel 4).
- [ ] Im Stall gibt es auf keiner Grafikstufe Echtzeit-Schatten. Dafür wird kein Grafikspeicher
  belegt (Regel 9).
- [ ] Der Stall ohne Pferde braucht höchstens 20 Draw Calls auf „Niedrig", 24 auf „Mittel" und 30
  auf „Hoch". Das sind die Obergrenzen der Architektur (Regel 9).
- [ ] Der Stall lässt auf jeder Stufe Raum für acht Pferde: Stall und acht Pferde in der Darstellung
  der Stufe haben zusammen höchstens 40 000 Dreiecke auf „Niedrig", 50 000 auf „Mittel" und 110 000
  auf „Hoch". Das sind die Obergrenzen der Architektur (Regel 9).

### Szenenwechsel
- [ ] Der Stall ist die zweite Szene neben dem Reitplatz. Beim Wechsel in den Stall und zurück liegen
  Stall und Reitplatz nie gleichzeitig im Grafikspeicher (Regel 9).
- [ ] Nach dem Verlassen des Stalls liegen von ihm keine Geometrien und keine Texturen mehr im
  Grafikspeicher (Regel 9).
- [ ] Nach zehn Wechseln zwischen Reitplatz und Stall liegt nicht mehr im Grafikspeicher als nach
  dem ersten Hin und Zurück (Regel 9).
- [ ] Nach dem erneuten Betreten zeigt der Stall dieselben Zustände der Boxen wie vor dem Verlassen
  (Regel 9).
- [ ] Geht die 3D-Darstellung verloren, während der Stall gezeigt wird, ist er nach der
  Wiederherstellung wieder vollständig zu sehen, mit denselben Zuständen der Boxen (Regel 10).
- [ ] Der Reitplatz braucht je Grafikstufe nicht mehr Dreiecke, Draw Calls und geschätzten
  Grafikspeicher als vor diesem Ticket (SRT-Regeln 3, 4).
- [ ] Im normalen Spiel ist der Stall noch nicht erreichbar. Das Hauptmenü hat dieselben Einträge
  wie bisher (SRT-Regel 53).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 2, 4, 9, 18, 21, 22 (dazu 5, 10, 12, 15, 19, 26,
  27), Begriffe „Stall" und „Box", Abschnitt „Auswirkungen auf den Springreiten-Trainer" (Regel 4)
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regel 4 (wird
  angepasst: Die Speicher-Abschätzung gilt auch für den Stall); Regeln 2, 3, 53 (bleiben
  unverändert; Bezug der Akzeptanzkriterien)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Engine: Szenen-Slots", „Stall-Szene (`view3d/stable/`)" (Layout, Schnittstelle der
  Szene, Tabelle „Darstellungs-Stufen", Speicher), „Tests" (Budget), „Entscheidungen" (keine
  Echtzeit-Schatten, Szenen-Slots), „Umsetzungswellen und Datei-Ownership"
- Vorgänger: STA-001 (Zahl der Boxen), STA-004 (Szenen-Slots der Engine)
- Gleiche Welle, parallel: STA-009, STA-010, STA-011
- Nachfolger: STA-013, STA-014, STA-016, STA-018, STA-020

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

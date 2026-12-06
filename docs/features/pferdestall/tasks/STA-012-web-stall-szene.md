---
id: STA-012
title: Stall-Szene – Stallgasse, 8 Boxen, Waschplatz
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-001, STA-004, STA-005]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Der Stall erscheint als 3D-Szene (Regel 4)
mit 8 Boxen (Regel 2) entlang einer Stallgasse und einem Waschplatz am Ende (Regel 22). In der
Nahansicht ist die Vorderwand der Box mit Tür ausgeblendet, damit das ganze Pferd, die Krippe und
die Tränke frei zu sehen sind (Regel 6). Krippe und Tränke jeder Box zeigen Hunger und Durst
(Regel 15). Der Stall darf auf keiner Grafikstufe mehr Grafikspeicher brauchen als der Reitplatz
(Regel 9).

Welle 2 laut Architektur (PR „Grundlagen"), erstes Glied der Szenen-Kette STA-012 → STA-013 →
STA-014. Dieses Ticket läuft parallel zu STA-009 und STA-010. Danach folgen STA-011 (braucht das
Layout), STA-013 (braucht STA-011 und dieses Ticket) und STA-014. Für das Kind unsichtbar: Der Stall
ist erst mit STA-016 über das Hauptmenü erreichbar. Bis dahin ist die Szene nur über den Testzugang
aus STA-004 zu sehen (Wechsel zur zweiten Szene und zurück).

Ist:
- Es gibt eine 3D-Szene: den Reitplatz (`src/adapters/view3d/world.js`).
- STA-004 liefert die Szenen-Slots der Engine und zum Nachweis eine minimale Test-Szene, die über
  den Testzugang erreichbar ist, dazu die Abfrage des Grafikspeichers für Tests. Die Szenen sind in
  einer Tabelle angemeldet; die Test-Szene steht dort schon unter der Kennung des Stalls
  (`stable`).
- Die Speicher-Abschätzung der Grafikstufen (`estimateGpuMemoryMB` in
  `src/adapters/view3d/quality.js`) kennt nur den Reitplatz.
- STA-001 hat die Zahl der Boxen festgelegt.
- STA-005 liefert die Pferde-Darstellung mit geteilter Geometrie und ruhiger Stufe und nennt ihre
  Kennzahlen (Dreiecke je Detailstufe, geteilte Geometrie je Größe und Detailstufe).

Soll (Teile der Szene; Maße und Lage stehen im Layout der Architektur):

| Teil | Zu sehen |
| --- | --- |
| Stallgasse | gerade Gasse, Eingang bei Box 1, vom Eingang bis zum Waschplatz frei |
| 8 Boxen | in einer Reihe an einer Seite der Gasse, in Reihenfolge der Box-Nummer |
| Front der Box (Vorderwand) | unten Holzwand (1,2 m hoch), darüber Gitter (bis 2,2 m), Schiebetür in der Mitte; je Box einzeln aus- und einblendbar |
| Tür | je Box einzeln zu öffnen und zu schließen; durch die offene Tür passt ein Pferd |
| Platz des Pferdes | parallel zur Front, eine Körperseite zur Gasse, Kopf in Richtung Eingang; in allen Boxen gleich. Je Größe ein Platz: Die Brust steht bei Pferd und Pony im selben Abstand zur Kopfwand |
| Kopfwand | die Seitenwand vor dem Kopf des Pferdes |
| Krippe | an der Kopfwand mittig vor dem Pferd; je Box schaltbar: leer oder mit Heu |
| Tränke | in der hinteren Ecke der Kopfwand, getrennt von der Krippe; je Box schaltbar: wenig Wasser oder gefüllt |
| Freie Box | Krippe leer, Tränke mit wenig Wasser, Einstreu sauber |
| Einstreu | auf dem Boden jeder Box |
| Box schmutzig | Mist und dunkle Einstreu |
| Box ausgemistet | kein Mist, nur wenig alte Einstreu |
| Box sauber | frische, helle Einstreu, kein Mist |
| Waschplatz | am Ende der Gasse hinter Box 8, Platz für ein Pferd |
| Licht | hell und freundlich, ohne Echtzeit-Schatten |
| Effekte | Staub, Strohhalme und Wasser als kurze Effekte |

Das Konzept nennt die drei Zustände der Box, legt ihr Aussehen aber nicht fest. Die Tabelle folgt
echter Stall-Praxis und der Architektur (Einstreu, Mist, Heu).

Wer was steuert:
- Dieses Ticket baut die schaltbaren Teile der Szene: Front je Box (aus- und einblenden), Tür je
  Box (öffnen und schließen), Vorräte je Box (Krippe und Tränke, je zwei Stände), Zustand der Box
  (drei Zustände), Effekte.
- STA-013 schaltet sie: die Front beim Wechsel der Kamera zwischen Gasse und Nahansicht, die Tür in
  den Abläufen (Trockenführen, Abspritzen, Einzug), Krippe, Tränke und den Zustand der Box aus dem
  Bestand. Das gilt in jeder Box und unabhängig von der Grafikstufe, schon beim Öffnen des Stalls.
- Nach einer Pflege-Aktion führt der gemeinsame Pflege-Weg des Stall-Bildschirms (STA-016) die
  Szene aus dem Bestand nach. STA-018 prüft Krippe und Tränke Ende zu Ende, STA-020 den Zustand der
  Box.

Speicher und Obergrenzen:
- Dieses Ticket liefert die Speicher-Abschätzung und die Obergrenzen des Stalls. Es rechnet die
  Pferde mit den Kennzahlen aus STA-005.
- Ein Pony zählt wie ein Pferd, aber mit eigenem Geometrie-Satz je Größe. STA-009 hält fest, dass
  ein Pony nicht mehr Dreiecke und Draw Calls hat als ein Pferd.
- Decken, Sattel und Zaum gehen mit einem festen Ansatz je Pferd ein, weil STA-010 parallel läuft.
  Der Ansatz ist ein benannter, abrufbarer Wert. STA-010 nennt die echten Kennzahlen von Decke,
  Sattel und Zaum.
- STA-013 weist Abschätzung und Obergrenzen mit acht echten Pferden und Ponys nach und zählt
  Decken, Sattel und Zaum dabei mit demselben Ansatz. STA-024 rechnet den Budget-Test mit den
  echten Kennzahlen aus STA-010 und nennt die Abweichung zum Ansatz. Die Messwerte mit Decke und
  Sattel im Bild liefert die Tour in STA-024.

Prüfung von Krippe und Tränke: Ob das Maul sie erreicht und ob das Pferd sie verdeckt, prüft dieses
Ticket rechnerisch am Layout.
- Pferd: Körpermaße aus der Pferde-Darstellung von STA-005 (Maße aus SRT-017).
- Pony: Maße des Pferdes mal 1,40 : 1,65, dem Verhältnis der Widerristhöhen (Regel 12). Das ist
  dieselbe Grundlage wie für die vorläufigen Pony-Abstände in STA-001. Der echte Pony-Körperbau
  kommt aus STA-009, das parallel läuft.
- Platz: Das Layout nennt den Platz des Pferdes je Größe. Die Brust steht bei Pferd und Pony im
  selben Abstand zur Kopfwand; das kürzere Pony steht also nicht in der Mitte der Box, sondern
  gleich nah an Krippe und Tränke wie das Pferd.
- Nachweis mit dem echten Pferd und dem echten Pony: Erst weist STA-011 nach, dass das Maul Krippe
  und Tränke erreicht (bewegtes Pferd), danach STA-013, dass Pferd und Pony sie in der Nahansicht
  nicht verdecken. Scheitert einer dieser Nachweise, passt das jeweilige Ticket die Werte im Layout
  an (Platz je Größe, Höhe und Lage von Krippe und Tränke). Es passt immer nur ein Ticket zur Zeit
  die Werte an: erst STA-011, dann STA-013, nie parallel. Die rechnerischen Prüfungen dieses
  Tickets sind so gebaut, dass sie für angepasste Werte weiter gelten. Sie bleiben als Tests
  bestehen und müssen nach jeder Anpassung grün sein.

## Ziel
Es gibt einen hellen, freundlichen Stall als 3D-Szene, in dem man die 8 Boxen, ihre Ausstattung und
ihren Zustand klar erkennt. Er braucht auf keiner Grafikstufe mehr Grafikspeicher als der Reitplatz.

## Scope
- In:
  - Regel 2 (Teil): 8 Boxen als Orte der Szene.
  - Regel 4 (Teil): Stall als 3D-Szene mit Stallgasse und Boxen; ein Pferd ist über der Holzwand
    durch das Gitter zu erkennen.
  - Regel 6 (Teil): Die Vorderwand jeder Box mit Tür lässt sich einzeln aus- und einblenden.
  - Regel 9 (Teil): Speicher-Abschätzung für den Stall, auf jeder Stufe höchstens so groß wie die
    des Reitplatzes; Obergrenzen für Dreiecke und Draw Calls je Stufe.
  - Regel 15 (Teil): Vorräte je Box schaltbar: Krippe (leer oder mit Heu) und Tränke (wenig Wasser
    oder gefüllt); freie Box: Krippe leer, Tränke mit wenig Wasser; die Darstellung ist
    neutral-freundlich.
  - Regel 18 (Teil): Krippe und Tränke in jeder Box, für das Maul von Pferd und Pony erreichbar;
    Platz des Pferdes je Größe (Brust im selben Abstand zur Kopfwand).
  - Regeln 19, 36 (Teil): Bei ausgeblendeter Front verdeckt kein Bauteil das Innere der Box; Krippe
    und Tränke hängen so, dass Pferd und Pony sie nicht verdecken.
  - Regel 21 (Teil): Die drei Zustände der Box sind in der Szene sichtbar.
  - Regel 22 (Teil): Waschplatz am Ende der Stallgasse; die Tür jeder Box lässt sich für die Abläufe
    öffnen (auch für den Einzug, Regel 26).
  - Schaltbare Teile je Box, die dieses Ticket baut und STA-013 bedient:
    - Vorräte je Box schaltbar (Krippe leer oder mit Heu, Tränke wenig Wasser oder gefüllt), sofort
      oder mit kurzem Übergang.
    - Front je Box ein- und ausblendbar (Holzwand, Gitter und Tür zusammen), sofort oder mit kurzem
      Übergang.
    - Tür je Box zu öffnen und zu schließen, unabhängig vom Ein- und Ausblenden der Front.
    - Zustand der Box je Box (schmutzig, ausgemistet, sauber), sofort oder mit kurzem Übergang.
  - Module laut Architektur (Abschnitte „Stall-Szene (`view3d/stable/`)" und „Engine:
    Szenen-Slots"):
    - `src/adapters/view3d/stable/layout.js` (rein): Maße und Lage von Gasse, Boxen, Fronten, Türen,
      Kopfwand, Krippen, Tränken, Einstreu, Schildern und Waschplatz; Platz und Richtung des
      Pferdes je Größe (`horse`, `pony`; Brust im selben Abstand zur Kopfwand). Einzige Quelle für
      diese Lage. STA-011 und STA-013 lesen sie von hier und dürfen die Werte anpassen, falls ihr
      Nachweis mit dem echten Pferd oder Pony scheitert: nacheinander, erst STA-011, dann STA-013
      (siehe Kontext).
    - `src/adapters/view3d/stable/stable-scene.js`: Szenen-Modul `createStableScene` für
      `engine.useScene('stable')` mit Grafikstufe, Freigabe und Wiederherstellung; `layout`;
      `setBoxState(box, state, { animate })`; `setSupplies(box, { hay, water }, { animate })`; dazu
      Schalter der Szene für Front (aus- und einblenden) und Tür (öffnen und schließen), die STA-013
      über `setFocus` und `play` bedient.
    - `src/adapters/view3d/stable/bedding.js`: Einstreu und Mist je Zustand der Box.
    - `src/adapters/view3d/stable/props.js`: Fronten aus Holzwand, Gitter und Tür, Krippen mit Heu,
      Tränken mit Wasser.
    - `src/adapters/view3d/stable/particles.js`: Staub, Stroh, Wasser.
    - Licht ohne Echtzeit-Schatten (Abschnitt „Entscheidungen").
    - `estimateStableMB(preset, ctx, { horses })` in `src/adapters/view3d/quality.js`.
    - Der feste Ansatz für Decken, Sattel und Zaum je Pferd ist ein benannter, abrufbarer Wert.
      Speicher-Abschätzung und Budget-Test rechnen mit ihm; STA-013 zählt mit demselben Wert.
    - `src/adapters/view3d/stable/stable-budget.test.js`: Dreiecke und Draw Calls je Stufe, Speicher
      höchstens wie der Reitplatz, Freigabe ohne Reste im Grafikspeicher.
  - Datei-Ownership laut Architektur: Dieses Ticket legt `stable-scene.js` an. Danach ergänzen
    STA-013 (`setRoster`, `setFocus`, `onSettled`, `horse`, `anchors`, `project`, `play` mit
    `onJet` beim Abspritzen, `debugState`, `burst`) und STA-014 (`pick`, `spotPoints`) die Datei
    nacheinander (Szenen-Kette), nie parallel.
  - Anmeldung der Szene (Architektur, „Engine: Szenen-Slots"): Die Szenen sind in
    `src/adapters/view3d/scene-slot.js` in einer Tabelle angemeldet (`arena`, `stable`). STA-004
    hat unter `stable` eine kleine Test-Szene angemeldet. Dieses Ticket ersetzt nur diesen Eintrag
    durch die Stall-Szene; die Kennung bleibt, und der Aufbau der Test-Szene dort entfällt.
    `engine.js` ändert dieses Ticket nicht: Die Datei gehört STA-004 und ist in Welle 1 fertig;
    kein Ticket der Welle 2 ändert sie. Auch `src/adapters/platform/test-hooks.js` ändert dieses
    Ticket nicht (dort nacheinander STA-004, STA-013, STA-016).
  - Die Stall-Szene ersetzt die Test-Szene aus STA-004 als zweite Szene der Engine. Sie bleibt nur
    über den Testzugang aus STA-004 erreichbar. `tests/smoke/graphics-scenes.spec.js` aus STA-004
    bleibt unverändert und grün.
  - Eigene Smoke-Datei `tests/smoke/stable-scene.spec.js`: Der Stall lässt sich über den Testzugang
    auf jeder Grafikstufe aufbauen; nach dem Wechsel zurück zum Reitplatz liegen keine Reste des
    Stalls im Grafikspeicher (`__zhfTest.gpuMemory()` aus STA-004); nach einem Verlust der
    3D-Darstellung im Stall ist die Szene wieder da. Der Test wartet auf das gemeldete Ende eines
    Wechsels (Testzugang aus STA-004), nicht auf feste Zeiten. `tests/smoke/stable.spec.js`
    gehört STA-016, `tests/smoke/stable-harness.spec.js` STA-013.
  - Bilder des leeren Stalls je Grafikstufe für die Sicht-Prüfung.
  - SRT-Konzept anpassen: Regel 4 (Die Speicher-Abschätzung gilt auch für den Stall). Dieses
    Ticket ergänzt nur diesen Satz und lässt die übrigen Sätze der Regel stehen. Regel 4 ist auf
    drei Tickets verteilt, die nacheinander laufen: STA-004 (Stall und Reitplatz liegen nie
    gleichzeitig im Grafikspeicher; schon erledigt), dieses Ticket, danach STA-016 (Verlust der
    3D-Darstellung im Stall, Bildraten-Anzeige im Stall). Parallele Tickets ändern nie dieselbe
    Regel des SRT-Konzepts; in Welle 2 ändert nur dieses Ticket Regel 4.
- Out:
  - Pferde in den Boxen (an dem Platz, den das Layout je Größe nennt), Kamera für Gasse und
    Nahansicht, Front beim Wechsel der Kamera aus- und einblenden, Fronten und Tür während der
    Abläufe (alle Fronten stehen, die Tür steht offen, solange das Pferd hindurchgeht), Abläufe
    (Trockenführen, Abspritzen, Einzug, Satteln), Auslösen der Effekte, Lage der Anker auf dem
    Bildschirm, Prüf-Seite mit fester Tour und Beispiel-Bestand, Nachweis von Abschätzung und
    Obergrenzen mit acht echten Pferden (Decken, Sattel und Zaum mit dem festen Ansatz dieses
    Tickets): STA-013.
  - Weicher Schatten-Fleck unter jedem Stall-Pferd (Architektur, Tabelle „Darstellungs-Stufen",
    Zeile „Schatten"): STA-013. Er ist kein Teil des Stalls ohne Pferde; die Obergrenzen dieses
    Tickets für den Stall ohne Pferde gelten ohne ihn. STA-013 zählt ihn im Dreiecks-Budget des
    Pferdes. Er hat keine eigene Textur und deshalb keinen Anteil in der Speicher-Abschätzung
    (`estimateStableMB`).
  - Budget-Test mit den echten Kennzahlen von Decke, Sattel und Zaum aus STA-010 und die Abweichung
    zum festen Ansatz: STA-024 (ergänzt dafür `stable-budget.test.js` aus diesem Ticket).
  - Heu-Menge in der Krippe und Wasserstand in der Tränke je nach Hunger und Durst (Regel 15):
    Setzen aus dem Bestand, in jeder Box und schon beim Öffnen des Stalls: STA-013. Prüfung Ende zu
    Ende (Heu geben füllt die Krippe, Wasser füllt die Tränke): STA-018. Gefüllte Krippe und Tränke
    nach einem Einzug (Regel 27): STA-013 (Bestand), ausgelöst von STA-022.
  - Zustand der Box je nach Spielstand (Regeln 21, 32): Setzen aus dem Bestand, schon beim Öffnen
    des Stalls: STA-013. Ausmisten und Einstreuen bedienen und Prüfung Ende zu Ende: STA-020.
  - Den Bestand nach einer Pflege-Aktion in die Szene nachführen: gemeinsamer Pflege-Weg des
    Stall-Bildschirms (STA-016).
  - Treffer für Boxen, Maul, Tränke und Einstreu: STA-014.
  - Stall-Bildschirm, Box-Schilder mit Name bzw. Einzugs-Bedingung (Regeln 4, 5), Schleier beim
    Wechsel, Hinweis-Ebene bei Verlust der 3D-Darstellung, Bildraten-Anzeige, Testhaken des Stalls:
    STA-016.
  - Wann eine Box welchen Zustand hat (Regeln 14, 21): STA-002, STA-007, STA-008.
  - Wann Hunger und Durst offen sind (Regeln 14, 18): STA-002, STA-008.
  - Bewegung des Pferdes zu Krippe und Tränke (Kopf wenden, Fressen, Trinken) und Nachweis mit dem
    echten Pferd und Pony, dass das Maul sie erreicht: STA-011. Nachweis in der Nahansicht, dass
    Pferd und Pony sie nicht verdecken: STA-013.
  - Stall und Reitplatz nie gleichzeitig im Grafikspeicher als Mechanik der Engine: STA-004.
  - Geteilte Geometrie, ruhige Stufe und Kennzahlen der Pferde: STA-005. Pony-Körperbau: STA-009.
    Aussehen und Kennzahlen von Decke, Sattel und Zaum: STA-010.
  - Mindestens 50 fps im Stall, Messung am Gerät (Regel 9): STA-024.
  - Stall-Atmosphäre (Regel 35): STA-006.

## Design (SSoT)
Kein UI. Die Szene hat keine Bedienelemente; Referenz sind die Tabelle im Kontext, das Layout und
die Stellung in der Box im Abschnitt „Stall-Szene (`view3d/stable/`)" der Architektur und Bilder je
Grafikstufe, die dem PR beiliegen: Gasse mit allen Fronten, Blick in eine Box mit ausgeblendeter
Front je Zustand der Box und je Stand von Krippe und Tränke, Waschplatz.

## Akzeptanzkriterien
### Aufbau
- [x] Der Stall ist eine 3D-Szene mit einer geraden Stallgasse und genau 8 Boxen in einer Reihe an
  einer Seite der Gasse (Regeln 2, 4). (Nachweis: `layout.test.js` „boxes in a row“; `stable-scene.test.js` „has the named meshes with the instance counts of the architecture“; Gate full grün)
- [x] Box 1 liegt am Eingang der Gasse, Box 8 am anderen Ende der Reihe. Die Boxen folgen in der
  Reihenfolge ihrer Nummer (Regeln 2, 4). (Nachweis: `layout.test.js` „numbers the boxes from the entrance: x grows with the number, box 1 starts at 0“)
- [x] Am Ende der Stallgasse, hinter Box 8, liegt der Waschplatz. Er ist groß genug, dass ein Pferd
  ganz darauf steht (Regel 22). (Nachweis: `layout.test.js` „lies behind box 8 at the end of the aisle and is 4 x 4 m“; `placement.test.js` „fits on the wash bay without touching hose, ring or walls“)
- [x] Die Stallgasse ist vom Eingang bis zum Waschplatz frei: Kein Bauteil steht einem Pferd im Weg,
  das durch die Gasse geht (Regel 22). (Nachweis: `layout.test.js` „keeps the aisle free from the entrance to the wash bay“; `stable-scene.test.js` „keeps every mesh out of the aisle, also with all doors open“)
- [x] Jede Box hat zur Gasse eine Front: unten eine Holzwand von 1,2 m Höhe, darüber ein Gitter bis
  2,2 m Höhe und in der Mitte eine Schiebetür (Regel 4). (Nachweis: `layout.test.js` „has wood up to 1.2 m, bars up to 2.2 m and a door of 1.26 x 2.2 m in the middle“; `props.test.js` „puts wood to 1.2 m, bars from 1.2 to 2.2 m and the running rail at 2.4 m“)
- [x] Über der Holzwand ist durch das Gitter in jede Box zu sehen: Ein Pferd und auch ein Pony
  (Widerristhöhe etwa 1,40 m) wären von der Gasse aus dahinter zu erkennen (Regeln 4, 12). (Nachweis: `placement.test.js` „shows the withers above the wood wall with room for the bars to be seen through“ für Pferd und Pony)
- [x] Jede Tür lässt sich einzeln öffnen und schließen. Die offene Tür gibt eine Öffnung frei, durch
  die ein Pferd passt, ohne Tür oder Wand zu durchdringen (Regeln 22, 26). (Nachweis: `stable-scene.test.js` „opens only the door of box %i“; `placement.test.js` „lets a horse pass the open door and stay under the rail“; `props.test.js` „keeps the door blade clear of the posts of the opening at every door position“)
- [x] Jede Box ist so groß, dass ein Pferd der Größe Pferd darin parallel zur Front steht, mit einer
  Körperseite zur Gasse und dem Kopf zur Kopfwand, ohne Wände, Krippe oder Tränke zu durchdringen
  (Regeln 4, 19). (Nachweis: `placement.test.js` „a horse in its box“ (kein Vertex in Wand, Front, Krippe, Tränke) und „stands parallel to the front with the head to the head wall“)

### Schnittansicht
- [x] Die Front jeder Box (Holzwand, Gitter und Tür) lässt sich einzeln aus- und wieder einblenden.
  Die Fronten der übrigen Boxen bleiben dabei stehen (Regel 6). (Nachweis: `stable-scene.test.js` „hides the front of box %i and leaves all others (at once)“ für alle 8 Boxen; `props.test.js` „hides one front at a time“)
- [x] Aus- und Einblenden lassen sich als kurzer, weicher Übergang zeigen oder sofort ohne Übergang
  (Regel 6). (Nachweis: `stable-scene.test.js` „fades with a transition: 0 < reveal < 1 after 0.2 s, at the target after 0.4 s“; `props.test.js` „reveal patch“, „ordered dithering“)
- [x] Bei ausgeblendeter Front ist von der Stallgasse aus das ganze Innere der Box bis zum Boden
  frei zu sehen: Krippe, Tränke, Einstreu, Seitenwände und Rückwand. Von der Front bleibt nichts im
  Bild, das sie verdeckt (Regeln 6, 19, 36). (Nachweis: `stable-scene.test.js` „shows the inside of a box without its front, from the aisle“ und „stops the view at the front while it stands“ (Strahlen-Prüfung))
- [x] Aus- und Einblenden der Front und Öffnen und Schließen der Tür sind unabhängig voneinander:
  Nach dem Einblenden steht die Tür so wie vor dem Ausblenden (Regeln 6, 22). (Nachweis: `stable-scene.test.js` „is independent of the front: open, hide, show gives an open door again“, „keeps the door independent with transitions running“; `props.test.js` „keeps the position of a door that is hidden“)

### Ausstattung der Box
- [x] In jeder der 8 Boxen gibt es eine Krippe, eine Tränke und Einstreu auf dem Boden
  (Regeln 15, 18, 21). (Nachweis: `stable-scene.test.js` „has a manger, a trough and bedding of visible size in every box“)
- [x] Die Krippe hängt an der Kopfwand mittig vor dem Platz des Pferdes, die Tränke in der hinteren
  Ecke der Kopfwand. Das ist in allen 8 Boxen gleich (Regeln 15, 18). (Nachweis: `layout.test.js` „hangs the manger on the head wall, in front of the horse“, „puts the trough in the back corner of the head wall“, „has the same fittings relative to x0 in every box“)
- [x] Krippe und Tränke sind getrennt und klar voneinander zu unterscheiden (Regeln 15, 18). (Nachweis: `layout.test.js` „keeps manger and trough apart by at least 0.3 m“; `props.test.js` „has a clean light manger inside and tells manger and trough apart by shape and colour“)
- [x] Für Pferd und Pony ist je ein Platz in der Box festgelegt, in allen 8 Boxen gleich: parallel
  zur Front, eine Körperseite zur Gasse, Kopf zur Kopfwand. Die Brust steht bei Pferd und Pony im
  selben Abstand zur Kopfwand (Regeln 12, 18, 19). (Nachweis: `layout.test.js` „puts the chest of both sizes 0.95 m in front of the head wall, in every box“, „turns the head to -X“; `placement.test.js` „keeps the chest 0.95 m in front of the head wall“)
- [x] Krippe und Tränke hängen so, dass ein Pferd (Widerristhöhe etwa 1,65 m) und ein Pony (etwa
  1,40 m) von ihrem Platz aus Heu und Wasser mit dem Maul erreichen können, ohne Schritt und ohne
  Drehen. Geprüft wird rechnerisch: das Pferd mit seinen Körpermaßen, das Pony mit den Maßen des
  Pferdes im Verhältnis 1,40 : 1,65 (Regeln 12, 18, 19). (Nachweis: `placement.test.js` „reaches the hay/water without a step and without turning“ mit dem ruhigen Pferde-Mesh und dem Pony im Maßstab 1,40 : 1,65)
- [x] Bei ausgeblendeter Front verdeckt ein Pferd oder Pony, das ruhig an seinem Platz steht, aus
  der Stallgasse mit Blick gerade auf die Box weder die Krippe noch die Tränke. Geprüft wird
  rechnerisch: das Pferd mit seinen Körpermaßen, das Pony mit den Maßen des Pferdes im Verhältnis
  1,40 : 1,65 (Regeln 6, 12, 36). (Nachweis: `placement.test.js` „does not cover manger or trough from the aisle when the front is hidden“ (Raycaster, Pferd und Pony))

### Krippe und Tränke
- [x] Die Krippe jeder Box kann leer sein oder Heu enthalten. Die Tränke jeder Box kann wenig Wasser
  enthalten oder gefüllt sein (Regel 15). (Nachweis: `props.test.js` „starts empty: no hay, little water“, „shows hay 0.2 m and more above the rim“, „keeps the water the same size and shows the amount on a level gauge“; `stable-scene.test.js` „supplies“)
- [x] Krippe und Tränke lassen sich je Box einzeln umschalten, unabhängig voneinander und von den
  anderen Boxen (Regel 15). (Nachweis: `stable-scene.test.js` „fills the manger of one box only“, „fills the trough of one box only and leaves the hay alone“)
- [x] Die beiden Stände der Krippe und die beiden Stände der Tränke sind bei ausgeblendeter Front
  auf einen Blick zu unterscheiden, auf jeder der drei Grafikstufen (Regel 15). (Nachweis: `props.test.js` „looks the same on every level“, Heu ≥ 0,2 m über dem Rand, Füllstandsanzeige; `stable-scene.test.js` „shows full water with at least three times the blue of a little water, from the aisle“; Bilder je Stufe im Review)
- [x] Ein Wechsel lässt sich als kurzer, sichtbarer Übergang zeigen (Heu erscheint in der Krippe,
  das Wasser steigt) oder sofort ohne Übergang. Beim Aufbau der Szene steht jede Krippe und jede
  Tränke sofort im richtigen Stand, ohne Übergang (Regeln 15, 18). (Nachweis: `stable-scene.test.js` „shows an intermediate state with a transition and the target after its duration“, „shows the state at once when the scene is new, without any update“)
- [x] Ohne Vorgabe zeigen Krippe und Tränke den leeren Stand: Die Krippe ist leer, in der Tränke
  steht nur wenig Wasser. So steht eine freie Box da (Regeln 5, 15). (Nachweis: `stable-scene.test.js` „shows every front, closes every door, empties every manger, a little water, clean bedding“; `props.test.js` „starts empty: no hay, little water“)
- [x] Eine leere Krippe und eine Tränke mit wenig Wasser sehen sauber und ordentlich aus. Die Box
  wirkt damit nicht traurig, vernachlässigt oder drängend (Regel 15). (Ob Krippe und Tränke sauber und nicht traurig wirken, ist eine subjektive Abnahme (Kind bzw. Product Owner); belegt sind nur helle Krippe innen und helles Wasser (`props.test.js` „has a clean light manger inside …“, „keeps water bright even when low“). Von der Koordination am 2026-12-06 an den Bildern der Review-Runde 4 freigegeben; die Abnahme durch Zoe folgt mit dem Stall.)

### Zustand der Box
- [x] Jede Box kann genau einen von drei Zuständen zeigen: schmutzig, ausgemistet, sauber
  (Regel 21). (Nachweis: `stable-scene.test.js` „shows %s in one box and leaves the others“, „throws for an unknown state and ignores a repeated value“; `bedding.test.js` „knows the three states of a box and throws for anything else“)
- [x] Schmutzig zeigt Mist und dunkle Einstreu. Ausgemistet zeigt keinen Mist und nur wenig alte
  Einstreu. Sauber zeigt frische, helle Einstreu ohne Mist (Regel 21). (Nachweis: `bedding.test.js` „clean: …“, „mucked: …“, „dirty: …“, „shows manure only on dirty bedding“, „shows mucked bedding thin and over part of the floor“)
- [x] Die drei Zustände sind bei ausgeblendeter Front auf einen Blick zu unterscheiden, auf jeder
  der drei Grafikstufen (Regel 21). (Nachweis: `bedding.test.js` „tells the three states apart at a glance“ (Leuchtdichte, Höhe, Mist) und „is the same on every level“; Bilder je Stufe im Review)
- [x] Jede Box zeigt ihren Zustand unabhängig von den anderen Boxen (Regel 21). (Nachweis: `stable-scene.test.js` „shows three boxes in three states“; `bedding.test.js` „changes one box and leaves the others as they were“)
- [x] Ein Wechsel des Zustands lässt sich als kurzer, sichtbarer Übergang zeigen (Mist verschwindet,
  frisches Stroh breitet sich aus). Beim Aufbau der Szene steht jede Box sofort im richtigen
  Zustand, ohne Übergang (Regel 21). (Nachweis: `stable-scene.test.js` „changes with a transition: mucked to clean grows the bedding over a second“, „lets the manure go away when a dirty box is mucked“, „shows the state at once when the scene is new“; `bedding.test.js` „mixLook“)
- [x] Eine Box, für die kein Zustand gesetzt ist, sieht sauber aus. So steht eine freie Box bereit,
  und ein neues Pferd beginnt mit sauberer Box (Regeln 5, 27). (Nachweis: `stable-scene.test.js` „shows every front, closes every door, … clean bedding“; `bedding.test.js` „starts clean in every box“)
- [x] Eine schmutzige Box sieht nach Stall-Alltag aus und wirkt nicht abstoßend (Regel 15). (Ob die schmutzige Box nach Stall-Alltag und nicht abstoßend wirkt, ist eine subjektive Abnahme; belegt sind gedämpfte Mist-Farbe und höchstens fünf Haufen (`bedding.test.js` „keeps the manure colour muted and brown“). Von der Koordination am 2026-12-06 an den Bildern der Review-Runde 4 freigegeben; die Abnahme durch Zoe folgt mit dem Stall.)

### Effekte
- [x] Die Szene kann an einer beliebigen Stelle drei kurze Effekte zeigen: Staub für abfallenden
  Schmutz, fliegende Strohhalme und Wasser als Strahl mit Spritzern (Regeln 19, 21, 22). (Nachweis: `particles.test.js` „effects at any point“, „shows a water jet from the given start to the point, then splashes“; `stable-scene.test.js` „effects“)
- [x] Jeder Effekt endet von selbst und hinterlässt danach nichts im Bild (Regeln 19, 21, 22). (Nachweis: `particles.test.js` „%s ends by itself and leaves nothing to draw“ für Staub, Stroh und Wasser)

### Licht und Wirkung
- [x] Der Stall wirkt hell und freundlich: Gasse, Inneres der Boxen, Krippe, Tränke und Einstreu
  sind auf jeder Grafikstufe gut zu erkennen. Es gibt keine dunklen Ecken, auch nicht in der
  hinteren Ecke mit der Tränke (Regeln 4, 15). (Hell und freundlich ist eine subjektive Abnahme am Bild bzw. Gerät; belegt sind nur die gleichmäßige Bestrahlung (`stable-scene.test.js` „lights the walls, floor and doors from every side nearly alike“) und die Bild-Messung an der Tränken-Ecke im Review. Von der Koordination am 2026-12-06 an den Bildern der Review-Runde 4 freigegeben; die Abnahme durch Zoe folgt mit dem Stall.)
- [x] Holz, Gitter, Stroh, Heu und Wasser sind als solche zu erkennen (SRT-Regel 3). (Ob Holz, Gitter, Stroh, Heu und Wasser als solche erkannt werden, ist eine subjektive Sicht-Abnahme; die Bilder je Stufe liegen dem Review bei. Von der Koordination am 2026-12-06 an den Bildern der Review-Runde 4 freigegeben; die Abnahme durch Zoe folgt mit dem Stall.)
- [x] Alles im Stall entsteht zur Laufzeit. Es werden keine Bild-, Modell- oder Schriftdateien
  geladen (SRT-Regel 2). (Nachweis: `grep -rnE "Loader|fetch\(|\.(png|jpe?g|glb|gltf|woff2?)" src/adapters/view3d/stable` leer; keine Binärdatei im Diff; Smoke `stable-scene.spec.js` S1 „nothing fetched“)
- [x] Der Stall lässt sich auf jeder der drei Grafikstufen aufbauen und zeigt auf jeder dieselben
  Teile: Gasse, 8 Boxen mit Front und Ausstattung, Waschplatz. Unterschiede gibt es nur in den
  Feinheiten (Regel 9). (Nachweis: `stable-scene.test.js` „has the same meshes and instance counts, except the straws and the effect pools“; Smoke `stable-scene.spec.js` S1 (low), S2 (medium, high))

### Speicher und Obergrenzen
- [x] Für den Stall gibt es je Grafikstufe eine Speicher-Abschätzung. Sie zählt alles mit, was der
  Stall in den Grafikspeicher lädt: Bildpuffer, Gebäude, Ausstattung, Einstreu, Effekte und die
  Pferde einschließlich Decken, Sattel und Zaum (Regel 9, SRT-Regeln 3, 4). (Nachweis: `stable-budget.test.js` „estimateStableMB“ (jeder Term einzeln, „is larger by exactly the bytes of the horses“) und „holds geometry, instance buffers and effect pools within STABLE_STATIC_MB“)
- [x] Die Abschätzung rechnet die Pferde so, wie sie dargestellt werden: Pferde derselben Größe und
  Detailstufe teilen sich die Geometrie. Ein Pony zählt wie ein Pferd; stehen beide Größen im Stall,
  zählt die Geometrie je Größe einmal (Regel 9). (Nachweis: `stable-budget.test.js` „counts the shared calm body once for eight calm horses of one size“, „counts the geometry once per size when horses and ponies stand together“, „a pony counts like a horse“)
- [x] Auf jeder der drei Grafikstufen ist der abgeschätzte Grafikspeicher des voll belegten Stalls
  (8 Pferde, beide Größen, einschließlich Decken, Sattel und Zaum) nicht größer als der des
  Reitplatzes auf derselben Stufe (Regel 9). (Nachweis: `stable-budget.test.js` „on %s with eight horses, every mix and every focus box“)
- [x] Das gilt auch, nachdem eine Stufe an die vorsichtige Speicher-Grenze des Geräts angepasst
  wurde (geringere Auflösung, Schattenqualität, Dichte der Umgebung), und zwar für jedes Ergebnis
  dieser Anpassung (Regel 9, SRT-Regel 4). (Nachweis: `stable-budget.test.js` „for every result of fitPresetToBudget over windows, ratios, antialiasing and budgets“, „also with the textures of a real world“)
- [x] Im Stall gibt es auf keiner Grafikstufe Echtzeit-Schatten. Dafür wird kein Grafikspeicher
  belegt (Regel 9). (Nachweis: `stable-scene.test.js` „switches the shadow map of the renderer off on every level and every stage“, „nothing casts a shadow“; `stable-budget.test.js` „shadows, environment map, scenery and the textures of the world do not count“)
- [x] Der Stall ohne Pferde braucht höchstens 20 Draw Calls auf „Niedrig", 24 auf „Mittel" und 30
  auf „Hoch". Das sind die Obergrenzen der Architektur (Regel 9). (Nachweis: `stable-budget.test.js` „stays within the draw calls with all three effects running“)
- [x] Diese Obergrenzen gelten auch, während die Front einer Box ausgeblendet ist oder gerade aus-
  oder einblendet und während eine Tür offen steht (Regel 9). (Nachweis: `stable-budget.test.js` „stays within the draw calls with fronts hidden, half hidden and a door open“)
- [x] Der Stall lässt auf jeder Stufe Raum für acht Pferde: Stall und acht Pferde in der Darstellung
  der Stufe haben zusammen höchstens 40 000 Dreiecke auf „Niedrig", 50 000 auf „Mittel" und 110 000
  auf „Hoch" (Obergrenzen der Architektur). Gerechnet wird mit den Dreiecken der Pferde je
  Detailstufe und einem festen Ansatz für Decken, Sattel und Zaum; ein Pony zählt wie ein Pferd
  (Regel 9). (Nachweis: `stable-budget.test.js` „keeps the triangles of the stable below the static limit“, „keeps the eight horses of every occupancy with the stable below the triangle limit“, „eight horses with the stable stay within the limit on %s“)
- [x] Der feste Ansatz für Decken, Sattel und Zaum je Pferd ist ein benannter Wert, der sich
  abrufen lässt. Speicher-Abschätzung und Obergrenze für Dreiecke rechnen mit genau diesem Wert
  (Regel 9). (Nachweis: `stable-budget.test.js` „gear allowance“ (`GEAR_ALLOWANCE` exportiert und eingefroren, `gearAllowance`); `horseLoad` rechnet nur mit `gearAllowance`, `estimateStableMB` nur mit `horseLoad`)

### Szenenwechsel
- [x] Der Stall ist die zweite Szene neben dem Reitplatz. Beim Wechsel in den Stall und zurück
  liegen Stall und Reitplatz nie gleichzeitig im Grafikspeicher (Regel 9). (Nachweis: Smoke `stable-scene.spec.js` S1 (zwischen den Szenen netto frei); `graphics-scenes.spec.js` unverändert grün; `scene-slot.test.js` „never lets two scenes hold GPU objects“)
- [x] Nach dem Verlassen des Stalls liegen von ihm keine Geometrien und keine Texturen mehr im
  Grafikspeicher (Regel 9). (Nachweis: `stable-budget.test.js` „gives everything back on evictGpu, after high to low and after a lost context“; `scene-slot.test.js` „puts geometries and textures on the GPU and gives all of them back“; Smoke S1, S2)
- [x] Nach zehn Wechseln zwischen Reitplatz und Stall liegt nicht mehr im Grafikspeicher als nach
  dem ersten Hin und Zurück (Regel 9). (Nachweis: Smoke `stable-scene.spec.js` S1 „ten round trips without growth“)
- [x] Nach dem erneuten Betreten zeigt der Stall dieselben Zustände der Boxen und dieselben Stände
  von Krippe und Tränke wie vor dem Verlassen (Regeln 9, 15). (Nachweis: `stable-scene.test.js` „keeps every state over evictGpu and an activation like the slot does it“; `scene-slot.test.js` „goes back without building the scene a second time“)
- [x] Geht die 3D-Darstellung verloren, während der Stall gezeigt wird, ist er nach der
  Wiederherstellung wieder vollständig zu sehen: mit denselben Zuständen der Boxen, denselben
  Ständen von Krippe und Tränke, denselben ein- oder ausgeblendeten Fronten und denselben offenen
  oder geschlossenen Türen (Regel 10). (Nachweis: `stable-scene.test.js` „survives the loss of the context with the states unchanged“ (Zustände, Vorräte, Fronten, Türen); Smoke `stable-scene.spec.js` S3)
- [x] Der Reitplatz braucht je Grafikstufe nicht mehr Dreiecke, Draw Calls und geschätzten
  Grafikspeicher als vor diesem Ticket (SRT-Regeln 3, 4). (Nachweis: `world.js`, `arena-scene.js`, `engine.js`, `horse/`, `quality.test.js`, `world-budget.test.js`, `world-stages.test.js` unverändert seit `5ef2417` und grün; `stable-budget.test.js` „does not change the estimate of the arena“)
- [x] Im normalen Spiel ist der Stall noch nicht erreichbar. Das Hauptmenü hat dieselben Einträge
  wie bisher (SRT-Regel 53). (Nachweis: `src/main.js`, `src/adapters/ui/` und `tests/smoke/app.spec.js` unverändert seit `5ef2417`; `useScene` nur in Engine und Testzugang; Smoke `app.spec.js` grün)

## Links
- Konzept: [../concept.md](../concept.md) Regeln 2, 4, 6, 9, 15, 18, 21, 22 (dazu 5, 10, 12, 19, 26,
  27, 36), Begriffe „Stall" und „Box", Abschnitt „Auswirkungen auf den Springreiten-Trainer"
  (Regel 4)
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regel 4 (wird
  angepasst: Die Speicher-Abschätzung gilt auch für den Stall; nach STA-004, vor STA-016);
  Regeln 2, 3, 53 (dieses Ticket ändert sie nicht; Bezug der Akzeptanzkriterien)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Engine: Szenen-Slots" (Anmeldung der Szenen in `scene-slot.js`), „Stall-Szene
  (`view3d/stable/`)" (Layout, Stellung in der Box, Schnittansicht, Schnittstelle der Szene mit
  `setBoxState` und `setSupplies`, Tabelle „Darstellungs-Stufen", Speicher), „Tests" (Budget),
  „Entscheidungen" (keine Echtzeit-Schatten, Szenen-Slots, Schnittansicht, Krippe vor dem Kopf und
  Tränke in der hinteren Ecke der Kopfwand), „Umsetzungswellen und Datei-Ownership" (Reihenfolge in
  Welle 2; nur ein Ticket zur Zeit passt das Layout an; SRT-Konzept: jedes Ticket ändert nur seine
  Sätze)
- Vorgänger: STA-001 (Zahl der Boxen), STA-004 (Szenen-Slots der Engine mit dem Eintrag `stable`
  in `scene-slot.js`, Testzugang, Abfrage des Grafikspeichers; ändert Regel 4 des SRT-Konzepts vor
  diesem Ticket), STA-005 (Pferde-Darstellung: Körpermaße und Kennzahlen für Prüfung, Abschätzung
  und Obergrenzen)
- Gleiche Welle, parallel: STA-007, STA-008, STA-009, STA-010, STA-015
- Nachfolger: STA-011 (Maul erreicht Krippe und Tränke; passt bei Bedarf zuerst das Layout an),
  danach STA-013 (schaltet Front, Tür, Vorräte und Zustand der Box; nächstes Glied der
  Szenen-Kette), STA-014 (darauf aufbauend STA-016, STA-018, STA-020, STA-022), STA-024
  (Budget-Test mit den echten Kennzahlen aus STA-010)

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (die vier Sicht-Kriterien von der Koordination freigegeben; der letzte Review-Befund (Füllstandsanzeige ragte aus dem Rahmen) ist behoben)
- [x] Quality Gates grün, Review ohne blocker/major (Gate full grün: lint, format, test 2708/2708, build, smoke 116/116; 4 Review-Runden mit frischen Opus-Reviewern (Code, Standards, Sicht), danach Fix der Füllstandsanzeige mit QA-Prüfung: 0 blocker/major)
- [x] Konzept/Doku nachgezogen (Nachweis: SRT-Konzept Regel 4 um den Satz zum Stall ergänzt; Architektur „Festlegungen zur Stall-Szene (STA-012)“ und Schnittstelle additiv ergänzt; Mini-Spec `docs/specs/pferdestall/STA-012-stall-szene.md`)
- [ ] PR/MR gemerged

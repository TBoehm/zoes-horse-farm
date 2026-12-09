---
id: STA-013a
title: Stall-Pferde und Kamera – Pferde in den Boxen, Gasse, Nahansicht, Satteln
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-005, STA-009, STA-010, STA-012, STA-025b]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 3 laut Architektur, erstes Ticket
auf dem Weg zu „Release 2" (Stall ansehen, Pferd wählen und reiten). Für das Kind noch unsichtbar:
Der Stall ist erst mit STA-016a über das Hauptmenü erreichbar.

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen): STA-013 ist in zwei
Tickets geteilt. Dieses Ticket (STA-013a) liefert, was Release 2 braucht: Pferde in den Boxen mit
ihrem Pflege-Zustand, Kamera für Gasse und Nahansicht, Schnittansicht, Darstellungs-Stufen,
Budget mit acht Pferden, Satteln, Anker, Angaben für Tests und die Prüf-Seite. STA-013b liefert
danach die Abläufe Trockenführen, Abspritzen (mit nassem Fell) und Einzug sowie den Nachweis der
Ruhe-Haltung im Bild. Dieses Ticket hängt deshalb nicht mehr von STA-011 ab: Kopf-Ziel und Fressen
gibt der Bestand als Werte an das Pferd, sichtbar werden sie erst mit den Bewegungen aus STA-011.
Neu ist der Anker `pet` (Punkt an Hals und Schulter) für das Streicheln per Button in STA-016a
(additive Erweiterung der Schnittstelle, in der Architektur nachgetragen). Reihenfolge der Werte in
`layout.js`: erst dieses Ticket, dann STA-011, dann STA-013b. Was Release 2 dadurch reduziert
zeigt, steht je Regel in der Architektur („Release 2 – reduziertes Verhalten").

Ist:
- STA-012 liefert die Stall-Szene: Stallgasse, 8 Boxen, Waschplatz. Jede Box hat eine Vorderwand
  mit Tür, die sich einzeln aus- und einblenden lässt, eine Tür zum Öffnen und Schließen, Krippe
  (leer oder mit Heu) und Tränke (wenig Wasser oder gefüllt) zum Umschalten und drei Zustände
  (schmutzig, ausgemistet, sauber). Das Layout nennt den Platz des Pferdes je Größe.
- STA-025a und STA-025b liefern Texturen, Ausstattung und Licht (vorgezogen, Architektur
  „Vorgezogene Umsetzung"). Einige ihrer Kriterien prüft dieses Ticket mit seinen Kameras
  (Kreuzprüfungen unten).
- STA-005 liefert Pferde mit geteilter Geometrie, ruhiger Stufe und den Pflege-Haken. STA-009
  liefert das Pony.
- STA-010 liefert die Pflege-Optik hinter den Haken (Schmutz, Schweiß, nasses Fell, Glanz, Decke,
  Sattel, Zaum).
- Die Haken `setCare` und `emote` sind noch ohne sichtbare Wirkung (STA-005; `emote` liefert 0).
  Die Pferde zeigen ihre Lebenszeichen aus `life.js` (Atmen, Blinzeln, Mähne und Schweif).
- Im Stall stehen noch keine Pferde, es gibt keine Stall-Kamera und keine Abläufe. Niemand schaltet
  Vorderwand, Tür, Krippe, Tränke und Zustand der Box.

Soll:
- Der Stall zeigt den Bestand als Pferde in ihren Boxen. Jedes Pferd steht mit einer Körperseite
  zur Stallgasse, den Kopf in Richtung Eingang, vor Krippe und Tränke (Layout der Architektur).
- Der Stand aus dem Spielstand kommt nur über den Bestand in die Szene: je Pferd Schmutz je
  Körperstelle, Schweiß, Decke und Kopfhaltung; je Box Krippe, Tränke und Zustand der Box.
- Eine Kamera gleitet durch Gasse und Nahansicht. Sie bleibt immer in der Stallgasse. Für die
  Nahansicht blendet die Vorderwand der gezeigten Box aus (Schnittansicht), damit das ganze Pferd
  bis zu den Hufen, die Krippe und die Tränke frei zu sehen sind. Die Wahl nach „Reiten" (STA-021)
  und „Aussehen/Name" (STA-016a, STA-017) nutzen dieselbe Kamera und dieselbe Schnittansicht.
- Satteln läuft als kurzer Ablauf von selbst: Sattel und Zaum erscheinen in einer kurzen Animation.
- Release 2 (bis STA-011 und STA-013b): Kopf-Ziel, Fressen und Reaktionen haben noch keine
  sichtbare Bewegung; Trockenführen, Abspritzen und Einzug gibt es als Ablauf noch nicht. Ein
  neues Pferd erscheint über den Bestand sofort in seiner Box (Einzug ohne Animation, STA-022a).

Lesart von Regel 15 (bestätigt): Krippe und Tränke zeigen Hunger und Durst in jeder belegten Box,
auf jeder Grafikstufe. Die Zeichen am Pferd selbst (Schmutz, Schweiß, Kopfhaltung) zeigt nur ein
voll dargestelltes Pferd.

Prüfung: Die Bedienung kommt erst mit STA-016a. Bis dahin wird über eine Prüf-Seite mit fester Tour
und festem Beispiel-Bestand geprüft. Der freie Bereich des echten Layouts kommt ebenfalls erst mit
STA-016a (`stable-layout.js`). Hier wird die Kamera der Nahansicht deshalb mit fest vorgegebenen
Bereichen geprüft (Unit-Test von `closeShot(layout, box, size, viewRect)` für Pferd und Pony); die
Prüfung mit dem echten Layout ist ein Akzeptanzkriterium von STA-016a. Alle Tests warten auf die
Angaben der Szene (Kamera angekommen, kein Ablauf läuft), nicht auf feste Zeiten.

Nachweis am Layout: STA-012 hat rechnerisch geprüft, dass Pferd und Pony Krippe und Tränke nicht
verdecken (Pony gerechnet als Pferd × 1,40 / 1,65). Dieses Ticket weist es in der Nahansicht mit dem
echten Pferd und dem echten Pony in Ruhe-Haltung nach. Scheitert der Nachweis, passt dieses Ticket
die Werte in `layout.js` an (Platz des Pferdes je Größe, Höhe und Lage von Krippe und Tränke). Es
passt immer nur ein Ticket zur Zeit die Werte in `layout.js` an: erst dieses Ticket, dann STA-011
(Maul erreicht Krippe und Tränke), dann STA-013b (Verdecken mit den Kopf-Haltungen). Die Nachweise
aus STA-012 und STA-025b bleiben als Tests bestehen und müssen nach einer Anpassung grün sein;
`layout.js` hat in STA-025b nur additive Werte bekommen.

Vorgänger STA-010 (Pflege-Optik): Dieses Ticket gibt den Pflege-Zustand aus dem Bestand an die Haken
aus STA-005 weiter. Akzeptanzkriterien zur Pflege-Optik (Schmutz, Schweiß, Decke, Sattel) werden
mit den echten Darstellungen geprüft, nicht nur an den Vorgaben für die Haken: Die Tests arbeiten
mit dem echten Pferd und dem echten Pony samt Pflege-Optik, und die Prüf-Seite zeigt den
Beispiel-Bestand damit im Bild. Kopf-Ziel und Fressen werden hier an den Werten geprüft, die das
Pferd bekommt (STA-011 liefert die Bewegung, STA-013b den Nachweis im Bild).

Paralleler Beginn: Die reinen Module (`stable-camera.js`, die rechnerischen Teile von
`stable-horses.js`) dürfen beginnen, solange STA-025b noch läuft. `stable-scene.js` und `layout.js`
ändert dieses Ticket erst nach dem Merge von STA-025b.

## Ziel
Jedes Pferd steht sichtbar in seiner Box und zeigt dort seinen Pflege-Zustand, die Kamera gleitet
weich durch Gasse und Nahansicht, und das Satteln läuft als kurzer Ablauf von selbst ab.

## Scope
- In, Regeln:
  - Regel 4: Pferd sichtbar in jeder belegten Box; Kamera für Gasse und Nahansicht.
  - Regel 6: Pferd groß in der Nahansicht; Vorderwand der gezeigten Box aus- und einblenden.
  - Regel 9: welche Pferde voll und welche ruhig und vereinfacht dargestellt sind; halbe Bildrate
    der übrigen Pferde auf „Hoch"; ein weicher Schatten-Fleck je Pferd statt Echtzeit-Schatten;
    Obergrenzen und Speicher-Abschätzung aus STA-012 mit acht echten Pferden nachweisen.
  - Regel 10 (nur): Nach der Wiederherstellung einer verlorenen 3D-Darstellung stehen Pferde,
    Kamera und Schnittansicht wie davor.
  - Regel 12 (nur): Die Kamera der Nahansicht passt zur Größe.
  - Regel 15: Bestand zur Szene (Zeichen offener Bedürfnisse am Pferd, Kopf-Ziel und Fressen als
    Werte für das Pferd, Krippe und Tränke je Box); welche Pferde Zeichen zeigen.
  - Regel 19 (nur): Stellung des Pferdes in der Box, damit alle Körperstellen ohne Drehen zu sehen
    sind.
  - Regel 20 (nur): Anker der Streichel-Stelle an Hals und Schulter für das Streicheln per Button.
  - Regeln 21, 32 (nur): Jede Box zeigt den Zustand aus dem Spielstand (schmutzig, ausgemistet,
    sauber).
  - Regel 22 (nur): Decke an jedem Pferd zu sehen.
  - Regel 27 (nur): Ein Pferd, das über den Bestand neu dazukommt, steht sofort in seiner Box, und
    Krippe und Tränke sind gefüllt.
  - Regel 28: Satteln als Ablauf, abbrechbar; keine Decke im Bild, solange gesattelt.
  - Regel 33 (nur): Eine Box, deren Pferd nicht mehr im Bestand steht, erscheint wieder als freie
    Box.
  - Regel 36: Pferd, Krippe, Tränke und Boden der Box im freien Bereich der Nahansicht.
  - Regel 5 (nur für die Darstellung): freie Box ohne Pferd.
- In, Module laut Architektur (`src/adapters/view3d/stable/`): `stable-horses.js`,
  `stable-camera.js` (rein; `aisleShot`, `closeShot`, `glidePose`), `sequences.js` (nur
  `saddleUp`); an der Stall-Szene (`stable-scene.js` aus STA-012) `setRoster`,
  `setFocus(box, 'aisle' | 'close')`, `onSettled`, `horse`, `play('saddleUp')`, `anchors`,
  `project`, `debugState`.
- In: `play` kennt bis STA-013b nur `saddleUp`. Jede andere Art (`dryWalk`, `wash`, `moveIn`) wird
  abgewiesen (Fehler), ohne dass sich etwas in der Szene ändert; in Release 2 ruft sie niemand auf.
  `setFocus(…, 'run')` und `followShot` kommen mit STA-013b.
- In: `anchors(box)` bekommt zusätzlich `pet`: einen Punkt an Hals und Schulter, der den Knochen des
  Pferdes folgt (Pferd und Pony). STA-016a lässt dort das Hand-Symbol beim Streicheln per Button
  streichen. Das ist eine additive Erweiterung der Schnittstelle; die Architektur trägt sie nach.
- In: `setRoster` ist der einzige Weg, auf dem der Stand aus dem Spielstand in die Szene kommt. Es
  setzt je Pferd Aussehen, Schmutz je Körperstelle, Schweiß, Decke und die Ruhe-Haltung (`setCare`
  mit `head` und `eating`: Kopf zum Futter bei offenem Hunger, sonst Kopf zur Tränke bei offenem
  Durst, sonst keines von beiden; Fressen nur ohne offenen Hunger). Es ruft je Box `setBoxState`
  und `setSupplies` (beide aus STA-012): in jeder Box, unabhängig von der Grafikstufe und davon,
  wie das Pferd dargestellt ist. Freie Box: Zustand „sauber", Krippe leer, Tränke im Stand „wenig
  Wasser". Das wird auch gesetzt, wenn die Box vorher belegt war (etwa nach „Fortschritt
  löschen"): Die Stall-Szene behält ihren Stand über das Verlassen des Stalls hinaus (Architektur
  „Engine: Szenen-Slots"), und `setRoster` entfernt dann auch das Pferd aus dieser Box. Die
  Stufen-Regel `stable-lod.js` aus STA-005 wird hier angewendet.
- In: Ein Pferd, das neu im Bestand steht und noch nicht in der Szene ist, legt `setRoster` sofort
  an seinem Platz an (Einzug ohne Animation in Release 2, STA-022a). Krippe und Tränke seiner Box
  folgen dem Bestand wie bei jeder Box. Den Einzug als Ablauf (`play('moveIn')`, das Pferd kommt
  vom Eingang) liefert STA-013b; ein so angekommenes Pferd übernimmt `setRoster` dann ohne Sprung.
- In: `setRoster` setzt nur Kopfziel und Fressen, nie den gehobenen Huf (`hoof`). Den Huf hebt
  allein die Putz-Auswahl (`selections/groom.js`, STA-019) über
  `stable.horse(box).setCare({ hoof })` und setzt ihn wieder ab. Das Zusammenführen liefert dieses
  Ticket, nicht STA-011 (Review-Runde 2 der Umplanung, 2026-12-06): Das Stall-Pferd in
  `stable-horses.js` merkt sich die zuletzt gesetzten Werte (`head`, `eating`, `hoof`), übernimmt
  bei `setCare` nur die übergebenen Felder und behält die übrigen. Den Haken `setCare` des Pferdes
  aus STA-005 ruft es immer mit dem ganzen zusammengeführten Stand auf; STA-011 setzt dahinter nur
  die Bewegung. Aus den gemerkten Werten liest `debugState()`. Das Kriterium zum gehobenen Huf beim
  Nachführen ist damit ohne STA-011 erfüllbar. Bis STA-011 haben `setCare` und `emote` keine
  sichtbare Wirkung; die gemerkten Werte gelten trotzdem (Release 2, Regeln 9 und 15 reduziert).
- In: `emote(kind)` des Stall-Pferds (`horse(box)`) liefert die Dauer der Reaktions-Bewegung in
  Sekunden, so wie das Pferd sie nennt (bis STA-011: 0). Der Pflege-Weg (STA-016a) rechnet mit
  dieser Dauer.
- In: `setRoster` setzt nur Schmutz und Schweiß (`setLook` mit `dirt` und `sweat`), nie den Wert
  „nass" (`wet`). `setLook` übernimmt nur die übergebenen Werte (STA-010). „Nass" setzt allein die
  Zeitleiste des Abspritzens (STA-013b).
- In: `setRoster` während eines laufenden Satteln stört das Satteln nicht.
- In: Jedes Stall-Pferd bekommt auf jeder Grafikstufe einen weichen Schatten-Fleck am Boden
  (`stable-horses.js`; keine Echtzeit-Schatten). Er zählt im Dreiecks-Budget des Pferdes. Er hat
  keine eigene Textur und deshalb keinen Anteil in der Speicher-Abschätzung (`estimateStableMB`).
  Dass er dem Pferd in den Abläufen folgt, prüft STA-013b.
- In: Wiederherstellung nach einem Verlust der 3D-Darstellung (`restoreAfterContextLoss` der
  Stall-Szene; Architektur „Engine: Szenen-Slots"): Die Szene stellt auch die Teile dieses Tickets
  selbst wieder her. Das sind alle Pferde mit Aussehen, Schmutz und Schweiß, Decke, Sattel, den
  gemerkten Werten für Kopfhaltung und gehobenen Huf und dem Schatten-Fleck, dazu der Stand der
  Kamera und der Schnittansicht. Der Aufrufer muss dafür `setRoster`, `setTack` und `setCare`
  nicht neu aufrufen. Welche Pferde voll und welche ruhig dargestellt sind, folgt der Grafikstufe,
  die danach gilt (`stable-lod.js`). STA-012 sichert die Wiederherstellung für Boxen, Vorräte,
  Fronten und Türen ab, STA-010 für das einzelne Pferd; dieses Ticket weist sie für den Stall mit
  acht Pferden nach (Test mit der Stall-Szene, Stand über `debugState()`).
- In: Die Speicher-Abschätzung zählt Decken, Sattel und Zaum mit dem festen Ansatz aus STA-012
  (benannter Wert). Mit den echten Kennzahlen aus STA-010 rechnet STA-024.
- In: Jedes Pferd steht an dem Platz, den `layout.js` (STA-012) für seine Größe nennt: Die Brust
  steht bei Pferd und Pony im selben Abstand zur Kopfwand.
- In: Die Zeitleiste des Sattelns in `sequences.js` steuert den Sattel (`setTack`). Abbrechen setzt
  sofort `setTack(0)`.
- In: Prüf-Seite `?testhooks&harness=stable&level=…` (`src/adapters/platform/render-harness.js`) mit
  fester Tour und festem Beispiel-Bestand, für Sicht-Prüfung und die Prüfung am Gerät vor Release 2
  (Bildraten-Anzeige). Dieses Ticket legt `render-harness.js` an; STA-013b ergänzt die Tour um die
  Abläufe, STA-024 ergänzt Messwerte und `shot`. Tour hier: Gasse 1 → 8, Nahansicht eines Pferdes
  und eines Ponys, Satteln.
- In: Einstieg der Prüf-Seite `harness=stable`: Er liegt ganz in
  `src/adapters/platform/test-hooks.js`, meldet die Prüf-Seite (`render-harness.js`) als
  Bildschirm an und öffnet sie unmittelbar nach dem Start anstelle des Startbildschirms;
  `src/main.js` bleibt unverändert. Datei-Ownership laut Architektur: `test-hooks.js` ändern
  nacheinander STA-004 (`gpuMemory()`, Zugang zum Szenenwechsel), STA-025a (`stable()` mit nur
  `assets`), dieses Ticket (nur dieser Einstieg), STA-016a (`stable()` ohne `spots`, `stableEnter()`,
  `stableUnavailable()`) und STA-016b (das Feld `spots` und `stableTestSelection()`).
- In: Angaben für Tests an der Stall-Szene: `debugState()` (nur lesen) nennt, ob die Kamera
  gerade fährt (`cameraMoving`), ob gerade ein Ablauf läuft (`runPlaying`; hier nur das Satteln),
  je Pferd, ob es gesattelt ist (`saddled`), ob seine Decke gezeichnet wird (`blanketVisible`), wie
  nass sein Fell ist (`wet`, bis STA-013b immer 0) und welchen Huf es gehoben hat (`hoof`, der
  gemerkte Wert), und je Box den Zustand der Box (`state`), Heu in der Krippe (`hay`) und den
  Wasserstand der Tränke (`water`). Das Feld `assets` aus STA-025a bleibt. Die Angaben folgen dem
  Bild. `debugState()` ist die Grundlage für den Testhaken in STA-016a (Felder `settled`,
  `horses`, `boxes`) und für die Prüf-Seite.
- In: Smoke in einer eigenen Datei `tests/smoke/stable-harness.spec.js` (Prüf-Seite lädt je
  Grafikstufe und fährt die Tour ohne Fehler). Der Test wartet auf die Angaben der Szene (Kamera
  angekommen, kein Ablauf läuft), nicht auf feste Zeiten. `tests/smoke/stable.spec.js` gehört
  STA-016a.
- In: Kreuzprüfungen aus STA-025b mit den Kameras dieses Tickets (Architektur „Vorgezogene
  Umsetzung"): Sichtstrahlen aus `aisleShot` und `closeShot` zu Maul, Krippe, Tränke,
  Füllstandsanzeige, Einstreu und Schild-Anker; Werkzeugleiste und Ballen in keiner Nahansicht.
  Rückt dabei ein Dekor-Teil, ändert dieses Ticket nur dessen Lage in `decor-plan.js` innerhalb
  der Grundregeln aus STA-025b.
- Out: Abläufe Trockenführen, Abspritzen und Einzug, nasses Fell, `onJet`, `walk-path.js`,
  `followShot`, `setFocus(…, 'run')`, Fronten und Tür in den Abläufen, Tour-Teile der Abläufe und
  die Kreuzprüfungen der Abläufe aus STA-025b (STA-013b).
- Out: Bedienung, Buttons, Tastatur und Box-Schilder; der freie Bereich des echten Layouts und die
  Prüfung der Nahansicht damit bei 568 × 320 Pixeln (STA-016a und folgende).
- Out: Treffer-Erkennung für Zeiger (STA-014a für Boxen, STA-014b für das Pferd).
- Out: Pony-Körperbau (STA-009). Aussehen von Schmutz, Schweiß, nassem Fell, Glanz, Decke, Sattel
  und Zaum; dass die Decke unter dem Sattel nicht gezeichnet wird (STA-010). Bewegungen beim
  Fressen, Trinken und Reagieren, Kopf zur Krippe und zur Tränke als Bewegung, dass das Maul Krippe
  und Tränke erreicht (STA-011). Den Huf beim Hufauskratzen heben und absetzen (Bewegung STA-011,
  Auslöser STA-019).
- Out: Vorderwand, Tür, Krippe und Tränke als schaltbare Teile der Szene, Aussehen der drei
  Zustände der Box, Platz des Pferdes je Größe im Layout und die Speicher-Abschätzung selbst
  (STA-012).
- Out: Wann der Bestand nachgeführt wird: nach jeder Pflege-Aktion über den gemeinsamen Pflege-Weg
  (STA-016a; genutzt von STA-018 bis STA-020), nach einem Einzug (STA-016a, im Spiel STA-022a),
  nach einer Änderung in „Aussehen/Name" (STA-016a, STA-017).
- Out: Wann gesattelt wird und wann der Sattel wieder abgenommen wird, auch beim Verlassen des
  Stalls über die Wahl nach „Reiten" (STA-021): Die Szene behält einen gesetzten Sattel, bis der
  Aufrufer ihn zurücksetzt; `setRoster` setzt keinen Sattel.
- Out: Hinweis-Ebene bei einem Verlust und „im selben Zustand weiter bedienbar" für Ansicht, Box und
  offene Auswahl (STA-016a). Stall und Reitplatz nie gleichzeitig im Grafikspeicher (STA-004).
- Out: Messwerte auf der Prüf-Seite, Putzen in der Tour und Messung am Gerät mit mindestens 50 fps
  (STA-024).

## Design (SSoT)
Kein UI. Das Ticket liefert nur 3D-Darstellung, Kamera und das Satteln; maßgeblich sind Layout,
Schnittansicht, Festlegungen zur Schnittstelle, Stufen-Tabelle und Kamera-Vorgaben im Abschnitt
„3D" der Architektur.

## Akzeptanzkriterien
Pferde in den Boxen:
- [x] In jeder belegten Box steht das Pferd dieser Box sichtbar, mit seiner Größe und seiner
  Fellfarbe, und sein Kopfabzeichen ist an das Pferd übergeben (`marking` in createHorse und
  setAppearance); in einer freien Box steht kein Pferd (Regeln 4, 5; Nachweis: Unit-Test
  stable-horses.test.js und Smoke stable-harness.spec.js). Die Sichtbarkeit des Kopfabzeichens im
  Bild geht an STA-017 (Koordinator-Entscheid 2026-12-06, siehe Offene Punkte).
- [x] Jedes Pferd und jedes Pony steht in seiner Box mit einer Körperseite zur Stallgasse und mit
  dem Kopf in Richtung Eingang der Stallgasse, vor Krippe und Tränke; in allen Boxen gleich herum.
  Die Brust steht bei Pferd und Pony im selben Abstand zur Wand vor dem Kopf (Regeln 4, 19;
  Nachweis: Unit-Test stable-horses.test.js gegen layout.js). (Nachweis: stable-horses.test.js „puts
  every animal at its place“ und „keeps the chest … for the real horse and the real pony“, Gate full grün 2026-12-06)
- [x] Ändern sich bei offenem Stall Größe, Fellfarbe oder Abzeichen eines Pferdes, zeigt die
  betroffene Box sofort den neuen Stand; die übrigen Pferde bleiben unverändert stehen (Regel 4;
  Nachweis: Unit-Test stable-scene.test.js über debugState). (Nachweis: stable-scene.test.js „changes
  size, coat and marking of one horse“ und stable-horses.test.js (P3), Gate full grün 2026-12-06)
- [x] Kommt bei offenem Stall ein Pferd neu in den Bestand (Einzug ohne Animation, STA-022a), steht
  es nach dem Nachführen sofort an seinem Platz in seiner Box, mit Größe, Fellfarbe und Abzeichen
  aus dem Bestand, und Krippe und Tränke seiner Box sind gefüllt (Regeln 15, 27; Nachweis: Unit-Test
  stable-horses.test.js). (Nachweis: stable-horses.test.js (P4) und stable-scene.test.js „fills manger
  and trough of a box that gets a horse“, Gate full grün 2026-12-06)
- [x] Geht die 3D-Darstellung verloren, während der Stall gezeigt wird, stehen nach der
  Wiederherstellung alle Pferde wie davor in ihren Boxen, ohne dass der Bestand neu gesetzt wird:
  mit demselben Aussehen, demselben Schmutz und Schweiß, derselben Decke, demselben Sattel,
  derselben Kopfhaltung, demselben gehobenen Huf und ihrem Schatten am Boden. Kopfhaltung und
  gehobener Huf sind bis STA-011 nur gemerkte Werte ohne sichtbare Bewegung. Gilt danach eine andere
  Grafikstufe, sind die Pferde so dargestellt, wie es die Kriterien dieser Stufe verlangen (Regeln
  9, 10; Nachweis: Unit-Test stable-scene.test.js über debugState). (Nachweis: stable-scene.test.js
  „loss of the 3D picture (P5, K9)“, Gate full grün 2026-12-06)

Pflege-Zustand aus dem Bestand:
- [x] Ein voll dargestelltes Pferd zeigt die Zeichen seiner offenen Bedürfnisse aus dem Bestand:
  Schmutz an jeder Körperstelle nach ihrem Putz-Fortschritt und Schweiß, solange „verschwitzt" offen
  ist. Ein Pferd ohne offene Bedürfnisse zeigt keines dieser Zeichen (Regel 15; Nachweis: Unit-Test
  stable-horses.test.js und Smoke stable-harness.spec.js). (Nachweis: stable-horses.test.js „the care
  values“ und „runs the care program on the full horse only“, Smoke stable-harness.spec.js auf allen
  drei Stufen, Gate full grün 2026-12-06)
- [x] Der Bestand gibt jedem voll dargestellten Pferd Kopf-Ziel und Fressen vor: bei offenem Hunger
  den Kopf zum Futter ohne Fressen, bei nur offenem Durst den Kopf zur Tränke mit Fressen am Heu,
  bei Hunger und Durst zugleich den Kopf zum Futter, sonst keines der beiden Kopf-Ziele. Geprüft an
  den Werten, die das Pferd bekommt; im Bild zu sehen sind sie erst mit den Bewegungen aus STA-011,
  den Nachweis im Bild führt STA-013b (Regeln 9, 15; Nachweis: Unit-Test stable-horses.test.js).
  (Nachweis: stable-horses.test.js „calls the care hook with the whole merged state, in all four
  cases“, Gate full grün 2026-12-06)
- [x] Krippe und Tränke jeder belegten Box zeigen den Stand ihres Pferdes, auf jeder Grafikstufe und
  unabhängig davon, wie das Pferd dargestellt ist: Solange Hunger offen ist, ist die Krippe leer,
  sonst liegt Heu darin. Solange Durst offen ist, steht wenig Wasser in der Tränke, sonst ist sie
  gefüllt (Regel 15; Nachweis: Unit-Test stable-scene.test.js über debugState). (Nachweis:
  stable-scene.test.js „sets supplies and state on every level, also for calm horses“, Gate full grün 2026-12-06)
- [x] In einer freien Box ist die Krippe leer, und in der Tränke steht wenig Wasser (Regeln 5, 15;
  Nachweis: Unit-Test stable-scene.test.js über debugState). (Nachweis: stable-scene.test.js „shows a
  free box clean with an empty manger and little water“, Gate full grün 2026-12-06)
- [x] Jede belegte Box zeigt den Zustand aus dem Spielstand (schmutzig, ausgemistet oder sauber),
  schon beim Öffnen des Stalls, auf jeder Grafikstufe und unabhängig davon, wie das Pferd
  dargestellt ist. Eine freie Box sieht sauber aus, auch wenn sie bei einem früheren Öffnen des
  Stalls belegt und schmutzig war (Regeln 21, 32, 33; Nachweis: Unit-Test stable-scene.test.js über
  debugState). (Nachweis: stable-scene.test.js „stands the horses in their boxes and shows the state
  of every box“ und „shows a free box clean … also after it was occupied“, Gate full grün 2026-12-06)
- [x] Steht ein Pferd nicht mehr im Bestand (nach „Fortschritt löschen"), steht es beim nächsten
  Öffnen des Stalls nicht mehr in seiner Box, und Krippe und Tränke dieser Box zeigen den Stand
  einer freien Box (Regeln 5, 15, 33; Nachweis: Unit-Test stable-scene.test.js über debugState).
  (Nachweis: stable-scene.test.js „shows a free box clean … after it was occupied“ und
  stable-horses.test.js „removes a horse that is not in the roster any more“, Gate full grün 2026-12-06)
- [x] Auf „Niedrig" und „Mittel" zeigen ruhig und vereinfacht dargestellte Pferde keine Zeichen
  offener Bedürfnisse (kein Schmutz, kein Schweiß, keine Kopfhaltung). Auf „Hoch" zeigt jedes Pferd
  seine Zeichen (Regel 15; Nachweis: Unit-Test stable-horses.test.js mit stable-lod.js). (Nachweis:
  stable-horses.test.js „the tiers per level (D1, D2, D3, B7)“, Gate full grün 2026-12-06)
- [x] Eine aufgelegte Decke ist an jedem Pferd zu sehen, auch an ruhig und vereinfacht dargestellten
  Pferden (Regel 22; Nachweis: Unit-Test stable-horses.test.js). (Nachweis: stable-horses.test.js
  „shows the blanket on every horse, calm ones too“, Gate full grün 2026-12-06)
- [x] Ändert sich der Stand eines Pferdes oder seiner Box bei offenem Stall (ein Bedürfnis wird
  erfüllt, der Putz-Fortschritt wächst, die Decke kommt dazu oder weg, die Box wird ausgemistet oder
  eingestreut), zeigen das Pferd, Krippe und Tränke und die Box den neuen Stand, ohne dass der Stall
  neu geöffnet wird (Regeln 15, 21; Nachweis: Unit-Test stable-scene.test.js über debugState).
  (Nachweis: stable-scene.test.js „follows a changed roster without opening the stable anew“, Gate full grün 2026-12-06)
- [x] Wird der Bestand nachgeführt, während ein Pferd einen Huf gehoben hält, bleibt dieser Huf
  gehoben; das Nachführen setzt ihn nicht ab (Regel 19; Nachweis: Unit-Test stable-horses.test.js).
  (Nachweis: stable-horses.test.js „a roster update keeps the raised hoof (B10)“, Gate full grün 2026-12-06)

Kamera:
- [x] In der Gasse steht die Kamera in der Stallgasse vor der Box, auf die sie gerichtet wird, und
  zeigt deren Front; das gilt für belegte und freie Boxen (Regel 4; Nachweis: Unit-Test
  stable-camera.test.js). (Nachweis: stable-camera.test.js „aisleShot (K1)“, Gate full grün 2026-12-06)
- [x] Beim Wechsel zu einer anderen Box gleitet die Kamera in einer weichen Fahrt dorthin (kein
  harter Schnitt), auch zu freien Boxen und auch über mehrere Boxen hinweg (Regel 4; Nachweis:
  Unit-Test stable-camera.test.js). (Nachweis: stable-camera.test.js „moves smoothly from box 1 to
  box 8“, Gate full grün 2026-12-06)
- [x] Wird die Nahansicht einer belegten Box verlangt, gleitet die Kamera zu dieser Box und endet in
  der Nahansicht, auch wenn sie vorher vor einer anderen Box stand; der Weg zurück in die Gasse ist
  ebenfalls eine weiche Fahrt (Regel 4; Nachweis: Unit-Test stable-camera.test.js). (Nachweis:
  stable-camera.test.js „glidePose“ und stable-scene.test.js „glides to the close shot … (K3)“, Gate full grün 2026-12-06)
- [x] Die Kamera bleibt bei jeder Fahrt und in jeder Ansicht in der Stallgasse. Sie fährt nie durch
  Boxwände, Gitter, Türen oder Pferde (Regel 4; Nachweis: Unit-Test stable-camera.test.js gegen
  layout.js). (Nachweis: stable-camera.test.js „stays in the corridor on every glide“ und Korridor-Test,
  Gate full grün 2026-12-06)
- [x] Kommt ein neues Ziel, während die Kamera noch fährt (schnelle Folge von Pfeilen), fährt sie
  von ihrer aktuellen Stelle aus weich weiter, ohne Sprung im Bild, und endet vor der zuletzt
  angesteuerten Box (Regel 4; Nachweis: Unit-Test stable-camera.test.js). (Nachweis:
  stable-camera.test.js „takes a new target in the middle of a glide … (K5)“, Gate full grün 2026-12-06)
- [x] In der Nahansicht ist das Pferd größer im Bild als in der Gasse. Für jeden vorgegebenen freien
  Bereich des Bildes wählt die Kamera den Ausschnitt so, dass das ganze Pferd bis zu den Hufen (alle
  Körperstellen aus Regel 19 und das Maul), die Krippe, die Tränke und der Boden der Box in diesem
  Bereich liegen, ohne dass das Pferd gedreht werden muss. Das gilt für Pferd und Pony. Geprüft wird
  mit festen Bereichen, darunter den beiden kleinsten, die bei 568 × 320 Pixeln im Querformat neben
  zwei Reihen bzw. neben zwei Spalten von Buttons mit 64 × 64 Pixeln frei bleiben (Regeln 6, 36;
  Nachweis: Unit-Test stable-camera.test.js für Pferd und Pony). (Nachweis: stable-camera.test.js
  „fits animal, manger, trough and the bedding into every test rect“ und „shows the animal larger
  than the aisle shot does“, Gate full grün 2026-12-06)
- [x] Ändert sich die Größe des Pferdes, während die Kamera in seiner Nahansicht steht, passt die
  Kamera den Ausschnitt in einer weichen Fahrt an die neue Größe an; danach gilt das Kriterium davor
  für die neue Größe (Regeln 12, 36; Nachweis: Unit-Test stable-camera.test.js und Unit-Test
  stable-scene.test.js über debugState). (Nachweis: stable-scene.test.js „adapts the close view to a
  new size of the horse in a glide“, stable-camera.test.js „chooses another pose for a pony“, Gate full grün 2026-12-06)
- [x] Ist am Gerät „reduzierte Bewegung" eingestellt, sind die Kamerafahrten sehr kurz, und die
  Vorderwand einer Box wechselt ohne Übergang; die Kamera endet an derselben Stelle wie sonst
  (Regeln 4, 6; Nachweis: Unit-Test stable-camera.test.js). (Nachweis: stable-camera.test.js „with
  reduced motion …“ und stable-scene.test.js „with reduced motion the glide is very short and the
  front changes without a transition“, Gate full grün 2026-12-06)
- [x] Nach der Wiederherstellung einer verlorenen 3D-Darstellung zeigt die Kamera dieselbe Ansicht
  wie vor dem Verlust (Gasse oder Nahansicht, vor derselben Box), und die Vorderwand der gezeigten
  Box ist so aus- oder eingeblendet wie davor (Regeln 6, 10; Nachweis: Unit-Test
  stable-scene.test.js über debugState). (Nachweis: stable-scene.test.js „puts a glide in the aisle,
  in the close view and in the middle of a glide at its target (K9)“, Gate full grün 2026-12-06)

Schnittansicht:
- [x] In der Gasse steht an jeder Box die ganze Vorderwand mit Tür. Pferd und Pony sind dahinter
  über der Holzwand durch das Gitter zu erkennen (Regeln 4, 6; Nachweis: Unit-Test
  stable-scene.test.js über debugState und Smoke stable-harness.spec.js). (Nachweis:
  stable-scene.test.js „in the aisle horse and pony are seen over the wood wall (S1)“, Smoke
  stable-harness.spec.js, Gate full grün 2026-12-06)
- [x] Gleitet die Kamera in die Nahansicht einer Box, blendet die Vorderwand dieser Box mit Tür aus.
  In der Nahansicht sind das ganze Pferd bis zu den Hufen, die Krippe und die Tränke frei zu sehen.
  Die Vorderwände der übrigen Boxen bleiben stehen (Regel 6; Nachweis: Unit-Test
  stable-scene.test.js über debugState). (Nachweis: stable-scene.test.js „fades the front of the shown
  box out in the close view and the others stay (S2, S4)“, Gate full grün 2026-12-06)
- [x] In der Nahansicht verdeckt weder ein Pferd noch ein Pony, das in Ruhe-Haltung an seinem Platz
  steht, die Krippe oder die Tränke. Geprüft mit dem echten Pferd und dem echten Pony; mit den
  Kopf-Haltungen aus STA-011 prüft STA-013b es erneut (Regeln 6, 36; Nachweis: Unit-Test
  stable-camera.test.js mit Projektion von Pferd, Krippe und Tränke). (Nachweis: stable-camera.test.js
  „is not blocked by the real horse or pony in the quiet pose, for every test rect“, Gate full grün 2026-12-06)
- [x] Gleitet die Kamera zurück in die Gasse, blendet die Vorderwand wieder ein. Wechselt die Kamera
  von einer Nahansicht in die Nahansicht einer anderen Box, blendet die Vorderwand der neuen Box aus
  und die der bisherigen wieder ein (Regel 6; Nachweis: Unit-Test stable-scene.test.js über
  debugState). (Nachweis: stable-scene.test.js „fades the front of the shown box out … (S2, S4)“, Gate full grün 2026-12-06)

Darstellungs-Stufen:
- [x] Auf „Niedrig" und „Mittel" ist nur das Pferd voll dargestellt und animiert, vor dessen Box die
  Kamera steht bzw. dessen Nahansicht offen ist; alle übrigen Pferde stehen ruhig und vereinfacht in
  ihren Boxen (Regel 9; Nachweis: Unit-Test stable-horses.test.js mit stable-lod.js). (Nachweis:
  stable-horses.test.js „follows stable-lod.js for every level and focus“, stable-scene.test.js „keeps
  only the horse in front of the camera full on low and medium“, Gate full grün 2026-12-06)
- [x] Wechselt die Kamera die Box, wechselt die volle Darstellung zum Pferd der neuen Box, ohne
  sichtbaren Sprung (Regel 9; Nachweis: Unit-Test stable-horses.test.js mit stable-lod.js). (Nachweis:
  stable-horses.test.js „a new focus horse starts in the quiet pose and the old one glides“, Gate full grün 2026-12-06)
- [x] Auf „Hoch" bewegen sich alle Pferde im Stall mit ihren Ruhe-Bewegungen (Atmen, Blinzeln, Mähne
  und Schweif; Kopf drehen und Ohren spielen kommen mit STA-011). Nur das Pferd vor der Kamera ist
  dabei in hoher Detailstufe dargestellt, die übrigen in mittlerer (Regel 9; Nachweis: Unit-Test
  stable-horses.test.js mit stable-lod.js). (Nachweis: stable-horses.test.js „gives only the horse in
  front of the camera the high detail on high“, Gate full grün 2026-12-06)
- [x] Auf „Hoch" wird die Bewegung der übrigen Pferde nur in jedem zweiten Bild neu berechnet (halbe
  Bildrate). Das Pferd vor der Kamera bewegt sich in jedem Bild (Regel 9; Nachweis: Unit-Test
  stable-horses.test.js mit stable-lod.js). (Nachweis: stable-horses.test.js „the half frame rate on
  high (D4)“, Gate full grün 2026-12-06)
- [x] Jedes Pferd und jedes Pony steht auf allen drei Grafikstufen sichtbar auf dem Boden und
  schwebt nicht: Unter ihm liegt ein weicher Schatten am Boden, auch unter ruhig und vereinfacht
  dargestellten Pferden (Regel 9; Nachweis: Unit-Test stable-horses.test.js und Unit-Test
  stable-budget.test.js). (Nachweis: stable-horses.test.js „the soft shadow spot (D5)“,
  stable-budget.test.js „the shadow spot (D5)“, Gate full grün 2026-12-06)
- [x] Mit acht belegten Boxen (Pferde und Ponys gemischt) bleibt der Stall auf jeder Grafikstufe
  innerhalb der Obergrenzen der Architektur für Dreiecke; gezählt wird mit den echten Pferden
  einschließlich ihrer Schatten am Boden. Die Speicher-Abschätzung des Stalls zählt alle acht Pferde
  mit, dazu Decken, Sattel und Zaum mit dem festen Ansatz der Abschätzung, und bleibt auf jeder
  Stufe höchstens so groß wie die des Reitplatzes auf dieser Stufe. Die Schatten am Boden brauchen
  keine eigene Textur und haben deshalb keinen Anteil an der Abschätzung (Regel 9; Nachweis:
  Unit-Test stable-budget.test.js). (Nachweis: stable-budget.test.js „the real stable with eight
  horses (D5, D6)“ und „the stable never needs more memory than the arena“, Gate full grün 2026-12-06)

Abläufe:
- [x] Satteln: Der Ablauf lässt Sattel und Zaum am Pferd in seiner Box in einer kurzen Animation
  erscheinen, ohne eigenen Bedienschritt und ohne dass etwas auf sein Ende warten muss. Er lässt
  sich jederzeit zurücknehmen, auch mitten in der Animation; das Pferd steht dann wieder ohne Sattel
  (Regel 28; Nachweis: Unit-Test sequences.test.js und Smoke stable-harness.spec.js). (Nachweis:
  sequences.test.js „play saddleUp (A1, T3)“, Smoke stable-harness.spec.js Schritte saddle-3 und
  unsaddle-3, Gate full grün 2026-12-06)
- [x] Trägt das Pferd beim Satteln eine Decke, ist sie vom Beginn des Sattelns an nicht zu sehen,
  solange das Pferd gesattelt ist. Nach dem Zurücknehmen ist sie wieder zu sehen; das Satteln nimmt
  die Decke nicht ab (Regel 28; Nachweis: Unit-Test sequences.test.js). (Nachweis: sequences.test.js
  „with the real horse (A2)“, Gate full grün 2026-12-06)

Prüfung:
- [x] Der Stall gibt für jede Box an, wo Schild, Tür, Krippe, Tränke, Boden der Box, Maul des
  Pferdes und die Streichel-Stelle an Hals und Schulter gerade auf dem Bildschirm liegen und ob sie
  im Bild sind; die Angaben folgen der Kamera und dem Pferd (Regeln 4, 5, 20, 36; Nachweis:
  Unit-Test stable-scene.test.js über debugState). (Nachweis: stable-scene.test.js „anchors and
  project (T1)“, stable-horses.test.js „anchors (T1)“, Gate full grün 2026-12-06)
- [x] Der Stall gibt an, ob die Kamera gerade fährt und ob gerade ein Ablauf läuft. Für jedes Pferd
  gibt er an, ob es gesattelt ist, ob seine Decke im Bild zu sehen ist, ob sein Fell nass ist (bis
  STA-013b immer trocken) und welchen Huf es gehoben hat. Für jede Box gibt er an, in welchem
  Zustand sie ist, ob Heu in der Krippe liegt und wie voll die Tränke ist. Die Angaben folgen dem
  Bild, auch wenn ein Sattel oder ein gehobener Huf direkt am Pferd gesetzt wurde und nicht über den
  Bestand (Regeln 4, 15, 19, 21, 22, 28; Nachweis: Unit-Test stable-scene.test.js über debugState).
  (Nachweis: stable-scene.test.js „debugState (T2)“, Gate full grün 2026-12-06)
- [x] Das Satteln gilt als laufender Ablauf von seinem Start, bis Sattel und Zaum ganz aufgelegt
  oder zurückgenommen sind (Regel 28; Nachweis: Unit-Test sequences.test.js). (Nachweis:
  sequences.test.js „counts as running from the start until the end or cancel“, Gate full grün 2026-12-06)
- [x] Eine Prüf-Seite, die nur mit eingeschalteten Testhaken erreichbar ist, erscheint dann statt
  des Startbildschirms und zeigt den Stall auf einer wählbaren Grafikstufe mit einem festen
  Beispiel-Bestand: acht belegte Boxen, Pferde und Ponys, alle sieben Fellfarben, ein Pferd mit
  allen offenen Bedürfnissen (Schmutz, Schweiß, leere Krippe, wenig Wasser), ein Pferd mit Decke,
  eine schmutzige und eine ausgemistete Box (Regeln 9, 15, 21, 22; Nachweis: Smoke
  stable-harness.spec.js für Ablauf, ausgemistete Box und Decke vor dem Satteln; render-harness.test.js
  und test-hooks.test.js für den festen Beispiel-Bestand mit Größen und allen sieben Fellfarben).
  (Nachweis: Smoke stable-harness.spec.js auf allen drei Stufen (Seite ersetzt den Startbildschirm,
  echte Bilder, ruhige Konsole), render-harness.test.js „asks for the stable page only with the test
  hooks and harness=stable“ und „the example roster“, test-hooks.test.js „does nothing without the
  parameter, without the hooks or with another value“ und „the entry of the stable test page“,
  render-harness-screen.test.js (Stand jedes Schritts der Tour); Gate full grün 2026-12-06, Smoke
  seit 2026-12-08 gekürzt)
- [x] Im Verlauf der Tour sind am Pferd im Bild zu sehen: Schmutz und Schweiß beim Pferd mit allen
  offenen Bedürfnissen, die Decke beim Pferd mit Decke sowie Sattel und Zaum beim Satteln (Regeln
  15, 22, 28; Nachweis: Smoke stable-harness.spec.js mit Bildern der Tour, Sicht-Prüfung im QA).
  (Nachweis: Bilder close-2, close-3 und saddle-3 der Tour, Sicht-Review Runde 3 ohne blocker/major,
  Gate full grün 2026-12-06; Schmutz und Schweiß in Box 2 nur schwach, siehe Offene Punkte)
- [x] Die Prüf-Seite fährt eine feste Tour: Gasse von Box 1 bis Box 8, Nahansicht eines Pferdes und
  eines Ponys mit ausgeblendeter Vorderwand, Satteln (Regel 9; Nachweis: Smoke
  stable-harness.spec.js). (Nachweis: Unit render-harness-screen.test.js „goes through the aisle, the close views and the
  saddle with the roster in its boxes“ für die Schrittfolge und den Stand je Schritt, Smoke
  stable-harness.spec.js für das Ankommen in echten Bildern, render-harness.test.js „the tour“; die ausgeblendete Vorderwand belegt stable-scene.test.js (S2), der
  Smoke prüft sie nicht, Gate full grün 2026-12-06)
- [x] Bis STA-013b startet die Stall-Szene als Ablauf nur das Satteln; jede andere Art von Ablauf
  wird abgewiesen, ohne dass sich im Stall etwas bewegt oder ändert (Regel 28; Nachweis: Unit-Test
  sequences.test.js). (Nachweis: sequences.test.js „what play refuses (T7)“, stable-scene.test.js
  „refuses every other kind … and changes nothing (T7)“, Gate full grün 2026-12-06)

Kreuzprüfungen mit der Ausstattung aus STA-025b:
- [x] Aus STA-025b übernommen (Koordinator-Entscheid 2026-12-06): Aus den Kameras der Gasse
  und der Nahansicht (aisleShot und closeShot) trifft ein Sichtstrahl zum Maul, zu Krippe,
  Tränke, Füllstandsanzeige und Einstreu zuerst kein Dekor-Teil; zum Schild-Anker trifft er zuerst
  höchstens das Namensschild-Brett, dessen Vorderseite hinter dem Anker liegt. Geprüft für jede Box,
  in der Nahansicht für Pferd und Pony und für die festen freien Bildbereiche bei 568 × 320 und 1280
  × 800. Das Maul ist dabei die echte Lage aus den Ankern der Pferde-Szene, die Füllstandsanzeige
  die Säule an der Rückwand. Die Sichtstrahlen zu den 14 Körperstellen prüft STA-014b (Regeln 6, 36;
  Nachweis: Unit-Test stable-camera.test.js gegen decor-plan.js). (Nachweis: stable-camera.test.js
  „no solid decor part lies on the ray … (X1)“, Gate full grün 2026-12-06)
- [x] Aus STA-025b übernommen (Koordinator-Entscheid 2026-12-06): Werkzeugleiste (A16),
  Ballen und Schubkarre (B1) liegen in keiner Nahansicht einer Box im Bild (Fix-Runde 2026-12-06: die
  Schubkarre steht im Hof weit im Westen, damit sie neben Box 1 nicht wie ein Angebot zum Ausmisten wirkt): Für jede Box, Pferd und Pony, 568 × 320
  und 1280 × 800 liegt kein Eckpunkt der gebauten Geometrie dieser Teile im ganzen Bild von closeShot
  (Regeln 4, 18; Wortlaut am 2026-12-09 angeglichen, vorher: Raster 9 × 9 × 9 im Hüllquader; Nachweis:
  Unit-Test stable-camera.test.js „tool rack, bales and wheelbarrow are in no close view: no vertex of
  the built geometry is in the whole picture (X2)“ gegen decor-plan.js und `buildPartGeometries`)

## Offene Punkte
Stand 2026-12-06, Umsetzung STA-013a (Medium und kleiner, blockieren nicht):
- ~~Kreuzprüfung X2 (Sichtkegel) prüft ein dichtes Raster im Volumen jedes Teils (Werkzeugleiste,
  Ballen, Schubkarre), nicht die Eckpunkte der fertigen Geometrie.~~ erledigt 2026-12-09 (Nachweis:
  stable-camera.test.js „tool rack, bales and wheelbarrow are in no close view: no vertex of the
  built geometry is in the whole picture (X2)“ projiziert alle Eckpunkte der gebauten Geometrie
  (`buildPartGeometries`) und prüft sie gegen das ganze Bild `viewWidth × viewHeight`; der Wortlaut
  des Kriteriums oben gilt seit dem Datum für Eckpunkte der gebauten Geometrie im ganzen Bild)
- ~~Kopfabzeichen (Stern, Blesse, Schnippe) sind in keiner Stall-Ansicht dieses Tickets zu sehen: Das
  Pferd steht im Profil, die Abzeichen liegen auf der Stirnseite des Kopfes (Werte im Anhang der
  Mini-Spec). Koordinator-Entscheid 2026-12-06: Die Verengung von AK P1 auf „Abzeichen an das Pferd
  übergeben" ist bestätigt. Die Sichtbarkeit im Bild prüft STA-017 („Aussehen und Name"): Dort
  zeigt die Nahansicht beim Ändern des Aussehens den Kopf so, dass das Abzeichen zu sehen ist
  (Kriterium dort eingetragen).~~ erledigt vor 2026-12-09 (Nachweis: Kopfbild von vorn aus STA-017, `head-preview.js` und `head-preview.test.js`; Kopf zum Kind über STA-011 A41 in `care-motion.test.js`)
- Beim Satteln läuft die Rampe jetzt linear ab dem Beginn des Zeug-Einblendens (kein kahles Pony
  nach der Decke); der Eindruck ist auf Zoes Gerät zu prüfen. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Nahansicht bei 568 × 320: die Ohren von Pony und Fuchs liegen knapp unter dem oberen Rand (Wert im
  Anhang der Mini-Spec), weil die obere Leiste (Zurück, Name) von STA-016a noch nicht in den Test-Bereichen ist. Für
  STA-016a: freier Bereich bei closeShot inklusive der oberen Leiste.~~ erledigt vor 2026-12-09 (Nachweis: `stable-layout.js` beginnt den freien Bereich unter der oberen Leiste, `stable-screen.js` gibt `layout.free` an die Kamera)
- ~~Schmutz und Schweiß beim Pferd in Box 2 sind auf der Tour nur schwach zu sehen (dunklerer
  Braunton an Rumpf und Hals). Für STA-010 und Zoes Geräteprüfung vormerken; ein hellerer Fellton im
  Beispiel (grau, Palomino) würde es auf der Prüf-Seite leichter erkennbar machen.~~ erledigt 2026-12-09 (Nachweis: `render-harness.test.js` „gives the dirty and sweaty horse of box 2 a light coat“: Box 2 hat jetzt den hellen Palomino, der Fuchs steht in Box 7; ob es am Gerät gut zu sehen ist, beurteilt Zoe).
- ~~Das Streicheln-Ziel (`pet`) ist ein fester Punkt im Ruhe-Raum (PET_REST_POINT in
  stable-horses.js); ein Test belegt, dass er in der Zone neckShoulder liegt, die Lage auf der
  Körperoberfläche ist nicht geprüft (STA-016a platziert dort die Hand).~~ erledigt 2026-12-09
  (Nachweis: stable-horses.test.js „keeps the pet rest point 0 to 4 cm from the skin of the horse /
  pony“; der Punkt wurde dafür von (0,26; 1,32; 0,70) auf (0,24; 1,32; 0,69) gelegt)
- ~~Die Prüf-Seite speichert die gewählte Grafikstufe als manuelle Stufe (render-harness.js, im Kopf
  beschrieben); nach einer Geräteprüfung muss „Automatisch" neu gewählt werden.~~ erledigt 2026-12-09 (Nachweis: `render-harness-screen.test.js` „restores the graphics setting from before when the page is left“, beide Fälle: Automatik an und manuelle Stufe; der Kopfkommentar von `render-harness.js` ist angepasst).
- Optik (Schatten-Fleck, Lichtlage, Größe von Pferd im Bild) ist nur an Bildern der Tour auf
  SwiftShader gesehen; die Abnahme macht Zoe am echten Gerät. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Die Prüf-Seite erzeugt beim Fotografieren eine Chromium-Treibermeldung („GPU stall due to
  ReadPixels"); der Smoke-Test filtert sie lokal, tests/smoke/helpers.js blieb unverändert.~~ erledigt 2026-12-09 (Nachweis: das Muster steht in `KNOWN_BROWSER_WARNINGS` in `tests/smoke/helpers.js`; die lokalen Filter in `stable-harness.spec.js` und `stable-assets.spec.js` sind entfernt).

Review-Runde 3 (2026-12-06), offene blocker/major – Koordinator-Entscheid 2026-12-06 (Regel der
Prüfschleife: höchstens 3 Runden):
- ~~Verengung von AK P1 (Abzeichen übergeben statt im Bild sichtbar): bestätigt, Sichtbarkeit an
  STA-017 übergeben (siehe oben).~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-06 im Ticket-Text; Sichtbarkeit an STA-017 übergeben)
- ~~Gemessene Zahlen im Ticket-Text: vom Koordinator entfernt; die Werte stehen im Anhang der
  Mini-Spec.

Review-Runde 3 (2026-12-06), nicht blockierende Befunde:~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid; Werte stehen im Anhang der Mini-Spec)
- ~~medium (code): X2 prüft nur den freien Bereich und ein Raster des Hüllquaders, der Wortlaut wurde
  ohne Entscheid des Koordinators angepasst (ein Prüf-Skript gegen das ganze Bild fand keinen Treffer).~~
  erledigt 2026-12-09 (Nachweis: stable-camera.test.js X2 prüft Eckpunkte der gebauten Geometrie
  gegen das ganze Bild; der Wortlaut des Kriteriums wurde am 2026-12-09 entsprechend angeglichen)
- ~~nitpick (code): `run.kind` in sequences.js wird nie gelesen, `clamp` doppelt in sequences.js und
  stable-camera.js, der Vorgabe-Bildbereich steht doppelt (stable-camera.js und stable-scene.js).~~
  erledigt 2026-12-09 (Nachweis: `clamp` kommt aus `src/shared/math.js`, `FULL_VIEW` steht nur in
  stable-camera.js und wird von stable-scene.js genutzt; `run.kind` wird längst gelesen, u. a. im
  `state`-Getter und in `update`; Lint, Format und Unit-Tests grün)
- ~~medium (standards): Tests in stable-horses.test.js und stable-scene.test.js nutzen die Fellfarbe
  `gray` statt `grey`; die Fellfarbe wird damit nur als Durchreichen geprüft, nicht am Pferd.~~
  erledigt 2026-12-09 (Nachweis: alle Tests nutzen `grey`; stable-horses.test.js „brings the coat
  colour of the roster to the horse material (grey is not bay)“ liest `uBase` am echten Pferd)
- ~~medium (standards): Der Smoke stable-harness.spec.js prüft die ausgeblendete Vorderwand der Tour
  nicht (data-state ohne `front`); belegt ist sie nur über stable-scene.test.js (S2).~~ überholt 2026-12-09 (Browser-Test-Regel vom 2026-12-08; die ausgeblendete Vorderwand belegt der Unit-Test `stable-scene.test.js` „fades the front of the shown box out in the close view and the others stay (S2, S4)“)
- ~~minor (standards): Die Prüf-Seite schreibt ihren Zustand in jedem Bild nach der Ankunft neu
  (render-harness.js), das senkt die gemessene Bildrate.~~ erledigt 2026-12-09 (Nachweis: `render-harness-screen.test.js` „writes its state on a beat and reads the world boxes of the horses once per step“: nach der Ankunft wird der Zustand nur noch im Takt von 0,15 s geschrieben).
- ~~minor (standards): `cancel()` eines alten Satteln-Griffs bricht auch ein neueres Satteln derselben
  Box ab (sequences.js).~~ erledigt 2026-12-09 (Nachweis: sequences.test.js „a stale cancel handle
  does not cancel a newer saddling of the same box“)
- ~~minor (standards): X2 prüft nur den freien Bereich, nicht das ganze Bild (siehe medium oben).~~
  erledigt 2026-12-09 (Nachweis: stable-camera.test.js X2, siehe oben)
- minor (visual): Bei 568 × 320 sind Pferd, Krippe und Tränke in der Nahansicht sehr klein; für
  STA-016a mit dem echten freien Bereich prüfen (weniger Button-Reihen oder Spalte im Querformat). – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~nitpick (visual): Die Bildraten-Anzeige der Prüf-Seite ist in der ersten Sekunde leer.~~ erledigt 2026-12-09 (Nachweis: `render-harness-screen.test.js` „shows a dash in the frame-rate display before the first rate is measured“).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 5, 6, 9, 10, 12, 15, 19, 20, 21, 22, 27, 28, 32,
  33, 36
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „3D" (Engine: Szenen-Slots mit der Wiederherstellung; Stall-Szene: Layout, Stellung
  in der Box, Schnittansicht, Festlegungen zur Schnittstelle, Darstellungs-Stufen, Kamera,
  Abläufe), „Oberfläche" (Testhaken, Prüf-Seite und Beispiel-Bestand), „Tests", „Umsetzungswellen
  und Datei-Ownership", „Release 2 – reduziertes Verhalten"
- Springreiten-Trainer-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 4, 24
- Vorgänger: STA-005 (Pferde-Darstellung), STA-009 (Pony-Körperbau), STA-010 (Pflege-Optik),
  STA-012 (Stall-Szene), STA-025b (Stall-Details)
- Gleiche Welle (Release 2): STA-014a, STA-016a, STA-017, STA-021, STA-022a
- Nachfolger: STA-011 (Bewegungen; ändert `layout.js` nach diesem Ticket), STA-013b (Abläufe;
  ergänzt `sequences.js`, `render-harness.js` und `stable-harness.spec.js`), STA-014a (Box-Treffer),
  STA-016a (Stall-Bildschirm; ändert `test-hooks.js` nach diesem Ticket), STA-019 (hebt und senkt
  den Huf); STA-024 nutzt und ergänzt die Prüf-Seite
- Herkunft: Teil a von STA-013 (Umplanung 2026-12-06)
- Verwandt: [SRT-017](../../springreiten-trainer/tasks/SRT-017-web-pferde-anatomie.md) (Körperbau
  und Schritt des Pferdes)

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Kriterium P1 mit Koordinator-Entscheid
  2026-12-06 verengt, Sichtbarkeit des Abzeichens an STA-017 übergeben)
- [x] Quality Gates grün, Review ohne blocker/major (Gate full grün; die nach 3 Review-Runden offenen
  Befunde hat der Koordinator am 2026-12-06 entschieden, siehe Offene Punkte)
- [x] Konzept/Doku nachgezogen (Nachweis: Architektur „Festlegungen zu Stall-Pferden und Kamera
  (STA-013a)“ mit `setRoster(boxes, { animate })`, Anker `pet`, `play`, `debugState` und Prüf-Seite;
  Mini-Spec docs/specs/pferdestall/STA-013a-stall-pferde-kamera.md mit Anhang; Konzept unverändert,
  keine Regel geändert)
- [ ] PR/MR gemerged

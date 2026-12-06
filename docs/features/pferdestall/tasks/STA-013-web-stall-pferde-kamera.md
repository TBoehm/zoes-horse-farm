---
id: STA-013
title: Stall-Pferde, Kamera und Abläufe – Gasse, Nahansicht, Trockenführen, Abspritzen, Einzug
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-005, STA-009, STA-010, STA-011, STA-012]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 2 laut Architektur (PR
„Grundlagen"). Reihenfolge: Pferde-Kette STA-009 → STA-010 → STA-011, STA-012 parallel zu STA-009
und STA-010, danach dieses Ticket (braucht STA-011 und STA-012), danach STA-014. Für das Kind noch
unsichtbar: Der Stall ist erst mit STA-016 über das Hauptmenü erreichbar.

Ist:
- STA-012 liefert die leere Stall-Szene: Stallgasse, 8 Boxen, Waschplatz. Jede Box hat eine
  Vorderwand mit Tür, die sich einzeln aus- und einblenden lässt, eine Tür zum Öffnen und Schließen,
  Krippe (leer oder mit Heu) und Tränke (wenig Wasser oder gefüllt) zum Umschalten und drei Zustände
  (schmutzig, ausgemistet, sauber). Das Layout nennt den Platz des Pferdes je Größe.
- STA-005 liefert Pferde mit geteilter Geometrie, ruhiger Stufe und den Pflege-Haken. STA-009
  liefert das Pony.
- STA-010 liefert die Pflege-Optik hinter den Haken (Schmutz, Schweiß, nasses Fell, Glanz, Decke,
  Sattel, Zaum). STA-011 liefert die Pflege-Bewegung (Kopf zur Krippe und zur Tränke, Fressen,
  Reaktionen) und hat mit dem echten Pferd und Pony nachgewiesen, dass das Maul Krippe und Tränke
  erreicht.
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
  und „Aussehen/Name" (STA-016) nutzen dieselbe Kamera und dieselbe Schnittansicht.
- Trockenführen, Abspritzen, Einzug und Satteln laufen als kurze Abläufe von selbst. Dabei stehen
  alle Vorderwände; das Pferd geht durch die offene Tür. Beim Abspritzen wird das Fell nass und
  trocknet danach von selbst.

Lesart von Regel 15 (bestätigt): Krippe und Tränke zeigen Hunger und Durst in jeder belegten Box,
auf jeder Grafikstufe. Die Zeichen am Pferd selbst (Schmutz, Schweiß, Kopfhaltung) zeigt nur ein
voll dargestelltes Pferd.

Prüfung: Die Bedienung kommt erst mit STA-016. Bis dahin wird über eine Prüf-Seite mit fester Tour
und festem Beispiel-Bestand geprüft. Der freie Bereich des echten Layouts kommt ebenfalls erst mit
STA-016 (`stable-layout.js`). Hier wird die Kamera der Nahansicht deshalb mit fest vorgegebenen
Bereichen geprüft (Unit-Test von `closeShot(layout, box, size, viewRect)` für Pferd und Pony); die
Prüfung mit dem echten Layout ist ein Akzeptanzkriterium von STA-016.

Nachweis am Layout: STA-012 hat rechnerisch geprüft, dass Pferd und Pony Krippe und Tränke nicht
verdecken (Pony gerechnet als Pferd × 1,40 / 1,65). Dieses Ticket weist es in der Nahansicht mit dem
echten Pferd und dem echten Pony nach. Scheitert der Nachweis, passt dieses Ticket die Werte in
`layout.js` an (Platz des Pferdes je Größe, Höhe und Lage von Krippe und Tränke). Dieses Ticket
folgt auf STA-011 (nie parallel): Es passt immer nur ein Ticket zur Zeit die Werte in `layout.js`
an, erst STA-011 (Maul erreicht Krippe und Tränke), dann dieses. Die Nachweise aus STA-011 und
STA-012 bleiben als Tests bestehen und müssen nach einer Anpassung grün sein.

Vorgänger STA-010 (Pflege-Optik) und STA-011 (Pflege-Bewegung): Dieses Ticket gibt den
Pflege-Zustand aus dem Bestand an die Haken aus STA-005 weiter. Akzeptanzkriterien zur Pflege-Optik
(Schmutz, Schweiß, Decke, Sattel), zur Ruhe-Haltung (Kopf zum Futter, Kopf zur Tränke, Fressen), zu
den Abläufen und zum nassen Fell werden mit den echten Darstellungen geprüft, nicht nur an den
Vorgaben für die Haken: Die Tests arbeiten mit dem echten Pferd und dem echten Pony samt
Pflege-Optik und Pflege-Bewegung, und die Prüf-Seite zeigt den Beispiel-Bestand damit im Bild.

## Ziel
Jedes Pferd steht sichtbar in seiner Box und zeigt dort seinen Pflege-Zustand, die Kamera gleitet
weich durch Gasse und Nahansicht, und Trockenführen, Abspritzen, Einzug und Satteln laufen als kurze
Abläufe von selbst ab.

## Scope
- In, Regeln:
  - Regel 4: Pferd sichtbar in jeder belegten Box; Kamera für Gasse und Nahansicht.
  - Regel 6: Pferd groß in der Nahansicht; Vorderwand der gezeigten Box aus- und einblenden;
    Vorderwände während der Abläufe.
  - Regel 9: welche Pferde voll und welche ruhig und vereinfacht dargestellt sind; halbe Bildrate
    der übrigen Pferde auf „Hoch"; ein weicher Schatten-Fleck je Pferd statt Echtzeit-Schatten;
    Obergrenzen und Speicher-Abschätzung aus STA-012 mit acht echten Pferden nachweisen.
  - Regel 10 (nur): Nach der Wiederherstellung einer verlorenen 3D-Darstellung stehen Pferde,
    Kamera und Schnittansicht wie davor.
  - Regel 12 (nur): Die Kamera der Nahansicht passt zur Größe.
  - Regel 15: Bestand zur Szene (Zeichen offener Bedürfnisse am Pferd, Kopf zum Futter bzw. zur
    Tränke, Krippe und Tränke je Box); welche Pferde Zeichen zeigen.
  - Regel 19 (nur): Stellung des Pferdes in der Box, damit alle Körperstellen ohne Drehen zu sehen
    sind.
  - Regeln 21, 32 (nur): Jede Box zeigt den Zustand aus dem Spielstand (schmutzig, ausgemistet,
    sauber).
  - Regel 33 (nur): Eine Box, deren Pferd nicht mehr im Bestand steht, erscheint wieder als freie
    Box.
  - Regel 22: Abläufe Trockenführen und Abspritzen, vorzeitiges Ende; nasses Fell entsteht im
    Wasserstrahl und trocknet von selbst; Decke an jedem Pferd zu sehen.
  - Regel 26: Einzug als Ablauf. Regel 27 (nur): Nach dem Einzug sind Krippe und Tränke gefüllt.
  - Regel 28: Satteln als Ablauf, abbrechbar; keine Decke im Bild, solange gesattelt.
  - Regel 36: Pferd, Krippe, Tränke und Boden der Box im freien Bereich der Nahansicht.
  - Regel 5 (nur für die Darstellung): freie Box ohne Pferd.
- In, Module laut Architektur (`src/adapters/view3d/stable/`): `stable-horses.js`,
  `stable-camera.js` (rein), `walk-path.js` (rein), `sequences.js`; an der Stall-Szene
  (`stable-scene.js` aus STA-012) `setRoster`, `setFocus`, `onSettled`, `horse`, `play` (beim
  Abspritzen mit `onJet`), `burst`, `anchors`, `project`, `debugState`.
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
- In: `setRoster` setzt nur Kopfziel und Fressen, nie den gehobenen Huf (`hoof`). `setCare`
  übernimmt nur die übergebenen Felder (STA-011). Den Huf hebt allein die Putz-Auswahl
  (`selections/groom.js`, STA-019) über `stable.horse(box).setCare({ hoof })` und setzt ihn
  wieder ab. Das Stall-Pferd merkt sich die zuletzt gesetzten Werte; daraus liest `debugState()`.
- In: `emote(kind)` des Stall-Pferds (`horse(box)`) liefert die Dauer der Reaktions-Bewegung in
  Sekunden, so wie das Pferd sie nennt (STA-011; bei `content` ohne das Ausklingen des Glanzes).
  Der Pflege-Weg (STA-016) rechnet mit dieser Dauer.
- In: `setRoster` setzt nur Schmutz und Schweiß (`setLook` mit `dirt` und `sweat`), nie den Wert
  „nass" (`wet`). `setLook` übernimmt nur die übergebenen Werte (STA-010). „Nass" setzt allein die
  Zeitleiste des Abspritzens; ein Nachführen des Bestands ändert den Stand der Nässe nicht
  (Architektur, Festlegungen zur Schnittstelle).
- In: `setRoster` während eines laufenden Ablaufs stört den Ablauf nicht: Das geführte Pferd bleibt
  auf seinem Weg.
- In: Jedes Stall-Pferd bekommt auf jeder Grafikstufe einen weichen Schatten-Fleck am Boden
  (`stable-horses.js`; keine Echtzeit-Schatten). Er folgt dem Pferd in den Abläufen und zählt im
  Dreiecks-Budget des Pferdes. Er hat keine eigene Textur und deshalb keinen Anteil in der
  Speicher-Abschätzung (`estimateStableMB`).
- In: Wiederherstellung nach einem Verlust der 3D-Darstellung (`restoreAfterContextLoss` der
  Stall-Szene; Architektur „Engine: Szenen-Slots"): Die Szene stellt auch die Teile dieses Tickets
  selbst wieder her. Das sind alle Pferde mit Aussehen, Schmutz und Schweiß, Decke, Sattel,
  Kopfhaltung, gehobenem Huf und Schatten-Fleck, dazu der Stand der Kamera und der Schnittansicht.
  Der Aufrufer muss dafür `setRoster`, `setTack` und `setCare` nicht neu aufrufen. Welche Pferde
  voll und welche ruhig dargestellt sind, folgt der Grafikstufe, die danach gilt (`stable-lod.js`).
  STA-012 sichert die Wiederherstellung für Boxen, Vorräte, Fronten und Türen ab, STA-010 für das
  einzelne Pferd; dieses Ticket weist sie für den Stall mit acht Pferden nach (Test mit der
  Stall-Szene, Stand über `debugState()`).
- In: Die Speicher-Abschätzung zählt Decken, Sattel und Zaum mit dem festen Ansatz aus STA-012
  (benannter Wert). Mit den echten Kennzahlen aus STA-010 rechnet STA-024.
- In: Jedes Pferd steht an dem Platz, den `layout.js` (STA-012) für seine Größe nennt: Die Brust
  steht bei Pferd und Pony im selben Abstand zur Kopfwand.
- In: Ein Einzug erscheint nicht über `setRoster` in der Box, sondern über
  `play('moveIn', box, { appearance })`: `opts` trägt das Aussehen des neuen Pferdes
  (`{ size, coat, marking }` aus dem Lesemodell), und die Szene legt damit das Pferd am Eingang
  der Stallgasse an. Ohne diese Angabe gibt es keinen Einzug. Wird der Bestand danach
  nachgeführt, übernimmt `setRoster` das eingezogene Pferd ohne Sprung und füllt Krippe und
  Tränke der Box.
- In: Die Zeitleisten in `sequences.js` steuern Pferd, Kamera, Tür der Box, Wasserstrahl, Sattel
  (`setTack`) und den Wert „nass" (`setLook().wet`). Während Trockenführen, Abspritzen und Einzug
  stehen alle Vorderwände. „Nass" steigt, sobald der Wasserstrahl das Pferd trifft. Die Trocken-Zeit
  (etwa 25 Sekunden) ist eine Darstellungs-Konstante in `sequences.js`, kein Spielwert. Das
  Trocknen gehört nicht zum Ablauf: `play('wash').done` löst auf, sobald das Pferd wieder in
  seiner Box steht, nicht erst, wenn das Fell trocken ist; danach trocknet das Fell weiter.
- In: Der Ablauf Abspritzen meldet dem Aufrufer Beginn und Ende des Wasserstrahls: `play('wash')`
  liefert zusätzlich `onJet(fn)` und meldet darüber höchstens ein `start` und zu jedem `start`
  genau ein `end`, auch bei `cancel()`. Wird der Ablauf abgebrochen, bevor der Strahl beginnt,
  kommt keine Meldung. Der Aufrufer schaltet damit das Wasser-Geräusch (Auswahl „Nach dem Ritt"
  aus STA-020 über „Wasser an" und „Wasser aus" des Pflege-Wegs aus STA-016; Regel 34). Dieses
  Ticket spielt selbst keinen Klang.
- In: Prüf-Seite `?testhooks&harness=stable&level=…` (`src/adapters/platform/render-harness.js`) mit
  fester Tour und festem Beispiel-Bestand, für Sicht-Prüfung und spätere Messung am Gerät. Dieses
  Ticket legt `render-harness.js` an; STA-024 nutzt die Prüf-Seite für die Sicht-Prüfung und
  ergänzt sie um Messwerte. Für den Einzug nimmt die Tour ein Pferd des Beispiel-Bestands aus
  seiner Box und lässt es neu einziehen; sein Aussehen aus dem Beispiel-Bestand gibt sie dem
  Ablauf mit (`play('moveIn', box, { appearance })`).
- In: Einstieg der Prüf-Seite `harness=stable`: Er liegt ganz in
  `src/adapters/platform/test-hooks.js`, meldet die Prüf-Seite (`render-harness.js`) als
  Bildschirm an und öffnet sie unmittelbar nach dem Start anstelle des Startbildschirms;
  `src/main.js` bleibt unverändert. Datei-Ownership laut Architektur: `test-hooks.js` ändern
  nacheinander STA-004 (`gpuMemory()`, Zugang zum Szenenwechsel), dieses Ticket (nur dieser
  Einstieg) und STA-016 (`stable()`, `stableEnter()`); spätere Tickets ändern sie nicht.
- In: Angaben für Tests an der Stall-Szene: `debugState()` (nur lesen) nennt, ob die Kamera
  gerade fährt (`cameraMoving`), ob gerade ein Ablauf läuft (`runPlaying`: Trockenführen,
  Abspritzen, Einzug, Satteln; genaue Grenzen im nächsten Punkt), je Pferd, ob es gesattelt ist
  (`saddled`), ob seine Decke gezeichnet wird (`blanketVisible`), wie nass sein Fell ist (`wet`)
  und welchen Huf es gehoben hat (`hoof`), und je Box den Zustand der Box (`state`), Heu in der
  Krippe (`hay`) und den Wasserstand der Tränke (`water`). Die Angaben folgen dem Bild. Das
  Stall-Pferd (`StableHorse`) merkt sich dafür die zuletzt gesetzten Werte, und `debugState()`
  liest daraus: auch den Huf, den die Putz-Auswahl (STA-019) über
  `stable.horse(box).setCare({ hoof })` direkt am Pferd hebt, und den Sattel, den die Wahl nach
  „Reiten" (STA-021) direkt setzt. `debugState()` ist die Grundlage für den Testhaken in STA-016
  (Felder `settled`, `horses`, `boxes`) und für die Prüf-Seite. Den Testhaken selbst baut
  STA-016.
- In: `runPlaying` ist wahr, solange ein mit `play` gestarteter Ablauf läuft: vom Start, bis sein
  `done` auflöst oder er mit `cancel()` beendet ist. Dann steht das Pferd in seiner Box
  (Trockenführen, Abspritzen, Einzug) bzw. Sattel und Zaum sind ganz aufgelegt oder
  zurückgenommen (Satteln). Das Trocknen des Fells nach dem Abspritzen gehört nicht dazu:
  Währenddessen ist `runPlaying` falsch (Architektur, Testhaken: trocknendes Fell zählt nicht als
  Bewegung). So leitet STA-016 `settled` ab, ohne das Trocknen herausrechnen zu müssen.
- In: Smoke in einer eigenen Datei `tests/smoke/stable-harness.spec.js` (Prüf-Seite lädt je
  Grafikstufe und fährt die Tour ohne Fehler). Der Test wartet auf die Angaben der Szene (Kamera
  angekommen, kein Ablauf läuft), nicht auf feste Zeiten; das Trocknen verfolgt er über die
  Angabe zur Nässe je Pferd (`wet`). `tests/smoke/stable.spec.js` gehört STA-016.
- In: Scheitert der Nachweis „Krippe und Tränke nicht verdeckt" mit dem echten Pferd oder Pony,
  passt dieses Ticket die Werte in `layout.js` an (siehe Kontext). Die Nachweise aus STA-011 und
  STA-012 bleiben als Tests bestehen und sind danach grün.
- Out: Bedienung, Buttons, Tastatur und Box-Schilder; der freie Bereich des echten Layouts und die
  Prüfung der Nahansicht damit bei 568 × 320 Pixeln (STA-016 und folgende).
- Out: Treffer-Erkennung für Zeiger (STA-014).
- Out: Pony-Körperbau (STA-009). Aussehen von Schmutz, Schweiß, nassem Fell, Glanz, Decke, Sattel
  und Zaum; dass die Decke unter dem Sattel nicht gezeichnet wird (STA-010). Bewegungen beim
  Fressen, Trinken und Reagieren, Kopf zur Krippe und zur Tränke als Bewegung, dass das Maul Krippe
  und Tränke erreicht, auch die zufriedene Reaktion nach dem Einzug (STA-011; Auslöser STA-022).
  Den Huf beim Hufauskratzen heben und absetzen (Bewegung STA-011, Auslöser STA-019).
- Out: Vorderwand, Tür, Krippe und Tränke als schaltbare Teile der Szene, Aussehen der drei
  Zustände der Box, Platz des Pferdes je Größe im Layout und die Speicher-Abschätzung selbst
  (STA-012).
- Out: Wann der Bestand nachgeführt wird: nach jeder Pflege-Aktion über den gemeinsamen Pflege-Weg
  (STA-016; genutzt von STA-018 bis STA-020), nach einem Einzug (über die Stelle des
  Stall-Bildschirms aus STA-016; im Spiel löst das STA-022 aus, sobald das Pferd angekommen ist),
  nach einer Änderung in „Aussehen/Name" (STA-016, STA-017).
- Out: Wann ein Ablauf startet, wann „verschwitzt" erfüllt ist, wann die Decke abgenommen wird und
  die Geräusche dazu (STA-002, STA-006, STA-020). Die zufriedene Reaktion nach einem Ablauf
  (gemeinsamer Pflege-Weg aus STA-016, Zeitpunkt in STA-020).
- Out: Füttern und Tränken selbst; dass Heu bzw. Wasser Krippe und Tränke sichtbar füllt, prüft
  STA-018 Ende zu Ende. Ausmisten und Einstreuen selbst; den Zustand der Box Ende zu Ende prüft
  STA-020.
- Out: Wann ein Einzug stattfindet, seine Reihenfolge und Ankündigung, und dass er mit seinem Beginn
  als geschehen und gespeichert gilt (STA-003, STA-022). Wann gesattelt wird und wann der Sattel
  wieder abgenommen wird, auch beim Verlassen des Stalls über die Wahl nach „Reiten" (STA-021):
  Die Szene behält einen gesetzten Sattel, bis der Aufrufer ihn zurücksetzt; `setRoster` setzt
  keinen Sattel.
- Out: Dass ein Ablauf endet, wenn die 3D-Darstellung verloren geht (STA-003, STA-020, STA-022).
  Dieses Ticket liefert nur das sofortige Beenden; danach steht das Pferd in seiner Box, und die
  Wiederherstellung gilt wie oben. Hinweis-Ebene bei einem Verlust und „im selben Zustand weiter
  bedienbar" für Ansicht, Box und offene Auswahl (STA-016).
- Out: Stall und Reitplatz nie gleichzeitig im Grafikspeicher (STA-004).
- Out: Messwerte auf der Prüf-Seite, Putzen in der Tour und Messung am Gerät mit mindestens 50 fps
  (STA-024).

## Design (SSoT)
Kein UI. Das Ticket liefert nur 3D-Darstellung, Kamera und Abläufe; maßgeblich sind Layout,
Schnittansicht, Festlegungen zur Schnittstelle, Stufen-Tabelle, Kamera-Vorgaben und Abläufe im
Abschnitt „3D" der Architektur.

## Akzeptanzkriterien
Pferde in den Boxen:
- [ ] In jeder belegten Box steht das Pferd dieser Box sichtbar, mit seiner Größe, seiner Fellfarbe
  und seinem Kopfabzeichen; in einer freien Box steht kein Pferd (Regeln 4, 5).
- [ ] Jedes Pferd und jedes Pony steht in seiner Box mit einer Körperseite zur Stallgasse und mit
  dem Kopf in Richtung Eingang der Stallgasse, vor Krippe und Tränke; in allen Boxen gleich herum.
  Die Brust steht bei Pferd und Pony im selben Abstand zur Wand vor dem Kopf (Regeln 4, 19).
- [ ] Ändern sich bei offenem Stall Größe, Fellfarbe oder Abzeichen eines Pferdes, zeigt die
  betroffene Box sofort den neuen Stand; die übrigen Pferde bleiben unverändert stehen (Regel 4).
- [ ] Zieht ein Pferd ein, erscheint es nicht vorab in seiner Box: Die Box ist bis zum Beginn des
  Einzugs leer, und zu Beginn des Einzugs steht das Pferd am Eingang der Stallgasse (Regel 26).
- [ ] Das einziehende Pferd zeigt vom Beginn des Einzugs an die Größe, die Fellfarbe und das
  Kopfabzeichen, die dem Einzug mitgegeben wurden. Ohne diese Angabe gibt es keinen Einzug: Es
  erscheint kein Pferd (Regeln 26, 27).
- [ ] Wird der Bestand nach einem Einzug nachgeführt, bleibt das eingezogene Pferd ohne Sprung an
  seinem Platz stehen, und Krippe und Tränke seiner Box sind gefüllt (Regeln 15, 27).
- [ ] Geht die 3D-Darstellung verloren, während der Stall gezeigt wird, stehen nach der
  Wiederherstellung alle Pferde wie davor in ihren Boxen, ohne dass der Bestand neu gesetzt wird:
  mit demselben Aussehen, demselben Schmutz und Schweiß, derselben Decke, demselben Sattel,
  derselben Kopfhaltung, demselben gehobenen Huf und ihrem Schatten am Boden. Gilt danach eine
  andere Grafikstufe, sind die Pferde so dargestellt, wie es die Kriterien dieser Stufe verlangen
  (Regeln 9, 10).

Pflege-Zustand aus dem Bestand:
- [ ] Ein voll dargestelltes Pferd zeigt die Zeichen seiner offenen Bedürfnisse aus dem Bestand:
  Schmutz an jeder Körperstelle nach ihrem Putz-Fortschritt und Schweiß, solange „verschwitzt" offen
  ist. Ein Pferd ohne offene Bedürfnisse zeigt keines dieser Zeichen (Regel 15).
- [ ] Ist bei einem voll dargestellten Pferd Hunger offen, hält es den Kopf zum Futter an der
  Krippe. Ist nur Durst offen, wendet es den Kopf zur Tränke und frisst zwischendurch am Heu. Sind
  Hunger und Durst zugleich offen, gilt „Kopf zum Futter". Ist keines von beiden offen, nimmt es
  keine der beiden Haltungen ein (Regeln 9, 15).
- [ ] Krippe und Tränke jeder belegten Box zeigen den Stand ihres Pferdes, auf jeder Grafikstufe
  und unabhängig davon, wie das Pferd dargestellt ist: Solange Hunger offen ist, ist die Krippe
  leer, sonst liegt Heu darin. Solange Durst offen ist, steht wenig Wasser in der Tränke, sonst ist
  sie gefüllt (Regel 15).
- [ ] In einer freien Box ist die Krippe leer, und in der Tränke steht wenig Wasser (Regeln 5, 15).
- [ ] Jede belegte Box zeigt den Zustand aus dem Spielstand (schmutzig, ausgemistet oder sauber),
  schon beim Öffnen des Stalls, auf jeder Grafikstufe und unabhängig davon, wie das Pferd
  dargestellt ist. Eine freie Box sieht sauber aus, auch wenn sie bei einem früheren Öffnen des
  Stalls belegt und schmutzig war (Regeln 21, 32, 33).
- [ ] Steht ein Pferd nicht mehr im Bestand (nach „Fortschritt löschen"), steht es beim nächsten
  Öffnen des Stalls nicht mehr in seiner Box, und Krippe und Tränke dieser Box zeigen den Stand
  einer freien Box (Regeln 5, 15, 33).
- [ ] Auf „Niedrig" und „Mittel" zeigen ruhig und vereinfacht dargestellte Pferde keine Zeichen
  offener Bedürfnisse (kein Schmutz, kein Schweiß, keine Kopfhaltung). Auf „Hoch" zeigt jedes
  Pferd seine Zeichen (Regel 15).
- [ ] Eine aufgelegte Decke ist an jedem Pferd zu sehen, auch an ruhig und vereinfacht
  dargestellten Pferden (Regel 22).
- [ ] Ändert sich der Stand eines Pferdes oder seiner Box bei offenem Stall (ein Bedürfnis wird
  erfüllt, der Putz-Fortschritt wächst, die Decke kommt dazu oder weg, die Box wird ausgemistet oder
  eingestreut), zeigen das Pferd, Krippe und Tränke und die Box den neuen Stand, ohne dass der Stall
  neu geöffnet wird (Regeln 15, 21).
- [ ] Wird der Bestand nachgeführt, während ein Pferd einen Huf gehoben hält, bleibt dieser Huf
  gehoben; das Nachführen setzt ihn nicht ab (Regel 19).

Kamera:
- [ ] In der Gasse steht die Kamera in der Stallgasse vor der Box, auf die sie gerichtet wird, und
  zeigt deren Front; das gilt für belegte und freie Boxen (Regel 4).
- [ ] Beim Wechsel zu einer anderen Box gleitet die Kamera in einer weichen Fahrt dorthin (kein
  harter Schnitt), auch zu freien Boxen und auch über mehrere Boxen hinweg (Regel 4).
- [ ] Wird die Nahansicht einer belegten Box verlangt, gleitet die Kamera zu dieser Box und endet in
  der Nahansicht, auch wenn sie vorher vor einer anderen Box stand; der Weg zurück in die Gasse ist
  ebenfalls eine weiche Fahrt (Regel 4).
- [ ] Die Kamera bleibt bei jeder Fahrt und in jeder Ansicht in der Stallgasse. Sie fährt nie durch
  Boxwände, Gitter, Türen oder Pferde (Regel 4).
- [ ] Kommt ein neues Ziel, während die Kamera noch fährt (schnelle Folge von Pfeilen), fährt sie
  von ihrer aktuellen Stelle aus weich weiter, ohne Sprung im Bild, und endet vor der zuletzt
  angesteuerten Box (Regel 4).
- [ ] In der Nahansicht ist das Pferd größer im Bild als in der Gasse. Für jeden vorgegebenen freien
  Bereich des Bildes wählt die Kamera den Ausschnitt so, dass das ganze Pferd bis zu den Hufen (alle
  Körperstellen aus Regel 19 und das Maul), die Krippe, die Tränke und der Boden der Box in diesem
  Bereich liegen, ohne dass das Pferd gedreht werden muss. Das gilt für Pferd und Pony. Geprüft wird
  mit festen Bereichen, darunter den beiden kleinsten, die bei 568 × 320 Pixeln im Querformat neben
  zwei Reihen bzw. neben zwei Spalten von Buttons mit 64 × 64 Pixeln frei bleiben (Regeln 6, 36).
- [ ] Ändert sich die Größe des Pferdes, während die Kamera in seiner Nahansicht steht, passt die
  Kamera den Ausschnitt in einer weichen Fahrt an die neue Größe an; danach gilt das Kriterium davor
  für die neue Größe (Regeln 12, 36).
- [ ] Ist am Gerät „reduzierte Bewegung" eingestellt, sind die Kamerafahrten sehr kurz, und die
  Vorderwand einer Box wechselt ohne Übergang; die Kamera endet an derselben Stelle wie sonst
  (Regeln 4, 6).
- [ ] Nach der Wiederherstellung einer verlorenen 3D-Darstellung zeigt die Kamera dieselbe Ansicht
  wie vor dem Verlust (Gasse oder Nahansicht, vor derselben Box), und die Vorderwand der gezeigten
  Box ist so aus- oder eingeblendet wie davor (Regeln 6, 10).

Schnittansicht:
- [ ] In der Gasse steht an jeder Box die ganze Vorderwand mit Tür. Pferd und Pony sind dahinter
  über der Holzwand durch das Gitter zu erkennen (Regeln 4, 6).
- [ ] Gleitet die Kamera in die Nahansicht einer Box, blendet die Vorderwand dieser Box mit Tür
  aus. In der Nahansicht sind das ganze Pferd bis zu den Hufen, die Krippe und die Tränke frei zu
  sehen. Die Vorderwände der übrigen Boxen bleiben stehen (Regel 6).
- [ ] In der Nahansicht verdeckt weder ein Pferd noch ein Pony, das an seinem Platz steht, die
  Krippe oder die Tränke. Geprüft wird mit dem echten Pferd und dem echten Pony (Regeln 6, 36).
- [ ] Gleitet die Kamera zurück in die Gasse, blendet die Vorderwand wieder ein. Wechselt die Kamera
  von einer Nahansicht in die Nahansicht einer anderen Box, blendet die Vorderwand der neuen Box aus
  und die der bisherigen wieder ein (Regel 6).

Darstellungs-Stufen:
- [ ] Auf „Niedrig" und „Mittel" ist nur das Pferd voll dargestellt und animiert, vor dessen Box die
  Kamera steht bzw. dessen Nahansicht offen ist; alle übrigen Pferde stehen ruhig und vereinfacht in
  ihren Boxen (Regel 9).
- [ ] Wechselt die Kamera die Box, wechselt die volle Darstellung zum Pferd der neuen Box, ohne
  sichtbaren Sprung. Ein Pferd, das gerade geführt wird (Trockenführen, Abspritzen, Einzug), bleibt
  voll dargestellt (Regel 9).
- [ ] Auf „Hoch" bewegen sich alle Pferde im Stall. Nur das Pferd vor der Kamera ist dabei in hoher
  Detailstufe dargestellt, die übrigen in mittlerer (Regel 9).
- [ ] Auf „Hoch" wird die Bewegung der übrigen Pferde nur in jedem zweiten Bild neu berechnet (halbe
  Bildrate). Das Pferd vor der Kamera und ein geführtes Pferd bewegen sich in jedem Bild (Regel 9).
- [ ] Ein Pferd, das sich bewegt, frisst nur dann am Heu, wenn bei ihm kein Hunger offen ist
  (Regel 9).
- [ ] Jedes Pferd und jedes Pony steht auf allen drei Grafikstufen sichtbar auf dem Boden und
  schwebt nicht: Unter ihm liegt ein weicher Schatten am Boden, auch unter ruhig und vereinfacht
  dargestellten Pferden. Geht ein Pferd in einem Ablauf, bleibt der Schatten unter ihm (Regel 9).
- [ ] Mit acht belegten Boxen (Pferde und Ponys gemischt) bleibt der Stall auf jeder Grafikstufe
  innerhalb der Obergrenzen der Architektur für Dreiecke; gezählt wird mit den echten Pferden
  einschließlich ihrer Schatten am Boden. Die Speicher-Abschätzung des Stalls zählt alle acht
  Pferde mit, dazu Decken, Sattel und Zaum mit dem festen Ansatz der Abschätzung, und bleibt auf
  jeder Stufe höchstens so groß wie die des Reitplatzes auf dieser Stufe. Die Schatten am Boden
  brauchen keine eigene Textur und haben deshalb keinen Anteil an der Abschätzung (Regel 9).

Abläufe:
- [ ] Trockenführen: Das Pferd verlässt seine Box, geht im Schritt durch die Stallgasse und zurück
  in seine Box; die Kamera geht mit (Regel 22).
- [ ] Abspritzen: Das Pferd geht zum Waschplatz am Ende der Stallgasse, wird dort mit einem
  sichtbaren Wasserstrahl abgespritzt und steht am Ende des Ablaufs wieder in seiner Box (Regel 22).
- [ ] Beide Abläufe laufen nach dem Start ohne weitere Eingabe bis zum Ende; ihre Dauer ist der
  Spielwert (Richtwert 10 bis 15 Sekunden). Am Ende steht das Pferd in seiner Box, und die Kamera
  zeigt wieder dessen Nahansicht (Regel 22).
- [ ] Wird ein Ablauf vorzeitig beendet, steht das Pferd sofort wieder in seiner Box, und die Kamera
  zeigt sofort dessen Nahansicht; Bewegung und Wasserstrahl enden im selben Moment, und die Tür der
  Box ist geschlossen (Regel 22).
- [ ] Beim Abspritzen wird das Fell nass, sobald der Wasserstrahl das Pferd trifft; am Ende des
  Abspritzens ist es ganz nass. Danach trocknet es von selbst in fester Zeit (etwa 25 Sekunden),
  gleichmäßig und ohne Sprung (Regel 22).
- [ ] Wird das Abspritzen vorzeitig beendet, bleibt das Fell so nass, wie es bis dahin geworden ist
  (trocken, wenn der Wasserstrahl das Pferd noch nicht getroffen hat), und trocknet von da an
  genauso von selbst (Regel 22).
- [ ] Ein ruhig und vereinfacht dargestelltes Pferd zeigt kein nasses Fell (Regeln 9, 22).
- [ ] Wird der Stall verlassen, während das Fell noch nass ist, ist es beim nächsten Öffnen des
  Stalls trocken; ob ein Fell nass ist, wird nicht gespeichert (Regel 22).
- [ ] Wird der Bestand nachgeführt, während das Fell eines Pferdes nass ist oder trocknet, ändert
  das den Stand der Nässe nicht; das Fell trocknet weiter wie zuvor (Regeln 15, 22).
- [ ] Einzug: Das neue Pferd steht zu Beginn am Eingang der Stallgasse, geht im Schritt durch die
  Stallgasse und durch die Tür in seine Box und steht am Ende des Ablaufs dort. Der Ablauf läuft
  ohne Eingabe von selbst ab, und die Kamera hat das Pferd dabei im Bild (Regel 26).
- [ ] Auch der Einzug lässt sich sofort beenden; das Pferd steht dann in seiner Box (Regeln 10, 26).
- [ ] Wird der Bestand nachgeführt, während ein Ablauf läuft (Trockenführen, Abspritzen, Einzug),
  bleibt das geführte Pferd auf seinem Weg: Der Ablauf läuft ohne Sprung und ohne Unterbrechung
  weiter und endet wie sonst (Regeln 22, 26).
- [ ] Während Trockenführen, Abspritzen und Einzug stehen alle Vorderwände, auch die der Box des
  geführten Pferdes. Das Pferd geht durch die Türöffnung seiner Box, nie durch Holzwand oder Gitter.
  Die Tür steht offen, solange das Pferd hindurchgeht, und ist am Ende des Ablaufs wieder
  geschlossen (Regeln 6, 22, 26).
- [ ] Zeigt die Kamera nach einem Ablauf wieder die Nahansicht, blendet die Vorderwand der Box dort
  wieder aus, nach regulärem und nach vorzeitigem Ende (Regeln 6, 22).
- [ ] Satteln: Der Ablauf lässt Sattel und Zaum am Pferd in seiner Box in einer kurzen Animation
  erscheinen, ohne eigenen Bedienschritt und ohne dass etwas auf sein Ende warten muss. Er lässt
  sich jederzeit zurücknehmen, auch mitten in der Animation; das Pferd steht dann wieder ohne Sattel
  (Regel 28).
- [ ] Trägt das Pferd beim Satteln eine Decke, ist sie vom Beginn des Sattelns an nicht zu sehen,
  solange das Pferd gesattelt ist. Nach dem Zurücknehmen ist sie wieder zu sehen; das Satteln nimmt
  die Decke nicht ab (Regel 28).
- [ ] Wenn ein Pferd oder Pony in einem Ablauf geht, bewegt es sich im Schritt: Die Hufe rutschen
  nicht über den Boden, und Losgehen und Anhalten gehen ohne Ruck in das Stehen über
  (SRT-Regel 24).

Prüfung:
- [ ] Der Stall gibt für jede Box an, wo Schild, Tür, Krippe, Tränke, Boden der Box und Maul des
  Pferdes gerade auf dem Bildschirm liegen und ob sie im Bild sind; die Angaben folgen der Kamera
  (Regeln 4, 5, 36).
- [ ] Der Stall gibt an, ob die Kamera gerade fährt und ob gerade ein Ablauf läuft. Für jedes
  Pferd gibt er an, ob es gesattelt ist, ob seine Decke im Bild zu sehen ist, ob sein Fell nass
  ist und welchen Huf es gehoben hat. Für jede Box gibt er an, in welchem Zustand sie ist, ob Heu
  in der Krippe liegt und wie voll die Tränke ist. Die Angaben folgen dem Bild, auch wenn ein
  Sattel oder ein gehobener Huf direkt am Pferd gesetzt wurde und nicht über den Bestand
  (Regeln 4, 15, 19, 21, 22, 28).
- [ ] Ein Ablauf gilt als laufend von seinem Start, bis das Pferd in seiner Box steht
  (Trockenführen, Abspritzen, Einzug) bzw. bis Sattel und Zaum ganz aufgelegt oder zurückgenommen
  sind (Satteln). Während das Fell nach dem Abspritzen trocknet, gibt der Stall keinen laufenden
  Ablauf an (Regeln 22, 26, 28).
- [ ] Beim Abspritzen wird der Beginn des Wasserstrahls höchstens einmal gemeldet, und auf jeden
  gemeldeten Beginn folgt genau ein gemeldetes Ende, auch bei vorzeitigem Ende. Endet das
  Abspritzen, bevor der Wasserstrahl beginnt, wird weder ein Beginn noch ein Ende gemeldet
  (Regel 22).
- [ ] Eine Prüf-Seite, die nur mit eingeschalteten Testhaken erreichbar ist, erscheint dann statt
  des Startbildschirms und zeigt den Stall auf einer wählbaren Grafikstufe mit einem festen
  Beispiel-Bestand: acht belegte Boxen, Pferde und Ponys, alle sieben Fellfarben, ein Pferd mit
  allen offenen Bedürfnissen (Schmutz, Schweiß, leere Krippe, wenig Wasser), ein Pferd mit Decke,
  eine schmutzige und eine ausgemistete Box (Regeln 9, 15, 21, 22).
- [ ] Im Verlauf der Tour sind am Pferd im Bild zu sehen: Schmutz, Schweiß und der Kopf am Futter
  beim Pferd mit allen offenen Bedürfnissen, die Decke beim Pferd mit Decke, nasses Fell nach dem
  Abspritzen sowie Sattel und Zaum beim Satteln (Regeln 15, 22, 28).
- [ ] Die Prüf-Seite fährt eine feste Tour: Gasse von Box 1 bis Box 8, Nahansicht eines Pferdes und
  eines Ponys mit ausgeblendeter Vorderwand, Trockenführen, Abspritzen mit Trocknen, Einzug eines
  Pferdes in eine dafür frei gemachte Box, Satteln (Regel 9).
- [ ] Aus STA-025b übernommen: (1) Die ersten 1,5 s der Folge-Kamera des Einzugs, alle 0,1 s
  abgetastet, zeigen auf „Mittel“ und „Hoch“ mindestens ein Teil von B1 im Bild (Regel 26). (2) Für
  `aisleShot` und `closeShot` jeder Box (Pferd und Pony, 568 × 320 und 1280 × 800) trifft ein
  Sichtstrahl zu Körperstellen, Maul, Krippe, Tränke, Füllstandsanzeige und Einstreu zuerst kein
  Dekor-Teil; kein Vertex von Werkzeugleiste (A16) und Ballen (B1) liegt im Sichtkegel von
  `closeShot` (Regeln 4, 6, 18, 36). (3) In den Abläufen Trockenführen, Abspritzen, Einzug, Wenden und
  Hinausführen liegt, alle 0,1 s abgetastet, kein Dekor-Teil zwischen Folge-Kamera und Pferd und kein
  Vertex des Pferdes in einem Dekor-Teil (Regeln 19, 22, 26).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 5, 6, 9, 10, 12, 15, 19, 21, 22, 26, 27, 28, 32,
  33, 36
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „3D" (Engine: Szenen-Slots mit der Wiederherstellung; Stall-Szene: Layout, Stellung
  in der Box, Schnittansicht, Festlegungen zur Schnittstelle, Darstellungs-Stufen, Kamera,
  Abläufe), „Oberfläche" (Testhaken, Prüf-Seite und Beispiel-Bestand), „Tests", „Umsetzungswellen
  und Datei-Ownership"
- Springreiten-Trainer-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 4, 24
- Vorgänger: STA-005 (Pferde-Darstellung), STA-009 (Pony-Körperbau), STA-010 (Pflege-Optik),
  STA-011 (Pflege-Bewegung), STA-012 (Stall-Szene)
- Gleiche Welle, parallel: STA-007, STA-008, STA-015 (Spielstand-Kette)
- Nachfolger: STA-014 (Zeigen und Wischen), STA-016 (Stall-Bildschirm; ändert `test-hooks.js` nach
  diesem Ticket), STA-019 (hebt und senkt den Huf), STA-020 (Box und Nach dem Ritt); STA-024 nutzt
  und ergänzt die Prüf-Seite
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
- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

# STA-028 bis STA-030 – Führen, Führweg, Trockenführen, Fertigmachen (Mini-Spec)

Tickets: [STA-028](../../features/pferdestall/tasks/STA-028-web-fuehren-fuehrweg.md) (Führen und
Führweg, gemeinsame Grundlage), [STA-029](../../features/pferdestall/tasks/STA-029-web-trockenfuehren-fuehrweg.md)
(Trockenführen auf dem Führweg), [STA-030](../../features/pferdestall/tasks/STA-030-web-fertigmachen-zum-reitplatz.md)
(Fertigmachen und zum Reitplatz führen). Welle 8, nach STA-024. Konzept: Regeln 4, 6, 8, 9, 10, 12, 20, 22,
26, 28, 30, 32, 36, 37, 38, 39 (Änderung vom 2026-12-10). Vertrag: Architektur „stable-flow.js",
„Stall-Szene", „Pferd", „Oberfläche", „Tests", „Umsetzungswellen" (mit dieser Spec ergänzt). Diese
Spec ist der Plan vor der Umsetzung; `/implement-feature` verfeinert sie je Ticket (Constraints,
Files, Tasks) und trägt gemessene Zahlen nur im Anhang „Messwerte" ein.

## Entscheidungen (2026-12-10, Entscheidung (Empfehlung übernommen))

1. **Eine Szene.** Hof, Führweg und Tor des Reitplatzes sind Teil der Stall-Szene, kein eigener
   Szenen-Slot und keine Wiederverwendung der Reitplatz-Szene: Stall und Reitplatz liegen nie
   gleichzeitig im Grafikspeicher (R9), und ein Szenenwechsel mitten im Ablauf würde laden. Aus dem
   Reitplatz übernommen werden nur reine Pläne und Bauweisen (Zaun-Pfosten aus `planFence` in
   `world-layout.js`, Bauform des Stallgebäudes aus `environment.js` `addStable` als Vorbild der
   Außenansicht), keine Meshes, keine Wind-Shader, keine Instanzen.
2. **Außenbereich als ein Mesh.** Alle Teile im Freien (Boden, Wege, Rasen-Insel, Zaun, Bäume,
   Tor, Sandstück, Außenansicht des Gebäudes, Kulisse) bilden ein zusammengeführtes Mesh
   `stable-outdoor` mit Vertex-Farben und dem Material, das die Stall-Teile ohne Textur schon
   nutzen: genau 1 Draw Call, kein neues Shader-Programm. Es ersetzt die bisherige Kulisse vor dem
   Eingang (`entrance.outlook`, `entrance.outlook.north`, `entrance.outlook.south`, `yard.meadow*`,
   `entrance.tree.*`); `yard.paving` geht im Hof des Meshes auf. Die Fenster-Kulissen der Gassenwand
   (`window.*`, `tree.*`, `hedge.*`) bleiben.
3. **Führerin = Reiter-Modell zu Fuß.** `createRider` liefert dieselbe Figur (ein Skinned Mesh, ein
   Draw Call, Budget aus `rider.test.js`); neu ist eine Haltung zu Fuß (`updateOnFoot`), die Beine
   und Arme mit der vorhandenen Zwei-Knochen-IK auf Ziele aus einem reinen Gang-Modul setzt. Die
   Haltung beim Reiten bleibt unverändert (alle Reiter-Tests grün).
4. **Halfter und Strick.** Halfter = eigene kleine Geometrie an den Kopfknochen des Pferdes
   (Nasenriemen, Genickstück, Backenstücke, Kehlriemen, Ring unter dem Kinn), Farbe Rot, 1 Draw
   Call, Ein-/Ausblenden mit demselben Bayer-Dither wie das Sattelzeug. Führstrick = dynamisches
   Band nach dem Muster von `horse/reins.js` (1 Draw Call), Form aus einer reinen Kurve.
5. **Sattel ohne Trense.** Das Sattelzeug bekommt zwei Teile: `saddle` (Satteldecke, Sattel, Gurt)
   und `bridle` (Trense, Zügel). Beim Fertigmachen und Führen ist nur `saddle` zu sehen; die Trense
   kommt erst auf dem Reitplatz (dort unverändert voll gesattelt).
6. **Kamera.** Drinnen bleibt die Folge-Kamera der Gasse (`followShot`). Draußen eine neue
   `outdoorShot`: schräg vorn auf der Seite der Führerin (links vom Pferd), etwa 4,5 m vom
   Mittelpunkt des Paares, 1,7 m hoch, Blick auf den Mittelpunkt in 1,1 m Höhe, gedämpft
   nachgeführt. Am Eingang geht die Kamera durch die Öffnung von der einen in die andere Pose über
   (Überblendung über `CAMERA_BLEND_S`, keine Blende nötig).
7. **Kurze Wege durch Blenden.** Weite Wege durch die Gasse kürzt eine Blende ab (Muster
   `washPlan`): Box hinaus → Blende → kurz vor dem Eingang weiter; zurück ebenso. Boxen, deren Tür
   höchstens `NO_CUT_BELOW_LEAD` (5 m) vom Eingang entfernt ist, gehen ohne Blende (Box 1; im
   Trockenführen bekommt schon Box 2 eine Blende in der Gasse).
8. **Runde rechts herum.** Die Runde um die Rasen-Insel geht im Uhrzeigersinn (von oben gesehen),
   also nach rechts: Die Führerin geht außen, das Pferd wendet von ihr weg (R38), und die Kamera
   steht außerhalb der Runde mit Insel und Baum im Hintergrund. Der Weg zum Reitplatz biegt am
   Eingang nach rechts ab (nach −Z, Norden), weg von der Gassenwand mit den Fenster-Kulissen.
9. **Andere Pferde draußen aus.** Solange die Kamera draußen steht (Pose `outdoorShot`), sind alle
   Pferde außer dem geführten unsichtbar (sie stehen in ihren Boxen hinter Wänden und wären nicht zu
   sehen); das hält das Bild draußen weit unter dem Budget.
10. **Spielwerte** (nur `tuning.js`, `TUNING.stable`): `dryWalkDurationS: 25` (R22, 15–30; geändert 2026-12-10),
    `aftercareDurationS: 15` bleibt für das Abspritzen, `rideLeadDurationS: 20` (R39, Fenster 15–25, geändert 2026-12-11),
    `leadStartDelayS: 1` (R39), `leadSkipLockS: 1` (R39: Sperrzeit für den Tipp ins Bild nach dem
    Start des Führens). Gehtempo, Schrittlänge, Kamera-Abstände sind Darstellungswerte
    (Module der Adapter).
11. **Fertigmachen ist eine Ansicht des Stall-Bildschirms**, keine Auswahl der Nahansicht: Ansicht
    `tackUp` im Zustandsautomaten mit eigener Datei `ui/screens/stable/tack-up.js` (Muster
    `ride-choice.js`), Ziehen und Antippen über die Zeiger-Fläche und das Symbol am Zeiger wie beim
    Füttern; Treffer `horse` (jede Stelle des Pferdes zählt, R39).
12. **Führen zum Reitplatz verlässt den Stall über den bestehenden Weg** `leaveStable(to)`: Die
    Blende am Tor ist der Schleier von `leaveStable`; die Szene muss dafür nichts Neues können.

## Szene und Gelände (STA-028)

Koordinaten wie `layout.js` (Meter, Boden y = 0, Gasse entlang +X, Eingang bei x = 0, Öffnung
z 0,5–3,5, Sturz 3,0 m). Neue Konstante `YARD` in `layout.js` (einzige Quelle; die Zahlen hier sind
Startwerte, die Tests binden die Eigenschaften, nicht die Zahlen):

| Teil | Lage (Startwert) | Bemerkung |
| --- | --- | --- |
| Hof (Pflaster, grau) | x −7…0, z −3…7 | Strohballen, Schubkarre, Pflanzkübel rücken an den Rand (außerhalb `LEAD_FREE`) |
| Rasen-Insel mit Baum | Mitte (−6,0; 2,0), Radius 1,2 m | Baum mit Stamm und 2–3 Kronen-Kugeln (low-poly, Vertex-Farben) |
| Runde (Sand, 1,8 m breit) | Mittellinie Radius 1,9 m um die Insel | im Uhrzeigersinn, Anschluss am Ostpunkt (−4,1; 2,0) |
| Weg zum Tor (Sand) | vom Eingang 2 m nach −X, Bogen rechts (Radius 3 m), dann nach −Z | endet am Tor |
| Tor des Reitplatzes | etwa (−7,0; −6,5), Torflügel offen | Zaun des Reitplatzes entlang z −6,5 von x −14 bis −1, dahinter Sand bis zur Kulisse; sonst nichts vom Reitplatz (R38) |
| Holzzaun (Pfosten und 2 Latten) | entlang der Außenseite des Weges zum Tor und am Rand des Hofs | Pfosten aus `planFence` |
| Bäume | 3–4 außerhalb des Zauns | nicht auf Wegen und nicht in Kamera-Posen |
| Außenansicht des Gebäudes | Giebelwand mit Eingang (x −0,1), Giebeldreieck, Dach mit Überstand, die ersten 8 m der Längswände | Bretter wie `addStable`; die Südwand nur bis zur ersten Fenster-Kulisse (die Kamera sieht sie nie, Test) |
| Kulisse | Bogen um den Hof (Mitte etwa (−6; 1), Radius etwa 13 m), Himmel als Farbverlauf, Hügel-Kamm als Vertex-Höhe; Flügel bis zu den Gebäudeecken | ersetzt die drei `entrance.outlook*`-Flächen |
| Wiese | Boden innerhalb der Kulisse, außerhalb von Hof und Wegen; ohne Koppel-Merkmale (kein Tor in die Wiese, keine Tränke, kein Unterstand, keine Pferde; R4) | Farbe `GRASS` der Stall-Deko |

Regeln für den Außenbereich (reine Tests in `layout.test.js` / `outdoor-plan.test.js`):

- `LEAD_FREE`: Die Wege der Pläne (Pferde-Hülle aus `HORSE_EXTENTS` plus 0,2 m, Führerin-Hülle
  0,3 m) schneiden keinen Teil des Außenbereichs außer flachen Teilen (Boden, Wege) und keinen Teil
  aus `stableParts`/`decorParts` (Muster `YARD_FREE`/`checkFree` in `decor-plan.js`).
- Jede Kamera-Pose der Pläne liegt in `YARD_CAMERA` (frei von Zaun, Bäumen, Gebäude, Insel) und
  innerhalb der Kulisse mit mindestens 1 m Abstand.
- Kein Strahl aus einer Kamera-Pose der Pläne (Raster über das Bild, 568 × 320 und 1024 × 768,
  `CAMERA_FOV`) endet ohne Treffer auf Boden, Gebäude, Teil oder Kulisse (kein Hintergrund).
- Kein Sichtstrahl einer Kamera-Pose draußen trifft eine Fenster-Kulisse `window.*` von außen.
- Der Außenbereich deutet keine Weide an (R38): keine Pferde, kein Futter, keine Tränke draußen;
  das Tor zeigt Reitplatz-Zaun und Sand (Sicht-QA).
- Die Ansicht „entrance" und jede Gassen-Pose sehen durch den Eingang den Hof und die Kulisse ohne
  Hintergrund (bisheriger Test der Eingangs-Kulisse, umgestellt auf das neue Mesh).

## Führerin (STA-028)

- Reines Modul `view3d/stable/lead-figure.js`:
  - `leaderPlace(sample, size)` → `{ x, z, heading }`: links neben dem Pferd (Seite +links des
    Pferdes), Abstand zur Mittellinie `LEADER_SIDE_M` (Startwert 0,75 m Pferd, 0,7 m Pony), auf Höhe
    der Schulter (Start: Ursprung von `horse.object` + `LEADER_AHEAD_M` 0,1 m × Größe). Bei einer
    Wendung auf der Stelle folgt die Führerin dem Punkt auf einem Kreis um den Drehpunkt (sie geht
    außen herum).
  - `leaderGait(state, dt)` → Gangphase aus zurückgelegtem Weg (Schrittlänge 0,65 m), Ziele beider
    Füße (Standbein steht still, Schwungbein hebt bis 0,08 m), Hüfthöhe mit leichtem Wippen,
    Armschwung links klein (hält das Strick-Ende), rechte Hand am Strick.
  - `ropeHands(leader, ring)` → Weltpunkte der rechten Hand (0,25–0,35 m unter dem Halfter-Ring, zur
    Führerin hin) und der linken Hand (vor dem Bauch).
- Reiter-Modell: `rider.js` bekommt `updateOnFoot(dt, pose)` (Becken, Rumpf aufrecht, Beine per
  `twoBone` auf die Fußziele mit Knie-Pol nach vorn, Arme auf die Hand-Ziele, Kopf schaut zum
  Pferdekopf über `rider-look.js`). Standhöhe ergibt sich aus den Knochenlängen; ein reiner Helfer
  `standingHipHeight()` liefert sie für Tests.
- Adapter `view3d/stable/leader.js` (three.js): eine Führerin je Szene, mit der Szene gebaut, Stufe
  der Figur = Detailstufe des Fokus-Pferdes, unsichtbar außer in Abläufen mit Führen;
  `setPose(pose | null)`; Schatten-Fleck wie bei den Pferden (eine Instanz mehr).
- Ein- und Austritt (Entscheidung 2026-12-10): Der Lauf dauert genau so lang wie der Plan, Ein- und
  Austritt liegen darin (Regeln 22 und 38: die Dauern bleiben). Beim Abspritzen steht die Führerin
  zu Beginn in der Tür und geht in etwa 1,5 s (`COME_S`) an die linke Schulter; in den letzten
  2,3 s (`GO_S`) nimmt sie 0,5 s lang das Halfter ab und geht dann durch die Tür; sie geht dabei
  höchstens mit 1,9 m/s (`TRACK_MAX_SPEED`) und hält sich außerhalb des Pferdes (`leaderTrack` mit
  Folge-Zustand). Beim Einzug geht sie von Anfang an mit. Sie kann die Box erst verlassen, wenn
  das Pferd an ihr vorbei ist; der Lauf endet deshalb mit dem Plan (Zeit, `done`, Zustand), und
  sie geht noch `tailS` (1,8 s) weiter aus dem Bild (`sequences.js`, `stepTail`; `settle()`, ein
  Abbruch und der nächste Lauf beenden das sofort) und wird unsichtbar erst, wenn ihr Hüllkörper
  außerhalb des Bildes der Zielpose der Kamera liegt (Test mit `projectToView`: `lead-run.test.js`,
  „is outside the picture of the camera that the run ends in", alle Boxen, Pferd und Pony, Einzug
  mit `aisleShot`, Abspritzen mit `closeShot`). Beim Führen zum Reitplatz endet der Plan am Tor.

## Halfter und Führstrick (STA-028)

- `horse/geometry.js`: `buildHalterGeometry(boneIndex, level, profile)` mit den Bändern der Trense
  als Vorbild (`ringBand`, Backenstücke), ohne Gebiss, Ring unter dem Kinn; Dreiecke je Stufe
  höchstens 300 / 600 / 1000 (low / medium / high); passt auf Pferd und Pony (Abstand zur
  Kopf-Oberfläche 2–15 mm, Test nach dem Muster `blanket-fit.test.js`).
- `horse/index.js`: `setHalter(t)` (0..1, Dither wie `setTack`), Anker `halterRing` (Weltpunkt,
  folgt dem Kopf); Halfter-Mesh wird erst beim ersten `setHalter(t > 0)` gebaut und bei `0` wieder
  freigegeben (Muster Sattelzeug im Stall).
- `setTack(t, { bridle = true })`: Das Sattelzeug bekommt ein Vertex-Attribut `part` (0 Sattel,
  1 Trense) und je Teil eine Ausblend-Stufe; ohne `bridle` bleibt die Trense bei 0, die Zügel
  sind aus. Reitplatz: unverändert (`bridle` true).
- `view3d/stable/lead-rope.js` (rein): `ropeCurve(ring, rightHand, leftHand, out)` → Punkte eines
  Stricks von 2,0 m: kurzes Stück Ring → rechte Hand mit leichtem Durchhang, Schlaufe zwischen den
  Händen (tiefster Punkt ≥ 0,35 m über dem Boden), Ende in der linken Hand als zwei kurze
  Schlaufen (feste Form an der Hand). Länge bleibt ±5 %; kein Punkt unter 0,3 m Bodenhöhe; der
  Strick liegt nie um eine Hand (Kurve geht durch die Hand, nicht um sie).
- `view3d/stable/rope-mesh.js` (three.js): Band wie `reins.js`, 4 Seiten, 24 Segmente, Farbe
  Dunkelblau; höchstens 200 Dreiecke.

## Wege (`walk-path.js`)

- `dryWalkPlan(box, size)` (STA-029, umgesetzt 2026-12-10, ersetzt den bisherigen Plan; Entscheidung
  Koordinator 2026-12-10, Empfehlung übernommen, vom User jederzeit änderbar): Haltezeit
  `START_HOLD_S` (1,8 s): Führerin kommt in die Box, Halfter an, dann geht das Pferd. Pferd dreht
  in der Box nach links zur Tür (eine Rechtsdrehung wären 270°), Bogen nach rechts in die Gasse,
  Richtung −X. Ab Box 2 eine Blende in der Gasse bis 0,7 m vor den Eingang; dann hinaus durch den
  Eingang und auf der Gasse bis zum Kreis, eine ganze Runde im Uhrzeigersinn um die Insel
  (gleichmäßiger Bogen mit Anlauf, Reiterin außen, `roundSpeedCap`), danach genau eine Blende vor
  die Tür der Box (Pose mit Blick zur Tür), Gerade und Drehung hinein, Halfter ab. Keine Blende im
  Hof. Das Pferd geht höchstens 1,5 m/s (`DRY_WALK_SPEED`: die Reiterin holt auf, ihr Schritt ist
  `TRACK_MAX_SPEED`). Die Folge-Kamera drinnen steht auf der Seite der Boxen (`lead` +1). Es wird
  nicht auf eine Dauer gelöst: `plan.duration` ist die natürliche Länge, 15–30 s für jede Box und
  Größe (Zahlen im Anhang). Die Kamera wird bei jeder Blende zurückgesetzt (auch beim Abspritzen:
  `sequences.js` setzt Blende und Folge der Kamera zurück, wenn das Paar springt).
- `washPlan` und `moveInPlan` (STA-028): Weg unverändert, dazu Führerin und Halfter-Ereignisse
  (Einzug: Pferd kommt mit Halfter, die Führerin geht vom Eingang der Stallgasse an mit, Halfter in
  der Box ab, dann geht sie durch die Tür hinaus).
- `rideLeadPlan(box, size, { duration })` (STA-030): Pferd steht gesattelt mit Halfter; Führerin
  kommt in die Box, Pferd dreht zur Tür, hinaus, ab Box 3 Blende vor den Eingang, hinaus, Bogen
  rechts, Weg zum Tor; endet stehend am Tor (1 m vor dem Tor). Pferd und Reiterin gehen im Schritt-Tempo (Pferd 1,5 m/s, Pony 1,4 m/s), nach 1,2 s Halten am Platz; die Blende gibt es nur in der Gasse (ab Box 3), draußen nicht. `plan.duration` 15–25 s für jede Box und Größe (Zahlen im Anhang).
- Jeder Plan liefert zusätzlich je Zeitpunkt `leader` (aus `leaderPlace`) und `outdoors`
  (`true`, solange der Mittelpunkt des Pferdes draußen ist, x < −0,5).

## Kamera (`stable-camera.js`)

- `outdoorShot(layout, pair, size)` → `{ position, target }`: `pair` = Mittelpunkt von Pferd und
  Führerin mit Richtung; Kamera auf der Seite der Führerin, 35° vor der Querachse, Abstand 4,5 m
  (Pony 4,0 m), Höhe 1,7 m, Ziel in 1,1 m Höhe; in `YARD_CAMERA` geklemmt; Nachführung mit einer
  kritisch gedämpften Feder im Ablauf, nicht in der reinen Funktion; sie schwingt in 0,6 s auf 2 % des
  Sprungs ein (`settleS`; eine Zeitkonstante von 0,6 s ließe sie beim Gehen 1,7 m hinterherhinken).
- Übergang am Eingang: Zwischen `followShot` (drinnen) und `outdoorShot` blendet die Pose über
  `CAMERA_BLEND_S`, sobald das Pferd die Öffnung passiert; die Kamera bleibt dabei in der Öffnung
  oder draußen (nie in der Wand; Test über die Pose-Folge).
- Tests: Hülle von Pferd und Führerin liegt in den freien Rechtecken `TEST_RECTS` (1024 × 768,
  568 × 320) in jeder Pose aller Pläne drinnen und draußen (Abspritzen, Einzug, Trockenführen,
  Führen zum Reitplatz; drinnen mit `followShot`, das bei Bedarf so nachgestellt wird, dass die
  Führerin auf der linken Seite nicht abgeschnitten ist; `followShot(layout, at, size, lead,
  { pastBoxRow })`, beim Einzug in die letzte Box mit `pastBoxRow`); Kamera-Sprung je Bild höchstens 0,25 m außer in
  Blenden; Pony und Pferd.

## Abläufe (`sequences.js`) und Szene (`stable-scene.js`)

- Neue Ports von `createSequences`: `leader(pose | null)`, `halter(box, t)`, `outdoors(on)` (Szene:
  andere Pferde aus/an, Entscheidung 9), `rope(on)`. `lead(box, walk)` bleibt für das Pferd.
- `play('rideLead', box)` → `{ done: Promise<{ cancelled, arrived }>, cancel(), skip() }`.
  `skip()` beendet den Weg sofort mit `arrived: true` (das Pferd bleibt, wo es ist; die Blende macht
  der Bildschirm). `cancel()` wie bei den übrigen Abläufen: Pferd sofort in der Box, Halfter und
  Sattel bleiben, wie sie sind (abnehmen macht der Bildschirm, `untack`).
- `play('dryWalk' | 'wash' | 'moveIn')`: Führerin, Halfter und Strick laufen mit; `cancel()` und
  Ende setzen Führerin aus, Halfter ab (`halter(box, 0)`), Strick aus, `outdoors(false)`.
- `play('saddleUp', box, { bridle: false })` blendet beim Fertigmachen nur den Sattel ein (1,2 s,
  bisherige Rampe); `play('halterOn', box)` blendet das Halfter in 0,5 s ein. Beide sind keine
  Wege (`run` des Automaten bleibt `null`).
- `debugState()` ergänzt: `run.kind`, `run.outdoors`, `horses[box].halter` (0..1), `leader`
  (`{ visible, x, z } | null`), `camera.outdoors`.

## Ablauf im Automaten (`application/stable-flow.js`, STA-030)

- `FlowState` bekommt `mode: null | 'free' | 'course'` und `tack: null | { halter, saddle }`
  (Normalform: außerhalb von `tackUp`/`leadOut` `null`). Neue Ansichten `tackUp` und `leadOut`;
  `run` kennt zusätzlich `'rideLead'`; `held` kennt in `tackUp` `'halter'` und `'saddle'`.
- Neue Ereignisse: `{ type: 'place', item }`, `{ type: 'leadStart' }`, `{ type: 'skip' }`. Neue
  Effekte: `{ type: 'tack', item }` (Bildschirm spielt `halterOn` bzw. `saddleUp`),
  `{ type: 'untack' }` (Halfter und Sattel sofort ab).

| Ansicht | `back` | sonst |
| --- | --- | --- |
| `rideChoice` | → `close` (kein Einzug) | `ride` → `tackUp` mit `mode`, `tack: { halter: false, saddle: false }`, `held: 'hand'` (kein `leave` mehr) |
| `tackUp` | `untack`, → `close` | `pick` (`halter`/`saddle`, nicht angelegt) → `held`; `place` (Item = `held` oder per Ziehen genanntes Item, nicht angelegt) → `tack[item] = true`, `held: 'hand'`, Effekt `tack`; ist danach beides angelegt, sofort → `leadOut` mit `run: null` (Wartesekunde, R39: gehört zum Führen) |
| `leadOut`, `run: null` (Wartesekunde) | `untack`, → `close` | `leadStart` → `run: 'rideLead'`; `skip` → `leave` (`mode`) |
| `leadOut`, `run: 'rideLead'` | `cancelRun`, `untack`, → `close` | `skip` und `runEnd` → `leave` (`mode`); sonst wirkungslos |

- Den Moment `leadStartDelayS` und die Sperrzeit `leadSkipLockS` misst der Bildschirm (Zeit nur
  über `update(dt)`), nicht der Automat: Ein Tipp ins Bild sendet `skip` nur, wenn sein
  `pointerdown` mindestens `leadSkipLockS` nach dem Start des Weges liegt; „Weiter" und Enter
  senden `skip` immer. Ein angelegtes Teil lässt sich weder wählen noch ziehen (`pick`/`place`
  wirkungslos, Ziehen ab seinem Button nicht angemeldet). Nach `leave` am Tor (Schleier von
  `leaveStable`) wirkt `back` nicht mehr (R39: Blende nicht abbrechbar; der Automat sendet nach
  `leave` ohnehin nichts mehr). Ein Einzug wird in `tackUp` und `leadOut` nicht ausgelöst (R8).
- `ride-origin.leftStable()` wird wie bisher unmittelbar vor `leaveStable` gerufen (jetzt am Tor).

## Oberfläche (STA-029, STA-030)

- `selections/after-ride.js`: unverändert bis auf die Dauer (aus dem Plan) und die Führerin; der
  Test der Dauer liest `dryWalkDurationS`.
- `ride-choice.js`: kein Satteln mehr beim Öffnen; `ride` geht an den Automaten.
- Neu `tack-up.js` (feste Schnittstelle wie `ride-choice.js`: `open(slot)`, `close()`,
  `notify(msg)`, `dispose()`, plus `effect(effect)`): zwei Buttons `halter`, `saddle` (≥ 64 px,
  Symbole neu in `stable-icons.js`, Inline-SVG), Vorschlag hervorgehoben (zuerst `halter`),
  angelegt = Haken und `aria-pressed`; Ziehen ab Button und Tipp-dann-Pferd über die Zeiger-Fläche
  (Treffer `horse`), Ziehen woanders ohne Wirkung; nach beiden Teilen `leadStartDelayS`, dann
  `leadStart` und `play('rideLead')`; „Weiter" (≥ 64 px) und Tipp ins Bild senden `skip`; Enter
  wirkt wie „Weiter" (`stable-keys.js`); Esc wie „Zurück". Verlust: angelegte Teile nach
  `restored` neu setzen; in `leadOut` (auch in der Wartesekunde) nach `restored` `skip` (R10). In der
  Blende am Tor läuft schon `leaveStable`; ein Verlust dort folgt dem Laden des Reitplatzes (SRT-Regel 4),
  danach beginnt der gewählte Modus.
- `stable-hud.js` (`hudPlan`): `tackUp` zeigt „Zurück", Name, Bedürfnisse (`needs: true`) und die
  zwei Buttons; `leadOut` zeigt „Zurück", „Weiter", Name und Bedürfnisse wie jeder Ablauf
  (STA-020 D4); keine sieben Buttons, keine Pfeile, kein ?-Button. Die Hand streichelt in
  `tackUp` nicht (Treffer `horse` ohne Pflege-Reaktion), Pfeiltasten sind wirkungslos. Bis 568 × 320 frei: das ganze Pferd im `tackUp`
  (`stable-layout.js`, Test der Rechtecke).
- Stall-Tipps (R37): Abschnitt „Stall" bekommt eine Zeile „Reiten: Halfter und Sattel anlegen,
  dann führt ihr zum Reitplatz" (DE/EN) mit Symbolen.
- i18n (`i18n/stable.js`, DE + EN): `stable.item.halter` „Halfter"/„Halter", `stable.item.saddle`
  „Sattel"/„Saddle", `stable.lead.skip` „Weiter"/„Next", `stable.tackUp.hint` (kurzer Hinweis,
  freundlich), `stable.help.tackUp`.

## Leistung und Budget

- `STABLE_LIMITS[level]` bekommt `outdoorTriangles` (low 3000, medium 4500, high 7000) für das Mesh
  `stable-outdoor`. `staticTriangles` misst weiter nur die Teile drinnen (Messbild A ohne
  `stable-outdoor`; die entfernten `entrance.outlook*`-Flächen senken A leicht).
- Draw Calls im Messbild B: +1 (`stable-outdoor`): low 21 ≤ 22, medium 25 ≤ 26, high 26 ≤ 30
  (Ausgangswerte aus dem Anhang von STA-024).
- `LEAD_LOAD[level]` (Führerin + Halfter + Strick): Dreiecke höchstens 1336 + 300 + 200 (low),
  1336 + 600 + 200 (medium, die Führerin zeichnet dort die Figur der Stufe low, siehe Anhang), 7400 + 1000 + 200 (high); 3 Draw Calls.
- Bild draußen (Entscheidung 9): Teile drinnen + `stable-outdoor` + geführtes Pferd (voll, mit
  Sattel) + `LEAD_LOAD` ≤ `triangles` der Stufe; Draw Calls ≤ 30. Rechnung mit den heutigen
  Zahlen: low etwa 7916 + 3000 + 4590 + 1836 ≈ 17 400 (Grenze 42 500), medium etwa 30 700 (51 500),
  high etwa 49 900 (110 500).
- Bild drinnen mit Ablauf: Bestand mit acht Pferden + `LEAD_LOAD` + `stable-outdoor` ≤ `triangles`
  (Test mit dem Beispiel-Bestand aus `stable-budget.test.js`).
- Speicher: `estimateStableMB` zählt `stable-outdoor`, Führerin, Halfter und Strick mit und bleibt
  auf jeder Stufe ≤ Reitplatz (R9); Shader-Programme steigen um genau eines (die geskinnte Führerin; siehe Anhang): ≤ 13 (low) bzw. 14 (Prüf-Seite).
- Bildrate (R9): Die Tour der Prüf-Seite (`stable-harness.spec.js`) bekommt die Schritte
  `drywalk-out` (Runde draußen) und `lead-gate` (am Tor); STA-027 misst vorher nur den
  bestehenden Stall; die Messung draußen am Tablet steht als offener Punkt in STA-030 und läuft
  nach Welle 8 mit demselben Verfahren wie STA-027.

## Testplan (zuerst Unit-Tests, Red → Green → Refactor)

Unit (Vitest, ohne Browser):

- `tuning.test.js`: neue Spielwerte vorhanden und in den Grenzen von R22/R39 (`leadSkipLockS`
  kleiner als die kürzeste Dauer des Führens).
- `stable-flow.test.js` (STA-030): ganze Tabelle oben, Normalform, wirkungslose Ereignisse
  (`place` doppelt, `leadStart` vor beiden Teilen, `skip` außerhalb `leadOut`), kein Einzug in
  `tackUp`/`leadOut`, `leave` erst am Tor.
- `walk-path.test.js`: je Box 1–8 und Größe: Dauer (R22: 15–30; R39: 15–25, alle 16 Fälle),
  Stetigkeit (Lage, Tempo, Drehrate wie bisher), Wendungen auf der Stelle nach rechts, Wege in
  `LEAD_FREE`, `outdoors` nur außerhalb, Blende in der Gasse nur ab Box 2, Ende `rideLeadPlan` am Tor.
- `lead-figure.test.js`: Führerin links an der Schulter (±0,1 m), nie in der Pferde-Hülle, in Box,
  Gasse, Öffnung und Weg frei, Abstand Hand–Ring ≤ Strick, Standbein gleitet ≤ 2 cm, Füße nie
  unter dem Boden, Gangphase stetig.
- `lead-rope.test.js`: Endpunkte, Länge ±5 %, Bodenabstand, keine Schlinge um eine Hand.
- `rider.test.js`: `updateOnFoot` ohne NaN, Füße auf den Zielen (≤ 1 cm), aufrecht, Budget
  unverändert, Reiten unverändert (bestehende Tests).
- Halfter: Dreiecke je Stufe, gültiges Skinning, Sitz auf Pferd und Pony; Sattelzeug mit
  `bridle: false` zeigt keine Trense (Attribut `part`), keine Zügel.
- `stable-camera.test.js`: `outdoorShot` (Rechtecke, `YARD_CAMERA`, Übergang am Eingang, keine
  Sicht auf `window.*`).
- `layout.test.js`/`outdoor-plan.test.js`: Regeln „Szene und Gelände" oben.
- `stable-budget.test.js`: `outdoorTriangles`, `LEAD_LOAD`, Bild draußen und drinnen, Speicher.
- `sequences.test.js`: Ports `leader`, `halter`, `outdoors`, `rope` in Reihenfolge; `cancel`,
  `skip`, `settle`; Decke bleibt beim Trockenführen; Halfter am Ende ab.
- jsdom: `tack-up.test.js` (Buttons, Vorschlag, Tipp/Ziehen, Zeiger-Treffer, Hand nach dem
  Anlegen, angelegtes Teil ohne Wirkung, Verzögerung, Sperrzeit des Tipps ins Bild, Weiter,
  Enter/Esc, „Zurück" in der Wartesekunde, Verlust), `ride-choice.test.js` (kein Satteln), `stable-hud.test.js` (`tackUp`,
  `leadOut`), `after-ride.test.js` (Dauer), `stable-help.test.js` (neue Zeile), i18n DE/EN.

Smoke (nur, was ein Unit-Test nicht kann; jede Datei nennt im Kopf den Grund):

- `tests/smoke/stable-lead.spec.js` (STA-028, neu): echtes WebGL-Bild draußen beim Abspritzen
  bzw. über den Testhaken einer Runde – Führerin, Halfter, Strick und Pferd sind im Bild, kein
  Hintergrund-Pixel (Farbe des Löschens) im Bild, Programme und Draw Calls aus `renderer.info`.
  Grund: echtes WebGL-Bild.
- `tests/smoke/stable-box-after-ride.spec.js` (STA-029, ändert die Dauer-Erwartung und ergänzt
  „Runde draußen sichtbar": `debugState().run.outdoors` wird wahr, Kamera draußen) – Grund:
  Zusammenspiel Bildschirm, Szene und Zeit im Browser.
- `tests/smoke/stable-tack-up.spec.js` (STA-030, neu): Tablet (Touch) und PC (Maus): Halfter und
  Sattel ziehen bzw. antippen, Führen beginnt, „Weiter", Reitplatz bzw. Parcours-Auswahl erreicht;
  „Zurück" in `tackUp` und `leadOut`; Neuladen mitten im Führen → Pferd ohne Sattel in der Box.
  Block 568 × 320 mit Tag `@variant`. Grund: echte Eingabegeräte, mehrere Bildschirme,
  Speichern/Neuladen.
- `tests/smoke/stable-ride.spec.js` (STA-021): Erwartung „Satteln in der Box" wird zu
  „Fertigmachen" (nur die betroffenen Tests, STA-030).
- `tests/smoke/stable-harness.spec.js`: Schritt `drywalk-2` (STA-029); der Schritt am Tor heißt `leadgate-N`
  (außerhalb der Tour wie `leadyard-N`) und ist in `tests/smoke/stable-lead.spec.js` belegt (STA-030).

## Umsetzungsreihenfolge (für einen Sonnet-Umsetzer)

STA-028 (Grundlage, nacheinander):

1. `layout.js` `YARD` und `LEAD_FREE`, `YARD_CAMERA`; reine Tests für Geometrie und Kulisse (rot,
   dann grün); Teile des Außenbereichs als Liste (`outdoorParts(level)`), Bau in einem Mesh
   (`stable-outdoor`), alte Kulisse vor dem Eingang entfernen; Budget `outdoorTriangles`.
2. `lead-figure.js` und `lead-rope.js` (rein, TDD).
3. `rider.js` `updateOnFoot` (TDD), `leader.js`, `rope-mesh.js`.
4. Halfter-Geometrie, `setHalter`, `setTack(t, { bridle })` (TDD in `horse/`).
5. `stable-camera.js` `outdoorShot` und Übergang (TDD).
6. `sequences.js` Ports und Führerin in `washPlan`/`moveInPlan`; `stable-scene.js` verdrahtet
   (andere Pferde draußen aus, `debugState`); Budget- und Speicher-Tests.
7. Smoke `stable-lead.spec.js`; Gates; Sicht-QA der Bilder.
8. Springreiten-Trainer-Konzept: beim Nicht-Ziel „kein Gelände außerhalb des Reitplatzes" auf den
   Führweg des Stalls verweisen (er ist kein Reitgelände); in der Stall-Konzept-Liste
   „Auswirkungen auf den Springreiten-Trainer" eine Zeile dazu und in
   `scripts/check-stable-docs.mjs` (`SRT_CHECKS`) einen Eintrag, sonst schlägt die Prüfung fehl.

Danach parallel (eigene Worktrees, verschiedene Dateien; `walk-path.js` und `sequences.js` ändern
STA-029 und STA-030 nacheinander, STA-029 zuerst):

- STA-029 (umgesetzt): `dryWalkDurationS` (Richtwert 25 s); `dryWalkPlan` neu (TDD); `sequences.test.js`; Dauer im
  Smoke; Runde draußen im bestehenden Harness-Schritt `drywalk-2` (kein eigener Schritt
  `drywalk-out`, Entscheidung 2026-12-10).
- STA-030: Spielwerte `rideLeadDurationS`, `leadStartDelayS`, `leadSkipLockS`; `stable-flow.js` (TDD, ganze
  Tabelle); `rideLeadPlan`, `play('rideLead')`, `halterOn`, `saddleUp` ohne Trense; `tack-up.js`,
  `ride-choice.js`, `stable-hud.js`, `stable-layout.js`, `stable-keys.js`, Symbole, i18n, Tipps;
  Smokes `stable-tack-up.spec.js`, Anpassung `stable-ride.spec.js`; Harness-Schritt `lead-gate`.

## Anhang „Messwerte"

STA-028 (2026-12-10), Messbild aus dem Szenengraph (alles sichtbar, ohne Frustum-Culling), Einzug in
Box 3 mit sieben Pferden in den anderen Boxen, 1280 × 800.

| Größe | low | medium | high |
| --- | --- | --- | --- |
| Führerin (Dreiecke) | 1222 | 1222 (Figur der Stufe low, siehe unten) | 6634 |
| Strick (Dreiecke) | 192 | 192 | 192 |
| Halfter (Dreiecke, Pferd und Pony) | 252 | 472 | 904 |
| Hof `stable-outdoor` (Dreiecke, Grenze) | 1516 (3000) | 3566 (4500) | 5324 (7000) |
| Bild des Einzugs, Spitze (Dreiecke, Grenze) | 41 996 (42 500) | 50 633 (51 500) | 107 719 (110 500) |
| Bild des Einzugs, Spitze (Draw Calls) | 40 | 44 | 45 |
| Bild draußen, Spitze (Dreiecke) | 14 374 | 23 011 | 40 057 |
| Bild draußen, Spitze (Draw Calls) | 26 | 30 | 31 |

Die Führerin zeichnet auf `medium` die Figur der Stufe low (Material unverändert): Mit der Figur der
Stufe medium (3928 Dreiecke) lag die Spitze des Einzugs bei 53 247 und damit über der Grenze von
51 500, weil Hof, acht Pferde, Führerin und Halfter zugleich im Szenengraph stehen. `LEAD_LOAD`
medium ist deshalb 1336 + 600 + 200 statt 4300 + 600 + 200.

Halfter-Speicher je Pferd (Bytes, Pferd und Pony): 10 472 (low), 19 152 (medium), 35 952 (high);
`horseLoad` zählt es für jedes Pferd mit. Das Sattelzeug hat durch das Attribut `part` je Stufe mehr
Bytes (48 968 / 130 776 / 278 832); `GEAR_ALLOWANCE.saddle.bytes` medium und high stiegen auf 135 168
und 286 720.

Dauer der Läufe (Sekunden, Pferd): `washPlan` 15,00 für jede Box und `moveInPlan` 8,16 (Box 1) bzw.
10,98 (Boxen 2 bis 8) wie vor STA-028; der Lauf mit Führerin dauert genau so lang (Eintritt und
Austritt liegen im Plan, Entscheidung 2026-12-10). Testweg draußen (`outdoorTestPlan`) 24,40 plus
0,6 s Halfter-ab.

Programme (Entscheidung 2026-12-10): Das Halfter teilt das Programm des Sattelzeugs
(`zhf-tack-part-*`), der Strick und `stable-outdoor` teilen die Programme der Gasse (Lambert bzw.
Basic mit Vertexfarben); dafür tragen ihre Geometrien von Anfang an ein Normalen-Attribut, denn ohne
Normale baut der Renderer ein eigenes Programm (Bit `vertexNormals` im Schlüssel). Das eine
zusätzliche Programm gegenüber STA-025a gehört zur Figur der Führerin (`zhf-tack-part-*` mit
Skinning); `compileRoot` übersetzt es und den Strick beim Aufbau des Stalls mit, damit der erste
geführte Lauf nicht stockt. Die Grenzen in `stable-harness.spec.js` (`SHOT_PROGRAMS`) und
`stable-assets.spec.js` (`LEAD_PROGRAMS`) steigen deshalb um eines; `stable-lead.spec.js` liest
Programme und Draw Calls während eines echten geführten Laufs aus `renderer.info`; die Programme
prüft es gegen `RUN_PROGRAMS` = 17 (low). Gemessen mit acht Pferden auf low: 16 Programme vor dem
Lauf, 17 im Lauf mit Führen (dazu kommt der Schleier der Blenden).

Prüf-Seite (Entscheidung 2026-12-10): Bild A der festen Kameras (`staticTriangles`) zeigt den Stall
drinnen; der Hof (`stable-outdoor`) ist in Phase `bare` ausgeblendet und wird in den übrigen Phasen
mitgemessen. Programme im echten Renderer (`shot=aisle`, low): 12 vorher, 13 nachher.

Abspritzen, Start (Mess-Skript über den Testhaken, Stufe low): Das Pferd läuft von 0 bis 1,07 s los,
das Halfter blendet von 1,0 bis 1,5 s ein; der Plan hat keine Reserve für eine Wartezeit, weil der
Strahl schon auf dem Mindestwert liegt (Offener Punkt im Ticket).

Hüfte der Führerin im Doppelstand der Schritte: sie sinkt um etwa 10 cm (`STAND_LEG` 0,997, fast
gestreckte Beine); für Zoe am Tablet zu prüfen (Offener Punkt im Ticket).

Auslauf nach dem Lauf: `tailS` = 1,8 s; er endet sofort bei `play`, `settle` und einem Wechsel der
Ansicht (`setFocus`).

Trockenführen (STA-029, 2026-12-10, ganze Runde, Pferd 1,5 m/s, Pony 1,4 m/s, Blende ab Box 2):
Pferd Box 1 28,1 s, Box 2 bis 8 je 29,2 s (mit der Haltezeit 1,8 s); Pony Box 1 28,6 s,
Box 2 bis 8 je 29,6 s. Das Fenster ist 15–30 s, Richtwert 25 (`dryWalkDurationS`). Ein Entwurf mit Rückweg zu Fuß
(U-Wende auf der Gasse) und ganzer Runde brauchte 36 bis 45 s; deshalb gibt es nach der Runde eine
Blende vor die Tür. Reiterin an der Schulter: innerhalb von 0,1 m
nach den ersten 2,5 s draußen (`lead-figure.test.js`); während der Haltezeit steht sie bis 0,1 s vor dem Losgehen an der Schulter, das Halfter ist dann ganz an (`lead-run.test.js`).

Führen zum Reitplatz (STA-030, 2026-12-11, `rideLeadPlan`, mit 1,2 s Halten am Platz, Pferd 1,5 m/s,
Pony 1,4 m/s, Blende nur in der Gasse ab Box 3): Pferd Box 1 19,34 s, Box 2 21,74 s, Boxen 3 bis 8
je 20,43 s; Pony Box 1 20,38 s, Box 2 22,96 s, Boxen 3 bis 8 je 21,46 s. Alle 16 Fälle liegen im
Fenster 15–25 s. Das ursprüngliche Fenster 10–15 s ging nicht: Allein die 20,15 m auf dem Hof nach
der Blende brauchen 13,4 s (Pferd, 1,5 m/s) bzw. 14,4 s (Pony, 1,4 m/s); mit Halten, Weg aus der Box und Bogen
ergeben sich die 19,34 bis 22,96 s oben, die kürzesten mit dem Hof aus STA-028 (Entscheidung 2026-12-11).

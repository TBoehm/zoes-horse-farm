---
id: STA-013b
title: Stall-Abläufe – Trockenführen, Abspritzen, Einzug; Ruhe-Haltung im Bild
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-013a, STA-011]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 4 laut Architektur, nach
Release 2.

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen): STA-013 ist in zwei
Tickets geteilt. STA-013a liefert Pferde in den Boxen, Kamera für Gasse und Nahansicht,
Schnittansicht, Darstellungs-Stufen, Satteln, Anker, Angaben für Tests und die Prüf-Seite (Teil von
Release 2). Dieses Ticket (STA-013b) liefert die übrigen Abläufe der Stall-Szene: Trockenführen,
Abspritzen mit nassem Fell und Trocknen, Einzug als Ablauf, die Folge-Kamera und die Fronten und
Türen in den Abläufen. Dazu weist es die Ruhe-Haltung (Kopf zum Futter, Kopf zur Tränke, Fressen)
mit den Bewegungen aus STA-011 im Bild nach und prüft erneut, dass Pferd und Pony Krippe und Tränke
nicht verdecken. Die Akzeptanzkriterien stammen unverändert aus STA-013, soweit sie diese Teile
betreffen.

Ist:
- STA-013a liefert die Stall-Pferde (`stable-horses.js`), die reine Kamera (`stable-camera.js` mit
  `aisleShot`, `closeShot`, `glidePose`), `sequences.js` mit dem Satteln, `setRoster`, `setFocus`
  für Gasse und Nahansicht, `onSettled`, `anchors` (mit `pet`), `project`, `debugState` und die
  Prüf-Seite `render-harness.js` mit einer Tour ohne Abläufe. `play` weist bisher jede Art außer
  `saddleUp` ab.
- STA-011 liefert die Bewegungen hinter `setCare` und `emote` (Kopf zum Futter und zur Tränke,
  Fressen, Trinken, Reaktionen, gehobener Huf) und hat die Werte für „Maul erreicht Krippe und
  Tränke" in `layout.js` gesetzt.
- Ein neues Pferd erscheint über den Bestand sofort in seiner Box (STA-013a).

Soll:
- Trockenführen und Abspritzen laufen als kurze Abläufe von selbst; die Kamera folgt dem Pferd
  (Folge-Kamera, Fokus `run`). Beim Abspritzen wird das Fell nass und trocknet danach von selbst.
- Ein neues Pferd kann als Ablauf einziehen: Es kommt vom Eingang der Stallgasse in seine Box
  (`play('moveIn')`; genutzt von STA-022b).
- Die Ruhe-Haltung aus dem Bestand ist im Bild zu sehen, und auch mit den Kopf-Haltungen verdeckt
  kein Pferd Krippe oder Tränke.

Lesart von Regel 15 (bestätigt): Krippe und Tränke zeigen Hunger und Durst in jeder belegten Box,
auf jeder Grafikstufe. Die Zeichen am Pferd selbst (Schmutz, Schweiß, Kopfhaltung) zeigt nur ein
voll dargestelltes Pferd.

Nachweis am Layout: Mit den Kopf-Haltungen aus STA-011 prüft dieses Ticket erneut, dass Pferd und
Pony Krippe und Tränke in der Nahansicht nicht verdecken. Scheitert der Nachweis, passt dieses
Ticket die Werte in `layout.js` an (als letztes in der Reihe STA-013a, STA-011, dieses Ticket). Die
Nachweise aus STA-012, STA-025b, STA-013a und STA-011 bleiben als Tests bestehen und müssen nach
einer Anpassung grün sein.

## Ziel
Trockenführen, Abspritzen und Einzug laufen im Stall als kurze, sichtbare Abläufe, und jedes Pferd
zeigt in der Box die Ruhe-Haltung, die zu seinen offenen Bedürfnissen passt.

## Scope
- In, Regeln:
  - Regel 9: Ein geführtes Pferd bleibt voll dargestellt und bewegt sich in jedem Bild; Schatten
    folgt dem Pferd; Fressen nur ohne offenen Hunger; Ruhe-Haltung im Bild.
  - Regel 15: Kopf zum Futter und Kopf zur Tränke im Bild (Bewegung aus STA-011).
  - Regel 19 (nur): Wenden und Hinausführen aus der Box ohne Durchdringen.
  - Regel 22: Trockenführen und Abspritzen als Abläufe; nasses Fell und Trocknen; Decke in den
    Abläufen.
  - Regel 26: Einzug als Ablauf (das Pferd kommt vom Eingang in seine Box).
  - Regel 36: Pferd mit Kopf-Haltungen verdeckt Krippe und Tränke nicht.
- In, Module laut Architektur (`src/adapters/view3d/stable/`): `sequences.js` (Zeitleisten
  `dryWalk`, `wash`, `moveIn`), `walk-path.js` (rein, Weg aus der Box, durch die Gasse, zum
  Waschplatz und zurück), `stable-camera.js` (`followShot`), an der Stall-Szene
  `play('dryWalk' | 'wash' | 'moveIn')`, `setFocus(box, 'run')`, `onJet` und die Wirkung der
  Abläufe auf Fronten und Türen (`setFront`, `setDoor` aus STA-012).
- In: `setLook({ wet })` setzt allein die Zeitleiste des Abspritzens; das Trocknen läuft in fester
  Zeit (Spielwert). Ob ein Fell nass ist, wird nicht gespeichert.
- In: `setRoster` während eines laufenden Ablaufs stört den Ablauf nicht; ein eingezogenes Pferd
  übernimmt `setRoster` ohne Sprung.
- In: Zusammenspiel von Einzug und Bestand (Architektur „Einzug und `setRoster`", Review-Runde 2
  der Umplanung, 2026-12-06): Seit STA-013a legt `setRoster` ein Pferd, das im Bestand steht und in
  der Szene fehlt, sofort in seiner Box an. Für den Einzug als Ablauf ruft der Aufrufer (STA-022b)
  zwischen dem Dienst `moveIn` und `play('moveIn')` kein `setRoster` auf und führt den Bestand erst
  nach dem Einzug nach. Wird `play('moveIn')` trotzdem für ein Pferd gestartet, das schon in seiner
  Box steht (etwa nach einem Nachführen dazwischen), übernimmt der Ablauf dieses Pferd: Es steht
  zu Beginn am Eingang der Gasse, und es gibt nie zwei Pferde für dieselbe Box.
- In: `debugState()` meldet laufende Abläufe (`runPlaying`) und nasses Fell (`wet`) für die neuen
  Abläufe.
- In: Prüf-Seite (`render-harness.js`, angelegt von STA-013a): Tour um Trockenführen, Abspritzen
  mit Trocknen und den Einzug in eine frei gemachte Box ergänzt; Bilder der Tour zeigen die
  Ruhe-Haltung. Smoke `tests/smoke/stable-harness.spec.js` (von STA-013a) entsprechend ergänzt.
- In: Kreuzprüfungen aus STA-025b mit den Abläufen (Architektur „Vorgezogene Umsetzung"): Folge-
  Kamera und Pferd frei von Dekor, Wenden und Waschplatz ohne Durchdringen, Ballen im Bild zu
  Beginn des Einzugs. Rückt dabei ein Dekor-Teil, ändert dieses Ticket nur dessen Lage in
  `decor-plan.js` innerhalb der Grundregeln aus STA-025b.
- Out: Wann Trockenführen, Abspritzen oder Einzug ausgelöst werden (STA-020, STA-022b).
  Ankündigung und Zeichen am Menü (STA-022b). Die Bewegungen selbst (STA-011). Aussehen des nassen
  Fells (STA-010). Messwerte und Messung am Gerät (STA-024).

## Design (SSoT)
Kein UI. Maßgeblich sind Kamera-Vorgaben, Abläufe und Festlegungen zur Schnittstelle im Abschnitt
„3D" der Architektur.

## Akzeptanzkriterien
Pferde in den Boxen:
- [x] Zieht ein Pferd ein, erscheint es nicht vorab in seiner Box: Die Box ist bis zum Beginn des
  Einzugs leer, und zu Beginn des Einzugs steht das Pferd am Eingang der Stallgasse (Regel 26;
  Nachweis: Unit-Test sequences.test.js und stable-scene.test.js).
- [x] Das einziehende Pferd zeigt vom Beginn des Einzugs an die Größe, die Fellfarbe und das
  Kopfabzeichen, die dem Einzug mitgegeben wurden. Ohne diese Angabe gibt es keinen Einzug: Es
  erscheint kein Pferd (Regeln 26, 27; Nachweis: Unit-Test sequences.test.js).
- [x] Wird der Bestand nach einem Einzug nachgeführt, bleibt das eingezogene Pferd ohne Sprung an
  seinem Platz stehen, und Krippe und Tränke seiner Box sind gefüllt (Regeln 15, 27; Nachweis:
  Unit-Test stable-scene.test.js über debugState).
- [x] Wird ein Einzug für ein Pferd gestartet, das über den Bestand schon in seiner Box steht,
  übernimmt der Einzug genau dieses Pferd: Mit dem Beginn des Einzugs steht es am Eingang der
  Stallgasse und nicht mehr in der Box, und zu keinem Zeitpunkt gibt es zwei Pferde für dieselbe
  Box. Wird der Bestand
  zwischen dem Speichern des Einzugs und seinem Beginn nicht nachgeführt, erscheint das Pferd erst
  mit dem Einzug (Regeln 26, 27; Nachweis: Unit-Test stable-scene.test.js über debugState und die
  Zahl der Pferde der Szene).

Pflege-Zustand aus dem Bestand:
- [x] Ist bei einem voll dargestellten Pferd Hunger offen, hält es den Kopf zum Futter an der
  Krippe. Ist nur Durst offen, wendet es den Kopf zur Tränke und frisst zwischendurch am Heu. Sind
  Hunger und Durst zugleich offen, gilt „Kopf zum Futter". Ist keines von beiden offen, nimmt es
  keine der beiden Haltungen ein (Regeln 9, 15; Nachweis: Unit-Test stable-horses.test.js mit den
  Bewegungen aus STA-011 und Smoke stable-harness.spec.js mit Bildern der Tour).

Schnittansicht:
- [x] In der Nahansicht verdeckt weder ein Pferd noch ein Pony die Krippe oder die Tränke, auch
  nicht mit dem Kopf am Futter, mit dem Kopf an der Tränke oder beim Fressen (Haltungen aus
  STA-011). Geprüft mit dem echten Pferd und dem echten Pony (Regeln 6, 36; Nachweis: Unit-Test
  stable-camera.test.js mit Projektion von Pferd, Krippe und Tränke).

Darstellungs-Stufen:
- [x] Ein Pferd, das gerade geführt wird (Trockenführen, Abspritzen, Einzug), bleibt voll
  dargestellt, auch wenn die Kamera dabei nicht vor seiner Box steht (Regel 9; Nachweis: Unit-Test
  stable-horses.test.js mit stable-lod.js, „shows the led horse in full detail").
- [x] Ein geführtes Pferd bewegt sich auf „Hoch" in jedem Bild, auch wenn es nicht vor der Kamera
  steht (Regel 9; Nachweis: Unit-Test stable-horses.test.js mit stable-lod.js).
- [x] Ein Pferd, das sich bewegt, frisst nur dann am Heu, wenn bei ihm kein Hunger offen ist (Regel
  9; Nachweis: Unit-Test stable-horses.test.js „calls the care hook with the whole merged state"
  und „gives the hook the quiet state while led": ein geführtes Pferd bekommt `eating: false`).
- [x] Geht ein Pferd in einem Ablauf, bleibt sein weicher Schatten am Boden unter ihm (Regel 9;
  Nachweis: Unit-Test sequences.test.js „the shadow spot of the led horse (D4)" und
  stable-horses.test.js „puts the shadow spot under the walking horse").

Abläufe:
- [x] Trockenführen: Das Pferd verlässt seine Box, geht im Schritt durch die Stallgasse und zurück
  in seine Box; die Kamera geht mit (Regel 22; Nachweis: Unit-Test sequences.test.js und Smoke
  stable-harness.spec.js).
- [x] Abspritzen: Das Pferd geht zum Waschplatz am Ende der Stallgasse, wird dort mit einem
  sichtbaren Wasserstrahl abgespritzt und steht am Ende des Ablaufs wieder in seiner Box (Regel 22;
  Nachweis: Unit-Test sequences.test.js und Smoke stable-harness.spec.js).
- [x] Beide Abläufe laufen nach dem Start ohne weitere Eingabe bis zum Ende; ihre Dauer ist der
  Spielwert (Richtwert 10 bis 15 Sekunden). Am Ende steht das Pferd in seiner Box, und die Kamera
  zeigt wieder dessen Nahansicht (Regel 22; Nachweis: Unit-Test sequences.test.js).
- [x] Wird ein Ablauf vorzeitig beendet, steht das Pferd sofort wieder in seiner Box, und die Kamera
  zeigt sofort dessen Nahansicht; Bewegung und Wasserstrahl enden im selben Moment, und die Tür der
  Box ist geschlossen (Regel 22; Nachweis: Unit-Test sequences.test.js).
- [x] Beim Abspritzen wird das Fell nass, sobald der Wasserstrahl das Pferd trifft; am Ende des
  Abspritzens ist es ganz nass. Danach trocknet es von selbst in fester Zeit (etwa 25 Sekunden),
  gleichmäßig und ohne Sprung (Regel 22; Nachweis: Unit-Test sequences.test.js).
- [x] Wird das Abspritzen vorzeitig beendet, bleibt das Fell so nass, wie es bis dahin geworden ist
  (trocken, wenn der Wasserstrahl das Pferd noch nicht getroffen hat), und trocknet von da an
  genauso von selbst (Regel 22; Nachweis: Unit-Test sequences.test.js).
- [x] Ein ruhig und vereinfacht dargestelltes Pferd zeigt kein nasses Fell (Regeln 9, 22; Nachweis:
  Unit-Test stable-horses.test.js).
- [x] Wird der Stall verlassen, während das Fell noch nass ist, ist es beim nächsten Öffnen des
  Stalls trocken; ob ein Fell nass ist, wird nicht gespeichert (Regel 22; Nachweis: Unit-Test
  stable-scene.test.js über debugState).
- [x] Wird der Bestand nachgeführt, während das Fell eines Pferdes nass ist oder trocknet, ändert
  das den Stand der Nässe nicht; das Fell trocknet weiter wie zuvor (Regeln 15, 22; Nachweis:
  Unit-Test stable-horses.test.js für den Stand und stable-scene.test.js für den Verlauf).
- [x] Einzug: Das neue Pferd steht zu Beginn am Eingang der Stallgasse, geht im Schritt durch die
  Stallgasse und durch die Tür in seine Box und steht am Ende des Ablaufs dort. Der Ablauf läuft
  ohne Eingabe von selbst ab, und die Kamera hat das Pferd dabei im Bild (Regel 26; Nachweis:
  Unit-Test sequences.test.js und Smoke stable-harness.spec.js; die Folge-Kamera zielt stets auf die
  Körpermitte, nur das Maul liegt am Gangende von Box 8 zeitweise außerhalb des Bildes, siehe
  „Offene Punkte").
- [x] Auch der Einzug lässt sich sofort beenden; das Pferd steht dann in seiner Box (Regeln 10, 26;
  Nachweis: Unit-Test sequences.test.js).
- [x] Wird der Bestand nachgeführt, während ein Ablauf läuft (Trockenführen, Abspritzen, Einzug),
  bleibt das geführte Pferd auf seinem Weg: Der Ablauf läuft ohne Sprung und ohne Unterbrechung
  weiter und endet wie sonst (Regeln 22, 26; Nachweis: Unit-Test stable-scene.test.js, für jeden
  der drei Abläufe mit einem Zwilling ohne Nachführen).
- [x] Während Trockenführen, Abspritzen und Einzug stehen alle Vorderwände, auch die der Box des
  geführten Pferdes. Das Pferd geht durch die Türöffnung seiner Box, nie durch Holzwand oder Gitter.
  Die Tür steht offen, solange das Pferd hindurchgeht, und ist am Ende des Ablaufs wieder
  geschlossen (Regeln 6, 22, 26; Nachweis: Unit-Test sequences.test.js und Unit-Test
  walk-path.test.js).
- [x] Zeigt die Kamera nach einem Ablauf wieder die Nahansicht, blendet die Vorderwand der Box dort
  wieder aus, nach regulärem und nach vorzeitigem Ende (Regeln 6, 22; Nachweis: Unit-Test
  sequences.test.js).
- [x] Wenn ein Pferd oder Pony in einem Ablauf geht, bewegt es sich im Schritt: Die Hufe rutschen
  nicht über den Boden, und Losgehen und Anhalten gehen ohne Ruck in das Stehen über (SRT-Regel 24;
  Nachweis: Unit-Test walk-path.test.js).

Prüfung:
- [x] Trockenführen, Abspritzen und Einzug gelten als laufende Abläufe von ihrem Start, bis das
  Pferd in seiner Box steht. Während das Fell nach dem Abspritzen trocknet, gibt der Stall keinen
  laufenden Ablauf an (Regeln 22, 26; Nachweis: Unit-Test sequences.test.js).
- [x] Beim Abspritzen wird der Beginn des Wasserstrahls höchstens einmal gemeldet, und auf jeden
  gemeldeten Beginn folgt genau ein gemeldetes Ende, auch bei vorzeitigem Ende. Endet das
  Abspritzen, bevor der Wasserstrahl beginnt, wird weder ein Beginn noch ein Ende gemeldet (Regel
  22; Nachweis: Unit-Test sequences.test.js).
- [x] Im Verlauf der Tour sind zusätzlich zu sehen: der Kopf am Futter beim Pferd mit allen offenen
  Bedürfnissen und nasses Fell nach dem Abspritzen, das danach sichtbar trocknet (Regeln 15, 22;
  Nachweis: Smoke stable-harness.spec.js mit Bildern der Tour, Sicht-Prüfung im QA).
- [x] Die Tour der Prüf-Seite ist um Trockenführen, Abspritzen mit Trocknen und den Einzug eines
  Pferdes in eine dafür frei gemachte Box ergänzt (Regel 9; Nachweis: Unit render-harness-screen.test.js
  „dry walk, wash, the drying horse, the free box, the move-in and the whole roster again“, Smoke
  stable-harness.spec.js für die echten Bilder).

Kreuzprüfungen mit der Ausstattung aus STA-025b:
- [x] Aus STA-025b übernommen (Koordinator-Entscheid 2026-12-06): In den Abläufen
  Trockenführen, Abspritzen und Einzug liegt, alle 0,1 s abgetastet, kein Dekor-Teil zwischen
  Folge-Kamera (followShot) und Pferd (Lichtschein-Flecken am Boden und Teile über 2,6 m
  zählen mit), und kein Vertex des Pferdes liegt in einem Dekor-Teil (Regeln 22, 26; Nachweis:
  Unit-Test sequences.test.js gegen decor-plan.js).
- [x] Aus STA-025b übernommen (Koordinator-Entscheid 2026-12-06): Beim Wenden und
  Hinausführen aus der Box und auf dem Waschplatz liegt, alle 0,1 s abgetastet, kein Vertex von
  Pferd oder Pony in einem Dekor-Teil (Regeln 19, 22; Nachweis: Unit-Test walk-path.test.js gegen
  decor-plan.js).
- [x] Aus STA-025b übernommen (Koordinator-Entscheid 2026-12-06): Zu Beginn des Einzugs
  (Folge-Kamera, die ersten 1,5 s, alle 0,1 s abgetastet) liegt auf „Mittel" und „Hoch" mindestens
  ein Teil der Ballen im Hof (B1) im Bild (Regel 26; Nachweis: Unit-Test
  sequences.test.js gegen decor-plan.js).

## Offene Punkte
- ~~Folge-Kamera am Gangende (Einzug in Box 8, Korridor-Rand): Abstand zur Hülle unter der Vorgabe
  0,8 m, und das Maul liegt zeitweise außerhalb des Sichtkegels (Messwerte im Anhang der
  Mini-Spec). Der Unit-Test nimmt diese Stände aus, der Smoke verlangt „Maul im Bild" für mehr als
  70 Prozent der gelesenen Stände. Der Smoke prüft „Maul im Bild" nur zwischen der ersten und der
  letzten Sekunde (dort blendet die Kamera ein und aus). Mögliche Lösung: `CORRIDOR.x` über 28,0
  erweitern (STA-013a).~~ erledigt 2026-12-09 (Nachweis: `CORRIDOR.x` reicht bis 31,0; nur der
  Einzug nutzt den Teil hinter 28,0 (`followShot(…, { pastBoxRow: true })`), das Abspritzen im
  Waschplatz bleibt bei 28,0. stable-camera.test.js „keeps 0.8 m from the hull …“ ohne Ausnahme
  `held`, sequences.test.js „keeps the mouth of the horse/pony in the picture …“ mit Einzug in
  Box 8 und „keeps nose and body centre in the cone …“ ohne Ausnahme; der Smoke-Wert von 70 Prozent
  bleibt als Reserve stehen)
- ~~Nach einem Ablauf blendet die Vorderwand der Box erst aus, wenn die Kamera angekommen ist
  (`data-settled` ist schon wahr); das Kind sieht sie kurz halbtransparent vor dem Pferd.~~
  erledigt 2026-12-09 (Nachweis: sequences.test.js „brings the fronts back during the last camera
  blend, not after the camera arrived (STA-013b#2)“; die Vorderwände wechseln jetzt mit Beginn der
  letzten Kamerablende)
- ~~Die Kamerablenden der Abläufe (1 s) folgen nicht „Bewegung reduzieren"; der Einzug beginnt nach
  der Gassenansicht von Box 8 mit einem langen, schnellen Flug.~~ erledigt 2026-12-09 (Nachweis:
  sequences.test.js „with reduced motion the camera cuts: no blend at the start or at the end“ und
  „cuts under a veil instead of flying when the start is far from the view“; Bewegung reduzieren
  schneidet statt zu blenden, ein weiter Start (Einzug: Kamera in der Gasse von Box 8, Pferd am
  Eingang) schneidet unter dem Schleier statt über 25 m zu fliegen)
- Beim Abspritzen sieht das Kind meist die Kruppe des Pferdes; Kopf und Flanke zur Kamera zu drehen
  ist Geschmackssache (Tablet-Prüfung durch Zoe). – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~`tests/smoke/stable-harness.spec.js` prüft die Abläufe nur auf „Mittel" und „Hoch" (Ankommen in
  echten Bildern, Bilder der Tour). Den Stand während der Abläufe (Trockenführen, Abspritzen, Einzug,
  freie Box) belegt seit 2026-12-08 `render-harness-screen.test.js` „dry walk, wash, the drying
  horse, the free box, the move-in and the whole roster again".~~ erledigt vor 2026-12-09 (Nachweis: `render-harness-screen.test.js` „dry walk, wash, the drying horse, the free box, the move-in and the whole roster again“)
- Das Aussehen des nassen Fells, des Strahls und der Blende, sowie der Eindruck der Folge-Kamera
  beurteilt Zoe am echten Gerät (Tablet). – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Tests X1 und X3 prüfen Strecken gegen Quader (AABB) von `decorParts` und `stableParts`; Teile
  mit Öffnungen (Fenster, Ausblick) zählen in X3 nicht als Hindernis.~~ erledigt 2026-12-09
  (Nachweis: sequences.test.js „meets no triangle of the building or the decoration between camera
  and body“ prüft die Strecken Kamera → Körperpunkte mit einem three.js-`Raycaster` gegen die
  gebaute Geometrie von `stableParts` und `decorParts`, also auch gegen Teile mit Öffnungen; die
  AABB-Tests bleiben als schnelle Vorprüfung)
- ~~Messwerte stehen im Anhang der Mini-Spec `STA-013b-stall-ablaeufe.md`.~~ erledigt vor 2026-12-09 (Nachweis: Information; die Messwerte stehen im Anhang der Mini-Spec)

## Links
- Konzept: [../concept.md](../concept.md) Regeln 9, 15, 19, 22, 26, 36
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „3D" (Stall-Szene: Kamera, Abläufe, Festlegungen zur Schnittstelle), „Oberfläche"
  (Prüf-Seite), „Tests", „Umsetzungswellen und Datei-Ownership", „Vorgezogene Umsetzung"
- Vorgänger: STA-013a (Stall-Pferde und Kamera), STA-011 (Pflege-Bewegung)
- Gleiche Welle: STA-014b, STA-016b
- Nachfolger: STA-014b (Körperstellen-Treffer), STA-020 (Trockenführen und Abspritzen als Pflege),
  STA-022b (Einzug als Ablauf); STA-024 ergänzt die Prüf-Seite
- Herkunft: Teil b von STA-013 (Umplanung 2026-12-06)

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: jedes Akzeptanzkriterium oben nennt
  seinen Unit-Test oder Smoke; alle grün im Gate-Lauf `gates.sh full` vom 2026-12-07)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: `gates.sh full` – lint, format,
  test, build, smoke grün; 2 Review-Runden durch frische Opus-Reviewer (Code, Standards, Optik),
  danach 0 blocker/major offen)
- [x] Konzept/Doku nachgezogen (Nachweis: architecture.md „Festlegungen zu den Stall-Abläufen
  (STA-013b)" und `aftercareDurationS` 15; Mini-Spec `docs/specs/pferdestall/STA-013b-stall-ablaeufe.md`
  mit Anhang der Messwerte; Konzept unverändert, R22-Richtwert 10 bis 15 s eingehalten)
- [ ] PR/MR gemerged

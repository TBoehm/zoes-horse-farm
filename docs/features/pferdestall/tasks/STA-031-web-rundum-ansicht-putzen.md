---
id: STA-031
title: Rundum-Ansicht beim Putzen – um das Pferd herumgehen, ehrliche Rückmeldung „sauber"
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-019, STA-024]
effort: L
---

## Kontext

Betroffene Produkt-Plattformen: web (Tablet zuerst, PC mit Maus und Tastatur, Handy quer); der
native Port (Branch `kmp-cmp`) übernimmt die Regeln später.

Auslöser: Rückmeldung von Zoe am 2026-12-10: „Beim Putzen ist es auch so, dass jedenfalls bei der
Wurzelbürste, obwohl alle Beine sauber scheinen und kein Dreck mehr zu sehen ist und immer die
Meldung kommt, dass alles sauber sei, diese Wurzelbürste-Aktion nicht abgehakt wird. Vielleicht wäre
es auch gut, wenn man durch Wischen links, rechts sich um das Pferd drehen könnte, um das Pferd von
allen Seiten zu sehen. Generell beim Putzen. Dann muss es aber wirklich sauber sein."

Den Fehler behebt STA-019 („Fehlerbehebung 2026-12-10": das offene, abgewandte Bein hinter dem
sauberen trifft). Offen bleiben zwei Dinge, die dieses Ticket liefert:

- Das Kind sieht die abgewandte Seite des Pferdes nicht. Das abgewandte Vorderbein ist von der Gasse
  aus fast ganz verdeckt; ob es sauber ist, kann das Kind nicht sehen.
- Die Sprechblase „Hier ist alles sauber" erscheint an jeder fertigen Stelle, auch wenn das Werkzeug
  noch offene Stellen hat. Das hat Zoe in die Irre geführt.

Konzept-Änderung vom 2026-12-10: Regeln 40 und 41 neu, Regeln 19, 23, 36 und 37 ergänzt, Grenzfälle
und Plattform-Tabelle ergänzt. Entscheidungen (Empfehlung übernommen) 2026-12-10 stehen im Konzept
und unten unter „Entscheidungen".

Welle 9 laut Architektur. Für das Kind sichtbar.

Überschneidung mit Welle 8 (STA-028 bis STA-030, Führen und Fertigmachen, parallel geplant am
2026-12-10): Beide ändern `stable-camera.js`, `stable-scene.js`, `stable-hud.js`,
`stable-layout.js`, `stable-keys.js`, `stable-icons.js`, `i18n/stable.js`, die Stall-Tipps und das
Konzept (Regeln 36 und 37). `application/stable-flow.js` ändert dieses Ticket nicht. Dieses Ticket
läuft deshalb nicht parallel zu Welle 8, sondern davor oder danach; wer zuletzt kommt, setzt auf dem
Stand des anderen auf (Architektur, „Welle 9").

## Ziel

Beim Putzen geht das Kind mit einem Wischen oder einem Button um sein Pferd herum, sieht es von
allen Seiten und putzt auch die abgewandte Seite. Das Pferd sagt nur dann „alles sauber", wenn es
wirklich sauber ist; an einer fertigen Stelle eines noch offenen Werkzeugs zeigt es, wo noch etwas
fehlt.

## Scope

- In:
  - Regel 40: Rundum-Ansicht bei offener Auswahl „Putzen": Wischen auf freier Fläche, Vorrang des
    Putzens, zwei Buttons „um das Pferd gehen" und Pfeiltasten mit vier Blickrichtungen, Sicht mit
    Ausblenden (Wände, Trennwände, Ausstattung, Nachbarpferde), Treffen aus jeder Lage, Anfang auf
    der Gassenseite, Zurückgleiten, keine Speicherung, keine Reaktion des Pferdes, „Bewegung
    reduzieren", Leistung nach Regel 9.
  - Regel 41: ehrliche Rückmeldung an einer fertigen Stelle in drei Stufen („Hier ist es schon
    sauber", „Alles fertig mit diesem Werkzeug", „Hier ist alles sauber"); Hinweis auf die
    nächste offene Stelle (die Stelle leuchtet, wenn sie im Blick ist, sonst der Button „um das
    Pferd gehen").
  - Regel 23 (Teil): Bei offener Auswahl „Putzen" ist ein Ziehen im Bild nur auf dem Pferd Putzen,
    auf freier Fläche Herumgehen.
  - Regel 19 (Teil): Stellen der abgewandten Seite in der Rundum-Ansicht sehen und treffen.
  - Regel 36 (Teil): Größe der neuen Buttons, freie Fläche zum Wischen, Pferd frei in jeder Lage.
  - Regel 37 (Teil): Stall-Tipps nennen das Herumgehen.
  - Grenzfälle des Konzepts zur Rundum-Ansicht (Zurück, Wischen über Pferd und Fläche, zwei
    Finger, gehobener Huf, Box 1 und 8, Pony, Handy quer).
- Out:
  - Herumgehen außerhalb der Auswahl „Putzen" (Nicht-Ziel des Konzepts), Zoomen, Kippen nach oben
    oder unten, Drehen des Pferdes.
  - Neue Körperstellen oder ein geänderter Spielstand: Die Stellen bleiben die 14 aus Regel 19; eine
    Stelle des Körpers, der Kopf, Mähne und Schweif gelten für das ganze Pferd, Beine und Hufe
    einzeln (siehe Entscheidung „Stellen").
  - Änderungen an Spielwerten außer den neuen Werten der Rundum-Ansicht in `tuning.js`.
  - Messung am Tablet: läuft wie bei STA-027 mit der Prüf-Seite; fehlt das Gerät, bleibt der Punkt
    offen und wird mit STA-027 gemessen (siehe Akzeptanzkriterium „Leistung").

## Entscheidungen

Alle: Entscheidung (Empfehlung übernommen) 2026-12-10; Begründung in der Mini-Spec.

- Kamera statt Pferd: Die Kamera geht um das stehende Pferd herum; das Pferd dreht sich nicht (der
  Platz in der Box ist eng, ein drehendes Pferd würde Wände durchdringen und Krippe und Tränke
  verlieren).
- Ausblenden durch eine Schnittebene: Alles, was zwischen Kamera und Pferd steht, schneidet eine
  Ebene quer zur Blickrichtung weg (three.js „local clipping" an den Materialien des Gebäudes und
  der Ausstattung, auch Krippe und Tränke, damit in der Blickrichtung Kopf das Gesicht frei bleibt).
  Nachbarpferde auf der Seite der Kamera werden ganz ausgeblendet. Boden der Gasse, Gummimatten und
  Einstreu der eigenen Box schneidet die Ebene nicht.
- Drehteller-Richtung: Wischen nach links dreht das Pferd im Bild nach links. Ganze Breite des
  freien Bildes entspricht einer halben Runde. Die Buttons und die Pfeiltasten drehen genauso (der
  linke wie ein Wischen nach links) und zeigen deshalb gebogene Dreh-Pfeile statt der geraden
  Pfeile der Gasse.
- Wischen: überwiegend waagrecht, ab der Mindeststrecke des Strichs (`strokeMinTravel`); nur der
  waagrechte Anteil dreht. Ein Wischen während des Gleitens beendet das Gleiten.
- Freie Fläche zum Wischen: auf mindestens einer Seite des Pferdes ein freier Streifen, mindestens
  44 Pixel breit und so hoch wie die halbe freie Bildfläche.
- Vier Blickrichtungen für Buttons und Tasten: Gassenseite, Kopf, Wandseite, Schweif; ein Tipp führt
  immer zur nächsten Blickrichtung in seiner Richtung.
- Stellen: Keine Stellen je Seite. Die Rundum-Ansicht macht die einzelnen Beine und Hufe der
  abgewandten Seite sichtbar und treffbar; die Stellen von Körper, Kopf, Mähne und Schweif gelten
  wie bisher für das ganze Pferd.
- Neue Reaktionen `spotClean` (Werkzeug hat noch offene Stellen) und `toolClean` (Werkzeug
  fertig, Sauberkeit noch offen) in der Fachlogik; `alreadyClean` bleibt nur für ein Pferd, dessen
  Sauberkeit nicht offen ist. Alle drei zeigen außer ihrem Text dasselbe wie `alreadyClean` heute:
  keine Bewegung, das Bürsten-Geräusch, keinen Staub (Staub würde Fortschritt vortäuschen;
  Ticket-Review F-1).
- Hinweis: Ist eine offene Stelle des Werkzeugs im Blick (von der aktuellen Lage aus zu treffen),
  leuchtet ein Ring um sie auf (bei mehreren um die, die im Bild der bearbeiteten Stelle am
  nächsten liegt; Ticket-Review F-2); sonst leuchtet der Button mit dem
  kürzeren Weg (kleinerer Drehwinkel der Kamera, bis eine offene Stelle zu treffen ist), bei
  Gleichstand der rechte.
- „Im Blick" bleibt wie im Konzept „zu treffen" (Ticket-Review F-3): Von der Gassenseite aus
  leuchtet deshalb ein Ring um ein offenes Bein der Wandseite, auch wenn es fast verdeckt ist; ein
  Tipp in den Ring macht es fertig. Keine Schwelle für Sichtbarkeit.

## Design (SSoT)

Kein eigenes Design-Dokument. Die Buttons „um das Pferd gehen" bekommen neue Symbole `orbitLeft`
und `orbitRight` (gebogene Dreh-Pfeile) in `stable-icons.js`; Lage und Größe wie die Pfeil-Buttons
der Nahansicht. Das kurze Aufleuchten des Buttons nutzt dieselbe Hervorhebung wie der Vorschlag des
nächsten Werkzeugs (STA-019), einmal für 1,5 s; der Ring an einer Stelle ist ein Kreis in der Farbe
dieser Hervorhebung, ebenfalls 1,5 s. Die Abnahme der Optik macht Zoe am Tablet.

## Akzeptanzkriterien

- [x] Bei offener Auswahl „Putzen" stehen links und rechts zwei Buttons „um das Pferd gehen" an der
      Stelle der Pfeil-Buttons, je mindestens 44 × 44 Pixel; ohne offene Auswahl oder bei einer
      anderen Auswahl gibt es sie nicht (Regeln 36, 40; Nachweis: `stable-hud.test.js`,
      `stable-layout.test.js`).
- [x] Ein Tipp auf einen der Buttons bzw. die Pfeiltaste in seiner Richtung dreht das Bild wie ein
      Wischen in diese Richtung bis zur nächsten der vier Blickrichtungen; viermal rechts führt
      einmal ganz herum zurück auf die Gassenseite; ein Tipp während des Gleitens gilt ab der
      aktuellen Lage. In den anderen Auswahlen bewirken die Pfeiltasten nichts (Regel 40; Nachweis:
      `orbit.test.js` mit `nextStop`, `stable-keys.test.js`, `stable-screen.test.js`).
- [x] Ein waagrechtes Wischen, das auf freier Fläche beginnt, dreht die Kamera wie ein Drehteller um
      das Pferd: Wischen nach links dreht das Pferd im Bild nach links, die ganze Breite des freien
      Bildes ist eine halbe Runde; ein schräges Wischen dreht nur mit seinem waagrechten Anteil;
      beim Loslassen bleibt die Kamera stehen; ein Wischen während des Gleitens beendet das Gleiten
      und folgt dem Finger ab der aktuellen Lage (Regel 40, Grenzfall; Nachweis: `orbit.test.js` mit
      `swipeYaw` und `orbitIntent`, `stable-scene.test.js`, Smoke `stable-orbit.spec.js`).
- [x] Ein Druck, der auf dem Pferd beginnt, ist nie Herumgehen, auch wenn er über freie Fläche
      weitergeht; er putzt bzw. streichelt, wo das gewählte Werkzeug bzw. die Hand wirkt, und
      bewirkt sonst nichts; ein Druck auf freier Fläche erzeugt nie einen Strich, auch wenn er
      auf dem Pferd endet; ein Ziehen ab einem Werkzeug-Button bleibt Ziehen des Werkzeugs (Regeln
      23, 40; Beleg: `orbit.test.js` mit `pressKind`, `stable-screen.test.js` „a press on the horse
      never turns the view", „a swipe on free space makes no stroke" und „a drag that begins on a
      tool button stays the drag of the tool").
- [x] Überwiegend senkrechtes Wischen, ein Druck unter der Mindeststrecke und Antippen freier Fläche
      bewirken nichts; ein zweiter Finger bewirkt nichts (Regel 40, Grenzfälle; Beleg: `orbit.test.js`
      mit `orbitIntent`, `stable-screen.test.js` „a vertical swipe on free space turns nothing", „a
      press that stays under the minimum travel" und „a second finger during a swipe that turns the
      view does nothing").
- [x] Aus jeder der vier Blickrichtungen und aus 16 Lagen ringsum liegt das ganze Pferd im freien
      Bildbereich, aus jeder Richtung etwa gleich groß (Höhe des Pferdes im Bild 0,8- bis 1,25-fach
      der Nahansicht) und mit der Kamera auf der Höhe der Nahansicht; hinter dem Pferd bleibt die
      Kamera mindestens 2 m von der Hinterhand entfernt (Regel 40; Nachweis: `orbit-camera.test.js`
      mit `orbitShot`, Pferd und Pony, Box 1 und Box 8, Tablet 1024 × 768 und Handy 568 × 320).
- [x] Zwischen Kamera und Pferd verdeckt kein Teil von Wänden, Trennwänden, Ausstattung (auch Krippe
      und Tränke) oder Nachbarpferden das Pferd; in der Blickrichtung Kopf ist das Gesicht frei; das
      Pferd und die Einstreu der eigenen Box bleiben sichtbar (Regel 40; Nachweis:
      `orbit-camera.test.js` mit `cutPlane` und Sichtstrahlen zu den 14 Stellen,
      `stable-scene.test.js` mit ausgeblendeten Nachbarpferden, Smoke `stable-orbit.spec.js` mit
      Bild der Wandseite).
- [x] Aus den 16 Lagen ringsum (darunter die vier Blickrichtungen) trifft ein Tipp auf jede dort
      sichtbare Stelle diese Stelle. Gemessen wie im Spiel, mit dem Werkzeug und seiner vollen Liste
      offener Stellen (alle vier Beine bzw. alle vier Hufe offen): von der Wandseite aus treffen die
      Beine `legFR` und `legHR` und die Hufe `hoofFR` und `hoofHR` bei mehr als 80 Prozent ihrer
      Bildpunkte die richtige Stelle, in allen 8 Boxen (Pferd und Pony); von der Gassenseite aus
      gilt dasselbe für die Beine `legFL` und `legHL` (mehr als 80 Prozent) und für alle vier Hufe
      (mehr als 75 Prozent, wie in der Nahansicht); die dünne Sichel des abgewandten Beins wird
      geputzt, sobald das nahe Bein fertig ist (Umleitung aus STA-019; Regeln 19, 40; Beleg:
      `hit-volumes.test.js` mit echtem Pferd aus `orbitShot`, Tests „from the wall side each far leg
      and hoof wins its pixels with the full open list of a fresh tool in box %i (all 8 boxes)" und
      „from the aisle side the near legs and every hoof win their pixels with the full open list of
      a fresh tool in box %i", je ein Test pro Box; die bestehenden Tests „the far leg behind the clean near leg" bleiben unverändert).
- [x] Beim Öffnen von „Putzen" steht die Kamera auf der Gassenseite wie in der Nahansicht; „Zurück"
      bzw. Esc lässt sie aus jeder Lage zurück in die Nahansicht gleiten, ohne dass beim Gleiten
      Wände ins Bild springen, auch wenn davor ein Gleiten lief; nach erneutem Öffnen steht sie
      wieder auf der Gassenseite; die Lage steht nicht im Spielstand (Regel 40, Grenzfall; Beleg:
      `stable-screen.test.js`; `stable-scene.test.js` „keeps the cut and the hidden neighbours while
      the camera glides back to the aisle", „retargets a running glide when the yaw is reset in
      it", „keeps the side of the horse on a resize at a side view (no jump into the aisle, no
      chord)", „walks round the horse on the circle back to the aisle side when the view leaves the
      close view", „does not jump when Back is pressed twice within the glide back (yaw glide, then
      the aisle)", „keeps the cut of the left side view when another view is asked for while the
      cut fades", „keeps the cut off in every frame after the arc ends" (normal und reduzierte
      Bewegung), „carries the arc on when setFocus(… ) comes while it runs", „carries an arc that
      started in a resize glide on when the rect changes again" und „starts the arc after a reset
      in a resize glide from the pose of the camera"; Smoke `stable-orbit.spec.js`, der die Rückkehr im echten Bild zeigt).
- [x] Herumgehen ändert kein Bedürfnis, spielt kein Geräusch, zeigt keinen Text und keine Reaktion;
      ein gehobener Huf bleibt gehoben, eine laufende Reaktion läuft weiter; ein Wischen zum
      Herumgehen beendet die Spiel-Striche eines Tipps, die Stelle bleibt fertig; ein Tipp auf einen
      Button „um das Pferd gehen" bzw. eine Pfeiltaste lässt sie weiterlaufen (Regeln 23, 40,
      Grenzfall; Nachweis: `stable-screen.test.js`, `groom.test.js`).
- [x] Ist am Gerät „Bewegung reduzieren" eingestellt, gleitet die Kamera bei Buttons und Zurück so
      kurz wie beim Wechsel der Box; das Folgen beim Wischen bleibt (Regel 40; Nachweis:
      `stable-scene.test.js`).
- [x] Ein Strich oder Tipp auf eine fertige Stelle liefert: `spotClean` („Hier ist es schon sauber"
      / „This spot is already clean"), wenn das Werkzeug noch offene Stellen hat; `toolClean` („Mit
      diesem Werkzeug ist alles fertig" / „All done with this tool"), wenn das Werkzeug fertig, die
      Sauberkeit aber offen ist; `alreadyClean` („Hier ist alles sauber" / „All clean here"), wenn
      die Sauberkeit nicht offen ist. Alle drei zeigen keine Bewegung und keinen Staub und spielen
      das Bürsten-Geräusch; keiner ändert den Putz-Fortschritt (Regel 41;
      Nachweis: `care.test.js`, `reactions.test.js`, `i18n/stable.test.js`).
- [x] Nach `spotClean` leuchtet 1,5 s lang ein Hinweis: Ist eine offene Stelle des Werkzeugs im
      Blick (von der aktuellen Lage aus zu treffen), ein Ring um die davon, die im Bild der
      bearbeiteten Stelle am nächsten liegt; sonst der Button
      „um das Pferd gehen" mit dem kürzeren Weg zur nächsten offenen Stelle, bei gleich langen Wegen
      der rechte. Nach `toolClean`, `alreadyClean` und allen anderen Reaktionen leuchtet nichts
      (Regel 41; Beleg: `orbit.test.js` mit `orbitHint`, `groom.test.js` „the hint after" mit
      „takes a hint that still shows away at every other reaction").
- [x] Die Stall-Tipps nennen beim Putzen das Herumgehen, für Touch (neben dem Pferd wischen oder die
      runden Pfeile) und für Maus und Tastatur (neben dem Pferd ziehen oder Pfeiltasten), DE und EN;
      Wortlaut in der Mini-Spec (Regel 37; Nachweis: `stable-help.test.js`, `i18n/stable.test.js`).
- [x] In jeder Lage und bei 1024 × 768 wie bei 568 × 320 bleibt auf mindestens einer Seite des
      Pferdes ein freier Streifen zum Wischen, mindestens 44 Pixel breit und so hoch wie die halbe
      freie Bildfläche, ohne Button; die Buttons und das ganze Pferd bleiben im Bild (Regel 36,
      Grenzfall; Nachweis: `orbit-camera.test.js` mit `orbitShot`, `stable-layout.test.js`, Smoke
      `@variant` in `stable-orbit.spec.js`).
- [ ] Leistung: Die Prüf-Seite des Stalls hat einen Schritt `groom-orbit` (Wandseite) und einen
      Schritt `groom-orbit-tail` (Schweif); beide halten die Budgets der Architektur für Dreiecke
      und Draw Calls auf allen drei Stufen ein, und beim Öffnen von „Putzen" und beim Herumgehen
      entsteht kein neues Shader-Programm. Am Tablet zeigt die Messung im Mittel mindestens 50 fps
      über beide Schritte (Regel 9; Beleg: Smoke `stable-harness.spec.js` (Budgets und Programme je
      Stufe, gleiche Zahl Programme wie bei `groom-2`), `render-harness.test.js` und
      `render-harness-screen.test.js` (die Schritte in der Tour), `stable-scene.test.js` „keeps the
      number of shader programs"; Messprotokoll im Anhang der Mini-Spec; die fps am Tablet ohne
      Gerät offen für STA-027).

## Links

- Konzept Stall, Regeln 9, 19, 23, 36, 37, 40, 41 und die Grenzfälle zur Rundum-Ansicht.
- Mini-Spec: [STA-031-rundum-putzen.md](../../../specs/pferdestall/STA-031-rundum-putzen.md).
- Architektur: „Welle 9: Rundum-Ansicht beim Putzen (STA-031)".
- Ticket [STA-019](STA-019-web-putzen.md), „Fehlerbehebung 2026-12-10".
- Recherche: three.js OrbitControls (ein Finger dreht, Azimut ohne Grenze),
  https://threejs.org/docs/#examples/en/controls/OrbitControls ; WCAG 2.5.7 „Dragging Movements"
  (Alternative ohne Ziehen), https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html ;
  Ausblenden zwischen Kamera und Figur,
  http://www.mirzabeig.com/tutorials/camera-dither-fade/ ; nie direkt hinter dem Pferd stehen,
  https://zippyequestrian.com/blog/complete-horse-grooming-guide-for-beginners .

## Definition of Ready

- [x] Ziel klar, nutzersichtbares Ergebnis benannt
- [x] Fachlichkeit geplant; UI designt oder "kein UI"
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [x] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand

## Definition of Done

- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen; das Review des Diffs findet keinen Widerspruch zwischen beiden
- [ ] PR/MR gemerged

## Ticket-Review

- Runde 1 (2026-12-10, frischer Opus-Review): 0 critical, 0 high, 4 medium, 2 low. Mechanisch
  eingearbeitet: Treffen aus 16 Lagen (B-2), Spiel-Striche laufen beim Button weiter (B-4), Druck
  auf dem Pferd ist nie Herumgehen (B-5). Fragen F-1 (Bewegung und Geräusch der neuen Reaktionen:
  wie `alreadyClean`), F-2 (Ring um die im Bild nächste offene Stelle) und F-3 („im Blick" bleibt
  „zu treffen") als Entscheidung (Empfehlung übernommen) 2026-12-10 unter „Entscheidungen". Keine
  zweite Runde, weil kein Befund critical oder high war.

## Offene Punkte

Entscheidung Koordinator 2026-12-11: Nach Runde 3 offene major (Schnitt springt am Ende des Bogens
zurück; setFocus während des Bogens springt durch die Wand) werden behoben, mit Tests; anschließend
gezielte Nachprüfung durch den Koordinator.

Entscheidung des Koordinators 2026-12-11 (ersetzt die frühere Notiz, die das Kriterium für das Treffen
auf „mit Werkzeug und einer offenen Stelle" gemessen umdefiniert hatte): Das Kriterium gilt wieder für
den echten Spielstand, also mit der vollen Liste offener Stellen eines frischen Werkzeugs. Dafür behält
in `hit-volumes.js` das zuerst getroffene Bein den Strahl im Kern seiner Kapsel (`NEAR_CORE`), sobald
Werkzeug und offene Stellen bekannt sind; das Bein dahinter gewinnt nur am Rand. Eine bloße
Kamera-Abhängigkeit der Regel „abgewandtes Bein" (`FAR_GROW`) hat die Messung widerlegt: Sie
verschlechterte das nahe Bein (siehe Mini-Spec, Anhang). Offene Folge: Das abgewandte Bein (in der
Gassenseite `legFR`, `legHR`) wird mit voller Liste seltener direkt getroffen (Zahlen im Anhang der
Mini-Spec); es wird geputzt, sobald das nahe Bein fertig ist. Vom User jederzeit änderbar.

- Leistung am Tablet (mindestens 50 fps im Mittel über beide Schritte `groom-orbit` und
  `groom-orbit-tail`): ohne Gerät nicht gemessen; wird mit STA-027 gemessen. Die Budgets für
  Dreiecke, Draw Calls und Programme prüfen `stable-harness.spec.js` und `stable-scene.test.js`.
- Abweichungen von der Mini-Spec (Einzelheiten dort unter „Anpassungen bei der Umsetzung"):
  Schnittebene liegt im Pferd (`cutMarginM`) und blendet ein (`cutEngage`); deutscher Text von
  `toolClean` gekürzt auf die Grenze der Sprechblase; Stall-Tipps sagen „Beim Bürsten"; die Tests
  der Kamera heißen `orbit-camera.test.js`; Tipp auf einen Dreh-Button während des Gleitens zählt
  von der aktuellen Lage; alle übrigen Materialien tragen eine dauerhaft ausgeschaltete Ebene,
  damit sich die Shader-Programme nicht vermehren.
- Optik (Abnahme durch Zoe am Tablet): Bilder der Wandseite und des Schweifs liegen in der PR.
- Korrektur nach dem vollen Smoke 2026-12-11 (Befunde außerhalb der eigenen Specs):
  - Programme im Führlauf (`stable-lead.spec.js`) und im Bild (`stable-harness.spec.js`, `shot`): Die
    Materialien der Pferde (vom Pferde-Modul gebaut, bei jedem Stufenwechsel neu) trugen keine Ebene,
    Führer und Seil, die dieselben Programme teilen, schon; die Anzahl der Ebenen ist Teil des
    Programms, also entstanden zwei Programme mehr. Jetzt tragen auch die Pferde die ausgeschaltete
    Ebene (nach jedem Setzen des Rosters, in jedem Bild und beim Kompilieren). Das Budget
    `RUN_PROGRAMS` bleibt unverändert. Test: `stable-scene.test.js` (jedes Material der Szene mit
    genau einer Ebene, auch nach neuem Roster und Nahansicht).
  - Größen (`stable-overall.spec.js`, „sizes on tablet/PC"): Die Dreh-Buttons stehen an der Stelle der
    Pfeil-Buttons und sind laut Kriterium mindestens 44 × 44 Pixel; die alte Erwartung (jeder Button
    außer Zurück und Pfeilen mindestens 64 × 64) kannte sie nicht und war für diesen Entwurf falsch.
    Sie zählen jetzt wie die Pfeile zu den kleinen Buttons (`SMALL`); das Layout ist unverändert.
  - Rundgang (`stable-overall.spec.js`, „visual tour"): Die Lage-Prüfung im Box überspringt Pferde, die
    der Schnitt absichtlich versteckt (`orbit.hiddenHorses`; ihre Weltbox ist leer). Alle sichtbaren
    Pferde werden weiter geprüft.
  - Ruhige Ansicht (`stable.spec.js`, „nothing red, no animation"): Ring und Leuchten des Hinweises
    pulsieren nicht mehr, sie stehen still (die Nahansicht hat keine laufende Animation). Test:
    `orbit-hint.test.js` (kein `animation`/`transition`/`@keyframes` am Hinweis).

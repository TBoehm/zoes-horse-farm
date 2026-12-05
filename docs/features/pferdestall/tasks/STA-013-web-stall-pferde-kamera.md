---
id: STA-013
title: Stall-Pferde, Kamera und Abläufe – Gasse, Nahansicht, Trockenführen, Abspritzen, Einzug
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-005, STA-009, STA-012]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 2 laut Architektur (PR
„Grundlagen"), Szenen-Kette STA-012 → STA-013 → STA-014. Für das Kind noch unsichtbar: Der Stall ist
erst mit STA-016 über das Hauptmenü erreichbar.

Ist:
- STA-012 liefert die leere Stall-Szene: Stallgasse, 8 Boxen, Waschplatz. Jede Box hat eine
  Vorderwand mit Tür, die sich einzeln aus- und einblenden lässt, eine Tür zum Öffnen und Schließen
  sowie Krippe (leer oder mit Heu) und Tränke (wenig Wasser oder gefüllt) zum Umschalten.
- STA-005 liefert Pferde mit geteilter Geometrie, ruhiger Stufe und leeren Pflege-Haken. STA-009
  liefert das Pony.
- Im Stall stehen noch keine Pferde, es gibt keine Stall-Kamera und keine Abläufe.

Soll:
- Der Stall zeigt den Bestand als Pferde in ihren Boxen. Jedes Pferd steht mit einer Körperseite
  zur Stallgasse, den Kopf in Richtung Eingang, vor Krippe und Tränke (Layout der Architektur).
- Der Pflege-Zustand kommt nur über den Bestand in die Szene: Schmutz je Körperstelle, Schweiß,
  Decke, Kopfhaltung sowie Krippe und Tränke der Box.
- Eine Kamera gleitet durch Gasse und Nahansicht. Sie bleibt immer in der Stallgasse. Für die
  Nahansicht blendet die Vorderwand der gezeigten Box aus (Schnittansicht), damit das ganze Pferd
  bis zu den Hufen, die Krippe und die Tränke frei zu sehen sind. Die Wahl nach „Reiten" (STA-021)
  und „Aussehen/Name" (STA-016) nutzen dieselbe Kamera und dieselbe Schnittansicht.
- Trockenführen, Abspritzen, Einzug und Satteln laufen als kurze Abläufe von selbst. Nach dem
  Abspritzen ist das Fell kurz nass und trocknet von selbst.

Prüfung: Die Bedienung kommt erst mit STA-016. Bis dahin wird über eine Prüf-Seite mit fester Tour
geprüft. Der freie Bereich des echten Layouts kommt ebenfalls erst mit STA-016
(`stable-layout.js`). Hier wird die Kamera der Nahansicht deshalb mit fest vorgegebenen Bereichen
geprüft (Unit-Test von `closeShot(layout, box, size, viewRect)` für Pferd und Pony); die Prüfung mit
dem echten Layout ist ein Akzeptanzkriterium von STA-016.

Gleiche Welle, aber kein Vorgänger: STA-010 (Pflege-Optik) und STA-011 (Pflege-Bewegung) füllen
ihre eigenen Module. Dieses Ticket gibt den Pflege-Zustand aus dem Bestand an die Haken aus STA-005
weiter. Akzeptanzkriterien, die Schmutz, Schweiß, nasses Fell, Decke, Sattel oder eine Kopfhaltung
nennen, werden hier an diesen Vorgaben geprüft (welches Pferd bekommt wann welchen Wert). Im Bild
sichtbar werden sie mit STA-010 und STA-011 (gemeinsamer PR).

## Ziel
Jedes Pferd steht sichtbar in seiner Box und zeigt dort seinen Pflege-Zustand, die Kamera gleitet
weich durch Gasse und Nahansicht, und Trockenführen, Abspritzen, Einzug und Satteln laufen als kurze
Abläufe von selbst ab.

## Scope
- In, Regeln:
  - Regel 4: Pferd sichtbar in jeder belegten Box; Kamera für Gasse und Nahansicht.
  - Regel 6: Pferd groß in der Nahansicht; Vorderwand der gezeigten Box aus- und einblenden.
  - Regel 9: welche Pferde voll und welche ruhig und vereinfacht dargestellt sind; Obergrenzen und
    Speicher-Abschätzung aus STA-012 mit acht echten Pferden nachweisen.
  - Regel 12 (nur): Die Kamera der Nahansicht passt zur Größe.
  - Regel 15: Bestand zur Szene (Zeichen offener Bedürfnisse am Pferd, Kopf zum Futter bzw. zur
    Tränke, Krippe und Tränke je Box); welche Pferde Zeichen zeigen.
  - Regel 19 (nur): Stellung des Pferdes in der Box, damit alle Körperstellen ohne Drehen zu sehen
    sind.
  - Regel 22: Abläufe Trockenführen und Abspritzen, vorzeitiges Ende; nasses Fell trocknet von
    selbst; Decke an jedem Pferd zu sehen.
  - Regel 26: Einzug als Ablauf.
  - Regel 28: Satteln als Ablauf, abbrechbar; keine Decke im Bild, solange gesattelt.
  - Regel 36: Pferd, Tränke und Boden der Box im freien Bereich der Nahansicht.
  - Regel 5 (nur für die Darstellung): freie Box ohne Pferd.
- In, Module laut Architektur (`src/adapters/view3d/stable/`): `stable-horses.js`,
  `stable-camera.js` (rein), `walk-path.js` (rein), `sequences.js`; an der Stall-Szene `setRoster`,
  `setFocus`, `onSettled`, `horse`, `play`, `burst`, `anchors`, `project`.
- In: `setRoster` ist der einzige Weg des Pflege-Zustands in die Szene. Es setzt je Pferd Aussehen,
  Schmutz je Körperstelle, Schweiß, Decke und Kopfhaltung und ruft je Box `setSupplies` (aus
  STA-012). Die Stufen-Regel `stable-lod.js` aus STA-005 wird hier angewendet.
- In: Die Zeitleisten in `sequences.js` steuern Pferd, Kamera, Tür der Box, Wasserstrahl, Sattel
  (`setTack`) und den Wert „nass" (`setLook().wet`). Die Trocken-Zeit (etwa 25 Sekunden) ist eine
  Darstellungs-Konstante in `sequences.js`, kein Spielwert.
- In: Prüf-Seite `?testhooks&harness=stable&level=…` (`src/adapters/platform/render-harness.js`) mit
  fester Tour für Sicht-Prüfung und spätere Messung am Gerät.
- Out: Bedienung, Buttons, Tastatur und Box-Schilder; der freie Bereich des echten Layouts und die
  Prüfung der Nahansicht damit bei 568 × 320 Pixeln (STA-016 und folgende).
- Out: Treffer-Erkennung für Zeiger (STA-014).
- Out: Pony-Körperbau (STA-009). Aussehen von Schmutz, Schweiß, nassem Fell, Glanz, Decke, Sattel
  und Zaum; dass die Decke unter dem Sattel nicht gezeichnet wird (STA-010). Bewegungen beim
  Fressen, Trinken und Reagieren, Kopf zur Krippe und zur Tränke als Bewegung, auch die zufriedene
  Reaktion nach dem Einzug (STA-011; Auslöser STA-022).
- Out: Vorderwand, Tür, Krippe und Tränke als schaltbare Teile der Szene, Zustand der Box in der
  Szene und die Speicher-Abschätzung selbst (STA-012).
- Out: Wann ein Ablauf startet, wann „verschwitzt" erfüllt ist, wann die Decke abgenommen wird, die
  zufriedene Reaktion nach einem Ablauf und die Geräusche dazu (STA-002, STA-006, STA-020).
- Out: Füttern und Tränken selbst; dass Heu bzw. Wasser Krippe und Tränke sichtbar füllt, prüft
  STA-018 Ende zu Ende.
- Out: Wann ein Einzug stattfindet, seine Reihenfolge und Ankündigung, und dass er mit seinem Beginn
  als geschehen und gespeichert gilt (STA-003, STA-022). Wann gesattelt wird (STA-021).
- Out: Dass ein Ablauf endet, wenn die 3D-Darstellung verloren geht (STA-003, STA-020, STA-022).
  Dieses Ticket liefert nur das sofortige Beenden.
- Out: Stall und Reitplatz nie gleichzeitig im Grafikspeicher (STA-004).
- Out: Messwerte auf der Prüf-Seite und Messung am Gerät mit mindestens 50 fps (STA-024).

## Design (SSoT)
Kein UI. Das Ticket liefert nur 3D-Darstellung, Kamera und Abläufe; maßgeblich sind Layout,
Schnittansicht, Stufen-Tabelle, Kamera-Vorgaben und Abläufe im Abschnitt „3D" der Architektur.

## Akzeptanzkriterien
Pferde in den Boxen:
- [ ] In jeder belegten Box steht das Pferd dieser Box sichtbar, mit seiner Größe, seiner Fellfarbe
  und seinem Kopfabzeichen; in einer freien Box steht kein Pferd (Regeln 4, 5).
- [ ] Jedes Pferd und jedes Pony steht in seiner Box mit einer Körperseite zur Stallgasse und mit
  dem Kopf in Richtung Eingang der Stallgasse, vor Krippe und Tränke; in allen Boxen gleich herum
  (Regeln 4, 19).
- [ ] Ändern sich bei offenem Stall Größe, Fellfarbe oder Abzeichen eines Pferdes, zeigt die
  betroffene Box sofort den neuen Stand; die übrigen Pferde bleiben unverändert stehen (Regel 4).
- [ ] Zieht ein Pferd ein, erscheint es nicht vorab in seiner Box: Die Box ist bis zum Beginn des
  Einzugs leer, und zu Beginn des Einzugs steht das Pferd am Eingang der Stallgasse (Regel 26).

Pflege-Zustand aus dem Bestand:
- [ ] Ein voll dargestelltes Pferd bekommt die Zeichen seiner offenen Bedürfnisse aus dem Bestand:
  Schmutz an jeder Körperstelle nach ihrem Putz-Fortschritt und Schweiß, solange „verschwitzt" offen
  ist. Ein Pferd ohne offene Bedürfnisse bekommt keines dieser Zeichen (Regel 15).
- [ ] Ist bei einem voll dargestellten Pferd Hunger offen, bekommt es die Haltung „Kopf zum
  Futter". Ist nur Durst offen, bekommt es die Haltung „Kopf zur Tränke". Sind Hunger und Durst
  zugleich offen, gilt „Kopf zum Futter". Ist keines von beiden offen, bekommt es keine der beiden
  Haltungen (Regel 15).
- [ ] Krippe und Tränke jeder belegten Box zeigen den Stand ihres Pferdes, unabhängig davon, wie das
  Pferd dargestellt ist: Solange Hunger offen ist, ist die Krippe leer, sonst liegt Heu darin.
  Solange Durst offen ist, steht wenig Wasser in der Tränke, sonst ist sie gefüllt. In einer freien
  Box sind Krippe und Tränke leer (Regeln 5, 15).
- [ ] Auf „Niedrig" und „Mittel" zeigen ruhig und vereinfacht dargestellte Pferde keine Zeichen
  offener Bedürfnisse (kein Schmutz, kein Schweiß, keine Kopfhaltung). Auf „Hoch" bekommt jedes
  Pferd seine Zeichen (Regel 15).
- [ ] Eine aufgelegte Decke ist an jedem Pferd zu sehen, auch an ruhig und vereinfacht
  dargestellten Pferden (Regel 22).
- [ ] Ändert sich der Pflege-Zustand eines Pferdes bei offenem Stall (ein Bedürfnis wird erfüllt,
  der Putz-Fortschritt wächst, die Decke kommt dazu oder weg), zeigen das Pferd sowie Krippe und
  Tränke seiner Box den neuen Stand, ohne dass der Stall neu geöffnet wird (Regel 15).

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

Schnittansicht:
- [ ] In der Gasse steht an jeder Box die ganze Vorderwand mit Tür. Pferd und Pony sind dahinter
  über der Holzwand durch das Gitter zu erkennen (Regeln 4, 6).
- [ ] Gleitet die Kamera in die Nahansicht einer Box, blendet die Vorderwand dieser Box mit Tür
  aus. In der Nahansicht sind das ganze Pferd bis zu den Hufen, die Krippe und die Tränke frei zu
  sehen. Die Vorderwände der übrigen Boxen bleiben stehen (Regel 6).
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
- [ ] Ein Pferd, das sich bewegt, frisst nur dann am Heu, wenn bei ihm kein Hunger offen ist
  (Regel 9).
- [ ] Mit acht belegten Boxen (Pferde und Ponys gemischt) bleibt der Stall auf jeder Grafikstufe
  innerhalb der Obergrenzen der Architektur für Dreiecke; gezählt wird mit den echten Pferden. Die
  Speicher-Abschätzung des Stalls zählt alle acht Pferde einschließlich Decken, Sattel und Zaum mit
  und bleibt auf jeder Stufe höchstens so groß wie die des Reitplatzes auf dieser Stufe (Regel 9).

Abläufe:
- [ ] Trockenführen: Das Pferd verlässt seine Box, geht im Schritt durch die Stallgasse und zurück
  in seine Box; die Kamera geht mit (Regel 22).
- [ ] Abspritzen: Das Pferd geht zum Waschplatz am Ende der Stallgasse, wird dort mit einem
  sichtbaren Wasserstrahl abgespritzt und steht am Ende des Ablaufs wieder in seiner Box (Regel 22).
- [ ] Beide Abläufe laufen nach dem Start ohne weitere Eingabe bis zum Ende; ihre Dauer ist der
  Spielwert (Richtwert 10 bis 15 Sekunden). Am Ende steht das Pferd in seiner Box, und die Kamera
  zeigt wieder dessen Nahansicht (Regel 22).
- [ ] Wird ein Ablauf vorzeitig beendet, steht das Pferd sofort wieder in seiner Box, und die Kamera
  zeigt sofort dessen Nahansicht; Bewegung und Wasserstrahl enden im selben Moment (Regel 22).
- [ ] Am Ende des Abspritzens ist das Fell nass. Danach trocknet es von selbst in fester Zeit (etwa
  25 Sekunden), gleichmäßig und ohne Sprung. Wird das Abspritzen vorzeitig beendet, ist das Fell nur
  nass, wenn der Wasserstrahl das Pferd schon getroffen hat; es trocknet dann genauso (Regel 22).
- [ ] Wird der Stall verlassen, während das Fell noch nass ist, ist es beim nächsten Öffnen des
  Stalls trocken; ob ein Fell nass ist, wird nicht gespeichert (Regel 22).
- [ ] Einzug: Das neue Pferd steht zu Beginn am Eingang der Stallgasse, geht im Schritt durch die
  Stallgasse und durch die Tür in seine Box und steht am Ende des Ablaufs dort. Der Ablauf läuft
  ohne Eingabe von selbst ab, und die Kamera hat das Pferd dabei im Bild (Regel 26).
- [ ] Auch der Einzug lässt sich sofort beenden; das Pferd steht dann in seiner Box (Regeln 10, 26).
- [ ] Bei Trockenführen, Abspritzen und Einzug geht das Pferd durch die Türöffnung seiner Box, nie
  durch Holzwand oder Gitter. Ist die Vorderwand dabei zu sehen, steht die Tür offen, solange das
  Pferd hindurchgeht, und ist am Ende des Ablaufs wieder geschlossen (Regeln 22, 26).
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
- [ ] Eine Prüf-Seite, die nur mit eingeschalteten Testhaken erreichbar ist, zeigt den Stall mit
  acht Pferden auf einer wählbaren Grafikstufe und fährt eine feste Tour: Gasse von Box 1 bis Box 8,
  Nahansicht eines Pferdes und eines Ponys mit ausgeblendeter Vorderwand, Trockenführen, Abspritzen
  mit Trocknen, Einzug, Satteln (Regel 9).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 5, 6, 9, 10, 12, 15, 19, 22, 26, 28, 36
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „3D" (Stall-Szene: Layout, Schnittansicht, Festlegungen zur Schnittstelle,
  Darstellungs-Stufen, Kamera, Abläufe), „Oberfläche" (Testhaken und Prüf-Seite), „Tests",
  „Umsetzungswellen und Datei-Ownership"
- Springreiten-Trainer-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 4, 24
- Vorgänger: STA-005 (Pferde-Darstellung), STA-009 (Pony-Körperbau), STA-012 (Stall-Szene)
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

---
id: STA-033d
title: Koppel gestalten – Gras, Blumen, ausgetretene Stellen, Baum, Heuraufe, Salzleckstein, Holzzaun mit Tor, Hecken und Hügel
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p2
depends_on: [STA-033c]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (Tablet zuerst, PC, Handy); der native Port (Branch `kmp-cmp`)
übernimmt die Regeln später.

Auslöser: Urteil des Users zur fertigen Koppel (STA-033a bis STA-033c): Sie sieht „noch sehr
detailarm" aus. Die Leistung am Tablet nennt er „mittel"; mehr Details dürfen sie nicht spürbar
kosten, eine höhere Bildqualität ist willkommen. Regel 42 ist dafür ergänzt (Konzept, Änderung vom
2026-12-13).

Ist (nach STA-033c): Die Koppel ist flaches Gras in einem Ton mit Holzzaun, Tränke, offenem
Unterstand und einem Wälzplatz aus Sand. Alles davon ist ein Mesh `stable-pasture` mit
Vertex-Farben, unbeleuchtet, ein Draw Call (`pasture-plan.js`, `pasture-mesh.js`, Maße in
`layout.js` `PASTURE`). Das Gras unter der Koppel und die Kulisse mit Hügeln und Bäumen um Hof und
Koppel gehören zum Mesh des Hofs (`outdoor-plan.js`, `YARD.backdrop`). Grenzen: `STABLE_LIMITS`
(`pastureMeshTriangles`, `outdoorTriangles`, `pastureTriangles`, `triangles`, `drawCalls`). Die
Spielräume darin sind auf „Niedrig" und „Mittel" klein (Zahlen im Anhang der Mini-Spec
`STA-033-koppel.md`): Ein Draw Call ist auf diesen Stufen frei, und mehr Dreiecke im Bild lassen
vom Hof aus weniger Platz für die Pferde der Koppel (Beschnitt in `pasture-horses.js`).

Technischer Plan: Mini-Spec `STA-033-koppel.md`, neuer Abschnitt „Gestaltung (STA-033d)" (legt
dieses Ticket an); Architektur, Abschnitt „Welle 11: Koppel".

## Ziel
Die Koppel sieht aus wie eine gepflegte echte Pferdeweide: lebendiges Gras mit Büscheln und
Wiesenblumen, ausgetretene Stellen, wo Pferde oft stehen, ein Schatten-Baum, eine Heuraufe und ein
Salzleckstein im Unterstand, ein Holzzaun mit Koppeltor; dahinter Hecken, Bäume und sanfte Hügel.
Die Bildrate bleibt, wie sie ist, die Grenzen des Budgets bleiben unverändert, und die Pferde
laufen so frei wie vorher.

## Scope
- In:
  - Gras der Koppel in mehreren Grüntönen (Vertex-Farben) mit Grasbüscheln; Gänseblümchen, Klee
    und Löwenzahn (Büschel und Blumen nur in der Koppel-Ansicht).
  - Ausgetretene, erdige Stellen vor den Paddock-Türen, an der Tränke, vor dem Unterstand und am
    Koppeltor.
  - Ein großer Laubbaum am Zaun mit Krone über der Koppel und einem festen Schatten-Fleck auf dem
    Gras.
  - Heuraufe mit Heu und Salzleckstein im Unterstand.
  - Zaunpfähle und Latten mit sichtbarem Holz; ein geschlossenes Koppeltor mit Riegel im Nordzaun.
  - Hecken und Bäume hinter dem Zaun; sanfte Hügel am Horizont ohne leeren Rand.
  - Weniger Details auf „Niedrig" (Stufen), Budget und Bildrate wie bisher, Lage und Maße in
    `layout.js`, Formen und Farben in den reinen Plan-Modulen mit Tests.
  - Mini-Spec: Abschnitt „Gestaltung (STA-033d)", Messwerte vor und nach im Anhang; ein Punkt
    „Koppel-Details" in der Abnahme-Checkliste für Zoe (`abnahme-zoe.md`).
- Out:
  - Die Herde nutzt den Baum als Schattenplatz, frisst an Heuraufe oder Salzleckstein (Konzept,
    „Offene Punkte (Koppel und Futterplatz)" 10; mögliches Folge-Ticket).
  - Neue Verhaltensweisen oder geänderte Bewegung der Herde (Regel 45 bleibt, wie STA-033c sie
    umsetzt).
  - Tor, das sich öffnet, oder Pferde, die durch das Tor gehen (Regel 42: nur durch die Paddock-Tür).
  - Externe 3D-Modelle oder Texturen aus Werkzeugen wie Meshy (nicht freigegeben).
  - Neue Geräusche (Regel 44: keine neuen Geräusche).
  - Änderungen am Reitplatz und an seiner Deko-Koppel (Regel 42).
  - Weicher Schatten-Fleck unter den Pferden der Koppel (offener Punkt aus STA-033a), Wind oder
    Bewegung von Gras und Blättern, Tageszeit, Wetter.
  - Anheben einer Grenze von `STABLE_LIMITS`.
  - Messung der Bildrate am Tablet (STA-034).

## Design (SSoT)
Kein UI-Design-Werkzeug; Zustände/Layout im Ticket beschrieben. Maßgeblich sind diese Tabelle, das
Konzept (Regeln 9, 42, 44, 45) und die Mini-Spec. Es gibt keine neuen Buttons, Texte oder
Bildschirme.

| Ansicht | Sichtbar | Hinweise |
| --- | --- | --- |
| Koppel-Ansicht (Aussichtspunkt, Prüf-Seite `pasture-8`) | Gras in mehreren Grüntönen mit Büscheln und Blumengruppen; erdige Stellen vor den Türen, an der Tränke, vor dem Unterstand und am Tor; Baum am Zaun mit Krone über der Koppel und Schatten darunter; im Unterstand Heuraufe und Salzleckstein; Holzzaun mit Tor; dahinter Hecken, Bäume und Hügel | nichts davon verdeckt die Grasfläche, die Tränke, den Unterstand oder den Wälzplatz |
| Hof und Führweg (Kameras draußen) | Koppel mit Grüntönen, erdigen Stellen, Holzzaun, Tor, Baum, Unterstand mit Ausstattung, Hecken und Hügeln, soweit im Bild; ohne Grasbüschel und Blumen; Pferde der Koppel so oft wie bisher | die Pferde der Koppel haben Vorrang vor Details (Regel 44); der Führweg bleibt frei; die Wiese des Hofs bleibt ohne Koppel-Merkmale (wie bisher, `outdoor-plan.test.js` „does not look like a paddock“) |
| Gasse und Nahansicht | unverändert (die Koppel nur durch Fenster und Paddock-Türen) | keine Pflicht für Details von innen |
| Stufe „Niedrig" | alle Gegenstände da, weniger Grasbüschel und Blumen, einfachere Kronen | Budget hat Vorrang vor Menge |
| Stufe „Hoch" | die meisten Büschel und Blumen, Kronen mit mehr Teilen | in `STABLE_LIMITS.high` |

## Akzeptanzkriterien
- [ ] Das Gras der Koppel hat mindestens drei Grüntöne in unregelmäßigen Flecken: Kein Ton deckt
      mehr als die Hälfte der Grasfläche, jeder kommt in mindestens drei getrennten Flecken vor.
      Grasbüschel stehen über die ganze Grasfläche verteilt, aber nicht auf dem Wälzplatz, nicht
      auf den ausgetretenen Stellen, nicht unter Tränke und Unterstand und nicht außerhalb des
      Zauns. Gleiche Stufe gibt gleiches Bild: Die Lage kommt aus einem festen Seed, kein Zufall
      zur Laufzeit. Grasbüschel und Blumen sind in der Koppel-Ansicht zu sehen; vom Hof und vom
      Führweg aus (Kameras draußen) sind sie aus (Regeln 42, 44).
      Beleg: `pasture-plan.test.js` (Töne und Flecken der Grasfläche, Lage der Büschel gegen
      `PASTURE` und die ausgetretenen Stellen, zweimal gebaut gibt dieselben Zahlen),
      `stable-scene.test.js` (Büschel und Blumen an in der Koppel-Ansicht, aus bei Kameras
      draußen).
- [ ] Auf dem Gras stehen Gänseblümchen (weiß mit gelber Mitte), Klee (weiße bis rosa Köpfchen)
      und Löwenzahn (gelb) in kleinen Gruppen; auf jeder Stufe alle drei Sorten, nicht auf Sand,
      ausgetretenen Stellen oder unter Tränke und Unterstand (Regel 42).
      Beleg: `pasture-plan.test.js` (drei Sorten mit ihren Farben je Stufe, Lage).
- [ ] Ausgetretene, erdige Stellen (braun, ohne Büschel und Blumen, mit weichem Übergang ins Gras,
      flach am Boden) liegen vor jeder der 8 Paddock-Türen, am Trinkplatz der Tränke, vor der
      offenen Südseite des Unterstands und vor dem Koppeltor (Regel 42).
      Beleg: `pasture-plan.test.js` (je Paddock-Tür aus `boxLayout(box).pastureDoor`, am
      Trinkplatz aus `PASTURE.trough.spots`, vor dem Unterstand und am Tor eine erdige Stelle;
      Höhe am Boden).
- [ ] Zaunpfähle zeigen sichtbares Holz (je Pfahl mindestens zwei Holztöne, eine hellere
      Schnittfläche oben), die Latten haben Holztöne. Das gilt für alle Pfähle des Koppelzauns,
      auch für das Stück Westzaun, das zum Mesh des Hofs gehört; dort ändern sich nur die Farben,
      es kommen keine Teile hinzu (der übrige Zaun des Hofs darf denselben Holzton bekommen). Im
      Nordzaun steht ein Koppeltor mit Rahmen, Querlatten und einem Riegel: geschlossen, es bewegt
      sich nicht, es liegt nicht im Führweg und ist vom Aussichtspunkt zu sehen; kein Teil ragt
      nach innen über die Zaunlinie (Regel 42).
      Beleg: `pasture-plan.test.js` und `outdoor-plan.test.js` (Farben der Pfähle und Latten des
      Koppelzauns, Zahl der Teile des Hofs unverändert), `pasture-plan.test.js` (Teile des Tors mit
      Riegel im Nordzaun, nichts nach innen), `layout.test.js` (Tor gegen `LEAD_FREE`), `stable-camera.test.js` (Tor im Bild
      von `pastureShot`).
- [ ] Im Unterstand hängt eine Heuraufe mit Heu, und ein Salzleckstein steht in einem Halter. Beide
      liegen ganz in der Grundfläche des Unterstands (`PASTURE.shelter`) und sind vom
      Aussichtspunkt mindestens teilweise zu sehen: Die Sichtlinie zu mindestens einem ihrer Punkte
      geht nicht durch Dach oder Wand des Unterstands (Regel 42).
      Beleg: `pasture-plan.test.js` (Teile in der Grundfläche des Unterstands),
      `stable-camera.test.js` (Sichtlinie von `pastureShot` zu Heuraufe und Salzleckstein frei).
- [ ] Ein großer Laubbaum steht am Zaun: Sein Stamm steht außerhalb der Koppel, seine Krone ragt
      über die Koppel, ihre Unterkante liegt mindestens 3 m über dem Gras. Unter der Krone liegt
      auf dem Gras der Koppel ein dunklerer Schatten-Fleck. Der Baum liegt nicht im Führweg und
      verdeckt vom Aussichtspunkt weder Tränke, Unterstand, Wälzplatz noch Tor (Regel 42).
      Beleg: `pasture-plan.test.js` bzw. `outdoor-plan.test.js` (Stamm außerhalb von
      `PASTURE.area`, Krone über der Koppel und ≥ 3 m hoch, Schatten-Fleck unter der Krone),
      `layout.test.js` (gegen `LEAD_FREE`), `stable-camera.test.js` (Sichtlinien zu den Mitten von
      Tränke, Unterstand, Wälzplatz und Tor frei).
- [ ] Hinter dem Nord- und dem Ostzaun stehen Hecken mit Lücken und Bäume unterschiedlicher Höhe;
      am Horizont liegen in jeder Blickrichtung, die vom Aussichtspunkt im Bild ist, sanfte Hügel,
      ohne Lücke bis zum Himmel. Vom Aussichtspunkt verdeckt keine Hecke und kein Baum einen Punkt
      der Grasfläche (Raster mit höchstens 2 m Abstand und die vier Ecken). Hecken und Bäume
      liegen außerhalb des Zauns, innerhalb der Kulisse (`YARD.backdrop`) und nicht im Führweg
      (Regel 42).
      Beleg: `outdoor-plan.test.js` bzw. `pasture-plan.test.js` (Lage gegen Zaun, Kulisse und
      `LEAD_FREE`, Hügel in allen Richtungen des Bildes), `stable-camera.test.js` (Sichtlinien vom
      Aussichtspunkt zum Raster der Grasfläche frei).
- [ ] Die Pferde laufen so frei wie vorher: Alles Neue innerhalb des Zauns ist entweder flach und
      begehbar (Grasbüschel höchstens 0,3 m hoch, Blumen, ausgetretene Stellen, Schatten-Fleck),
      liegt in einer Fläche, die die Herde schon meidet (Heuraufe und Salzleckstein in der
      Grundfläche des Unterstands), in der Zaunlinie (Tor) oder über Pferdehöhe (Baumkrone ≥ 3 m).
      `pastureObstacles()`, `pasture-motion.js`, `herd.js` und `TUNING.stable.pasture`/`.herd`
      bleiben unverändert; ihre Tests laufen unverändert grün (Regeln 42, 45).
      Beleg: `pasture-plan.test.js` (jedes neue Teil innerhalb von `PASTURE.area` ist flach ≤ 0,3 m,
      liegt in einem Rechteck von `pastureObstacles()`, in der Zaunlinie oder ≥ 3 m hoch), unveränderte
      `pasture-motion*.test.js`, `herd.test.js`, `tuning.test.js`; Diff ohne Änderung an diesen
      Modulen.
- [ ] Nichts Neues reagiert auf Antippen: Es gibt keine Trefferkörper für Gras, Blumen, Baum,
      Heuraufe, Salzleckstein, Tor, Hecken; in der Koppel-Ansicht bewirkt ein Tipp darauf nichts
      (Regel 42).
      Beleg: `stable-scene.test.js` (für Baum, Tor, Heuraufe, Leckstein und Hecken geben
      `pick(ray, 'box')` und alle Filter mit `{ box: 1 }` keinen Treffer; das ist der Nachweis),
      `hit-volumes.test.js` (ergänzend: die Hüllquader dieser Teile überlappen kein Boxvolumen und keinen
      Quader von Tränke, Einstreu oder Krippe).
- [ ] Auf jeder Stufe sind alle Gegenstände da (Baum, Heuraufe, Salzleckstein, Tor, Hecken,
      ausgetretene Stellen, drei Blumensorten); die Zahl der Grasbüschel und der Blumen ist auf
      „Niedrig" kleiner als auf „Mittel" und auf „Mittel" höchstens so groß wie auf „Hoch". Beim
      Wechsel der Stufe bleiben die Paddock-Türen in ihrem Zustand (Regeln 9, 42).
      Beleg: `pasture-plan.test.js` (Gegenstände und Anzahlen je Stufe), `stable-scene.test.js`
      (Stufenwechsel mit offener Tür).
- [ ] Budget: `STABLE_LIMITS` bleibt auf allen Stufen und in allen Feldern unverändert und wird
      eingehalten: alle Meshes der Koppel zusammen (das Koppel-Mesh und ein mögliches Mesh für
      Büschel und Blumen) in `pastureMeshTriangles`, alles Neue im Mesh des Hofs mit diesem in
      `outdoorTriangles`, das Bild mit 8 Pferden auf der Koppel mit und ohne Decken in
      `pastureTriangles`, die Läufe im Hof mit 7 Pferden auf der Koppel in `pastureTriangles`, die
      Gasse in `triangles`. Die Szene braucht ohne Pferde höchstens einen Draw Call mehr als vorher
      und bleibt in `drawCalls`; es gibt kein neues Shader-Programm und keinen neuen Material-Typ;
      der Speicher bleibt auf jeder Stufe ≤ Reitplatz (Regeln 9, 45). Die engste Grenze ist das
      Bild am Aussichtspunkt mit 8 Pferden mit Decken in `pastureTriangles`: Darin muss alles Neue
      im Bild zusammen Platz finden (Spielraum im Anhang der Mini-Spec).
      Beleg: `stable-budget.test.js` (`STABLE_LIMITS` unverändert per `toEqual`, Bilder und Läufe wie
      in STA-033a/STA-033c, Speicher), `pasture-plan.test.js` und `outdoor-plan.test.js`
      (Mesh-Grenzen je Stufe), `stable-scene.test.js` (Zahl der Shader-Programme je Stufe
      unverändert, Draw Calls ohne Pferde höchstens +1), `render-harness-screen.test.js`
      (`pasture-8` je Stufe), Smoke `stable-pasture-scene.spec.js` unverändert grün (Grenzen und
      Bildrate im echten Browser); Zahlen vorher und nachher im Anhang der Mini-Spec.
- [ ] Vom Hof und vom Führweg sind die Pferde der Koppel so oft zu sehen wie vorher: Die Tests zu
      Regel 44 laufen mit unveränderten Schwellen, kein Pferd im Bild springt zwischen gezeichnet
      und nicht gezeichnet, und der Anteil der Bilder des Führwegs mit einem gezeichneten Pferd der
      Koppel ist je Stufe nicht kleiner als vor diesem Ticket (gleiche Messung vorher und nachher)
      (Regel 44).
      Beleg: `stable-scene.test.js` (Tests „has horses of the pasture in the picture on the led round
      …", Schwellen unverändert, zusätzlich Untergrenze `DRAWN_BASELINE`, und „does not switch a horse in
      the picture on and off …" unverändert), Messung vorher und
      nachher im Anhang der Mini-Spec.
- [ ] Die Bildrate wird über Ersatzgrößen abgesichert: höchstens ein Draw Call mehr, kein neues
      Shader-Programm, alle Grenzen eingehalten (AK „Budget“); die Prüf-Seite zeigt in `pasture-8`
      und `pasture-roll` weiter die Bildrate. Die Bildrate selbst beurteilt die Messung am Tablet
      (STA-034), die nach diesem Ticket läuft; die Werte des Smoke vorher und nachher stehen nur im
      Anhang der Mini-Spec (Software-Renderer, Vergleich ohne Schwelle) (Regeln 9, 45).
      Beleg: AK „Budget“, `render-harness*.test.js` (Bildrate in `data-state.metrics` je Schritt),
      Smoke `stable-pasture-scene.spec.js`, Anhang der Mini-Spec; `depends_on` von STA-034 enthält
      STA-033d.
- [ ] Unverändert bleiben: der Reitplatz und seine Deko-Koppel, die Wiese des Hofs ohne
      Koppel-Merkmale (wie bisher, `outdoor-plan.test.js` „does not look like a paddock“), das
      Innere des Stalls, das Verhalten der Herde und die Geräusche (Regeln 42, 44, 45).
      Beleg: unverändert grüne `world-layout.test.js`, `grazing-logic.test.js`,
      `outdoor-plan.test.js` („does not look like a paddock …"), `decor-plan.test.js`,
      `herd.test.js`; Diff ohne Änderung an `world-layout.js`, `grazing-logic.js`, `grazing.js` und
      den Klang-Modulen.
- [ ] Lage und Maße der neuen Teile stehen in `layout.js` (`PASTURE`), Formen und Farben in den
      reinen Plan-Modulen (`pasture-plan.js`, ggf. `outdoor-plan.js`) mit Tests; die Mini-Spec hat
      den Abschnitt „Gestaltung (STA-033d)", die Abnahme-Checkliste für Zoe einen Punkt zu den
      Details der Koppel (CLAUDE.md).
      Beleg: Lint (`no-restricted-imports`), `pasture-plan.test.js`, `layout.test.js`,
      `npm run check:stable-docs`; Abschnitt der Mini-Spec und `abnahme-zoe.md` vom Koordinator
      gelesen.

## Entscheidung Koordinator 2026-12-13 (Empfehlung übernommen, vom User jederzeit änderbar)
- Umfang wie oben (Gras, Blumen, ausgetretene Stellen, Baum, Heuraufe, Salzleckstein, Holz, Tor,
  Hecken, Bäume, Hügel); der Baum ist nur Bild, die Herde nutzt ihn nicht.
- Neue Gegenstände innerhalb des Zauns liegen außerhalb der Laufflächen (flach, im Unterstand, in
  der Zaunlinie oder über Pferdehöhe), statt neue Hindernisse für die Herde einzuführen; die
  Bewegung bleibt unverändert. Der Baum steht deshalb mit dem Stamm außerhalb des Zauns.
- `STABLE_LIMITS` werden nicht angehoben. Passt das Budget nicht, werden auf „Niedrig" und „Mittel"
  Büschel und Blumen weggelassen, nicht Grenzen verschoben.
- Kein neues Shader-Programm: Grasbüschel und Blumen kommen als zusammengeführte Kopien weniger
  Grundformen in ein Mesh mit dem Material der Koppel (Vertex-Farben), nicht als eigenes
  instanziertes Mesh mit eigenem Programm; höchstens ein zusätzlicher Draw Call.
- Nach dem Ticket-Review (Runde 1, Befund B-1): Vom Hof und vom Führweg haben die Pferde der Koppel
  Vorrang vor Details (Regel 44). Grasbüschel und Blumen (ein eigenes Mesh, der eine zusätzliche
  Draw Call) sind nur in der Koppel-Ansicht an, bei Kameras draußen aus; der Anteil der Bilder mit
  gezeichnetem Pferd der Koppel bleibt streng „nicht kleiner“. Reicht das nicht, werden vom Hof
  aus sichtbare Details auf „Niedrig“ und „Mittel“ gekürzt. Regel 42 ist dafür ergänzt.
- Nach dem Ticket-Review (Befund B-2): Die Bildrate wird hier über Ersatzgrößen (Draw Calls,
  Programme, Grenzen) abgenommen; die Schwelle in fps prüft STA-034 am Tablet.
- Nach dem Ticket-Review (Befund B-3): Das Koppeltor steht im Nordzaun, nicht im Westzaun am Hof
  (Regel 42: kein Weg über den Hof; die Wiese des Hofs bleibt ohne Tor in die Wiese).
- Nach dem Ticket-Review (Befund B-6): Der Holzton gilt für den ganzen Koppelzaun, auch für das
  Stück im Mesh des Hofs (nur Farben).
- STA-034 misst die Bildrate am Tablet erst nach diesem Ticket (`depends_on` von STA-034 um
  STA-033d ergänzt), damit die Messung die Koppel mit Details zeigt.

## Offene Punkte
- Konzept, „Offene Punkte (Koppel und Futterplatz)" 10 (Herde nutzt Baum, Heuraufe und
  Salzleckstein nicht).
- Ob Zoe die Details am Tablet stimmig findet (Farben, Menge der Blumen), entscheidet die Abnahme
  am Gerät (`abnahme-zoe.md`).
- 2026-12-13, medium: Die Grasbüschel können am Gerät als dünne dunkle Striche wirken, weil ein
  Halm nur 9 cm breit ist; der Größentest im Bild nimmt die Reichweite von 0,35 m. Zoe prüft am
  Gerät, ob die Büschel lesbar sind.
- 2026-12-13, minor: Die Blumenköpfe sind etwa 0,4 m breit, gewählt für die Lesbarkeit vom
  Aussichtspunkt. Zoe prüft die Größe am Gerät.

## Links
- Konzept: [Pferdestall](../concept.md), Regeln 4, 9, 42, 44, 45; Änderung vom 2026-12-13;
  „Offene Punkte (Koppel und Futterplatz)" 10.
- Mini-Spec: [STA-033-koppel.md](../../../specs/pferdestall/STA-033-koppel.md).
- Architektur: [Welle 11](../../../specs/pferdestall/architecture.md).
- Grundlage: [STA-033a](STA-033a-web-koppel-szene.md), [STA-033c](STA-033c-web-koppel-verhalten.md).
  Folgt: [STA-034](STA-034-web-messung-koppel.md).

## Definition of Ready
- [x] Ziel klar, nutzersichtbares Ergebnis benannt
- [x] Fachlichkeit geplant; UI designt oder "kein UI" (kein UI-Design-Werkzeug; Zustände/Layout im
      Ticket beschrieben, keine neuen Bedienelemente)
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [x] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand
- [x] Akzeptanzkriterien einzeln prüfbar
- [x] Abhängigkeiten benannt, passend zu depends_on
- [x] Aufwand geschätzt (L: viele Einzelteile, enges Budget auf „Niedrig" und „Mittel")

## Definition of Done
- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

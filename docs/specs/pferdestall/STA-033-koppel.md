# STA-033 – Koppel (Mini-Spec für STA-033a bis STA-033c und STA-034)

Tickets: [STA-033a](../../features/pferdestall/tasks/STA-033a-web-koppel-szene.md) (Koppel-Szene,
hier umgesetzt); STA-033b (Orte und Wege), STA-033c (Verhalten) und STA-034 (Messung am Tablet)
ergänzen ihren Teil. Konzept Stall, Regeln 4, 9, 42 bis 45. Vertrag: Architektur „Welle 11:
Koppel". `Rn` = Regel im Stall-Konzept. Gemessene Zahlen stehen nur im Anhang.

## Outcome (STA-033a)

Hinter dem Stall liegt eine eingezäunte Koppel mit Tränke, offenem Unterstand und Wälzplatz; jede
Box hat in der Rückwand eine Paddock-Tür auf die Koppel (R42). Pferde auf der Koppel grasen, gehen
ein paar Schritte, sehen sich um und trinken (R45), ohne Halfter und Sattel; eine Decke bleibt auf.
Bis STA-033b gibt es die Koppel nur über die Prüf-Seite (Schritt `pasture-8`) und den Testhaken
`stablePasture`.

## Entscheidungen

- Stall und Koppel sind **eine** Szene (R9): ein Mesh `stable-pasture` mit Vertex-Farben, ein Draw
  Call, Material `lamps` (kein neues Shader-Programm). Die Tür-Flügel sind die letzten Vertices des
  Meshs und werden auf der CPU gedreht (`setPastureDoor`).
- Die Pferde auf der Koppel sind nie `calm` (R45), damit jede Verhaltensweise auf jeder Stufe
  sichtbar bleibt. Es sind Pflege-Pferde (`createHorse({ care: true })`), damit sie dasselbe
  Shader-Programm wie die Pferde in den Boxen nutzen.
- Entscheidung User 2026-12-12: Die Dreiecks-Grenzen `STABLE_LIMITS[level].triangles` von
  „Niedrig" und „Mittel" werden für die Koppel angehoben, statt den Test des Führlaufs (STA-028)
  aufzuteilen. Der Test des Führlaufs bleibt wörtlich wie in `main`; die alten und neuen Zahlen
  stehen im Anhang.
- Spielwerte der Bewegung nur in `TUNING.stable.pasture`.

## Szene (`layout.js`, `pasture-plan.js`, `pasture-mesh.js`)

- `PASTURE.area`: die Grasfläche (rund 29 × 20,5 m, Richtwert 30 × 20 m) hinter der Rückwand der
  Boxen; ihr Zaun grenzt an den Hof. Der Plan wird gegen `LEAD_FREE` (Führweg) geprüft
  (`layout.test.js`): kein Teil der Koppel liegt im Führweg.
- `PASTURE.trough`: Tränke (3,2 m lang, Rand 0,75 m) mit **einem** Trinkplatz am Westende
  (`spots`), `PASTURE.shelter`: offener Unterstand mit Dach (Ostende der Koppel), `PASTURE.roll`:
  Wälzplatz (Kreis, Radius 3 m; benutzt wird er erst ab STA-033c).
- `pastureDoor(box)`: die Paddock-Tür in der Rückwand (Öffnung mit Pfosten und Sturz), der Flügel
  schließt bündig mit der Innenseite der Rückwand (Test „zeigt das Innere einer Box ohne Front":
  Strahl bei z = −3,5). Geschlossen, nicht antippbar (kein Trefferkörper).
- `PASTURE_CAMERA`: der Aussichtspunkt vor der Nordwest-Ecke des Zauns; `pastureShot` in
  `stable-camera.js` sucht per Abstandssuche (`projectToView`) den Abstand, bei dem die vier Ecken
  der Grasfläche am Boden und in Pferdehöhe (`headY`) ganz im Bild liegen (Test
  `stable-camera.test.js`). Gleitfahrten dorthin ohne Korridor-Begrenzung („free").

## Bewegung (`pasture-motion.js`, `pasture-horses.js`)

- `pasture-motion.js` (rein, Zufall und Zeit injiziert) ist ein Herden-Modell auf
  `grazing-logic.js` (`stepGrazer`, `pickSpot`, Ausweichkreise): Zustände grasen, umsehen, gehen,
  drehen, trinken. Körper sind Kapseln; der Abstand der Körper wird je Schritt geprüft, ebenso
  Zaun, Tränke und Unterstand; ein Pferd, das stockt, bricht den Weg ab (`stallS`).
- Trinken: ein Pferd zur Zeit am Trinkplatz. Weg: Anlauf von Osten, Aufstellen, Trinken, dann
  gerade nach Westen weg (`drinkLeaveM`), erst danach wird gedreht; so schwingt der Schweif nie in
  die Tränke.
- `pasture-horses.js` (Adapter): bis zu 8 Pferde (`PASTURE_CAPACITY`), ein Eintrag je Box
  `{ box, appearance, blanket }`; ein neues Pferd kommt auf einen freien Startplatz, eines, das
  nicht mehr aufgeführt ist, geht, ein aufgeführtes behält Platz und nimmt das neue Aussehen. Ohne
  Halfter, ohne Sattel; die Decke bleibt (R42). Pferd und Pony verhalten sich gleich; das Pony
  trinkt nur etwas tiefer. Ist die Gruppe verborgen, läuft nur das Herden-Modell weiter, die Pferde
  werden nicht animiert.

## Stufen und Budget

- `pastureTier({ level, rank })` (`stable-lod.js`): „Hoch": die vier nächsten Pferde `full/high`,
  die übrigen `full/medium`, alle mit voller Bildrate; „Mittel" und „Niedrig": alle `full/low`, ab
  Rang 4 halbe Bildrate (R45: halbe Bildrate nur dort). Nie `calm`.
- Vom Hof aus (Kamera draußen) zeichnet die Szene nur die Pferde der Koppel, die im Blickfeld
  liegen, solange ihre Dreiecke in den Rest von `pastureTriangles` passen: in jedem Bild
  `pastureTriangles` minus das, was ohne die Pferde der Koppel gezeichnet wird (Stall, Hof, Koppel,
  das geführte Pferd mit seinem echten Sattelzeug und seiner Decke, Führer, Strick; `visible-triangles.js`),
  kein fester Wert. Ein schon gezeichnetes Pferd behält seinen Platz zuerst (kein Aufpoppen), dann die
  nächsten im Bild, dann die am Rand; muss das Budget eines streichen, geht es dort, wo es nicht im
  Bild ist (`pasture-horses.js` `cull`). Die Pferde werden mit den Stufen des Bildes beschnitten und
  nach der Kamera des Bildes, vor dem Animieren; ein nicht gezeichnetes Pferd wird nicht animiert,
  seine Bewegung läuft weiter. In der Koppel-Ansicht sind alle acht Pferde da. Damit bleiben alle
  Läufe im Hof (Führlauf, Führlauf mit Sattel, Futterweg mit Portion, Trockenführen) mit den sieben
  anderen Pferden auf der Koppel in `pastureTriangles`, mit und ohne Decken
  (`stable-budget.test.js`).
- `STABLE_LIMITS[level].pastureTriangles` (neu): das ganze Bild mit 8 Pferden auf der Koppel;
  `pastureMeshTriangles`: das Koppel-Mesh allein. Die Draw-Call-Grenzen bleiben.
  `pastureHorses({ level, boxes })` in `stable-budget.js` liefert die Pferde der Koppel für
  `horseLoad`/`estimateStableMB`. Die Pferde der Koppel werfen keinen Schatten-Fleck (offener Punkt).
- Speicher: `estimateStableMB` mit 8 Pferden auf der Koppel bleibt ≤ Reitplatz auf allen Stufen
  (`stable-budget.test.js`).

## Sicht vom Hof und Führweg (R44)

- Die Koppel (Zaun, Tränke, Unterstand, Pferde) wird gezeichnet, solange die Kamera draußen ist
  (`pastureShown`); in Gasse und Nahansicht sind nur die Pferde der Koppel aus, das Mesh bleibt (die
  Rückwand-Fenster und Türen zeigen es). „Im Bild" heißt hier: vom Blickfeld der Kamera erfasst; ob
  der Bau ein Pferd verdeckt, zeigt nur das echte Bild (Smoke `stable-pasture-scene.spec.js`).
- Führweg (`leadYard`, Kameras des Rundgangs): ein Pferd der Koppel liegt in einem Großteil der
  Bilder im Blickfeld (Test `stable-scene.test.js`, Messung im Anhang). Beim Einzug (`moveIn`) ist
  die Kamera nur kurz draußen und zeigt die Koppel nicht; das ist gewollt (der Blick gilt dem
  Pferd). Teile der Koppel, die vom Hof aus nicht im Bild liegen, sind der östliche Dachabschluss
  des Unterstands und der Rest der Südwand (nur für den Aussichtspunkt gebaut, siehe offene Punkte).
- Koppel-Ansicht (`setPastureView`): alle Fronten offen, die Pferde der Boxen aus, die Kamera am
  Aussichtspunkt. Das Umschalten der Ansicht per Button ist STA-033b.

## Prüf-Seite und Testhaken

- Schritt `pasture-8`: nur über `step=pasture-8`, nicht in der Tour (wie `leadyard-*`). Alle acht
  Pferde des Beispiel-Bestands stehen draußen, die Kamera am Aussichtspunkt; die Seite zeigt die
  Bildrate, `data-state.metrics` die Zahlen, der Speicher wird mit den Pferden der Koppel
  geschätzt.
- Testhaken `window.__zhfTest.stablePasture(entries, view)`: stellt Pferde auf die Koppel
  (`entries`), mit `view` springt die Kamera sofort zum Aussichtspunkt. Nur mit `testhooks`.

## Wälzen (Vorversuch)

Frage: Kann das prozedurale Pferd sich hinlegen, auf den Rücken wälzen und zurück, und mit den
Vorderbeinen zuerst aufstehen, und wie aufwendig ist das?

Versuch: Seite `dev/roll-trial.html` (nicht ausgeliefert, kein Teil des Produkt-Pfads; reine
Keyframes in `dev/roll-trial-pose.js`). Das Pflege-Pferd (`createHorse({ care: true })`) wird allein
über seine Knochen (`horse.bones`) gestellt, nach `horse.update`, ohne eine Zeile Produkt-Code zu
ändern; die Höhe wird je Bild so gesetzt, dass der tiefste Vertex des Körpers (ohne Schweif und
Mähne) auf dem Boden liegt. Abfolge: Stand, Knien (Vorderbeine), Brustlage, Seitenlage, Rückenlage,
Seitenlage, Brustlage, Hund-Sitz (Vorderbeine gestreckt, Hinterhand unten), Stand.

Bilder der Versuchs-Seite: [STA-033-waelzen-versuch.png](STA-033-waelzen-versuch.png) (acht
Schlüsselbilder, von links oben nach rechts unten: Stand, Knien, Brustlage, Seitenlage,
Rückenlage, Seitenlage beim Zurückrollen, Hund-Sitz, Aufstehen).

**Ergebnis: machbar mit Einschränkungen. Aufwand: M.**

- Machbar: Mit den vorhandenen Knochen (Wirbelsäule, Schulter, Ellbogen, Vorderfußwurzel, Hüfte,
  Knie, Sprunggelenk, Hals) und dem Drehen des Wurzelknochens um die Längsachse sind alle Lagen
  erkennbar als Pferd: Knien, Brust-, Seiten- und Rückenlage und das Aufstehen mit den Vorderbeinen
  zuerst (Hund-Sitz). Ein Rückgrat-Biegen oder neue Knochen sind nicht nötig. Alle Winkel stehen in
  einer Tabelle von 9 Schlüsselbildern.
- Einschränkungen, die im Produkt zu lösen sind: (1) Schweif und Mähne hängen im Versuch durch den
  Boden und in den Körper, sie brauchen eine eigene Liege-Haltung (Schweif-Knochen drehen,
  Federn der Haare aus). (2) Die gefalteten Beine durchdringen sich an Schulter und Ellbogen leicht;
  bei Seiten- und Rückenlage fehlt eine Kollision der Beine mit dem Körper. (3) Beim Aufstehen und
  Hinlegen schweben die Hufe der Hinterhand, weil nur der tiefste Punkt auf den Boden gesetzt wird;
  ein Boden-Kontakt je Fuß (wie die Füße beim Gehen, `legs.js`) fehlt. (4) Die Decke
  (`horse-blanket`, mit Knochen verformt) und das Lauf-Modell der Haare müssen in jeder Lage
  geprüft werden. (5) Der Wälzplatz braucht Platz für ein liegendes Pferd (Radius 3 m reicht).
- Aufwand M: Posen-Funktionen im Muster von `care-motion.js` (rein, mit Tests, Übergänge zwischen
  den Schlüsselbildern, Boden-Kontakt der Füße, Schweif und Mähne), Wälzen als Verhalten in
  `pasture-motion.js` (Platz am Wälzplatz, Dauer, andere Pferde fressen weiter) und ein Smoke-Schritt
  `pasture-roll`. Das Ergebnis für STA-033c: das Ticket kann aus dem Entwurf (`draft`) und wird mit
  Aufwand M geplant; die Pose-Tabelle des Versuchs ist der Ausgangspunkt.

## Verhalten der Herde (STA-033c)

- `domain/stable/herd.js` (rein, Zufall injiziert) wählt, was ein freies Pferd als Nächstes tut: mit einer
  Bilanz. Das Gewicht einer Verhaltensweise ist ihr Fehlbetrag (Soll minus der bisher gezeigte Anteil, mit
  den Pferd-Sekunden der laufenden Verhaltensweisen vorausgerechnet, plus ein kleiner Sockel
  `deficitFloor`) geteilt durch die Kosten je Wahl (Pferd-Sekunden, mit Vorwert). Sie plant das Wälzen nach
  dem Hinauskommen, die Nachfolge beim Wälzen und das Spiel (selten, kurz, Abstand); in der ersten Minute
  wählt die Herde kein freies Wälzen. `pasture-motion.js` setzt die Wahl in Wege um und zählt die Zeit, die
  man sieht: der Weg zu einem Platz, das Warten und das Weggehen zählen für ihre Verhaltensweise (`shown`,
  `chosen`); alle Spielwerte stehen in `TUNING.stable.herd`.
- Dösen: Das Unterstand-Dach ist Sperrkreis; gedöst wird am Südrand des Unterstands
  (`dozeShelterGapM`) oder dort, wo das Pferd steht. Wälzen: Das Pferd geht (im Tempo des Rufens) zum
  Wälzplatz; der Sand (`PASTURE.roll`) hat `rollSpotsMax` Plätze, geplante Wälzer und Aufträge der Nachfolge
  gehen vor einem freien Wälzen der Herde (Vorrang, `reservedRolls`), Aufträge gelten `rollFollowValidS`.
  Die Wege der Wälzer gehen um die Pferde herum, die dort stehen (Wegsuche A* über ein Raster,
  `routeAroundHorses`; die Gitterpunkte und ihre festen Verbindungen werden einmal beim Erzeugen der Herde
  berechnet, geprüft werden nur nahe Pferde); lange Wege werden an den Wegpunkten abgekürzt, wenn die
  Strecke weiter frei ist (`routeCutM`), ein Platz gilt ab `rollArriveM` als erreicht. Ein Pferd, das neben
  einem anderen nicht drehen kann, tritt ein Stück zurück. Ist der Sand nur belegt, wartet das Pferd und
  versucht es nach `rollRetryS` erneut; auf dem Gras wälzt es sich nur, wenn der Weg zum Sand nicht
  gelingt oder die Zeit (`rollWindowS`) fast abgelaufen ist (`rollGrassLateS`). Ein folgendes Pferd legt sich
  genau an die Stelle des ersten (`lastRoll.origin`): es geht zu ihr (die letzten `rollFollowApproachM` des
  Wegs werden nicht von Pferden freigehalten, das erste Pferd kann noch dort sein), wartet höchstens
  `rollFollowWaitS`, bis die Stelle frei ist, und gibt sonst auf (der Auftrag gilt `rollFollowValidS`). Nach dem Wälzen geht das Pferd vom Sand weg (`sandKeepFreeM`). Pferde, die grasen, wählen keinen Platz auf dem Sand.
  Liegende Pferde brauchen `lyingGapExtraM` mehr Abstand (1,1 m, abgeleitet aus der gemessenen Hülle, siehe Anhang); ein gerufenes liegendes Pferd steht zügig auf
  (`hurryLying`) und geht dann. Die Zeit des Wälzens richtet sich nach `durationS.roll` (zwei Runden ab
  `rollTwoRoundsS`, der Rest ist Ruhe). Fellpflege:
  das führende Pferd geht zu einem Standplatz (`groomStageM`), nähert sich auf einer geraden Bahn
  (`groomWalkMps`), steht entgegengesetzt Kopf an Schulter; nach 10 bis 30 s geht ein Pferd allein
  weg (das andere bleibt stehen): zuerst auf einer freien geraden Bahn (`groomAwayShortM`), sonst nach
  `groomAwayWaitS` Schritt für Schritt (über `groomStepEaseS`) in jeder freien Richtung (`stepApart`), bis der
  Mindestabstand erreicht ist; nach `groomStepFailsMax` Fehlversuchen (rundum Pferde) endet die Fellpflege; um ein Paar bleibt `groomRoomM` frei. Spielen: gerade Bahnen in Trab oder Galopp und ein
  kleiner Bocksprung (`hop`, `y`). Ein Spiel beginnt nur, wenn alle laufenden Pferde auf einer Kopie ihrer
  Bewegung die ersten Sekunden (bis `playMinPeakMps`) ohne Bremsen schaffen (Zaun, Nachbarn, Mitläufer,
  `playMateClearM`); die Spur wird vom kleinsten Drehen aus gewählt.
- Prüf-Seite: Schritt `pasture-roll` nur über `step=pasture-roll` (nicht in der Tour): wie `pasture-8`,
  das Pferd in Box 3 wälzt sich zwei Sekunden nach dem Start (`rollAtS` des Eintrags in
  `setPastureHorses`); `data-state.scene.pasture.horses[].lying` und `.activity` zeigen es.
- Haltungen: `dev/lying.html` (nicht ausgeliefert) zeigt die Liege-Haltungen in mehreren Ansichten;
  die Tabelle der Schlüsselbilder steht in `horse/lying-pose.js` (Ausgangspunkt war
  `dev/roll-trial-pose.js`). Bekannte Grenzen der Haltung: Hufe und Haare, siehe Anhang (gemessen im
  Test `lying-pose.test.js`); kein neues Material, kein neues Shader-Programm.

## Gestaltung (STA-033d)

Reine Optik, keine Regeln: `pasture-motion.js`, `herd.js` und `pastureObstacles()` bleiben unverändert;
alle Maße stehen in `layout.js` (`PASTURE`), die Formen in `pasture-plan.js`, `pasture-details.js` und
`outdoor-plan.js` (reine Pläne mit Tests).

- Boden: ein Gitter aus versetzten Rasenflecken in vier eng beieinander liegenden Grüntönen
  (Vertexfarben, flach über dem Boden, fester Startwert). Die Farbe sitzt an den Ecken des Gitters
  (Mittel der Töne der Zellen, die dort zusammenstoßen), darum gehen die Flecken ineinander über. Dazu
  Erdflecken mit weichem Rand an den Türen, der Tränke, dem Unterstand und dem Tor
  (`pastureWornSpots()`), ein dunkler Schattenfleck unter dem Baum. Kein neues Shader-Programm.
- Zaun: Pfosten mit schräg abgeschnittener Kappe, abwechselnd zwei Holztöne an den Latten; im Nordzaun
  ein gestrichenes (cremefarbenes) Tor mit breiten Brettern und einem langen Riegel mit großem Knauf.
  Der Nordzaun ist dafür in zwei Teilstücke geteilt.
- Ausstattung: Heuraufe und Leckstein in der Westhälfte des Unterstands.
- Rand: Hecken als Prismen mit schrägen Flanken (Krone 55 % des Fußes, unten dunkel, oben hell, die
  Höhe wechselt entlang des Stücks; zehn Dreiecke je Stück wie ein Kasten). Die Hecke im Norden steht
  nah am Aussichtspunkt und ist darum niedrig (0,5 bis 0,7 m), die im Osten 0,85 bis 1,1 m. Ein
  Schattenbaum (Stamm und drei Kronen-Kugeln) am Ostzaun und vier Bäume am Rand; die vorhandenen Hügel
  der Kulisse bleiben. Ein Baum der Wiese (Nr. 7) ist nach (−9; −17,5) gerückt, weil er die
  Koppelecke vom Aussichtspunkt verdeckte.
- Büschel und Blumen (Gänseblümchen, Klee, Löwenzahn) sind ein eigenes Mesh `stable-pasture-details`
  mit demselben Material (ein Draw Call mehr, kein neues Programm). Es ist nur in der Koppelansicht
  sichtbar (`setDetailsShown`), vom Hof aus aus (R44). Büschel stehen zu zweit (Haufen), haben vier
  bis fünf Halme, die 0,35 m zur Seite reichen, sind aber höchstens 0,3 m hoch, damit kein grasendes
  Pferd hindurchragt. Köpfe der Blumen: Radius 0,2 bis 0,22 m, gekippt zum Aussichtspunkt; das
  Gänseblümchen hat fünf Blütenblätter (Stern, auf „Niedrig" und „Mittel" ein Fünfeck), der Löwenzahn
  eine dichte Scheibe (sechs bis acht Ecken), je drei Blumen dicht beieinander. Die Größe im Bild
  prüft `stable-camera.test.js`.
- Zeichenreihenfolge: In der Koppel-Ansicht haben die Koppel-Meshes `renderOrder` −1 (`setDrawnFirst`), sie
  werden vor dem Hof-Mesh und den Pferden gezeichnet; sonst gilt die Reihenfolge der Szene. Die Rasenflecken liegen über der Wiese des Hofs; zuerst gezeichnet verwirft der
  Tiefentest die Wiese darunter, statt sie zweimal zu füllen (siehe Anhang, Bildrate).
- Stufen: „Niedrig" weniger Seiten und Flecken, nur 2 Randbäume, Hecken als ein langes Stück;
  „Mittel" Hecken in Stücken zu 5,5 m, 2 Randbäume; „Hoch" mehr Seiten, vier Randbäume und feinere
  Kronen (`DECOR_RULES`, `DETAIL_RULES`, Stufen-Regeln in `outdoor-plan.js`). `STABLE_LIMITS` bleiben
  unverändert.
- Abstände von Büscheln und Blumen zu Zaun, Wand, Sand, Tränke und Unterstand stehen in
  `PASTURE.clearance`.
- Sichtlinien: Tränke, Unterstand, Wälzplatz, Tor, Heuraufe und Leckstein sind vom Aussichtspunkt
  frei von Bäumen und Hecken (`stable-camera.test.js`, Raster 2 m und vier Ecken).

## Tests

- `layout.test.js` (Koppel, Türen, Führweg), `pasture-plan.test.js`, `props.test.js` (Tönung der
  Rückwand-Teile), `stable-scene.test.js` (Mesh, Türen, Pferde der Koppel, Kamera, Sicht draußen),
  `pasture-motion.test.js` (Anteile, Abstände, Zaun, Tränke, Unterstand über viele Seeds, feste
  Toleranz), `pasture-horses.test.js` (Halfter, Sattel, Decke, Pony), `stable-lod.test.js`,
  `stable-budget.test.js`, `stable-camera.test.js`, `tuning.test.js`,
  `check-stable-docs.test.js`, `render-harness*.test.js`, `test-hooks.test.js`.
- STA-033c: `herd.test.js` (Anteile über 200 Seeds an der Wahl mit Bilanz, Wälzen, Nachfolge, Fellpflege,
  Spiel, einzelnes Pferd), `pasture-motion.shares.test.js` (die Anteile an der Bewegung selbst: 8 Pferde,
  200 Seeds je 1 800 s, Toleranz das Größere aus 5 % und 0,005, Grasen und Gehen 0,05),
  `pasture-motion.turnout-2s.test.js` und `-10s` (8 Pferde im Abstand von 2 und 10 s hinausgeführt, je 200 Seeds:
  Wälzen in der ersten Minute, Nachfolge, Plätze auf dem Sand), `pasture-motion.test.js` (Verhalten über
  12 Seeds mit je 900 s, Abstände, Zaun, Tränke, Unterstand), `pasture-horses.test.js` (Haltungen, Höhe,
  Gangart, in jedem Spiel ein Bocksprung), `horse/lying-pose.test.js` (Zeitlinie, Vorderbeine zuerst, zügiges
  Aufstehen, Boden-Kontakt und stetiger Verlauf an echter Geometrie für Pferd und Pony, beide Seiten, drei
  Stufen), `horse/care-doze.test.js` (Dösen, Fellpflege), `stable-budget.test.js`
  (keine neuen Programme, Grenzen beim Wälzen), `render-harness*.test.js` (Schritt `pasture-roll`), Tests der
  Stall-Tipps und Texte.
- Smoke `stable-pasture-herd.spec.js` (nur für das echte Bild des liegenden Pferdes; Handy `@variant`).
- Smoke `stable-pasture-scene.spec.js` (nur für das echte Bild): Schritt `pasture-8` auf „Niedrig" und
  „Mittel" in den Grenzen, Pferde der Koppel im Bild vom Führweg. Ein Unit-Test kann das echte Bild
  nicht zeigen (Gras, Zaun und Pferde im Canvas, keine Löcher zur Löschfarbe).

## Offene Punkte

- Die Tür-Pfosten lassen an den Türen einen 0,1 m breiten Spalt, durch den man die Koppel sieht
  (Durchsicht), nicht behoben.
- Dem Unterstand fehlt der östliche Dachabschluss, der Südwand ein Rest; beides liegt vom Aussichtspunkt
  und vom Hof aus nicht im Bild.
- Die Pferde auf der Koppel werfen keinen weichen Schatten-Fleck.
- Ein Trinkplatz an der Tränke (Westende); ein zweiter ist nicht nötig, solange nur ein Pferd
  zur Zeit trinkt.

## Anhang: Messwerte

Gemessen in Node mit den echten Modulen, falscher Leinwand und `tests/support/scene-stats.js`,
Aussichtspunkt, alle 8 Pferde auf der Koppel, ohne Verdeckung durch Culling.

| Stufe | Dreiecke / Draw Calls ohne Decken | mit Decken | Gasse ohne Pferde (Dreiecke / Calls) |
| --- | --- | --- | --- |
| Niedrig | 36 083 / 29 | 41 907 / 37 | 10 467 / 21 |
| Mittel | 39 454 / 33 | 45 278 / 41 | 13 838 / 25 |
| Hoch | 118 546 / 34 | 135 602 / 42 | 15 962 / 26 |

- Grenzen: `triangles` „Niedrig" 42 500 → 43 500, „Mittel" 51 500 → 52 300, „Hoch" unverändert
  (Anhebung auf den gemessenen Höchstwert des Führlaufs plus kleinem Abstand; Höchstwert alt:
  42 991 und 51 710). `pastureTriangles` 43 000 / 46 300 / 138 000 (Messung mit Decken plus
  kleinem Abstand). `pastureMeshTriangles` 1 500 / 1 600 / 1 800. Draw-Call-Grenzen 22 / 26 / 30
  unverändert; Draw Calls des Stalls ohne Pferde 21 / 25 / 26 (das Koppel-Mesh ist einer davon).
- Bewegung über 24 Seeds mit je 400 s, 8 Pferde (Mittel): grasen 60,6 %, umsehen 12,6 %, gehen
  20,9 %, drehen 4,9 %, trinken 1,0 %; die Anforderung ist: Grasen im Mittel mindestens 50 %
  (`grazeShareMin`). Kein Überlappen, kein Gehen durch Tränke, Unterstand oder Zaun.
- Sicht vom Führweg (`leadYard`, Pferd in Box 6 geführt, 7 weitere Pferde auf der Koppel, Kamera
  58°, 1 280 × 800): 431 Bilder draußen; in 273 Bildern (63 %) liegt mindestens ein Pferd der Koppel
  im Blickfeld, 1 454 von 3 017 Pferd-Bildern (48 %).
- Schritt `pasture-8` im Browser (Software-Renderer ohne GPU, 1 024 × 768, Smoke
  `stable-pasture-scene.spec.js`), „Niedrig": 30 Draw Calls, 36 811 Dreiecke, Speicher-Schätzung 27,31 MB
  (Reitplatz 28,08 MB), etwa 22 Bilder/s; die Bildrate am Tablet misst STA-034.
- Läufe im Hof mit 7 weiteren Pferden auf der Koppel (Pferd in Box 6 geführt), Höchstwerte der Dreiecke
  ohne / mit Decken, Rest von `pastureTriangles` je Bild (kein fester Wert). Führlauf: Niedrig 37 781 /
  39 675, Mittel 43 298 / 45 056, Hoch 135 294 / 134 674; Führlauf mit Sattel: Niedrig 39 009 / 40 175,
  Mittel 43 460 / 43 170, Hoch 134 204 / 129 320; Futterweg mit Portion: Niedrig 37 781 / 39 675,
  Mittel 43 298 / 45 056, Hoch 135 294 / 133 714; Trockenführen: Niedrig 37 783 / 39 677, Mittel
  43 300 / 45 058, Hoch 135 296 / 134 676; gegen `pastureTriangles` 43 000 / 46 300 / 138 000 (auf
  „Niedrig" und „Mittel" damit auch unter `triangles`). Vorher, mit einem festen Wert für ein Pferd
  ohne Sattel, lag der Führlauf mit Sattel auf „Mittel" bei 46 662 / 47 100 und auf „Hoch" mit Decke
  bei 138 970, das Trockenführen auf „Hoch" mit Decke bei 144 324; ganz ohne Beschnitt lag der
  Führlauf bei Niedrig 37 781 / 43 605, Mittel 46 500 / 52 916, Hoch 135 294 / 153 974. Auf „Hoch" gilt
  für das Bild mit Pferden auf der Koppel `pastureTriangles`, nicht `triangles`. Pferde im Bild
  wechseln im Hof nicht zwischen gezeichnet und nicht gezeichnet: kein Wegfall, höchstens zwei
  Auftritte je Lauf (ein Pferd im Bild, das nicht passte, kommt, wenn ein anderes das Bild verlässt;
  `stable-scene.test.js`).
- Aussichtspunkt bei vollem Bild: Kamera etwa bei (−2,7; 8,8; −33,8), rund 30 m von der Mitte der
  Kulisse, innerhalb ihres Rings (Radius 38 m).
- Versuch Wälzen: 9 Schlüsselbilder, Gesamtdauer 10 s; die Winkel stehen in
  `dev/roll-trial-pose.js`.

### STA-033d: Messwerte der Gestaltung

Wie oben (Aussichtspunkt, 8 Pferde auf der Koppel, Node, falsche Leinwand), vorher gegen nachher.

| Stufe | Dreiecke / Draw Calls ohne Decken (vorher, nachher) | mit Decken (vorher, nachher) | Koppel-Meshes (vorher, nachher) | Hof-Mesh (vorher, nachher) |
| --- | --- | --- | --- | --- |
| Niedrig | 36 083 / 29, 36 728 / 30 | 41 907 / 37, 42 552 / 38 | 937, 1 346 | 1 634, 1 870 |
| Mittel | 39 454 / 33, 40 238 / 34 | 45 278 / 41, 46 062 / 42 | 1 019, 1 527 | 3 684, 3 960 |
| Hoch | 118 546 / 34, 119 941 / 35 | 135 602 / 42, 136 997 / 43 | 1 123, 1 798 | 5 442, 6 162 |

- Höchstwert des Führlaufs gegen `triangles`: Niedrig 43 444 von 43 500, Mittel 52 238 von 52 300,
  Hoch 109 716 von 110 500 (vorher 42 991, 51 710). Der Abstand auf „Niedrig" und „Mittel" ist klein;
  jedes weitere Dekor im Hof muss an anderer Stelle gespart werden. `pastureMeshTriangles` auf „Hoch":
  1 798 von 1 800.
- Sicht vom Führweg (R44): 308 / 271 / 274 von 431 Bildern mit gezeichnetem Pferd der Koppel
  (Niedrig / Mittel / Hoch), identisch zu vorher (`stable-scene.test.js` hält diese Zahlen als Untergrenze).
- Bildrate, Schritt `pasture-8` im Browser (Software-Renderer ohne GPU, 1 024 × 768, Entwicklungsserver,
  je 6 Läufe mit frischer Seite, Mittel ± Streuung; die Werte sagen über das Tablet nichts, STA-034
  entscheidet):

  | Stand | Niedrig | Mittel |
  | --- | --- | --- |
  | vorher (Stand von `bfd7050`), zwei Messungen | 28,7 ± 0,9 und 28,0 ± 1,0 fps | 17,9 ± 0,5 und 16,5 ± 0,9 fps |
  | erste Fassung von STA-033d | 25,6 ± 1,2 fps | 16,3 ± 0,4 fps |
  | mit `renderOrder` −1, zwei Messungen | 29,5 ± 0,5 und 27,2 ± 1,2 fps | 18,1 ± 0,5 und 17,8 ± 0,6 fps |

  Der Rückgang der ersten Fassung (etwa 10 %) war echt und kein Rauschen. Dreiecke (+2 %) und ein Draw
  Call erklären ihn nicht; die Ursache war Überzeichnung: Die Rasenflecken decken die ganze Koppel und
  liegen über der Wiese des Hof-Meshes, das zuerst gezeichnet wurde, so dass jedes Pixel der Koppel
  zweimal gefüllt wurde. Wurden die Koppel-Meshes zuerst gezeichnet (`renderOrder` −1), fiel der Wert
  wieder auf den Stand davor. Einzeln ausgeschaltet (Hecken, Bäume, Gras, Erde, Tor) war keine Gruppe
  allein messbar (Streuung etwa ± 1,5 fps).
- Bildrate im Hof, Schritt `movein-8` (Lauf im Hof, Werte des Laufs, je 10 Läufe, Software-Renderer): vorher
  Niedrig 16,9 ± 1,3 fps (38 623 Dreiecke, 35 Draw Calls), Mittel 8,0 ± 0,3 fps (47 342, 39); mit `renderOrder` −1
  auch im Hof Niedrig 15,8 ± 1,0 und Mittel 7,3 ± 0,4 fps (39 076 und 47 870 Dreiecke); `renderOrder` −1 nur in
  der Koppel-Ansicht (`setDrawnFirst`, Stand dieses Tickets) Niedrig 14,6 ± 1,2 und Mittel 7,4 ± 0,5 fps. Die
  Reihenfolge ändert im Hof nichts Messbares (die Werte liegen innerhalb der Streuung, die Messungen liefen
  nacheinander und der Rechner driftet um etwa 1 fps); der Rückgang von etwa 7 bis 9 % gegen vorher kommt vom
  zusätzlichen Inhalt im Bild (Rasenflecken über der Wiese, Hecken, Bäume; Dreiecke +1,2 %), nicht von der
  Zeichenreihenfolge. Im Hof gilt Regel 44 (Pferde vor Details); `renderOrder` −1 ist darum nur in der
  Koppel-Ansicht gesetzt, dort gemessen: Niedrig 27,3 ± 1,6 fps (vorher 28,0 bis 28,7). STA-034 entscheidet am Tablet.
- Schritt `pasture-8`, „Niedrig": 31 Draw Calls, 37 456 Dreiecke (vorher 30, 36 811).

### STA-033c: Messwerte des Verhaltens

- Bewegung in Node (`createHerd`, 8 Pferde mit gemischten Größen, 200 Seeds mit je 1 800 s, gezählt über
  alle Pferde und alle Schritte zu 0,1 s, `turn` zählt als gehen; `pasture-motion.shares.test.js`): grasen
  59,1 %, gehen 10,9 %, umsehen 9,9 %, dösen 10,0 %, Fellpflege 5,45 %, wälzen 2,08 %, trinken 2,03 %,
  spielen 0,51 %. Soll: grasen 59,4 %, gehen 11 %, umsehen 10 %, dösen 10 %, Fellpflege 5 %, wälzen 2 %,
  trinken 2 %, spielen 0,6 %. Ereignisse (Beginne eines Verhaltens, 200 Seeds, 8 Pferde, je 30 Minuten):
  gehen 35 790, grasen 60 548, umsehen 44 041, trinken 2 972, spielen 3 371 (Pferd-Beginne), dösen und
  Fellpflege jeweils über 1 000 (60 Seeds).
- Der Anteil „spielen" ist von 0,01 auf 0,006 gesenkt: Der Abstand zwischen zwei Spielen (`playGapS` bis
  120 s, für die ganze Herde) begrenzt das Spiel auf etwa 0,55 % der Pferd-Zeit; 1 % ist bei dieser
  Kappe und der Länge eines Spiels nicht erreichbar. Die Kappe selbst ist unverändert.
- Anteile an der Bewegung (`pasture-motion.shares.test.js`, 8 Pferde, 200 Seeds je 1 800 s; gezeigt, Soll):
  grasen 0,596 (0,594), gehen 0,109 (0,11), umsehen 0,099 (0,1), trinken 0,020 (0,02), dösen 0,099 (0,1), wälzen
  0,023 (0,02), Fellpflege 0,049 (0,05), spielen 0,0047 (0,006).
- Hinausführen (8 Pferde im Abstand von 2 s und von 10 s, je 200 Seeds; `pasture-motion.turnout-2s.test.js`
  und `-10s`): ein Pferd wälzt sich in der ersten Minute mit 0,45 (2 s) und 0,46 (10 s) [Soll 0,5 ± 0,05];
  davon auf dem Sand 0,52 (2 s) und 0,65 (10 s) [Soll über 0,5]. Die Nachfolge liegt bei 0,41 (2 s) und
  0,39 (10 s) [Soll 0,4 ± 0,05]. Gezählt wird im Fenster von der ersten Minute des letzten Pferdes bis
  `rollFollowValidS` + `rollFollowDelayS[1]` + 30 s vor dem Ende des Laufs (2 100 s nach dem letzten Pferd): 777
  und 663 Wälzer, davon 316 und 260 Nachfolgen; ein Folgender zählt mit dem Wälzen, dem er folgt. Alle
  Folgenden des ganzen Laufs (463 und 497) liegen genau am Ort des Wälzens, dem sie folgen: Anteil am genauen
  Ort 100 %, Median des Abstands 0 m, Höchstwert 0 m (Test: höchstens 0,05 m). Ein Auftrag gilt höchstens
  120 s. In der ersten Minute eines Pferdes sind 0 von 722 (2 s) und 3 von 737 (10 s) Wälzern Nachfolgen
  (Anteil 0 und 0,004; nicht geprüft: dort wälzt sich ein Pferd nur, wenn es geplant hatte, die Nachfolge
  gilt dort nicht; die Nachfolge-Prüfung gilt daher dem Fenster ab der zweiten Minute des letzten Pferdes).
  Höchstens `rollSpotsMax` (3) Pferde liegen zugleich auf dem Sand (gemessen 3). Dafür gelten:
  `rollFollowValidS` 120 s, `rollFollowWaitS` 15 s, `rollFollowApproachM` 2,5 m, `rollSpotClearM` 1,2 m,
  `sandKeepFreeM` 2,5 m. Lösung für die Nachfolge: der Auftrag geht an das nächste freie Pferd, das die
  Stelle erreichen kann (`followAfterRoll` mit `distanceM` und `reachable`); vorher (nächstes Pferd nach
  Zufall, Plätze bis an Tränke und Unterstand) lag die Nachfolge bei 0,32 (2 s) und 0,30 (10 s). Laufzeit der
  Dateien allein gemessen: `-2s` 130 s, `-10s` 125 s (Gesamtlauf der Unit-Tests mit allen Dateien etwa 765 s; der
  CI-Job hat `timeout-minutes: 30`).
- Hülle liegender Pferde (`lying-pose.test.js`, Pferd und Pony, beide Seiten, alle Bilder des Hinlegens,
  Wälzens, Aufstehens und Schüttelns; Abstand der Knochenhaut-Eckpunkte zur Kapsel der Herde): Pferd bis
  1,31 m (beim Aufstehen, hinten), Pony bis 1,08 m; seitlich beim Wälzen bis 0,64 m (Pferd) und 0,44 m
  (Pony), nach vorn bis 0,33 m. Der Abstand `lyingGapExtraM` ist 1,1 m, denn jedes der zwei Pferde darf
  höchstens `minGapM / 2 + lyingGapExtraM` = 1,35 m über seine Kapsel hinausreichen (Test).
- Fellpflege: längste zusammenhängende Fellpflege-Tätigkeit (Standplatz, Pflege, Weggehen) über 100 Seeds
  mit je 1 800 s etwa 70 s (Grenze im Test: `durationS.groom[1]` + 45 s).
- Spiel: in 100 Seeds mit je 1 800 s zählte `chosen()` 913 Spiele (Beginn je Spiel); kein Spiel ohne Trab oder
  Galopp über 1,5 m/s (vorher etwa ein Viertel gebremst und langsam).
- Zeit eines einzelnen Schritts von `createHerd` (8 Pferde, 6 Seeds, 900 s, mit Hinausführen; jeder Schritt
  dreimal gemessen, die beste Zeit zählt; Node, ohne Last, Datei allein): längster Schritt 0,9 bis 1,3 ms (drei Läufe)
  (vorher etwa 7 ms beim ersten Wälzen); Grenze im Test 2 ms.
- Haltung (`lying-pose.test.js`, Pferd und Pony, beide Seiten, drei Stufen, jedes Bild): Hufe schweben in
  Übergängen höchstens etwa 0,052 m, Haare tauchen höchstens etwa 0,02 m ein.
- Über 80 Seeds mit je 1 800 s bei Schritt 0,1 s, 0,05 s und 1/30 s: kein Verletzen von Zaun, Tränke,
  Unterstand oder Mindestabstand (0,5 m; ausgenommen die zwei Pferde einer Fellpflege).
- Budget (`stable-budget.test.js`, alle drei Stufen, 8 Pferde, 300 s Stall-Zeit mit Wälzen, Dösen,
  Fellpflege und Spiel): Dreiecke und Draw Calls bleiben unter den Grenzen der Koppel, die Menge der
  Programme und Materialien der Pferde bleibt unverändert; `STABLE_LIMITS` ist nicht geändert.
- Schritt `pasture-roll` im Browser (Software-Renderer ohne GPU, 1 024 × 768, Smoke
  `stable-pasture-herd.spec.js`), „Mittel": 34 Draw Calls, 40 182 Dreiecke, Speicher-Schätzung 50,56 MB
  (Reitplatz 65,46 MB), etwa 22 Bilder/s mit einem liegenden Pferd; die Bildrate am Tablet misst STA-034.

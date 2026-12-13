---
id: STA-033c
title: Koppel-Verhalten – dösen, wälzen, sich gegenseitig putzen, spielen und rennen
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-033b]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (Tablet zuerst, PC, Handy); der native Port (Branch `kmp-cmp`)
übernimmt die Regeln später.

Auslöser: Entscheidung des Users vom 2026-12-12 für Zoe: Auf der Koppel grasen die Pferde, wälzen
sich, putzen sich gegenseitig, dösen, spielen und rennen zusammen oder allein. Regel 45 ist neu
(Abschnitt „Recherche Koppel und Kraftfutter" belegt das echte Verhalten).

Ist (nach STA-033b): Koppel, Paddock-Türen, Hinaus und Herein, Koppel-Ansicht; auf der Koppel
grasen, gehen, sehen sich um und trinken die Pferde. Die Wellen 8 und 9 sind beim Schreiben nicht
in `main`; der Koordinator prüft Ist-Stand und Dateinamen nach ihrem Zusammenführen noch einmal.

Technischer Plan: Architektur, Abschnitt „Welle 11: Koppel" (`herd.js`, neue Haltungen in
`horse/`, `pasture-horses.js`); Mini-Spec `STA-033-koppel.md` (aus STA-033a).

Liegen, Wälzen und Aufstehen sind am prozeduralen Pferd machbar: Der Vorversuch in STA-033a
(Mini-Spec `STA-033-koppel.md`, Abschnitt „Wälzen (Vorversuch)") stellt alle Lagen mit den
vorhandenen Knochen dar; seine Pose-Tabelle (`dev/roll-trial-pose.js`) ist der Ausgangspunkt. Im
Produkt zu lösen sind die dort genannten Einschränkungen (Liege-Haltung für Schweif und Mähne,
Durchdringen der gefalteten Beine, Boden-Kontakt der Hufe beim Hinlegen und Aufstehen).

## Ziel
Auf der Koppel zeigen die Pferde echtes Herdenverhalten: Sie dösen im Stehen, wälzen sich auf dem
Wälzplatz, putzen sich gegenseitig am Widerrist und spielen oder rennen kurz zusammen oder allein,
ohne Streit, auf jeder Grafikstufe.

## Scope
- In: `herd.js` (Wahl der Verhaltensweise und der Partner nach Regel 45, Anteile, Nachfolge beim
  Wälzen, Wälzen bald nach dem Hinauskommen, Fellpflege ab zwei Pferden, Spiel selten und kurz);
  Haltungen Dösen (Hinterbein entlastet, Kopf tief, Ohren seitlich, Augen halb zu), Hinlegen,
  Wälzen, Aufstehen, Schütteln, gegenseitige Fellpflege als Paar, Trab und Galopp auf der Koppel,
  kleiner Bocksprung; Abstände und Wege in `pasture-motion.js`; Spielwerte in
  `TUNING.stable.herd` (Anteile `shares`, Dauern, Häufigkeiten); Stall-Tipp zum Wälzen; Prüf-Seite
  Schritt `pasture-roll`; Smoke `stable-pasture-herd.spec.js`.
- Out: Liegen zum Schlafen, Rangordnung, Drohen/Beißen/Treten (Konzept: nicht geplant bzw.
  Nicht-Ziel); neue Geräusche; Messung am Tablet (STA-034).

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle, das Konzept (Regel 45, Recherche) und
die Mini-Spec.

| Verhalten | Sichtbar | Hinweise |
| --- | --- | --- |
| Dösen | Kopf und Hals tief, ein Hinterbein auf der Hufspitze, Ohren seitlich, Augen halb zu; gern im Unterstand | ruhig, keine Hufe im Boden |
| Wälzen | hinlegen (Vorderbeine einknicken), auf die Seite, auf den Rücken und zurück, Vorderbeine zuerst aufstehen, schütteln | meist auf dem Wälzplatz; ein zweites Pferd folgt oft an derselben Stelle |
| Gegenseitige Fellpflege | zwei Pferde dicht nebeneinander, Kopf an Schulter in entgegengesetzter Richtung, knabbern am Mähnenkamm | 10–30 s, kein Durchdringen |
| Spielen und Rennen | kurzer Trab oder Galopp zu zweit oder mehr, kleiner Bocksprung; allein auch | höchstens 10 s, selten |

## Akzeptanzkriterien
- [ ] Jedes Pferd auf der Koppel wechselt von selbst zwischen Grasen, Umhergehen, Umsehen, Trinken,
      Dösen, Wälzen, gegenseitiger Fellpflege und Spielen. Die Anteile der Zeit stehen als
      Spielwerte in `TUNING.stable.herd.shares` (Grasen mindestens 0,5, Tuning-Test); über
      mindestens 200 Zufalls-Seeds und je 30 Minuten simulierte Stall-Zeit mit 8 Pferden weicht
      der gemessene Anteil jeder Verhaltensweise um höchstens das Größere aus 5 % des Spielwerts
      und 0,005 vom Spielwert ab, Grasen und Gehen um höchstens 0,05 (Regel 45). Gemessen wird an
      der sichtbaren Bewegung selbst (`createHerd` mit 8 Pferden), nicht nur an der Wahl in
      `herd.js`: der Weg zu einem Platz und das Warten zählen für ihre Verhaltensweise.
      Beleg: `pasture-motion.shares.test.js` (8 Pferde, 200 Seeds je 30 Minuten, genau die neun Tätigkeiten, jede Verhaltensweise in jedem Seed, Toleranz wie oben); `herd.test.js` ("each behaviour takes its share…", "draws a behaviour behind its share more often…", "every one of the eight behaviours shows up in every seed" an der Wahl mit der Bilanz der Zeit); `tuning.test.js` (Grasen ≥ 0,5, Anteile und neue Spielwerte); `pasture-motion.test.js` ("the behaviours of the herd": genau die neun Tätigkeiten, Grasen ≥ 0,5).
- [ ] Dösen zeigt Kopf und Hals tief, ein entlastetes Hinterbein auf der Hufspitze, Ohren seitlich,
      Augen halb geschlossen; kein Huf im Boden (Regel 45; Nachweis: Posen-Tests, Smoke
      stable-pasture-herd).
      Beleg: `horse/care-doze.test.js` (Kopf und Hals tief, Lid halb zu, Ohren, entlastetes Hinterbein, Pony), `pasture-horses.test.js` (Dösen wird an das Pferd gegeben), `pasture-motion.test.js` (Dösen am Unterstand); das echte Bild des Dösens prüft kein Smoke (Unit-Tests an echter Geometrie genügen).
- [ ] Wälzen: Das Pferd legt sich hin, wälzt sich auf den Rücken und zurück, steht mit den
      Vorderbeinen zuerst auf und schüttelt sich; kein Teil des Körpers geht durch den Boden; ein
      Pferd, das auf die Koppel kommt, wälzt sich in den ersten 60 Sekunden mit der Häufigkeit
      `herd.rollAfterTurnOut` (Spielwert, Richtwert 0,5), und nach einem Wälzen folgt ein zweites
      Pferd an derselben Stelle mit der Häufigkeit `herd.rollFollow` (Richtwert 0,4), beides über
      mindestens 200 Seeds auf ±0,05 genau, auch wenn mehrere Pferde im Abstand von 2 oder 10 s
      hinausgeführt werden (Regel 45; Nachweis: Tests `herd.js` und an der Bewegung, Posen-Tests,
      Smoke stable-pasture-herd, Prüf-Seite `pasture-roll`).
      Beleg: `herd.test.js` (Chance `rollAfterTurnOut` und `rollFollow` über 2000 Seeds, Nachfolge nur mit freiem Pferd, in der ersten Minute kein freies Wälzen), `pasture-motion.turnout-2s.test.js` und `pasture-motion.turnout-10s.test.js` (8 Pferde im Abstand von 2 und 10 s hinausgeführt, je 200 Seeds: Häufigkeit des Wälzens in der ersten Minute und der Nachfolge in der Bewegung, in der ersten Minute liegen die meisten Wälzer auf dem Sand; jedes folgende Pferd liegt auf den Zentimeter an der Stelle des Wälzens, dem es folgt (`lastRoll.origin`, genau dieses Wälzen; ein Auftrag gilt höchstens `rollFollowValidS` = 120 s); die Häufigkeit der Nachfolge 0,4 ± 0,05 ist nur für die Wälzer geprüft, die zwischen der ersten Minute des letzten Pferdes und dem Ende des Laufs liegen (das Wälzen der ersten Minute eines Pferdes folgt dem Plan `rollAfterTurnOut` und wird nicht auf die Nachfolge geprüft; seine Nachfolge-Häufigkeit steht nur im Anhang der Mini-Spec); höchstens `rollSpotsMax` Pferde auf dem Sand; die Dateien `pasture-motion.turnout-2s.test.js` und `-10s` laufen getrennt), `pasture-motion.test.js` (Wälzen in den ersten 60 s über 40 Seeds, die Liegezeit liegt in `durationS.roll`, ein gerufenes liegendes Pferd steht erst auf, ein Wälzer zur Zeit pro Platz), `horse/lying-pose.test.js` (Hülle des liegenden Pferdes ≤ Kapsel + `lyingGapExtraM` + `minGapM`/2, Pferd und Pony, beide Seiten; Zeitlinie Hinlegen, Rücken, Aufstehen, Schütteln; Vorderbeine zuerst; zügiges Aufstehen ohne Sprung; Boden-Kontakt und stetiger Verlauf an echter Geometrie, Pferd und Pony, beide Seiten, drei Stufen), Prüf-Seite `pasture-roll` (`render-harness*.test.js`), Smoke `stable-pasture-herd.spec.js` (liegendes Pferd im echten Bild).
- [ ] Gegenseitige Fellpflege gibt es nur mit mindestens zwei Pferden auf der Koppel; die beiden
      stehen Kopf an Schulter in entgegengesetzter Richtung und knabbern am Mähnenkamm, 10 bis 30
      Sekunden (Spielwerte), ohne sich zu durchdringen (Regel 45; Nachweis: Tests `herd.js`,
      `pasture-motion`, Smoke stable-pasture-herd).
      Beleg: `herd.test.js` ("is only with two horses at least and a free partner", "lasts between the values of the tuning"), `pasture-motion.test.js` (Fellpflege 10 bis 30 s, keine lange Fellpflege-Tätigkeit ohne Pflege, nur das Paar berührt sich, nur mit zwei Pferden; einzelnes Pferd ohne Fellpflege), `horse/care-doze.test.js` (Hals zur Seite des Partners), `pasture-horses.test.js` (Fellpflege-Haltung). Ein Smoke dafür entfällt: ein Unit-Test deckt die Wirkung vollständig ab.
- [ ] Spielen und Rennen: zwei oder mehr Pferde (oder eines allein) traben oder galoppieren kurz
      und machen einen kleinen Bocksprung; jedes Spiel dauert höchstens 10 Sekunden, und zwischen
      zwei Spielen auf der ganzen Koppel liegen mindestens 2 Minuten Stall-Zeit (Spielwerte
      `herd.playMaxS`, `herd.playGapS`; in jedem von mindestens 200 Seeds eingehalten) (Regel 45;
      Nachweis: Tests `herd.js`).
      Beleg: `herd.test.js` ("lasts at most playMaxS and starts at least playGapS after the last one on the whole pasture, in 200 seeds", Partner, Warten), `pasture-motion.test.js` (Spiel höchstens 10 s, Abstand ≥ `playGapS` ab dem Ende des Spiels, Bocksprung), `pasture-horses.test.js` (in jedem Spiel Trab oder Galopp über 1,5 m/s und ein Bocksprung am Pferd; alle anderen Pferde Schritt und Halt).
- [ ] Mit nur einem Pferd auf der Koppel gibt es alles außer gegenseitiger Fellpflege (Grenzfälle;
      Nachweis: Tests `herd.js`).
      Beleg: `herd.test.js` ("does everything but the groom, and has all the shares of the others without it"), `pasture-motion.test.js` (ein einzelnes Pferd und Pony über 12 Seeds mit je 1 500 s: alles außer Fellpflege).
- [ ] Pferde berühren sich nur bei der Fellpflege, gehen nie ineinander, durch Zaun, Tränke oder
      Unterstand, bleiben auf der Koppel, auch beim Rennen und Wälzen; es gibt kein Drohen,
      Beißen, Treten oder Verjagen (Regel 45, Nicht-Ziele; Nachweis: Tests `pasture-motion` über
      viele Seeds, `herd.js` kennt diese Verhaltensweisen nicht).
      Beleg: `pasture-motion.test.js` (12 Seeds mit je 900 s: kein Verletzen von Zaun, Tränke, Unterstand und Abstand außer beim Paar der Fellpflege; Rufen und Entfernen lösen Wälzen und Fellpflege), `herd.test.js` ("knows no threat, bite, kick or chase, and never changes the inputs").
- [ ] Das Verhalten ändert nichts am Spielstand (keine Bedürfnisse, kein Schmutz durch Wälzen);
      Pferd und Pony verhalten sich gleich und passen in ihren Haltungen zu ihrer Größe (Regeln 12,
      45; Nachweis: Tests `herd.js`, Posen-Tests für Pony).
      Beleg: `herd.test.js` ("does not change the state of the game: the module imports nothing but the tuning", "is the same for a horse and a pony"), `horse/lying-pose.test.js` und `horse/care-doze.test.js` (Pony), `pasture-motion.test.js` (Pony und Pferd).
- [ ] Alle Verhaltensweisen sind auf jeder Grafikstufe zu sehen; ein einzelner Schritt der Herde bleibt kurz (`pasture-motion.step-time.timing.test.js`, läuft allein nach den anderen Tests); mit 8 Pferden auf der Koppel
      bleibt das Bild in den Grenzen der Mini-Spec, der Speicher ≤ Reitplatz, und die Prüf-Seite
      zeigt die Bildrate in `pasture-8` und `pasture-roll` (Regeln 9, 45; Nachweis: Tests
      `stable-lod`, `stable-budget`, Smoke stable-harness).
      Beleg: `stable-budget.test.js` ("keeps programs, triangles and draw calls while the horses roll, doze, groom and play" auf drei Stufen, keine neuen Programme), `stable-lod.test.js` (unverändert, nie `calm`), Prüf-Seite `pasture-8` und `pasture-roll` (`render-harness*.test.js`, Bildrate in `data-state.metrics`), Smoke `stable-pasture-herd.spec.js`; Speicher ≤ Reitplatz im Smoke.
- [ ] Ein Stall-Tipp erklärt das Wälzen: „Pferde wälzen sich gern, wenn sie sich wohlfühlen", in
      Deutsch und Englisch (Regel 37; Nachweis: Tests der Stall-Tipps und der Texte).
      Beleg: `help-content.test.js` (Text in Deutsch und Englisch, beide Eingabearten), `stable-help.test.js`, `help-panel.test.js` (Zeile `rolling`).
- [ ] Spielwerte (Anteile, Dauern, Häufigkeiten, Abstände) stehen nur in `TUNING.stable.herd`; `herd.js` ist rein
      und bekommt den Zufall injiziert (CLAUDE.md; Nachweis: Lint, Tuning-Test).
      Beleg: `tuning.test.js` (Schlüssel und Werte von `TUNING.stable.herd`), `herd.test.js` (reines Modul, nur der Tuning-Import, Zufall als Parameter); Lint (`no-restricted-imports`).

## Entscheidungen der Umsetzung 2026-12-13
- Dösen „gern im Unterstand": Das Dach des Unterstands ist ein Sperrkreis, auf dem kein Pferd stehen
  darf; gedöst wird deshalb an der Südseite (`dozeShelterGapM`) oder dort, wo das Pferd steht.
- Anteile: `herd.js` wählt mit einer Bilanz (Soll minus gezeigter Anteil, Kosten je Wahl); die
  Bewegung zählt Weg, Warten und Gehen zum Platz für die Verhaltensweise. Der Spielanteil steht
  auf 0,006 (siehe „Entscheidung Koordinator 2026-12-13“ unten).
- Wälzen nach dem Hinauskommen wird einmal geplant (`planTurnOut`, `rollAfterTurnOutS`) und
  unterbricht Grasen, Umsehen, Gehen und den Weg zur Tränke. Ein folgendes Pferd (das nächste, das die
  Stelle erreichen kann) kommt über Aufträge mit Verzögerung (`rollFollowValidS`, höchstens 120 s) an dieselbe Stelle: Es geht zu ihr und wartet dort höchstens
  `rollFollowWaitS`, bis das Pferd vor ihm weg ist, und legt sich dann genau dorthin (kein Umkreis). Plätze zum
  Wälzen halten `rollSpotClearM` Abstand von Tränke und Unterstand, damit ein Folgender sie erreicht.
  Der Sand hat `rollSpotsMax` (3) Plätze; geplante Wälzer und Aufträge gehen vor einem freien Wälzen der Herde. Ist der Sand nur
  belegt, versucht das Pferd es nach `rollRetryS` erneut; auf dem Gras wälzt es sich nur, wenn der
  Weg zum Sand nicht gelingt oder die Zeit (`rollWindowS`) abläuft. Liegende Pferde brauchen `lyingGapExtraM` mehr
  Abstand (aus der gemessenen Hülle der liegenden Pferde abgeleitet, siehe Mini-Spec); ein gerufenes liegendes Pferd steht zügig auf, bevor es geht.
- Fellpflege: das führende Pferd geht zu einem Standplatz, nähert sich auf gerader Bahn, das Paar steht
  entgegengesetzt; zum Ende geht nur ein Pferd weg; findet es nach `groomAwayWaitS` (wenige Sekunden)
  keine freie gerade Bahn, tritt es in beliebiger freier Richtung zur Seite, bis der Mindestabstand
  erreicht ist. Das Paar steht so nie lange berührend ohne Fellpflege.
- Spiel: gerade Bahnen in Trab oder Galopp, ein Bocksprung (`hop`, `y`). Ein Spiel beginnt nur, wenn
  jedes laufende Pferd auf einer Kopie seiner Bewegung die ersten Sekunden ohne Bremsen schafft
  (Zaun, Nachbarn, Mitläufer); so ist jedes Spiel mit Trab oder Galopp schneller als 1,5 m/s zu sehen.
- Wegsuche um Pferde (`routeAroundHorses`): Gitterpunkte und ihre festen Verbindungen werden einmal
  berechnet, die Suche läuft mit A* und prüft nur nahe Pferde; ein Test begrenzt die Zeit eines
  einzelnen Schritts von `createHerd`.
- Der Test „Pferde liegen höchstens auf dem Sand“ (`pasture-motion.test.js`) folgt `rollSpotsMax`: Als
  `rollSpotsMax` von 2 auf 3 stieg, wurde seine Grenze von „höchstens 2“ auf `rollSpotsMax` geändert
  (und prüft, dass mindestens ein Pferd liegt); die Obergrenze ist damit nicht gelockert, sie gilt
  jetzt für den Spielwert.
- Fellpflege: Kommt ein Paar nicht auseinander (rundum Pferde), tritt das gehende Pferd in mehreren
  Bildern (`groomStepEaseS`) zur Seite; nach `groomStepFailsMax` vergeblichen Versuchen endet die
  Fellpflege.
- Tests mit Zeitmessung heißen `*.timing.test.js` und laufen in einem eigenen Vitest-Projekt allein nach
  den anderen (`npm test`); der CI-Job der Unit-Tests hat `timeout-minutes: 30`.
- `grazing-logic.js` bleibt unverändert (der Reitplatz-Paddock nutzt es); alles Neue liegt in
  `pasture-motion.js` und `horse/`.
- Bestehende Tests wurden angepasst, nicht gelockert: Abstandsprüfung nimmt vom Mindestabstand nur das
  Paar der Fellpflege aus (die Körper gehen auch dort nicht ineinander), die Menge der Verhaltensweisen
  ist genau die der neun Tätigkeiten. Keine Grenze, kein Budget und keine Toleranz wurden geändert
  (`STABLE_LIMITS` unverändert).
- Alle Spielwerte der Bewegung (Wartezeiten, Abstände, Gehtempo der Fellpflege, Wegsuche, Wälzplätze)
  stehen in `TUNING.stable.herd`; die Tuning-Tests prüfen sie.
- Prüf-Seite: `pasture-roll` über `step=`, Eintrag `rollAtS` für `setPastureHorses` (nur für die Seite).
- Smoke nur für das liegende Pferd im echten Bild; Dösen, Fellpflege und Spiel sind durch Unit-Tests an
  echter Geometrie und an der Bewegung vollständig belegt.

## Offene Punkte (Umsetzung)
- Haltung beim Hinlegen: Hufe schweben und der Körper hebt sich kurz vom Boden, Haare tauchen
  leicht ein (Zahlen im Anhang der Mini-Spec); die Optik beurteilt Zoe am Gerät.
- Bildrate am Tablet: STA-034.

## Entscheidung Koordinator 2026-12-12 (Empfehlung übernommen, vom User jederzeit änderbar)
- Kein Streit, keine sichtbare Rangordnung; Spiel kurz und selten (Recherche: viel Spiel bei
  erwachsenen Pferden kann Unruhe anzeigen).
- Wälzen ändert den Schmutz nicht (Regel 14 bleibt).
- Alle Verhaltensweisen auf jeder Stufe; vereinfacht werden nur Körper und Bildrate entfernter
  Pferde.
- Nach dem Konzept-Review (Runde 1): Ein Stall-Tipp erklärt das Wälzen; Anteile und
  Häufigkeiten sind Spielwerte, die Tests über feste Seeds mit Toleranz prüfen.

## Entscheidung Koordinator 2026-12-13 (Empfehlung übernommen, vom User jederzeit änderbar)
- Entscheidung Koordinator 2026-12-13: Review-Runde 3 von 3 abgeschlossen, alle Befunde (1 major, 4 medium, 3 minor) werden behoben, Prüfung der Behebung durch den Koordinator statt einer 4. Runde.
- Entscheidung Koordinator 2026-12-13: `rollFollowValidS` höchstens 120 s, damit das Folgen sichtbar zusammenhängt.
- Spielanteil: `shares.play` steht auf 0,006 statt 0,01. Grund: Das Konzept legt nur „höchstens alle
  2 Minuten, höchstens 10 s“ fest; die Obergrenze für die Spielzeit steht im Anhang der
  Mini-Spec, ein Wert von 0,01 wäre also nie erreichbar. Der User kann den Wert jederzeit ändern (Begründung und Messung im
  Anhang der Mini-Spec).
- Der Vorversuch Wälzen (STA-033a) zeigt: machbar mit den vorhandenen Knochen, Aufwand für das
  Wälzen M. Das Ticket bleibt wegen Dösen, Fellpflege als Paar und Spielen bei Aufwand L und geht
  auf `ready-for-dev`.
- QA Runde 1 (Empfehlung übernommen): Die Anteile gelten für die sichtbare Zeit, nicht nur für die
  Wahl in `herd.js`: Der Weg zu einem Platz und das Warten zählen für die Verhaltensweise, die sie
  vorbereiten. Toleranz je Verhaltensweise: das Größere aus 5 % des Spielwerts und 0,005, bei Grasen
  und Gehen 0,05; Grasen mindestens 0,5; gemessen mit 8 Pferden über mindestens 200 Seeds. Auch das
  Wälzen nach dem Hinausführen und die Nachfolge gelten in der Bewegung, mit mehreren Pferden
  nacheinander.

## Offene Punkte
- Konzept, „Offene Punkte (Koppel und Futterplatz)" 3, 4, 6 und 7 (Liegen, Rangordnung,
  Bedürfnisse, Messung am Tablet als STA-034).

## Links
- Konzept: [Pferdestall](../concept.md), Regeln 9, 12, 14, 37, 45; Abschnitt „Recherche Koppel und
  Kraftfutter".
- Architektur: [Welle 11](../../../specs/pferdestall/architecture.md).
- Grundlage: [STA-033a](STA-033a-web-koppel-szene.md) (Vorversuch Wälzen),
  [STA-033b](STA-033b-web-koppel-orte.md). Folgt: [STA-034](STA-034-web-messung-koppel.md).

## Definition of Ready
- [x] Ziel klar, nutzersichtbares Ergebnis benannt
- [x] Fachlichkeit geplant; UI designt oder "kein UI"
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [x] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand
- [x] Akzeptanzkriterien einzeln prüfbar
- [x] Abhängigkeiten benannt, passend zu depends_on
- [x] Aufwand geschätzt (L: Wälzen allein M laut Vorversuch, dazu Dösen, Fellpflege, Spielen)

## Definition of Done
- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

---
id: STA-014a
title: Zeiger und Box-Treffer – Box antippen, Zeiger-Fläche ohne Scrollen und Zoomen
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-012, STA-013a]
effort: S
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 3 laut Architektur (Release 2).
Für das Kind noch unsichtbar: Die Wirkung zeigt sich mit STA-016a (Box antippen in der Gasse).

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen): STA-014 ist in zwei
Tickets geteilt. Dieses Ticket (STA-014a) liefert, was Release 2 braucht: den Box-Treffer in der
Gasse und die Zeiger-Fläche (Tipp, Abbruch, zweiter Zeiger, Loslassen außerhalb, Maus, Finger und
Stift, kein Scrollen und Zoomen). STA-014b liefert danach die Treffer am Pferd in der Nahansicht
(14 Körperstellen, Streichel-Stelle, Kopf, ganzes Pferd, Tränke, Boden der Box), `spotPoints` und
die Strich-Auswertung (`stroke-gesture.js`: Striche je Körperstelle, Wechsel der Stelle,
gezogenes Futter, Ziehen ab einem angemeldeten Button). Die Strich-Auswertung braucht erst
Release 3 (Putzen, Füttern, Streicheln mit der Hand); sie liegt deshalb seit Review-Runde 2 der
Umplanung (2026-12-06) in STA-014b und verlängert den Weg zu Release 2 nicht. Dieses Ticket
braucht weder die Bewegungen aus STA-011 noch die Treffer-Volumen an den Knochen: Das Pferd gehört
in der Gasse zum Treffer seiner Box, und dafür genügt ein grobes Volumen aus dem Layout. Das reine
Modul `pick-math.js` und `pointer-surface.js` dürfen parallel zu STA-013a beginnen. `layout.js`
liest dieses Ticket nur und ändert es nie; es darf deshalb parallel zu STA-011 laufen, das nach
STA-013a die Werte in `layout.js` anpasst. Seine Tests bleiben dabei grün; wird dieses Ticket nach
STA-011 gemergt, prüft es gegen das Layout zum Zeitpunkt seines Merges.

Ist: Das Spiel wertet Zeiger nur für Buttons und den Joystick aus. Es kann nicht feststellen,
welche Box unter dem Finger liegt, und kennt kein Wischen. STA-012 liefert das Layout der Boxen,
STA-013a stellt die Pferde in die Boxen und liefert die Kamera der Gasse (`aisleShot`).

Soll: Die Pflege lebt davon, dass das Kind Dinge im Stall trifft. Dieses Ticket liefert die zwei
Bausteine, die schon Release 2 braucht:
- Box-Treffer: Welche Box liegt in der Gasse an einem Bildschirmpunkt (die Box, die Stelle ihres
  Schilds oder das Pferd darin)?
- Zeiger-Fläche: War es ein Tipp, und wo wurde losgelassen? Ziehen und Wischen über die Bühne
  scrollt und zoomt die Seite nicht.

Festlegungen aus Konzept und Architektur, die dieses Ticket umsetzt:
- In der Gasse gehört das Pferd zum Treffer seiner Box (Regel 4). Die Box-Schilder aus STA-016a
  fangen keine Zeiger ab; ein Tipp auf ein Schild trifft die Box dahinter.
- Ein Tipp ist ein Loslassen, bei dem der gedrückte Zeiger insgesamt weniger als den Mindest-Weg
  eines Strichs zurückgelegt hat. Die Zeiger-Fläche meldet außerdem Drücken, Bewegen und Loslassen
  mit Punkt und zurückgelegtem Weg; darauf setzt die Strich-Auswertung aus STA-014b auf.
- Treffer werden rechnerisch gegen einfache Volumen geprüft. Das ist ohne Browser testbar.

Prüfweg: Dieses Ticket hat keine eigene Smoke-Datei.
- Box-Treffer werden als Unit-Test nachgewiesen (Strahl aus `aisleShot` gegen die Volumen, für
  Pferd und Pony).
- Die Zeiger-Kriterien werden als Unit-Test der Zeiger-Fläche mit Ereignisfolgen nachgewiesen:
  Maus, Finger, Stift, Abbruch, zweiter Zeiger, Loslassen außerhalb.
- „Kein Scrollen, kein Zoomen, kein Markieren" wird hier als Eigenschaft der Zeiger-Fläche
  nachgewiesen. Ende zu Ende im Browser weist es STA-016a nach (Ziehen über die Bühne in Gasse und
  Nahansicht), mit der Hand beim Streicheln STA-016b, ab dem Button STA-018 bis STA-020.

## Ziel
Jeder Tipp in der Stallgasse landet verlässlich in der Box, die das Kind meint, egal ob mit Maus,
Finger oder Stift, und Ziehen und Wischen über den Stall bewegt nie die Seite.

## Scope
- In: Regel 4 (Box antippen bzw. anklicken: die Box, die Stelle ihres Schilds oder das Pferd
  darin), Regel 23 (nur: Tipp; ein neuer Tipp wirkt sofort; Abbruch, zweiter Zeiger, Loslassen
  außerhalb; am PC genügt die Maus), Regel 36 (nur: Zeiger-Fläche ohne Scrollen, Zoomen und
  Markieren).
- In, Module laut Architektur: `src/adapters/view3d/stable/pick-math.js` (rein),
  `pick(ray, filter)` an der Stall-Szene (`stable-scene.js`, nach STA-013a) mit dem Treffer `box`,
  `src/adapters/input/pointer-surface.js` (danach ergänzt STA-014b nur die angemeldeten Buttons).
- In: Das Volumen einer Box umfasst die Box und ein grobes Volumen des Pferdes oder Ponys an
  seinem Platz aus `layout.js` (Kopf und Hals über der Holzwand, Körper hinter dem Gitter). Teile an
  der Front aus STA-025b (Brett, Halfter, Haken, Riegel) dürfen in diesem Volumen liegen; ein Tipp
  dort trifft die Box.
- In: `pick` mit einem Filter, den erst STA-014b kennt (`spot`, `pet`, `horse`, `mouth`, `trough`,
  `bedding`), liefert bis dahin keinen Treffer.
- In: `pointer-surface.js` wertet Zeiger auf der Bühne aus (Pointer Events mit Capture,
  `touch-action: none`). Sie meldet Drücken, Bewegen und Loslassen mit Punkt und zurückgelegtem Weg
  und den Tipp. Abbruch (`pointercancel`), zweiter Finger und Loslassen außerhalb der Bühne sind
  geregelt.
- In: Die Zeiger-Fläche erlaubt kein Scrollen, kein Zoomen und kein Markieren von Text, und ein
  Ziehen unterdrückt das Standard-Verhalten des Browsers. Das wird hier als Eigenschaft der
  Zeiger-Fläche geprüft (Unit-Test).
- In: Die Grenze zwischen Tipp und Ziehen ist der Mindest-Weg eines Strichs, ein Spielwert
  (`TUNING.stable.strokeMinTravel` aus STA-001, Anteil der kürzeren Bildschirmseite).
- In: Kreuzprüfungen aus STA-025b (Architektur „Vorgezogene Umsetzung"): Ein Tipp auf Teile an der
  Front trifft die Box; ein Tipp auf ein Dekor-Teil bewirkt in der Gasse nichts Eigenes.
- Out: Treffer am Pferd in der Nahansicht (`spot`, `pet`, `horse`, `mouth`, `trough`, `bedding`),
  `hit-volumes.js`, `spotPoints(box)` und die übrigen Kreuzprüfungen aus STA-025b (STA-014b).
- Out (STA-014b, Review-Runde 2 der Umplanung): Strich-Auswertung `stroke-gesture.js` (Striche je
  Körperstelle, hin und her, Wechsel der Stelle, Ziel beim Loslassen eines Ziehens, gezogenes
  Futter, Loslassen ohne Strich als Antippen des Ziels) und Ziehen ab einem angemeldeten Button
  samt dessen Schutz vor Scrollen und Zoomen.
- Out: Was ein Treffer bewirkt: Box öffnen (STA-016a), Streicheln mit der Hand (STA-016b), Füttern
  und Tränken (STA-018), Putzen (STA-019), Ausmisten und Einstreuen (STA-020).
- Out: Zeiger an die Bühne des Stall-Bildschirms anbinden (STA-016a). Buttons für Futter und
  Werkzeuge (STA-018 bis STA-020). Wie viele Striche eine Körperstelle fertig machen (STA-002).
- Out: Kamera, Stellung des Pferdes in der Box (STA-013a). Lage von Krippe, Tränke, Vorderwand und
  Tür (STA-012). Tastatur im Stall (STA-016a).

## Design (SSoT)
Kein UI. Das Ticket liefert Box-Treffer und Zeiger-Auswertung ohne eigene Anzeige; sichtbar wird
die Wirkung mit STA-016a.

## Akzeptanzkriterien
Treffer in der Gasse:
- [x] In der Gasse trifft ein Tipp bzw. Klick auf eine Box genau diese Box. Das gilt für belegte und
  freie Boxen und auch für eine Nachbarbox, die nur teilweise im Bild ist (Regel 4; Nachweis:
  Unit-Test stable-scene.test.js mit pick und Strahlen aus aisleShot). (Nachweis:
  stable-scene.test.js V1, pick-math.test.js boxVolume/pickBox; Gate full grün 2026-12-06)
- [x] In der Gasse trifft ein Tipp auf das Pferd oder Pony in einer Box (Kopf und Hals über der
  Holzwand, Körper hinter dem Gitter) die Box dieses Pferdes (Regel 4; Nachweis: Unit-Test
  stable-scene.test.js mit pick und Strahlen aus aisleShot, Pferd und Pony). (Nachweis:
  stable-scene.test.js V2, pick-math.test.js „holds the hull of horse and pony"; Gate full grün)
- [x] In der Gasse trifft ein Tipp auf die Stelle, an der das Schild einer Box sitzt, diese Box
  (Regel 4; Nachweis: Unit-Test stable-scene.test.js mit pick und Strahlen aus aisleShot).
  (Nachweis: stable-scene.test.js V3; Gate full grün)
- [x] Ein Tipp auf den Boden oder das Dach der Stallgasse oder auf den Waschplatz trifft keine Box
  (Regel 4; Nachweis: Unit-Test stable-scene.test.js mit pick und Strahlen aus aisleShot).
  (Nachweis: stable-scene.test.js V4, pick-math.test.js pickBox null-Fälle; Gate full grün)
- [x] Aus STA-025b übernommen (Koordinator-Entscheid 2026-12-06): Ein Tipp auf Brett,
  Halfter, Haken oder Türriegel an der Front einer Box (Ausstattung aus STA-025b) trifft in der
  Gasse diese Box (Regeln 4, 36; Nachweis: Unit-Test stable-scene.test.js mit pick und Strahlen aus
  aisleShot gegen decor-plan.js). (Nachweis: stable-scene.test.js V5 und „the volume holds the
  front"; Gate full grün)
- [x] Aus STA-025b übernommen (Koordinator-Entscheid 2026-12-06): Die Box-Treffer sind mit
  allen Dekor-Teilen der Stall-Szene unverändert: Ein Tipp auf ein Dekor-Teil bewirkt in der Gasse
  nichts Eigenes, er trifft, was die Box-Treffer ohnehin liefern (die Box oder nichts) (Regeln 4,
  36; Nachweis: Unit-Test stable-scene.test.js mit pick und Strahlen aus aisleShot gegen
  decor-plan.js). (Nachweis: stable-scene.test.js V6, alle drei Stufen und anderer Bestand; Gate
  full grün)

Tipp und Zeiger-Fläche:
- [x] Loslassen, nachdem der gedrückte Zeiger insgesamt weniger als den Mindest-Weg eines Strichs
  (Spielwert) zurückgelegt hat, gilt als Tipp auf den Punkt des Loslassens. Hat er mindestens diesen
  Weg zurückgelegt, ist es kein Tipp (Regel 23; Nachweis: Unit-Test pointer-surface.test.js mit
  Ereignisfolgen). (Nachweis: pointer-surface.test.js V7; Gate full grün)
- [x] Jeder Tipp wird sofort gemeldet, auch wenn das Spiel gerade noch eine Bewegung ausführt; es
  wird nichts zurückgehalten oder aufgestaut (Regel 23; Nachweis: Unit-Test pointer-surface.test.js
  mit Ereignisfolgen). (Nachweis: pointer-surface.test.js V8; Gate full grün)
- [x] Bricht das Gerät einen Zeiger ab (z. B. durch eine Systemgeste), ergibt das keinen Tipp und
  kein Loslassen; die Zeiger-Fläche meldet den Abbruch (Regel 23; Nachweis: Unit-Test
  pointer-surface.test.js mit Ereignisfolgen). (Nachweis: pointer-surface.test.js V9; Gate full grün)
- [x] Solange ein Zeiger gedrückt ist, werden weitere gleichzeitige Zeiger (z. B. ein zweiter
  Finger) nicht ausgewertet (Regel 23; Nachweis: Unit-Test pointer-surface.test.js mit
  Ereignisfolgen). (Nachweis: pointer-surface.test.js V10; Gate full grün)
- [x] Wird der Zeiger außerhalb des Bildes losgelassen (z. B. über einem Button oder außerhalb des
  Fensters), ergibt das keinen Tipp im Bild (Regel 23; Nachweis: Unit-Test pointer-surface.test.js
  mit Ereignisfolgen). (Nachweis: pointer-surface.test.js V11; Gate full grün)
- [x] Maus, Finger und Stift führen bei gleicher Bewegung zum selben Ergebnis. Am PC genügt die
  Maus: Klick ist Antippen, Bewegen mit gedrückter Taste ist Ziehen; Bewegen ohne gedrückte Taste
  zählt nicht (Regel 23; Nachweis: Unit-Test pointer-surface.test.js mit Ereignisfolgen).
  (Nachweis: pointer-surface.test.js V12; Gate full grün)
- [x] Die Zeiger-Fläche des Stalls lässt bei Ziehen und Wischen kein Scrollen und kein Zoomen der
  Seite und kein Markieren von Text zu, und ein Ziehen unterdrückt das Standard-Verhalten des
  Browsers. Geprüft wird das hier per Unit-Test als Eigenschaft der Zeiger-Fläche (Regeln 23, 36;
  Nachweis: Unit-Test pointer-surface.test.js). (Nachweis: pointer-surface.test.js V13; Gate full
  grün; Ende zu Ende im Browser folgt mit STA-016a)

Nachweise im Einzelnen (Unit-Tests; `stable-scene.test.js` im Block „box hits in the aisle
(STA-014a)“, dazu `pick-math.test.js` für Strahl und Volumen; `pointer-surface.test.js`):
- Box, auch frei und halb im Bild: V1. Pferd und Pony: V2. Schild: V3. Boden, Dach, Waschplatz: V4.
- Brett, Halfter, Haken, Riegel: V5. Dekor ohne eigene Wirkung auf allen drei Stufen: V6.
- Tipp gegen Mindest-Weg: V7. Sofort gemeldet: V8. Abbruch: V9. Zweiter Zeiger: V10.
  Loslassen außerhalb: V11. Maus, Finger, Stift: V12. Kein Scrollen, Zoomen, Markieren: V13.

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 23, 36; Abschnitt „Plattform-Ausprägungen"
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Fachlogik" (Spielwerte), „3D" (Stall-Szene: Layout, Treffer), „Oberfläche" (Zeiger,
  Box-Schilder), „Entscheidungen" (rechnerische Treffer), „Tests", „Vorgezogene Umsetzung"
- Vorgänger: STA-012 (Stall-Szene), STA-013a (Stall-Pferde und Kamera)
- Gleiche Welle (Release 2): STA-013a, STA-016a, STA-017, STA-021, STA-022a
- Parallel erlaubt: STA-011 (Welle 4; ändert `layout.js`, das dieses Ticket nur liest)
- Nachfolger: STA-014b (Körperstellen-Treffer und Strich-Auswertung), STA-016a (Stall-Bildschirm),
  STA-018 bis STA-020
- Herkunft: Teil a von STA-014 (Umplanung 2026-12-06)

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: alle 13 Kriterien oben mit Test
  V1–V13 in stable-scene.test.js, pick-math.test.js, pointer-surface.test.js; Gate full grün)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: Gate full 2026-12-06 grün – lint,
  format, test, build, smoke; 1 Review-Runde durch frische Opus-Reviewer (Code, Standards), danach
  0 blocker/major)
- [x] Konzept/Doku nachgezogen (Nachweis: Mini-Spec
  docs/specs/pferdestall/STA-014a-zeiger-box-treffer.md, Architektur „Festlegungen zu Box-Treffer
  und Zeiger-Fläche", `rayAt` und `Ray` im Vertrag der Stall-Szene; Konzept ohne Änderungsbedarf)
- [ ] PR/MR gemerged

## Offene Punkte
Stand 2026-12-06, Umsetzung STA-014a (Medium und kleiner, blockieren nicht):
- ~~Die Laufschiene der Tür überragt das Box-Volumen um 0,13 m (Weg der Tür); ein Tipp auf diesen
  Streifen am oberen Rand trifft die Nachbarbox, hinter Box 8 nichts. Ein Test hält die Obergrenze fest.~~ entschieden 2026-12-09 (Product Owner): hingenommen, als bewusste Grenze in der Mini-Spec `docs/specs/pferdestall/STA-014a-zeiger-box-treffer.md` festgehalten (Test hält die Obergrenze fest).
- ~~Die offene Tür (nur in Abläufen ab STA-013b) ragt 6 cm in das Volumen der Nachbarbox.~~ entschieden 2026-12-09 (Product Owner): hingenommen, in der Mini-Spec festgehalten; in den Abläufen mit offener Tür tun Box-Tipps ohnehin nichts.
- `-webkit-touch-callout` wird gesetzt, ist aber nur in Safari wirksam und in jsdom nicht lesbar; das
  Verhalten im Browser prüft STA-016a Ende zu Ende. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Abnahme-Prüfung 2026-12-06 (nit): In `stable-scene.js` steht der Kommentar „Seconds of the
  transitions" seit dem Einfügen von `STAGE_TWO_FILTERS` über dieser Konstante statt über
  `TRANSITION_S`.~~ erledigt vor 2026-12-09 (Nachweis: der Kommentar „Seconds of the transitions“ steht in `stable-scene.js` direkt über `TRANSITION_S`)

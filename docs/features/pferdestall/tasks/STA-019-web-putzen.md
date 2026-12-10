---
id: STA-019
title: Putzen – sechs Werkzeuge, Schmutz fällt ab
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016b, STA-010, STA-011, STA-014b, STA-025b]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Nach dem Reiten ist das Pferd
schmutzig. Das Kind putzt es mit den sechs Werkzeugen aus dem echten Putzkasten, in der Reihenfolge,
die es aus dem Reitstall kennt.

Welle 5 laut Architektur (Release 3), parallel zu STA-018, STA-020. Für das Kind sichtbar.

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen): STA-013, STA-014, STA-016
und STA-022 sind je in zwei Tickets geteilt; der Stall-Bildschirm kommt mit Release 2 vor der
Pflege. Verweise in diesem Ticket auf die alten Nummern meinen: STA-013 → STA-013a (Pferde in den
Boxen, Bestand, Kamera für Gasse und Nahansicht, Satteln, Anker, `debugState`, Prüf-Seite) bzw.
STA-013b (Trockenführen, Abspritzen, Einzug als Ablauf, Folge-Kamera, nasses Fell, `onJet`); STA-014
→ STA-014a (Box-Treffer, Zeiger-Fläche mit Tipp) bzw. STA-014b (Treffer am Pferd, `spotPoints`,
Strich-Auswertung mit Ziehen ab Button); STA-016
→ STA-016a (Stall-Bildschirm, Streicheln per Button, Pflege-Weg mit Streicheln, feste Dateien,
Testhaken) bzw. STA-016b (Hand am Zeiger, Streicheln mit der Hand, Rahmen der Auswahlen, übriger
Pflege-Weg mit zufriedener Reaktion, Aufschieben, Wasser und Registrier-Stelle, Zuordnung der
übrigen Reaktionen, Symbol am Zeiger für Futter und Werkzeuge, `stableTestSelection`, Feld `spots`);
STA-022 → STA-022a (Einzug ohne Animation, Sicherheitsabfrage) bzw. STA-022b (Ankündigung, Einzug
als Ablauf, Zeichen am Menüeintrag). Neu für dieses Ticket: Die Auswahl-Datei meldet mit ihrem
Inhalt `available: true` (additives Feld der festen Schnittstelle aus STA-016a); erst dann ist ihr
Button in der Nahansicht nicht mehr ausgegraut. Dieses Ticket hängt von STA-016b und STA-014b ab,
weil es die Treffer am Pferd, den Rahmen der Auswahlen, den vollständigen Pflege-Weg, das Symbol am
Zeiger für die Werkzeuge mit mehreren Strichen und das Feld `spots` im Testhaken braucht.

Ist (nach STA-016): Der Button „Putzen" der Nahansicht ist ausgegraut (leerer Inhalt, `available:
false`). Die Datei dafür (`selections/groom.js`) hat STA-016 mit fester Schnittstelle und leerem
Inhalt angelegt und registriert. Die Bausteine sind vorhanden, aber nicht verbunden:
- Putz-Fortschritt je Werkzeug und Körperstelle (STA-002), Speichern (STA-007), Geräusche (STA-006).
- Schmutz je Körperstelle, Decke und Glanz des Fells (STA-010); Huf geben und Reaktionen als
  Bewegung (STA-011).
- Der Bestand steuert die Szene: Das Pferd zeigt seinen Schmutz schon beim Öffnen des Stalls
  (STA-013).
- Treffer der Körperstellen, Erkennung eines Strichs, Ziehen ab Button oder im Bild (STA-014).
- Gemeinsamer Pflege-Weg (`care-runner.js`, STA-016): Er ruft die Pflege auf, zeigt die Reaktion
  (Bewegung, Staub, Geräusch, Text), führt die Szene aus dem Bestand nach, zeigt bei „versorgt" die
  zufriedene Reaktion und meldet neue Pferde an eine Registrier-Stelle. Streicheln nutzt ihn schon.
- Symbol am Zeiger, das beim Antippen die Bewegung selbst ausführt, und Zuordnung jeder Reaktion zu
  Bewegung, Geräusch und Text (STA-016).

Soll: Die Auswahl „Putzen" zeigt die sechs Werkzeuge. Das Kind wischt über das Pferd oder tippt die
Stellen an; der Schmutz fällt Stelle für Stelle ab, bis das Pferd sauber ist.

Datei-Ownership laut Architektur: Dieses Ticket füllt nur `selections/groom.js`, ergänzt nur seinen
Abschnitt in `i18n/stable.js` und `styles/stable.css` (Abschnitt von STA-016 angelegt) und legt eine
eigene Smoke-Datei an. `stable-screen.js` und `platform/test-hooks.js` gehören STA-016 und bleiben
unverändert. So teilen die parallelen Tickets STA-018, STA-019 und STA-020 (Welle 5) keine Datei.
Einzige Ausnahme ist `tests/smoke/stable-release2.spec.js` (STA-016a, Stand von Release 2): Dieses
Ticket entfernt dort genau den Block „Putzen ausgegraut", weil es diesen Zustand aufhebt; die übrigen
Blöcke bleiben. Da jedes der drei Tickets nur seinen eigenen Block entfernt, dürfen sie parallel
laufen (Review-Runde 2 der Umplanung, 2026-12-06). (Hinweis 2026-12-09: Die Datei ist mit STA-023 gelöscht; die Blöcke sind entfernt.)

## Ziel
Das Kind putzt sein Pferd wie im echten Stall und sieht und hört bei jedem Strich, wie es sauberer
wird.

## Scope
- In:
  - Regel 19: sechs Werkzeuge, Reihenfolge als Vorschlag, Körperstellen je Werkzeug, Striche je
    Stelle, „fertig" je Werkzeug, Dauer eines vollständigen Putzens.
  - Regel 20 (Teil): In der Auswahl ist ein Werkzeug statt der Hand gewählt; die Hand ist beim
    Öffnen und nach dem Schließen gewählt.
  - Regel 22 (Teil): Striegel und Kardätsche nehmen die Decke ab.
  - Regel 23: Antippen einer Körperstelle macht sie für das gewählte Werkzeug ganz fertig; Ziehen ab
    dem Button des Werkzeugs oder, wenn es schon gewählt ist, direkt im Bild; ein neuer Tipp wirkt
    sofort.
  - Regeln 16, 17 für Sauberkeit: freundliche Reaktion beim sauberen Pferd, zufriedene Reaktion
    beim letzten Bedürfnis.
  - Regel 24: Der Versorgt-Zähler steigt, wenn das Putzen das letzte offene Bedürfnis erfüllt.
  - Regel 34 (Teil): Bürsten und abfallender Schmutz sind zu hören.
  - Regel 32 (Teil) und Grenzfall „Pflege abgebrochen": Der Teilfortschritt bleibt.
  - Module laut Architektur: Dieses Ticket füllt
    `src/adapters/ui/screens/stable/selections/groom.js` (Buttons der Auswahl mit Vorschlag,
    „gewählt" und „fertig" aus `toolsDone` und `suggestedTool` des Lesemodells; Striche und Tipps
    auf die Körperstellen; Huf heben und absetzen; Aufruf des Pflege-Wegs). Was die Datei dafür
    bekommt, legt die feste Schnittstelle der Auswahl-Dateien fest (Architektur „Oberfläche",
    angelegt von STA-016): Platz für ihre Buttons, Lesemodell des Pferdes, Stall-Szene (Treffer,
    Abläufe und `horse(box)` für die Haltung des Pferdes, etwa den gehobenen Huf), Navigation,
    Pflege-Weg, Zeiger-Fläche, Symbol am Zeiger und die Meldungen des Bildschirms. Die Buttons legt
    die Datei in ihrem Platz an, jeden mit Kennung; nur so erscheinen sie im Testhaken (`buttons`).
    `selections.js` (Rahmen der Auswahlen), `stable-screen.js`, `care-runner.js`, `reactions.js`,
    `drag-ghost.js` und `stable-icons.js` gehören STA-016 und bleiben unverändert; STA-016 hat die
    Datei schon registriert. Die Symbole der sechs Werkzeuge enthält `stable-icons.js` schon
    (STA-016); dieses Ticket braucht dafür keine eigenen Symbole. Fehlt an einer festen
    Schnittstelle doch etwas, gilt die Zusatz-Regel der Architektur („Feste Schnittstellen"): nur
    additiv erweitern, im Bericht nennen, in der Architektur nachtragen; ein weiteres Symbol liegt
    dann in der eigenen Datei dieses Tickets.
  - Jede Putz-Aktion läuft über den gemeinsamen Pflege-Weg `care-runner.js` (STA-016) mit den
    Aktionen `groomStroke` (ein Strich) und `groomSpot` (Antippen); dieses Ticket baut keinen
    eigenen Weg. Der Pflege-Weg ruft `careFor` aus `src/application/stable-service.js`, zeigt die
    Reaktion über `reactions.js` (Bewegung, Staub `burst('dust')` an der getroffenen Stelle, Klang
    `brush` und `dirtFall`, Sprechblase), führt die Szene aus dem Bestand nach (`setRoster`: Schmutz
    je Körperstelle aus `spotDirt` und Decke; STA-013, Optik STA-010), zeigt bei `cared` die
    zufriedene Reaktion (`emote('content')`, löst den Glanz mit aus) und meldet `newHorses` an die
    Registrier-Stelle. Dieses Ticket übergibt dem Pflege-Weg die Aktion, die Box und den Punkt des
    Treffers und prüft das Ergebnis Ende zu Ende.
  - Die Zuordnung in `reactions.js` ist für dieses Ticket fest (STA-016, Scope und
    Akzeptanzkriterien): `dirtFalls`, `spotDone` und `toolDone` mit den Klängen `brush` und
    `dirtFall` (beide zusammen; das Feld `sfx` nennt dafür mehrere Klänge) und Staub
    (`burst('dust')`) am Trefferpunkt; `alreadyClean` ohne Staub und ohne Klang `dirtFall`. Dieses
    Ticket ändert `reactions.js` nicht.
  - Zeiger: Treffer `spot` über `stable.pick`; Striche aus `input/stroke-gesture.js`. Die
    Werkzeug-Buttons meldet die Datei bei der Zeiger-Fläche als Startpunkt eines Ziehens an
    (`input/pointer-surface.js`, STA-014); das gewählte Werkzeug folgt dem Zeiger über
    `drag-ghost.js` (STA-016). Beim Antippen führt das Symbol die Striche an der Stelle selbst aus
    (`TUNING.stable.autoStrokeS` je Strich); ein neuer Tipp lässt die Bewegung zur neuen Stelle
    springen, ohne Warteschlange. Beides kann `drag-ghost.js` schon für alle sechs Werkzeuge und
    für eine vorgegebene Zahl Striche (STA-016); dieses Ticket ruft die Datei nur auf und gibt
    ihr die Zahl der Striche vor.
  - Huf heben und absetzen (Architektur, Festlegungen zur Schnittstelle der Stall-Szene): Trifft
    der Hufkratzer einen Huf (Strich oder Antippen), hebt das Pferd diesen Huf. Die Datei setzt
    ihn über `stable.horse(box).setCare({ hoof })` (Zugang `horse(box)` aus der festen
    Schnittstelle, Bewegung aus STA-011). Den Huf hebt allein diese Auswahl-Datei, und nur sie
    setzt ihn wieder ab: beim Wechsel der Stelle (anderer Huf; das Pferd hebt dann diesen) oder des
    Werkzeugs, beim Schließen der Auswahl und beim Verlassen der Nahansicht. Zwischen den Strichen
    bleibt der Huf gehoben: Die Haltung übernimmt nur übergebene Angaben (STA-011), und das
    Nachführen des Bestands nach jedem Strich setzt nur Kopfziel und Fressen, nie den Huf
    (STA-013). Nachweis: Unit-Test der Regel, welcher Huf nach welcher Eingabe gehoben ist, mit
    nachgestellter Szene; im Browser über den gehobenen Huf, den der Testhaken je Pferd nennt
    (`horses`; das Stall-Pferd merkt sich den zuletzt gesetzten Wert, STA-013); Bildschirmfotos
    kommen nur zusätzlich dazu.
  - Nachweis der Dauer (Regel 19), Teil 1: Unit-Test der Rechnung mit den Spielwerten
    `TUNING.stable.strokesPerSpot` und `TUNING.stable.autoStrokeS`. Dazu kommen Annahmen über das
    Kind. Sie sind Annahmen dieses Tickets, keine Messwerte und keine Spielwerte, und stehen als
    benannte Konstanten im Test: 2 Sekunden je Strich beim Ziehen, 2 Sekunden je Werkzeug-Wechsel,
    1 Sekunde je Tipp; beim Antippen sieht das Kind zu, bis das Spiel die Striche an der Stelle
    ausgeführt hat.
  - Nachweis der Dauer, Teil 2: ein Durchlauf nur mit Antippen mit Zeitmessung in der Smoke-Datei.
    Er tippt die nächste Stelle erst an, wenn das Spiel die Striche an der vorigen Stelle fertig
    ausgeführt hat: Nach jedem Tipp wartet er, bis `settled` im Testhaken wieder wahr ist, nicht
    eine feste Zeit. Ohne dieses Warten wäre der Durchlauf sofort fertig, weil jeder Tipp sofort
    wirkt (Regel 23), und würde nichts messen. Die Grenze von 60 Sekunden bleibt. Ein gehaltener
    Huf hält `settled` nicht auf falsch: Laut Architektur (Testhaken) zählen Ruhe-Bewegungen, ein
    gehaltener Huf und trocknendes Fell nicht als Bewegung.
  - Texte und Styles: Beschriftungen der sechs Werkzeuge (`stable.item.*`, DE und EN) im eigenen
    Abschnitt von `i18n/stable.js`; Styles der Auswahl (Vorschlag, gewählt, fertig) im eigenen
    Abschnitt von `styles/stable.css`.
  - Eigene Smoke-Datei `tests/smoke/stable-groom.spec.js` (Putzen mit Antippen, mit Ziehen ab
    Button und mit Ziehen im Bild; Durchlauf mit Zeitmessung; Decke; 568 × 320 Pixel). Das Ziehen ab
    Button wird hier Ende zu Ende im Browser nachgewiesen (Zeiger-Auswertung aus STA-014), auch
    dass es die Seite nicht scrollt und nicht zoomt.
  - Die Smoke-Datei liest den Stand über `__zhfTest.stable()` (STA-016): gewähltes Werkzeug
    (`held`), offene Bedürfnisse, sichtbare Decke und gehobener Huf je Pferd (`horses` mit
    `blanketVisible` und dem gehobenen Huf), Lage der Körperstellen (`spots`), Buttons mit
    Kennung, Rechteck und „ausgegraut" (`buttons`). Sie wartet auf `settled` statt auf feste
    Zeiten.
- Out:
  - Gemeinsamer Pflege-Weg (Pflege aufrufen, Reaktion zeigen, Szene aus dem Bestand nachführen,
    zufriedene Reaktion bei „versorgt" auslösen, neue Pferde an die Registrier-Stelle melden),
    Rahmen der Auswahlen, Anlegen und Registrieren von `selections/groom.js`, Anlegen der Abschnitte
    in `i18n/stable.js` und `styles/stable.css`, `tests/smoke/stable.spec.js`: STA-016.
  - Regeln des Putz-Fortschritts (Stelle fertig, Werkzeug fertig, Vorschlag, „versorgt"): STA-002.
    Speichern: STA-007. Die Spielwerte selbst (Striche je Stelle, Dauer eines vom Spiel
    ausgeführten Strichs): STA-001.
  - Wann Sauberkeit offen wird und ein Teilfortschritt verfällt (Regel 14): STA-002, STA-008.
  - Aussehen des Schmutzes je Körperstelle und der Decke am Pferd (Regeln 15, 22): STA-010.
    Glänzendes Fell (Regel 17): Darstellung STA-010, ausgelöst mit der zufriedenen Reaktion aus
    STA-011. Schmutz und Decke aus dem Bestand setzen, auch beim Öffnen des Stalls (Regel 15):
    STA-013. Huf geben (heben, halten, ruhig absetzen; nie mehr als ein Huf zugleich) und
    Reaktionen als Bewegung; dass die Haltung nur übergebene Angaben übernimmt: STA-011. Dass das
    Nachführen des Bestands einen gehobenen Huf nicht absetzt: STA-013. Staub als Effekt der Szene:
    STA-012, STA-013. Die Klänge selbst (Regel 34): STA-006.
  - Treffer der Körperstellen (auch abgewandte Beine und Hufe, auch am gehobenen Huf); was als
    Strich zählt (hin und her zählt je Mindest-Weg einen weiteren Strich); Ziehen ab Button oder im
    Bild; abgebrochener Zeiger, zweiter Finger, Loslassen außerhalb des Bildes (Regeln 19, 23):
    STA-014. Dass die Zeiger-Fläche und die angemeldeten Buttons kein Scrollen, kein Zoomen und
    kein Markieren zulassen, prüft STA-014 als Eigenschaft der Zeiger-Fläche (Unit-Test). Im
    Browser weist STA-016 es für das Ziehen im Bild mit der Hand nach; dieses Ticket weist es für
    das Ziehen ab dem Button nach.
  - Testhaken `__zhfTest.stable()` mit seinen Feldern, auch `settled` und die Buttons dieser
    Auswahl: STA-016.
  - Sieben Buttons, Bedürfnis-Symbole, Streicheln mit Hand und Button, Symbol am Zeiger, Zuordnung
    Reaktion zu Bewegung, Geräusch und Text (Regeln 6, 15, 20): STA-016. Vorderwand der Box in der
    Nahansicht ausblenden, Stellung des Pferdes in der Box (Regeln 6, 19): STA-013.
  - Kein ?-Button bei offener Auswahl (Regeln 6, 37): STA-023.
  - Decke auflegen und abnehmen, Decke ab beim Abspritzen (Regel 22): STA-020. Decke ab zu Beginn
    jeder Reiteinheit (Regel 22): STA-008.
  - Einblendung „neues Pferd", wenn der Versorgt-Zähler eine Einzugs-Bedingung erfüllt (Regeln 24,
    26): STA-022 (hängt die Ankündigung an die Registrier-Stelle aus STA-016).
  - Füttern und Tränken: STA-018.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle und der Abschnitt „Oberfläche" der
Architektur. Symbole sind Inline-Grafiken mit kurzer Beschriftung. Ein Button kann drei Dinge
zeigen, die sich klar unterscheiden müssen: Vorschlag, gewählt, fertig.

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| Auswahl „Putzen" offen, nichts gewählt | sechs Buttons in dieser Reihenfolge: Striegel, Wurzelbürste, Kardätsche, Schwamm, Mähnenkamm, Hufkratzer; dazu „Zurück". Sie ersetzen die sieben Buttons, die Pfeile und den ?-Button (kommt mit STA-023). Die Hand ist gewählt. | Werkzeug-Buttons mindestens 64 × 64 Pixel mit sichtbarem Abstand. „Zurück" hell mit Rahmen, mindestens 44 × 44 Pixel. |
| Vorschlag | das nächste nicht fertige Werkzeug der Reihenfolge ist hervorgehoben | Hervorhebung nicht nur über Farbe (zum Beispiel Rahmen oder Pfeil); sie sieht anders aus als „gewählt" |
| Werkzeug gewählt | der Button ist als gewählt markiert; das Werkzeug folgt dem Zeiger | Markierung nicht nur über Farbe |
| Strich an einer Stelle des Werkzeugs | Schmutz fällt ab (Staub), die Stelle zeigt weniger Schmutz | |
| Antippen einer Stelle des Werkzeugs | die Stelle ist sofort fertig; das Spiel führt die Striche an dieser Stelle selbst aus | |
| Neuer Tipp, während das Spiel noch Striche ausführt | der neue Tipp wirkt sofort; die Bewegung des Spiels wechselt zur neuen Stelle | nichts wird aufgestaut |
| Hufkratzer an einem Huf | das Pferd hebt diesen Huf und hält ihn auch zwischen den Strichen gehoben | Bewegung aus STA-011 |
| Anderer Huf, anderes Werkzeug, Auswahl geschlossen oder Nahansicht verlassen | das Pferd setzt den gehobenen Huf wieder ab; bei einem anderen Huf hebt es danach diesen | es ist nie mehr als ein Huf zugleich gehoben |
| Werkzeug fertig | Zeichen „fertig" am Button | Zeichen mit eigener Form (zum Beispiel Haken), nicht nur Farbe |
| Pferd sauber | alle sechs Buttons zeigen „fertig", keiner ist hervorgehoben; Putzen zeigt eine kurze freundliche Reaktion | Texte neutral-freundlich (Regel 15) |
| Letztes offenes Bedürfnis erfüllt | zufriedene Reaktion: Ohren entspannt, Schnauben, für einige Sekunden glänzendes Fell, Wiehern | |
| Decke aufgelegt, Striegel oder Kardätsche benutzt | die Decke wird abgenommen | |
| 568 × 320 Pixel im Querformat | alle Buttons ohne Scrollen sichtbar; alle Körperstellen frei | Passen die Buttons nicht in eine Leiste, stehen sie in zwei Reihen bzw. Spalten |

## Akzeptanzkriterien

> Umstellung der Browser-Tests (Entscheid des Users 2026-12-08, CLAUDE.md „Browser-Tests sind die
> Ausnahme"): `tests/smoke/stable-groom.spec.js` behält nur, was ein Unit-Test nicht belegen kann
> (Maße und Lage in px, Reihenfolge auf dem Bildschirm und Esc-Taste; Spiel-Striche enden beim
> echten Fingerdruck; Ziehen ab Button mit Maus und Finger ohne Scrollen und Zoomen; Symbol folgt dem
> angehobenen Huf; Durchlauf nur mit Antippen mit Zeitmessung und Klang über den echten
> Audio-Dienst; Durchlauf nur mit der Maus; Stand nach Neuladen; Marken von Box 3 nach Box 1; die 14
> Stellen in Sicht; Telefon 568 × 320). Wo ein Akzeptanzkriterium unten „Nachweis: Smoke
> stable-groom.spec.js" nennt und dieser Test entfallen ist, belegen es jetzt diese Unit-Tests:
> Buttons, Marken, nichts gewählt, Vorschlag, Texte: `selections/groom.test.js` („open: six buttons
> …", „open chooses nothing", „toolStates", „the label stays the same …") und `stable-hud.test.js`
> („relabel of the HUD …", ausgegraut); Zuordnung Werkzeug-Stelle, „fertig" nach der letzten Stelle:
> `hit-volumes.test.js`, `care.test.js` (`groomSpot`, `toolDone`), `grooming.test.js`
> (`suggestedTool`); freie Reihenfolge und Reaktionen: `care.test.js` („reaches the same end state in
> any order …"), `reactions.test.js`, `care-runner.test.js`; Antippen erledigt die Stelle sofort, das
> Symbol streicht, neues Antippen springt: `groom.test.js` („strokes and taps", auch „a second tap
> while the symbol still strokes …"), `drag-ghost.test.js`, `stroke-gesture.test.js`,
> `pointer-surface.test.js`; Spiel-Striche enden bei Werkzeugwechsel und „Zurück": `groom.test.js`,
> `stable-flow.test.js`; Striche, Schmutz, Klang mit der Maus: `stroke-gesture.test.js`,
> `care.test.js`, `reactions.test.js`, `audio.test.js` („stable sounds") und `audio-wiring.test.js`
> („the saved settings reach the audio service"); Huf: `groom.test.js` („the hoof", „one wipe on a
> hoof"), `hit-volumes.test.js`; Decke: `care.test.js` („blanket while grooming"),
> `stable-service.test.js`, `stable-horses.test.js`; sauberes Pferd und letztes Bedürfnis:
> `groom.test.js` („a clean horse …"), `care.test.js`, `stable-service.test.js` (Zähler +1 genau
> einmal), `reactions.test.js`; je Pferd eigener Stand: `stable-service.test.js` („grooming one horse
> leaves the grooming of another horse unchanged").

Jedes Kriterium nennt seinen Nachweis (Review-Runde 2 der Umplanung, 2026-12-06). Smoke-Tests
lesen den Zustand über den Testhaken; Bildschirmfotos kommen nur zusätzlich dazu. Gemessene Zahlen
stehen im PR.

### Auswahl und Werkzeuge
- [x] Erst mit dem Inhalt dieses Tickets ist der Button „Putzen" in der Nahansicht nicht mehr
  ausgegraut und öffnet die Auswahl; in Release 2 war er ausgegraut (Regel 6; Nachweis: Unit-Test
  `stable-hud.test.js` („a greyed-out button stays focusable …", „close: a selection that reports "not
  available" is greyed out …") und `groom.test.js` („open: six buttons …")).
- [x] Die Auswahl „Putzen" zeigt 6 Werkzeuge in dieser Reihenfolge: Striegel, Wurzelbürste,
  Kardätsche, Schwamm, Mähnenkamm, Hufkratzer (Regel 19; Nachweis: Unit-Test `groom.test.js`, „lists the six tools in order …" und „open: six
  buttons in the order of the tools …"; Maße und Lage: Smoke „buttons: sizes, gaps and places at 1024 x 768; Escape closes the selection").
- [x] Das Öffnen der Auswahl wählt noch nichts: Die Hand ist gewählt, bis das Kind ein Werkzeug
  antippt (Regel 20; Nachweis: Unit-Test `groom.test.js`, „open chooses nothing").
- [x] Das nächste Werkzeug der Reihenfolge, das noch nicht fertig ist, ist als Vorschlag
  hervorgehoben. Die Hervorhebung wählt das Werkzeug nicht (Regeln 19, 20; Nachweis: Unit-Test
  `groom.test.js`, „a chosen tool does not take the suggestion …" und „a tool with all but one spot done …";
  die Regel selbst belegen die Unit-Tests der Fachlogik aus STA-002).
- [x] Ein Tipp auf ein Werkzeug wählt es. Das gewählte Werkzeug ist erkennbar markiert und bleibt
  gewählt, bis das Kind ein anderes wählt oder die Auswahl schließt (Regel 20; Nachweis: Unit-Test
  `groom.test.js`, „a tap on a button sends pick, ends a stroke of the game and marks the tool").
- [x] Das Kind kann jedes Werkzeug jederzeit wählen und benutzen, auch gegen die vorgeschlagene
  Reihenfolge. Das wird nicht bestraft: Kein Fortschritt geht verloren, und es gibt keine tadelnde
  Meldung (Regel 19; Nachweis: Unit-Test `care.test.js`, „reaches the same end state in any order with the same
  reaction counts"; die Regel selbst belegen die Unit-Tests der Fachlogik aus STA-002).
- [x] „Zurück" (am PC auch Esc) schließt die Auswahl und führt in die Nahansicht; danach ist wieder
  die Hand gewählt (Regeln 7, 20; Nachweis: Unit-Test `groom.test.js`, „close ends the registrations, a stroke of the game
  and the gestures", und `stable-flow.test.js`; die Esc-Taste: Smoke „buttons: sizes, gaps and places at
  1024 x 768; Escape closes the selection").

### Putzen
- [x] Jedes Werkzeug wirkt nur an seinen Körperstellen: Striegel und Kardätsche an Hals und
  Schulter, Rücken und Bauch, Kruppe; Wurzelbürste an den vier Beinen; Schwamm am Kopf; Mähnenkamm
  an Mähne und Schweif; Hufkratzer an den vier Hufen. An anderen Stellen des Pferdes bewirkt es
  nichts (Regel 19; Nachweis: Unit-Test `care.test.js`, „ignores pairs outside TOOL_SPOTS …", und
  `hit-volumes.test.js`; die Zuordnung selbst belegen die Unit-Tests der Fachlogik aus STA-002).
- [x] Wischt das Kind mit dem gewählten Werkzeug über eine seiner Stellen, die noch nicht fertig
  ist, fällt dort Schmutz sichtbar ab, und die Stelle zeigt danach weniger Schmutz (Regel 19;
  Nachweis: Unit-Test `care.test.js`, „reports dirtFalls, dirtFalls, spotDone for three strokes", und
  `groom.test.js`, „a stroke on a spot is one care action at the point of the hit").
- [x] Dabei sind das Bürsten und der abfallende Schmutz zu hören; beide Geräusche folgen Lautstärke
  und Stumm der Effekte (Regeln 19, 34; Nachweis: Unit-Test `reactions.test.js` aus STA-016b für die
  Zuordnung, `audio.test.js` und `sfx.test.js` („stable sounds") für die Klänge und `audio-wiring.test.js`
  („the saved settings reach the audio service") für Lautstärke und Stumm; der Klang über den echten
  Audio-Dienst: Smoke „the whole job by tapping takes at most 60 seconds …").
- [x] Eine Körperstelle ist für ein Werkzeug fertig, wenn es dort die feste Zahl Striche ausgeführt
  hat (Richtwert 3 Striche je Stelle); weitere Striche dort lassen keinen Schmutz mehr abfallen.
  Beispiel: Der Schwamm hat nur den Kopf als Stelle und zeigt nach dieser Zahl Striche am Kopf
  „fertig" (Regel 19; Nachweis: Unit-Test `care.test.js`, „reports toolDone for the last stroke of a tool", und
  `groom.test.js`, „lists the six tools …"; die Regel selbst belegen die Unit-Tests der Fachlogik aus
  STA-002).
- [x] Ein Ziehen darf auf dem Button eines Werkzeugs beginnen; das wählt dieses Werkzeug zugleich.
  Ist ein Werkzeug schon gewählt, darf das Ziehen auch direkt im Bild beginnen (Regel 23; Nachweis:
  Unit-Test `groom.test.js`, „a tap on a button sends pick …" und „strokes and taps", sowie
  `drag-ghost.test.js`; Ziehen im echten Browser: Smoke „a drag from a button chooses the tool and strokes …").
- [x] Ein Ziehen, das auf dem Button eines Werkzeugs beginnt und ins Bild führt, scrollt die Seite
  nicht und zoomt sie nicht; geprüft im Browser mit dem Finger (Regeln 19, 23; Nachweis: Smoke
  „a drag from a button chooses the tool and strokes; with a finger nothing scrolls or zooms" mit
  Touch-Eingabe, Scroll- und Zoom-Stand der Seite unverändert; ein Unit-Test kann den Finger im echten
  Browser nicht ersetzen).
- [x] Ohne Ziehen: Tippt das Kind mit gewähltem Werkzeug eine seiner Stellen an, ist die Stelle für
  dieses Werkzeug sofort ganz fertig, und das Spiel führt dort alle Striche selbst aus (Regel 23;
  Nachweis: Unit-Test `groom.test.js`, „a tap lets the symbol stroke the open strokes and does the spot at
  once" und „a tap on a clean horse strokes once").
- [x] Ein neuer Tipp wirkt sofort, auch während das Spiel noch Striche ausführt: Tippt das Kind
  gleich die nächste Stelle an, ist auch sie sofort fertig, und die Bewegung des Spiels wechselt zu
  ihr. Kein Tipp geht verloren, und nichts wird aufgestaut (Regel 23; Nachweis: Unit-Test
  `groom.test.js`, „a second tap while the symbol still strokes does the second spot at once and restarts the
  symbol there").
- [x] Wählt das Kind ein anderes Werkzeug, beginnt es zu ziehen oder tippt es „Zurück", während das
  Spiel noch Striche ausführt, wirkt auch das sofort; die angetippte Stelle bleibt fertig (Regel 23;
  Nachweis: Unit-Test `groom.test.js`, „a change of the held tool ends a stroke of the game, also without a
  button press" und „close ends the registrations, a stroke of the game and the gestures"; Fingerdruck
  im echten Browser: Smoke „a drag in the picture ends the strokes of the game at once; the spot stays
  done").
- [x] Am PC geht das Putzen allein mit der Maus, durch Ziehen oder durch Anklicken (Regel 23;
  Nachweis: Smoke „on a PC: the whole job with the mouse only (clicks and strokes) ends with a clean
  horse" mit Maus-Eingabe; die Striche selbst: Unit-Test `stroke-gesture.test.js`).
- [x] Hat ein Werkzeug alle seine Stellen fertig bearbeitet, zeigt sein Button „fertig"; vorher
  nicht (Regel 19; Nachweis: Unit-Test `groom.test.js`, „toolStates" („a half-done horse: the finished tool is
  done …", „a tool with all but one spot done is not done …"); die Regel selbst belegen die Unit-Tests der
  Fachlogik aus STA-002).
- [x] Sauberkeit ist erfüllt, sobald alle 6 Werkzeuge alle ihre Stellen fertig bearbeitet haben: Das
  Symbol für Sauberkeit verschwindet aus der Nahansicht, und am Pferd sind keine Schmutzflecken mehr
  zu sehen. Solange ein Werkzeug nicht fertig ist, bleibt Sauberkeit offen (Regeln 15, 19; Nachweis:
  Unit-Test `groom.test.js`, „a clean horse: all tools done, no suggestion"; das Ende nach einem ganzen
  Durchlauf: Smoke „the whole job by tapping …"; die Regel selbst belegen die Unit-Tests der Fachlogik
  aus STA-002).
- [x] Alle Körperstellen aus Regel 19 sind in der Nahansicht erreichbar, ohne das Pferd zu drehen,
  bei Pferd und Pony (Regel 19; Nachweis: Smoke „every one of the 14 spots is in view and under no button, in box 1 and in
  box 3" über spots im Testhaken, bei Pferd und Pony; im echten Bild nur so prüfbar).

### Hufe auskratzen
- [x] Trifft der Hufkratzer einen Huf, durch einen Strich oder durch Antippen, hebt das Pferd genau
  diesen Huf (Regel 19; Nachweis: Unit-Test der Huf-Regel mit nachgestellter Szene
  (`groom.test.js`, „the hoof": „a tap on a hoof raises it", „a wipe on a hoof raises it when it ends …").
- [x] Der Huf bleibt zwischen den Strichen gehoben: Das Pferd setzt ihn nicht nach jedem Strich ab,
  auch wenn nach dem Strich Schmutz abfällt und der Stall den neuen Stand zeigt (Regel 19; Nachweis:
  Unit-Test der Huf-Regel mit nachgestellter Szene (`groom.test.js`, „keeps the hoof over strokes, a drop
  and reconciled …"; „sets the value only when it changes").
- [x] Das Pferd setzt den gehobenen Huf wieder ab, sobald das Kind einen anderen Huf auskratzt (dann
  hebt es diesen), ein anderes Werkzeug wählt, die Auswahl schließt oder die Nahansicht verlässt
  (Regel 19; Nachweis: Unit-Test der Huf-Regel mit nachgestellter Szene (`groom.test.js`: „another hoof replaces the
  raised one", „another tool puts the hoof down", „close puts the hoof down …"; Symbol am Huf: Smoke
  „the hoof pick: the symbol of the game follows the lifted hoof").

### Dauer
Annahmen der Rechnung: 2 Sekunden je Strich beim Ziehen, 2 Sekunden je Werkzeug-Wechsel, 1 Sekunde
je Tipp. Das sind Annahmen dieses Tickets über das Kind, keine Messwerte und keine Spielwerte. Aus
den Spielwerten kommen die Striche je Stelle und die Dauer eines Strichs, den das Spiel ausführt.
- [x] Ein vollständiges Putzen eines Pferdes mit offener Sauberkeit (alle 6 Werkzeuge, alle Stellen)
  dauert nur mit Ziehen höchstens etwa 2 Minuten. Nachweis durch Rechnung: Die Zahl der nötigen
  Striche aus den Spielwerten (17 Paare aus Werkzeug und Stelle mal Striche je Stelle; mit dem
  Richtwert 51 Striche), mit den Annahmen 2 Sekunden je Strich und 2 Sekunden je Werkzeug-Wechsel
  bei 6 Wechseln, ergibt höchstens 120 Sekunden (Regel 19; Nachweis: Unit-Test der Dauer-Rechnung
  mit den Spielwerten).
- [x] Dasselbe Putzen dauert nur mit Antippen höchstens etwa 1 Minute. Nachweis durch Rechnung:
  23 Tipps (6 Werkzeuge, 17 Stellen) mit der Annahme 1 Sekunde je Tipp, plus die Dauer aller
  Striche, die das Spiel selbst ausführt (aus den Spielwerten), ergeben höchstens 60 Sekunden
  (Regeln 19, 23; Nachweis: Unit-Test der Dauer-Rechnung mit den Spielwerten).
- [x] Ein automatischer Durchlauf putzt ein Pferd mit offener Sauberkeit nur mit Antippen
  vollständig. Er tippt jede Stelle erst an, wenn das Spiel die Striche an der vorigen Stelle fertig
  ausgeführt hat (wie ein Kind, das zusieht), und ist so in höchstens 60 Sekunden fertig; danach ist
  Sauberkeit erfüllt (Regeln 19, 23; Nachweis: Smoke „the whole job by tapping takes at most 60 seconds, the horse is clean at the end"
  mit Zeitmessung).

### Sauberes Pferd, letztes Bedürfnis, Decke
- [x] Ist Sauberkeit nicht offen (zum Beispiel bei einem neuen, noch nie gerittenen Pferd), sind
  alle Werkzeuge wählbar und benutzbar. Das Pferd reagiert dann freundlich (zeigt, dass es schon
  sauber ist), und kein Bedürfnis ändert sich (Regel 16; Nachweis: Unit-Test `groom.test.js`, „a tap on a clean horse strokes once", und
  `care.test.js`, „is alreadyClean on a done spot and when grooming is not open").
- [x] Erfüllt das Putzen das letzte offene Bedürfnis des Pferdes, reagiert es sichtbar zufrieden
  (Ohren entspannt, Schnauben, für einige Sekunden glänzendes Fell, Wiehern), und der
  Versorgt-Zähler steigt um genau 1 (Regeln 17, 24; Nachweis: Unit-Test `stable-service.test.js`, „the last open need counts as "cared" and
  raises the counter by one (A32)" und „reports cared exactly once …"; Zähler im Durchlauf: Smoke „the
  whole job by tapping …"; die Regel selbst belegen die Unit-Tests der Fachlogik aus STA-002).
- [x] Trägt das Pferd eine Decke und benutzt das Kind Striegel oder Kardätsche am Pferd (Strich oder
  Antippen), wird die Decke automatisch abgenommen. Das gilt auch, wenn Sauberkeit nicht offen ist
  (Regeln 16, 22; Nachweis: Unit-Test `care.test.js`, „blanket while grooming" („curry and body take the
  blanket off, in all three situations"), und `stable-service.test.js`, „blanketRemoved is true when the
  action took the blanket off").
- [x] Wurzelbürste, Schwamm, Mähnenkamm und Hufkratzer nehmen die Decke nicht ab; sie wirken an
  ihren Stellen auch bei aufgelegter Decke (Regeln 19, 22; Nachweis: Unit-Test `care.test.js`, „blanket while grooming" („dandy, sponge, comb and
  hoofPick leave the blanket on, in all three situations")).

### Stand behalten
- [x] Jeder Fortschritt ist sofort gespeichert. Schließt das Kind mitten im Putzen die Auswahl,
  verlässt es die Nahansicht oder den Stall oder lädt es die Seite neu, bleibt der erreichte Stand:
  Fertige Werkzeuge zeigen weiter „fertig", fertige Körperstellen bleiben fertig, und der Schmutz
  sieht aus wie vorher (Regel 32; Nachweis: Smoke „the state is kept: closing, the aisle and a reload show the same marks, strokes and
  dirt" mit Neuladen der Seite; Teilstand speichern: Unit-Test `stable-service.test.js`, „a partial
  grooming progress is saved (A13)").
- [x] Der Stand gilt je Pferd: Putzen an einem Pferd ändert kein anderes Pferd (Regel 32; Nachweis:
  Unit-Test `stable-service.test.js`, „grooming one horse leaves the grooming of another horse unchanged";
  die Marken je Pferd im Bild: Smoke „each horse has its own state: box 3 shows its own marks after box 1
  was groomed").

### Texte und Größen
- [x] Alle Texte der Auswahl und der Reaktionen sind neutral-freundlich, nie traurig, vorwurfsvoll
  oder drängend; es gibt sie auf Deutsch und Englisch (Regel 15, SRT-Regel 6; Nachweis: Unit-Test
  der i18n-Vollständigkeit und `groom.test.js`, „has a name of each tool in German and English, different and
  without "!"").
- [x] Die sechs Werkzeug-Buttons sind mindestens 64 × 64 Pixel groß und haben sichtbaren Abstand.
  „Zurück" ist mindestens 44 × 44 Pixel groß und sieht aus wie im übrigen Spiel (Regel 36, SRT-Regel
  57; Nachweis: Smoke „buttons: sizes, gaps and places at 1024 x 768; Escape closes the selection" über
  buttons im Testhaken; Maße in px braucht den echten Browser).
- [x] Bis hinunter zu 568 × 320 Pixeln im Querformat ist bei offener Auswahl kein Button verdeckt,
  keiner braucht Scrollen, und keine Körperstelle aus Regel 19 ist von Buttons verdeckt (Regel 36;
  Nachweis: Smoke „six buttons fit and nothing is covered (568 x 320)" über buttons und spots im
  Testhaken).

Nachweise im Einzelnen (STA-019, umgesetzt; umgestellt 2026-12-08): Die Smoke-Datei
`tests/smoke/stable-groom.spec.js` hat nur noch je einen Test für Maße und Esc der Buttons, das Ende
der Spiel-Striche beim Fingerdruck, Ziehen ab Button (Maus und Finger), das Symbol am angehobenen
Huf, Durchlauf nur mit Antippen (Zeitmessung, Klang, Zähler), Durchlauf nur mit der Maus, Stand
behalten (Neuladen), die Marken je Pferd, Erreichbarkeit der 14 Stellen und das Telefon
(568 × 320). Alles andere belegen Unit-Tests (siehe Hinweis unter „Akzeptanzkriterien"): die reinen
Teile (`toolStates`, `tapStrokes`, `hoofAfter`, Dauer-Rechnung, Texte, Huf mit nachgestellter Szene)
`selections/groom.test.js`.

## Links
- Konzept: [../concept.md](../concept.md) Regeln 6, 7, 15, 16, 17, 19, 20, 22, 23, 24, 32, 34, 36;
  Grenzfall „Pflege abgebrochen"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 57. Dieses Ticket ändert das SRT-Konzept nicht.
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" (gemeinsamer Pflege-Weg, feste Dateien und eigene Abschnitte, feste
  Schnittstellen mit `horse(box)` und der Zusatz-Regel, Zeiger, Reaktionen, Testhaken),
  „Fachlogik" (grooming.js, Tabelle „Reaktionen", Spielwerte mit Richtwert-Prüfung zu Regel 19),
  „Anwendungs-Dienste" (stable-service.js, stable-flow.js), „3D" (Stall-Szene: `setRoster`,
  Treffer, Festlegungen zur Schnittstelle mit Haltung und gehobenem Huf; Pferd), „Klang", „Tests"
  (eigene Smoke-Datei, warten auf `settled`),
  „Umsetzungswellen und Datei-Ownership"
- Vorgänger: STA-016 (Stall-Bildschirm mit gemeinsamem Pflege-Weg und der Datei der Auswahl),
  STA-010 (Pflege-Optik), STA-011 (Pflege-Bewegung), STA-014 (Zeigen und Wischen), STA-025b
  (Stall-Details: Ausstattung, Licht und Budgets stehen, bevor die Bilder der Pflege entstehen)
- Nachfolger: STA-022 (neue Pferde)
- Verwandt: STA-001 (Spielwerte), STA-002 (Fachlogik), STA-006 (Klang), STA-007 (Spielstand),
  STA-012 (Staub), STA-013 (Bestand in der Szene), STA-020 (Decke), STA-023 (?-Button)
- Button-Farben: [SRT-010](../../springreiten-trainer/tasks/SRT-010-web-button-farben.md)

## Fehlerbehebung 2026-12-10: Wurzelbürste wird nicht abgehakt
Meldung von Zoe (Tablet): Alle Beine sehen sauber aus, beim Bürsten kommt immer „Hier ist alles
sauber", der Haken an der Wurzelbürste erscheint aber nie.

- Ursache: Das abgewandte Vorderbein (`legFR`) steht in der Nahansicht fast ganz hinter dem nahen
  Vorderbein; es ist fast ganz verdeckt, sein Schlamm ist praktisch nicht zu sehen. Wo sich die Treffer-Kapseln überlappen, verteilte `pickHit` (`hit-volumes.js`,
  `spotEntry`) die Bildpunkte des nahen Beins auf `legFL` und `legFR` (Messwerte im Anhang der Mini-Spec STA-014b); ein Wischen
  wechselte dadurch ständig das Ziel, und `stroke-gesture.js` setzt die Strichstrecke bei jedem
  Zielwechsel auf 0. Die Striche landeten fast nur am schon sauberen nahen Bein („Hier ist alles
  sauber"), das verdeckte Bein bekam kaum einen Strich; die Wurzelbürste war nie fertig. Regeln,
  Rundung und gespeicherte Form sind in Ordnung (`toolDone` und „schon sauber" lesen dieselben
  Striche).
- Behebung: Die Lesesicht des Pferdes nennt je Werkzeug die offenen Stellen (`openSpots`, Domain
  `openSpots` in `grooming.js`); `pickQuery` gibt sie als `open` an `pick` weiter. Trifft der Strahl
  ein fertiges Bein oder einen fertigen Huf des Werkzeugs und tritt er auch in die Kapsel einer
  offenen Stelle des Werkzeugs ein, gewinnt die offene (Architektur „Festlegungen zu
  Körperstellen-Treffern", Nachtrag 2026-12-10). „Hier ist alles sauber" kommt an den Beinen damit
  nur noch, wo auch dahinter nichts mehr offen ist.
- Nachweis: `grooming.test.js` „openSpots"; `stable-service.test.js` „lists the open spots of every
  tool"; `hit-volumes.test.js` „open spots of the tool" und „the far leg behind the clean near leg"
  (echtes Pferd und Pony, Tablet; Messwerte im Anhang der Mini-Spec STA-014b); `stable-scene.test.js` „passes the open spots of the tool on";
  `stable-pointer.test.js` und `stable-screen.test.js` (Weitergabe von `open`);
  `present-roster.test.js`.
- Das Sehen der abgewandten Seite (Kamera um das Pferd) plant STA-031.

## Offene Punkte
- Wurzelbürste, QA-Runde 2 (2026-12-10, Koordinator-Entscheid offen): Ist das nahe Vorderbein offen und das abgewandte fertig, gehen auch Bildpunkte des sichtbaren abgewandten Beins an das offene nahe Bein. Eine Einschränkung „nur dahinter liegende Kapseln (Eintrittsabstand größer)“ wurde probiert: Sie hält das sichtbare abgewandte Bein frei, lässt aber bei offenem nahem Bein knapp die Hälfte der Bildpunkte des nahen Beins am fertigen abgewandten Bein hängen (Test „the near legs keep their pixels while they are open“ rot). Beide Fälle sind aus den Kapseln allein nicht zu trennen; es bleibt beim Stand von a81cdc7/9f2fd7a.
- Die Optik der Markierungen (gewählt, Vorschlag, fertig; `stable.css`, Abschnitt STA-019) nimmt Zoe
  am echten Gerät ab; Geschmacksfragen kommen hierher. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Mit available=true zeigt der Stall das Bedürfnis wieder (Sauberkeit: Symbol, Schmutz am Fell); Anzeige-Regel aus
  R38, Koordinator-Entscheid 2026-12-07. Den Smoke-Block „needs of greyed-out care" in
  `tests/smoke/stable-release2.spec.js` entfernt das letzte der Tickets STA-018 bis STA-020 (Hinweis 2026-12-09: erledigt; die Datei ist mit STA-023 gelöscht).~~ erledigt vor 2026-12-09 (Nachweis: der Smoke-Block ist entfernt, `stable-release2.spec.js` ist gelöscht)
- ~~Hufkratzer: Ein Zug über einen Huf zählt alle Striche für diesen Huf, auch wenn der Huf nach dem
  ersten Strich nach oben wandert (Entscheid Review-Runde 1, 2026-12-08, Variante a; Tests in `groom.test.js`
  „one wipe on a hoof", `stroke-gesture.test.js`; der Smoke-Test dazu entfiel mit der Umstellung der Browser-Tests). Das Symbol des Spiels folgt beim Antippen dem angehobenen Huf.~~ erledigt vor 2026-12-09 (Nachweis: Entscheid Review-Runde 1 im Ticket-Text; `groom.test.js` „one wipe on a hoof“, `stroke-gesture.test.js`)
- Review-Runde 2 (2026-12-08): Schmutz-Optik (STA-010, nicht dieses Ticket): ein ganz schmutziges Pferd
  wirkt gleichmäßig braun, saubere Stellen zeigen eine harte Kante zur Nachbarstelle; Vorschlag:
  kräftigere Schlammflecken bei `freshGrooming` und weicher Übergang. Zoe schaut am Tablet.
  Teilweise erledigt 2026-12-09: ~~weicher Übergang~~ (Nachweis: `blendDirt` mischt die Schmutzmenge
  von Hals/Schulter, Rücken/Bauch und Kruppe über ±0,12 m um die Grenzen, `care-look.test.js`
  „blends the dirt of the body spots“, GLSL-Zwilling in `care-look-glsl.test.js`). Offen bleibt:
  kräftigere Schlammflecken bei frischem Schmutz; die bestehenden Tests legen `growMin`, `wobble` und
  `veilMottle` fest, eine Änderung braucht eine Entscheidung zur Optik (Zoe am Tablet).
- ~~Review-Runde 2: Das Wort „Kardätsche" bricht bei 64 px nach „Kar-"; der Haken „fertig" berührt beim
  Hufkratzer-Symbol die Klinge. Beides Geschmacksfragen für Zoe (Haken evtl. 2 px weiter in die Ecke).~~ erledigt 2026-12-09 (Nachweis: `i18n/stable.js` Trennstelle „Kardät­sche“; Haken „fertig“ in `stable.css` 2 px weiter in die Ecke; Optik am Tablet nimmt Zoe ab)
- ~~(Koordinator-Entscheid 2026-12-08) Review-Runde 3 meldete einen offenen major (der Nachweis, dass
  Ziehen während der Spiel-Striche sofort wirkt, fehlte); behoben im Smoke `stable-groom.spec.js`
  („a drag in the picture ends the strokes of the game at once …") und mit einer Mutations-Probe belegt.~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-08 im Ticket-Text)
- ~~Der Smoke `stable-pet.spec.js` P2 war auf diesem Zweig rot, weil er den Mund zu einem festen
  Zeitpunkt las; seit der CI-Korrektur der Zeit-Smokes (wartet auf Bewegung oder Ruhe) läuft er hier
  in jedem Lauf grün, eine Ursache in den Änderungen von STA-019 fand sich nicht.~~ erledigt vor 2026-12-09 (Nachweis: Ticket-Text, der Smoke läuft seit der CI-Korrektur in jedem Lauf grün)
- ~~(Review 2026-12-08, medium) Die Unit-Tests „close puts the hoof down" und „dispose of an open
  selection puts the hoof down" in `groom.test.js` prüften nichts, weil der Huf erst am Zugende
  hebt; behoben (Tipp statt Zug, Mutations-Probe rot).~~ erledigt vor 2026-12-09 (Nachweis: behoben laut Ticket-Text, Tests in `groom.test.js` mit Mutations-Probe)
- ~~(Review 2026-12-08, medium) Das gelbe Symbol des gewählten Schwamm-Buttons verschwindet fast auf
  dem bernsteinfarbenen Hintergrund der Auswahl; Optik, Zoe schaut am Tablet.~~ erledigt 2026-12-09 (Nachweis: `stable.css` Putzen, gewählt: neutraler Grund mit innerem bernsteinfarbenem Ring statt Bernstein-Fläche)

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: alle Tests von Smoke
  stable-groom.spec.js und der Unit-Tests selections/groom.test.js, care.test.js, stable-service.test.js u. a. grün im Gate full vom 2026-12-08, umgestellt 2026-12-08)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: Gate full 2026-12-08 mit Lint,
  Format, Unit-Tests und Build grün und dem Smoke ohne Befund in STA-019; ein Zeitlimit des
  Fahr-Bots in `profile.spec.js` unter Last war allein erneut grün; Review: 3 Runden, der letzte
  major ist laut „Offene Punkte" behoben)
- [x] Konzept/Doku nachgezogen (Nachweis: Architektur-Abschnitt „Festlegungen zum Putzen (STA-019)"
  und Mini-Spec docs/specs/pferdestall/STA-019-putzen.md; Konzept unverändert, kein Widerspruch)
- [ ] PR/MR gemerged

---
id: STA-011
title: Pflege-Bewegung – Fressen, Trinken, Hufe geben, Reaktionen
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-005, STA-009, STA-010, STA-012, STA-013a]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Pferde im Stall stehen nicht starr: Sie
drehen den Kopf, spielen mit den Ohren und fressen am Heu (Regel 9). Sie zeigen Hunger und Durst mit
dem Kopf (Regel 15), kauen sichtbar (Regel 18), reagieren auf Streicheln (Regel 20) und zeigen, dass
sie zufrieden oder satt sind (Regeln 16, 17).

Welle 4 laut Architektur (Release 3), letztes Glied der Kette STA-009 → STA-010 → STA-011 an der
Pferde-Darstellung; darf nach STA-013a beginnen, parallel zum Rest der Welle 3 (auch parallel zu
STA-014a, das `layout.js` nicht ändert). Ist es vor dem PR von Release 2 fertig, darf es mit
Release 2 ausgeliefert werden (Architektur „Release 2 – reduziertes Verhalten").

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
als Ablauf, Zeichen am Menüeintrag). Dieses Ticket folgt jetzt auf STA-013a statt davor. Kette am
Layout: STA-013a (Vorgänger: stellt die Pferde in die Boxen, gibt Kopf-Ziel und Fressen als Werte
vor und weist in Ruhe-Haltung nach, dass Pferd und Pony Krippe und Tränke nicht verdecken) → dieses
Ticket (Maul erreicht Krippe und Tränke mit der echten Bewegung) → STA-013b (Nachfolger:
Ruhe-Haltung und Nicht-Verdecken mit den Kopf-Haltungen dieses Tickets im Bild). Die Haken `setCare`
und `emote` ruft STA-013a schon auf; erst mit diesem Ticket haben sie eine sichtbare Wirkung. Aus
STA-025b prüft dieses Ticket, dass Pferd und Pony beim Fressen und Trinken kein Dekor-Teil
durchdringen (Architektur „Vorgezogene Umsetzung"). Im Spiel zu sehen sind die Bewegungen im Stall:
Release 2 (STA-016a) zeigt den Stall mit den Pferden in ihren Boxen. Geht dieses Ticket mit Release
2 mit, sind dort die Ruhe-Bewegungen und das Stupsen beim Streicheln per Button zu sehen; sonst ab
Release 3. Ausgelöst werden die Reaktionen über den gemeinsamen Pflege-Weg des Stall-Bildschirms
(STA-016a mit Streicheln als erster Aktion, vollständig mit STA-016b), den die Pflege-Tickets
STA-018 bis STA-020 nur aufrufen, und beim Einzug (STA-022b). Die Ruhe-Haltung (Kopf-Ziel, Fressen)
setzt STA-013a aus dem Bestand. Den Huf lässt allein die Putz-Auswahl heben und wieder absetzen
(STA-019).

Vorgänger: STA-005 (Haken für Pflege-Haltung und Reaktionen), STA-009 (Pony-Körperbau), STA-010
(Darstellung des Glanzes), STA-012 (Platz des Pferdes je Größe, Lage von Krippe und Tränke),
STA-013a (Pferde in den Boxen, Kopf-Ziel und Fressen als Werte aus dem Bestand, Ruhe-Haltung am
Layout geprüft). Die Akzeptanzkriterien zum Pony, zum Glanz und zum Erreichen von Krippe und Tränke
werden damit nachgewiesen.

Stellung in der Box laut Architektur, in allen Boxen gleich:
- Das Pferd steht parallel zur Front der Box, mit einer Körperseite zur Stallgasse und dem Kopf in
  Richtung Eingang. Die Seitenwand vor dem Kopf heißt Kopfwand.
- Das Layout aus STA-012 nennt den Platz des Pferdes je Größe: Die Brust steht bei Pferd und Pony
  im selben Abstand zur Kopfwand.
- Die Krippe hängt an der Kopfwand mittig vor dem Pferd. Die Tränke hängt in der hinteren Ecke der
  Kopfwand, getrennt von der Krippe.
- Das Maul erreicht beide, ohne dass ein Huf den Boden verlässt und ohne dass sich das Pferd dreht.
  Krippe und Tränke sind zwei unterscheidbare Kopf-Ziele.

Nachweis am Layout: STA-012 hat rechnerisch geprüft, dass das Maul von Pferd und Pony Krippe und
Tränke erreicht. Das Pony hat STA-012 dabei als Pferd im Maßstab 1,40 : 1,65 gerechnet, weil
STA-009 parallel lief. STA-013a hat danach mit dem echten Pferd und Pony in Ruhe-Haltung
nachgewiesen, dass sie Krippe und Tränke in der Nahansicht nicht verdecken, und dafür bei Bedarf
die Werte im Layout angepasst. Dieses Ticket weist das Erreichen mit dem echten, bewegten Pferd
und dem echten Pony aus STA-009 nach. Scheitert der Nachweis, passt dieses Ticket die Werte im
Layout an (Platz des Pferdes je Größe, Höhe und Lage von Krippe und Tränke); dabei bleiben alle bis
dahin gemergten Unit- und Smoke-Tests grün, insbesondere `stable.spec.js` und die Prüfungen aus
STA-012, STA-025b und STA-013a. STA-014a ändert das Layout nicht und darf parallel laufen; wird es
nach diesem Ticket gemergt, prüft es gegen das Layout zum Zeitpunkt seines Merges. Mit den Kopf-Haltungen
dieses Tickets weist danach STA-013b das Nicht-Verdecken erneut nach (gleiche Regel für das
Anpassen). Reihenfolge am Layout, nie parallel: STA-013a, dann dieses Ticket, dann STA-013b. Die
Nachweise dieses Tickets bleiben als Tests bestehen und müssen nach einer Anpassung durch STA-013b
grün sein.

Prüfweg: Die Pferde im Stall stellt STA-013a auf (Vorgänger), und den Stall-Bildschirm gibt es ab
STA-016a, das je nach Reihenfolge parallel zu diesem Ticket entsteht. Die Prüf-Seite der Stall-Szene
(`?testhooks&harness=stable`, STA-013a) nutzt dieses Ticket nicht und ändert weder
`render-harness.js` noch `test-hooks.js` (Review-Runde 2 der Umplanung). Dieses Ticket weist seine
Kriterien deshalb am einzelnen Pferd und Pony nach, das an seinem Platz laut Layout in einer Box der
Stall-Szene steht: mit Unit-Tests (`care-motion.test.js`) und mit kurzen Bildfolgen je Bewegung aus
einem Prüf-Skript dieses Tickets im Scratch-Ordner (`care-motion-frames.mjs`, eigener Renderer mit
der Stall-Szene wie `render-stable.mjs` aus STA-012 und `render-sta025.mjs` aus STA-025: festes
Pferd bzw. Pony an seinem Platz laut Layout, feste Kamera aus `closeShot`, feste Bewegung über
`horse(box).setCare` bzw. `emote`), die dem PR beiliegen. Das Skript wird nicht eingecheckt.
Gemessene Zahlen stehen im PR. Die Abnahme der Optik macht Zoe am echten Gerät (CLAUDE.md).

Ist:
- Das Pferd kennt die Bewegungen des Reitens und kleine Lebenszeichen: Blinzeln, Atmen,
  Nachschwingen von Mähne und Schweif, im Stand gelegentlich Kopfschütteln oder Hufscharren
  (`src/adapters/view3d/horse/life.js`).
- Nur die grasenden Pferde der Koppel senken den Kopf zum Fressen
  (`src/adapters/view3d/horse/grazing.js`); diese Bewegung ist fest an die Koppel gebunden.
- STA-005 hat am Pferd die Haken für Pflege-Haltung und Reaktionen angelegt. Sie sind noch ohne
  Wirkung; eine Reaktion nennt als Dauer ihrer Bewegung noch 0 Sekunden.
- STA-010 liefert den Glanz des Fells als Darstellung. Noch löst ihn nichts aus.
- STA-012 legt fest, wo das Pferd je Größe steht und wo Krippe und Tränke in der Box hängen.
- STA-013a stellt die Pferde aus dem Bestand in ihre Boxen und ruft `setCare` (Kopf-Ziel, Fressen)
  und `emote` schon auf; ohne dieses Ticket bleiben das gemerkte Werte ohne Bewegung (`emote`
  liefert 0). Die Werte im Layout hat STA-013a für die Ruhe-Haltung geprüft und bei Bedarf
  angepasst.

Soll:

| Bewegung | Anlass (Auslöser kommt mit anderen Tickets) | Zu sehen |
| --- | --- | --- |
| Stehen im Stall | Pferd ist voll dargestellt | dreht ab und zu den Kopf, spielt mit den Ohren |
| Heu fressen | kein Hunger offen | Maul am Heu in der Krippe, kaut |
| Kopf zum Futter | Hunger offen, auch wenn zugleich Durst offen ist | Kopf zur Krippe gewandt, frisst nicht |
| Kopf zur Tränke | nur Durst offen | Kopf zur Tränke in der hinteren Ecke gewandt |
| Kauen | Pferd bekommt Futter | Unterkiefer kaut |
| Trinken | Tränke wird aufgefüllt | Maul an der Tränke, trinkt |
| Huf geben | Hufkratzer an einem Huf | hebt diesen Huf und hält ihn gehoben, auch zwischen den Strichen, bis er wieder abgesetzt werden soll |
| Reaktion auf Streicheln | Streicheln | Ohren entspannt, Schnauben, stupst mit der Nase |
| zufrieden | letztes offenes Bedürfnis erfüllt; Freude beim Einzug | Ohren entspannt, Schnauben, Wiehern; dazu glänzt das Fell für einige Sekunden |
| satt | Futter ohne Hunger oder Extras-Grenze erreicht | freundliche Bewegung, frisst nicht |

Welches Kopf-Ziel für ein Pferd gilt und ob es am Heu fressen darf, gibt STA-013 aus dem Bestand
vor (bei Hunger und Durst zugleich das Futter, Regel 15). Dieses Ticket liefert die Bewegung zu
jedem Ziel.

Reaktionen als Ganzes: Die Zuordnung in STA-016 nennt je Reaktion der Pflege genau eine Bewegung.
Deshalb sind die Reaktion auf Streicheln und die zufriedene Reaktion je als eine Bewegung abrufbar,
die alle ihre Teile enthält (Tabelle im Scope).

## Ziel
Ein Pferd im Stall wirkt lebendig und antwortet erkennbar auf jede Pflege: Es frisst, trinkt, gibt
den Huf und zeigt mit Kopf und Ohren, was es möchte und dass es sich wohlfühlt.

## Scope
- In:
  - Regel 9 (Teil): stehen, Kopf drehen, Ohren spielen, am Heu fressen (Fressen nur ohne offenen
    Hunger).
  - Regel 15 (Teil): Das Pferd wendet den Kopf zum Futter bzw. zur Tränke; die Darstellung ist
    neutral-freundlich.
  - Regel 16 (Teil): freundliche Reaktion ohne offenes Bedürfnis (zeigt, dass es satt ist).
  - Regel 17 (Teil): zufriedene Reaktion als Bewegung (Ohren entspannt, Schnauben, Wiehern). Sie
    löst den Glanz des Fells aus STA-010 mit aus.
  - Regel 18 (Teil): Das Pferd kaut sichtbar; Trinken an der Tränke. Das Maul erreicht Krippe und
    Tränke ohne Schritt und ohne Drehen.
  - Regel 19 (Teil): Das Pferd hebt den Huf, der ausgekratzt wird. Es dreht sich bei keiner
    Pflege-Bewegung.
  - Regel 20 (Teil): Reaktion auf Streicheln (Schnauben, Ohren entspannt, stupst mit der Nase).
  - Regel 26 (Teil): Die Freude beim Einzug ist die zufriedene Reaktion; es entsteht dafür keine
    eigene Bewegung.
  - Regel 12 (Teil): Alle Pflege-Bewegungen passen zu Pferd und Pony.
  - Module laut Architektur (Abschnitte „Pferd (`view3d/horse/`)" und „Stall-Szene
    (`view3d/stable/`)", Schnittstelle des Stall-Pferds):
    - `src/adapters/view3d/horse/care-motion.js` (rein): Haltung von Kopf, Hals, Ohren, Kiefer und
      Bein als Funktion der Zeit; Zeit und Zufall werden hereingereicht.
    - Füllt die Haken `setCare({ head, eating, hoof })` und `emote(kind)` aus STA-005. Kopf-Ziele
      (`head`): `manger` (Krippe), `trough` (Tränke), `camera` (zum Kind), `null` (keins).
    - `setCare` übernimmt nur die übergebenen Felder (Architektur, Festlegungen zur Schnittstelle):
      Ein Feld, das ein Aufruf nicht nennt, bleibt, wie es ist. Der Bestand (`setRoster`, STA-013)
      setzt nur Kopfziel und Fressen (`head`, `eating`), nie den gehobenen Huf. Den Huf (`hoof`)
      hebt allein die Putz-Auswahl (STA-019) über `stable.horse(box).setCare({ hoof })` und setzt
      ihn wieder ab: beim Wechsel der Stelle oder des Werkzeugs, beim Schließen der Auswahl und
      beim Verlassen der Nahansicht. Das Stall-Pferd merkt sich die zuletzt gesetzten Werte; daraus
      liest `debugState()` der Szene (STA-013). Dieses Ticket liefert dazu die Bewegung: Huf
      heben, gehoben halten (auch zwischen den Strichen) und ruhig absetzen. Nennt ein Aufruf
      einen anderen Huf, setzt das Pferd erst den bisherigen ab und hebt dann den neuen.
    - Reaktionen (`emote`), je eine Bewegung:

      | `emote` | Zu sehen |
      | --- | --- |
      | `content` | zufrieden: Ohren entspannt, Schnauben, Wiehern; löst den Glanz mit aus |
      | `nudge` | Reaktion auf Streicheln: Ohren entspannt, Schnauben, stupst mit der Nase |
      | `snort` | Schnauben allein |
      | `whinny` | Wiehern allein |
      | `full` | satt: nimmt das Futter nicht, kaut nicht |
      | `chew` | Kauen |
      | `drink` | Trinken an der Tränke |

    - `emote('content')` ruft zusätzlich die Glanz-Funktion aus STA-010 auf. Es gibt keinen zweiten
      Weg, den Glanz auszulösen.
    - `emote(kind)` liefert die Dauer der Reaktions-Bewegung in Sekunden (Architektur,
      Festlegungen zur Schnittstelle); bei `content` nur die Bewegung, ohne das Ausklingen des
      Glanzes. Den Haken hat STA-005 angelegt (liefert dort 0); dieses Ticket füllt ihn. Der
      Pflege-Weg (STA-016) hält damit `settled` für diese Dauer auf falsch und meldet das Ende der
      einzeln abgerufenen zufriedenen Reaktion (STA-022). Test zuerst: Unit-Test, dass jede der
      sieben Reaktionen eine Dauer über 0 nennt und ihre Bewegung nach dieser Dauer beendet ist.
    - Die Lage von Krippe und Tränke relativ zum Platz des Pferdes kommt aus dem Layout
      (`src/adapters/view3d/stable/layout.js`, STA-012), je Größe. Sie ist in allen Boxen gleich.
      Das Pferd liest sie dort selbst; STA-013 gibt nur das Kopf-Ziel vor (`setCare`), keine
      Koordinaten. Es entsteht keine zweite Quelle für diese Lage.
  - Datei-Ownership laut Architektur: `src/adapters/view3d/horse/index.js` hat zu jeder Zeit genau
    einen Besitzer (Kette STA-009 → STA-010 → STA-011, nach STA-005). Dieses Ticket ist das letzte
    Glied: Es füllt sein eigenes Modul und bindet dort nur `setCare` und `emote` an. Die Module aus
    STA-009 (`profile.js`, Posen, Bewegung) liest dieses Ticket nur: Dort korrigiert bei Bedarf
    STA-015 (parallel, Prüfung im Ritt). Braucht eine solche Korrektur `horse/index.js`, folgt sie
    nach diesem Ticket.
  - Layout anpassen, falls nötig: Scheitert der Nachweis „Maul erreicht Krippe und Tränke" mit dem
    echten Pferd oder Pony, passt dieses Ticket die Werte in `layout.js` an (Platz des Pferdes je
    Größe, Höhe und Lage von Krippe und Tränke). Es ändert nur Werte, nicht die Schnittstelle des
    Layouts. Alle bis dahin gemergten Unit- und Smoke-Tests bleiben grün, insbesondere
    `stable.spec.js` und die rechnerischen Prüfungen aus STA-012 (Erreichen, Nicht-Verdecken,
    Obergrenzen), STA-025b und STA-013a. Wird STA-014a nach diesem Ticket gemergt, prüft es gegen
    das Layout zum Zeitpunkt seines Merges. STA-013a hat die Werte vor diesem Ticket angepasst (Ruhe-Haltung),
    STA-013b folgt auf dieses Ticket und kann dieselben Werte danach aus demselben Grund anpassen
    (Verdecken mit den Kopf-Haltungen), nie zur selben Zeit. Die Nachweise dieses Tickets bleiben
    als Tests bestehen und müssen danach grün sein.
  - Alle Bewegungen sind geschmeidig nach SRT-Regel 24.
  - Prüf-Skript `care-motion-frames.mjs` im Scratch-Ordner (nicht eingecheckt): kurze Bildfolgen
    je Bewegung für Pferd und Pony mit eigenem Renderer und der Stall-Szene (wie `render-stable.mjs`
    aus STA-012 und `render-sta025.mjs` aus STA-025): festes Pferd bzw. Pony an seinem Platz laut
    Layout, feste Kamera aus `closeShot`, feste Bewegung über `horse(box).setCare` bzw. `emote`;
    Bilder als Anhang im PR. `platform/render-harness.js` und `platform/test-hooks.js` ändert dieses
    Ticket nicht (Architektur, Abschnitt „Umsetzungswellen und Datei-Ownership").
  - Tests: Unit-Tests für `care-motion.js` (Haltung je Ziel und Reaktion, Übergänge, Erreichen von
    Krippe und Tränke für beide Größen am Layout, Hufe am Boden). Eine eigene Smoke-Datei braucht
    dieses Ticket nicht: Im Browser ist nichts Neues erreichbar. Die bestehenden Smoke-Tests
    bleiben unverändert und grün.
- Out:
  - Welche Pflege-Aktion welche Bewegung auslöst: Die Zuordnung jeder Reaktion zu Bewegung,
    Geräusch und Text und der gemeinsame Pflege-Weg, der sie zeigt, gehören STA-016 (Streicheln ist
    dort die erste Aktion). STA-018 (Füttern und Tränken), STA-019 (Putzen) und STA-020 (Box und
    Nach dem Ritt) rufen ihn nur auf. Einzug: STA-022.
  - Wann der Huf beim Hufkratzer gehoben und wieder abgesetzt wird (Regel 19): STA-019. Dass das
    Nachführen des Bestands einen gehobenen Huf nicht absetzt: STA-013.
  - Wann die zufriedene Reaktion kommt (Regeln 17, 26): bei „versorgt" über den gemeinsamen
    Pflege-Weg (STA-016); nach Trockenführen oder Abspritzen erst, wenn das Pferd wieder in seiner
    Box steht (STA-020); nach dem Einzug (STA-022).
  - Welche Pferde sich je Grafikstufe bewegen, die halbe Bildrate der übrigen Pferde auf „Hoch",
    welches Kopf-Ziel ein Pferd aus seinen offenen Bedürfnissen bekommt (bei Hunger und Durst
    zugleich das Futter, Regel 15) und ob es am Heu fressen darf (nur ohne offenen Hunger,
    Regel 9): STA-013.
  - Klang zu Kauen, Schnauben, Wiehern und Wasser (Regel 34): STA-006. Zuordnung Reaktion zu
    Geräusch und Auslösen über den gemeinsamen Pflege-Weg: STA-016 (genutzt von STA-018 bis
    STA-020); beim Einzug: STA-022.
  - Aussehen des Glanzes (Stärke, Dauer, Ausklingen) sowie Schmutz, Schweiß, nasses Fell, Decke und
    Sattel (Regeln 15, 17, 22, 28): STA-010.
  - Gehen im Schritt bei Trockenführen, Abspritzen und Einzug: STA-013.
  - Heu-Menge in der Krippe und Wasserstand in der Tränke (Regel 15): Darstellung der Stände (leer
    oder mit Heu, wenig Wasser oder gefüllt) und Lage von Krippe und Tränke: STA-012. Setzen aus
    dem Bestand: STA-013. Füttern und Tränken Ende zu Ende: STA-018.
  - Platz des Pferdes je Größe in der Box als Wert des Layouts: STA-012. Pferde an diesen Platz
    stellen: STA-013.
  - Pony-Körperbau: STA-009. Treffer an gedrehtem Kopf und angehobenen Hufen: STA-014.
  - Texte zu den Reaktionen: STA-016 (für alle Reaktionen der Pflege); Text beim Einzug: STA-022.

## Design (SSoT)
Kein UI. Es ändert sich nur die Bewegung des Pferdes im Stall; Referenz sind die Tabelle im Kontext,
die Stellung in der Box laut Architektur (Abschnitt „Stall-Szene (`view3d/stable/`)") und die
kurzen Bildfolgen je Bewegung aus dem Prüf-Skript, die dem PR beiliegen.

## Akzeptanzkriterien
Nachweis: je Kriterium in der Klammer. „Bildfolgen" sind die Bilder des Prüf-Skripts
care-motion-frames.mjs im PR (Pferd und Pony); sie belegen, was der Unit-Test misst, im Bild. Die
Abnahme der Optik macht Zoe am echten Gerät.

### Stehen im Stall
- [x] Ein voll dargestelltes Pferd im Stall steht nicht starr: Es dreht von Zeit zu Zeit den Kopf
  und spielt mit den Ohren (Regel 9; Nachweis: Unit-Test care-motion.test.js und Bildfolgen aus dem Prüf-Skript care-motion-frames.mjs). (Nachweis: care-motion.test.js A1 (drei Seeds, Pferd und Pony), Bildfolgen stand)
- [x] Ist bei einem Pferd kein Hunger offen, frisst es von Zeit zu Zeit am Heu: Es senkt das Maul
  zur Krippe und kaut. Ist Hunger offen, frisst es nicht am Heu (Regel 9; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A2/A9 und A2/A12)
- [x] Stehen mehrere voll dargestellte Pferde nebeneinander (Grafikstufe „Hoch"), bewegt sich jedes
  für sich und nicht im Gleichtakt mit den anderen (Regel 9; Nachweis: Unit-Test care-motion.test.js mit zwei Pferden und
  verschiedenem Zufall). (Nachweis: care-motion.test.js A3 (zwei Seeds))
- [x] Blinzeln, Atmen und das Nachschwingen von Mähne und Schweif laufen im Stall weiter wie beim
  Reitpferd (SRT-Regel 3; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A4 (Blinzeln, Atmen an den Nüstern, Mähne in jeder Haltung; der Schweif läuft über dieselben Lebenszeichen aus life.js))

### Hunger und Durst zeigen
- [x] Soll ein Pferd Hunger zeigen, wendet es den Kopf zur Krippe mittig vor ihm. Soll es Durst
  zeigen, wendet es den Kopf zur Tränke in der hinteren Ecke (Regel 15; Nachweis: Unit-Test care-motion.test.js gegen
  layout.js). (Nachweis: care-motion.test.js A5, Ziele aus layout.js über care-rig.js)
- [x] Die beiden Haltungen sind im Bild voneinander und vom ruhigen Stehen zu unterscheiden, bei
  Pferd und Pony (Regeln 12, 15; Nachweis: Unit-Test care-motion.test.js mit Mindestabstand der Kopf-Haltungen und Bildfolgen aus dem Prüf-Skript care-motion-frames.mjs). (Nachweis: care-motion.test.js A6, Bildfolgen stand/manger/trough)
- [x] Für ein Pferd gilt immer nur ein Ziel. Gilt „Kopf zum Futter", wendet es den Kopf nicht
  zwischendurch zur Tränke (Regel 15; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A7 (drei Seeds))
- [x] Soll ein Pferd Durst zeigen und ist bei ihm kein Hunger offen, wendet es den Kopf zur Tränke
  und frisst trotzdem von Zeit zu Zeit am Heu (Regeln 9, 15; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A8)
- [x] Soll ein Pferd weder Hunger noch Durst zeigen, hält es den Kopf nicht zu Krippe oder Tränke
  gewandt; es bewegt sich wie beim Stehen im Stall (Regel 15; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A9/A2; Schwelle 0,18 m × Größenfaktor statt 0,3 m, Koordinator-Entscheid 2026-12-07, siehe Offene Punkte)
- [x] Die Haltung beim Zeigen wirkt aufmerksam und freundlich: Der Kopf hängt nicht, die Ohren sind
  nicht angelegt. Das Pferd wirkt nicht traurig, vorwurfsvoll oder drängend (Regel 15; Nachweis:
  Unit-Test care-motion.test.js mit Grenzen für Kopfhöhe und Ohrenwinkel und Bildfolgen aus dem Prüf-Skript care-motion-frames.mjs). (Nachweis: care-motion.test.js A10 (auch auf dem Weg zwischen den Zielen), Bildfolgen)
- [x] Der Kopf kann sich der Krippe, der Tränke oder dem Kind zuwenden und wieder geradeaus schauen.
  Jeder Wechsel zwischen diesen Zielen, auch direkt von der Krippe zur Tränke, ist ein ruhiger
  Schwenk ohne Sprung (Regeln 15, 20, SRT-Regel 24; Nachweis: Unit-Test care-motion.test.js mit Grenze der Änderung je Bild). (Nachweis: care-motion.test.js A10/A11 (jedes Paar der Kopf-Ziele))

### Fressen und Trinken
- [x] Bekommt das Pferd Futter, kaut es sichtbar: Der Unterkiefer bewegt sich mehrmals (Regel 18;
  Nachweis: Unit-Test care-motion.test.js und Bildfolgen aus dem Prüf-Skript care-motion-frames.mjs). (Nachweis: care-motion.test.js A12 (Fress-Runde und Reaktion chew), Bildfolgen chew)
- [x] Beim Trinken senkt das Pferd das Maul zur Tränke und trinkt erkennbar (Regel 18; Nachweis:
  Unit-Test care-motion.test.js und Bildfolgen aus dem Prüf-Skript care-motion-frames.mjs). (Nachweis: care-motion.test.js A13, Bildfolgen drink)
- [x] Das Maul erreicht das Heu in der Krippe und das Wasser in der gefüllten Tränke, bei Pferd und
  Pony. Geprüft wird mit dem echten Pferd und dem echten Pony an dem Platz, den das Layout für ihre
  Größe nennt (Regeln 12, 18; Nachweis: Unit-Test care-motion.test.js gegen layout.js). (Nachweis: care-motion.test.js A14 (Box 1, 4, 8, Pferd und Pony))
- [x] Auch nach diesem Ticket hängt die Krippe an der Kopfwand mittig vor dem Pferd und die Tränke
  in der hinteren Ecke der Kopfwand, und die Brust steht bei Pferd und Pony im selben Abstand zur
  Kopfwand. Das gilt auch dann, wenn dieses Ticket für den Nachweis den Platz des Pferdes oder die
  Lage von Krippe oder Tränke angepasst hat (Regeln 15, 18; Nachweis: die Layout-Tests aus STA-012
  und STA-013a bleiben grün). (Nachweis: layout.js unverändert; layout.test.js, placement.test.js, stable-camera.test.js, pick-math.test.js grün im Gate test)
- [x] Beim Fressen, beim Trinken und beim Wenden des Kopfes zu Krippe oder Tränke verlässt kein Huf
  den Boden: Das Pferd macht keinen Schritt und dreht sich nicht (Regeln 18, 19; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A16/A35)
- [x] Kopf und Hals durchdringen bei keiner dieser Bewegungen Krippe, Tränke, Wände, Brust oder
  Vorderbeine, bei Pferd und Pony (Regeln 9, 12, 18; Nachweis: Unit-Test care-motion.test.js gegen layout.js). (Nachweis: care-motion.test.js A17/A18/A37 (Kopf- und Hals-Vertices gegen Wände, Krippe, Tränke, Rumpf, Vorderbeine))
- [x] Aus STA-025b übernommen (Koordinator-Entscheid 2026-12-06): Beim Fressen und Trinken liegt
  kein Vertex von Pferd oder Pony in einem Dekor-Teil der Box aus STA-025b (decorParts in
  src/adapters/view3d/stable/decor-plan.js), und das Pony erreicht die Tränke wie vorher; geprüft
  mit allen Dekor-Teilen der Stall-Szene auf jeder Stufe (Regeln 18, 22; Nachweis: Unit-Test
  care-motion.test.js gegen decor-plan.js). (Nachweis: care-motion.test.js A17/A18 gegen decorBoxes (alle Stufen und Front-Dekor aus decor-plan.js), Pony an der Tränke A14)
- [x] Ändert dieses Ticket Werte im Layout, bleiben alle bis dahin gemergten Unit- und Smoke-Tests
  grün, insbesondere stable.spec.js und die Prüfungen aus STA-012, STA-025b und STA-013a; wird
  STA-014a danach gemergt, prüft es gegen das Layout zum Zeitpunkt seines Merges (Regeln 4, 18;
  Nachweis: ganze Unit-Test-Suite und alle Smoke-Tests). (Nachweis: layout.js nicht geändert; Gates test und smoke grün)

### Huf geben
- [x] Soll das Pferd einen Huf geben, hebt es genau diesen Huf an und hält ihn gehoben, bis er
  wieder abgesetzt werden soll, auch über mehrere Striche hinweg. Dann setzt es ihn ruhig wieder ab
  (Regel 19; Nachweis: Unit-Test care-motion.test.js und Bildfolgen aus dem Prüf-Skript care-motion-frames.mjs). (Nachweis: care-motion.test.js A20 je Huf (Halten über wiederholte setCare-Aufrufe, Absetzen), Bildfolgen hoofFL/hoofHR)
- [x] Das gilt für jeden der vier Hufe einzeln. Es ist nie mehr als ein Huf zugleich angehoben:
  Soll das Pferd einen anderen Huf geben, setzt es erst den bisherigen ab und hebt dann den neuen
  (Regel 19; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A21, Bildfolgen hoofswap)
- [x] Die Haltung ändert sich nur in dem Teil, der neu vorgegeben wird: Ein gehobener Huf bleibt
  gehoben, wenn nur Kopf-Ziel oder Fressen neu vorgegeben werden. Kopf-Ziel und Fressen bleiben,
  wie sie sind, wenn nur der Huf neu vorgegeben wird (Regeln 15, 19; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A22/A23)
- [x] Solange ein Huf angehoben ist, stehen die anderen drei Hufe fest am Boden und rutschen nicht.
  Das Pferd bleibt an seinem Platz (Regel 19, SRT-Regel 24; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A22/A23 und Wurzel ohne Bewegung in A33/A34)

### Reaktionen
- [x] Es gibt sieben Reaktions-Bewegungen, die sich im Bild voneinander unterscheiden lassen:
  zufrieden, Reaktion auf Streicheln (mit Stupsen der Nase), Schnauben allein, Wiehern allein, satt,
  Kauen, Trinken (Regeln 16, 17, 18, 20; Nachweis: Unit-Test care-motion.test.js mit paarweise verschiedenen Haltungen und
  Bildfolgen aus dem Prüf-Skript care-motion-frames.mjs). (Nachweis: care-motion.test.js A24 (paarweise), Bildfolgen emote-*)
- [x] Beim Streicheln reagiert das Pferd erkennbar: Die Ohren gehen in eine entspannte Stellung, es
  schnaubt (sichtbar an Nüstern und Kopf) und stupst mit der Nase. Alle drei Teile gehören zu einer
  Reaktions-Bewegung (Regel 20; Nachweis: Unit-Test care-motion.test.js und Bildfolgen aus dem Prüf-Skript care-motion-frames.mjs). (Nachweis: care-motion.test.js A25 und A25/A26 (Ohren entspannt), Bildfolgen emote-nudge)
- [x] Die zufriedene Reaktion ist erkennbar: Ohren entspannt, Schnauben und Wiehern als Bewegung von
  Kopf und Maul (Regel 17; Nachweis: Unit-Test care-motion.test.js und Bildfolgen aus dem Prüf-Skript care-motion-frames.mjs). (Nachweis: care-motion.test.js A26 und A25/A26, Bildfolgen emote-content)
- [x] Mit der zufriedenen Reaktion glänzt das Fell des Pferdes für einige Sekunden. Bei keiner
  anderen Reaktion glänzt es (Regel 17; Nachweis: Unit-Test care-motion.test.js mit Aufruf-Zähler der Glanz-Funktion). (Nachweis: care-motion.test.js A27 (Zähler auf shine))
- [x] Die zufriedene Reaktion lässt sich zeigen, sobald ein Pferd in seiner Box angekommen ist: als
  Freude nach dem Einzug und nach dem Trockenführen oder Abspritzen (Regeln 17, 26; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A28)
- [x] „Satt" ist eine eigene freundliche Bewegung: Das Pferd nimmt das Futter nicht und kaut nicht
  (Regeln 16, 18; Nachweis: Unit-Test care-motion.test.js und Bildfolgen aus dem Prüf-Skript care-motion-frames.mjs). (Nachweis: care-motion.test.js A29 (zwei Tests), Bildfolgen emote-full)
- [x] Jede Reaktion wirkt freundlich: keine angelegten Ohren, kein Drohen, kein hängender Kopf
  (Regeln 15, 16; Nachweis: Unit-Test care-motion.test.js mit Grenzen für Kopfhöhe und Ohrenwinkel und Bildfolgen aus dem Prüf-Skript care-motion-frames.mjs). (Nachweis: care-motion.test.js A30 und A10, Bildfolgen)
- [x] Jede Reaktions-Bewegung ist kurz und endet von selbst. Danach steht das Pferd wieder wie vor
  der Reaktion (Regeln 17, 20, 21; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A31/A32 (Zwilling ohne Reaktion))
- [x] Jede Reaktion nennt beim Auslösen die Dauer ihrer Bewegung in Sekunden. Nach dieser Dauer ist
  die Bewegung zu Ende. Bei der zufriedenen Reaktion zählt das Ausklingen des Glanzes nicht zur
  Dauer (Regeln 17, 20; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A31/A32)

### Geschmeidig
- [x] Jede Pflege-Bewegung beginnt aus dem ruhigen Stehen und endet darin, ohne Sprung oder Ruck an
  Kopf, Hals, Ohren, Beinen und Körper (SRT-Regel 24; Nachweis: Unit-Test care-motion.test.js mit Grenze der Änderung je
  Bild). (Nachweis: care-motion.test.js A33/A34 und A10/A11 (Grenzen je Bild für Kopf, Hals, Ohren, Kiefer, Beine, Wurzel))
- [x] Löst eine Bewegung eine andere ab (zum Beispiel Streicheln während des Kauens oder Huf geben,
  während das Pferd zur Krippe schaut), geht sie ohne Sprung in die neue über (SRT-Regel 24;
  Nachweis: Unit-Test care-motion.test.js mit Grenze der Änderung je Bild). (Nachweis: care-motion.test.js A34 (drei Tests: jede Reaktion von jeder, laufende Fress-Runde, Huf an der Krippe))
- [x] Bei allen Pflege-Bewegungen außer dem Huf-Geben bleiben alle vier Hufe am Boden stehen und
  rutschen nicht (SRT-Regel 24; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A16/A35 und A35)
- [x] Jede Pflege-Bewegung lässt sich jederzeit beenden. Das Pferd kehrt dann ohne Sprung ins ruhige
  Stehen zurück, sodass auch der Wechsel in die ruhige, vereinfachte Darstellung keinen Sprung zeigt
  (Regel 9, SRT-Regel 24; Nachweis: Unit-Test care-motion.test.js). (Nachweis: care-motion.test.js A36 (setCare leer, setTier calm, laufende Fress-Runde) und „the calm pose and the jaw“)
- [x] Alle Pflege-Bewegungen sehen bei Pferd und Pony stimmig aus: Kein Körperteil durchdringt ein
  anderes, und kein Gelenk knickt unnatürlich ab (Regel 12, SRT-Regel 24; Nachweis: Unit-Test care-motion.test.js mit
  Gelenkgrenzen und Bildfolgen aus dem Prüf-Skript care-motion-frames.mjs). (Nachweis: care-motion.test.js A37 (Gelenkgrenzen, Rumpf und Vorderbeine, boundingSphere, Decken-Sitz), Bildfolgen; Anmutung der Hufhaltung siehe Offene Punkte)

### Grenzen
- [x] Ein ruhig und vereinfacht dargestelltes Pferd führt keine Pflege-Bewegung aus und wendet den
  Kopf nicht zu Krippe oder Tränke. Es kostet weiter keinen Rechenaufwand je Bild (Regeln 9, 15;
  Nachweis: Unit-Tests care-motion.test.js und care-calm.test.js, dort der Zähler auf
  `stepCareMotion`). (Nachweis: care-motion.test.js A38 und care-calm.test.js (Zähler auf stepCareMotion))
- [x] Das Reitpferd bewegt sich auf dem Reitplatz wie vor diesem Ticket. Dort gibt es keine
  Pflege-Bewegungen (Regel 15, SRT-Regel 24; Nachweis: bestehende Unit-Tests der Reitbewegung und
  Smoke ride.spec.js). (Nachweis: continuity, knock, motion, pony-motion, tiers.test.js unverändert grün, ride-guard.test.js (ohne den neuen Knochen jaw, siehe Offene Punkte (b)), Smoke ride.spec.js grün)
- [x] Die grasenden Pferde der Koppel bewegen sich wie vor diesem Ticket (SRT-Regel 3; Nachweis:
  bestehende Unit-Tests von grazing.js). (Nachweis: grazing.test.js und grazing-logic.test.js unverändert grün, ride-guard.test.js „paddock guard“)

- [x] Aus STA-017 übernommen (Koordinator-Entscheid 2026-12-07): In „Aussehen/Name" (Kopf-Ziel
  `camera`) dreht das Pferd bzw. Pony den Kopf so weit zum Kind, dass Stern, Blesse und Schnippe am
  3D-Pferd in der Box zu sehen sind, in jeder Box, auch in Box 1 (Regel 11; Nachweis: Unit-Test mit
  Sichtstrahl von der Nahkamera auf die Stirn bei gedrehtem Kopf, je Box, und Smoke
  stable-appearance.spec.js). (Nachweis: care-motion.test.js A41 (Sichtstrahl je Box 1–8, Pferd und Pony, 1024×768 und 1280×800) und Smoke stable-appearance.spec.js grün)

## Offene Punkte
Stand 2026-12-07 (nach Review-Runde 3, Abhaken der Kriterien). Gemessene Zahlen stehen im PR, nicht hier.
- ~~Review: 3 Runden mit frischen Opus-Reviewern (Linsen Code, Standards, Optik). Nach Runde 3 blieben
  drei blockierende Befunde offen: die zwei unten und die fehlende Entscheidung zu den geänderten
  Tests (eigene Zeile weiter unten). Koordinator-Entscheid 2026-12-07 (Grenze von 3 Runden): alle drei
  erledigt. (1) Eine gemessene Löser-Zeit stand im Ticket-Text; sie steht jetzt nur im PR. (2) A9
  prüfte nur „> 0,12 m“ Abstand zu den Blickpunkten, was Stehen und Zeigen kaum trennt; der Test
  verlangt jetzt ≥ 0,18 m × Größenfaktor (die Mini-Spec nannte 0,3 m; diese Schwelle verfehlen Pferd
  und Pony, weil `mangerLook` nur 0,12 m über dem Heu liegt).~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-07 im Ticket-Text; `care-motion.test.js` verlangt Abstand ≥ 0,18 m × Größenfaktor; die Löser-Zeit steht nur im PR)
- ~~Nicht blockierend aus Runde 3 (für später): Beim Trinken neigt sich der Kopf auf dem Weg zum
  Wasser kurz zur Brust, bevor das Maul das Wasser erreicht.~~
  geprüft 2026-12-09: Maulhöhe und Kopfneigung (Summe der Hals- und Kopfwinkel) laufen auf dem Weg
  zum Wasser bereits monoton, ein Rückschwung ist im Modell nicht messbar; Regressionstest
  `care-motion.test.js` „on the way to the water the muzzle only sinks and the head only tilts down“
  (Pferd und Pony, aus Stand und aus Tränken-Blick). Ein verbleibender Eindruck bleibt Sache von Zoes
  Abnahme am Tablet.
- ~~Nachweise je Akzeptanzkriterium: alle Unit-Nachweise stehen in `care-motion.test.js` (Stehen,
  Zeigen, Fressen, Trinken, Erreichen, Hufe, Reaktionen, Grenzen je Bild, Durchdringen, Kopf zum
  Kind), `care-calm.test.js` (ruhige Stufe, Zähler auf `stepCareMotion`) und `care-warm.test.js` (Löser nicht im Bild); Reitpferd und Koppel
  belegen `ride-guard.test.js` und die bestehenden Tests, Layout-Invarianten die Layout-Tests aus
  STA-012/013a; Smoke über das Gate `smoke`.~~ erledigt vor 2026-12-09 (Nachweis: Information; die Unit-Nachweise liegen in `care-motion.test.js`, `care-calm.test.js`, `care-warm.test.js` und `ride-guard.test.js`)
- Nicht im Test, nur Bildfolgen im PR: Anmutung (Hufhaltung beim Huf geben: Röhrbein nicht
  waagerecht), Wiehern und Schnauben als Bild. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Kopf zum Kind (A41), Durchdringen (A17, A37): umgesetzt in `care-motion.test.js` (Sichtstrahl je
  Box 1–8, Pferd und Pony, Editor-Fläche 1024×768 und 1280×800; Rumpf, Vorderbeine, gebackenes Mesh,
  Gelenkgrenzen, `boundingSphere`, Decken-Sitz mit `fitMeter`).~~ erledigt vor 2026-12-09 (Nachweis: `care-motion.test.js`, Kopf zum Kind (A41) und Durchdringen (A17, A37))
- Offen für Zoes Abnahme am Gerät (Geschmack, nicht blockierend): Huf geben sieht beim Vorderbein
  eher nach Scharren aus (Röhrbein hängt nach vorn statt waagerecht nach hinten); beim Trinken zeigt
  sich eine Falte am Halsansatz vor der Schulter (Pferd); das Kauen ist im Nahbild klein; das
  Stupsen zeigt sich im Seitenbild als Nicken. (Teil a, die Hufhaltung beim Huf geben, wird nach SRT-018 im Code behoben; Teil b ist Geschmack) – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Koordinator-Entscheid 2026-12-07: Die Änderungen an `ride-guard.test.js` (summiert den neuen,
  festen Knochen `jaw` nicht mit) und `stable-horses.test.js` (Dauer von `emote` > 0 statt des
  Platzhalters 0) bleiben, obwohl die Mini-Spec sie ausschloss. `jaw` ist neu und beim Reiten fest,
  und die 0 war ausdrücklich ein Platzhalter bis zu diesem Ticket. Alle früheren Knochen bleiben
  festgenagelt.~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-07; `ride-guard.test.js` überspringt den Knochen `jaw`)
- ~~Offen für Zoes Abnahme am Gerät: „Kopf zur Tränke" liest sich im Nahbild, besonders beim Pony,
  eher als „schaut zur Wand oder zum Heu" denn als „durstig" (der Blickpunkt liegt 0,55 m über dem
  Wasser); falls geändert: kleineres `up` (etwa 0,35 m) und etwas weniger `ahead`, dabei der Test
  „Kopf bleibt sichtbar" (≥ 15 %) halten.~~
  erledigt 2026-12-09 (Nachweis: `LOOK_TROUGH_M` in `care-rig.js` jetzt `up` 0,35 und `ahead` 0,25; `care-motion.test.js`, darunter „Kopf bleibt sichtbar“ ≥ 15 %, grün).
- Offen: Die Zeit des kalten Lösers beim Bau des ersten Pferds einer Größe auf dem Tablet messen
  (Messung in Node siehe PR). Falls sichtbar ruckelt: beide Größen beim Bau der Stall-Szene vorab lösen oder
  die Winkel als Konstanten mit Gleichheits-Test ausliefern. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Abweichungen von der Mini-Spec: siehe `docs/specs/pferdestall/STA-011-pflege-bewegung.md`
  (Abschnitt „Abweichungen der Umsetzung").~~ erledigt vor 2026-12-09 (Nachweis: Information; Abschnitt „Abweichungen der Umsetzung“ in `docs/specs/pferdestall/STA-011-pflege-bewegung.md`)

## Links
- Konzept: [../concept.md](../concept.md) Regeln 9, 15, 16, 17, 18, 19, 20 (dazu 12, 21, 26)
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regeln 3, 24
  (dieses Ticket ändert sie nicht; Bezug der Akzeptanzkriterien)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Pferd (`view3d/horse/`)", „Stall-Szene (`view3d/stable/`)" (Layout, Stellung in der
  Box, Schnittstelle des Stall-Pferds, Festlegungen zu Ruhe-Haltung, gehobenem Huf, Glanz und
  Dauer einer Reaktion, Tabelle „Darstellungs-Stufen"), „Fachlogik (domain/stable)" (Tabelle
  „Reaktionen"), „Oberfläche" (Zuordnung Reaktion zu Bewegung, Pflege-Weg mit der Dauer aus
  `emote`), „Umsetzungswellen und Datei-Ownership" (Welle 4; am Layout STA-013a, dann dieses
  Ticket, dann STA-013b; STA-014a parallel ohne Änderung am Layout), „Entscheidungen" (Krippe vor
  dem Kopf, Tränke in der hinteren Ecke der Kopfwand)
- Vorgänger: STA-005 (Pferde-Darstellung mit Haken), STA-009 (Pony-Körperbau), STA-010
  (Pflege-Optik: Glanz; voriges Glied der Kette), STA-012 (Stall-Szene: Platz des Pferdes je Größe,
  Lage von Krippe und Tränke), STA-013a (Pferde in den Boxen, Ruhe-Haltung als Werte, voriges
  Glied am Layout)
- Darf parallel laufen: Rest der Welle 3 nach STA-013a (STA-014a, STA-016a, STA-017, STA-021,
  STA-022a); ändert dabei nur Werte in `layout.js`
- Gleiche Welle (Welle 4): STA-013b, STA-014b, STA-016b
- Nachfolger: STA-013b (Ruhe-Haltung und Nicht-Verdecken im Bild; ändert `layout.js` nach diesem
  Ticket), STA-014b (Treffer an gedrehtem Kopf und gehobenem Huf), STA-016b (Bewegung „stupsen"
  beim Streicheln mit der Hand), STA-018, STA-019 (lässt den Huf heben und absetzen), STA-020,
  STA-022b (zufriedene Reaktion nach dem Einzug)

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: je Kriterium oben; care-motion.test.js, care-calm.test.js, care-warm.test.js, Smoke ride.spec.js und stable-appearance.spec.js; Gate full grün)
- [x] Quality Gates grün, Review ohne blocker/major (Gate full grün: lint, format, test, build, smoke; nach 3 Review-Runden die zwei letzten Befunde behoben, Koordinator-Entscheid 2026-12-07, siehe Offene Punkte)
- [x] Konzept/Doku nachgezogen (Nachweis: docs/specs/pferdestall/architecture.md „Festlegungen zur Pflege-Bewegung (STA-011)“, Mini-Spec docs/specs/pferdestall/STA-011-pflege-bewegung.md mit „Abweichungen der Umsetzung“; Konzept ohne Änderungsbedarf)
- [ ] PR/MR gemerged

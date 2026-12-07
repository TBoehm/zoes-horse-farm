---
id: STA-024
title: Abschluss – Leistung, Speicher, Gesamt-Prüfung, Doku
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-001, STA-002, STA-003, STA-004, STA-005, STA-006, STA-007, STA-008, STA-009, STA-010, STA-011, STA-012, STA-013a, STA-013b, STA-014a, STA-014b, STA-015, STA-016a, STA-016b, STA-017, STA-018, STA-019, STA-020, STA-021, STA-022a, STA-022b, STA-023, STA-025a, STA-025b]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Die Tickets STA-001 bis STA-023
bauen den Stall in Teilen. Jedes prüft seinen Teil. Offen bleibt, was sich nur am fertigen Stall
prüfen lässt: der ganze Kreis aus Reiten und Pflegen, die Bildrate auf einem echten Gerät, der
Grafikspeicher mit vollem Stall, alle Ansichten auf dem kleinsten Bildschirm und alle Grenzfälle des
Konzepts.

Welle 6 laut Architektur, letztes Ticket von Release 3. Für das Kind unsichtbar: Es kommt keine neue
Funktion dazu. Der Stall ist danach als Ganzes geprüft und wird mit Release 3 vollständig
ausgeliefert.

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
als Ablauf, Zeichen am Menüeintrag). Release 2 lief mit reduziertem Verhalten (Architektur „Release
2 – reduziertes Verhalten"); dieses Ticket weist nach, dass jede Einschränkung von dort im Endstand
aufgehoben ist.

Ist (nach STA-001 bis STA-023 mit den Teilen a und b):
- Der Stall ist vollständig bedienbar. Budgets (Dreiecke, Draw Calls) und Speicher-Abschätzung sind
  je Baustein per Test abgesichert (STA-004, STA-005, STA-012) und mit acht echten Pferden
  nachgewiesen (STA-013). Decke, Sattel und Zaum gehen dabei mit einem festen Ansatz ein, einem
  benannten Wert aus STA-012. Ihre echten Kennzahlen liegen seit STA-010 vor; gerechnet hat damit
  noch niemand.
- Die Prüf-Seite des Stalls (aus STA-013) zeigt je Grafikstufe einen festen Beispiel-Bestand: 8
  belegte Boxen, Pferde und Ponys, alle sieben Fellfarben, ein Pferd mit allen offenen Bedürfnissen
  (Schmutz, Schweiß, leere Krippe, wenig Wasser), ein Pferd mit Decke, eine schmutzige und eine
  ausgemistete Box. Sie fährt eine feste Tour: Gasse von Box 1 bis Box 8, Nahansicht eines Pferdes
  und eines Ponys, Trockenführen, Abspritzen mit Trocknen, Einzug in eine dafür frei gemachte Box,
  Satteln. Messwerte zeigt sie noch nicht, und Putzen kommt in der Tour nicht vor.
- Die Smoke-Tests des Stalls liegen je Ticket in einer eigenen Datei
  (`tests/smoke/stable.spec.js` von STA-016, `tests/smoke/stable-<thema>.spec.js` der übrigen
  Tickets). Keine prüft den Stall über alle Teile hinweg.
- Die Bildrate wurde nur im Container mit Software-Rendering gesehen. Regel 9 verlangt im Mittel
  mindestens 50 fps auf der beim Reiten automatisch erreichten Stufe; das lässt sich nur am Gerät
  messen.
- Jedes Ticket hat den kleinsten Bildschirm nur mit seinem eigenen Teil geprüft. Ergebnisanzeige und
  Pausemenü haben aus zwei Tickets neue Elemente bekommen („Zum Stall" aus STA-021, Zeilen für neue
  Pferde aus STA-022); zusammen hat sie noch niemand geprüft.
- Der Verlust der 3D-Darstellung ist je Ticket geprüft (STA-004, STA-016, STA-020, STA-021,
  STA-022), aber nicht über alle Ansichten des fertigen Stalls.
- README, Projektregeln und die Architektur des Springreiten-Trainers beschreiben den Stall noch
  nicht vollständig. Die Stellen des SRT-Konzepts wurden von den einzelnen Tickets angepasst; ein
  Abgleich gegen die ganze Liste fehlt. Mehrere Regeln haben mehrere Tickets nacheinander geändert,
  jedes nur die Sätze zu seinem Verhalten (SRT-Regeln 4, 24, 35, 43, 48, 53, 54).

Datei-Ownership laut Architektur:
- `src/adapters/platform/render-harness.js` hat STA-013a angelegt und STA-013b ergänzt; dieses
  Ticket ergänzt sie.
- Den Testhaken (`src/adapters/platform/test-hooks.js`) haben nacheinander STA-004 (`gpuMemory()`,
  Zugang zum Szenenwechsel), STA-025a (`stable()` mit `assets`), STA-013a (Einstieg
  `harness=stable`: startet `render-harness.js` statt des Startbildschirms), STA-016a (`stable()`
  ohne `spots`, `stableEnter()`, `stableUnavailable()`) und STA-016b (Feld `spots` und
  `stableTestSelection()`) geändert. Dieses Ticket
  ändert ihn nicht; `src/main.js` bleibt für die Prüf-Seite unverändert.
- `stable-budget.test.js` hat STA-012 angelegt; dieses Ticket ergänzt den Test.
- Dieses Ticket legt eine eigene Smoke-Datei an. Die Smoke-Dateien der übrigen Tickets bleiben
  unverändert (Ausnahme `stable-harness.spec.js`, siehe Scope).
- Welle 6 hat nur dieses Ticket; es gibt keine parallele Änderung.

## Ziel
Der fertige Stall ist als Ganzes nachgewiesen: Der Kreis aus Reiten, Pflegen und wieder Reiten läuft
fehlerfrei, der Stall läuft flüssig und sparsam, alle Grenzfälle des Konzepts verhalten sich wie
beschrieben, und die Dokumentation stimmt.

## Scope
- In:
  - Regel 9: Bildrate im Stall auf der automatisch erreichten Stufe, Grafikspeicher (nie
    gleichzeitig mit dem Reitplatz, nicht mehr als der Reitplatz je Stufe), Grafikstufe im Stall.
  - Regel 10: Absturzschutz und Verlust der 3D-Darstellung in allen Ansichten des fertigen Stalls,
    auch während der Stall geladen wird, während Trockenführen und Abspritzen, während eines
    Einzugs, in den Stall-Tipps und in der Wahl nach „Reiten" (Pferd danach weiter gesattelt und
    ohne sichtbare Decke).
  - Regel 36: Größen und freie Flächen in allen Ansichten des Stalls; dazu Ergebnisanzeige und
    Pausemenü mit allen neuen Elementen zusammen.
  - Regeln 6, 11, 15, 21, 22, 28 (als Sicht-Prüfung): Schnittansicht der Nahansicht, Fellfarben,
    Krippe und Tränke, Zustände der Box, Decke und Sattel. Die Sicht-Prüfung nutzt den festen
    Beispiel-Bestand der Prüf-Seite aus STA-013.
  - Alle Grenzfälle des Konzepts, geprüft am fertigen Spiel.
  - Nicht-Ziele als Prüfung: kein Bedürfnis-Verfall über echte Zeit; keine Erinnerungen oder
    Benachrichtigungen, kein Hinweis außerhalb des Stalls auf unversorgte Pferde, keine Tages- oder
    Serien-Zählung (Prüfung per Suche im Code und im Durchlauf); kein Einfluss der Pflege auf das
    Reiten.
  - Module laut Architektur (Abschnitte „Oberfläche", „Tests"):
    - `src/adapters/platform/render-harness.js` (von STA-013 angelegt): Die feste Tour je
      Grafikstufe aus STA-013 (`?testhooks&harness=stable&level=…`) wird um Putzen ergänzt. Je
      Ansicht zeigt sie Messwerte: Bildrate, Bildzeit, Draw Calls, Dreiecke, Speicher-Abschätzung
      (`estimateStableMB`). Der feste Beispiel-Bestand aus STA-013 bleibt unverändert; er enthält
      schon alles für die Sicht-Prüfung (beide Größen, alle sieben Fellfarben, alle offenen
      Bedürfnisse, Decke, schmutzige und ausgemistete Box). Der Einstieg `harness=stable` im
      Testhaken (STA-013) bleibt unverändert.
    - Eigene Smoke-Datei `tests/smoke/stable-overall.spec.js`: Gesamt-Ablauf, Grenzfälle, 568 × 320
      Pixel in allen Ansichten (auch Ergebnisanzeige und Pausemenü), Verlust der 3D-Darstellung je
      Ansicht (in der Wahl nach „Reiten" samt Sattel und Decke), zehn Szenenwechsel über
      `__zhfTest.gpuMemory()` (STA-004). Zustand über `__zhfTest.stable()` (STA-016): Ansicht,
      Box, offene Auswahl, gewähltes Werkzeug oder Futter, laufender Ablauf, Verlust (`lost`),
      Stufe (`level`), je Pferd offene Bedürfnisse, `saddled`, `blanketVisible` und `wet`, Lage der
      Körperstellen und der Buttons. Der Test wartet auf `settled` statt auf feste Zeiten. Im
      Durchlauf meldet er jede Anfrage nach der Erlaubnis für Benachrichtigungen als Fehler.
      `tests/smoke/stable.spec.js` (STA-016) und die Smoke-Dateien der übrigen Tickets bleiben
      unverändert. `tests/smoke/stable-harness.spec.js` (STA-013) passt dieses Ticket nur an, wenn
      die ergänzte Tour sie bricht.
    - `src/adapters/view3d/stable/stable-budget.test.js` (aus STA-012): Budgets und Speicher mit
      vollem Stall (8 Pferde, Pferd und Pony gemischt). Der Test rechnet Decke, Sattel und Zaum
      jetzt mit den echten Kennzahlen aus STA-010 statt mit dem festen Ansatz (benannter Wert aus
      STA-012, mit dem auch STA-013 gezählt hat). Die Abweichung zum Ansatz wird im PR genannt.
    - Test der Ritt-Sitzung (`src/application/ride-session.js`) mit fester Eingabefolge, festem
      `rng` und fester `clock`: gleiche Ergebnisse mit offenen Bedürfnissen und ganz versorgt.
  - Sicht-Prüfung: `tests/smoke/stable-overall.spec.js` fährt die Tour je Stufe mit dem
    Beispiel-Bestand aus STA-013 und legt je Ansicht ein Bild als Anhang des Testlaufs ab. Was sich
    am Zustand ablesen lässt (Größe, Lage in der Box, Darstellung je Pferd, Decke, Vorderwand,
    Verdeckung von Krippe und Tränke), prüft der Smoke über `__zhfTest.stable()` und `debugState`
    selbst; die Bilder belegen, was nur im Bild zu sehen ist.
  - Messprotokoll der Geräte-Messung, dem PR beigelegt. Ist kein Tablet verfügbar, wird die
    fehlende Messung im PR benannt und ein Folge-Ticket (Messung am Tablet) angelegt; bis dahin
    sichern Budgets und Speicher-Tests die Regel ab (Architektur, Abschnitt „Tests").
  - Doku nachziehen: `README.md` (Stall, Prüf-Seite unter „Auf echten Geräten testen",
    Speicherstand), `CLAUDE.md` (Schichten-Übersicht nennt den Stall),
    `docs/specs/springreiten-trainer/architecture.md` (Engine mit Szenen-Slots, Spielstand und
    Migration, Bedienungs-Tipps mit Abschnitten, Stall-Atmosphäre, Speicher-Abschätzung).
  - Abgleich: Jede Zeile der Liste „Auswirkungen auf den Springreiten-Trainer" des Stall-Konzepts
    wird gegen den Endstand von `docs/features/springreiten-trainer/concept.md` geprüft und ist
    dort vollständig umgesetzt: die beiden Nicht-Ziele, jede genannte Regel mit allen genannten
    Teilen und der Verweis auf „Reiteinheit" und „reine Reitzeit" bei den Begriffen (STA-008; der
    Begriff „Ritt" bleibt unverändert). Bei Regeln, die mehrere Tickets nacheinander geändert
    haben (SRT-Regeln 4, 24, 35, 43, 48, 53, 54), stehen im Endstand die Sätze aller beteiligten
    Tickets. Fehlt eine Stelle oder ein Teil, wird er hier nachgezogen.
  - Prüf-Skript `scripts/check-stable-docs.mjs` (Node, ohne Abhängigkeiten, Aufruf
    `node scripts/check-stable-docs.mjs`, Exit-Code ungleich 0 bei einem Fehler) für die Doku:
    - Tabelle „Release 2 – reduziertes Verhalten" der Architektur: Jedes Ticket in der Spalte
      „Aufgehoben durch" hat im Kopf seiner Ticket-Datei `status: done`.
    - Liste „Auswirkungen auf den Springreiten-Trainer": Zu jeder Zeile steht im Skript eine
      Prüfliste mit der genannten SRT-Regel bzw. dem Nicht-Ziel und je beteiligtem Ticket einem
      Kernsatz, den das Ticket dort eingefügt hat. Das Skript prüft, dass jede Regel bzw. jedes
      Nicht-Ziel im SRT-Konzept vorhanden ist, auf das Stall-Konzept verweist und jeden Kernsatz
      enthält. So belegt es auch die Regeln, die mehrere Tickets nacheinander geändert haben.
    - Begriffe des SRT-Konzepts: Der Verweis auf „Reiteinheit" und „reine Reitzeit" im
      Stall-Konzept ist vorhanden; der Text des Begriffs „Ritt" ist gleich dem Stand vor STA-001
      (im Skript hinterlegt).
    - Verweise zwischen beiden Konzepten (Regel-Nummern und Abschnitte) zeigen auf vorhandene
      Regeln und Abschnitte.
    - `README.md`, `CLAUDE.md` und die SRT-Architektur nennen den Stall an den im Scope genannten
      Stellen (je Stelle ein Stichwort im Skript).
    - Suche im Code (Nicht-Ziele, Review-Runde 2 der Umplanung): In `src/` kommen `Notification`,
      `requestPermission`, `showNotification` und `PushManager` nicht vor, und in `src/domain/` und
      `src/application/` gibt es keine Zählung von Tagen oder Serien (Stichwörter wie `streak`,
      `getDay`, `getDate`, `toDateString`). Ein Treffer ist ein Fehler.
- Out:
  - Neue Funktionen. Jedes Verhalten gehört seinem Ticket (STA-001 bis STA-023), z. B. die
    Hinweis-Ebene (STA-016), das Ende eines Ablaufs bei Verlust der 3D-Darstellung (STA-020), der
    Sattel nach einer Wiederherstellung in der Wahl nach „Reiten" (STA-021) und der Einzug bei
    Verlust (STA-022).
  - Fehler, die die Gesamt-Prüfung findet: Sie werden in dem Modul behoben, dem sie gehören, und
    beim Ticket vermerkt, dessen Regel verletzt war.
  - Die Prüf-Seite mit festem Beispiel-Bestand und fester Tour ohne Messwerte und ohne Putzen
    (Regel 9): STA-013.
  - Die Messung am Tablet selbst, falls kein Gerät verfügbar ist: Folge-Ticket (siehe In).
  - Messung auf weiteren Geräten als dem verfügbaren Tablet.
  - Nativer Port.

## Design (SSoT)
Kein UI. Dieses Ticket baut keine neue Oberfläche für das Kind; die Prüf-Seite des Stalls ist ein
Werkzeug für Messung und Sicht-Prüfung und nur mit Test-Parameter erreichbar.

## Akzeptanzkriterien
Jedes Kriterium nennt seinen Nachweis (Review-Runde 2 der Umplanung, 2026-12-06). Die
Sicht-Prüfung nutzt die Bilder je Ansicht und Stufe, die Smoke stable-overall.spec.js aus der Tour
der Prüf-Seite ablegt. Gemessene Zahlen (Budgets, Abweichung zum Ansatz, Geräte-Messung) stehen nur
im PR, nicht im Ticket.

### Gesamt-Ablauf
- [ ] Der vollständige Kreis läuft ohne Fehlermeldung und ohne Hänger durch: einen Parcours-Ritt
  beenden, „Zum Stall", in der Nahansicht alle vier Bedürfnisse erfüllen (Heu geben, Wasser
  auffüllen, mit allen 6 Werkzeugen putzen, trockenführen oder abspritzen), danach „Reiten" und
  erneut reiten (Regeln 14, 18, 19, 22, 28, 29; Nachweis: Smoke stable-overall.spec.js).
- [ ] In diesem Ablauf hat das Pferd nach dem Ritt alle vier Bedürfnisse offen und eine schmutzige
  Box. Nach dem letzten erfüllten Bedürfnis reagiert es zufrieden, die Nahansicht zeigt kein
  Bedürfnis-Symbol mehr, und der Versorgt-Zähler ist um genau 1 gestiegen (Regeln 14, 17, 24;
  Nachweis: Smoke stable-overall.spec.js).
- [ ] Im Endstand verdeckt der Stall kein Bedürfnis: Alle vier Auswahlen melden `available: true`,
  und nach dem Ritt zeigt die Nahansicht jedes offene Bedürfnis mit Symbol, leere Krippe, wenig
  Wasser, Schmutz und Schweiß am Fell und die schmutzige Box; `stable()` meldet `horses[].shown`
  gleich `horses[].open` (Anzeige-Regel R38 aus „Release 2 – reduziertes Verhalten" aufgehoben,
  Koordinator-Entscheid 2026-12-07; Nachweis: Smoke stable-overall.spec.js).
- [ ] Ist das letzte erfüllte Bedürfnis „verschwitzt" (Start von Trockenführen oder Abspritzen),
  reagiert das Pferd zufrieden, sobald es wieder in seiner Box steht (Regel 17; Nachweis: Smoke
  stable-overall.spec.js).
- [ ] Der Ablauf gelingt allein mit dem Finger und ebenso allein mit Maus und Tastatur; jede
  Pflege-Aktion mit Ziehen gelingt dabei auch mit Antippen (Regel 23; Nachweis: Smoke
  stable-overall.spec.js mit Touch-Eingabe und mit Maus und Tastatur).
- [ ] Der Ablauf gelingt mit einem Pferd und mit einem Pony (Regeln 12, 13; Nachweis: Smoke
  stable-overall.spec.js mit Pferd und Pony).
- [ ] Ein neues Pferd lässt sich vollständig verdienen und reiten: Parcours 1 beenden, Ankündigung
  in der Ergebnisanzeige, Zeichen am Menüeintrag „Stall", Einzug in Box 2 beim Öffnen des Stalls,
  „Aussehen/Name" mit „Weiter", danach mit diesem Pferd über „Reiten" reiten (Regeln 8, 25, 26, 28;
  Nachweis: Smoke stable-overall.spec.js).
- [ ] Beim allerersten Öffnen des Stalls mit einem anstehenden Einzug erscheinen in dieser
  Reihenfolge: der Abschnitt „Stall" der Bedienungs-Tipps, der Einzug, „Aussehen/Name" mit „Weiter"
  und das Ziel des Einstiegs (Regeln 8, 26, 37; Nachweis: Smoke stable-overall.spec.js).

### Kein Verfall über Zeit, keine Erinnerungen, kein Einfluss auf das Reiten
- [ ] Vergangene Zeit ändert nichts (Nicht-Ziel des Konzepts): Wird das Datum des Geräts um mehrere
  Tage vorgestellt und die App neu geöffnet, sind bei allen Pferden Bedürfnisse, gegebene Extras,
  Zustand der Box und Decke unverändert (Regel 14; Nachweis: Smoke stable-overall.spec.js mit
  vorgestelltem Datum des Geräts).
- [ ] Das Spiel erinnert nie an den Stall (Nicht-Ziel des Konzepts): Es fragt nicht nach der
  Erlaubnis für Benachrichtigungen und schickt keine, weder bei geöffneter noch bei geschlossener
  App (Regeln 14, 15; Nachweis: Prüf-Skript check-stable-docs.mjs mit der Suche im Code nach
  Benachrichtigungen und Smoke stable-overall.spec.js, der im Durchlauf jede Anfrage nach der
  Erlaubnis für Benachrichtigungen als Fehler meldet).
- [ ] Außerhalb des Stalls weist nichts auf unversorgte Pferde hin (Nicht-Ziel des Konzepts): Mit
  vier offenen Bedürfnissen und schmutziger Box zeigen Hauptmenü, Parcours-Auswahl, Vorstart, Ritt,
  Pausemenü und Ergebnisanzeige weder ein Symbol noch einen Text dazu. Der Menüeintrag „Stall" trägt
  ein Zeichen nur, solange ein Einzug ansteht (Regeln 15, 26; Nachweis: Smoke
  stable-overall.spec.js).
- [ ] Es gibt keine Tages- und keine Serien-Zählung (Nicht-Ziel des Konzepts): Nichts im Spiel hängt
  davon ab, an welchen oder an wie vielen Tagen gespielt wurde, und keine Anzeige nennt Tage oder
  Serien (Regeln 14, 25; Nachweis: Prüf-Skript check-stable-docs.mjs mit der Suche im Code nach
  Tages- und Serien-Zählung und Smoke stable-overall.spec.js mit vorgestelltem Datum des Geräts).
- [ ] Pflege beeinflusst das Reiten nicht (Nicht-Ziel des Konzepts): Dasselbe Pferd liefert mit vier
  offenen Bedürfnissen und ganz versorgt bei gleichen Eingaben dieselben Sprung-Ergebnisse, Zeiten
  und Fehlerpunkte. Geprüft mit fester Eingabefolge, festem Zufall und fester Uhr, einmal mit
  offenen Bedürfnissen und einmal versorgt; die Ergebnisse sind identisch (Regel 16; Nachweis:
  Unit-Test ride-session.test.js).

### Grenzfälle des Konzepts
- [ ] Spielstand ohne Pferdenamen: Das Startpferd heißt wie bisher „Blitz" bzw. „Flash", und die
  Namensfrage erscheint beim Start wie bisher (Regel 3, SRT-Regel 43; Nachweis: Smoke
  stable-overall.spec.js mit vorbereitetem Spielstand).
- [ ] Alle 8 Boxen belegt: Sind alle Bedingungen erfüllt und alle Einzüge erfolgt, gibt es keine
  freie Box mehr; jede Bedingung hat genau ein Pferd gebracht (Regel 25; Nachweis: Smoke
  stable-overall.spec.js).
- [ ] Zwei Bedingungen gleichzeitig erfüllt (im selben Ritt): Beide Pferde ziehen beim nächsten
  Öffnen des Stalls ein, nacheinander, in Reihenfolge der Box-Nummer (Regeln 8, 25; Nachweis: Smoke
  stable-overall.spec.js).
- [ ] Bedingung im freien Modus erfüllt (z. B. 3. Auszeichnung durch „Springmaus"): kurze
  Einblendung ohne Unterbrechung; der Einzug findet beim nächsten Öffnen des Stalls statt (Regel 26;
  Nachweis: Smoke stable-overall.spec.js).
- [ ] Bedingung in der Nahansicht erfüllt (5. bzw. 15. Versorgung): kurze Einblendung; der Einzug
  findet beim Wechsel in die Gasse statt (Regeln 8, 24, 26; Nachweis: Smoke stable-overall.spec.js).
- [ ] App während des Reitens geschlossen oder neu geladen: Bedürfnisse, die schon entstanden sind,
  bleiben; sonst ändert sich nichts (Regel 14; Nachweis: Smoke stable-overall.spec.js mit Neuladen
  der Seite während des Ritts).
- [ ] Pferd mit offenen Bedürfnissen wird erneut geritten: Entstehen erneut Bedürfnisse, sind wieder
  alle vier offen; der Versorgt-Zähler ändert sich dadurch nicht (Regeln 14, 24; Nachweis: Smoke
  stable-overall.spec.js).
- [ ] Pflege abgebrochen: Verlässt das Kind den Stall mitten im Putzen oder schließt die App, bleibt
  der erreichte Zustand gespeichert; fertige Werkzeuge und Körperstellen sind beim nächsten Besuch
  noch fertig (Regel 32; Nachweis: Smoke stable-overall.spec.js mit Neuladen der Seite).
- [ ] Trockenführen oder Abspritzen vorzeitig beendet oder App dabei geschlossen: „verschwitzt"
  bleibt erfüllt, und das Pferd steht in seiner Box (Regel 22; Nachweis: Smoke
  stable-overall.spec.js mit Neuladen der Seite).
- [ ] Nur ein Pferd im Stall: Beide Pfeile der Nahansicht sind ausgegraut und ohne Wirkung (Regel 6;
  Nachweis: Smoke stable-overall.spec.js).
- [ ] Speichern nicht möglich: Der Stall funktioniert in der Sitzung weiter (Pflege,
  Versorgt-Zähler, Einzug, Wahl des Pferdes); der Hinweis erscheint wie bisher einmal je Sitzung
  (SRT-Regel 46; Nachweis: Smoke stable-overall.spec.js mit gesperrtem Speicher).
- [ ] Kein 3D möglich: Beim App-Start erscheint wie bisher der kindgerechte Hinweis statt der ganzen
  App, also auch statt des Stalls (SRT-Regel 7; Nachweis: Smoke stable-overall.spec.js mit
  gesperrtem WebGL).
- [ ] Offline: Nach dem ersten vollständigen Laden funktioniert ohne Internetverbindung alles: Stall
  öffnen, pflegen, Einzug, Reiten aus dem Stall und „Zum Stall" (SRT-Regel 5; Nachweis: Smoke
  stable-overall.spec.js im Offline-Modus des Browsers).

### Leistung und Grafikspeicher
- [ ] Die Prüf-Seite des Stalls fährt auf jeder der drei Grafikstufen eine feste Tour mit ihrem
  festen Beispiel-Bestand (8 belegte Boxen, Pferde und Ponys gemischt): Gasse entlang aller 8 Boxen,
  Nahansicht von Pferd und Pony, Putzen, Trockenführen, Abspritzen, Einzug und Satteln. Je Ansicht
  zeigt sie Bildrate, Bildzeit, Draw Calls, Dreiecke und die Speicher-Abschätzung (Regel 9;
  Nachweis: Smoke stable-harness.spec.js).
- [ ] Auf jeder Stufe bleiben die Messwerte der Tour innerhalb der Budgets der Architektur für
  Dreiecke und Draw Calls (Regel 9; Nachweis: Unit-Test stable-budget.test.js und Smoke
  stable-harness.spec.js).
- [ ] Mit 8 belegten Boxen, Pferde und Ponys gemischt, braucht der Stall laut Speicher-Abschätzung
  auf keiner Stufe mehr Grafikspeicher als der Reitplatz auf derselben Stufe. Das gilt auch, nachdem
  eine Stufe an die vorsichtige Grenze des Geräts angepasst wurde (Regel 9, SRT-Regel 4; Nachweis:
  Unit-Test stable-budget.test.js und Smoke stable-harness.spec.js).
- [ ] Aus STA-025a übernommen (Koordinator-Entscheid 2026-12-06): Die Prüf-Seite kennt den
  Parameter shot (feste Kamera aus der Kamera-Tabelle von STA-025a). Je Stufe und je fester Kamera,
  mit geladenen und mit blockierten Medien, gilt: Im Messbild A „Stall ohne Pferde" liegen die
  gezeichneten Dreiecke höchstens bei der statischen Dreiecks-Obergrenze der Stufe, im Messbild B
  die Draw Calls höchstens bei der Draw-Call-Obergrenze der Stufe und im Bild mit dem
  Beispiel-Bestand die Dreiecke höchstens bei der Dreiecks-Obergrenze der Stufe (Obergrenzen aus
  STABLE_LIMITS der Architektur). Dreiecke in A, Draw Calls in B und Shader-Programme sind mit
  blockierten Medien gleich wie mit geladenen (Regeln 9, 10; Nachweis: Smoke
  stable-harness.spec.js mit shot je Stufe und Kamera).
- [ ] Aus STA-025b übernommen (Koordinator-Entscheid 2026-12-06): Die Prüfung je fester Kamera
  (Parameter shot) und Stufe aus dem vorigen Kriterium läuft mit allen Dekor-Teilen aus STA-025b,
  mit geladenen und mit blockierten Medien. Zusätzlich liegt die Zahl der Shader-Programme je
  Kamera auf „Niedrig" höchstens beim Ausgangswert aus STA-025a und auf „Mittel" und „Hoch"
  höchstens bei diesem Ausgangswert + 1; die Werte von STA-025b stehen im Anhang
  docs/specs/pferdestall/STA-025-messwerte.md (Regeln 9, 10; Nachweis: Smoke
  stable-harness.spec.js mit shot je Stufe und Kamera; Smoke stable-details.spec.js aus STA-025b
  bleibt grün).
- [ ] Die Obergrenze für Dreiecke und die Speicher-Abschätzung des vollen Stalls sind mit den echten
  Kennzahlen von Decke, Sattel und Zaum gerechnet statt mit dem festen Ansatz. Auch damit bleibt der
  Stall auf jeder Stufe innerhalb der Obergrenzen der Architektur und braucht nicht mehr
  Grafikspeicher als der Reitplatz (Regel 9; Nachweis: Unit-Test stable-budget.test.js).
- [ ] Die Abweichung zwischen den echten Kennzahlen von Decke, Sattel und Zaum und dem festen Ansatz
  ist im PR in Zahlen genannt (Regel 9; Nachweis: Unit-Test stable-budget.test.js rechnet beide
  Werte; die Abweichung in Zahlen steht im PR).
- [ ] Stall und Reitplatz liegen nie gleichzeitig im Grafikspeicher: Nach jedem Wechsel sind von der
  verlassenen Szene keine Geometrien und Texturen mehr im Grafikspeicher. Das gilt für jeden Weg in
  den Stall (Hauptmenü, „Zum Stall", „Zurück" aus der Parcours-Auswahl) und jeden Weg hinaus
  (Hauptmenü, „Freier Modus", „Parcours") (Regel 9; Nachweis: Smoke stable-overall.spec.js über
  gpuMemory im Testhaken).
- [ ] Zehn Wechsel hin und her zwischen Reiten und Stall lassen den Grafikspeicher nicht wachsen:
  Nach dem zehnten Wechsel liegen nicht mehr Geometrien und Texturen im Grafikspeicher als nach dem
  ersten (Regel 9; Nachweis: Smoke stable-overall.spec.js über gpuMemory im Testhaken).
- [ ] Der Stall nutzt die beim Reiten erreichte bzw. eingestellte Grafikstufe. Nach einem
  Stallbesuch ist die Stufe dieselbe wie davor, egal wie lange er dauert, mit „Automatisch" und mit
  manuell gewählter Stufe, sofern im Stall die 3D-Darstellung nicht verloren ging (dann Regel 10)
  (Regel 9; Nachweis: Smoke stable-overall.spec.js über level im Testhaken).
- [ ] Ist die Bildraten-Anzeige eingeschaltet, zeigt sie die Bildrate in jeder Ansicht des Stalls
  (Regel 9; Nachweis: Smoke stable-overall.spec.js).
- [ ] Geräte-Messung: Ein Messprotokoll mit Gerät, Browser, Stufe und den Messwerten je Ansicht
  liegt vor und belegt, dass der Stall auf einem echten Tablet auf der beim Reiten automatisch
  erreichten Stufe über die Tour im Mittel mindestens 50 fps erreicht. Oder die fehlende Messung ist
  im PR benannt, und ein Folge-Ticket (Messung am Tablet) ist angelegt (Regel 9, SRT-Regel 3;
  Nachweis: Messprotokoll im PR bzw. Folge-Ticket).
- [ ] Nach einem Stallbesuch laufen Parcours und freier Modus wie davor: Der Reitplatz erscheint
  vollständig auf der Stufe, die nach dem Stallbesuch gilt, und Automatik, Stufenwechsel und
  Absturzschutz verhalten sich beim Reiten wie bisher (Regel 9, SRT-Regel 4; Nachweis: Smoke
  stable-overall.spec.js).

### Absturzschutz
- [ ] Geht die 3D-Darstellung im Stall verloren, erscheint die Hinweis-Ebene über dem Stall, nach
  Zeitablauf mit „Bitte lade die Seite neu" und Button. Das gilt in Gasse, Nahansicht, bei offener
  Auswahl, während Trockenführen und Abspritzen, während eines Einzugs, in den Stall-Tipps, in
  „Aussehen/Name" und in der Wahl nach „Reiten" (Regel 10; Nachweis: Smoke stable-overall.spec.js).
- [ ] Geht die 3D-Darstellung verloren, während der Stall geladen wird, erscheint dieselbe
  Hinweis-Ebene. Kommt die Darstellung zurück, öffnet sich der Stall wie sonst; das gilt für alle
  drei Einstiege (Regeln 8, 10; Nachweis: Smoke stable-overall.spec.js).
- [ ] Nach der Wiederherstellung ist der Stall im selben Zustand weiter bedienbar: dieselbe Ansicht,
  dieselbe Box, dieselbe offene Auswahl, dasselbe gewählte Werkzeug oder Futter; Bedürfnisse und
  Putz-Fortschritt sind unverändert; in der Wahl nach „Reiten" steht das Pferd weiter gesattelt und
  ohne sichtbare Decke. Anders ist es nur bei einem laufenden Ablauf und einem laufenden Einzug (die
  beiden nächsten Kriterien) (Regeln 10, 28; Nachweis: Smoke stable-overall.spec.js).
- [ ] Geht die 3D-Darstellung während Trockenführen oder Abspritzen verloren, endet der Ablauf wie
  mit „Zurück": Nach der Wiederherstellung steht das Pferd in seiner Box, die Auswahl ist
  geschlossen, und „verschwitzt" bleibt erfüllt (Regeln 10, 22; Nachweis: Smoke
  stable-overall.spec.js).
- [ ] Geht die 3D-Darstellung während eines Einzugs verloren, gilt der Einzug als abgeschlossen:
  Nach der Wiederherstellung steht das Pferd in seiner Box, Krippe und Tränke der Box sind gefüllt,
  es folgt „Aussehen/Name" mit „Weiter", und der Einzug wiederholt sich nicht (Regeln 10, 15, 26,
  27; Nachweis: Smoke stable-overall.spec.js).
- [ ] Die Folgen für die Grafikstufe sind dieselben wie beim Reiten: Mit „Automatisch" gilt danach
  „Niedrig" (gespeichert). Bei manuell gewählter Stufe über „Niedrig" zeigt die Hinweis-Ebene
  zusätzlich den Hinweis, die Grafik niedriger zu stellen. Ein Verlust im Hintergrund oder kurz nach
  der Rückkehr zählt nicht (Regel 10, SRT-Regel 4; Nachweis: Smoke stable-overall.spec.js).
- [ ] Der Absturzschutz gilt im Stall wie beim Reiten: Wird das Spiel im Stall unerwartet beendet,
  zählt das beim nächsten Start wie ein Verlust der 3D-Darstellung; ein normales Schließen zählt
  nicht (Regel 10, SRT-Regel 4; Nachweis: Unit-Test crash-guard.test.js und Smoke
  stable-overall.spec.js).

### Größen in allen Ansichten
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat ist in keiner Ansicht des Stalls ein Button
  verdeckt, abgeschnitten oder nur durch Scrollen erreichbar: Gasse, Nahansicht, die vier Auswahlen,
  Wahl nach „Reiten", Abschnitt „Stall" der Tipps und Hinweis-Ebene. Geprüft bei 568 × 320 Pixeln,
  bei einer Tablet-Größe und bei einer PC-Größe (Regel 36; Nachweis: Smoke stable-overall.spec.js
  bei 568 × 320, Tablet- und PC-Größe über buttons im Testhaken).
- [ ] In „Aussehen/Name" (aus der Nahansicht und nach einem Einzug) scrollt bei kleinen Fenstern
  höchstens die Liste der Wahl-Buttons. „Zurück" bzw. „Weiter", das Namensfeld und das ganze Pferd
  bleiben bis hinunter zu 568 × 320 Pixeln sichtbar (Regel 36; Nachweis: Smoke
  stable-overall.spec.js bei 568 × 320 über buttons im Testhaken).
- [ ] Bei 568 × 320 Pixeln ist in der Ergebnisanzeige (mit neuen Auszeichnungen, zwei Zeilen für
  neue Pferde und „Zum Stall") und im Pausemenü (mit „Zum Stall") kein Button verdeckt, und keiner
  braucht Scrollen (Regel 36; Nachweis: Smoke stable-overall.spec.js bei 568 × 320 über buttons im
  Testhaken).
- [ ] In der Nahansicht und bei jeder offenen Auswahl bleiben alle 14 Körperstellen aus Regel 19,
  das Maul, die Tränke und die Box frei von Buttons, für Pferd und Pony, bis hinunter zu 568 × 320
  Pixeln (Regel 36; Nachweis: Smoke stable-overall.spec.js bei 568 × 320 über spots, anchors und
  buttons im Testhaken).
- [ ] Alle 14 Körperstellen sind in der Nahansicht bei Pferd und Pony erreichbar, ohne das Pferd zu
  drehen, auch bei 568 × 320 Pixeln (Regeln 19, 36; Nachweis: Smoke stable-overall.spec.js bei 568 ×
  320 über spots im Testhaken).
- [ ] Die sieben Buttons der Nahansicht, alle Buttons der vier Auswahlen und die Buttons „Freier
  Modus" und „Parcours" der Wahl nach „Reiten" sind mindestens 64 × 64 Pixel groß und haben
  sichtbaren Abstand; „Reiten" ist der größte der sieben (Regel 36; Nachweis: Smoke
  stable-overall.spec.js über buttons im Testhaken).
- [ ] „Zurück", „Weiter", der ?-Button, die Pfeil-Buttons und die Wahl-Buttons in „Aussehen/Name"
  sind mindestens 44 × 44 Pixel groß (Regel 36; Nachweis: Smoke stable-overall.spec.js über buttons
  im Testhaken).

### Sicht-Prüfung
- [ ] Bilder der Tour auf allen drei Stufen liegen je Ansicht vor. Sie zeigen den festen
  Beispiel-Bestand der Prüf-Seite: 8 belegte Boxen, Pferde und Ponys, alle sieben Fellfarben, ein
  Pferd mit allen offenen Bedürfnissen, ein Pferd mit Decke, eine schmutzige und eine ausgemistete
  Box (Regel 9; Nachweis: Anhänge von Smoke stable-overall.spec.js).
- [ ] Das Pony ist sichtbar kleiner und hat Pony-Merkmale; Schmutz und Schweiß sind am voll
  dargestellten Pferd erkennbar; jedes Pferd steht sichtbar in seiner Box, ohne durch Gitter, Wände
  oder Türen zu ragen (Regeln 4, 12, 15; Nachweis: Größe und Lage in der Box über debugState in
  Smoke stable-overall.spec.js, sonst die Bilder).
- [ ] In den Bildern ist jede der sieben Fellfarben als eigene Fellfarbe erkennbar: Fuchs, Brauner,
  Rappe, Schimmel, Schecke, Falbe, Palomino (Regel 11; Nachweis: Bilder aus Smoke
  stable-overall.spec.js und Sicht-Prüfung im PR).
- [ ] In den Bildern sind die drei Zustände der Box auf einen Blick zu unterscheiden: schmutzig,
  ausgemistet, sauber (Regel 21; Nachweis: Bilder aus Smoke stable-overall.spec.js und Sicht-Prüfung
  im PR).
- [ ] In den Bildern von „Niedrig" und „Mittel" ist nur das Pferd vor der Kamera bzw. in der
  Nahansicht voll dargestellt; die übrigen sind ruhig und vereinfacht und zeigen keine Bedürfnisse.
  Auf „Hoch" bewegen sich alle Pferde (Regeln 9, 15; Nachweis: Darstellung je Pferd über debugState
  in Smoke stable-overall.spec.js, dazu die Bilder).
- [ ] Schnittansicht: In den Bildern der Nahansicht von Pferd und Pony ist die Vorderwand der Box
  mit Tür ausgeblendet. Das ganze Pferd bis zu den Hufen, die Krippe und die Tränke sind frei zu
  sehen (Regel 6; Nachweis: Sichtbarkeit der Vorderwand über debugState in Smoke
  stable-overall.spec.js, dazu die Bilder).
- [ ] Krippe und Tränke sind in der Nahansicht bei 568 × 320 Pixeln, bei Tablet-Größe und bei
  PC-Größe weder vom Pferd bzw. Pony noch von Buttons, Wänden, Gittern oder der Tür verdeckt
  (Regeln 6, 36; Nachweis: Smoke stable-overall.spec.js über die Anker von Krippe und Tränke und die
  Lage der Buttons).
- [ ] Krippe und Tränke zeigen in den Bildern das Bedürfnis, auf jeder Stufe und in jeder belegten
  Box: Beim Pferd mit allen offenen Bedürfnissen ist die Krippe leer, und in der Tränke steht wenig
  Wasser. Bei den Pferden ohne Hunger und Durst liegt Heu in der Krippe, und die Tränke ist gefüllt
  (Regel 15; Nachweis: Bilder aus Smoke stable-overall.spec.js und Sicht-Prüfung im PR).
- [ ] Decke: Ein Pferd mit Decke trägt sie in den Bildern von Gasse und Nahansicht sichtbar, auch
  als ruhig dargestelltes Pferd auf „Niedrig" und „Mittel" (Regeln 9, 22; Nachweis: Feld
  blanketVisible in Smoke stable-overall.spec.js, dazu die Bilder).
- [ ] Decke und Sattel: Ein gesatteltes Pferd in der Wahl nach „Reiten" zeigt Sattel und Zaumzeug
  und keine Decke, auch wenn ihm eine Decke aufgelegt ist. Auf dem Reitplatz trägt kein Pferd eine
  Decke (Regeln 22, 28; Nachweis: Felder saddled und blanketVisible in Smoke
  stable-overall.spec.js, dazu die Bilder).

### Doku
- [ ] Jede Zeile der Tabelle „Release 2 – reduziertes Verhalten" der Architektur ist im Endstand
  aufgehoben: Das dort genannte Verhalten zeigt der Stall vollständig, so wie es die genannte Regel
  verlangt, und das Ticket, das die Einschränkung aufhebt, ist erledigt (Regeln 6, 8, 9, 15 bis 26,
  34, 36, 37; Nachweis: Prüf-Skript check-stable-docs.mjs für den Status der Tickets, für das
  Verhalten Smoke stable-overall.spec.js und die Smoke-Dateien der genannten Tickets).
- [ ] Jede Zeile der Liste „Auswirkungen auf den Springreiten-Trainer" des Stall-Konzepts ist im
  Konzept des Springreiten-Trainers vollständig umgesetzt: die beiden genannten Nicht-Ziele und jede
  genannte Regel mit allen in der Zeile genannten Teilen (SRT-Regeln 4, 9, 13, 14, 24, 35, 38, 40,
  43, 44, 48, 49, 51, 53, 54, 55, 56; Nachweis: Prüf-Skript check-stable-docs.mjs).
- [ ] Bei jeder Regel, die mehrere Tickets nacheinander geändert haben, stehen im Endstand die Sätze
  aller beteiligten Tickets; kein späteres Ticket hat einen früheren Satz entfernt (SRT-Regeln 4,
  24, 35, 43, 48, 53, 54; Nachweis: Prüf-Skript check-stable-docs.mjs).
- [ ] Das Konzept des Springreiten-Trainers nennt bei seinen Begriffen einen Verweis auf
  „Reiteinheit" und „reine Reitzeit" im Stall-Konzept; der Begriff „Ritt" ist dort unverändert
  (Regel 14; Nachweis: Prüf-Skript check-stable-docs.mjs).
- [ ] Alle Verweise zwischen beiden Konzepten (Regel-Nummern und Abschnitte) zeigen auf vorhandene
  Regeln und Abschnitte (SRT-Regeln 4, 9, 13, 14, 24, 35, 38, 40, 43, 44, 48, 49, 51, 53, 54, 55,
  56; Nachweis: Prüf-Skript check-stable-docs.mjs).
- [ ] README, Projektregeln und SRT-Architektur nennen den Stall an den im Scope genannten Stellen:
  Prüf-Seite, Speicherstand, Schichten, Szenen-Slots, Spielstand mit Migration, Bedienungs-Tipps,
  Stall-Atmosphäre und Speicher-Abschätzung (Regel 9, SRT-Regeln 4, 44, 51; Nachweis: Prüf-Skript
  check-stable-docs.mjs).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 9, 10, 36 sowie für Gesamt-Ablauf und
  Sicht-Prüfung 3, 4, 6, 8, 11 bis 19, 21 bis 29, 32, 37; Abschnitte „Nicht-Ziele", „Grenzfälle"
  (alle), „Auswirkungen auf den Springreiten-Trainer"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 3, 4, 5, 7, 43, 46 und alle Stellen aus „Auswirkungen auf den Springreiten-Trainer". Dieses
  Ticket gleicht jede Zeile der Liste gegen den Endstand ab und zieht Fehlendes nach.
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „3D" (Tabelle „Darstellungs-Stufen" mit den Budgets, Engine: Szenen-Slots),
  „Oberfläche" (Laden, Verlassen, 3D-Verlust, Testhaken mit seinen Feldern und der Reihenfolge
  seiner Besitzer, Prüf-Seite mit Beispiel-Bestand, `render-harness.js`), „Tests" (eigene
  Smoke-Datei je Ticket, Sicht-Prüfung, Bildrate), „Umsetzungswellen und Datei-Ownership"
  (SRT-Konzept: Abgleich jeder Zeile gegen den Endstand)
- SRT-Architektur:
  [../../../specs/springreiten-trainer/architecture.md](../../../specs/springreiten-trainer/architecture.md)
  (wird nachgezogen)
- Vorgänger: STA-001 bis STA-023 (alle). Besonders: STA-013 (Prüf-Seite mit Tour und
  Beispiel-Bestand, `render-harness.js`, Einstieg `harness=stable`), STA-012 (Budgets,
  Speicher-Abschätzung, fester Ansatz für Decke, Sattel und Zaum), STA-010 (echte Kennzahlen von
  Decke, Sattel und Zaum), STA-004 (Messung des Grafikspeichers im Testhaken), STA-016
  (Hinweis-Ebene, Laden und Verlassen, Testhaken des Stalls), STA-008 (Verweis auf „Reiteinheit"
  und „reine Reitzeit" im SRT-Konzept), STA-021 (Sattel nach einer Wiederherstellung in der Wahl),
  STA-022 (Einzug bei Verlust)
- Grafikstufen und Absturzschutz beim Reiten:
  [SRT-013](../../springreiten-trainer/tasks/SRT-013-web-mittel-absturz.md),
  [SRT-014](../../springreiten-trainer/tasks/SRT-014-web-automatik-hocharbeiten.md)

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
- [ ] Konzept/Doku nachgezogen; das Review des Diffs findet keinen Widerspruch zwischen beiden
  Konzepten
- [ ] PR/MR gemerged

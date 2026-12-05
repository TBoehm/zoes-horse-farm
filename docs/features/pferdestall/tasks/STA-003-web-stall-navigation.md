---
id: STA-003
title: Stall-Navigation – Ansichten, Rückwege, Einstiegs-Reihenfolge
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-001]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Leitidee 1 der Architektur: Der Stall ist ein einziger Bildschirm. Gasse, Nahansicht,
Auswahlen, „Aussehen/Name", die Wahl nach „Reiten", die Stall-Tipps und der Einzug sind Ansichten
dieses Bildschirms. Welche Ansicht auf welche Eingabe folgt, regeln die Regeln 4, 6, 7, 8, 20, 22,
26 und 28 gemeinsam. Sie greifen ineinander (Einstiegs-Reihenfolge, Einzug während eines Besuchs,
Rückweg aus der Parcours-Auswahl). Deshalb entsteht die Navigation zuerst als reine Logik, die
vollständig per Test geprüft ist; der Bildschirm stellt später nur ihren Zustand dar.

Welle laut Architektur: 1 (PR „Grundlagen").

Sichtbar für das Kind: nichts. Es gibt noch keinen Stall-Bildschirm.

## Ziel
Die gesamte Navigation des Stalls liegt als reine, geprüfte Logik vor: Ansichten, Rückwege,
Einstiegs-Reihenfolge, was gerade gewählt ist und der Rückweg aus der Parcours-Auswahl. Für das
Kind ändert sich noch nichts; der Stall-Bildschirm (STA-016) ruft diese Logik auf.

## Scope
- In:
  - Regeln 4, 6, 7, 8, 20, 22, 26, 28 als Zustandsautomat: `application/stable-flow.js`
    (`enterStable`, `reduceStable`, `SELECTION_ITEMS`). Verbindlich ist die Übergangstabelle im
    Abschnitt „stable-flow.js (rein)" der Architektur; jede Zeile ist durch mindestens ein
    Akzeptanzkriterium abgedeckt.
  - Regel 28 (Rückweg aus der Parcours-Auswahl): `application/ride-origin.js`
    (`createRideOrigin`), Merker nur im Arbeitsspeicher.
  - Der Automat speichert nichts und kennt keine Oberfläche. Er meldet, was zu tun ist
    (`markHelpSeen`, `moveIn`, `select`, `leave`, `cancelRun`); ausgeführt wird das von späteren
    Tickets.
  - Zuordnung der Wörter in den Akzeptanzkriterien:

    | Im Ticket | Architektur |
    | --- | --- |
    | Gasse, Nahansicht | `aisle`, `close` |
    | Tipps-Abschnitt | `help` |
    | Einzug | `moveIn` |
    | „Aussehen/Name" mit „Zurück" / mit „Weiter" | `editor` im Modus `edit` / `afterMoveIn` |
    | Wahl nach „Reiten" | `rideChoice` |
    | offene Auswahl | `selection` |
    | gewählt (Hand, Werkzeug, Futter) | `held` |
    | laufender Ablauf | `run` |
    | „Zurück" (auch Esc), Pfeil (auch Pfeiltasten), Enter, Box antippen | `back`, `arrow`, `enter`, `tapBox` |
- Out:
  - Ansichten zeichnen, Tasten und Zeiger an die Navigation anbinden, Pfeile ausgrauen, Aussehen
    von „Zurück" (Regel 7, SRT-Regel 57): STA-016.
  - Kamera-Fahrten zwischen Boxen und in die Nahansicht: STA-013.
  - Einzugs-Moment (Pferd kommt in seine Box), Ankündigung, Zeichen am Menü: STA-022.
  - Inhalt von „Aussehen/Name": STA-016 (Name, Fellfarbe, Abzeichen), STA-017 (Größe; „Weiter"
    übernimmt die angezeigten Werte).
  - Inhalt der Stall-Tipps, ?-Button, Merker speichern: STA-023 (Speicherfeld: STA-007).
  - Wirkung der Pflege: STA-002. Streicheln mit Button und Hand: STA-016. Bedienung der
    Auswahlen: STA-018, STA-019, STA-020.
  - Gewähltes Pferd speichern: STA-007.
  - Satteln, „Zum Stall", „Zum Menü" und Einbau des Rückwegs in Parcours-Auswahl, Ergebnisanzeige
    und Pausemenü: STA-021.

## Design (SSoT)
Kein UI. Reine Navigations-Logik; die Ansichten zeichnet STA-016 nach dem Abschnitt „Oberfläche"
der Architektur.

## Akzeptanzkriterien
Geprüft wird die Navigations-Logik. Jedes Kriterium nennt Ausgangslage und Eingabe und das
Ergebnis: Ansicht, Box, offene Auswahl, was gewählt ist und was die Navigation verlangt (z. B.
Einzug, Stall verlassen). „Zurück" schließt am PC Esc ein, „Pfeil" die Pfeiltasten.

Einstieg in den Stall:

- [ ] Öffnen über das Hauptmenü, wenn weder Tipps noch Einzüge anstehen: Gasse vor der Box des
  gewählten Pferdes (Regel 8).
- [ ] Öffnen über „Zum Stall" oder über „Zurück" aus der Parcours-Auswahl, wenn weder Tipps noch
  Einzüge anstehen: Nahansicht des gewählten Pferdes (Regel 8).
- [ ] Wurde der Abschnitt „Stall" der Bedienungs-Tipps noch nie mit „Verstanden" geschlossen,
  erscheint er bei jedem der drei Einstiege zuerst (Regel 8).
- [ ] „Verstanden" verlangt, den Merker des Abschnitts „Stall" zu setzen, und setzt die Reihenfolge
  fort (Regel 8).
- [ ] „Zurück", Pfeile und Enter bewirken im Tipps-Abschnitt nichts; nur „Verstanden" schließt ihn
  (Regel 8).
- [ ] Stehen Einzüge an, folgen sie nach den Tipps (falls diese fällig sind) nacheinander in
  Reihenfolge der Box-Nummer. Zu jedem gehört: Einzug des Pferdes, danach „Aussehen/Name" dieses
  Pferdes mit „Weiter" (Regeln 8, 26).
- [ ] Während eines Einzugs bewirken „Zurück", Pfeile und Enter nichts (Regel 26).
- [ ] In „Aussehen/Name" nach einem Einzug setzt „Weiter" die Reihenfolge fort: nächster
  anstehender Einzug, danach das Ziel des Einstiegs. Esc wirkt dort wie „Weiter"; einen Rückweg in
  die Nahansicht gibt es dort nicht (Regeln 7, 26).
- [ ] Nach den Einzügen ist das Ziel dasselbe wie ohne Einzüge: über das Hauptmenü die Gasse vor
  der Box des gewählten Pferdes, sonst die Nahansicht des gewählten Pferdes, nicht die eines
  eingezogenen Pferdes (Regel 8).
- [ ] Vollständige Reihenfolge: Tipps noch offen, Einzüge für Box 2 und Box 5 stehen an, Einstieg
  über das Hauptmenü. Es folgen genau: Tipps, Einzug Box 2, „Aussehen/Name" Box 2, Einzug Box 5,
  „Aussehen/Name" Box 5, Gasse vor der Box des gewählten Pferdes (Regel 8).

Gasse:

- [ ] Ein Pfeil stellt die Kamera vor die Nachbarbox, auch wenn sie frei ist (Regel 4).
- [ ] Vor Box 1 bewirkt der Pfeil zur niedrigeren Box-Nummer nichts, vor Box 8 der Pfeil zur
  höheren nichts (Regel 4).
- [ ] Enter vor einer belegten Box öffnet ihre Nahansicht. Enter vor einer freien Box bewirkt
  nichts (Regel 4).
- [ ] Antippen einer belegten Box öffnet mit einem Tipp die Nahansicht dieser Box, auch wenn die
  Kamera vor einer anderen Box steht (Regel 4).
- [ ] Antippen einer freien Box stellt die Kamera in der Gasse vor diese Box; es öffnet sich keine
  Nahansicht (Regel 4).
- [ ] „Zurück" in der Gasse verlässt den Stall ins Hauptmenü (Regel 7).
- [ ] In der Gasse lassen sich die Auswahlen (Füttern, Putzen, Box, Nach dem Ritt),
  „Aussehen/Name" und „Reiten" nicht öffnen; sie gehören zur Nahansicht (Regel 6).

Nahansicht:

- [ ] Beim Öffnen der Nahansicht ist die Hand gewählt und keine Auswahl offen (Regeln 6, 20).
- [ ] „Zurück" in der Nahansicht ohne offene Auswahl führt in die Gasse vor derselben Box, wenn
  kein Einzug ansteht (Regel 7).
- [ ] Ein Pfeil wechselt zum nächsten belegten Pferd in dieser Richtung; freie Boxen werden
  übersprungen. Die Nahansicht bleibt offen, die Hand bleibt gewählt (Regeln 6, 20).
- [ ] Gibt es in einer Richtung kein weiteres Pferd, bewirkt der Pfeil in diese Richtung nichts.
  Mit nur einem Pferd im Stall bewirken beide Pfeile nichts (Regel 6).
- [ ] Enter bewirkt in der Nahansicht nichts (Regel 4).

Tipps über den ?-Button:

- [ ] Der ?-Button öffnet in der Gasse und in der Nahansicht ohne offene Auswahl den
  Tipps-Abschnitt. „Verstanden" führt zurück in genau die Ansicht und vor die Box, aus der er
  geöffnet wurde (Regel 37).
- [ ] Auch dort verlangt „Verstanden", den Merker des Abschnitts „Stall" zu setzen (Regel 37).

Auswahlen:

- [ ] Füttern, Putzen, Box und Nach dem Ritt öffnen in der Nahansicht je ihre Auswahl (Regel 6).
- [ ] Die Auswahl „Füttern" enthält Heu, Wasser, Hafer, Karotte und Apfel; „Putzen" die 6 Werkzeuge
  in der Reihenfolge aus Regel 19; „Box" Ausmisten (Mistgabel) und Einstreuen; „Nach dem Ritt"
  Trockenführen, Abspritzen und Decke (Regeln 6, 18, 19, 21, 22).
- [ ] Es ist höchstens eine Auswahl offen: Solange eine Auswahl offen ist, lassen sich keine
  weitere Auswahl, nicht „Aussehen/Name" und nicht „Reiten" öffnen (Regel 6).
- [ ] Das Öffnen einer Auswahl wählt nichts: Die Hand ist gewählt, bis das Kind dort ein Futter
  oder Werkzeug antippt (Regeln 6, 20).
- [ ] Ein Tipp auf ein Futter oder Werkzeug wählt es; ein Tipp auf ein anderes wählt stattdessen
  dieses. Es ist immer genau eines gewählt: die Hand, ein Werkzeug oder ein Futter (Regel 20).
- [ ] „Zurück" bei offener Auswahl schließt die Auswahl. Die Nahansicht desselben Pferdes bleibt,
  und die Hand ist gewählt (Regeln 7, 20).
- [ ] Solange eine Auswahl offen ist, bewirken die Pfeile nichts (Regel 6).

Trockenführen und Abspritzen (laufender Ablauf):

- [ ] In der Auswahl „Nach dem Ritt" startet ein Tipp auf Trockenführen oder Abspritzen den Ablauf.
  Dabei wird kein Werkzeug gewählt; die Hand bleibt gewählt (Regeln 20, 22).
- [ ] Solange der Ablauf läuft, bewirken die Buttons der Auswahl (Trockenführen, Abspritzen, Decke)
  und die Pfeile nichts (Regel 22).
- [ ] „Zurück" während des Ablaufs verlangt, ihn vorzeitig zu beenden. Danach gilt: Nahansicht
  desselben Pferdes, Auswahl geschlossen, Hand gewählt (Regeln 20, 22).
- [ ] Endet der Ablauf regulär, gilt dasselbe: Nahansicht desselben Pferdes, Auswahl geschlossen,
  Hand gewählt (Regeln 20, 22).

„Aussehen/Name":

- [ ] „Aussehen/Name" in der Nahansicht öffnet es für dieses Pferd mit „Zurück" (nicht mit
  „Weiter"). „Zurück" führt in die Nahansicht desselben Pferdes (Regel 7).

„Reiten" und die Wahl:

- [ ] „Reiten" in der Nahansicht verlangt, dieses Pferd zum gewählten Pferd zu machen, und zeigt
  die Wahl „Freier Modus" oder „Parcours" (Regel 28).
- [ ] „Zurück" aus der Wahl führt in die Nahansicht dieses Pferdes; es bleibt das gewählte Pferd
  (Regel 28).
- [ ] „Zurück" aus der Wahl ist kein Öffnen des Stalls: Es erscheinen weder Tipps noch Einzüge
  (Regel 8).
- [ ] „Freier Modus" verlässt den Stall in den freien Modus, „Parcours" in die Parcours-Auswahl
  (Regel 28).

Einzug während eines Stallbesuchs:

- [ ] Steht ein Einzug an, während die Nahansicht offen ist, findet er statt, sobald das Kind mit
  „Zurück" aus der Nahansicht in die Gasse wechselt: Einzug, „Aussehen/Name" mit „Weiter", danach
  Gasse vor der Box des eingezogenen Pferdes (Regel 8).
- [ ] Stehen dabei mehrere Einzüge an, folgen sie in Reihenfolge der Box-Nummer, je mit
  „Aussehen/Name" und „Weiter". Danach steht die Kamera in der Gasse vor der Box des zuletzt
  eingezogenen Pferdes (Regel 8).
- [ ] Der Wechsel zum Nachbarpferd, das Öffnen und Schließen einer Auswahl, „Aussehen/Name" samt
  „Zurück" und „Reiten" samt „Zurück" aus der Wahl lösen keinen Einzug aus (Regel 8).
- [ ] Verlässt das Kind den Stall über die Wahl, während ein Einzug ansteht, findet er beim
  nächsten Öffnen des Stalls statt, nach der Einstiegs-Reihenfolge (Regel 8).

Rückweg aus der Parcours-Auswahl:

- [ ] Hat das Kind den Stall über die Wahl verlassen („Parcours" oder „Freier Modus"), ist das Ziel
  von „Zurück" aus der Parcours-Auswahl der Stall, mit dem Einstieg zur Nahansicht des gewählten
  Pferdes (Regeln 8, 28).
- [ ] Das gilt auch, wenn die Parcours-Auswahl erst nach einem Ritt über „Zur Auswahl" erreicht
  wurde (Regel 28).
- [ ] Das gilt, bis das Kind das nächste Mal im Hauptmenü oder im Stall war. Danach ist das Ziel
  von „Zurück" aus der Parcours-Auswahl wieder das Hauptmenü (Regel 28).
- [ ] Wurde der Stall nicht über die Wahl verlassen (z. B. „Parcours" im Hauptmenü gewählt), ist
  das Ziel von „Zurück" aus der Parcours-Auswahl das Hauptmenü (Regel 28).
- [ ] Nach dem Neuladen der Seite ist das Ziel von „Zurück" aus der Parcours-Auswahl das Hauptmenü
  (Regel 28).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 6, 7, 8, 20, 22, 26, 28, 37; Begriffe „Gasse",
  „Nahansicht", „Gewähltes Pferd", „Einzug"; Grenzfälle „Zwei Bedingungen gleichzeitig erfüllt",
  „Bedingung in der Nahansicht erfüllt", „Nur ein Pferd im Stall"; Tabelle
  „Plattform-Ausprägungen"
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Leitideen" (1), „Begriffe im Code", „stable-flow.js (rein)" mit der
  Übergangstabelle, „ride-origin.js", „Tests"
- Vorgänger: STA-001
- Nachfolger (bauen direkt auf dieser Logik auf): STA-016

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

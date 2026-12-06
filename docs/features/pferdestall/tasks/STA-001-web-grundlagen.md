---
id: STA-001
title: Grundlagen – Boxen, Vorgaben, Putz-Stellen, Größen, Spielwerte, zwei neue Fellfarben
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [SRT-005]
effort: S
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Das Konzept „Pferdestall" ist freigegeben (2026-12-05). Fachlogik, Spielstand, 3D-Stall
und Oberfläche stützen sich auf dieselben festen Daten: Boxen, Vorgaben, Putzwerkzeuge,
Körperstellen, Größen, Fellfarben und Spielwerte. Dieses Ticket legt sie einmal fest, damit die
Tickets der Welle 1 parallel starten können. Dazu gehört die Nachbar-Regel der Boxen (welche Box
bzw. welches Pferd als nächstes kommt): Fachlogik (STA-002) und Navigation (STA-003) brauchen sie
beide und starten parallel, deshalb liegt sie bei den Daten.

Welle laut Architektur: 0 (PR „Grundlagen"). Welle 0 hat nur dieses Ticket; es läuft vor allen
anderen Stall-Tickets.

Sichtbar für das Kind: nur die zwei neuen Fellfarben Falbe und Palomino in „Mein Pferd". Alle
anderen Inhalte sind Daten, die noch kein Bildschirm anzeigt.

| | Ist | Soll |
| --- | --- | --- |
| Fellfarben | 5: Fuchs, Brauner, Rappe, Schimmel, Schecke | 7: dazu Falbe und Palomino |
| Größe | gibt es nicht | Werte Pferd und Pony, Vorgabe Pferd |
| Boxen | gibt es nicht | 8 Boxen, je Box 2 bis 8 eine Einzugs-Bedingung und Vorgaben |
| Nachbar-Regel | gibt es nicht | eine Regel für Gasse (jede Box) und Nahansicht (nur belegte Boxen) |
| Putzen | gibt es nicht | 6 Werkzeuge, 14 Körperstellen, 17 Paare aus Werkzeug und Stelle |
| Spielwerte des Stalls | gibt es nicht | bei den übrigen Spielwerten des Spiels |
| SRT-Regel 43 | nennt 5 Fellfarben | nennt 7 Fellfarben |

## Ziel
Alle festen Daten des Stalls und die Nachbar-Regel der Boxen liegen einmal und geprüft vor. Das
Kind kann sein Pferd schon jetzt als Falbe oder Palomino gestalten und reiten.

## Scope
- In:
  - Regel 2 (Daten): 8 Boxen, Box 1 für das Startpferd. Modul `domain/stable/boxes.js`
    (`BOX_COUNT`, `BOXES`).
  - Regeln 4 und 6 (Nachbar-Regel): `neighbourBox` in `domain/stable/boxes.js`. In der Gasse ist
    der Nachbar die Box davor bzw. dahinter, auch wenn sie frei ist; in der Nahansicht das nächste
    belegte Pferd in dieser Richtung. Reine Funktion ohne eigenen Zustand: Die belegten Boxen
    bekommt sie als Eingabe. Sie ist die einzige Quelle dieser Regel; STA-003 nutzt sie.
  - Regel 25 (Tabelle): Einzugs-Bedingung je Box 2 bis 8 als Daten in `BOXES`.
  - Regel 27 (Tabelle): Vorgaben je Box (Name, Größe, Fellfarbe, Abzeichen) in `BOXES`;
    Vorgabe-Namen `horse.default.box2` bis `horse.default.box8` in i18n (DE + EN).
  - Regel 11 (Fellfarben, Größen als Werte): `domain/horse/appearance.js` (`COATS` mit `dun` und
    `palomino`, `SIZES`, `DEFAULT_APPEARANCE.size`); Texte `coat.dun`, `coat.palomino`,
    `size.horse`, `size.pony` in i18n (DE + EN); Fell-Palette für Falbe und Palomino in
    `view3d/horse/coats.js`, damit jede Fellfarbe darstellbar ist.
  - Regeln 19 und 22 (Werkzeuge und Stellen als Daten): `domain/stable/grooming.js`, nur die
    Konstanten `TOOLS`, `SPOTS`, `TOOL_SPOTS`, `BODY_TOOLS`. Dieses Ticket legt die Datei an; die
    Fortschritts-Funktionen ergänzt STA-002 in derselben Datei.
  - Regeln 14, 18, 19, 22 (Spielwerte): `TUNING.stable` in `domain/sim/tuning.js`
    (`minRidingTimeS`, `extrasLimit`, `strokesPerSpot`, `aftercareDurationS`, `strokeMinTravel`,
    `autoStrokeS`).
  - Regel 12 (Werte): `TUNING.sizes` mit den längenabhängigen Abständen je Größe. Die Werte für das
    Pferd sind die bisherigen. Die Werte für das Pony sind vorläufig: die Werte des Pferdes mal dem
    Verhältnis der Widerristhöhen 1,40 : 1,65 (Regel 12). Sie gelten bis STA-015; STA-015 prüft sie
    am Körperbau aus STA-009 und legt sie endgültig fest.
  - Sichtbar: „Mein Pferd" bietet 7 statt 5 Fellfarben. Tests, die genau 5 Fellfarben erwarten,
    werden angepasst (Smoke `tests/smoke/profile.spec.js`, `view3d/horse/coats.test.js`).
  - Smoke: Die sichtbare Änderung liegt in „Mein Pferd" und wird im bestehenden
    `tests/smoke/profile.spec.js` geprüft; eine neue Smoke-Datei entsteht nicht. Diese Datei ändern
    laut Architektur nacheinander STA-001 → STA-007 → STA-016 → STA-022, nie zwei Tickets zur
    selben Zeit. Welle 0 hat nur dieses Ticket.
  - Die neuen Texte stehen laut Architektur im neuen Bereich `i18n/stable.js`. Dieses Ticket legt
    die Datei mit seinen Texten an (Fellfarben, Größen, Vorgabe-Namen) und nimmt sie in
    `STRING_AREAS` auf. STA-016 ergänzt dort später seine eigenen Texte und legt je späterem Ticket
    (STA-017 bis STA-023) einen eigenen Abschnitt an; die Texte dieses Tickets bleiben unverändert
    stehen.
  - SRT-Konzept anpassen: Regel 43 (Liste der Fellfarben: Fuchs, Brauner, Rappe, Schimmel, Schecke,
    Falbe, Palomino). Sonst wäre der dokumentierte Stand zwischen dem PR „Grundlagen" und dem PR
    „Stall" falsch. Regel 43 ist auf zwei Tickets verteilt: Dieses Ticket ändert nur die Liste der
    Fellfarben und lässt die übrigen Sätze der Regel stehen; Größe und Aussehen je Pferd ergänzt
    später STA-016.
- Out:
  - Aalstrich und dunkle Beine des Falben, Fellfarben unter Schmutz: STA-010. Hier entsteht nur
    die Palette (Fell, Mähne, Schweif).
  - Größe wählen: STA-017. Körperbau des Ponys: STA-009.
  - Längenabhängige Abstände beim Reiten anwenden (`domain/sim/size-tuning.js`) und die Pony-Werte
    endgültig festlegen bzw. korrigieren: STA-015.
  - Fortschritts-Funktionen des Putzens, Pflege, Einzugs-Logik, Bestand (anstehende Einzüge, Einzug,
    Zurücksetzen): STA-002.
  - Pfeile und Pfeiltasten an die Nachbar-Regel anbinden: STA-003 (Navigation), STA-016 (Buttons,
    Ausgrauen).
  - Spielstand mit mehreren Pferden und Größe im Spielstand: STA-007.
  - Texte der Einzugs-Bedingungen an freien Boxen (Regel 5): STA-016. Alle übrigen Stall-Texte:
    STA-016 und die Tickets danach, je in ihrem Abschnitt von `i18n/stable.js`.
  - Nachweis der Putz-Dauer am fertigen Putzen (Regel 19): STA-019.
  - SRT-Konzept Regel 43, übrige Teile (Größe, Aussehen je Pferd): STA-016.
  - Alles, was einen Zustand hält oder ändert.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Die einzige Oberfläche dieses Tickets ist die bestehende Auswahl der
Fellfarbe in „Mein Pferd". Der Stall selbst kommt später; sein Aufbau steht im Abschnitt
„Oberfläche" der Architektur.

| Ansicht/Zustand | sichtbar | Hinweise zu Größe und Farbe |
| --- | --- | --- |
| „Mein Pferd", Auswahl Fellfarbe | 7 Auswahl-Buttons: Fuchs, Brauner, Rappe, Schimmel, Schecke, Falbe, Palomino (die zwei neuen hinten angefügt) | Größe, Form und Abstand wie die bisherigen fünf, mindestens 44 × 44 Pixel (SRT-Regel 10); gewählter Button hervorgehoben wie bisher; Farbsprache unverändert (SRT-Regel 57) |
| Falbe gewählt | Vorschau und Reitpferd mit sandfarbenem Fell, Mähne und Schweif dunkel | noch ohne Aalstrich und dunkle Beine (STA-010) |
| Palomino gewählt | Vorschau und Reitpferd mit goldfarbenem Fell, Mähne und Schweif hell | keine |

Die Farbbeschreibung von Falbe und Palomino folgt den echten Fellfarben; das Konzept nennt nur die
Namen.

## Akzeptanzkriterien
Sichtbar für das Kind:

- [x] „Mein Pferd" bietet 7 Fellfarben zur Wahl: Fuchs, Brauner, Rappe, Schimmel, Schecke, Falbe,
  Palomino (Regel 11). (Nachweis: tests/smoke/profile.spec.js › my horse › coat and marking can be
  changed, are saved and used when riding (7 Buttons in dieser Reihenfolge);
  src/application/horse-service.test.js › appearanceOptions › offers the seven coats in order;
  src/domain/horse/appearance.test.js › horse appearance values › offers the seven coats in order,
  the five original ones first)
- [x] Falbe und Palomino lassen sich wählen. Das Pferd zeigt die gewählte Fellfarbe sofort in der
  Vorschau und danach beim Reiten im Parcours und im freien Modus (Regel 11, SRT-Regel 43).
  (Nachweis: tests/smoke/profile.spec.js › my horse › dun and palomino are offered, shown on the
  horse, saved with every marking and used when riding (Bildprobe der Vorschau; freier Ritt und
  Parcours 1 starten ohne Fehler); src/adapters/ui/screens/ride-screen.js setzt bei jedem Ritt-Start
  das gespeicherte Aussehen am selben Pferd, das auch die Vorschau zeigt; Sichtprüfung an Bildern
  der Vorschau und beider Ritt-Modi aus dem Build)
- [x] Die Wahl von Falbe oder Palomino ist sofort gespeichert und nach dem Neuladen der Seite noch
  gewählt (Regel 11, SRT-Regel 45). (Nachweis: tests/smoke/profile.spec.js › my horse › dun and
  palomino are offered, shown on the horse, saved with every marking and used when riding
  (Spielstand nach jedem Klick, Auswahl nach Neuladen); src/application/horse-service.test.js ›
  setAppearance › saves the dun and palomino coats; src/application/settings-schema.test.js › horse
  section › keeps the dun and palomino coats)
- [x] Falbe und Palomino sind am Pferd als eigene Fellfarben erkennbar: Sie unterscheiden sich
  sichtbar voneinander und von den fünf bisherigen (Regel 11). (Nachweis:
  src/adapters/view3d/horse/coats.test.js › coat colours and markings › dun and palomino are
  recognisable against every other coat (body or mane/tail clearly differs) / dun is less saturated
  than palomino / applyAppearance sets the palette of every coat (body colour differs per coat);
  Bildprobe gegen den Rappen im Smoke-Test „my horse › dun and palomino are offered, shown on the
  horse, saved with every marking and used when riding"; Sichtprüfung an Bildern aller 7 Fellfarben
  aus dem Build)
- [x] Jedes der vier Kopfabzeichen (keins, Stern, Blesse, Schnippe) lässt sich mit Falbe und mit
  Palomino kombinieren (Regel 11). (Nachweis: tests/smoke/profile.spec.js › my horse › dun and
  palomino are offered, shown on the horse, saved with every marking and used when riding (alle 8
  Kombinationen gespeichert und als gewählt angezeigt); src/adapters/view3d/horse/coats.test.js ›
  coat colours and markings › markings are clear on dun and palomino)
- [x] Die Namen der beiden neuen Fellfarben stehen in der Auswahl auf Deutsch und auf Englisch
  (Regel 11, SRT-Regel 6). (Nachweis: tests/smoke/profile.spec.js › my horse › dun and palomino are
  offered, shown on the horse, saved with every marking and used when riding (englisch „Dun",
  „Palomino") und › my horse on a phone (touch mode) › seven coat buttons, each at least 44 x 44;
  dun and palomino can be tapped and are saved (deutsch „Falbe", „Palomino");
  src/adapters/ui/i18n/stable.test.js › stable texts (STA-001) › coat and size names)
- [x] Alle sieben Fellfarben-Buttons sind mindestens 44 × 44 Pixel groß und im Touch-Modus
  erreichbar (SRT-Regel 10). (Nachweis: tests/smoke/profile.spec.js › my horse on a phone (touch
  mode) › seven coat buttons, each at least 44 x 44; dun and palomino can be tapped and are saved)
- [x] Die fünf bisherigen Fellfarben und die vier Kopfabzeichen sehen aus wie vor diesem Ticket;
  ein bestehender Spielstand zeigt sein Pferd unverändert (Regel 11, SRT-Regel 43). (Nachweis:
  src/adapters/view3d/horse/coats.test.js › coat colours and markings › guard: the five original
  coats keep their values; git diff 5b1886e: src/adapters/view3d/horse/coats.js nur ergänzt,
  material.js und die übrigen Pferde-Dateien unverändert; src/application/settings-schema.test.js ›
  horse section › guard: the defaults carry no size (the save format is unchanged);
  tests/smoke/profile.spec.js › my horse › coat and marking can be changed, are saved and used when
  riding und › delete progress › only in the settings of the main menu, only after confirming, keeps
  settings and horse)

Daten (noch nicht sichtbar; geprüft wird, was festgelegt ist):

- [x] Als Größen sind genau Pferd und Pony festgelegt; ohne Wahl gilt Pferd (Regeln 3, 11).
  (Nachweis: src/domain/horse/appearance.test.js › horse appearance values › offers the sizes horse
  and pony, frozen / the default appearance is a bay horse with a star, frozen)
- [x] Die Namen beider Größen liegen auf Deutsch und auf Englisch vor (Regel 11, SRT-Regel 6).
  (Nachweis: src/adapters/ui/i18n/stable.test.js › stable texts (STA-001) › coat and size names /
  every coat, marking and size has a text in both languages)
- [x] Es sind genau 8 Boxen festgelegt. Box 1 gehört dem Startpferd und hat keine
  Einzugs-Bedingung; jede der Boxen 2 bis 8 hat genau eine (Regel 2). (Nachweis:
  src/domain/stable/boxes.test.js › BOXES › has eight boxes numbered 1 to 8 / box 1 has no
  condition, every other box exactly one)
- [x] Die Einzugs-Bedingungen sind genau diese: Box 2 Parcours 1 beendet, Box 3 Parcours 3 beendet,
  Box 4 Parcours 5 beendet, Box 5 3 Auszeichnungen erhalten, Box 6 6 Auszeichnungen erhalten,
  Box 7 Versorgt-Zähler erreicht 5, Box 8 Versorgt-Zähler erreicht 15 (Regel 25). (Nachweis:
  src/domain/stable/boxes.test.js › BOXES › the move-in conditions)
- [x] Die Vorgaben neuer Pferde stehen je Box fest, ohne Zufall: Box 2 Pony, Palomino, Blesse;
  Box 3 Pferd, Rappe, Stern; Box 4 Pferd, Schimmel, kein Abzeichen; Box 5 Pony, Schecke, Schnippe;
  Box 6 Pferd, Fuchs, Blesse; Box 7 Pony, Falbe, Stern; Box 8 Pferd, Rappe, Schnippe (Regel 27).
  (Nachweis: src/domain/stable/boxes.test.js › BOXES › the defaults of every box (constants, no
  randomness))
- [x] Die Vorgabe-Namen liegen auf Deutsch und auf Englisch vor: Box 2 Sonne / Sunny, Box 3 Komet /
  Comet, Box 4 Wolke / Cloud, Box 5 Keks / Cookie, Box 6 Flamme / Flame, Box 7 Karamell / Caramel,
  Box 8 Luna / Luna (Regel 27). (Nachweis: src/adapters/ui/i18n/stable.test.js › stable texts
  (STA-001) › default names of boxes 2 to 8)
- [x] Die Vorgaben des Startpferds in Box 1 sind: Name „Blitz" (Englisch „Flash"), Größe Pferd,
  Brauner, Stern (Regel 3, SRT-Regel 43). (Nachweis: src/domain/stable/boxes.test.js › BOXES › box 1
  starts with the default appearance of the horse domain; src/adapters/ui/i18n/stable.test.js ›
  stable texts (STA-001) › the default names of the eight boxes (rule 27);
  src/domain/horse/appearance.test.js › horse appearance values › the default appearance is a bay
  horse with a star, frozen)
- [x] Jede Vorgabe nutzt nur Größen, Fellfarben und Abzeichen, die das Kind nach Regel 11 auch
  selbst wählen kann (Regeln 11, 27). (Nachweis: src/domain/stable/boxes.test.js › BOXES › every
  default uses selectable values only)
- [x] Es sind genau 6 Putzwerkzeuge festgelegt, in dieser vorgeschlagenen Reihenfolge: Striegel,
  Wurzelbürste, Kardätsche, Schwamm, Mähnenkamm, Hufkratzer (Regel 19). (Nachweis:
  src/domain/stable/grooming.test.js › grooming data › has the six tools in the suggested order)
- [x] Es sind genau 14 Körperstellen festgelegt: Hals und Schulter, Rücken und Bauch, Kruppe, die
  vier Beine, Kopf, Mähne, Schweif, die vier Hufe (Regel 19). (Nachweis:
  src/domain/stable/grooming.test.js › grooming data › has the 14 body spots, unique)
- [x] Jedes Werkzeug gehört genau zu seinen Stellen: Striegel und Kardätsche je zu den drei Stellen
  des Körpers (Hals und Schulter, Rücken und Bauch, Kruppe), Wurzelbürste zu den vier Beinen,
  Schwamm zum Kopf, Mähnenkamm zu Mähne und Schweif, Hufkratzer zu den vier Hufen. Das sind
  zusammen 17 Paare aus Werkzeug und Stelle (Regel 19). (Nachweis:
  src/domain/stable/grooming.test.js › grooming data › assigns spots to tools (17 pairs), keys equal
  TOOLS)
- [x] Jede der 14 Körperstellen gehört zu mindestens einem Werkzeug (Regel 19). (Nachweis:
  src/domain/stable/grooming.test.js › grooming data › every spot belongs to at least one tool and
  only known spots are used)
- [x] Striegel und Kardätsche sind als die Putzwerkzeuge für den Körper gekennzeichnet, die die
  Decke abnehmen; die anderen vier Werkzeuge nicht (Regel 22). (Nachweis:
  src/domain/stable/grooming.test.js › grooming data › the blanket comes off with curry comb and
  body brush, the tools of the body spots)
- [x] Die Mindest-Reitzeit ist als Spielwert festgelegt (Richtwert 45 Sekunden) (Regel 14).
  (Nachweis: src/domain/sim/tuning.test.js › stable values (STA-001) › the minimum riding time is 45
  seconds (rule 14))
- [x] Die gemeinsame Grenze für Extras je Pferd ist als Spielwert festgelegt (Richtwert 3)
  (Regel 18). (Nachweis: src/domain/sim/tuning.test.js › stable values (STA-001) › the extras limit
  is 3, a whole number (rule 18))
- [x] Die Zahl der Striche je Körperstelle ist als Spielwert festgelegt (Richtwert 3 Striche je
  Stelle) (Regel 19). (Nachweis: src/domain/sim/tuning.test.js › stable values (STA-001) › a spot
  needs 3 strokes, a whole number (rule 19))
- [x] Die Dauer von Trockenführen und Abspritzen ist als Spielwert festgelegt und liegt im
  Richtwert von 10 bis 15 Sekunden (Regel 22). (Nachweis: src/domain/sim/tuning.test.js › stable
  values (STA-001) › the dry walk and the wash last 10 to 15 seconds (rule 22); festgelegt sind 12
  Sekunden)
- [x] Mit den festgelegten Spielwerten dauern die vom Spiel ausgeführten Striche eines
  vollständigen Putzens mit Antippen (17 Paare mal Striche je Stelle) zusammen weniger als
  1 Minute (Regel 19). (Nachweis: src/domain/stable/grooming.test.js › grooming data › grooming by
  tapping takes less than a minute (rule 19: 17 pairs x strokes x stroke time); 17 × 3 × 0,45 s =
  22,95 s)
- [x] Alle Spielwerte des Stalls stehen an derselben einen Stelle wie die übrigen Spielwerte des
  Spiels und nirgends ein zweites Mal (Regeln 14, 18, 19, 22). (Nachweis:
  src/domain/sim/tuning.test.js › stable values (STA-001) › has exactly the six keys; Suche über
  src: die sechs Namen aus TUNING.stable stehen außerhalb von Tests nur in src/domain/sim/tuning.js)
- [x] Für die längenabhängigen Abstände (Stopp am Zaun, Rückwärtsrichten an Hindernissen und Zaun)
  sind je Größe eigene Werte hinterlegt: für das Pferd genau die bisherigen, für das Pony vorläufig
  die Werte des Pferdes mal 1,40 / 1,65 (Verhältnis der Widerristhöhen), also kürzere (Regel 12).
  (Nachweis: src/domain/sim/tuning.test.js › size values (STA-001) › has one entry per size with
  radius and rearLength / the horse values equal the existing horse values / the preliminary pony
  values are the horse values times 1.40 and 1.65, and smaller; Pferd 0,8 m und 1,5 m, Pony 0,68 m
  und 1,27 m)
- [x] Beim Reiten ändert sich nichts: Das Pferd hält am Zaun und richtet rückwärts mit denselben
  Abständen wie vor diesem Ticket (SRT-Regeln 9, 24). (Nachweis: git diff 5b1886e -- src/domain/sim:
  nur Ergänzungen in tuning.js und tuning.test.js; kein Produktionscode liest TUNING.sizes oder
  TUNING.stable; src/domain/sim/movement.test.js, rein-back.test.js und riding-sim.test.js sowie
  tests/smoke/ride.spec.js (Stopp am Zaun, Rückwärtsrichten) unverändert grün)

Nachbar-Regel (noch nicht sichtbar; Fachlogik und Navigation nutzen dieselbe Regel):

- [x] Nachbar in der Gasse: Von jeder Box aus ist der Nachbar die Box mit der nächsten Box-Nummer
  in dieser Richtung, auch wenn sie frei ist. Jenseits von Box 1 und Box 8 gibt es keinen Nachbarn
  (Regel 4). (Nachweis: src/domain/stable/boxes.test.js › neighbourBox in the aisle (occupiedOnly
  false) › is box plus direction, also when the neighbour is free / does not depend on the occupied
  boxes / gives null beyond box 1 and box 8)
- [x] Nachbar in der Nahansicht: Von einer Box aus ist der Nachbar die Box des nächsten belegten
  Pferdes in dieser Richtung; freie Boxen werden übersprungen. Gibt es in einer Richtung kein
  weiteres Pferd, gibt es dort keinen Nachbarn. Mit nur einem Pferd im Stall gilt das für beide
  Richtungen (Regel 6). (Nachweis: src/domain/stable/boxes.test.js › neighbourBox in the close-up
  (occupiedOnly true) › finds the next occupied box in both directions / gives null past the last
  occupied box / a single horse has no neighbour)

## Links
- Konzept: [../concept.md](../concept.md) Regeln 2, 3, 4, 6, 11, 12, 14, 18, 19, 22, 25, 27;
  Grenzfall „Nur ein Pferd im Stall"; Abschnitt „Auswirkungen auf den Springreiten-Trainer"
  (Regel 43)
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regel 43 (wird
  angepasst: Liste der Fellfarben mit Falbe und Palomino; Größe und Aussehen je Pferd ergänzt
  STA-016); Regeln 6, 9, 10, 24, 45, 57 (dieses Ticket ändert sie nicht; Bezug der
  Akzeptanzkriterien)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Begriffe im Code", „Schichten und neue Module" (domain), „Fachlogik (domain/stable)"
  (Konstanten, `neighbourBox` und Spielwerte), „i18n", „Oberfläche" (wer `i18n/stable.js` anlegt
  und wer dort Abschnitte ergänzt), „Tests" (Reihenfolge an `profile.spec.js`),
  „Umsetzungswellen und Datei-Ownership" (SRT-Konzept: jedes Ticket ändert nur seine Sätze)
- Vorgänger: [SRT-005](../../springreiten-trainer/tasks/SRT-005-web-pferd-auszeichnungen.md)
- Nachfolger (bauen direkt auf diesen Daten auf): STA-002, STA-003, STA-009, STA-010, STA-012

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: alle 31 Akzeptanzkriterien oben
  abgehakt, Nachweis je Zeile)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: nach der Integration lint, format,
  1847 Unit-Tests, Build und 98 Smoke-Tests grün; eine Review-Runde mit drei unabhängigen Prüfern
  (Code, Standards, Sicht-QA) ohne blocker/major.)
- [x] Konzept/Doku nachgezogen (Nachweis: docs/features/springreiten-trainer/concept.md Regel 43
  nennt 7 Fellfarben; docs/specs/pferdestall/architecture.md „Festlegungen zu den Konstanten und
  Spielwerten (STA-001)"; docs/specs/pferdestall/STA-001-grundlagen.md)
- [ ] PR/MR gemerged

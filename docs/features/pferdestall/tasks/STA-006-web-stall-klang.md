---
id: STA-006
title: Stall-Klang – Pflege-Geräusche und Stall-Atmosphäre
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [SRT-006]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept Pferdestall, Regeln 34 und 35. Pflege soll hörbar sein (Kauen, Bürsten,
abfallender Schmutz, Wasser, Rascheln von Stroh beim Einstreuen, Schnauben, Wiehern). Im Stall
läuft keine Musik, stattdessen eine leise Stall-Atmosphäre.

Welle 1 laut Architektur (PR „Grundlagen"), parallel zu STA-002, STA-003, STA-004 und STA-005.
Dieses Ticket teilt mit keinem von ihnen eine Datei. Für das Kind unsichtbar und noch nicht hörbar:
Noch kein Bildschirm nutzt die neuen Klänge.

Hörbar werden sie mit dem Stall (PR „Stall"):
- STA-016 verlangt die Atmosphäre, ordnet jeder Reaktion ihr Geräusch zu und baut den gemeinsamen
  Pflege-Weg, der das Geräusch einer Reaktion abspielt. Dort sind zuerst das Schnauben beim
  Streicheln und Schnauben und Wiehern der zufriedenen Reaktion zu hören.
- STA-018 bis STA-020 nutzen diesen Weg für ihre Pflege-Aktionen (Kauen, Wasser, Bürsten,
  abfallender Schmutz, Rascheln von Stroh). Beim Abspritzen (STA-020) beginnt und endet das
  Wasser-Geräusch mit dem Wasserstrahl; der Pflege-Weg wiederholt dafür den Klang im hier
  festgelegten Abstand.
- STA-022 lässt Schnauben und Wiehern bei der Freude nach einem Einzug hören.

Diagnose (Ist):
- Es gibt sechs Effekte (Hufschlag, Absprung, Landung, fallende Stange, Startsignal, Zielsignal)
  und die Menü-Melodie (SRT-006).
- Jeder Bildschirm gibt nur an, ob die Menü-Melodie laufen soll (`music`). `music-gate.js` setzt
  das um. Eine zweite Klang-Angabe je Bildschirm gibt es nicht.

Soll:

| | Ist | Soll |
| --- | --- | --- |
| Effekte | 6 (Reiten) | dazu 7 für den Stall: Kauen, Bürsten, abfallender Schmutz, Wasser, Rascheln von Stroh, Schnauben, Wiehern |
| Klang je Bildschirm | Menü-Melodie ja oder nein | Menü-Melodie, Stall-Atmosphäre oder nichts |
| Stall-Atmosphäre | keine | leise, endlos, aus einzelnen Klängen, auf dem Effekte-Kanal |

## Ziel
Alle Klänge für den Stall liegen bereit: je Pflege-Geräusch ein eigener Klang und eine leise
Stall-Atmosphäre, die ein Bildschirm statt der Menü-Melodie verlangen kann. Beides folgt dem
Effekte-Regler.

## Scope
- In:
  - Regel 34: synthetisierte Geräusche für Kauen, Bürsten, abfallenden Schmutz, Wasser, Rascheln
    von Stroh (Einstreuen), Schnauben und Wiehern; sie folgen den Lautstärke-Einstellungen für
    Effekte.
  - Regel 35: Stall-Atmosphäre statt Musik, folgt dem Effekte-Regler. Hier entsteht der Klang und
    die Möglichkeit, ihn je Bildschirm zu verlangen.
  - Module laut Architektur (Abschnitt „Klang (`audio/`)"):
    - `src/adapters/audio/sfx.js`: `chew`, `brush`, `dirtFall`, `water`, `snort`, `whinny`, `straw`;
      eingetragen in `SFX_NAMES` und `audio.sfx.*` (`src/adapters/audio/index.js`). Wie die
      bisherigen Effekte ist jeder ein Einzelklang: Ein Aufruf spielt ihn einmal, und er endet von
      selbst. Es gibt keine Schleife, und ein einzelner Klang lässt sich nicht von außen beenden
      (Pause und Hintergrund schneiden wie bisher alle Effekte ab).
    - `water` klingt bei zwei Aktionen: Wasser auffüllen (STA-018) und Wasserstrahl beim Abspritzen
      (STA-020). Laut Architektur (Abschnitte „Klang" und „Oberfläche", gemeinsamer Pflege-Weg)
      beginnt und endet das Wasser-Geräusch beim Abspritzen mit dem Wasserstrahl; der Strahl kann
      mit „Zurück" vorzeitig enden (Regel 22). `water` ist deshalb ein einmaliger Klang: Ein
      Abspielen klingt mindestens 0,5 s und blendet am Ende aus. Wird es im festgelegten Abstand
      von 0,4 s wiederholt, überlappen sich die Abspielungen ohne Lücke und ohne Knacken; nach dem
      letzten Abspielen endet es von selbst.
    - Der Abstand für die Wiederholung (0,4 s) ist eine benannte Konstante neben dem Klang. Der
      Pflege-Weg aus STA-016 (`care-runner.js`) nutzt sie und legt keinen eigenen Abstand fest.
    - `src/adapters/audio/ambience.js`: Stall-Atmosphäre als geplante Einzelklänge auf dem
      Effekte-Bus; `audio.setAmbience('stable' | null)`, `getState().ambience`.
    - `src/adapters/ui/music-gate.js` liest `ambience` aus dem Bildschirm-Deskriptor;
      `src/adapters/ui/app.js` reicht das Feld im Ereignis `screen` weiter,
      `src/adapters/ui/audio-wiring.js` verdrahtet es.
  - Tests: Unit-Tests der neuen Klänge und der Atmosphäre mit falschem AudioContext (Architektur,
    Abschnitt „Tests"). Der bestehende Smoke-Test `tests/smoke/audio.spec.js` bleibt grün und prüft
    zusätzlich, dass kein bestehender Bildschirm die Stall-Atmosphäre verlangt. Der Testzugang
    liest den Klang-Zustand schon (`getState()`); `platform/test-hooks.js` und `src/main.js` ändert
    dieses Ticket nicht. Im Browser hörbar geprüft wird die Atmosphäre erst mit dem Stall (Smoke
    von STA-016: Atmosphäre an, Musik aus). Eine eigene Smoke-Datei braucht dieses Ticket nicht;
    `tests/smoke/audio.spec.js` ändert im Feature Pferdestall nur dieses Ticket (Architektur,
    Abschnitt „Tests").
- Out:
  - Welche Reaktion welches Geräusch auslöst: Die Zuordnung jeder Reaktion zu ihrem Geräusch
    gehört zu STA-016 (`reactions.js`).
  - Auslöser der Geräusche: Jede Pflege-Aktion läuft über den gemeinsamen Pflege-Weg aus STA-016
    (`care-runner.js`); er spielt das Geräusch der Reaktion ab. STA-016 löst darüber das Schnauben
    beim Streicheln und Schnauben und Wiehern der zufriedenen Reaktion (Regel 17) aus. STA-018
    (Kauen, Wasser), STA-019 (Bürsten, abfallender Schmutz) und STA-020 (Wasser beim Abspritzen,
    Rascheln von Stroh beim Einstreuen) rufen diesen Weg für ihre Aktionen nur auf. Schnauben und
    Wiehern bei der Freude nach einem Einzug (Regel 26): STA-022.
  - Wann das Wasser-Geräusch beim Abspritzen beginnt und endet (mit dem Wasserstrahl) und wer es
    so lange wiederholt: Der gemeinsame Pflege-Weg (STA-016) bietet „Wasser an" und „Wasser aus"
    an und wiederholt den Klang im hier festgelegten Abstand. Beginn und Ende des Wasserstrahls
    meldet die Auswahl „Nach dem Ritt" (STA-020) aus dem Ablauf Abspritzen (STA-013). Dieses
    Ticket liefert nur den Klang und den Abstand.
  - Der Stall-Bildschirm, der die Atmosphäre verlangt: STA-016. Stall-Tipps, „Aussehen/Name" und
    die Wahl nach „Reiten" sind laut Architektur Ansichten dieses einen Bildschirms; die Atmosphäre
    läuft dort durch. Geprüft wird das in STA-016 („Aussehen/Name"), STA-021 (Wahl) und STA-023
    (Stall-Tipps, wenn sie aus dem Stall geöffnet werden).
  - Neue Regler oder Einstellungen: keine. Es gilt der bestehende Effekte-Regler.
  - SRT-Konzept Regel 51 anpassen (keine Musik im Stall): STA-016.

## Design (SSoT)
Kein UI. Es gibt keinen neuen Regler und keinen neuen Bildschirm; Lautstärke und Stumm der neuen
Klänge kommen vom bestehenden Effekte-Regler.

## Akzeptanzkriterien
### Pflege-Geräusche
- [ ] Für Kauen, Bürsten, abfallenden Schmutz, Wasser, Rascheln von Stroh, Schnauben und Wiehern
  gibt es je einen eigenen Klang. Jeder der sieben lässt sich einzeln abspielen und ist als dieses
  Geräusch zu erkennen (Regel 34).
- [ ] Wird das Wasser-Geräusch im festgelegten Abstand wiederholt, ist durchgehend Wasser zu hören,
  ohne Lücke und ohne Knacken (Regel 34).
- [ ] Nach dem letzten Abspielen endet das Wasser-Geräusch von selbst in weniger als einer Sekunde
  (Regel 34).
- [ ] Alle neuen Klänge entstehen zur Laufzeit im Spiel; es wird keine Audio-Datei geladen
  (Regel 34, SRT-Regel 2).
- [ ] Die neuen Geräusche folgen dem Effekte-Regler: Ein leiserer Regler macht sie leiser. Steht
  der Regler auf 0 oder sind die Effekte stumm, ist keines zu hören (Regel 34, SRT-Regel 52).
- [ ] Musik-Regler und Musik-Stumm ändern die neuen Geräusche nicht (Regel 34, SRT-Regel 52).
- [ ] Ist die App im Hintergrund, ist keines der neuen Geräusche zu hören (SRT-Regel 51).
- [ ] Vor der ersten Interaktion des Kindes entsteht kein Ton; danach sind die neuen Geräusche zu
  hören (SRT-Regel 52).

### Stall-Atmosphäre
- [ ] Verlangt ein Bildschirm die Stall-Atmosphäre, ist eine Stall-Atmosphäre aus einzelnen, zur
  Laufzeit erzeugten Klängen zu hören (z. B. Schnauben, Kauen, Rascheln im Stroh, Vögel) (Regel 35).
- [ ] Die Atmosphäre ist leise: Bei gleicher Stellung des Effekte-Reglers ist sie leiser als die
  Pflege-Geräusche (Regel 35).
- [ ] Die Atmosphäre läuft ohne Ende weiter, solange der Bildschirm offen ist. Es gibt kein Knacken
  und keine hörbare Naht zwischen Wiederholungen (Regel 35).
- [ ] Die Atmosphäre folgt dem Effekte-Regler: Ein leiserer Regler macht sie sofort leiser. Steht
  der Regler auf 0 oder sind die Effekte stumm, ist sie nicht zu hören; danach läuft sie von selbst
  weiter (Regel 35, SRT-Regel 52).
- [ ] Musik-Regler und Musik-Stumm ändern die Atmosphäre nicht (Regel 35, SRT-Regel 52).
- [ ] Ist die App im Hintergrund oder sind die Effekte durch eine Pause angehalten, ist die
  Atmosphäre nicht zu hören. Danach läuft sie von selbst weiter (Regel 35, SRT-Regel 51).
- [ ] Vor der ersten Interaktion des Kindes entsteht keine Atmosphäre; nach der ersten Interaktion
  beginnt sie von selbst, wenn der Bildschirm sie verlangt (Regel 35, SRT-Regel 52).

### Musik und Atmosphäre je Bildschirm
- [ ] Ein Bildschirm, der die Stall-Atmosphäre verlangt, spielt keine Menü-Melodie. Ein Bildschirm
  mit Menü-Melodie spielt keine Stall-Atmosphäre (Regel 35, SRT-Regel 51).
- [ ] Menü-Melodie und Stall-Atmosphäre laufen nie gleichzeitig. Nur beim Wechsel zwischen zwei
  Bildschirmen darf das Ausblenden des einen Klangs kurz zugleich mit dem Einblenden des anderen zu
  hören sein (kürzer als eine Sekunde) (Regel 35, SRT-Regel 51).
- [ ] Beim Wechsel zu einem Bildschirm ohne Stall-Atmosphäre endet die Atmosphäre ohne Knacken
  (Regel 35).
- [ ] Bleibt die Stall-Atmosphäre beim Wechsel zwischen zwei Bildschirmen verlangt, läuft sie ohne
  Unterbrechung und ohne Neustart weiter (Regel 35).
- [ ] Alle bisherigen Bildschirme klingen wie vorher: Menü-Melodie in den Menüs, auf der
  Vorstart-Karte und in der Ergebnisanzeige, keine Musik beim Reiten und im Pausemenü. Noch kein
  Bildschirm spielt die Stall-Atmosphäre (SRT-Regel 51).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 34, 35
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Klang (`audio/`)" (auch Dauer von `water` und Abstand der Wiederholung),
  „Oberfläche (`ui/screens/stable/`)" (Bildschirm-Deskriptor mit
  `music: false, ambience: 'stable'`; gemeinsamer Pflege-Weg `care-runner.js` mit „Wasser an" und
  „Wasser aus"; Zuordnung in `reactions.js`), „Tests", „Entscheidungen" (Atmosphäre auf dem
  Effekte-Bus)
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 2, 51, 52
- Vorgänger: [SRT-006](../../springreiten-trainer/tasks/SRT-006-web-klang.md)
- Nachfolger: STA-016 (verlangt die Atmosphäre, ordnet die Geräusche zu, löst sie über den
  gemeinsamen Pflege-Weg aus). Darüber nutzen die Klänge: STA-018, STA-019, STA-020
  (Pflege-Aktionen), STA-021 und STA-023 (Atmosphäre in Wahl und Stall-Tipps), STA-022 (Freude beim
  Einzug)
- Gleiche Welle, parallel: STA-002, STA-003, STA-004, STA-005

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

---
id: STA-006
title: Stall-Klang – Pflege-Geräusche und Stall-Atmosphäre
status: in-review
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
    Abschnitt „Tests"). Dass kein bestehender Bildschirm die Stall-Atmosphäre verlangt, prüfen
    seit 2026-12-08 Unit-Tests der Bildschirme (Deskriptor ohne `ambience`), nicht mehr der Smoke. Der Testzugang
    liest den Klang-Zustand schon (`getState()`); `platform/test-hooks.js` und `src/main.js` ändert
    dieses Ticket nicht. Im Browser hörbar geprüft wird die Atmosphäre erst mit dem Stall (Smoke
    von STA-016: Atmosphäre an, Musik aus). Eine eigene Smoke-Datei braucht dieses Ticket nicht;
    `tests/smoke/audio.spec.js` änderte im Feature Pferdestall nur dieses Ticket (Architektur,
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
- [?] Für Kauen, Bürsten, abfallenden Schmutz, Wasser, Rascheln von Stroh, Schnauben und Wiehern
  gibt es je einen eigenen Klang. Jeder der sieben lässt sich einzeln abspielen und ist als dieses
  Geräusch zu erkennen (Regel 34).
  Nicht abschließend prüfbar: Sieben eigene, einzeln abspielbare Klänge mit paarweise verschiedenen
  Kennwerten belegen `src/adapters/audio/sfx.test.js` („stable sounds are recognisable (A1)") und
  `src/adapters/audio/audio.test.js` („stable sounds"), ob ein Mensch jedes Geräusch als solches
  erkennt, lässt sich aber nur mit den Ohren beurteilen (Hör-Seite `dev/audio.html`).
- [x] Wird das Wasser-Geräusch im festgelegten Abstand wiederholt, ist durchgehend Wasser zu hören,
  ohne Lücke und ohne Knacken (Regel 34).
  (Nachweis: `src/adapters/audio/sfx.test.js` „water repeats without a gap (A2, A3)": Pegel im
  Abstand 0,4 s innerhalb von 5 %, auch 0,05 s zu früh oder zu spät ohne Lücke; „every layer of
  every voice starts and ends silent …"; `src/adapters/audio/dsp.test.js` „fadeCurve", „noiseBed")
- [x] Nach dem letzten Abspielen endet das Wasser-Geräusch von selbst in weniger als einer Sekunde
  (Regel 34).
  (Nachweis: `src/adapters/audio/sfx.test.js` „a single play is audible for at least 0.5 s and over
  by 0.9 s", „is silent 0.6 s after the last play")
- [x] Alle neuen Klänge entstehen zur Laufzeit im Spiel; es wird keine Audio-Datei geladen
  (Regel 34, SRT-Regel 2).
  (Nachweis: Smoke `tests/smoke/audio.spec.js` „nothing starts before the first interaction, then
  a real click unlocks a running context": keine Audio-Datei angefragt; `git ls-files` enthält keine Audio-Datei;
  `src/adapters/audio/` lädt nichts nach (kein `fetch`, kein `decodeAudioData`), `package.json`
  unverändert)
- [x] Die neuen Geräusche folgen dem Effekte-Regler: Ein leiserer Regler macht sie leiser. Steht
  der Regler auf 0 oder sind die Effekte stumm, ist keines zu hören (Regel 34, SRT-Regel 52).
  (Nachweis: `src/adapters/audio/audio.test.js` „stable sounds", je Klang: „ends at the effects
  channel, which the effects volume changes at once", „is dropped without nodes or count when muted,
  at volume 0, paused, hidden or stopped")
- [x] Musik-Regler und Musik-Stumm ändern die neuen Geräusche nicht (Regel 34, SRT-Regel 52).
  (Nachweis: `src/adapters/audio/audio.test.js` „stable sounds", je Klang: „is not changed by the
  music volume or the music mute")
- [x] Ist die App im Hintergrund, ist keines der neuen Geräusche zu hören (SRT-Regel 51).
  (Nachweis: `src/adapters/audio/audio.test.js` „stable sounds", je Klang: „is dropped … hidden …";
  „background: music stops, context is suspended; on return it runs again")
- [x] Vor der ersten Interaktion des Kindes entsteht kein Ton; danach sind die neuen Geräusche zu
  hören (SRT-Regel 52).
  (Nachweis: `src/adapters/audio/audio.test.js` „before unlock": „creates no AudioContext and
  silently ignores all calls" mit allen sieben, „every effect and every gait creates nodes …" nach
  dem Entsperren; Smoke `tests/smoke/audio.spec.js` „nothing starts before the first interaction,
  then a real click unlocks a running context")

### Stall-Atmosphäre
- [x] Verlangt ein Bildschirm die Stall-Atmosphäre, ist eine Stall-Atmosphäre aus einzelnen, zur
  Laufzeit erzeugten Klängen zu hören (z. B. Schnauben, Kauen, Rascheln im Stroh, Vögel) (Regel 35).
  (Nachweis: `src/adapters/audio/ambience.test.js` „planAmbience", „bird", „playAmbienceEvent",
  „createAmbienceRunner"; `src/adapters/audio/audio.test.js` „stable ambience";
  `src/adapters/ui/audio-wiring.test.js` „a screen with an ambience wants it and no melody …"; im
  Browser hörbar erst mit dem Stall-Bildschirm, STA-016)
- [x] Die Atmosphäre ist leise: Bei gleicher Stellung des Effekte-Reglers ist sie leiser als die
  Pflege-Geräusche (Regel 35).
  (Nachweis: `src/adapters/audio/ambience.test.js` „quiet (A10)": Pegel der Atmosphäre höchstens
  0,3, der lauteste Vogel ist leiser als das leiseste Pflege-Geräusch;
  `src/adapters/audio/audio.test.js` „hangs on the effects channel with its own gain …")
- [x] Die Atmosphäre läuft ohne Ende weiter, solange der Bildschirm offen ist. Es gibt kein Knacken
  und keine hörbare Naht zwischen Wiederholungen (Regel 35).
  (Nachweis: `src/adapters/audio/ambience.test.js` „plans at least 170 events in 600 s, 1.2 to 3.5 s
  apart", „uses all four voices and never the same voice twice in a row", „keeps scheduling new
  sounds over 600 s …", „start fades in with setTargetAtTime only …", „bird" beginnt und endet
  still; kein fester Ablauf, also keine Naht)
- [x] Die Atmosphäre folgt dem Effekte-Regler: Ein leiserer Regler macht sie sofort leiser. Steht
  der Regler auf 0 oder sind die Effekte stumm, ist sie nicht zu hören; danach läuft sie von selbst
  weiter (Regel 35, SRT-Regel 52).
  (Nachweis: `src/adapters/audio/audio.test.js` „stable ambience": „a lower effects volume changes
  the channel at once; the ambience keeps running", „effects volume 0 keeps it running silently
  without a new bus", „muted effects, pause and background switch it off; afterwards it starts
  again")
- [x] Musik-Regler und Musik-Stumm ändern die Atmosphäre nicht (Regel 35, SRT-Regel 52).
  (Nachweis: `src/adapters/audio/audio.test.js` „stable ambience": „the music volume and the music
  mute change nothing")
- [x] Ist die App im Hintergrund oder sind die Effekte durch eine Pause angehalten, ist die
  Atmosphäre nicht zu hören. Danach läuft sie von selbst weiter (Regel 35, SRT-Regel 51).
  (Nachweis: `src/adapters/audio/audio.test.js` „stable ambience": „muted effects, pause and
  background switch it off; afterwards it starts again", „pause and background fade out quickly …";
  `src/adapters/audio/ambience.test.js` „shouldAmbienceRun")
- [x] Vor der ersten Interaktion des Kindes entsteht keine Atmosphäre; nach der ersten Interaktion
  beginnt sie von selbst, wenn der Bildschirm sie verlangt (Regel 35, SRT-Regel 52).
  (Nachweis: `src/adapters/audio/audio.test.js` „stable ambience": „before unlock it is only
  remembered; after unlock it starts by itself"; `src/adapters/ui/audio-wiring.test.js` „… even
  before the audio is unlocked")

### Musik und Atmosphäre je Bildschirm
- [x] Ein Bildschirm, der die Stall-Atmosphäre verlangt, spielt keine Menü-Melodie. Ein Bildschirm
  mit Menü-Melodie spielt keine Stall-Atmosphäre (Regel 35, SRT-Regel 51).
  (Nachweis: `src/adapters/ui/music-gate.test.js` „ambience per screen (rule 35)": „an ambience
  beats the melody …", „menu to stable to menu …"; `src/adapters/ui/audio-wiring.test.js` „a screen
  that asks for both gets the ambience only", „a later screen with music replaces the ambience by
  the melody")
- [x] Menü-Melodie und Stall-Atmosphäre laufen nie gleichzeitig. Nur beim Wechsel zwischen zwei
  Bildschirmen darf das Ausblenden des einen Klangs kurz zugleich mit dem Einblenden des anderen zu
  hören sein (kürzer als eine Sekunde) (Regel 35, SRT-Regel 51).
  (Nachweis: `src/adapters/ui/music-gate.test.js` „menu to stable to menu: melody off, ambience on,
  then ambience off, melody on"; `src/adapters/audio/audio.test.js` „melody off and ambience on, and
  the other way round: the old bus is gone after 1000 ms"; Ausblenden mit Zeitkonstante 0,1 s,
  getrennt nach 900 ms)
- [x] Beim Wechsel zu einem Bildschirm ohne Stall-Atmosphäre endet die Atmosphäre ohne Knacken
  (Regel 35).
  (Nachweis: `src/adapters/audio/ambience.test.js` „stop(false) fades out over 0.1 s, disconnects
  after 900 ms and schedules nothing more", „freezes the running fade before fading out (hold, then
  target)"; `src/adapters/audio/audio.test.js` „stable ambience": Ausblenden bei `setAmbience(null)`
  über 0,1 s, getrennt erst nach 900 ms)
- [x] Bleibt die Stall-Atmosphäre beim Wechsel zwischen zwei Bildschirmen verlangt, läuft sie ohne
  Unterbrechung und ohne Neustart weiter (Regel 35).
  (Nachweis: `src/adapters/ui/music-gate.test.js` „two screens with the ambience in a row ask for it
  twice and never for null"; `src/adapters/audio/audio.test.js` „stable ambience": erneutes
  `'stable'` startet nichts neu und blendet nichts aus; `src/adapters/audio/ambience.test.js` „a
  second start while running does nothing")
- [x] Alle bisherigen Bildschirme klingen wie vorher: Menü-Melodie in den Menüs, auf der
  Vorstart-Karte und in der Ergebnisanzeige, keine Musik beim Reiten und im Pausemenü. Noch kein
  Bildschirm spielt die Stall-Atmosphäre (SRT-Regel 51).
  (Nachweis: Unit-Tests der Bildschirm-Deskriptoren, jeweils Musik wie bisher und kein `ambience`:
  `src/adapters/ui/menu.test.js` („menu: music, ambience and button colors"),
  `settings-screen-rules.test.js` („music and the pause menu"), `screens/ride-screen-rules.test.js` („wants no
  music and no ambience"), `screens/courses/screens.test.js` (Auswahl, Vorstart, Ergebnisse),
  `screens/profile/name-prompt.test.js`, `screens/profile/badges-screen.test.js`,
  `screens/controls-help.test.js`; `src/adapters/ui/audio-wiring.test.js` („a screen with neither
  switches both off"); der frühere Smoke zu diesen Fällen entfiel am 2026-12-08;
  `src/adapters/ui/music-gate.test.js`: die fünf
  bisherigen Tests unverändert grün (auch Ergebnisanzeige mit Verzögerung); kein
  Bildschirm-Deskriptor geändert: `git diff c13700f -- src/adapters/ui/screens
  src/adapters/ui/menu.js src/main.js` ist leer)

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
- [?] Alle Akzeptanzkriterien erfüllt, mit Nachweis
  19 von 20 Kriterien sind mit Nachweis erfüllt, offen ist nur die Hörprobe zum ersten Kriterium
  (Erkennbarkeit der sieben Geräusche), die ein Mensch machen muss.
- [x] Quality Gates grün, Review ohne blocker/major
  (Nachweis: voller Gate-Lauf am 2026-12-05 auf `5e75d18`: lint, format, test (1959 bestanden),
  build und smoke (99 bestanden) PASS; 1 Review-Runde durch frische Opus-Reviewer (Code, Standards),
  danach 0 blocker/major)
- [x] Konzept/Doku nachgezogen
  (Nachweis: `docs/specs/pferdestall/architecture.md`, Abschnitt „Klang (`audio/`)" mit den
  „Festlegungen zum Klang (STA-006)"; Mini-Spec `docs/specs/pferdestall/STA-006-stall-klang.md`; das
  Konzept (Regeln 34, 35) passt unverändert; SRT-Regel 51 zieht laut Scope STA-016 nach)
- [ ] PR/MR gemerged

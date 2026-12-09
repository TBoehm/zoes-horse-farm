---
id: STA-022b
title: Neue Pferde – Ankündigung, Einzug als Ablauf, Zeichen am Menü
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-022a, STA-013b, STA-011, STA-018, STA-019, STA-020, STA-021]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Weitere Pferde kommen als Belohnung
dazu: für geschaffte Parcours, für Auszeichnungen und für Pflege. Das Kind soll merken, dass es ein
Pferd verdient hat, den Einzug miterleben und das neue Pferd gleich selbst gestalten.

Welle 5 laut Architektur (Release 3), nach STA-018 bis STA-021 und vor STA-023. Für das Kind
sichtbar.

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen): STA-022 ist in zwei
Tickets geteilt. STA-022a lässt in Release 2 verdiente Pferde ohne Animation einziehen (beim Öffnen
des Stalls, danach „Aussehen/Name" mit „Weiter") und ergänzt die Sicherheitsabfrage von „Fortschritt
löschen". Dieses Ticket (STA-022b) liefert den Rest: Ankündigung, Zeichen am Menüeintrag, Einzug als
Ablauf mit Text und Freude, Einzug während eines Stallbesuchs und Verlust der 3D-Darstellung während
eines Einzugs. Bedingungen, deren Pferd schon in Release 2 eingezogen ist, werden nicht nachträglich
angekündigt; Bedingungen aus Release 2, deren Pferd noch nicht eingezogen ist, behandelt dieses
Ticket wie schon erfüllte Bedingungen beim ersten Start (nur das Zeichen am Menüeintrag).

Ist (nach STA-022a, STA-013b, STA-011 und STA-018 bis STA-021):
- Erfüllte Einzugs-Bedingungen sind im Spielstand vermerkt, und die Einzüge stehen an (STA-007,
  STA-008). Beim Öffnen des Stalls ziehen die Pferde ohne Animation ein, danach erscheint
  „Aussehen/Name" mit „Weiter" (STA-022a). Eine Ankündigung und ein Zeichen am Menüeintrag gibt es
  nicht.
- Die Ritt-Sitzung meldet neue Pferde (bei Rittende in den Angaben der Ergebnisanzeige, mitten im
  Reiten als eigenes Ereignis; STA-008). Im Stall meldet der gemeinsame Pflege-Weg
  (`care-runner.js`, Registrier-Stelle aus STA-016b; genutzt von STA-018 bis STA-020) neue Pferde an
  seine Registrier-Stelle, wenn der Versorgt-Zähler 5 bzw. 15 erreicht. Niemand zeigt die Meldungen
  an.
- `move-in.js` liefert die anstehenden Einzüge beim Öffnen des Stalls (STA-022a). Die Navigation
  (STA-003) kennt den Einzug während eines Besuchs schon.
- Der Einzugs-Schritt wird ohne Animation sofort abgeschlossen (STA-022a). Die Datei dafür
  (`move-in.js`) hat STA-016a mit fester Schnittstelle angelegt und registriert. Den Einzug
  speichert der Stall-Bildschirm schon mit dem Beginn dieses Schritts (STA-016a, Dienst aus
  STA-007).
- „Aussehen/Name" hat die Fassung „nach dem Einzug" mit „Weiter" (STA-017). Der Ablauf, in dem das
  Pferd vom Eingang der Stallgasse in seine Box geht, liegt in der Szene vor (STA-013b). Der Bestand
  setzt Krippe und Tränke jeder Box; in einer freien Box ist die Krippe leer, und in der Tränke
  steht wenig Wasser (STA-013a).
- Die drei Einstiege in den Stall gibt es: Hauptmenü (STA-016a), „Zum Stall" und „Zurück" aus der
  Parcours-Auswahl (STA-021).
- „Fortschritt löschen" entfernt schon alle Pferde außer dem Startpferd (STA-007), und die
  Sicherheitsabfrage sagt das (STA-022a).

Zwischenstände: Bedingungen, die das Kind mit Zwischen-Release 1 erfüllt (noch ohne sichtbaren
Stall), sind still vermerkt (STA-008); Bedingungen aus Release 2 ebenso, und ihr Pferd zieht dort
beim nächsten Öffnen des Stalls ohne Ankündigung ein (STA-022a). Startet es zum ersten Mal die
Version mit diesem Ticket, gelten noch anstehende Einzüge als schon erfüllt: keine Ankündigung, nur
das Zeichen am Menüeintrag (Regel 26; Architektur, Abschnitt „Umsetzungswellen und
Datei-Ownership").

Soll:

| Bedingung erfüllt | Ankündigung | Einzug |
| --- | --- | --- |
| bei Rittende (Parcours beendet oder Auszeichnung „bei Rittende") | Zeile in der Ergebnisanzeige, keine Einblendung | beim nächsten Öffnen des Stalls |
| mitten im Reiten (Auszeichnung „sofort") | kurze Einblendung nach der Einblendung der Auszeichnung | beim nächsten Öffnen des Stalls |
| im Stall (Versorgt-Zähler) | kurze Einblendung | beim Wechsel aus der Nahansicht in die Gasse |
| schon erfüllt, wenn die Version mit diesem Ticket zum ersten Mal startet, und das Pferd ist noch nicht eingezogen | keine; nur das Zeichen am Menüeintrag | beim ersten Öffnen des Stalls |

Die Ankündigung nennt weder Name noch Box: „Ein neues Pferd zieht in deinen Stall ein!". Der Einzug
läuft von selbst ab und gilt als geschehen und gespeichert, sobald er beginnt (Regel 26).

Datei-Ownership laut Architektur:
- Im Stall-Bildschirm ändert dieses Ticket nur `move-in.js` (nach STA-022a), ergänzt nur seinen
  Abschnitt in `i18n/stable.js` und `styles/stable.css` (Abschnitt von STA-016a angelegt) und
  ergänzt die Smoke-Datei `tests/smoke/stable-move-in.spec.js` (von STA-022a angelegt).
  `stable-screen.js`, `care-runner.js`, `stable-icons.js`, der Testhaken
  (`src/adapters/platform/test-hooks.js`) und `tests/smoke/stable.spec.js` gehören STA-016a und
  STA-016b und bleiben unverändert. Fehlt an einer festen Schnittstelle doch etwas, gilt die
  Zusatz-Regel der Architektur („Feste Schnittstellen"): nur additiv erweitern, im Bericht nennen,
  in der Architektur nachtragen.
- `tests/smoke/stable-release2.spec.js` (STA-016a, Stand von Release 2): Dieses Ticket entfernt dort
  genau den Block „Einzugs-Schritt ohne Animation sofort abgeschlossen", weil der Einzug jetzt als
  Ablauf läuft; der Block „kein ?-Button" bleibt bis STA-023 (Review-Runde 2 der Umplanung,
  2026-12-06). (Hinweis 2026-12-09: Die Datei ist mit STA-023 gelöscht; die Blöcke sind entfernt.)
- Kette von `ride-screen.js`: STA-007 (nur lesen), STA-008 (nur die Übergabe der Reiteinheit),
  STA-015, STA-021, danach dieses Ticket. STA-016a ändert die Datei nicht.
- Kette von `courses/screens.js`: STA-021, danach dieses Ticket.
- Kette von `tests/smoke/profile.spec.js`: STA-001, STA-007, STA-016a, STA-022a, danach dieses
  Ticket.
- Den Text der Sicherheitsabfrage (`reset.question`) hat STA-022a in `i18n/profile.js` ergänzt;
  dieses Ticket ändert ihn nicht.
- Dieses Ticket läuft in Welle 5 allein an diesen Dateien (nach STA-018 bis STA-021, vor STA-023).
  Es gibt keine parallele Änderung an `courses/screens.js`, `menu.js`, den bestehenden Smoke-Tests
  und dem SRT-Konzept. Zwei seiner SRT-Regeln haben frühere Tickets schon geändert: Regel 35
  (STA-021), Regel 53 (STA-016a).

## Ziel
Das Kind erfährt sofort, wenn es ein neues Pferd verdient hat, sieht am Menüeintrag „Stall", dass
ein Pferd wartet, und erlebt im Stall, wie das Pferd in seine Box kommt und sich freut.

## Scope
- In:
  - Regel 26: Ankündigung wie bei Auszeichnungen (Ergebnisanzeige bzw. Einblendung), ohne Name und
    Box; keine Ankündigung für Bedingungen, die beim ersten Start der Version mit diesem Ticket
    schon erfüllt sind; Zeichen am Menüeintrag „Stall"; Einzug im Stall mit Freude, der von selbst
    abläuft und mit seinem Beginn als geschehen und gespeichert gilt; danach „Aussehen/Name" mit
    „Weiter" wie in STA-022a.
  - Regel 8 (Teil): Einzug während eines Stallbesuchs; Schritt 2 der Einstiegs-Reihenfolge jetzt mit
    Ablauf (Reihenfolge aus STA-022a).
  - Regel 10 (Teil): Geht während eines Einzugs die 3D-Darstellung verloren, gilt der Einzug als
    abgeschlossen; danach steht das Pferd in seiner Box, und „Aussehen/Name" erscheint.
  - Regel 15 (Teil): Nach dem Einzug sind Krippe und Tränke der bezogenen Box gefüllt.
  - Regel 24 (Teil): Einblendung im Stall, wenn der Versorgt-Zähler eine Bedingung erfüllt.
  - Regel 27 (Teil): Das einziehende Pferd zeigt von Beginn des Ablaufs an die Vorgaben seiner Box.
  - Regel 33 (Teil): Nach dem Löschen kein Zeichen am Menüeintrag; erneut erfüllte Bedingungen
    werden wieder angekündigt.
  - Grenzfälle „Alle 8 Boxen belegt" (keine weitere Ankündigung), „Bedingung im freien Modus
    erfüllt", „Bedingung in der Nahansicht erfüllt".
  - Module laut Architektur:
    - Dieses Ticket ergänzt `src/adapters/ui/screens/stable/move-in.js` (Ansicht `moveIn`). Es
      ersetzt den Einzug ohne Animation aus STA-022a durch den Ablauf. STA-016a hat die Datei
      registriert. Was das Modul braucht, gibt ihm die feste Schnittstelle aus STA-016a
      (Architektur, „Feste Schnittstellen"): Es liefert die anstehenden Einzüge für die Fakten der
      Navigation, wird in der Ansicht `moveIn` mit der Box aufgerufen und meldet das Ende des
      Schritts. Es bekommt die Stall-Szene, die Navigation, das Lesemodell des Stalls, das
      Nachführen des Bestands, die zufriedene Reaktion des Pflege-Wegs, die Registrier-Stelle für
      neue Pferde, den Platz für den Text des Einzugs, die Dienste der App (Ebene für Einblendungen)
      und die Meldung „3D-Darstellung verloren".
    - Ablauf im Modul: Es startet `stable.play('moveIn', box, { appearance })` aus STA-013b und gibt
      dabei das Aussehen des neuen Pferdes mit (`{ size, coat, marking }` aus dem Lesemodell des
      Stalls für diese Box); ohne diese Angabe gibt es keinen Einzug. Dazu zeigt es den Text
      `stable.moveIn` in dem Platz, den es dafür bekommt. Im Bild erscheint das Pferd über
      `play('moveIn')`, nicht über `setRoster`: Zwischen dem Dienst `moveIn` und `play('moveIn')`
      ruft der Stall-Bildschirm kein `setRoster` auf (Architektur „Einzug und `setRoster`"; den
      Fall, dass das Pferd schon in der Box steht, deckt STA-013b ab). Ist das Pferd angekommen,
      führt das Modul den Bestand nach, über die eine Stelle des Stall-Bildschirms dafür (Szene über `setRoster`,
      Anzeige aus dem Lesemodell; STA-016a): Die Szene übernimmt das Pferd ohne Sprung, und Krippe
      und Tränke der Box sind gefüllt (STA-013a, STA-013b). Das Modul ruft `setSupplies` nicht
      selbst auf. Danach zeigt es die zufriedene Reaktion des Pferdes (`emote('content')` aus
      STA-011 mit Glanz aus STA-010, Schnauben und Wiehern aus STA-006) über die einzeln abrufbare
      zufriedene Reaktion des gemeinsamen Pflege-Wegs; es baut keine zweite Fassung dieser Reaktion.
      Die Reaktion meldet ihr Ende, sobald ihre Bewegung vorbei ist (Dauer aus `emote`, ohne das
      Ausklingen des Glanzes; STA-016b). Erst dann meldet das Modul dem Stall-Bildschirm das Ende
      des Schritts; der Bildschirm sendet der Navigation `moveInDone` (STA-016a).
    - HUD während des Einzugs: In der Ansicht `moveIn` zeigt das HUD des Bildschirms (STA-016a)
      keine Buttons (kein „Zurück", keine Pfeile, keine sieben Buttons, kein Platz für den
      ?-Button). Sichtbar ist dort nur, was dieses Modul in seinen Platz legt: der Text des Einzugs.
      Das Modul legt keine Buttons an.
    - Der Effekt `moveIn` der Navigation entsteht mit dem Eintritt in die Ansicht `moveIn`; beginnt
      der Einstieg direkt mit einem Einzug, liefert ihn schon `enterStable`. Der Stall-Bildschirm
      führt ihn seit STA-016a aus: Er legt das Pferd sofort über `moveIn(store, box)` aus
      `src/application/stable-service.js` an (damit gespeichert). Dieses Ticket ändert daran nichts;
      es prüft es mit dem Einzug im Spiel.
    - Verlust der 3D-Darstellung während des Einzugs: Das Modul bekommt die Meldung „3D-Darstellung
      verloren", beendet den Ablauf sofort (`cancel()`, das Pferd steht in seiner Box), führt den
      Bestand nach und meldet dem Stall-Bildschirm das Ende des Schritts. Der Bildschirm sendet der
      Navigation daraufhin `moveInDone` wie nach jedem Ende; von sich aus sendet er es bei einem
      Verlust nicht (Navigation aus STA-003, Hinweis-Ebene aus STA-016a). Die zufriedene Reaktion
      wird in diesem Fall nicht nachgeholt.
    - Einstiegs-Reihenfolge: Der Stall-Bildschirm fragt `move-in.js` nach den anstehenden Einzügen
      für die Fakten der Navigation (`facts.pending`; feste Schnittstelle aus STA-016a). Seit
      STA-022a liefert die Datei sie aus `pendingMoveIns` beim Öffnen; ab diesem Ticket auch während
      des Besuchs. Die Ansicht `editor` (`afterMoveIn`) stellt `appearance-editor.js` aus STA-017
      dar.
    - `src/adapters/ui/announce-toast.js` (aus `screens/profile/badge-toast.js` verallgemeinert,
      samt Unit-Test): Einblendung „neues Pferd" beim Reiten und im Stall; Text `stable.announce`.
      Die Einblendung der Auszeichnungen nutzt danach dasselbe Modul und bleibt für das Kind
      unverändert. Das Symbol für „neues Pferd" (Inline-SVG) legt dieses Ticket in
      `announce-toast.js` an. Das Zeichen am Menüeintrag (`menu.js`) und die Zeile der
      Ergebnisanzeige (`courses/screens.js`) nutzen es von dort. `stable-icons.js` (STA-016a)
      enthält dieses Symbol nicht und bleibt unverändert.
    - Ankündigung im Stall: Dieses Ticket hängt die Einblendung an die Registrier-Stelle des
      gemeinsamen Pflege-Wegs (`care-runner.js`, STA-016b). Sie bekommt dort `newHorses` jeder
      Pflege-Aktion, egal aus welcher Auswahl. Die Einblendung erscheint in der Ebene für
      Einblendungen, die `move-in.js` über die Dienste der App bekommt (feste Schnittstelle).
      `care-runner.js` und `stable-screen.js` bleiben unverändert.
    - `src/adapters/ui/screens/ride-screen.js`: Das Kommando `newHorses` der Ritt-Sitzung (STA-008)
      löst die Einblendung aus, nach den Einblendungen der Auszeichnungen. Reihenfolge der Besitzer
      siehe Kontext.
    - Ergebnisanzeige (`src/adapters/ui/screens/courses/screens.js`, nach STA-021): Zeile
      `results.newHorse` aus den Angaben von `result-summary.js` (STA-008).
    - `src/adapters/ui/menu.js`: Zeichen am Eintrag `stable`, solange `pendingMoveIns` nicht leer
      ist; Text `menu.stableNew`.
    - Texte und Styles: `stable.moveIn`, `stable.announce`, `menu.stableNew` und `results.newHorse`
      (DE und EN) im eigenen Abschnitt von `i18n/stable.js`; Styles für Einzug und Zeichen am
      Menüeintrag im eigenen Abschnitt von `styles/stable.css`.
    - Smoke-Datei `tests/smoke/stable-move-in.spec.js` (von STA-022a angelegt) ergänzen:
      Ergebnisanzeige mit Ankündigung, Einblendung beim Reiten und im Stall, Zeichen am Menüeintrag,
      Einzug mit Ablauf, Einzug während eines Besuchs, Neuladen und Verlust der 3D-Darstellung
      während des Einzugs, 568 × 320 Pixel. Ersetzt werden zwei Fälle aus STA-022a: „Einzug ohne
      Animation sofort, keine Freude-Reaktion, kein Text" wird zu „Einzug als Ablauf mit Text und
      Freude", und „keine Ankündigung, kein Zeichen am Menüeintrag" gilt danach nur noch für
      Bedingungen, die in Release 2 erfüllt wurden (Ankündigung bleibt aus, das Zeichen kommt,
      solange der Einzug ansteht); für ab jetzt erfüllte Bedingungen prüft der Fall Ankündigung und
      Zeichen nach der Soll-Tabelle. Alle übrigen Fälle aus STA-022a (Reihenfolge, Ziel, genau
      einmal, gilt mit Beginn, Neuladen, Bestand, Krippe und Tränke, Fortschritt löschen, Texte)
      bleiben und laufen jetzt mit Ablauf. Zustand über `__zhfTest.stable()` (STA-016a): Ansicht
      (`view`), Box, je Pferd Box, Name, Größe und offene Bedürfnisse (`horses`), je Box Heu in der Krippe und Wasserstand der
      Tränke (`boxes`; so wird „Krippe und Tränke nach dem Einzug" geprüft, Bildschirmfotos nur
      zusätzlich), sichtbare Buttons (`buttons`). Der Test wartet auf `settled` statt auf feste
      Zeiten; während eines Einzugs ist `settled` falsch. Der Prüfweg nutzt vorbereitete Spielstände
      mit vermerkter Bedingung und freier Box.
    - Bestehende Smoke-Tests bleiben grün. Angepasst wird nur, was durch dieses Ticket bricht:
      `tests/smoke/profile.spec.js` (nach STA-022a; Einblendung der Auszeichnung nach dem Umbau).
      Die Smoke-Datei von STA-017 (`tests/smoke/stable-appearance.spec.js`) erreicht „Aussehen/Name"
      nach dem Einzug über den Testhaken jetzt erst nach dem Ablauf. Sie wartet auf die Ansicht
      „Aussehen/Name" (Zustand des Testhakens), nicht auf eine Zeit, und bleibt deshalb gültig;
      dieses Ticket ändert sie nicht.
  - SRT-Konzept anpassen: Regel 35 (Ankündigung neuer Pferde in der Ergebnisanzeige), Regel 49
    (Ankündigung erfüllter Einzugs-Bedingungen wie Auszeichnungen), Regel 53 (Zeichen für anstehende
    Einzüge am Menüeintrag „Stall"). Dieses Ticket ändert in jeder Regel nur die Sätze zu seinem
    Verhalten und lässt die übrigen Sätze stehen. Die Fassungen früherer Tickets bleiben stehen: in
    Regel 35 der Satz zu „Zum Stall" (STA-021), in Regel 48 das Verhalten und der Text von
    „Fortschritt löschen" (STA-007, STA-022a), in Regel 53 der Menüeintrag „Stall" statt „Mein
    Pferd" (STA-016a).
- Out:
  - Einzug ohne Animation, Reihenfolge der Einzüge beim Öffnen, „Aussehen/Name" mit „Weiter" nach
    dem Einzug, Pferd in genau die Box seiner Bedingung, Startzustand des neuen Pferdes, Krippe und
    Tränke nach dem Einzug, Text der Sicherheitsabfrage und neu verdienen nach dem Löschen:
    STA-022a. Dieses Ticket prüft diese Fälle mit dem Ablauf erneut.
  - Erkennen und Speichern erfüllter Bedingungen, anstehende Einzüge im Spielstand, stilles
    Vermerken ohne sichtbaren Stall (Regeln 25, 26, 32): STA-002 (Fachlogik), STA-007 (Spielstand,
    bestehender Spielstand beim Start), STA-008 (beim Reiten).
  - Navigations-Logik für Reihenfolge, Einzug während des Besuchs und „gilt mit seinem Beginn als
    geschehen" (Regeln 8, 26): STA-003. Dieses Ticket bindet sie an.
  - Anlegen und Registrieren von `move-in.js` mit fester Schnittstelle, Speichern des Einzugs mit
    dem Beginn des Einzugs-Schritts (Aufruf des Dienstes), gemeinsamer Pflege-Weg mit der
    Registrier-Stelle für neue Pferde (Meldung sofort mit dem Ergebnis der Pflege-Aktion) und der
    einzeln abrufbaren zufriedenen Reaktion, die ihr Ende meldet, Anlegen der Abschnitte in
    `i18n/stable.js` und `styles/stable.css`, `tests/smoke/stable.spec.js`: STA-016a.
  - Weg des Pferdes in die Box, Vorderwände und Tür dabei (alle Vorderwände stehen, die Tür der Box
    steht offen, solange das Pferd hindurchgeht), Kamera, das sofortige Beenden des Ablaufs und das
    Anlegen des einziehenden Pferdes aus dem mitgegebenen Aussehen (Regeln 26, 27): STA-013b.
  - Zufriedene Reaktion als Bewegung und ihre Dauer: STA-011. Glänzendes Fell: STA-010. Klänge:
    STA-006. Zuordnung der zufriedenen Reaktion zu Bewegung und Geräusch: STA-016b.
  - Inhalt von „Aussehen/Name" nach dem Einzug: Vorgaben vorgewählt, „Weiter", Esc wie „Weiter",
    Vorgabe-Name folgt der Sprache; Neuladen, während „Aussehen/Name" nach dem Einzug offen ist
    (Regeln 26, 27): STA-017.
  - Startzustand „ohne gegebene Extras" (Regel 27): STA-002.
  - Schild der Box: freie Box mit Symbol und Text der Bedingung, belegte Box mit dem Namen des
    Pferdes (Regeln 4, 5): STA-016a.
  - Krippe und Tränke in der Szene, ihr Aussehen leer und gefüllt (Regel 15): STA-012. Krippe und
    Tränke aus dem Bestand setzen, auch für die frisch bezogene Box, und das eingezogene Pferd ohne
    Sprung übernehmen: STA-013a, STA-013b. Dieses Ticket löst nach dem Einzug nur das Nachführen des
    Bestands aus.
  - Hinweis-Ebene bei Verlust der 3D-Darstellung und Wiederherstellung (Regel 10): STA-016a. Die
    Hinweis-Ebene (`graphics-lost-overlay.js`) nutzt nur der Stall; der Reit-Bildschirm behält
    seinen bisherigen Hinweis und wird dafür nicht geändert.
  - Schritt 1 der Einstiegs-Reihenfolge (Stall-Tipps vor den Einzügen) und der ?-Button selbst
    (Regeln 8, 37): STA-023. HUD ohne Buttons und ohne Platz für den ?-Button in der Ansicht des
    Einzugs: STA-016a.
  - Was „Fortschritt löschen" entfernt und zurücksetzt (Regel 33): STA-007.
  - Versorgt-Zähler erhöhen (Regel 24): STA-002, STA-007; Pflege über die Oberfläche: STA-016a
    (gemeinsamer Pflege-Weg), STA-018 bis STA-020.
  - „Zum Stall" und „Zurück" aus der Parcours-Auswahl als Einstiege, Button „Zum Stall" in der
    Ergebnisanzeige (Regeln 28, 29): STA-021.
  - Testhaken (`__zhfTest.stable()` mit seinen Feldern, `__zhfTest.stableEnter`): STA-016a. Dieses
    Ticket ändert ihn nicht. `stableEnter` bleibt bestehen; sein Prüfweg nutzt weiter einen
    vorbereiteten Spielstand mit vermerkter Bedingung und freier Box, und die überschriebenen
    anstehenden Einzüge nennen nur solche Boxen.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle und der Abschnitt „Oberfläche" der
Architektur. Alle Texte sind kurz und neutral-freundlich (Regel 15).

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| Text der Ankündigung | Deutsch: „Ein neues Pferd zieht in deinen Stall ein!"; Englisch mit demselben Inhalt | nennt weder den Namen des Pferdes noch seine Box (Regel 26) |
| Ergebnisanzeige, Bedingung bei Rittende erfüllt | je neuem Pferd eine Zeile mit Symbol und dem Text der Ankündigung, bei den neuen Auszeichnungen | keine Einblendung; alle Buttons (auch „Zum Stall" aus STA-021) bleiben bei 568 × 320 Pixeln ohne Scrollen erreichbar |
| Reiten (Vorstart, Ritt, freier Modus), Bedingung durch eine Auszeichnung „sofort" erfüllt | kurze Einblendung mit Symbol und dem Text der Ankündigung, nach der Einblendung der Auszeichnung | sieht aus und verhält sich wie die Einblendung einer Auszeichnung: klein, verschwindet von selbst, verdeckt keine Bedienelemente |
| Stall, Versorgt-Zähler erfüllt eine Bedingung | kurze Einblendung mit Symbol und dem Text der Ankündigung | wie oben; verdeckt keinen Button |
| Hauptmenü, mindestens ein Einzug steht an | Eintrag „Stall" mit kleinem Zeichen für ein neues Pferd | Symbol am Eintrag, nicht nur über Farbe erkennbar; freundlich, nicht drängend (kein Rot, kein Blinken). Der Eintrag selbst bleibt wie die übrigen Menü-Einträge |
| Einzug | Kamera in der Stallgasse, das neue Pferd im Bild; es zeigt von Beginn an Größe, Fellfarbe und Abzeichen aus den Vorgaben seiner Box und kommt vom Eingang der Stallgasse durch die offene Tür in seine Box (Ablauf aus STA-013b; alle Vorderwände stehen); dazu ein kurzer fröhlicher Text. Ist es angekommen, zeigt es Freude mit der zufriedenen Reaktion (Ohren entspannt, Schnauben, glänzendes Fell, Wiehern). Ist die Bewegung der Reaktion zu Ende, erscheint von selbst „Aussehen/Name" | läuft von selbst ab: keine Buttons, kein „Zurück", keine Pfeile, kein ?-Button; zu sehen ist nur der Text des Einzugs. Tipps und Tasten bewirken nichts. Stall-Atmosphäre |
| Einzug, 3D-Darstellung geht verloren | Hinweis-Ebene (STA-016a). Nach der Wiederherstellung steht das Pferd in seiner Box, und „Aussehen/Name" mit „Weiter" erscheint | der Einzug gilt als abgeschlossen (Regel 10) |
| „Aussehen/Name" nach dem Einzug | Vorgaben der Box vorgewählt; nur „Weiter" | wie in STA-017: „Weiter" grün |
| Box nach dem Einzug | das Pferd steht in seiner Box; in der Krippe liegt Heu, die Tränke ist gefüllt; die Box sieht sauber aus | Krippe und Tränke aus dem Bestand (STA-013a); bis zum Einzug war die Krippe leer, und in der Tränke stand wenig Wasser |
| Gasse nach dem Einzug | das Schild der Box zeigt den Namen des Pferdes statt der Bedingung | Schild aus STA-016a |
| Sicherheitsabfrage „Fortschritt löschen" | wie in STA-022a | wie in STA-022a |

## Akzeptanzkriterien

> Umstellung der Browser-Tests (Entscheid des Users 2026-12-08): `tests/smoke/stable-move-in.spec.js`
> behält nur, was ein Unit-Test nicht belegen kann (S1 und S2 im echten Ritt mit Lage der Einblendung
> und Laufen des Pferdes, S3 Lage der Knöpfe der Ergebnisse bei 640 × 400, 1280 × 800, Tablet und
> Telefon, S8 und S8b echte Pflege im Stall und Lage der Einblendung zum Willkommenstext, S9 echter
> Hufwurf-Lauf und Zeichen nach „Reiten", S10 Sequenz mit echter Bewegung und Tasten, S11 Neuladen,
> S12 Verlust des 3D-Bildes, dazu der Test „delete progress …" für S7). Wo ein Akzeptanzkriterium
> unten Smoke S4, S5 oder S6 nennt, belegen es jetzt diese Unit-Tests: S4/S5 (keine Zeile, kein
> Zeichen, keine erneute Ankündigung): `stable-service.test.js` („a second call finds nothing new
> and saves nothing …"), `ride-session.test.js`, `courses/screens.test.js` (Zeile nur bei neuen
> Pferden), `menu.test.js` („no mark once the horse has moved in", „the entry \"stable\" carries the
> mark …"), `stable-save.test.js`; S6 (alle acht Boxen belegt, keine Ankündigung beim 16.
> versorgten Pferd): `stable-service.test.js` („all eight boxes taken and noted: the action that
> reaches 16 reports no new horse"), `roster.test.js`; Texte der Zeile und der Einblendung (S1, S2,
> S3, S8): `courses/screens.test.js`, `announce-toast.test.js`, `i18n/stable.test.js`; Weg ohne
> Einzug (S8, S9): `stable-flow.test.js` („switching horses, the editor and the ride choice trigger
> no move-in", „back during a run cancels it …"); Sequenz ohne Buttons, Text, Klang einmal (S10):
> `stable-layout.test.js`, `stable-hud.test.js`, `move-in.test.js`, `reactions.test.js`,
> `stable-flow.test.js`.

### Ankündigung beim Reiten
- [x] Wird eine Einzugs-Bedingung mit einem beendeten Ritt erfüllt (Parcours 1, 3 oder 5 beendet,
  oder 3 bzw. 6 Auszeichnungen durch eine Auszeichnung „bei Rittende"), kündigt die Ergebnisanzeige
  dieses Ritts das neue Pferd an (Regeln 25, 26; Nachweis: Unit-Test `ride-session.test.js`
  („ride-end badges and the course together are reported in one list") und `courses/results-new-horses.test.js`
  („shows one line per new horse with the announcement text, no name, no number"); im echten Ritt:
  Smoke „S1 a course ride: the toast comes after the badge, the ride goes on, the result has one
  line and the menu a mark").
- [x] In diesem Fall erscheint keine Einblendung (Regel 26; Nachweis: Unit-Test
  `ride-session.test.js` („a box noted mid-ride is not reported again at the end of the ride", „one
  mid-ride box and one ride-end box in the same ride are each reported once"); im echten Ritt: Smoke
  „S1 a course ride: …").
- [x] Wird eine Einzugs-Bedingung mitten im Reiten durch eine „sofort" vergebene Auszeichnung
  erfüllt, erscheint eine kurze Einblendung für das neue Pferd, nach der Einblendung der
  Auszeichnung (Regel 26; Nachweis: Unit-Test `ride-session.test.js` („a jump in the pre-start phase
  notes box 5 at once, right after the badges") und Smoke „S1 a course ride: …" und „S2 free riding
  in German: …" für die Einblendung nach dem Abzeichen im echten Ritt).
- [x] Die Einblendung unterbricht das Reiten nicht: Das Pferd läuft weiter, eine laufende Zeit läuft
  weiter, und die Steuerung bleibt bedienbar, wie bei Auszeichnungen (Regel 26, SRT-Regel 49;
  Nachweis: Smoke „S1 a course ride: the toast comes after the badge, the ride goes on, …" (Zeit
  läuft weiter) und „S2 free riding in German: the toast, the horse runs on, …"; ein Unit-Test kann
  das laufende Pferd im echten Bild nicht belegen).
- [x] Das gilt im Vorstart, im Parcours-Ritt (auch in einem später abgebrochenen Ritt) und im freien
  Modus, z. B. bei der 3. Auszeichnung durch „Springmaus" (Regel 26; Nachweis: Unit-Test
  `ride-session.test.js` („a jump in the pre-start phase notes box 5 at once, right after the
  badges", „a box noted mid-ride stays noted when the ride is aborted afterwards") und Smoke „S2
  free riding in German: …" für den freien Modus).
- [x] Ein so eingeblendetes Pferd steht nicht noch einmal in der Ergebnisanzeige eines danach
  beendeten Ritts (Regel 26; Nachweis: Unit-Test `ride-session.test.js` („a box noted mid-ride is
  not reported again at the end of the ride")).
- [x] Werden mit demselben Ritt zwei Bedingungen erfüllt, kündigt die Ergebnisanzeige beide neuen
  Pferde an (Regeln 25, 26; Nachweis: Unit-Test `ride-session.test.js` („ride-end badges and the
  course together are reported in one list") und `courses/results-new-horses.test.js` („shows one line per new
  horse with the announcement text, no name, no number")).
- [x] Eine schon früher erfüllte Bedingung wird nicht noch einmal angekündigt, z. B. wenn Parcours 1
  ein weiteres Mal beendet wird (Regel 25; Nachweis: Unit-Test `stable-service.test.js` („a second
  call finds nothing new and saves nothing (A41)") und `courses/results-new-horses.test.js` („shows no list
  without new horses (an empty list, or none given)")).
- [x] Erreicht der Versorgt-Zähler durch eine Versorgung 5 bzw. 15, erscheint im Stall eine kurze
  Einblendung für das neue Pferd (Regeln 24, 26; Nachweis: Unit-Test `stable-service.test.js`
  („reports cared exactly once, with the action that closes the last need") und `move-in.test.js`
  („shows one toast per new box from the care registry"); echte Pflege im Stall: Smoke „S8 the care
  in the stable announces the horse; the move-in starts only when the close view is left").
- [x] Ist diese Versorgung der Start von Trockenführen oder Abspritzen, erscheint die Einblendung
  mit dem Start; der Ablauf läuft dabei weiter (Regeln 22, 24, 26; Nachweis: Smoke „S9 the dry walk
  announces the horse at its start; Back cancels without a move-in; the mark survives "Ride" and the
  menu" (echter Hufwurf-Lauf; der Ablauf läuft dabei weiter)).
- [x] Die Einblendung unterbricht die Pflege nicht: Das Kind kann währenddessen weiter pflegen, und
  die Einblendung verschwindet von selbst (Regel 26, SRT-Regel 49; Nachweis: Unit-Test
  `announce-toast.test.js` („removes the toast after the duration") für das Verschwinden von selbst;
  die Pflege geht weiter: Smoke „S8 the care in the stable announces the horse; …").
- [x] Die Ankündigung nennt weder den Namen des Pferdes noch seine Box. Auf Deutsch lautet sie „Ein
  neues Pferd zieht in deinen Stall ein!". Das gilt für die Zeile in der Ergebnisanzeige, die
  Einblendung beim Reiten und die Einblendung im Stall (Regel 26; Nachweis: Unit-Test
  `courses/results-new-horses.test.js` („shows one line per new horse with the announcement text, no name, no
  number", „shows the line in German as well"), `announce-toast.test.js` („the new-horse toast says
  the announcement text and carries no name or box number") und `i18n/stable.test.js`).
- [x] Solange mindestens ein Einzug ansteht, trägt der Menüeintrag „Stall" im Hauptmenü ein kleines
  Zeichen für ein neues Pferd (Regel 26; Nachweis: Unit-Test `menu.test.js` („the entry "stable"
  carries the mark while a move-in is pending", „the mark does not name a horse or a box", „only the
  entry "stable" gets a mark")).
- [x] Steht kein Einzug an, trägt der Menüeintrag kein Zeichen. Nach dem letzten anstehenden Einzug
  ist das Zeichen weg (Regel 26; Nachweis: Unit-Test `menu.test.js` („the entry "stable" has no mark
  without a pending move-in", „no mark once the horse has moved in")).
- [x] Das Zeichen übersteht das Schließen und Neuladen der App, solange Einzüge anstehen (Regeln 26,
  32; Nachweis: Unit-Test `stable-save.test.js` („selected box, counter, met boxes and pending
  move-ins survive (A15)"); echtes Neuladen: Smoke „S2 free riding in German: the toast, the horse
  runs on, the mark survives a reload").
- [x] Für Bedingungen, die schon erfüllt sind, wenn das Kind die Version mit dem Stall zum ersten
  Mal startet, gibt es keine eigene Ankündigung: keine Einblendung und keine Zeile in einer
  Ergebnisanzeige. Der Menüeintrag „Stall" trägt das Zeichen (Regeln 25, 26; Nachweis: Unit-Test
  `stable-service.test.js` („a second call finds nothing new and saves nothing (A41)"),
  `courses/results-new-horses.test.js` („shows no list without new horses (an empty list, or none given)") und
  `menu.test.js` („the entry "stable" carries the mark while a move-in is pending")).
- [x] Das gilt für einen Spielstand aus der Zeit vor dem Stall und ebenso für Bedingungen, die mit
  der Zwischenversion ohne sichtbaren Stall oder mit Release 2 (ohne Ankündigung, STA-022a) erfüllt
  wurden und deren Pferd noch nicht eingezogen ist. Ein Pferd, das schon in Release 2 eingezogen
  ist, wird nicht nachträglich angekündigt (Regel 26; Nachweis: Unit-Test `stable-service.test.js`
  („a second call finds nothing new and saves nothing (A41)"), `stable-save.test.js` („a moved-in
  horse has its defaults after a reload and is no longer pending (A42)") und `menu.test.js` („no
  mark once the horse has moved in")).
- [x] Bei jedem Einzug kommt das neue Pferd sichtbar in seine Box (Regel 26; Nachweis: Unit-Test
  `move-in.test.js` („shows the welcome text, plays the move-in with the look of the box and does
  not reconcile before"); die echte Bewegung: Smoke „S10 the move-in is a sequence: the walk is
  seen, no key or tap acts, a bubble, then the editor").
- [x] Das neue Pferd zeigt schon während des Einzugs die Größe, die Fellfarbe und das Abzeichen aus
  den Vorgaben seiner Box (Regeln 26, 27; Nachweis: Unit-Test `move-in.test.js` („passes only size,
  coat and marking as the look") und `sequences.test.js` (P2)).
- [x] Ist das Pferd in seiner Box angekommen, zeigt es Freude: Es reagiert sichtbar und hörbar wie
  ein zufriedenes Pferd (Ohren entspannt, Schnauben, glänzendes Fell, Wiehern) (Regeln 17, 26;
  Nachweis: Unit-Test `move-in.test.js` („after the walk: reconcile, then the satisfied reaction;
  done only after its end, once") und `reactions.test.js`).
- [x] Der Einzug läuft von selbst ab: Das Kind muss nichts tun. Währenddessen gibt es keine Buttons
  (auch kein „Zurück" und keine Pfeile); zu sehen ist nur der kurze Text des Einzugs. Kein Tipp und
  keine Taste (Esc, Pfeiltasten, Enter) beendet oder überspringt ihn (Regel 26; Nachweis: Smoke „S10
  the move-in is a sequence: the walk is seen, no key or tap acts, a bubble, then the editor" (echte
  Tasten und Tipps) und Unit-Test `stable-layout.test.js` und `stable-hud.test.js` für die fehlenden
  Buttons).
- [x] Nach jedem Einzug mit Ablauf erscheint von selbst „Aussehen/Name" dieses Pferdes mit den
  Vorgaben seiner Box und mit „Weiter" statt „Zurück", wie nach dem Einzug ohne Animation aus
  STA-022a (Regeln 26, 27; Nachweis: Unit-Test `stable-flow.test.js` („move-ins run in ascending
  order, each followed by the editor") und `move-in.test.js` („after the walk: reconcile, then the
  satisfied reaction; done only after its end, once"); Smoke „S10 the move-in is a sequence: …, then
  the editor").
- [x] „Aussehen/Name" erscheint erst, wenn die Bewegung der zufriedenen Reaktion zu Ende ist (Regeln
  17, 26; Nachweis: Unit-Test `move-in.test.js` („after the walk: reconcile, then the satisfied
  reaction; done only after its end, once")).
- [x] Wird die App während des Ablaufs eines Einzugs geschlossen oder neu geladen, steht das Pferd
  beim nächsten Öffnen des Stalls mit den Vorgaben seiner Box in seiner Box. Der Einzug und
  „Aussehen/Name" mit „Weiter" erscheinen für dieses Pferd nicht noch einmal (Regel 26; Nachweis:
  Smoke „S11 a reload during the sequence: the horse stays, the next move-in comes" (echtes
  Neuladen) und Unit-Test `stable-save.test.js` („a moved-in horse has its defaults after a reload
  and is no longer pending (A42)")).
- [x] Geht während eines Einzugs die 3D-Darstellung verloren, gilt der Einzug als abgeschlossen:
  Nach der Wiederherstellung steht das Pferd in seiner Box, und es folgt „Aussehen/Name" mit
  „Weiter" wie nach jedem Einzug (Regeln 10, 26; Nachweis: Unit-Test `move-in.test.js` („a run while
  the picture is lost: no play, reconcile, the end") und `stable-flow.test.js` („graphics loss
  during a move-in arrives as moveInDone and counts as finished"); im Browser: Smoke „S12 losing the
  3D picture in the sequence ends it at once; after the restore the box is filled").
- [x] Wird eine Bedingung in der Nahansicht erfüllt (5. bzw. 15. Versorgung), findet der Einzug
  statt, sobald das Kind mit „Zurück" aus der Nahansicht in die Gasse wechselt: Einzug, dann
  „Aussehen/Name" mit „Weiter" (Regeln 8, 26; Nachweis: Unit-Test `stable-flow.test.js` („move-ins
  run in ascending order, each followed by the editor", „back returns to the close view without a
  move-in"); echte Pflege: Smoke „S8 the care in the stable announces the horse; the move-in starts
  only when the close view is left").
- [x] Danach steht die Kamera in der Gasse vor der Box des eingezogenen Pferdes, bei mehreren vor
  der Box des zuletzt eingezogenen (Regel 8; Nachweis: Unit-Test `stable-flow.test.js` („the goal
  after the move-ins is the entry target, never the move-in box", „pending [8, 2] moves in ascending
  order and ends in the aisle at 8")).
- [x] Der Wechsel zum Nachbarpferd, das Öffnen und Schließen einer Auswahl, das vorzeitige Beenden
  von Trockenführen oder Abspritzen, „Aussehen/Name" und „Reiten" samt „Zurück" aus der Wahl lösen
  keinen Einzug aus (Regel 8; Nachweis: Unit-Test `stable-flow.test.js` („switching horses, the
  editor and the ride choice trigger no move-in", „back returns to the close view without a
  move-in"); der Weg über „Zurück" beim Hufwurf-Lauf: Smoke „S9 the dry walk announces the horse at
  its start; Back cancels without a move-in; …").
- [x] Verlässt das Kind den Stall über die Wahl nach „Reiten", bevor der Einzug stattgefunden hat,
  findet er beim nächsten Öffnen des Stalls statt. Bis dahin trägt der Menüeintrag „Stall" das
  Zeichen (Regeln 8, 26; Nachweis: Unit-Test `stable-flow.test.js` („after leaving, enterStable with
  the same pending shows the move-in") und `menu.test.js` („the entry "stable" carries the mark
  while a move-in is pending"); Zeichen nach „Reiten" im Browser: Smoke „S9 the dry walk announces
  the horse at its start; …; the mark survives "Ride" and the menu").
- [x] Auch nach einem Einzug, bei dem die 3D-Darstellung verloren ging, sind Krippe und Tränke der
  bezogenen Box gefüllt (Regeln 15, 27; Nachweis: Smoke „S12 losing the 3D picture in the sequence
  ends it at once; after the restore the box is filled" über die Felder des Testhakens).
- [x] Sind alle 7 Bedingungen erfüllt und alle Einzüge erfolgt, folgt keine weitere Ankündigung, und
  der Menüeintrag „Stall" trägt kein Zeichen (Regeln 25, 26; Nachweis: Unit-Test
  `stable-service.test.js` („all eight boxes taken and noted: the action that reaches 16 reports no
  new horse") und `menu.test.js` („no mark once the horse has moved in")).
- [x] Nach dem Löschen trägt der Menüeintrag „Stall" kein Zeichen (Regel 33; Nachweis: Smoke „delete
  progress, then earn box 2 again with course 1: it moves in with the box defaults" und Unit-Test
  `stable-save.test.js` („deleting the progress resets the stable and the reload agrees (A50)")).
- [x] Wird nach dem Löschen eine Bedingung erneut erfüllt, wird das Pferd wieder angekündigt (Regeln
  26, 33; Nachweis: Smoke „delete progress, then earn box 2 again with course 1: it moves in with
  the box defaults" und Unit-Test `stable-save.test.js` („deleting the progress resets the stable
  and the reload agrees (A50)")).
- [x] Die Texte der Ankündigungen und des Einzugs gibt es auf Deutsch und Englisch. Ankündigung und
  Einzug sind freundlich formuliert, nie drängend (Regel 15, SRT-Regel 6; Nachweis: Unit-Test der
  i18n-Vollständigkeit `i18n/stable.test.js` und `strings.test.js`).
- [x] Die Einblendung für ein neues Pferd verhält sich wie die Einblendung einer Auszeichnung: Sie
  verdeckt beim Reiten keine Bedienelemente und im Stall keinen Button und verschwindet von selbst
  (Regel 26, SRT-Regel 49; Nachweis: Unit-Test `announce-toast.test.js` („removes the toast after
  the duration") und `move-in.test.js` („places the toast in the free area of the current view",
  „places a toast that is still shown again when the move-in starts"); Lage im echten Bild: Smoke
  „S8b a toast that is still shown at the start of the move-in stays clear of the welcome text" und
  „S1 a course ride: …").
- [x] Bis hinunter zu 568 × 320 Pixeln im Querformat ist in der Ergebnisanzeige auch mit den Zeilen
  für neue Pferde kein Button verdeckt, und keiner braucht Scrollen (Regel 36; Nachweis: Smoke
  stable-move-in.spec.js bei 568 × 320). (Nachweis: Smoke S3 bei 568 × 320 mit Tag `@variant`, läuft nur in GitHub CI; lokal gleichwertig nachgestellt mit dem Prüf-Skript `s3-variant.cjs` (Scratch), grün; S3 640 × 400, 1280 × 800 und 1024 × 768 im Ticket-Gate 2026-12-08 grün)

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 5, 8, 10, 15, 17, 22, 24, 25, 26, 27, 28, 32,
  33, 36; Begriffe „Einzug", „Versorgt", „Gewähltes Pferd"; Grenzfälle „Alle 8 Boxen belegt", „Zwei
  Bedingungen gleichzeitig erfüllt", „Bedingung im freien Modus erfüllt", „Bedingung in der
  Nahansicht erfüllt"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regeln
  6, 35, 48, 49, 53, 57. Dieses Ticket passt dort an: Regeln 35, 49, 53 (siehe Scope).
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" (gemeinsamer Pflege-Weg mit Registrier-Stelle und einzeln abrufbarer
  zufriedener Reaktion, feste Dateien, „Feste Schnittstellen" mit der Zusatz-Regel, HUD je
  Ansicht, Ankündigungen, Testhaken mit seinen Feldern), „Anwendungs-Dienste"
  („stable-service.js" mit `syncMoveIns`, `pendingMoveIns`, `moveIn`; „stable-flow.js (rein)" mit
  den Zeilen `moveIn`, `editor` (`afterMoveIn`) und `close` der Übergangstabelle, den
  „Ergänzenden Festlegungen" zum Effekt `moveIn` und zum Verlust während eines Einzugs und
  „Einstieg (R8)"; „ride-session.js (Erweiterung)"), „Datenformat" (anstehende Einzüge), „3D"
  (Stall-Szene: Festlegungen zur Schnittstelle mit `play('moveIn', box, { appearance })` und der
  Dauer aus `emote`, `setRoster` mit Vorräten nach dem Einzug, Fronten während der Abläufe;
  Abläufe: Einzug), „i18n",
  „Tests" (Smoke, Kette von `profile.spec.js`), „Umsetzungswellen und Datei-Ownership"
  (`ride-screen.js`, SRT-Konzept, Zwischenstand zwischen den PRs)
- Vorgänger: STA-022a (Einzug ohne Animation), STA-013b (Ablauf „Einzug"), STA-011 (zufriedene
  Reaktion als Bewegung), STA-018, STA-019, STA-020 (Pflege, die den Versorgt-Zähler erhöht),
  STA-021 („Zum Stall", „Zurück" aus der Parcours-Auswahl, `ride-screen.js`, `courses/screens.js`)
- Nachfolger: STA-023 (Stall-Tipps vor den Einzügen)
- Herkunft: Teil b von STA-022 (Umplanung 2026-12-06)
- Verwandt: STA-002 (Fachlogik), STA-003 (Navigation), STA-006 (Klang), STA-007 (Spielstand,
  „Fortschritt löschen"), STA-008 (neue Pferde beim Reiten erkennen), STA-010 (Glanz), STA-013a
  (Bestand mit Krippe und Tränke), STA-016a (Stall-Bildschirm mit `move-in.js` und Testhaken),
  STA-016b (Registrier-Stelle für neue Pferde, einzeln abrufbare zufriedene Reaktion; über STA-018
  bis STA-020 Vorgänger), STA-017 („Aussehen/Name" nach dem Einzug)
- Bisherige Auszeichnungen und „Fortschritt löschen":
  [SRT-005](../../springreiten-trainer/tasks/SRT-005-web-pferd-auszeichnungen.md); Ergebnisanzeige:
  [SRT-004](../../springreiten-trainer/tasks/SRT-004-web-parcours.md); Button-Farben:
  [SRT-010](../../springreiten-trainer/tasks/SRT-010-web-button-farben.md)

## Offene Punkte
- ~~Koordinator-Entscheid 2026-12-06 (Auftrag des Users: Empfehlungen übernehmen, weniger Rückfragen): Vorgabe-Annahme übernommen, (a) bestätigt, (b) nein. Der User kann das jederzeit ändern; die Folgen stehen unten.~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-06 im Ticket-Text)
- ~~2026-12-06 (Konzept, Änderungs-Eintrag 2026-12-06; aufgenommen in Review-Runde 2 der Umplanung):
  Die Bestätigung des Product Owners steht aus für (a) die dauerhafte Übergangs-Ausnahme zu Regel 26
  (in Release 2 erfüllte Einzugs-Bedingungen bekommen auch mit Release 3 keine eigene Ankündigung)
  und (b) die Frage, ob das Zeichen am Menüeintrag „Stall" schon mit Release 2 kommt. Die
  Entscheidung ist gefallen (Koordinator-Entscheid oben).
  - Vorgabe-Annahme dieses Tickets: (a) bestätigt, (b) nein. Die letzte Zeile der Soll-Tabelle
    („schon erfüllt …", gilt auch für in Release 2 erfüllte Bedingungen) und das Zeichen am
    Menüeintrag in diesem Ticket folgen dieser Annahme.
  - Folge, wenn (b) anders entschieden wird: `menu.js`, der Text `menu.stableNew` und das Symbol
    „neues Pferd" gehen an STA-022a; dieses Ticket verallgemeinert das Symbol nur noch in
    `announce-toast.js` und prüft das Zeichen weiter in stable-move-in.spec.js.
  - Folge, wenn (a) abgelehnt wird: Ergebnisanzeige, Einblendung beim Reiten und
    `announce-toast.js` gehen an STA-022a; dieses Ticket behält Einzug als Ablauf, Einblendung im
    Stall und das Zeichen am Menüeintrag, der Aufwand sinkt auf S bis M.~~ erledigt vor 2026-12-09 (Nachweis: Entscheidung gefallen, siehe Punkt oben)

- ~~2026-12-08 (STA-022b, Umsetzung): Der Kommentar in `src/application/ride-session.js` sagt noch „the UI
  ignores it for now" zum Kommando `newHorses`; die Datei war nicht in diesem Ticket (`application/**`
  tabu) und gehört bei Gelegenheit nachgezogen.~~ erledigt vor 2026-12-09 (Nachweis: `src/application/ride-session.js` beschreibt `newHorses` mit „the ride screen shows one toast per box (STA-022b)“)
- 2026-12-08 (Runde 1): Die Smartphone-Variante von S3 (568 × 320, `@variant`) läuft nur in GitHub CI;
  lokal wurde ihr Ablauf mit einem Prüf-Skript nachgestellt (Zahlen im PR). Die Zeilen der neuen Pferde
  stehen in einer Reihe, deren Chips sich die Breite teilen. – nur in der CI prüfbar (`@variant`, GitHub), siehe Abnahme-Liste
- ~~2026-12-08: Bei Verlust der 3D-Darstellung in der zufriedenen Reaktion endet der Schritt sofort; die
  Reaktion selbst wird nicht von `move-in.js` abgebrochen (`care.cancel` gehört nicht zu den `deps`). Der
  Wechsel der Ansicht zum Editor (`moveInDone`) beendet sie danach über `cancelPetting()` im Stall-Bildschirm.~~ erledigt vor 2026-12-09 (Nachweis: Design-Notiz, Verhalten so gewollt)
- 2026-12-08 (Runde 2, Smartphone und Optik, medium oder kleiner, für Zoes Tablet-Abnahme):
  - ~~Während der zufriedenen Reaktion verdeckt die Blase „Ich bin zufrieden" Kopf und Hals des neuen
    Pferdes; es steht großteils hinter der halben Wand. Mögliche Abhilfe: Blase neben oder über den
    Kopf, Box höher oder näher einrahmen (STA-016b / STA-013b).~~ Blase: erledigt 2026-12-09 (Nachweis: Unit-Test `bubble-place.test.js`; Blase über dem Kopf und frei von Kopf und Tränke). Die Rahmung der Box bleibt Sache von STA-013b/Zoes Abnahme.
  - ~~Smartphone (568 × 320, Touch): die gestapelten Einblendungen (Auszeichnung und neues Pferd) decken
    beim freien Ritt kurz Pferd und Reiter ab (Werte im Anhang der Mini-Spec). Möglich: oben mittig anzeigen oder nur eine
    Einblendung zugleich bei Touch-Steuerung.~~ erledigt 2026-12-09 (Nachweis: Unit-Test `announce-toast.test.js` „on a low screen › shows one toast; the next one waits until the first is gone“)
  - ~~Smartphone: die Zeilen der neuen Pferde stehen auf dem Ergebnis klein (Werte im Anhang der
    Mini-Spec); ggf. größer und zweizeilig setzen.~~ erledigt 2026-12-09 (Nachweis: `stable.css` Schrift der Zeilen im Smartphone-Block größer (0,76 rem); Optik am Gerät nimmt Zoe ab)
  - ~~Das Zeichen am Menüeintrag ist klein und sitzt auf dem Smartphone nahe am Nachbareintrag (Werte
    im Anhang der Mini-Spec); ggf. größer und innen am rechten Ende verankern.~~ erledigt 2026-12-09 (Nachweis: `stable.css` `.menu-mark` 30 px, innen am rechten Ende des Eintrags, Eintrag mit Rand links und rechts)
  - ~~`menu.js` kennt den Eintrag `stable` fest; ein optionales `mark(ctx)` am Menüeintrag (z. B. mit
    STA-024) würde das Wissen nach `stable/register.js` verlegen.~~ erledigt 2026-12-09 (Nachweis: Unit-Test `menu.test.js` („an entry carries a mark of its own description“ und „mark for pending move-ins“); `menu.js` kennt nur noch das optionale `mark(ctx)`, `stable/register.js` liefert es).
- 2026-12-08: Optik des Symbols „neues Pferd" (Pferdekopf mit Stern), des Punkts am Menüeintrag und des
  Einzugs-Texts sind Geschmackssache und werden von Zoe am Tablet abgenommen. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste

- ~~2026-12-08 (STA-022b, nach Review-Runde 3 von 3, Koordinator entscheidet): Ein blockierender Befund
  ist offen (Linse standards, major): Die Offenen Punkte aus Runde 2 nennen Messwerte im Ticket-Text
  (Dauer der gestapelten Einblendungen, Schriftgröße der Zeilen, Größe des Zeichens). Das verletzt die
  Nachweis-Regel vom 2026-12-06 (Messwerte nur in den Anhang der Mini-Spec oder in den PR). Vorschlag:
  die drei Punkte ohne Zahlen formulieren und die Werte in den Anhang von
  `docs/specs/pferdestall/STA-022b-neue-pferde-ankuendigung.md` oder den PR verschieben. Grund für
  „offen": Nach Runde 3 gibt es laut Prüfschleifen-Regel keine weitere Fix-Runde.
  - Koordinator-Entscheid 2026-12-08: behoben. Die drei Punkte stehen jetzt ohne Zahlen im Ticket, die
    Werte im Anhang „Optik-Messwerte aus Review-Runde 2" der Mini-Spec.~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-08 im Ticket-Text; die Werte stehen im Anhang der Mini-Spec)
- 2026-12-08 (Runde 3, nicht blockierend):
  - ~~(code, medium) S8b kann ohne Prüfung grün werden: Beide Erwartungen stehen in `if`-Zweigen; ist
    die Einblendung beim Start des Einzugs schon weg, prüft der Test nichts. Die Geometrie belegt der
    Unit-Test von `toastArea` („stays above the text slot of the move-in"). Abhilfe: Erwartung ohne
    Bedingung oder Rechtecke in den Frames des Einzugs mitschreiben.~~ erledigt 2026-12-09 (Nachweis: `stable-move-in.spec.js` S8b schreibt in jedem Bild die Rechtecke von Einblendung und Einzugs-Text mit, verlangt mindestens ein Bild mit beiden und prüft alle ohne Bedingung).
  - ~~(code, minor) Zahlen im Ticket-Text der Offenen Punkte (deckt sich mit dem blockierenden Befund
    oben).~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-08, die Werte stehen im Anhang der Mini-Spec)
  - ~~(visual, minor) Tablet: Bei drei neuen Pferden teilen sich drei gleiche Chips eine Reihe, und der
    Text bricht in jedem Chip mehrfach um. Möglich: auf breiten Bildschirmen je Chip eine eigene Reihe
    oder eine Zeile mit Anzahl.~~ entschieden 2026-12-09 (Product-Owner-Vertreter): Auf dem Tablet zeigen drei oder mehr neue Pferde eine einzige Zeile mit der Anzahl („3 neue Pferde ziehen in deinen Stall ein!“); einen Namen gibt es zu diesem Zeitpunkt nicht (Regel 26), deshalb Anzahl statt Namen. Weniger als drei und das Smartphone behalten je einen Chip. Nachweis: Unit-Tests `new-horses-layout.test.js` und `results-new-horses.test.js` (auch „follows a rotation or a resize“: die Form folgt einer Drehung des Geräts), Smoke stable-move-in.spec.js S3.
  - ~~(visual, minor, Smartphone) Während die Einblendung der Auszeichnung ausblendet, rutscht die
    Einblendung „neues Pferd" schon darüber; beide Texte liegen kurz übereinander (Verhalten des
    bisherigen `badge-toast.js`, keine Verschlechterung).~~ erledigt 2026-12-09 (Nachweis: Unit-Test `announce-toast.test.js` „the others do not move up into a toast that fades out“ und „on a low screen“)
  - ~~(visual, nitpick) Für einen Frame zeigt die Ansicht `moveIn` keinen Einzugs-Text, bevor
    „Aussehen/Name" erscheint.~~ erledigt 2026-12-09 (Nachweis: Unit-Test `move-in.test.js` „the welcome text goes only after `done` ran“).
  - ~~(standards, minor) Architektur, Absatz STA-022b: Der Vertrag von `toastArea` nennt die Regel aus
    Runde 2 nicht (in der Ansicht `moveIn` bleibt die Einblendung über dem Platz des Einzugs-Texts);
    nachtragen, weil STA-023 darauf aufbaut.~~ erledigt 2026-12-09 (Nachweis: `docs/specs/pferdestall/architecture.md`, Absatz `move-in.js`: Regel für die Ansicht `moveIn` ergänzt; Unit-Test `move-in.test.js` „stays above the text slot of the move-in“).
  - ~~(standards, nitpick) JSDoc von `toastArea` in `move-in.js` nennt `view` und `slot` nicht.~~ erledigt 2026-12-09 (Nachweis: JSDoc in `move-in.js`).
  - ~~(standards, nitpick) Ticket-Index (`tasks/README.md`) führt STA-022b noch als ready-for-dev; der
    Koordinator zieht ihn bei der Integration nach.~~ erledigt vor 2026-12-09 (Nachweis: `tasks/README.md` führt STA-022b als in-review)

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: je Kriterium oben; Ticket-Gate 2026-12-08 grün)
- [x] Quality Gates grün, Review ohne blocker/major (Ticket-Gate 2026-12-08 grün; der nach 3 Review-Runden
  offene Befund ist per Koordinator-Entscheid 2026-12-08 behoben, siehe Offene Punkte; ganzer Smoke bei
  der Integration)
- [x] Konzept/Doku nachgezogen (Nachweis: SRT-Konzept Regeln 35, 49, 53, Architektur-Absatz STA-022b,
  Mini-Spec `docs/specs/pferdestall/STA-022b-neue-pferde-ankuendigung.md`)
- [ ] PR/MR gemerged

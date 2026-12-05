---
id: STA-022
title: Neue Pferde – Ankündigung, Einzug, Zeichen am Menü, Fortschritt löschen
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016, STA-017, STA-008, STA-018, STA-019, STA-020, STA-021]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Weitere Pferde kommen als Belohnung
dazu: für geschaffte Parcours, für Auszeichnungen und für Pflege. Das Kind soll merken, dass es ein
Pferd verdient hat, den Einzug miterleben und das neue Pferd gleich selbst gestalten.

Welle 4 laut Architektur (PR „Stall"), nach STA-018 bis STA-021 und vor STA-023. Für das Kind
sichtbar.

Ist (nach STA-016, STA-017, STA-008 und STA-018 bis STA-021):
- Erfüllte Einzugs-Bedingungen sind im Spielstand vermerkt, und die Einzüge stehen an (STA-007,
  STA-008). Zu sehen ist davon nichts: keine Ankündigung, kein Zeichen, kein Einzug. Die Boxen 2 bis
  8 bleiben frei.
- Die Ritt-Sitzung meldet neue Pferde (bei Rittende in den Angaben der Ergebnisanzeige, mitten im
  Reiten als eigenes Ereignis; STA-008). Im Stall meldet der gemeinsame Pflege-Weg
  (`care-runner.js`, STA-016; genutzt von STA-018 bis STA-020) neue Pferde an seine
  Registrier-Stelle, wenn der Versorgt-Zähler 5 bzw. 15 erreicht. Niemand zeigt die Meldungen an.
- Der Stall-Bildschirm gibt der Navigation keine anstehenden Einzüge mit und führt beim Öffnen
  direkt zum Ziel des Einstiegs. Die Navigation (STA-003) kennt die Reihenfolge mit Einzügen und den
  Einzug während eines Besuchs schon.
- Der Einzugs-Schritt ist nur über den Testhaken erreichbar und wird dort ohne Animation sofort
  abgeschlossen (Zwischenstand aus STA-016). Die Datei dafür (`move-in.js`) hat STA-016 mit fester
  Schnittstelle und leerem Inhalt angelegt und registriert. Den Einzug speichert der
  Stall-Bildschirm schon mit dem Beginn dieses Schritts (STA-016, Dienst aus STA-007).
- „Aussehen/Name" hat die Fassung „nach dem Einzug" mit „Weiter" (STA-017). Der Ablauf, in dem das
  Pferd vom Eingang der Stallgasse in seine Box geht, liegt in der Szene vor (STA-013). Der Bestand
  setzt Krippe und Tränke jeder Box; in einer freien Box ist die Krippe leer, und in der Tränke
  steht wenig Wasser (STA-013).
- Die drei Einstiege in den Stall gibt es: Hauptmenü (STA-016), „Zum Stall" und „Zurück" aus der
  Parcours-Auswahl (STA-021).
- „Fortschritt löschen" entfernt schon alle Pferde außer dem Startpferd (STA-007); die
  Sicherheitsabfrage sagt das noch nicht.

Zwischenstand zwischen den beiden PRs: Bedingungen, die das Kind mit dem PR „Grundlagen" erfüllt
(noch ohne sichtbaren Stall), sind still vermerkt (STA-008). Startet es zum ersten Mal die Version
mit dem Stall, gelten sie als schon erfüllt: keine Ankündigung, nur das Zeichen am Menüeintrag
(Regel 26; Architektur, Abschnitt „Umsetzungswellen und Datei-Ownership").

Soll:

| Bedingung erfüllt | Ankündigung | Einzug |
| --- | --- | --- |
| bei Rittende (Parcours beendet oder Auszeichnung „bei Rittende") | Zeile in der Ergebnisanzeige, keine Einblendung | beim nächsten Öffnen des Stalls |
| mitten im Reiten (Auszeichnung „sofort") | kurze Einblendung nach der Einblendung der Auszeichnung | beim nächsten Öffnen des Stalls |
| im Stall (Versorgt-Zähler) | kurze Einblendung | beim Wechsel aus der Nahansicht in die Gasse |
| schon erfüllt, wenn die Version mit dem Stall zum ersten Mal startet | keine; nur das Zeichen am Menüeintrag | beim ersten Öffnen des Stalls |

Die Ankündigung nennt weder Name noch Box: „Ein neues Pferd zieht in deinen Stall ein!". Der Einzug
läuft von selbst ab und gilt als geschehen und gespeichert, sobald er beginnt (Regel 26).

Datei-Ownership laut Architektur:
- Im Stall-Bildschirm füllt dieses Ticket nur `move-in.js`, ergänzt nur seinen Abschnitt in
  `i18n/stable.js` und `styles/stable.css` (Abschnitt von STA-016 angelegt) und legt eine eigene
  Smoke-Datei an. `stable-screen.js`, `care-runner.js`, `stable-icons.js`, der Testhaken
  (`src/adapters/platform/test-hooks.js`) und `tests/smoke/stable.spec.js` gehören STA-016 und
  bleiben unverändert. Fehlt an einer festen Schnittstelle doch etwas, gilt die Zusatz-Regel der
  Architektur („Feste Schnittstellen"): nur additiv erweitern, im Bericht nennen, in der
  Architektur nachtragen.
- Kette von `ride-screen.js`: STA-007 (nur lesen), STA-008 (nur die Übergabe der Reiteinheit),
  STA-015, STA-021, danach dieses Ticket. STA-016 ändert die Datei nicht.
- Kette von `courses/screens.js`: STA-021, danach dieses Ticket.
- Kette von `tests/smoke/profile.spec.js`: STA-001, STA-007, STA-016, danach dieses Ticket.
- Der Text der Sicherheitsabfrage (`reset.question`) bleibt in `i18n/profile.js` und wird dort
  ergänzt; er zieht nicht nach `i18n/stable.js` um.
- Dieses Ticket läuft in Welle 4 allein (nach STA-018 bis STA-021, vor STA-023). Es gibt keine
  parallele Änderung an `courses/screens.js`, `menu.js`, den bestehenden Smoke-Tests und dem
  SRT-Konzept. Drei seiner SRT-Regeln haben frühere Tickets schon geändert: Regel 35 (STA-021),
  Regel 48 (STA-007), Regel 53 (STA-016).

## Ziel
Das Kind erfährt sofort, wenn es ein neues Pferd verdient hat, sieht am Menüeintrag „Stall", dass
ein Pferd wartet, erlebt im Stall den Einzug und gibt dem Pferd Namen und Aussehen.

## Scope
- In:
  - Regel 26: Ankündigung wie bei Auszeichnungen (Ergebnisanzeige bzw. Einblendung), ohne Name und
    Box; keine Ankündigung für Bedingungen, die beim ersten Start der Version mit dem Stall schon
    erfüllt sind; Zeichen am Menüeintrag „Stall"; Einzug im Stall mit Freude, der von selbst abläuft
    und mit seinem Beginn als geschehen und gespeichert gilt; danach „Aussehen/Name" mit „Weiter".
  - Regel 25: Jede Bedingung bringt ihr Pferd in genau ihre Box; Bedingungen eines bestehenden
    Spielstands („mindestens").
  - Regel 8 (Teil): Schritt 2 der Einstiegs-Reihenfolge (alle anstehenden Einzüge in Reihenfolge der
    Box-Nummer) und Einzug während eines Stallbesuchs.
  - Regel 10 (Teil): Geht während eines Einzugs die 3D-Darstellung verloren, gilt der Einzug als
    abgeschlossen; danach steht das Pferd in seiner Box, und „Aussehen/Name" erscheint.
  - Regel 15 (Teil): Nach dem Einzug sind Krippe und Tränke der bezogenen Box gefüllt.
  - Regel 24 (Teil): Einblendung im Stall, wenn der Versorgt-Zähler eine Bedingung erfüllt.
  - Regel 27: Ein neues Pferd erscheint mit den Vorgaben seiner Box und ohne offene Bedürfnisse, mit
    sauberer Box und ohne Decke.
  - Regel 33 (Teil): Text der Sicherheitsabfrage von „Fortschritt löschen".
  - Grenzfälle „Alle 8 Boxen belegt", „Zwei Bedingungen gleichzeitig erfüllt", „Bedingung im freien
    Modus erfüllt", „Bedingung in der Nahansicht erfüllt".
  - Module laut Architektur:
    - Dieses Ticket füllt `src/adapters/ui/screens/stable/move-in.js` (Ansicht `moveIn`). Es
      ersetzt den Zwischenstand aus STA-016 (Einzugs-Schritt ohne Animation sofort abgeschlossen).
      STA-016 hat die Datei schon registriert. Was das Modul braucht, gibt ihm die feste
      Schnittstelle aus STA-016 (Architektur, „Feste Schnittstellen"): Es liefert die anstehenden
      Einzüge für die Fakten der Navigation, wird in der Ansicht `moveIn` mit der Box aufgerufen
      und meldet das Ende des Schritts. Es bekommt die Stall-Szene, die Navigation, das Lesemodell
      des Stalls, das Nachführen des Bestands, die zufriedene Reaktion des Pflege-Wegs, die
      Registrier-Stelle für neue Pferde, den Platz für den Text des Einzugs, die Dienste der App
      (Ebene für Einblendungen) und die Meldung „3D-Darstellung verloren".
    - Ablauf im Modul: Es startet `stable.play('moveIn', box, { appearance })` aus STA-013 und
      gibt dabei das Aussehen des neuen Pferdes mit (`{ size, coat, marking }` aus dem Lesemodell
      des Stalls für diese Box); ohne diese Angabe gibt es keinen Einzug. Dazu zeigt es den Text
      `stable.moveIn` in dem Platz, den es dafür bekommt. Im Bild erscheint das Pferd über
      `play('moveIn')`, nicht über `setRoster`.
      Ist das Pferd angekommen, führt das Modul den Bestand nach, über die eine Stelle des
      Stall-Bildschirms dafür (Szene über `setRoster`, Anzeige aus dem Lesemodell; STA-016): Die
      Szene übernimmt das Pferd ohne Sprung, und Krippe und Tränke der Box sind gefüllt (STA-013).
      Das Modul ruft `setSupplies` nicht selbst auf. Danach zeigt es die zufriedene Reaktion des
      Pferdes (`emote('content')` aus STA-011 mit Glanz aus STA-010, Schnauben und Wiehern aus
      STA-006) über die einzeln abrufbare zufriedene Reaktion des gemeinsamen Pflege-Wegs; es baut
      keine zweite Fassung dieser Reaktion. Die Reaktion meldet ihr Ende, sobald ihre Bewegung
      vorbei ist (Dauer aus `emote`, ohne das Ausklingen des Glanzes; STA-016). Erst dann meldet
      das Modul dem Stall-Bildschirm das Ende des Schritts; der Bildschirm sendet der Navigation
      `moveInDone` (STA-016).
    - HUD während des Einzugs: In der Ansicht `moveIn` zeigt das HUD des Bildschirms (STA-016)
      keine Buttons (kein „Zurück", keine Pfeile, keine sieben Buttons, kein Platz für den
      ?-Button). Sichtbar ist dort nur, was dieses Modul in seinen Platz legt: der Text des
      Einzugs. Das Modul legt keine Buttons an.
    - Der Effekt `moveIn` der Navigation entsteht mit dem Eintritt in die Ansicht `moveIn`; beginnt
      der Einstieg direkt mit einem Einzug, liefert ihn schon `enterStable`. Der Stall-Bildschirm
      führt ihn seit STA-016 aus: Er legt das Pferd sofort über `moveIn(store, box)` aus
      `src/application/stable-service.js` an (damit gespeichert). Dieses Ticket ändert daran
      nichts; es prüft es mit dem Einzug im Spiel.
    - Verlust der 3D-Darstellung während des Einzugs: Das Modul bekommt die Meldung
      „3D-Darstellung verloren", beendet den Ablauf sofort (`cancel()`, das Pferd steht in seiner
      Box), führt den Bestand nach und meldet dem Stall-Bildschirm das Ende des Schritts. Der
      Bildschirm sendet der Navigation daraufhin `moveInDone` wie nach jedem Ende; von sich aus
      sendet er es bei einem Verlust nicht (Navigation aus STA-003, Hinweis-Ebene aus STA-016).
      Die zufriedene Reaktion wird in diesem Fall nicht nachgeholt.
    - Einstiegs-Reihenfolge: Der Stall-Bildschirm fragt `move-in.js` nach den anstehenden Einzügen
      für die Fakten der Navigation (`facts.pending`; feste Schnittstelle aus STA-016). Ab diesem
      Ticket liefert die Datei sie aus `pendingMoveIns`, beim Öffnen und während des Besuchs; bis
      dahin liefert sie keine. Die Ansicht `editor` (`afterMoveIn`) stellt `appearance-editor.js`
      aus STA-017 dar.
    - `src/adapters/ui/announce-toast.js` (aus `screens/profile/badge-toast.js` verallgemeinert,
      samt Unit-Test): Einblendung „neues Pferd" beim Reiten und im Stall; Text `stable.announce`.
      Die Einblendung der Auszeichnungen nutzt danach dasselbe Modul und bleibt für das Kind
      unverändert. Das Symbol für „neues Pferd" (Inline-SVG) legt dieses Ticket in
      `announce-toast.js` an. Das Zeichen am Menüeintrag (`menu.js`) und die Zeile der
      Ergebnisanzeige (`courses/screens.js`) nutzen es von dort. `stable-icons.js` (STA-016)
      enthält dieses Symbol nicht und bleibt unverändert.
    - Ankündigung im Stall: Dieses Ticket hängt die Einblendung an die Registrier-Stelle des
      gemeinsamen Pflege-Wegs (`care-runner.js`, STA-016). Sie bekommt dort `newHorses` jeder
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
      Menüeintrag im eigenen Abschnitt von `styles/stable.css`. Der bestehende Text
      `reset.question` (Deutsch und Englisch) wird an seiner bisherigen Stelle ergänzt
      (`i18n/profile.js`).
    - Eigene Smoke-Datei `tests/smoke/stable-move-in.spec.js` (Ergebnisanzeige mit Ankündigung,
      Einblendung beim Reiten und im Stall, Zeichen am Menüeintrag, Einzug bei allen drei
      Einstiegen, zwei Einzüge nacheinander, Einzug während eines Besuchs, Neuladen und Verlust der
      3D-Darstellung während des Einzugs, Krippe und Tränke nach dem Einzug, Sicherheitsabfrage,
      568 × 320 Pixel). Zustand über `__zhfTest.stable()` (STA-016): Ansicht (`view`), Box, je
      Pferd Box, Name, Größe und offene Bedürfnisse (`horses`), je Box Heu in der Krippe und
      Wasserstand der Tränke (`boxes`; so wird „Krippe und Tränke nach dem Einzug" geprüft,
      Bildschirmfotos nur zusätzlich), sichtbare Buttons (`buttons`). Der Test wartet auf
      `settled` statt auf feste Zeiten; während eines Einzugs ist `settled` falsch. Der Prüfweg
      nutzt vorbereitete Spielstände mit vermerkter Bedingung und freier Box.
    - Bestehende Smoke-Tests bleiben grün. Angepasst wird nur, was durch dieses Ticket bricht:
      `tests/smoke/profile.spec.js` (nach STA-016; Einblendung der Auszeichnung nach dem Umbau,
      Text der Sicherheitsabfrage). Die Smoke-Datei von STA-017
      (`tests/smoke/stable-appearance.spec.js`) erreicht „Aussehen/Name" nach dem Einzug über den
      Testhaken jetzt erst nach dem Ablauf. Sie wartet auf die Ansicht „Aussehen/Name" (Zustand
      des Testhakens), nicht auf eine Zeit, und bleibt deshalb gültig; dieses Ticket ändert sie
      nicht.
  - SRT-Konzept anpassen: Regel 35 (Ankündigung neuer Pferde in der Ergebnisanzeige), Regel 48
    (Text der Sicherheitsabfrage; Verweis auf Regel 33 des Stall-Konzepts), Regel 49 (Ankündigung
    erfüllter Einzugs-Bedingungen wie Auszeichnungen), Regel 53 (Zeichen für anstehende Einzüge am
    Menüeintrag „Stall"). Dieses Ticket ändert in jeder Regel nur die Sätze zu seinem Verhalten
    und lässt die übrigen Sätze stehen. Die Fassungen früherer Tickets bleiben stehen: in Regel 35
    der Satz zu „Zum Stall" (STA-021), in Regel 48 das Verhalten von „Fortschritt löschen"
    (STA-007), in Regel 53 der Menüeintrag „Stall" statt „Mein Pferd" (STA-016).
- Out:
  - Erkennen und Speichern erfüllter Bedingungen, anstehende Einzüge im Spielstand, stilles
    Vermerken ohne sichtbaren Stall (Regeln 25, 26, 32): STA-002 (Fachlogik), STA-007 (Spielstand,
    bestehender Spielstand beim Start), STA-008 (beim Reiten).
  - Navigations-Logik für Reihenfolge, Einzug während des Besuchs und „gilt mit seinem Beginn als
    geschehen" (Regeln 8, 26): STA-003. Dieses Ticket bindet sie an.
  - Anlegen und Registrieren von `move-in.js` mit fester Schnittstelle, Speichern des Einzugs mit
    dem Beginn des Einzugs-Schritts (Aufruf des Dienstes), gemeinsamer Pflege-Weg mit der
    Registrier-Stelle für neue Pferde (Meldung sofort mit dem Ergebnis der Pflege-Aktion) und der
    einzeln abrufbaren zufriedenen Reaktion, die ihr Ende meldet, Anlegen der Abschnitte in
    `i18n/stable.js` und `styles/stable.css`, `tests/smoke/stable.spec.js`: STA-016.
  - Weg des Pferdes in die Box, Vorderwände und Tür dabei (alle Vorderwände stehen, die Tür der Box
    steht offen, solange das Pferd hindurchgeht), Kamera, das sofortige Beenden des Ablaufs und
    das Anlegen des einziehenden Pferdes aus dem mitgegebenen Aussehen (Regeln 26, 27): STA-013.
  - Zufriedene Reaktion als Bewegung und ihre Dauer: STA-011. Glänzendes Fell: STA-010. Klänge:
    STA-006.
    Zuordnung der zufriedenen Reaktion zu Bewegung und Geräusch: STA-016.
  - Inhalt von „Aussehen/Name" nach dem Einzug: Vorgaben vorgewählt, „Weiter", Esc wie „Weiter",
    Vorgabe-Name folgt der Sprache; Neuladen, während „Aussehen/Name" nach dem Einzug offen ist
    (Regeln 26, 27): STA-017.
  - Startzustand „ohne gegebene Extras" (Regel 27): STA-002.
  - Schild der Box: freie Box mit Symbol und Text der Bedingung, belegte Box mit dem Namen des
    Pferdes (Regeln 4, 5): STA-016.
  - Krippe und Tränke in der Szene, ihr Aussehen leer und gefüllt (Regel 15): STA-012. Krippe und
    Tränke aus dem Bestand setzen, auch für die frisch bezogene Box, und das eingezogene Pferd ohne
    Sprung übernehmen: STA-013. Dieses Ticket löst nach dem Einzug nur das Nachführen des Bestands
    aus.
  - Hinweis-Ebene bei Verlust der 3D-Darstellung und Wiederherstellung (Regel 10): STA-016. Die
    Hinweis-Ebene (`graphics-lost-overlay.js`) nutzt nur der Stall; der Reit-Bildschirm behält
    seinen bisherigen Hinweis und wird dafür nicht geändert.
  - Schritt 1 der Einstiegs-Reihenfolge (Stall-Tipps vor den Einzügen) und der ?-Button selbst
    (Regeln 8, 37): STA-023. HUD ohne Buttons und ohne Platz für den ?-Button in der Ansicht des
    Einzugs: STA-016.
  - Was „Fortschritt löschen" entfernt und zurücksetzt (Regel 33): STA-007.
  - Versorgt-Zähler erhöhen (Regel 24): STA-002, STA-007; Pflege über die Oberfläche: STA-016
    (gemeinsamer Pflege-Weg), STA-018 bis STA-020.
  - „Zum Stall" und „Zurück" aus der Parcours-Auswahl als Einstiege, Button „Zum Stall" in der
    Ergebnisanzeige (Regeln 28, 29): STA-021.
  - Testhaken (`__zhfTest.stable()` mit seinen Feldern, `__zhfTest.stableEnter`): STA-016. Dieses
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
| Einzug | Kamera in der Stallgasse, das neue Pferd im Bild; es zeigt von Beginn an Größe, Fellfarbe und Abzeichen aus den Vorgaben seiner Box und kommt vom Eingang der Stallgasse durch die offene Tür in seine Box (Ablauf aus STA-013; alle Vorderwände stehen); dazu ein kurzer fröhlicher Text. Ist es angekommen, zeigt es Freude mit der zufriedenen Reaktion (Ohren entspannt, Schnauben, glänzendes Fell, Wiehern). Ist die Bewegung der Reaktion zu Ende, erscheint von selbst „Aussehen/Name" | läuft von selbst ab: keine Buttons, kein „Zurück", keine Pfeile, kein ?-Button; zu sehen ist nur der Text des Einzugs. Tipps und Tasten bewirken nichts. Stall-Atmosphäre |
| Einzug, 3D-Darstellung geht verloren | Hinweis-Ebene (STA-016). Nach der Wiederherstellung steht das Pferd in seiner Box, und „Aussehen/Name" mit „Weiter" erscheint | der Einzug gilt als abgeschlossen (Regel 10) |
| „Aussehen/Name" nach dem Einzug | Vorgaben der Box vorgewählt; nur „Weiter" | wie in STA-017: „Weiter" grün |
| Box nach dem Einzug | das Pferd steht in seiner Box; in der Krippe liegt Heu, die Tränke ist gefüllt; die Box sieht sauber aus | Krippe und Tränke aus dem Bestand (STA-013); bis zum Einzug war die Krippe leer, und in der Tränke stand wenig Wasser |
| Gasse nach dem Einzug | das Schild der Box zeigt den Namen des Pferdes statt der Bedingung | Schild aus STA-016 |
| Sicherheitsabfrage „Fortschritt löschen" | bisherige Frage, ergänzt um den Satz, dass die anderen Pferde ausziehen; „Löschen", „Abbrechen" | unverändert: „Löschen" rot, „Abbrechen" hell mit Rahmen; bei 568 × 320 Pixeln vollständig sichtbar |

## Akzeptanzkriterien
### Ankündigung beim Reiten
- [ ] Wird eine Einzugs-Bedingung mit einem beendeten Ritt erfüllt (Parcours 1, 3 oder 5 beendet,
  oder 3 bzw. 6 Auszeichnungen durch eine Auszeichnung „bei Rittende"), kündigt die Ergebnisanzeige
  dieses Ritts das neue Pferd an (Regeln 25, 26).
- [ ] In diesem Fall erscheint keine Einblendung (Regel 26).
- [ ] Wird eine Einzugs-Bedingung mitten im Reiten durch eine „sofort" vergebene Auszeichnung
  erfüllt, erscheint eine kurze Einblendung für das neue Pferd, nach der Einblendung der
  Auszeichnung (Regel 26).
- [ ] Die Einblendung unterbricht das Reiten nicht: Das Pferd läuft weiter, eine laufende Zeit läuft
  weiter, und die Steuerung bleibt bedienbar, wie bei Auszeichnungen (Regel 26, SRT-Regel 49).
- [ ] Das gilt im Vorstart, im Parcours-Ritt (auch in einem später abgebrochenen Ritt) und im freien
  Modus, z. B. bei der 3. Auszeichnung durch „Springmaus" (Regel 26).
- [ ] Ein so eingeblendetes Pferd steht nicht noch einmal in der Ergebnisanzeige eines danach
  beendeten Ritts (Regel 26).
- [ ] Werden mit demselben Ritt zwei Bedingungen erfüllt, kündigt die Ergebnisanzeige beide neuen
  Pferde an (Regeln 25, 26).
- [ ] Eine schon früher erfüllte Bedingung wird nicht noch einmal angekündigt, z. B. wenn Parcours 1
  ein weiteres Mal beendet wird (Regel 25).

### Ankündigung im Stall
- [ ] Erreicht der Versorgt-Zähler durch eine Versorgung 5 bzw. 15, erscheint im Stall eine kurze
  Einblendung für das neue Pferd (Regeln 24, 26).
- [ ] Ist diese Versorgung der Start von Trockenführen oder Abspritzen, erscheint die Einblendung
  mit dem Start; der Ablauf läuft dabei weiter (Regeln 22, 24, 26).
- [ ] Die Einblendung unterbricht die Pflege nicht: Das Kind kann währenddessen weiter pflegen, und
  die Einblendung verschwindet von selbst (Regel 26, SRT-Regel 49).

### Text der Ankündigung
- [ ] Die Ankündigung nennt weder den Namen des Pferdes noch seine Box. Auf Deutsch lautet sie „Ein
  neues Pferd zieht in deinen Stall ein!". Das gilt für die Zeile in der Ergebnisanzeige, die
  Einblendung beim Reiten und die Einblendung im Stall (Regel 26).

### Zeichen am Menüeintrag
- [ ] Solange mindestens ein Einzug ansteht, trägt der Menüeintrag „Stall" im Hauptmenü ein kleines
  Zeichen für ein neues Pferd (Regel 26).
- [ ] Steht kein Einzug an, trägt der Menüeintrag kein Zeichen. Nach dem letzten anstehenden Einzug
  ist das Zeichen weg (Regel 26).
- [ ] Das Zeichen übersteht das Schließen und Neuladen der App, solange Einzüge anstehen (Regeln 26,
  32).
- [ ] Für Bedingungen, die schon erfüllt sind, wenn das Kind die Version mit dem Stall zum ersten
  Mal startet, gibt es keine eigene Ankündigung: keine Einblendung und keine Zeile in einer
  Ergebnisanzeige. Der Menüeintrag „Stall" trägt das Zeichen (Regeln 25, 26).
- [ ] Das gilt für einen Spielstand aus der Zeit vor dem Stall und ebenso für Bedingungen, die mit
  der Zwischenversion ohne sichtbaren Stall erfüllt wurden (Regel 26).
- [ ] Die Pferde zu diesen Bedingungen ziehen beim ersten Öffnen des Stalls ein, in Reihenfolge der
  Box-Nummer (Regeln 8, 25).

### Einzug beim Öffnen des Stalls
- [ ] Stehen beim Öffnen des Stalls Einzüge an, finden alle vor dem Ziel des Einstiegs statt,
  nacheinander in Reihenfolge der Box-Nummer. Das gilt für alle drei Einstiege: Hauptmenü, „Zum
  Stall" und „Zurück" aus der Parcours-Auswahl (Regel 8).
- [ ] Bei jedem Einzug kommt das neue Pferd sichtbar in seine Box (Regel 26).
- [ ] Das neue Pferd zeigt schon während des Einzugs die Größe, die Fellfarbe und das Abzeichen aus
  den Vorgaben seiner Box (Regeln 26, 27).
- [ ] Ist das Pferd in seiner Box angekommen, zeigt es Freude: Es reagiert sichtbar und hörbar wie
  ein zufriedenes Pferd (Ohren entspannt, Schnauben, glänzendes Fell, Wiehern) (Regeln 17, 26).
- [ ] Der Einzug läuft von selbst ab: Das Kind muss nichts tun. Währenddessen gibt es keine Buttons
  (auch kein „Zurück" und keine Pfeile); zu sehen ist nur der kurze Text des Einzugs. Kein Tipp und
  keine Taste (Esc, Pfeiltasten, Enter) beendet oder überspringt ihn (Regel 26).
- [ ] Das Pferd zieht in genau die Box seiner Bedingung ein, auch wenn Boxen mit kleinerer Nummer
  noch frei sind. Beispiel: 3 Auszeichnungen, bevor Parcours 3 beendet ist, lassen ein Pferd in
  Box 5 einziehen; die Boxen 3 und 4 bleiben frei (Regel 25).
- [ ] Nach jedem Einzug erscheint von selbst „Aussehen/Name" dieses Pferdes mit den Vorgaben seiner
  Box und mit „Weiter" statt „Zurück" (Regeln 26, 27).
- [ ] „Aussehen/Name" erscheint erst, wenn die Bewegung der zufriedenen Reaktion zu Ende ist
  (Regeln 17, 26).
- [ ] „Weiter" (am PC auch Esc) setzt die Reihenfolge fort: Es folgt der nächste anstehende Einzug,
  nach dem letzten das Ziel des Einstiegs (Regeln 8, 26).
- [ ] Das Ziel ist dasselbe wie ohne Einzüge: über das Hauptmenü die Gasse vor der Box des gewählten
  Pferdes, über „Zum Stall" und „Zurück" aus der Parcours-Auswahl die Nahansicht des gewählten
  Pferdes, nicht die des neuen Pferdes (Regel 8).
- [ ] Werden zwei Bedingungen gleichzeitig erfüllt (z. B. im selben Ritt Parcours 1 beendet und die
  3. Auszeichnung erhalten), ziehen beim nächsten Öffnen des Stalls beide Pferde ein: erst Box 2 mit
  „Aussehen/Name" und „Weiter", dann Box 5 mit „Aussehen/Name" und „Weiter" (Regeln 8, 25).
- [ ] Ein Einzug ändert das gewählte Pferd nicht (Regeln 8, 28).
- [ ] Jeder Einzug findet genau einmal statt: Beim nächsten Öffnen des Stalls erscheint er nicht
  wieder (Regel 25).

### Ein Einzug gilt mit seinem Beginn
- [ ] Ein Einzug gilt als geschehen und ist gespeichert, sobald er beginnt: Von da an ist die Box
  belegt, und dieser Einzug steht nicht mehr an (Regel 26).
- [ ] Wird die App während eines Einzugs geschlossen oder neu geladen, steht das Pferd beim nächsten
  Öffnen des Stalls mit den Vorgaben seiner Box in seiner Box. Der Einzug und „Aussehen/Name" mit
  „Weiter" erscheinen für dieses Pferd nicht noch einmal (Regel 26).
- [ ] Ein Einzug, der noch nicht begonnen hat, geht durch Schließen oder Neuladen der App nicht
  verloren: Er steht weiter an und findet beim nächsten Öffnen des Stalls statt (Regeln 8, 32).
- [ ] Geht während eines Einzugs die 3D-Darstellung verloren, gilt der Einzug als abgeschlossen:
  Nach der Wiederherstellung steht das Pferd in seiner Box, und es folgt „Aussehen/Name" mit
  „Weiter" wie nach jedem Einzug (Regeln 10, 26).

### Einzug während eines Stallbesuchs
- [ ] Wird eine Bedingung in der Nahansicht erfüllt (5. bzw. 15. Versorgung), findet der Einzug
  statt, sobald das Kind mit „Zurück" aus der Nahansicht in die Gasse wechselt: Einzug, dann
  „Aussehen/Name" mit „Weiter" (Regeln 8, 26).
- [ ] Danach steht die Kamera in der Gasse vor der Box des eingezogenen Pferdes, bei mehreren vor
  der Box des zuletzt eingezogenen (Regel 8).
- [ ] Der Wechsel zum Nachbarpferd, das Öffnen und Schließen einer Auswahl, das vorzeitige Beenden
  von Trockenführen oder Abspritzen, „Aussehen/Name" und „Reiten" samt „Zurück" aus der Wahl lösen
  keinen Einzug aus (Regel 8).
- [ ] Verlässt das Kind den Stall über die Wahl nach „Reiten", bevor der Einzug stattgefunden hat,
  findet er beim nächsten Öffnen des Stalls statt. Bis dahin trägt der Menüeintrag „Stall" das
  Zeichen (Regeln 8, 26).

### Nach dem Einzug
- [ ] Nach dem Einzug ist die Box belegt: In der Gasse steht das Pferd sichtbar in seiner Box, das
  Schild der Box zeigt statt der Bedingung den Namen des Pferdes, und ihre Nahansicht lässt sich
  öffnen (Regeln 4, 5, 25).
- [ ] Ändert das Kind nach dem Einzug nichts, hat das Pferd Name, Größe, Fellfarbe und Abzeichen
  seiner Box aus der Tabelle in Regel 27; das gilt für jede der Boxen 2 bis 8. Beispiel Box 7 auf
  Deutsch: „Karamell", Pony, Falbe, Stern (Regel 27).
- [ ] Ein neues Pferd beginnt ohne offene Bedürfnisse, mit sauberer Box und ohne Decke: Seine
  Nahansicht zeigt kein Bedürfnis-Symbol, die Box sieht sauber aus, und das Pferd trägt keine Decke
  (Regel 27).
- [ ] Nach dem Einzug sind Krippe und Tränke der bezogenen Box gefüllt: In der Krippe liegt Heu,
  und die Tränke ist gefüllt. Das gilt auch nach einem Einzug, bei dem die 3D-Darstellung verloren
  ging (Regeln 15, 27).
- [ ] Der Einzug bleibt gespeichert: Nach „Weiter" und einem Neuladen der Seite steht das Pferd in
  seiner Box, mit den zuletzt gewählten Werten (Regeln 26, 32).
- [ ] Sind alle 7 Bedingungen erfüllt und alle Einzüge erfolgt, sind alle 8 Boxen belegt: Die Gasse
  zeigt keine freie Box mehr, es folgt keine weitere Ankündigung, und der Menüeintrag „Stall" trägt
  kein Zeichen (Regeln 25, 26).

### Fortschritt löschen
- [ ] Die Sicherheitsabfrage von „Fortschritt löschen" sagt, dass die anderen Pferde ausziehen
  (Regel 33).
- [ ] Wird die Abfrage abgebrochen, bleiben alle Pferde im Stall (Regel 33, SRT-Regel 48).
- [ ] Nach dem Löschen steht nur das Startpferd im Stall. Die Boxen 2 bis 8 sind frei und zeigen
  wieder ihre Bedingung, und der Menüeintrag „Stall" trägt kein Zeichen (Regel 33).
- [ ] Danach lassen sich die Pferde neu verdienen: Wird eine Bedingung erneut erfüllt, wird das
  Pferd wieder angekündigt und zieht mit den Vorgaben seiner Box wieder ein (Regeln 27, 33).

### Texte und Größen
- [ ] Die Texte der Ankündigungen, des Einzugs und der Sicherheitsabfrage gibt es auf Deutsch und
  Englisch. Ankündigung und Einzug sind freundlich formuliert, nie drängend (Regel 15, SRT-Regel 6).
- [ ] Die Einblendung für ein neues Pferd verhält sich wie die Einblendung einer Auszeichnung: Sie
  verdeckt beim Reiten keine Bedienelemente und im Stall keinen Button und verschwindet von selbst
  (Regel 26, SRT-Regel 49).
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat ist in der Ergebnisanzeige auch mit den Zeilen
  für neue Pferde kein Button verdeckt, und keiner braucht Scrollen; die Sicherheitsabfrage ist mit
  dem ergänzten Text vollständig sichtbar (Regel 36).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 5, 8, 10, 15, 17, 22, 24, 25, 26, 27, 28, 32,
  33, 36; Begriffe „Einzug", „Versorgt", „Gewähltes Pferd"; Grenzfälle „Alle 8 Boxen belegt", „Zwei
  Bedingungen gleichzeitig erfüllt", „Bedingung im freien Modus erfüllt", „Bedingung in der
  Nahansicht erfüllt"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 35, 48, 49, 53, 57. Dieses Ticket passt dort an: Regeln 35, 48, 49, 53 (siehe Scope).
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
- Vorgänger: STA-016 (Stall-Bildschirm mit `move-in.js`, Registrier-Stelle für neue Pferde,
  einzeln abrufbarer zufriedener Reaktion und Testhaken), STA-017 („Aussehen/Name" nach dem
  Einzug), STA-008 (neue Pferde beim Reiten erkennen), STA-018, STA-019, STA-020 (Pflege, die den
  Versorgt-Zähler erhöht), STA-021 („Zum Stall", „Zurück" aus der Parcours-Auswahl,
  `ride-screen.js`, `courses/screens.js`)
- Nachfolger: STA-023 (Stall-Tipps vor den Einzügen)
- Verwandt: STA-002 (Fachlogik), STA-003 (Navigation), STA-006 (Klang), STA-007 (Spielstand,
  „Fortschritt löschen"), STA-010 (Glanz), STA-011 (zufriedene Reaktion), STA-013 (Ablauf
  „Einzug", Bestand mit Krippe und Tränke)
- Bisherige Auszeichnungen und „Fortschritt löschen":
  [SRT-005](../../springreiten-trainer/tasks/SRT-005-web-pferd-auszeichnungen.md); Ergebnisanzeige:
  [SRT-004](../../springreiten-trainer/tasks/SRT-004-web-parcours.md); Button-Farben:
  [SRT-010](../../springreiten-trainer/tasks/SRT-010-web-button-farben.md)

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

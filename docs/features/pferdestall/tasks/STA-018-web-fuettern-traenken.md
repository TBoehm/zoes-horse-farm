---
id: STA-018
title: Füttern und Tränken – Heu, Wasser und Extras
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

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Nach dem Reiten hat das Pferd
Hunger und Durst. Das Kind gibt ihm Heu und Wasser wie im echten Stall, dazu kleine Extras (Hafer,
Karotte, Apfel).

Welle 5 laut Architektur (Release 3), parallel zu STA-019, STA-020. Für das Kind sichtbar.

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
Zeiger für die Futter und das Feld `spots` im Testhaken braucht.

Ist (nach STA-016): Der Button „Füttern" der Nahansicht ist ausgegraut (leerer Inhalt, `available:
false`). Die Datei dafür (`selections/feed.js`) hat STA-016 mit fester Schnittstelle und leerem
Inhalt angelegt und registriert. Die Bausteine sind vorhanden, aber nicht verbunden:
- Fachlogik der Pflege (STA-002), Speichern (STA-007), Geräusche (STA-006).
- Glanz des Fells (STA-010); Kauen, Trinken und Reaktionen als Bewegung (STA-011).
- Krippe (leer oder mit Heu) und Tränke (wenig Wasser oder gefüllt) je Box (STA-012).
- Der Bestand steuert die Szene: Kopfhaltung des Pferdes, Krippe und Tränke zeigen Hunger und Durst
  schon beim Öffnen des Stalls (STA-013).
- Treffer für Kopf, Pferd und Tränke; Ziehen ab Button oder im Bild (STA-014).
- Gemeinsamer Pflege-Weg (`care-runner.js`, STA-016): Er ruft die Pflege auf, zeigt die Reaktion
  (Bewegung, Geräusch, Text), führt die Szene aus dem Bestand nach, zeigt bei „versorgt" die
  zufriedene Reaktion und meldet neue Pferde an eine Registrier-Stelle. Streicheln nutzt ihn schon.
- Symbol am Zeiger und Zuordnung jeder Reaktion zu Bewegung, Geräusch und Text (STA-016).

Soll: Die Auswahl „Füttern" zeigt Heu, Wasser, Hafer, Karotte und Apfel. Das Kind füttert und tränkt
durch Ziehen oder Antippen; das Pferd reagiert sichtbar und hörbar, Krippe und Tränke füllen sich.

Datei-Ownership laut Architektur: Dieses Ticket füllt nur `selections/feed.js`, ergänzt nur seinen
Abschnitt in `i18n/stable.js` und `styles/stable.css` (Abschnitt von STA-016 angelegt) und legt eine
eigene Smoke-Datei an. `stable-screen.js` und `platform/test-hooks.js` gehören STA-016 und bleiben
unverändert. So teilen die parallelen Tickets STA-018, STA-019 und STA-020 (Welle 5) keine Datei.
Einzige Ausnahme ist `tests/smoke/stable-release2.spec.js` (STA-016a, Stand von Release 2): Dieses
Ticket entfernt dort genau den Block „Füttern ausgegraut", weil es diesen Zustand aufhebt; die übrigen
Blöcke bleiben. Da jedes der drei Tickets nur seinen eigenen Block entfernt, dürfen sie parallel
laufen (Review-Runde 2 der Umplanung, 2026-12-06). (Hinweis 2026-12-09: Die Datei ist mit STA-023 gelöscht; die Blöcke sind entfernt.)

## Ziel
Das Kind stillt Hunger und Durst seines Pferdes selbst, verwöhnt es mit ein paar Extras und sieht
und hört, wie das Pferd frisst und zufrieden ist.

## Scope
- In:
  - Regel 18: Heu, Hafer, Karotte und Apfel geben, Wasser auffüllen; Ziehen oder Antippen; nur Heu
    stillt den Hunger, nur Wasser den Durst; Grenze für Extras; Kauen. Beim Antippen zählt jede
    Stelle des Pferdes, beim Ziehen der Kopf; woanders passiert nichts, das Futter bleibt gewählt.
  - Regel 20 (Teil): In der Auswahl ist ein Futter statt der Hand gewählt; die Hand ist beim Öffnen
    und nach dem Schließen gewählt.
  - Regel 23: Füttern und Tränken ohne Ziehen; Ziehen ab dem Button des Futters oder, wenn es schon
    gewählt ist, direkt im Bild; ein neuer Tipp wirkt sofort.
  - Regeln 15, 16, 17 für Hunger und Durst: Offener Hunger bzw. Durst ist am Pferd (Kopfhaltung), an
    Krippe und Tränke und als Symbol zu sehen und verschwindet nach Heu bzw. Wasser; freundliche
    Reaktion ohne offenes Bedürfnis; zufriedene Reaktion beim letzten Bedürfnis; neutral-freundliche
    Texte.
  - Regel 24: Der Versorgt-Zähler steigt, wenn Heu oder Wasser das letzte offene Bedürfnis erfüllt.
  - Regel 34 (Teil): Kauen und Wasser sind zu hören.
  - Module laut Architektur: Dieses Ticket füllt
    `src/adapters/ui/screens/stable/selections/feed.js` (Buttons der Auswahl, gewähltes Futter,
    Ziele, Aufruf des Pflege-Wegs). Was die Datei dafür bekommt, legt die feste Schnittstelle der
    Auswahl-Dateien fest (Architektur „Oberfläche", angelegt von STA-016): Platz für ihre Buttons,
    Lesemodell des Pferdes, Stall-Szene (Treffer, Abläufe und `horse(box)` für die Haltung des
    Pferdes), Navigation, Pflege-Weg, Zeiger-Fläche, Symbol am Zeiger und die Meldungen des
    Bildschirms. Die Buttons legt die Datei in ihrem Platz an, jeden mit Kennung;
    nur so erscheinen sie im Testhaken (`buttons`). `selections.js` (Rahmen der Auswahlen),
    `stable-screen.js`, `care-runner.js`, `reactions.js`, `drag-ghost.js` und `stable-icons.js`
    gehören STA-016 und bleiben unverändert; STA-016 hat die Datei schon registriert. Die Symbole
    der fünf Futter enthält `stable-icons.js` schon (STA-016); dieses Ticket braucht dafür keine
    eigenen Symbole. Fehlt an einer festen Schnittstelle doch etwas, gilt die Zusatz-Regel der
    Architektur („Feste Schnittstellen"): nur additiv erweitern, im Bericht nennen, in der
    Architektur nachtragen; ein weiteres Symbol liegt dann in der eigenen Datei dieses Tickets.
  - Jede Fütter-Aktion läuft über den gemeinsamen Pflege-Weg `care-runner.js` (STA-016) mit den
    Aktionen `feed` und `water`; dieses Ticket baut keinen eigenen Weg. Es übergibt dem Pflege-Weg
    die Aktion, die Box und den Trefferpunkt. Der Pflege-Weg ruft `careFor` aus
    `src/application/stable-service.js`, zeigt die Reaktion über `reactions.js` (Bewegung, Klang
    `chew` bzw. `water`, Sprechblase), führt die Szene aus dem Bestand nach (`setRoster`:
    Kopfhaltung, Krippe und Tränke über `setSupplies`; STA-013, Darstellung STA-012), zeigt bei
    `cared` die zufriedene Reaktion (`emote('content')` mit Schnauben und Wiehern, löst den Glanz
    mit aus) und meldet `newHorses` an die Registrier-Stelle. Dieses Ticket prüft das Ergebnis Ende
    zu Ende.
  - Die Zuordnung in `reactions.js` ist für dieses Ticket fest (STA-016, Scope und
    Akzeptanzkriterien): `eats` mit der Bewegung „Kauen" und Klang `chew`; `drinks` mit der
    Bewegung „Trinken" und Klang `water`; `full` mit der Bewegung „satt" ohne Klang `chew`. Dieses
    Ticket ändert `reactions.js` nicht.
  - Zeiger: Treffer über `stable.pick` mit `mouth` (ganzer Kopf, Ziel beim Ziehen), `horse` (jede
    Stelle des Pferdes, Ziel beim Antippen) und `trough`. Die Futter-Buttons meldet die Datei bei
    der Zeiger-Fläche als Startpunkt eines Ziehens an (`input/pointer-surface.js`, STA-014); das
    gewählte Futter folgt dem Zeiger über `drag-ghost.js` (STA-016). Beim Antippen führt das
    Symbol die Bewegung an der Stelle selbst aus; ein neuer Tipp lässt sie sofort an der neuen
    Stelle beginnen, ohne Warteschlange. Beides kann `drag-ghost.js` schon für alle fünf Futter
    (STA-016); dieses Ticket ruft die Datei nur auf.
  - Texte und Styles: Beschriftungen der fünf Futter (`stable.item.*`, DE und EN) im eigenen
    Abschnitt von `i18n/stable.js`; Styles der Auswahl im eigenen Abschnitt von `styles/stable.css`.
  - Eigene Smoke-Datei `tests/smoke/stable-feed.spec.js` (Füttern und Tränken mit Antippen, mit
    Ziehen ab Button und mit Ziehen im Bild; Krippe und Tränke; Grenze für Extras; 568 × 320
    Pixel). Das Ziehen ab Button wird hier Ende zu Ende im Browser nachgewiesen (Zeiger-Auswertung
    aus STA-014), auch dass es die Seite nicht scrollt und nicht zoomt.
  - Die Smoke-Datei liest den Stand über `__zhfTest.stable()` (STA-016): gewähltes Futter (`held`),
    offene Bedürfnisse je Pferd (`horses`), Lage von Kopf, Körperstellen, Krippe und Tränke
    (`spots`, `anchors`), Buttons mit Kennung, Rechteck und „ausgegraut" (`buttons`). Sie wartet
    auf `settled` statt auf feste Zeiten. Den Stand von Krippe und Tränke liest sie aus `boxes`
    (Heu in der Krippe, Wasserstand der Tränke); Bildschirmfotos der Nahansicht vor und nach dem
    Füttern kommen nur zusätzlich dazu.
- Out:
  - Gemeinsamer Pflege-Weg (Pflege aufrufen, Reaktion zeigen, Szene aus dem Bestand nachführen,
    zufriedene Reaktion bei „versorgt" auslösen, neue Pferde an die Registrier-Stelle melden),
    Rahmen der Auswahlen, Anlegen und Registrieren von `selections/feed.js`, Anlegen der Abschnitte
    in `i18n/stable.js` und `styles/stable.css`, `tests/smoke/stable.spec.js`: STA-016.
  - Fachlogik (welche Reaktion, Grenze für Extras, „versorgt"): STA-002. Speichern und
    Versorgt-Zähler im Spielstand: STA-007.
  - Wann Hunger und Durst entstehen und wann die Grenze für Extras wieder frei wird (Regeln 14, 18):
    STA-002, STA-008.
  - Kauen, Trinken, Kopfbewegung und zufriedene Reaktion als Bewegung (Regeln 15, 17, 18): STA-011.
    Glänzendes Fell (Regel 17): Darstellung STA-010, ausgelöst mit der zufriedenen Reaktion aus
    STA-011. Die Klänge selbst (Regel 34): STA-006.
  - Aussehen von Krippe (leer, mit Heu) und Tränke (wenig Wasser, gefüllt) und ihre Lage in der Box
    (Regel 15): STA-012. Krippe, Tränke und Kopfhaltung aus dem Bestand setzen, auch beim Öffnen des
    Stalls und nach dem Neuladen; Krippe und Tränke zeigen Hunger und Durst in jeder belegten Box,
    die Zeichen am Pferd nur bei voll dargestellten Pferden (Regeln 9, 15): STA-013.
  - Treffer für Kopf, Pferd und Tränke; Ziehen ab Button oder im Bild; abgebrochener Zeiger, zweiter
    Finger, Loslassen außerhalb des Bildes (Regeln 18, 23): STA-014. Dass die Zeiger-Fläche und die
    angemeldeten Buttons kein Scrollen, kein Zoomen und kein Markieren zulassen, prüft STA-014 als
    Eigenschaft der Zeiger-Fläche (Unit-Test). Im Browser weist STA-016 es für das Ziehen im Bild
    mit der Hand nach; dieses Ticket weist es für das Ziehen ab dem Button nach.
  - Testhaken `__zhfTest.stable()` mit seinen Feldern, auch für die Buttons dieser Auswahl:
    STA-016.
  - Sieben Buttons, Bedürfnis-Symbole, Streicheln mit Hand und Button, Symbol am Zeiger, Zuordnung
    Reaktion zu Bewegung, Geräusch und Text (Regeln 6, 15, 20): STA-016. Vorderwand der Box in der
    Nahansicht ausblenden (Regel 6): STA-013.
  - Kein ?-Button bei offener Auswahl (Regeln 6, 37): STA-023.
  - Einblendung „neues Pferd", wenn der Versorgt-Zähler eine Einzugs-Bedingung erfüllt (Regeln 24,
    26): STA-022 (hängt die Ankündigung an die Registrier-Stelle aus STA-016).
  - Putzen: STA-019. Box und Nach dem Ritt: STA-020.
  - Reiten trotz offener Bedürfnisse (Regel 16): STA-021.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle und der Abschnitt „Oberfläche" der
Architektur. Symbole sind Inline-Grafiken mit kurzer Beschriftung. Krippe und Tränke sind in der
Nahansicht frei zu sehen, weil die Vorderwand der Box dort ausgeblendet ist (Regel 6).

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| Auswahl „Füttern" offen, nichts gewählt | fünf Buttons in dieser Reihenfolge: Heu, Wasser, Hafer, Karotte, Apfel; dazu „Zurück". Sie ersetzen die sieben Buttons, die Pfeile und den ?-Button (kommt mit STA-023). Die Hand ist gewählt. | Futter-Buttons mindestens 64 × 64 Pixel mit sichtbarem Abstand. „Zurück" hell mit Rahmen, mindestens 44 × 44 Pixel. |
| Futter gewählt | der Button ist als gewählt markiert; das Futter folgt dem Zeiger | Markierung nicht nur über Farbe (Rahmen oder Zeichen) |
| Hunger offen | Krippe leer; Symbol für Hunger; das Pferd dreht den Kopf zum Futter (zur Krippe) | Darstellung neutral-freundlich, nie traurig oder drängend (Regel 15) |
| Durst offen | wenig Wasser in der Tränke; Symbol für Durst; das Pferd dreht den Kopf zur Tränke. Sind Hunger und Durst zugleich offen, dreht es ihn zum Futter. | wie oben |
| Heu gegeben bei offenem Hunger | Heu liegt in der Krippe; das Pferd kaut; Symbol für Hunger verschwindet | |
| Tränke aufgefüllt bei offenem Durst | die Tränke ist gefüllt; Symbol für Durst verschwindet | |
| Pferd frisst ein Extra | Pferd kaut; kurzer freundlicher Text | Text als Sprechblase, verdeckt weder Kopf noch Tränke |
| Satt, kein Durst oder Grenze für Extras erreicht | freundliche Reaktion des Pferdes, kurzer Text; Krippe und Tränke bleiben, wie sie sind | Texte neutral-freundlich, nie drängend (Regel 15) |
| Futter woanders losgelassen oder angetippt | nichts passiert; das Futter bleibt gewählt | keine Meldung |
| Letztes offenes Bedürfnis erfüllt | zufriedene Reaktion: Ohren entspannt, Schnauben, für einige Sekunden glänzendes Fell, Wiehern | |
| 568 × 320 Pixel im Querformat | alle Buttons ohne Scrollen sichtbar; Pferd und Tränke frei | Passen die Buttons nicht in eine Leiste, stehen sie in zwei Reihen bzw. Spalten |

## Akzeptanzkriterien
Jedes Kriterium nennt seinen Nachweis (Review-Runde 2 der Umplanung, 2026-12-06). Smoke-Tests
lesen den Zustand über den Testhaken; Bildschirmfotos kommen nur zusätzlich dazu. Gemessene Zahlen
stehen im PR.

Nachweis-Zuordnung (Mini-Spec `docs/specs/pferdestall/STA-018-fuettern-traenken.md`, Abschnitt
Verification). Browser-Tests gibt es nur für das, was kein Unit-Test belegen kann (Entscheidung
2026-12-08): Smoke = `tests/smoke/stable-feed.spec.js` mit „S4, T3" (Größe, Abstand, Rahmen im echten
Layout), „F1, F2, F3" (echte Maus-Züge), „F4" (Finger, Scroll und Zoom), „F12, T1, H7" (Kauen im Bild,
Neuladen), „H5, H6" (Bildvergleich der Kopfhaltungen) und „T4" (568 × 320). Alles Übrige belegen die
Unit-Tests der Dateien nebenan (`selections/feed.test.js`, `stable-pointer.test.js`, `care-runner.test.js`,
`reactions.test.js`, `i18n/stable.test.js`, `audio.test.js`, Fachlogik aus STA-002).

### Auswahl
- [x] Erst mit dem Inhalt dieses Tickets ist der Button „Füttern" in der Nahansicht nicht mehr
  ausgegraut und öffnet die Auswahl; in Release 2 war er ausgegraut (Regel 6; Nachweis: Unit-Tests `stable-hud.test.js` „close: a selection that reports "not available" is greyed out; pet, looks and ride never" und `feed.test.js` „reports content and has the fixed interface").
- [x] Die Auswahl „Füttern" zeigt genau fünf Futter-Buttons: Heu, Wasser, Hafer, Karotte und Apfel.
  Anderes Futter gibt es nicht (Regel 18; Nachweis: Unit-Test `feed.test.js` „makes one button per item in order with icon, label key and a drag start").
- [x] Das Öffnen der Auswahl wählt noch nichts: Die Hand ist gewählt, bis das Kind ein Futter
  antippt (Regel 20; Nachweis: Unit-Tests `feed.test.js` „marks no button while the hand is held and exactly the held item otherwise" und `stable-flow.test.js` „open opens each selection with the hand held").
- [x] Ein Tipp auf ein Futter wählt es. Das gewählte Futter ist erkennbar markiert; es ist immer
  genau eines gewählt: die Hand oder ein Futter (Regel 20; Nachweis: Unit-Tests `feed.test.js` „marks no button while the hand is held and exactly the held item otherwise" und `stable-flow.test.js` „picking another item switches, picking the same again changes nothing"; Smoke „S4, T3" für den sichtbaren Rahmen).
- [x] Ein gewähltes Futter bleibt gewählt, auch nach dem Füttern, bis das Kind ein anderes wählt
  oder die Auswahl schließt (Regeln 18, 20; Nachweis: Unit-Tests `feed.test.js` „follows the state after a press in the picture, after a gesture and on messages", „a tap at the horse with hay strokes twice at the point and feeds" und „a drop at the mouth only calls the care path").
- [x] „Zurück" (am PC auch Esc) schließt die Auswahl und führt in die Nahansicht; danach ist wieder
  die Hand gewählt (Regeln 7, 20; Nachweis: Unit-Tests `stable-flow.test.js` „back closes the selection and puts the hand back" und `stable-keys.test.js` „Escape closes (back), also while typing").

### Füttern und Tränken
- [x] Zieht das Kind Heu, Hafer, Karotte oder Apfel zum Maul und lässt es am Kopf des Pferdes los,
  bekommt das Pferd dieses Futter. Beim Ziehen zählt der ganze Kopf des Pferdes (Regel 18; Nachweis: Unit-Tests `feed.test.js` „feeds hay and every extra on a drop at the mouth", `stable-pointer.test.js` „food %s: dragged mouth, tapped horse" und `hit-volumes.test.js` „lets the head stand in the mouth volume that its own shape makes"; Smoke „F1, F2, F3" mit echtem Maus-Zug).
- [x] Zieht das Kind Wasser zur Tränke und lässt es dort los, wird die Tränke aufgefüllt (Regel 18;
  Nachweis: Unit-Tests `feed.test.js` „waters on a tap or a drop at the trough" und `stable-pointer.test.js` „water asks for the trough"; Smoke „F1, F2, F3" mit echtem Maus-Zug).
- [x] Ein Ziehen darf auf dem Button eines Futters beginnen; das wählt dieses Futter zugleich. Ist
  ein Futter schon gewählt, darf das Ziehen auch direkt im Bild beginnen (Regel 23; Nachweis: Unit-Tests `stroke-gesture.test.js` „drag from a button (S7, S8)", `pointer-surface.test.js` „registerDragStart (STA-014b)" und `feed.test.js` „makes one button per item in order with icon, label key and a drag start"; Smoke „F1, F2, F3" (vom Button und von einem freien Punkt des Bildes)).
- [x] Ein Ziehen, das auf dem Button eines Futters beginnt und ins Bild führt, scrollt die Seite
  nicht und zoomt sie nicht; geprüft im Browser mit dem Finger (Regeln 18, 23; Nachweis: Smoke „F4" mit Touch-Eingabe, Scroll- und Zoom-Stand der Seite unverändert; Logik: Unit-Tests `stroke-gesture.test.js` „food (S6)" und `pointer-surface.test.js` „V13").
- [x] Ohne Ziehen: Tippt das Kind erst ein Futter und dann das Pferd an, bekommt das Pferd dieses
  Futter; dabei zählt jede Stelle des Pferdes. Bei Wasser tippt es danach die Tränke an. Das Spiel
  führt die Bewegung dann selbst aus (Regeln 18, 23; Nachweis: Unit-Tests `feed.test.js` „a tap at the horse with hay strokes twice at the point and feeds" und „a tap at the trough with water strokes and waters").
- [x] Ein Futter, das woanders losgelassen oder angetippt wird, bewirkt nichts und bleibt gewählt.
  Das gilt für Heu, Hafer, Karotte und Apfel neben dem Pferd oder an der Tränke, beim Ziehen auch am
  Körper statt am Kopf, und für Wasser am Pferd oder neben der Tränke. Es gibt keine Reaktion und
  keine Meldung, und kein Stand ändert sich (Regel 18; Nachweis: Unit-Tests `feed.test.js` „does nothing for every other combination" und „a miss does nothing and keeps the item", `stable-pointer.test.js` „food %s: dragged mouth, tapped horse", `hit-volumes.test.js` „H8, H9: trough, manger and the space beside the horse" und `stroke-gesture.test.js` „gives the target null for a release over nothing or not inside").
- [x] Ein neuer Tipp wirkt sofort, auch wenn das Spiel gerade noch eine Bewegung ausführt; nichts
  wird aufgestaut. Beispiel: Tippt das Kind mit gewählter Karotte zweimal schnell nacheinander das
  Pferd an, bekommt das Pferd sofort zwei Karotten, solange die Grenze für Extras das zulässt (Regel
  23; Nachweis: Unit-Tests `feed.test.js` „two taps restart the stroke and the care at once", `drag-ghost.test.js` „a new call starts over at once, nothing is queued" und `pointer-surface.test.js` „V8: at once, nothing held back > has reported the tap when dispatchEvent returns, and two taps in a row give two taps").
- [x] Am PC geht beides allein mit der Maus, durch Ziehen oder durch Anklicken (Regel 23; Nachweis: Unit-Test `pointer-surface.test.js` „V12: mouse, finger and pen alike > gives the same messages for mouse, touch and pen"; Smoke „F1, F2, F3" mit Maus-Eingabe).
- [x] Heu stillt den Hunger: Das Symbol für Hunger verschwindet aus der Nahansicht. Der Durst
  bleibt, wie er war (Regeln 15, 18; Nachweis: Unit-Tests `care.test.js` „hay with hunger satisfies it" und `stable-hud.test.js` „shows one symbol per open need and none for a horse without needs").
- [x] Wasser stillt den Durst: Das Symbol für Durst verschwindet aus der Nahansicht. Der Hunger
  bleibt, wie er war (Regeln 15, 18; Nachweis: Unit-Tests `care.test.js` „water > satisfies an open thirst" und `stable-hud.test.js` „shows one symbol per open need and none for a horse without needs").
- [x] Hafer, Karotte und Apfel stillen weder Hunger noch Durst (Regel 18; Nachweis: Unit-Test `care.test.js` „every extra eats without satisfying a need").
- [x] Frisst das Pferd Heu oder ein Extra, kaut es sichtbar und hörbar (Regeln 18, 34; Nachweis: Unit-Tests `reactions.test.js` „eating chews, drinking drinks with water, a full horse snorts without chewing" und `care-runner.test.js` „plays the sounds of a reaction in order"; Smoke „F12, T1, H7" für das Kauen im Bild).
- [x] Beim Auffüllen der Tränke ist Wasser zu hören (Regel 34; Nachweis: Unit-Tests `reactions.test.js` „eating chews, drinking drinks with water, a full horse snorts without chewing" und `audio.test.js` „stable sounds > water > counts after unlock, only for itself").
- [x] Kauen und Wasser folgen Lautstärke und Stumm der Effekte (Regel 34; Nachweis: Unit-Tests `audio.test.js` „stable sounds > chew > is dropped without nodes or count when muted, at volume 0, paused, hidden or stopped" (ebenso `water`) und „created with {"sfxMuted":true} it drops the sound without nodes or count" (ebenso `sfxVolume: 0`)).

### Hunger und Durst sind zu sehen
- [x] Solange bei einem Pferd Hunger offen ist, ist in seiner Nahansicht die Krippe leer; ist kein
  Hunger offen, liegt Heu darin (Regel 15; Nachweis: Unit-Tests `stable-horses.test.js` „shows hunger and thirst in manger and trough and sweat as 1 only when sweaty is open" und `stable-scene.test.js` „supplies").
- [x] Solange bei einem Pferd Durst offen ist, steht in seiner Nahansicht wenig Wasser in der
  Tränke; ist kein Durst offen, ist die Tränke gefüllt (Regel 15; Nachweis: Unit-Tests `stable-horses.test.js` „shows hunger and thirst in manger and trough and sweat as 1 only when sweaty is open" und `stable-scene.test.js` „supplies").
- [x] Gibt das Kind bei offenem Hunger Heu, liegt danach sichtbar Heu in der Krippe. Füllt es bei
  offenem Durst Wasser auf, ist die Tränke danach sichtbar gefüllt (Regeln 15, 18; Nachweis: Unit-Tests `care.test.js` „hay with hunger satisfies it", „water > satisfies an open thirst" und `stable-horses.test.js` „shows hunger and thirst in manger and trough and sweat as 1 only when sweaty is open").
- [x] Heu ohne offenen Hunger, Wasser ohne offenen Durst und Extras ändern Krippe und Tränke nicht
  (Regeln 15, 16; Nachweis: Unit-Tests `care.test.js` „every extra eats without satisfying a need", „hay without hunger is full and changes nothing" und `stable-horses.test.js` „shows hunger and thirst in manger and trough and sweat as 1 only when sweaty is open").
- [x] Ist bei einem Pferd nur Hunger offen, dreht es in der Nahansicht den Kopf zum Futter; ist nur
  Durst offen, dreht es ihn zur Tränke. Sind Hunger und Durst zugleich offen, dreht es ihn zum
  Futter (Regel 15; Nachweis: Unit-Test `stable-horses.test.js` „turns the head to the manger on hunger, else to the trough on thirst, else nowhere (R15)" aus STA-013a für die Kopf-Richtung und Smoke „H5, H6" mit Bildvergleich und Bildschirmfoto).
- [x] Sind Hunger und Durst zugleich offen und gibt das Kind Heu, dreht das Pferd den Kopf danach
  zur Tränke (Regel 15; Nachweis: Unit-Test `stable-horses.test.js` „turns the head to the manger on hunger, else to the trough on thirst, else nowhere (R15)" aus STA-013a für die Kopf-Richtung und Smoke „H5, H6" mit Bildvergleich und Bildschirmfoto).
- [x] Nach dem Neuladen der Seite zeigen Krippe, Tränke, Kopfhaltung und Symbole wieder den
  gespeicherten Stand von Hunger und Durst (Regeln 15, 32; Nachweis: Unit-Test `stable-save.test.js` „partial care progress, extras, box state and blanket survive (A13, A14)"; Smoke „F12, T1, H7" mit Neuladen der Seite).

### Extras
- [x] Hafer, Karotte und Apfel haben je Pferd eine gemeinsame Grenze (Richtwert 3). Bis dahin frisst
  das Pferd jedes Extra (Regel 18; Nachweis: Unit-Tests `care.test.js` „extras share one limit of three" und „honours extrasLimit 2", `stable-service.test.js` „extras count against the limit (A14)").
- [x] Ist die Grenze erreicht, zeigt das Pferd freundlich, dass es satt ist, und nimmt kein Extra
  mehr, egal welches (Regel 18; Nachweis: Unit-Tests `reactions.test.js` „eating chews, drinking drinks with water, a full horse snorts without chewing" und `care.test.js` „extras share one limit of three").
- [x] Die Grenze gilt je Pferd: Ein anderes Pferd nimmt weiter Extras bis zu seiner eigenen Grenze
  (Regel 18; Nachweis: Unit-Test `stable-service.test.js` „works on any box and leaves the others alone (A34)").
- [x] Extras gehen auch ohne offenes Bedürfnis und zählen dann genauso auf die Grenze. Heu und
  Wasser zählen nicht auf die Grenze (Regeln 16, 18; Nachweis: Unit-Tests `care.test.js` „counts extras the same with and without open needs" und `stable-service.test.js` „extras count against the limit (A14)").

### Ohne offenes Bedürfnis und letztes Bedürfnis
- [x] Heu ohne offenen Hunger und Wasser ohne offenen Durst sind möglich: Das Pferd reagiert
  freundlich (zeigt zum Beispiel, dass es satt ist), und kein Bedürfnis ändert sich (Regel 16;
  Nachweis: Unit-Tests `care.test.js` „hay without hunger is full and changes nothing" und „without thirst is friendly and changes nothing", `stable-service.test.js` „an action on a horse without open needs never counts (A36)").
- [x] Auch ein neues, noch nie gerittenes Pferd kann gefüttert und getränkt werden (Regel 16;
  Nachweis: Unit-Tests `stable-service.test.js` „an action on a horse without open needs never counts (A36)" und `care.test.js` „hay without hunger is full and changes nothing").
- [x] Stillt Heu oder Wasser das letzte offene Bedürfnis des Pferdes, reagiert es sichtbar
  zufrieden: Ohren entspannt, Schnauben, für einige Sekunden glänzendes Fell, Wiehern (Regel 17;
  Nachweis: Unit-Tests `care-runner.test.js` „after the movement of the action comes the content reaction (W7)" und `reactions.test.js` „the satisfied reaction is content with a snort at 0.4 s and a whinny at 1.3 s"; Ohren und Glanz kommen mit `emote('content')` aus STA-011/STA-010).
- [x] In diesem Moment steigt der Versorgt-Zähler um genau 1. Extras sowie Heu und Wasser ohne
  offenes Bedürfnis erhöhen ihn nicht (Regel 24; Nachweis: Unit-Tests `stable-service.test.js` „the last open need counts as "cared" and raises the counter by one (A32)" und „an action on a horse without open needs never counts (A36)").

### Speichern, Texte, Größen
- [x] Nach jedem Füttern und Tränken ist der neue Stand sofort gespeichert: Wird die Seite direkt
  danach neu geladen, sind Hunger, Durst und gegebene Extras dieses Pferdes wie davor (Regel 32;
  Nachweis: Unit-Tests `stable-service.test.js` „saves every change at once" und `stable-save.test.js` „partial care progress, extras, box state and blanket survive (A13, A14)"; Smoke „F12, T1, H7" mit Neuladen der Seite).
- [x] Alle Texte der Auswahl und der Reaktionen sind neutral-freundlich (Beispiel: „Möchtest du Heu
  geben?"), nie traurig, vorwurfsvoll oder drängend; es gibt sie auf Deutsch und Englisch (Regel 15,
  SRT-Regel 6; Nachweis: Unit-Tests `feed.test.js` „has a friendly label for each item" (de/en), `i18n/stable.test.js` „exact item and bubble texts of the selections (STA-018, STA-020)" und „no stable text is urgent, sad or reproachful (rule 15): no "!" except the friendly bubble" sowie `reactions.test.js` „the text of %s exists in German and English, is short and friendly").
- [x] Die fünf Futter-Buttons sind mindestens 64 × 64 Pixel groß und haben sichtbaren Abstand.
  „Zurück" ist mindestens 44 × 44 Pixel groß und sieht aus wie im übrigen Spiel (Regel 36, SRT-Regel
  57; Nachweis: Smoke „S4, T3" (echtes Layout: Größen, Abstand, „Zurück" wie in der Nahansicht über `stable-hud.test.js` „the back button is the same element with the same class with and without an open selection")).
- [x] Bis hinunter zu 568 × 320 Pixeln im Querformat ist bei offener Auswahl kein Button verdeckt,
  und keiner braucht Scrollen. Das Pferd mit Kopf und Maul und die Tränke sind nicht von Buttons
  verdeckt (Regel 36; Nachweis: Smoke „T4" bei 568 × 320 über buttons und spots im Testhaken; berechnetes Layout: Unit-Test `stable-layout.test.js` „568 x 320: the six cells and back fit without touching the free area").

## Links
- Konzept: [../concept.md](../concept.md) Regeln 6, 7, 15, 16, 17, 18, 20, 23, 24, 32, 34, 36;
  Begriff „Extras"; Nicht-Ziel „Kein schädliches Futter"; Grenzfall „Pflege abgebrochen"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 57. Dieses Ticket ändert das SRT-Konzept nicht.
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" (gemeinsamer Pflege-Weg, feste Dateien und eigene Abschnitte, feste
  Schnittstellen mit der Zusatz-Regel, Zeiger, Reaktionen, Testhaken), „Fachlogik" (Tabelle
  „Reaktionen", Spielwerte),
  „Anwendungs-Dienste" (stable-service.js, stable-flow.js), „3D" (Stall-Szene: Layout mit Krippe und
  Tränke, `setRoster`, `setSupplies`, Treffer), „Klang", „Tests" (eigene Smoke-Datei, warten auf
  `settled`), „Umsetzungswellen und Datei-Ownership"
- Vorgänger: STA-016 (Stall-Bildschirm mit gemeinsamem Pflege-Weg und der Datei der Auswahl),
  STA-010 (Pflege-Optik), STA-011 (Pflege-Bewegung), STA-014 (Zeigen und Wischen), STA-025b
  (Stall-Details: Ausstattung, Licht und Budgets stehen, bevor die Bilder der Pflege entstehen)
- Nachfolger: STA-022 (neue Pferde)
- Verwandt: STA-002 (Fachlogik), STA-006 (Klang), STA-007 (Spielstand), STA-012 (Krippe und Tränke),
  STA-013 (Bestand in der Szene), STA-023 (?-Button)
- Button-Farben: [SRT-010](../../springreiten-trainer/tasks/SRT-010-web-button-farben.md)

## Offene Punkte
- ~~Mit available=true zeigt der Stall das Bedürfnis wieder (Hunger und Durst: Symbole, leere Krippe, wenig Wasser); Anzeige-Regel aus
  R38, Koordinator-Entscheid 2026-12-07. Den Smoke-Block „needs of greyed-out care" in
  `tests/smoke/stable-release2.spec.js` entfernt das letzte der Tickets STA-018 bis STA-020 (Hinweis 2026-12-09: erledigt; die Datei ist mit STA-023 gelöscht).~~ erledigt vor 2026-12-09 (Nachweis: der Smoke-Block ist entfernt, `stable-release2.spec.js` ist gelöscht, Commit 838298a)
- ~~Solange alle Pflege-Auswahlen ausgegraut sind, zeigt der Stall kein Bedürfnis-Symbol. Mit diesem
  Ticket kommt der Nachweis zurück: der Unit-Test `stable-screen.test.js`
  „shows the name and the needs it shows, and has the front off in the scene call" prüft dann Hunger
  und Durst wieder sichtbar (Koordinator-Hinweis 2026-12-07; seit 2026-12-08 ein Unit-Test statt
  eines Smoke-Tests, weil die Anzeige keinen Browser braucht).~~ erledigt vor 2026-12-09 (Nachweis: Unit-Test `stable-screen.test.js` „shows the name and the needs it shows, and has the front off in the scene call“)

- Kopf-Richtung (Hunger: Krippe, Durst: Tränke, beides: Krippe, nach dem Heu: Tränke):
  Unit-Test (Kopf-Ziel) und Smoke (Bildvergleich der Haltungen, Bildschirmfotos; Entscheidung 11 der
  Mini-Spec) belegen sie; die Abnahme der Optik der Kopfdrehung macht Zoe am Tablet. – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~Die Sprechblase (Lage bei `stable-screen.js`, STA-016b) verdeckt Kopf und Tränke, im Bildschirmfoto
  bestätigt: am Tablet berührt „Yum, tasty" nach einem Treffer am Maul das untere Maul
  (`1024x768-m03-apple-eat-0.png`), „Slurp, slurp" liegt auf dem Rohr der Tränke
  (`1024x768-medium-en-08-water-tap.png`); bei 568 × 320 deckt sie den unteren Kopf
  (`568x320-m03-apple-eat-1.png`) und beim Tränken fast die ganze Tränke
  (`568x320-medium-en-08-water-tap.png`). Kein Kriterium dieses Tickets (Entscheidung 5 der
  Mini-Spec). Folge-Ticket für `stable-screen.js`: die Blase über den Kopf setzen und aus dem
  Rechteck von `anchors.trough` heraushalten.~~ erledigt 2026-12-09 (Nachweis: Unit-Test `bubble-place.test.js` (Tablet 1024 × 768 und Smartphone 568 × 320: über dem Kopf, frei von Kopf und Tränke, innerhalb des freien Bereichs), eingebunden in `placeBubble` von `stable-screen.js`; Abnahme der Optik: Zoe am Tablet).
- ~~Tippen mit Karotte oder Hafer auf Kruppe oder Hals lässt das Symbol zweimal an der Stelle
  streichen (Regel 23, wörtlich umgesetzt); ein Kind sieht dort eher ein Bürsten als ein Fressen.
  Geschmacksfrage, Abnahme durch Zoe am Tablet. Möglicher Umbau: beim Tippen das Symbol von der
  Stelle zu `anchors.mouth` führen statt dort zu streichen.~~ entschieden 2026-12-09 (Entscheidung des Product Owners D3): Das Symbol streicht beim Tippen am Maul; Regel 23 des Konzepts ist angepasst. Erledigt 2026-12-09 (Nachweis: Unit-Test `selections/feed.test.js` „strokes twice at the MOUTH and feeds there“).
- ~~Das Symbol für Hafer (`stable-icons.js`, STA-016) ist ein dünner Halm und bei 64 px schwer
  erkennbar; Abnahme am Tablet oder kleines Icon-Ticket.~~ erledigt 2026-12-09 (Nachweis: Unit-Test `stable-icons.test.js` „the oats symbol has a thick stem and six grains“)
- ~~Abweichung in `tests/smoke/stable-pet.spec.js` (Entscheidung 14 der Mini-Spec): Box 1 hat dort
  keine offenen Bedürfnisse mehr, damit P2 („a resting horse") nicht am bewegten Kopf scheitert.
  Die Streichel-Tests laufen damit nicht mehr auf einem Pferd mit offenem Bedürfnis; die verlorene
  Abdeckung, dass bei 568 × 320 kein Punkt unter `.stable-needs` liegt, hält jetzt T4 in
  `stable-feed.spec.js` (Box 1 mit Hunger und Durst offen).~~ erledigt vor 2026-12-09 (Nachweis: die Abdeckung hält `stable-feed.spec.js` T4)
- `stable-pet.spec.js` P2 und P3/P7 (STA-016b) scheitern unter Rechnerlast gelegentlich (P2: der
  Bildunterschied nach 1 s liegt knapp an der Schwelle, in einem Einzellauf einmal grün, einmal
  rot; P3/P7: Sprechblase schon wieder verborgen); ebenso der Unit-Test „has no part of the
  decoration …" in `sequences.test.js` (Zeitüberschreitung 5 s unter Last, auch im ersten vollen
  Gate-Lauf der Abnahme am 2026-12-08; einzeln grün). In anderen Läufen grün, nicht von diesem
  Ticket verursacht (Datei unverändert); Kandidat für ein eigenes Ticket (Zeitlimit oder Last).
  Teilweise erledigt 2026-12-09: Der Unit-Test „has no part of the decoration …" ist erledigt
  (Nachweis: `vitest.config.js` `testTimeout: 30_000`). Die Smokes P2 und P3/P7 in
  `stable-pet.spec.js` sind unverändert und damit offen: Das Vitest-Zeitlimit wirkt nicht auf
  Playwright; ob sie unter Last noch scheitern, zeigt erst ein Lauf (Kandidat für ein eigenes
  Ticket).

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (Nachweis: je Kriterium oben; Smoke
  `tests/smoke/stable-feed.spec.js`, Unit `selections/feed.test.js`, Gate-Lauf `gates.sh full` vom
  2026-12-08)
- [x] Quality Gates grün, Review ohne blocker/major (Nachweis: `gates.sh full` grün (Lint, Format,
  Unit, Build, Smoke); 2 Review-Runden frischer Opus-Reviewer (Code, Standards, Optik), danach 0
  blocker/major)
- [x] Konzept/Doku nachgezogen (Nachweis: Mini-Spec `docs/specs/pferdestall/STA-018-fuettern-traenken.md`
  mit Entscheidungen 1 bis 15 und Anhang; Architektur „Festlegungen zu Füttern und Tränken (STA-018)";
  das Konzept bleibt unverändert)
- [ ] PR/MR gemerged

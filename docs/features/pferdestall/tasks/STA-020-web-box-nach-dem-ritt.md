---
id: STA-020
title: Box und Nach dem Ritt – Ausmisten, Einstreuen, Trockenführen, Abspritzen, Decke
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016b, STA-010, STA-011, STA-013b, STA-014b, STA-025b]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Nach dem Reiten ist das Pferd
verschwitzt und seine Box schmutzig. Im echten Stall wird das Pferd trockengeführt oder abgespritzt,
die Box wird ausgemistet und frisch eingestreut. Eine Decke gibt es zum Anschauen dazu.

Welle 5 laut Architektur (Release 3), parallel zu STA-018, STA-019. Für das Kind sichtbar.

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
als Ablauf, Zeichen am Menüeintrag). Neu für dieses Ticket: Beide Auswahl-Dateien melden mit ihrem
Inhalt `available: true` (additives Feld der festen Schnittstelle aus STA-016a); erst dann sind ihre
Buttons in der Nahansicht nicht mehr ausgegraut. Dieses Ticket hängt von STA-016b und STA-014b ab,
weil es die Treffer am Pferd, den Rahmen der Auswahlen, den vollständigen Pflege-Weg (Aufschieben
der zufriedenen Reaktion, Wasser an und aus), das Symbol am Zeiger für Mistgabel und Stroh und das
Feld `spots` im Testhaken braucht. Trockenführen und Abspritzen startet es über die Abläufe aus
STA-013b.

Ist (nach STA-016): Die Buttons „Box" und „Nach dem Ritt" der Nahansicht sind ausgegraut (leerer
Inhalt, `available: false`). Die Dateien dafür (`selections/box.js`, `selections/after-ride.js`) hat
STA-016 mit fester Schnittstelle und leerem Inhalt angelegt und registriert. Die Bausteine sind
vorhanden, aber nicht verbunden:
- Fachlogik (STA-002), Navigation für laufende Abläufe (STA-003), Speichern (STA-007), Geräusche
  (STA-006).
- Decke, Schweiß, nasses Fell und Glanz am Pferd (STA-010); Reaktionen als Bewegung (STA-011).
- Die drei Zustände der Box in der Szene (STA-012). Der Bestand setzt den gespeicherten Zustand
  jeder Box schon beim Öffnen des Stalls (STA-013).
- Die Abläufe Trockenführen und Abspritzen samt Abbruch, Vorderwänden und Tür; das Fell wird beim
  Abspritzen nass und trocknet von selbst; der Ablauf Abspritzen macht erkennbar, wann der
  Wasserstrahl beginnt und endet (STA-013).
- Treffer für die Box; Ziehen ab Button oder im Bild (STA-014).
- Gemeinsamer Pflege-Weg (`care-runner.js`, STA-016): Er ruft die Pflege auf, zeigt die Reaktion
  (Bewegung, Geräusch, Text), führt die Szene aus dem Bestand nach, zeigt bei „versorgt" die
  zufriedene Reaktion und meldet neue Pferde an eine Registrier-Stelle. Streicheln nutzt ihn schon.
- Symbol am Zeiger, Hinweis-Ebene bei Verlust der 3D-Darstellung und Zuordnung jeder Reaktion zu
  Bewegung, Geräusch und Text (STA-016).

Soll: Beide Auswahlen sind gefüllt und wirken. Die Box wird in zwei Schritten sauber. Trockenführen
und Abspritzen starten mit einem Tipp und laufen von selbst ab.

Datei-Ownership laut Architektur: Dieses Ticket füllt nur `selections/box.js` und
`selections/after-ride.js`, ergänzt nur seinen Abschnitt in `i18n/stable.js` und `styles/stable.css`
(Abschnitt von STA-016 angelegt) und legt eine eigene Smoke-Datei an. `stable-screen.js` und
`platform/test-hooks.js` gehören STA-016 und bleiben unverändert. So teilen die parallelen Tickets
STA-018, STA-019 und STA-020 (Welle 5) keine Datei. Einzige Ausnahme ist
`tests/smoke/stable-release2.spec.js` (STA-016a, Stand von Release 2): Dieses Ticket entfernt dort
genau die Blöcke „Box ausgegraut" und „Nach dem Ritt ausgegraut", weil es diese Zustände aufhebt;
die übrigen Blöcke bleiben. Da jedes der drei Tickets nur seine eigenen Blöcke entfernt, dürfen sie
parallel laufen (Review-Runde 2 der Umplanung, 2026-12-06). (Hinweis 2026-12-09: Die Datei ist mit STA-023 gelöscht; die Blöcke sind entfernt.)

## Ziel
Das Kind versorgt sein Pferd nach dem Reiten wie im echten Stall, macht die Box wieder schön und
kann dem Pferd eine Decke auflegen.

## Scope
- In:
  - Regel 21: Auswahl „Box" mit Ausmisten (Mistgabel) und Einstreuen; drei Zustände der Box;
    Einstreuen erst nach dem Ausmisten; Mistgabel in einer schon ausgemisteten Box: freundlicher
    Hinweis, dass frisches Stroh fehlt.
  - Regel 22: Auswahl „Nach dem Ritt" mit Trockenführen, Abspritzen und Decke; Ablauf starten und
    vorzeitig beenden; „verschwitzt" ist mit dem Start erfüllt; nach dem Abspritzen ist das Fell
    kurz nass; wann die Decke von selbst abgenommen wird (Teil Abspritzen und Trockenführen).
  - Regel 23: Ausmisten und Einstreuen ohne Ziehen; Ziehen ab dem Button oder, wenn schon gewählt,
    direkt im Bild; ein neuer Tipp wirkt sofort.
  - Regel 20 (Teil): Mistgabel oder Stroh ist statt der Hand gewählt. Trockenführen, Abspritzen und
    Decke lassen die Hand gewählt; ein ausgegrauter Button wählt nichts.
  - Regeln 16, 17: alle Aktionen ohne offenes Bedürfnis; die Box zählt nicht für „versorgt";
    zufriedene Reaktion beim letzten Bedürfnis, sobald das Pferd wieder in seiner Box steht.
  - Regel 10 (Teil): Geht während eines Ablaufs die 3D-Darstellung verloren, endet der Ablauf wie
    mit „Zurück".
  - Regel 24: Der Versorgt-Zähler steigt mit dem Start, wenn er das letzte offene Bedürfnis erfüllt.
  - Regel 34 (Teil): Wasser ist beim Abspritzen zu hören, solange der Wasserstrahl läuft; Rascheln
    von Stroh beim Einstreuen.
  - Grenzfall „Trockenführen oder Abspritzen vorzeitig beendet oder App dabei geschlossen".
  - Module laut Architektur: Dieses Ticket füllt `src/adapters/ui/screens/stable/selections/box.js`
    und `selections/after-ride.js` (Buttons der Auswahlen aus `boxState`, `canBedDown` und `blanket`
    des Lesemodells; Ziele; Start und Ende der Abläufe; Aufruf des Pflege-Wegs). Was die Dateien
    dafür bekommen, legt die feste Schnittstelle der Auswahl-Dateien fest (Architektur
    „Oberfläche", angelegt von STA-016): Platz für ihre Buttons, Lesemodell des Pferdes,
    Stall-Szene (Treffer, Abläufe und `horse(box)` für die Haltung des Pferdes), Navigation (auch
    `runStart` und `runEnd`), Pflege-Weg, Zeiger-Fläche, Symbol am Zeiger und die Meldungen des
    Bildschirms (Effekt `cancelRun`, Verlust und Wiederherstellung der 3D-Darstellung, Bestand
    nachgeführt). Die Buttons legen die Dateien in ihrem Platz an, jeden mit Kennung; nur so
    erscheinen sie im Testhaken (`buttons`).
    `selections.js` (Rahmen der Auswahlen), `stable-screen.js`, `care-runner.js`, `reactions.js`,
    `drag-ghost.js` und `stable-icons.js` gehören STA-016 und bleiben unverändert; STA-016 hat
    beide Dateien schon registriert. Die Symbole der fünf Aktionen (Mistgabel, Stroh,
    Trockenführen, Abspritzen, Decke) enthält `stable-icons.js` schon (STA-016); dieses Ticket
    braucht dafür keine eigenen Symbole. Fehlt an einer festen Schnittstelle doch etwas, gilt die
    Zusatz-Regel der Architektur („Feste Schnittstellen"): nur additiv erweitern, im Bericht
    nennen, in der Architektur nachtragen; ein weiteres Symbol liegt dann in der eigenen Datei
    dieses Tickets.
  - Jede Aktion läuft über den gemeinsamen Pflege-Weg `care-runner.js` (STA-016) mit den Aktionen
    `muckOut`, `bedDown`, `dryWalk`, `wash` und `blanket`; dieses Ticket baut keinen eigenen Weg.
    Es übergibt dem Pflege-Weg die Aktion, die Box und, bei Ausmisten und Einstreuen, den Punkt des
    Treffers. Der Pflege-Weg ruft `careFor` aus `src/application/stable-service.js`, zeigt die
    Reaktion über `reactions.js` (Bewegung, Stroh über `burst('straw')`, Klang `straw`,
    Sprechblase, auch für den Hinweis `needsBedding`), führt die Szene aus dem Bestand nach
    (`setRoster`) und meldet `newHorses` an die Registrier-Stelle: sofort mit dem Ergebnis der
    Pflege, auch beim Start von Trockenführen und Abspritzen. Aufgeschoben wird nur die
    zufriedene Reaktion (siehe unten).
  - Die Zuordnung in `reactions.js` ist für dieses Ticket fest (STA-016, Scope und
    Akzeptanzkriterien): `bedded` mit Klang `straw` und Stroh (`burst('straw')`) am Trefferpunkt;
    `mucked` mit Stroh (`burst('straw')`) am Trefferpunkt; `washStart` ohne Wasser-Geräusch. Den
    Wasserstrahl beim Abspritzen zeigt der Ablauf der Szene (STA-013), nicht die Reaktion. Dieses
    Ticket ändert `reactions.js` nicht.
  - Wasser-Geräusch beim Abspritzen (Architektur „Oberfläche", gemeinsamer Pflege-Weg, und
    „Klang"; Regel 34): Es beginnt und endet mit dem Wasserstrahl, nicht mit dem Tipp auf
    Abspritzen, auch bei vorzeitigem Ende. Der Ablauf meldet Beginn und Ende des Strahls über
    `onJet` (STA-013): höchstens ein `start` und zu jedem `start` genau ein `end`, auch beim
    Abbruch. Wird der Ablauf abgebrochen, bevor der Strahl beginnt, kommt keine Meldung; dann ist
    kein Wasser zu hören. `selections/after-ride.js` verbindet diese Meldungen mit „Wasser an"
    und „Wasser aus" des Pflege-Wegs (STA-016). Der Pflege-Weg wiederholt den Klang `water` so
    lange im Abstand, den STA-006 festlegt; einen eigenen Zugang zum Klang hat die Auswahl-Datei
    nicht (feste Schnittstelle). Nach dem letzten Abspielen klingt `water` von selbst in weniger
    als einer Sekunde aus (STA-006).
  - Box in der Szene: Den Zustand der Box beim Öffnen des Stalls setzt der Bestand (`setRoster`,
    STA-013). Nach Ausmisten und Einstreuen führt der Pflege-Weg die Szene aus dem Bestand nach;
    damit zeigt die Box den neuen Zustand. Decke und Schweiß am Pferd folgen genauso. Dieses Ticket
    ruft `setBoxState` nicht selbst auf; es prüft beides Ende zu Ende.
  - Abläufe (in `selections/after-ride.js`): Start über `stable.play('dryWalk' | 'wash')`, gemeldet
    an `src/application/stable-flow.js` als `runStart`; reguläres Ende (`play().done`) als `runEnd`;
    beim Effekt `cancelRun` ruft das Modul `cancel()`. Geht während eines Ablaufs die 3D-Darstellung
    verloren, sendet das Modul der Navigation `back` (es hat den Ablauf gestartet); der Ablauf
    endet damit wie mit „Zurück". Nur dieses Modul sendet dann `back`: Der Bildschirm (STA-016)
    reicht nur die Meldung „Verlust" weiter und sendet selbst kein `back`. Die zufriedene
    Reaktion nach einem so beendeten Ablauf kommt erst nach der Wiederherstellung; die Meldung
    „Wiederherstellung" erreicht das Modul deshalb auch dann, wenn die Auswahl schon geschlossen
    ist (siehe nächster Punkt). Was das Modul dafür braucht (Szene, Navigation, Pflege-Weg,
    Meldungen bei Verlust und Wiederherstellung der 3D-Darstellung), gibt ihm die feste
    Schnittstelle aus STA-016. Das Nachführen des Bestands gleich nach dem Start stört den
    laufenden Ablauf nicht (STA-013).
  - Zufriedene Reaktion nach einem Ablauf: Meldet der Start `cared`, zeigt der Pflege-Weg die
    zufriedene Reaktion (`emote('content')` mit Schnauben und Wiehern) nicht sofort. Er schiebt sie
    auf, bis dieses Ticket ihm das Ende oder den Abbruch des Ablaufs meldet: wenn `play().done`
    auflöst oder der Ablauf abgebrochen wurde und das Pferd wieder in der Box steht. Dieses Ticket
    baut keine zweite zufriedene Reaktion. Endet der Ablauf durch einen Verlust der
    3D-Darstellung, meldet das Modul den Abbruch erst nach der Wiederherstellung an den
    Pflege-Weg; die zufriedene Reaktion ist dann zu sehen, sobald das Pferd wieder in seiner Box
    zu sehen ist (Regeln 10, 17). Die Meldung „Wiederherstellung" erreicht das Modul auch dann,
    wenn die Auswahl durch den Verlust schon geschlossen ist (feste Schnittstelle aus STA-016).
  - Zeiger: Treffer `bedding` über `stable.pick`. Die Buttons Mistgabel und Stroh meldet
    `selections/box.js` bei der Zeiger-Fläche als Startpunkt eines Ziehens an
    (`input/pointer-surface.js`, STA-014); Mistgabel bzw. Stroh folgen dem Zeiger über
    `drag-ghost.js` (STA-016). Beim Antippen der Box führt das Symbol die Bewegung dort selbst
    aus; ein neuer Tipp lässt sie sofort an der neuen Stelle beginnen, ohne Warteschlange. Beides
    kann `drag-ghost.js` schon für Mistgabel und Stroh (STA-016); dieses Ticket ruft die Datei
    nur auf.
  - Texte und Styles: Beschriftungen der Aktionen (`stable.item.*`, DE und EN) im eigenen Abschnitt
    von `i18n/stable.js`; Styles beider Auswahlen (gewählt, ausgegraut) im eigenen Abschnitt von
    `styles/stable.css`.
  - Eigene Smoke-Datei `tests/smoke/stable-box-after-ride.spec.js` (Box in zwei Schritten mit
    Antippen und mit Ziehen ab Button; Ablauf starten und vorzeitig beenden; Verlust der
    3D-Darstellung im Ablauf; Decke; 568 × 320 Pixel). Das Ziehen ab Button wird hier Ende zu Ende
    im Browser nachgewiesen (Zeiger-Auswertung aus STA-014), auch dass es die Seite nicht scrollt
    und nicht zoomt.
  - Die Smoke-Datei liest den Stand über `__zhfTest.stable()` (STA-016): offene Auswahl
    (`selection`), Mistgabel, Stroh oder Hand (`held`), laufender Ablauf (`run`), Verlust der
    3D-Darstellung (`lost`), je Pferd offene Bedürfnisse, sichtbare Decke und nasses Fell (`horses`
    mit `blanketVisible` und `wet`), Lage der Box (`anchors`), Buttons mit Kennung, Rechteck und
    „ausgegraut" (`buttons`). Sie wartet auf `settled` statt auf feste Zeiten, auch auf das Ende
    eines Ablaufs. Den Zustand der Box liest sie aus `boxes`; dazu prüft sie den Button
    Einstreuen (ausgegraut oder wählbar) und den gespeicherten Spielstand (wie die bestehenden
    Smoke-Dateien). Bildschirmfotos der Box kommen nur zusätzlich dazu.
- Out:
  - Gemeinsamer Pflege-Weg (Pflege aufrufen, Reaktion zeigen, Szene aus dem Bestand nachführen,
    zufriedene Reaktion bei „versorgt" auslösen, auch aufgeschoben bis zum Ende eines Ablaufs; neue
    Pferde an die Registrier-Stelle melden), Rahmen der Auswahlen, Anlegen und Registrieren von
    `selections/box.js` und `selections/after-ride.js`, Anlegen der Abschnitte in `i18n/stable.js`
    und `styles/stable.css`, `tests/smoke/stable.spec.js`: STA-016.
  - Fachlogik (Zustände der Box, Hinweis in der ausgemisteten Box, „verschwitzt", Decke,
    „versorgt"): STA-002. Speichern: STA-007.
  - Wann die Box schmutzig wird und „verschwitzt" entsteht (Regeln 14, 21): STA-002, STA-008.
  - Aussehen der drei Zustände der Box (Regel 21): STA-012. Zustand jeder Box beim Öffnen des Stalls
    aus dem Spielstand setzen (Regeln 21, 32): STA-013 (Bestand).
  - Weg, Kamera, Dauer und sofortiges Zurückstellen des Pferdes bei Trockenführen und Abspritzen;
    Vorderwände und Tür dabei (alle Vorderwände stehen, die Tür der Box steht offen, solange das
    Pferd hindurchgeht; zurück in der Nahansicht ist die Vorderwand wieder ausgeblendet): STA-013.
  - Nasses Fell: Es wird nass, sobald der Wasserstrahl das Pferd trifft; nach einem vorzeitigen
    Ende bleibt der erreichte Stand und trocknet; ruhig dargestellte Pferde zeigen kein nasses Fell;
    die Zeit, in der es trocknet (Regel 22): STA-013. Diese Zeit ist eine feste Größe der
    Darstellung, kein Spielwert. Dieses Ticket startet und beendet die Abläufe.
  - Dass das Nachführen des Bestands einen laufenden Ablauf nicht stört (das geführte Pferd bleibt
    auf seinem Weg), und dass der Ablauf Abspritzen erkennbar macht, wann der Wasserstrahl beginnt
    und endet: STA-013. Die Klänge selbst (Regel 34), auch das kurze, wiederholbare
    Wasser-Geräusch: STA-006.
  - Aussehen der Decke (auch an ruhig dargestellten Pferden), Schweiß und nasses Fell (Regeln 15,
    22): STA-010. Glänzendes Fell (Regel 17): Darstellung STA-010, ausgelöst mit der zufriedenen
    Reaktion aus STA-011.
  - Decke nicht zu sehen, solange das Pferd gesattelt ist (Regel 28): STA-010 (Darstellung), STA-021
    (Wahl nach „Reiten").
  - Regeln der Navigation für einen laufenden Ablauf (Buttons ohne Wirkung, „Zurück" beendet,
    Verlust der 3D-Darstellung wirkt wie „Zurück", die Hand bleibt gewählt; Regeln 10, 20, 22):
    STA-003. Dieses Ticket bindet sie an.
  - Hinweis-Ebene bei Verlust der 3D-Darstellung und Wiederherstellung (Regel 10): STA-016.
  - Decke ab bei Striegel und Kardätsche (Regel 22): STA-019. Decke ab zu Beginn jeder Reiteinheit
    (Regel 22): STA-008.
  - Treffer für die Box; Ziehen ab Button oder im Bild; abgebrochener Zeiger, zweiter Finger,
    Loslassen außerhalb des Bildes (Regeln 21, 23): STA-014. Dass die Zeiger-Fläche und die
    angemeldeten Buttons kein Scrollen, kein Zoomen und kein Markieren zulassen, prüft STA-014 als
    Eigenschaft der Zeiger-Fläche (Unit-Test). Im Browser weist STA-016 es für das Ziehen im Bild
    mit der Hand nach; dieses Ticket weist es für das Ziehen ab dem Button nach.
  - Testhaken `__zhfTest.stable()` mit seinen Feldern, auch `settled` und die Buttons dieser
    Auswahlen: STA-016.
  - Sieben Buttons, Bedürfnis-Symbole, Streicheln (auch auf der Decke), Symbol am Zeiger, Zuordnung
    Reaktion zu Bewegung, Geräusch und Text (Regeln 6, 15, 20): STA-016.
  - Kein ?-Button bei offener Auswahl und während eines Ablaufs (Regeln 6, 37): STA-023.
  - Einblendung „neues Pferd", wenn der Versorgt-Zähler eine Einzugs-Bedingung erfüllt (Regeln 24,
    26): STA-022 (hängt die Ankündigung an die Registrier-Stelle aus STA-016).
  - Füttern und Tränken: STA-018. Putzen: STA-019.

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle und der Abschnitt „Oberfläche" der
Architektur. Symbole sind Inline-Grafiken mit kurzer Beschriftung.

| Ansicht/Zustand | Sichtbar | Hinweise zu Größe und Farbe (Regel 36, SRT-Regel 57) |
| --- | --- | --- |
| Auswahl „Box" offen, Box schmutzig | zwei Buttons: Ausmisten (Mistgabel), Einstreuen (ausgegraut); dazu „Zurück". Sie ersetzen die sieben Buttons, die Pfeile und den ?-Button (kommt mit STA-023). Die Hand ist gewählt. | Buttons mindestens 64 × 64 Pixel mit sichtbarem Abstand. „Zurück" hell mit Rahmen, mindestens 44 × 44 Pixel. „Ausgegraut" ist nicht nur an der Farbe erkennbar. |
| Mistgabel oder Stroh gewählt | der Button ist als gewählt markiert; das Werkzeug folgt dem Zeiger | Markierung nicht nur über Farbe |
| Box ausgemistet | Box sieht ausgemistet aus; Einstreuen ist wählbar. Mistgabel in dieser Box: freundlicher Hinweis, dass jetzt frisches Stroh fehlt; keine Änderung | Hinweis als Sprechblase, neutral-freundlich (Regel 15) |
| Box sauber | Box sieht sauber aus; beide Aktionen zeigen nur eine kurze freundliche Reaktion | Texte neutral-freundlich (Regel 15) |
| Auswahl „Nach dem Ritt" offen | drei Buttons: Trockenführen, Abspritzen, Decke; dazu „Zurück". Die Hand bleibt gewählt, auch nach einem Tipp auf einen der drei. | wie oben. Der Decken-Button zeigt, was er tut: auflegen oder abnehmen. |
| Trockenführen läuft | Pferd geht im Schritt mit der Kamera durch die Stallgasse und zurück in seine Box; eine aufgelegte Decke bleibt. Alle Vorderwände stehen; die Tür der Box ist offen, solange das Pferd hindurchgeht (STA-013). | Buttons der Auswahl ohne Wirkung; „Zurück" bleibt sichtbar und bedienbar |
| Abspritzen läuft | Pferd geht zum Waschplatz am Ende der Stallgasse, Wasserstrahl; Wasser ist zu hören, solange der Wasserstrahl läuft; eine aufgelegte Decke ist abgenommen | wie oben |
| Ablauf beendet (regulär, vorzeitig oder durch Verlust der 3D-Darstellung) | Pferd steht in seiner Box; Nahansicht mit den sieben Buttons und ausgeblendeter Vorderwand; die Auswahl ist geschlossen; Symbol für „verschwitzt" ist weg | |
| Start hat das letzte offene Bedürfnis erfüllt | zufriedene Reaktion erst, wenn das Pferd wieder in seiner Box steht: Ohren entspannt, Schnauben, für einige Sekunden glänzendes Fell, Wiehern | endete der Ablauf durch einen Verlust der 3D-Darstellung: erst nach der Wiederherstellung, wenn das Pferd wieder zu sehen ist |
| Nach dem Abspritzen | das Fell ist kurz nass und trocknet von selbst | Aussehen aus STA-010; wann es nass wird und die Zeit bis trocken aus STA-013 (etwa 25 Sekunden); nur zum Anschauen, nicht gespeichert |
| Decke aufgelegt | Decke am Pferd in der Box, in Gasse und Nahansicht, auch an ruhig dargestellten Pferden | |
| 568 × 320 Pixel im Querformat | alle Buttons ohne Scrollen sichtbar; die Box ist frei | Passen die Buttons nicht in eine Leiste, stehen sie in zwei Reihen bzw. Spalten |

## Akzeptanzkriterien
Jedes Kriterium nennt seinen Nachweis (Review-Runde 2 der Umplanung, 2026-12-06). Browser-Tests
(`tests/smoke/stable-box-after-ride.spec.js`) gibt es nur für das, was kein Unit-Test belegen kann
(Entscheidung 2026-12-08): „T2, L1" (Layout), „B5, B18" (Finger-Tipp, Neuladen), „B10, B12" (Finger-Zug,
Scroll und Zoom), „L4, L20" (Abspritzen im echten WebGL), „L15" (Neuladen im Ablauf), „L16, L21"
(Kontextverlust), „D3" (mehrere Bildschirme) und „T3" (568 × 320). Alles Übrige belegen Unit-Tests.
Gemessene Zahlen stehen im PR.

### Box
- [x] Erst mit dem Inhalt dieses Tickets sind die Buttons „Box" und „Nach dem Ritt" in der
  Nahansicht nicht mehr ausgegraut und öffnen ihre Auswahl; in Release 2 waren sie ausgegraut (Regel
  6; Nachweis: Unit-Tests `stable-hud.test.js` „close: a selection that reports "not available" is greyed out; pet, looks and ride never", `box.test.js` „is available and puts exactly two buttons into the place" und `after-ride.test.js` „is available and puts exactly three buttons into the place").
- [x] Die Auswahl „Box" zeigt zwei Aktionen: Ausmisten (Mistgabel) und Einstreuen (Regel 21;
  Nachweis: Unit-Tests `box.test.js` „is available and puts exactly two buttons into the place" und `stable-hud.test.js` „close with an open selection: only back …").
- [x] Das Öffnen der Auswahl wählt noch nichts: Die Hand ist gewählt, bis das Kind eine Aktion
  antippt. „Zurück" (am PC auch Esc) schließt die Auswahl und führt in die Nahansicht; danach ist
  wieder die Hand gewählt (Regeln 7, 20; Nachweis: Unit-Tests `stable-flow.test.js` „open opens each selection with the hand held", `stable-flow.test.js` „back closes the selection and puts the hand back" und `stable-keys.test.js` „Escape closes (back), also while typing").
- [x] Ein Tipp auf Ausmisten oder auf wählbares Einstreuen wählt Mistgabel bzw. Stroh. Die Wahl ist
  erkennbar markiert und bleibt, bis das Kind die andere Aktion wählt oder die Auswahl schließt
  (Regel 20; Nachweis: Unit-Tests `box.test.js` „chooses the item with a tap and marks it" und `stable-flow.test.js` „picking another item switches, picking the same again changes nothing"; Smoke „T2, L1" für den sichtbaren Rahmen; Ziehen vom Button: `box.test.js` „marks the choice a drag from the button made, after the pick of the pointer surface").
- [x] In einer schmutzigen Box macht Ausmisten die Box „ausgemistet"; die Box sieht danach
  ausgemistet aus (Regel 21; Nachweis: Unit-Tests `box.test.js` „a tap with the fork strokes twice and mucks out at the point", `care.test.js` „muckOut: dirty -> mucked, …" und `stable-horses.test.js` „takes appearance, dirt, blanket and the state of the box from the horse"; Smoke „B5, B18" mit echtem Finger-Tipp).
- [x] In einer ausgemisteten Box macht Einstreuen die Box „sauber"; die Box sieht danach sauber aus
  (Regel 21; Nachweis: Unit-Tests `box.test.js` „a tap with the straw beds down", `care.test.js` „bedDown: mucked -> clean, …" und `stable-scene.test.js` „state of the box > shows three boxes in three states").
- [x] Solange die Box schmutzig ist, ist Einstreuen ausgegraut und nicht wählbar: Ein Tipp darauf
  oder ein dort begonnenes Ziehen wählt nichts und bewirkt nichts. Nach dem Ausmisten ist Einstreuen
  wählbar (Regeln 20, 21; Nachweis: Unit-Tests `box.test.js` „greys out the straw only while the box cannot be bedded down", „greys out the straw and takes back its drag while the box is dirty" und `stable-hud.test.js` „a greyed-out button stays focusable and in place, is marked and ignores taps").
- [x] In einer sauberen Box sind beide Aktionen möglich und zeigen nur eine kurze freundliche
  Reaktion; die Box bleibt sauber (Regeln 16, 21; Nachweis: Unit-Tests `care.test.js` „bedDown: mucked -> clean, dirty -> needsMucking, clean -> boxTidy …", `reactions.test.js` „the text of %s exists in German and English, is short and friendly" (boxTidy), `stable-service.test.js` „saves nothing when the action changes nothing" und `i18n/stable.test.js` „the bubbles of the box are exact and name the straw").
- [x] In einer schon ausgemisteten Box zeigt die Mistgabel freundlich, dass jetzt frisches Stroh
  fehlt; die Box bleibt ausgemistet (Regel 21; Nachweis: Unit-Tests `care.test.js` „muckOut: dirty -> mucked, mucked -> needsBedding, clean -> boxTidy", `reactions.test.js` „the text of %s exists in German and English, is short and friendly" (needsBedding) und `i18n/stable.test.js` „the bubbles of the box are exact and name the straw").
- [x] Ausmisten und Einstreuen gehen durch Ziehen in die Box oder ohne Ziehen: erst die Aktion
  antippen, dann die Box. Das Spiel führt die Bewegung dann selbst aus (Regeln 21, 23; Nachweis: Unit-Tests `box.test.js` „a tap with the fork strokes twice and mucks out at the point", „a drag acts once per press, on its first stroke, and the tap animation is not started" und `stroke-gesture.test.js` „drag from a button (S7, S8)"; Smoke „B10, B12" (echter Finger-Zug)).
- [x] Ein Ziehen darf auf dem Button von Ausmisten bzw. wählbarem Einstreuen beginnen; das wählt
  Mistgabel bzw. Stroh zugleich. Ist es schon gewählt, darf das Ziehen auch direkt im Bild beginnen
  (Regel 23; Nachweis: Unit-Tests `box.test.js` „registers the drag from both buttons when the box can be bedded down", `stroke-gesture.test.js` „drag from a button (S7, S8)", `stable-pointer.test.js` „%s asks for the bedding" (Beginn direkt im Bild), `hit-volumes.test.js` „H11: the floor of the box > hits the bedding in every state, and not the rear wall above it" und `pointer-surface.test.js` „V12: mouse, finger and pen alike"; Smoke „B10, B12" (echter Finger-Zug vom Button)).
- [x] Ein Ziehen, das auf dem Button von Ausmisten oder von wählbarem Einstreuen beginnt und in die
  Box führt, scrollt die Seite nicht und zoomt sie nicht; geprüft im Browser mit dem Finger (Regeln
  21, 23; Nachweis: Smoke „B10, B12" (Finger über CDP, scrollX/Y 0, Zoom 1); Logik: Unit-Tests `pointer-surface.test.js` „V13" und „registerDragStart (STA-014b)").
- [x] Ein neuer Tipp wirkt sofort, auch wenn das Spiel gerade noch eine Bewegung ausführt; nichts
  wird aufgestaut. Beispiel: Direkt nach dem Tipp mit der Mistgabel in die schmutzige Box ist
  Einstreuen wählbar, auch wenn das Spiel das Ausmisten noch zeigt; ein Tipp mit dem Stroh in die
  Box macht sie dann sofort sauber (Regel 23; Nachweis: Unit-Tests `stable-pointer.test.js` „gestureRoute" (eine Geste der Auswahl geht ohne „busy"-Sperre an die offene Auswahl), `box.test.js` „a tap ends the press, so the next stroke acts again", `pointer-surface.test.js` „V8: at once, nothing held back" und `drag-ghost.test.js` „a new call starts over at once, nothing is queued").
- [x] Am PC geht beides allein mit der Maus, durch Ziehen oder durch Anklicken (Regel 23; Nachweis: Unit-Tests `pointer-surface.test.js` „V12: mouse, finger and pen alike", `stable-pointer.test.js` „%s asks for the bedding" und `box.test.js` „a tap with the fork strokes twice and mucks out at the point").
- [x] Macht Einstreuen die Box sauber, ist das Rascheln von Stroh zu hören; das Geräusch folgt
  Lautstärke und Stumm der Effekte (Regel 34; Nachweis: `reactions.test.js` „bedding and mucking raise straw", `audio.test.js` „stable sounds > straw > counts after unlock, only for itself" und „is dropped without nodes or count when muted, at volume 0, paused, hidden or stopped" sowie „created with {"sfxMuted":true} it drops the sound without nodes or count" (ebenso `sfxVolume: 0`)).
- [x] Ausmisten und Einstreuen sind freiwillig und zählen nicht für „versorgt": Sie erfüllen kein
  Bedürfnis, und Bedürfnis-Symbole und Versorgt-Zähler bleiben unverändert (Regel 17; Nachweis: Unit-Tests `care.test.js` „never touches needs and never satisfies one" und `stable-service.test.js` „an action on a horse with two or more open needs does not count (A36)").
- [x] Die Nahansicht zeigt die Box in ihrem gespeicherten Zustand (schmutzig, ausgemistet oder
  sauber), auch direkt nach dem Öffnen des Stalls (Regeln 21, 32; Nachweis: Unit-Tests `stable-service.test.js` „shows needs, grooming progress, dirty box and extras", `stable-horses.test.js` „takes appearance, dirt, blanket and the state of the box from the horse" und `stable-scene.test.js` „state of the box > shows three boxes in three states").
- [x] Der Zustand der Box ist sofort gespeichert und gilt je Box: Wird die Seite direkt danach neu
  geladen, ist die Box wie davor (Regel 32; Nachweis: Unit-Tests `stable-service.test.js` „saves every change at once" und `stable-save.test.js` „bedding down leaves a clean box after a reload (A14)"; Smoke „B5, B18" mit Neuladen der Seite).

### Trockenführen und Abspritzen
- [x] Die Auswahl „Nach dem Ritt" zeigt drei Aktionen: Trockenführen, Abspritzen und Decke (Regel
  22; Nachweis: Unit-Test `after-ride.test.js` „is available and puts exactly three buttons into the place" (Kennungen back, blanket, dryWalk, wash); Smoke „T2, L1" für Größe und Abstand).
- [x] Ein Tipp auf Trockenführen, Abspritzen oder Decke wählt nichts: Die Hand bleibt gewählt (Regel
  20; Nachweis: Unit-Tests `stable-flow.test.js` „pick of the three items changes nothing, also blanket" und `after-ride.test.js` „switches the blanket on and off and swaps symbol and text without new buttons").
- [x] Läuft kein Ablauf, schließt „Zurück" (am PC auch Esc) die Auswahl „Nach dem Ritt" und führt in
  die Nahansicht (Regel 7; Nachweis: Unit-Tests `stable-flow.test.js` „back closes the selection and puts the hand back" und `stable-keys.test.js` „Escape closes (back), also while typing").
- [x] Trockenführen und Abspritzen starten mit einem Tipp und laufen dann von selbst ab, ohne
  weitere Eingabe und ohne Mini-Spiel. Die Dauer liegt im Richtwert von 10 bis 15 Sekunden (Regel
  22; Nachweis: Unit-Tests `tuning.test.js` „the dry walk and the wash last 10 to 15 seconds (rule 22)", `walk-path.test.js` „the dry walk of box %i takes exactly the tuned time (A3)" und „the wash of box %i takes exactly the tuned time (A3)" und `sequences.test.js` „takes the duration of the care time, ends at its place and resolves (A3, T1)"; Smoke „L4, L20" (der Abspritz-Ablauf läuft im echten WebGL von selbst zu Ende)).
- [x] Beim Trockenführen geht das Pferd im Schritt mit der Kamera durch die Stallgasse und zurück in
  seine Box (Regel 22; Nachweis: `sequences.test.js` „shows all fronts and opens the door from the start and closes it before the end (A13)" und „the mouth stays in the picture of the follow camera (L5)“ › „keeps the mouth of the %s in the picture for at least 80 % of the dry walk and of the wash“ (Trockenführen)).
- [x] Beim Abspritzen geht das Pferd zum Waschplatz am Ende der Stallgasse und wird mit dem
  Wasserstrahl abgespritzt (Regel 22; Nachweis: `sequences.test.js` „wets the fur from the jet at the horse to 1 at the end and dries it in 25 s (A5)" und „the mouth stays in the picture of the follow camera (L5)"; Smoke „L4, L20" (Abspritzen im echten WebGL ohne Fehler)).
- [x] Beim Abspritzen ist Wasser zu hören, solange der Wasserstrahl läuft: Das Geräusch beginnt mit
  dem Wasserstrahl, nicht schon mit dem Tipp auf Abspritzen, und endet mit ihm. Es folgt Lautstärke
  und Stumm der Effekte (Regel 34; Nachweis: `care-runner.test.js` „washing plays no water by itself (W11)" und „waterOn plays at once and then every WATER_REPEAT_S, waterOff stops it (W11)", `after-ride.test.js` „the water follows the jet of the wash" und `audio.test.js` „stable sounds > water" („created with … it drops the sound" für Lautstärke und Stumm)).
- [x] Endet das Abspritzen vorzeitig, endet das Wasser-Geräusch mit dem Wasserstrahl: Spätestens
  eine Sekunde danach ist kein Wasser mehr zu hören (Regeln 22, 34; Nachweis: `care-runner.test.js` „cancel switches the water off", `sequences.test.js` „reports the jet with onJet: start and end, also on cancel (T2)" und `after-ride.test.js` „close leaves a run going").
- [x] Bricht das Abspritzen ab, bevor Wasser fließt, ist kein Wasser-Geräusch zu hören (Regeln 22,
  34; Nachweis: `after-ride.test.js` „a cancel before the jet starts never turns the water on" und `care-runner.test.js` „cancel switches the water off").
- [x] Beide Abläufe sind gleichwertig und erfüllen „verschwitzt" mit ihrem Start: Ab dem Start ist
  „verschwitzt" erfüllt und gespeichert (Regel 22; Nachweis: Unit-Tests `stable-service.test.js` „only "sweaty" open: dry walk and wash both count (A33)", `stable-service.test.js` „saves every change at once" und `after-ride.test.js` „starts a run: care, then the flow, then the scene").
- [x] Beide Abläufe sind auch ohne offenes „verschwitzt" möglich und laufen genauso ab; kein
  Bedürfnis ändert sich (Regel 16; Nachweis: Unit-Tests `care.test.js` „startAftercare > without sweaty changes no need and satisfies nothing", `stable-service.test.js` „an action on a horse without open needs never counts (A36)" und `stable-flow.test.js` „runStart sets the run for both kinds and leaves the hand").
- [x] Während des Ablaufs sind die Buttons der Auswahl ohne Wirkung (Regel 22; Nachweis: Unit-Tests `after-ride.test.js` „greys out all three during a run only" und „ignores a second start while a run goes and greys the buttons out").
- [x] „Zurück" (am PC auch Esc) beendet den Ablauf vorzeitig: Das Pferd steht sofort wieder in
  seiner Box, und die Nahansicht ist zu sehen. „Verschwitzt" bleibt erfüllt (Regel 22; Nachweis: Unit-Tests `stable-flow.test.js` „back during a run cancels it and closes the selection", `selections.test.js` „cancelRun reaches only the file of that selection", `after-ride.test.js` „close leaves a run going", `stable-hud.test.js` „a run in the close view shows only back, name and needs", `sequences.test.js` „cancel at ten moments: horse at its place, camera on its goal, door and fronts at once (A4)" und `stable-keys.test.js` „Escape closes (back), also while typing").
- [x] Nach dem Ablauf, regulär oder vorzeitig beendet, ist die Auswahl geschlossen: Die Nahansicht
  zeigt wieder ihre sieben Buttons, die Hand ist gewählt, und das Symbol für „verschwitzt" ist nicht
  mehr da (Regeln 20, 22; Nachweis: Unit-Tests `stable-flow.test.js` „runEnd closes the selection without an effect", `after-ride.test.js` „ends the flow run and tells the care when the run is done", `sequences.test.js` „cuts away the front of the box of the close view after the end, all others are back (A14)" und `stable-hud.test.js` „close: back, arrows, all seven actions; name and need symbols").
- [x] Wird die App während des Ablaufs geschlossen oder neu geladen, steht das Pferd beim nächsten
  Öffnen des Stalls in seiner Box; „verschwitzt" bleibt erfüllt (Regel 22; Nachweis: Smoke „L15" (echtes Neuladen mitten im Ablauf); Logik: Unit-Tests `after-ride.test.js` „starts a run: care, then the flow, then the scene" und `stable-save.test.js` „partial care progress, extras, box state and blanket survive (A13, A14)").
- [x] Geht während eines Ablaufs die 3D-Darstellung verloren, endet der Ablauf wie mit „Zurück":
  Nach der Wiederherstellung steht das Pferd in seiner Box, die Nahansicht ist zu sehen, und die
  Auswahl ist geschlossen. „Verschwitzt" bleibt erfüllt (Regeln 10, 22; Nachweis: Smoke „L16, L21" (echter WebGL-Kontextverlust); Logik: Unit-Tests `after-ride.test.js` „a lost picture ends a run with back and the care hears of it after the restoration" und `stable-scene.test.js` „ends a run as cancelled on a lost context, an eviction and dispose").
- [x] Geht die App während eines Ablaufs in den Hintergrund, läuft der Ablauf in dieser Zeit nicht
  weiter; nach der Rückkehr geht er an derselben Stelle weiter (Regel 22; Nachweis: Unit-Tests `frame-step.test.js` „caps the step after a 4 s pause at maxDt, the raw step stays 4 s (tab in the background)" (die Schrittbegrenzung der Engine-Schleife) und `sequences.test.js` „takes the duration of the care time, ends at its place and resolves (A3, T1)" (ein Ablauf bewegt sich nur über `update(dt)`)).
- [x] Nach einem zu Ende gelaufenen Abspritzen ist das Fell kurz nass und trocknet von selbst, ohne
  Zutun des Kindes (Regel 22; Nachweis: `sequences.test.js` „wets the fur from the jet at the horse to 1 at the end and dries it in 25 s (A5)" und `stable-scene.test.js` „reports the jet and the wetness of the wash in debugState and onJet").
- [x] Das nasse Fell ist nur zum Anschauen und wird nicht gespeichert: Es ändert kein Bedürfnis und
  kein Symbol, und nach dem Verlassen des Stalls oder dem Neuladen der Seite ist das Fell trocken
  (Regel 22; Nachweis: `stable-scene.test.js` „starts a new scene dry (A8)" und „shows a wet coat dry when the same scene is opened again after leaving (A8)" sowie `stable-horses.test.js` „does not touch the wetness: the roster never sets it (A9 …)").
- [x] Erfüllt der Start das letzte offene Bedürfnis des Pferdes, reagiert es sichtbar zufrieden
  (Ohren entspannt, Schnauben, für einige Sekunden glänzendes Fell, Wiehern), sobald es wieder in
  seiner Box steht, nicht schon während des Ablaufs. Das gilt nach dem regulären und nach dem
  vorzeitigen Ende (Regel 17; Nachweis: Unit-Tests `care-runner.test.js` „wash and dryWalk wait for runEnded before content (W8, W14)", `reactions.test.js` „the satisfied reaction is content with a snort at 0.4 s and a whinny at 1.3 s" und `stable-service.test.js` „reports cared exactly once, with the action that closes the last need"; Smoke „L4, L20" (der Wiehern folgt nach dem Ende im echten Lauf)).
- [x] Endet ein Ablauf, dessen Start das letzte offene Bedürfnis erfüllt hat, durch einen Verlust
  der 3D-Darstellung, reagiert das Pferd nach der Wiederherstellung sichtbar zufrieden, sobald es
  wieder in seiner Box zu sehen ist (Regeln 10, 17; Nachweis: Unit-Tests `after-ride.test.js` „a lost picture ends a run with back and the care hears of it after the restoration" und `care-runner.test.js` „wash and dryWalk wait for runEnded before content (W8, W14)"; Smoke „L16, L21").
- [x] In diesem Fall steigt der Versorgt-Zähler mit dem Start um genau 1; das bleibt so, auch wenn
  der Ablauf vorzeitig beendet wird (Regeln 22, 24; Nachweis: Unit-Tests `stable-service.test.js` „only "sweaty" open: dry walk and wash both count (A33)" und „reports cared exactly once, with the action that closes the last need").

### Decke
- [x] Mit der dritten Aktion legt das Kind dem Pferd eine Decke auf; ein weiterer Tipp nimmt sie
  wieder ab. Das geht jederzeit, auch ohne offenes Bedürfnis (Regeln 16, 22; Nachweis: Unit-Tests `after-ride.test.js` „the blanket button > switches the blanket on and off and swaps symbol and text without new buttons" und `care.test.js` „setBlanket > sets the blanket on and off with fitting reactions, with and without open needs").
- [x] Die aufgelegte Decke ist am Pferd in der Box zu sehen, in der Gasse und in der Nahansicht,
  auch an ruhig und vereinfacht dargestellten Pferden (Regel 22; Nachweis: `stable-horses.test.js` „shows the blanket on every horse, calm ones too, and hides it with the saddle (B8)" und „the tiers per level (D1, D2, D3, B7)").
- [x] Beim Reiten trägt das Pferd nie eine Decke, auch wenn im Stall eine aufgelegt war (Regel 22;
  Nachweis: Smoke „D3" (Stall, Reit-Auswahl, Reit-Bildschirm und zurück; mehrere Bildschirme zusammen); die Regel: Unit-Test `riding-unit.test.js` „the blanket (R22) > comes off when the unit starts").
- [x] Die Decke ist nur zum Anschauen: Auflegen und Abnehmen ändern kein Bedürfnis und nicht den
  Versorgt-Zähler (Regel 22; Nachweis: Unit-Tests `care.test.js` „setBlanket > sets the blanket on and off with fitting reactions, with and without open needs" und `stable-service.test.js` „an action on a horse without open needs never counts (A36)").
- [x] Beginnt das Abspritzen, wird eine aufgelegte Decke automatisch abgenommen, auch wenn
  „verschwitzt" nicht offen ist (Regeln 16, 22; Nachweis: Unit-Tests `care.test.js` „startAftercare > wash takes the blanket off, with and without sweaty; dryWalk keeps it", `stable-service.test.js` „blanketRemoved is true when the action took the blanket off" und `after-ride.test.js` „starts a run: care, then the flow, then the scene").
- [x] Beim Trockenführen bleibt die Decke aufgelegt (Regel 22; Nachweis: Unit-Tests `care.test.js` „startAftercare > wash takes the blanket off, with and without sweaty; dryWalk keeps it" und `stable-horses.test.js` „applies dirt, sweat and the blanket at once, also while led").
- [x] Ob die Decke aufliegt, ist sofort gespeichert: Wird die Seite direkt danach neu geladen, trägt
  das Pferd die Decke wie davor (Regel 32; Nachweis: Unit-Tests `stable-service.test.js` „saves every change at once" und `stable-save.test.js` „partial care progress, extras, box state and blanket survive (A13, A14)").

### Texte und Größen
- [x] Alle Texte beider Auswahlen und der Reaktionen sind neutral-freundlich, nie traurig,
  vorwurfsvoll oder drängend; es gibt sie auf Deutsch und Englisch (Regel 15, SRT-Regel 6; Nachweis: Unit-Tests `strings.test.js`, `box.test.js` „has friendly %s texts for fork and straw", `after-ride.test.js` „has friendly %s texts for the four items", `i18n/stable.test.js` „exact item and bubble texts of the selections (STA-018, STA-020)" und `stable-hud.test.js` „relabel reaches the buttons of the strip (an open selection) after a language change").
- [x] Die Buttons beider Auswahlen sind mindestens 64 × 64 Pixel groß und haben sichtbaren Abstand.
  „Zurück" ist mindestens 44 × 44 Pixel groß und sieht aus wie im übrigen Spiel (Regel 36, SRT-Regel
  57; Nachweis: Smoke „T2, L1" (echtes Layout: Größe, Abstand, „Zurück" mit Klasse `stable-btn-back`)).
- [x] Bis hinunter zu 568 × 320 Pixeln im Querformat ist bei offener Auswahl kein Button verdeckt,
  und keiner braucht Scrollen; bei offener Auswahl „Box" ist die Box nicht von Buttons verdeckt
  (Regel 36; Nachweis: Smoke „T3" bei 568 × 320 (Box 1 und Box 3 mit beiden Auswahlen); berechnetes Layout: Unit-Test `stable-layout.test.js` „568 x 320: the six cells and back fit without touching the free area").

## Links
- Konzept: [../concept.md](../concept.md) Regeln 6, 7, 10, 15, 16, 17, 20, 21, 22, 23, 24, 32, 34,
  36; Nicht-Ziel „Abspritzen und Trockenführen sind keine Mini-Spiele"; Grenzfall „Trockenführen
  oder Abspritzen vorzeitig beendet oder App dabei geschlossen"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 57. Dieses Ticket ändert das SRT-Konzept nicht.
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" (gemeinsamer Pflege-Weg mit aufgeschobener zufriedener Reaktion und
  Wasser-Geräusch, feste Dateien und eigene Abschnitte, feste Schnittstellen, Zeiger, Reaktionen,
  3D-Verlust, Testhaken), „Fachlogik" (care.js, Tabelle „Reaktionen", Spielwerte),
  „Anwendungs-Dienste" (stable-service.js; stable-flow.js mit den Zeilen „Auswahl offen" und „`run`
  läuft" der Übergangstabelle und den ergänzenden Festlegungen, auch zum Verlust während eines
  Ablaufs), „3D" (Stall-Szene: Festlegungen zur Schnittstelle mit `onJet`, `setRoster` mit
  Zustand der Box, Fronten während der Abläufe, Abläufe, „Nass", zufriedene Reaktion nach einem
  Ablauf), „Klang", „Tests" (eigene Smoke-Datei, warten auf `settled`), „Umsetzungswellen und
  Datei-Ownership"
- Vorgänger: STA-016 (Stall-Bildschirm mit gemeinsamem Pflege-Weg und den Dateien der Auswahlen),
  STA-010 (Pflege-Optik), STA-011 (Pflege-Bewegung), STA-013 (Stall-Pferde, Kamera, Abläufe, Zustand
  der Box aus dem Bestand), STA-014 (Zeigen und Wischen), STA-025b (Stall-Details: Rand der Einstreu in
  allen drei Zuständen, Ausstattung, Licht und Budgets stehen, bevor die Bilder der Pflege entstehen)
- Nachfolger: STA-022 (neue Pferde)
- Verwandt: STA-002 (Fachlogik), STA-003 (Navigation), STA-006 (Klang), STA-007 (Spielstand),
  STA-008 (Reiteinheit), STA-012 (Stall-Szene), STA-019 (Putzen), STA-021 (Decke beim Satteln),
  STA-023 (?-Button)
- Button-Farben: [SRT-010](../../springreiten-trainer/tasks/SRT-010-web-button-farben.md)

## Offene Punkte
- ~~Mit available=true zeigt der Stall das Bedürfnis wieder („verschwitzt" und die schmutzige Box: Symbol, Schweiß, schmutzige Einstreu); Anzeige-Regel aus
  R38, Koordinator-Entscheid 2026-12-07. Den Smoke-Block „needs of greyed-out care" in
  `tests/smoke/stable-release2.spec.js` entfernt das letzte der Tickets STA-018 bis STA-020 (Hinweis 2026-12-09: erledigt; die Datei ist mit STA-023 gelöscht).~~ erledigt vor 2026-12-09 (Nachweis: der Smoke-Block ist entfernt, `stable-release2.spec.js` ist gelöscht)
- ~~(aus dem Review von STA-016b, 2026-12-07) Während eines Pflege-Laufs (Waschen, Trockenführen) blendet die Stall-Leiste
  alle Knöpfe aus; bei Touch fehlt dann ein „Zurück". Bei der Umsetzung entscheiden, ob der Lauf einen eigenen
  Abbruch-Knopf bekommt; die Entscheidung steht datiert hier.
  Entscheidung 2026-12-08 (Mini-Spec STA-020, Entscheidung 1): Während eines Ablaufs zeigt das HUD
  das gewohnte „Zurück" (dazu Name und Bedürfnis-Symbole) auf allen Geräten, kein eigener Knopf der
  Auswahl; es beendet den Ablauf über `back` → `cancelRun` → Abbruch des Ablaufs der Szene, nicht
  über den Abbruch des Pflege-Wegs (der würde die aufgeschobene zufriedene Reaktion löschen, R17).
  Dafür ändert dieses Ticket in `stable-hud.js` nur den Fall „Ablauf" von `hudPlan`.~~ erledigt vor 2026-12-09 (Nachweis: Entscheidung 2026-12-08 im Ticket-Text; `stable-hud.js` `hudPlan` zeigt im Ablauf „Zurück“, Name und Bedürfnisse)
- Die Optik (Markierung des gewählten Items in der Box, Symbole, Ablauf der Kamera) nimmt Zoe am echten
  Tablet ab (Entscheidung 2026-12-06). – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- Der Nachweis für „Hintergrund" (Mini-Spec Entscheidung 11) hält den Seiten-Thread 4 s an, statt die
  Seite wirklich einzufrieren: CDP `Page.setWebLifecycleState` hielt in Headless-Chromium
  `requestAnimationFrame` nicht an. Ein echter Hintergrund-Wechsel am Gerät bleibt Handprobe.
  Seit 2026-12-08 belegt der Unit-Test `frame-step.test.js` die Schrittbegrenzung der Engine-Schleife
  statt dieses Smoke (Entscheidung: Browser-Tests nur, wo kein Unit-Test beweisen kann). – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste

- ~~Abweichung (2026-12-08, Review-Runde 1): Der Test W6 in `tests/smoke/stable-selections.spec.js`
  (STA-016b) erwartet in vier Listen nun zusätzlich `'sweaty'` (Zeilen um 277-337). Grund: Mit
  `available: true` für „Nach dem Ritt" zeigt der Stall das Bedürfnis (R38). Nicht abgeschwächt,
  nur angepasst; steht in der Mini-Spec unter Files und im PR-Text, der Koordinator achtet beim
  Merge mit STA-018/STA-019 auf dieselben Zeilen.~~ erledigt vor 2026-12-09 (Nachweis: Abweichung im Ticket-Text und in der Mini-Spec dokumentiert, nicht abgeschwächt)
- ~~(Review-Runde 2, 2026-12-08) Auf dem gewählten „Einstreuen" liegt die Beschriftung eng am inneren Ring
  (Rahmen 4 px, Ring 3 px). Möglich: Ring auf 2 px oder als Outline außen. Zoe beurteilt es am Tablet.~~ erledigt 2026-12-09 (Nachweis: `stable.css` Ring der Box-Auswahl 2 px (vorher 3 px); gilt auch für „Ausmisten“ (Runde 3, minor))
- ~~(Review-Runde 2, 2026-12-08) Symbole der Decke (aus STA-016): „Decke ab" ist grau und durchgestrichen und
  wirkt wie „nicht verfügbar"; „Decke auf" ist grün, die echte Decke ist blau. Zoe beurteilt es am Tablet;
  später evtl. „ab" als angehobene Decke zeichnen und die Farbe angleichen.~~ erledigt 2026-12-09 (Nachweis: Unit-Test `stable-icons.test.js` „both blanket symbols use the blanket colour; "off" is not grey and not crossed out“)
- ~~(Review-Runde 2, 2026-12-08) Der Test „has no part of the decoration between the camera and mouth ..." in
  `src/adapters/view3d/stable/sequences.test.js` (STA-013b) überschritt unter Last 5 s; ein eigenes
  Timeout (`{ timeout: 10_000 }`) gehört in ein eigenes Ticket, nicht in dieses.~~ erledigt vor 2026-12-09 (Nachweis: `vitest.config.js` `testTimeout: 30_000`)
- Zu klären durch die Optik-Abnahme: DE-Texte „Trocken­führen" (weicher Trennstrich), „Decke auf"/„Decke ab"
  und die Markierung des gewählten Items (neutraler Hintergrund, Akzent als innerer Ring).

### Review-Runde 3 (2026-12-08): offene blockierende Befunde (Entscheidung beim Koordinator) – Geräteprüfung (Zoe/Tablet), siehe Abnahme-Liste
- ~~(major, Code- und Standards-Review) Kriterium „Ziehen ... Ist es schon gewählt, darf das Ziehen
  auch direkt im Bild beginnen" (Mini-Spec B11) ist nur halb belegt: Jedes Ziehen in
  `tests/smoke/stable-box-after-ride.spec.js` (Finger in „B10, B11, B12, B13", Maus in „B14")
  beginnt auf einem Button; kein Smoke wählt erst Mistgabel oder Stroh und beginnt das Ziehen dann
  auf der Einstreu. `box.test.js` speist nur `stroke`-Meldungen ein. Möglicher Nachweis: `MUCKED`,
  Stroh antippen, `finger.down` auf der Einstreu, darüber streichen, `finger.up` → `clean` in
  `boxes` und Speicher, Scroll/Zoom unverändert (dazu mit der Maus).~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-08, B11 Ziehen im Bild mit gewähltem Werkzeug; seit der Browser-Test-Regel Unit-Test `selections/box.test.js` „a drag acts once per press, on its first stroke, and the tap animation is not started“)
- ~~(major, Standards-Review; im Code-Review als minor) Kriterium „Ein neuer Tipp wirkt sofort ...
  nichts wird aufgestaut" (Mini-Spec B13): Der Test „B13" prüft `settled === false` nur vor dem
  Stroh-Tipp und liest den Zustand der Box erst nach `settled`; eine aufgestaute zweite Aktion
  bestünde ihn auch. Möglicher Nachweis: direkt nach dem zweiten Tipp, vor `settled`, auf `clean`
  in `boxes` und Speicher warten (etwa 1 s).~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-08, B13 sofortige Wirkung; Unit-Test `care-runner.test.js` „a new tap plays its reaction at once and content follows after it, only one waits“)
- ~~Gezählt sind 3 blockierende Befunde (B11 von zwei Reviews, B13 von einem). Der Code erfüllt die
  beiden Kriterien laut Code-Lesung beider Reviews; es fehlt der Nachweis.~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-08 im Ticket-Text, Nachweise nachgetragen)

- ~~(Koordinator-Entscheid 2026-12-08) Die Review-Runde 3 meldete zwei fehlende Nachweise (B11 Ziehen im Bild mit gewähltem Werkzeug, B13 sofortige Wirkung). Beide sind nachgetragen und mit Mutations-Proben statt einer vierten Runde belegt.
### Review-Runde 3 (2026-12-08): nicht blockierende Befunde~~ erledigt vor 2026-12-09 (Nachweis: Koordinator-Entscheid 2026-12-08 im Ticket-Text)
- ~~(medium, Code) Unit-Tests des Fast-Gates unter Last rot: zwei 5-s-Zeitüberschreitungen in
  `src/adapters/view3d/stable/sequences.test.js` und `stable-camera.test.js` (nicht von diesem
  Ticket berührt); dem Branch fehlt der Basis-Commit 8f4735c (testTimeout 30 s), kommt mit dem
  Merge der Basis.~~ erledigt vor 2026-12-09 (Nachweis: `vitest.config.js` `testTimeout: 30_000`)
- ~~(minor, Code) Der Smoke „T3" prüft Box 3 nur teilweise: nur Auswahl „Box", nur rechter und
  unterer Rand, keine Überlappung und keine freie Einstreu; „Nach dem Ritt" für Box 3 fehlt.~~ erledigt 2026-12-09 (Nachweis: `stable-box-after-ride.spec.js` T3: dieselben Prüfungen (alle Ränder, keine Überlappung, Einstreu frei) für „Box“ und „Nach dem Ritt“, bei Box 1 und bei Box 3).
- ~~(minor, Code und Standards) Mini-Spec Entscheidung 3 nennt `queueMicrotask`; `box.js` nutzt
  einen aufsteigenden `pointerdown`-Listener am Slot.~~ erledigt 2026-12-09 (Nachweis: Mini-Spec `docs/specs/pferdestall/STA-020-box-nach-dem-ritt.md`, Entscheidung 3, nennt jetzt den aufsteigenden `pointerdown`-Listener am Slot wie `box.js`).
- ~~(minor, Standards) Testname „dispose without a run only turns the water off" in
  `after-ride.test.js` behauptet mehr, als er prüft (nur: wirft nicht).~~ erledigt 2026-12-09 (Nachweis: `after-ride.test.js` „dispose without a run turns the water off and cancels nothing“).
- ~~(minor, Optik) Auf dem gewählten „Ausmisten" läuft die Beschriftung ebenso in den inneren Ring
  wie bei „Einstreuen" (568 × 320 deutlich, 1024 × 768 leicht); ergänzt den Punkt aus Runde 2.~~ erledigt 2026-12-09 (Nachweis: `stable.css`, Ring 2 px, wie „Einstreuen“)
- ~~(nitpick, Standards) Zwei fast gleiche Tests in `stable-hud.test.js` mit nicht unterscheidbaren
  Namen („a run without an open selection ..." / „a run in the close view ...").~~ erledigt 2026-12-09 (Nachweis: `stable-hud.test.js`, die beiden Tests heißen jetzt „a run state without a selection (test entry) …“ und „a run of a selection … no strip (D4)“).
- ~~(nitpick, Standards) Kopfkommentar des Smoke nennt feste Wartezeiten nur für L8 und L17; L5/L7
  nutzen auch welche.~~ erledigt vor 2026-12-09 (Nachweis: kein `waitForTimeout` mehr in `tests/smoke/stable-box-after-ride.spec.js`; der Kopfkommentar nennt keine festen Wartezeiten)
- ~~(nitpick, Standards) `after-ride.js` schickt bei `lost` `back` für jeden Ablauf im Flow, nicht
  nur für den eigenen (`run`); heute ohne Wirkung.~~ erledigt 2026-12-09 (Nachweis: `after-ride.test.js` „a lost picture does not end a run that another file started“).
- ~~(nitpick, Code) Kopfkommentar von `box.js` sagt beim Ziehen des Strohs das Gegenteil des Codes
  (registriert wird nur, solange es wählbar ist).~~ erledigt 2026-12-09 (Nachweis: Kopfkommentar von `selections/box.js` korrigiert).
- ~~(nitpick, Code) Smoke B16 vergleicht die angezeigten Bedürfnis-Symbole (`.stable-needs
  [data-need]`) nicht, nur `open` und `caredCount`.~~ überholt 2026-12-09 (der Smoke B16 ist entfallen; `tests/smoke/stable-box-after-ride.spec.js` enthält ihn nicht mehr)
- ~~(nitpick, Optik) Am Smartphone verdecken die drei ausgegrauten Buttons während eines Ablaufs
  rund 20 % der Folge-Kamera oben rechts; das Pferd bleibt sichtbar. Option für Zoes Abnahme: die
  Leiste im Ablauf ausblenden, nur „Zurück" lassen.~~ entschieden 2026-12-09 (Entscheidung des Product Owners D4): Während eines Ablaufs zeigt der Stall auf allen Geräten nur „Zurück“, Name und Bedürfnisse; erledigt 2026-12-09 (Nachweis: Unit-Tests `stable-hud.test.js` „a run of a selection shows only back, name and needs, and no strip (D4)“ und „hides the strip of the selection while a run goes on“).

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis (B11 und B13 am 2026-12-08 nachgetragen)
- [x] Quality Gates grün, Review ohne blocker/major (Gate ticket 2026-12-08: lint, format, test,
  build, Smoke der geänderten Specs grün; Koordinator-Entscheid 2026-12-08 zu den Nachweisen von
  B11/B13, siehe „Offene Punkte")
- [x] Konzept/Doku nachgezogen (Nachweis: architecture.md Abschnitt „Festlegungen zu Box und Nach
  dem Ritt (STA-020)", Fall „Ablauf" unter „Aufbau" und Ownership von `stable-hud.js`; Mini-Spec
  STA-020-box-nach-dem-ritt.md mit Anhang; Entscheidung zu „Zurück" im Ablauf datiert unter „Offene
  Punkte".)
- [ ] PR/MR gemerged

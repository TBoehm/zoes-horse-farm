---
id: STA-020
title: Box und Nach dem Ritt – Ausmisten, Einstreuen, Trockenführen, Abspritzen, Decke
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016, STA-010, STA-011, STA-013, STA-014]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben, Stand 2026-12-05). Nach dem Reiten ist das Pferd
verschwitzt und seine Box schmutzig. Im echten Stall wird das Pferd trockengeführt oder abgespritzt,
die Box wird ausgemistet und frisch eingestreut. Eine Decke gibt es zum Anschauen dazu.

Welle 4 laut Architektur (PR „Stall"), parallel zu STA-018, STA-019 und STA-021. Für das Kind
sichtbar.

Ist (nach STA-016): Die Buttons „Box" und „Nach dem Ritt" der Nahansicht öffnen je eine leere
Auswahl mit „Zurück". Die Bausteine sind vorhanden, aber nicht verbunden:
- Fachlogik (STA-002), Navigation für laufende Abläufe (STA-003), Speichern (STA-007), Geräusche
  (STA-006).
- Decke, Schweiß, nasses Fell und Glanz am Pferd (STA-010); Reaktionen als Bewegung (STA-011).
- Die drei Zustände der Box in der Szene (STA-012).
- Die Abläufe Trockenführen und Abspritzen samt Abbruch; das Fell ist am Ende des Abspritzens nass
  und trocknet von selbst (STA-013).
- Treffer für die Box; Ziehen ab Button oder im Bild (STA-014).
- Symbol am Zeiger, Hinweis-Ebene bei Verlust der 3D-Darstellung und Zuordnung jeder Reaktion zu
  Bewegung, Geräusch und Text (STA-016).

Soll: Beide Auswahlen sind gefüllt und wirken. Die Box wird in zwei Schritten sauber. Trockenführen
und Abspritzen starten mit einem Tipp und laufen von selbst ab.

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
  - Regel 34 (Teil): Wasser ist beim Abspritzen zu hören, Rascheln von Stroh beim Einstreuen.
  - Grenzfall „Trockenführen oder Abspritzen vorzeitig beendet oder App dabei geschlossen".
  - Module laut Architektur: eigene Module `src/adapters/ui/screens/stable/box-selection.js` und
    `aftercare-selection.js`, angemeldet mit je einer Zeile in `selections.js`; Pflege über
    `careFor` (`muckOut`, `bedDown`, `dryWalk`, `wash`, `blanket`) aus
    `src/application/stable-service.js`; Anzeige aus `boxState`, `canBedDown` und `blanket` des
    Lesemodells; Reaktion über `reactions.js` (STA-016) auf Bewegung, Stroh und Wasser (`burst`),
    Klang (`water`, `straw`) und Sprechblase (auch für den Hinweis `needsBedding`).
  - Box in der Szene über `setBoxState`: beim Öffnen des Stalls aus `boxState` des Lesemodells, nach
    Ausmisten und Einstreuen mit `animate`. Decke und Schweiß am Pferd folgen dem Bestand
    (`setRoster`, STA-013).
  - Abläufe über `stable.play('dryWalk' | 'wash')` mit `cancel()`, gemeldet an
    `src/application/stable-flow.js` als `runStart` und `runEnd`, Abbruch über den Effekt
    `cancelRun`. Geht während eines Ablaufs die 3D-Darstellung verloren, sendet der Bildschirm
    `back`. Meldet `careFor` beim Start `cared`, folgt die zufriedene Reaktion (`emote('content')`)
    erst, wenn `play().done` auflöst oder der Ablauf abgebrochen wurde und das Pferd wieder in der
    Box steht.
  - Zeiger: Treffer `bedding` über `stable.pick`; die Buttons Mistgabel und Stroh sind Startpunkt
    eines Ziehens (`input/pointer-surface.js`, STA-014); Mistgabel bzw. Stroh folgen dem Zeiger über
    `drag-ghost.js` (STA-016).
  - Beschriftungen der Aktionen (`stable.item.*`, DE und EN); Abschnitte „Box" und „Nach dem Ritt"
    in `tests/smoke/stable.spec.js`.
- Out:
  - Fachlogik (Zustände der Box, Hinweis in der ausgemisteten Box, „verschwitzt", Decke,
    „versorgt"): STA-002. Speichern: STA-007.
  - Wann die Box schmutzig wird und „verschwitzt" entsteht (Regeln 14, 21): STA-002, STA-008.
  - Aussehen der drei Zustände der Box (Regel 21): STA-012.
  - Weg, Kamera, Tür, Dauer und sofortiges Zurückstellen des Pferdes bei Trockenführen und
    Abspritzen; nasses Fell am Ende des Abspritzens, ob das Fell nach einem vorzeitigen Ende nass
    ist, und die Zeit, in der es trocknet (Regel 22): STA-013. Diese Zeit ist eine feste Größe der
    Darstellung, kein Spielwert. Dieses Ticket startet und beendet die Abläufe.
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
    Loslassen außerhalb des Bildes; Ziehen ohne Scrollen der Seite (Regeln 21, 23): STA-014.
  - Sieben Buttons, Bedürfnis-Symbole, Streicheln (auch auf der Decke), Symbol am Zeiger, Zuordnung
    Reaktion zu Bewegung, Geräusch und Text (Regeln 6, 15, 20): STA-016.
  - Kein ?-Button bei offener Auswahl und während eines Ablaufs (Regeln 6, 37): STA-023.
  - Einblendung „neues Pferd", wenn der Versorgt-Zähler eine Einzugs-Bedingung erfüllt (Regeln 24,
    26): STA-022.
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
| Trockenführen läuft | Pferd geht im Schritt mit der Kamera durch die Stallgasse und zurück in seine Box; eine aufgelegte Decke bleibt | Buttons der Auswahl ohne Wirkung; „Zurück" bleibt sichtbar und bedienbar |
| Abspritzen läuft | Pferd geht zum Waschplatz am Ende der Stallgasse, Wasserstrahl; eine aufgelegte Decke ist abgenommen | wie oben |
| Ablauf beendet (regulär, vorzeitig oder durch Verlust der 3D-Darstellung) | Pferd steht in seiner Box; Nahansicht mit den sieben Buttons; die Auswahl ist geschlossen; Symbol für „verschwitzt" ist weg | |
| Start hat das letzte offene Bedürfnis erfüllt | zufriedene Reaktion erst, wenn das Pferd wieder in seiner Box steht: Ohren entspannt, Schnauben, für einige Sekunden glänzendes Fell, Wiehern | |
| Nach dem Abspritzen | das Fell ist kurz nass und trocknet von selbst | Aussehen aus STA-010, Zeit bis trocken aus STA-013 (etwa 25 Sekunden); nur zum Anschauen, nicht gespeichert |
| Decke aufgelegt | Decke am Pferd in der Box, in Gasse und Nahansicht, auch an ruhig dargestellten Pferden | |
| 568 × 320 Pixel im Querformat | alle Buttons ohne Scrollen sichtbar; die Box ist frei | Passen die Buttons nicht in eine Leiste, stehen sie in zwei Reihen bzw. Spalten |

## Akzeptanzkriterien
### Box
- [ ] Die Auswahl „Box" zeigt zwei Aktionen: Ausmisten (Mistgabel) und Einstreuen (Regel 21).
- [ ] Das Öffnen der Auswahl wählt noch nichts: Die Hand ist gewählt, bis das Kind eine Aktion
  antippt. „Zurück" (am PC auch Esc) schließt die Auswahl und führt in die Nahansicht; danach ist
  wieder die Hand gewählt (Regeln 7, 20).
- [ ] Ein Tipp auf Ausmisten oder auf wählbares Einstreuen wählt Mistgabel bzw. Stroh. Die Wahl ist
  erkennbar markiert und bleibt, bis das Kind die andere Aktion wählt oder die Auswahl schließt
  (Regel 20).
- [ ] In einer schmutzigen Box macht Ausmisten die Box „ausgemistet"; die Box sieht danach
  ausgemistet aus (Regel 21).
- [ ] In einer ausgemisteten Box macht Einstreuen die Box „sauber"; die Box sieht danach sauber aus
  (Regel 21).
- [ ] Solange die Box schmutzig ist, ist Einstreuen ausgegraut und nicht wählbar: Ein Tipp darauf
  oder ein dort begonnenes Ziehen wählt nichts und bewirkt nichts. Nach dem Ausmisten ist Einstreuen
  wählbar (Regeln 20, 21).
- [ ] In einer sauberen Box sind beide Aktionen möglich und zeigen nur eine kurze freundliche
  Reaktion; die Box bleibt sauber (Regeln 16, 21).
- [ ] In einer schon ausgemisteten Box zeigt die Mistgabel freundlich, dass jetzt frisches Stroh
  fehlt; die Box bleibt ausgemistet (Regel 21).
- [ ] Ausmisten und Einstreuen gehen durch Ziehen in die Box oder ohne Ziehen: erst die Aktion
  antippen, dann die Box. Das Spiel führt die Bewegung dann selbst aus (Regeln 21, 23).
- [ ] Ein Ziehen darf auf dem Button von Ausmisten bzw. wählbarem Einstreuen beginnen; das wählt
  Mistgabel bzw. Stroh zugleich. Ist es schon gewählt, darf das Ziehen auch direkt im Bild beginnen
  (Regel 23).
- [ ] Ein neuer Tipp wirkt sofort, auch wenn das Spiel gerade noch eine Bewegung ausführt; nichts
  wird aufgestaut. Beispiel: Direkt nach dem Tipp mit der Mistgabel in die schmutzige Box ist
  Einstreuen wählbar, auch wenn das Spiel das Ausmisten noch zeigt; ein Tipp mit dem Stroh in die
  Box macht sie dann sofort sauber (Regel 23).
- [ ] Am PC geht beides allein mit der Maus, durch Ziehen oder durch Anklicken (Regel 23).
- [ ] Macht Einstreuen die Box sauber, ist das Rascheln von Stroh zu hören; das Geräusch folgt
  Lautstärke und Stumm der Effekte (Regel 34).
- [ ] Ausmisten und Einstreuen sind freiwillig und zählen nicht für „versorgt": Sie erfüllen kein
  Bedürfnis, und Bedürfnis-Symbole und Versorgt-Zähler bleiben unverändert (Regel 17).
- [ ] Die Nahansicht zeigt die Box in ihrem gespeicherten Zustand (schmutzig, ausgemistet oder
  sauber), auch direkt nach dem Öffnen des Stalls (Regeln 21, 32).
- [ ] Der Zustand der Box ist sofort gespeichert und gilt je Box: Wird die Seite direkt danach neu
  geladen, ist die Box wie davor (Regel 32).

### Trockenführen und Abspritzen
- [ ] Die Auswahl „Nach dem Ritt" zeigt drei Aktionen: Trockenführen, Abspritzen und Decke
  (Regel 22).
- [ ] Ein Tipp auf Trockenführen, Abspritzen oder Decke wählt nichts: Die Hand bleibt gewählt
  (Regel 20).
- [ ] Läuft kein Ablauf, schließt „Zurück" (am PC auch Esc) die Auswahl „Nach dem Ritt" und führt in
  die Nahansicht (Regel 7).
- [ ] Trockenführen und Abspritzen starten mit einem Tipp und laufen dann von selbst ab, ohne
  weitere Eingabe und ohne Mini-Spiel. Die Dauer liegt im Richtwert von 10 bis 15 Sekunden
  (Regel 22).
- [ ] Beim Trockenführen geht das Pferd im Schritt mit der Kamera durch die Stallgasse und zurück in
  seine Box (Regel 22).
- [ ] Beim Abspritzen geht das Pferd zum Waschplatz am Ende der Stallgasse und wird mit dem
  Wasserstrahl abgespritzt (Regel 22).
- [ ] Beim Abspritzen ist Wasser zu hören; das Geräusch folgt Lautstärke und Stumm der Effekte
  (Regel 34).
- [ ] Beide Abläufe sind gleichwertig und erfüllen „verschwitzt" mit ihrem Start: Ab dem Start ist
  „verschwitzt" erfüllt und gespeichert (Regel 22).
- [ ] Beide Abläufe sind auch ohne offenes „verschwitzt" möglich und laufen genauso ab; kein
  Bedürfnis ändert sich (Regel 16).
- [ ] Während des Ablaufs sind die Buttons der Auswahl ohne Wirkung (Regel 22).
- [ ] „Zurück" (am PC auch Esc) beendet den Ablauf vorzeitig: Das Pferd steht sofort wieder in
  seiner Box, und die Nahansicht ist zu sehen. „Verschwitzt" bleibt erfüllt (Regel 22).
- [ ] Nach dem Ablauf, regulär oder vorzeitig beendet, ist die Auswahl geschlossen: Die Nahansicht
  zeigt wieder ihre sieben Buttons, die Hand ist gewählt, und das Symbol für „verschwitzt" ist nicht
  mehr da (Regeln 20, 22).
- [ ] Wird die App während des Ablaufs geschlossen oder neu geladen, steht das Pferd beim nächsten
  Öffnen des Stalls in seiner Box; „verschwitzt" bleibt erfüllt (Regel 22).
- [ ] Geht während eines Ablaufs die 3D-Darstellung verloren, endet der Ablauf wie mit „Zurück":
  Nach der Wiederherstellung steht das Pferd in seiner Box, die Nahansicht ist zu sehen, und die
  Auswahl ist geschlossen. „Verschwitzt" bleibt erfüllt (Regeln 10, 22).
- [ ] Geht die App während eines Ablaufs in den Hintergrund, läuft der Ablauf in dieser Zeit nicht
  weiter; nach der Rückkehr geht er an derselben Stelle weiter (Regel 22).
- [ ] Nach einem zu Ende gelaufenen Abspritzen ist das Fell kurz nass und trocknet von selbst, ohne
  Zutun des Kindes (Regel 22).
- [ ] Das nasse Fell ist nur zum Anschauen und wird nicht gespeichert: Es ändert kein Bedürfnis und
  kein Symbol, und nach dem Verlassen des Stalls oder dem Neuladen der Seite ist das Fell trocken
  (Regel 22).
- [ ] Erfüllt der Start das letzte offene Bedürfnis des Pferdes, reagiert es sichtbar zufrieden
  (Ohren entspannt, Schnauben, für einige Sekunden glänzendes Fell, Wiehern), sobald es wieder in
  seiner Box steht, nicht schon während des Ablaufs. Das gilt nach dem regulären und nach dem
  vorzeitigen Ende (Regel 17).
- [ ] In diesem Fall steigt der Versorgt-Zähler mit dem Start um genau 1; das bleibt so, auch wenn
  der Ablauf vorzeitig beendet wird (Regeln 22, 24).

### Decke
- [ ] Mit der dritten Aktion legt das Kind dem Pferd eine Decke auf; ein weiterer Tipp nimmt sie
  wieder ab. Das geht jederzeit, auch ohne offenes Bedürfnis (Regeln 16, 22).
- [ ] Die aufgelegte Decke ist am Pferd in der Box zu sehen, in der Gasse und in der Nahansicht,
  auch an ruhig und vereinfacht dargestellten Pferden (Regel 22).
- [ ] Beim Reiten trägt das Pferd nie eine Decke, auch wenn im Stall eine aufgelegt war (Regel 22).
- [ ] Die Decke ist nur zum Anschauen: Auflegen und Abnehmen ändern kein Bedürfnis und nicht den
  Versorgt-Zähler (Regel 22).
- [ ] Beginnt das Abspritzen, wird eine aufgelegte Decke automatisch abgenommen, auch wenn
  „verschwitzt" nicht offen ist (Regeln 16, 22).
- [ ] Beim Trockenführen bleibt die Decke aufgelegt (Regel 22).
- [ ] Ob die Decke aufliegt, ist sofort gespeichert: Wird die Seite direkt danach neu geladen, trägt
  das Pferd die Decke wie davor (Regel 32).

### Texte und Größen
- [ ] Alle Texte beider Auswahlen und der Reaktionen sind neutral-freundlich, nie traurig,
  vorwurfsvoll oder drängend; es gibt sie auf Deutsch und Englisch (Regel 15, SRT-Regel 6).
- [ ] Die Buttons beider Auswahlen sind mindestens 64 × 64 Pixel groß und haben sichtbaren Abstand.
  „Zurück" ist mindestens 44 × 44 Pixel groß und sieht aus wie im übrigen Spiel (Regel 36,
  SRT-Regel 57).
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat ist bei offener Auswahl kein Button verdeckt,
  und keiner braucht Scrollen; bei offener Auswahl „Box" ist die Box nicht von Buttons verdeckt
  (Regel 36).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 6, 7, 10, 15, 16, 17, 20, 21, 22, 23, 24, 32, 34,
  36; Nicht-Ziel „Abspritzen und Trockenführen sind keine Mini-Spiele"; Grenzfall „Trockenführen
  oder Abspritzen vorzeitig beendet oder App dabei geschlossen"
- SRT-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 6, 57. Dieses Ticket ändert das SRT-Konzept nicht.
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" (Zeiger, Reaktionen, 3D-Verlust), „Fachlogik" (care.js, Tabelle
  „Reaktionen", Spielwerte), „Anwendungs-Dienste" (stable-service.js; stable-flow.js mit den Zeilen
  „Auswahl offen" und „`run` läuft" der Übergangstabelle und den ergänzenden Festlegungen), „3D"
  (Stall-Szene: `setBoxState`, Abläufe, „Nass", zufriedene Reaktion nach einem Ablauf), „Klang"
- Vorgänger: STA-016 (Stall-Bildschirm), STA-010 (Pflege-Optik), STA-011 (Pflege-Bewegung), STA-013
  (Stall-Pferde, Kamera und Abläufe), STA-014 (Zeigen und Wischen)
- Verwandt: STA-002 (Fachlogik), STA-003 (Navigation), STA-006 (Klang), STA-007 (Spielstand),
  STA-008 (Reiteinheit), STA-012 (Stall-Szene), STA-019 (Putzen), STA-021 (Decke beim Satteln),
  STA-022 (neue Pferde), STA-023 (?-Button)
- Button-Farben: [SRT-010](../../springreiten-trainer/tasks/SRT-010-web-button-farben.md)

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

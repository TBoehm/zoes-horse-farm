---
id: STA-016
title: 'Stall-Bildschirm – „Stall" ersetzt „Mein Pferd": Gasse und Nahansicht'
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-003, STA-004, STA-006, STA-007, STA-013, STA-014]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 3 laut Architektur, erstes Ticket
des PRs „Stall". Ab hier ist der Stall für das Kind sichtbar. Ausgeliefert wird er erst vollständig
mit dem ganzen PR „Stall" (Wellen 3 bis 5).

Ist:
- Hauptmenü: „Parcours", „Freier Modus", „Mein Pferd", „Auszeichnungen", „Bedienungs-Tipps",
  „Einstellungen".
- „Mein Pferd" zeigt das eine Pferd als 3D-Vorschau auf dem Reitplatz, mit Menü-Melodie. Name,
  Fellfarbe (seit STA-001 sieben) und Abzeichen werden dort geändert. Bei kleinen Fenstern scrollt
  dort nur die Liste; „Zurück" bleibt sichtbar.
- Die Bausteine der Wellen 0 bis 2 sind fertig und nach `main` gebracht, aber nirgends zu sehen:
  Navigation (STA-003), Szenen-Wechsel (STA-004), Klang (STA-006), Spielstand mit mehreren Pferden
  (STA-007), Stall-Szene mit Pferden, Kamera, Schnittansicht und Abläufen (STA-012, STA-013),
  Treffer und Zeiger (STA-014).

Soll:

| | Ist | Soll |
| --- | --- | --- |
| Menü-Eintrag | „Mein Pferd" | „Stall" an derselben Stelle |
| Pferd ansehen | Vorschau auf dem Reitplatz | 3D-Stall mit Gasse und Nahansicht |
| Name und Aussehen ändern | eigener Bildschirm, ein Pferd | „Aussehen/Name" in der Nahansicht, je Pferd |
| Klang | Menü-Melodie | keine Musik, Stall-Atmosphäre |
| Reitplatz nach dem Stall | immer geladen | wird beim Öffnen von Hauptmenü und Reiten wieder angefordert |

Zwischenstand innerhalb des PRs (wird so nicht ausgeliefert):
- „Streicheln" und „Aussehen/Name" funktionieren ganz.
- „Füttern", „Putzen", „Box" und „Nach dem Ritt" öffnen eine noch leere Auswahl mit „Zurück"; ihr
  Inhalt kommt mit STA-018 bis STA-020.
- „Reiten" öffnet die Ansicht der Wahl (`rideChoice`) als leere Ansicht mit „Zurück". Das Pferd wird
  dabei noch nicht zum gewählten Pferd (der Effekt `select` der Navigation wird erst mit STA-021
  ausgeführt), es wird nicht gesattelt, und kein Ritt startet.
- Der Einstieg führt direkt zum Ziel: Der Bildschirm gibt der Navigation keine anstehenden Einzüge
  und keine offenen Tipps mit. Die Schritte „Tipps" und „Einzüge" der Reihenfolge nach Regel 8
  hängen STA-023 und STA-022 ein.
- Der Einzugs-Schritt ist deshalb im Spiel nicht erreichbar. Über den Testhaken
  `__zhfTest.stableEnter(entry, facts)` ist er erreichbar (STA-017 prüft damit die Fassung „nach dem
  Einzug"): Der Bildschirm schließt ihn dann ohne Animation sofort ab, das Pferd wird angelegt, und
  „Aussehen/Name" für dieses Pferd erscheint. Animation und Einstieg im Spiel liefert STA-022, die
  Fassung mit „Weiter" STA-017. Bis dahin hat „Aussehen/Name" nur eine Fassung; nach dem
  Einzugs-Schritt setzen dort „Zurück" und Esc die Reihenfolge der Navigation fort (`editorDone`).

Datei-Ownership: `ride-screen.js` gehört laut Architektur nach STA-015 erst wieder STA-021. Dieses
Ticket ergänzt dort nur das Anfordern der Szene Reitplatz beim Öffnen. Welle 2 ist vor Welle 3
abgeschlossen, Welle 4 beginnt danach; es gibt also keine parallele Änderung.

## Ziel
Das Kind öffnet über das Hauptmenü seinen Stall, sieht seine Pferde in den Boxen, geht nah an ein
Pferd heran, streichelt es und ändert dort Name und Aussehen.

## Scope
- In: Regeln 1, 4, 5, 6 (Rahmen der Nahansicht mit Schnittansicht, ohne Inhalt der Auswahlen), 7, 8
  (nur das Ziel des Einstiegs über das Hauptmenü), 9 (Grafikstufe, keine Messung,
  Bildraten-Anzeige, Stall und Reitplatz nie zugleich geladen), 10, 15 (Bedürfnis-Symbole,
  neutral-freundliche Texte), 20 (Streicheln per Button und mit der Hand, Reaktion), 23 (nur
  Streicheln: Antippen, Bewegung durch das Spiel, sofort wirkende Tipps), 26 (nur: Einzugs-Schritt
  über den Testhaken sofort abschließen), 30 (Begrüßung), 32 (nur: Name und Aussehen sofort
  gespeichert), 35, 36; Abschnitt „Plattform-Ausprägungen"; Grenzfälle „Nur ein Pferd im Stall" und
  „Kein 3D möglich".
- In, Module laut Architektur (`src/adapters/ui/screens/stable/`): `register.js`,
  `stable-screen.js`, `stable-hud.js`, `box-signs.js`, `stable-layout.js` (rein), `stable-icons.js`,
  `reactions.js` (rein, vollständig für alle Reaktionen der Architektur einschließlich
  `needsBedding`), `drag-ghost.js` (Symbol der Hand am Zeiger; Bewegung, die das Spiel nach einem
  Tipp selbst ausführt; STA-018 bis STA-020 nutzen es für Futter und Werkzeuge),
  `appearance-editor.js` mit dem bisherigen Umfang von „Mein Pferd" (Name, Fellfarbe, Abzeichen), je
  Pferd.
- In, weitere Dateien: `src/adapters/ui/graphics-lost-overlay.js` (auch beim Laden; Hinweis, die
  Grafik niedriger zu stellen), `styles/stable.css`, `i18n/stable.js` (Deutsch und Englisch),
  Menü-Eintrag `stable` an der Stelle des bisherigen Eintrags `horse`, Stall-Atmosphäre über den
  Bildschirm-Deskriptor (`music: false`, `ambience: 'stable'`), Testhaken `__zhfTest.stable()` und
  `__zhfTest.stableEnter(entry, facts)`, Grundlage von `tests/smoke/stable.spec.js`.
- In: Box-Schilder als DOM an den Ankern der Szene, mit `pointer-events: none`: Ein Tipp auf ein
  Schild trifft die Box dahinter (Treffer aus STA-014).
- In: Tastatur des Stall-Bildschirms: Pfeil links und rechts, Enter, Esc. Esc wirkt auch, wenn das
  Namensfeld den Fokus hat; Pfeiltasten und Enter wirken dort nicht auf den Stall.
- In: Reitplatz nach dem Stall: Hauptmenü, Ritt-Bildschirm und jeder andere Bildschirm mit Reitplatz
  im Hintergrund fordern beim Öffnen die Szene Reitplatz an (`engine.useScene('arena')`).
- In: „Mein Pferd" entfällt (`my-horse-screen.js`, Texte `menu.horse` und `myHorse.*`). Bestehende
  Smoke-Tests anpassen (Menü-Reihenfolge, Profil).
- In: SRT-Konzept anpassen: Nicht-Ziel „weitere Spielbereiche … mehrere eigene Pferde" (verweist auf
  das Stall-Konzept), Regel 4 (Verlust der 3D-Darstellung im Stall, Bildraten-Anzeige im Stall),
  Regel 43 (Aussehen je Pferd im Stall, Größe Pferd oder Pony; die Liste der Fellfarben hat STA-001
  schon angepasst), Regel 51 (keine Musik im Stall, Stall-Atmosphäre), Regel 53 (Menü-Eintrag
  „Stall" statt „Mein Pferd"), Regel 54 (Ausnahme: „Stall" ersetzt „Mein Pferd").
- Out: Größe wählen und die Fassung von „Aussehen/Name" nach einem Einzug mit „Weiter" (STA-017).
- Out: Inhalt der Auswahlen, Buttons für Futter und Werkzeuge, Ziehen ab Button: Füttern und Tränken
  (STA-018), Putzen (STA-019), Box und Nach dem Ritt (STA-020).
- Out: „Reiten": Pferd wählen, Satteln, Wahl mit Start, „Zum Stall", „Zurück" aus der
  Parcours-Auswahl, Atmosphäre in der Wahl (STA-021).
- Out: Einzug im Spiel: Animation, Einstiegs-Reihenfolge mit Einzügen, Ankündigung, Zeichen am
  Menü-Eintrag (STA-022).
- Out: Stall-Tipps und ?-Button (STA-023). Das Layout hält seinen Platz in Gasse und Nahansicht
  frei; bei offener Auswahl gibt es ihn nicht.
- Out: Zeichen offener Bedürfnisse am Pferd selbst und an Krippe und Tränke (STA-010 bis STA-013).
- Out: Kamera, Aus- und Einblenden der Vorderwand (STA-013). Treffer und Zeiger-Auswertung
  (STA-014).
- Out: Verlust der 3D-Darstellung während Trockenführen oder Abspritzen (STA-020) und während eines
  Einzugs (STA-022); die Navigation dazu liefert STA-003. Verlust mitten im Szenenwechsel als
  Mechanik der Engine (STA-004); dieses Ticket zeigt nur die Hinweis-Ebene.
- Out: Messung am Gerät mit mindestens 50 fps (STA-024).

## Design (SSoT)
Kein Design-Werkzeug. Maßgeblich sind die Tabelle unten und der Abschnitt „Oberfläche" der
Architektur. Größen nach Regel 36, Farbsprache der Buttons nach SRT-Regel 57. Alle Buttons haben ein
Symbol und eine kurze Beschriftung.

| Ansicht / Zustand | Sichtbar | Größe und Farbe |
| --- | --- | --- |
| Laden | Schleier mit kurzem Lade-Hinweis, bis der Stall aufgebaut ist | keine Buttons |
| Laden schlägt fehl oder 3D-Darstellung geht beim Laden verloren | Hinweis-Ebene wie bei jedem Verlust (siehe unten) | wie unten |
| Gasse | 3D-Stall, Kamera vor einer Box, alle Vorderwände stehen; „Zurück"; zwei Pfeil-Buttons; Schild an jeder Box | „Zurück" hell mit Rahmen; „Zurück" und Pfeile mindestens 44 × 44; Platz für den ?-Button (STA-023) bleibt frei |
| Gasse, belegte Box | Pferd in der Box; Schild mit dem Namen des Pferdes | Schild fängt keinen Tipp ab: Ein Tipp darauf trifft die Box |
| Gasse, freie Box | Box ohne Pferd; Schild mit Symbol und kurzem Text der Bedingung | kein Fortschrittsbalken, keine Mahnung, kein Rot |
| Gasse, an Box 1 bzw. Box 8 | Pfeil in diese Richtung ausgegraut | bleibt an seinem Platz, ohne Wirkung |
| Nahansicht | Pferd groß in seiner Box, Vorderwand der Box mit Tür ausgeblendet (ganzes Pferd bis zu den Hufen, Krippe und Tränke frei); Name; Symbole der offenen Bedürfnisse; „Zurück"; zwei Pfeil-Buttons; sieben Buttons | sieben Buttons mindestens 64 × 64 mit sichtbarem Abstand, in einer Leiste oder in zwei Reihen bzw. Spalten; „Reiten" am größten und grün; die übrigen hell mit Rahmen; Pferd, Tränke und Boden der Box bleiben frei; Platz für den ?-Button (STA-023) bleibt frei |
| Nahansicht, kein weiteres Pferd in einer Richtung | Pfeil in diese Richtung ausgegraut | wie in der Gasse |
| Nahansicht, Auswahl offen | Name und Bedürfnis-Symbole bleiben; statt der sieben Buttons, der Pfeile und des Platzes für den ?-Button: Buttons der Auswahl und „Zurück" | Platz für bis zu sechs Buttons von mindestens 64 × 64; Inhalt kommt mit STA-018 bis STA-020 |
| Hand gewählt | Hand-Symbol folgt dem Zeiger im Bild | Symbol fängt keinen Tipp ab |
| Streicheln | Hand-Symbol streicht sichtbar über den Hals bzw. die angetippte Stelle; Pferd reagiert; kurzer freundlicher Text am Pferd | Text verdeckt keinen Button |
| „Aussehen/Name" | das ganze Pferd bleibt in seiner Box sichtbar; Namensfeld; Liste der Wahl-Buttons für Fellfarbe und Kopfabzeichen; „Zurück" | Wahl-Buttons mindestens 44 × 44; bei kleinen Fenstern scrollt nur die Liste, und es ist erkennbar, dass sie weitergeht (wie bisher in „Mein Pferd"); „Zurück" hell mit Rahmen; Größe und „Weiter" kommen mit STA-017 |
| „Reiten" (Zwischenstand) | leere Ansicht der Wahl mit „Zurück" | Inhalt kommt mit STA-021 |
| 3D-Darstellung verloren | Hinweis-Ebene über dem Stall mit Hinweis; bei manuell gewählter Stufe über „Niedrig" zusätzlich der Hinweis, die Grafik niedriger zu stellen; nach Zeitablauf „Bitte lade die Seite neu" mit Button | Button wie im Pausemenü beim Reiten |
| Bildraten-Anzeige eingeschaltet | Bildrate und Grafikstufe in einer Ecke | verdeckt keinen Button |

## Akzeptanzkriterien
Menü und Einstieg:
- [ ] Das Hauptmenü zeigt „Stall" an der Stelle, an der bisher „Mein Pferd" stand. „Mein Pferd" gibt
  es nicht mehr, weder als Menü-Eintrag noch als Bildschirm (Regel 1).
- [ ] „Stall" im Hauptmenü öffnet die Gasse; die Kamera steht vor der Box des gewählten Pferdes
  (Regeln 4, 8).
- [ ] Beim Öffnen zeigt das Spiel einen Schleier mit kurzem Lade-Hinweis, bis der Stall vollständig
  aufgebaut ist; ein halb aufgebauter Stall oder der Reitplatz ist nie zu sehen (Regel 9).
- [ ] Die Begrüßung im Hauptmenü zeigt den Namen des gewählten Pferdes; nach einer Namensänderung im
  Stall zeigt sie den neuen Namen (Regel 30).

Gasse:
- [ ] Der Stall erscheint als 3D-Szene mit Stallgasse und Boxen; in jeder belegten Box steht das
  Pferd sichtbar. Das Kind steuert keine Figur durch den Stall; es gibt nur die Ansichten Gasse und
  Nahansicht (Regel 4).
- [ ] An jeder belegten Box steht ein Schild mit dem Namen ihres Pferdes. Ein Pferd ohne eigenen
  Namen zeigt dort den Vorgabe-Namen der eingestellten Sprache. Nach einer Namensänderung zeigt das
  Schild den neuen Namen (Regel 4).
- [ ] Die zwei Pfeil-Buttons lassen die Kamera zur Nachbarbox in Pfeilrichtung gleiten, auch zu
  freien Boxen; am PC tun das auch die Pfeiltasten links und rechts (Regel 4).
- [ ] An Box 1 und an Box 8 ist der Pfeil in die Richtung, in der die Reihe endet, ausgegraut und
  ohne Wirkung; die Pfeiltaste in diese Richtung bewirkt dort nichts (Regel 4).
- [ ] Ein Tipp bzw. Klick auf eine belegte Box, auf ihr Namensschild oder auf das Pferd darin lässt
  die Kamera zu dieser Box gleiten und öffnet ihre Nahansicht. Ein Tipp genügt, auch wenn die Kamera
  vorher vor einer anderen Box stand (Regel 4).
- [ ] Am PC öffnet Enter die Nahansicht der Box, vor der die Kamera steht, wenn sie belegt ist
  (Regel 4).
- [ ] Ein Tipp bzw. Klick auf eine freie Box oder auf ihr Schild lässt die Kamera nur zu dieser Box
  gleiten; Enter vor einer freien Box bewirkt nichts (Regel 4).
- [ ] Jede freie Box erscheint ohne Pferd und zeigt ein Symbol und einen kurzen Text mit genau ihrer
  Bedingung aus Regel 25 (Parcours, Auszeichnungen oder Versorgt-Zähler mit der Zahl dieser Box).
  Sie zeigt keinen Fortschrittsbalken und keine Mahnung (Regel 5).

Nahansicht:
- [ ] Die Nahansicht zeigt das Pferd groß in seiner Box, seinen Namen und sieben Buttons: Füttern,
  Putzen, Streicheln, Box, Nach dem Ritt, Aussehen/Name, Reiten. Alle sieben sind immer vorhanden,
  mit und ohne offene Bedürfnisse (Regel 6).
- [ ] In der Nahansicht ist die Vorderwand der Box mit Tür ausgeblendet: Das ganze Pferd bis zu den
  Hufen, die Krippe und die Tränke sind frei zu sehen, auch bei offener Auswahl. Zurück in der Gasse
  steht die Vorderwand wieder (Regel 6).
- [ ] Für jedes offene Bedürfnis des Pferdes (Hunger, Durst, Sauberkeit, verschwitzt) zeigt die
  Nahansicht ein Symbol; ein Pferd ohne offene Bedürfnisse zeigt keines (Regeln 6, 15).
- [ ] Die Bedürfnis-Symbole sind neutral gestaltet (kein Rot, kein Blinken, kein Ausrufezeichen),
  und kein Text im Stall ist traurig, vorwurfsvoll oder drängend (Regel 15).
- [ ] „Füttern", „Putzen", „Box" und „Nach dem Ritt" öffnen je eine Auswahl. Eine offene Auswahl
  ersetzt die sieben Buttons und die Pfeile durch ihre eigenen Buttons und „Zurück"; es ist immer
  höchstens eine Auswahl offen (Regel 6).
- [ ] Die Pfeil-Buttons und am PC die Pfeiltasten wechseln in der Nahansicht zur Nahansicht des
  nächsten belegten Pferdes in dieser Richtung; freie Boxen werden übersprungen (Regel 6).
- [ ] Gibt es in einer Richtung kein weiteres Pferd, ist der Pfeil in diese Richtung ausgegraut und
  ohne Wirkung. Steht nur ein Pferd im Stall, sind beide Pfeile der Nahansicht ausgegraut (Regel 6,
  Grenzfall „Nur ein Pferd im Stall").
- [ ] Solange eine Auswahl offen ist, sind die Pfeil-Buttons nicht zu sehen, und die Pfeiltasten
  bewirken nichts (Regel 6).

Streicheln:
- [ ] Solange die Hand gewählt ist, folgt ein Hand-Symbol dem Zeiger im Bild (Regel 20).
- [ ] Ein Tipp auf „Streicheln" lässt das Spiel das Pferd sichtbar selbst am Hals streicheln: Das
  Hand-Symbol streicht über den Hals. Das Pferd reagiert sichtbar und hörbar (Schnauben, Ohren
  entspannt, stupst mit der Nase) (Regeln 20, 23).
- [ ] Solange die Hand gewählt ist, streichelt auch Ziehen über Hals und Schulter das Pferd, mit
  derselben Reaktion (Regel 20).
- [ ] Solange die Hand gewählt ist, genügt auch ein Tipp auf Hals oder Schulter: Das Spiel führt die
  Streichel-Bewegung dann an dieser Stelle sichtbar selbst aus, mit derselben Reaktion (Regeln 20,
  23).
- [ ] Ein neuer Tipp wirkt sofort, auch wenn das Spiel gerade noch streichelt: Die Bewegung beginnt
  an der neuen Stelle, und es wird nichts aufgestaut (Regel 23).
- [ ] Die Hand ist gewählt, wenn die Nahansicht geöffnet wird, wenn eine Auswahl geöffnet wird (bis
  das Kind dort etwas wählt) und wenn eine Auswahl geschlossen wird (Regel 20).
- [ ] Für jede Reaktion der Pflege aus der Liste der Architektur ist festgelegt, welche Bewegung,
  welches Geräusch und welcher kurze Text dazu gehören; keine Reaktion ist ohne Zuordnung, und jeder
  dieser Texte liegt auf Deutsch und Englisch vor (Regel 15, SRT-Regel 6).

Aussehen/Name:
- [ ] „Aussehen/Name" zeigt für das Pferd der Nahansicht Name, Fellfarbe und Kopfabzeichen mit
  denselben Möglichkeiten wie bisher „Mein Pferd"; das Pferd bleibt dabei in seiner Box zu sehen
  (Regel 1).
- [ ] Jede Änderung ist sofort am Pferd in der Box sichtbar, sofort gespeichert und gilt nur für
  dieses Pferd (Regeln 1, 32).
- [ ] Für den Namen gelten die bisherigen Regeln: 1 bis 16 Zeichen, Leerzeichen am Anfang und Ende
  werden entfernt; eine leere oder zu lange Eingabe wird nicht übernommen, der letzte gültige Name
  bleibt (SRT-Regel 43).
- [ ] Die Wahl-Buttons für Fellfarbe und Kopfabzeichen sind mindestens 44 × 44 Pixel groß
  (Regel 36).
- [ ] Bei kleinen Fenstern, bis hinunter zu 568 × 320 Pixeln im Querformat, scrollt in
  „Aussehen/Name" nur die Liste der Wahl-Buttons. „Zurück", das Namensfeld und das ganze Pferd
  bleiben dabei sichtbar, und jeder Wahl-Button ist durch Scrollen der Liste erreichbar (Regel 36).

Rückwege:
- [ ] „Zurück" führt aus jeder Auswahl und aus „Aussehen/Name" in die Nahansicht, aus der Nahansicht
  in die Gasse vor dieser Box und aus der Gasse ins Hauptmenü (Regel 7).
- [ ] Am PC wirkt Esc in Gasse, Nahansicht, offener Auswahl und „Aussehen/Name" wie „Zurück", auch
  wenn das Namensfeld gerade den Fokus hat (Regel 7).
- [ ] Solange das Namensfeld den Fokus hat, wechseln die Pfeiltasten kein Pferd, und Enter öffnet
  nichts im Stall (Regeln 4, 6).
- [ ] „Zurück" sieht aus wie im übrigen Spiel: hell mit Rahmen und beschriftet (Regel 7,
  SRT-Regel 57).

Größen und Farben:
- [ ] Die sieben Buttons der Nahansicht sind mindestens 64 × 64 Pixel groß und haben sichtbaren
  Abstand zueinander; „Reiten" ist der größte. „Zurück" und die Pfeil-Buttons sind mindestens
  44 × 44 Pixel groß (Regel 36).
- [ ] Passen die sieben Buttons nicht in eine Leiste, stehen sie in zwei Reihen bzw. Spalten
  (Regel 36).
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat ist in Gasse, Nahansicht und offener Auswahl
  kein Button verdeckt, abgeschnitten oder nur durch Scrollen erreichbar (Regel 36).
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat verdecken in der Nahansicht weder Buttons noch
  Name oder Bedürfnis-Symbole eine Körperstelle aus Regel 19, das Maul, die Tränke oder den Boden
  der Box. Das gilt mit und ohne offene Auswahl und für Pferd und Pony, geprüft mit dem echten
  Layout und der Kamera aus STA-013 (Regel 36).
- [ ] Der Rahmen einer offenen Auswahl hat bei 568 × 320 Pixeln Platz für sechs Buttons von
  mindestens 64 × 64 Pixeln und „Zurück", ohne dass die beiden Kriterien davor verletzt werden
  (Regel 36).
- [ ] „Reiten" ist grün (Button für das Weitermachen), kein Button des Stalls ist rot, und die
  Schrift auf allen Buttons hat einen Kontrast von mindestens 4,5 : 1. Jeder Button ist an Symbol
  und Beschriftung erkennbar, nicht nur an der Farbe (SRT-Regel 57).
- [ ] Alle Buttons, das Antippen der Boxen und das Streicheln sind mit der Maus allein und mit dem
  Finger allein bedienbar; die Tasten (Pfeiltasten, Enter, Esc) kommen am PC nur dazu (Abschnitt
  „Plattform-Ausprägungen", Regeln 4, 7).

Klang:
- [ ] In Gasse, Nahansicht, offener Auswahl und „Aussehen/Name" läuft keine Musik; stattdessen ist
  die leise Stall-Atmosphäre zu hören (Regel 35).
- [ ] Die Stall-Atmosphäre folgt Lautstärke und Stummschaltung der Effekte; der Musik-Regler ändert
  sie nicht (Regel 35).
- [ ] Zurück im Hauptmenü läuft wieder die Menü-Melodie, und die Stall-Atmosphäre ist aus (Regel 35,
  SRT-Regel 51).

Leistung und Reitplatz:
- [ ] Der Stall erscheint auf der beim Reiten erreichten bzw. eingestellten Grafikstufe (Regel 9).
- [ ] Im Stall misst die Automatik nicht und stuft nicht um: Die Grafikstufe ist beim Verlassen des
  Stalls dieselbe wie beim Öffnen, egal wie lange das Kind dort war und wie hoch die Bildrate war
  (Regel 9).
- [ ] Ist die Bildraten-Anzeige eingeschaltet, zeigt sie Bildrate und Grafikstufe auch im Stall und
  verdeckt dabei keinen Button (Regel 9, SRT-Regel 4).
- [ ] Nach dem Verlassen des Stalls zeigen das Hauptmenü und das Reiten (Parcours und freier Modus)
  wieder den Reitplatz, vollständig und wie vor dem Stallbesuch. Der Stall oder ein halb aufgebauter
  Reitplatz ist dort nie zu sehen (Regel 9).
- [ ] Stall und Reitplatz sind nie zugleich geladen: Im Stall liegt nichts vom Reitplatz im
  Grafikspeicher, nach dem Verlassen nichts vom Stall, auch nach mehreren Wechseln hin und her
  (Regel 9).

Absturzschutz:
- [ ] Geht im Stall die 3D-Darstellung verloren, erscheint über dem Stall eine Hinweis-Ebene mit
  einem Hinweis. Kommt die Darstellung nicht rechtzeitig zurück, zeigt sie „Bitte lade die Seite
  neu" mit einem Button, der die Seite neu lädt, wie im Pausemenü beim Reiten (Regel 10).
- [ ] Geht die 3D-Darstellung verloren, während der Stall geladen wird, erscheint dieselbe
  Hinweis-Ebene statt des Lade-Schleiers. Kommt die Darstellung zurück, öffnet sich der Stall wie
  sonst (Regel 10).
- [ ] Schlägt der Aufbau des Stalls fehl oder kommt die Darstellung beim Laden nicht zurück, zeigt
  die Hinweis-Ebene „Bitte lade die Seite neu" mit Button. Das Kind bleibt nie hinter dem
  Lade-Schleier hängen (Regel 10).
- [ ] Nach der Wiederherstellung verschwindet die Hinweis-Ebene, und der Stall ist im selben Zustand
  weiter bedienbar: dieselbe Ansicht, dieselbe Box, dieselbe offene Auswahl (Regel 10).
- [ ] Die Folgen für die Grafikstufe sind dieselben wie beim Reiten: Bei „Automatisch" gilt danach
  „Niedrig" (gespeichert). Ein Verlust im Hintergrund oder kurz nach der Rückkehr zählt nicht
  (Regel 10, SRT-Regel 4).
- [ ] Bei manuell gewählter Stufe über „Niedrig" zeigt die Hinweis-Ebene zusätzlich den Hinweis, die
  Grafik niedriger zu stellen; die Stufe bleibt, wie sie ist (Regel 10, SRT-Regel 4).
- [ ] Der Absturzschutz gilt im Stall wie beim Reiten: Wird das Spiel bei offenem Stall unerwartet
  beendet, zählt das beim nächsten Start wie ein Verlust der 3D-Darstellung; normales Schließen und
  ein Ende im Hintergrund zählen nicht (Regel 10, SRT-Regel 4).

Prüfzugang für den Einzugs-Schritt:
- [ ] Mit eingeschalteten Testhaken lässt sich der Stall mit vorgegebenen anstehenden Einzügen
  öffnen. Der Einzugs-Schritt wird dann ohne Animation sofort abgeschlossen: Das Pferd steht mit den
  Vorgaben seiner Box in seiner Box, ist gespeichert, und „Aussehen/Name" für dieses Pferd erscheint
  (Regel 26).

Sprache und Grenzfälle:
- [ ] Alle Texte des Stalls gibt es auf Deutsch und Englisch; sie erscheinen in der eingestellten
  Sprache. Ein Pferd ohne eigenen Namen zeigt den Vorgabe-Namen der eingestellten Sprache
  (SRT-Regeln 6, 43).
- [ ] Kann das Gerät oder der Browser kein 3D darstellen, erscheint wie bisher beim App-Start der
  Hinweis statt der ganzen App; der Stall ist dann nicht erreichbar (Grenzfall „Kein 3D möglich",
  SRT-Regel 7).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 1, 4, 5, 6, 7, 8, 9, 10, 15, 20, 23, 26, 30, 32,
  35, 36; Abschnitte „Grenzfälle", „Plattform-Ausprägungen", „Auswirkungen auf den
  Springreiten-Trainer"
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Leitideen", „Anwendungs-Dienste" (Stall-Dienst, Navigation), „3D" (Engine:
  Szenen-Slots; Stall-Szene: Schnittansicht), „Oberfläche", „Klang", „i18n", „Tests",
  „Umsetzungswellen und Datei-Ownership"
- Springreiten-Trainer-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Nicht-Ziel „weitere Spielbereiche", Regeln 4, 43, 51, 53, 54 (werden angepasst), Regeln 6, 7, 57
  (gelten weiter)
- Vorgänger: STA-003 (Navigation), STA-004 (Szenen-Wechsel), STA-006 (Klang), STA-007 (Spielstand),
  STA-013 (Stall-Pferde, Kamera, Abläufe), STA-014 (Zeigen und Wischen)
- Verwandt: [SRT-005](../../springreiten-trainer/tasks/SRT-005-web-pferd-auszeichnungen.md)
  („Mein Pferd"), [SRT-010](../../springreiten-trainer/tasks/SRT-010-web-button-farben.md)
  (Button-Farben), [SRT-013](../../springreiten-trainer/tasks/SRT-013-web-mittel-absturz.md)
  (Absturz-Erkennung)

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

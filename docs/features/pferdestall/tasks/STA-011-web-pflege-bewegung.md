---
id: STA-011
title: Pflege-Bewegung – Fressen, Trinken, Hufe geben, Reaktionen
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-005]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Pferde im Stall stehen nicht starr: Sie
drehen den Kopf, spielen mit den Ohren und fressen am Heu (Regel 9). Sie zeigen Hunger und Durst mit
dem Kopf (Regel 15), kauen sichtbar (Regel 18), reagieren auf Streicheln (Regel 20) und zeigen, dass
sie zufrieden oder satt sind (Regeln 16, 17).

Welle 2 laut Architektur (PR „Grundlagen"). Für das Kind unsichtbar: Die Bewegungen sind erst im
Stall zu sehen (STA-016) und werden erst mit STA-018 bis STA-020 durch Pflege ausgelöst.

Gleiche Welle, parallel: STA-009 (Pony-Körperbau) und STA-012 (Stall-Szene mit Krippe und Tränke).
Krippe und Tränke stehen laut Architektur an den beiden Seitenwänden der Box, das Pferd steht mit
dem Kopf zur Krippe. Die Akzeptanzkriterien zum Pony und zum Erreichen von Krippe und Tränke werden
mit STA-009 und STA-012 nachgewiesen (gemeinsamer PR).

Ist:
- Das Pferd kennt die Bewegungen des Reitens und kleine Lebenszeichen: Blinzeln, Atmen, Nachschwingen
  von Mähne und Schweif, im Stand gelegentlich Kopfschütteln oder Hufscharren
  (`src/adapters/view3d/horse/life.js`).
- Nur die grasenden Pferde der Koppel senken den Kopf zum Fressen
  (`src/adapters/view3d/horse/grazing.js`); diese Bewegung ist fest an die Koppel gebunden.
- STA-005 hat am Pferd die Haken für Pflege-Haltung und Reaktionen angelegt. Sie sind noch leer.

Soll:

| Bewegung | Anlass (Auslöser kommt mit späteren Tickets) | Zu sehen |
| --- | --- | --- |
| Stehen im Stall | Pferd ist voll dargestellt | dreht ab und zu den Kopf, spielt mit den Ohren |
| Heu fressen | kein Hunger offen | Maul am Heu in der Krippe, kaut |
| Kopf zur Krippe | Hunger offen | Kopf zur Krippe gedreht, frisst nicht |
| Kopf zur Tränke | Durst offen | Kopf zur Tränke gedreht |
| Kauen | Pferd bekommt Futter | Unterkiefer kaut |
| Trinken | Tränke wird aufgefüllt | Maul an der Tränke, trinkt |
| Huf geben | Hufkratzer an einem Huf | hebt diesen Huf und hält ihn |
| Reaktion auf Streicheln | Streicheln | Ohren entspannt, Schnauben, stupst mit der Nase |
| zufrieden | letztes offenes Bedürfnis erfüllt | Ohren entspannt, Schnauben, Wiehern |
| satt | Futter ohne Hunger oder Extras-Grenze erreicht | freundliche Bewegung, frisst nicht |

## Ziel
Ein Pferd im Stall wirkt lebendig und antwortet erkennbar auf jede Pflege: Es frisst, trinkt, gibt
den Huf und zeigt mit Kopf und Ohren, was es möchte und dass es sich wohlfühlt.

## Scope
- In:
  - Regel 9 (Teil): stehen, Kopf drehen, Ohren spielen, am Heu fressen (Fressen nur ohne offenen
    Hunger).
  - Regel 15 (Teil): Das Pferd dreht den Kopf zum Futter bzw. zur Tränke; die Darstellung ist
    neutral-freundlich.
  - Regel 16 (Teil): freundliche Reaktion ohne offenes Bedürfnis (zeigt, dass es satt ist).
  - Regel 17 (Teil): Ohren entspannt, Schnauben und Wiehern als Bewegung.
  - Regel 18 (Teil): Das Pferd kaut sichtbar; Trinken an der Tränke.
  - Regel 19 (Teil): Das Pferd hebt den Huf, der ausgekratzt wird.
  - Regel 20 (Teil): Reaktion auf Streicheln (Schnauben, Ohren entspannt, stupst mit der Nase).
  - Regel 26 (Teil): Für die Freude beim Einzug stehen die Reaktions-Bewegungen bereit; es entsteht
    dafür keine eigene Bewegung.
  - Module laut Architektur (Abschnitt „Pferd (`view3d/horse/`)"):
    - `src/adapters/view3d/horse/care-motion.js` (rein): Haltung von Kopf, Hals, Ohren, Kiefer und
      Bein als Funktion der Zeit; Zeit und Zufall werden hereingereicht.
    - Füllt die Haken `setCare({ head, eating, hoof })` und `emote(kind)` aus STA-005. Kopf-Ziele:
      Krippe, Tränke, Kamera, keins. Reaktionen: `content`, `snort`, `nudge`, `whinny`, `full`,
      `chew`, `drink`.
  - Alle Bewegungen sind geschmeidig nach SRT-Regel 24.
- Out:
  - Welche Pflege-Aktion welche Bewegung auslöst: Zuordnung Reaktion zu Bewegung in STA-016,
    Füttern und Tränken in STA-018, Putzen in STA-019, Box und Nach dem Ritt in STA-020, Einzug in
    STA-022.
  - Welche Pferde sich je Grafikstufe bewegen und welches Kopf-Ziel ein Pferd aus seinen offenen
    Bedürfnissen bekommt: STA-013.
  - Klang zu Kauen, Schnauben, Wiehern und Wasser (Regel 34): STA-006; ausgelöst in STA-018 bis
    STA-020.
  - Glänzendes Fell, Schmutz, Schweiß, Decke, Sattel (Regeln 15, 17, 22, 28): STA-010.
  - Gehen im Schritt bei Trockenführen, Abspritzen und Einzug: STA-013.
  - Lage von Krippe und Tränke in der Box: STA-012. Heu-Menge und Wasserstand: STA-018.
  - Pony-Körperbau: STA-009. Treffer an angehobenen Hufen: STA-014.
  - Texte und Symbole zu den Reaktionen: STA-016, STA-018 bis STA-020.

## Design (SSoT)
Kein UI. Es ändert sich nur die Bewegung des Pferdes im Stall; Referenz sind die Tabelle im Kontext
und kurze Bildfolgen je Bewegung für die Sicht-Prüfung, die dem PR beiliegen.

## Akzeptanzkriterien
### Stehen im Stall
- [ ] Ein voll dargestelltes Pferd im Stall steht nicht starr: Es dreht von Zeit zu Zeit den Kopf
  und spielt mit den Ohren (Regel 9).
- [ ] Ist bei einem Pferd kein Hunger offen, frisst es von Zeit zu Zeit am Heu: Es senkt das Maul
  zur Krippe und kaut. Ist Hunger offen, frisst es nicht am Heu (Regel 9).
- [ ] Stehen mehrere voll dargestellte Pferde nebeneinander (Grafikstufe „Hoch"), bewegt sich jedes
  für sich und nicht im Gleichtakt mit den anderen (Regel 9).
- [ ] Blinzeln, Atmen und das Nachschwingen von Mähne und Schweif laufen im Stall weiter wie beim
  Reitpferd (SRT-Regel 3).

### Hunger und Durst zeigen
- [ ] Zeigt ein Pferd Hunger, dreht es den Kopf zur Krippe. Zeigt es Durst, dreht es den Kopf zur
  Tränke (Regel 15).
- [ ] Zeigt ein Pferd weder Hunger noch Durst, hält es den Kopf nicht zu Krippe oder Tränke
  gewandt; es bewegt sich wie beim Stehen im Stall (Regel 15).
- [ ] Die Haltung beim Zeigen wirkt aufmerksam und freundlich: Der Kopf hängt nicht, die Ohren sind
  nicht angelegt. Das Pferd wirkt nicht traurig, vorwurfsvoll oder drängend (Regel 15).
- [ ] Der Kopf kann sich der Krippe, der Tränke oder dem Kind zuwenden und wieder geradeaus schauen.
  Jeder Wechsel zwischen diesen Zielen ist ein ruhiger Schwenk ohne Sprung (Regeln 15, 20,
  SRT-Regel 24).

### Fressen und Trinken
- [ ] Bekommt das Pferd Futter, kaut es sichtbar: Der Unterkiefer bewegt sich mehrmals (Regel 18).
- [ ] Beim Trinken senkt das Pferd das Maul zur Tränke und trinkt erkennbar (Regel 18).
- [ ] Das Maul erreicht das Heu in der Krippe und das Wasser in der Tränke, bei Pferd und Pony. Kopf
  und Hals durchdringen dabei weder Krippe und Tränke noch Wände, Brust oder Vorderbeine
  (Regeln 9, 12, 18).

### Huf geben
- [ ] Wird ein Huf ausgekratzt, hebt das Pferd genau diesen Huf an und hält ihn, solange dort
  gekratzt wird. Danach setzt es ihn ruhig wieder ab (Regel 19).
- [ ] Das gilt für jeden der vier Hufe einzeln. Es ist nie mehr als ein Huf zugleich angehoben
  (Regel 19).
- [ ] Solange ein Huf angehoben ist, stehen die anderen drei Hufe fest am Boden und rutschen nicht.
  Das Pferd bleibt an seinem Platz (Regel 19, SRT-Regel 24).

### Reaktionen
- [ ] Es gibt sieben Reaktions-Bewegungen, die sich im Bild voneinander unterscheiden lassen:
  zufrieden, Schnauben, Stupsen mit der Nase, Wiehern, satt, Kauen, Trinken (Regeln 16, 17, 18, 20).
- [ ] Beim Streicheln reagiert das Pferd erkennbar: Die Ohren gehen in eine entspannte Stellung, es
  schnaubt (sichtbar an Nüstern und Kopf) und stupst mit der Nase (Regel 20).
- [ ] Die zufriedene Reaktion nach dem letzten erfüllten Bedürfnis ist erkennbar: Ohren entspannt,
  Schnauben und Wiehern als Bewegung von Kopf und Maul (Regel 17).
- [ ] „Satt" ist eine eigene freundliche Bewegung: Das Pferd nimmt das Futter nicht und kaut nicht
  (Regeln 16, 18).
- [ ] Jede Reaktion wirkt freundlich: keine angelegten Ohren, kein Drohen, kein hängender Kopf
  (Regeln 15, 16).
- [ ] Jede Reaktion ist kurz und endet von selbst. Danach steht das Pferd wieder wie vor der
  Reaktion (Regeln 17, 20, 21).
- [ ] Für die Freude beim Einzug eines neuen Pferdes lässt sich eine dieser Reaktionen direkt nach
  dem Ankommen in der Box zeigen (Regel 26).

### Geschmeidig
- [ ] Jede Pflege-Bewegung beginnt aus dem ruhigen Stehen und endet darin, ohne Sprung oder Ruck an
  Kopf, Hals, Ohren, Beinen und Körper (SRT-Regel 24).
- [ ] Löst eine Bewegung eine andere ab (zum Beispiel Streicheln während des Kauens oder Huf geben,
  während das Pferd zur Krippe schaut), geht sie ohne Sprung in die neue über (SRT-Regel 24).
- [ ] Bei allen Pflege-Bewegungen außer dem Huf-Geben bleiben alle vier Hufe am Boden stehen und
  rutschen nicht (SRT-Regel 24).
- [ ] Jede Pflege-Bewegung lässt sich jederzeit beenden. Das Pferd kehrt dann ohne Sprung ins ruhige
  Stehen zurück, sodass auch der Wechsel in die ruhige, vereinfachte Darstellung keinen Sprung zeigt
  (Regel 9, SRT-Regel 24).
- [ ] Alle Pflege-Bewegungen sehen bei Pferd und Pony stimmig aus: Kein Körperteil durchdringt ein
  anderes, und kein Gelenk knickt unnatürlich ab (Regel 12, SRT-Regel 24).

### Grenzen
- [ ] Ein ruhig und vereinfacht dargestelltes Pferd führt keine Pflege-Bewegung aus und dreht den
  Kopf nicht zu Krippe oder Tränke. Es kostet weiter keinen Rechenaufwand je Bild (Regeln 9, 15).
- [ ] Das Reitpferd bewegt sich auf dem Reitplatz wie vor diesem Ticket. Dort gibt es keine
  Pflege-Bewegungen (Regel 15, SRT-Regel 24).
- [ ] Die grasenden Pferde der Koppel bewegen sich wie vor diesem Ticket (SRT-Regel 3).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 9, 15, 16, 17, 18, 19, 20 (dazu 12, 21, 26)
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regeln 3, 24
  (bleiben unverändert; Bezug der Akzeptanzkriterien)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Pferd (`view3d/horse/`)", „Stall-Szene (`view3d/stable/`)" (Layout mit Krippe und
  Tränke, Schnittstelle des Stall-Pferds, Tabelle „Darstellungs-Stufen"), „Fachlogik
  (domain/stable)" (Tabelle „Reaktionen"), „Oberfläche" (Zuordnung Reaktion zu Bewegung),
  „Umsetzungswellen und Datei-Ownership"
- Vorgänger: STA-005 (Pferde-Darstellung mit Haken)
- Gleiche Welle, parallel: STA-009, STA-010, STA-012, STA-013
- Nachfolger: STA-018, STA-019, STA-020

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

---
id: STA-009
title: Pony – kleiner Körperbau mit Pony-Merkmalen
status: in-review
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-001, STA-005, SRT-016, SRT-017]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Jedes Pferd hat die Größe Pferd oder Pony
(Regel 11), und drei der sieben neuen Pferde ziehen als Pony ein (Regel 27). Ein Pony ist kein
verkleinertes Pferd, es hat einen eigenen Körperbau (Regel 12). Es reitet und springt wie ein Pferd
(Regel 13).

Welle 2 laut Architektur (PR „Grundlagen"), erstes Glied der Kette STA-009 → STA-010 → STA-011 an
der Pferde-Darstellung. Für das Kind unsichtbar: Ein Pony ist erst im Stall zu sehen (STA-016 und
folgende; Größe wählen mit STA-017). Auf dem Reitplatz stellt es STA-015 dar; das Kind sieht es
dort erst mit STA-017 und STA-021. Bis dahin zeigen Reitplatz, Koppel und „Mein Pferd" weiter nur
die Größe Pferd.

Vorgänger: STA-001 (Werte der Größen), STA-005 (Pferde-Darstellung mit geteilter Geometrie),
SRT-016 (sichtbare Berührung beim Abwurf) und SRT-017 (Pferde-Anatomie, Körpermaße). Alle vier sind
zu Beginn dieses Tickets auf dem Basis-Branch.

Vergleichsbasis: „Vor diesem Ticket" meint den Stand zu Beginn dieses Tickets, mit SRT-016,
SRT-017 und STA-005.

Ist:
- Es gibt genau einen Körperbau: das Reitpferd mit etwa 1,65 m Widerristhöhe. Ruhepose, Form,
  Reichweite der Beine, Schrittmaß, Sattellage und Sitz des Reiters sind feste Werte für diese eine
  Größe (`src/adapters/view3d/horse/anatomy.js` und die Module, die daraus lesen).
- Auch der Sprung ist für diese eine Größe gebaut: Die Beinhaltung über dem Hindernis und die
  Haltung, mit der das Pferd bei einem Abwurf die Stange streift (SRT-016), sind feste Werte für
  das Pferd.
- STA-005 kennt die Angabe der Größe an der Pferde-Darstellung, lässt aber nur die Größe Pferd zu.
  Die geteilte Geometrie hat die Größe schon im Schlüssel. Die Kennzahlen der Pferde-Darstellung
  (Dreiecke je Detailstufe) gibt es nur für die Größe Pferd.
- STA-001 hat die Werte Pferd und Pony festgelegt und für das Pony vorläufige Abstände hinterlegt
  (Werte des Pferdes mal 1,40 : 1,65, dem Verhältnis der Widerristhöhen).

Soll:

| Merkmal | Pferd (bleibt) | Pony (neu) |
| --- | --- | --- |
| Widerristhöhe | etwa 1,65 m | etwa 1,40 m |
| Brusttiefe am Widerrist / Widerristhöhe | etwa 0,45 | 0,50 bis 0,55 (im Verhältnis kürzere Beine) |
| Körperlänge / Widerristhöhe | 1,0 bis 1,05 (SRT-Regel 24) | 1,0 bis 1,1 |
| Rumpf | wie bisher | kräftiger |
| Mähne und Schweif | wie bisher | Mähne dichter und länger, Schweif länger (im Verhältnis zur Widerristhöhe) |
| Kruppenhöhe, Hinterhand, Sitzbeinhöcker, Lot, Beckenbewegung | SRT-Regel 24 | SRT-Regel 24, unverändert |
| Sattel | wie bisher | passt zur Größe |
| Reiter | wie bisher | gleich groß, sitzt tiefer |
| Sprung | sauber über die Stange; beim Abwurf sichtbare Berührung (SRT-Regel 23) | genauso, mit der Beinhaltung des Ponys |

Sprung: Flughöhen und Abwurf-Risiko kommen aus der Reit-Simulation und sind für beide Größen gleich
(Regel 13). Dieses Ticket liefert die Sprung-Bewegung des Ponys selbst: die Beinhaltung über dem
Hindernis beim sauberen Sprung und die sichtbare Berührung der Stange beim Abwurf. Geprüft wird
hier an der Pferde-Darstellung mit denselben Sprung-Vorgaben wie beim Pferd. Auf dem Reitplatz ist
das Pony erst mit STA-015 zu sehen; STA-015 prüft den Sprung dort nur noch im Ritt.

Fällt die Prüfung im Ritt in STA-015 durch, gibt es zwei mögliche Ursachen. Liegt sie in den
Längen-Werten je Größe, korrigiert STA-015 diese Werte. Liegt sie in der Sprung-Bewegung oder im
Körperbau, behebt STA-015 sie nur in den Modulen dieses Tickets (Größenprofil, Posen, Bewegung),
nie in `src/adapters/view3d/horse/index.js`: Diese Datei gehört bis STA-011 der Pferde-Kette.
Braucht die Korrektur diese Datei, folgt sie nach STA-011. Die Akzeptanzkriterien dieses Tickets
gelten nach jeder Korrektur weiter.

SRT-Konzept: Parallele Tickets ändern nie dieselbe Regel. Regel 24 ändert zuerst dieses Ticket
(Körperbau des Ponys), danach STA-015 (Stopp an der Umzäunung).

## Ziel
Ein Pony sieht aus wie ein echtes Pony und nicht wie ein verkleinertes Pferd. Es bewegt sich in
allen Gangarten und im Sprung so geschmeidig wie das Pferd, und der Reiter sitzt passend darauf.

## Scope
- In:
  - Regel 12 (Teil): Körperbau des Ponys (Widerristhöhe, Brusttiefe, Körperlänge, kräftigerer
    Rumpf, Mähne, Schweif). Die Körperbau-Regeln aus SRT-Regel 24 gelten für das Pony unverändert.
    Der Sattel passt zur Größe. Der Reiter bleibt gleich groß und sitzt tiefer.
  - Regel 11 (Teil): Die Größe eines Pferdes lässt sich an seiner Darstellung umstellen. Das ist
    die Grundlage für die Wahl der Größe in STA-017.
  - Regel 13 (Teil) und SRT-Regel 23: Das Pony springt wie das Pferd. Bei einem sauberen Sprung
    geht es sichtbar über die Stange, bei einem Abwurf berührt es die Stange sichtbar. Die
    Sprung-Bewegung liest ihre Maße dafür aus dem Größenprofil (Grundlage: die Streif-Bewegung aus
    SRT-016).
  - Module laut Architektur (Abschnitt „Pferd (`view3d/horse/`)"):
    - `src/adapters/view3d/horse/profile.js`: Größenprofil mit Ruhepose und Geometrie-Tabellen je
      Größe. Die Größe ist ein Profil an der Quelle und keine Skalierung des fertigen Pferdes
      (Abschnitt „Entscheidungen").
    - Ruhepose, Form, Bein-IK und Schrittmaß lesen ihre Maße aus dem Profil statt aus festen
      Werten.
    - Sprung-Posen (`src/adapters/view3d/horse/poses.js`, `motion.js`): Beinhaltung über dem
      Hindernis und Streif-Haltung beim Abwurf je Profil.
    - `createHorse({ size })` und `setAppearance({ size })` mit den Größen `horse` und `pony`; ein
      Wechsel der Größe tauscht die Geometrie zwischen zwei Bildern.
    - Geteilte Geometrie (`geometry-cache.js` aus STA-005) auch für die Größe `pony`: eigener
      Geometrie-Satz je Größe und Detailstufe, voll dargestellt und ruhig.
    - Mähne und Schweif des Ponys; Sattel, Zaum, Zügel, Bandagen und Sitz des Reiters je Profil.
    - Maße beider Profile über `anatomy-metrics.js` aus SRT-017.
    - Durchgängigkeits-Prüfungen der Bewegung (`continuity.test.js`) für beide Profile.
  - Datei-Ownership laut Architektur: `src/adapters/view3d/horse/index.js` hat zu jeder Zeit genau
    einen Besitzer (Kette STA-009 → STA-010 → STA-011, nach STA-005). Dieses Ticket ist das erste
    Glied: Es schaltet dort nur die Größe `pony` frei. Die Haken für Pflege-Optik (`setLook`,
    `setBlanket`, `setTack`) und Pflege-Bewegung (`setCare`, `emote`) bleiben ohne Wirkung;
    `emote` liefert weiter die Dauer 0 aus STA-005.
  - Korrekturen nach diesem Ticket (Architektur, „Umsetzungswellen und Datei-Ownership"): STA-010
    und STA-011 füllen je ihr eigenes Modul. Fällt die Prüfung im Ritt in STA-015 wegen des
    Körperbaus oder der Sprung-Bewegung des Ponys durch, behebt STA-015 das nur in den Modulen
    dieses Tickets (`profile.js`, Posen, Bewegung), nie in `horse/index.js`. Braucht die Korrektur
    `horse/index.js`, folgt sie nach STA-011.
  - Die Kennzahlen der Pferde-Darstellung aus STA-005 (Dreiecke je Detailstufe, voll dargestellt
    und ruhig; geteilte Geometrie je Größe und Detailstufe) sind auch für die Größe Pony abrufbar.
    STA-013 zählt damit die echten Pferde und Ponys im Stall.
  - Render-Vergleich Pferd neben Pony für die Sicht-Prüfung, dazu Bildfolgen des Sprungs (sauber
    und mit Abwurf) für beide Größen.
  - Das Maß der sichtbaren Länge im Stand (vorderster bis hinterster Punkt des Körpers) für beide
    Profile, abrufbar über `anatomy-metrics.js`, auch getrennt nach vorn und nach hinten vom
    Bezugspunkt der Reit-Simulation aus. An diesem Maß prüft STA-015 die vorläufigen Abstände aus
    STA-001.
  - Tests: Unit-Tests für die Maße beider Profile, die Sprung-Haltung (sauber und mit Abwurf), die
    Durchgängigkeit der Bewegung und die Kennzahlen. Eine eigene Smoke-Datei braucht dieses Ticket
    nicht: Im Browser ist nichts Neues erreichbar. Die bestehenden Smoke-Tests bleiben unverändert
    und grün (`tests/smoke/ride.spec.js` und `tests/smoke/profile.spec.js` ändert in Welle 2 nur
    STA-007).
  - SRT-Konzept anpassen: Regel 24 (Körperbau des Ponys nach Regel 12 des Stall-Konzepts). Dieses
    Ticket ändert in der Regel nur die Sätze zum Körperbau und lässt die übrigen Sätze stehen.
    Regel 24 ist auf zwei Tickets verteilt, die nacheinander laufen: erst dieses Ticket, danach
    STA-015. STA-015 übernimmt die Fassung aus diesem Ticket und ergänzt nur die Sätze zum Stopp an
    der Umzäunung. Parallele Tickets ändern nie dieselbe Regel des SRT-Konzepts (Architektur,
    „Umsetzungswellen und Datei-Ownership").
- Out:
  - Abstände am Zaun und beim Rückwärtsrichten, Kamera und Reiter-Sicht beim Reiten, Pony auf dem
    Reitplatz (Regeln 12, 13, 30): STA-015. STA-015 prüft dort den Sprung des Ponys nur im Ritt
    (sauber und mit Abwurf, Stange fällt im Moment der Berührung); die Sprung-Bewegung und die
    sichtbare Berührung selbst liefert dieses Ticket.
  - Vorläufige Pony-Abstände als Werte (Regel 12): STA-001. An der sichtbaren Länge aus diesem
    Ticket prüfen, endgültig festlegen und bei Bedarf korrigieren: STA-015.
  - Flughöhen und Abwurf-Risiko (Regel 13, SRT-Regel 18): Reit-Simulation, für beide Größen gleich
    und hier unverändert. Wann die Stange fällt, bestimmt weiter die Simulation; mit den
    längenabhängigen Werten des Ponys prüft das STA-015 im Ritt.
  - Größe wählen in „Aussehen/Name" (Regel 11): STA-017.
  - Größe im Spielstand (Regel 32): STA-007. Vorgaben neuer Pferde (Regel 27): STA-001.
  - Schmutz, Decke, Sattel-Animation, Aalstrich des Falben am Pony: STA-010.
  - Fressen, Trinken, Huf geben, Reaktionen des Ponys: STA-011.
  - Pony in der Box, Kamera der Nahansicht je Größe: STA-013. Treffer am Pony: STA-014.
  - Platz des Ponys in der Box (Brust im selben Abstand zur Kopfwand wie beim Pferd) und die
    rechnerische Prüfung, dass es Krippe und Tränke erreicht und nicht verdeckt: STA-012. STA-012
    läuft parallel und rechnet das Pony deshalb als Pferd im Maßstab 1,40 : 1,65. Den Nachweis mit
    dem Pony aus diesem Ticket führen nacheinander STA-011 (Maul erreicht Krippe und Tränke) und
    danach STA-013 (Pony verdeckt sie nicht); sie passen bei Bedarf die Werte im Layout an, nie
    beide zur selben Zeit.
  - Geteilte Geometrie und ruhige Stufe als Mechanik: STA-005. Nachweis der Obergrenzen des Stalls
    mit echten Pferden und Ponys: STA-013.

## Design (SSoT)
Kein UI. Referenz für den Körperbau sind die Tabelle im Kontext und der Render-Vergleich von Pferd
und Pony (Seite, hinten, schräg hinten, Draufsicht, mit 10-cm-Raster), der dem PR beiliegt, dazu je
eine Bildfolge des Sprungs (sauber und mit Abwurf) für beide Größen.

## Akzeptanzkriterien
### Maße des Ponys
- [x] Die Widerristhöhe des Ponys beträgt etwa 1,40 m (gemessen zwischen 1,38 m und 1,42 m). Das
  Pony ist damit sichtbar kleiner als das Pferd mit etwa 1,65 m (Regel 12).
  (Nachweis: `pony-anatomy.test.js` „withers are 1.38-1.42 m high“ und „withers 1.38-1.42 m: highest
  trunk vertex above the withers“ je Detailstufe; voller Gate-Lauf grün)
- [x] Die Brusttiefe am Widerrist beträgt beim Pony 0,50 bis 0,55 × Widerristhöhe. Die Beine sind
  damit im Verhältnis kürzer als beim Pferd, bei dem es etwa 0,45 sind (Regel 12).
  (Nachweis: `pony-anatomy.test.js` „the chest is 0.50-0.55 × withers deep“, Tabelle und Mesh je
  Detailstufe)
- [x] Die Körperlänge des Ponys (Buggelenk bis Sitzbeinhöcker) liegt zwischen 1,0 und
  1,1 × Widerristhöhe (Regel 12).
  (Nachweis: `pony-anatomy.test.js` „the body is 1.0-1.1 × withers long“ und „from point of shoulder
  to point of buttock“ je Detailstufe)
- [x] Der Rumpf des Ponys ist kräftiger als der des Pferdes: Seine größte Breite ist im Verhältnis
  zur Widerristhöhe größer als beim Pferd (Regel 12).
  (Nachweis: `pony-anatomy.test.js` „the trunk is sturdier: barrel width / withers is more than 0.02
  above the horse“ je Detailstufe)
- [x] Die Mähne des Ponys ist sichtbar dichter als die des Pferdes. Mähne und Schweif sind im
  Verhältnis zur Widerristhöhe länger als beim Pferd (Regel 12).
  (Nachweis: `pony-anatomy.test.js` „the mane is thicker, falls further and the tail is longer (×
  withers)“ je Detailstufe; `profile.test.js` „the pony hair is thicker…“)
- [x] Im Stand ist das Pony vom vordersten bis zum hintersten Punkt des Körpers kürzer als das
  Pferd (Regel 12).
  (Nachweis: `pony-anatomy.test.js` „standing length (A6, A7)“ – „is shorter for the pony“)
- [x] Die sichtbare Länge im Stand (vorderster bis hinterster Punkt des Körpers) lässt sich für
  Pferd und Pony als Maß abrufen, so wie die übrigen Körpermaße. Beide Werte sind im PR genannt
  (Regel 12).
  (Nachweis: `anatomy-metrics.js` `standingLength(size)` → `{ total, front, rear, rearTail }`,
  `pony-anatomy.test.js` „standing length (A6, A7)“; gemessen am Stand dieses Tickets: Pferd total
  2,638 m (vorn 1,110 / hinten 1,528, mit Schweif 1,881), Pony total 2,272 m (vorn 0,943 / hinten
  1,329, mit Schweif 1,672); die Werte gehören zusätzlich in die PR-Beschreibung)

### Körperbau-Regeln des Pferdes gelten weiter
- [x] Die Kruppe des Ponys ist etwa so hoch wie sein Widerrist (Abweichung höchstens 2 cm, wie beim
  Pferd nach SRT-017) (Regel 12, SRT-Regel 24).
  (Nachweis: `pony-anatomy.test.js` „the croup is within 2 cm of the withers; point of buttock,
  plumb line as for the horse“)
- [x] Von hinten ist die Hinterhand des Ponys an keiner Höhe breiter als die breiteste Stelle des
  Rumpfs. Sie ist am Becken oben breit und wird zum Sprunggelenk deutlich schmaler (Regel 12,
  SRT-Regel 24).
  (Nachweis: `pony-anatomy.test.js` „the hindquarters: no wider than the trunk, taper at the hock,
  one mass, no knobs“ je Detailstufe)
- [x] Der Sitzbeinhöcker des Ponys steht höchstens etwa 10 cm hinter dem Schweifansatz, ohne Wulst
  darunter (Regel 12, SRT-Regel 24).
  (Nachweis: `pony-anatomy.test.js` „the point of buttock: the buttocks end behind the root of the
  tail by at most 0.10 m, nothing behind“ je Detailstufe)
- [x] Im Stand fällt das Lot vom Sitzbeinhöcker des Ponys auf Sprunggelenk und hinteres Röhrbein
  (Regel 12, SRT-Regel 24).
  (Nachweis: `pony-anatomy.test.js` „standing pony (posed, A11)“ und Tabelle „plumb line as for the
  horse“)
- [x] In Schritt, Trab und Galopp bewegt sich das Becken des Ponys im Takt sichtbar mit (heben,
  senken, leicht kippen und rollen). Im Halt steht es ruhig (Regel 12, SRT-Regel 24).
  (Nachweis: `pony-motion.test.js` „pelvis of the pony (rule 24)“: Rollen im Schritt, Schweifansatz
  im Trab, Kippen im Galopp, ruhig im Halt)

### Bewegung
- [x] Das Pony ist in Schritt, Trab und Galopp, beim Rückwärtsrichten und beim Sprung (Absprung,
  Flug, Landung) erkennbar animiert, wie das Pferd (Regel 12, SRT-Regel 24).
  (Nachweis: `pony-motion.test.js` „the pony moves as visibly as the horse“ je Gangart und
  Rückwärts, Sprung ±10 %)
- [x] Im Halt, in allen Gangarten, beim Absprung und bei der Landung stehen die tragenden Hufe des
  Ponys auf dem Boden: Sie schweben nicht darüber und sinken nicht ein (SRT-Regel 24).
  (Nachweis: `pony-motion.test.js` „hooves of the pony on the ground“; `continuity.test.js`
  Größen-Schleife `pony`)
- [x] Die Hufe des Ponys rutschen in keiner Gangart und nicht beim Rückwärtsrichten über den Boden.
  Ein aufgesetzter Huf bleibt an seinem Ort, auch wenn das Pony dasselbe Tempo geht wie das Pferd
  (SRT-Regel 24).
  (Nachweis: `continuity.test.js` „planted hooves do not slide“ und „planted hooves stay put“ für
  `pony`; `pony-motion.test.js` „a planted hoof does not slide in any sequence at the same speeds as
  the horse“)
- [x] Gangartwechsel, Galoppwechsel, Übergänge in den Sprung und aus dem Sprung, Verweigerung und
  Halt laufen beim Pony ohne sichtbares Springen oder Ruckeln von Beinen, Körper und Reiter
  (SRT-Regel 24).
  (Nachweis: `continuity.test.js`, `rider-continuity.test.js` und `knock.test.js` mit
  Größen-Schleife `pony`, Grenzen unverändert; voller Gate-Lauf grün)
- [x] Mähne und Schweif des Ponys schwingen der Bewegung nach wie beim Pferd. Im Stand und im
  Schritt ragen sie nicht sichtbar in Hals, Rumpf, Sattel oder Reiter hinein (Regel 12,
  SRT-Regel 3).
  (Nachweis: `pony-motion.test.js` „hair of the pony swings“ und „hair of the pony does not reach
  into the body“ (Stand, Schritt; Grenze: nicht tiefer als die absichtlich in der Haut sitzenden
  Haarwurzeln des Pferdes + 1 cm))

### Sprung
- [x] Bei einem sauberen Sprung geht das Pony sichtbar über die Stange: Über der Stange liegen
  Bauch, Vorderbeine und Hinterbeine höher als die Stange; Bauch und Rumpf durchdringen sie nicht,
  die Unterbeine höchstens 5 cm (Entscheidung unten). Das gilt für Kreuz, Steilsprung und Oxer in
  jeder Höhe, die im Spiel vorkommt (Regel 13, SRT-Regel 23).
  Entscheidung der Koordination (2026-12-06): Bei nahem Absprung dürfen die Unterbeine in Landung
  oder Absprung die obere Stange um höchstens 5 cm durchqueren, nicht bis zur Stangenachse, so wie
  heute das Reitpferd; die Lösung für beide Größen gehört zu SRT-018.
  (Nachweis: `jump-clearance.test.js`, alle Höhen, Tempi und Absprungpunkte; Rumpf 0 cm,
  Unterbeine höchstens 4,7 cm (`LEG_INTRUSION` 5 cm), Reitpferd gemessen 4,6 cm.)
- [x] Bei einem Abwurf streift das Pony die Stange sichtbar mit den Vorderbeinen oder mit den
  Hinterbeinen: Das berührende Beinpaar hängt tiefer als bei einem sauberen Sprung und erreicht die
  Stange. Bauch und Rumpf durchdringen die Stange nicht (Regel 13, SRT-Regel 23).
  (Nachweis: `knock.test.js` Größen-Schleife `pony` (Hufe an der Stange); `jump-clearance.test.js`
  „the pony in a knocked jump“: Rumpf nie in der Stange, berührende Hufe ≥ 5 cm tiefer als im
  sauberen Sprung)

### Sattel und Reiter
- [x] Der Sattel passt zum Pony: Er liegt in der Sattellage hinter dem Widerrist auf, schwebt nicht
  und steckt nicht im Rücken (Regel 12).
  (Nachweis: `pony-anatomy.test.js` „the saddle sits behind the withers at the same distance …“ und
  „the tack is place(horse tack)“ je Detailstufe)
- [x] Zaum, Zügel und Bandagen sitzen am Pony an denselben Körperstellen wie am Pferd (Regel 12,
  SRT-Regel 3).
  (Nachweis: `pony-anatomy.test.js` „the tack is place(horse tack)“; `pony-display.test.js` „the
  anchors of the reins follow the size“)
- [x] Der Reiter ist auf dem Pony genauso groß wie auf dem Pferd: Seine Körpermaße sind gleich
  (Regel 12).
  (Nachweis: `pony-motion.test.js` „is the same rider: geometry and rest bones are the same as on
  the horse“)
- [x] Der Reiter sitzt auf dem Pony tiefer als auf dem Pferd: Seine Sitzhöhe über dem Boden ist um
  den Unterschied der Rückenhöhe geringer. Er sitzt im Sattel, nicht darüber und nicht darin
  (Regel 12).
  (Nachweis: `pony-motion.test.js` „sits as much lower as the back is lower, and as deep in the
  saddle“ und „sits at the same height over the top of the saddle as on the horse (+-1 cm)“)
- [x] Hände, Zügel und Beine des Reiters passen zum Pony: Die Hände halten die Zügel, die Zügel
  führen zum Gebiss, ohne durch den Hals zu laufen, und die Beine liegen am Rumpf an, ohne ihn zu
  durchdringen (Regel 12, SRT-Regel 24).
  (Nachweis: `pony-motion.test.js` „hands and legs of the rider sit no deeper …“, „the legs of the
  rider lie against the trunk …“, „the reins run from the bit to the hands without going through the
  neck“ je Gangart)
- [x] Beim Sprung geht der Reiter auch auf dem Pony in den leichten Sitz und gibt mit den Händen am
  Hals nach. Die Hände erreichen dabei den Hals des Ponys (SRT-Regel 24).
  (Nachweis: `pony-motion.test.js` „in the jump the hands go forward and down to the neck, as far as
  on the horse (+2 cm)“)

### Größe, Stufen und Aussehen
- [x] Ein Pony lässt sich wie ein Pferd darstellen: mit und ohne Reiter und Sattel, voll
  dargestellt und ruhig vereinfacht (Regeln 9, 12).
  (Nachweis: `pony-display.test.js` „the pony draws in every combination“ (Reiter/Sattelzeug ×
  full/calm × Stufe), „calm pony“, „bounding sphere of the pony“)
- [x] Das Pony hat auf allen Grafikstufen und in der ruhigen Darstellung dieselbe Form. Die Maße
  oben gelten auf jeder Stufe (Regel 12, SRT-Regel 3).
  (Nachweis: `pony-anatomy.test.js` „pony measures on the mesh“ je Detailstufe und „same body
  places“; `pony-display.test.js` „calm pony“ (gleiche Lagen wie das frische Pony `low`, 1e-4 m))
- [x] Mehrere Ponys derselben Detailstufe teilen sich ihre Geometrie untereinander, so wie mehrere
  Pferde (Regel 9).
  (Nachweis: `pony-display.test.js` „shared geometry“: 8 Ponys ein Geometrie-Objekt und ein
  GPU-Upload, 4 Pferde + 4 Ponys je Größe ein Eintrag, 8 ruhige Ponys eine gebackene Geometrie)
- [x] Ein Pony hat auf keiner Detailstufe mehr Dreiecke und Draw Calls als ein Pferd derselben
  Stufe. Budgets und Speicher-Abschätzung gelten damit für beide Größen (Regel 9,
  SRT-Regeln 3, 4).
  (Nachweis: `render-metrics.test.js` „pony rows (STA-009)“; `pony-display.test.js` „same meshes as
  the horse, no more cost“ und „the render metrics count what a pony draws“)
- [x] Wird die Größe eines Pferdes umgestellt (von Pferd auf Pony oder zurück), zeigt das nächste
  Bild das ganze Tier in der neuen Größe. Es gibt kein Bild mit halb gewechselter Form; Fellfarbe
  und Kopfabzeichen bleiben erhalten (Regeln 11, 12).
  (Nachweis: `pony-display.test.js` „change of the size“: beide Richtungen, „sets the key of the new
  size at once: no half picture before the next update“, „keeps the coat and the marking“, ruhig und
  während der Blende)
- [x] Alle 7 Fellfarben und alle 4 Kopfabzeichen sitzen am Pony an denselben Körperstellen wie am
  Pferd, zum Beispiel der Stern auf der Stirn und die dunklen Beine des Braunen an den Beinen
  (Regel 11).
  (Nachweis: `pony-anatomy.test.js` „same body places (pony from the horse)“: `aRest`/`aFace`/`aMat`
  der Pony-Vertices gleich dem Pferd je Stufe, damit gleiches Shader-Muster; dazu Raster-Bilder 7 ×
  4 im Scratch)

### Pferd bleibt
- [x] Ein Pferd der Größe Pferd sieht auf allen Grafikstufen aus wie vor diesem Ticket und bewegt
  sich wie vorher, auch im sauberen Sprung und beim Abwurf. Maße, Sattel, Sitz des Reiters,
  Dreiecke und Draw Calls sind unverändert (SRT-Regeln 3, 4, 23, 24).
  (Nachweis: `ride-guard.test.js`, `anatomy-metrics.test.js`, `horse.test.js`,
  `calm-geometry.test.js`, `geometry-cache.test.js`, `grazing.test.js` gegenüber `5ef2417`
  unverändert und grün, `poses.test.js` nur ergänzt; Pferd-Fälle in
  `knock`/`continuity`/`rider-continuity` mit gleichen Grenzen; `pony-anatomy.test.js` „the horse
  geometry is the same with and without the horse profile“; Bildvergleich `render-tiers.mjs ride` am
  Stand dieses Commits gegen die STA-005-Basis: 8 × same, gleiche Dreiecke/Draw Calls)
- [x] Für das Kind ändert sich nichts Sichtbares: Reitpferd, grasende Pferde der Koppel und die
  Vorschau in „Mein Pferd" zeigen weiter die Größe Pferd (SRT-Regeln 3, 43).
  (Nachweis: `git diff 5ef2417` ohne Änderung an `src/adapters/ui`, `arena-scene.js`, `grazing.js`,
  `src/main.js`, `tests/smoke`, `dev`; Smoke-Tests im vollen Gate-Lauf grün (112))

### Sicht-Prüfung
- [x] Im Vergleichsbild Pferd neben Pony (Seite, hinten, schräg hinten, Draufsicht) ist das Pony
  auf den ersten Blick als Pony zu erkennen: kleiner, im Verhältnis kürzere Beine, kräftigerer
  Rumpf, dichtere und längere Mähne, längerer Schweif. Es wirkt nicht wie ein verkleinertes Pferd
  (Regel 12).
  (Nachweis: Vergleichsbilder Seite, hinten, schräg hinten, Draufsicht und Sprung-Bildfolge, von der
  Koordination am 2026-12-06 freigegeben; die Freigabe durch Zoe folgt mit dem Stall.)

## Nachtrag 2026-12-10: Fehler beim Größenwechsel (Meldung von Zoe)

Nach einem Ritt mit einer Blickrichtung über 90 Grad und dem Wechsel zwischen Pferd und Pony lief das
Tier gespiegelt: Es schaute zur Kamera, und das Steuerkreuz schien die Kamera zu drehen. Ursache: Der
Größenwechsel (`applySize` in `horse/index.js`) stellte die Lage über das Quaternion wieder her; daraus
entstand eine Drehung mit x = z = π, und Ritt und Stall setzen danach nur noch `rotation.y`. Behoben
2026-12-10: Die Lage wird als Euler-Winkel gesichert und zurückgesetzt; Ritt und Stall setzen die
Drehung vollständig (`rotation.set(0, heading, 0)`). Nachweis: `size-placement.test.js` „a size
switch at heading … leaves a pure yaw that the ride can keep setting“.

## Links
- Konzept: [../concept.md](../concept.md) Regeln 11, 12, 13 (dazu 9, 27), Begriff „Pony", Abschnitt
  „Auswirkungen auf den Springreiten-Trainer" (Regel 24)
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regel 24 (wird
  angepasst: Körperbau des Ponys; den Stopp an der Umzäunung ergänzt danach STA-015); Regeln 3, 4,
  23, 43 (dieses Ticket ändert sie nicht; Bezug der Akzeptanzkriterien); Regel 18 (Abwurf-Risiko;
  unverändert, nur zur Abgrenzung im Scope)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Begriffe im Code", „Pferd (`view3d/horse/`)", „Tests" (Pony-Maße, Sicht-QA),
  „Entscheidungen" (Pony als Profil an der Quelle), „Umsetzungswellen und Datei-Ownership"
  (`horse/index.js`; SRT-Konzept: Regel 24 erst STA-009, danach STA-015; Korrekturen aus der
  Prüfung im Ritt nur in den Modulen dieses Tickets)
- Vorgänger: STA-001 (Werte der Größen, vorläufige Pony-Abstände), STA-005 (Pferde-Darstellung),
  [SRT-016](../../springreiten-trainer/tasks/SRT-016-web-abwurf-sichtbar.md) (sichtbare Berührung
  beim Abwurf; Grundlage der Streif-Haltung je Profil),
  [SRT-017](../../springreiten-trainer/tasks/SRT-017-web-pferde-anatomie.md) (Körperbau des Pferdes,
  Körpermaße)
- Gleiche Welle, parallel: STA-007, STA-008, STA-012
- Nachfolger: STA-010 (nächstes Glied der Kette), STA-011, STA-013, STA-014, STA-015 (prüft den
  Sprung im Ritt und die Abstände an der sichtbaren Länge; ändert Regel 24 des SRT-Konzepts nach
  diesem Ticket; behebt Fehler an Körperbau oder Sprung-Bewegung nur in den Modulen dieses
  Tickets), STA-017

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
- [x] Alle Akzeptanzkriterien erfüllt, mit Nachweis
  (A18 mit der Entscheidung der Koordination, A34 von der Koordination freigegeben.)
- [x] Quality Gates grün, Review ohne blocker/major
  (Nachweis: voller Gate-Lauf grün (lint, format, 2710 Unit-Tests, build, 112 Smoke-Tests); 4
  Review-Runden (Code, Standards, Sicht), danach Entscheidung zu A18 und QA-Prüfung des Fixes mit
  0 blocker/major.)
- [x] Konzept/Doku nachgezogen
  (Nachweis: SRT-Konzept Regel 24 (Pony-Satz), `docs/specs/pferdestall/architecture.md` Block
  STA-009, Satz in `docs/specs/springreiten-trainer/architecture.md`, Mini-Spec
  `docs/specs/pferdestall/STA-009-pony-koerperbau.md`)
- [ ] PR/MR gemerged

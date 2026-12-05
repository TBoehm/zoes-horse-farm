---
id: STA-015
title: Pony beim Reiten – Abstände, Kamera und Reiter-Sicht passen zur Größe
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-007, STA-008, STA-009]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05): Drei der neuen Pferde sind Ponys, und
jedes Pferd kann zum Pony gemacht werden (Regeln 11, 27). Welle 2 laut Architektur (PR
„Grundlagen"). Für das Kind noch unsichtbar: Ein Pony kommt erst mit STA-017 (Größe wählen) und
STA-021 (anderes Pferd reiten) auf den Reitplatz. Bis dahin wird mit einem vorbereiteten Spielstand
geprüft, in dem das gewählte Pferd ein Pony ist.

Ist:
- Die Reit-Simulation kennt eine feste Pferdelänge. Der Abstand zum Zaun und die Länge der
  Hinterhand sind feste Spielwerte (`TUNING.horse.radius`, `TUNING.horse.rearLength`), passend zum
  Pferd aus SRT-017.
- Standard-Kamera und Reiter-Sicht haben feste Abstände und Höhen für das Pferd.
- Der Ritt-Bildschirm zeigt seit STA-007 Fellfarbe und Abzeichen des gewählten Pferdes, aber immer
  in der Größe Pferd. Seit STA-008 übergibt er der Ritt-Sitzung die Reiteinheit.
- STA-009 liefert den Pony-Körperbau, die sichtbare Länge im Stand für Pferd und Pony (vorderster
  bis hinterster Punkt) und die Sprung-Bewegung des Ponys: Beinhaltung über dem Hindernis beim
  fehlerfreien Sprung und sichtbare Stangenberührung beim Abwurf.
- STA-001 liefert vorläufige Pony-Werte in `TUNING.sizes`, abgeleitet aus dem Verhältnis der
  Widerristhöhen 1,40 : 1,65.

Soll:

| | Pferd | Pony |
| --- | --- | --- |
| Stopp am Zaun, Rückwärtsrichten an Hindernis und Zaun | wie bisher | Abstand folgt der kürzeren Länge |
| Absprungzone, Risiko, Tempo, Wendigkeit, Wertung | wie bisher | genau wie beim Pferd |
| Standard-Kamera und Reiter-Sicht | wie bisher | passend zur kleineren Größe und zur tieferen Sitzhöhe |
| Darstellung auf dem Reitplatz | Größe Pferd | Pony-Körperbau aus STA-009 |
| Sprung über die Stange, Berührung beim Abwurf | wie bisher | aus STA-009; hier nur im Ritt geprüft |

Messung der Abstände: Die Abstände am Zaun und beim Rückwärtsrichten werden an den Körpermaßen
beider Größen gemessen (sichtbare Länge aus `anatomy-metrics.js`, Spielwerte aus `tuningForSize`),
als Unit-Test. Die Vergleichsbilder dienen nur der Sicht-Prüfung.

Prüfung im Ritt: Fällt die Prüfung von Sprung und Berührung des Ponys durch, gibt es zwei mögliche
Ursachen. Liegt sie in der Sprung-Bewegung oder der Pferde-Darstellung, wird sie in den Modulen von
STA-009 behoben. Liegt sie in den hier gesetzten Längen-Werten des Ponys, korrigiert dieses Ticket
diese Werte.

## Ziel
Ein Pony reitet und springt genau wie ein Pferd und sieht dabei richtig aus: Es hält passend vor
Zaun und Hindernis, und beide Kameras zeigen es so gut wie das Pferd.

## Scope
- In: Regel 12 (Abstände folgen der kürzeren Länge des Ponys; Kamera passt zur Größe), Regel 13
  (sonst dieselben Regeln und Spielwerte), Regel 30 (Reiten mit dem gewählten Pferd: Aussehen und
  Größe).
- In, Module laut Architektur: `src/domain/sim/size-tuning.js` (`tuningForSize`), `TUNING.sizes` in
  `src/domain/sim/tuning.js` (vorläufige Pony-Werte aus STA-001 an der sichtbaren Länge aus STA-009
  prüfen, endgültig festlegen und bei Bedarf korrigieren), `src/application/ride-session.js`
  (Simulation mit den Spielwerten der Größe), `src/adapters/ui/screens/ride-screen.js` (Aussehen und
  Größe des gewählten Pferdes), `src/adapters/view3d/camera.js` (Standard-Kamera und Reiter-Sicht je
  Größe).
- In, Datei-Ownership laut Architektur: `ride-session.js` gehört nach STA-008 diesem Ticket.
  `ride-screen.js` gehört nach STA-007 (nur Lesezugriff) und STA-008 (nur Übergabe der Reiteinheit)
  diesem Ticket, danach STA-021 und STA-022.
- In: Smoke in einer eigenen Datei `tests/smoke/ride-pony.spec.js` (vorbereiteter Spielstand, in dem
  das gewählte Pferd ein Pony ist); `tests/smoke/ride.spec.js` bleibt unverändert.
- In: SRT-Konzept anpassen: Nicht-Ziel „Keine Pferde mit unterschiedlichen Eigenschaften" (Ausnahme
  für die längenabhängigen Abstände des Ponys), Regel 9 (Rückwärtsrichten) und Regel 24 (Stopp an
  der Umzäunung): Abstände folgen der Länge des Ponys; Regeln 13 und 14: Kamera und Reiter-Sicht
  folgen der Größe.
- Out: Pony-Körperbau, Sattel und Sitz des Reiters (STA-009).
- Out: Sprung-Bewegung des Ponys (Beinhaltung über dem Hindernis, sichtbare Stangenberührung beim
  Abwurf) und jede andere Änderung an der Pferde-Darstellung (STA-009). Dieses Ticket prüft den
  Sprung nur im Ritt. Zeigt die Prüfung einen Fehler in der Sprung-Bewegung, wird er in den Modulen
  von STA-009 behoben. Liegt die Ursache in den hier gesetzten Längen-Werten je Größe, gehört die
  Korrektur dieser Werte zu diesem Ticket.
- Out: Größe wählen (STA-017). Ein anderes Pferd zum Reiten wählen, Sattel-Animation, „Zum Stall"
  (STA-021).
- Out: Name des gewählten Pferdes in Begrüßung und Ergebnisanzeige (STA-007, STA-016, STA-021).
- Out: Reiteinheit und Bedürfnisse durch Reiten (STA-008).
- Out: Den Reitplatz nach einem Stallbesuch wieder laden. Das macht der Stall-Bildschirm beim
  Verlassen (STA-016); der Ritt-Bildschirm fordert keine Szene an.
- Out: Jede Änderung an Absprungzone, Risiko, Tempo, Wendigkeit oder Wertung.

## Design (SSoT)
Kein UI. Nur Abstände in der Simulation, die Kamera-Einstellungen und die Größe des Pferdes auf dem
Reitplatz ändern sich; Referenz für die Sicht-Prüfung sind Vergleichsbilder von Pferd und Pony am
Zaun, rückwärts am Hindernis und in beiden Kameras, die dem PR beigelegt werden.

## Akzeptanzkriterien
- [ ] Ist das gewählte Pferd ein Pony, steht in Parcours (Vorstart und Ritt) und im freien Modus ein
  Pony mit seiner Fellfarbe und seinem Abzeichen auf dem Reitplatz; ist es ein Pferd, steht dort ein
  Pferd (Regel 30).
- [ ] Das Pony stoppt frontal vor dem Zaun, ohne dass Kopf, Hals oder Brust durch den Zaun ragen.
  Der Abstand zwischen seinem vordersten Punkt im Stand (Nasenspitze) und dem Zaun ist dabei größer
  als 0 und höchstens so groß wie derselbe Abstand beim Pferd, gemessen an den Körpermaßen beider
  Größen (Regel 12).
- [ ] Beim Rückwärtsrichten hält das Pony an Hindernissen und am Zaun so an, dass die Hinterhand
  nicht hineinragt. Der Abstand zwischen dem hintersten Punkt der Hinterhand und dem Hindernis bzw.
  Zaun ist dabei größer als 0 und höchstens so groß wie derselbe Abstand beim Pferd, gemessen an den
  Körpermaßen beider Größen (Regel 12).
- [ ] Das Verhalten am Zaun und beim Rückwärtsrichten ist sonst dasselbe wie beim Pferd: frontal
  stoppen mit Halt und beendetem Galopp, schräg mit unverändertem Tempo entlanggleiten, rückwärts
  von Hindernissen und Zaun aufgehalten werden (SRT-Regeln 9, 24).
- [ ] Absprungzone, Springbarkeit nach Gangart, Grenzen für Winkel und Tempo sowie das Risiko für
  Abwurf und Verweigerung sind für Pony und Pferd gleich: Derselbe Anritt führt zum selben Ergebnis
  (Regel 13).
- [ ] Tempo je Gangart, Beschleunigen, Bremsen und Wendigkeit sind für Pony und Pferd gleich:
  Dieselben Eingaben über dieselbe Zeit führen auf freier Fläche zum selben Weg (Regel 13).
- [ ] Fehlerpunkte, erlaubte Zeit, Zeitfehler und Sterne sind für Pony und Pferd gleich (Regel 13).
- [ ] Mit denselben Eingaben und demselben Zufall ergibt ein Ritt mit dem Pony dieselben
  Sprung-Ergebnisse, dieselben Fehlerpunkte und dieselbe Zeit wie mit dem Pferd, solange der Ritt
  weder den Zaun berührt noch rückwärts an ein Hindernis führt (Regel 13).
- [ ] Prüfung im Ritt: Ein sauberer Sprung des Ponys geht sichtbar über die Stange, ohne dass Beine
  oder Bauch sie durchdringen; bei einem Abwurf berührt das Pony die Stange sichtbar, und die Stange
  fällt erst im Moment dieser Berührung (Regel 13, SRT-Regel 23).
- [ ] Die Standard-Kamera läuft beim Pony schräg hinter und über Pony und Reiter mit. Beide sind
  ganz im Bild, und das nächste Hindernis ist zu sehen und wird nicht vom Pony verdeckt (Regel 12,
  SRT-Regel 13).
- [ ] Die Reiter-Sicht zeigt beim Pony den Blick zwischen den Ohren des Ponys aus der tieferen
  Sitzhöhe. Die Kamera steckt nicht in Kopf, Hals oder Mähne, und das nächste Hindernis ist zu sehen
  (Regel 12, SRT-Regel 14).
- [ ] Das Umschalten zwischen beiden Kameras funktioniert beim Pony wie beim Pferd; die zuletzt
  gewählte Kamera gilt für beide Größen (SRT-Regel 14).
- [ ] Für ein Pferd der Größe Pferd bleibt alles wie bisher: Abstände am Zaun und beim
  Rückwärtsrichten, beide Kameras und alle Ritt-Ergebnisse sind unverändert (Regel 13).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 12, 13, 30; Abschnitt „Auswirkungen auf den
  Springreiten-Trainer"
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Fachlogik" (Spielwerte, `TUNING.sizes`), „Anwendungs-Dienste" (Erweiterung der
  Ritt-Sitzung), „3D" (Pferd: Größe als Profil), „Umsetzungswellen und Datei-Ownership"
- Springreiten-Trainer-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Nicht-Ziel „Keine Pferde mit unterschiedlichen Eigenschaften", Regeln 9, 13, 14, 24 (werden
  angepasst), Regel 23 (gilt auch für das Pony)
- Vorgänger: STA-007 (Spielstand mit gewähltem Pferd), STA-008 (Reiteinheit), STA-009
  (Pony-Körperbau, sichtbare Länge, Sprung des Ponys)
- Nachfolger: STA-021 (Reiten mit dem gewählten Pferd)
- Verwandt: [SRT-007](../../springreiten-trainer/tasks/SRT-007-web-spieltest-feedback.md)
  (Rückwärtsrichten), [SRT-016](../../springreiten-trainer/tasks/SRT-016-web-abwurf-sichtbar.md)
  (sichtbare Berührung beim Abwurf),
  [SRT-017](../../springreiten-trainer/tasks/SRT-017-web-pferde-anatomie.md) (Länge des Pferdes)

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

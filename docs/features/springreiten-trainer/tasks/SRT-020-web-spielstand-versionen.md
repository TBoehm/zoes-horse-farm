---
id: SRT-020
title: Spielstand und Versionen – ein alter Tab überschreibt keinen neueren Spielstand-Bereich
status: draft
platform: web
feature: docs/features/springreiten-trainer/concept.md
priority: p2
depends_on: [SRT-001, SRT-019]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web.

Mit SRT-019 wechselt die App ohne Schließen der Tabs auf die neue Version (am Hauptmenü). Ein Tab, der gerade im Ritt oder in einer Stall-Sequenz ist, bleibt bis zu seinem nächsten Hauptmenü auf der alten Version, während ein anderer Tab schon die neue Version läuft. Beide schreiben denselben Spielstand im `localStorage`. Der alte Tab hält seinen Stand im Speicher und schreibt bei jeder Änderung (Regel 45) auch Bereiche zurück, die der neue Tab inzwischen im neuen Format gespeichert hat. Damit kann Fortschritt oder ein neues Format verloren gehen. SRT-019 hat das als offenen Punkt bewusst hingenommen (QA Runde 3, medium); Entscheidung des Product Owners (2026-12-09): eigenes Ticket, Empfehlung übernehmen.

Vorhandene Bausteine: `local-store.js` (`update`, `updateThrough`, `flush`), `save-schema.js` (`SAVE_VERSION`, `registerMigration`, `migrateSave`; eine Versionsnummer für den ganzen Spielstand), Regel 47 (unbekannte Daten bleiben erhalten).

## Ziel
Wenn zwei Tabs mit verschiedenen Spielversionen laufen, überschreibt der ältere nie einen Spielstand-Bereich, den die neuere Version in einem neueren Format gespeichert hat. Das Kind merkt nichts davon und verliert keinen Fortschritt der neuen Version.

## Scope
- In: Empfohlene Lösung (Entscheidung 2026-12-09):
  - Jeder Bereich des Spielstands trägt eine eigene Formatversion (Ablage im Spielstand; wie sie neben der Gesamt-Version `SAVE_VERSION` und den Migrationen liegt, legt die Mini-Spec fest). Der Code kennt je Bereich die höchste Formatversion, die er versteht.
  - `local-store.js` verweigert das Überschreiben eines Bereichs, dessen gespeicherte Formatversion höher ist als die des Codes (bei `update`, `updateThrough` und `flush`). Andere Bereiche werden normal geschrieben. Der alte Tab spielt mit seinem Stand im Speicher weiter, ohne Hinweis und ohne Absturz; spätestens am nächsten Hauptmenü lädt er die neue Version (SRT-019).
  - Formatänderungen eines Bereichs bleiben eine Version lang für den alten Code lesbar: die neue Version schreibt weiter alles, was die vorherige Version liest (nur ergänzen, nichts umbenennen oder entfernen). Erst die übernächste Version darf das Alte entfernen.
  - Regel 47 bleibt: unbekannte Bereiche und Felder bleiben beim Speichern unverändert erhalten.
  - Konzept (Regeln 45 und 47) und Architektur (Abschnitt Speicher) nachziehen.
- Out: Hinweis oder Knopf für das Kind; Zusammenführen (Merge) von Ständen zweier Tabs; Sperren oder Absprachen zwischen Tabs (Web Locks, `storage`-Ereignis); Änderung am Update-Verhalten aus SRT-019.

## Design (SSoT)
Kein UI. Spezifikation: `docs/specs/springreiten-trainer/architecture.md`, Abschnitt „Speicher“ (wird mit diesem Ticket ergänzt).

## Akzeptanzkriterien
- [ ] Jeder registrierte Bereich hat eine Formatversion, und der Spielstand speichert sie je Bereich. (Nachweis: Unit-Test in `local-store.test.js` und `save-schema.test.js`, Namen beim Umsetzen eintragen)
- [ ] Ist die gespeicherte Formatversion eines Bereichs höher als die des Codes, überschreibt kein Schreibweg (`update`, `updateThrough`, `flush`) diesen Bereich im Speicher; die gespeicherten Daten bleiben bitgleich. (Nachweis: Unit-Test mit gemeinsamem Speicher-Ersatz für „neuer Tab“ und „alter Tab“, Name beim Umsetzen eintragen)
- [ ] Die übrigen Bereiche werden in diesem Fall normal geschrieben, und unbekannte Bereiche und Felder bleiben erhalten (Regel 47). (Nachweis: Unit-Test in `local-store.test.js`, Name beim Umsetzen eintragen)
- [ ] Der alte Tab läuft weiter: Lesen und Ändern des verweigerten Bereichs funktionieren im Speicher, es gibt keinen Fehler, keinen Hinweis und kein `saveFailed`. (Nachweis: Unit-Test in `local-store.test.js`, Name beim Umsetzen eintragen)
- [ ] Ist die gespeicherte Formatversion gleich oder niedriger, wird wie bisher geschrieben und migriert. (Nachweis: Unit-Test in `local-store.test.js`, Name beim Umsetzen eintragen)
- [ ] Eine Formatänderung bleibt eine Version lang für den alten Code lesbar: ein Test liest die Ausgabe der aktuellen Version mit dem Leser der Vorgängerversion (Fixture). (Nachweis: Unit-Test in `save-schema.test.js`, Name beim Umsetzen eintragen)
- [ ] Die Regel „eine Version lang lesbar“ und das Verweigern stehen in Konzept (Regeln 45, 47) und Architektur (Abschnitt Speicher). (Nachweis: Diff der beiden Dokumente)

Kein Browser-Test: Das Zusammenspiel zweier Tabs lässt sich mit einem gemeinsamen Speicher-Ersatz im Unit-Test vollständig prüfen; der echte `localStorage` verhält sich dabei nicht anders (Regel „Browser-Tests sind die Ausnahme“).

## Links
Konzept Regeln 44 bis 47; SRT-001 (Speicher); SRT-019 (offener Punkt, aus dem dieses Ticket stammt); SRT-013 (`updateThrough` für den Absturzwächter).

## Definition of Ready
- [x] Ziel klar, nutzersichtbares Ergebnis benannt
- [x] Fachlichkeit geplant; UI designt oder "kein UI"
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [ ] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand (offen: Regel 45 sagt „Gespeichert wird sofort bei jeder Änderung“; dieses Ticket verweigert das Schreiben eines Bereichs, den ein neuerer Tab im neueren Format gespeichert hat, bewusst. Regeln 45 und 47 per plan-feature-Ablauf um diese Ausnahme und die Regel „eine Version lang lesbar“ ergänzen; danach Review und Status ready-for-dev)
- [x] Akzeptanzkriterien einzeln prüfbar
- [x] Abhängigkeiten benannt, passend zu depends_on
- [x] Aufwand geschätzt

## Definition of Done
- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

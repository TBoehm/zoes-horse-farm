---
id: SRT-016
title: Abwurf sichtbar und seltener – Stange fällt erst bei Berührung
status: ready-for-dev
platform: web
feature: docs/features/springreiten-trainer/concept.md
priority: p1
depends_on: [SRT-003, SRT-011]
effort: M
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regel später.

Spieltest 2026-12-05: „Die Stangen fallen zu schnell runter. Manchmal ist das Pferd gar nicht
dagegen gekommen, und die Stange fällt trotzdem."

Diagnose (Ist):
- Ob eine Stange fällt, wird beim Absprung ausgewürfelt (Regel 18). Flughöhe und Beinhaltung sind
  bei Abwurf und sauberem Sprung gleich: Das Pferd fliegt rund 25 cm über der Stange.
- Die Stange fällt, sobald die Brust des Pferdes über ihr ist, also mitten im Flug, ohne Berührung.
  Die Hinterbeine werden nie berücksichtigt.
- Ein ordentlicher, nicht perfekter Anlauf (0,3 m neben der Absprungzone, 15° schräg) ergibt heute
  bei Kreuzen 9–12 %, bei Steilsprüngen 0,7 m rund 20 %, bei Oxern über 30 % Abwurf.

Soll (Konzept-Abgleich 2026-12-05, Regeln 18 und 23 ergänzt):

| | Ist | Soll |
| --- | --- | --- |
| Flug bei Abwurf | wie sauberer Sprung | erkennbar tiefer, Vorder- oder Hinterbeine streifen die Stange |
| Zeitpunkt des Falls | Brust über der Stange | Moment der Berührung |
| Risiko ordentlicher Anlauf (≤ 0,3 m, ≤ 15°, Kreuz/Steil ≤ 0,7 m) | 9–20 % | höchstens 8 % |

## Ziel
Ein Abwurf ist für das Kind nachvollziehbar (es sieht die Berührung) und kommt bei ordentlichem
Anreiten deutlich seltener vor.

## Scope
- In: Regel 18 (neuer Höchstwert), Regel 23 (sichtbare Berührung, Fall im Kontaktmoment), für
  Kreuz, Steilsprung, Oxer und Kombinationen, im freien Modus, Vorstart und Parcours.
- Out: neue Hilfslinien zur Absprungzone; „Stange wackelt, bleibt oben" als Zwischenstufe; neue
  Geräusche; Änderung der Fehlerpunkte, Sterne oder Wiederaufbau-Regeln.

## Design (SSoT)
Kein neues UI. Nur Bewegung des Pferdes und Zeitpunkt des Stangenfalls ändern sich.

## Akzeptanzkriterien
- [ ] Bei einem Abwurf ist der höchste Punkt des Sprungs deutlich niedriger als bei einem sauberen
  Sprung über dasselbe Hindernis, so dass Vorder- oder Hinterbeine die Stange erreichen (Regel 23).
- [ ] Die Stange beginnt erst zu fallen, wenn das berührende Beinpaar die Stange erreicht; fällt die
  Stange durch die Hinterbeine, fällt sie später als bei einer Berührung mit den Vorderbeinen
  (Regel 23).
- [ ] Beim Oxer gilt das für die gewählte Stange (vordere oder hintere) (Regel 23).
- [ ] Ein sauberer Sprung ist in Flughöhe, Ablauf und Ergebnis unverändert (Regeln 18, 23).
- [ ] Im Galopp mit Tempo im Zielbereich, bis 0,3 m neben der Absprungzone und bis 15° schräg
  beträgt das Abwurfrisiko bei Kreuzen und Steilsprüngen bis 0,7 m höchstens 8 % (Regel 18).
- [ ] Innerhalb der Absprungzone und Toleranzen bleibt das Risiko 0; mit größerer Abweichung steigt
  es weiter an; selbst springen bleibt riskanter als mit Space (Regeln 18, 20).
- [ ] Fehlerpunkte, Meldung „Stange gefallen!" und Wiederaufbau verhalten sich wie bisher
  (Regeln 23, 26, 29, 31, 32, 41).
- [ ] Übergang in die Streif-Bewegung und zurück ist geschmeidig, ohne Ruckeln (Regel 24).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 15, 18, 20, 23, 24
- Vorgänger: [SRT-003](SRT-003-web-springen-freier-modus.md), [SRT-011](SRT-011-web-details-animationen.md)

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

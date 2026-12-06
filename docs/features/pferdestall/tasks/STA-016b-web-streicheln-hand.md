---
id: STA-016b
title: Streicheln mit der Hand – Hand am Zeiger, Tipp und Ziehen an Hals und Schulter
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-016a, STA-014b, STA-011]
effort: S
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 4 laut Architektur, nach
Release 2.

Umplanung 2026-12-06 (Entscheidung des Users: Stall-Bildschirm vorziehen): STA-016 ist in zwei
Tickets geteilt. STA-016a liefert den Stall-Bildschirm mit Streicheln per Button (Release 2). Dieses
Ticket (STA-016b) ergänzt das Streicheln mit der Hand im Bild, sobald es die Treffer am Pferd
(STA-014b) und die Bewegungen der Reaktionen (STA-011) gibt. Die Akzeptanzkriterien stammen
unverändert aus STA-016, soweit sie die Hand im Bild, die Körperstellen im Testhaken und deren
Prüfung bei 568 × 320 Pixeln betreffen.

Ist:
- STA-016a: Stall-Bildschirm mit Gasse, Nahansicht und Streicheln per Button. Das Hand-Symbol
  streicht an der Streichel-Stelle (`anchors(box).pet`) über Hals und Schulter; dem Zeiger folgt es
  nicht. Ein Tipp auf das Pferd in der Nahansicht bewirkt nichts (`stable-pointer.js`).
- Der Testhaken `__zhfTest.stable()` nennt Buttons und Anker, aber keine Körperstellen.
- STA-014b liefert die Treffer am Pferd (`pick` mit `pet`, `spot` und weiteren) und
  `spotPoints(box)`. STA-011 liefert die Bewegung „stupsen".

Soll:
- Solange die Hand gewählt ist, folgt ein Hand-Symbol dem Zeiger im Bild.
- Tipp und Ziehen an Hals und Schulter streicheln das Pferd, mit derselben Reaktion wie per Button;
  das Pferd stupst dabei sichtbar mit der Nase.
- Der Testhaken nennt die Bildschirm-Koordinaten der Körperstellen; damit prüft dieses Ticket, dass
  bis 568 × 320 Pixel keine Bedienung eine Körperstelle verdeckt.

## Ziel
Das Kind streichelt sein Pferd direkt mit der Hand im Bild, und alle Körperstellen bleiben auch auf
kleinen Bildschirmen frei.

## Scope
- In: Regel 20 (Streicheln mit der Hand: Tipp und Ziehen an Hals und Schulter; Bewegung „stupsen"
  im Bild), Regel 23 (Tipp an der Stelle, sofort wirkend; Ziehen über das Pferd ohne Scrollen und
  Zoomen), Regel 36 (nur: die 14 Körperstellen frei bis 568 × 320 Pixel).
- In: `src/adapters/ui/screens/stable/stable-screen.js` (nach STA-016a): Treffer `pet` aus STA-014b
  für Tipp und Ziehen in der Nahansicht; Hand-Symbol (`drag-ghost.js`) folgt dem Zeiger, solange
  die Hand gewählt ist; der Tipp ruft den Pflege-Weg mit dem Trefferpunkt auf. Die Zuordnung von
  Zeiger und Treffer zur Aktion ergänzt dieses Ticket in `stable-pointer.js` (mit Unit-Test).
- In: `src/adapters/platform/test-hooks.js` (nach STA-016a): nur das Feld `spots` in
  `__zhfTest.stable()` (Bildschirm-Koordinaten der Körperstellen aus `spotPoints(box)` über
  `project`).
- In: eigene Smoke-Datei `tests/smoke/stable-pet.spec.js` (Hand am Zeiger, Tipp und Ziehen an Hals
  und Schulter, kein Scrollen und Zoomen beim Streicheln, Körperstellen frei bei 568 × 320 Pixeln).
  Sie wartet auf `settled` statt auf feste Zeiten.
- Out: Alles Übrige des Stall-Bildschirms (STA-016a). Treffer und Zeiger-Auswertung (STA-014a,
  STA-014b). Die Bewegung „stupsen" selbst (STA-011). Wirkung der Pflege (STA-002).

## Design (SSoT)
Wie STA-016a, Zeilen „Hand gewählt" und „Streicheln" der Design-Tabelle: Das Hand-Symbol folgt dem
Zeiger im Bild und fängt keinen Tipp ab; beim Streicheln streicht es sichtbar über die angetippte
Stelle bzw. die Streichel-Stelle, und das Pferd reagiert mit der Bewegung „stupsen" und Schnauben.

## Akzeptanzkriterien
Streicheln:
- [ ] Solange die Hand gewählt ist, folgt ein Hand-Symbol dem Zeiger im Bild (Regel 20; Nachweis:
  Smoke stable-pet.spec.js).
- [ ] Beim Streicheln reagiert das Pferd sichtbar mit der Bewegung „stupsen": Ohren entspannt, es
  stupst mit der Nase, beim Streicheln per Button wie mit der Hand (Regel 20; Nachweis: Smoke
  stable-pet.spec.js mit Bildern).
- [ ] Solange die Hand gewählt ist, streichelt auch Ziehen über Hals und Schulter das Pferd, mit
  derselben Reaktion (Regel 20; Nachweis: Smoke stable-pet.spec.js).
- [ ] Solange die Hand gewählt ist, genügt auch ein Tipp auf Hals oder Schulter: Das Spiel führt die
  Streichel-Bewegung dann an dieser Stelle sichtbar selbst aus, mit derselben Reaktion (Regeln 20,
  23; Nachweis: Smoke stable-pet.spec.js).
- [ ] Ein neuer Tipp wirkt sofort, auch wenn das Spiel gerade noch streichelt: Die Bewegung beginnt
  an der neuen Stelle, und es wird nichts aufgestaut (Regel 23; Nachweis: Smoke stable-pet.spec.js).
- [ ] Solange die Hand gewählt ist und kein Treffer an Hals oder Schulter vorliegt, bewirkt ein Tipp
  auf das Pferd in der Nahansicht nichts; ein Tipp auf „Streicheln" streichelt weiter an der
  Streichel-Stelle wie in STA-016a (Regeln 20, 23; Nachweis: Smoke stable-pet.spec.js).
- [ ] Ziehen und Wischen mit dem Finger im Bild des Stalls scrollt die Seite nicht, zoomt sie nicht
  und markiert keinen Text, geprüft im Browser beim Streicheln (Regeln 20, 23; Nachweis: Smoke
  stable-pet.spec.js).

Größen und Farben:
- [ ] Bis hinunter zu 568 × 320 Pixeln im Querformat verdecken in der Nahansicht weder Buttons noch
  Name oder Bedürfnis-Symbole eine Körperstelle aus Regel 19. Das gilt mit und ohne offene Auswahl
  und für Pferd und Pony, geprüft mit dem echten Layout, der Kamera aus STA-013a und den
  Bildschirm-Koordinaten der Körperstellen im Testhaken (Regel 36; Nachweis: Smoke
  stable-pet.spec.js bei 568 × 320).

Prüfzugang für Browser-Tests:
- [ ] Mit eingeschalteten Testhaken nennt der Stall zusätzlich die Lage jeder Körperstelle auf dem
  Bildschirm, an der ein Tipp genau diese Stelle trifft (Regel 36; Nachweis: Smoke
  stable-pet.spec.js).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 19, 20, 23, 36
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Oberfläche" (Zeiger, Testhaken und seine Felder), „Tests", „Umsetzungswellen und
  Datei-Ownership"
- Vorgänger: STA-016a (Stall-Bildschirm), STA-014b (Körperstellen-Treffer), STA-011
  (Pflege-Bewegung)
- Gleiche Welle: STA-013b, STA-014b
- Nachfolger: STA-018 bis STA-020 (nutzen `spots` im Testhaken)
- Herkunft: Teil b von STA-016 (Umplanung 2026-12-06)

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

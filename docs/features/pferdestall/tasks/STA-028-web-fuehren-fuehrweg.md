---
id: STA-028
title: Führen und Führweg – Reiterin zu Fuß, Halfter, Führstrick, Hof mit Führweg
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-024]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (Tablet zuerst, PC, Handy); der native Port (Branch `kmp-cmp`)
übernimmt die Regeln später.

Auslöser: zwei Wünsche von Zoe (2026-12-10): Trockenführen soll echte Bodenarbeit sein (die
Reiterin führt das Pferd, dafür braucht es ein Gelände), und auf dem Weg zum Reiten möchte sie
Halfter und Sattel selbst anlegen und das Pferd vom Stall zum Reitplatz führen. Das Konzept ist am
2026-12-10 geändert (Regeln 38 und 39 neu; 4, 6, 8, 9, 10, 12, 20, 22, 26, 28, 30, 32, 36, 37 geändert).
Die Umsetzung ist in drei Tickets geteilt: dieses Ticket baut die gemeinsame Grundlage (Führen,
Halfter, Führstrick, Hof mit Führweg, Kamera draußen, Budget) und setzt das Führen beim Abspritzen
und beim Einzug ein; [STA-029](STA-029-web-trockenfuehren-fuehrweg.md) führt beim Trockenführen
hinaus auf den Führweg; [STA-030](STA-030-web-fertigmachen-zum-reitplatz.md) bringt Fertigmachen
und das Führen zum Reitplatz.

Ist: Bei Trockenführen, Abspritzen und Einzug geht das Pferd allein mit der Kamera durch die
Stallgasse. Vor dem Eingang liegt ein kleiner Hof mit einer flachen Kulisse (Hügel, Bäume). Eine
Reiterin zu Fuß, ein Halfter und einen Führstrick gibt es nicht.

Technischer Plan: Mini-Spec
[STA-028 bis STA-030](../../../specs/pferdestall/STA-028-fuehren-und-fertigmachen.md)
(Abschnitte „Szene und Gelände", „Führerin", „Halfter und Führstrick", „Wege", „Kamera", „Abläufe",
„Leistung und Budget", „Testplan", „Umsetzungsreihenfolge").

## Ziel
Beim Abspritzen und beim Einzug führt die Reiterin das Pferd sichtbar am Halfter mit dem
Führstrick, wie im echten Stall. Durch den Eingang sieht das Kind den Hof mit dem Führweg; Gelände,
Reiterin, Halfter, Strick und Kamera draußen stehen für Trockenführen (STA-029) und das Führen zum
Reitplatz (STA-030) bereit.

## Scope
- In:
  - Reiterin zu Fuß (dieselbe Figur wie beim Reiten, Gehen, Hände am Strick), Halfter (Pferd und
    Pony), Führstrick; Halfter beim Abspritzen in der Box an und am Ende ab; beim Einzug trägt das
    Pferd es schon und es wird in der Box abgenommen.
  - Abspritzen und Einzug mit Reiterin; Weg, Blenden und Dauer beider Abläufe bleiben.
  - Hof und Führweg im Freien als Teil des Stalls: Runde um eine Rasen-Insel mit Baum, Weg zum Tor
    des Reitplatzes, Holzzaun, Wiese ohne Koppel-Merkmale, Bäume, Tor mit Zaun und Sand,
    Außenansicht des Gebäudes,
    Kulisse rundherum; ersetzt die flache Kulisse vor dem Eingang.
  - Kamera für draußen (schräg vorn auf der Seite der Reiterin) und Übergang am Eingang, geprüft
    an einem Testweg (Runde um die Rasen-Insel und Weg zum Tor), den der Testhaken der
    Prüf-Seite abfährt; STA-029 und STA-030 prüfen ihre Pläne erneut; andere Pferde sind aus, solange die Kamera draußen ist.
  - Sattelzeug in zwei Teilen (Sattel, Trense), damit STA-030 nur den Sattel zeigen kann.
  - Budget, Speicher und Prüf-Seite für den Außenbereich.
  - Satz im Springreiten-Trainer-Konzept: Nicht-Ziel „kein Gelände außerhalb des Reitplatzes"
    verweist auf den Führweg des Stalls (kein Reitgelände), mit Zeile unter „Auswirkungen auf den
    Springreiten-Trainer" im Stall-Konzept und Prüfung durch das Prüf-Skript der Stall-Doku.
- Out: Trockenführen auf dem Führweg (STA-029); Fertigmachen, Führen zum Reitplatz, Änderungen am
  Zustandsautomaten (STA-030); neue Geräusche (Konzept: keine); Messung am Tablet (STA-027).

## Design (SSoT)
Es gibt kein Design-Werkzeug. Maßgeblich sind diese Tabelle, das Konzept (Regeln 4, 38) und die
Mini-Spec.

| Ansicht/Zustand | Sichtbar | Hinweise |
| --- | --- | --- |
| Abspritzen läuft | Reiterin kommt durch die offene Tür in die Box an die linke Schulter, Halfter erscheint, sie führt das Pferd zum Waschplatz und zurück; Strick rechts unter dem Kinn, Ende in Schlaufen links | Halfter kräftig rot, Strick dunkelblau |
| Einzug läuft | Reiterin führt das neue Pferd mit Halfter vom Eingang der Gasse in seine Box, nimmt das Halfter ab und geht hinaus | Weg und Dauer wie bisher |
| Ende eines Ablaufs | Reiterin, Halfter und Strick sind nicht mehr zu sehen | |
| Gasse vor Box 1 oder 2, Blick zum Eingang | durch den Eingang: Hof, Führweg, Rasen-Insel mit Baum, Zaun, Wiese, Bäume, Kulisse; nirgends Hintergrund | keine Pferde und kein Futter draußen |

## Akzeptanzkriterien
- [ ] Beim Abspritzen und beim Einzug führt die Reiterin das Pferd: Sie geht links auf Höhe der
      Schulter, hält den Strick in der rechten Hand unter dem Kinn und das Ende in Schlaufen in der
      linken Hand; der Strick liegt nie um eine Hand und berührt nie den Boden (Regel 38;
      Nachweis: lead-figure- und lead-rope-Tests, Smoke stable-lead).
- [ ] Pferd und Reiterin gehen gemeinsam im Schritt; die Füße der Reiterin gleiten nicht und
      stehen nie im Boden, die Reiterin steht nie im Pferd, in einer Wand oder in einem Teil der
      Ausstattung (Regel 38; Nachweis: lead-figure-Tests, Wege-Tests).
- [ ] Dreht sich das Pferd auf der Stelle, dreht es sich von der Reiterin weg, wo der Weg es
      erlaubt (Regel 38; Nachweis: Wege-Tests).
- [ ] Beim Abspritzen legt die Reiterin das Halfter in der Box an und nimmt es am Ende in der Box
      ab; beim Einzug trägt das neue Pferd das Halfter schon und es wird in der Box abgenommen
      (Regeln 26 und 38; Nachweis: Ablauf-Tests).
- [ ] Der Einzug behält seinen Weg vom Eingang der Gasse in die Box und seine Dauer (Regel 38;
      Nachweis: Wege-Tests, Vergleich der Dauer vor und nach).
- [ ] Die Reiterin (Reitkleidung, Helm) ist nur während der Abläufe zu sehen: Sie kommt durch die
      Tür an die Schulter des Pferdes und geht am Ende hinaus, beim Einzug geht sie vom Eingang
      der Stallgasse an mit; für das Führen gibt es keine neuen Geräusche (Regel 38; Nachweis:
      Wege- und Ablauf-Tests, Smoke stable-lead).
- [ ] Nach dem Ende eines Ablaufs, nach „Zurück" bzw. Esc und nach einem Verlust der
      3D-Darstellung sind Reiterin, Halfter und Strick nicht mehr zu sehen, das Pferd steht in
      seiner Box (Regeln 10, 22 und 38; Nachweis: Ablauf-Tests, Smoke stable-lead).
- [ ] Das Halfter hat eine kräftige, gut erkennbare Farbe und sitzt bei Pferd und Pony am Kopf;
      die Reiterin ist bei Pferd und Pony gleich groß (Regeln 12 und 38; Nachweis: Halfter-Tests,
      Sicht-QA).
- [ ] Die Kamera zeigt Pferd und Reiterin zusammen, drinnen (Box, Gasse, Waschplatz, Einzug) wie
      draußen; draußen schaut sie von schräg vorn auf der Seite der Reiterin; das gilt in jeder
      Pose von Abspritzen, Einzug und dem Testweg draußen (Runde um die Rasen-Insel und Weg zum
      Tor, abgefahren vom Testhaken der Prüf-Seite) bei 1024 × 768 und 568 × 320 (Regel 38;
      Nachweis: Kamera-Tests, Smoke stable-lead).
- [ ] Durch den Eingang und auf dem Führweg sind Hof, Runde um eine Rasen-Insel mit Baum, Weg zum
      Tor des Reitplatzes, Holzzaun, Wiese, Bäume und Kulisse zu sehen, ohne Hintergrund; vom
      Reitplatz nur Tor, ein Stück Zaun und Sand (Regeln 4 und 38; Nachweis: Gelände-Tests, Smoke
      stable-lead, Sicht-QA).
- [ ] Das Sattelzeug lässt sich ohne Trense und Zügel zeigen; auf dem Reitplatz sieht das
      gesattelte Pferd aus wie bisher, mit Trense und Zügeln (Regeln 12 und 39; Nachweis:
      Sattelzeug-Tests ohne Trense, bestehende Reiter- und Sattelzeug-Tests).
- [ ] Draußen gibt es keine Pferde außer dem geführten, kein Futter, keine Tränke, kein Tor in die
      Wiese und kein Unterstand; der Hof wirkt nicht wie eine Weide (Regeln 4 und 38; Nachweis: Gelände-Tests, Sicht-QA).
- [ ] Mit Hof, Führweg, Reiterin, Halfter und Strick bleiben Dreiecke, Draw Calls und Speicher je
      Grafikstufe in den Grenzen der Mini-Spec, der Stall braucht nie mehr Speicher als der
      Reitplatz, und die Zahl der Shader-Programme steigt nicht (Regel 9; Nachweis:
      Budget-Tests, Smoke stable-lead, Prüf-Seite).
- [ ] Das Springreiten-Trainer-Konzept nennt beim Nicht-Ziel „kein Gelände außerhalb des
      Reitplatzes" den Führweg des Stalls als kein Reitgelände, und das Prüf-Skript der Stall-Doku
      prüft den Satz (Regel 38; Nachweis: Prüf-Skript der Stall-Doku und sein Test).

## Links
- Konzept: [Pferdestall](../concept.md), Regeln 4, 9, 10, 12, 22, 26, 38; Abschnitt „Recherche".
- Mini-Spec: [STA-028 bis STA-030](../../../specs/pferdestall/STA-028-fuehren-und-fertigmachen.md).
- Architektur: [Stall](../../../specs/pferdestall/architecture.md), „Stall-Szene", „Pferd",
  „Tests", „Umsetzungswellen" (Welle 8).
- Folgetickets: [STA-029](STA-029-web-trockenfuehren-fuehrweg.md),
  [STA-030](STA-030-web-fertigmachen-zum-reitplatz.md); Messung am Tablet:
  [STA-027](STA-027-web-messung-tablet.md).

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

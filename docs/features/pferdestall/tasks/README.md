# Pferdestall – Tickets

Konzept: [../concept.md](../concept.md) · Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md) · Abnahme am Tablet (Checkliste für Zoe): [../abnahme-zoe.md](../abnahme-zoe.md)

| ID | Titel | Status | Plattform | Priorität | Aufwand | Welle | hängt ab von |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [STA-001](STA-001-web-grundlagen.md) | Grundlagen – Boxen, Vorgaben, Putz-Stellen, Größen, Spielwerte, zwei neue Fellfarben | in-review | web | p1 | S | 0 | SRT-005 |
| [STA-002](STA-002-web-stall-fachlogik.md) | Stall-Fachlogik – Bedürfnisse, Pflege, Einzugs-Bedingungen, Bestand | in-review | web | p1 | L | 1 | STA-001 |
| [STA-003](STA-003-web-stall-navigation.md) | Stall-Navigation – Ansichten, Rückwege, Einstiegs-Reihenfolge | in-review | web | p1 | M | 1 | STA-001 |
| [STA-004](STA-004-web-engine-szenenwechsel.md) | Engine – Stall und Reitplatz nie gleichzeitig im Grafikspeicher | in-review | web | p1 | L | 1 | SRT-013, SRT-014, SRT-016, SRT-017 |
| [STA-005](STA-005-web-pferde-darstellung.md) | Pferde-Darstellung – geteilte Geometrie, ruhige Stufe, Pflege-Haken | in-review | web | p1 | M | 1 | SRT-017 |
| [STA-006](STA-006-web-stall-klang.md) | Stall-Klang – Pflege-Geräusche und Stall-Atmosphäre | in-review | web | p1 | M | 1 | SRT-006 |
| [STA-007](STA-007-web-spielstand-mehrere-pferde.md) | Spielstand – mehrere Pferde, Übernahme des bisherigen Pferdes, Fortschritt löschen | in-review | web | p1 | L | 2 | STA-002 |
| [STA-008](STA-008-web-reiteinheit.md) | Reiteinheit – Bedürfnisse entstehen durch Reiten, neue Pferde werden erkannt | in-review | web | p1 | M | 2 | STA-007 |
| [STA-009](STA-009-web-pony-koerperbau.md) | Pony – kleiner Körperbau mit Pony-Merkmalen | in-review | web | p1 | L | 2 | STA-001, STA-005, SRT-016, SRT-017 |
| [STA-010](STA-010-web-pflege-optik.md) | Pflege-Optik – Schmutz, Schweiß, nasses Fell, Decke, Sattel, Falbe | in-review | web | p1 | L | 2 | STA-001, STA-005, STA-009 |
| [STA-011](STA-011-web-pflege-bewegung.md) | Pflege-Bewegung – Fressen, Trinken, Hufe geben, Reaktionen | in-review | web | p1 | L | 4 | STA-005, STA-009, STA-010, STA-012, STA-013a |
| [STA-012](STA-012-web-stall-szene.md) | Stall-Szene – Stallgasse, 8 Boxen, Waschplatz | in-review | web | p1 | L | 2 | STA-001, STA-004, STA-005 |
| [STA-013a](STA-013a-web-stall-pferde-kamera.md) | Stall-Pferde und Kamera – Pferde in den Boxen, Gasse, Nahansicht, Satteln | in-review | web | p1 | L | 3 | STA-005, STA-009, STA-010, STA-012, STA-025b |
| [STA-013b](STA-013b-web-stall-ablaeufe.md) | Stall-Abläufe – Trockenführen, Abspritzen, Einzug; Ruhe-Haltung im Bild | in-review | web | p1 | M | 4 | STA-013a, STA-011 |
| [STA-014a](STA-014a-web-zeiger-box-treffer.md) | Zeiger und Box-Treffer – Box antippen, Zeiger-Fläche ohne Scrollen und Zoomen | in-review | web | p1 | S | 3 | STA-012, STA-013a |
| [STA-014b](STA-014b-web-koerperstellen-treffer.md) | Körperstellen-Treffer und Striche – Körperstellen, Maul, Tränke und Box treffen; Striche und Ziehen auswerten | in-review | web | p1 | M | 4 | STA-014a, STA-013b, STA-011 |
| [STA-015](STA-015-web-pony-reiten.md) | Pony beim Reiten – Abstände, Kamera und Reiter-Sicht passen zur Größe | in-review | web | p1 | M | 2 | STA-007, STA-008, STA-009 |
| [STA-016a](STA-016a-web-stall-bildschirm.md) | Stall-Bildschirm – „Stall" ersetzt „Mein Pferd": Gasse, Nahansicht, Streicheln per Button | in-review | web | p1 | L | 3 | STA-003, STA-004, STA-006, STA-007, STA-013a, STA-014a |
| [STA-016b](STA-016b-web-streicheln-hand.md) | Streicheln mit der Hand und Pflege-Rahmen – Hand am Zeiger, Auswahlen, vollständiger Pflege-Weg | in-review | web | p1 | L | 4 | STA-016a, STA-014b, STA-011 |
| [STA-017](STA-017-web-aussehen-name.md) | Aussehen/Name – Größe wählen, Vorgaben nach dem Einzug bestätigen | in-review | web | p1 | M | 3 | STA-016a, STA-009, STA-010 |
| [STA-018](STA-018-web-fuettern-traenken.md) | Füttern und Tränken – Heu, Wasser und Extras | in-review | web | p1 | M | 5 | STA-016b, STA-010, STA-011, STA-014b, STA-025b |
| [STA-019](STA-019-web-putzen.md) | Putzen – sechs Werkzeuge, Schmutz fällt ab | in-review | web | p1 | M | 5 | STA-016b, STA-010, STA-011, STA-014b, STA-025b |
| [STA-020](STA-020-web-box-nach-dem-ritt.md) | Box und Nach dem Ritt – Ausmisten, Einstreuen, Trockenführen, Abspritzen, Decke | in-review | web | p1 | L | 5 | STA-016b, STA-010, STA-011, STA-013b, STA-014b, STA-025b |
| [STA-021](STA-021-web-reiten-gewaehltes-pferd.md) | Reiten mit dem gewählten Pferd – Satteln, Wahl, „Zum Stall" | in-review | web | p1 | L | 3 | STA-016a, STA-013a, STA-008, STA-015, STA-010 |
| [STA-022a](STA-022a-web-einzug-ohne-animation.md) | Neue Pferde ziehen ein – ohne Animation; Fortschritt löschen | in-review | web | p1 | S | 3 | STA-016a, STA-017, STA-008 |
| [STA-022b](STA-022b-web-neue-pferde-ankuendigung.md) | Neue Pferde – Ankündigung, Einzug als Ablauf, Zeichen am Menü | in-review | web | p1 | M | 5 | STA-022a, STA-013b, STA-011, STA-018, STA-019, STA-020, STA-021 |
| [STA-023](STA-023-web-stall-tipps.md) | Stall-Tipps – eigener Abschnitt, ?-Button, Umschalter | in-review | web | p1 | M | 5 | STA-016a, SRT-012, STA-021, STA-022b |
| [STA-024](STA-024-web-abschluss.md) | Abschluss – Leistung, Speicher, Gesamt-Prüfung, Doku | in-review | web | p1 | M | 6 | STA-001, STA-002, STA-003, STA-004, STA-005, STA-006, STA-007, STA-008, STA-009, STA-010, STA-011, STA-012, STA-013a, STA-013b, STA-014a, STA-014b, STA-015, STA-016a, STA-016b, STA-017, STA-018, STA-019, STA-020, STA-021, STA-022a, STA-022b, STA-023, STA-025a, STA-025b |
| [STA-025a](STA-025a-web-asset-weg.md) | Asset-Weg für Texturen und Stil-Prüfpunkt – echte Material-Texturen im Stall | in-review | web | p1 | L | 3 | STA-012, STA-015 |
| [STA-025b](STA-025b-web-stall-details.md) | Stall-Details – Ausstattung und Licht – Stallgasse und Boxen wirken wie ein echter Stall | in-review | web | p1 | L | 3 | STA-012, STA-025a |
| [STA-026](STA-026-web-modell-pfad.md) | Modell-Pfad – freie 3D-Modelle im Stall laden | draft | web | p2 | L | – | STA-025b |
| [STA-027](STA-027-web-messung-tablet.md) | Messung am Tablet – Bildrate des Stalls auf einem echten Gerät | ready-for-dev | web | p1 | S | 7 | STA-024 |
| [STA-028](STA-028-web-fuehren-fuehrweg.md) | Führen und Führweg – Reiterin zu Fuß, Halfter, Führstrick, Hof mit Führweg | ready-for-dev | web | p1 | L | 8 | STA-024 |
| [STA-029](STA-029-web-trockenfuehren-fuehrweg.md) | Trockenführen auf dem Führweg – eine Runde draußen und zurück in die Box | ready-for-dev | web | p1 | M | 8 | STA-028 |
| [STA-030](STA-030-web-fertigmachen-zum-reitplatz.md) | Fertigmachen und zum Reitplatz führen – Halfter und Sattel anlegen, Pferd zum Tor führen | ready-for-dev | web | p1 | L | 8 | STA-028, STA-029 |
| [STA-031](STA-031-web-rundum-ansicht-putzen.md) | Rundum-Ansicht beim Putzen – um das Pferd herumgehen, ehrliche Rückmeldung „sauber" | ready-for-dev | web | p1 | L | 9 | STA-019, STA-024 |
| [STA-032a](STA-032a-web-kraftfutter-wirkung.md) | Kraftfutter-Wirkung – schneller laufen und sichtbar höher springen in der nächsten Reiteinheit, Hinweis und Merkmal | ready-for-dev | web | p1 | L | 10 | STA-030, STA-031 |
| [STA-032b](STA-032b-web-futterplatz.md) | Futterplatz – Pferd zum Futterplatz führen, Kraftfutter wählen, fressen, zurück in die Box | ready-for-dev | web | p1 | L | 10 | STA-032a, STA-029, STA-030 |
| [STA-033a](STA-033a-web-koppel-szene.md) | Koppel-Szene – Koppel hinter dem Stall, Paddock-Türen, grasende Pferde, Stufen und Budget, Vorversuch Wälzen | ready-for-dev | web | p1 | L | 11 | STA-032b, STA-031 |
| [STA-033b](STA-033b-web-koppel-orte.md) | Koppel-Orte – hinaus und herein von selbst und per Button, Koppel-Ansicht, Wege durch die Paddock-Tür, Speichern | ready-for-dev | web | p1 | L | 11 | STA-033a |
| [STA-033c](STA-033c-web-koppel-verhalten.md) | Koppel-Verhalten – dösen, wälzen, sich gegenseitig putzen, spielen und rennen | draft | web | p1 | L | 11 | STA-033b |
| [STA-033d](STA-033d-web-koppel-gestalten.md) | Koppel gestalten – Gras, Blumen, ausgetretene Stellen, Baum, Heuraufe, Salzleckstein, Holzzaun mit Tor, Hecken und Hügel | ready-for-dev | web | p2 | L | 11 | STA-033c |
| [STA-034](STA-034-web-messung-koppel.md) | Messung am Tablet – Bildrate mit 8 Pferden auf der Koppel | ready-for-dev | web | p1 | S | 12 | STA-027, STA-033c, STA-033d |

Reihenfolge (Wellen laut Architektur):

- Welle 0: STA-001.
- Welle 1 (parallel): STA-002, STA-003, STA-004, STA-005, STA-006.
- Welle 2: STA-007 → STA-008 → STA-015 (STA-015 braucht zusätzlich STA-009);
  STA-009 → STA-010; STA-012 parallel zu STA-009 und STA-010.
- Welle 3 (Release 2): STA-025a → STA-025b (vorgezogen) → STA-013a → STA-014a → STA-016a,
  dann STA-017 → STA-022a und parallel dazu STA-021. Reine Module von STA-013a und STA-014a
  dürfen früher beginnen (Architektur).
- Welle 4: STA-011 (nach STA-013a, parallel zu STA-014a erlaubt) → STA-013b → STA-014b →
  STA-016b. layout.js ändern nacheinander STA-013a, STA-011 und STA-013b.
- Welle 5: STA-018, STA-019, STA-020 parallel, dann STA-022b, dann STA-023.
- Welle 6: STA-024.
- Welle 7: STA-027 (Messung am Tablet, nach STA-024).
- Welle 8: STA-028 → STA-029 → STA-030 (Führen, Führweg, Fertigmachen; nach STA-024).
- Welle 9: STA-031 (Rundum-Ansicht beim Putzen, nach STA-019 und STA-024; nicht parallel zu Welle 8
  STA-028 bis STA-030, weil beide dieselben Dateien ändern; Nummer 8 ist für Führen vergeben).
- Welle 10: STA-032a → STA-032b (Futterplatz und Kraftfutter; Konzept-Änderung vom 2026-12-12,
  nach Welle 8 und 9).
- Welle 11: STA-033a → STA-033b → STA-033c (Koppel: Szene, Orte und Wege, Verhalten; nach
  Welle 10, nicht parallel, weil sie dieselben Dateien ändern; reine Module von STA-033c dürfen
  früher beginnen). STA-033c ist `draft`, bis der Vorversuch zu Liegen und Wälzen aus STA-033a
  vorliegt.
- Welle 11 (Nachtrag 2026-12-13): STA-033d (Koppel gestalten) nach STA-033c; ändert
  `layout.js`, `pasture-plan.js` und ggf. `outdoor-plan.js`, nicht die Bewegung der Herde.
- Welle 12: STA-034 (Messung der Koppel am Tablet, nach STA-027, STA-033c und STA-033d).
- Die Tickets der Wellen 10 bis 12 beschreiben den Stand nach den Wellen 8 und 9; nach deren
  Zusammenführen prüft der Koordinator Ist-Stand, Dateinamen und Abhängigkeiten noch einmal.
- Ohne Welle: STA-026 (Entwurf; wird geplant, sobald ein konkretes Modell feststeht).

Auslieferung (Umplanung 2026-12-06, Entscheidung des Users: Stall-Bildschirm vorziehen):
Zwischen-Release 1 (Wellen 0 bis 2, PR #10, in `main`), Release 2 „Stall ansehen, Pferd wählen
und reiten" (Welle 3, reduziertes Verhalten laut Architektur „Release 2 – reduziertes
Verhalten") und Release 3 (Wellen 4 bis 6: Pflege, neue Pferde mit Ankündigung, Tipps,
Abschluss). STA-013, STA-014, STA-016 und STA-022 sind dafür in Teil a (Release 2) und
Teil b (Release 3) geteilt.

Umsetzung je Ticket mit `/implement-feature <ID>`.

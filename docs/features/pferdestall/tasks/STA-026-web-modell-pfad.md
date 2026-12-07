---
id: STA-026
title: Modell-Pfad – freie 3D-Modelle im Stall laden
status: draft
platform: web
feature: docs/features/pferdestall/concept.md
priority: p2
depends_on: [STA-025b]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte).

Der Product Owner hat am 2026-12-06 freie 3D-Modelle und Texturen aus dem Internet erlaubt
(Architektur, Abschnitt „Freie Assets"). STA-025a nutzt davon nur Texturen (das frühere STA-025
ist seit Ticket-Review Runde 2 in STA-025a und STA-025b geteilt). Im Ticket-Review von
STA-025 (Runde 1) wurde der Modell-Pfad hierher verschoben: Die Planung hat 55 freie Modelle im
Stall gerendert, und ins Budget und in den Stil passte nur eine Schaufel („shovel01" aus „Low Poly
Tools", Squareish Design, CC0, 226 Dreiecke) statt einer prozeduralen mit etwa 20 Dreiecken. Für
dieses eine kleine Teil lohnt der Pfad nicht.

Dieses Ticket ist ein Entwurf. Es wird erst geplant (Ziel, Design, Akzeptanzkriterien, DoR), wenn
ein konkretes Modell feststeht, das sichtbar mehr bringt als seine prozedurale Form und in Budget
und Stil passt (Vergleichsbild prozedural gegen Modell in den festen Kameras aus STA-025a, gegen die prozedurale Schaufel aus STA-025b). Hebt
der Product Owner die Entscheidung bei der Abnahme von STA-025b auf, wird es vor Welle 4 geplant.

## Ziel
Freie 3D-Modelle kommen geprüft, verzeichnet und offline verfügbar in den Stall, ohne dass Budget,
Ersatz und Freigabe aus STA-025a aufweichen.

## Scope (vorläufig)
- In: alles, was die Architektur unter „Freie Assets" mit „ab STA-026" kennzeichnet:
  - Lader-Chunk mit `GLTFLoader` und `MeshoptDecoder` per dynamischem `import()` (etwa 70 KB roh,
    etwa 20 KB gzip) in `src/adapters/view3d/assets/gltf-assets.js`; reiner Helfer
    `toStableGeometry` (`stable-geometry.js`).
  - Reiner Helfer `scripts/assets/glb-stats.mjs` (`glbStats`) mit Tests; Modell-Zweig in
    `validateRegister`, `asset-files.test.js` (Dreiecke, keine Bilder, nur
    `EXT_meshopt_compression` und `KHR_mesh_quantization`), `stableAssetPlan` (Dreiecke als
    Konstanten, gegen das Register geprüft) und Smoke.
  - Pipeline-Schritt für Modelle (glTF-Transform 4.5.1, meshoptimizer) in `tools/asset-pipeline/`;
    `glb` in `globPatterns` von `vite.config.js` und in der Liste der erlaubten Dateien.
  - Mindestens ein Modell, das die Bedingung im Kontext erfüllt (Kandidat aus der Recherche: die
    Schaufel; nur, wenn das Vergleichsbild den Gewinn zeigt).
- Out: Modelle am Reitplatz; Pferde, Reiter und Decke bleiben prozedural.

## Links
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitt „Freie Assets"
- Vorgänger: [STA-025a](STA-025a-web-asset-weg.md) (Asset-Weg für Texturen, Budgets, feste
  Kameras), [STA-025b](STA-025b-web-stall-details.md) (prozedurale Schaufel, Ausstattung); Mini-Spec
  [../../../specs/pferdestall/STA-025-stall-details.md](../../../specs/pferdestall/STA-025-stall-details.md)
  (geprüfte Modell-Kandidaten)

## Definition of Ready
- [ ] Ziel klar, nutzersichtbares Ergebnis benannt (offen: konkretes Modell)
- [ ] Fachlichkeit geplant; UI designt oder "kein UI"
- [x] Zuordnung zu Feature/Konzept gesetzt und auflösbar
- [x] Ziel-Plattform gesetzt
- [x] Betroffene Produkt-Plattformen benannt
- [ ] Konzept verlinkt, kein Widerspruch zum dokumentierten Stand
- [ ] Akzeptanzkriterien einzeln prüfbar
- [ ] Abhängigkeiten benannt, passend zu depends_on
- [ ] Aufwand geschätzt

## Definition of Done
- [ ] Alle Akzeptanzkriterien erfüllt, mit Nachweis
- [ ] Quality Gates grün, Review ohne blocker/major
- [ ] Konzept/Doku nachgezogen
- [ ] PR/MR gemerged

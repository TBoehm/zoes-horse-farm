---
id: SRT-019
title: Immer die neueste Version – Wechsel am Hauptmenü, auch bei offenem Tab
status: in-review
platform: web
feature: docs/features/springreiten-trainer/concept.md
priority: p1
depends_on: [SRT-001, SRT-015]
effort: S
---
## Kontext
Betroffene Produkt-Plattformen: web.

Spieltest 2026-12-09 auf einem Pixel 9 Pro Fold: Das Spiel zeigte „Mein Pferd“ statt „Stall“, obwohl
die neue Version online war; Neuladen half nicht. Grund: Nach Regel 5 galt eine neue Version erst
nach dem Schließen aller Tabs, und mit vielen offenen Chrome-Tabs wurde der Tab nie geschlossen; das
Neuladen lieferte weiter den alten Precache. Entscheidung des Product Owners (2026-12-09): „Spieler
sollten immer die neuste Version bekommen, auch wenn der Tab offen ist.“

## Ziel
Ein Kind bekommt die neue Spielversion, ohne Tabs schließen zu müssen, und wird dabei nie mitten im
Ritt oder in einer Stall-Sequenz unterbrochen.

## Scope
- In: Regel 5 (geänderter Update-Teil): Suche nach einer neuen Version beim Start, bei Rückkehr zur
  Seite und alle 30 Minuten; Wechsel (Seite lädt einmal neu) am Hauptmenü; Schutz vor Neulade-Schleifen.
- Out: Hinweis „neue Version verfügbar“ oder Knopf (bleibt ohne); Änderung des Offline-Verhaltens;
  `skipWaiting`/`clientsClaim` im Worker (bleiben aus).

## Design (SSoT)
Kein UI. Spezifikation: `docs/specs/springreiten-trainer/architecture.md`, Abschnitt „Immer die
neueste Version“.

## Akzeptanzkriterien
- [x] Die App sucht nach dem Start, bei jeder Rückkehr der Seite in den Vordergrund und alle
  30 Minuten nach einer neuen Version; Fehler (offline, kein Service Worker) bleiben still.
  (Beleg: src/adapters/platform/app-update.test.js › app update: checking › registers with immediate
  start and checks once right after start / checks every time the page becomes visible again, not
  when it gets hidden / checks every 30 minutes while open and stops on destroy / does nothing and
  throws nothing before a registration exists or when the check fails; app update: environments
  without service worker)
- [x] Eine wartende neue Version wird sofort übernommen, wenn das Hauptmenü angezeigt wird, und bei
  offenem Tab ohne Schließen. (Beleg: app-update.test.js › applies immediately when a new version
  waits and the main menu is shown; tests/smoke/pwa.spec.js › a new version is applied at the main
  menu without closing the tab, save data is kept)
- [x] In jedem anderen Bildschirm (Ritt, Vorstart, Stall mit Sequenzen, Ergebnis, Namensabfrage,
  Einstellungen, Tipps, Parcours, Auszeichnungen) wird nicht gewechselt, sondern erst beim nächsten
  Hauptmenü. (Beleg: app-update.test.js › does not apply while the screen is … and applies at the
  next menu; never applies before the first screen is known; tests/smoke/pwa.spec.js › a new
  version waits during a ride and is applied at the next main menu)
- [x] Pro neuer Version genau ein Wechsel und ein Neuladen, keine Schleife. (Beleg: app-update.test.js
  › sends the switch only once per page load …; reloads once when the new worker controls the page …;
  swallows a failing switch)
- [x] Der Spielstand bleibt erhalten; nichts Ausstehendes geht beim Neuladen verloren (Speichern
  geschieht synchron bei jeder Änderung, Regel 45). (Beleg: tests/smoke/pwa.spec.js › a new version
  is applied at the main menu without closing the tab, save data is kept; Spec: Abschnitt „Immer die
  neueste Version“)
- [x] Der Start ohne Internet funktioniert unverändert. (Beleg: tests/smoke/pwa.spec.js › starts
  offline after the first load; opens the stable with all of its texture files offline on …)
- [x] Kein Hinweistext, kein Knopf; ein neuer Worker übernimmt eine Seite nie von selbst
  (`skipWaiting`/`clientsClaim` bleiben aus). (Beleg: app-update.test.js › does nothing at the menu
  when no new version waits; Konfiguration in vite.config.js, Smoke: das Warten während des Ritts)

## Links
Konzept Regeln 5, 45, 58; SRT-001; SRT-015 (Versionsanzeige).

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

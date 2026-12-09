# Projektregeln – Zoe's Horse Farm

Diese Regeln gelten für jede Änderung (auch für Subagents). Details:
`docs/specs/springreiten-trainer/architecture.md`.

## Arbeitsweise

- **Code immer auf Englisch:** Bezeichner, Kommentare, Testbeschreibungen (`describe`/`it`),
  Log- und Fehlermeldungen, Dateinamen. Nutzersichtbare Texte stehen nur in den i18n-Dateien
  (DE + EN). Ausnahme: statische Texte, die vor dem Start von JavaScript sichtbar sind
  (`index.html` meta description/noscript, PWA-Manifest), stehen zweisprachig direkt dort.
  Planungs-Dokumente (Konzept, Tickets, Specs) bleiben deutsch.
- **TDD:** Für Domain- und Application-Code zuerst einen fehlschlagenden Test schreiben, dann den
  minimalen Code, dann aufräumen (Red → Green → Refactor). Kein neuer Domain-/Application-Code ohne
  Test. Adapter (three.js, DOM, WebAudio, Storage) werden über reine Hilfsfunktionen (mit Tests) und
  den Browser-Smoke-Test abgesichert.
- **Browser-Tests sind die Ausnahme** (Entscheidung des Users 2026-12-08): Ein Smoke-/UI-Test
  (`tests/smoke/`) entsteht nur für das, was nachweislich kein Unit-Test abdecken kann: das echte
  WebGL-Bild, Layout und Geometrie im echten Browser, echte Eingabegeräte (Pointer, Touch,
  Tastatur-Fokus), das Zusammenspiel mehrerer Bildschirme und Speichern/Neuladen im Browser. Alles
  andere (Regeln, Zustände, Abläufe, Texte, Grenzwerte, reine Berechnungen von Adaptern) prüfen
  Unit-Tests (Vitest, bei DOM mit jsdom). Jeder Smoke-Test nennt im Kommentar kurz, warum ein
  Unit-Test nicht reicht. Ein Smoke-Test, den ein Unit-Test vollständig abdeckt, wird gestrichen.
- **Erst recherchieren, dann bauen:** Bewährte Lösungen, Bibliotheken und reale Kennwerte (Reitsport,
  three.js-Praxis) suchen, bevor etwas selbst erfunden wird.
- **Modelle:** Umsetzung durch Sonnet-Agents, Reviews und Koordination durch Opus.

## Clean Architecture (Abhängigkeiten zeigen nur nach innen)

```
src/shared/       reine Helfer ohne Seiteneffekte (Event-Emitter, Mathe); importiert nur shared.
src/domain/       reine Fachlogik: Reit-/Sprung-Simulation, Parcours & Wertung, Fortschritt &
                  Auszeichnungen, Pferd (Name, Aussehen), Stall (Boxen, Bedürfnisse, Pflege, Einzug).
                  Kein three.js, kein DOM, kein Storage, kein Date.now()/Math.random() direkt
                  (Zeit/Zufall werden injiziert).
src/application/  Anwendungsfälle: Ritt-Sitzung (frei/Parcours), Fortschritt speichern, Einstellungen,
                  Stall (Pflege, Einzug, Reiteinheit). Orchestriert Domain über Ports (Interfaces als
                  Parameter: store, clock, rng, sound). Kein three.js, kein DOM.
src/adapters/     Technik: ui/ (Bildschirme, App-Rahmen, DOM, Stall-Bildschirm), view3d/ (three.js,
                  Reitplatz und Stall als Szenen der Engine), input/ (Tastatur, Touch), audio/
                  (WebAudio), storage/ (localStorage), platform/ (PWA, WebGL, Touch-Modus, Prüf-Seite
                  des Stalls).
src/main.js       Composition Root: verdrahtet alles, sonst keine Logik.
```

- `domain` importiert nur `domain`. `application` importiert `domain` und `application`. Jede
  Schicht darf zusätzlich `shared` importieren.
  `adapters` dürfen alles Innere importieren, aber nicht `main.js`. ESLint erzwingt das
  (`no-restricted-imports`).
- UI-Bildschirme enthalten keine Fachregeln (Wertung, Freischaltung, Auszeichnungen,
  Sprungentscheidung) – sie rufen Application-Code auf und zeigen dessen Zustand an.
- Spielwerte nur in `src/domain/sim/tuning.js`.
- Stall: Regeln in `docs/features/pferdestall/concept.md`, Verträge in
  `docs/specs/pferdestall/architecture.md`. `npm run check:stable-docs` prüft die Doku des Stalls
  (Abgleich mit dem SRT-Konzept, Ticket-Stände, keine Benachrichtigungen im Code).

## Gates

`npm run lint`, `npm run format:check`, `npm test`, `npm run build`, Smoke (lokal
`npm run smoke:local`, in CI `npm run smoke`) – Befehle siehe README. Nach jedem
Implementierungsschritt (jedes Agent-Ergebnis) laufen mindestens Lint, Format-Check und Unit-Tests
über das ganze Repo; vor jedem Commit alle fünf, der Smoke im Umfang unten. Kein Commit mit rotem
Gate, auch kein WIP-Commit mit kaputtem Build.

Umfang des Smoke-Gates (Entscheidung des Users 2026-12-08, weil der ganze Smoke lokal ohne GPU
30–45 Minuten dauert):

- In den Korrekturrunden eines Tickets läuft lokal nur der Smoke der Specs, die das Ticket anlegt
  oder ändert (z. B. `npm run smoke:local -- tests/smoke/stable-pet.spec.js`). Lint, Format-Check,
  Unit-Tests und Build laufen weiter über das ganze Repo.
- Vor dem Zusammenführen in den Entwicklungszweig läuft lokal der ganze Smoke ohne
  Geräte-Varianten (`npm run smoke:local`).
- Geräte-Varianten (Smartphone-Ansichten, Tag `@variant`) laufen lokal nicht, sondern nur in der
  CI auf GitHub (Pull Request und Deploy). Neue Smoke-Tests für Smartphone-Ansichten bekommen das
  Tag `@variant`; Tablet und PC (Maus) bleiben ohne Tag.
- Das ist die Projekt-Ausnahme zu „Der lokale Lauf ist ein Superset der CI" im Skill
  `implement-feature` (Schritt 6).

Nach den Gates prüft immer ein frischer Opus-QA-Agent den gesamten Diff gegen alle Regeln dieser
Datei und die globalen Regeln des Users (Englisch, Schichten, TDD, Stil). Verstöße sind `major`;
erst bei 0 blocker/major ist ein Schritt fertig.

Begrenzung der Prüfschleife (Entscheidung des Users 2026-12-06):

- Höchstens 3 Review-Runden je Ticket. Bleiben danach blocker/major offen, entscheidet der
  Koordinator (beheben, als offenen Punkt ins Ticket, oder eigenes Ticket); die Entscheidung steht
  datiert im Ticket.
- Nur blocker und major blockieren, auch bei der Optik. `medium` und kleiner, Geschmacksfragen und
  optische Feinheiten kommen als Liste unter „Offene Punkte" ins Ticket. Die Abnahme der Optik
  macht Zoe am echten Gerät.
- Nachweise: Im Ticket nennt jedes Akzeptanzkriterium den Test, Smoke oder das Prüf-Skript, das es
  belegt. Gemessene Zahlen stehen nur im Anhang der Mini-Spec oder im PR, nicht im Ticket-Text.

Zielgerät (Entscheidung des Users 2026-12-07):

- Optimiert wird für das Tablet. Bestehende Smartphone-Smoke-Tests bleiben, solange sie grün sind.
- Befunde, die nur das Smartphone betreffen und `medium` oder kleiner sind, dürfen nebenbei behoben
  werden, lösen aber allein keine neue QA-/Review-Runde aus; sonst stehen sie unter „Offene Punkte".

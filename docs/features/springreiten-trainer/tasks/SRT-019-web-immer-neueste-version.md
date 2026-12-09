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
  (Nachweis: src/adapters/platform/app-update.test.js › app update: checking › registers after the load
  event (not immediately) and checks once when the registration arrives / checks every time the page becomes visible again, not
  when it gets hidden / checks every 30 minutes while open and stops on destroy / does nothing and
  throws nothing before a registration exists or when the check fails; app update: environments
  without service worker)
- [x] Eine wartende neue Version wird sofort übernommen, wenn das Hauptmenü angezeigt wird, und bei
  offenem Tab ohne Schließen. (Nachweis: app-update.test.js › applies immediately when a new version
  waits and the main menu is shown; tests/smoke/pwa.spec.js › a new version is applied at the main
  menu without closing the tab, save data is kept)
- [x] In jedem anderen Bildschirm (Ritt, Vorstart, Stall mit Sequenzen, Ergebnis, Namensabfrage,
  Einstellungen, Tipps, Parcours, Auszeichnungen) wird nicht gewechselt, sondern erst beim nächsten
  Hauptmenü. (Nachweis: app-update.test.js › does not apply while the screen is … and applies at the
  next menu; never applies before the first screen is known; tests/smoke/pwa.spec.js › a new
  version waits during a ride and is applied at the next main menu)
- [x] Pro neuer Version genau ein Wechsel und ein Neuladen, keine Schleife: je Seitenladung ein
  Wechsel, und innerhalb von 2 Minuten nach einem Update-Neuladen dieses Tabs (sessionStorage) kein
  weiterer. (Nachweis: app-update.test.js › sends the switch only once per page load …; reloads once
  when the new worker controls the page …; swallows a failing switch; app update: loop guard across
  page loads)
- [x] Mehrere Tabs: Ein Tab im Ritt oder in einer Stall-Sequenz wird nicht neu geladen, wenn ein
  anderer Tab wechselt; er lädt erst an seinem nächsten Hauptmenü neu. Ein Tab ohne
  steuernden Worker (erster Besuch) wechselt ebenfalls, sobald der neue Worker aktiv ist.
  (Nachweis: app-update.test.js › does not reload on the new worker while not at the menu; reloads at
  the next menu (once); app update: page without a controlling worker; app update: controller
  change of a controlled page; tests/smoke/pwa.spec.js › a
  second tab in a ride is not reloaded by the switch of the first and follows at its menu)
- [x] Ein Startfehler (Fehlerhinweis statt App) und der Hinweis „kein 3D“ verhindern den Wechsel
  nicht. (Nachweis: src/main.test.js › start error › shows the error notice and still lets a waiting
  version be applied at once; src/main.test.js › reports the notice as a safe screen, so a waiting
  version may be applied)
- [x] Der Spielstand bleibt erhalten; nichts Ausstehendes geht beim Neuladen verloren (Speichern
  geschieht synchron bei jeder Änderung, Regel 45). (Nachweis: tests/smoke/pwa.spec.js › a new version
  is applied at the main menu without closing the tab, save data is kept; Spec: Abschnitt „Immer die
  neueste Version“)
- [x] Der Start ohne Internet funktioniert unverändert. (Nachweis: tests/smoke/pwa.spec.js › starts
  offline after the first load; opens the stable with all of its texture files offline on low / medium / high)
- [x] Kein Hinweistext, kein Knopf; ein neuer Worker übernimmt eine Seite nie von selbst
  (`skipWaiting`/`clientsClaim` bleiben aus). (Nachweis: app-update.test.js › does nothing at the menu
  when no new version waits; vite.config.js (`skipWaiting: false`, `clientsClaim: false`,
  `registerType: 'prompt'`); tests/smoke/pwa.spec.js › a new version waits during a ride and is
  applied at the next main menu: wartet bis zum Menü, weil der Worker nicht selbst übernimmt)

## Offene Punkte
- ~~2026-12-09, Einführung: Spieler, die die Version vor SRT-019 gerade offen haben, führen diese
  Logik nicht aus. Sie bekommen die Version mit SRT-019 erst, nachdem sie einmal alle Tabs bzw. die
  Startbildschirm-App geschlossen haben; danach laufen Updates automatisch.~~ überholt 2026-12-09 (alter Code kann nachträglich nicht geändert werden; die Einführung ist bekannt)
- ~~2026-12-09: Ein Browser-Test für den ersten Besuch (Version B im freien Ritt gefunden, erst am
  Menü sichtbar) steht noch aus; die Einheitstests decken den Ablauf mit einem nachgebauten Worker ab.~~ erledigt 2026-12-09 (Nachweis: `tests/smoke/pwa.spec.js` „a first visit finds version B during a ride and switches only at the next main menu“, echter Service Worker).
- 2026-12-09 (QA Runde 3, medium): Mehrere Tabs auf verschiedenen Versionen schreiben denselben
  Spielstand. Ein alter Tab im Ritt kann mit seinem Stand im Speicher einen Abschnitt überschreiben,
  den der neue Tab schon im neuen Format gespeichert hat. Offen, wie damit umzugehen ist (z. B.
  Formatänderungen eine Version lang für alten Code lesbar halten); bis dahin bewusst hingenommen.
  Stand 2026-12-09 (Product Owner): → eigenes Ticket [SRT-020](SRT-020-web-spielstand-versionen.md); nicht Teil dieses Tickets.
- ~~2026-12-09 (QA Runde 3, minor): Kommt `onNeedRefresh` vor `onRegisteredSW` in einem Tab ohne
  steuernden Worker, der schon am Menü ist, beobachtet niemand den Worker (praktisch nur nach einem
  harten Neuladen, dann läuft schon neuer Code). Einige Wächter der Worker-Beobachtung
  (Doppel-Beobachtung, Abmelden des Listeners) sind nicht einzeln durch Tests abgesichert.~~ erledigt 2026-12-09 (Nachweis: `app-update.js` beobachtet den Worker auch, wenn die Registrierung erst nach `onNeedRefresh` kommt; `app-update.test.js` „watches the worker found when the registration arrives after the refresh signal“, „watches the same worker only once, however often it is reported“, „removes its listener from the worker once the worker is activated“).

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

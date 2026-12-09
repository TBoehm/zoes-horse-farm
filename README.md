# Zoe's Horse Farm

Ein Springreit-Spiel für Kinder im Browser (three.js), statisch auf GitHub Pages, offline-fähig.
Alle Grafiken und Klänge entstehen zur Laufzeit; einzige Datei-Grafik ist das selbst gezeichnete
App-Icon (`public/icon.svg`, PNGs werden beim Build erzeugt).

**Spielen:** <https://tboehm.github.io/zoes-horse-farm/> (wird nach jedem Merge auf `main` neu
veröffentlicht, sobald alle Gates grün sind)

- Konzept: [docs/features/springreiten-trainer/concept.md](docs/features/springreiten-trainer/concept.md)
- Tickets: [docs/features/springreiten-trainer/tasks/](docs/features/springreiten-trainer/tasks/README.md)
- Technische Spec: [docs/specs/springreiten-trainer/architecture.md](docs/specs/springreiten-trainer/architecture.md)
- Stall (Pferdestall): [Konzept](docs/features/pferdestall/concept.md),
  [Tickets](docs/features/pferdestall/tasks/README.md),
  [Architektur](docs/specs/pferdestall/architecture.md)

## Entwicklung

Voraussetzung: Node.js 22.x ab 22.22.2, 24.x ab 24.15.0 oder 26+ (die CI nutzt Node.js 22).

```bash
npm ci
npm run dev        # Entwicklungs-Server
npm run build      # Produktions-Build nach dist/
npm run preview    # gebauten Stand unter http://localhost:4173 ansehen
```

Entwickler-Demoseiten (nicht ausgeliefert) laufen über den Dev-Server unter `/dev/*.html`.

Test-Hook für Browser-Tests: Mit `?testhooks` in der URL (z. B. `http://localhost:4173/?testhooks`)
stellt die App `window.__zhfTest` bereit (aktueller Bildschirm, Zustand des laufenden Rittes, Speicher,
Audio-Zustand; dazu als Aktionen `go(screen, params)` zum Springen auf einen Bildschirm,
`loseContext()` /
`restoreContext()` für einen simulierten Grafikverlust und `setFrameFeed({ dt, repeat })`, das der
Grafik-Automatik eingespeiste Bildzeiten statt der echten liefert; `&gpubudget=MB` setzt die
Grafikspeicher-Grenze für Tests). Ohne den Parameter existiert der Hook nicht. Die Smoke-Tests (`tests/smoke/`) nutzen ihn und warten auf
Zustände statt auf feste Zeiten, weil der Software-Renderer in CI langsam ist (wenige fps).
Beim ersten Start zeigt die App nach der Frage nach dem Pferdenamen die Bedienungs-Tipps (Tastatur
oder Touch, auch im Hauptmenü und im Pausemenü wieder aufrufbar); die Smoke-Hilfen (`openMenu`,
`openGame`) überspringen beides, ein übergebener Spielstand gilt als „Tipps gesehen“.

## Auf echten Geräten testen

Mit `?debug` in der URL (z. B. `http://<rechner>:4173/?debug`, auf dem Handy oder Tablet über die
Adresse des Rechners im selben WLAN) zeigt der Ritt unter der fps-Zeile eine Diagnose-Box. Sie
aktualisiert sich etwa zweimal pro Sekunde und zeigt: GPU-Name, Grafikstufe (mit „Auto“, wenn die
Automatik an ist), Pixel-Ratio von Gerät und Renderer, Größe der Zeichenfläche (Buffer), größte
Textur, Antialiasing, die geschätzte GPU-Speicher-Nutzung gegen das Budget (mit Hinweis, wenn
Auflösung, Schatten oder Umgebung dafür verkleinert wurden), die Zahl der Grafik-Verluste und
-Wiederherstellungen (mit Sekunden seit Seitenstart), den letzten Absturz (Stufe, Dauer, Zeit), die
gesperrten Stufen, die wegen Ruckelns verlassenen Stufen, den Grund des letzten automatischen
Stufenwechsels (hoch/runter bei so vielen fps, Grafik verloren, Absturz) und die letzten Fehler. Damit
lässt sich nachvollziehen, warum das Spiel auf einem Gerät eine niedrigere Stufe nimmt, wieder
hochstuft oder die Grafik verliert. Die Automatik beginnt beim ersten Start bei „Niedrig“ und stuft
beim Reiten selbst hoch, wenn das Gerät genug Reserve zeigt. Ein Grafik-Verlust im Hintergrund (App-Wechsel) oder kurz nach der Rückkehr zählt nicht
als Überlastung. Ohne `?debug` gibt es die Box nicht. Alles Weitere zur Box steht in der
[technischen Spec](docs/specs/springreiten-trainer/architecture.md) (Abschnitt „Diagnose-Box“).

### Der Stall auf dem Gerät

Die Prüf-Seite des Stalls zeigt den Stall mit einem festen Beispiel-Bestand (8 belegte Boxen, Pferde
und Ponys, alle sieben Fellfarben) und fährt eine feste Tour. Sie braucht den Test-Hook:

```
http://<rechner>:4173/?testhooks&harness=stable&level=low|medium|high[&stepwise][&shot=<kamera>]
```

- `level` wählt die Grafikstufe (gespeichert als manuelle Stufe; danach in den Einstellungen wieder
  „Automatisch“ wählen).
- Die Tour geht durch die Gasse (Box 1 bis 8), die Nahansicht von Pferd und Pony, Satteln, Putzen
  (alle sechs Werkzeuge), Trockenführen, Abspritzen, Einzug und den ganzen Bestand. Mit `stepwise`
  wartet sie auf das Dokument-Ereignis `zhf-harness-next` vor jedem Schritt (so fahren die Smoke-Tests
  sie).
- Je Schritt steht oben links unter der fps-Zeile eine Messzeile: Bildrate, Bildzeit, Draw Calls,
  Dreiecke, geschätzter Grafikspeicher des Stalls und der Reitplatz auf derselben Stufe zum Vergleich.
  Nach jeder Runde erscheint darunter die Liste aller Schritte; dieselben Werte stehen im Attribut
  `data-state` (aktueller Schritt) und `data-summary` (letzte Runde) des Elements `.stable-harness`.
  So lässt sich ein Messprotokoll am Tablet ablesen (Soll: im Mittel mindestens 50 fps auf der beim
  Reiten automatisch erreichten Stufe).
- Mit `shot=aisle|boxes|wash|entrance|close-2|close-3|close-6` hält die Seite eine feste Kamera und
  misst nacheinander das Messbild A (kein Pferd, keine Effekte: Dreiecke), B (Effekte: Draw Calls),
  die Shader-Programme und das Bild mit Bestand; das Ergebnis steht als JSON im Attribut `data-shot`.

## Quality Gates

Dieselben Befehle wie in GitHub Actions (`.github/workflows/ci.yml`):

| Gate         | Befehl                                                                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Lint         | `npm run lint`                                                                                                                             |
| Format check | `npm run format:check` (beheben: `npm run format`)                                                                                         |
| Unit tests   | `npm test`                                                                                                                                 |
| Build        | `npm run build`                                                                                                                            |
| Smoke        | `npm run smoke` (nach `npm run build`; Browser einmalig: `npx playwright install chromium`)                                                |
| Stall-Doku   | `npm run check:stable-docs` (Abgleich der beiden Konzepte, Tickets, Durchstreichungen in den Tickets, Code-Suche; läuft auch im Unit-Test) |

Alles am Stück: `npm run qa` (entspricht dem CI-Umfang). Lokal reicht `npm run smoke:local`: Es lässt die Geräte-Varianten
(Smartphone-Ansichten, Tag `@variant`) weg, die nur in CI laufen. `npm run smoke` nimmt alles mit.
Der Smoke-Test läuft nur in Chromium (lokal und in CI); die
Grafik-Specs (`tests/smoke/graphics*.spec.js`) sind bewusst klein gehalten und prüfen nur das
Zusammenspiel im echten Browser, die Regeln dahinter sind Unit-Tests. Ein bereits installiertes
Chromium lässt sich mit `PW_CHROMIUM_PATH=/pfad/zu/chrome` nutzen. Andere Browser sind für
Einzelversuche möglich (`SMOKE_BROWSERS=firefox npm run smoke`), laufen aber nicht in CI.

## CI/CD

- **Pull Request:** Lint, Format check, Unit tests, Build und Smoke (Chromium, mit allen
  Geräte-Varianten) laufen als eigene Checks (`ci.yml`). Der Smoke läuft in drei parallelen Teilen
  („Smoke part 1/3" bis „3/3", aufgeteilt nach Spec-Dateien); der Check „Smoke (chromium)" ist nur
  grün, wenn alle drei Teile grün sind.
- **Merge auf main:** `deploy.yml` führt alle Gates erneut aus; nur wenn alle grün sind, wird
  `dist/` auf GitHub Pages veröffentlicht (Job „Deploy to GitHub Pages" hängt von allen Gates ab).

### Einmalige Einrichtung (Repo-Inhaberin / Repo-Inhaber)

1. **Pages-Quelle:** Settings → Pages → Build and deployment → Source: **GitHub Actions**.
2. **Branch-Schutz für `main`:** Settings → Branches → Regel für `main` mit „Require status checks
   to pass" und diesen Pflicht-Checks: `Lint`, `Format check`, `Unit tests`, `Build`,
   `Smoke (chromium)`.

Beides erledigt auch das Skript (idempotent, mit Vorschau):

```bash
./scripts/github-setup.sh --dry-run   # zeigt, was passieren würde
./scripts/github-setup.sh             # richtet Pages und Branch-Schutz ein (gh CLI, Admin-Rechte)
```

## Speicherstand

Der Fortschritt liegt im `localStorage` des Browsers (Schlüssel `zoes-horse-farm.save`). Unbekannte
Bereiche bleiben beim Speichern erhalten, damit spätere Spielbereiche eigene Daten ergänzen können.
Seit dem Stall hat der Speicherstand die Version 2: Er hält die Pferde (Name, Größe, Aussehen, offene
Bedürfnisse, Putz-Fortschritt, Box-Zustand, Decke) und den Zustand des Stalls (gewähltes Pferd,
Versorgt-Zähler, erfüllte Einzugs-Bedingungen). Ein Spielstand der Version 1 wird beim Laden
migriert: Das bisherige Pferd wird das Startpferd in Box 1. „Fortschritt löschen“ lässt nur das
Startpferd stehen.
Bekannte Grenze: Safari kann Daten nach längerer Nichtnutzung löschen (nicht bei Nutzung über den
Startbildschirm).

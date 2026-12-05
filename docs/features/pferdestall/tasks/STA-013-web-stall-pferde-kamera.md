---
id: STA-013
title: Stall-Pferde, Kamera und Abläufe – Gasse, Nahansicht, Trockenführen, Abspritzen, Einzug
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-005, STA-012]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Konzept „Pferdestall" (freigegeben 2026-12-05). Welle 2 laut Architektur (PR
„Grundlagen"). Für das Kind noch unsichtbar: Der Stall ist erst mit STA-016 über das Hauptmenü
erreichbar.

Ist: STA-012 liefert die leere Stall-Szene (Stallgasse, 8 Boxen, Waschplatz). STA-005 liefert Pferde
mit geteilter Geometrie, ruhiger Stufe und leeren Pflege-Haken. Im Stall stehen noch keine Pferde,
es gibt keine Stall-Kamera und keine Abläufe.

Soll: Der Stall zeigt den Bestand als Pferde in ihren Boxen. Eine Kamera gleitet durch Gasse und
Nahansicht. Trockenführen, Abspritzen, Einzug und Satteln laufen als kurze Abläufe von selbst.
Geprüft wird über eine Prüf-Seite mit fester Tour, weil die Bedienung erst mit STA-016 kommt.

Gleiche Welle, parallel: STA-009 (Pony-Körperbau), STA-010 (Pflege-Optik) und STA-011
(Pflege-Bewegung) füllen ihre eigenen Module. Dieses Ticket gibt Größe und Pflege-Zustand aus dem
Bestand an die Haken aus STA-005 weiter. Die Akzeptanzkriterien zum Pony und zu den Zeichen offener
Bedürfnisse sind an diesen Vorgaben und an den Kamera-Berechnungen prüfbar. Im Bild sichtbar werden
sie mit STA-009 bis STA-011 (gemeinsamer PR).

## Ziel
Jedes Pferd steht sichtbar in seiner Box, die Kamera gleitet weich durch Gasse und Nahansicht, und
Trockenführen, Abspritzen und Einzug laufen als kurze Abläufe von selbst ab.

## Scope
- In: Regel 4 (Pferd sichtbar in jeder belegten Box; Kamera für Gasse und Nahansicht), Regel 9
  (welche Pferde voll und welche ruhig und vereinfacht dargestellt sind; Obergrenzen und
  Speicher-Abschätzung aus STA-012 mit acht Pferden einhalten), Regel 15 (welche Pferde Zeichen
  offener Bedürfnisse zeigen), Regel 22 (Abläufe Trockenführen und Abspritzen, vorzeitiges Ende),
  Regel 26 (Einzug als Ablauf), Regel 28 (Satteln als Ablauf), Regel 36 (Pferd im freien Bereich der
  Nahansicht). Dazu nur für die Darstellung: Regel 5 (freie Box ohne Pferd), Regel 6 (Pferd groß in
  der Nahansicht).
- In, Module laut Architektur (`src/adapters/view3d/stable/`): `stable-horses.js`,
  `stable-camera.js` (rein), `walk-path.js` (rein), `sequences.js`; an der Stall-Szene `setRoster`,
  `setFocus`, `onSettled`, `horse`, `play`, `burst`, `anchors`, `project`. Die Stufen-Regel
  `stable-lod.js` aus STA-005 wird hier angewendet.
- In: Prüf-Seite `?testhooks&harness=stable&level=…` (`src/adapters/platform/render-harness.js`) mit
  fester Tour für Sicht-Prüfung und spätere Messung am Gerät.
- Out: Bedienung, Buttons, Tastatur und Box-Schilder (STA-016 und folgende).
- Out: Treffer-Erkennung für Zeiger (STA-014).
- Out: Pony-Körperbau (STA-009). Aussehen von Schmutz, Schweiß, nassem Fell, Decke, Sattel und Zaum
  (STA-010). Bewegungen beim Fressen, Trinken und Reagieren, auch die Freude beim Einzug (STA-011).
- Out: Wann ein Ablauf startet, wann „verschwitzt" erfüllt ist, wann die Decke abgenommen wird, und
  die Geräusche dazu (STA-002, STA-006, STA-020).
- Out: Wann ein Einzug stattfindet, seine Reihenfolge und Ankündigung (STA-003, STA-022). Wann
  gesattelt wird (STA-021).
- Out: Zustand der Box in der Szene und die Speicher-Abschätzung selbst (STA-012). Stall und
  Reitplatz nie gleichzeitig im Grafikspeicher (STA-004).
- Out: Messwerte auf der Prüf-Seite und Messung am Gerät mit mindestens 50 fps (STA-024).

## Design (SSoT)
Kein UI. Das Ticket liefert nur 3D-Darstellung, Kamera und Abläufe; maßgeblich sind Layout,
Stufen-Tabelle, Kamera-Vorgaben und Abläufe im Abschnitt „3D" der Architektur.

## Akzeptanzkriterien
Pferde in den Boxen:
- [ ] In jeder belegten Box steht das Pferd dieser Box sichtbar, mit seiner Größe, seiner Fellfarbe
  und seinem Kopfabzeichen; in einer freien Box steht kein Pferd (Regeln 4, 5).
- [ ] Ändert sich der Bestand bei offenem Stall (ein Pferd zieht ein; Größe, Fellfarbe oder
  Abzeichen eines Pferdes ändern sich), zeigt die betroffene Box sofort den neuen Stand; die übrigen
  Pferde bleiben unverändert stehen (Regel 4).

Kamera:
- [ ] In der Gasse steht die Kamera in der Stallgasse vor der gewählten Box und zeigt deren Front;
  das gilt für belegte und freie Boxen (Regel 4).
- [ ] Beim Wechsel zu einer anderen Box gleitet die Kamera in einer weichen Fahrt dorthin (kein
  harter Schnitt), auch zu freien Boxen und auch über mehrere Boxen hinweg (Regel 4).
- [ ] Wird die Nahansicht einer belegten Box verlangt, gleitet die Kamera zu dieser Box und endet in
  der Nahansicht, auch wenn sie vorher vor einer anderen Box stand; der Weg zurück in die Gasse ist
  ebenfalls eine weiche Fahrt (Regel 4).
- [ ] Bei keiner Fahrt fährt die Kamera durch Boxwände, Gitter, Türen oder Pferde (Regel 4).
- [ ] Kommt ein neues Ziel, während die Kamera noch fährt (schnelle Folge von Pfeilen), fährt sie
  von ihrer aktuellen Stelle aus weich weiter, ohne Sprung im Bild, und endet vor der zuletzt
  gewählten Box (Regel 4).
- [ ] Ist am Gerät „reduzierte Bewegung" eingestellt, sind die Kamerafahrten sehr kurz; die Kamera
  endet an derselben Stelle wie sonst (Regel 4).
- [ ] In der Nahansicht ist das Pferd größer im Bild als in der Gasse. Die Kamera wählt den
  Ausschnitt so, dass alle Körperstellen aus Regel 19, das Maul, die Tränke und der Boden der Box in
  dem freien Bereich liegen, den die Oberfläche vorgibt, ohne dass das Pferd gedreht werden muss.
  Das gilt für Pferd und Pony und bis hinunter zu 568 × 320 Pixeln im Querformat (Regeln 6, 36).

Darstellungs-Stufen:
- [ ] Auf „Niedrig" und „Mittel" ist nur das Pferd voll dargestellt und animiert, vor dessen Box die
  Kamera steht bzw. dessen Nahansicht offen ist; alle übrigen Pferde stehen ruhig und vereinfacht in
  ihren Boxen (Regel 9).
- [ ] Wechselt die Kamera die Box, wechselt die volle Darstellung zum Pferd der neuen Box, ohne
  sichtbaren Sprung. Ein Pferd, das gerade geführt wird (Trockenführen, Abspritzen, Einzug), bleibt
  voll dargestellt (Regel 9).
- [ ] Auf „Hoch" bewegen sich alle Pferde im Stall. Am Heu frisst ein Pferd nur, solange bei ihm
  kein Hunger offen ist (Regel 9).
- [ ] Auf „Niedrig" und „Mittel" bekommt nur das voll dargestellte Pferd die Zeichen seiner offenen
  Bedürfnisse (Schmutz je Körperstelle, Schweiß, Kopf zum Futter bzw. zur Tränke); vereinfacht
  dargestellte Pferde zeigen keine. Auf „Hoch" bekommt jedes Pferd die Zeichen seiner offenen
  Bedürfnisse (Regel 15).
- [ ] Mit acht belegten Boxen bleibt der Stall auf jeder Grafikstufe innerhalb der Obergrenzen der
  Architektur für Dreiecke. Die Speicher-Abschätzung des Stalls zählt alle acht Pferde mit und
  bleibt auf jeder Stufe höchstens so groß wie die des Reitplatzes auf dieser Stufe (Regel 9).

Abläufe:
- [ ] Trockenführen: Das Pferd verlässt seine Box durch die Tür, geht im Schritt durch die
  Stallgasse und zurück in seine Box; die Kamera geht mit (Regel 22).
- [ ] Abspritzen: Das Pferd geht zum Waschplatz am Ende der Stallgasse, wird dort mit einem
  sichtbaren Wasserstrahl abgespritzt und steht am Ende des Ablaufs wieder in seiner Box (Regel 22).
- [ ] Beide Abläufe laufen nach dem Start ohne weitere Eingabe bis zum Ende; ihre Dauer ist der
  Spielwert (Richtwert 10 bis 15 Sekunden). Am Ende steht das Pferd in seiner Box, und die Kamera
  zeigt wieder dessen Nahansicht (Regel 22).
- [ ] Wird ein Ablauf vorzeitig beendet, steht das Pferd sofort wieder in seiner Box, und die Kamera
  zeigt sofort dessen Nahansicht; Bewegung und Wasserstrahl enden im selben Moment (Regel 22).
- [ ] Einzug: Das neue Pferd kommt sichtbar durch die Stallgasse in seine Box gegangen und steht am
  Ende des Ablaufs dort (Regel 26).
- [ ] Satteln: Der Ablauf lässt Sattel und Zaum am Pferd in seiner Box in einer kurzen Animation
  erscheinen, ohne eigenen Bedienschritt. Er lässt sich zurücknehmen; das Pferd steht dann wieder
  ohne Sattel (Regel 28).
- [ ] Wenn das Pferd in einem Ablauf geht, bewegt es sich im Schritt: Die Hufe rutschen nicht über
  den Boden, und Losgehen und Anhalten gehen ohne Ruck in das Stehen über (SRT-Regel 24).

Prüfung:
- [ ] Der Stall gibt für jede Box an, wo Schild, Tür, Krippe, Tränke, Boden der Box und Maul des
  Pferdes gerade auf dem Bildschirm liegen und ob sie im Bild sind; die Angaben folgen der Kamera
  (Regeln 5, 36).
- [ ] Eine Prüf-Seite, die nur mit eingeschalteten Testhaken erreichbar ist, zeigt den Stall mit
  acht Pferden auf einer wählbaren Grafikstufe und fährt eine feste Tour: Gasse von Box 1 bis Box 8,
  Nahansicht eines Pferdes und eines Ponys, Trockenführen, Abspritzen, Einzug (Regel 9).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 4, 5, 6, 9, 15, 19, 22, 26, 28, 36
- Architektur: [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „3D" (Stall-Szene, Darstellungs-Stufen, Kamera, Abläufe), „Oberfläche" (Testhaken und
  Prüf-Seite), „Tests", „Umsetzungswellen und Datei-Ownership"
- Springreiten-Trainer-Konzept: [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md)
  Regeln 4, 24
- Vorgänger: STA-005 (Pferde-Darstellung), STA-012 (Stall-Szene)
- Verwandt: [SRT-017](../../springreiten-trainer/tasks/SRT-017-web-pferde-anatomie.md) (Körperbau
  und Schritt des Pferdes)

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

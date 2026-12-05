---
id: SRT-017
title: Pferde-Anatomie – Hinterhand, Körperlänge und Beckenbewegung wie beim echten Reitpferd
status: in-review
platform: web
feature: docs/features/springreiten-trainer/concept.md
priority: p1
depends_on: [SRT-011]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Form später. Die geplanten Ponys im Stall-Konzept bauen auf dieser Form auf.

Spieltest 2026-12-05 (Zoe reitet selbst): „Die Pferde sehen vom Hintern her nicht original
proportional aus. Der Popo wirkt zu dick."

Messung am Modell (orthografische Bilder mit 10-cm-Raster, alle Grafikstufen; die Form ist in allen
Stufen gleich):

| Merkmal | Ist | Soll (Exterieurlehre, Reitpferd ~1,65 m) |
| --- | --- | --- |
| Körperlänge / Widerristhöhe | 1,17 (1,935 m) | 1,00–1,05 (≈ 1,65–1,75 m) |
| Hinterhand von hinten / Rumpf-Maximum | 1,05 (0,63 / 0,60 m), Ei-Form | ≤ 1,0, oben am Becken breit, nach unten schmaler |
| Breite an den Hüfthöckern / Widerristhöhe | 0,27 | 0,30–0,33 |
| Sitzbeinhöcker hinter Schweifansatz | 0,17–0,20 m, Wulst darunter | ≤ 0,10 m, kein Wulst |
| Lot Sitzbeinhöcker → Hinterhuf (Stand) | 0,35 m dahinter | trifft Sprunggelenk/hinteres Röhrbein (≤ 0,10 m) |
| Kruppenhöhe / Widerristhöhe | 1,007 | ≈ 1,0 |
| Becken in Schritt/Trab/Galopp | starr (nur ganzer Rumpf rollt minimal) | hebt/senkt sich im Takt, kippt und rollt einige Grad |

Richtwerte Bewegung: Kruppe hebt/senkt sich im Trab etwa 5–8 cm je Diagonale, im Galopp senkt sie
sich beim Untertreten der Hinterbeine; Becken rollt im Schritt etwa ±4–6°, im Trab etwa ±2–4°.

## Ziel
Das Pferd sieht von der Seite und von hinten wie ein echtes Reitpferd aus; das Hinterteil wirkt
nicht mehr dick und bewegt sich beim Reiten lebendig mit.

## Scope
- In: Regel 24 (Körperbau, Beckenbewegung), Regel 3 (Look realistisch bei gleicher Bildrate);
  Form von Rumpf, Kruppe, Hinterbacken, Oberschenkel und Schweifansatz; Stellung der Hinterbeine;
  Rumpflänge; Sattel, Reiter und Beinbewegungen passen sich an; alle Grafikstufen; Pferd mit und
  ohne Reiter (auch „Mein Pferd" und grasende Pferde am Rand).
- Out: Ponys/andere Größen (Stall-Konzept); neue Fellfarben; Änderungen an Spielwerten des
  Reitens und Springens außer der sichtbaren Länge des Pferdes, soweit die Simulation sie braucht
  (dann nur angleichen, Verhalten unverändert); Kopf, Hals und Vorhand außer Anpassungen durch die
  kürzere Länge.

## Design (SSoT)
Kein neues UI. Referenz sind die Messtabelle oben und Vorher/Nachher-Bilder (Seite, hinten,
schräg hinten, Draufsicht) mit 10-cm-Raster, die dem PR beigelegt werden.

## Akzeptanzkriterien
- [x] Körperlänge (Buggelenk bis Sitzbeinhöcker) liegt zwischen 1,00 und 1,05 × Widerristhöhe;
  Kruppenhöhe weicht höchstens 2 cm von der Widerristhöhe ab (Regel 24). (Nachweis: src/adapters/view3d/horse/anatomy-metrics.test.js › body proportions (side view) › body length … is 1.00–1.05 × withers height / measured on the mesh: body length … / croup height is within 2 cm of the withers height)
- [x] Von hinten ist die Hinterhand (inklusive Oberschenkel) an keiner Höhe breiter als die
  breiteste Stelle des Rumpfs; die Breite an den Hüfthöckern liegt bei 0,30–0,33 × Widerristhöhe;
  zum Sprunggelenk wird das Bein deutlich schmaler (Sprunggelenk ≤ 0,60 × breiteste Stelle) (Regel 24). (Nachweis: src/adapters/view3d/horse/anatomy-metrics.test.js › hindquarters seen from behind (low/medium/high) › are nowhere wider than the widest point of the trunk / are 0.30–0.33 × withers height wide over the points of the hip / taper clearly towards the hock / never get wider again from the stifle down to the hock / the thigh is one solid mass: no see-through gap between the buttocks and the stifle / no part of the mesh reaches behind the point of buttock / the back of the thigh runs as one line from the buttock to the stifle (no hook or ledge) / the rump end has no tab or ledge on the midline (tail left out); body proportions › the torso end never folds over itself; hindquarters in motion, side view › no hook or ledge under the buttock (Galopp, Absprung, Flug); Normalen-Glättung der Oberschenkelnaht: seam-normals.test.js)
- [x] Der Sitzbeinhöcker steht höchstens 0,10 m hinter dem Schweifansatz; unter dem Schweif gibt es
  keinen Wulst (Unterlinie der Hinterbacken steigt zum Bein hin an) (Regel 24). (Nachweis: src/adapters/view3d/horse/anatomy-metrics.test.js › the point of buttock reaches at most 0.10 m behind the visible root of the tail / the underline of the buttocks rises towards the end of the body; hindquarters seen from behind › the back of the thigh stays within 8-12 cm of the point of buttock / the hindquarters are no wider at the hips than at the stifle)
- [x] Im Stand liegt das Lot vom Sitzbeinhöcker höchstens 0,10 m hinter dem Sprunggelenk bzw.
  hinteren Röhrbein (Regel 24). (Nachweis: src/adapters/view3d/horse/anatomy-metrics.test.js › plumb line from the point of buttock falls at most 0.10 m behind the hock / measured on the mesh … / standing horse (posed) › plumb line … behind the hock bone)
- [x] In Schritt, Trab und Galopp hebt/senkt, kippt und rollt sich das Becken sichtbar im Takt der
  Gangart; im Halt steht es ruhig (Regel 24). (Nachweis: src/adapters/view3d/horse/gaits.test.js › pelvis motion (rule 24) › walk / trot / canter / stands still at the halt; motion.test.js › pelvis motion in the motion state; horse.test.js › pelvis in the real horse (rule 24) misst den Beckenknochen und die Schweifwurzel am echten Pferd)
- [x] Sattel und Reiter sitzen weiterhin korrekt auf dem Rücken; Hufe rutschen nicht, Sprünge,
  Verweigerung und Rückwärtsrichten bleiben geschmeidig (Regel 24). (Nachweis: Sattel und Reiter hängen am Wurzelknochen, nicht am Becken; Hufe: continuity.test.js › full animation continuity … planted hooves stay put misst die Hufe in 3D (auch seitlich) pro Frame und über die ganze Standphase (Drift ≤ 2 cm, Hinterhufe ≤ 3 mm auf geraden Strecken, Wendungen bis 4 mm, Drehen auf der Stelle 9 mm; Hufrutschen in Kurven ist eine bekannte, hier nicht geänderte Einschränkung), die Hinterbeine rollen am Hüftgelenk gegen das Becken zurück und abduzieren leicht, damit der Huf unter dem verschobenen Hüftgelenk bleibt; Becken springt nicht bei Sofort-Stopp: continuity.test.js › walkIntoFence, Kanäle body.pelvisRoll/pelvisPitch; Sprung/Verweigerung/Rückwärts: Smoke-Test und Vorher/Nachher-Bilder; Oberschenkel bleibt in Gangarten, Rückwärtsrichten und Sprung geschlossen: anatomy-metrics.test.js › hindquarters in motion, side view › no see-through hole in the thigh)
- [x] Alle Grafikstufen zeigen dieselbe Form; Bildrate und Speicherbudget je Stufe bleiben im
  bisherigen Rahmen (Regeln 3, 4). (Nachweis: anatomy-metrics.test.js › same shape at all graphics levels; horse.test.js › detail per level (GPU cost))
- [x] Fellfarben und Abzeichen sitzen weiterhin an der richtigen Stelle (Regel 43). (Nachweis: coats.test.js unverändert grün; die Formänderung betrifft nur Torso-Tabelle und Beinprofile, Fell und Abzeichen laufen über aFace/aMat)

## Links
- Konzept: [../concept.md](../concept.md) Regeln 3, 4, 24, 43
- Vorgänger: [SRT-011](SRT-011-web-details-animationen.md); parallel: [SRT-016](SRT-016-web-abwurf-sichtbar.md)
  (Sprung-/Abwurfbewegung, gleiche Pferd-Dateien)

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

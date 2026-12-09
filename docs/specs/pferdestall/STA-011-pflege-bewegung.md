# STA-011 – Pflege-Bewegung (Mini-Spec)

Ticket: `docs/features/pferdestall/tasks/STA-011-web-pflege-bewegung.md` · Welle 4 (Release 3, erstes Ticket) · Worktree `zoes-horse-farm-sta-011`, Branch `work/sta-011`. `Rn` = Regel im Stall-Konzept, `SRT-Rn` = Springreiten-Trainer. `A1–A41` = Akzeptanzkriterien des Tickets in Reihenfolge: A1–A4 Stehen, A5–A11 Hunger/Durst, A12–A19 Fressen/Trinken, A20–A23 Huf, A24–A32 Reaktionen, A33–A37 Geschmeidig, A38–A40 Grenzen, A41 aus STA-017. `<scratch>` = `/tmp/claude-0/s/349728683545/scratchpad/sta/STA-011`. „Stall-Pferd" = `createHorse({ care: true, rider: false, tack: false })`. Vertrag: Architektur „Pferd (`view3d/horse/`)" mit „Festlegungen zur Pflege-Bewegung (STA-011)" (mit dieser Spec eingetragen) und „Stall-Szene" (Schnittstelle `StableHorse`).

## Outcome

- Ein voll dargestelltes Stall-Pferd (Pferd und Pony) steht nicht starr: Es dreht ab und zu den Kopf, spielt mit den Ohren, frisst ohne offenen Hunger am Heu, zeigt mit dem Kopf zur Krippe, zur Tränke oder zum Kind (`setCare({ head, eating })`), gibt einen Huf (`setCare({ hoof })`), alles ohne Schritt, ohne Drehen, ohne Durchdringen.
- `emote(kind)` spielt jede der sieben Reaktionen als eine kurze, freundliche Bewegung und liefert ihre Dauer in Sekunden (> 0); `content` löst einmal `shine()` aus. Neuer Knochen `jaw`: der Unterkiefer kaut sichtbar.
- Reitpferd, Koppel und ruhige Pferde bleiben wie vorher. Alle fünf Gates grün, Review ohne blocker/major, Bildfolgen im PR, ein Commit `STA-011`.

## Scope

- In: `horse/care-motion.js` (neu, rein) + `care-motion.test.js`; `horse/care-rig.js` (neu: Kette, Maul, Stirn, Ziele aus Profil und Layout); `horse/care-check.js` (neu, nur Tests und Prüf-Skript: gebackene Vertices, Hindernisse, Sichtstrahl); `horse/index.js` (Haken `setCare`/`emote`, Haltung im Animationskern, Kiefer, Zurücksetzen); Knochen `jaw` in `skeleton.js`, Gewichte im Kopf-Loft (`geometry.js`), Familie in `blanket-check.js`; Werte in `layout.js` und Lage einzelner Dekor-Teile in `decor-plan.js` nur, falls ein Nachweis scheitert.
- In: Prüf-Skript `<scratch>/care-motion-frames.mjs` (nicht eingecheckt); Architektur-Nachtrag; Ticket (Nachweise, „Offene Punkte").
- Out: wer wann welche Haltung/Reaktion auslöst (STA-013a/b, STA-016a/b, STA-017–STA-020, STA-022b), Klang (STA-006/016), Glanz-Optik (STA-010), Gehen in Abläufen (STA-013b), Treffer an Kopf und Huf (STA-014b), Prüf-Seite und Testhaken, neue Smoke-Datei.

## Constraints

- MUST: `care-motion.js` rein (kein three.js, kein DOM, kein `Date.now()`/`Math.random()`); Zeit über `dt`, Zufall über `rng`; Konstanten dort sind Darstellungs-Konstanten (wie `GRAZE`, `SHINE`), keine neuen `TUNING`-Werte.
- MUST: `horse/index.js` als letztes Glied der Kette STA-009 → 010 → 011: nur Haken binden, Pflege-Haltung im Animationskern auftragen, Kiefer, Zurücksetzen bei Größe/Stufe; sonst nichts. `profile.js`, `motion.js`, `poses.js`, `legs.js`, `gaits.js`, `life.js` nur lesen.
- MUST: Ohne `care` wirken `setCare`/`emote` nicht, `emote` → 0 (bindet `tiers.test.js`); Reitpferd, Koppel (`grazing.js`) und ruhiges Mesh unverändert (Drehungen aller bisherigen Knochen gleich, Vertices ≤ 1e-6 m), `CALM_SETTLE_S`, `BOUNDS`, `HORSE_EXTRAS` unverändert.
- MUST: Lage von Krippe, Tränke, Platz nur aus `layout.js` (keine zweite Quelle); `layout.js` nur Werte, nie Namen/Schnittstelle; Invarianten (Krippe mittig an der Kopfwand, Tränke hintere Ecke, Brust gleich weit) bleiben.
- MUST NOT: `stable-horses.js`, `stable-scene.js`, `stable-camera.js`, `platform/test-hooks.js`, `platform/render-harness.js`, `ui/**`, `tests/smoke/**`, `material.js`, `care-look.js`, `main.js`, `tuning.js` ändern; keine Asset-Dateien; bestehende Tests nicht ändern außer `blanket-check.js` (Familie `jaw`).
- MUST: Bei `tier`/Phase `calm` rechnet die Pflege-Bewegung nichts (kein Aufruf von `stepCareMotion`); `calm` → `full` beginnt in der Ruhe-Pose; `full` → `calm` über die bestehende 0,4-s-Blende.
- Entscheidung (Kiefer): Das Skelett hat keinen Unterkiefer. Neuer Knochen `jaw` (Kind von `head`, Drehpunkt Kiefergelenk `headPoint(0.12, −0.03, 0)` über `place`), untere Hälfte des Kopf-Lofts ab Maulwinkel (s ≈ 0,40) weich an `jaw`; Kauen = Öffnen ≤ 0,06 rad + seitliches Mahlen ≤ 0,04 rad, ~1,2 Hz (Heu 71 ± 16 Kauschläge/min), dazu kleines Nicken wie `GRAZE.chew`. 42 Knochen, Textur bleibt 16² (≤ 64 Knochen, 4096 B). In Ruhe 0 → kein Unterschied für alle anderen Pferde. Verworfen: Vertex-Verschiebung im Shader (`material.js` gehört STA-010, Vertices nicht in Node prüfbar).
- Entscheidung (Haltungs-Löser): `care-rig.js` liefert je Größe Halskette (`neck1..3`, `head` aus `profile.rest`), Maul (Mitte `bitRingPoint`), Stirn (Stern aus `MARKING_REGIONS`, Normale `HEAD.front`) und Ziele im Rahmen von `horse.object` (Box 1, in jeder Box gleich): `hay` (Mitte Heu-Oberfläche `hayShape(1).top`), `water` (Mitte, voller Stand), `mangerLook`/`troughLook` (je 0,35 m × Größenfaktor über `hay`/`water`), `camera` (Lage von `closeShot(STABLE_LAYOUT, 4, size)`). `care-motion.js` löst daraus je Ziel einmal je Größe (gemerkt, ≤ 5 ms) vier Winkel (Hals-Neigung, Hals-Seitbiegung, Kopf-Neigung, Kopf-Drehung; Verteilung auf die Knochen wie `GRAZE.neck` bzw. `gestureHead`) per Vorwärtsrechnung mit Abstandsstrafe zu Kopfwand, Rückwand, Krippe, Tränke; Grundhaltung Halt (`neckCarriage`); die Pflege-Haltung ist ein Versatz zur Halt-Haltung, `lazy`, Kopf-Pendeln und `earFlick` blendet `index.js` mit dem Pflege-Gewicht aus. Verworfen: feste Winkel je Größe (bräche, sobald STA-013b Layout-Werte anpasst).
- Entscheidung (Verhalten): Grundhaltung aus `head`: `null` = Stehen (alle 5–12 s Kopfdrehung ≤ 0,25 rad, 2–4 s; Ohren je für sich alle 1–4 s), bleibt mit den Fress-Runden in `HORSE_EXTENTS` (bindet `stable-camera.test.js` und R36-Smoke); `manger`/`trough` = aufmerksames Zeigen (Ohren nach vorn, Kopf nicht gesenkt), nie Wechsel zum anderen Ziel; `camera` = Stirn zur Kamera. `eating` = alle 8–20 s eine Fress-Runde (runter 1,0 s, 1–2 Bissen, kauen 3–5 s, zurück); keine neue Runde bei `head: 'camera'` oder gehobenem Huf. Übergänge kritisch gedämpft (`shared/spring.js`, Haltung ω = 4/s, Ohren ω = 10/s).
- Entscheidung (Reaktionen, Dauer in s): `content` 3,2 (Ohren entspannt, Schnauben, Wiehern; `shine()` beim Start über `api.shine`), `nudge` 2,4 (Ohren entspannt, Schnauben, Nase stupst zur Gasse), `snort` 1,2 (Nüstern `uFlare` 1, Kopf kurz tief, kleines Schütteln), `whinny` 1,8 (Kopf hoch, Maul offen, Zittern), `full` 2,0 (Kopf leicht hoch und weg vom Kind, Nicken, Kiefer zu), `chew` 3,5 (≥ 4 Kauschläge), `drink` 4,5 (zur Tränke, Maul im Wasser, 3 Schlucke, zurück). Hüllkurven explizit in der Zeit (bei 0 und Dauer Wert und Steigung 0), kein Zufall in Reaktionen; neue Reaktion blendet die laufende in 0,3 s aus; Fress-Runde endet beim Start einer Reaktion. Unbekannte Art → 0, keine Bewegung; mit `care` in `calm` → Dauer, keine Bewegung.
- Entscheidung (Huf): `hoofFL/FR/HL/HR` → Bein 0–3; andere Werte = `null`. Heben 0,7 s (vorn Huf ~0,35 m × `legScale` hoch, Röhrbein etwa waagrecht nach hinten; hinten ~0,30 m, Sprunggelenk gebeugt), halten, Absetzen 0,6 s; Wechsel = erst absetzen, dann heben. Über IK-Ziel, `flex`, `past` des Beins, `planted` nur für die drei anderen.
- Entscheidung (Stall-Pferd): `createMotion({ rng: null })` bei `care` – keine Gesten aus `motion.js` (Scharren hebt einen Huf und wirkt drängend, R15); Kopfdrehung und Ohren kommen aus `care-motion.js`. Eigener Zufallsstrom `createRng((seed ?? 7) * 31 + 17)`; `setCare` des Pferdes übernimmt nur übergebene Felder (wie `StableHorse`).
- Entscheidung (Mess-Grenzen, Testkonstanten): je Bild bei 60 fps Hals/Kopf ≤ 0,06 rad, 2. Differenz ≤ 0,02; Ohren ≤ 0,15; Kiefer ≤ 0,05; Gelenke des gehobenen Beins ≤ 0,2; stehender Huf ≤ 1 mm je Bild, ≤ 3 mm über die Bewegung; Ohr-Neigung (`rotation.x`) ≥ −0,45 rad (angelegt ab −0,7, vgl. `earBack`); Genick ≥ 0,85 × Widerrist bei Zeigen und Reaktionen außer `drink`; Maul-Abstand zwischen Stehen, Krippe-, Tränke-Zeigen ≥ 0,25 m × Größenfaktor; Maul im Heu ≤ 0,05 m, im Wasser 0–0,03 m unter der Fläche; Sicht A41 ≤ 50°. Größenfaktor = 1 (Pferd) bzw. `STABLE_LAYOUT.ponyScale`.

## Files

- Owns: `src/adapters/view3d/horse/{care-motion,care-rig,care-check}.js`, `care-motion.test.js`, `horse/index.js`, `horse/skeleton.js` (nur `jaw`), `horse/geometry.js` (nur Kopf-Gewichte), `horse/blanket-check.js` (nur Familie), bedingt `view3d/stable/layout.js` (Werte) und `decor-plan.js` (Lage eines Teils); diese Spec, Architektur-Nachtrag, Ticket.
- Reads: `profile.js`, `anatomy.js`, `motion.js` (`neckCarriage`), `life.js`, `coats.js` (`MARKING_REGIONS`), `calm-geometry.js`, `shared/spring.js`, `domain/stable/grooming.js` (`SPOTS`), `stable/{layout,props,decor-plan,stable-camera,stable-horses}.js`, `ui/screens/stable/stable-layout.js` (nur im Test), `placement.test.js` (Muster).
- Forbidden: siehe Constraints MUST NOT; `tests/smoke/**` und `stable-release2.spec.js` bleiben unverändert.

## Tasks

1. Gate `fast` auf dem Ausgangsstand; `<scratch>` anlegen.
2. Rot: `care-rig` – Ziele je Größe aus `layout.js` im Pferde-Rahmen; Vorwärtsrechnung des Mauls = Anker `mouth` des echten Pferdes (≤ 1 mm, Pferd und Pony, mehrere Winkel). Grün.
3. Rot: Knochen `jaw` (Kind von `head`, Gewichte summiert 1, Vertices bei `jaw` = 0 unverändert ≤ 1e-6 m, Kopf unten bewegt sich mit `jaw`). Grün: `skeleton.js`, `geometry.js`, `blanket-check.js`.
4. Rot: Löser – Maul erreicht `hay`/`water`, Zeige-Haltungen mit Mindestabständen, Genick- und Gelenkgrenzen, Abstand zu Wänden. Grün: Löser in `care-motion.js`.
5. Rot: Grundhaltung je `head`/`eating` mit Zufall (Fress-Runden, nie anderes Ziel, Stehen in `HORSE_EXTENTS`, zwei Zufallsströme nicht im Gleichtakt). Grün.
6. Rot: `setCare` nur übergebene Felder; Huf heben/halten/wechseln/absetzen. Grün.
7. Rot: sieben Reaktionen – Dauer > 0, Ende nach Dauer = Zwilling ohne Reaktion (≤ 1e-6), paarweise verschieden, Freundlichkeits-Grenzen, Ablösen ohne Sprung. Grün.
8. Rot (echtes Stall-Pferd): `setCare`/`emote` wirken nur mit `care`; `shine`-Zähler; kein `stepCareMotion` in `calm`; Blinzeln/Atmen/Mähne laufen. Grün: `index.js`.
9. Rot (echtes Pferd/Pony am Platz): Hufe am Boden, kein Durchdringen (Wände, Krippe, Tränke, Anzeige, Dekor je Stufe, Brust, Vorderbeine), in `boundingSphere`, Decken-Sitz (`measureFit`), Glätte je Bild. Grün; bei Scheitern Löser-Strafen, zuletzt `layout.js`-Werte.
10. Rot: A41 Sichtstrahl je Box 1–8, Pferd und Pony. Grün.
11. Gate `fast`; Refactor, Kopfkommentare (`index.js` Haken-Absatz, neue Module).
12. Prüf-Skript `care-motion-frames.mjs` (Muster `STA-012/render-close.mjs`, Port 5811, eigener Renderer mit Stall-Szene, Kamera `closeShot`, je Bewegung 8 Bilder, Pferd und Pony); Bilder ansehen, Zahlen (Löser-Zeit, Abstände) für den PR.
13. Architektur-Nachtrag prüfen; Ticket: je Kriterium Nachweis, Haken, „Offene Punkte".
14. Gate `full` im Hintergrund, auf Meldung warten; Commit `STA-011`.

## Verification

Alle Unit-Nachweise in `src/adapters/view3d/horse/care-motion.test.js` (60 fps, Pferd und Pony, mehrere Seeds); „Bilder" = Bildfolgen aus `care-motion-frames.mjs` im PR.

- A1 Stehen: Kopfdrehung und Ohrbewegung je 30 s mindestens zweimal (Unit, Bilder).
- A2 Heu: `eating: true` → Maul in 120 s ≥ 2-mal im Heu und Kiefer kaut; `eating: false` → Maul nie im Krippen-Volumen (Unit).
- A3 nicht im Gleichtakt: zwei Stall-Pferde (Seed 101/102): Korrelation der Kopfdrehung < 0,5, Fress-Beginn ≥ 1 s versetzt (Unit).
- A4 Lebenszeichen: `uBlink` > 0,5 mindestens einmal in 10 s, `uFlare` und Mähnen-Knochen ändern sich bei jeder Haltung (Unit).
- A5 Ziel: `manger` → Maul auf `mangerLook` ≤ 0,08 m, `trough` → `troughLook` ≤ 0,08 m (Unit gegen `layout.js`).
- A6 unterscheidbar: Maul-Abstand je Paar (Stehen, Krippe, Tränke) ≥ 0,25 m × Größenfaktor (Unit, Bilder).
- A7 ein Ziel: `manger` über 120 s, drei Seeds: Maul nie näher an `troughLook` als 0,4 m (Unit).
- A8 Durst ohne Hunger: `trough` + `eating` → Grundhaltung Tränke, dazwischen Fress-Runden an der Krippe (Unit).
- A9 kein Ziel: `null` → Maul nie ≤ 0,3 m an `mangerLook`/`troughLook`, Haltung wie Stehen (Unit).
- A10 freundlich: Genick ≥ 0,85 × Widerrist, Ohr-Neigung ≥ −0,45 rad beim Zeigen (Unit, Bilder).
- A11 Schwenk: alle Wechsel zwischen `null`, `manger`, `trough`, `camera` (auch Krippe → Tränke direkt) innerhalb der Grenzen je Bild (Unit).
- A12 Kauen: `chew` und Fress-Runde: Kiefer ≥ 4 Maxima > 0,03 rad (Unit, Bilder).
- A13 Trinken: `drink`: Maul 0–0,03 m unter der Wasserfläche ≥ 1,5 s, Schlucke sichtbar (Unit, Bilder).
- A14 Erreichen: echtes Pferd/Pony am Platz aus `horsePlace`: Maul im Heu ≤ 0,05 m, im Wasser (Unit gegen `layout.js`).
- A15 Layout-Invarianten: `layout.test.js`, `placement.test.js`, `stable-camera.test.js`, `pick-math.test.js` unverändert grün (Gate).
- A16 Hufe am Boden: Fressen, Trinken, Zeigen: alle vier Hufe ≤ 1 mm je Bild, ≤ 3 mm gesamt, Höhe ≤ 5 mm, Wurzel ohne Drehung (Unit).
- A17 kein Durchdringen: kein Kopf-/Hals-Vertex in Wänden, Krippen-Wand/-Boden, Tränke unter Wasser − 0,03, Füllstandsanzeige, Rumpf-Querschnitt, ≥ 0,03 m zur Vorderbein-Achse, auch in Übergängen (Unit gegen `layout.js`).
- A18 Dekor: beim Fressen/Trinken kein Vertex in `decorParts(level)` (low/medium/high) und `frontDecorParts()`; Pony erreicht die Tränke (Unit gegen `decor-plan.js`).
- A19 Layout-Änderung: ganze Unit-Suite und alle Smoke-Tests grün (Gate `full`, im PR genannt).
- A20 Huf geben: `hoof` je Huf: Huf ≥ 0,25 m × `legScale` hoch nach ≤ 1 s, 10 s gehalten über simulierte Striche, ruhig abgesetzt (Unit, Bilder).
- A21 einzeln/Wechsel: nie zwei Hufe über 2 cm; Wechsel setzt erst ab (Unit).
- A22 nur Übergebenes: `setCare({ head })`/`({ eating })` lässt den Huf gehoben; `setCare({ hoof })` lässt Kopf-Ziel/Fressen (Unit).
- A23 drei Hufe fest: bei gehobenem Huf je stehender Huf ≤ 1 mm je Bild, ≤ 3 mm gesamt (Unit).
- A24 sieben unterscheidbar: Bahnen der Reaktionen (20 Proben) paarweise RMS ≥ 0,05 rad oder Maul ≥ 0,05 m (Unit, Bilder).
- A25 Streicheln: `nudge` enthält Ohren entspannt, `uFlare` ≥ 0,9, Maul ≥ 0,08 m zur Gasse (Unit, Bilder).
- A26 zufrieden: `content` enthält Ohren entspannt, Schnauben, Wiehern (Kopf hoch, Kiefer offen) (Unit, Bilder).
- A27 Glanz: Zähler auf `shine`: `content` genau 1, jede andere Reaktion 0; `careState().shine` > 0 nach `content` (Unit).
- A28 nach Ankunft: `content` direkt nach Anlegen am Platz und nach `setTier('full')` zeigt die Bewegung, Dauer > 0 (Unit).
- A29 satt: `full`: Kiefer ≤ 0,005 rad ab 0,3 s, Maul nicht im Heu (Unit, Bilder).
- A30 freundlich: alle Reaktionen außer `drink`: Genick ≥ 0,85 × Widerrist, Ohr-Neigung ≥ −0,45 rad (Unit, Bilder).
- A31 kurz und endet: jede Dauer ≤ 5 s, danach Pose = Zwilling ohne Reaktion ≤ 1e-6 rad (Unit).
- A32 Dauer: jede der sieben > 0, Bewegung nach Dauer beendet; `content` ohne Glanz-Ausklingen (Dauer < `SHINE.endS`) (Unit).
- A33 Anfang/Ende: jede Bewegung aus und zurück ins Stehen in den Grenzen je Bild, auch Beine und Wurzel (Unit).
- A34 Ablösen: `nudge` während Kauen, `hoof` während `manger`, `drink` während `content` u. a.: Grenzen je Bild (Unit).
- A35 Hufe fest: alle Bewegungen außer Huf geben: vier Hufe wie A16 (Unit).
- A36 jederzeit beenden: `setCare({ head: null, eating: false, hoof: null })` und `setTier('calm')` mitten in jeder Bewegung: Grenzen je Bild (Blende ≤ 0,1 rad wie `tiers.test.js`) (Unit).
- A37 stimmig: Gelenkgrenzen (Hals je Knochen, Kopf, Ohren, Kiefer, Bein), kein Kopf-Vertex im Rumpf, in `boundingSphere`, Decken-Sitz `measureFit` ohne Durchstoßen (Unit, Bilder).
- A38 ruhig: `calm`: `setCare`/`emote` ändern keine Knochen, `stepCareMotion` 0 Aufrufe (`vi.mock`-Zähler) (Unit).
- A39 Reitpferd: `continuity`, `knock`, `motion`, `pony-motion`, `tiers.test.js` unverändert grün; Smoke `ride.spec.js` (Gate).
- A40 Koppel: `grazing.test.js`, `grazing-logic.test.js` unverändert grün (Gate).
- A41 Kopf zum Kind: `camera`, nach 3 s, Box 1–8, Pferd und Pony, Kamera `closeShot` mit `stableLayout({ 1024×768 | 1280×800, view: 'editor' }).free`: Strahl Kamera → Stern/Blesse/Schnippe trifft das gebackene Mesh zuerst ≤ 0,02 m am Punkt, kreuzt kein Bauteil/Dekor (ohne die ausgeblendete Front der Box); Winkel am Stern ≤ 50° (Unit); Smoke `stable-appearance.spec.js` unverändert grün.

## References

- Ticket STA-011; Konzept R9, R11, R12, R15–R20, R26; SRT R3, R24; Architektur (siehe Kopf), „Umsetzungswellen" (Welle 4, Layout-Reihenfolge), „Release 2 – reduziertes Verhalten" (R9, R11, R15, R20); Mini-Specs STA-005, STA-009, STA-010 (Glanz `SHINE`), STA-012 (Erreich-Modell), STA-013a (`StableHorse`), STA-017 (Messung „Abzeichen im Bild"), STA-025 (b20).
- Kauen: Heu 71 ± 16 Kauschläge/min, Kraftfutter 88/min, Mahlbewegung seitlich (ukvetequine.com/content/review/the-significance-of-chewing-in-horses; Bonin 2007, pubmed 17520978).
- Trinken: Lippen dicht unter der Oberfläche, Wasser wird gesaugt, Schlucke am Hals (equusmagazine.com/horse-care/is-your-horse-a-quirky-drinker).
- Ohren: entspannt = leicht seitlich/hinten und locker, angelegt = flach nach hinten und steif (Drohen) (Pferde-Körpersprache, z. B. HorseIntel „ear positions").
- Hufe auskratzen: Bein im Karpal- bzw. Sprunggelenk gebeugt, Huf gehalten, Sohle nach hinten oben (Hufpflege-Praxis, shopperssupplyaz.com/horse-hoof-care-tips).
- Skinning: `THREE.Skeleton.computeBoneTexture` – 16 × 16 für ≤ 64 Knochen (three 0.186).

## Abweichungen der Umsetzung (2026-12-07)
- Zusätzliches Modul `care-solve.js` (Löser für die vier Gelenkwinkel je Ziel, memoisiert), dazu
  `care-rig.js` (Vorwärtsrechnung, Ziele aus `layout.js`) und `care-check.js` (Mess-Hilfen für Tests
  und Prüf-Skript, wird von keinem Produktivcode importiert).
- Blick-Höhe über dem Heu 0,12 m statt 0,35 m (`LOOK_ABOVE_HAY_M`): bei 0,35 m liegt das stehende Maul
  nur 0,12 m vom Zielpunkt der Krippe, Stehen und Zeigen wären nicht zu unterscheiden (A6, A9). Das
  Wasser behält 0,35 m. Folge: Der Mindestabstand in A9 ist im Test 0,18 m × Größenfaktor statt 0,3 m.
- Der Löser braucht beim ersten Lösen je Ziel 10–110 ms (kalt, nicht 5 ms). Runde 2 (Review): Er läuft
  nicht mehr im Bild, sondern beim Bau des Stall-Pferds (`solveAllGoals(size)` in `index.js`, je Größe
  einmal, danach memoisiert); `care-motion.js` bekommt die Lösungen als `goal(name)` hineingereicht und
  importiert weder Löser noch three.js. Nachweis: `care-warm.test.js`. Die Aufteilung des Halses
  (`NECK_*_SPLIT`, `HALT_NECK` aus `neckCarriage`) steht in `care-neck.js`; `index.js` nutzt sie auch.
- `drink` dauert 5,0 s (Spec 4,5 s), damit das Maul ≥ 1,5 s im Wasser ist; das Maul geht erst über
  die Tränke (`troughLook`), dann senkrecht ins Wasser, damit kein Vertex die Tränkenwand schneidet.
  Der tiefste Punkt des Mauls liegt 0 bis 0,03 m unter der Wasserfläche; der Mundpunkt (Mitte der
  Gebissringe) liegt darüber.
- Zwillings-Gleichheit (A31) gilt für alle Knochen außer der Mähne (sie schwingt nach, Rest ≈ 8e-6 rad).
- Runde 2 (Review): Der Blickpunkt zur Tränke (`troughLook`) liegt nicht mehr 0,35 m über dem Wasser,
  sondern 0,35 m darüber, 0,22 m zum Pferd hin und 0,25 m nach vorn (`LOOK_TROUGH_M`; seit 2026-12-09, vorher 0,55 / 0,30, damit „Kopf zur Tränke“ nicht als Blick zur Wand oder zum Heu liest), Löser-Ziel
  Genick ≥ 0,95 × Widerrist, Kopfneigung 0,8. Über der Mitte der Tränke in der fernen Ecke wäre der Hals
  70° vom Kind weggedreht und der Kopf verschwände hinter dem Hals (beim Pony ganz). Nachweis: Test
  „the head to the trough stays in view" (≥ 15 % der Kopf-Vertices sichtbar). `drink` senkt das Maul
  weiter bis ins Wasser (`water`).
- Runde 2 (Review): Die Reaktionen `content`, `whinny` und `full` heben den Kopf über den Hals
  (`dP`) statt über den Kopf allein (`dp`); sonst schob das Maul des Pferds 1 bis 7 cm in die Kopfwand
  (Test A17 an allen sieben Reaktionen). `chew` nickt nur nach unten. `nudge` senkt das Maul zusätzlich
  um etwa 0,1–0,15 m und hebt es wieder (im Seitenbild sichtbar). Kau-Takt 1,4 Hz statt 1,2 Hz (liegt
  in 71 ± 16 Kauschlägen je Minute); Kiefer-Seitenbewegung 0,07, Nicken 0,05 rad.
- Runde 2 (Review): Fehler behoben: In der ruhigen Stufe blieb der Kiefer in der Stellung des letzten
  vollen Bilds (Maul offen, Sprung beim Zurückschalten); `animate()` setzt ihn ohne Pflege-Bewegung auf 0.
- Runde 2 (Review): Zwei bestehende Tests wurden geändert (Koordinator-Entscheid 2026-12-07: bleiben
  so): `ride-guard.test.js` summiert den Knochen `jaw` nicht mit (er ist ein festes Kind des
  Kopfs; der Ablauf ist sonst bitgleich); `stable-horses.test.js` erwartet für `emote` nun eine Dauer
  > 0 statt des alten Platzhalters 0 (der Haken ist gefüllt).
- A9: Der Mindestabstand ist 0,18 m × Größenfaktor statt 0,3 m (Koordinator-Entscheid 2026-12-07):
  Das stehende Maul kommt dem Blickpunkt der Krippe bei Pferd und Pony näher als 0,3 m, weil
  `mangerLook` nur 0,12 m über dem Heu liegt; 0,18 m trennt Stehen klar vom Zeigen (≤ 0,08 m, A5).
  A6 (≥ 0,25 m) trennt die Haltungen weiter.
- Runde 2 (Review), A20: „über simulierte Striche gehalten" ist umgesetzt (`setCare({ hoof })` und
  `setCare({ head })` werden während des Haltens wiederholt, der Huf bleibt oben und ruhig).
- Ohren haben 6 Werte (x, y, z je Ohr); der Kiefer ist der 42. Knochen `jaw`. `ride-guard.test.js`
  summiert den Kiefer nicht mit (er existierte beim Start-Commit nicht); der Reit- und Koppel-Ablauf ist
  sonst bitgleich.
- Runde 3 (Review): Eine laufende Fress-Runde endet sofort (Phase `up`), sobald `eating` ausgeschaltet,
  der Kopf zur Kamera gewünscht oder ein Huf verlangt wird (A2, A36, A41). `drink` verlässt die
  Wasser-Haltung über 1,2 s statt 0,3 s, und Mischungen wirken nacheinander statt „die stärkste
  gewinnt" (A34: jede Reaktion von jeder anderen unterbrochen, Stupsen im Kauen, Huf während Krippe).
- Hufhaltung beim Huf geben weicht von der Entscheidung der Spec ab: Das Röhrbein steht nicht
  waagerecht nach hinten, der Unterarm zeigt nach vorn unten (wirkt eher wie Scharren). Offen für
  Zoes Abnahme (siehe Ticket „Offene Punkte"); für STA-014b/STA-019 relevant.
- Tests liegen in `care-motion.test.js` und `care-calm.test.js` (Zähler per `vi.mock`) unter `view3d/horse/`.


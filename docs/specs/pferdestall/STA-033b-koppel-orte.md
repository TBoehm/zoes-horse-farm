# STA-033b – Koppel-Orte (Mini-Spec)

Ticket: [STA-033b](../../features/pferdestall/tasks/STA-033b-web-koppel-orte.md). Grundlage:
[STA-033-koppel.md](STA-033-koppel.md) (Szene und Bewegung, STA-033a). Konzept Stall, Regeln 42 bis
44; Vertrag: Architektur „Welle 11: Koppel". `Rn` = Regel im Stall-Konzept. Gemessene Zahlen stehen
nur im Anhang.

## Outcome

Jedes Pferd hat einen gespeicherten Ort: `box` oder `pasture`. Pferde gehen in der Stall-Zeit von
selbst durch die Paddock-Tür ihrer Box hinaus und herein; Zoe schickt das Pferd der Nahansicht mit
„Auf die Koppel" hinaus und holt Pferde in der Gasse („Hereinholen") oder in der Koppel-Ansicht (ein
Namens-Button je Pferd, Warteschlange) wieder in die Box.

## Entscheidungen

- **Ort im Speicherstand** (`stable.horses[box].place`, ohne neue Versionsnummer): ein unlesbarer
  oder fehlender Wert ergibt `box` (`horse-record`), das Startpferd, neue Pferde und „Fortschritt
  löschen" ebenso. Der Ort wird mit dem **Beginn** eines Wechsels geschrieben; ein Wechsel, der beim
  Schließen läuft, gilt damit als abgeschlossen.
- **Wege sind Durchgänge, keine Läufe** (`paddock-pass.js`): sie hängen nicht an den Läufen der
  Szene (`sequences`), sondern laufen unabhängig; die Szene lässt Einträge der Boxen in einem Durchgang
  aus der Herde heraus und zeigt das Pferd des Durchgangs (`lead`/`admit`/`take`). Ein Durchgang
  nach dem anderen (Warteschlange im Bildschirm); das Pferd, das von selbst geht, geht zuerst zu Ende.
- **Hinaus** (`turnOutPlan`): kurz stehen (`PADDOCK_HOLD_S`), zur Paddock-Tür drehen, im Schritt
  hinaus, Tür schließt nach `DOOR_LINGER_S`; an der Übergabe (`plan.handover`) wird das Pferd ein
  Pferd der Koppel. In der Nahansicht folgt danach die Koppel-Ansicht hinter einer kurzen Blende
  (`setPastureView(…, { veil: true })`), kein Gleitflug durch die Wand.
- **Herein** (`bringInPlan`): das Pferd wird zur Tür gerufen (Schrittgeschwindigkeit,
  `callSpeedMps`, höchstens `bringIn.walkS`, danach springt es hinter einer Blende an die Tür),
  die Tür öffnet, es geht in die Box und bleibt auf seinem Platz stehen. Danach öffnet sich bei
  „Hereinholen" aus der Gasse die Nahansicht.
- **Box eines Pferdes draußen** (offener Punkt aus dem Ticket): Box-Zustand (Schmutz, Heu, Wasser)
  und Namensschild bleiben; nur das Pferd fehlt (`setRoster` setzt `horse: null`, behält
  `boxState` und Vorräte). Das zweite Schild `data-box-away` zeigt Symbol und „auf der Koppel".
- **Stall-Zeit** (`stable-time.js`, rein): die Zeit läuft nur in Gasse, Nahansicht, Koppel-Ansicht
  und Reit-Auswahl, im Vordergrund, ohne Lauf, ohne laufenden Durchgang, ohne Einzug und nur
  ohne eine Warteschlange der Koppel-Ansicht. Takt `pastureTick` (Mittel `autoMove.meanS`,
  frühestens `minS`); kein Pferd, das jetzt dran wäre, verschiebt um `retryS`. `autoMove` wählt
  nie das Pferd vor der Kamera und nie ein Pferd, das das Kind in diesem Besuch gebracht hat
  (`pinned`); hinaus nur ohne offene Bedürfnisse.
- **Testhaken**: mit `?testhooks` ist die Stall-Zeit aus (`&stabletime` schaltet sie wieder ein), damit
  Browser-Tests nicht von Zufallswechseln gestört werden.
- **Zufall von außen**: `registerStable(app, { rng })`; `main.js` übergibt `Math.random`.

## Oberfläche

- Nahansicht: achter Button `toPasture` zwischen „Nach dem Ritt" und „Aussehen/Name". Mit neun Zellen
  braucht das Smartphone-Fenster 568 × 320 drei Spalten; die Auswahl (sechs Zellen) behält dort die
  zwei Spalten, damit das Pferd seinen Platz behält (`orbit-camera`).
- Gasse: Button `pastureOpen` („Koppel", 44 px hoch) links von den Pfeilen; vor der leeren Box eines
  Pferdes draußen `bringIn` („Hereinholen", eine Zelle hoch, unten in der Mitte). Enter vor der leeren
  Box ist „Hereinholen"; die Pfeile der Nahansicht überspringen Pferde draußen.
- Koppel-Ansicht (`pasture-view.js`, Layout `pasture`): „Zurück" und ?-Button oben, Namens-Buttons in
  den Zellen (eine Reihe oder zwei Reihen zu vier im unteren Drittel), wartende Pferde zeigen das
  Symbol „wartet", das gehende „kommt"; ohne Pferd draußen der freundliche Hinweis.
- Kamera: `showPastureCamera` setzt die Koppel-Ansicht einmal und bei geändertem freiem Bereich
  (Größenänderung) sofort neu.

## Zurück, Verlust, Reiten

- „Zurück"/Esc beim Hinausgehen und beim Hereinholen: `settlePasses` stellt alle gehenden und
  wartenden Pferde an ihr Ziel (Speicher, Szene), dann Gasse vor der Box.
- Verlust der 3D-Darstellung: dasselbe, die Ansicht bleibt (`settle`).
- Reiten über das Hauptmenü: `riding-unit` holt ein Pferd von der Koppel beim Start in die Box.

## Tests

`pasture.test.js` (Auswahl über viele Seeds, Takt), `stable-time.test.js`, `stable-service.test.js`,
`stable-flow.test.js` (Ansichten, Warteschlange, Zurück, Einzug mit Pferden draußen),
`horse-record.test.js`, `stable-schema.test.js`, `riding-unit.test.js`, `walk-path.test.js` (Pläne,
Dauer, Wände mit echten Vertices), `paddock-pass.test.js`, `pasture-motion.test.js`,
`pasture-horses.test.js`, `stable-horses.test.js`, `stable-scene.test.js`, `stable-budget.test.js`,
`stable-layout.test.js`, `stable-hud.test.js`, `stable-icons.test.js`, `box-signs.test.js`,
`pasture-view.test.js`, `present-roster.test.js`, `stable-screen.test.js`, `test-hooks.test.js`,
`check-stable-docs.test.js`. Smoke `stable-pasture.spec.js` nur für das echte Bild, die echte CSS-Größe
der Buttons, echte Eingabe und das Neuladen (jeder Test nennt, warum ein Unit-Test nicht reicht).

## Offene Punkte

- Die Koppel-Ansicht hat einen festen Aussichtspunkt (Konzept, offener Punkt 5): kein Umsehen; Bedürfnisse auf der Koppel (6) bleiben unverändert (sie laufen nicht); Wetter und
  Tageszeit (9) gibt es nicht. Entscheidung der Umsetzung 2026-12-12: so lassen, Zoe prüft am Gerät.
- Die Auswahl hat auf dem Smartphone (568 × 320) zwei Spalten, die Nahansicht drei; die Kamera
  gleitet beim Öffnen einer Auswahl dort ein Stück. Nur Smartphone, `medium` oder kleiner.
- Die Pferde der Koppel-Ansicht haben keine eigenen Namens-Symbole; nur „wartet" hat ein Symbol.

## Anhang: Messwerte

Aus `turnOutPlan`/`bringInPlan` (`walk-path.js`) für alle acht Boxen, Pferd und Pony:

| Weg | Dauer des Plans | Grenze (Ticket) |
| --- | --- | --- |
| Hinaus (bis zur Übergabe auf die Koppel) | 5,37 bis 5,48 s | Richtwert 6 s, höchstens 12 s |
| Herein (Plan ab der Tür) | 5,10 bis 5,26 s, dazu höchstens 3,5 s Rufen (zusammen bis etwa 8,8 s: über dem Richtwert von 8 s, unter dem Höchstwert von 12 s) | Richtwert 8 s, höchstens 12 s |

Spielwerte: `TUNING.stable.pasture.turnOut` `{ targetS: 6, maxS: 12 }`, `bringIn`
`{ targetS: 8, maxS: 12, walkS: 3.5 }`, `callSpeedMps` 1,4, `autoMove` `{ meanS: 60, minS: 15, retryS: 6 }`.
Die Wände (Rückwand, Türpfosten, Fenster) werden mit den echten Vertices der Pferde und Ponys
geprüft; Ohrspitzen (2,225 m) gegen die Türhöhe (2,2 m): 3 cm Toleranz an der oberen Rückwand,
Fenster-Bildebene (`boxWindow.N.outlook`) ausgenommen (nur dieser neue Test).

---
id: STA-002
title: Stall-Fachlogik – Bedürfnisse, Pflege, Einzugs-Bedingungen, Bestand
status: ready-for-dev
platform: web
feature: docs/features/pferdestall/concept.md
priority: p1
depends_on: [STA-001]
effort: L
---
## Kontext
Betroffene Produkt-Plattformen: web (alle Geräte); der native Port (Branch `kmp-cmp`) übernimmt die
Regeln später.

Auslöser: Leitidee 3 der Architektur: Pflege ist Fachlogik. Jede Pflege-Aktion ändert den Zustand
eines Pferdes nach den Regeln des Konzepts und liefert genau eine Reaktion. Oberfläche, 3D und
Klang bilden die Reaktion später nur ab und enthalten selbst keine Regeln. Deshalb entsteht die
Fachlogik zuerst, als reine Funktionen und vollständig per Test abgesichert (TDD).

Welle laut Architektur: 1 (PR „Grundlagen"), parallel zu STA-003, STA-004, STA-005 und STA-006.
Dieses Ticket teilt mit keinem von ihnen eine Datei.

Sichtbar für das Kind: nichts. Es gibt noch keinen Stall-Bildschirm und keinen Spielstand für den
Stall. STA-001 liefert die festen Daten (Boxen, Vorgaben, Werkzeuge, Stellen, Spielwerte) und die
Nachbar-Regel der Boxen.

## Ziel
Alle Regeln zu Bedürfnissen, Pflege, Einzugs-Bedingungen und Bestand liegen als reine, geprüfte
Fachlogik vor. Für das Kind ändert sich noch nichts; alle späteren Stall-Tickets rufen diese Logik
auf, statt Regeln selbst zu entscheiden.

## Scope
- In:
  - Regel 3 und Regel 27 (Startzustand): `domain/stable/horse-record.js` (`createStartHorse`,
    `createMoveInHorse`, `sanitizeHorse`, `openNeeds`, `hasOpenNeeds`).
  - Regel 14 (Wirkung auf das Pferd), Regeln 16 bis 23 (Pflege): `domain/stable/care.js`
    (`applyRideNeeds`, `feed`, `water`, `groomStroke`, `groomSpot`, `pet`, `muckOut`, `bedDown`,
    `canBedDown`, `startAftercare`, `setBlanket`, `REACTIONS`).
  - Regel 19 (Fortschritt beim Putzen): `domain/stable/grooming.js` (`spotDone`, `toolDone`,
    `suggestedTool`, `spotDirt`). Die Datei hat STA-001 mit den Konstanten angelegt; dieses Ticket
    ergänzt dort nur diese Funktionen.
  - Regel 24 (Übergang „versorgt"): ergibt sich aus der Rückgabe der Pflege-Funktionen und
    `hasOpenNeeds`.
  - Regel 25 („mindestens", Box fest): `domain/stable/unlocks.js` (`metBoxes`).
  - Regeln 8, 25, 27, 33 (Bestand): `domain/stable/roster.js` (`pendingMoveIns`, `moveIn`,
    `resetStable`). Ein Einzug in eine Box, die schon ein Pferd hat, ändert nichts.
  - Bereinigung fehlerhafter Pferde-Angaben als reine Funktion (`sanitizeHorse`, SRT-Regel 47);
    STA-007 nutzt sie für den Spielstand. Die Zahl der gegebenen Extras wird dabei auf 0 bis zur
    Grenze begrenzt (Architektur, Abschnitt „Datenformat").
  - Reine Funktionen ohne Speichern, ohne Zeit, ohne Zufall, ohne Oberfläche. Spielwerte kommen
    als Parameter aus `TUNING.stable`.
  - Datei-Ownership: `horse-record.js`, `care.js`, `unlocks.js` und `roster.js` (alle in
    `domain/stable/`) sind neu und gehören nur diesem Ticket. Kein Smoke-Test: Es gibt nichts
    Sichtbares; geprüft wird per Unit-Test (TDD), dazu der Eigenschafts-Test aus dem Abschnitt
    „Tests" der Architektur (beliebige Folgen von Pflege-Aktionen erzeugen nie ein Bedürfnis).
  - Die Liste der Reaktionen ist geschlossen. Zuordnung der Wörter in den Akzeptanzkriterien:

    | Reaktion im Ticket | Architektur (`REACTIONS`) |
    | --- | --- |
    | frisst | `eats` |
    | satt | `full` |
    | trinkt | `drinks` |
    | kein Durst | `notThirsty` |
    | Schmutz fällt ab | `dirtFalls` |
    | Stelle fertig | `spotDone` |
    | Werkzeug fertig | `toolDone` |
    | schon sauber | `alreadyClean` |
    | genießt das Streicheln | `enjoysPet` |
    | ausgemistet | `mucked` |
    | eingestreut | `bedded` |
    | Box ist in Ordnung | `boxTidy` |
    | frisches Stroh fehlt | `needsBedding` |
    | erst ausmisten | `needsMucking` |
    | Trockenführen beginnt, Abspritzen beginnt | `walkStart`, `washStart` |
    | Decke aufgelegt, Decke abgenommen | `blanketOn`, `blanketOff` |
- Out:
  - Nachbar-Regel der Boxen für Gasse und Nahansicht (Regeln 4, 6): STA-001 (liegt bei den Daten).
  - Speichern, Versorgt-Zähler erhöhen, Lesemodell für Oberfläche und 3D, Bereinigung des ganzen
    Stall-Bereichs im Spielstand: STA-007.
  - Wann Bedürfnisse entstehen (Reiteinheit, reine Reitzeit) und Decke ab zu Beginn einer
    Reiteinheit: STA-008.
  - Navigation und was gerade gewählt ist (Regel 20, zweiter Teil): STA-003.
  - Darstellung von Schmutz, Schweiß, Glanz und Decke: STA-010. Bewegungen des Pferdes: STA-011.
  - Kopf zum Futter bzw. zur Tränke, Krippe und Tränke zeigen Hunger und Durst (Regel 15): STA-011
    (Bewegung des Kopfes), STA-012 (Krippe und Tränke je Box schaltbar), STA-013 (setzt Haltung,
    Krippe und Tränke aus dem Bestand), STA-018 (Prüfung Ende zu Ende). Die Fachlogik liefert dafür
    nur, welche Bedürfnisse offen sind.
  - Zustand der Box im Bild (Regeln 21, 32): STA-012 (Darstellung der drei Zustände), STA-013
    (setzt ihn aus dem Bestand), STA-020 (Ausmisten und Einstreuen bedienen). Die Fachlogik liefert
    nur den Zustand.
  - Nasses Fell nach dem Abspritzen (Regel 22; nur zum Anschauen, nicht gespeichert, kein Teil des
    Pferde-Zustands): STA-010 (Darstellung), STA-013 (Ablauf).
  - Zufriedene Reaktion beim letzten Bedürfnis, sichtbar und hörbar (Regel 17): STA-010 (Glanz),
    STA-011 (Bewegung), STA-006 (Klang). Ausgelöst wird sie vom gemeinsamen Pflege-Weg des
    Stall-Bildschirms (STA-016); STA-018 bis STA-020 rufen ihn nur auf. Erfüllt der Start von
    Trockenführen oder Abspritzen das letzte Bedürfnis, kommt sie erst, wenn das Pferd wieder in
    seiner Box steht: Der Pflege-Weg schiebt sie auf (STA-016), bis STA-020 das Ende oder den
    Abbruch des Ablaufs meldet.
  - Zuordnung jeder Reaktion zu Bewegung, Klang und Text: STA-016 (vollständig für die Liste
    dieses Tickets). Streicheln ist dort die erste Aktion; die übrigen Aktionen: STA-018 bis
    STA-020.
  - Bedienung der Pflege mit Ziehen und Antippen (Regeln 18, 23: welche Stelle zählt, Futter
    bleibt gewählt, ein neuer Tipp wirkt sofort): STA-014, STA-016 (Streicheln), STA-018, STA-019,
    STA-020.
  - Einstreuen ausgrauen, solange die Box schmutzig ist (Regel 21): STA-020. Die Fachlogik sagt
    nur, ob Einstreuen wählbar ist.
  - Ablauf von Trockenführen und Abspritzen (Dauer, vorzeitig beenden): STA-013, STA-020.
  - Reiten trotz offener Bedürfnisse (Regel 16, erster Satz): STA-021.
  - Neu erfüllte Einzugs-Bedingungen nach einer Pflege melden: STA-007 (Dienst), STA-016
    (Registrier-Stelle im gemeinsamen Pflege-Weg). Ankündigung und Einzugs-Moment: STA-022. Ab wann
    ein Einzug als geschehen gilt (Regel 26): STA-003 (Navigation), STA-007 (Speichern), STA-016
    (lässt den Einzug mit dem Beginn des Einzugs-Schritts speichern), STA-022 (Einzug im Spiel).
    „Fortschritt löschen" im Spielstand: STA-007; Sicherheitsabfrage: STA-022.

## Design (SSoT)
Kein UI. Reine Fachlogik; die Reaktionen werden erst im Stall-Bildschirm sichtbar und hörbar:
Streicheln mit STA-016, die übrigen Aktionen mit STA-018 bis STA-020 (Darstellung aus STA-010 und
STA-011, Klang aus STA-006).

## Akzeptanzkriterien
Geprüft wird die Fachlogik. „Reaktion" meint die Rückmeldung der Fachlogik auf eine Pflege-Aktion
(Wörter siehe Tabelle im Scope).

Startzustand:

- [ ] Das Startpferd beginnt mit Größe Pferd, ohne offene Bedürfnisse, ohne gegebene Extras, mit
  sauberer Box und ohne Decke. Das gilt für ein neues Startpferd (kein eigener Name, Brauner,
  Stern) und für eines, das Name, Fellfarbe und Abzeichen eines bestehenden Pferdes übernimmt
  (Regel 3, SRT-Regel 43).
- [ ] Ein Pferd, das in eine der Boxen 2 bis 8 einzieht, hat Größe, Fellfarbe und Abzeichen aus den
  Vorgaben seiner Box und keinen eigenen Namen (es gilt der Vorgabe-Name). Es beginnt ohne offene
  Bedürfnisse, ohne gegebene Extras, mit sauberer Box und ohne Decke (Regel 27).
- [ ] Ein Pferd mit fehlerhaften Angaben wird lesbar gemacht: Jede lesbare Angabe bleibt, jede
  unlesbare fällt auf die Vorgabe seiner Box zurück. Ein Putz-Stand behält nur bekannte Werkzeuge
  und Stellen und höchstens die festgelegte Zahl Striche je Stelle; ein Putz-Stand, in dem alles
  fertig ist, gilt als erfüllte Sauberkeit (SRT-Regel 47).
- [ ] Beim Lesbar-Machen wird die Zahl der gegebenen Extras auf 0 bis zur festgelegten Grenze
  begrenzt: Eine lesbare, aber zu große Zahl (z. B. 7 bei Grenze 3) bleibt nicht stehen, sondern
  gilt als die Grenze (Regel 18, SRT-Regel 47).

Bedürfnisse entstehen (Wirkung auf das Pferd):

- [ ] Entstehen für ein Pferd Bedürfnisse, sind danach Hunger, Durst, Sauberkeit und „verschwitzt"
  offen, seine Box ist schmutzig, und die Grenze für Extras ist wieder frei (kein Extra gilt als
  gegeben) (Regel 14).
- [ ] Ein schon erreichter Teilfortschritt verfällt dabei: Beim Putzen ist danach für jedes
  Werkzeug wieder jede seiner Stellen offen, und jede der 14 Körperstellen ist wieder voll
  schmutzig (Regel 14).
- [ ] Entstehen Bedürfnisse mehrmals nacheinander ohne Pflege dazwischen, ist der Zustand des
  Pferdes derselbe wie nach dem ersten Mal (Regel 14).
- [ ] Hat das Kind nur einen Teil erfüllt (z. B. Hunger und Durst) und entstehen erneut
  Bedürfnisse, sind wieder alle vier offen (Regel 14).
- [ ] Keine Folge von Pflege-Aktionen, in beliebiger Reihenfolge und Anzahl, öffnet ein Bedürfnis
  oder macht eine Box schmutzig (Regeln 14, 21).

Füttern und Tränken:

- [ ] Heu bei offenem Hunger: Der Hunger ist erfüllt, Reaktion „frisst". Durst, Sauberkeit und
  „verschwitzt" bleiben, wie sie waren (Regel 18).
- [ ] Heu ohne offenen Hunger: Kein Bedürfnis ändert sich, Reaktion „satt" (Regel 16).
- [ ] Wasser bei offenem Durst: Der Durst ist erfüllt, Reaktion „trinkt". Hunger, Sauberkeit und
  „verschwitzt" bleiben, wie sie waren (Regel 18).
- [ ] Wasser ohne offenen Durst: Kein Bedürfnis ändert sich, Reaktion „kein Durst" (Regel 16).
- [ ] Hafer, Karotte und Apfel erfüllen kein Bedürfnis, auch nicht bei offenem Hunger. Solange die
  Grenze nicht erreicht ist, ist die Reaktion „frisst" (Regel 18).
- [ ] Hafer, Karotte und Apfel zählen zusammen auf eine gemeinsame Grenze je Pferd (Richtwert 3).
  Ist sie erreicht, ist die Reaktion auf jedes weitere Extra „satt", und die Zahl der gegebenen
  Extras steigt nicht weiter (Regel 18).
- [ ] Extras zählen gleich, ob das Pferd offene Bedürfnisse hat oder nicht (Regel 16).
- [ ] Keine Pflege-Aktion macht die Grenze wieder frei. Sie wird frei, sobald für dieses Pferd
  Bedürfnisse entstehen (Regeln 14, 18).

Putzen:

- [ ] Ein Strich mit einem Werkzeug an einer seiner Stellen zählt nur für dieses Werkzeug an dieser
  Stelle. Ein Strich an einer noch nicht fertigen Stelle bei offener Sauberkeit, der sie nicht
  fertig macht, liefert „Schmutz fällt ab" (Regel 19).
- [ ] Eine Stelle ist für ein Werkzeug fertig, sobald es dort die festgelegte Zahl Striche
  ausgeführt hat (Richtwert 3 Striche je Stelle), und nicht früher. Der Strich, der sie fertig
  macht, liefert „Stelle fertig", solange das Werkzeug noch eine andere offene Stelle hat
  (Regel 19).
- [ ] Ein Werkzeug ist fertig, wenn alle seine Stellen fertig sind. Der Strich, der seine letzte
  offene Stelle und damit das Werkzeug fertig macht, liefert „Werkzeug fertig" (Regel 19).
- [ ] Antippen einer noch nicht fertigen Stelle bei offener Sauberkeit macht sie für das gewählte
  Werkzeug ganz fertig, egal wie viele Striche (weniger als die festgelegte Zahl) dort schon
  gezählt waren. Die Reaktion ist „Stelle fertig" bzw., wenn damit das Werkzeug fertig ist,
  „Werkzeug fertig" (Regel 23).
- [ ] Die Sauberkeit ist erfüllt, sobald alle 6 Werkzeuge alle ihre Stellen fertig haben (17 Paare
  aus Werkzeug und Stelle), und nicht früher (Regel 19).
- [ ] Die Reihenfolge ist frei: Jede Reihenfolge der Werkzeuge und Stellen führt zur erfüllten
  Sauberkeit, ohne Nachteil gegenüber der vorgeschlagenen Reihenfolge (Regel 19).
- [ ] Vorgeschlagen ist immer das erste noch nicht fertige Werkzeug in der Reihenfolge Striegel,
  Wurzelbürste, Kardätsche, Schwamm, Mähnenkamm, Hufkratzer. Ist die Sauberkeit nicht offen, gibt
  es keinen Vorschlag (Regel 19).
- [ ] Für jedes Werkzeug lässt sich ablesen, ob es fertig ist. Ist die Sauberkeit nicht offen, gilt
  jedes Werkzeug als fertig (Regel 19).
- [ ] Für jede der 14 Körperstellen lässt sich ablesen, wie schmutzig sie noch ist: voll schmutzig,
  wenn die Sauberkeit gerade offen wurde; mit jedem Strich eines ihrer Werkzeuge weniger; sauber,
  wenn alle Werkzeuge dieser Stelle dort fertig sind oder die Sauberkeit nicht offen ist
  (Regel 19).
- [ ] Ein Werkzeug wirkt nur an seinen Stellen: An einer anderen Stelle (z. B. Hufkratzer am Kopf)
  ändert sich nichts, und es gibt keine Reaktion (Regel 19).
- [ ] Ein Strich oder Antippen mit einem Werkzeug an einer seiner Stellen, die für dieses Werkzeug
  schon fertig ist, oder bei nicht offener Sauberkeit ändert den Putz-Stand nicht; Reaktion „schon
  sauber" (Regel 16).
- [ ] Striegel und Kardätsche nehmen bei jedem Strich und bei jedem Antippen eine aufgelegte Decke
  ab, auch wenn die Sauberkeit nicht offen ist. Wurzelbürste, Schwamm, Mähnenkamm und Hufkratzer
  lassen die Decke aufgelegt (Regeln 16, 22).

Streicheln:

- [ ] Streicheln liefert immer die Reaktion „genießt das Streicheln" und ändert weder Bedürfnisse
  noch Extras, Box oder Decke (Regeln 16, 20).

Box:

- [ ] Ausmisten macht aus einer schmutzigen Box eine ausgemistete; Reaktion „ausgemistet"
  (Regel 21).
- [ ] Einstreuen macht aus einer ausgemisteten Box eine saubere; Reaktion „eingestreut" (Regel 21).
- [ ] Einstreuen ist genau dann nicht wählbar, wenn die Box schmutzig ist. Wird es dort trotzdem
  ausgelöst, ändert sich nichts; Reaktion „erst ausmisten" (Regel 21).
- [ ] In einer sauberen Box ändern Ausmisten und Einstreuen nichts; Reaktion „Box ist in Ordnung"
  (Regel 21).
- [ ] Ausmisten in einer schon ausgemisteten Box ändert nichts: Die Box bleibt ausgemistet. Die
  Reaktion ist „frisches Stroh fehlt", ein freundlicher Hinweis, dass jetzt frisches Stroh fehlt,
  und nicht „Box ist in Ordnung" (Regel 21).
- [ ] Ausmisten und Einstreuen ändern kein Bedürfnis, und der Zustand der Box zählt nicht zu den
  offenen Bedürfnissen (Regel 17).

Nach dem Ritt und Decke:

- [ ] Der Start von Trockenführen erfüllt „verschwitzt" sofort, Reaktion „Trockenführen beginnt".
  Der Start von Abspritzen erfüllt „verschwitzt" sofort, Reaktion „Abspritzen beginnt". Beides ist
  gleichwertig (Regel 22).
- [ ] Ohne offenes „verschwitzt" liefern beide dieselbe Reaktion wie sonst, und kein Bedürfnis
  ändert sich (Regel 16).
- [ ] Der Start von Abspritzen nimmt eine aufgelegte Decke ab, auch ohne offenes „verschwitzt".
  Beim Trockenführen bleibt sie aufgelegt (Regeln 16, 22).
- [ ] Die Decke lässt sich jederzeit auflegen und abnehmen, mit und ohne offene Bedürfnisse;
  Reaktion „Decke aufgelegt" bzw. „Decke abgenommen". Das ändert kein Bedürfnis (Regeln 16, 22).

Pflege ohne offenes Bedürfnis:

- [ ] An einem Pferd ohne offene Bedürfnisse (z. B. neu eingezogen) ist jede Pflege-Aktion möglich.
  Sie liefert an jeder zulässigen Stelle genau eine freundliche Reaktion aus der festen Liste und
  ändert kein Bedürfnis (Regel 16).
- [ ] Die Zahl der gegebenen Extras, der Zustand der Box und die Decke ändern sich dabei genauso
  wie bei einem Pferd mit offenen Bedürfnissen (Regel 16).

Versorgt:

- [ ] Jede Pflege-Aktion meldet, welches Bedürfnis sie erfüllt hat, oder dass sie keines erfüllt
  hat (Regel 17).
- [ ] „Versorgt" ergibt sich genau bei der Aktion, die das letzte offene Bedürfnis erfüllt, egal
  welches der vier das ist und in welcher Reihenfolge die anderen erfüllt wurden (Regeln 17, 24).
- [ ] Ist „verschwitzt" das letzte offene Bedürfnis, ergibt sich „versorgt" schon mit dem Start von
  Trockenführen oder Abspritzen, nicht erst am Ende des Ablaufs (Regeln 22, 24).
- [ ] An einem Pferd ohne offene Bedürfnisse (z. B. neu eingezogen) ergibt keine Pflege-Aktion
  „versorgt" (Regeln 16, 24).
- [ ] „Versorgt" hängt nicht von der Box ab: Es ergibt sich auch bei schmutziger Box, und Ausmisten
  oder Einstreuen ergeben nie „versorgt" (Regel 17).
- [ ] Entstehen mehrmals Bedürfnisse, bevor alle erfüllt sind, ergibt das spätere Erfüllen aller
  vier genau einmal „versorgt" (Regel 24).

Einzugs-Bedingungen:

- [ ] Die Bedingung von Box 2, 3 bzw. 4 ist erfüllt, sobald Parcours 1, 3 bzw. 5 mindestens einmal
  beendet wurde (Regel 25).
- [ ] Die Bedingung von Box 5 bzw. 6 ist ab 3 bzw. 6 erhaltenen Auszeichnungen erfüllt, auch bei
  mehr (Regel 25).
- [ ] Die Bedingung von Box 7 bzw. 8 ist ab einem Versorgt-Zähler von 5 bzw. 15 erfüllt, auch bei
  mehr (Regel 25).
- [ ] Jede Box hängt nur an ihrer eigenen Bedingung: Ist z. B. nur die Bedingung von Box 5 erfüllt,
  gilt nur Box 5 als erfüllt, auch wenn die Boxen 2 bis 4 noch frei sind (Regel 25).
- [ ] Sind mehrere Bedingungen zugleich erfüllt, werden ihre Boxen in Reihenfolge der Box-Nummer
  genannt (Regeln 8, 25).
- [ ] Ohne beendeten Parcours, ohne Auszeichnung und mit Versorgt-Zähler 0 ist keine Bedingung
  erfüllt (Regel 25).

Bestand:

- [ ] Ein Einzug steht für jede Box an, deren Bedingung als erfüllt vermerkt ist und die noch kein
  Pferd hat. Mehrere stehen in Reihenfolge der Box-Nummer an (Regeln 8, 25).
- [ ] Ein Einzug belegt genau seine Box mit einem Pferd im Startzustand nach Regel 27. Danach steht
  für diese Box kein Einzug mehr an; die anderen Pferde und das gewählte Pferd bleiben unverändert
  (Regeln 25, 27).
- [ ] Jede Bedingung bringt genau ein Pferd: Für eine belegte Box steht nie wieder ein Einzug an,
  auch wenn ihre Bedingung weiter erfüllt ist (Regel 25).
- [ ] Ein Einzug in eine Box, die schon ein Pferd hat, ändert nichts: Das Pferd behält Name,
  Aussehen und Zustand (Regeln 25, 27, SRT-Regel 47).
- [ ] Zurücksetzen entfernt alle Pferde außer dem Startpferd. Das Startpferd behält Name, Größe,
  Fellfarbe und Abzeichen und ist danach das gewählte Pferd (Regel 33).
- [ ] Nach dem Zurücksetzen ist der Versorgt-Zähler 0, keine Einzugs-Bedingung ist als erfüllt
  vermerkt, kein Einzug steht an, und das Startpferd hat keine offenen Bedürfnisse, keine gegebenen
  Extras, eine saubere Box und keine Decke (Regel 33).

## Links
- Konzept: [../concept.md](../concept.md) Regeln 3, 8, 14, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25,
  27, 33; Begriffe „Bedürfnis", „Zustand der Box", „Extras", „Pflege-Aktion", „Versorgt";
  Grenzfälle „Pferd mit offenen Bedürfnissen wird erneut geritten", „Alle 8 Boxen belegt", „Zwei
  Bedingungen gleichzeitig erfüllt"
- Springreiten-Trainer-Konzept:
  [../../springreiten-trainer/concept.md](../../springreiten-trainer/concept.md) Regeln 43, 47
  (dieses Ticket ändert sie nicht; Bezug der Akzeptanzkriterien)
- Architektur:
  [../../../specs/pferdestall/architecture.md](../../../specs/pferdestall/architecture.md)
  Abschnitte „Leitideen" (3, 5), „Schichten und neue Module" (domain), „Datenformat"
  (`HorseRecord`, Bereinigung), „Fachlogik (domain/stable)" mit der Tabelle „Reaktionen",
  „Oberfläche" (gemeinsamer Pflege-Weg: zeigt die Reaktionen dieses Tickets, STA-016), „Tests"
- Vorgänger: STA-001 (feste Daten, Spielwerte; die Nachbar-Regel der Boxen liegt dort)
- Nachfolger (bauen direkt auf dieser Logik auf): STA-007
- Gleiche Welle, parallel: STA-003, STA-004, STA-005, STA-006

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

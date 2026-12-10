# Pferdestall (Konzept)

Status: freigegeben · Stand: 2026-12-10 · Plattform: Web (statisch, Browser auf PC, Tablet, Handy)

Änderungen nach der Freigabe vom 2026-12-05:

- 2026-12-06: Regel 4 um die Ausstattung von Stallgasse, Boxen und Waschplatz als Dekoration
  ergänzt. Auftrag des Product Owners („Stallgasse und Ställen fehlt es noch massiv an Details",
  Urteil zu den Bildern aus STA-012); umgesetzt mit STA-025a (Texturen) und STA-025b (Ausstattung und Licht). Die übrigen Regeln sind unverändert.
- 2026-12-06: Auslieferung umgeplant (Entscheidung des Users: Stall-Bildschirm vorziehen). Vor der
  Pflege kommt Release 2 „Stall ansehen, Pferd wählen und reiten"; bis Release 3 zeigt der Stall
  vorübergehend reduziertes Verhalten. Welche Regeln das betrifft und welches Ticket die
  Einschränkung aufhebt, steht in der Architektur („Release 2 – reduziertes Verhalten").
  Dauerhafte Übergangs-Ausnahme zu Regel 26, analog zu den Bedingungen, die beim ersten Start der
  Version mit dem Stall schon erfüllt sind: Einzugs-Bedingungen, die während Release 2 erfüllt
  werden, bekommen keine eigene Ankündigung, auch nicht mit Release 3. Ihre Pferde ziehen in
  Release 2 beim nächsten Öffnen des Stalls ohne Animation ein; steht ihr Einzug mit Release 3 noch
  an, trägt nur der Menüeintrag „Stall" das Zeichen. In Release 2 gibt es auch das Zeichen am
  Menüeintrag noch nicht (es kommt mit STA-022b zusammen mit dem Symbol „neues Pferd"); Zoe sieht
  ein verdientes Pferd also erst beim nächsten Öffnen des Stalls. Diese Ausnahme gilt per
  Koordinator-Entscheid vom 2026-12-06 (Empfehlung übernommen, vom User jederzeit änderbar); das
  Zeichen am Menüeintrag wird nicht in Release 2 vorgezogen. Sonst sind die
  Regeln unverändert.
- 2026-12-10: Rundum-Ansicht beim Putzen und ehrliche Rückmeldung „sauber" (Wunsch von Zoe: „Vielleicht
  wäre es auch gut, wenn man durch Wischen links, rechts sich um das Pferd drehen könnte, um das
  Pferd von allen Seiten zu sehen. Generell beim Putzen. Dann muss es aber wirklich sauber sein.").
  Neu: Regeln 40 und 41 (Abschnitt „Rundum-Ansicht beim Putzen"); ergänzt: Regeln 19, 23, 36 und 37,
  Begriffe, Nicht-Ziele, Grenzfälle, Plattform-Ausprägungen. Die Nummern 38 und 39 sind für die
  parallel geplanten Regeln „Führen" und „Fertigmachen" vergeben. Anlass war auch ein Fehler (Ticket
  STA-019, „Fehlerbehebung 2026-12-10"): Das abgewandte Vorderbein war von der Gasse aus fast nicht
  zu sehen, die Wurzelbürste wurde nie fertig, während das Spiel „Hier ist alles sauber" meldete.
  Entscheidungen (Empfehlung übernommen) 2026-12-10, vom User jederzeit änderbar; umgesetzt mit
  STA-031. Die übrigen Regeln sind unverändert.

## Ziel

Das Kind (Zielgruppe wie im [Springreiten-Trainer](../springreiten-trainer/concept.md), etwa
9 Jahre) hat einen Stall mit bis zu 8 eigenen Pferden und Ponys. Es sieht sich die Pferde in einem
3D-Stall an, füttert, putzt und streichelt sie, mistet die Box aus, versorgt sie nach dem Reiten und
wählt dort das Pferd, mit dem es reitet. Die Pflege orientiert sich an echter Reitstall-Praxis, damit
ein Kind, das selbst reitet, sie wiedererkennt. Sie ist freiwillig, macht Freude und erzeugt keinen
Druck: Pferde werden nur durch Reiten hungrig oder schmutzig, nie durch Wartezeit.

Weitere Pferde kommen als Belohnung dazu: für geschaffte Parcours, für Auszeichnungen und für
Pflege. Das Kind gestaltet jedes neue Pferd selbst (Name, Größe Pferd oder Pony, Fellfarbe,
Abzeichen).

## Begriffe

| Begriff         | Bedeutung                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stall           | 3D-Bereich mit 8 Boxen entlang einer Stallgasse und einem Waschplatz am Ende; Einstieg über das Hauptmenü.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Box             | Platz eines Pferdes im Stall. Eine Box ist belegt (Pferd wohnt dort) oder frei (zeigt ihre Einzugs-Bedingung).                                                                                                                                                                                                                                                                                                                                                                                                             |
| Startpferd      | Das erste Pferd in Box 1; im bestehenden Spielstand das bisherige Pferd aus „Mein Pferd".                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Gewähltes Pferd | Das Pferd, mit dem Parcours und freier Modus geritten werden; zuletzt im Stall mit „Reiten" gewählt.                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Gasse           | Ansicht des Stalls, in der die Kamera vor einer Box steht (Regel 4).                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Nahansicht      | Ansicht eines einzelnen Pferdes in seiner Box mit den Pflege-Buttons (Regel 6). Nicht zu verwechseln mit dem gewählten Pferd.                                                                                                                                                                                                                                                                                                                                                                                              |
| Rundum-Ansicht  | Die Nahansicht beim Putzen, in der das Kind mit der Kamera um das Pferd herumgehen kann (Regel 40). Das Pferd bleibt dabei stehen. Vier Blickrichtungen: Gassenseite (wie die Nahansicht), Schweif, Wandseite (abgewandte Seite), Kopf.                                                                                                                                                                                                                                                                                    |
| Reiteinheit     | Zeit auf dem Reitplatz mit einem Pferd. Sie beginnt mit dem Betreten des Reitplatzes (Vorstart bzw. freier Modus) und endet erst, wenn das Kind in den Stall oder ins Hauptmenü zurückkehrt oder die App geschlossen bzw. neu geladen wird. Vorstart, Parcours-Ritte (beendet oder abgebrochen), Ergebnisanzeige, Parcours-Auswahl („Zur Auswahl", „Nächster Parcours") und freier Modus dazwischen gehören zur selben Reiteinheit. Der Begriff „Ritt" behält seine Bedeutung aus dem Springreiten-Trainer (nur Parcours). |
| Reine Reitzeit  | Zeit einer Reiteinheit, in der geritten werden kann: ohne Pause, ohne Vorstart-Karte, ohne Ergebnisanzeige und Parcours-Auswahl, ohne Zeit im Hintergrund. Sie summiert sich über alle Ritte und den freien Modus einer Reiteinheit.                                                                                                                                                                                                                                                                                       |
| Pony            | Pferd mit kleinerer Größe (etwa 1,40 m statt 1,65 m Widerristhöhe); reitet und springt wie ein Pferd.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Bedürfnis       | Hunger, Durst, Sauberkeit (ein Bedürfnis für Fell, Beine, Kopf, Mähne/Schweif und Hufe), verschwitzt. Entsteht nur durch Reiten (Regel 14).                                                                                                                                                                                                                                                                                                                                                                                |
| Zustand der Box | Schmutzig, ausgemistet oder sauber (Regel 21); kein Bedürfnis.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Extras          | Hafer, Karotte und Apfel: Futter, das kein Bedürfnis stillt und je Pferd begrenzt ist (Regel 18).                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Pflege-Aktion   | Eine Handlung im Stall: füttern, tränken, ein Putzwerkzeug benutzen, streicheln, ausmisten, einstreuen, trockenführen, abspritzen, Decke auflegen oder abnehmen.                                                                                                                                                                                                                                                                                                                                                           |
| Versorgt        | Übergang eines Pferdes von „hat offene Bedürfnisse" zu „hat keine offenen Bedürfnisse".                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Einzug          | Moment, in dem ein neues Pferd seine Box bezieht.                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

## Nicht-Ziele

- Kein Bedürfnis-Verfall über echte Zeit; Pferde werden nicht krank, traurig, mager oder sterben;
  keine Erinnerungen oder Benachrichtigungen; keine Serien („jeden Tag spielen").
- Pflege beeinflusst das Reiten nicht: Pferde und Ponys reiten und springen gleich, kein Bonus, keine
  Strafe, keine Eigenschaften (Regel 43 des Springreiten-Trainers bleibt: Anpassung rein optisch).
  Einzige Ausnahme sind die Abstände, die von der sichtbaren Länge abhängen (Regel 12).
- Ein ungepflegtes Pferd sieht auf dem Reitplatz nicht schmutzig oder verschwitzt aus.
- Keine Spielwährung, kein Kaufen, kein Zufall beim Erhalt neuer Pferde, keine gesperrten Pferde
  mit Preis.
- Kein Verkaufen, Abgeben oder Löschen einzelner Pferde.
- Keine Zucht, keine Fohlen, kein Altern.
- Kein schädliches Futter zum Auswählen (Brot, Schokolade, Rasenschnitt); es wird auch kein
  „Fehler-Füttern" gespielt.
- Keine Pflicht-Pflege vor dem Reiten; Satteln geschieht automatisch.
- Kein Herumlaufen im Stall mit der Reit-Steuerung.
- Keine freie Kamera im Stall: Um das Pferd herumgehen gibt es nur beim Putzen (Regel 40), ohne
  Zoomen, ohne Kippen nach oben oder unten und ohne dass das Pferd sich dreht.
- Kein Weide-/Koppelbereich, kein Hufschmied, kein Tierarzt in dieser Version.
- Abspritzen und Trockenführen sind keine Mini-Spiele (sie laufen von selbst ab).

## Regeln

### Stall und Pferde

1. Das Hauptmenü MUSS „Stall" an der Stelle von „Mein Pferd" zeigen. Namen und Aussehen eines
   Pferdes werden im Stall je Pferd geändert; „Mein Pferd" entfällt.
2. Der Stall MUSS 8 Boxen haben. Box 1 gehört dem Startpferd und ist von Anfang an belegt. Jede der
   Boxen 2–8 gehört fest zu einer Einzugs-Bedingung (Regel 25).
3. Ein bestehender Spielstand MUSS beim ersten Öffnen dieser Version sein bisheriges Pferd (Name,
   Fellfarbe, Abzeichen) unverändert als Startpferd übernehmen; es ist das gewählte Pferd. Kein
   Fortschritt geht verloren (Regel 47 des Springreiten-Trainers). Das Startpferd (übernommen oder
   neu) beginnt mit Größe Pferd, ohne offene Bedürfnisse, ohne gegebene Extras, mit sauberer Box und
   ohne Decke.
4. Der Stall MUSS als 3D-Szene erscheinen: eine Stallgasse mit Boxen, in jeder belegten Box steht das
   Pferd sichtbar, und an der Box steht sein Name. Stallgasse, Boxen und Waschplatz MÜSSEN wie ein
   gepflegter echter Reitstall ausgestattet sein (Wände, Boden, Licht, Fenster mit Blick nach
   draußen, an jeder Box ein Namensschild). Diese Ausstattung ist Dekoration: Sie reagiert nicht auf
   Antippen und ist an belegten und freien Boxen gleich. Sie deutet keine Funktionen an, die es im
   Spiel nicht gibt (z. B. Weide, Tierarzt, Hufschmied), und zeigt in und an den Boxen nichts, was
   wie Futter, Wasser, eine Decke, Sattelzeug oder Pflegezeug aussieht.
   Das Kind bewegt sich nicht selbst durch den Stall. Es gibt zwei Ansichten:
   - Gasse: Die Kamera steht vor einer Box. Zwei Pfeil-Buttons (am PC auch die Pfeiltasten) lassen
     sie zur Nachbarbox gleiten, auch zu freien Boxen. An Box 1 und Box 8 endet die Reihe; der Pfeil
     in diese Richtung ist dort ausgegraut und ohne Wirkung.
   - Nahansicht (Regel 6): WENN das Kind eine belegte Box antippt bzw. anklickt (die Box, ihr
     Namensschild oder das Pferd darin), MUSS die Kamera zu dieser Box gleiten und ihre Nahansicht
     öffnen (ein Tipp genügt). Am PC öffnet auch Enter die
     Nahansicht der Box, vor der die Kamera steht. Das Antippen einer freien Box lässt die Kamera
     nur hingleiten; Enter vor einer freien Box bewirkt nichts.
5. Freie Boxen MÜSSEN ohne Pferd erscheinen und mit einem Symbol und kurzem Text zeigen, welche
   Bedingung dieser Box (Regel 25) das Pferd einziehen lässt. Sie zeigen keinen Fortschrittsbalken
   und keine Mahnung.
6. Die Nahansicht MUSS zeigen: das Pferd groß in seiner Box (die Vorderwand der Box mit Tür ist in
   der Nahansicht ausgeblendet, damit das ganze Pferd bis zu den Hufen, die Krippe und die Tränke
   frei zu sehen sind), seinen Namen, seine offenen Bedürfnisse
   als Symbole und sieben große Symbol-Buttons: Füttern, Putzen, Streicheln, Box, Nach dem Ritt,
   Aussehen/Name, Reiten. Alle sieben sind in der Nahansicht immer vorhanden, unabhängig von offenen
   Bedürfnissen. Füttern, Putzen, Box und Nach dem Ritt öffnen je eine Auswahl ihrer Futter,
   Werkzeuge bzw. Aktionen (Regeln 18, 19, 21, 22). Eine offene Auswahl ersetzt die sieben Buttons,
   die Pfeile und den ?-Button durch ihre eigenen Buttons, bis sie mit „Zurück" geschlossen wird; es ist immer
   höchstens eine Auswahl offen. Das Öffnen einer Auswahl wählt noch nichts; erst ein Tipp auf ein
   Futter oder Werkzeug wählt es (Regel 20). „Streicheln" streichelt das Pferd (Regel 20). Die Pfeil-Buttons (am PC auch die Pfeiltasten) wechseln in
   der Nahansicht zum nächsten belegten Pferd in dieser Richtung (freie Boxen werden übersprungen);
   gibt es in einer Richtung kein weiteres Pferd, ist der Pfeil ausgegraut und ohne Wirkung.
7. Rückwege: Jede Auswahl (Regel 6) und „Aussehen/Name" MÜSSEN mit „Zurück" in die Nahansicht
   führen, die Nahansicht mit „Zurück" in die Gasse, die Gasse mit „Zurück" ins Hauptmenü. Am PC
   wirkt Esc wie „Zurück". „Zurück" sieht aus wie im übrigen Spiel (Regel 57 des
   Springreiten-Trainers). Ausnahme ist „Aussehen/Name" direkt nach einem Einzug (Regel 26).
8. Einstieg in den Stall: Das Kind öffnet den Stall über das Hauptmenü, mit „Zum Stall" (Regel 29)
   oder mit „Zurück" aus der Parcours-Auswahl (Regel 28). WENN es den Stall öffnet, MUSS in dieser
   Reihenfolge erscheinen, was ansteht:
   1. der Abschnitt „Stall" der Bedienungs-Tipps, solange er noch nie mit „Verstanden" geschlossen
      wurde (Regel 37),
   2. alle anstehenden Einzüge nacheinander in Reihenfolge der Box-Nummer (Regel 26),
   3. das Ziel des Einstiegs: über das Hauptmenü die Gasse vor der Box des gewählten Pferdes, über
      „Zum Stall" und über „Zurück" aus der Parcours-Auswahl die Nahansicht des gewählten Pferdes.

   Einzug während eines Stallbesuchs: Wird eine Einzugs-Bedingung erfüllt, während das Kind im Stall
   ist (Regel 24), findet der Einzug statt, sobald es mit „Zurück" aus der Nahansicht in die Gasse
   wechselt; danach steht die Kamera in der Gasse vor der Box des eingezogenen Pferdes (bei
   mehreren: des zuletzt eingezogenen). Der Wechsel zum Nachbarpferd, eine Auswahl, „Aussehen/Name"
   und „Reiten" lösen keinen Einzug aus; verlässt das Kind den Stall über die Wahl nach „Reiten"
   (Regel 28), findet der Einzug beim nächsten Öffnen des Stalls statt. „Zurück" aus der Wahl selbst
   ist kein Öffnen des Stalls (das Kind hat ihn nicht verlassen).

9. Leistung: Der Stall MUSS die beim Reiten erreichte bzw. eingestellte Grafikstufe nutzen; die
   Automatik misst im Stall nicht und stuft dort nicht um (Regel 4 des Springreiten-Trainers misst
   nur beim Reiten). Auf „Hoch" MÜSSEN sich alle Pferde bewegen (stehen, Kopf drehen, Ohren spielen,
   am Heu fressen; Fressen nur, solange bei diesem Pferd kein Hunger offen ist). Auf „Niedrig" und „Mittel" MUSS nur das Pferd, vor dessen Box die Kamera steht
   bzw. dessen Nahansicht offen ist, voll dargestellt und animiert sein; die übrigen MÜSSEN ruhig und
   vereinfacht dargestellt werden. Stall und Reitplatz DÜRFEN nie gleichzeitig im
   Grafikspeicher liegen: Beim Wechsel MUSS die eine Szene freigegeben sein, bevor die andere
   aufgebaut wird. Die Speicher-Abschätzung der Grafikstufen (Regel 4 des Springreiten-Trainers)
   MUSS für den Stall genauso gelten wie für den Reitplatz: Auf jeder Stufe DARF der Stall nicht
   mehr Grafikspeicher brauchen als der Reitplatz auf dieser Stufe. Auf der beim Reiten automatisch erreichten Stufe MÜSSEN auch im Stall im Mittel
   mindestens 50 fps erreicht werden (wie Regel 3 des Springreiten-Trainers). Ist die
   Bildraten-Anzeige eingeschaltet, zeigt sie die Bildrate auch im Stall.
10. Der Absturzschutz gilt im Stall wie beim Reiten. FALLS im Stall die 3D-Darstellung verloren geht
    (auch während der Stall geladen wird), DANN MUSS eine Hinweis-Ebene über dem Stall erscheinen (Hinweis; nach Zeitablauf „Bitte lade die
    Seite neu" mit Button, wie im Pausemenü beim Reiten); nach der Wiederherstellung MUSS der Stall
    im selben Zustand weiter bedienbar sein. Ein laufendes Trockenführen oder Abspritzen endet bei
    einem Verlust wie mit „Zurück" (Regel 22); ein laufender Einzug gilt als abgeschlossen
    (Regel 26). Die Folgen für die Grafikstufe sind dieselben wie in
    Regel 4 des Springreiten-Trainers.

### Aussehen und Ponys

11. Für jedes Pferd MUSS das Kind Name (1–16 Zeichen, Regeln wie Regel 43 des
    Springreiten-Trainers), Größe (Pferd oder Pony), Fellfarbe und Kopfabzeichen wählen und
    jederzeit ändern können. Fellfarben: Fuchs, Brauner, Rappe, Schimmel, Schecke, Falbe, Palomino.
    Kopfabzeichen: keins, Stern, Blesse, Schnippe.
12. Ein Pony MUSS sichtbar kleiner sein (Widerristhöhe etwa 1,40 m statt 1,65 m) und typische
    Pony-Merkmale haben: dichtere, längere Mähne und längerer Schweif, im Verhältnis kürzere Beine
    (Brusttiefe am Widerrist 0,50–0,55 × Widerristhöhe; beim Pferd sind es etwa 0,45) und ein
    kräftigerer Rumpf; die Körperlänge darf
    1,0–1,1 × Widerristhöhe betragen. Die übrigen Körperbau-Regeln für das Pferd (Regel 24 des
    Springreiten-Trainers: Kruppenhöhe, Hinterhand, Sitzbeinhöcker, Lot, Beckenbewegung) gelten
    unverändert. Sattel und Kamera MÜSSEN zur Größe passen. Der Reiter bleibt gleich groß und sitzt
    auf dem Pony entsprechend tiefer. Abstände, die von der sichtbaren Länge des Pferdes abhängen
    (Stopp am Zaun, Rückwärtsrichten an Hindernissen und Zaun), MÜSSEN zum Körper des Ponys passen:
    Beim Rückwärtsrichten folgen sie seiner kürzeren Länge. Beim Stopp vorn MUSS der Abstand so
    gewählt sein, dass der tiefer getragene Kopf auch in den Ruhe-Gesten und beim Anhalten nie in den Zaun taucht; er
    darf wie beim Pferd über den Zaun reichen.
13. Pferd und Pony MÜSSEN beim Reiten und Springen dieselben Regeln und Spielwerte haben
    (Absprungzone, Risiko, Tempo, Wendigkeit, Wertung), außer den längenabhängigen Abständen nach
    Regel 12.

### Bedürfnisse

14. Bedürfnisse MÜSSEN nur durch Reiten entstehen. Für das gerittene Pferd entstehen sie in einer
    Reiteinheit, sobald (a) ein Parcours-Ritt beendet wird oder (b) die reine Reitzeit dieser
    Reiteinheit die Mindest-Reitzeit erreicht (Spielwert, Richtwert 45 Sekunden); je Reiteinheit
    höchstens einmal. In diesem Moment sind Hunger, Durst, Sauberkeit und „verschwitzt" offen
    (schon erreichter Teilfortschritt verfällt), die Box des Pferdes ist schmutzig, und die Grenze
    für Extras (Regel 18) ist wieder frei. Das wird sofort gespeichert und gilt auch, wenn die App
    danach geschlossen wird. Kürzere Reiteinheiten ohne beendeten Ritt ändern nichts. Ohne Reiten
    verändern sich Bedürfnisse und Box nie, auch nicht über Tage. Mehrmals reiten ohne Versorgung
    dazwischen addiert nichts.
15. Offene Bedürfnisse MÜSSEN im Stall am Pferd sichtbar sein (Schmutzflecken im Fell, Schweiß, Pferd
    dreht den Kopf zum Futter bzw. zur Tränke; sind Hunger und Durst zugleich offen, zum Futter)
    und in der Nahansicht als Symbole. Krippe und Tränke jeder Box zeigen dasselbe: Solange Hunger
    offen ist, ist die Krippe leer, sonst liegt Heu darin; solange Durst offen ist, steht wenig
    Wasser in der Tränke, sonst ist sie gefüllt. Auf „Niedrig" und
    „Mittel" MUSS das nur das voll dargestellte Pferd zeigen (Regel 9); vereinfacht dargestellte
    Pferde zeigen keine Bedürfnisse. Auf dem Reitplatz
    sieht jedes Pferd immer gepflegt aus. Texte und Darstellung sind neutral-freundlich („Möchtest du
    Heu geben?"), nie traurig, vorwurfsvoll oder drängend.
16. Ein Pferd mit offenen Bedürfnissen MUSS trotzdem jederzeit geritten werden können. Alle
    Pflege-Aktionen MÜSSEN auch ohne offenes Bedürfnis möglich sein (z. B. bei neuen, noch nie
    gerittenen Pferden); das Pferd reagiert dann freundlich (z. B. zeigt, dass es satt oder schon
    sauber ist), ohne dass sich ein Bedürfnis ändert. Die Grenze für Extras (Regel 18), der Zustand
    der Box (Regel 21) und die Decke (Regel 22) ändern sich dabei wie beschrieben.
17. WENN das letzte offene Bedürfnis erfüllt wird, MUSS das Pferd sichtbar zufrieden reagieren (Ohren
    entspannt, Schnauben, für einige Sekunden glänzendes Fell, Wiehern). Erfüllt der Start von
    Trockenführen oder Abspritzen (Regel 22) das letzte Bedürfnis, reagiert das Pferd so, sobald es
    wieder in seiner Box steht. Die Box ist kein Bedürfnis: Ausmisten ist
    freiwillig und zählt nicht für „versorgt" (Regel 24).

### Pflege

18. Füttern: Das Kind MUSS Heu, Hafer, Karotte und Apfel geben und Wasser auffüllen können, durch
    Ziehen zum Maul bzw. zur Tränke oder durch Antippen von Futter und dann Pferd (bei Wasser: dann
    Tränke). Nur Heu stillt den
    Hunger, nur Wasser den Durst. Hafer, Karotte und Apfel sind Extras mit einer gemeinsamen Grenze
    je Pferd (Anzahl ist ein Spielwert, Richtwert 3); ist sie erreicht, zeigt das Pferd freundlich,
    dass es satt ist, und nimmt kein Extra mehr. Die Grenze wird wieder frei, sobald für dieses Pferd
    nach Regel 14 Bedürfnisse entstehen. Das Pferd kaut sichtbar und hörbar. Beim Antippen zählt
    jede Stelle des Pferdes, beim Ziehen der Kopf des Pferdes. Ein Futter, das woanders losgelassen
    oder angetippt wird, bewirkt nichts und bleibt gewählt.
19. Putzen: Es MUSS 6 Werkzeuge geben, in der echten Reihenfolge vorgeschlagen: Striegel,
    Wurzelbürste, Kardätsche, Schwamm, Mähnenkamm, Hufkratzer. Das Kind wischt mit dem Werkzeug über
    das Pferd; Schmutz fällt sichtbar und hörbar ab. Die Reihenfolge ist ein Vorschlag (das nächste
    Werkzeug ist hervorgehoben); eine andere Reihenfolge ist erlaubt und wird nicht bestraft. Jedes
    Werkzeug wirkt an seinen Körperstellen: Striegel und Kardätsche an den drei Stellen des Körpers
    (Hals und Schulter, Rücken und Bauch, Kruppe), Wurzelbürste an den vier Beinen, Schwamm am Kopf,
    Mähnenkamm an zwei Stellen (Mähne, Schweif), Hufkratzer an den vier Hufen. Alle Stellen MÜSSEN in der
    Nahansicht erreichbar sein, ohne das Pferd zu drehen; die Stellen der abgewandten Seite MÜSSEN
    außerdem in der Rundum-Ansicht von ihrer Seite aus zu sehen und zu treffen sein (Regel 40). Eine
    Körperstelle ist für ein Werkzeug fertig, wenn es dort eine feste Zahl Striche ausgeführt hat
    (Spielwert, Richtwert 3 Striche je Stelle). Das
    Bedürfnis Sauberkeit ist erfüllt, wenn alle 6 Werkzeuge alle ihre Stellen fertig bearbeitet
    haben, auch die Beine und Hufe der abgewandten Seite (die Stellen von Körper, Kopf, Mähne und
    Schweif gelten für das ganze Pferd); jedes Werkzeug zeigt, ob es fertig ist. Was das Pferd an
    einer schon fertigen Stelle zeigt, regelt Regel 41. Die Spielwerte MÜSSEN so gewählt sein, dass ein
    vollständiges Putzen mit Ziehen höchstens etwa 2 Minuten und mit Antippen (Regel 23) höchstens
    etwa 1 Minute dauert.
20. Streicheln: Das Kind MUSS das Pferd an Hals und Schulter streicheln können: durch Ziehen über
    die Stelle oder Antippen der Stelle, solange die Hand gewählt ist, oder durch einen Tipp auf den
    Button „Streicheln" (das Spiel streichelt dann selbst am Hals). Das Pferd reagiert (Schnauben,
    Ohren entspannt, stupst mit der Nase). In der Nahansicht ist immer genau eines gewählt: die
    Hand, ein Werkzeug oder ein Futter. Die Hand ist gewählt, wenn die Nahansicht geöffnet wird,
    wenn eine Auswahl geöffnet wird (bis das Kind dort etwas wählt) und wenn eine Auswahl
    geschlossen wird.
21. Box: Das Kind MUSS die Box ausmisten (Mistgabel) und danach frisch einstreuen können. Eine Box
    hat drei Zustände: schmutzig, ausgemistet, sauber. Ausmisten macht aus „schmutzig"
    „ausgemistet", Einstreuen aus „ausgemistet" „sauber"; Einstreuen ist erst nach dem Ausmisten
    wählbar (vorher ausgegraut). In einer sauberen Box zeigen beide Aktionen nur eine kurze
    freundliche Reaktion ohne Änderung. In einer ausgemisteten Box zeigt die Mistgabel freundlich,
    dass jetzt frisches Stroh fehlt, ohne Änderung. Eine Box wird nur nach Regel 14 schmutzig.
22. Nach dem Ritt: Das Kind MUSS das Pferd trockenführen oder abspritzen können; beides ist
    gleichwertig und erfüllt das Bedürfnis „verschwitzt". Beides startet mit einem Tipp und läuft
    dann von selbst ab (Dauer ist ein Spielwert, Richtwert 10–15 Sekunden): Beim Trockenführen geht
    das Pferd im Schritt mit der Kamera durch die Stallgasse und zurück in seine Box; beim
    Abspritzen geht es zum Waschplatz am Ende der Stallgasse und wird mit dem Wasserstrahl
    abgespritzt. „Verschwitzt" ist mit dem Start des Ablaufs erfüllt und gespeichert. Während des
    Ablaufs sind die Buttons der Auswahl ohne Wirkung; „Zurück" bzw. Esc beendet den Ablauf
    vorzeitig, das Pferd steht dann sofort wieder in seiner Box (Nahansicht). Wird die App
    währenddessen geschlossen, steht das Pferd beim nächsten Öffnen in seiner Box. Nach dem Ablauf
    (regulär oder vorzeitig beendet) ist die Auswahl geschlossen. Nach dem Abspritzen ist das Fell
    kurz nass und trocknet von selbst (nur zum Anschauen, nicht gespeichert; nach dem Verlassen des
    Stalls ist es trocken). Außerdem MUSS das Kind dem Pferd
    jederzeit eine Decke auflegen und wieder abnehmen können (dritte Aktion der Auswahl „Nach dem
    Ritt"). Die Decke ist nur zum Anschauen und nur im Stall sichtbar. Sie wird automatisch
    abgenommen, wenn das Kind ein Putzwerkzeug für den Körper benutzt (Striegel, Kardätsche), wenn
    das Abspritzen beginnt und zu Beginn jeder Reiteinheit; beim Trockenführen bleibt sie aufgelegt.
23. Jede Pflege-Aktion mit Ziehen (Füttern, Putzen, Streicheln, Ausmisten, Einstreuen) MUSS auch ohne
    Ziehen bedienbar sein: Antippen bzw. Anklicken des Werkzeugs oder Futters und dann der
    Körperstelle bzw. des Pferdes oder der Box; das Spiel führt die Bewegung dann an dieser Stelle
    selbst aus. Beim Füttern zeigt das Spiel das Futter am Maul des Pferdes (nicht an der
    angetippten Stelle), auch wenn das Kind Hals, Schulter oder Kruppe antippt (geändert am
    2026-12-09, Entscheidung des Product Owners). Beim Putzen macht ein Tipp auf eine
    Körperstelle diese Stelle für das gewählte Werkzeug ganz fertig (das Spiel führt alle Striche
    aus). Beim Streicheln genügt ein Tipp auf Hals oder Schulter oder auf den Button „Streicheln".
    Am PC genügt die Maus. Ein Ziehen darf auf dem Button des Werkzeugs bzw. Futters beginnen (das
    wählt es zugleich) oder, wenn es schon gewählt ist, direkt im Bild; bei offener Auswahl
    „Putzen" beginnt ein solches Ziehen auf dem Pferd, auf freier Fläche ist es Herumgehen (Regel
    40). Ein neuer Tipp wirkt sofort, auch wenn das Spiel gerade noch eine Bewegung ausführt; es
    wird nichts aufgestaut.

### Rundum-Ansicht beim Putzen

40. Rundum-Ansicht: SOLANGE die Auswahl „Putzen" offen ist, MUSS das Kind mit der Kamera um das
    Pferd herumgehen können, ganz herum und in beide Richtungen ohne Ende, auch auf die abgewandte
    Seite (Wandseite). Das Pferd bleibt dabei an seinem Platz stehen und dreht sich nicht.
    - Wischen: Ein Wischen, das auf freier Fläche des Bildes beginnt (nicht auf dem Pferd, nicht
      auf einem Button) und überwiegend waagrecht ist, dreht die Kamera um das Pferd, sobald es
      eine Mindeststrecke (Spielwert, wie beim Strich) zurückgelegt hat; ein schräges Wischen dreht
      nur mit seinem waagrechten Anteil. Die Kamera folgt dem Finger bzw. der Maus und bleibt beim
      Loslassen stehen (kein Nachlaufen). Das Bild folgt dem Finger wie ein Drehteller: Wischt das
      Kind nach links, dreht sich das Pferd im Bild nach links (die Kamera geht dabei rechts herum
      um das Pferd). Ein Wischen über die ganze Breite des freien Bildes entspricht etwa einer
      halben Runde. Überwiegend senkrechtes Wischen, ein Druck unter der Mindeststrecke und
      Antippen freier Fläche bewirken nichts.
    - Vorrang des Putzens: Ein Druck, der auf dem Pferd beginnt, ist Putzen bzw. Streicheln (Regeln
      19, 20), auch wenn er danach über freie Fläche geht; ein Ziehen, das auf einem Werkzeug-Button
      beginnt, ist Ziehen des Werkzeugs (Regel 23). Was ein Druck ist, entscheidet sein Anfang. Als
      „auf dem Pferd" zählt jede Stelle des Pferdes, unabhängig vom gewählten Werkzeug.
    - Ohne Wischen (Regel 23): Zwei Buttons „um das Pferd gehen" links und rechts (am PC auch die
      Pfeiltasten ← und →) drehen das Bild wie ein Wischen in ihre Richtung: Der linke dreht das
      Pferd im Bild nach links wie ein Wischen nach links. Sie zeigen gebogene Dreh-Pfeile (nicht
      die geraden Pfeile der Gasse), weil sie anders wirken als die Pfeile beim Wechseln der Box
      (Regel 4); auch die Pfeiltasten wirken beim Putzen so und nicht wie in der Gasse. Jeder Tipp
      führt bis zur nächsten der vier Blickrichtungen (ein Viertelkreis von einer aus); die
      Kamera gleitet dorthin. Ein Tipp während des Gleitens gilt sofort ab der aktuellen Lage. Die
      Pfeil-Buttons der Nahansicht (Regel 6) sind bei offener Auswahl ersetzt; diese zwei Buttons
      stehen an ihrem Platz. In den anderen Auswahlen bewirken die Pfeiltasten nichts.
    - Sicht: Die Kamera hält das ganze Pferd im freien Bildbereich, aus jeder Richtung etwa gleich
      groß (gleiche Höhe des Pferdes im Bild) und mit der Kamera auf derselben Höhe wie in der
      Nahansicht. Hinter dem Pferd geht sie mit Abstand vorbei (mindestens ein fester Abstand zur
      Hinterhand, Spielwert, Richtwert 2 m; wie man es im Reitstall lernt). Wände, Trennwände,
      Ausstattung (auch Krippe und Tränke) und Nachbarpferde, die zwischen Kamera und Pferd stehen,
      werden ausgeblendet, solange sie im Weg sind; sie verdecken nichts und sind kein Ziel. So
      bleibt in der Blickrichtung Kopf das Gesicht frei. Das Pferd und die Einstreu der eigenen Box
      bleiben immer sichtbar.
    - Treffen: Aus jeder Lage der Kamera MUSS jede sichtbare Stelle so zu treffen sein wie in der
      Nahansicht (Regeln 19, 23); was das Pferd selbst verdeckt, wird nicht getroffen. Die Beine
      und Hufe der Wandseite bleiben von der Gassenseite aus nach Regel 19 zu treffen (und
      umgekehrt). Ausnahme: Ist ein Bein oder Huf für das Werkzeug fertig, gibt es den Strahl an
      ein offenes Bein oder einen offenen Huf desselben Paars (vorn oder hinten) weiter, das dahinter
      liegt.
    - Anfang und Ende: Beim Öffnen der Auswahl „Putzen" steht die Kamera wie in der Nahansicht auf
      der Gassenseite. Mit „Zurück" (bzw. Esc) gleitet sie von der aktuellen Lage zurück in die
      Nahansicht. Die Lage wird nicht gespeichert.
    - Pferd und Stimmung: Das Herumgehen ändert kein Bedürfnis und zeigt keine eigene Reaktion des
      Pferdes, kein Geräusch und keinen Text; das Pferd steht ruhig. Beim Gleiten nach einem Button
      laufen Bewegungen (Reaktion, gehobener Huf, Spiel-Striche eines Tipps) weiter. Ein Wischen zum
      Herumgehen beendet die Spiel-Striche eines Tipps wie ein neuer Druck; die Stelle bleibt dabei
      fertig (Regel 23). Reaktion und gehobener Huf laufen auch beim Wischen weiter.
    - Ist am Gerät „Bewegung reduzieren" eingestellt (Systemeinstellung), gleitet die Kamera bei den
      Buttons und bei „Zurück" so kurz wie beim Wechsel der Box; das Folgen beim Wischen bleibt.
    - Leistung: Regel 9 gilt auch beim Herumgehen (im Mittel mindestens 50 fps auf der beim Reiten
      automatisch erreichten Stufe), aus jeder Lage der Kamera.
41. Rückmeldung an fertigen Stellen: WENN das Kind mit einem Werkzeug eine Stelle bearbeitet, die für
    dieses Werkzeug schon fertig ist, MUSS das Pferd freundlich zeigen, dass diese Stelle sauber ist,
    ohne Änderung. Der Text richtet sich danach, was noch offen ist (Sinn; der genaue Wortlaut steht
    in den Texten des Spiels):
    - Das Werkzeug hat noch offene Stellen: „Hier ist es schon sauber". Dazu zeigt das Spiel, wo
      noch etwas fehlt: Liegt eine offene Stelle dieses Werkzeugs im Blick, leuchtet sie kurz auf;
      sonst leuchtet der Button „um das Pferd gehen" kurz auf, der auf kürzerem Weg zur nächsten
      offenen Stelle führt (kürzerer Weg = kleinerer Drehwinkel der Kamera, bis eine offene Stelle
      dieses Werkzeugs nach Regel 40 „Treffen" zu treffen ist; bei gleich langen Wegen der rechte). „Im Blick" heißt: von der aktuellen
      Lage aus nach Regel 40 „Treffen" zu treffen.
    - Das Werkzeug ist fertig, die Sauberkeit aber noch offen (andere Werkzeuge fehlen): „Mit
      diesem Werkzeug ist alles fertig"; kein Hinweis.
    - Die Sauberkeit ist nicht offen: „Hier ist alles sauber"; kein Hinweis.
    Der Hinweis ist ein Angebot, kein Zwang; er erscheint nur nach einer solchen Aktion.

### Neue Pferde

24. Der Versorgt-Zähler MUSS um 1 steigen, wenn ein Pferd versorgt wird (letztes offenes Bedürfnis
    erfüllt). Er gilt über alle Pferde. Wurde ein Pferd mehrmals geritten und dann einmal versorgt,
    zählt das 1.
25. Jede der Boxen 2–8 hat fest eine Einzugs-Bedingung. Sobald eine Bedingung erstmals erfüllt ist,
    MUSS ein neues Pferd in genau diese Box einziehen, unabhängig davon, ob andere Boxen noch frei
    sind (Boxen können sich außer der Reihe füllen):

    | Box | Bedingung                   |
    | --- | --------------------------- |
    | 2   | Parcours 1 beendet          |
    | 3   | Parcours 3 beendet          |
    | 4   | Parcours 5 beendet          |
    | 5   | 3 Auszeichnungen erhalten   |
    | 6   | 6 Auszeichnungen erhalten   |
    | 7   | Versorgt-Zähler erreicht 5  |
    | 8   | Versorgt-Zähler erreicht 15 |

    Bedingungen gelten als „mindestens" erreicht: Bei einem bestehenden Spielstand MÜSSEN Pferde,
    deren Bedingungen schon erfüllt sind, beim ersten Öffnen des Stalls einziehen (Regel 8).

26. WENN eine Einzugs-Bedingung erfüllt wird, MUSS das Spiel das kurz ankündigen, genau so wie
    Auszeichnungen (Regeln 35 und 49 des Springreiten-Trainers): Wird sie bei Rittende erfüllt
    (Parcours beendet oder eine Auszeichnung „bei Rittende"), steht die Ankündigung in der
    Ergebnisanzeige, ohne Einblendung. Wird sie mitten im Reiten erfüllt (durch eine „sofort"
    vergebene Auszeichnung, auch im Vorstart, im freien Modus und in einem später abgebrochenen
    Ritt), erscheint sie als kurze Einblendung ohne Unterbrechung, nach der Einblendung der
    Auszeichnung, und nicht noch einmal in der Ergebnisanzeige. Im Stall (Versorgt-Zähler) erscheint
    sie als kurze Einblendung.
    Solange Einzüge anstehen, MUSS der Menüeintrag „Stall" im Hauptmenü ein kleines Zeichen für ein
    neues Pferd tragen. Für Bedingungen, die schon erfüllt sind, wenn das Kind die
    Version mit dem Stall zum ersten Mal startet (Regel 25), gibt es keine eigene Ankündigung; das
    Zeichen genügt. Die Ankündigung nennt weder Name noch Box („Ein neues Pferd zieht in deinen
    Stall ein!").
    Der Einzug selbst (Pferd kommt in seine Box, Freude) findet im Stall statt (Regel 8); er läuft
    von selbst ab und gilt als geschehen und gespeichert, sobald er beginnt (wird die App
    währenddessen geschlossen, steht das Pferd beim nächsten Öffnen mit seinen Vorgaben in seiner
    Box). Nach dem
    Einzug zeigt das Spiel die Vorgaben des Pferdes (Regel 27) in „Aussehen/Name"; das Kind kann sie
    ändern und später jederzeit wieder ändern. Dort gibt es statt „Zurück" nur „Weiter" (am PC wirkt
    Esc wie „Weiter"): Es übernimmt die angezeigten Werte und setzt die Reihenfolge fort (nächster
    anstehender Einzug, danach das Ziel nach Regel 8). Ein unveränderter Vorgabe-Name gilt dabei
    nicht als eigener Name (Regel 27).
27. Die Vorgaben neuer Pferde stehen fest je Box (kein Zufall). Der Vorgabe-Name folgt der
    eingestellten Sprache, solange das Kind keinen eigenen Namen vergeben hat (wie „Blitz"/„Flash" in
    Regel 43 des Springreiten-Trainers); als eigener Name zählt nur ein Name, der sich vom
    Vorgabe-Namen der eingestellten Sprache unterscheidet:

    | Box | Name Deutsch / Englisch | Größe | Fellfarbe | Abzeichen |
    | --- | ----------------------- | ----- | --------- | --------- |
    | 2   | Sonne / Sunny           | Pony  | Palomino  | Blesse    |
    | 3   | Komet / Comet           | Pferd | Rappe     | Stern     |
    | 4   | Wolke / Cloud           | Pferd | Schimmel  | keins     |
    | 5   | Keks / Cookie           | Pony  | Schecke   | Schnippe  |
    | 6   | Flamme / Flame          | Pferd | Fuchs     | Blesse    |
    | 7   | Karamell / Caramel      | Pony  | Falbe     | Stern     |
    | 8   | Luna / Luna             | Pferd | Rappe     | Schnippe  |

    Ein neues Pferd beginnt ohne offene Bedürfnisse, ohne gegebene Extras, mit sauberer Box und
    ohne Decke.

### Reiten mit dem gewählten Pferd

28. In der Nahansicht MUSS „Reiten" das Pferd zum gewählten Pferd machen, es in der Box sichtbar
    satteln (kurze Animation, kein eigener Schritt) und die Wahl „Freier Modus" oder „Parcours"
    zeigen. Die Wahl ist sofort bedienbar, auch während das Pferd noch gesattelt wird. Trägt das
    Pferd eine Decke, ist sie nicht zu sehen, solange es gesattelt ist; aufgelegt bleibt sie bis zum
    Beginn der Reiteinheit (Regel 22). Die Wahl erscheint im Stall (Stall-Atmosphäre, Regel 35); die Parcours-Auswahl ist die
    bekannte Anzeige mit Menü-Melodie. „Zurück" aus der Wahl führt in die Nahansicht (Pferd wieder ohne Sattel, es bleibt das
    gewählte Pferd). Hat das Kind den
    Stall über diese Wahl verlassen („Parcours" oder „Freier Modus"), MUSS „Zurück" aus der
    Parcours-Auswahl in den Stall zur Nahansicht dieses Pferdes führen (Regel 8), auch wenn die
    Parcours-Auswahl nach einem Ritt über „Zur Auswahl" erreicht wurde; das gilt, bis das Kind das
    nächste Mal im Hauptmenü oder im Stall war. Das Pferd steht in der Nahansicht dann wieder ohne
    Sattel und bleibt das gewählte Pferd. „Zum Menü" führt immer ins Hauptmenü.
29. Ergebnisanzeige und Pausemenü MÜSSEN zusätzlich zu den bisherigen Optionen „Zum Stall" anbieten;
    es führt in den Stall zur Nahansicht des gerittenen Pferdes (Regel 8). Im Pausemenü zählt „Zum
    Stall" vor dem Ziel als Abbruch ohne Wertung, wie „Zur Auswahl" (Regel 40 des
    Springreiten-Trainers).
30. „Parcours" und „Freier Modus" im Hauptmenü MÜSSEN mit dem gewählten Pferd reiten (ohne
    Sattel-Animation). Hauptmenü (Begrüßung) und Ergebnisanzeige zeigen den Namen des gewählten
    Pferds.
31. Parcours-Freischaltung, Sterne, Bestleistungen, Auszeichnungen und Zähler MÜSSEN für das Kind
    gemeinsam gelten (nicht je Pferd). Eine Bestleistung MUSS sich merken, mit welchem Pferd sie
    geritten wurde; die Parcours-Auswahl zeigt den aktuellen Namen dieses Pferdes dazu. Bestleistungen
    aus der Zeit vor dem Stall gehören zum Startpferd.

### Speicherung und Löschen

32. Gespeichert werden MÜSSEN je Pferd: Box, Name, Größe, Fellfarbe, Abzeichen, Stand je Bedürfnis
    einschließlich Teilfortschritt (z. B. schon fertige Werkzeuge und Körperstellen), gegebene Extras,
    Zustand der Box (schmutzig, ausgemistet, sauber), Decke. Dazu: das gewählte Pferd, der Versorgt-Zähler, welche Einzugs-Bedingungen
    schon erfüllt sind, welche Einzüge noch anstehen, je Bestleistung das Pferd (Regel 31) und ob
    der Abschnitt „Stall" der Bedienungs-Tipps schon mit „Verstanden" geschlossen wurde (Regel 37;
    zählt zu den Einstellungen). Gespeichert wird sofort bei jeder Änderung.
33. „Fortschritt löschen" MUSS zusätzlich alle Pferde außer dem Startpferd entfernen; das Startpferd
    behält Name, Größe und Aussehen und wird das gewählte Pferd. Versorgt-Zähler, erfüllte
    Einzugs-Bedingungen, anstehende Einzüge und der Zustand des Startpferds (Bedürfnisse, gegebene
    Extras, Box, Decke) MÜSSEN wie beim ersten Start sein, damit die Pferde wieder neu verdient
    werden können. Einstellungen bleiben erhalten. Die Sicherheitsabfrage MUSS sagen, dass die
    anderen Pferde ausziehen.

### Klang und Bedienung

34. Es MUSS synthetisierte Geräusche geben für Kauen, Bürsten, abfallenden Schmutz, Wasser,
    Rascheln von Stroh (Einstreuen), Schnauben und Wiehern; sie folgen den Lautstärke-Einstellungen
    für Effekte.
35. Im Stall läuft keine Musik; stattdessen MUSS eine leise, synthetisierte Stall-Atmosphäre zu hören
    sein (z. B. Schnauben, Kauen, Rascheln im Stroh, Vögel), die dem Effekte-Regler folgt. Das gilt
    auch für die Stall-Tipps (Regel 37), „Aussehen/Name" und die Wahl nach „Reiten", wenn sie aus dem
    Stall geöffnet werden.
36. Die sieben Buttons der Nahansicht und die Buttons ihrer Auswahlen (Futter, Werkzeuge, Aktionen)
    MÜSSEN mindestens 64 × 64 Pixel groß sein, mit sichtbarem Abstand; „Reiten" ist der größte.
    „Zurück", der ?-Button, die Pfeil-Buttons und die Buttons „um das Pferd gehen" (Regel 40) MÜSSEN
    mindestens 44 × 44 Pixel groß sein (wie im übrigen Spiel). Passen die Buttons nicht in eine
    Leiste, stehen sie in zwei Reihen bzw. Spalten.
    Bis hinunter zu 568 × 320 Pixeln im Querformat DARF kein Button verdeckt sein oder Scrollen
    brauchen, und alle Körperstellen aus Regel 19, das Maul, die Tränke und die Box MÜSSEN für
    Antippen und Ziehen frei bleiben (nicht von Buttons verdeckt), in der Rundum-Ansicht aus jeder
    Lage der Kamera die jeweils sichtbaren Körperstellen; neben dem Pferd MUSS auf mindestens einer Seite ein freier Streifen zum
    Wischen bleiben, mindestens 44 Pixel breit und so hoch wie die halbe freie Bildfläche (Regel
    40). In „Aussehen/Name" DARF die Liste der Wahl-Buttons (Größe, Fellfarbe, Abzeichen; je
    mindestens 44 × 44 Pixel) bei kleinen Fenstern scrollen; „Zurück" bzw. „Weiter", das
    Namensfeld und das ganze Pferd MÜSSEN dabei sichtbar bleiben.
37. Die Bedienungs-Tipps (Regel 56 des Springreiten-Trainers) MÜSSEN einen eigenen Abschnitt „Stall"
    bekommen (Boxen wechseln, Nahansicht öffnen, Werkzeug bzw. Futter ziehen oder antippen,
    streicheln, beim Putzen um das Pferd herumgehen, Reiten), kurz, mit Symbolen und für die
    aktuelle Eingabeart, umschaltbar wie die Übersicht. Der Abschnitt hat einen eigenen Merker,
    getrennt von dem der Übersicht:
    - WENN das Kind den Stall öffnet und den Abschnitt „Stall" noch nie mit „Verstanden" geschlossen
      hat, MUSS er von selbst erscheinen (nur dieser Abschnitt, nicht die Übersicht zum Reiten).
    - Der ?-Button in Gasse und Nahansicht MUSS nur den Abschnitt „Stall" öffnen; „Verstanden" führt
      zurück in dieselbe Ansicht. Bei offener Auswahl gibt es ihn nicht (Regel 6).
    - Die Übersicht, die über das Hauptmenü geöffnet wird, MUSS einen Umschalter „Reiten"/„Stall"
      haben und so auch den Abschnitt „Stall" zeigen; beim Öffnen steht er auf „Reiten". Beim ersten Start und aus dem Pausemenü zeigt
      die Übersicht wie bisher nur das Reiten.
    - „Verstanden" im Abschnitt „Stall" setzt nur dessen Merker, egal von wo er geöffnet wurde;
      „Verstanden" in der Übersicht zum Reiten setzt nur deren Merker.

## Grenzfälle

- Spielstand ohne Pferdenamen: Startpferd heißt wie bisher „Blitz"/„Flash", die Namensfrage beim
  ersten Start bleibt (Regel 43 des Springreiten-Trainers).
- Alle 8 Boxen belegt: Es gibt keine freien Boxen mehr; jede Bedingung bringt genau ein Pferd.
- Zwei Bedingungen gleichzeitig erfüllt (z. B. im selben Ritt): Beide Pferde ziehen beim nächsten
  Öffnen des Stalls ein, nacheinander, in Reihenfolge der Box-Nummer.
- Bedingung im freien Modus erfüllt (z. B. 3. Auszeichnung durch „Springmaus"): kurze Einblendung
  ohne Unterbrechung, Einzug beim nächsten Öffnen des Stalls.
- Bedingung in der Nahansicht erfüllt (5. bzw. 15. Versorgung): kurze Einblendung, Einzug beim
  Wechsel in die Gasse (Regel 8).
- App während des Reitens geschlossen oder neu geladen: Bedürfnisse, die nach Regel 14 schon
  entstanden sind, bleiben; sonst ändert sich nichts.
- Pferd mit offenen Bedürfnissen wird erneut geritten: Entstehen nach Regel 14 erneut Bedürfnisse,
  sind wieder alle vier offen; der Versorgt-Zähler ändert sich dadurch nicht.
- Pflege abgebrochen (Stall verlassen mitten im Putzen): der erreichte Zustand bleibt gespeichert.
- Rundum-Ansicht auf der Wandseite, dann „Zurück" oder Stall verlassen: Die Kamera gleitet zurück
  in die Nahansicht bzw. der Stall schließt wie sonst; beim nächsten Öffnen von „Putzen" beginnt sie
  wieder auf der Gassenseite (Regel 40).
- Wischen beginnt auf freier Fläche und endet auf dem Pferd: nur Herumgehen, kein Strich; Wischen
  beginnt auf dem Pferd und endet auf freier Fläche: nur Putzen bzw. Streicheln (Regel 40).
- Wischen, während die Kamera nach einem Button noch gleitet: Das Gleiten endet, die Kamera folgt
  dem Finger ab der aktuellen Lage (Regel 40).
- Zwei Finger gleichzeitig: Es zählt nur der erste (wie beim Ziehen); Zoomen gibt es nicht.
- Hufkratzer mit gehobenem Huf, dann Herumgehen: Der Huf bleibt gehoben, bis ein anderes Werkzeug
  gewählt oder die Auswahl geschlossen wird (wie bisher).
- Pony und Pferd, Box 1 und Box 8: Herumgehen geht in jeder Box gleich, auch an den Enden der Reihe
  (Eingang, Waschplatz).
- Kleines Fenster (Handy quer, 568 × 320): Die Buttons „um das Pferd gehen" und die freie Fläche
  zum Wischen bleiben erhalten (Regel 36).
- Trockenführen oder Abspritzen vorzeitig beendet oder App dabei geschlossen: „verschwitzt" bleibt
  erfüllt (Regel 22).
- Nur ein Pferd im Stall: Die Pfeile in der Nahansicht sind ausgegraut (Regel 6).
- Speichern nicht möglich: wie Regel 46 des Springreiten-Trainers; der Stall funktioniert in der
  Sitzung weiter.
- Kein 3D möglich: wie Regel 7 des Springreiten-Trainers.
- Offline: alles funktioniert ohne Netz.

## Plattform-Ausprägungen

Eine Ziel-Plattform (Web). Abweichungen nach Eingabeart:

|                                  | Tastatur/Maus (PC)                                      | Touch (Tablet/Handy)                            |
| -------------------------------- | ------------------------------------------------------- | ----------------------------------------------- |
| Boxen wechseln                   | Pfeil-Buttons oder Pfeiltasten                          | Pfeil-Buttons                                   |
| Nahansicht öffnen                | Box anklicken oder Enter                                | Box antippen                                    |
| Zurück                           | Button oder Esc                                         | Button                                          |
| Putzen, Füttern, Streicheln, Box | Maus ziehen; alternativ anklicken, dann Stelle          | Finger ziehen; alternativ antippen, dann Stelle |
| Um das Pferd gehen (beim Putzen) | Maus auf freier Fläche ziehen, Buttons oder Pfeiltasten | Wischen auf freier Fläche oder Buttons          |
| Buttons                          | wie Touch                                               | Größen nach Regel 36                            |

## Auswirkungen auf den Springreiten-Trainer

Folgende Stellen im [Springreiten-Trainer-Konzept](../springreiten-trainer/concept.md) werden mit
der Umsetzung dieses Konzepts angepasst:

- Nicht-Ziel „weitere Spielbereiche … mehrere eigene Pferde": verweist auf dieses Konzept.
- Nicht-Ziel „Keine Pferde mit unterschiedlichen Eigenschaften": Ausnahme für die längenabhängigen
  Abstände des Ponys (Regel 12 hier).
- Regel 9 (Rückwärtsrichten): Abstand folgt der kürzeren Länge des Ponys; Regel 24 (Stopp an der
  Umzäunung): Stopp-Abstand passt zum Körper des Ponys (Regel 12 hier).
- Regeln 13 und 14: Kamera und Reiter-Sicht folgen der Größe des Ponys (Regel 12 hier).
- Regel 4: Die Speicher-Abschätzung gilt auch für den Stall; Stall und Reitplatz liegen nie
  gleichzeitig im Grafikspeicher; Verlust der 3D-Darstellung im Stall; die Bildraten-Anzeige
  erscheint auch im Stall.
- Regel 24: Körperbau des Ponys (Regel 12 hier).
- Regel 35: „Zum Stall" und Ankündigung neuer Pferde in der Ergebnisanzeige.
- Regeln 38 und 40: „Zum Stall" im Pausemenü, zählt vor dem Ziel als Abbruch.
- Regel 43: Aussehen je Pferd, neue Fellfarben, Größe.
- Regel 44: Speicherung mehrerer Pferde und des Stall-Zustands.
- Regel 48: Fortschritt löschen (Regel 33 hier).
- Regel 49: Ankündigung erfüllter Einzugs-Bedingungen wie Auszeichnungen (Regel 26 hier).
- Regel 51: keine Musik im Stall, Stall-Atmosphäre.
- Regel 53: Menüeintrag „Stall" statt „Mein Pferd", mit Zeichen für anstehende Einzüge (Regel 26
  hier).
- Regel 54: Ausnahme: „Stall" ersetzt den bestehenden Eintrag „Mein Pferd"; „Parcours" und „Freier
  Modus" reiten mit dem gewählten Pferd.
- Regel 55: Parcours-Auswahl zeigt zur Bestleistung den Pferdenamen.
- Regel 56: Abschnitt „Stall" in den Bedienungs-Tipps mit eigenem Merker und Umschalter (Regel 37
  hier).
- Der Begriff „Ritt" bleibt unverändert; neu sind hier „Reiteinheit" und „reine Reitzeit".

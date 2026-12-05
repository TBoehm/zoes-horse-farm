# Pferdestall (Konzept)

Status: Entwurf · Stand: 2026-12-05 · Plattform: Web (statisch, Browser auf PC, Tablet, Handy)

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

| Begriff | Bedeutung |
| --- | --- |
| Stall | 3D-Bereich mit 8 Boxen entlang einer Stallgasse; Einstieg über das Hauptmenü. |
| Box | Platz eines Pferdes im Stall. Eine Box ist belegt (Pferd wohnt dort) oder frei (zeigt, wodurch das nächste Pferd einzieht). |
| Startpferd | Das erste Pferd; im bestehenden Spielstand das bisherige Pferd aus „Mein Pferd". |
| Gewähltes Pferd | Das Pferd, mit dem Parcours und freier Modus geritten werden; zuletzt im Stall zum Reiten gewählt. |
| Nahansicht | Ansicht eines einzelnen Pferdes in seiner Box mit den Pflege-Buttons (Regel 6). Nicht zu verwechseln mit dem gewählten Pferd. |
| Reiteinheit | Zeit auf dem Reitplatz mit einem Pferd, vom Betreten (Vorstart bzw. freier Modus) bis zum Verlassen des Reitplatzes (Ergebnisanzeige, „Zur Auswahl", „Zum Menü", „Zum Stall"). Umfasst Parcours-Ritte (beendet oder abgebrochen), Vorstart und freien Modus. Der Begriff „Ritt" behält seine Bedeutung aus dem Springreiten-Trainer (nur Parcours). |
| Pony | Pferd mit kleinerer Größe (etwa 1,40 m statt 1,65 m Widerristhöhe); reitet und springt wie ein Pferd. |
| Bedürfnis | Hunger, Durst, Sauberkeit (ein Bedürfnis für Fell, Kopf, Mähne/Schweif und Hufe), verschwitzt. Entsteht nur durch eine Reiteinheit (Regel 11). |
| Box sauber | Zustand der Einstreu einer Box; kein Bedürfnis. |
| Pflege-Aktion | Eine Handlung im Stall: füttern, tränken, ein Putzwerkzeug benutzen, Hufe auskratzen, streicheln, ausmisten, einstreuen, trockenführen bzw. abspritzen, Decke auflegen. |
| Versorgt | Ein Pferd, das nach einer Reiteinheit Bedürfnisse hatte, hat keine offenen Bedürfnisse mehr. |
| Einzug | Moment, in dem ein neues Pferd eine freie Box bezieht. |

## Nicht-Ziele

- Kein Bedürfnis-Verfall über echte Zeit; Pferde werden nicht krank, traurig, mager oder sterben;
  keine Erinnerungen oder Benachrichtigungen; keine Serien („jeden Tag spielen").
- Pflege beeinflusst das Reiten nicht: Pferde und Ponys reiten und springen gleich, kein Bonus, keine
  Strafe, keine Eigenschaften (Regel 43 des Springreiten-Trainers bleibt: Anpassung rein optisch).
- Keine Spielwährung, kein Kaufen, kein Zufall beim Erhalt neuer Pferde, keine gesperrten Pferde
  mit Preis.
- Kein Verkaufen, Abgeben oder Löschen einzelner Pferde.
- Keine Zucht, keine Fohlen, kein Altern.
- Kein schädliches Futter zum Auswählen (Brot, Schokolade, Rasenschnitt); es wird auch kein
  „Fehler-Füttern" gespielt.
- Keine Pflicht-Pflege vor dem Reiten; Satteln geschieht automatisch.
- Kein Weide-/Koppelbereich, kein Hufschmied, kein Tierarzt in dieser Version.
- Keine Pferde mit unterschiedlichen Fähigkeiten; Ponys springen dieselben Hindernisse.

## Regeln

### Stall und Pferde

1. Das Hauptmenü MUSS „Stall" an der Stelle von „Mein Pferd" zeigen. Namen und Aussehen eines
   Pferdes werden im Stall je Pferd geändert; „Mein Pferd" entfällt.
2. Der Stall MUSS 8 Boxen haben. Box 1 gehört dem Startpferd und ist von Anfang an belegt. Jede der
   Boxen 2–8 gehört fest zu einer Einzugs-Bedingung (Regel 22).
3. Ein bestehender Spielstand MUSS beim ersten Öffnen dieser Version sein bisheriges Pferd (Name,
   Fellfarbe, Abzeichen) unverändert als Startpferd übernehmen; es ist das gewählte Pferd. Kein
   Fortschritt geht verloren (Regel 47 des Springreiten-Trainers). Das Startpferd (übernommen oder
   neu) beginnt mit Größe Pferd, ohne offene Bedürfnisse, mit sauberer Box und ohne Decke.
4. Der Stall MUSS als 3D-Szene erscheinen: eine Stallgasse mit Boxen, in jeder belegten Box steht das
   Pferd sichtbar. Das Kind bewegt sich nicht selbst durch den Stall: Die Kamera gleitet beim
   Antippen bzw. Anklicken einer Box oder mit zwei Pfeil-Buttons (auch Pfeiltasten) von Box zu Box.
   Beim Öffnen steht die Kamera vor der Box des gewählten Pferdes; zieht gerade ein Pferd ein, vor
   dessen Box.
5. Freie Boxen MÜSSEN ohne Pferd erscheinen und mit einem Symbol und kurzem Text zeigen, welche
   Bedingung dieser Box (Regel 22) das Pferd einziehen lässt. Sie zeigen keinen Fortschrittsbalken und keine Mahnung.
6. WENN das Kind eine belegte Box antippt bzw. auswählt, MUSS die Nahansicht dieses Pferdes
   erscheinen: das Pferd groß in seiner Box, sein Name, seine offenen Bedürfnisse als Symbole und eine
   Leiste mit großen Symbol-Buttons: Füttern, Putzen, Streicheln, Box, Nach dem Ritt (sichtbar,
   solange das Pferd verschwitzt ist oder eine Decke trägt), Aussehen/Name, Reiten.
7. Leistung: Der Stall MUSS die beim Reiten erreichte bzw. eingestellte Grafikstufe nutzen; die
   Automatik misst im Stall nicht und stuft dort nicht um (Regel 4 des Springreiten-Trainers misst
   nur beim Reiten). Auf „Hoch" MÜSSEN sich alle Pferde bewegen (stehen, Kopf drehen, Ohren spielen,
   am Heu fressen). Auf „Niedrig" und „Mittel" MUSS nur das Pferd in der Nahansicht (bzw. vor dem die
   Kamera steht) voll dargestellt und animiert sein; die übrigen MÜSSEN ruhig und vereinfacht
   dargestellt werden. Der Absturzschutz und die Wiederherstellung nach Verlust der 3D-Darstellung
   gelten wie beim Reiten; die Speicher-Abschätzung der Grafikstufen MUSS den Stall mitzählen. Auch im
   Stall MÜSSEN im Mittel mindestens 50 fps erreicht werden (Regel 3 des Springreiten-Trainers).

### Aussehen und Ponys

8. Für jedes Pferd MUSS das Kind Name (1–16 Zeichen, Regeln wie Regel 43 des
   Springreiten-Trainers), Größe (Pferd oder Pony), Fellfarbe und Kopfabzeichen wählen und
   jederzeit ändern können. Fellfarben: Fuchs, Brauner, Rappe, Schimmel, Schecke, Falbe, Palomino.
   Kopfabzeichen: keins, Stern, Blesse, Schnippe.
9. Ein Pony MUSS sichtbar kleiner sein (etwa 1,40 m statt 1,65 m Widerristhöhe) und typische
   Pony-Merkmale haben: dichtere, längere Mähne und längerer Schweif, im Verhältnis kürzere Beine und
   ein kräftigerer Rumpf. Die Körperbau-Regeln für das Pferd (Regel 24 des Springreiten-Trainers)
   gelten sinngemäß. Sattel und Kamera MÜSSEN zur Größe passen. Der Reiter bleibt gleich groß
   und sitzt auf dem Pony entsprechend tiefer. Abstände, die von der sichtbaren Länge des Pferdes
   abhängen (Stopp am Zaun, Rückwärtsrichten an Hindernissen und Zaun), MÜSSEN der kürzeren Länge des
   Ponys folgen; alle Sprung-Spielwerte bleiben gleich (Regel 10).
10. Pferd und Pony MÜSSEN beim Reiten und Springen dieselben Regeln und Spielwerte haben
    (Absprungzone, Risiko, Tempo, Wendigkeit, Wertung).

### Bedürfnisse

11. Bedürfnisse MÜSSEN nur durch Reiten entstehen: WENN eine Reiteinheit endet, die mindestens die
    Mindest-Reitzeit (Spielwert) gedauert hat, hat das gerittene Pferd danach Hunger, Durst, ist
    schmutzig und verschwitzt, und seine Box ist schmutzig. Kürzere Reiteinheiten ändern nichts.
    Ohne Reiten verändern sich Bedürfnisse und Box nie, auch nicht über Tage. Mehrere Reiteinheiten
    ohne Versorgung dazwischen addieren nichts: Das Pferd hat danach dieselben Bedürfnisse wie nach
    einer.
12. Offene Bedürfnisse MÜSSEN am Pferd sichtbar sein (Schmutzflecken im Fell, Schweiß, Pferd dreht den
    Kopf zum Futter bzw. zur Tränke) und in der Nahansicht als Symbole. Texte und Darstellung sind
    neutral-freundlich („Möchtest du Heu geben?"), nie traurig, vorwurfsvoll oder drängend.
13. Ein Pferd mit offenen Bedürfnissen MUSS trotzdem jederzeit geritten werden können. Alle
    Pflege-Aktionen MÜSSEN auch ohne offenes Bedürfnis möglich sein (z. B. bei neuen, noch nie
    gerittenen Pferden); das Pferd reagiert dann freundlich (z. B. zeigt, dass es satt oder schon
    sauber ist), ohne dass sich ein Zustand ändert.
14. WENN alle Bedürfnisse erfüllt sind, MUSS das Pferd sichtbar zufrieden reagieren (Ohren entspannt,
    Schnauben, glänzendes Fell, Wiehern). Die Box ist kein Bedürfnis: Ausmisten ist freiwillig und
    zählt nicht für „versorgt" (Regel 21).

### Pflege

15. Füttern: Das Kind MUSS Heu, Hafer, Karotte und Apfel geben und Wasser auffüllen können, durch
    Ziehen zum Maul bzw. zur Tränke oder durch Antippen von Futter und dann Pferd. Nur Heu stillt den
    Hunger, nur Wasser den Durst. Hafer, Karotte und Apfel sind begrenzte Extras; ist die Grenze
    erreicht, zeigt das Pferd freundlich, dass es satt ist. Wie viele Extras, ist ein Spielwert.
    Die Grenze gilt je Pferd und wird nach jeder Reiteinheit dieses Pferdes (Regel 11) wieder frei.
    Das Pferd kaut sichtbar und hörbar.
16. Putzen: Es MUSS 6 Werkzeuge geben, in der echten Reihenfolge vorgeschlagen: Striegel,
    Wurzelbürste, Kardätsche, Schwamm (Kopf), Mähnenkamm, Hufkratzer. Das Kind wischt mit dem Werkzeug
    über das Pferd; Schmutz fällt sichtbar und hörbar ab. Die Reihenfolge ist ein Vorschlag (das
    nächste Werkzeug ist hervorgehoben); eine andere Reihenfolge ist erlaubt und wird nicht bestraft.
    Jedes Werkzeug wirkt an seinen Körperstellen (Striegel und Kardätsche am Körper, Wurzelbürste an
    den Beinen, Schwamm am Kopf, Mähnenkamm an Mähne und Schweif, Hufkratzer an den vier Hufen).
    Das Bedürfnis Sauberkeit ist erfüllt, wenn alle 6 Werkzeuge ihre Stellen fertig bearbeitet haben;
    jedes Werkzeug zeigt, ob es fertig ist. Ein vollständiges Putzen SOLL höchstens etwa 2 Minuten
    dauern.
17. Streicheln: Das Kind MUSS das Pferd an Hals und Schulter streicheln können; das Pferd reagiert
    (Schnauben, Ohren entspannt, stupst mit der Nase).
18. Box: Das Kind MUSS die Box ausmisten (Mistgabel) und frisch einstreuen können. Nach dem
    Einstreuen ist die Box sauber. Eine Box wird nur durch eine Reiteinheit ihres Pferdes schmutzig
    (Regel 11).
19. Nach dem Ritt: Ein verschwitztes Pferd MUSS trockengeführt oder abgespritzt werden können; beides
    ist gleichwertig und erfüllt das Bedürfnis „verschwitzt". Beim Trockenführen geht das Pferd im
    Schritt mit der Kamera durch die Stallgasse und zurück in seine Box; beim Abspritzen geht es zum
    Waschplatz am Ende der Stallgasse und wird mit dem Wasserstrahl abgespritzt.
    Danach kann das Kind eine Decke auflegen und wieder abnehmen. Die Decke ist nur zum Anschauen und
    nur im Stall sichtbar; beim Satteln (Regel 24) wird sie automatisch abgenommen.
20. Jede Pflege-Aktion MUSS auch ohne Ziehen bedienbar sein: Antippen bzw. Anklicken eines Werkzeugs
    oder Futters und dann der Körperstelle bzw. des Pferdes; das Spiel führt die Bewegung dann an
    dieser Stelle selbst aus. Am PC genügt die Maus.

### Neue Pferde

21. Als „ein Pferd versorgt" zählt: Ein Pferd hatte nach einer Reiteinheit Bedürfnisse, und das Kind
    hat sie alle erfüllt. Jede vollständige Versorgung zählt 1, auch wenn das Pferd vorher mehrmals
    geritten wurde. Der Zähler gilt über alle Pferde.
22. Jede der Boxen 2–8 hat fest eine Einzugs-Bedingung. Sobald eine Bedingung erstmals erfüllt ist,
    MUSS ein neues Pferd in genau diese Box einziehen, unabhängig davon, ob andere Boxen noch frei
    sind (Boxen können sich außer der Reihe füllen):

    | Box | Bedingung |
    | --- | --- |
    | 2 | Parcours 1 beendet |
    | 3 | Parcours 3 beendet |
    | 4 | Parcours 5 beendet |
    | 5 | 3 Auszeichnungen erhalten |
    | 6 | 6 Auszeichnungen erhalten |
    | 7 | 5-mal ein Pferd versorgt |
    | 8 | 15-mal ein Pferd versorgt |

    Bei einem bestehenden Spielstand MÜSSEN Pferde, deren Bedingungen schon erfüllt sind, beim ersten
    Besuch des Stalls nacheinander einziehen (je mit Einzugs-Moment nach Regel 23).
23. WENN eine Einzugs-Bedingung erfüllt wird, MUSS das Spiel das kurz ankündigen, so wie
    Auszeichnungen (Regel 49 des Springreiten-Trainers): beim Reiten als kurze Einblendung ohne
    Unterbrechung bzw. in der Ergebnisanzeige, im Stall direkt. Der eigentliche Einzug (Pferd kommt
    in seine Box, Freude) MUSS beim nächsten Besuch des Stalls stattfinden, bzw. sofort, wenn das Kind
    gerade im Stall ist. Danach zeigt das Spiel die Vorgaben des Pferdes (Name, Größe, Fellfarbe,
    Abzeichen); das Kind kann sie sofort oder später ändern. Die Vorgaben stehen fest je Box (kein
    Zufall). Der Vorgabe-Name ist je Box ein Namenspaar Deutsch/Englisch, das der eingestellten
    Sprache folgt, solange das Kind keinen eigenen Namen vergeben hat (wie „Blitz"/„Flash" in
    Regel 43 des Springreiten-Trainers).

### Reiten mit dem gewählten Pferd

24. In der Nahansicht MUSS „Reiten" das Pferd zum gewählten Pferd machen und die Wahl Freier Modus
    oder Parcours-Auswahl zeigen. Das Pferd wird automatisch gesattelt (kurze Animation), ohne
    weiteren Schritt.
24a. Ergebnisanzeige und Pausemenü MÜSSEN zusätzlich zu den bisherigen Optionen „Zum Stall" anbieten;
    es führt zur Nahansicht des gerittenen Pferdes. Im Pausemenü zählt „Zum Stall" wie „Zur Auswahl"
    bzw. „Zum Menü" (abgebrochener Ritt ohne Wertung, Regel 40 des Springreiten-Trainers).
25. „Parcours" und „Freier Modus" im Hauptmenü MÜSSEN mit dem gewählten Pferd reiten. Hauptmenü
    (Begrüßung) und Ergebnisanzeige zeigen den Namen des gewählten Pferds.
26. Parcours-Freischaltung, Sterne, Bestleistungen, Auszeichnungen und Zähler MÜSSEN für das Kind
    gemeinsam gelten (nicht je Pferd). Eine Bestleistung MUSS sich merken, mit welchem Pferd sie
    geritten wurde; die Parcours-Auswahl zeigt den aktuellen Namen dieses Pferdes dazu. Bestleistungen
    aus der Zeit vor dem Stall gehören zum Startpferd.

### Speicherung und Löschen

27. Gespeichert werden MÜSSEN je Pferd: Box, Name, Größe, Fellfarbe, Abzeichen, Stand je Bedürfnis
    einschließlich Teilfortschritt (z. B. schon geputzte Stellen, gegebene Leckerlis), Box sauber,
    Decke; dazu das gewählte Pferd, der Versorgt-Zähler, welche Einzugs-Bedingungen
    schon erfüllt sind, welche Einzüge noch zu zeigen sind und die bisher gegebenen Extras (Regel 15). Gespeichert wird sofort bei jeder Änderung.
28. „Fortschritt löschen" MUSS zusätzlich alle Pferde außer dem Startpferd entfernen; das Startpferd
    behält Name, Größe und Aussehen und wird das gewählte Pferd. Versorgt-Zähler, erfüllte
    Einzugs-Bedingungen und der Zustand des Startpferds (Bedürfnisse, Box, Decke) MÜSSEN wie beim
    ersten Start sein, damit die Pferde wieder neu verdient werden können. Die Sicherheitsabfrage MUSS
    sagen, dass die anderen Pferde ausziehen.

### Klang und Bedienung

29. Es MUSS synthetisierte Geräusche geben für Kauen, Bürsten, abfallenden Schmutz, Wasser, Schnauben
    und Wiehern; sie folgen den Lautstärke-Einstellungen für Effekte.
30. Im Stall läuft keine Musik; stattdessen MUSS eine leise, synthetisierte Stall-Atmosphäre zu hören
    sein (z. B. Schnauben, Kauen, Rascheln im Stroh, Vögel), die dem Effekte-Regler folgt.
31. Buttons im Stall MÜSSEN mindestens 64 × 64 Pixel groß sein, mit sichtbarem Abstand; „Reiten" ist
    der größte. Auf breiten Bildschirmen stehen die Buttons der Nahansicht in einer Leiste; auf
    kleinen Bildschirmen (bis hinunter zu 568 × 320 Pixeln im Querformat) in zwei Reihen bzw.
    Spalten, ohne dass ein Button verdeckt ist oder gescrollt werden muss.
32. Die Bedienungs-Tipps (Regel 56 des Springreiten-Trainers) MÜSSEN einen Abschnitt „Stall" bekommen
    (Boxen wechseln, Werkzeug bzw. Futter ziehen oder antippen, Reiten). WENN das Kind den Stall zum
    ersten Mal öffnet, MUSS dieser Abschnitt einmal von selbst erscheinen; danach MUSS er über einen
    ?-Button im Stall jederzeit wieder geöffnet werden können.

## Grenzfälle

- Spielstand ohne Pferdenamen: Startpferd heißt wie bisher „Blitz"/„Flash", die Namensfrage beim
  ersten Start bleibt (Regel 43 des Springreiten-Trainers).
- Alle 8 Boxen belegt: Es gibt keine freien Boxen mehr; jede Bedingung bringt genau ein Pferd.
- Zwei Bedingungen gleichzeitig erfüllt (z. B. im selben Ritt): Beide Pferde ziehen beim nächsten
  Stallbesuch ein, nacheinander, in Reihenfolge der Box-Nummer.
- Bedingung im freien Modus erfüllt (z. B. 3. Auszeichnung durch „Springmaus"): kurze Einblendung
  ohne Unterbrechung, Einzug beim nächsten Stallbesuch.
- Pflege abgebrochen (Stall verlassen mitten im Putzen): der erreichte Zustand bleibt gespeichert.
- Speichern nicht möglich: wie Regel 46 des Springreiten-Trainers; der Stall funktioniert in der
  Sitzung weiter.
- Kein 3D möglich: wie Regel 7 des Springreiten-Trainers.
- Offline: alles funktioniert ohne Netz.

## Plattform-Ausprägungen

Eine Ziel-Plattform (Web). Abweichungen nach Eingabeart:

| | Tastatur/Maus (PC) | Touch (Tablet/Handy) |
| --- | --- | --- |
| Box wählen, Aktion wählen | Klick | Antippen |
| Putzen, Füttern | Maus ziehen; alternativ Werkzeug anklicken, dann Pferd | Finger ziehen; alternativ antippen, dann Pferd |
| Boxen wechseln | Box anklicken, Pfeil-Buttons oder Pfeiltasten | Box antippen oder Pfeil-Buttons |
| Buttons | wie Touch | mindestens 64 × 64 Pixel, mit Abstand (Regel 31) |

## Auswirkungen auf den Springreiten-Trainer

Folgende Stellen im [Springreiten-Trainer-Konzept](../springreiten-trainer/concept.md) werden mit
der Freigabe dieses Konzepts angepasst: Nicht-Ziel „weitere Spielbereiche … mehrere eigene Pferde"
(verweist auf dieses Konzept), Regel 43 (Aussehen je Pferd, neue Fellfarben, Größe), Regel 44
(Speicherung mehrerer Pferde), Regel 48 (Fortschritt löschen), Regel 53 (Menüeintrag „Stall" statt
„Mein Pferd"), Regel 54 (Ausnahme: „Stall" ersetzt den bestehenden Eintrag „Mein Pferd", und
„Parcours" sowie „Freier Modus" reiten mit dem gewählten Pferd), Regel 55 (Parcours-Auswahl zeigt
zur Bestleistung den Pferdenamen), Regeln 35 und 38 („Zum Stall" in Ergebnisanzeige und Pausemenü), Regel 51 (keine Musik im Stall,
Stall-Atmosphäre), Regel 56 (Abschnitt „Stall" in den Bedienungs-Tipps),
Begriff „Ritt" bleibt unverändert (neu: „Reiteinheit" in diesem Konzept).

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
| Pony | Pferd mit kleinerer Größe (etwa 1,40 m statt 1,65 m Widerristhöhe); reitet und springt wie ein Pferd. |
| Bedürfnis | Hunger, Durst, Sauberkeit (Fell und Hufe), nach dem Ritt: verschwitzt. Entsteht nur durch Reiten. |
| Box sauber | Zustand der Einstreu einer Box. |
| Pflege-Aktion | Eine Handlung im Stall: füttern, tränken, ein Putzwerkzeug benutzen, Hufe auskratzen, streicheln, ausmisten, einstreuen, trockenführen bzw. abspritzen, Decke auflegen. |
| Versorgt | Ein Pferd, das nach einem Ritt Bedürfnisse hatte, hat keine offenen Bedürfnisse mehr. |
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
2. Der Stall MUSS 8 Boxen haben. Beim ersten Start ist nur die Box des Startpferds belegt.
3. Ein bestehender Spielstand MUSS beim ersten Öffnen dieser Version sein bisheriges Pferd (Name,
   Fellfarbe, Abzeichen) unverändert als Startpferd übernehmen; es ist das gewählte Pferd. Kein
   Fortschritt geht verloren (Regel 47 des Springreiten-Trainers). Das Startpferd (übernommen oder
   neu) beginnt mit Größe Pferd, ohne offene Bedürfnisse, mit sauberer Box und ohne Decke.
4. Der Stall MUSS als 3D-Szene erscheinen: eine Stallgasse mit Boxen, in jeder belegten Box steht das
   Pferd sichtbar. [KLÄRUNG NÖTIG: Wie bewegt sich das Kind durch den Stall – (A) die Kamera gleitet
   beim Antippen einer Box oder mit Pfeilen von Box zu Box, oder (B) das Kind geht mit der
   Reit-Steuerung (W/S, A/D bzw. Joystick) selbst die Stallgasse entlang?]
5. Freie Boxen MÜSSEN ohne Pferd erscheinen und mit einem Symbol zeigen, wodurch das nächste Pferd
   dort einzieht (Regel 22). Sie zeigen keinen Fortschrittsbalken und keine Mahnung.
6. WENN das Kind eine belegte Box antippt bzw. auswählt, MUSS die Nahansicht dieses Pferdes
   erscheinen: das Pferd groß in seiner Box, sein Name, seine offenen Bedürfnisse als Symbole und eine
   Leiste mit großen Symbol-Buttons: Füttern, Putzen, Streicheln, Box, Nach dem Ritt (nur wenn
   verschwitzt), Aussehen/Name, Reiten.
7. Leistung: Auf der Grafikstufe „Hoch" MÜSSEN sich alle Pferde im Stall bewegen (stehen, Kopf
   drehen, Ohren spielen, grasen am Heu). Auf niedrigeren Stufen DÜRFEN die nicht ausgewählten Pferde
   ruhig und einfacher dargestellt werden; das Pferd in der Nahansicht ist immer voll animiert. Bildrate
   und Absturzschutz gelten wie beim Reiten (Regeln 3, 4 des Springreiten-Trainers).

### Aussehen und Ponys

8. Für jedes Pferd MUSS das Kind Name (1–16 Zeichen, Regeln wie Regel 43 des
   Springreiten-Trainers), Größe (Pferd oder Pony), Fellfarbe und Kopfabzeichen wählen und
   jederzeit ändern können. Fellfarben: Fuchs, Brauner, Rappe, Schimmel, Schecke, Falbe, Palomino.
   Kopfabzeichen: keins, Stern, Blesse, Schnippe.
9. Ein Pony MUSS sichtbar kleiner sein (etwa 1,40 m statt 1,65 m Widerristhöhe) mit
   pony-typischen Proportionen [KLÄRUNG NÖTIG: Soll ein Pony nur verkleinert sein oder auch
   pony-typische Merkmale haben (dichtere, längere Mähne und Schweif, kürzere Beine im Verhältnis)?].
   Reiter, Sattel und Kamera MÜSSEN zur Größe passen.
10. Pferd und Pony MÜSSEN beim Reiten und Springen dieselben Regeln und Spielwerte haben
    (Absprungzone, Risiko, Tempo, Wendigkeit, Wertung).

### Bedürfnisse

11. Bedürfnisse MÜSSEN nur durch Reiten entstehen: Nach jedem beendeten oder abgebrochenen Ritt
    [KLÄRUNG NÖTIG: Zählt auch ein abgebrochener Ritt bzw. ein Ritt im freien Modus, und ab welcher
    Dauer?] hat das gerittene Pferd Hunger, Durst, ist schmutzig (Fell und Hufe) und verschwitzt.
    Ohne Reiten verändern sich Bedürfnisse nie, auch nicht über Tage.
12. Offene Bedürfnisse MÜSSEN am Pferd sichtbar sein (Schmutzflecken im Fell, Schweiß, Pferd dreht den
    Kopf zum Futter bzw. zur Tränke) und in der Nahansicht als Symbole. Texte und Darstellung sind
    neutral-freundlich („Möchtest du Heu geben?"), nie traurig, vorwurfsvoll oder drängend.
13. Ein Pferd mit offenen Bedürfnissen MUSS trotzdem jederzeit geritten werden können.
14. WENN alle Bedürfnisse erfüllt sind, MUSS das Pferd sichtbar zufrieden reagieren (Ohren entspannt,
    Schnauben, glänzendes Fell, Wiehern) [KLÄRUNG NÖTIG: Box sauber – wird die Box auch nur durch
    Reiten schmutzig (z. B. nach jedem Ritt) oder durch etwas anderes, und gehört „Box sauber" zu
    „versorgt" (Regel 21)?].

### Pflege

15. Füttern: Das Kind MUSS Heu, Hafer, Karotte und Apfel geben und Wasser auffüllen können, durch
    Ziehen zum Maul bzw. zur Tränke oder durch Antippen von Futter und dann Pferd. Heu und Wasser
    stillen Hunger bzw. Durst. Leckerlis (Karotte, Apfel) sind begrenzt; danach zeigt das Pferd
    freundlich, dass es satt ist. Wie viele Leckerlis je Versorgung, ist ein Spielwert. Das Pferd kaut
    sichtbar und hörbar.
16. Putzen: Es MUSS 6 Werkzeuge geben, in der echten Reihenfolge vorgeschlagen: Striegel,
    Wurzelbürste, Kardätsche, Schwamm (Kopf), Mähnenkamm, Hufkratzer. Das Kind wischt mit dem Werkzeug
    über das Pferd; Schmutz fällt sichtbar und hörbar ab. Die Reihenfolge ist ein Vorschlag (das
    nächste Werkzeug ist hervorgehoben); eine andere Reihenfolge ist erlaubt und wird nicht bestraft.
    Jedes Werkzeug wirkt an den passenden Körperstellen (Striegel/Kardätsche am Körper, Wurzelbürste
    an den Beinen, Schwamm am Kopf, Mähnenkamm an Mähne und Schweif, Hufkratzer an den Hufen).
    Ein vollständiges Putzen SOLL höchstens etwa 2 Minuten dauern.
17. Streicheln: Das Kind MUSS das Pferd an Hals und Schulter streicheln können; das Pferd reagiert
    (Schnauben, Ohren entspannt, stupst mit der Nase).
18. Box: Das Kind MUSS die Box ausmisten (Mistgabel) und frisch einstreuen können.
19. Nach dem Ritt: Ein verschwitztes Pferd MUSS trockengeführt oder abgespritzt werden können; danach
    kann das Kind eine Decke auflegen und abnehmen [KLÄRUNG NÖTIG: Ist die Decke rein optisch, und
    bleibt sie beim Reiten sichtbar oder wird sie beim Satteln automatisch abgenommen?].
20. Jede Pflege-Aktion MUSS auch ohne Ziehen bedienbar sein (Antippen eines Buttons bzw. Werkzeugs und
    dann des Pferdes), und mit Tastatur bzw. Maus am PC.

### Neue Pferde

21. Als „ein Pferd versorgt" zählt: Ein Pferd hatte nach einem Ritt Bedürfnisse, und das Kind hat sie
    alle erfüllt. Das zählt je Ritt höchstens einmal. Der Zähler gilt über alle Pferde.
22. Neue Pferde MÜSSEN in dieser Reihenfolge der Bedingungen einziehen, jeweils sobald die Bedingung
    erstmals erfüllt ist (eine Bedingung je Box, insgesamt 7 neben dem Startpferd):

    | Bedingung | Pferde |
    | --- | --- |
    | Parcours 1 beendet | 1 |
    | Parcours 3 beendet | 1 |
    | Parcours 5 beendet | 1 |
    | 3 Auszeichnungen erhalten | 1 |
    | 6 Auszeichnungen erhalten | 1 |
    | 5-mal ein Pferd versorgt | 1 |
    | 15-mal ein Pferd versorgt | 1 |

    Die Boxen werden in der Reihenfolge des Erreichens belegt. [KLÄRUNG NÖTIG: Bei bestehenden
    Spielständen sind Bedingungen evtl. schon erfüllt – ziehen diese Pferde beim ersten Öffnen des
    Stalls alle auf einmal ein, nacheinander, oder erst beim nächsten passenden Anlass (wie
    Auszeichnungen nach Regel 49 des Springreiten-Trainers)?]
23. WENN ein neues Pferd einzieht, MUSS es einen kurzen Einzugs-Moment geben (Pferd kommt in die Box,
    Freude), danach schlägt das Spiel Name, Größe, Fellfarbe und Abzeichen vor; das Kind kann sie
    sofort oder später ändern. Der Vorschlag ist ein Spielwert je Box, kein Zufall. Der Einzug
    erscheint, wenn das Kind das nächste Mal das Hauptmenü bzw. den Stall sieht
    [KLÄRUNG NÖTIG: Oder direkt in der Ergebnisanzeige des Ritts, der die Bedingung erfüllt hat?].

### Reiten mit dem gewählten Pferd

24. In der Nahansicht MUSS „Reiten" das Pferd zum gewählten Pferd machen und die Wahl Freier Modus
    oder Parcours-Auswahl zeigen. Das Pferd wird automatisch gesattelt (kurze Animation), ohne
    weiteren Schritt.
25. „Parcours" und „Freier Modus" im Hauptmenü MÜSSEN mit dem gewählten Pferd reiten. Hauptmenü
    (Begrüßung) und Ergebnisanzeige zeigen den Namen des gewählten Pferds.
26. Parcours-Freischaltung, Sterne, Bestleistungen, Auszeichnungen und Zähler MÜSSEN für das Kind
    gemeinsam gelten (nicht je Pferd). Eine Bestleistung MUSS sich merken, mit welchem Pferd sie
    geritten wurde; die Parcours-Auswahl zeigt den Namen dazu.

### Speicherung und Löschen

27. Gespeichert werden MÜSSEN je Pferd: Box, Name, Größe, Fellfarbe, Abzeichen, Stand je Bedürfnis
    einschließlich Teilfortschritt (z. B. schon geputzte Stellen, gegebene Leckerlis), Box sauber,
    Decke; dazu das gewählte Pferd, der Versorgt-Zähler und welche Einzugs-Bedingungen
    schon erfüllt sind. Gespeichert wird sofort bei jeder Änderung.
28. „Fortschritt löschen" MUSS zusätzlich alle Pferde außer dem Startpferd entfernen; das Startpferd
    behält Name und Aussehen und wird das gewählte Pferd. [KLÄRUNG NÖTIG: Werden dabei auch der
    Versorgt-Zähler und die Bedürfnisse des Startpferds zurückgesetzt?] Die Sicherheitsabfrage MUSS
    sagen, dass die anderen Pferde ausziehen.

### Klang

29. Es MUSS synthetisierte Geräusche geben für Kauen, Bürsten, abfallenden Schmutz, Wasser, Schnauben
    und Wiehern; sie folgen den Lautstärke-Einstellungen für Effekte.

## Grenzfälle

- Spielstand ohne Pferdenamen: Startpferd heißt wie bisher „Blitz"/„Flash", die Namensfrage beim
  ersten Start bleibt (Regel 43 des Springreiten-Trainers).
- Alle 8 Boxen belegt: weitere erfüllte Bedingungen bringen kein Pferd; freie Boxen gibt es nicht mehr.
- Zwei Bedingungen im selben Ritt erfüllt: beide Pferde ziehen ein, nacheinander.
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
| Buttons | wie Touch | groß, mindestens etwa 2 × 2 cm, mit Abstand |

## Auswirkungen auf den Springreiten-Trainer

Folgende Stellen im [Springreiten-Trainer-Konzept](../springreiten-trainer/concept.md) werden mit
der Freigabe dieses Konzepts angepasst: Nicht-Ziel „weitere Spielbereiche … mehrere eigene Pferde"
(verweist auf dieses Konzept), Regel 43 (Aussehen je Pferd, neue Fellfarben, Größe), Regel 44
(Speicherung mehrerer Pferde), Regel 48 (Fortschritt löschen), Regel 53 (Menüeintrag „Stall" statt
„Mein Pferd"), Regel 54 (Ausnahme: „Stall" ersetzt den bestehenden Eintrag „Mein Pferd", und
„Parcours" sowie „Freier Modus" reiten mit dem gewählten Pferd), Regel 55 (Parcours-Auswahl zeigt
zur Bestleistung den Pferdenamen).

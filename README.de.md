<img src="https://raw.githubusercontent.com/MadisonMedia/cloudless-maestro/main/custom_components/cloudless_maestro/brand/icon@2x.png" alt="Maestro-Logo: oben Tag, unten Nacht" width="120">

# Cloudless Maestro

Eine Home-Assistant-Integration, die weiß, welche Phase des Tages gerade gilt. Du richtest Phasen wie Morgen, Abend oder Schlafenszeit einmal ein und stellst daraus Tagesabläufe für Werktag und Wochenende zusammen. Maestro sagt deinen Dashboards und Automationen, was jetzt gilt und was als Nächstes kommt. Ändert sich dein Tag, änderst du den Plan und nicht deine Automationen.

[English version](README.md)

![Die Maestro-Karte in hell und dunkel: Uhr, aktuelle und nächste Phase, der Tag als Strang mit Wetter und Terminen](https://raw.githubusercontent.com/MadisonMedia/cloudless-maestro/main/docs/card-de.png)

![Phasen einrichten](https://raw.githubusercontent.com/MadisonMedia/cloudless-maestro/main/docs/setup-de.png)

![Ein Tagesablauf: Phasen mit Beginn und Ende](https://raw.githubusercontent.com/MadisonMedia/cloudless-maestro/main/docs/routines-de.png)

> **Beta und Neustart.** Version 0.2 ist neu gebaut und übernimmt die Einstellungen aus 0.1 nicht. Maestro 0.2 schaltet selbst keine Geräte: Lichtregeln, Lichtwecker und zeitgesteuerte Geräteaktionen aus 0.1 gibt es vorerst nicht mehr. Wer sie braucht, bleibt bei 0.1.0b4. Siehe [Umstieg von 0.1](#umstieg-von-01).

## Was du bekommst

- **Rhythmen.** Ein Rhythmus ist ein eigener Plan für eine Person oder einen Raum, mit eigenen Phasen, Tagesabläufen, Wochenplan und Kalender. Mehrere laufen nebeneinander.
- **Phasen.** Jede hat Name, Symbol und Farbe. Ihr Schlüssel bleibt beim Umbenennen gleich, damit Automationen weiterlaufen. Eine davon ist die Grundphase, zum Beispiel Nacht: Sie gilt immer, wenn sonst nichts läuft.
- **Gemeinsame Phasen.** Übernimm eine Phase aus einem anderen Rhythmus als Kopie, oder synchronisiere sie, damit beide dieselben Einstellungen teilen.
- **Räume, die einer Person folgen.** Mit Cloudless Who zeigt jeder Raum die Phase der Person, der er zugeordnet ist.
- **Tagesabläufe.** Vorlagen für einen Tag, mit Beginn und Ende als Uhrzeit oder nach Sonnenauf- und -untergang, mit Versatz und *frühestens* und *spätestens*.
- **Wochenplan und Kalender.** Ein Tagesablauf pro Wochentag und Änderungen für einzelne Tage.
- **Phasen auf Zuruf.** Starte Party, Putzen oder Duschen aus der Karte, für eine Dauer, bis zu einer Uhrzeit oder offen. Der Plan läuft darunter weiter.
- **Bestätigen und Schlummern.** Eine Phase kann an ihrem Ende anhalten, bis jemand bestätigt, etwa ein Wecker mit „Aufgestanden“, mit Schlummern und einer Höchstdauer.
- **Wichtige Phasen.** Beginnt eine, endet alles von Hand Gestartete. Eine offene Party verschluckt also nie den Wecker.
- **Ein Protokoll.** Wann welche Phase lief und was sie ausgelöst hat, mit Filtern und CSV-Export, auf der Cloudless-Seite gemeinsam mit anderen Bausteinen. Maestro hebt es auf, bis du die Integration löschst.
- **Eine Karte und eine Einrichtungsseite**, ohne YAML, auf Deutsch und Englisch.

## Installieren

Benötigt Home Assistant 2026.11 oder neuer.

[![Home Assistant öffnen und dieses Repository im Marketplace zeigen.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=MadisonMedia&repository=cloudless-maestro&category=integration)

1. Wähle den Button oben, oder gehe zu **Einstellungen → Marketplace** und füge `https://github.com/MadisonMedia/cloudless-maestro` per Link hinzu. Dafür braucht es eine Verbindung zu GitHub, nach der der Marketplace fragt.
2. Solange Maestro im Beta-Stadium ist, schalte beim Repository den Schalter für Vorabversionen (Pre-release) ein und installiere es dann.
3. Starte Home Assistant neu.

## Einrichten

[![Home Assistant öffnen und die Einrichtung von Maestro starten.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=cloudless_maestro)

Gehe zu **Einstellungen → Geräte & Dienste → Integration hinzufügen → Cloudless Maestro**. Maestro beginnt mit einem Rhythmus, Beispielphasen, einem Werktag und einem Wochenende. Ändern kannst du sie auf der Maestro-Seite. Du erreichst sie über **Cloudless** in den Einstellungen von Home Assistant, über das Zahnrad der Integration unter Geräte & Dienste, über das Gerät des Rhythmus und über die Karte. Mit den Reglern im Kopf der Seite schaltest du den Eintrag in den Einstellungen aus und einen in der Seitenleiste ein. Öffnen können sie nur Administratoren.

1. **Phasen:** Name, Symbol, Farbe und ob die Phase in der Karte als Schnellwahl erscheint, eine Bestätigung braucht oder wichtig ist.
2. **Tagesabläufe:** welche Phase von wann bis wann läuft. Ein Ende kann auch der Beginn des nächsten Eintrags sein.
3. **Wochenplan:** ein Tagesablauf pro Wochentag.
4. **Kalender:** Gib einem einzelnen Tag einen anderen Tagesablauf oder andere Zeiten.

Änderungen gelten, sobald du **Speichern** wählst.

## Die Karte

Bearbeite ein Dashboard, füge eine Karte hinzu und wähle **Maestro**, dann den Rhythmus. Die Karte zeigt die Uhr, die aktuelle und die nächste Phase und den Tag als Strang, auf Wunsch mit Wetter und Terminen. Abends erscheint auch der Folgetag.

- **Tippe im Strang auf eine Phase**, um sie auszuwählen: Ziehe ihre Kanten oder die ganze Phase, um sie an diesem Tag zu verschieben. **Halte** sie, um sie sofort zu starten. Im Editor lässt sich beides tauschen.
- **Schnellwahl-Phasen** starten beim Antippen mit ihrer Standarddauer. Eine kleine Leiste bietet danach andere Dauern und **Rückgängig** an.
- **Wechseln** setzt eine beliebige Phase, **Verschieben** ändert Zeiten, auf Wunsch mit allen späteren Phasen des Tages.
- Im Editor findest du vier Farbstile, Größen, das Zeitfenster (fest oder fließend), die Lage der Knöpfe, Wetter und Kalender.

## So wird der Plan berechnet

- Überschneiden sich zwei Einträge, gewinnt der später beginnende. Endet er zuerst, läuft der frühere danach weiter. Lücken füllt die Grundphase.
- Ein Ende vor dem Beginn liegt am Folgetag.
- Eine Phase, die auf eine Bestätigung wartet, verzögert die folgenden. Deren Ende bleibt wie geplant.
- Eine aus der Karte gestartete Phase endet an ihrem eigenen Ende oder früher, wenn laut Plan eine wichtige Phase beginnt.
- Der Zustand übersteht einen Neustart, auch eine von Hand gestartete Phase.

## In Automationen

Jeder Rhythmus ist ein Gerät:

| Entität | Zustand |
| --- | --- |
| Phase | Schlüssel der aktuellen Phase. Attribute: Name, Farbe, Status (`running`, `waiting`, `snoozed`), Quelle (`plan`, `base`, `special`, `manual`), Beginn, Ende, nächste Phase und Tagesablauf |
| Nächster Wechsel | Wann die nächste Phase beginnt |
| Phase setzen | Eine Auswahl, die eine Phase bis zur nächsten geplanten setzt |

Mit Cloudless Who (ab 0.1.0b2) gibt es außerdem einen Sensor für jeden Raum aus Who, etwa `sensor.bad_phase`: die Phase der Person, der der Raum zugeordnet ist, mit `person` und `rhythm` und denselben Attributen wie oben. Er ist unbekannt, solange der Raum keine Person hat oder die Person keinen Rhythmus. Die Person eines Rhythmus wählst du auf der Maestro-Seite über den Stift neben den Rhythmen.

| Aktion | Zweck |
| --- | --- |
| `cloudless_maestro.start_phase` | Eine Phase starten, mit `duration` in Minuten, `until` als Uhrzeit oder `open` |
| `cloudless_maestro.resume_plan` | Zurück zum Plan |
| `cloudless_maestro.confirm` | Eine wartende Phase bestätigen |
| `cloudless_maestro.snooze` | Eine wartende Phase schlummern lassen |

Bei jedem Wechsel feuert außerdem das Ereignis `cloudless_maestro_phase_changed` mit `rhythm_id`, `rhythm`, `from`, `to`, `source` und `status`.

```yaml
# Das Wohnzimmer dimmen, wenn der Abend beginnt
triggers:
  - trigger: state
    entity_id: sensor.mein_rhythmus_phase
    to: abend
actions:
  - action: light.turn_on
    target:
      area_id: wohnzimmer
    data:
      brightness_pct: 40
```

## Umstieg von 0.1

- Einstellungen werden nicht übernommen. Maestro 0.2 beginnt mit dem Beispielrhythmus. Einträge und Dateien von 0.1 lässt es unberührt, der Weg zurück zu 0.1.0b4 bleibt also offen.
- Die Entitäten, Trigger, Bedingungen, Aktionen und das Ereignis aus 0.1 gibt es nicht mehr. Passe Automationen an, die sie nutzen.
- Ersetze die alte Maestro-Karte auf deinen Dashboards durch die neue.
- Maestro führt jetzt alle Rhythmen in einem Eintrag. Hattest du mehrere, zeigen die übrigen unter **Geräte & Dienste** einen Fehler. Lösche sie erst, wenn du nicht mehr zu 0.1 zurückwillst, denn ihre Einstellungen für 0.1 gehen damit verloren.
- Das Gerät von 0.1 bleibt mit nicht verfügbaren Entitäten stehen. Du kannst es auf seiner Geräteseite löschen.
- Die Seite steht nicht mehr von selbst in der Seitenleiste. Einen gemeinsamen Eintrag „Cloudless“ schaltest du mit den Reglern im Kopf der Seite ein.

## Entwicklung

```bash
pip install -r requirements_test.txt
pytest -q
ruff check .
```

`tests/frontend/card-harness.html` und `tests/frontend/panel-harness.html` führen die echte Karte und Einrichtungsseite gegen ein simuliertes Home Assistant aus. Liefere das Hauptverzeichnis des Repositorys mit einem beliebigen lokalen Webserver aus und öffne sie.

## Lizenz

MIT

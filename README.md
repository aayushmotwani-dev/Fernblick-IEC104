# Fernblick — Fernwirktechnik mit IEC 60870-5-104 und CODESYS

**Deutsch** | [English](README.en.md)

[![Tests](https://github.com/aayushmotwani-dev/Fernblick-IEC104/actions/workflows/test.yml/badge.svg)](https://github.com/aayushmotwani-dev/Fernblick-IEC104/actions/workflows/test.yml)

Ein gesendeter Schaltbefehl sagt mir noch nicht, wie der Schalter tatsächlich steht. Deshalb gilt der Befehl in Fernblick erst dann als ausgeführt, wenn die Unterstation die neue Stellung zurückmeldet.

Im ersten Projekt steuert eine Leitstelle eine simulierte Unterstation über IEC 60870-5-104. Es ist in Python geschrieben und wird im Browser bedient, auf Deutsch oder Englisch. Das zweite Projekt ist ein CODESYS-Programm in Funktionsbausteinsprache (FUP), das einen Leistungsschalter steuert. Die Projekte sind nicht miteinander verbunden. Anlage und Messwerte sind in beiden simuliert.

**[Online ausprobieren](https://aayushmotwani-dev.github.io/Fernblick-IEC104/)** (ohne Installation und Anmeldung)

In der Online-Version laufen Station und Leitstelle nur im Browser. Die Telegramme sind gleich aufgebaut wie in der Python-Version, gehen aber nicht über ein Netzwerk. Für die echte IEC-104-Verbindung muss man die Python-Version [herunterladen und starten](#starten).

![Leitstelle mit Messwerten, Schaltbild und simulierten Eingängen der Station](docs/bedienung.png)

## Unterstation und Leitstelle in Python

```mermaid
flowchart LR
  A[Stationsmodell<br>Schalter, Messwerte, USV] --> B[RTU<br>rtu.py]
  B <-->|IEC 60870-5-104<br>TCP 2404| C[Leitstelle<br>master.py]
  C <-->|HTTP/JSON| D[Browser<br>React]
```

- Nach jedem Verbindungsaufbau fragt die Leitstelle mit einer Generalabfrage alle Werte ab. Danach meldet die Station Änderungen von selbst.
- Ein Schaltbefehl gilt als ausgeführt, sobald die Station die neue Stellung zurückmeldet. Der simulierte Schalter braucht dafür 0,5 Sekunden.
- Die Station prüft die Verriegelung selbst. Bei Vor-Ort-Betrieb lehnt sie alle Fernbefehle ab, bei Wartungssperre nur das Einschalten.
- Bricht die Verbindung ab, werden die alten Werte gekennzeichnet und Befehle gesperrt. Unklare Befehle werden nicht automatisch wiederholt.
- Mit **Telegrammdetails** zeigt das Protokoll jedes Telegramm als Hex-Werte.

![Protokoll mit einem abgelehnten Befehl und den IEC-104-Telegrammen](docs/protokoll.png)

### Starten

Voraussetzung ist Python 3.12 oder 3.13 (64 Bit). Repository klonen oder als ZIP herunterladen und entpacken.

**Windows:** Im Ordner `python` einmal `Setup-Demo.cmd` ausführen, danach `Start Python.cmd`. Beendet wird die Demo mit `Stop-Demo.cmd`.

**Linux:**

```sh
cd python
python3 -m venv .venv
.venv/bin/pip install -r requirements-lock.txt
.venv/bin/python run_demo.py
```

Die Seite öffnet sich unter http://127.0.0.1:8765. Die Demo ist nur auf dem eigenen Rechner erreichbar und braucht nach der Installation kein Internet.

### Zum Ausprobieren

1. **Einschalten** klicken. Der Strom steigt von 0 A auf 65 A.
2. **Hohe Last** einschalten. Die Station meldet 110 A und 19,8 kV.
3. **Fernbetrieb** ausschalten und **Ausschalten** klicken. Die Station lehnt den Befehl ab.
4. **Verbindung trennen** klicken und **Hohe Last** ausschalten. Die Station hat jetzt 65 A, die Leitstelle zeigt noch die alten 110 A. Nach **Neu verbinden** stimmen beide wieder überein.

### Datenpunkte

Stationsadresse (CA): 1

| IOA | Bedeutung | Typ |
| ---: | --- | --- |
| 1001 | Spannung in kV | M_ME_NC_1 |
| 1002 | Strom in A | M_ME_NC_1 |
| 2001 | Stellung des Leistungsschalters | M_DP_NA_1 |
| 2002 | Fernbetrieb | M_SP_NA_1 |
| 2003 | Wartungssperre | M_SP_NA_1 |
| 2101 | USV im Batteriebetrieb | M_SP_NA_1 |
| 2102 | USV-Batterie schwach | M_SP_NA_1 |
| 3001 | Schaltbefehl | C_DC_NA_1 |

## Stationslogik in CODESYS

Das Programm `PLC_PRG` besteht aus 32 FUP-Netzwerken. Es prüft einen Schaltbefehl, simuliert mit einem TON-Baustein die Laufzeit des Schalters und meldet danach die Stellung zurück. Es berechnet auch die Messwerte und die USV-Alarme.

Abgelehnt wird ein Befehl im Vor-Ort-Betrieb, während der Schalter noch läuft oder wenn die Richtung nicht eindeutig ist. Eine Wartungssperre wie im Python-Projekt gibt es hier nicht.

| Datei in `codesys` | Inhalt |
| --- | --- |
| `Ferntechnik-FBD.project` | Aktuelle Version in FUP |
| `Ferntechnik.project` | Erste Version in Strukturiertem Text (ST) |
| `PLC_PRG.st` | Quelltext der ST-Version, ohne CODESYS lesbar |
| `PLC_PRG-FBD.xml` | Die FUP-Version als PLCopen XML |
| `Test-PLC.cmd` | Startet die 18 Prüfungen in der CODESYS-Simulation |

Erstellt mit CODESYS 3.5 SP22 Patch 3. Zum Öffnen `Ferntechnik-FBD.project` doppelklicken, unter **Online** die **Simulation** aktivieren, einloggen und starten. Für einen Schaltbefehl zuerst `xCloseCommand` oder `xOpenCommand` setzen und dann `udiCommandNumber` erhöhen.

## Tests

```sh
cd python
python -m unittest
```

Die 14 Tests prüfen das Stationsmodell, die Fehlerbehandlung und den Start. Der größte Test startet beide Programme und prüft Befehle, Ablehnungen, Verbindungsabbruch und Generalabfrage über echte IEC-104-Telegramme. Fünf weitere Tests (`npm test` in `python/dashboard`) vergleichen die Online-Version mit Telegrammen, die ich mit der Python-Version aufgezeichnet habe. Auf GitHub laufen alle diese Tests bei jedem Push, die Python-Tests unter Windows und Linux. Die CODESYS-Prüfungen brauchen ein installiertes CODESYS und laufen deshalb nur lokal.

## Aufbau

| Datei in `python` | Aufgabe |
| --- | --- |
| `station_model.py` | Regeln der Station: Schalter, Verriegelung, Messwerte |
| `points.py` | Gemeinsame Datenpunktliste |
| `rtu.py` | Unterstation als IEC-104-Server |
| `master.py` | Leitstelle als IEC-104-Client mit Web-API |
| `dashboard/` | Oberfläche in React. Nach Änderungen dort `npm ci` und `npm run build` ausführen. |
| `dashboard/online.js` | Station und Leitstelle für die Online-Version |

## Grenzen

- Für echte Anlagen ist das Projekt nicht gedacht.
- Die Verbindung läuft nur lokal und ohne Verschlüsselung. IEC 62351 ist nicht umgesetzt.
- Das CODESYS-Projekt wurde nur in der Simulation getestet, nicht auf einer echten SPS. Es spricht kein IEC-104.

## Lizenz

[GPL-3.0](LICENSE), weil die verwendete Bibliothek [c104](https://github.com/Fraunhofer-FIT-DIEN/iec104-python) unter dieser Lizenz steht. Hinweise zu React stehen in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Aayush Motwani · [Portfolio](https://aayushmotwani.vercel.app/) · [LinkedIn](https://www.linkedin.com/in/aayush-motwani-668996103/)

---

[Aayush Motwani](https://github.com/aayushmotwani-dev) · [Projektportfolio](https://aayushmotwani.vercel.app/)

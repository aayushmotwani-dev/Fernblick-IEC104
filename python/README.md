# Unterstation und Leitstelle in Python

**Deutsch** | [English](#english)

Hier liegt die Python-Version von Fernblick. Eine simulierte Unterstation (RTU) und eine Leitstelle sprechen über IEC 60870-5-104 miteinander. Die Leitstelle zeigt alles im Browser an.

```mermaid
flowchart LR
  A[station_model.py] --> B[rtu.py<br>IEC-104-Server]
  B <-->|IEC 104, TCP 2404| C[master.py<br>IEC-104-Client + Web-API]
  C <-->|HTTP/JSON| D[Browser<br>dashboard/]
```

## Starten

Voraussetzung: Python 3.12 oder 3.13 (64 Bit).

**Windows:** einmal `Setup-Demo.cmd` ausführen, danach `Start Python.cmd`. Mit `Stop-Demo.cmd` wird die Demo beendet.

**Linux:**

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements-lock.txt
.venv/bin/python run_demo.py
```

Die Seite öffnet sich unter http://127.0.0.1:8765. Alles läuft nur auf dem eigenen Rechner.

## Dateien

| Datei | Aufgabe |
| --- | --- |
| `station_model.py` | Regeln der Station: Schalter, Verriegelung, Messwerte, USV |
| `points.py` | Datenpunktliste, die Station und Leitstelle gemeinsam nutzen |
| `rtu.py` | Unterstation als IEC-104-Server (Port 2404) |
| `master.py` | Leitstelle als IEC-104-Client mit Web-API (Port 8765) |
| `run_demo.py` | Startet beide Programme und öffnet den Browser |
| `dashboard/` | Oberfläche in React, siehe [dashboard/README.md](dashboard/README.md) |
| `requirements.txt` | Direkte Abhängigkeiten (c104, FastAPI, Uvicorn) |
| `requirements-lock.txt` | Feste Versionen für eine gleiche Installation |
| `test_*.py` | Tests |

## Tests

```sh
python -m unittest
```

14 Tests prüfen das Stationsmodell, die Leitstelle, den Start und eine echte IEC-104-Verbindung zwischen beiden Programmen.

Mehr zum Projekt steht im [Haupt-README](../README.md).

---

<a id="english"></a>

## English

This folder holds the Python version of Fernblick: a simulated substation (RTU) and a control center that talk over IEC 60870-5-104, with a browser dashboard.

- **Start on Windows:** run `Setup-Demo.cmd` once, then `Start Python.cmd`. `Stop-Demo.cmd` stops it.
- **Start on Linux:** create a venv, `pip install -r requirements-lock.txt`, then `python run_demo.py`.
- The dashboard opens at http://127.0.0.1:8765. The IEC 104 link uses TCP port 2404 on localhost.
- **Tests:** `python -m unittest` runs 14 tests, including a full IEC 104 round trip between `rtu.py` and `master.py`.

See the [main README](../README.en.md) for the full description.

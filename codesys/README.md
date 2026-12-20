# Stationslogik in CODESYS

**Deutsch** | [English](#english)

Ein CODESYS-Programm, das einen Leistungsschalter steuert. `PLC_PRG` hat 32 Netzwerke in Funktionsbausteinsprache (FUP). Es prüft Schaltbefehle, simuliert mit einem TON die Laufzeit des Schalters, meldet die Stellung zurück und berechnet Messwerte und USV-Alarme.

Ein Befehl wird abgelehnt im Vor-Ort-Betrieb, während der Schalter noch läuft oder wenn die Richtung nicht eindeutig ist.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `Ferntechnik-FBD.project` | Aktuelle Version in FUP |
| `Ferntechnik.project` | Erste Version in Strukturiertem Text (ST) |
| `PLC_PRG.st` | Quelltext der ST-Version, ohne CODESYS lesbar |
| `PLC_PRG-FBD.xml` | Die FUP-Version als PLCopen XML |
| `Test-PLC.cmd` | Startet die 18 Prüfungen in der CODESYS-Simulation |
| `test_simulation.py` | Das Prüfskript. Es läuft nur in der Skript-Umgebung von CODESYS, nicht mit normalem Python oder pytest. |

## Öffnen und testen

Erstellt mit CODESYS 3.5 SP22 Patch 3.

1. `Ferntechnik-FBD.project` doppelklicken.
2. Unter **Online** die **Simulation** aktivieren, einloggen und starten.
3. Für einen Schaltbefehl zuerst `xCloseCommand` oder `xOpenCommand` setzen und dann `udiCommandNumber` erhöhen.

Für die automatischen Prüfungen `Test-PLC.cmd` ausführen. Das Skript arbeitet mit einer Kopie, die Projektdatei bleibt unverändert.

Das Programm wurde nur in der Simulation getestet, nicht auf einer echten SPS. Es spricht kein IEC 104; das macht die [Python-Version](../python/README.md).

---

<a id="english"></a>

## English

CODESYS station logic for a circuit breaker: 32 function block diagram networks in `PLC_PRG` that check switching commands, simulate breaker travel time with a TON timer, report the position back, and calculate measurements and UPS alarms.

- Open `Ferntechnik-FBD.project` in CODESYS 3.5 SP22 Patch 3, enable **Online → Simulation**, log in and start.
- `Test-PLC.cmd` runs 18 checks in the CODESYS simulation on a temporary copy of the project.
- `test_simulation.py` runs inside the CODESYS scripting engine only, not with plain Python or pytest.
- `PLC_PRG.st` and `PLC_PRG-FBD.xml` let you read the logic without CODESYS.
- Tested in simulation only, not on real PLC hardware.

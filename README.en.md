# Fernblick: telecontrol with IEC 60870-5-104 and CODESYS

[Deutsch](README.md) | **English**

[![Tests](https://github.com/aayushmotwani-dev/Fernblick-IEC104/actions/workflows/test.yml/badge.svg)](https://github.com/aayushmotwani-dev/Fernblick-IEC104/actions/workflows/test.yml)

I built these two projects in my own time to understand telecontrol better and to show what I can do in this field.

In the first project a control centre operates a simulated substation over IEC 60870-5-104. It is written in Python and used in the browser, in German or English. The second project is a CODESYS program in function block diagram (FBD) that controls a circuit breaker. The projects are not connected to each other. The equipment and the measurements are simulated in both.

**[Try it online](https://aayushmotwani-dev.github.io/Fernblick-IEC104/)** (no installation or sign-in). It starts in German. Select **EN** at the top.

In the online version the station and the control centre only run in the browser. The telegrams are built the same way as in the Python version but do not go over a network. For the real IEC-104 connection you have to [download and start](#start) the Python version.

![Control centre with measurements, single-line diagram and simulated station inputs](docs/control.png)

## Substation and control centre in Python

```mermaid
flowchart LR
  A[Station model<br>breaker, measurements, UPS] --> B[RTU<br>rtu.py]
  B <-->|IEC 60870-5-104<br>TCP 2404| C[Control centre<br>master.py]
  C <-->|HTTP/JSON| D[Browser<br>React]
```

- After every connection, the control centre requests all values with a general interrogation. From then on the station reports changes on its own.
- A switching command counts as done as soon as the station reports the new position. The simulated breaker takes 0.5 seconds.
- The station checks the interlock itself. In local mode it rejects all remote commands. The maintenance interlock only blocks closing.
- If the connection drops, the old values are marked and commands are blocked. Commands with an unclear result are not repeated automatically.
- With **Telegram details** the log shows every telegram as hex values.

![Log with a rejected command and the IEC-104 telegrams](docs/log.png)

### Start

You need Python 3.12 or 3.13 (64-bit). Clone the repository, or download the ZIP and extract it.

**Windows:** In the `python` folder, run `Setup-Demo.cmd` once and then `Start Python.cmd`. Stop the demo with `Stop-Demo.cmd`.

**Linux:**

```sh
cd python
python3 -m venv .venv
.venv/bin/pip install -r requirements-lock.txt
.venv/bin/python run_demo.py
```

The page opens at http://127.0.0.1:8765. The demo can only be reached from your own computer and needs no internet after the installation.

### Things to try

1. Click **Close breaker**. The current rises from 0 A to 65 A.
2. Turn on **High load**. The station reports 110 A and 19.8 kV.
3. Turn off **Remote mode** and click **Open breaker**. The station rejects the command.
4. Click **Disconnect** and turn off **High load**. The station is now at 65 A while the control centre still shows the old 110 A. After **Reconnect** both match again.

### Data points

Station address (CA): 1

| IOA | Meaning | Type |
| ---: | --- | --- |
| 1001 | Voltage in kV | M_ME_NC_1 |
| 1002 | Current in A | M_ME_NC_1 |
| 2001 | Breaker position | M_DP_NA_1 |
| 2002 | Remote mode | M_SP_NA_1 |
| 2003 | Maintenance interlock | M_SP_NA_1 |
| 2101 | UPS on battery | M_SP_NA_1 |
| 2102 | UPS battery low | M_SP_NA_1 |
| 3001 | Switching command | C_DC_NA_1 |

## Station logic in CODESYS

The program `PLC_PRG` has 32 FBD networks. It checks a switching command, simulates the travel time of the breaker with a TON block and then reports the position. It also calculates the measurements and the UPS alarms.

A command is rejected in local mode, while the breaker is still moving, or if the direction is not clear. Unlike the Python project, it has no maintenance interlock.

| File in `codesys` | Content |
| --- | --- |
| `Ferntechnik-FBD.project` | Current version in FBD |
| `Ferntechnik.project` | First version in Structured Text (ST) |
| `PLC_PRG.st` | Source of the ST version, readable without CODESYS |
| `PLC_PRG-FBD.xml` | The FBD version as PLCopen XML |
| `Test-PLC.cmd` | Runs the 18 checks in the CODESYS simulation |

Made with CODESYS 3.5 SP22 Patch 3. To open it, double-click `Ferntechnik-FBD.project`, turn on **Simulation** under **Online**, log in and start. For a switching command, first set `xCloseCommand` or `xOpenCommand` and then increase `udiCommandNumber`.

## Tests

```sh
cd python
python -m unittest
```

The 14 tests check the station model, the error handling and the launcher. The largest one starts both programs and checks commands, rejections, a lost connection and the general interrogation with real IEC-104 telegrams. Five more tests (`npm test` in `python/dashboard`) compare the online version with telegrams I recorded from the Python version. On GitHub all of these tests run with every push, the Python tests on Windows and Linux. The CODESYS checks need an installed CODESYS, so they only run locally.

## Structure

| File in `python` | Purpose |
| --- | --- |
| `station_model.py` | Station rules: breaker, interlock, measurements |
| `points.py` | Shared list of data points |
| `rtu.py` | Substation as an IEC-104 server |
| `master.py` | Control centre as an IEC-104 client with a web API |
| `dashboard/` | React interface. After changes, run `npm ci` and `npm run build` there. |
| `dashboard/online.js` | Station and control centre for the online version |

## Limits

- The project is not meant for real equipment.
- The connection is local only and not encrypted. IEC 62351 is not implemented.
- The CODESYS project was only tested in the simulation, not on a real PLC. It does not speak IEC-104.

## Licence

[GPL-3.0](LICENSE), because the [c104](https://github.com/Fraunhofer-FIT-DIEN/iec104-python) library it uses has this licence. The notices for React are in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Aayush Motwani · [Portfolio](https://aayushmotwani.vercel.app/) · [LinkedIn](https://www.linkedin.com/in/aayush-motwani-668996103/)

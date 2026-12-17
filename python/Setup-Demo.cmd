@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  python -m venv .venv
  if errorlevel 1 goto fail
)
".venv\Scripts\python.exe" -m pip install -r requirements-lock.txt
if errorlevel 1 goto fail
echo Python bereit. Das fertige Dashboard ist enthalten.
echo Start Python.cmd oeffnet die Demo.
pause
exit /b 0
:fail
echo Installation fehlgeschlagen. Python 3.12 oder 3.13 (64 Bit) muss installiert sein.
pause
exit /b 1

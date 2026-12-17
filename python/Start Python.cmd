@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Bitte zuerst Setup-Demo.cmd ausfuehren.
  pause
  exit /b 1
)
".venv\Scripts\python.exe" run_demo.py
if errorlevel 1 pause

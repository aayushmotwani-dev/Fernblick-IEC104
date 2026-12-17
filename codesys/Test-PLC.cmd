@echo off
rem Runs test_simulation.py in CODESYS without opening its window.
set "EXE="
for /d %%D in ("%ProgramFiles%\CODESYS 3.5*") do for %%P in ("%%D\CODESYS\Profiles\*.profile.xml") do (
  set "EXE=%%D\CODESYS\Common\CODESYS.exe"
  set "PROFILE=%%~nP"
)
if not defined EXE (
  echo CODESYS 3.5 wurde nicht gefunden. / CODESYS 3.5 was not found.
  pause
  exit /b 1
)
"%EXE%" --profile="%PROFILE:.profile=%" --noUI --runscript="%~dp0test_simulation.py"
pause

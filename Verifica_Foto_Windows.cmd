@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Prima avvia Avvia_Demo_Pilota_Windows.cmd per installare le librerie.
  pause
  exit /b 1
)
".venv\Scripts\python.exe" scripts\valuta.py
if errorlevel 1 (
  pause
  exit /b 1
)
start "" ".heritageai\prove.html"

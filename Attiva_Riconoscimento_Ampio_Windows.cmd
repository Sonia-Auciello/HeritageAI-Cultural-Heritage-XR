@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  where py >nul 2>nul
  if not errorlevel 1 (
    py -3.12 -m venv .venv 2>nul
    if not exist ".venv\Scripts\python.exe" py -3.11 -m venv .venv
  ) else (
    python -m venv .venv
  )
)
if not exist ".venv\Scripts\python.exe" (
  echo Installa Python 3.11 o 3.12 da python.org, poi riprova.
  pause
  exit /b 1
)
".venv\Scripts\python.exe" -m pip install -r requirements.txt -r requirements-model.txt
if errorlevel 1 (
  pause
  exit /b 1
)
".venv\Scripts\python.exe" scripts\installa_modello.py
if errorlevel 1 (
  pause
  exit /b 1
)
echo Se HeritageAI e' aperto, chiudilo e riaprilo con Avvia_HeritageAI_Windows.cmd.
pause

@echo off
setlocal
cd /d "%~dp0"
if not defined HERITAGEAI_PROFILE set "HERITAGEAI_PROFILE=studio"
set "ACCESS_LOG_OPTION="
if /i "%HERITAGEAI_PROFILE%"=="pilot" set "ACCESS_LOG_OPTION=--no-access-log"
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
if not exist ".venv\.heritage_deps" (
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt
  if errorlevel 1 (
    echo Configurazione non riuscita. Controlla la rete e riprova.
    pause
    exit /b 1
  )
  echo Installate> ".venv\.heritage_deps"
)
echo Apri http://127.0.0.1:8000 dopo l'avvio. Premi Ctrl+C per fermare HeritageAI.
".venv\Scripts\python.exe" -m uvicorn backend.app:app --host 127.0.0.1 --port 8000 %ACCESS_LOG_OPTION%
if errorlevel 1 pause

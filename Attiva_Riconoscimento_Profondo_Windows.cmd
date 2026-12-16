@echo off
setlocal
cd /d "%~dp0"
set "RESULT=0"
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" scripts\installa_mobilenet.py
  if errorlevel 1 set "RESULT=1"
) else (
  where py >nul 2>nul
  if not errorlevel 1 (
    py -3.12 -c "import sys" >nul 2>nul
    if not errorlevel 1 (
      py -3.12 scripts\installa_mobilenet.py
      if errorlevel 1 set "RESULT=1"
    ) else (
      py -3.11 scripts\installa_mobilenet.py
      if errorlevel 1 set "RESULT=1"
    )
  ) else (
    where python >nul 2>nul
    if errorlevel 1 (
      echo Installa Python 3.11 o 3.12, poi riprova.
      set "RESULT=1"
    ) else (
      python scripts\installa_mobilenet.py
      if errorlevel 1 set "RESULT=1"
    )
  )
)
if "%RESULT%"=="0" echo Avvia o riavvia HeritageAI con Avvia_HeritageAI_Windows.cmd.
pause
exit /b %RESULT%

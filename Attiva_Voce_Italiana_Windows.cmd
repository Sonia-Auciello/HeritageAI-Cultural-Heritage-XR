@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Avvia prima Avvia_HeritageAI_Windows.cmd per creare l'ambiente Python.
  pause
  exit /b 1
)
".venv\Scripts\python.exe" -m pip install -r requirements-voce.txt
if errorlevel 1 goto failed
".venv\Scripts\python.exe" scripts\installa_voce.py
if errorlevel 1 goto failed
echo Voce italiana locale pronta. Riavvia HeritageAI.
pause
exit /b 0
:failed
echo Installazione non completata. Verifica rete, spazio e dipendenze.
pause
exit /b 1

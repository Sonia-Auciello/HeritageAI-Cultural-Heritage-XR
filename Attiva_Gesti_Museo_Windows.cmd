@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  python scripts\attiva_gesti_museo.py
) else (
  py -3 scripts\attiva_gesti_museo.py
)
if errorlevel 1 exit /b 1
pause

@echo off
setlocal
cd /d "%~dp0"
set "HERITAGEAI_PROFILE=pilot"
echo Avvio la mostra pilota: il catalogo personale non e accessibile.
call "%~dp0Avvia_HeritageAI_Windows.cmd"
exit /b %errorlevel%

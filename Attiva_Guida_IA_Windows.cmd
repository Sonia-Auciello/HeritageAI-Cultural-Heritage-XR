@echo off
setlocal
cd /d "%~dp0"
where ollama >nul 2>nul
if errorlevel 1 (
  echo Installa Ollama da https://ollama.com/download/windows, riapri questa finestra e riprova.
  pause
  exit /b 1
)
set "OLLAMA_HOST=127.0.0.1:11434"
ollama list >nul 2>nul
if errorlevel 1 (
  start "Ollama locale per HeritageAI" ollama serve
  ping 127.0.0.1 -n 4 >nul
)
echo Scaricamento modello locale Qwen2.5 1.5B, circa 1 GB al primo avvio.
ollama pull qwen2.5:1.5b
if errorlevel 1 (
  echo Download non completato. Verifica che Ollama sia avviato e che il PC sia connesso.
  pause
  exit /b 1
)
echo Modello pronto. Tieni Ollama avviato mentre usi HeritageAI.
echo Dentro HeritageAI apri la visita e seleziona IA con fonti (RAG). Non serve una chiave API.
pause

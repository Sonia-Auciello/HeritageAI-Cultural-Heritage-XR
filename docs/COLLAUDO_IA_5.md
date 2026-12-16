> Archivio storico. Per i risultati della versione corrente consulta [Verifica 8.2](VERIFICA_8.2.md).

# Collaudo · HeritageAI 5.0

## Risultati

| Prova | Risultato osservato |
| --- | --- |
| Suite Python, modelli visivi installati | **50 test superati**, inclusi riconoscimento su repertorio, lettura e recupero RAG, inferenza YOLOX, rifiuto di input invalidi, fallback, catalogo personale e API. |
| YOLOX-Tiny, ONNX ufficiale + OpenCV DNN, CPU | Il ritratto NASA di prova produce una rilevazione `person` con punteggio 0,9271 e riquadro normalizzato; il fotogramma uniforme di controllo non produce riquadri. Il ritratto non viene riconosciuto come un bene culturale da SIFT. Il punteggio del singolo oggetto non è accuratezza. |
| RAG e modello **Qwen2.5 1.5B Instruct GGUF** via **llama.cpp b7843** | FastAPI chiama il modello reale su loopback. «Chi lo fece costruire?» sul Castel del Monte → «Federico II di Svevia», stato generato, citazione e passaggio UNESCO. «Da quando è patrimonio UNESCO?» → «1996» e relativo passaggio. La domanda sul prezzo attuale produce astensione. |
| Recupero documentale estensibile | Le domande suggerite dagli otto beni iniziali recuperano evidenze della scheda corretta. Provate formulazioni alternative su William e La grande onda, oltre al rifiuto di domande non supportate e al blocco di riferimenti inventati. |
| Chromium, Studio IA | Foto di prova → riquadro YOLO visibile → identità culturale indipendente → guida generata con fonte. Verificati anche passaggio della scheda da Visita, foto caricata, astensione, risposta estrattiva con LLM spento e comportamento senza pesi YOLO. A 390 px niente scorrimento orizzontale indesiderato. |
| Regressione v4 in Chromium | Camera emulata → riconoscimento → guida e stop della traccia; anteprime AR/MR, navigazione della galleria WebGL senza visore e scheda personale nelle esperienze. I percorsi XR nativi sono quelli della 4.0, già provati in [IWER](COLLAUDO_XR_4.md), non su dispositivi fisici. |

Gli installer Windows, Ollama su Windows e l’hardware XR fisico non sono stati eseguiti in questo collaudo. Il download e l’inferenza YOLO su Linux sono stati verificati con l’asset ufficiale. La parte LLM è stata provata con llama.cpp e l’API locale compatibile; configurazioni e prestazioni possono variare. Nessuna prova misura la copertura di tutti i beni culturali o l’accuratezza su un insieme indipendente.

Il RAG abbina la risposta a brani del catalogo, valida gli ID citati e scarta alcune risposte non supportate. Non dimostra tutte le relazioni semantiche di una frase né rende il testo generato una fonte primaria. Le foto di riconoscimento di prova non vanno confuse con un corpus di addestramento.

## Riproduzione

- Test Python: `python -m pip install -r requirements-test.txt`, poi `python -m pytest -q`. I casi che dipendono da YOLO o dal classificatore Europa richiedono i modelli opzionali. I test unitari del RAG controllano i rami tramite risposte di prova; il passaggio col modello reale è un collaudo separato via API e browser.
- Browser: installa Playwright in `scripts/` con `npm ci` e `npx playwright install chromium`, installa YOLO e avvia FastAPI e il modello locale. Esegui `node scripts/verifica_v5_browser.cjs`. Spegni il modello ed esegui lo stesso test impostando `EXPECT_RAG_FALLBACK=1`; il risultato atteso è «Risposta estrattiva». Il test usa un server locale e modello con alias configurato come da guida.
- RAG: [contratto, setup del modello, evidenze e limiti](RAG.md).
- YOLO: [modello ufficiale, setup, crediti e limiti](YOLO.md).
- XR e fotocamera: [test ereditati, collaudo emulato e istruzioni](COLLAUDO_XR_4.md).

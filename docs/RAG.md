# Guida generativa locale: LLM + RAG

HeritageAI cerca prima le informazioni nella scheda del bene selezionato. Se trova passaggi pertinenti e il modello locale è attivo, chiede al modello di formulare una breve risposta italiana usando solo quei passaggi. Questa modalità è indipendente dal rilevamento YOLO: il riconoscimento di un oggetto non costituisce una fonte documentale.

## Attivazione (facoltativa)

Installa [Ollama](https://ollama.com/) per il tuo sistema. Esegui `ollama pull qwen2.5:1.5b` per scaricare il modello una volta. Avvia Ollama (tramite l’app oppure con `ollama serve` se non è già in esecuzione). Il download iniziale richiede rete; HeritageAI invia le domande solo a un server su `127.0.0.1`.

Avvia HeritageAI normalmente, apri **Studio IA → Guida LLM/RAG** e scegli **Castel del Monte**. Prova **«Da quando è patrimonio UNESCO?»**, poi **«Quanto costa il biglietto?»**. La prima domanda trova una prova nel catalogo; la seconda deve astenersi perché orari e prezzi non sono indicizzati.

Il modello predefinito è `qwen2.5:1.5b`, la porta predefinita è `11434`. Se il modello non è disponibile o non restituisce una risposta validabile, la guida resta utilizzabile in modalità estrattiva. Il download del modello non è automatico e nessun peso è incluso nel progetto.

### Runner alternativo locale

È possibile usare `llama-server` di [llama.cpp](https://github.com/ggml-org/llama.cpp) con Qwen2.5 Instruct GGUF. Occorre esporre `GET /v1/models` e `POST /v1/chat/completions` su loopback, usando l’alias configurato. Esempio, dopo aver procurato runtime e pesi:

```bash
llama-server -m Qwen2.5-1.5B-Instruct-Q4_K_M.gguf --alias 'qwen2.5:1.5b' --host 127.0.0.1 --port 11434 -t 4 --ctx-size 2048 -ngl 0
```

Variabili sul processo **HeritageAI**: `HERITAGE_RAG_MODEL` (ID esatto del runner), `HERITAGE_RAG_PORT` (solo porta su IPv4 loopback), `HERITAGE_RAG_TIMEOUT` (secondi, 1–90; predefinito 24). Il client non usa proxy e non segue redirect. Non configurare tunnel o gateway esterni dietro la porta locale.

## Verifiche della versione 8.2

Nella visita seleziona **IA con fonti (RAG)**. I controlli ora verificano anche numerali romani e alcune negazioni rispetto ai passaggi citati. Se la risposta non supera la verifica, la guida può mostrare un estratto. Rimangono possibili errori semantici. Il video mostra il percorso estrattivo, con Qwen disattivato.

## Recupero e risposte

1. Si indicizzano i fatti curati, la descrizione e il sommario del solo bene selezionato. Una fonte con nome e URL HTTPS è richiesta: se la scheda personale non ce l’ha, la guida non attribuisce una risposta a fonti inesistenti. Dichiarare un link non verifica automaticamente l’attendibilità del contenuto personale.
2. Una ricerca lessicale BM25 con segnali dalle chiavi del catalogo, parole equivalenti e soglia di pertinenza sceglie fino a tre passaggi. Non si inserisce tutto il catalogo nel prompt. Se la domanda cita un altro bene per nome o chiede orari, costi e altri dati correnti non indicizzati, non si chiama il modello.
3. Il modello locale restituisce un JSON con testo e ID degli estratti. Il server accetta solo ID presenti fra quelli inviati, rifiuta numeri assenti dagli estratti, richiede parole riscontrabili nelle prove e costruisce le citazioni dai propri dati. L’URL di una fonte serve per la consultazione manuale: il backend non scarica le pagine citate.
4. **Generata**: il modello ha prodotto testo che supera i controlli; **Estratto**: viene mostrato il testo della fonte indicizzata quando la generazione non è disponibile o validabile; **Astensione**: prove insufficienti, dati correnti o indicazione esplicita del modello che gli estratti non bastano.

Le citazioni rimandano alla fonte della scheda e mostrano l’estratto indicizzato: non presuppongono che la pagina esterna sia stata consultata in tempo reale. Il controllo automatico riduce i problemi evidenti, ma non dimostra l’esattezza semantica di tutte le frasi. Il sistema può astenersi su sinonimi non riconosciuti, domande molto generiche o informazioni non documentate; in caso di dubbio confronta la risposta con l’estratto e la fonte.

## API locale

- `GET /api/rag/status`: `available` indica se il runner dichiara disponibile l’ID configurato; non dimostra che la prossima generazione riesca.
- `POST /api/rag/ask`: JSON `{"monument":"monte","question":"Da quando è patrimonio UNESCO?","level":"base"}`. Restituisce `state` (`generated`, `extractive`, `abstain`), `answer`, `monument`, `citations` (ID, nome fonte, URL ed estratto), `model` e `reason` quando applicabili. Un bene inesistente restituisce HTTP 404; una domanda oltre 420 caratteri viene rifiutata con HTTP 422.

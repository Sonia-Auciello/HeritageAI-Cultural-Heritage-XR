> Archivio storico. Per i risultati della versione corrente consulta [Verifica 8.2](VERIFICA_8.2.md).

# Collaudo HeritageAI · Edizione Tesi 8.0

Esecuzione locale del 9 dicembre 2026 con Python 3.12, Linux e Chromium 151. Pacchetto senza credenziali o accesso a servizi esterni.

| Verifica | Esito |
|---|---|
| Test Python con MobileNetV2 e YOLOX-Tiny realmente installati | 67 test e 60 subtest passati; 2 test saltati per risorse opzionali. Un avviso di deprecazione della dipendenza TestClient, nessun errore. |
| Browser, senza pesi opzionali e senza LLM | La foto inclusa apre Castel del Monte. RAG mostra un estratto con fonte UNESCO. Si carica il GLB. Una foto NASA fuori catalogo non attiva la guida e la domanda sul biglietto non ottiene una risposta inventata. |
| Browser, con modelli locali | Qwen2.5 1.5B Q4_K_M tramite llama-cpp-python 0.3.16, nessuna chiamata cloud: «Federico II di Svevia», passaggio P2 e link UNESCO. Chiedere il significato della geometria ha esposto un output non conforme del modello, correttamente sostituito da un estratto; l’app non promette una risposta generata per ogni domanda. |
| Foto indipendente dalla galleria di riferimento | `caso42-william.jpg` è una vista separata dell’ippopotamo del Met. SIFT da solo si astiene. MobileNetV2 propone William, non restituisce un’identificazione certa e lascia la guida chiusa fino al pulsante di conferma. La guida poi cita la scheda del Met. |
| YOLOX-Tiny | Il ritratto NASA restituisce la categoria COCO «person» con punteggio 0,927, pur rimanendo fuori catalogo culturale. Non è un riconoscimento di persona né un indicatore di accuratezza generale. |
| Capitolo 4 | Provati nel browser i cinque flussi: riconoscimento e passaggio di contesto, tessitura (azione errata non avanza, quella corretta sì), export SVG e anteprima AR, sagoma/animazione e anteprima MR, YOLO e risposta con fonte del museo. |
| WebXR emulata | IWER/SEM: avvio AR e posizionamento su superficie; MR con creazione di un’ancora, comandi 3D e animazione; VR con cambio stazione da controller e uscita dalla sessione. Non sono prove su hardware. |
| Interfaccia mobile | A 390 px, nessuno scorrimento orizzontale nella home o dopo il riconoscimento. Zero errori JavaScript nei flussi provati. |
| Limiti | Lo script Windows è incluso ma non è stato eseguito su Windows. Nessuna prova su fotocamera, visore o occhiali fisici per questa release. Non tutti i pesi opzionali e dispositivi combinati sono stati verificati. |

I test mostrano il comportamento sugli input indicati, non una misura generalizzabile di accuratezza. La foto della demo è nel repertorio ed è adatta a mostrare il flusso. Il caso William e il caso fuori catalogo verificano scelte diverse; non sono un benchmark di classificazione. La risposta di Qwen è il risultato osservato in quella configurazione e non una garanzia per ogni domanda. Il video è una registrazione Chromium, non un filmato della fotocamera o del visore.

## Riproduzione

```sh
pip install -r requirements-test.txt
python -m pytest -q
npm --prefix scripts ci
npx --prefix scripts playwright install chromium
# In un altro terminale, con applicazione attiva su 127.0.0.1:8000:
node scripts/verifica_tesi.cjs
# Con modelli MobileNetV2 e Qwen locali attivi:
HERITAGE_NEURAL=1 HERITAGE_LLM=1 node scripts/verifica_tesi.cjs
# Cinque moduli (usa i pesi opzionali solo se disponibili):
node scripts/verifica_v6_capitolo.cjs
```

Per verificare le modalità immersive in emulazione vedi i test facoltativi in `scripts/` e [le note XR](COLLAUDO_XR_4.md). Il workflow GitHub è predisposto, non avviato su un repository pubblico durante questa consegna.

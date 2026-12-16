> Archivio storico. Per i risultati della versione corrente consulta [Verifica 8.2](VERIFICA_8.2.md).

# Collaudo HeritageAI / Edizione Portfolio

## Prove della consegna

- Test automatici: 60 superati con l’installazione base; 6 saltati perché richiedono i pesi o i motori opzionali.
- Chromium + FastAPI locale: foto del programma riconosciuta come Castel del Monte, risposta documentata con link UNESCO, modello 3D caricato, astensione su una foto esterna al catalogo e su un prezzo non verificato, accesso ai cinque casi, nessun errore JavaScript e impaginazione a 390 px.
- La guida verifica varianti come «Chi fece costruire Castel del Monte?» e non inventa un nome per una domanda di restauro assente dalla scheda.
- Il collaudo di riferimento è `scripts/verifica_portfolio.cjs`. Serve il server avviato su localhost. Installare con `npm --prefix scripts ci` e `npx --prefix scripts playwright install chromium`, poi eseguire `node scripts/verifica_portfolio.cjs`.
- Windows nativo, fotocamera e dispositivo immersivo fisico non sono stati usati per il collaudo di consegna. L’emulazione XR descritta nelle prove precedenti non sostituisce un collaudo su dispositivo. La demo video usa una foto locale di repertorio.
- Il workflow nella cartella `.github` esegue build, test API e percorso browser di base; non è stato pubblicato né attivato su GitHub.

## Archivio: prove delle iterazioni precedenti

I risultati qui sotto descrivono le edizioni per cui sono stati registrati. I vecchi script browser non sono la procedura di verifica della home Portfolio.


| Flusso | Evidenza osservata | Fuori dal collaudo |
| --- | --- | --- |
| 4.2 Riconosci e visita | Vista CC0 di William non usata nel repertorio: solo MobileNetV2 riconosce William, similarità circa 0,936; SIFT non restituisce identità. Il bene passa alla guida Met e all’AR. Castel del Monte passa da scatto emulato a identificazione ibrida; la fotocamera si spegne. | Smartphone fisico, corpus di modelli e Telegram degli autori. Non è misurata l’accuratezza su un insieme di nuovi beni. |
| 4.3 Leggi un intreccio | Rete convolutiva e rete ricorrente su segnali didattici, classificatori indipendenti e astensione sul disaccordo. Provati campioni sintetici separati e 36 passaggi; in IWER controller emulato aggiorna il telaio con il ritmo corretto. | Tessuti spontanei, riconoscimento di fibre o gesti reali, visore fisico. |
| 4.4 Scomponi un motivo | PNG caricato, livelli SVG con veri percorsi, varianti, export SVG/PNG e raccolta restaurata. In IWER hit-test e posizionamento della tavola AR, uscita verificata. | Diffusione visuale, autenticazione di simboli culturali e AR nativa su smartphone. |
| 4.5 Dai movimento a una forma | Campioni e immagine caricata elaborati; esito incerto correggibile; movimento sullo schermo. In IWER/SEM il controller avvia e ferma il moto, la stessa ancora resta attiva e si chiude la sessione. | Dataset, riconoscimento semantico generalista e tracciamento mani di SugArt 2.0; dispositivo fisico. |
| 4.6 Domanda al museo | YOLOX-Tiny riconosce la classe person nel campione NASA senza inventare un bene; SIFT riconosce Castel del Monte. WAV italiano sintetico → Vosk locale → testo editabile → Qwen2.5/llama.cpp → Federico II e fonte UNESCO. Controlli di soglia, mantenimento e rilascio del gesto verificati. | Microfono fisico, riconoscimento gesti degli occhiali del paper, collaudo Windows/Ollama, riproduzione vocale fisica. |

IWER e SEM sono simulatori WebXR. Lo spazio grigio nelle riprese è sintetico e non proviene da una fotocamera reale. Il punteggio CNN di un esempio non misura accuratezza o affidabilità generale. Gli esiti su campioni sintetici non sono risultati della tesi. I riferimenti ai paper sono nel [documento di tracciabilità](TRACCIABILITA_CAPITOLO4.md). Il [collaudo della versione 5.0](COLLAUDO_IA_5.md) e quello [XR della 4.0](COLLAUDO_XR_4.md) documentano i componenti conservati.

## Riproduci le prove

1. **API e modelli:** installa requirements-test.txt e, per i rami che li richiedono, attiva con gli script il modello MobileNet, YOLO, Vosk e modello Europa. Esegui `python -m pytest -q`. I test dei modelli opzionali dichiarano lo skip se non installati; non modificare il catalogo reale per eseguire le prove.
2. **Browser:** installa Playwright in scripts con `npm ci` e `npx playwright install chromium`. Avvia FastAPI. Esegui `node scripts/verifica_v6_capitolo.cjs`. Puoi usare CHROMIUM per indicare un eseguibile locale e HERITAGE_VOICE_WAV per la domanda di prova «Chi ha fatto costruire Castel del Monte?», PCM mono 16 kHz. Senza audio lo script verifica il percorso testuale. Il modello Qwen è facoltativo: se assente, l'aspettativa è una risposta estrattiva.
3. **XR opzionale:** [configurazione di un dispositivo](WEBXR.md). Gli script verifica_v6_tessitura.cjs e verifica_v6_zucchero_emulato.cjs contengono le indicazioni per usare IWER indipendentemente dal prodotto.
4. **Gesti:** `node scripts/verifica_gesti_museo.mjs` riproduce le prove della logica temporale senza webcam. Per installare il riconoscitore segui [Caso 4.6](CASE_46.md). Audio e immagini del collaudo non sono registrazioni della persona né parte del catalogo distribuito.

**Privacy:** le foto analizzate in Visita e Museo non vengono salvate; la registrazione vocale viene inviata solo su consenso al server locale e trascritta in memoria, non inoltrata a terzi. L'atelier vettoriale salva le schede nel browser solo con pulsante esplicito; le foto di riferimento del catalogo vengono memorizzate quando l’utente lo richiede. Non avviare l’app su reti pubbliche o con dati riservati in un server privo di autenticazione.

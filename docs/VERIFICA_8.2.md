# HeritageAI 8.2 · Prove e limiti

## La decisione che conta

La guida si apre in automatico quando il confronto geometrico individua un bene. Una proposta basata solo sulla somiglianza visiva richiede la conferma del visitatore. Per osservare la differenza, avvia la demo e apri **Come l’ha riconosciuto?**. L’app mostra un punto per cella occupata su una griglia di 10 × 8 celle. Il totale dei punti coerenti comprende anche quelli omessi per leggibilità.

![Punti sulla foto di riferimento](schermate/8.2-punti.jpg)

Con MobileNetV2 attivo, carica `frontend/public/media/caso42-william.jpg`. Questa vista del Met è esclusa dai riferimenti. La rete propone William con similarità del coseno 0,9364. Il confronto geometrico si astiene. Dopo la conferma, chiedi da dove proviene la statuetta.

## Confronto ripetibile

| Campioni | SIFT e RANSAC | MobileNetV2 |
|---|---|---|
| 8 ritagli centrali | 8 identificazioni corrette | 4 proposte corrette e 4 astensioni |
| 8 foto con luminosità al 48% | 8 identificazioni corrette | 8 proposte corrette |
| 8 rotazioni di 18° | 8 identificazioni corrette | 2 proposte corrette e 6 astensioni |
| 1 vista esclusa di William | 1 astensione | 1 proposta corretta |
| Big Ben e ritratto di astronauta | 2 astensioni corrette | 2 astensioni corrette |

I due metodi vengono eseguiti separatamente. La visita normale usa invece la rete come seconda opzione. I primi 24 campioni derivano da otto foto note e sono ricompressi in JPEG. La sola vista esclusa era già stata utilizzata nello sviluppo della release precedente. Nessuno di questi risultati basta a stimare l’accuratezza su nuovi visitatori.

Il [rapporto HTML](../Materiali/HeritageAI_Confronto_8.2.html) si apre in locale. [Risultati grezzi](prove-8.2.json) con impronte SHA-256 e tempi locali. I tempi includono il caricamento iniziale e dipendono dalla macchina.

### Per ripetere la prova

Dopo il primo avvio, apri `Verifica_Foto_Windows.cmd`. Se desideri il confronto con la rete, prima esegui `Attiva_Riconoscimento_Profondo_Windows.cmd`. Su Linux o macOS usa `python scripts/valuta.py` nell’ambiente del progetto. Ogni esecuzione aggiorna solo i rapporti locali in `.heritageai`. Il programma esclude i dati privati dello studio.

Per una verifica esterna, crea una cartella fuori dal repository con sottocartelle `monte`, `basilica`, `svevo`, `colosseo`, `pantheon`, `pisa`, `onda`, `william` e `altro` per soggetti estranei. Usa foto autorizzate di più persone, date e angolazioni. Evita varianti della stessa foto tra riferimenti e prova. Il controllo SHA-256 intercetta solo duplicati byte per byte. Esegui `python scripts/valuta.py "percorso/cartella"`. Non pubblicare immagini o risultati personali senza consenso.

## Guida e 3D

Prova «Chi commissionò il castello?», «Quanti lati ha il cortile?» e «Quanto devo pagare per entrare?» in modalità IA con fonti. I primi due esempi recuperano rispettivamente P2 e P1. Il terzo richiede informazioni aggiornate e la guida si astiene. Le verifiche sui numerali romani e sulle negazioni possono bloccare alcune risposte infondate, ma non garantiscono la correttezza semantica. Il recupero resta lessicale.

![Castel del Monte in 3D](schermate/8.2-modello.jpg)

Le viste Insieme, Portale e Cortile condividono lo stesso modello GLB generato da `scripts/genera_modello.py`. Finestre, portale e proporzioni sono interpretazioni didattiche. La registrazione mostra WebGL su schermo.

## Collaudo Linux, Python 3.12

- Frontend ricompilato con Vite. Con MobileNetV2 e YOLOX attivi, 82 test e 60 sottotest superati. Due test saltati per modello Europa e voce opzionale assenti.
- Senza i pesi opzionali, 77 test e 58 sottotest superati, 7 test saltati. In entrambi i casi un avviso di deprecazione del plugin pytest di AnyIO.
- [Browser](browser-8.2.json) e [profili](profili-8.2.json) verificati in Chromium, inclusa la larghezza di 390 pixel. Video tratto dal percorso Studio con tempi di attesa abbreviati e didascalie. La guida ha mostrato estratti con Qwen disattivato.
- Avvio Windows, generazione Qwen, sessioni XR fisiche ed emulazione XR non sono stati riprovati per questa versione. Le verifiche delle edizioni precedenti restano identificate nei relativi documenti.

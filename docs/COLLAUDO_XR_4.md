> Archivio storico. Per i risultati della versione corrente consulta [Verifica 8.2](VERIFICA_8.2.md).

# Collaudo · HeritageAI 4.0

## Applicazione e dati

- **17/17 test Python** superati con il modello Europa facoltativo installato. Copertura: API, fonti e profili, riconoscimento su repertorio e su alcune trasformazioni, rifiuto di input errati, foto fuori dal catalogo, aggiunta/rimozione e persistenza delle schede locali. Le due nuove categorie sono verificate con immagini del museo; non sono prove sul campo.
- **Produzione:** compilazione React/Vite completata; frontend statico servito da FastAPI.
- **Chromium + server reale:** fotocamera simulata Y4M → due fotogrammi coerenti → contorno 2D → scatto → guida con fonte → sessione video terminata. Il bene passa già selezionato alle esperienze XR. Anteprime AR/MR, controlli MR sullo schermo, galleria WebGL e passaggio di stazione funzionanti; un bene aggiunto dal modulo compare nelle esperienze. Controllo a 390 px, nessun errore JavaScript non gestito.
- **Controlli nel browser senza dispositivo:** pulsanti immersivi indisponibili quando il browser non offre la modalità; le anteprime e la navigazione rimangono utilizzabili.

## WebXR in emulazione

Test in Chromium con runtime IWER, profilo Quest 3 emulato, distinti dal collaudo con hardware:

| Modalità | Percorso verificato |
| --- | --- |
| AR | Apertura sessione `immersive-ar`, hit-test su scena sintetica, posizionamento da controller, chiusura. |
| VR | Apertura sessione `immersive-vr`, selezione del pannello con controller simulato, cambio di stazione e ritorno alla galleria desktop. |
| MR | Apertura sessione `immersive-ar` con hit-test e richiesta di ancore obbligatoria; posizionamento, creazione di un’ancora, selezione dei controlli 3D LIVELLI e RUOTA con controller, chiusura. |

**Non collaudati fisicamente:** fotocamera reale in situ, aggancio a superfici reali e qualità del tracciamento, passthrough/visualizzazione e controller su visore nativo, voci del dispositivo o script .cmd in Windows. L’emulazione permette di esercitare il codice, non di certificare la compatibilità del tuo dispositivo.

Il risultato di riconoscimento non è una probabilità calibrata. I test su immagini già presenti o derivate non misurano l’accuratezza su un campione indipendente né su tutte le condizioni di luce, distanza e movimento. Nulla qui riproduce esperimenti o risultati accademici della tesi.

## Riproduzione

- API: installa `requirements-test.txt`, poi `python -m unittest discover -s tests -v`. Per il caso fuori catalogo installa anche il modello come nel README.
- Browser: installa Playwright in `scripts/` con `npm ci` e `npx playwright install chromium`. Avvia FastAPI. Un file di prova Y4M si può creare con `ffmpeg -loop 1 -i frontend/public/media/monte.jpg -vf "scale=960:720:force_original_aspect_ratio=decrease,pad=960:720:(ow-iw)/2:(oh-ih)/2,format=yuv420p" -r 12 -t 2 -f yuv4mpegpipe camera.y4m`. Punta `HERITAGE_CAMERA` al file ed esegui `node scripts/verifica_v4_browser.cjs`. Usa un catalogo di prova isolato; lo script inserisce e rimuove una scheda.
- VR emulata: prepara un modulo fuori dal progetto con `npm install iwer@2.9.2 esbuild playwright`. Raggruppa con esbuild uno script che importi `XRDevice` e `metaQuest3` da `iwer`, crei `const dev=new XRDevice(metaQuest3)`, chiami `dev.installRuntime({forceInstall:true})` e assegni `window.emulator=dev`. Imposta `IWER_BUNDLE` al bundle, `PLAYWRIGHT_MODULE` al modulo Playwright esterno e avvia `node scripts/verifica_v4_vr_emulata.cjs`. Il simulatore non fa parte dell’app.
- AR e MR emulata: segui le istruzioni nel sorgente `scripts/verifica_v4_spazio_emulato.cjs`. Il simulatore (IWER e ambiente sintetico SEM) si installa in una cartella separata; tutti i test si collegano all’app locale.
- Per ripetere su un dispositivo fisico: [WebXR e prove manuali](WEBXR.md).

Riferimenti tecnici: [specifica WebXR](https://www.w3.org/TR/webxr/) · [IWER](https://meta-quest.github.io/immersive-web-emulation-runtime/) · [WebXR Anchors](https://immersive-web.github.io/anchors/).

Le immagini in `docs/schermate/` che contengono «emulata» mostrano il percorso
in emulazione; le altre mostrano schermate tradizionali. La stanza grigia
è una scena sintetica del simulatore, non l’immagine di una camera reale.

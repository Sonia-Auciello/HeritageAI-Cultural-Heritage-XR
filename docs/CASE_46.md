# §4.6 · Il museo che risponde
Adattamento del caso **Yuen et al. (2025)**: osservazione di un bene, domanda, risposta documentata, voce o interazione gestuale e apertura del contenuto in AR. Luoghi, foto e modelli sono quelli del prototipo locale, non il dataset né il sistema originale.

## Dal capitolo all’esperienza
1. Apri **Capitolo 4 → Domanda al museo**. Scegli una foto di esempio, un JPG/PNG/WebP di massimo 8 MB o attiva la fotocamera e usa **Scatta e identifica**.
2. **YOLOX-Tiny** rileva classi COCO generiche e ne disegna i riquadri. **SIFT e verifica geometrica** confrontano separatamente l’immagine con le foto dei beni del catalogo. YOLO non identifica persone, opere o monumenti.
3. Il bene riconosciuto può alimentare la domanda alla guida; puoi comunque sceglierlo dal catalogo. La domanda viene inviata solo su **Chiedi al museo**. Il recupero documentale produce fonti ed estratti, il modello locale genera la risposta se disponibile e se il risultato supera le verifiche di evidenza. Altrimenti la guida estrae brani o si astiene.
4. **Apri il bene in AR** trasferisce il bene selezionato al modulo spaziale WebXR. L’anteprima tradizionale resta disponibile senza hardware XR.

## Gesti, microfono e lettura
- **Gesti:** esegui `Attiva_Gesti_Museo_Windows.cmd` o `python scripts/attiva_gesti_museo.py`, ricarica, attiva la fotocamera e poi **Attiva gesti MediaPipe**. Il runtime MediaPipe Tasks Vision 0.10.21 e il modello ufficiale Gesture Recognizer sono scaricati con SHA-256 fissato, poi serviti localmente. Non fanno parte del pacchetto base. Non si carica uno script esterno a ogni visita.
- Il **palmo aperto** tenuto per circa mezzo secondo programma lo scatto dopo circa un secondo, così la mano può uscire dall’inquadratura. Il **pollice alzato** legge o ferma la risposta se c’è una voce disponibile. Soglia classificatore 0,70, mantenimento 480 ms e rilascio 330 ms prima del gesto successivo. Fotogrammi elaborati nel browser; non vengono inviati in continuo. In assenza del modello si usano i pulsanti.
- **Dettatura browser:** Premi prima **Verifica voce e dettatura locali**; disponibile solo quando il browser dichiara il pacchetto italiano on-device e permette `processLocally=true`. Nessun ripiego verso dettatura cloud. Il pacchetto, se offerto, si installa dal pulsante dedicato.
- **Vosk (opzionale):** con il motore installato e il consenso attivato nel modulo, si può registrare una clip (massimo 18 s dal pulsante) o caricare un WAV (massimo 25 s). L’app converte audio a WAV PCM s16 mono 16 kHz, lo invia al suo server locale e mostra il testo nel campo prima dell’invio. Il backend non archivia le registrazioni.
- **Lettura:** il browser usa solo una voce italiana marcata come locale; senza voce il testo e le fonti restano leggibili. La lettura non parte senza richiesta o senza aver selezionato la lettura automatica.

## Riferimenti e confini
- [Google MediaPipe Gesture Recognizer](https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer/web_js)
- [Web Speech API e riconoscimento locale](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API)
- [Vosk · modelli e lingue](https://alphacephei.com/vosk/models)
- Foto dimostrativa YOLO: [NASA, tramite scikit-image](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.astronaut), pubblico dominio.
- Questo modulo non prova hardware fisico, prestazioni ambientali da museo, riconoscimento biometrico o corrispondenza scientifica ai risultati dello studio.

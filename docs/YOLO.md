# HeritageAI 8.2 — rilevamento con YOLOX-Tiny

## Che cosa fa

Lo Studio IA usa l’export ONNX ufficiale **YOLOX-Tiny** di Megvii, eseguito su CPU con OpenCV DNN. Il modello preaddestrato restituisce categorie COCO generiche, come `person` o `bicycle`, con un riquadro e un punteggio. Il nome di un monumento, di un’opera o di un reperto continua a dipendere dal **confronto SIFT/RANSAC con le foto del catalogo**, non da YOLO. Non è previsto riconoscimento facciale e non vengono dedotte identità di persone.

L’immagine è orientata secondo EXIF e ridimensionata sulla griglia 416×416 del modello. Il modello restituisce predizioni sui livelli a passo 8, 16 e 32 pixel. Il punteggio combina probabilità di oggetto e della categoria. L’app usa una soglia di 0,35, rimuove riquadri sovrapposti della stessa categoria (NMS a 0,45) e restituisce fino a 25 rilevamenti. Il punteggio non è una stima dell’accuratezza né una probabilità calibrata. Fotografie nuove, angolazioni e illuminazione diversa richiedono verifica; nessuna valutazione quantitativa su un insieme di beni culturali è stata eseguita.

## Installazione opzionale e privacy

- Su Windows: avvia `Attiva_YOLO_Windows.cmd`. Su altri sistemi: `python scripts/installa_yolo.py` dalla cartella del progetto.
- Lo script scarica il file ONNX di 20.219.662 byte da [YOLOX, release ufficiale 0.1.1rc0](https://github.com/Megvii-BaseDetection/YOLOX/releases/tag/0.1.1rc0) e lo salva in `.heritageai/yolox_tiny.onnx` solo se lo SHA-256 corrisponde a `427cc366d34e27ff7a03e2899b5e3671425c262ea2291f88bb942bc1cc70b0f7`. Il programma verifica anche l’asset prima di caricarlo in OpenCV.
- Avvia l’app come di consueto. Lo scaricamento richiede Internet, l’inferenza no. Le foto di questo modulo vengono elaborate dal server locale e non sono salvate né inviate a un servizio esterno. Caricare una foto in una scheda del catalogo è invece una scelta esplicita che la salva localmente.
- Il modello non è incluso nel pacchetto. Senza di esso, lo Studio IA segnala YOLO non disponibile; l’analisi per confronto con il catalogo resta utilizzabile.

Fonti tecniche primarie: [documentazione ONNX di YOLOX](https://github.com/Megvii-BaseDetection/YOLOX/tree/main/demo/ONNXRuntime) e [licenza Apache 2.0 del progetto YOLOX](https://github.com/Megvii-BaseDetection/YOLOX/blob/main/LICENSE).

## API e prova riproducibile

| Endpoint | Funzione |
| --- | --- |
| `GET /api/vision/status` | Stato di disponibilità e nome del modello. |
| `POST /api/vision/detect` | Invia un corpo immagine JPEG/PNG/WebP di massimo 8 MiB e 18 megapixel. Risponde con `engine`, `note` e `detections`. Ogni rilevamento contiene `label`, `confidence` e `box`: `x,y` sono il vertice superiore sinistro, `width,height` le dimensioni, normalizzate in [0,1] sulla foto orientata. Un’immagine senza rilevamenti produce una lista vuota; l’assenza del modello produce HTTP 503. |

Nello **Studio IA**, apri l’esempio fotografico NASA. Sull’asset distribuito, l’inferenza effettiva ha restituito un riquadro `person` a circa 0,93, mentre un fotogramma uniforme di controllo non ha prodotto riquadri. Sono verificati anche la normalizzazione delle coordinate, il rifiuto di file corrotti o troppo grandi, la risposta con modello assente e il rifiuto di un modello non corrispondente all’hash.

**Credito dell’esempio:** ritratto di Eileen Collins, [NASA Great Images in NASA Commons](https://flic.kr/p/r9qvLn), pubblico dominio, ridistribuito come esempio `astronaut` nella [documentazione scikit-image](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.astronaut). Copia JPEG ricompressa a partire dall’asset scikit-image 0.25.2. Non implica affiliazione o approvazione NASA.

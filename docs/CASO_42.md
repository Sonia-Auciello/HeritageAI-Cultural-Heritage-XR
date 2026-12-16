# Caso 4.2 — Dallo scatto a una guida contestuale

Il caso di studio di Pisnyi et al. descritto nella tesi combina fotografia mobile, riconoscimento culturale e contenuti con chatbot. Questa è una **trasposizione funzionale**, non una replica: HeritageAI usa elaborazione locale con MobileNetV2 e una guida nel browser al posto di Google Cloud Vision/Inception e di Telegram. Nessun bot pubblicato, account richiesto o connessione a Telegram. Il repertorio è circoscritto alle schede dimostrative e alle foto di riferimento aggiunte dall’utente.

## Percorso operativo

1. Attiva il modello opzionale con `Attiva_Riconoscimento_Profondo_Windows.cmd`, oppure con `python scripts/installa_mobilenet.py`.
2. Avvia HeritageAI. Apri **Capitolo 4 → caso 4.2** e carica una foto dello smartphone oppure usa un esempio.
3. Il sistema confronta i riferimenti e indica se c’è una corrispondenza profonda, una conferma geometrica, solo un riscontro geometrico o nessun riscontro sufficiente.
4. Se la scheda è identificata, puoi approfondire con la guida contestuale basata sulla fonte del repertorio. Castel del Monte ha anche un modello 3D didattico e un’opzione WebXR su dispositivi compatibili. Il rilevamento profondo da solo non genera un marcatore geometrico o una posa in AR.

## Implementazione e limiti

- L’export **MobileNetV2 ImageNet** è quello di [ONNX Model Zoo, revisione fissata](https://huggingface.co/onnxmodelzoo/mobilenetv2-12/tree/23a2a25eaaa6fcd61865414c8a1acf13dda66b7a), non un modello addestrato sui monumenti. Riferimento architetturale: [Sandler et al., MobileNetV2](https://arxiv.org/abs/1801.04381).
- OpenCV DNN calcola 1.280 componenti dal livello di pooling prima del classificatore. Con normalizzazione L2, il prodotto scalare dà la similarità del coseno. Soglia pratica del prototipo: 0,88 minimo e 0,07 di margine sul secondo bene. Considera il miglior riferimento per ogni bene, non i singoli duplicati.
- SIFT/RANSAC è un confronto indipendente. I due metodi possono concordare; se danno due identificazioni distinte, il prototipo si astiene. Se il modello è assente o non trova un riscontro profondo sufficientemente distinto, può rimanere una corrispondenza solo geometrica.
- Il risultato non è una probabilità, una certificazione dell’identità o una misura quantitativa di accuratezza. Foto troppo diverse da quelle del repertorio possono non essere riconosciute o portare a una corrispondenza errata. Non sono stati verificati uso nella stessa zona dello studio, accuratezza su flussi reali o prestazioni su tutti gli smartphone.
- Il file ONNX di 13.964.571 byte non è nel pacchetto. Il download iniziale richiede Internet e viene verificato sia all’installazione sia prima di aprire il modello (SHA-256 `c0c3f76d93fa3fd6580652a45618618a220fced18babf65774ed169de0432ad5`). Dopo l’installazione le foto sono elaborate localmente senza servizi esterni.

| API | Utilizzo |
| --- | --- |
| `GET /api/percorso/status` | Disponibilità del modello. |
| `POST /api/percorso/recognize` | JPEG, PNG o WebP fino a 8 MiB / 18 megapixel. Risposta con `monument`, `engine`, `embeddingMatch`, `similarity`, `mode`, `note` e, se presente, `geometric` con l’evidenza geometrica. |
| `POST /api/rag/ask` | Guida dello schermo 4.2: documenti del bene appena riconosciuto e testo della domanda, con generazione locale se attiva o estratti verificabili. |
| `POST /api/visita/guide` | Guida documentale della modalità Visita, con lo stesso identificativo della scheda. |

## Riscontro di collaudo

- Foto di Castel del Monte ritagliata e ricompressa: riscontro ibrido, con accordo del confronto profondo e geometrico.
- `/media/caso42-william.jpg`: **vista di prova non indicizzata** dell’Ippopotamo «William». MobileNetV2 ha restituito la scheda corretta a similarità circa 0,94; SIFT/RANSAC non ha confermato quella vista. La guida ha risposto sulla provenienza (Meir) citando la scheda del museo. Il risultato è di un campione, non un tasso di successo.
- Big Ben e il ritratto NASA esterni alle schede, più un fotogramma uniforme, non hanno prodotto identità. Il test copre anche aggiunta e rimozione di riferimenti personali e fallback con modello profondo non installato.
- In Chromium è stato verificato anche il flusso di cattura: fotocamera **emulata** con fotogramma di Castel del Monte → scatto JPEG → corrispondenza ibrida → spegnimento della fotocamera. Non è stato un collaudo con uno smartphone fisico.

**Credito della vista di prova:** The Metropolitan Museum of Art, Ippopotamo «William», inventario 17.9.1, Dono di Edward S. Harkness, 1917. [Scheda Public Domain](https://www.metmuseum.org/it/art/collection/search/544227), [file originale Open Access](https://collectionapi.metmuseum.org/api/collection/v1/iiif/544227/1216903/main-image), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). JPEG ridimensionato e ricompresso; non è usato per costruire l’indice.

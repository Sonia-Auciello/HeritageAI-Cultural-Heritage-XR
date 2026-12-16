# Caso 4.4 · Atlante dei motivi

Adattamento didattico del flusso discusso da Ceng e Chen per la porcellana intarsiata di Chaoshan: acquisizione, rielaborazione visiva, nota interpretativa, raccolta ed esposizione AR. Rosetta, onde e ramo sono campioni originali didattici, non opere autentiche né esempi di significati tradizionali. Nessun modello di diffusione, né riconoscimento culturale automatico.

1. Carica un JPG, PNG o WebP fino a 8 MiB e 20 megapixel o scegli un campione.
2. Scegli il numero di colori (2–7) e la pulizia; osserva il risultato e mostra o nascondi i livelli. Le varianti applicano palette matematiche o un riflesso orizzontale: sono procedurali.
3. Scrivi un titolo, una nota e, se presente, una fonte HTTPS. La fonte è fornita dall'utente, non certificata dall'app.
4. Salva il vettore nella raccolta del browser (fino a 12) oppure esporta SVG vettoriale o PNG. La raccolta mantiene descrizione, livelli e variante; non salva la fotografia originale né ricalcola da essa dopo il ripristino.
5. Prepara la tavola AR. Su dispositivo compatibile, avvia la sessione, trova una superficie e seleziona per collocare. La tavola è un'immagine del vettore nella scena WebXR, non una scultura acquisita in 3D.

## Metodo

Il client riduce l'immagine a un massimo di 72 celle sul lato lungo. Raggruppa i colori in una palette con inizializzazione sulla frequenza e sulla distanza fra colori, poi aggiorna i centroidi. Rimuove le componenti isolate più piccole secondo la soglia selezionata e traccia gli spigoli al confine dei colori, accorpando i segmenti collineari. Il risultato è SVG con vera geometria di contorno e riempimento pari/dispari, non un'immagine raster inscatolata in un SVG. Tessiture fini, sfumature e simboli possono perdersi: è una semplificazione, non un restauro con validazione storica.

Elaborazione locale in Canvas. Il riferimento facoltativo viene visualizzato come link HTTPS, non richiesto automaticamente dal backend. La raccolta rimane nel localStorage dell'origine del browser. Un download resta fuori dalla raccolta se la scheda viene eliminata.

## Collaudo

Chromium: campioni, input PNG arbitrario, contorni e livelli, ricolorazione, riflesso, validazione fonte HTTPS, export SVG/PNG, salvataggio/ripristino/rimozione e viewport 390/320 px. WebXR IWER/SEM: hit-test, tavola ricavata dal motivo, collocazione da controller e uscita, senza ancore MR. Nessun dispositivo XR fisico verificato.

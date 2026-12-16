# Caso 4.3: riconoscere e riprodurre un intreccio

Nel capitolo 4.3 della tesi (pp. 95–98), il caso di Li e Wang unisce più segnali del processo di tessitura e una proposta immersiva. HeritageAI trasferisce l’idea in un esercizio riproducibile, non replica i modelli, il corpus o i risultati scientifici del paper.

1. Carica un campione Tela/Saia generato dall’app, oppure un tuo file JPG, PNG o WebP fino a 2 MB. Un file personalizzato deve essere quadrato (90–2400 px), centrato e orientato come gli esempi: griglia 6×6, ordito verticale verde e trama orizzontale ocra. Non è un riconoscitore universale di stoffe.
2. Inserisci almeno 6 incroci e al massimo 36, a partire dall’angolo in alto a sinistra. Leggi ogni riga da sinistra a destra: `1` trama sopra, `0` trama sotto. Lino o lana è un’informazione dichiarata, non dedotta.
3. **Confronta immagine e sequenza.** Il sistema mostra le evidenze separatamente e non conclude se sono insufficienti o discordanti. Lo stato concordante imposta il percorso del telaio.
4. Muovi la trama scegliendo Sopra o Sotto. Un errore non cambia il telaio, un passaggio valido lo aggiorna. Su visore supportato apri la sessione **Entra nel telaio in VR** e punta i pannelli con il controller; puoi uscire dal pannello Esci. La sessione WebXR usa gli stessi intreccio e progressione del telaio sullo schermo.

## Metodo e limiti

Il ramo immagine calcola i 36 descrittori cromatici degli incroci e li passa a una CNN NumPy, con un livello di convoluzione 3×3, ReLU e uscita softmax. Un secondo classificatore a centroidi verifica copertura cromatica, distanza e margine. Entrambi sono addestrati su 128 immagini sintetiche con semi riproducibili, variando trama, spessore dei filati, illuminazione, rumore, allineamento e lieve rotazione. La validazione automatizzata comprende 100 esempi sintetici con semi separati da quelli di addestramento, un esempio JPEG ricompresso, file non validi, immagine ignota e sequenze discordanti: non è una stima di accuratezza su fotografie del mondo reale. I quattro campioni demo sono anch’essi separati dall’addestramento.

Il ramo sequenza applica una RNN di Elman a 9 unità nascoste, addestrata per backpropagation nel tempo su 310 esempi sintetici di prefissi binari, anche perturbati. La distanza di Hamming dai prefissi di Tela e Saia è il controllo separato: sono ammessi al massimo `lunghezza // 9` errori e servono almeno due errori di scarto rispetto all’altro ritmo. L’esito combinato è positivo solo se i rami CNN/RNN e i due controlli concordano. Il modello non legge video, non riconosce le fibre e non identifica gesti umani reali. I pannelli VR sono comandi virtuali tracciati, non una raccolta di dati biometrici. Il quadro didattico mette in evidenza i segnali e le loro indipendenze; l’analogia con lo studio riguarda il metodo, non i modelli.

API locale: `GET /api/tessitura/esempi/tela?materiale=lino` (PNG); `POST /api/tessitura/analisi` con `image_b64`, `sequence` e `material`. Per ripetere i test: `python -m pytest -q tests/test_tessitura.py`.

## Collaudo browser e VR emulata

Il flusso integrato apre **Capitolo 4 → Leggi un intreccio**, classifica il campione Tela, rifiuta il gesto errato, completa 36 incroci e si astiene quando la sequenza Tela viene unita all’immagine Saia. Il layout è stato verificato a 390 px. In Chromium con IWER 2.9.2 (Meta Quest 3 emulato), il telaio ha avviato una sessione `immersive-vr`, rifiutato il primo gesto errato e applicato tre passaggi impartiti con il grilletto del controller virtuale. L’uscita ha conservato i 3/36 incroci nella pagina. Non è stato collaudato su un visore fisico.

Per ripetere la prova a programma avviato: `IWER_BUNDLE=/percorso/iwer.js node scripts/verifica_v6_tessitura.cjs`. Usa le stesse dipendenze esterne Playwright e IWER descritte per il collaudo VR in `docs/WEBXR.md`, con il runtime che espone `window.emulator`. Opzioni: `PLAYWRIGHT_MODULE`, `CHROMIUM_PATH`, `HERITAGE_URL` e `TESSITURA_SCREENSHOTS`.

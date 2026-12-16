# §4.5 / Disegno di zucchero: dalla sagoma al movimento

Questo modulo riprende la domanda progettuale discussa nel caso di Xiong et al. (2025): come mostrare in forma interattiva un artefatto alimentare effimero. È un adattamento didattico, non una replica di SugArt. Le tre sagome di esempio (pesce, fiore, drago) sono vettori originali creati per HeritageAI: non sono fotografie degli autori né un dataset culturale rappresentativo.

## Prova guidata

1. Apri **Capitolo 4 → Dai movimento a una forma**. Prova un campione oppure carica una foto JPEG, PNG o WebP fino a 8 MB.
2. Controlla la sagoma trasparente e la graduatoria. Se l'ipotesi manca o è sbagliata, scegli manualmente il motivo da animare. Se la sagoma non si isola, riprova con una foto contrastata, su sfondo uniforme e con margini liberi.
3. In **Anteprima 2D**, avvia e ferma il movimento: il pesce oscilla in orizzontale, il fiore cambia scala, il drago si sposta e ondeggia. L'anteprima non usa sensori o ancore.
4. Su un dispositivo compatibile, avvia **MR**, trova una superficie orizzontale e seleziona per collocare. Punta e seleziona **MOVIMENTO** tramite il controllo XR per avviare o fermare la sagoma. Se il dispositivo supporta l'overlay DOM, puoi usare anche il pulsante relativo. **Riposiziona** elimina l'ancora corrente; uscire chiude la sessione.

## Geometria e decisione

Il browser riduce l'immagine a un massimo di 216 px sul lato lungo. In presenza di trasparenza usa l'alfa; altrimenti stima lo sfondo con la mediana dei canali RGB al margine e applica una soglia adattiva sulla distanza cromatica. Mantiene la maggiore componente connessa a quattro vicini e scarta quelle isolate. Questa scelta può perdere componenti autentici separati o confondere ombre e sfondi complessi. Se la regione è troppo piccola o quasi completa, la procedura si ferma.

La maschera è normalizzata in 40 × 40 celle, mantenendo le proporzioni. Viene confrontata con tre maschere campione tramite intersezione su unione (IoU), con un insieme discreto di rotazioni e riflessione. La prima ipotesi è automatica solo con IoU ≥ 0,68 e margine ≥ 0,14 sulla seconda. Le soglie sono euristiche e non calibrate su un dataset. Il numero mostrato esprime somiglianza di contorno, non probabilità, accuratezza o certezza culturale. Non è una rete addestrata. Foto con più soggetti, angoli estremi o sagome sottili/occluse richiedono correzione oppure riacquisizione.

## Realtà mista e trattamento dei dati

Il runtime richiede la sessione WebXR `immersive-ar`, `hit-test` e `anchors`. Accetta solo una vista non opaca, cerca una superficie quasi orizzontale, crea una vera ancora WebXR e aggiorna la posa di base a ogni frame. L'immagine trasparente è resa come piano 2D nella scena tridimensionale, non come scansione o modello volumetrico. L'animazione modifica il nodo figlio e non ricrea l'ancora: posizione e scala del supporto spaziale non cambiano. Un controllo puntato è un input WebXR, non una dichiarazione di riconoscimento delle mani. La foto è elaborata in memoria nel browser e non è inviata, caricata al server o salvata nel catalogo.

## Collaudo riproducibile

- In Chromium: tre campioni, caricamento di un PNG alternativo del pesce con rumore disconnesso, correzione di un esito volutamente incerto, avvio/arresto delle tre animazioni in 2D e layout a 390 px.
- Nel build di produzione in Chromium con IWER/SEM: accesso da Capitolo 4, sessione MR, aggancio a un piano, un'ancora creata e comando spaziale con controller per avviare e fermare l'animazione. Il conteggio delle ancore rimane uno. Il collaudo di regressione AR/MR ha anche mantenuto i comandi preesistenti di livelli e rotazione. Non dimostra il funzionamento su hardware fisico.
- Con app avviata, ripeti la prova MR tramite `scripts/verifica_v6_zucchero_emulato.cjs`. Dipendenze e variabili di configurazione sono documentate in testa allo script.

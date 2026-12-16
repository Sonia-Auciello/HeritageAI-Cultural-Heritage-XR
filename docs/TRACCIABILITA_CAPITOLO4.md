# HeritageAI · Tracciabilità del capitolo 4

**Fonte di progetto:** Sonia Auciello, *L’Intelligenza Artificiale a supporto della Realtà Aumentata e della Realtà Virtuale nell’Ambito dei Beni Culturali*, Università degli Studi di Bari Aldo Moro, A.A. 2025/2026, cap. 4, pp. 90–108 della numerazione riportata nella tesi.

Il capitolo distingue l’accesso al patrimonio materiale dalla trasmissione di un processo immateriale. Il progetto traduce i meccanismi in esperienze software, non in cinque pagine descrittive. I cinque studi non sono un dataset: quelli di riconoscimento usano schede estendibili, quelli di laboratorio elaborano input dei visitatori entro i formati e i limiti del modulo, indicati al momento dell’uso.

| Rif. della tesi | Funzione del caso | Verificabile in HeritageAI | Cambiamento esplicito |
|---|---|---|---|
| 4.2 / [17], Pisnyi et al. | Identificazione da smartphone, descrizione conversazionale e AR; Google Cloud Vision / Inception e Telegram nel paper. | Foto o scatto, confronto visivo, guida documentale o generativa, AR sullo stesso bene. | MobileNetV2 locale per confronto tra descrittori e SIFT/RANSAC; guida web al posto di Telegram. Nessuna dichiarazione sulle metriche di Pisnyi. |
| 4.3 / [18], Li e Wang | Segnali multimodali del processo, CNN/RNN per immagine e sequenza, apprendimento immersivo. | Campione raster, sequenza di incroci, materiale scelto; analisi separata e fusione con astensione; telaio con sopra/sotto, desktop e VR. | Addestramento didattico riproducibile, due intrecci e materiali dichiarati. Non analizza sequenze di gesti umani reali né deduce fibre. |
| 4.4 / [19], Ceng e Chen | Libreria, significato narrativo, interazione AR; possibile uso di IA generativa visuale. | Vettorializzazione di input raster, livelli, palette, nota e fonte, raccolta, export SVG/PNG, tavola AR. | Varianti procedurali, non diffusione generativa. Nessuna interpretazione autentica è attribuita automaticamente ai motivi. |
| 4.5 / [20], Xiong et al. | Acquisizione, rimozione dello sfondo, riconoscimento semantico, animazione e realtà mista. | Immagine pulita, confronto della silhouette, conferma manuale, tre comportamenti, ancoraggio e pulsante 3D del movimento. | Tre motivi esemplari con confronto di contorni, non il riconoscimento semantico generale o il tracciamento delle mani di SugArt 2.0. |
| 4.6 / [21], Yuen et al. | Guida con occhiali AR, YOLO, gesto, trascrizione, LLM e RAG. | Foto o camera, YOLO COCO, bene identificato a parte, comandi gestuali facoltativi, domanda parlata o scritta, risposta documentata, lettura locale e pulsante AR. | Classi generiche YOLO, identità da catalogo, due gesti adattati e voce del dispositivo. Sessione immersiva separata; niente dichiarazioni su occhiali veri. |

**Edizione Tesi 8.0.** Nel percorso principale il confronto geometrico e una proposta neurale hanno esiti diversi: solo il primo apre direttamente la guida; la seconda richiede una conferma. Il percorso integra il RAG del §4.6 e mostra gli estratti, il modello effettivamente usato e le astensioni, non un generico risultato «IA». Il 3D didattico si apre nella stessa scheda.

**Capitoli 1–3:** danno contesto a IA, AR/VR/MR e alla revisione sistematica. In **La tesi** questi elementi restano distinti dai test software. Il progetto non tenta di ricalcolare PRISMA o trasformare i conteggi della revisione in metriche dell’app.

Riferimenti tecnici e dei media: [FONTI.md](FONTI.md), [CASO_42.md](CASO_42.md), [TESSITURA.md](TESSITURA.md), [CASE_44.md](CASE_44.md), [CASE_45.md](CASE_45.md), [CASE_46.md](CASE_46.md), [WEBXR.md](WEBXR.md).

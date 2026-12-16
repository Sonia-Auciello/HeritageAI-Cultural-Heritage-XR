# HeritageAI 8.2 · Manuale utente

[Guida illustrata](../Materiali/HeritageAI_Guida_8.2_IT.pdf) · [Profili e avvio](PILOTA.md) · [Verifiche 8.2](VERIFICA_8.2.md) · [Cinque percorsi della tesi](TRACCIABILITA_CAPITOLO4.md)

## Avvia su Windows, senza Docker

1. Installa Python 3.11 o 3.12. Estrai tutto lo ZIP e apri la cartella HeritageAI.
2. Per la visita in sola lettura apri `Avvia_Demo_Pilota_Windows.cmd`. Per lo studio locale scegli invece `Avvia_HeritageAI_Windows.cmd`. Avvia un solo profilo alla volta. Alla prima esecuzione serve Internet per le dipendenze; lascia aperta la finestra del server e apri [http://127.0.0.1:8000](http://127.0.0.1:8000). Il frontend è precompilato: per usare la demo non serve Node.js. Ctrl+C ferma il server.
3. Facoltativo: se vuoi provare il riconoscimento regionale oltre il catalogo, esegui `Attiva_Riconoscimento_Ampio_Windows.cmd` e riavvia l'app. Lo script scarica il modello ufficiale Google Landmarks Europa v1, circa 42 MB oltre alle dipendenze, e controlla il suo SHA-256. Non richiede chiavi, account o caricamento di fotografie.

## La prima visita

Premi **Avvia la demo** e poi **Come l’ha riconosciuto?**. L’app mostra un campione di punti verificati su Castel del Monte. Scegli **IA con fonti (RAG)**, chiedi “Chi lo fece costruire?” e apri il passaggio P2. In **Esplora il modello qui** confronta Insieme, Portale e Cortile. Nella mostra usa **Termina visita** per azzerare la pagina.

**Modelli opzionali**

- **MobileNetV2**. Avvia `Attiva_Riconoscimento_Profondo_Windows.cmd`, riavvia l’app e carica `frontend/public/media/caso42-william.jpg`. La proposta richiede conferma. Per ripetere i 27 confronti apri `Verifica_Foto_Windows.cmd` dopo il primo avvio.
- **YOLOX:** apri `Attiva_YOLO_Windows.cmd`, che scarica il file ONNX ufficiale (circa 20 MB) e ne controlla l'hash SHA-256. Avvia o riavvia HeritageAI.
- **LLM per RAG:** installa [Ollama per Windows](https://ollama.com/download/windows), poi apri `Attiva_Guida_IA_Windows.cmd` per scaricare `qwen2.5:1.5b` (circa 1 GB). Tieni Ollama in esecuzione su 127.0.0.1:11434 quando scegli la modalità generativa.

Per macOS/Linux o per ricompilare, vedi il README. Il modello Europa non è il rilevatore YOLOX e non è il modello linguistico. La porta 8000 è locale: localhost su un telefono indica il telefono, non un PC collegato alla stessa rete.

## 1. Visita: riconosci e approfondisci

- Apri **Visita**. Puoi attivare la fotocamera e usare **Scatta e riconosci**, caricare una foto o scegliere un campione. Con la fotocamera attiva puoi scegliere **Attiva analisi in diretta**: l'app confronta fotogrammi periodici con il solo catalogo. Dopo due risultati consecutivi per lo stesso bene può mostrare «Inquadrato» e il collegamento **Esplora in AR, VR o MR**. Per aprire la guida dalla visita usa **Scatta e riconosci**; per fermare l'analisi premi **Disattiva analisi in diretta**.
- Un abbinamento con la scheda attiva la guida contestuale. Scegli Breve, Approfondito o Ragazzi e apri la fonte, se presente. Per domande non documentate la guida si astiene. Il classificatore Europa può proporre un nome, non creare una scheda verificata o attivare la guida.
- L'allineamento sullo scatto è un riquadro **2D** ricavato da particolari visivi corrispondenti: non è la sagoma del bene, un oggetto agganciato al mondo né un tracciamento del bene nel mondo. In diretta l'eventuale contorno è riferito all'ultimo fotogramma valido, non a una posa spaziale.

## 2. Studio IA: rileva oggetti o interroga le fonti

1. Apri **Studio IA** e prova **YOLOX** sul campione NASA. Seleziona un'immagine e osserva le classi e i riquadri: «persona» descrive una classe, non identifica l'astronauta o un bene del catalogo.
2. Per la **Guida RAG**, scegli una scheda documentata e poni una domanda pertinente. Il programma cerca passaggi e fonti nel repertorio. Se compare un'etichetta di risposta estrattiva, stai leggendo passaggi selezionati senza generazione; se compare generazione locale, il modello ha composto una risposta a partire dai passaggi.
3. Per la generazione vera occorrono un modello locale e il suo servizio in ascolto. Su Windows usa Attiva_Guida_IA_Windows.cmd dopo aver installato Ollama. Per distinguere le modalità, prova «Perché ha una forma ottagonale?» su Castel del Monte, poi «Quanto costa il biglietto?»: la prima è coerente con i passaggi indicizzati, la seconda non lo è. Il primo scaricamento richiede Internet; la domanda e la foto non vengono inviate a un servizio AI esterno. I due modelli (YOLOX e LLM) sono distinti; controlla la disponibilità in Studio IA.
4. Apri i riferimenti. Una citazione non garantisce che una frase generata sia esatta: verifica il passaggio, soprattutto per date o affermazioni precise. Senza passaggi adatti, cambia domanda o scegli un'altra scheda.

## 3. Esperienze nello spazio

| Modalità | Come provarla | Cosa aspettarsi |
|---|---|---|
| AR | Apri **AR · VR · MR**, scegli un bene e «Guarda nello spazio», avvia la sessione AR, consenti l'accesso, orienta il dispositivo verso una superficie e seleziona quando compare il mirino. | WebXR sovrappone il reperto disponibile o un pannello con la sua foto. Usa il rilevamento di superfici compatibile con il dispositivo. |
| MR | In **AR · VR · MR** scegli «Interagisci con il bene», inquadra una superficie, colloca l'allestimento con tocco o selezione e usa i controlli contestuali, se disponibili. | Oltre al rilevamento della superficie servono le ancore WebXR. L'ancora è mantenuta durante la sessione attiva; non è promessa la conservazione per visite future. |
| VR | Se disponi di un visore e un browser WebXR compatibile, scegli «Entra in galleria» e poi «Entra in VR». Punta il controller verso Avanti o Indietro e premi il grilletto. | Sessione immersiva stereoscopica separata, non la visualizzazione 3D del monitor. |
| Galleria 3D | Apri la galleria anche da un normale browser desktop, senza visore. | Navigazione non immersiva nello stesso allestimento virtuale; non è una sessione VR. Include le schede del catalogo, anche personali. |

Ogni sessione WebXR è subordinata al browser, a un dispositivo compatibile, ai permessi e a un contesto sicuro (HTTPS o localhost sullo stesso dispositivo). Se manca una capacità richiesta, usa la galleria 3D o la scheda. Non esporre il server di prova su Internet per aggirare questi limiti.

## 4. Catalogo e Atelier

- **Catalogo dello studio:** otto schede incluse, tra cui La grande onda di Kanagawa e Ippopotamo «William»; puoi aggiungere un'opera, museo, monumento o reperto con una–tre foto dello stesso bene, descrizione ed eventuale fonte HTTPS. Le foto di riferimento sono ricodificate senza metadati e salvate in `.heritageai/catalogo.sqlite3`. Elimina le schede personali dall'app; fai eventuali copie del database a server spento.
- **Atelier tessile:** scegli tela o saia e accosta i fili con Sopra/Sotto. Nella tela l'alternanza è uno sopra/uno sotto; nella saia didattica è due sopra/uno sotto, con uno slittamento a ogni riga. I controlli a regole mostrano l'errore e il confronto tra campioni. Non è un'esperienza VR di tessitura né un riconoscitore di gesti.
- **Privacy:** le fotografie scattate per il riconoscimento sono elaborate localmente in memoria; il flusso video resta nel browser. In analisi dal vivo, l'app invia fotogrammi selezionati all'API locale, non un video registrato. Soltanto i riferimenti aggiunti intenzionalmente restano nel database. Non pubblicare la cartella privata `.heritageai/`.

## Prove immersive e compatibilità

Nelle edizioni precedenti, in Chromium con dispositivo emulato IWER, le sessioni AR e MR hanno aperto il percorso hit-test e collocato il contenuto. Solo la MR ha creato un'ancora XR; entrambe le sessioni si sono chiuse. Nel percorso VR il controller emulato ha cambiato stazione e, all'uscita, il programma è tornato alla galleria desktop. Queste prove verificano i percorsi software, non il tracciamento di superfici, il passthrough o i controller su hardware fisico.

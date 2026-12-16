# HeritageAI 8.2 · Specifica tecnica

[Guida illustrata](../Materiali/HeritageAI_Guida_8.2_IT.pdf) · [Profili e avvio](PILOTA.md) · [Verifiche 8.2](VERIFICA_8.2.md) · [Cinque percorsi della tesi](TRACCIABILITA_CAPITOLO4.md)

## Obiettivo

Prototipo portfolio ispirato alla tesi di Sonia Auciello su IA e tecnologie immersive per i beni culturali. La versione 8.2 include **Studio IA** con rilevazione YOLOX e una guida RAG con LLM locale opzionale. Conserva la visita, il telaio didattico e i percorsi AR, MR e VR distinti. Le idee della tesi sono un punto di partenza, non un limite al catalogo o all'architettura.

L'introduzione (pp. 5–6), la discussione (pp. 107–108) e le conclusioni (pp. 109–111) della tesi, secondo la numerazione stampata, sostengono l'IA come motore d'interazione. I casi materiali di Pisnyi (pp. 91–95) e Yuen (pp. 105–106) ispirano il passaggio dall'inquadratura alla conoscenza; Li e Wang (pp. 95–98) ispira l'apprendimento di una pratica nell'Atelier. I percorsi su intarsio di Chaoshan e pittura di zucchero sono adattamenti interattivi. I 417 report e le classificazioni sono dati della revisione, non test del programma.

## Requisiti verificabili

| ID | Requisito | Risultato osservabile |
|---|---|---|
| RF-01 | Visita assistita da visione artificiale | Acquisizione su comando, file, campione o fotogrammi selezionati in modalità dal vivo. Match, ipotesi e astensione restano distinti. |
| RF-02 | Guida con fonti | L'esito confermato apre la scheda. Guida Breve, Approfondito o Ragazzi; astensione oltre i contenuti disponibili. |
| RF-03 | Collocazione in AR | Sessione immersive-ar con hit-test; posizionamento in scena di un bene o pannello, non semplice overlay 2D sullo scatto. |
| RF-04 | Interazione in MR | Sessione immersive-ar con hit-test e anchors richiesti; collocazione ancorata durante la sessione e interazione con l'allestimento. |
| RF-05 | Galleria VR e 3D desktop | Sessione immersive-vr se supportata; modalità desktop non immersiva separata; contenuti dal catalogo, incluse le schede personali solo nello studio. |
| RF-06 | Patrimonio immateriale | L’Atelier offre esercizi a regole. Il caso 4.3 integra campioni didattici, reti CNN/RNN e telaio 3D con opzione VR. |
| RF-07 | Rilevazione di oggetti generici | Un modello YOLOX-Tiny preaddestrato su COCO restituisce classi generiche, riquadri e punteggi. Non assegna un nome a un'opera. |
| RF-08 | Guida RAG con generazione facoltativa | Recupera passaggi dalla scheda con fonte e li fornisce al modello locale; l'estrazione in assenza del modello è etichettata e non dichiarata come generazione. |
| RNF-01 | Esecuzione locale | Nessun account o servizio AI remoto necessario alla demo. Browser e frontend condividono l'API FastAPI. |
| RNF-02 | Minimizzazione dei media | Fotogrammi elaborati in memoria; rimangono nel database solo i riferimenti aggiunti per esplicita scelta. |

## Funzioni della versione 8.2

- Dopo una corrispondenza, `POST /api/recognize` restituisce `proof.pairs` e `proof.points`. Il browser mostra un campione di massimo 80 punti normalizzati. Il totale dei punti coerenti è `matches`.
- In modalità auto, in assenza di candidati geometrici validi, MobileNetV2 può restituire un’ipotesi da confermare. Il confronto autonomo in `scripts/valuta.py` esegue entrambi i metodi separatamente.
- Il profilo `pilot` esclude il catalogo SQLite personale e le modifiche. `GET /api/exhibition` descrive il profilo e `GET /api/ready` verifica i file necessari.
- `frontend/src/Castle.jsx` controlla tre inquadrature del modello generato da `scripts/genera_modello.py`.

## Architettura e dati

~~~mermaid
flowchart LR
  U["React • Visita, Galleria, Atelier"] -->|"Fotogrammi selezionati"| A["FastAPI"]
  A --> C["OpenCV • SIFT e RANSAC"]
  A --> M["MobileNetV2 • proposta da confermare"]
  A --> Y["OpenCV DNN • YOLOX-Tiny ONNX"]
  A --> L["LiteRT • Europa v1 opzionale"]
  A --> D["JSON + SQLite • schede e fonti"]
  D --> Q["Recupero RAG • passaggi e fonti"]
  Q --> P["Qwen locale opzionale • oppure estrazione"]
  U --> X["Three.js e WebXR • rendering locale"]
  X --> AR["immersive-ar • hit-test"]
  X --> MR["immersive-ar • hit-test + anchors"]
  X --> VR["immersive-vr • galleria"]
~~~

FastAPI serve l'interfaccia e le API sullo stesso indirizzo locale. La fotocamera richiede `getUserMedia`; la visita elabora solo foto o fotogrammi selezionati. SIFT confronta i dettagli, RANSAC verifica l'allineamento geometrico e può delimitare un riquadro di corrispondenza 2D sullo scatto. Questo riquadro non è la sagoma del bene e non appartiene alla scena XR. La diretta effettua confronti periodici solo sul catalogo, mostra un risultato dopo due corrispondenze consecutive del medesimo bene e sospende l'analisi a scheda del browser nascosta. Offre un collegamento alle esperienze senza aprire automaticamente la guida contestuale. Il classificatore opzionale Google Landmarks Europa v1 viene eseguito in locale tramite LiteRT; le sue 99.125 classi di output non sono altrettanti beni distinti o verificati. In Visita si può scegliere la guida documentale o la guida RAG. La seconda recupera passaggi e, se disponibile, usa un modello linguistico locale. Una proposta del classificatore regionale non è usata come fonte.

Il catalogo iniziale è un JSON versionato, con monumenti, un'opera e un reperto; SQLite aggiunge le schede dell'utente. `items` conserva identificativo, data e metadati; `images` associa una–tre immagini JPEG senza metadati originali. Rimuovere una scheda elimina i suoi riferimenti. Una scansione non viene salvata; il server non invia fotogrammi a servizi di visione esterni.

### Studio IA: tre compiti diversi

- **YOLOX-Tiny:** rete preaddestrata su COCO, pesi ONNX ufficiali e inferenza locale via OpenCV DNN. Restituisce classe generica, riquadro e punteggio. Il campione NASA mostra una persona: il rilevatore non dice chi sia né decide l'identità di un bene culturale. Non è stato addestrato sui beni di HeritageAI e non identifica opere arbitrarie.
- **SIFT/RANSAC:** il riconoscimento culturale rimane un confronto geometrico con foto di riferimento. Se trova una corrispondenza affidabile, apre una scheda e offre una base documentale; può astenersi. Il classificatore Europa propone invece solo ipotesi distinte.
- **RAG:** recupera passaggi pertinenti della scheda e le loro attribuzioni, poi li passa al modello locale configurato. La generazione è facoltativa. Quando il modello non è disponibile o non restituisce una risposta utilizzabile, il percorso alternativo cita estratti pertinenti e si identifica come **estrattivo**, senza fingere un LLM. Quando manca una base documentale l'app si astiene.

Il recupero lessicale BM25 usa un repertorio controllato di passaggi del bene selezionato con fonte HTTPS, non l'intero web. La risposta di un LLM passa controlli strutturali e usa solo citazioni accettate dal server. Il modello predefinito è Qwen2.5 1.5B su 127.0.0.1:11434; il runner non viene contattato via servizio remoto. Una citazione collega la risposta al passaggio recuperato e alla sua fonte; non verifica automaticamente ogni parola generata. Controlla il testo della fonte; i punteggi del modello non sono percentuali di accuratezza. Vedi YOLO.md e RAG.md per contratto e configurazione.

### AR, MR e VR non sono sinonimi

- **AR:** WebXR apre una sessione `immersive-ar`. Il modulo hit-test produce candidati di posa rispetto a superfici rilevate. Un modello GLB viene mostrato solo ove disponibile; altrimenti si usa una foto o un pannello, non si inventa una scansione 3D.
- **MR:** percorso separato che richiede anche il modulo anchors. Se l'API non è disponibile, l'app non deve presentare come MR una sovrapposizione libera. L'ancora è tracciata durante la sessione; non significa persistenza su disco, condivisione fra utenti, occlusione avanzata o mappa completa dell'ambiente.
- **VR:** sessione `immersive-vr` per entrare nella galleria digitale con un visore compatibile. La stessa galleria può essere esplorata anche con il monitor, ma quella è la modalità 3D non immersiva.
- **Atelier:** simulazione vettoriale 6 × 6, autonoma dalle sessioni XR. Una scelta errata non aggiunge fili; per la saia didattica la regola due sopra/uno sotto slitta a ogni riga.

## API

| Metodo e percorso | Scopo |
|---|---|
| GET /api/health | Disponibilità del processo. |
| GET /api/monuments | Catalogo iniziale e aggiunte personali; le scene leggono questi dati. |
| GET /api/landmarks | Stato e classi del classificatore regionale opzionale. |
| GET /api/vision/status | Stato del modello YOLOX locale. |
| POST /api/vision/detect | Foto binaria; riquadri, classi generiche e punteggi. |
| GET /api/rag/status | Disponibilità del modello linguistico configurato. |
| POST /api/rag/ask | JSON monument, question, level; stato generated, extractive o abstain e relative citazioni. |
| POST /api/recognize | Foto binaria in modalità auto/catalogo/ampio; scheda, ipotesi oppure astensione. |
| POST /api/visita/guide | JSON monument, level e question opzionale. Restituisce found, answer, source, monument e level. |
| POST /api/guide | Guida documentale consultata dal catalogo. |
| POST /api/catalog | Crea una scheda e salva uno–tre riferimenti personali. |
| GET /api/catalog/photos/{id}/{numero} | Restituisce il riferimento JPEG. |
| DELETE /api/catalog/{id} | Elimina la scheda personale e i suoi riferimenti. |
| POST /api/itinerary | Genera tappe secondo zona, interesse e minuti di visita. |

Per i contratti aggiornati apri [OpenAPI](http://127.0.0.1:8000/docs) mentre l'app è avviata. Gli oggetti in scena e le sessioni XR sono governati dal browser; la presenza del codice delle sessioni non dimostra l'esecuzione su hardware reale. Vedi COLLAUDO.md per il perimetro delle verifiche.

### Riferimento dalla versione 4.0: integrazione WebXR in emulazione

Con IWER in Chromium il codice dell'app ha aperto due sessioni `immersive-ar` distinte, eseguito hit-test e collocazione, poi chiuso le sessioni. In AR non è stata creata alcuna ancora; in MR è stata creata esattamente un'ancora XR. La prova `immersive-vr` ha verificato il cambio di stazione da controller emulato e il ripristino della modalità desktop all'uscita. Questi esiti non costituiscono un collaudo su dispositivo fisico.

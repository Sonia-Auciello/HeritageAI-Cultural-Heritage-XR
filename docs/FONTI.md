# Fonti, dati e crediti

## Materiale di partenza

- Sonia Auciello, *L’Intelligenza Artificiale a supporto della Realtà Aumentata e della Realtà Virtuale nell’Ambito dei Beni Culturali*, Università degli Studi di Bari Aldo Moro, A.A. 2025/2026.
- Slide di discussione della tesi, in particolare la revisione e i cinque casi studio. La presentazione riporta 417 report in ciascuna classificazione.

Nel repository non sono incluse copie della tesi o delle slide private. Il catalogo è una selezione dimostrativa di monumenti, opere e reperti e non ripubblica il corpus degli studi.

| Classificazione | Valori riportati nella slide 5 |
|---|---|
| Tecnologie immersive | Realtà aumentata 316; realtà virtuale 57; mixed reality/extended reality 44 |
| Tecnologie IA | IA generativa 211; machine learning/computer vision 133; deep learning/object detection 64; chatbot/NLP/LLM/RAG 9 |

Le percentuali sono ricalcolate arrotondando a una cifra decimale a partire dai conteggi, con denominatore 417. Non sono misure di prestazione della demo.

## Cinque casi studio ripresi dalla tesi

1. **Pisnyi et al. (2023)**, *AR Intelligent Real-time Method for Cultural Heritage Object Recognition*, AICT. Concetto trasferito: una foto porta a una spiegazione del bene.
2. **Li e Wang (2025)**, *Research on Multi-modal Identification of Weaving Process Genes and VR Immersive Innovation Inheritance Path Driven by Artificial Intelligence*, AIVRID. HeritageAI propone un telaio in VR con dati didattici; non replica il riconoscimento dei gesti di tessitura dello studio.
3. **Ceng e Chen (2025)**, *Research on the “living” inheritance and application of intangible cultural heritage in AR: Taking the inlaid porcelain patterns of Chaoshan as an example*, AIVRID. Riferimento per l’uso di contenuti visivi e interpretativi, non dataset di HeritageAI.
4. **Xiong et al. (2025)**, *Animating the Ephemeral: Transforming Edible Cultural Heritage into Dynamic Digital Heritage through AI and Mixed Reality*, ACM Multimedia Asia. Ispira un laboratorio didattico di segmentazione, animazione e realtà mista; non riproduce SugArt 2.0.
5. **Yuen et al. (2025)**, *Development of an Augmented Reality Smart Guide System Integrating YOLO Object Detection and LLM-Based Voice Interaction: A Museum Application*, AIxMHC. Concetto trasferito: dalla visione a una guida interattiva e vocale; tecnologie distinte da quelle del paper.

I riferimenti seguono la bibliografia della presentazione di tesi. Parte dei nomi e delle funzioni del prototipo sono diversi proprio per distinguere il nuovo lavoro sperimentale dagli studi originali.

## Fonti istituzionali delle schede

- [Basilica di San Nicola, sito ufficiale](https://www.basilicasannicola.it/sez/2/la-basilica).
- [Castello Svevo di Bari, Direzione regionale Musei Puglia](https://museipuglia.cultura.gov.it/musei/castello-svevo-di-bari/).
- [Castel del Monte, UNESCO World Heritage Centre](https://whc.unesco.org/en/list/398/).

I testi sono sintesi originali, non riproduzioni della fonte. Le durate sono stime della demo. Lo schema di mappa è originale e non è in scala; i link aprono le coordinate indicative su OpenStreetMap.

## Foto e asset

| File | Opera e autore | Licenza |
|---|---|---|
| `basilica.jpg` | [Basilica di San Nicola – Facciata](https://commons.wikimedia.org/wiki/File:Basilica_di_San_Nicola_-_Facciata.jpg), Sciking | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| `svevo.jpg` | [Veduta Esterna Castello Svevo](https://commons.wikimedia.org/wiki/File:Veduta_Esterna_Castello_Svevo.jpg), Ga0708 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `monte.jpg` | [Castel del Monte – Exterior](https://commons.wikimedia.org/wiki/File:Castel_del_Monte_-_Exterior.jpg), Lohen11 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

Foto scaricate da Wikimedia Commons, ridimensionate e ricodificate in JPEG; per l’interfaccia alcune sono visualizzate ritagliate. Le foto adattate mantengono le rispettive licenze. Le attribuzioni restano accanto alle schede e alle copertine. Il modello `castel-del-monte.glb` è procedurale e originale, generato da `scripts/genera_modello.py`, non è un rilievo né una scansione.

## Estensione di HeritageAI 2.0

- Testi di riferimento aggiunti: [Parco archeologico del Colosseo](https://colosseo.it/area/colosseo/), [Ministero della Cultura – Pantheon](https://cultura.gov.it/luogo/pantheon), [Opera della Primaziale Pisana – Campanile](https://www.opapisa.it/wp-content/uploads/2024/07/Scheda_informativa_Campanile_V01.pdf).
- Riconoscimento ampio: modello [Google Landmarks, classificatore Europa TFLite](https://www.kaggle.com/models/google/landmarks/tfLite/classifier-europe-v1/1), scaricato dallo script dalla fonte Kaggle; i pesi e il dataset di addestramento non sono inclusi nello ZIP. Il numero di classi corrisponde alla dimensione dell’output e al file delle etichette del modello. Non è una misura dei beni riconosciuti dalla nostra demo.
- La foto di Big Ben è un esempio di prova della modalità ampia, non una scheda preinstallata.

| File | Opera e autore | Licenza |
|---|---|---|
| `colosseo.jpg` | [Colosseum in Rome, Italy - April 2007](https://commons.wikimedia.org/wiki/File:Colosseum_in_Rome,_Italy_-_April_2007.jpg), DAVID ILIFF | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) |
| `pantheon.jpg` | [Façade of the Pantheon, Rome, Italy](https://commons.wikimedia.org/wiki/File:Fa%C3%A7ade_of_the_Pantheon,_Rome,_Italy.jpg), Julian Lupyan | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `pisa.jpg` | [Italy - Pisa - Leaning Tower](https://commons.wikimedia.org/wiki/File:Italy_-_Pisa_-_Leaning_Tower.jpg), Arne Müseler / [arne-mueseler.com](https://www.arne-mueseler.com/) | [CC BY-SA 3.0 DE](https://creativecommons.org/licenses/by-sa/3.0/de/) |
| `bigben.jpg` | [Big Ben Elizabeth Tower Full View](https://commons.wikimedia.org/wiki/File:Big_Ben_Elizabeth_Tower_Full_View.JPG), Chitetskoy | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

Le foto sono ridimensionate e ricodificate in JPEG. Le rispettive licenze restano applicabili alle foto adattate.

## HeritageAI 4.0 · Standard WebXR

- [WebXR Device API, W3C Immersive Web](https://immersive-web.github.io/webxr/): sessioni immersive, reference space e input.
- [WebXR Hit Test Module, W3C Immersive Web](https://immersive-web.github.io/hit-test/): stima di una posa rispetto alla geometria reale rilevata dal dispositivo.
- [WebXR Anchors Module, W3C Immersive Web](https://immersive-web.github.io/anchors/): ancore tracciate dal sistema sottostante. Lo standard non implica disponibilità su tutti i browser o persistenza dell'ancora fra riavvii.

I moduli hit-test e anchors sono bozze tecniche del gruppo Immersive Web; la compatibilità effettiva dipende da browser, dispositivo, capacità abilitate e permessi.

### Opere e reperti del Metropolitan Museum of Art

| Bene | Scheda istituzionale | Foto incluse |
|---|---|---|
| La grande onda di Kanagawa | [Met JP1847, Katsushika Hokusai](https://www.metmuseum.org/art/collection/search/45434) | `onda.jpg`, [immagine Open Access](https://collectionapi.metmuseum.org/api/collection/v1/iiif/45434/134438/main-image), The Metropolitan Museum of Art, CC0 1.0. |
| Ippopotamo «William» | [Met 17.9.1](https://www.metmuseum.org/it/art/collection/search/544227) | `william.jpg` e `william-alt.jpg`, [vista principale](https://collectionapi.metmuseum.org/api/collection/v1/iiif/544227/1216904/main-image) e [vista alternativa](https://collectionapi.metmuseum.org/api/collection/v1/iiif/544227/1216901/main-image), The Metropolitan Museum of Art, CC0 1.0. |

Immagini distribuite secondo la [politica Open Access del Met](https://www.metmuseum.org/it/hubs/open-access) e [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/); il programma usa riproduzioni fotografiche, non scansioni 3D di questi beni. Per crediti inventariali completi vedi [Nuovi beni](NUOVI_BENI.md).


## HeritageAI 5.0 · Studio IA

- [YOLOX, repository ufficiale Megvii](https://github.com/Megvii-BaseDetection/YOLOX) e [demo ONNX ufficiale](https://github.com/Megvii-BaseDetection/YOLOX/blob/main/demo/ONNXRuntime/README.md): pesi YOLOX-Tiny preaddestrati su COCO; nessun riaddestramento nel progetto.
- [OpenCV DNN](https://docs.opencv.org/4.x/d6/d0f/group__dnn.html): inferenza ONNX sul computer locale.
- [Qwen2.5 su Ollama](https://ollama.com/library/qwen2.5), [Qwen2.5 1.5B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF), [llama.cpp](https://github.com/ggml-org/llama.cpp) e [documentazione ufficiale Windows](https://docs.ollama.com/windows): modello linguistico locale opzionale. Vedi RAG.md per modello, configurazione, API e limiti del recupero.
- Campione `frontend/public/media/yolo-astronauta.jpg`: ritratto di Eileen Collins, [NASA Great Images in NASA Commons](https://flic.kr/p/r9qvLn), pubblico dominio, ricompresso in JPEG dall’asset di esempio [scikit-image astronaut](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.astronaut). La classe «persona» del rilevatore non è prova dell’identità ritratta; non implica approvazione NASA.

## HeritageAI 6.0 · Traduzione del capitolo in esperienze

Vedi la [mappa dei cinque casi e i limiti](TRACCIABILITA_CAPITOLO4.md). I singoli
file di caso contengono crediti, varianti locali, dettagli tecnici e condizioni
di collaudo: [riconoscimento profondo](CASO_42.md),
[tessitura](TESSITURA.md), [atelier vettoriale](CASE_44.md),
[pittura di zucchero](CASE_45.md), [guida museale](CASE_46.md).
Il modello italiano della voce proviene dal [catalogo originale Vosk](https://alphacephei.com/vosk/models).
La domanda vocale usata in prova è stata sintetizzata con Piper; non rappresenta
la voce dell’autrice né una misurazione su visitatori reali.

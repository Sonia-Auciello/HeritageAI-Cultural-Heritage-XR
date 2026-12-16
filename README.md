# HeritageAI · Edizione Pilota 8.2

![Schermata della mostra pilota](docs/schermate/pilota-01-home.jpg)

**Progetto portfolio basato sulla tesi di Sonia Auciello**, laurea in Informatica e Tecnologie per la Produzione del Software, Università degli Studi di Bari Aldo Moro, A.A. 2025/2026.

Come può l’IA accompagnare una visita ai beni culturali? HeritageAI parte da una foto: ricerca corrispondenze, apre la guida del bene con le fonti e, quando disponibile, mostra il modello 3D senza lasciare la visita. I cinque studi della tesi sono approfondimenti interattivi, non cinque contenuti fissi né repliche sperimentali.

## Documenti e demo 8.2

[Guida illustrata in PDF](Materiali/HeritageAI_Guida_8.2_IT.pdf) · [PowerPoint con note per l’esposizione](Materiali/HeritageAI_Presentazione_8.2_IT.pptx) · [Manuale utente](docs/MANUALE.md) · [Specifica tecnica](docs/PROGETTO.md)

[Video della visita](Materiali/HeritageAI_Demo_8.2.mp4) · [Confronto visivo da aprire localmente](Materiali/HeritageAI_Confronto_8.2.html) · [Metodo e risultati](docs/VERIFICA_8.2.md)

In **Come l’ha riconosciuto?** puoi osservare i punti verificati sulla foto. In **Esplora il modello qui** scegli tra Insieme, Portale e Cortile. Il confronto tra SIFT e MobileNetV2 include 24 varianti, una vista esclusa e due immagini fuori catalogo. Il video mostra la modalità Studio con la rete visiva attiva e la guida estrattiva. 

## Mostra pilota, senza pubblicare lo studio

- **Avvia_Demo_Pilota_Windows.cmd** apre il percorso visitatori: otto schede a sola lettura, nessun accesso al catalogo personale e un comando per azzerare la visita.
- **Avvia_HeritageAI_Windows.cmd** conserva lo studio locale: modifica del catalogo, aggiunta di fotografie di riferimento e strumenti di approfondimento.
- [Scheda operativa, collaudo e criteri per l’uso in sede](docs/PILOTA.md). Il pacchetto è per una prova assistita, non un servizio pubblico già in esercizio.

## Una prova in tre mosse

1. **Avvia la demo.** È già inclusa una foto di Castel del Monte. SIFT confronta i dettagli dell’immagine con il repertorio e RANSAC verifica che i punti siano coerenti. Apri **Come l’ha riconosciuto?** per vedere la prova, non una percentuale di accuratezza. È una foto di riferimento, quindi è una prova di funzionamento, non una valutazione su dati nuovi.
2. **Chiedi “Chi fece costruire Castel del Monte?”** La modalità *Documentale* usa schede curate. In *IA con fonti (RAG)* vedi i passaggi recuperati e i link; se Qwen locale è attivo compare la risposta generata, altrimenti un estratto dichiarato. Il catalogo non è il Web: per orari e prezzi senza dati aggiornati il sistema si astiene.
3. **Esplora il modello qui.** Osserva il castello in 3D e ruotalo. Il modello è didattico, non un rilievo. **Prova una foto fuori catalogo** per verificare che un risultato incerto non apra una guida.

Il video mostra l’applicazione in esecuzione. Per replicare anche il caso di William attiva MobileNetV2 e carica `frontend/public/media/caso42-william.jpg`.

## Avvia su Windows (senza Docker)

1. Estrai **tutto** lo ZIP. Installa Python 3.11 o 3.12 da [python.org](https://www.python.org/downloads/), se manca.
2. Apri `Avvia_Demo_Pilota_Windows.cmd` per la visita o `Avvia_HeritageAI_Windows.cmd` per lo studio locale. La prima volta servono Internet per le librerie e qualche minuto; in seguito l’app di base gira in locale. Non servono Node.js, chiavi API o visore.
3. Apri <http://127.0.0.1:8000>. Lascia aperto il terminale. Per chiudere premi Ctrl+C.

Su Linux/macOS, dalla cartella del progetto:

```sh
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
```

Per ricostruire il frontend: `npm --prefix frontend ci && npm --prefix frontend run build`. Node serve solo allo sviluppo. Non esporre questa installazione locale su Internet: il catalogo personale è monoutente e non ha autenticazione.

## Tecnologie e scelte

| Modulo | Cosa fa realmente |
|---|---|
| Visione locale | OpenCV SIFT/RANSAC. Catalogo iniziale di 8 beni, estendibile con 1–3 foto autorizzate per scheda. L’eventuale contorno è un allineamento 2D sulla foto. |
| MobileNetV2 (facoltativo) | Quando manca la conferma geometrica, può proporre una scheda da confermare a mano, senza aprirne automaticamente la guida. Attiva il modello con `Attiva_Riconoscimento_Profondo_Windows.cmd`. |
| Qwen2.5 1.5B + RAG (facoltativo) | Recupera passaggi del bene, aggiunge il contesto alla domanda e verifica struttura, ID delle fonti e alcuni segnali dell’output prima di mostrarlo. Non è una garanzia di verità. Su Windows: `Attiva_Guida_IA_Windows.cmd` e Ollama locale. |
| YOLOX-Tiny (facoltativo) | In **Studio IA** rileva categorie COCO nella foto, come “persona”; non identifica le opere. Attivalo con `Attiva_YOLO_Windows.cmd`. |
| 3D e WebXR | React, Three.js e model-viewer. Modello 3D tradizionale senza visore; modalità AR/VR/MR richiedono browser e dispositivo compatibili. Il 3D su schermo non è una sessione XR. |
| Backend | FastAPI, SQLite per il catalogo personale; foto di scansione elaborate in memoria. I campioni salvati dall’utente nel proprio catalogo restano nel database locale. |

## Dalla tesi al prototipo

| Sezione | Passaggio ripreso | Implementazione HeritageAI |
|---|---|---|
| §4.2 Pisnyi et al. | Foto → identificazione → guida / AR | Geometria e, se installato, MobileNetV2; guida web al posto di Google Cloud Vision/Inception/Telegram. |
| §4.3 Li e Wang | Comprendere una tecnica con IA e VR | CNN/RNN su campioni e sequenze didattici; telaio 3D/VR. Non valuta gesti artigianali reali. |
| §4.4 Ceng e Chen | Esplorare l’intarsio con AR | Livelli vettoriali, motivi e varianti procedurali; l’interpretazione della tradizione non è automatica. |
| §4.5 Xiong et al. | Acquisire una pittura di zucchero e animarla in MR | Silhouette, tre forme didattiche, conferma manuale e animazione. Non replica SugArt 2.0. |
| §4.6 Yuen et al. | Guida museale con visione, interazione e fonti | YOLOX, riconoscimento culturale distinto, voce e gesti opzionali, guida documentale o Qwen+RAG. |

Altre informazioni: [tracciabilità della tesi](docs/TRACCIABILITA_CAPITOLO4.md), [fonti e attribuzioni](docs/FONTI.md), [collaudo](docs/PILOTA.md#collaudo-osservato), [materiali per CV, LinkedIn e GitHub](docs/PORTFOLIO.md).

Collaudo della release: separazione degli accessi studio/pilota, ritorno a una visita vuota, browser desktop e mobile, verifica del percorso IA e casi negativi. I test WebXR emulati sono documentati nell’Edizione Tesi. Non sono prove su hardware fisico.

Il progetto è stato sviluppato con assistenza IA. Le classificazioni PRISMA della tesi non misurano il software. Non sono incluse copie della tesi o delle slide accademiche né pesi dei modelli. Prima di pubblicare, conserva attribuzioni, versioni e limiti di verifica.

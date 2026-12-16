# HeritageAI · Edizione Pilota (8.2)

**Scenario:** una presentazione aziendale o una prova assistita in uno spazio culturale. Chi arriva può sfogliare i beni, simulare una visita a Castel del Monte e consultare una fonte istituzionale. Chi allestisce conserva uno studio locale distinto.

## Due avvii, due ruoli

| | Mostra pilota | Studio locale |
|---|---|---|
| Avvio Windows | `Avvia_Demo_Pilota_Windows.cmd` | `Avvia_HeritageAI_Windows.cmd` |
| Contenuti | Le otto schede pubbliche incluse, senza accesso al database personale | Catalogo incluso e schede personali modificabili |
| Foto | Scatto o file per l’analisi; nessun inserimento nel catalogo | Analisi, più inserimento esplicito di riferimenti con il modulo |
| Fine visita | **Termina visita** svuota foto, domanda, risposta, audio e stato della visita nel browser | Navigazione libera tra le funzioni del progetto |
| Limiti | Nessun account visitatore e nessuna gestione in rete dello studio | Ambiente monoutente da tenere locale |

Il profilo lo sceglie chi avvia il server. Il visitatore non lo può cambiare dal browser. La mostra blocca le richieste al catalogo personale anche sul server e non legge quel database. Per tornare allo studio, chiudi il terminale della mostra e usa il secondo avvio. Entrambi usano la porta 8000, quindi non lanciare i due script contemporaneamente.

## Prima della prova

1. Estrai lo ZIP intero. Installa Python 3.11 o 3.12. La configurazione iniziale richiede Internet per le librerie, poi la demo di base gira in locale. Non servono Docker, account o visore.
2. Avvia la mostra e apri <http://127.0.0.1:8000>. Se l’operatore vuole verificare che immagini, modello e frontend siano disponibili, controlla <http://127.0.0.1:8000/api/ready>.
3. Apri **Avvia la demo**, chiedi **Chi lo fece costruire?** e apri la fonte UNESCO. Premi **Esplora il modello qui** per il GLB. Verifica anche **Prova una foto fuori catalogo** e poi **Termina visita**: al visitatore successivo non resta la domanda precedente.
4. I modelli opzionali si attivano come nell’Edizione Tesi. La guida senza Qwen non si blocca: restituisce un estratto dichiarato. I test su visori fisici e l’uso in sede non fanno parte di questa consegna.

Su Linux/macOS, con l’ambiente Python già configurato dalla cartella HeritageAI:

```sh
HERITAGEAI_PROFILE=pilot python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000 --no-access-log
```

Per lo studio, usa `HERITAGEAI_PROFILE=studio` e mantieni l’ascolto su `127.0.0.1`.

## Manutenzione e confini

- `/api/health` indica che il processo risponde; `/api/ready` verifica i file necessari al percorso di base. La disponibilità dei modelli opzionali è indicata separatamente.
- In mostra, le richieste testuali supportate hanno un limite di 16 KiB, le elaborazioni di foto/audio sono limitate a due per processo e il RAG a una. Se occupata, l’app invita a riprovare. Sono protezioni del dimostratore, **non** una garanzia di capacità sotto carico pubblico.
- La configurazione pilota non raccoglie analitiche e non include un archivio degli scatti. L’avvio consigliato disattiva il log di accesso Uvicorn. Un’eventuale infrastruttura o servizio esterno potrebbe avere log propri, che andrebbero valutati.
- Questa consegna non espone l’app su Internet e non include un sistema di autenticazione amministrativa, un servizio assistenza o un accordo di disponibilità.

## Collaudo osservato

Su Linux con Python 3.12 sono passati 77 test e 58 sottotest senza modelli opzionali (7 test saltati). Con MobileNetV2 e YOLOX sono passati 82 test e 60 sottotest (2 saltati). Le due configurazioni condividono molti test.

In Chromium sono stati verificati isolamento dei profili, azzeramento visita e larghezza di 390 px. Nel percorso Studio sono stati verificati la guida estrattiva, il riconoscimento di Castel del Monte, la conferma di William e il modello 3D. Qwen generativo, Windows e XR restano da riprovare per la versione 8.2.

Con le dipendenze di test e Playwright disponibili, usa `python -m pytest -q` e `sh scripts/prova_profili.sh`. Vedi [verifiche](VERIFICA_8.2.md), [browser](browser-8.2.json) e [profili](profili-8.2.json).

## Criteri prima di un’installazione reale

Da verificare con un referente della struttura:

1. **Contenuti:** approvare diritti d’uso e attribuzioni delle schede, testi e immagini; scegliere chi aggiorna fonti e contenuti.
2. **Test in sede:** usare foto indipendenti in condizioni reali (luce, angoli, rete), misurare errori e astensioni, far completare il percorso a visitatori che non conoscono il progetto.
3. **Supporto dispositivi:** provare la fotocamera e, se si propone XR, almeno i dispositivi fisici che la struttura intende usare. Verificare anche la visita senza fotocamera/visore, con tastiera, schermi piccoli e tecnologie assistive.
4. **Gestione tecnica:** isolare rete e studio, configurare HTTPS per l’uso da altri dispositivi, decidere limiti, monitoraggio, aggiornamenti, ripristino e responsabilità. Prima di aprire un servizio pubblico servono verifica di sicurezza e prova di carico nel contesto scelto.

I cinque casi del capitolo 4 restano interattivi. La nuova modalità riguarda il percorso e la gestione delle schede, non cambia i risultati accademici o trasforma gli adattamenti in repliche.

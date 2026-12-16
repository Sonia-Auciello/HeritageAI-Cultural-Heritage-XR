# Sessioni WebXR su un dispositivo compatibile

Per provare subito il programma su Windows usa lo script locale; fotocamera,
guida, catalogo, anteprime e galleria 3D nel browser non richiedono un visore.
Per AR, VR o MR **nativi** il dispositivo deve segnalare la funzionalità
WebXR richiesta. Non improvvisare una sessione se la pagina segnala
incompatibilità. Il browser del dispositivo deve raggiungere l'app in un
contesto sicuro: HTTPS con certificato attendibile. Il localhost del PC non
è il localhost di un altro telefono o visore.

## Collaudo su rete privata (configurazione facoltativa)
Avvia prima l'app come da guida per creare l'ambiente Python. Un operatore
con accesso alla rete prepara il nome host, l'indirizzo LAN del PC e un
certificato TLS per quel nome, attendibile dal telefono/visore. Configura il
firewall in modo che la porta sia accessibile **solo** al dispositivo di prova
sulla rete privata, non su Internet. Apri PowerShell nella cartella del
programma:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app:app --host <IP-LAN-del-PC> --port 8443 --ssl-keyfile "<chiave>" --ssl-certfile "<certificato>"
```

Sostituisci i segnaposto non inclusi e apri sul dispositivo
`https://<nome-nel-certificato>:8443`. Non bypassare avvisi TLS.
Questo dimostratore **non ha autenticazione**: esegui il test su una rete
isolata, con un catalogo privo di materiali riservati, e chiudi il server
quando hai finito. Non esporre l'app su una rete pubblica. Il comando
standard rimane legato a 127.0.0.1.

## Prove manuali su dispositivo
- **AR:** scegli un bene e avvia la modalità. Punta su un piano, attendi il
  mirino e posiziona il contenuto. Verifica camminando con prudenza di un passo
  che il contenuto resti nel punto scelto; esci dalla sessione.
- **VR:** indossa il visore e avvia la sessione dalla Galleria. Usa i comandi
  virtuali con il controller; verifica che la pagina permetta ancora una
  visita 3D dopo l'uscita.
- **MR:** avvia la modalità mista con supporto effettivo agli ancoraggi. Dopo
  il posizionamento prova i comandi della teca; interrompi se l'ancoraggio non
  è disponibile. Gli ancoraggi sono di sessione, non salvati tra visite.
  Non è implementata una ricostruzione metrica della stanza.
- **IA → XR:** acquisisci una foto autorizzata, verifica la corrispondenza e
  apri le modalità immersive dal risultato. La scelta del bene è conservata.

Fonti tecniche primarie: [WebXR Device API](https://www.w3.org/TR/webxr/),
[Hit Test](https://www.w3.org/TR/webxr-hit-test-1/),
[Anchors, bozza Immersive Web WG](https://immersive-web.github.io/anchors/).

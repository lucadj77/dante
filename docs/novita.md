# Novità di Dante

Cosa cambia in ogni versione di Dante, dalla più recente. Le stesse note compaiono nella pagina della versione su GitHub e nell'avviso di aggiornamento dentro Dante. In inglese: [What's new](whats-new.md).

## Prossima versione

### Nuovo

### Cambiato

### Corretto

## 1.4.0 · 2 gennaio 2027

### Nuovo

- **OpenDyslexic**: è tra i font dell'editor, già dentro Dante (Impostazioni > Il testo nell'editor).
- **Calendari inventati**: un romanzo può avere un calendario suo, con mesi, giorni della settimana, ere, ore e minuti. I mesi possono durare di più o di meno ogni tanti anni o in anni precisi. Le date delle note, la linea del tempo e gli ordinamenti lo seguono (Impostazioni > Calendario).
- **Date che non tornano**: i controlli prima di consegnare segnalano le date che non esistono, ciò che finisce prima di cominciare e le scene ambientate prima di quella che le precede.
- **Presenze**: una nuova vista mostra in quali scene, capitoli o parti compaiono personaggi, luoghi e oggetti, e quante volte.
- **Grafo delle relazioni**: le schede della Bibbia unite dai loro collegamenti, con il nome della relazione sulla linea. Le relazioni si aggiungono anche dal grafo, in una direzione o in tutte e due, e un colore circonda i gruppi, come le famiglie.
- **Età dei personaggi**: una vista dice quanti anni ha ogni personaggio in ogni scena, dalle date di nascita e di morte: in anni, mesi o giorni, per i personaggi che scegli.
- **Ora nelle date**: a una data si può aggiungere l'orario, e le scene dello stesso giorno si ordinano anche per ora.
- **Ordine delle proprietà**: **Ordina**, nel pannello Proprietà, decide in che ordine mostrarle in tutto il romanzo; quando sono molte c'è anche un campo per cercarle.
- **La scena aperta nell'albero**: un pulsante in cima all'albero mostra dove si trova la scena che stai leggendo.
- **Modelli di struttura**: tre atti, viaggio dell'eroe, sette punti o Save the Cat. Una vista mostra quali momenti hanno una scena, quali mancano e a che punto del romanzo cadono.
- **Nomi senza scheda**: dalla Bibbia, Dante elenca i nomi che tornano nel manoscritto e non hanno ancora una scheda; scegli tu se creare la scheda, aggiungerli come altri nomi di una che c'è, cercandola mentre scrivi, o metterli da parte. Si apre anche dopo un'importazione.
- **Pagine a fronte per la stampa.** Nell'esportazione in Word e PDF i margini si specchiano fra pagina sinistra e destra, le intestazioni si alternano e i capitoli possono aprirsi sempre a destra.
- **Importare un ebook.** **Importa da altro formato…** e **Importa** nel manoscritto leggono anche i file EPUB: capitoli dall'indice del libro, corsivi, note ed elenchi, con la stessa anteprima dei documenti Word.
- **Vista essenziale.** In **Impostazioni > Aspetto**, o da **Altro**, Dante mostra solo quello che serve per scrivere. Il resto si raggiunge dai comandi della ricerca (`>`) e torna con un clic.
- **Serie di romanzi**: più libri in un solo progetto, con la stessa Bibbia. In **Impostazioni** > **Serie** trasformi il romanzo nel primo libro, ne aggiungi di nuovi o porti dentro un romanzo da un altro progetto, unendo le schede che hanno in comune. Ogni libro ha capitoli numerati da capo, obiettivi, copertina ed esportazione propri; viste e statistiche si guardano per libro o per tutta la serie.
- **Riprendi da dove eri**: riaprendo un romanzo, Dante torna alla scena e alla vista (scena, capitolo o romanzo) in cui l'avevi lasciato su quel computer, invece di ripartire dalla prima scena.
- **Copie di sicurezza mentre scrivi**: sul computer, oltre che alla chiusura, Dante può fare una copia ogni tot minuti mentre il progetto è aperto, solo se qualcosa è cambiato. Si accende in Impostazioni › Copie di sicurezza scegliendo l'intervallo; all'inizio è spento.
- **Appunto veloce**: un comando crea al volo una nota con data e ora nella cartella «Appunti veloci» del Laboratorio e la apre. Sul telefono è nel menu Altro; sul computer scrivi `> appunto` nella ricerca.
- **Word con revisioni e commenti veri**: nell'esportazione in Word puoi tenere le revisioni in sospeso e i commenti. Chi apre il file in Word li trova come revisioni da accettare o rifiutare e come commenti a margine, con il nome di chi li ha scritti.
- **Riportare un file corretto in Word**: quando il file esportato torna corretto, **Esportazione** > **Riporta un file corretto in Word…** scrive le differenze nelle scene come revisioni da accettare o rifiutare, con i commenti di chi ha corretto. Funziona anche se chi corregge non ha usato le revisioni di Word.
- **Lenti per rileggere**: dal menu **Altro** del manoscritto, **Rileggi evidenziando** colora nel testo i dialoghi, le ripetizioni ravvicinate oppure le frasi lunghe, una cosa alla volta.
- **Controlli prima di consegnare**: nelle Statistiche, un elenco di cose da guardare prima di mandare il romanzo: scene vuote o senza sinossi, commenti e revisioni aperti, capitoli fuori misura, nomi scritti in due modi, personaggi che spariscono a lungo, schede mai usate. Ogni voce apre il punto giusto.
- **Scaletta e Bibbia esportabili**: in **Esportazione**, **Cosa esportare** crea anche la scaletta (capitoli e scene con sinossi, stato e lunghezza) e la Bibbia (le schede per tipo, con proprietà e testo), in Word, PDF, EPUB o Markdown.
- **Lettura ad alta voce**: dal menu **Altro** del manoscritto, **Leggi ad alta voce da qui** fa leggere la scena alla voce del sistema, con la frase letta evidenziata, pausa e velocità.

### Cambiato

- **Sincronizzazione più leggera**: sul computer Dante rilegge solo i file cambiati dall'ultima sincronizzazione con Google Drive, non più tutto il romanzo ogni volta.
- **Viste che seguono i nomi**: rinominando o spostando una scheda o una cartella, le viste che la citano si aggiornano.
- **Guida**: tolto il capitolo sull'apertura del progetto con un altro programma. Il romanzo resta una cartella di file Markdown, che si aprono con qualsiasi editor di testo.
- **Salvataggio più sicuro**: sul computer ogni file viene scritto fino in fondo sul disco prima di prendere il posto del precedente, così uno spegnimento improvviso non può lasciare una scena vuota.
- **Licenza**: da questa versione Dante è distribuito con licenza GNU AGPL 3.0 o successiva, al posto della MIT. Per chi scrive non cambia nulla: Dante resta gratuito e il codice resta pubblico. Chi distribuisce una versione modificata, o la offre in rete, deve pubblicarne il codice con la stessa licenza.

### Corretto

- La ricerca riaperta dopo un comando (`>`) mostrava ancora il comando precedente, e il nuovo testo finiva in coda.
- Le finestre si chiudono con Esc anche dopo aver premuto un pulsante che poi scompare, come **Collega Google Drive**.
- Sul telefono gli avvisi, per esempio quello sugli aggiornamenti, non coprono più la barra delle sezioni in basso.
- A schermo intero le barre e i pannelli non si nascondono più da soli se il mouse si ferma mentre stanno ancora entrando.
- **Menu delle schede**: nella Bibbia, Apri, Apri a fianco ed Elimina dal clic destro su una scheda ora funzionano.
- **Mac, niente più password del Portachiavi a ogni aggiornamento**: l'accesso a Google Drive ora sta in un file nella cartella dei dati di Dante, leggibile solo dal tuo utente. Al primo avvio di questa versione macOS chiede la password un'ultima volta, per spostare l'accesso; se la rifiuti, basta ricollegare Google Drive.
- **Sincronizzazione con Google Drive**: se scrivevi in una scena proprio mentre Dante la stava sincronizzando, e quella scena era cambiata anche su un altro dispositivo, il testo appena scritto poteva essere sostituito dalla versione di Drive. Ora Dante controlla di nuovo il file prima di toccarlo: se è cambiato lo lascia com'è e lo confronta alla sincronizzazione successiva.
- **Nomi sottolineati**: in una scena con un commento o una revisione a metà riga, la sottolineatura dei nomi della Bibbia e la loro esclusione dal controllo ortografico potevano smettere di funzionare. Ora restano attive.
- **Frasi spezzate alle abbreviazioni**: la lettura ad alta voce si fermava dopo «sig.», «dott.» o «Mr.», come se la frase fosse finita. Ora la legge intera, e anche le statistiche e l'evidenziazione delle frasi lunghe contano le frasi nel modo giusto.
- **Correzioni da Word, un clic solo**: in **Riporta un file corretto in Word…**, **Scrivi le revisioni nelle scene** funziona al primo clic anche subito dopo aver scritto la firma.

## 1.4.0-beta.3 · 1 gennaio 2027

### Nuovo

- **OpenDyslexic**: è tra i font dell'editor, già dentro Dante (Impostazioni > Il testo nell'editor).
- **Calendari inventati**: un romanzo può avere un calendario suo, con mesi, giorni della settimana, ere, ore e minuti. I mesi possono durare di più o di meno ogni tanti anni o in anni precisi. Le date delle note, la linea del tempo e gli ordinamenti lo seguono (Impostazioni > Calendario).
- **Date che non tornano**: i controlli prima di consegnare segnalano le date che non esistono, ciò che finisce prima di cominciare e le scene ambientate prima di quella che le precede.
- **Presenze**: una nuova vista mostra in quali scene, capitoli o parti compaiono personaggi, luoghi e oggetti, e quante volte.
- **Grafo delle relazioni**: le schede della Bibbia unite dai loro collegamenti, con il nome della relazione sulla linea. Le relazioni si aggiungono anche dal grafo, in una direzione o in tutte e due, e un colore circonda i gruppi, come le famiglie.
- **Età dei personaggi**: una vista dice quanti anni ha ogni personaggio in ogni scena, dalle date di nascita e di morte: in anni, mesi o giorni, per i personaggi che scegli.
- **Ora nelle date**: a una data si può aggiungere l'orario, e le scene dello stesso giorno si ordinano anche per ora.
- **Ordine delle proprietà**: **Ordina**, nel pannello Proprietà, decide in che ordine mostrarle in tutto il romanzo; quando sono molte c'è anche un campo per cercarle.
- **La scena aperta nell'albero**: un pulsante in cima all'albero mostra dove si trova la scena che stai leggendo.
- **Modelli di struttura**: tre atti, viaggio dell'eroe, sette punti o Save the Cat. Una vista mostra quali momenti hanno una scena, quali mancano e a che punto del romanzo cadono.
- **Nomi senza scheda**: dalla Bibbia, Dante elenca i nomi che tornano nel manoscritto e non hanno ancora una scheda; scegli tu se creare la scheda, aggiungerli come altri nomi di una che c'è, cercandola mentre scrivi, o metterli da parte. Si apre anche dopo un'importazione.
- **Pagine a fronte per la stampa.** Nell'esportazione in Word e PDF i margini si specchiano fra pagina sinistra e destra, le intestazioni si alternano e i capitoli possono aprirsi sempre a destra.
- **Importare un ebook.** **Importa da altro formato…** e **Importa** nel manoscritto leggono anche i file EPUB: capitoli dall'indice del libro, corsivi, note ed elenchi, con la stessa anteprima dei documenti Word.
- **Vista essenziale.** In **Impostazioni > Aspetto**, o da **Altro**, Dante mostra solo quello che serve per scrivere. Il resto si raggiunge dai comandi della ricerca (`>`) e torna con un clic.
- **Serie di romanzi**: più libri in un solo progetto, con la stessa Bibbia. In **Impostazioni** > **Serie** trasformi il romanzo nel primo libro, ne aggiungi di nuovi o porti dentro un romanzo da un altro progetto, unendo le schede che hanno in comune. Ogni libro ha capitoli numerati da capo, obiettivi, copertina ed esportazione propri; viste e statistiche si guardano per libro o per tutta la serie.

### Cambiato

- **Sincronizzazione più leggera**: sul computer Dante rilegge solo i file cambiati dall'ultima sincronizzazione con Google Drive, non più tutto il romanzo ogni volta.
- **Viste che seguono i nomi**: rinominando o spostando una scheda o una cartella, le viste che la citano si aggiornano.

### Corretto

- La ricerca riaperta dopo un comando (`>`) mostrava ancora il comando precedente, e il nuovo testo finiva in coda.
- Le finestre si chiudono con Esc anche dopo aver premuto un pulsante che poi scompare, come **Collega Google Drive**.
- Sul telefono gli avvisi, per esempio quello sugli aggiornamenti, non coprono più la barra delle sezioni in basso.
- A schermo intero le barre e i pannelli non si nascondono più da soli se il mouse si ferma mentre stanno ancora entrando.
- **Menu delle schede**: nella Bibbia, Apri, Apri a fianco ed Elimina dal clic destro su una scheda ora funzionano.

## 1.4.0-beta.2 · 31 dicembre 2026

### Corretto

- **Mac, niente più password del Portachiavi a ogni aggiornamento**: l'accesso a Google Drive ora sta in un file nella cartella dei dati di Dante, leggibile solo dal tuo utente. Al primo avvio di questa versione macOS chiede la password un'ultima volta, per spostare l'accesso; se la rifiuti, basta ricollegare Google Drive.

## 1.4.0-beta.1 · 31 dicembre 2026

### Nuovo

- **Riprendi da dove eri**: riaprendo un romanzo, Dante torna alla scena e alla vista (scena, capitolo o romanzo) in cui l'avevi lasciato su quel computer, invece di ripartire dalla prima scena.
- **Copie di sicurezza mentre scrivi**: sul computer, oltre che alla chiusura, Dante può fare una copia ogni tot minuti mentre il progetto è aperto, solo se qualcosa è cambiato. Si accende in Impostazioni › Copie di sicurezza scegliendo l'intervallo; all'inizio è spento.
- **Appunto veloce**: un comando crea al volo una nota con data e ora nella cartella «Appunti veloci» del Laboratorio e la apre. Sul telefono è nel menu Altro; sul computer scrivi `> appunto` nella ricerca.
- **Word con revisioni e commenti veri**: nell'esportazione in Word puoi tenere le revisioni in sospeso e i commenti. Chi apre il file in Word li trova come revisioni da accettare o rifiutare e come commenti a margine, con il nome di chi li ha scritti.
- **Riportare un file corretto in Word**: quando il file esportato torna corretto, **Esportazione** > **Riporta un file corretto in Word…** scrive le differenze nelle scene come revisioni da accettare o rifiutare, con i commenti di chi ha corretto. Funziona anche se chi corregge non ha usato le revisioni di Word.
- **Lenti per rileggere**: dal menu **Altro** del manoscritto, **Rileggi evidenziando** colora nel testo i dialoghi, le ripetizioni ravvicinate oppure le frasi lunghe, una cosa alla volta.
- **Controlli prima di consegnare**: nelle Statistiche, un elenco di cose da guardare prima di mandare il romanzo: scene vuote o senza sinossi, commenti e revisioni aperti, capitoli fuori misura, nomi scritti in due modi, personaggi che spariscono a lungo, schede mai usate. Ogni voce apre il punto giusto.
- **Scaletta e Bibbia esportabili**: in **Esportazione**, **Cosa esportare** crea anche la scaletta (capitoli e scene con sinossi, stato e lunghezza) e la Bibbia (le schede per tipo, con proprietà e testo), in Word, PDF, EPUB o Markdown.
- **Lettura ad alta voce**: dal menu **Altro** del manoscritto, **Leggi ad alta voce da qui** fa leggere la scena alla voce del sistema, con la frase letta evidenziata, pausa e velocità.

### Cambiato

- **Guida**: tolto il capitolo sull'apertura del progetto con un altro programma. Il romanzo resta una cartella di file Markdown, che si aprono con qualsiasi editor di testo.
- **Salvataggio più sicuro**: sul computer ogni file viene scritto fino in fondo sul disco prima di prendere il posto del precedente, così uno spegnimento improvviso non può lasciare una scena vuota.
- **Licenza**: da questa versione Dante è distribuito con licenza GNU AGPL 3.0 o successiva, al posto della MIT. Per chi scrive non cambia nulla: Dante resta gratuito e il codice resta pubblico. Chi distribuisce una versione modificata, o la offre in rete, deve pubblicarne il codice con la stessa licenza.

### Corretto

- **Sincronizzazione con Google Drive**: se scrivevi in una scena proprio mentre Dante la stava sincronizzando, e quella scena era cambiata anche su un altro dispositivo, il testo appena scritto poteva essere sostituito dalla versione di Drive. Ora Dante controlla di nuovo il file prima di toccarlo: se è cambiato lo lascia com'è e lo confronta alla sincronizzazione successiva.
- **Nomi sottolineati**: in una scena con un commento o una revisione a metà riga, la sottolineatura dei nomi della Bibbia e la loro esclusione dal controllo ortografico potevano smettere di funzionare. Ora restano attive.

## 1.3.0 · 28 dicembre 2026

### Nuovo

- **Cartella DanteSync protetta**: sul computer Dante non apre più un romanzo dalla cartella DanteSync di Google Drive per desktop, che usa lui per la sincronizzazione, e spiega cosa aprire al suo posto. Nel browser non può accorgersene, perché non vede il percorso della cartella.
- **Menu con la pressione lunga**: sul telefono e sul tablet, tenendo il dito fermo su una scena, un capitolo, un file o una scheda della Bibbia si apre il menu che sul computer si apre con il clic destro. Da lì Sposta su e Sposta giù riordinano le scene senza trascinare.
- **Sincronizzazione su iPhone e iPad**: «Sincronizza ora» dava «popup_failed_to_open» quando Google doveva chiedere di nuovo l'accesso, perché Safari blocca la finestra di Google se non si apre subito dopo il tocco. Ora si apre subito.
- **Sincronizzazione automatica e copie su Drive**: Dante sincronizza da solo i progetti collegati a Google Drive quando li apri, dopo le modifiche e quando li chiudi o passi a un'altra app, come scegli in Impostazioni › Google Drive. Ogni giorno Drive fa una copia di sicurezza del progetto in DanteSync › Backups (si tengono le ultime 5), che dalla nuvola puoi riprendere come progetto a sé. Nel browser c'è anche **Esci e cancella tutto**, per i dispositivi che non sono tuoi.
- **Pannelli con il dito**: sul telefono e sul tablet in verticale i pannelli laterali si aprono passando il dito dal bordo sinistro o destro verso l'interno, e si chiudono passandolo indietro.
- **Guida, telefono e tablet**: il capitolo «Dante nel browser» spiega passo per passo come usare Dante su iPhone, iPad e Android: aggiungerlo alla schermata Home, aprire un romanzo da Google Drive, crearne uno nuovo e aggiornare.
- **Icone della Bibbia**: i tipi di base (personaggio, luogo, oggetto, evento, gruppo, trama) hanno icone al tratto al posto delle emoji, nella Bibbia, nei file e nelle schede accanto al testo. Un'icona che hai scelto tu resta com'è.
- **Lunghezze nell'albero**: accanto a ogni scena, capitolo e parte del Manoscritto c'è la sua lunghezza. Si spengono da Altro › Lunghezze nell'albero.
- **Barra sopra il testo più leggera**: restano Scena, Capitolo e Romanzo, Focus, Schermo intero, la grandezza del testo e Altro, con i nomi accanto alle icone. Macchina da scrivere, la riga evidenziata e la sottolineatura dei nomi della Bibbia sono passate nel menu Altro.
- **Apertura del capitolo come in un libro**: nel Manoscritto, sopra il primo paragrafo di un capitolo o di una parte, il numero sta piccolo e spaziato (CAPITOLO 1) e il titolo sotto, più grande. Un clic sul titolo lo rinomina come prima.
- **Stile a riquadri**: in Impostazioni › Aspetto scegli tra lo stile sobrio, a pannelli piatti come finora, e quello a riquadri, dove la pagina, la barra degli strumenti e le sezioni del pannello delle proprietà stanno su fogli staccati con gli angoli arrotondati.
- **Impostazioni dalla schermata iniziale**: il pulsante Impostazioni, accanto all'esempio e all'aiuto, apre le impostazioni di Dante (aspetto, testo, scrittura, scorciatoie, aggiornamenti) anche senza un romanzo aperto.
- **Telefono, impostazioni a elenco**: come nelle impostazioni del telefono, prima compare l'elenco delle sezioni; toccandone una si apre a tutto schermo, con ‹ Impostazioni per tornare all'elenco.
- **Nuovo progetto sul telefono e nel browser**: in Safari, Firefox, sul telefono e sul tablet la schermata iniziale offre Nuovo progetto; il romanzo resta nel browser e puoi sincronizzarlo con Google Drive. Anche un libro importato ora resta, invece di sparire alla chiusura della pagina.
- **Telefono, campi dentro lo schermo**: gli elenchi a scelta, le scorciatoie e le altre righe lunghe delle impostazioni non escono più dallo schermo.
- **Telefono, barra in basso**: restano Cerca, Manoscritto, Bibbia, Note e Tabelle; Statistiche, Esportazione, Aiuto, Google Drive, Cestino, Impostazioni e Chiudi progetto sono dietro ⋯. I conteggi in basso stanno su una riga e la bacheca mostra una colonna alla volta, con un tocco di lato per la successiva.
- **Versione web, aggiornamenti dal telefono**: quando torni a Dante dopo qualche minuto, controlla se c'è una versione nuova e mostra l'avviso con Aggiorna, che salva e ricarica una volta sola. Non serve più chiudere e riaprire l'app.
- **Telefono, schede e note**: la barra di formattazione compare solo con la tastiera aperta, il titolo sta su una riga e i pulsanti Sposta, Copia ed Elimina sono dietro ⋯.
- **Telefono, più spazio per leggere**: in lettura la barra in alto e i conteggi in basso spariscono mentre scorri il testo verso il basso e tornano appena scorri verso l'alto. L'avviso delle copie in conflitto diventa un'icona con il numero.
- **Telefono, sezioni dentro lo schermo**: la Bibbia, le Statistiche, le Tabelle e bacheche e l'Esportazione si adattano alla larghezza del telefono. L'elenco delle viste diventa una striscia da scorrere sopra la vista e le tabelle larghe scorrono di lato da sole.
- **Google Drive più veloce**: Dante invia e scarica più file insieme e mostra a che punto è («120 di 340 file»).
- **Progetti su Drive**: nella schermata iniziale, sul telefono, sul tablet e in Safari o Firefox, apri un romanzo sincronizzato su Google Drive da un altro dispositivo. Dante lo tiene nel browser e lo sincronizza con la nuvola.
- **Google Drive (in prova)**: il pulsante con la nuvola sincronizza il progetto con la cartella DanteSync del tuo Google Drive. Le modifiche fatte su due dispositivi si fondono; se toccano lo stesso punto, quella di Drive resta in una copia accanto. Dante vede solo i file che crea lui.
- **Telefono, lettura e scrittura**: con la tastiera chiusa il Manoscritto mostra solo il testo; le barre degli strumenti escono dal pulsante ⋯ in alto. I pulsanti dei pannelli sono più grandi e colorati.
- **Tablet e finestre strette**: sotto i 1080 punti di larghezza il testo prende tutta la finestra e i pannelli laterali si aprono sopra il testo, uno alla volta. Con il tocco pulsanti e righe dell'albero sono alti almeno 44 punti. Sul computer non cambia niente.
- **Telefono**: sotto i 700 punti le sezioni passano in una barra in basso. Con la tastiera aperta il testo resta sopra la tastiera con il cursore in vista, e la barra di formattazione si appoggia sulla tastiera con un pulsante per chiuderla. Il pannello delle proprietà sale dal basso. Niente resta sotto la tacca o la Dynamic Island, e al tocco i pulsanti sono di almeno 44 × 44 punti.

### Cambiato

- **Virgolette dalla tastiera del telefono**: le virgolette e gli apostrofi curvi che iPhone e iPad mettono da soli seguono le regole di dialogo e tipografia del romanzo, come quelli dritti.
- **Pagine nel repository**: la guida non rimanda più alla pagina per i tester, alla procedura di rilascio e alla skill per agenti IA, che non sono più pubblicate. Sul sito, «Come si installa» porta al capitolo sull'installazione della guida.
- **Sito**: la sezione «Nel browser, su tablet e telefono» di dante.lucadj.eu spiega come aggiungere Dante alla schermata Home e collegare Google Drive, con le schermate di iPad e iPhone. Il sito ora si fa trovare meglio dai motori di ricerca.

### Corretto

- **Icona sull'iPhone**: aggiunto alla schermata Home, Dante mostrava una «D» al posto della sua icona. Per vedere quella giusta togli l'icona dalla schermata Home e aggiungila di nuovo.
- **Schermo intero sull'iPad e sul telefono**: senza mouse e senza Esc non si poteva più uscire. Ora in schermo intero c'è un piccolo cerchio con la **×** in alto a destra, su ogni dispositivo.
- **Versione web, avvio dopo un aggiornamento**: se il sito cambiava mentre il browser scaricava la versione nuova, Dante poteva non avviarsi più («Importing a module script failed»). Ora scarica sempre la pagina dal sito e, se un file manca all'avvio, butta via la copia tenuta dal browser e riparte da sola; la schermata di errore ha anche il pulsante «Scarica di nuovo Dante e riavvia». I romanzi non vengono toccati.
- **iPad e finestre strette**: nelle impostazioni e nell'esportazione la Tipografia non esce più dallo schermo; l'anteprima va sotto le scelte quando accanto non c'è posto, e gli elenchi a scelta non si allargano oltre la pagina.
- **Telefono, barra in alto**: i pulsanti ⋯ e del pannello di destra stanno sul bordo destro, non più accanto al nome della sezione.

## 1.3.0-beta.2 · 26 dicembre 2026

### Corretto

- **Icona sull'iPhone**: aggiunto alla schermata Home, Dante mostrava una «D» al posto della sua icona. Per vedere quella giusta togli l'icona dalla schermata Home e aggiungila di nuovo.

## 1.3.0-beta.1 · 25 dicembre 2026

### Nuovo

- **Cartella DanteSync protetta**: sul computer Dante non apre più un romanzo dalla cartella DanteSync di Google Drive per desktop, che usa lui per la sincronizzazione, e spiega cosa aprire al suo posto. Nel browser non può accorgersene, perché non vede il percorso della cartella.
- **Menu con la pressione lunga**: sul telefono e sul tablet, tenendo il dito fermo su una scena, un capitolo, un file o una scheda della Bibbia si apre il menu che sul computer si apre con il clic destro. Da lì Sposta su e Sposta giù riordinano le scene senza trascinare.
- **Sincronizzazione su iPhone e iPad**: «Sincronizza ora» dava «popup_failed_to_open» quando Google doveva chiedere di nuovo l'accesso, perché Safari blocca la finestra di Google se non si apre subito dopo il tocco. Ora si apre subito.
- **Sincronizzazione automatica e copie su Drive**: Dante sincronizza da solo i progetti collegati a Google Drive quando li apri, dopo le modifiche e quando li chiudi o passi a un'altra app, come scegli in Impostazioni › Google Drive. Ogni giorno Drive fa una copia di sicurezza del progetto in DanteSync › Backups (si tengono le ultime 5), che dalla nuvola puoi riprendere come progetto a sé. Nel browser c'è anche **Esci e cancella tutto**, per i dispositivi che non sono tuoi.
- **Pannelli con il dito**: sul telefono e sul tablet in verticale i pannelli laterali si aprono passando il dito dal bordo sinistro o destro verso l'interno, e si chiudono passandolo indietro.
- **Guida, telefono e tablet**: il capitolo «Dante nel browser» spiega passo per passo come usare Dante su iPhone, iPad e Android: aggiungerlo alla schermata Home, aprire un romanzo da Google Drive, crearne uno nuovo e aggiornare.
- **Icone della Bibbia**: i tipi di base (personaggio, luogo, oggetto, evento, gruppo, trama) hanno icone al tratto al posto delle emoji, nella Bibbia, nei file e nelle schede accanto al testo. Un'icona che hai scelto tu resta com'è.
- **Lunghezze nell'albero**: accanto a ogni scena, capitolo e parte del Manoscritto c'è la sua lunghezza. Si spengono da Altro › Lunghezze nell'albero.
- **Barra sopra il testo più leggera**: restano Scena, Capitolo e Romanzo, Focus, Schermo intero, la grandezza del testo e Altro, con i nomi accanto alle icone. Macchina da scrivere, la riga evidenziata e la sottolineatura dei nomi della Bibbia sono passate nel menu Altro.
- **Apertura del capitolo come in un libro**: nel Manoscritto, sopra il primo paragrafo di un capitolo o di una parte, il numero sta piccolo e spaziato (CAPITOLO 1) e il titolo sotto, più grande. Un clic sul titolo lo rinomina come prima.
- **Stile a riquadri**: in Impostazioni › Aspetto scegli tra lo stile sobrio, a pannelli piatti come finora, e quello a riquadri, dove la pagina, la barra degli strumenti e le sezioni del pannello delle proprietà stanno su fogli staccati con gli angoli arrotondati.
- **Impostazioni dalla schermata iniziale**: il pulsante Impostazioni, accanto all'esempio e all'aiuto, apre le impostazioni di Dante (aspetto, testo, scrittura, scorciatoie, aggiornamenti) anche senza un romanzo aperto.
- **Telefono, impostazioni a elenco**: come nelle impostazioni del telefono, prima compare l'elenco delle sezioni; toccandone una si apre a tutto schermo, con ‹ Impostazioni per tornare all'elenco.
- **Nuovo progetto sul telefono e nel browser**: in Safari, Firefox, sul telefono e sul tablet la schermata iniziale offre Nuovo progetto; il romanzo resta nel browser e puoi sincronizzarlo con Google Drive. Anche un libro importato ora resta, invece di sparire alla chiusura della pagina.
- **Telefono, campi dentro lo schermo**: gli elenchi a scelta, le scorciatoie e le altre righe lunghe delle impostazioni non escono più dallo schermo.
- **Telefono, barra in basso**: restano Cerca, Manoscritto, Bibbia, Note e Tabelle; Statistiche, Esportazione, Aiuto, Google Drive, Cestino, Impostazioni e Chiudi progetto sono dietro ⋯. I conteggi in basso stanno su una riga e la bacheca mostra una colonna alla volta, con un tocco di lato per la successiva.
- **Versione web, aggiornamenti dal telefono**: quando torni a Dante dopo qualche minuto, controlla se c'è una versione nuova e mostra l'avviso con Aggiorna, che salva e ricarica una volta sola. Non serve più chiudere e riaprire l'app.
- **Telefono, schede e note**: la barra di formattazione compare solo con la tastiera aperta, il titolo sta su una riga e i pulsanti Sposta, Copia ed Elimina sono dietro ⋯.
- **Telefono, più spazio per leggere**: in lettura la barra in alto e i conteggi in basso spariscono mentre scorri il testo verso il basso e tornano appena scorri verso l'alto. L'avviso delle copie in conflitto diventa un'icona con il numero.
- **Telefono, sezioni dentro lo schermo**: la Bibbia, le Statistiche, le Tabelle e bacheche e l'Esportazione si adattano alla larghezza del telefono. L'elenco delle viste diventa una striscia da scorrere sopra la vista e le tabelle larghe scorrono di lato da sole.
- **Google Drive più veloce**: Dante invia e scarica più file insieme e mostra a che punto è («120 di 340 file»).
- **Progetti su Drive**: nella schermata iniziale, sul telefono, sul tablet e in Safari o Firefox, apri un romanzo sincronizzato su Google Drive da un altro dispositivo. Dante lo tiene nel browser e lo sincronizza con la nuvola.
- **Google Drive (in prova)**: il pulsante con la nuvola sincronizza il progetto con la cartella DanteSync del tuo Google Drive. Le modifiche fatte su due dispositivi si fondono; se toccano lo stesso punto, quella di Drive resta in una copia accanto. Dante vede solo i file che crea lui.
- **Telefono, lettura e scrittura**: con la tastiera chiusa il Manoscritto mostra solo il testo; le barre degli strumenti escono dal pulsante ⋯ in alto. I pulsanti dei pannelli sono più grandi e colorati.
- **Tablet e finestre strette**: sotto i 1080 punti di larghezza il testo prende tutta la finestra e i pannelli laterali si aprono sopra il testo, uno alla volta. Con il tocco pulsanti e righe dell'albero sono alti almeno 44 punti. Sul computer non cambia niente.
- **Telefono**: sotto i 700 punti le sezioni passano in una barra in basso. Con la tastiera aperta il testo resta sopra la tastiera con il cursore in vista, e la barra di formattazione si appoggia sulla tastiera con un pulsante per chiuderla. Il pannello delle proprietà sale dal basso. Niente resta sotto la tacca o la Dynamic Island, e al tocco i pulsanti sono di almeno 44 × 44 punti.

### Cambiato

- **Virgolette dalla tastiera del telefono**: le virgolette e gli apostrofi curvi che iPhone e iPad mettono da soli seguono le regole di dialogo e tipografia del romanzo, come quelli dritti.
- **Pagine nel repository**: la guida non rimanda più alla pagina per i tester, alla procedura di rilascio e alla skill per agenti IA, che non sono più pubblicate. Sul sito, «Come si installa» porta al capitolo sull'installazione della guida.

### Corretto

- **Schermo intero sull'iPad e sul telefono**: senza mouse e senza Esc non si poteva più uscire. Ora in schermo intero c'è un piccolo cerchio con la **×** in alto a destra, su ogni dispositivo.
- **Versione web, avvio dopo un aggiornamento**: se il sito cambiava mentre il browser scaricava la versione nuova, Dante poteva non avviarsi più («Importing a module script failed»). Ora scarica sempre la pagina dal sito e, se un file manca all'avvio, butta via la copia tenuta dal browser e riparte da sola; la schermata di errore ha anche il pulsante «Scarica di nuovo Dante e riavvia». I romanzi non vengono toccati.
- **iPad e finestre strette**: nelle impostazioni e nell'esportazione la Tipografia non esce più dallo schermo; l'anteprima va sotto le scelte quando accanto non c'è posto, e gli elenchi a scelta non si allargano oltre la pagina.
- **Telefono, barra in alto**: i pulsanti ⋯ e del pannello di destra stanno sul bordo destro, non più accanto al nome della sezione.

## 1.2.1 · 12 novembre 2026

### Nuovo

- **Sposta in… e Copia in…**: con il clic destro su una scena, un capitolo, una nota o una cartella (anche sulle schede della Bibbia) puoi spostarla o copiarla in un'altra sezione o in un punto preciso del manoscritto, scegliendo da una finestra con l'albero e una casella di ricerca, senza trascinare.
- **Skill per agenti IA aggiornata**: la skill in `skills/dante` ora spiega anche libri game, viste, proprietà per tutte le scene, cestino, righe vuote, callout e tutte le impostazioni del romanzo, e il suo script conta parole e caratteri spazi inclusi come Dante.
- **Libri game in inglese**: in un libro game in inglese Dante legge lo stato di gioco anche da frasi come «Note the keyword…» e «If you have…», trova i numeri scritti a mano come «turn to 12», dà ai box proprietà con nomi inglesi (traits, keywords, encounters), chiama la nota del grafo «Gamebook graph» e non tocca più le parole prima dei rimandi (gli articoli si correggono solo nei libri in italiano).
- **Callout**: i blocchi `> [!note]`, `> [!warning]` e simili si vedono con il nome in una pillola colorata; elenchi e tabelle al loro interno si vedono come nel resto del testo.
- **Libri game**: un progetto può diventare un libro game (Impostazioni > Libro game). L'albero mostra i paragrafi in ordine di numero, con avvisi, lunghezze e da dove si arriva e dove si va; i rimandi si vedono come numeri e i box come riquadri colorati; il pannello Paragrafo riassume ogni paragrafo e permette di cambiarne numero, tipo e finale, aggiornando i rimandi; regole e altre pagine senza numero (pulsante Pagina in cima all'albero) stanno prima o dopo i paragrafi. Si scrive in fretta: `[[` cerca o crea un paragrafo (le due voci per crearlo sono in cima all'elenco) e mette il rimando con l'articolo giusto, Cmd/Ctrl+Invio apre la finestra del nuovo paragrafo (numero libero, fisso o relativo, rimando nel testo o nascosto), il pulsante Paragrafo della barra apre la stessa finestra, il pulsante Box inserisce i box del libro e ne scrive il valore nelle proprietà. L'esportazione mette i paragrafi in ordine con il numero come titolo e i box come riquadri colorati, e avvisa dei rimandi rotti. Il pulsante Riordina numera i paragrafi in sequenza nell'ordine in cui si leggono; il pulsante Paragrafo nell'albero crea un paragrafo senza rimando. Il pulsante Rimescola dà nuovi numeri a caso con un'anteprima, tenendo fermi i fissi e spostando i relativi con la loro ancora, aggiorna rimandi e articoli e si può annullare, anche solo nella numerazione; il pulsante Grafo scrive una nota con lo schema del libro, da guardare anche a tutto schermo. La sezione Libro game ha la tabella dei paragrafi, ordinabile e filtrabile, i controlli di tutto il libro (orfani, vicoli ciechi, rimandi rotti e stato di gioco: valori chiesti con il punto interrogativo che il lettore non può ancora avere) e il registro di caratteri, parole chiave e incontri con i possibili doppioni; la barra di stato dice quanti problemi ci sono. Nell'esportazione la sezione Libro game sostituisce parti, capitoli e scene: titolo del paragrafo, separazione tra paragrafi, box a colori, grigi o senza riquadro, e rimandi cliccabili nel Word, nel PDF e nell'EPUB. Il testo dei paragrafi si personalizza: giustificato o a sinistra, rientro, spazio tra i capoversi, dimensione del testo nei box, numero in grassetto o in corsivo e con un font suo.
- **Dimensione dell'interfaccia**: in Impostazioni > Dante su questo computer > Aspetto puoi ingrandire tutta la finestra di Dante, da 80% a 200%: menu, pannelli, pulsanti e il loro testo, non solo il testo dell'editor.
- **Libri game**: escono dalla beta. Paragrafi numerati, scelte e rimandi, con controlli, grafo, rimescolamento ed esportazione: guida, capitolo 18.
- **Scorciatoie personalizzabili**: in **Impostazioni → Scorciatoie** puoi cambiare i tasti dei comandi di scrittura (dividi in scena e in capitolo, grassetto, corsivo e il resto della formattazione, commento). Dante avvisa se la combinazione è già usata, e i suggerimenti dei pulsanti mostrano i tasti scelti.
- **Caratteri spazi inclusi in tabelle, esportazione e importazione**: nelle tabelle e bacheche c'è il campo **Caratteri** accanto a **Parole**, e la tabella Scene di un progetto nuovo parte con la misura del progetto. Il frontespizio del manoscritto e il riepilogo dopo l'esportazione usano la stessa misura. L'anteprima dell'importazione mostra parole e caratteri.
- **Menu del Mac nella lingua dell'interfaccia**: le voci della barra dei menu (Cerca aggiornamenti…, Modifica, Finestra, Aiuto di Dante e le altre) seguono la lingua scelta in Dante.
- **Guida completa in inglese**: con l'interfaccia in inglese l'Aiuto apre la guida completa in inglese, capitolo per capitolo come quella in italiano.
- **Note a piè di pagina**: il pulsante **x¹** della barra di formattazione inserisce una nota lì dove la scrivi (`^[testo]`). Nell'esportazione va a piè di pagina in Word e nel PDF, alla fine del capitolo nell'EPUB. Le note di un file Word importato restano note.
- **Nomi del romanzo non più sottolineati dal correttore**: i nomi e gli alias delle schede della Bibbia non vengono più segnati come errori. Altre parole del romanzo si aggiungono in Impostazioni > Scrittura > Parole di questo romanzo, e valgono su ogni computer.
- **Istantanea di tutto il manoscritto**: in Impostazioni > Manutenzione puoi fissare un punto con un nome, come «Prima stesura», per tutte le scene insieme, e più avanti riportare l'intero manoscritto a quel punto.
- **Elenchi da scegliere invece che da scrivere con le virgole**: cartelle, valori del filtro e gruppi di una vista, proprietà suggerite di un tipo e valori ammessi di una proprietà si aggiungono uno alla volta, scegliendo tra quelli che Dante conosce già o scrivendone di nuovi.
- **Soglie dello stile e velocità di lettura regolabili**: in Impostazioni > Misure e obiettivi scegli da quante parole una frase è lunga, entro quante parole una parola è ripetuta e quante parole al minuto legge il lettore.
- **Importare da OpenDocument, RTF, Markdown e testo**: nella schermata iniziale un solo pulsante, **Importa da altro formato…**, fa scegliere tra un documento (Word, OpenDocument di LibreOffice, RTF, Markdown, testo) e un progetto Scrivener. Anche **Importa** nel manoscritto accetta questi formati.
- **Un «?» che porta alla guida**: nella tipografia dell'esportazione, nelle impostazioni di una vista e nella sezione Libro game un piccolo «?» apre la guida al capitolo giusto.
- **Viste nuove da un modello**: creando una vista scegli da che cosa partire (bacheca per stato, tabella dei personaggi, linea del tempo, schede dei capitoli) e la trovi già impostata.
- **Elenco dei comandi da tastiera**: nella ricerca (⌘⇧F) scrivi `>` e parte di un nome, per esempio `> statistiche`: Invio va alla sezione, mostra o nasconde barre e pannelli, apre l'aiuto o il cestino, senza mouse.
- **Un aspetto per ogni romanzo**: in Impostazioni > Aspetto di questo romanzo puoi dare a un romanzo il suo tema, colore d'accento, font e resa del testo. Le scelte restano su questo computer e non nel progetto: chi scrive con te tiene il suo aspetto.
- **Annullare spostamenti, divisioni e fusioni**: dopo aver spostato, diviso o fuso scene e capitoli, in fondo all'albero compare **Annulla** (anche Cmd+Z / Ctrl+Z con l'albero attivo), che rimette tutto com'era, collegamenti compresi.
- **Riprendere una copia di sicurezza da Dante**: in Impostazioni > Copie di sicurezza c'è l'elenco delle copie; **Apri questa copia** la estrae in una cartella nuova accanto al romanzo e la apre, senza toccare il romanzo di adesso.
- **Una proprietà a più scene insieme**: scegli più scene nell'albero (Cmd/Ctrl+clic), poi clic destro > **Imposta una proprietà alle scene…** per dare a tutte lo stesso valore, per esempio lo stato.
- **Indice dei capitoli in Word e PDF**: nell'Esportazione la spunta **Indice dei capitoli** aggiunge l'indice di parti e capitoli con i numeri di pagina, dopo frontespizio, dedica ed esergo.
- **Profili di esportazione salvati**: le scelte dell'Esportazione si salvano sotto un nome («Per l'editore», «Per la stampa») e si riprendono da un elenco, senza rifarle ogni volta.

### Cambiato

- **Diagrammi Mermaid**: i blocchi ```` ```mermaid ```` nelle note e nelle scene si vedono disegnati, con un pulsante per guardarli a tutto schermo.
- **Copie di sicurezza**: la guida ha la figura della pagina, e la nota in cima alla pagina rimanda ad **Apri questa copia**.
- **Obiettivi e tipografia nelle Impostazioni**: la lunghezza del romanzo, la scadenza, la quota del giorno e i giorni di scrittura si scrivono anche in **Impostazioni → Misure e obiettivi**; la nuova pagina **Tipografia** ha lo stile dei dialoghi e le correzioni, con il primo dialogo del romanzo come anteprima. Statistiche ed Esportazione restano come prima.
- **Esportazione**: più spazio tra la nota sul font e i campi che la seguono.
- **Guida in inglese**: le figure della guida in inglese ora mostrano il programma in inglese; quelle della guida in italiano sono aggiornate alla nuova esportazione.
- **Margini della pagina e titoli senza righe vuote**: in Pagina e copertina si scelgono i quattro margini in centimetri. Nel file Word il titolo di parti e capitoli e le pagine iniziali (frontespizio, dedica, esergo, indice) non sono più preceduti da una riga vuota: per i titoli la distanza dall'alto della pagina è uno spazio del titolo, che puoi regolare o azzerare.
- **Interlinea libera e aspetto dei titoli nell'esportazione**: l'interlinea è un numero a scelta tra 0,8 e 3; per i titoli di parti, capitoli e scene si scelgono font, corpo, allineamento, grassetto, corsivo, maiuscolo, spazio prima e dopo e interlinea, con l'anteprima a destra. Nel PDF lo spazio intorno ai titoli ora corrisponde a quello del file Word.
- **Tipografia provata sul tuo testo**: l'anteprima della pagina Tipografia mostra il primo dialogo del romanzo, com'è scritto e come esce nel libro.
- **Esportazione in pagine con anteprima**: le scelte dell'esportazione sono divise in pagine (Formato, Pagina e copertina, Parti capitoli e scene, Tipografia, Paratesto) elencate a sinistra, come nelle Impostazioni; a destra un'anteprima mostra il foglio, i titoli, i separatori e l'ordine delle pagine mentre cambi le scelte. Il tasto Esporta resta sempre in basso.
- **Correttore ortografico acceso da subito sul Mac**: alla prima apertura Dante attiva il controllo dell'ortografia durante la digitazione; chi lo spegne dal menu Modifica lo ritrova spento.
- **Schermata iniziale più chiara**: tre scelte (nuovo progetto, apri cartella, importa), ognuna con una riga che dice cosa fa; il progetto di esempio e la guida stanno sotto.
- **Titolo delle pagine dei libri game**: il pulsante Pagina chiede subito il titolo, come per i paragrafi.
- **Guida riordinata per compito**: i capitoli seguono ora quello che si fa (iniziare, scrivere, organizzare, rivedere, pubblicare, sicurezza e aggiornamenti) e non più l'ordine in cui le funzioni sono arrivate; i rimandi «capitolo N» sono aggiornati. I capitoli su browser, aiuto, aspetto e libri game hanno ora le immagini.
- **Icone uguali su ogni computer**: cartelle, file, avvisi, lucchetti dei libri game e il fumetto dei commenti sono ora disegnati a tratto come il resto delle icone, al posto delle emoji che cambiavano tra Mac e Windows. Le emoji restano per i tipi della Bibbia e i box, dove le scegli tu.
- **Rifiniture**: il campo Sinossi ha lo stesso aspetto degli altri campi, i nomi delle colonne in bacheca hanno l'iniziale maiuscola e, se nel sistema hai chiesto di ridurre le animazioni, Dante le spegne.
- **Progetti grandi più pronti**: dopo una modifica fatta da fuori, uno spostamento o un'impostazione salvata, l'app rilegge solo i file cambiati invece di tutte le note.
- **Impostazioni riordinate**: al posto delle due schede c'è un elenco di pagine a sinistra, diviso tra «Questo romanzo» e «Dante su questo computer», con una casella per cercare un'impostazione. I temi si scelgono da piccoli disegni della finestra, e struttura, colori dell'albero, pagina e testo dell'editor hanno un'anteprima a fianco.
- **Guida più ordinata**: il capitolo sui libri game è diviso in gruppi (preparare, leggere, scrivere, numerare, controllare, esportare) e i dettagli per chi sviluppa Dante sono usciti dalla guida.
- **Barre sopra il testo più compatte**: nel Manoscritto le barre dei comandi occupano meno righe. In una finestra stretta i pulsanti mostrano solo l'icona (il nome resta nel suggerimento), «Dividi in scena» e «Dividi in capitolo» diventano icone e la dimensione del testo passa nel menu **Altro**.
- **Finestre che rispondono subito alla tastiera**: Cestino, Sposta in…, conflitti, confronto delle istantanee, importazione e le finestre dei libri game prendono la tastiera appena si aprono: Esc le chiude senza dover prima fare clic, Tab resta dentro la finestra e alla chiusura si torna dov'eri.
- **Nomi nella barra delle sezioni**: in una finestra larga la barra a sinistra parte con i nomi accanto alle icone; **Nascondi i nomi**, in fondo, la riporta alle sole icone.
- **Parole più chiare**: nelle Statistiche «Citazioni» diventa «Menzioni»; nei progetti nuovi in italiano il tipo «Plotline» si chiama «Trama»; «albero», «scheda», «collegamento» e «Risolto» sono usati allo stesso modo dappertutto.
- **Meno numeri ripetuti**: con una sola scena a schermo il pannello Proprietà e la barra di stato non scrivono due volte lo stesso numero, e «Oggi» sta solo nella barra di stato quando è visibile.
- **Bacheche**: le colonne si dividono lo spazio quando sono poche, e **Elimina questa vista** è dentro le impostazioni della vista invece che sempre in vista.
- **Obiettivi di scene e capitoli convertiti**: cambiando misura tra parole e caratteri, Dante elenca anche gli obiettivi propri di scene e capitoli con il valore che avrebbero e li converte tutti con un clic.
- **Il nome, chiesto subito**: chi apre un progetto senza aver ancora scritto il proprio nome se lo sente chiedere una volta, alla prima apertura, così commenti, revisioni e conteggio del giorno partono subito.

### Corretto

- **Spostare più volte con la tastiera**: nell'albero del manoscritto Ctrl+Alt+freccia (Cmd+Opz+freccia su Mac) sposta la scena di un posto a ogni pressione, senza doverci cliccare sopra ogni volta.
- **Callout nell'esportazione**: i blocchi che cominciano con `> [!note] Titolo` diventano in Word, PDF ed EPUB un riquadro colorato con il titolo in grassetto; prima uscivano come citazioni che cominciavano con «!note». Nel Markdown esportato restano callout.
- **Menu del tasto destro**: sugli ultimi elementi del pannello il menu si apre più in alto e resta visibile per intero.
- **Suggerimenti**: i suggerimenti che compaiono passando sopra un elemento si aprono sopra di esso, così il puntatore non li copre.
- **Data dei modelli**: `{{date}}` in un modello dà il giorno di dove sei, anche subito dopo mezzanotte.
- **Lo stesso numero dappertutto**: con revisioni in sospeso il pannello Proprietà, le tabelle e il registro di scrittura contavano anche il testo cancellato e i segni delle revisioni. Ora contano come le Statistiche: il testo aggiunto vale, quello cancellato no.
- **Spostamenti interrotti**: se Dante si chiudeva mentre riordinava scene o capitoli, alcuni file restavano con un nome provvisorio e non comparivano più nell'albero. Ora alla riapertura Dante rimette i file dov'erano o porta a termine lo spostamento, e lo dice con un avviso.
- **Guida**: corretti il capitolo sull'installazione, il nome dell'impostazione «Invio singolo per iniziare un nuovo paragrafo» e i nomi delle voci di menu del Mac.

## 1.2.0-beta.3 · 10 novembre 2026

### Corretto

- **Spostare più volte con la tastiera**: nell'albero del manoscritto Ctrl+Alt+freccia (Cmd+Opz+freccia su Mac) sposta la scena di un posto a ogni pressione, senza doverci cliccare sopra ogni volta.

## 1.2.0-beta.2 · 10 novembre 2026

### Nuovo

- **Sposta in… e Copia in…**: con il clic destro su una scena, un capitolo, una nota o una cartella (anche sulle schede della Bibbia) puoi spostarla o copiarla in un'altra sezione o in un punto preciso del manoscritto, scegliendo da una finestra con l'albero e una casella di ricerca, senza trascinare.
- **Skill per agenti IA aggiornata**: la skill in `skills/dante` ora spiega anche libri game, viste, proprietà per tutte le scene, cestino, righe vuote, callout e tutte le impostazioni del romanzo, e il suo script conta parole e caratteri spazi inclusi come Dante.
- **Libri game in inglese**: in un libro game in inglese Dante legge lo stato di gioco anche da frasi come «Note the keyword…» e «If you have…», trova i numeri scritti a mano come «turn to 12», dà ai box proprietà con nomi inglesi (traits, keywords, encounters), chiama la nota del grafo «Gamebook graph» e non tocca più le parole prima dei rimandi (gli articoli si correggono solo nei libri in italiano).

### Corretto

- **Callout nell'esportazione**: i blocchi che cominciano con `> [!note] Titolo` diventano in Word, PDF ed EPUB un riquadro colorato con il titolo in grassetto; prima uscivano come citazioni che cominciavano con «!note». Nel Markdown esportato restano callout.

## 1.2.0-beta.1 · 9 novembre 2026

### Nuovo

- **Callout**: i blocchi `> [!note]`, `> [!warning]` e simili si vedono con il nome in una pillola colorata; elenchi e tabelle al loro interno si vedono come nel resto del testo.
- **Libri game**: un progetto può diventare un libro game (Impostazioni > Libro game). L'albero mostra i paragrafi in ordine di numero, con avvisi, lunghezze e da dove si arriva e dove si va; i rimandi si vedono come numeri e i box come riquadri colorati; il pannello Paragrafo riassume ogni paragrafo e permette di cambiarne numero, tipo e finale, aggiornando i rimandi; regole e altre pagine senza numero (pulsante Pagina in cima all'albero) stanno prima o dopo i paragrafi. Si scrive in fretta: `[[` cerca o crea un paragrafo (le due voci per crearlo sono in cima all'elenco) e mette il rimando con l'articolo giusto, Cmd/Ctrl+Invio apre la finestra del nuovo paragrafo (numero libero, fisso o relativo, rimando nel testo o nascosto), il pulsante Paragrafo della barra apre la stessa finestra, il pulsante Box inserisce i box del libro e ne scrive il valore nelle proprietà. L'esportazione mette i paragrafi in ordine con il numero come titolo e i box come riquadri colorati, e avvisa dei rimandi rotti. Il pulsante Riordina numera i paragrafi in sequenza nell'ordine in cui si leggono; il pulsante Paragrafo nell'albero crea un paragrafo senza rimando. Il pulsante Rimescola dà nuovi numeri a caso con un'anteprima, tenendo fermi i fissi e spostando i relativi con la loro ancora, aggiorna rimandi e articoli e si può annullare, anche solo nella numerazione; il pulsante Grafo scrive una nota con lo schema del libro, da guardare anche a tutto schermo. La sezione Libro game ha la tabella dei paragrafi, ordinabile e filtrabile, i controlli di tutto il libro (orfani, vicoli ciechi, rimandi rotti e stato di gioco: valori chiesti con il punto interrogativo che il lettore non può ancora avere) e il registro di caratteri, parole chiave e incontri con i possibili doppioni; la barra di stato dice quanti problemi ci sono. Nell'esportazione la sezione Libro game sostituisce parti, capitoli e scene: titolo del paragrafo, separazione tra paragrafi, box a colori, grigi o senza riquadro, e rimandi cliccabili nel Word, nel PDF e nell'EPUB. Il testo dei paragrafi si personalizza: giustificato o a sinistra, rientro, spazio tra i capoversi, dimensione del testo nei box, numero in grassetto o in corsivo e con un font suo.
- **Dimensione dell'interfaccia**: in Impostazioni > Dante su questo computer > Aspetto puoi ingrandire tutta la finestra di Dante, da 80% a 200%: menu, pannelli, pulsanti e il loro testo, non solo il testo dell'editor.

### Cambiato

- **Diagrammi Mermaid**: i blocchi ```` ```mermaid ```` nelle note e nelle scene si vedono disegnati, con un pulsante per guardarli a tutto schermo.

### Corretto

- **Menu del tasto destro**: sugli ultimi elementi del pannello il menu si apre più in alto e resta visibile per intero.
- **Suggerimenti**: i suggerimenti che compaiono passando sopra un elemento si aprono sopra di esso, così il puntatore non li copre.

## 1.1.4 · 28 ottobre 2026

### Corretto

- **Immagine nelle schede della Bibbia**: aggiungendo un'immagine a una scheda, ora compare subito anche nella sua card, senza riaprire la Bibbia.

## 1.1.3 · 28 ottobre 2026

### Nuovo

- **Larghezza delle colonne nelle viste**: nelle tabelle trascina il bordo destro di un'intestazione per cambiare la larghezza della colonna; nella linea del tempo raggruppata fai lo stesso sul titolo di una colonna. Doppio clic sul bordo torna alle larghezze automatiche. Le larghezze sono salvate con la vista.

### Corretto

- **Linea del tempo troppo larga**: nella 1.1.2 le colonne della linea del tempo raggruppata si allargavano quanto il testo più lungo; ora stanno nella finestra come prima.

## 1.1.2 · 28 ottobre 2026

### Corretto

- **Intestazione fissa in Tabelle e bacheche**: scorrendo una vista restano in alto il nome, i pulsanti e le impostazioni, e anche i nomi delle colonne della tabella e delle colonne della bacheca.

## 1.1.1 · 28 ottobre 2026

### Corretto

- **Fine paragrafo con le righe vuote nascoste**: il tasto Fine (Cmd+→ su Mac) e un clic dopo la fine di un paragrafo portano il cursore alla fine del paragrafo, e non più nella riga vuota invisibile o all'inizio del paragrafo dopo.

## 1.1.0 · 28 ottobre 2026

### Nuovo

- **Aspetto delle immagini nella Bibbia**: nella bacheca della Bibbia, **Aspetto** accanto a Immagini sceglie se l'immagine sta in cima alla scheda o accanto al titolo, se è ritagliata o intera, quale parte tenere (in alto per i ritratti) e quanto è grande.
- **Copertina e sottotitolo già alla creazione**: creando un nuovo romanzo puoi scrivere il sottotitolo e scegliere un'immagine tua per la copertina, senza passare dalle Impostazioni.
- **Rinominare una proprietà ovunque**: nel pannello Proprietà, aprendo la definizione di una proprietà, **Rinomina** cambia il nome in tutte le scene e le note, nelle viste e nelle impostazioni.
- **Proprietà per tutte le scene**: creando una proprietà scegli se vale solo per la scena aperta o per tutte le scene del romanzo; nelle altre scene compare pronta da compilare.
- **Colori dei pallini**: se una proprietà colora i pallini dell'albero (per esempio il punto di vista), nella sua definizione vedi il colore di ogni valore e puoi cambiarlo.
- **Richiami alla Bibbia**: i nomi e gli alias delle schede della Bibbia scritti nel testo sono sottolineati a puntini. Col tasto destro vedi la scheda e puoi aprirla o trasformare il nome in collegamento. Il pulsante **Richiami** nella barra li accende e li spegne; il pannello Collegamenti li elenca a parte.
- **Cronologia di commenti e revisioni**: nella scheda Commenti, **Cronologia** mostra chi ha accettato, rifiutato o chiuso cosa e quando, con il testo prima e dopo, per la scena o per tutto il romanzo, filtrabile per persona e date.
- **Domanda sulle righe vuote**: se lasci tra due paragrafi più righe vuote del solito, Dante chiede se vuoi una riga vuota vera, che si vede anche nel libro. Si spegne con **Non chiedere più** o in Impostazioni > Aspetto.
- **Immagini nelle schede della Bibbia**: nella bacheca della Bibbia le schede mostrano la loro prima immagine; la casella **Immagini** le nasconde.
- **Separatore di scena su più righe**: in esportazione, tra le scene, c'è anche **Due righe vuote**, e nel separatore scritto da te ogni `\n` va a capo: `\n* * *\n` mette tre asterischi fra due righe vuote.
- **Cmd+W chiude il progetto**: se il cursore non è in un pannello a fianco, Cmd+W (Ctrl+W su Windows e Linux) chiude il progetto e torna alla schermata iniziale; con il cursore in un pannello chiude il pannello, come prima. Nella versione web usa Alt+Cmd+W, perché Cmd+W chiude la scheda del browser.

### Cambiato

- **Invio singolo per un nuovo paragrafo**: Invio inizia un nuovo paragrafo e la riga vuota che nel file separa i paragrafi non si vede più: tra un paragrafo e l'altro resta solo lo spazio, le frecce lo saltano e Backspace all'inizio di un paragrafo lo unisce a quello prima. Invio due volte di seguito lascia una riga bianca che si vede anche nel libro (¶); Maiusc+Invio va a capo nello stesso paragrafo. Si spegne in Impostazioni > Aspetto.
- **Pulsante Richiami**: ha un'icona nuova, una persona sopra una riga a puntini, che non si confonde con le altre; il menu di un nome riconosciuto ricorda che i richiami si spengono da quel pulsante.
- **Pannello Proprietà più ordinato**: il pannello è diviso in sezioni che si chiudono e si aprono con un clic; **+ Nuova** sotto l'intestazione apre l'aggiunta di una proprietà, e il simbolo prima del nome, più visibile, apre la sua definizione.
- **Pulsanti Aggiungi su una riga**: Scena, Capitolo, Parte e Importa stanno sempre su una riga sola.

### Corretto

- **Anteprima delle schede**: un'immagine all'inizio del testo non compare più come «!» seguito dal nome del file.
- **Allegati subito visibili**: la prima immagine aggiunta a un romanzo crea la cartella Allegati dentro Ricerca, e ora la cartella compare subito nella sezione Note, senza riaprire il progetto.
- **Avviso di aggiornamento leggibile**: nell’avviso di una nuova versione il testo e le novità occupano tutta la larghezza, con i tre pulsanti sotto; prima erano schiacciati in una colonna stretta.

## 1.1.0-beta.3 · 28 ottobre 2026

### Cambiato

- **Invio singolo per un nuovo paragrafo**: Invio inizia un nuovo paragrafo e la riga vuota che nel file separa i paragrafi non si vede più: tra un paragrafo e l'altro resta solo lo spazio, le frecce lo saltano e Backspace all'inizio di un paragrafo lo unisce a quello prima. Invio due volte di seguito lascia una riga bianca che si vede anche nel libro (¶); Maiusc+Invio va a capo nello stesso paragrafo. Si spegne in Impostazioni > Aspetto.

## 1.1.0-beta.2 · 28 ottobre 2026

### Nuovo

- **Aspetto delle immagini nella Bibbia**: nella bacheca della Bibbia, **Aspetto** accanto a Immagini sceglie se l'immagine sta in cima alla scheda o accanto al titolo, se è ritagliata o intera, quale parte tenere (in alto per i ritratti) e quanto è grande.

### Cambiato

- **Pulsante Richiami**: ha un'icona nuova, una persona sopra una riga a puntini, che non si confonde con le altre; il menu di un nome riconosciuto ricorda che i richiami si spengono da quel pulsante.

## 1.1.0-beta.1 · 28 ottobre 2026

### Nuovo

- **Copertina e sottotitolo già alla creazione**: creando un nuovo romanzo puoi scrivere il sottotitolo e scegliere un'immagine tua per la copertina, senza passare dalle Impostazioni.
- **Rinominare una proprietà ovunque**: nel pannello Proprietà, aprendo la definizione di una proprietà, **Rinomina** cambia il nome in tutte le scene e le note, nelle viste e nelle impostazioni.
- **Proprietà per tutte le scene**: creando una proprietà scegli se vale solo per la scena aperta o per tutte le scene del romanzo; nelle altre scene compare pronta da compilare.
- **Colori dei pallini**: se una proprietà colora i pallini dell'albero (per esempio il punto di vista), nella sua definizione vedi il colore di ogni valore e puoi cambiarlo.
- **Richiami alla Bibbia**: i nomi e gli alias delle schede della Bibbia scritti nel testo sono sottolineati a puntini. Col tasto destro vedi la scheda e puoi aprirla o trasformare il nome in collegamento. Il pulsante **Richiami** nella barra li accende e li spegne; il pannello Collegamenti li elenca a parte.
- **Cronologia di commenti e revisioni**: nella scheda Commenti, **Cronologia** mostra chi ha accettato, rifiutato o chiuso cosa e quando, con il testo prima e dopo, per la scena o per tutto il romanzo, filtrabile per persona e date.
- **Domanda sulle righe vuote**: se lasci tra due paragrafi più righe vuote del solito, Dante chiede se vuoi una riga vuota vera, che si vede anche nel libro. Si spegne con **Non chiedere più** o in Impostazioni > Aspetto.
- **Immagini nelle schede della Bibbia**: nella bacheca della Bibbia le schede mostrano la loro prima immagine; la casella **Immagini** le nasconde.
- **Separatore di scena su più righe**: in esportazione, tra le scene, c'è anche **Due righe vuote**, e nel separatore scritto da te ogni `\n` va a capo: `\n* * *\n` mette tre asterischi fra due righe vuote.

### Cambiato

- **Pannello Proprietà più ordinato**: il pannello è diviso in sezioni che si chiudono e si aprono con un clic; **+ Nuova** sotto l'intestazione apre l'aggiunta di una proprietà, e il simbolo prima del nome, più visibile, apre la sua definizione.
- **Pulsanti Aggiungi su una riga**: Scena, Capitolo, Parte e Importa stanno sempre su una riga sola.

### Corretto

- **Anteprima delle schede**: un'immagine all'inizio del testo non compare più come «!» seguito dal nome del file.

## 1.0.0 · 27 ottobre 2026

### Nuovo

- **Dante 1.0 e due canali di aggiornamento**: Dante passa alla numerazione 1.0, 1.1, 1.2... In Impostazioni > Dante su questo computer > Aggiornamenti scegli il canale: **Stabile** (di base) riceve solo le versioni ufficiali, **Beta** riceve prima le novità, in versioni ancora in prova. Chi installa una beta resta sul canale Beta finché non lo cambia.
- **Salta questa versione**: l'avviso di aggiornamento ha anche **Salta questa versione**, che non la propone più ai controlli automatici (Cerca aggiornamenti la mostra comunque). **Più tardi** si chiama ora **Ricordamelo più tardi**.
- **Scrivener: anche ricerca e personaggi**: importando da Scrivener, oltre al romanzo entrano anche le altre cartelle. Per ogni cartella scegli se va nella Bibbia (personaggi, luoghi…) o tra le note, in Ricerca o in Laboratorio; Dante propone già la scelta più probabile. I testi diventano note con la loro sinossi, PDF e immagini vengono copiati.

## 0.1.49 · 27 ottobre 2026

- **Sito di Dante e nuovo indirizzo della versione web**: Dante ha un sito, https://dante.lucadj.eu, con screenshot, download per ogni sistema e, presto, video tutorial. La versione web si sposta su https://dante.lucadj.eu/app/ (l'ultima versione ufficiale) e https://dante.lucadj.eu/beta/ (l'ultima di prova). Chi usava il vecchio indirizzo deve aprire quello nuovo, reinstallare Dante dal browser se l'aveva installato e riaprire le cartelle dei romanzi: i testi non cambiano, l'elenco dei recenti e le impostazioni sì.

## 0.1.46 · 26 ottobre 2026

- **Copertina con una tua immagine**: in Impostazioni > Copertina puoi usare una foto o un disegno tuo al posto delle forme, scegliere se mostrare titolo, sottotitolo e autori, e cambiare il colore del testo e del suo contorno. La copertina compare tra i progetti recenti e all'inizio di Word, PDF ed EPUB.
- **Pallini dell'albero**: passando col mouse sul pallino accanto a una scena si legge lo stato, per esempio «Stato: bozza». In Impostazioni > Albero delle scene puoi far colorare i pallini da un'altra proprietà, come il punto di vista.
- **Statistiche al punto giusto**: un clic su una ripetizione o su una frase lunga apre la scena in quel punto e seleziona il passo.
- **Scorciatoie per Windows e Linux**: la guida e i primi passi danno ogni scorciatoia sia per Mac sia per Windows e Linux (per esempio Cmd+F / Ctrl+F). Su Windows e Linux i suggerimenti dei pulsanti scrivono correttamente Ctrl+clic e Ctrl+Invio.
- **Importazione da Scrivener più chiara**: se il `.scriv` scelto è un file vuoto o non è un progetto Scrivener, Dante lo dice e spiega cosa scegliere, invece di un errore tecnico come «Not a directory». Un `.scriv` compresso in un unico file si importa come uno zip.
- **Nuovo progetto: dice cosa manca**: se premi Crea o Importa senza aver scelto dove salvare il progetto, Dante te lo dice invece di lasciare il pulsante grigio; gli errori compaiono accanto al pulsante, e mentre lavora il pulsante scrive «Importo…».
- **Scrivener senza segni strani**: i segni degli stili di Scrivener, come `<$Scr_Ps::0>`, non compaiono più all'inizio delle scene importate.
- **Dialoghi come nel testo nei nuovi progetti**: un nuovo romanzo esporta i dialoghi con i segni con cui sono scritti, anche se per un altro romanzo avevi scelto i caporali. Le altre scelte dell'ultima esportazione restano il punto di partenza.

## 0.1.45 · 26 ottobre 2026

- **Cercare nella scena**: Cmd+F apre una barra per trovare una parola nella scena o nella nota aperta, con Invio per passare alla successiva.
- **Trova e sostituisci in tutto il romanzo**: Alt+Cmd+F, o la scheda **Sostituisci** della ricerca, cambia una parola in tutte le note, per esempio il nome di un personaggio. Vedi prima ogni occorrenza, scegli quali cambiare e puoi annullare. Proprietà, collegamenti, immagini e commenti non vengono toccati, e ogni scena viene salvata in un'istantanea prima della modifica.
- **Cestino**: dall'icona in basso nella barra a sinistra vedi cosa hai eliminato, lo rimetti dov'era o lo elimini per sempre.
- **Copie di sicurezza**: quando chiudi un progetto Dante ne salva una copia zip in Documenti/Dante backup, fuori dalla cartella del romanzo, e tiene le 10 più recenti. Cartella e numero si cambiano in Impostazioni; nel browser c'è un pulsante per scaricare lo zip.
- **Finestra ricordata**: Dante si riapre con la dimensione e la posizione che aveva.
- **Correzione**: gli obiettivi di parole salvati in Statistiche non cancellano più quelli cambiati nel frattempo da un coautore.
- **Aiuto dentro Dante**: l'icona con il punto di domanda nella barra a sinistra apre i primi passi, la guida completa e le novità, da leggere anche senza connessione. Sul Mac c'è anche il menu Help (Cmd+?).
- **Progetti nuovi pronti all'uso**: ogni nuovo romanzo ha già lo stato delle scene (idea, bozza, rivista, finita), il punto di vista e una bacheca e una tabella delle scene. La prima scena vuota spiega in tre righe come cominciare.
- **Impostazioni più semplici**: due schede, Questo romanzo e Dante su questo computer, e niente pulsante Salva: ogni modifica si salva da sola. La lingua del romanzo si sceglie da un menu.
- **Barra del manoscritto più ordinata**: sta su una riga; barra di formattazione, schede della scena, revisioni e testo Markdown sono nel menu Altro.
- **Sezione Note**: Ricerca e Laboratorio sono ora una sezione sola, con le due cartelle una sotto l'altra. Viste si chiama Tabelle e bacheche.
- **Errori più chiari**: quando qualcosa non riesce Dante lo spiega con una frase semplice; il messaggio tecnico è dietro Dettagli.
- **Correzione**: con la tastiera italiana Cmd+Maiusc+7 inseriva un commento invece di iniziare un elenco numerato; ora Cmd+Maiusc+7, 8, 9 e . fanno quello che devono.
- **Stato e obiettivi nell'albero**: accanto a ogni scena un pallino colorato mostra lo stato (idea, bozza, rivista, finita). Una scena o un capitolo può avere un obiettivo di parole, nel pannello Proprietà: l'albero mostra una piccola barra che diventa verde quando lo raggiungi.
- **Barra di stato**: sotto il testo le parole della scena, della selezione, del capitolo e di oggi, sempre in vista. Si nasconde dal menu Altro.
- **Sessioni di scrittura**: dalla barra di stato, un timer da 10 a 90 minuti con un numero di parole da raggiungere, se vuoi. Alla fine Dante dice quante parole hai scritto.
- **Modello delle nuove scene**: in Impostazioni scegli con quali proprietà e quale testo nasce ogni scena nuova, per esempio con lo stato «idea» e qualche domanda.
- **Stile nelle statistiche**: lunghezza media delle frasi, frasi lunghe, avverbi, parte di dialogo e parole ripetute a poca distanza, con gli esempi che aprono la scena.
- **Importazione da Scrivener**: dalla schermata iniziale, un progetto Scrivener diventa un progetto Dante con capitoli, scene e sinossi, dopo la stessa anteprima del Word.
- **Misure in caratteri**: in Statistiche > Obiettivi scegli se contare in parole o in caratteri spazi inclusi. La scelta vale per obiettivi, barra di stato, albero, pannello, sessioni di scrittura e grafico, e gli obiettivi già impostati vengono convertiti. I nuovi progetti in italiano partono dai caratteri.
- **Temi e colore d'accento**: oltre a chiaro e scuro ci sono Seppia e Notte, e si può scegliere il colore di pulsanti e collegamenti. Il tema di sistema ora cambia insieme al computer.
- **Il testo come in un libro**: in Impostazioni > Dante su questo computer scegli interlinea, spazio tra i paragrafi, rientro della prima riga, testo giustificato e qualsiasi font installato, con un esempio sotto.
- **Correttore**: si può spegnere, e riceve la lingua del romanzo.

## 0.1.44 · 21 ottobre 2026

- **Correzione**: la versione 0.1.43 (e la 0.1.42) si apriva con la finestra vuota dopo l'aggiornamento. Chi l'ha installata deve scaricare una volta a mano la nuova versione, perché quella rotta non può aggiornarsi da sola.

## 0.1.43 · 21 ottobre 2026

- **Righe vuote tra i paragrafi**: il pulsante **¶** della barra di formattazione, o Alt+Invio, lascia una riga vuota dopo il paragrafo senza aprire una nuova scena. Nell'editor si vede come un **¶** chiaro; in Word, PDF, EPUB e in Obsidian è una riga vuota. Nel file è un paragrafo con solo `&nbsp;`. Importando da Word puoi scegliere che le righe vuote restino tali, oppure tenerne una sola facendo clic su di essa nell'anteprima e segnandola come testo. Una riga vuota che lascerebbe una scena di uno o due paragrafi resta una riga vuota invece di aprire una scena.

## 0.1.42 · 21 ottobre 2026

- **Dante nel browser**: Dante si può usare anche da Chrome, Edge o Brave, senza installare nulla, all'indirizzo https://lucadj77.github.io/dante/. Lavora sui file della cartella del romanzo, funziona senza connessione dopo la prima apertura e non manda online i tuoi testi. Niente PDF, e qualche altro limite descritto nel capitolo 21 della guida.
- **Importare da Word con anteprima**: prima di importare vedi il documento accanto al risultato e puoi dire riga per riga cos'è (titolo di parte, capitolo o scena, separatore, testo, da omettere), anche per tutte le righe simili in un colpo. Le sezioni divise solo da un numero su una riga ("1", "2", "3"…) diventano capitoli invece di scene con il solo numero. Con il pulsante **Importa** nel manoscritto puoi aggiungere un file Word a un progetto già iniziato, per esempio un romanzo diviso in più file.
- **Controllo degli aggiornamenti visibile**: all'avvio Dante dice per qualche secondo che è aggiornato, o che non è riuscito a controllare, invece di restare in silenzio. Se resta aperto controlla di nuovo ogni sei ore, e sul Mac c'è la voce **Dante > Check for Updates…**.
- **Dialoghi in esportazione**: le battute scritte con lineette o trattini a inizio paragrafo prendono le virgolette dello stile scelto (— Vieni — disse diventa «Vieni» disse). I nuovi progetti lasciano i dialoghi come sono scritti, finché non scegli uno stile in Esportazione > Tipografia.
- **Skill per agenti IA**: un file di istruzioni in inglese, nella cartella `skills/dante` del repository, insegna a un assistente di intelligenza artificiale come leggere e modificare un progetto di Dante senza rovinarlo (ordine delle scene, note cartella, collegamenti, commenti e revisioni).

## 0.1.38 · 20 ottobre 2026

- **Salvataggio più sicuro**: chiudendo la finestra o uscendo con Cmd+Q subito dopo aver scritto, le ultime parole vengono salvate prima di uscire. Se un file non si può scrivere, Dante lo dice e riprova invece di perdere il testo.
- **Correzioni**: le virgolette automatiche non si raddoppiano più in modalità revisione e non rompono i paragrafi centrati; dividere una scena non lascia il testo intero nella prima; unire scene subito dopo aver scritto non perde le ultime parole; le copie in conflitto di Dropbox o Drive seguono la scena rinominata o cestinata; una cartella chiamata "export" dentro Ricerca o Bibbia non sparisce più; i link scritti come `<https://…>` restano nell'esportazione; il CSS dell'EPUB si salva da solo; Esc mentre si rinomina una scheda annulla davvero.

## 0.1.37 · 20 ottobre 2026

- **Importare da Word**: i capitoli scritti come un numero centrato con il titolo sotto diventano capitoli con il loro titolo. Le righe vuote dentro un paragrafo non fanno più comparire codice come `<span style=…>`, e quando le scene sono separate da `***` le righe vuote non le dividono più.

## 0.1.36 · 20 ottobre 2026

- **macOS 10.15 Catalina**: Dante usa il motore di Safari aggiornato invece di quello di Safari 13 che Catalina dà alle app e con cui la finestra non si apriva. È una soluzione in prova: se Dante non parte, il rapporto di avvio dice cosa manca.

## 0.1.35 · 20 ottobre 2026

- **Importare da Word su macOS Catalina**: l'importazione di un file .docx funziona anche con Safari 15, mentre prima dava errore.
- **Rapporto per segnalare un problema**: se Dante non riesce ad avviarsi mostra un rapporto da copiare invece della finestra vuota; lo stesso rapporto si copia da Impostazioni > Segnalare un problema.

## 0.1.34 · 18 ottobre 2026

- **macOS 10.15 Catalina**: Dante si apre anche sui Mac Intel con Catalina, purché Safari sia aggiornato alla versione 15.6. Prima la finestra restava bianca. Sui sistemi più recenti non cambia nulla.

## 0.1.32 · 17 ottobre 2026

- **Elenchi**: il testo delle voci di un elenco puntato, numerato o di caselle rientra dopo il punto, il numero o la casella, e le righe che vanno a capo si allineano sotto il testo. Le voci annidate rientrano di un livello. Lo stesso rientro c'è in Word, PDF ed EPUB; l'esportazione Markdown scrive elenchi Markdown.
- **Novità**: a ogni versione, l'avviso di aggiornamento elenca cosa cambia (questa pagina, in italiano o in inglese secondo la lingua di Dante).

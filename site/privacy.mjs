// The privacy policy, in English and Italian, at privacy/ and it/privacy/. Google asks for it
// before Dante's sign-in for Drive can leave the test mode. Links in the text use [text](url).

export const privacy = {
  en: {
    title: 'Privacy – Dante',
    heading: 'Privacy',
    intro: 'Which data Dante uses, where it goes, and how to turn off what goes on the network.',
    updated: 'Last updated: 25 December 2026.',
    back: 'Back to the site',
    other: 'Italiano',
    sections: [
      [
        'In short',
        [
          'Dante keeps your novels as folders of Markdown files: on your computer in the app, in the folder you choose or in the browser’s own storage in the web version. It has no accounts and no server of its own: the author receives neither your novels nor your data.'
        ]
      ],
      [
        'Google Drive',
        [
          'Syncing with Google Drive is optional and starts only if you connect your Google account in Dante (the Google Drive button). It keeps a copy of the novels you choose in your Drive, so you can work on them from other computers, a tablet or a phone.',
          'Dante asks Google only for the “drive.file” permission: it can see and change only the files and folders it created itself (the DanteSync folder and the novels you sync). It does not see, read or change any other file of your Drive.',
          'The data goes straight between your device and Google: it does not pass through servers of the author or of anyone else. In the app the permission stays on your computer, in the system’s keychain on Mac and Windows and in a file only Dante reads on Linux. In the browser Google gives Dante a permission that lasts an hour and is kept only in the open page. Dante does not use Google data for advertising, does not sell it, does not share it with anyone and does not use it to train artificial intelligence models.',
          'Disconnect Google Drive, in Dante’s Google Drive window, removes the permission from that device; you can also remove it from your [Google account](https://myaccount.google.com/permissions). The files in DanteSync stay in your Drive until you delete them.',
          'Dante’s use of information received from Google APIs adheres to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements.'
        ]
      ],
      [
        'What else goes on the network',
        [
          'The app asks GitHub whether a newer version exists, when it starts and when you ask; it stops with Settings › Updates and support › Check for updates at start. The request contains no data of your novels and no identifier.',
          'The web version is served by GitHub Pages, which, like any web server, receives the address of your device to send the page. This site uses no cookies and no visit counter.'
        ]
      ],
      [
        'Contact',
        [
          'Dante is written by Luca Di Gialleonardo. For privacy questions, open an issue on [GitHub](https://github.com/lucadj77/dante/issues).'
        ]
      ]
    ]
  },
  it: {
    title: 'Privacy – Dante',
    heading: 'Privacy',
    intro: 'Quali dati usa Dante, dove vanno e come si spegne ciò che va in rete.',
    updated: 'Ultimo aggiornamento: 25 dicembre 2026.',
    back: 'Torna al sito',
    other: 'English',
    sections: [
      [
        'In breve',
        [
          'Dante tiene i tuoi romanzi come cartelle di file Markdown: sul tuo computer nell’app, nella cartella che scegli o nell’archivio del browser nella versione web. Non ha account e non ha un server suo: l’autore non riceve i tuoi romanzi né i tuoi dati.'
        ]
      ],
      [
        'Google Drive',
        [
          'La sincronizzazione con Google Drive è facoltativa e parte solo se colleghi il tuo account Google in Dante (il pulsante Google Drive). Serve a tenere una copia dei romanzi che scegli nel tuo Drive, per lavorarci da altri computer, da un tablet o da un telefono.',
          'Dante chiede a Google solo il permesso «drive.file»: può vedere e cambiare soltanto i file e le cartelle che ha creato lui (la cartella DanteSync e i romanzi che sincronizzi). Non vede, non legge e non cambia nessun altro file del tuo Drive.',
          'I dati passano direttamente fra il tuo dispositivo e Google: non attraversano server dell’autore né di altri. Nell’app il permesso resta sul tuo computer, nel portachiavi del sistema su Mac e Windows e in un file che legge solo Dante su Linux. Nel browser Google dà a Dante un permesso che dura un’ora e resta solo nella pagina aperta. Dante non usa i dati di Google per pubblicità, non li vende, non li condivide con nessuno e non li usa per addestrare modelli di intelligenza artificiale.',
          'Scollega Google Drive, nella finestra Google Drive di Dante, toglie il permesso da quel dispositivo; puoi toglierlo anche dal tuo [account Google](https://myaccount.google.com/permissions). I file in DanteSync restano nel tuo Drive finché non li cancelli tu.',
          'L’uso dei dati ricevuti dalle API di Google rispetta le [norme sui dati utente dei servizi API di Google](https://developers.google.com/terms/api-services-user-data-policy), compresi i requisiti di uso limitato.'
        ]
      ],
      [
        'Cosa altro va in rete',
        [
          'L’app chiede a GitHub se esiste una versione più recente, all’avvio e quando lo chiedi tu; smette con Impostazioni › Aggiornamenti e assistenza › Cerca aggiornamenti all’avvio. La richiesta non contiene dati dei romanzi né identificativi.',
          'La versione web è servita da GitHub Pages, che, come ogni server web, riceve l’indirizzo del tuo dispositivo per mandargli la pagina. Questo sito non usa cookie né contatori di visite.'
        ]
      ],
      [
        'Contatti',
        [
          'Dante è scritto da Luca Di Gialleonardo. Per domande sulla privacy apri una segnalazione su [GitHub](https://github.com/lucadj77/dante/issues).'
        ]
      ]
    ]
  }
}

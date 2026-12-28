// Texts of the site in English (at the root) and Italian (in it/). The keys are those of template.html.

// Video tutorials: title and description in each language, minutes, YouTube address in each
// language. A video appears only once it has an address; until then the section says they are coming.
// group: one of the keys of tutorial.groups. n: 0 = no number on the card (the news video).
export const videos = [
  {
    n: 0,
    group: 'news',
    minutes: 3,
    en: 'What’s new in Dante 1.3',
    it: 'Le novità di Dante 1.3',
    about: { en: 'Your novel on the computer, the tablet and the phone, with Google Drive', it: 'Il romanzo sul computer, sul tablet e sul telefono, con Google Drive' },
    url: { en: 'https://www.youtube.com/watch?v=Vpz9lDsrzDM', it: 'https://www.youtube.com/watch?v=igSiXHj2gkU' }
  },
  {
    n: 1,
    group: 'start',
    minutes: 3,
    en: 'Dante in three minutes',
    it: 'Dante in tre minuti',
    about: { en: 'A quick tour to get started', it: 'Un giro veloce per chi comincia' },
    url: { en: 'https://www.youtube.com/watch?v=1CC7cS1G6Wc', it: 'https://www.youtube.com/watch?v=5qJaZLuRfxw' }
  },
  {
    n: 2,
    group: 'start',
    minutes: 5,
    en: 'Installing and updating Dante',
    it: 'Installare e aggiornare Dante',
    about: { en: 'From the website to the first start, then always up to date', it: 'Dal sito al primo avvio, e poi sempre aggiornato' },
    url: { en: 'https://www.youtube.com/watch?v=ZR0YCJtX0xI', it: 'https://www.youtube.com/watch?v=OeHJEF3ixss' }
  },
  {
    n: 3,
    group: 'start',
    minutes: 5,
    en: 'Your first project',
    it: 'Il primo progetto',
    about: { en: 'Create a novel and write the first scene', it: 'Creare un romanzo e scrivere la prima scena' },
    url: { en: 'https://www.youtube.com/watch?v=kHPg2kDiMUY', it: 'https://www.youtube.com/watch?v=EJurTtv2fNc' }
  },
  {
    n: 4,
    group: 'start',
    minutes: 4,
    en: 'Importing from Word or Scrivener',
    it: 'Importare da Word o Scrivener',
    about: { en: 'Bring a novel you have already written into Dante', it: 'Portare in Dante un romanzo già scritto' },
    url: { en: 'https://www.youtube.com/watch?v=sZyQOuGlHRk', it: 'https://www.youtube.com/watch?v=_m8kCGEBpl4' }
  },
  {
    n: 5,
    group: 'start',
    minutes: 5,
    en: 'The workspace',
    it: 'L’area di lavoro',
    about: { en: 'Where everything is in Dante', it: 'Dove si trova ogni cosa in Dante' },
    url: { en: 'https://www.youtube.com/watch?v=Fna4Z4J6eHk', it: 'https://www.youtube.com/watch?v=mo0GrL84lO4' }
  },
  {
    n: 6,
    group: 'start',
    minutes: 3,
    en: 'What is Markdown',
    it: 'Cos’è il Markdown',
    about: { en: 'The format Dante saves your novel in', it: 'Il formato in cui Dante salva il tuo romanzo' },
    url: { en: 'https://www.youtube.com/watch?v=uwRFuwanfhg', it: 'https://www.youtube.com/watch?v=V31SEp1IB48' }
  },
  {
    n: 7,
    group: 'write',
    minutes: 6,
    en: 'Writing a scene',
    it: 'Scrivere una scena',
    about: { en: 'Formatting, finding and counting as you write', it: 'Formattare, cercare e contare mentre scrivi' },
    url: { en: 'https://www.youtube.com/watch?v=jRpr0X-_LWw', it: 'https://www.youtube.com/watch?v=LH_d1bC_XfI' }
  },
  {
    n: 8,
    group: 'write',
    minutes: 3,
    en: 'Focus on the page',
    it: 'Concentrarsi sulla pagina',
    about: { en: 'Fewer distractions, a timed session', it: 'Meno distrazioni, una sessione a tempo' },
    url: { en: 'https://www.youtube.com/watch?v=5JfHr1-x00o', it: 'https://www.youtube.com/watch?v=n-EIOwKvB8M' }
  },
  {
    n: 9,
    group: 'write',
    minutes: 4,
    en: 'Organizing the manuscript',
    it: 'Organizzare il manoscritto',
    about: { en: 'Scenes and chapters: add, split, move, merge', it: 'Scene e capitoli: aggiungere, dividere, spostare, fondere' },
    url: { en: 'https://www.youtube.com/watch?v=AKzHteztQ60', it: 'https://www.youtube.com/watch?v=7DsAAUaYP_0' }
  },
  {
    n: 10,
    group: 'write',
    minutes: 5,
    en: 'Parts, chapters and scenes',
    it: 'Parti, capitoli e scene',
    about: { en: 'How to divide the novel and how headings look in the book', it: 'Come dividere il romanzo e come appaiono i titoli nel libro' },
    url: { en: 'https://www.youtube.com/watch?v=xS-85sqCIpE', it: 'https://www.youtube.com/watch?v=McP-J5CQwrY' }
  },
  {
    n: 11,
    group: 'write',
    minutes: 5,
    en: 'Scene properties',
    it: 'Le proprietà delle scene',
    about: { en: 'What they are for, where to change them', it: 'A cosa servono, dove si cambiano' },
    url: { en: 'https://www.youtube.com/watch?v=vojs3rtLdVQ', it: 'https://www.youtube.com/watch?v=Rj2ITRsEoIU' }
  },
  {
    n: 12,
    group: 'write',
    minutes: 6,
    en: 'Customizing the look',
    it: 'Personalizzare l’aspetto',
    about: { en: 'The text in the editor, the theme, the accent color', it: 'Il testo nell’editor, il tema, il colore d’accento' },
    url: { en: 'https://www.youtube.com/watch?v=FTCbu0ellcc', it: 'https://www.youtube.com/watch?v=UkxpQ1n4AfU' }
  },
  {
    n: 13,
    group: 'write',
    minutes: 3,
    en: 'Snapshots and backups',
    it: 'Istantanee e copie di sicurezza',
    about: { en: 'Going back without fear', it: 'Tornare indietro senza paura' },
    url: { en: 'https://www.youtube.com/watch?v=cCPfwhKczrQ', it: 'https://www.youtube.com/watch?v=Wh1hhVf9n0o' }
  },
  {
    n: 14,
    group: 'write',
    minutes: 4,
    en: 'Tables, images and lists',
    it: 'Tabelle, immagini ed elenchi nel testo',
    about: { en: 'When a novel needs more than plain text', it: 'Quando il romanzo ha bisogno di più del semplice testo' },
    url: { en: 'https://www.youtube.com/watch?v=16Vh6I9R2Ds', it: 'https://www.youtube.com/watch?v=Vh85eX8vkZ0' }
  },
  {
    n: 15,
    group: 'bible',
    minutes: 7,
    en: 'The Story Bible and links',
    it: 'La Bibbia e i collegamenti',
    about: { en: 'Characters, places and plotlines, tied to the text', it: 'Personaggi, luoghi e trame, legati al testo' },
    url: { en: 'https://www.youtube.com/watch?v=Ybib8i_9ytI', it: 'https://www.youtube.com/watch?v=vz9gwnR7LzU' }
  },
  {
    n: 16,
    group: 'bible',
    minutes: 5,
    en: 'Tables and boards',
    it: 'Tabelle e bacheche',
    about: { en: 'The novel from above', it: 'Il romanzo visto dall’alto' },
    url: { en: 'https://www.youtube.com/watch?v=kdV2D3xe35Y', it: 'https://www.youtube.com/watch?v=zapoSfShPBw' }
  },
  {
    n: 17,
    group: 'together',
    minutes: 5,
    en: 'Writing together',
    it: 'Scrivere in due',
    about: { en: 'Comments, revisions and a shared folder', it: 'Commenti, revisioni e una cartella condivisa' },
    url: { en: 'https://www.youtube.com/watch?v=jJ-Zr2FrL3Y', it: 'https://www.youtube.com/watch?v=rYzRBHRnKlQ' }
  },
  {
    n: 18,
    group: 'together',
    minutes: 2,
    en: 'Dante in the browser',
    it: 'Dante nel browser',
    about: { en: 'The same Dante, with nothing to install', it: 'Lo stesso Dante, senza installare niente' },
    url: { en: 'https://www.youtube.com/watch?v=9Iwl7qfGxlg', it: 'https://www.youtube.com/watch?v=oEAcZKLMKXc' }
  },
  {
    n: 19,
    group: 'export',
    minutes: 3,
    en: 'Statistics and goals',
    it: 'Statistiche e obiettivi',
    about: { en: 'How much you have written, how much is left', it: 'Quanto hai scritto, quanto manca' },
    url: { en: 'https://www.youtube.com/watch?v=4eIFk7Zta1I', it: 'https://www.youtube.com/watch?v=_CeWZXt8_Rw' }
  },
  {
    n: 20,
    group: 'export',
    minutes: 5,
    en: 'Exporting the book',
    it: 'Esportare il libro',
    about: { en: 'Word, PDF and EPUB from the same novel', it: 'Word, PDF ed EPUB dallo stesso romanzo' },
    url: { en: 'https://www.youtube.com/watch?v=YBSedQaUFD4', it: 'https://www.youtube.com/watch?v=Jg0i2prFNjw' }
  },
  {
    n: 21,
    group: 'gamebook',
    minutes: 14,
    en: 'Writing a gamebook',
    it: 'Scrivere un libro game',
    about: { en: 'Sections, choices and references, from first to last', it: 'Paragrafi, scelte e rimandi, dal primo all’ultimo' },
    url: { en: 'https://www.youtube.com/watch?v=khzsXDEEcBo', it: 'https://www.youtube.com/watch?v=j1OwuGeph0I' }
  }
]

// YouTube channel of the tutorials: sub_confirmation=1 opens YouTube's subscribe dialog; empty: no box.
export const channel = 'https://www.youtube.com/channel/UCA3NFfBFtkS9fo1-2FVWPbg?sub_confirmation=1'

// YouTube playlist of the tutorials in each language; empty: no link.
export const playlists = { en: 'https://www.youtube.com/playlist?list=PLTfQcY6ewoow', it: 'https://www.youtube.com/playlist?list=PLD204lrzfl20' }

export const texts = {
  en: {
    lang: 'en',
    otherLang: 'it',
    otherLangLabel: 'Italiano',
    otherLangHref: 'it/',
    root: '',
    img: 'img/en/',
    title: 'Dante – a writing app for novelists',
    description:
      'Dante is a free writing app for Mac, Windows, Linux and the browser, on tablets and phones too. Your novel is a folder of plain text files, with scenes, chapters, a Story Bible, boards and statistics, in Markdown, a free standard that any text editor can open.',
    nav: {
      download: 'Download',
      web: 'Browser, tablet, phone',
      tutorial: 'Tutorials',
      guide: 'Guide',
      news: 'What’s new'
    },
    hero: {
      claim: 'Write your novel. Keep your files.',
      text: 'Dante is a quiet place to write a novel: scenes, chapters and parts on the left, the text in the middle, characters and places beside it. Every scene is a plain Markdown file in a folder of yours, a free standard that any text editor can open, so the same novel and travels in Dropbox or Google Drive. Free, for Mac, Windows, Linux and the browser, also on tablets and phones.',
      download: 'Download for',
      downloadGeneric: 'Download',
      version: 'version',
      web: 'Browser, tablet, phone',
      shot: 'Dante with a scene of Pride and Prejudice open, the manuscript on the left and the scene’s properties on the right',
      loading: 'looking for the latest version…',
      install: 'How to install'
    },
    features: {
      title: 'What it does',
      items: [
        [
          'Scenes, chapters and parts',
          'Write one scene at a time or read the whole novel in one go. ⌘ or Ctrl+Enter splits a scene where the cursor is; drag to reorder. Snapshots keep earlier versions of every scene.'
        ],
        [
          'Story Bible',
          'Characters, places, plotlines and anything else, as cards with their properties. Wikilinks join them to the scenes, and the sheets of the people in a scene open beside the text.'
        ],
        [
          'Tables and boards',
          'Scenes by status on a board, a table of point of view and places, a timeline of story time. The properties are yours to choose.'
        ],
        [
          'Goals and statistics',
          'Length of the novel, a deadline and a daily goal, counted in words or in characters with spaces. Writing days, sessions and the most used words.'
        ],
        [
          'Writing together',
          'Signed comments and tracked revisions, with the project shared through Google Drive or Dropbox. Dante sees the changes of the others as they arrive.'
        ],
        [
          'From Word, to Word, PDF and EPUB',
          'Import a novel from Word or Scrivener. Export it as a standard manuscript for agents and publishers, as a PDF to read or print, or as an ebook.'
        ],
        [
          'Gamebooks too',
          'Numbered sections, choices and references that Dante keeps in order: it points out broken references and dead ends, draws the graph of the story, shuffles the numbers and exports the book ready to play.'
        ]
      ]
    },
    local: {
      title: 'Your novel stays in your folders',
      intro:
        'A Dante project is an ordinary folder on your computer: one Markdown file per scene, one folder per chapter, a dante.yaml file with the novel’s settings. No account, no cloud of ours, no subscription.',
      items: [
        [
          'Nothing is sent',
          'Dante does not send your text anywhere and keeps no statistics of how you use it. What you write stays yours, even before you show it to anyone.'
        ],
        [
          'Plain text, readable forever',
          'Markdown files open in any text editor, today and in twenty years: Markdown is a free standard, tied to no program.'
        ],
        [
          'The folder goes where you want',
          'In Dropbox, Google Drive or iCloud to write from more computers or with a co-author, in git to keep the whole history. Dante also keeps zip copies in Documents.'
        ]
      ],
      note: 'Dante goes online only to check for updates, to sync with your Google Drive if you connect it, and, when you ask, to download an image from a web address.'
    },
    shots: {
      title: 'A look',
      items: [
        ['sheets.png', 'The sheets of the characters and places named in the scene, beside the text'],
        ['bible.png', 'The Story Bible: characters and places as cards'],
        ['board.png', 'A board of the scenes by status'],
        ['stats.png', 'Goals and the words written each day'],
        ['night.png', 'The Night theme; Sepia, light and dark too']
      ]
    },
    download: {
      title: 'Download',
      intro:
        'The latest version is {version}. Dante is not signed with an Apple or Microsoft certificate: the first time, macOS and Windows ask for confirmation. Installed copies then update themselves.',
      mac: 'Mac',
      macArm: 'Apple chip (M1 and later)',
      macIntel: 'Intel processor',
      macNote:
        'Open the .dmg and drag Dante to Applications. The first time: System Settings → Privacy & Security → Open Anyway. macOS 10.15 or later. Which one? Apple menu → About This Mac: “Chip Apple M…” or “Processor … Intel”. The Apple chip image does not open on an Intel Mac.',
      win: 'Windows',
      winSetup: 'Installer',
      winPortable: 'Portable (zip, nothing to install)',
      winNote: 'If SmartScreen says “Windows protected your PC”: More info → Run anyway.',
      linux: 'Linux',
      linuxAppImage: 'AppImage',
      linuxDeb: '.deb package (Debian, Ubuntu)',
      linuxRpm: '.rpm package (Fedora, openSUSE)',
      linuxNote: 'Make the AppImage executable (chmod +x) and start it.',
      install: 'Installing step by step, and getting past the warning of macOS and Windows',
      all: 'All versions on GitHub',
      beta: 'Betas, with the new features before the official version, are the releases marked Pre-release. Once installed, Dante can follow them: Settings > Updates > Beta channel.',
      support: 'Dante is free: if you find it useful, you can buy me a coffee with PayPal.',
      failed: 'The latest version could not be read: download it from the releases page.'
    },
    web: {
      title: 'In the browser, on tablets and phones',
      text: 'Dante also runs in the browser, with nothing to install: on a computer, a tablet or a phone, and offline after the first visit. Added to the Home Screen, it opens full screen, like an app.',
      steps: [
        ['Open the site', 'Go to dante.lucadj.eu/app in the browser of the device.'],
        [
          'Add it to the Home Screen',
          'On an iPhone or an iPad, in Safari: Share › Add to Home Screen. On Android, in Chrome: ⋮ menu › Install app. On a computer, the Install icon in the address bar.'
        ],
        [
          'Connect Google Drive',
          'On the computer sync the novel with the cloud; on the phone or tablet press Projects on Drive and open it. Dante then keeps it in step by itself.'
        ]
      ],
      devices:
        'On a tablet Dante is the same as on a computer, by touch. On a phone the sections move to a bar at the bottom, the formatting sits above the keyboard and the panels slide in from the edges: you write, read, reorder scenes with a long press and look up the Story Bible.',
      limits:
        'Compared with the app it has a few limits: no PDF export yet, moving chapters is slower, changes made by other programs show after a few seconds. Only Chrome, Edge and Brave on a computer work on the folders of your disk; Safari, Firefox and the browsers of tablets and phones keep the novels in the browser and exchange them through Google Drive. On a computer, if you can, install the app.',
      download: 'Download the app',
      open: 'Open the web version',
      beta: 'beta version',
      more: 'What is different from the app',
      moreHref: 'https://github.com/lucadj77/dante/blob/main/docs/guide.md#21-dante-in-the-browser',
      sync: 'Syncing with Google Drive',
      syncHref: 'https://github.com/lucadj77/dante/blob/main/docs/guide.md#syncing-with-google-drive-in-testing',
      tabletShot: 'Dante on an iPad held sideways, with the manuscript, the text of a scene and its properties',
      phoneShot: 'Dante on an iPhone, with the text of a scene and the bar of the sections at the bottom'
    },
    tutorial: {
      title: 'Tutorials',
      text: 'Short videos to start writing with Dante.',
      soon: 'The first videos are coming soon.',
      playlist: 'All the videos in the YouTube playlist',
      news: 'New tutorials come out all the time. Subscribe to the YouTube channel to be told each time a new video is published.',
      subscribe: 'Subscribe to the channel',
      // the groups of the section, in the order they appear
      groups: {
        news: ['What’s new', 'The latest version in a few minutes.'],
        start: ['Start here', 'The suggested path to begin, importing included.'],
        write: ['Writing', 'Scenes, chapters, snapshots and the editor.'],
        bible: ['Story Bible and boards', 'Characters, places, links, tables and boards.'],
        together: ['Together and elsewhere', 'Writing with co-authors, and Dante in the browser.'],
        export: ['Goals and exporting', 'Goals, statistics and exporting.'],
        gamebook: ['Gamebooks', 'Numbered sections, choices and references.']
      }
    },
    guide: {
      title: 'Guide and news',
      guideTitle: 'User guide',
      guideText:
        'Every feature, chapter by chapter, with screenshots, and a short first steps page. The same pages are in Dante’s Help.',
      guideLink: 'First steps (English)',
      guideHref: 'https://github.com/lucadj77/dante/blob/main/docs/first-steps.md',
      guideLinkOther: 'Full guide',
      guideHrefOther: 'https://github.com/lucadj77/dante/blob/main/docs/guide.md',
      newsTitle: 'What’s new',
      newsText: 'What changes in each version.',
      newsLink: 'Read what’s new',
      newsHref: 'https://github.com/lucadj77/dante/blob/main/docs/whats-new.md'
    },
    footer: {
      free: 'Free, with its source code on GitHub.',
      source: 'Source code',
      support: 'Buy me a coffee',
      privacy: 'Privacy',
      by: 'A project by Luca Di Gialleonardo'
    }
  },

  it: {
    lang: 'it',
    otherLang: 'en',
    otherLangLabel: 'English',
    otherLangHref: '../',
    root: '../',
    img: '../img/it/',
    title: 'Dante – un programma di scrittura per romanzieri',
    description:
      'Dante è un programma gratuito per scrivere romanzi, per Mac, Windows, Linux e il browser, anche su tablet e telefono. Il romanzo è una cartella di semplici file di testo, con scene, capitoli, Bibbia, bacheche e statistiche, in Markdown, uno standard libero che si apre con qualsiasi editor di testo.',
    nav: {
      download: 'Scarica',
      web: 'Browser, tablet e telefono',
      tutorial: 'Tutorial',
      guide: 'Guida',
      news: 'Novità'
    },
    hero: {
      claim: 'Scrivi il tuo romanzo. I file restano tuoi.',
      text: 'Dante è un posto tranquillo per scrivere un romanzo: scene, capitoli e parti a sinistra, il testo al centro, personaggi e luoghi accanto. Ogni scena è un semplice file Markdown in una tua cartella, uno standard libero che si apre con qualsiasi editor di testo, quindi lo stesso romanzo viaggia in Dropbox o Google Drive. Gratuito, per Mac, Windows, Linux e il browser, anche su tablet e telefono.',
      download: 'Scarica per',
      downloadGeneric: 'Scarica',
      version: 'versione',
      web: 'Browser, tablet e telefono',
      shot: 'Dante con una scena dei Promessi sposi aperta, il manoscritto a sinistra e le proprietà della scena a destra',
      loading: 'cerco l’ultima versione…',
      install: 'Come si installa'
    },
    features: {
      title: 'Cosa fa',
      items: [
        [
          'Scene, capitoli e parti',
          'Scrivi una scena alla volta o leggi tutto il romanzo di fila. ⌘ o Ctrl+Invio divide la scena dove sta il cursore; trascini per riordinare. Le istantanee conservano le versioni precedenti di ogni scena.'
        ],
        [
          'Bibbia',
          'Personaggi, luoghi, trame e tutto ciò che serve alla storia, in schede con le loro proprietà. I collegamenti le legano alle scene, e le schede di chi compare in una scena si aprono accanto al testo.'
        ],
        [
          'Tabelle e bacheche',
          'Le scene per stato in una bacheca, una tabella con punto di vista e luoghi, una linea del tempo della storia. Le proprietà le scegli tu.'
        ],
        [
          'Obiettivi e statistiche',
          'Lunghezza del romanzo, scadenza e obiettivo del giorno, in parole o in caratteri spazi inclusi. Giorni di scrittura, sessioni e parole più usate.'
        ],
        [
          'Scrivere in più persone',
          'Commenti firmati e revisioni da accettare, con il progetto condiviso in Google Drive o Dropbox. Dante vede le modifiche degli altri appena arrivano.'
        ],
        [
          'Da Word, a Word, PDF ed EPUB',
          'Importa un romanzo da Word o da Scrivener. Esportalo come manoscritto standard per agenti ed editori, in PDF da leggere o stampare, o come ebook.'
        ],
        [
          'Anche libri game',
          'Paragrafi numerati, scelte e rimandi che Dante tiene in ordine: segnala i rimandi rotti e i vicoli ciechi, disegna il grafo della storia, rimescola i numeri ed esporta il libro pronto da giocare.'
        ]
      ]
    },
    local: {
      title: 'Il romanzo resta nelle tue cartelle',
      intro:
        'Un progetto di Dante è una normale cartella sul tuo computer: un file Markdown per scena, una cartella per capitolo, un file dante.yaml con le impostazioni del romanzo. Niente account, niente cloud nostro, niente abbonamenti.',
      items: [
        [
          'Nessun dato inviato',
          'Dante non manda il tuo testo da nessuna parte e non raccoglie statistiche su come lo usi. Quello che scrivi resta tuo, anche prima di farlo leggere a qualcuno.'
        ],
        [
          'Testo semplice, leggibile per sempre',
          'I file Markdown si aprono con qualsiasi editor di testo, oggi e tra vent’anni: il Markdown è uno standard libero, non legato a nessun programma.'
        ],
        [
          'La cartella va dove vuoi',
          'In Dropbox, Google Drive o iCloud per scrivere da più computer o con un coautore, in git per tenere tutta la storia. Dante tiene anche copie zip in Documenti.'
        ]
      ],
      note: 'Dante si collega a internet solo per controllare gli aggiornamenti, per sincronizzarsi con il tuo Google Drive se lo colleghi e, quando lo chiedi tu, per scaricare un’immagine da un indirizzo web.'
    },
    shots: {
      title: 'Uno sguardo',
      items: [
        ['sheets.png', 'Accanto al testo, le schede dei personaggi e dei luoghi nominati nella scena'],
        ['bible.png', 'La Bibbia: personaggi e luoghi in schede'],
        ['board.png', 'Una bacheca delle scene per stato'],
        ['stats.png', 'Obiettivi e caratteri scritti ogni giorno'],
        ['night.png', 'Il tema Notte; ci sono anche Seppia, chiaro e scuro']
      ]
    },
    download: {
      title: 'Scarica',
      intro:
        'L’ultima versione è la {version}. Dante non è firmato con un certificato Apple o Microsoft: la prima volta macOS e Windows chiedono conferma. Poi le copie installate si aggiornano da sole.',
      mac: 'Mac',
      macArm: 'Chip Apple (M1 e successivi)',
      macIntel: 'Processore Intel',
      macNote:
        'Apri il .dmg e trascina Dante in Applicazioni. La prima volta: Impostazioni di Sistema → Privacy e sicurezza → Apri comunque. Serve macOS 10.15 o successivo. Quale scegliere? Menu Apple → Informazioni su questo Mac: «Chip Apple M…» o «Processore … Intel». L’immagine per chip Apple non si apre su un Mac Intel.',
      win: 'Windows',
      winSetup: 'Installatore',
      winPortable: 'Versione portatile (zip, non si installa)',
      winNote: 'Se SmartScreen mostra «Windows ha protetto il PC»: Ulteriori informazioni → Esegui comunque.',
      linux: 'Linux',
      linuxAppImage: 'AppImage',
      linuxDeb: 'Pacchetto .deb (Debian, Ubuntu)',
      linuxRpm: 'Pacchetto .rpm (Fedora, openSUSE)',
      linuxNote: 'Rendi eseguibile l’AppImage (chmod +x) e avvialo.',
      install: 'Come si installa e come si supera l’avviso di macOS e Windows, passo per passo',
      all: 'Tutte le versioni su GitHub',
      beta: 'Le beta, con le novità prima della versione ufficiale, sono le release segnate Pre-release. Dante installato può seguirle: Impostazioni > Aggiornamenti > canale Beta.',
      support: 'Dante è gratuito: se ti è utile, puoi offrirmi un caffè con PayPal.',
      failed: 'Non riesco a leggere l’ultima versione: scaricala dalla pagina delle release.'
    },
    web: {
      title: 'Nel browser, su tablet e telefono',
      text: 'Dante funziona anche nel browser, senza installare nulla: sul computer, sul tablet e sul telefono, e senza connessione dopo la prima apertura. Aggiunto alla schermata Home si apre a tutto schermo, come un’app.',
      steps: [
        ['Apri il sito', 'Vai su dante.lucadj.eu/app dal browser del dispositivo.'],
        [
          'Aggiungilo alla schermata Home',
          'Su iPhone e iPad, in Safari: Condividi › Aggiungi alla schermata Home. Su Android, in Chrome: menu ⋮ › Installa app. Sul computer, l’icona Installa nella barra degli indirizzi.'
        ],
        [
          'Collega Google Drive',
          'Sul computer sincronizza il romanzo con la nuvola; sul telefono o sul tablet premi Progetti su Drive e aprilo. Da lì Dante lo tiene allineato da solo.'
        ]
      ],
      devices:
        'Sul tablet Dante è lo stesso del computer, con le dita. Sul telefono le sezioni passano in una barra in basso, la formattazione sta sopra la tastiera e i pannelli entrano dai bordi: scrivi, rileggi, riordini le scene con una pressione lunga e consulti la Bibbia.',
      limits:
        'Rispetto all’app ha qualche limite: per ora niente PDF, spostare i capitoli è più lento, le modifiche fatte da altri programmi compaiono dopo qualche secondo. Solo Chrome, Edge e Brave sul computer lavorano sulle cartelle del disco; Safari, Firefox e i browser di tablet e telefoni tengono i romanzi nel browser e li scambiano attraverso Google Drive. Sul computer, se puoi, installa l’app.',
      download: 'Scarica l’app',
      open: 'Apri la versione web',
      beta: 'versione beta',
      more: 'Cosa cambia rispetto all’app',
      moreHref: 'https://github.com/lucadj77/dante/blob/main/docs/guida.md#21-dante-nel-browser',
      sync: 'Sincronizzare con Google Drive',
      syncHref: 'https://github.com/lucadj77/dante/blob/main/docs/guida.md#sincronizzare-con-google-drive-in-prova',
      tabletShot: 'Dante su un iPad in orizzontale, con il manoscritto, il testo di una scena e le sue proprietà',
      phoneShot: 'Dante su un iPhone, con il testo di una scena e la barra delle sezioni in basso'
    },
    tutorial: {
      title: 'Tutorial',
      text: 'Video brevi per cominciare a scrivere con Dante.',
      soon: 'I primi video arrivano a breve.',
      playlist: 'Tutti i video nella playlist di YouTube',
      news: 'Pubblichiamo nuovi tutorial di continuo. Iscriviti al canale YouTube per essere avvisato ogni volta che esce un nuovo video.',
      subscribe: 'Iscriviti al canale',
      groups: {
        news: ['Novità', 'L’ultima versione in pochi minuti.'],
        start: ['Inizia qui', 'Il percorso consigliato per cominciare, importazione compresa.'],
        write: ['Scrivere', 'Scene, capitoli, istantanee e l’editor.'],
        bible: ['Bibbia e bacheche', 'Personaggi, luoghi, collegamenti, tabelle e bacheche.'],
        together: ['Insieme e altrove', 'Scrivere con i coautori, e Dante nel browser.'],
        export: ['Obiettivi ed esportazione', 'Obiettivi, statistiche ed esportazione.'],
        gamebook: ['Libri game', 'Paragrafi numerati, scelte e rimandi.']
      }
    },
    guide: {
      title: 'Guida e novità',
      guideTitle: 'Guida all’uso',
      guideText:
        'Tutte le funzioni, capitolo per capitolo, con gli screenshot, e una pagina breve di primi passi. Le stesse pagine sono nell’Aiuto di Dante.',
      guideLink: 'Apri la guida',
      guideHref: 'https://github.com/lucadj77/dante/blob/main/docs/guida.md',
      guideLinkOther: 'Primi passi',
      guideHrefOther: 'https://github.com/lucadj77/dante/blob/main/docs/primi-passi.md',
      newsTitle: 'Novità',
      newsText: 'Cosa cambia a ogni versione.',
      newsLink: 'Leggi le novità',
      newsHref: 'https://github.com/lucadj77/dante/blob/main/docs/novita.md'
    },
    footer: {
      free: 'Gratuito, con il codice sorgente su GitHub.',
      source: 'Codice sorgente',
      support: 'Offrimi un caffè',
      privacy: 'Privacy',
      by: 'Un progetto di Luca Di Gialleonardo'
    }
  }
}

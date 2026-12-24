/**
 * The "?" pages: how to use a page of the app (not its rules, which are in the theory). Italian, the reference; the same shape
 * is in `content.en.ts`. An item is a sentence, or a sentence with the icon of the button it speaks about.
 */
import type { IconName } from '../icons';

export type HelpItem = string | readonly [IconName, string];
export interface HelpSection {
  readonly heading: string;
  readonly items: readonly HelpItem[];
}
export type HelpId = 'exercise' | 'florid' | 'harmony' | 'canon' | 'dictation' | 'intervals' | 'solfeggio' | 'metronome' | 'tuner' | 'keyboard' | 'transcribe' | 'chorales';

export const HELP_LABELS = { help: 'Aiuto', close: 'Chiudi' };

const TOOLS: readonly HelpItem[] = [
  'Tocca una nota per selezionarla, poi usa i pulsanti sotto lo spartito.',
  ['arrowUp', 'Sposta la nota in su di un grado; la freccia in giù la abbassa.'],
  ['sharp', 'Mette il diesis. Bequadro e bemolle funzionano allo stesso modo.'],
  ['clear', 'Cancella la nota selezionata e passa a quella prima.'],
  ['undo', 'Annulla l’ultima modifica. L’altra freccia la rifà.'],
];
const SAVED = 'Il lavoro si salva da solo: quando torni lo ritrovi com’era.';
const PDF: HelpItem = ['print', 'Salva lo spartito in PDF (si apre la finestra di stampa).'];
const TEMPO = 'La velocità si cambia con − e +. La nota accanto dice quale valore si conta.';
const CHECK: readonly HelpItem[] = [
  '“Correggi” si accende quando tutto è scritto. Fino ad allora il pulsante dice quanto manca.',
  'Dopo la correzione trovi il punteggio e l’elenco delle cose da rivedere, con la battuta. Le note interessate sono colorate sullo spartito.',
  'Un errore va contro una regola. Un suggerimento è un consiglio di stile e toglie pochi punti. Un’osservazione non toglie punti.',
  'Se cambi una nota il risultato sparisce, e puoi correggere di nuovo quando vuoi.',
  'Nei progressi conta solo la prima correzione di ogni esercizio.',
];
const SOLUTION = '“Mostra soluzione” scrive una soluzione possibile e blocca lo spartito. “Nascondi soluzione” ti ridà il tuo lavoro.';
const THEORY: HelpItem = ['book', 'Le regole dell’esercizio, con gli esempi, sono nella pagina di teoria.'];

const exerciseSections = (florid: boolean): readonly HelpSection[] => [
  {
    heading: 'Scrivere le note',
    items: [
      'Il canto fermo è già scritto. Tu scrivi le altre voci.',
      'I cerchi tratteggiati sono i posti da riempire: tocca il rigo all’altezza che vuoi e la nota va nel cerchio più vicino.',
      ...(florid
        ? ([
            ['noteCrotchet', 'Scegli prima il valore della nota. I valori in grigio in quel punto non si possono usare.'],
            ['dot', 'Aggiunge o toglie il punto alla minima. Compare solo dove il punto è permesso: nello stile tonale, con tre o quattro voci.'],
            'Quando scrivi una nota più corta, il tempo che resta diventa un nuovo cerchio.',
          ] as const)
        : ['I valori delle note li decide la specie, quindi non devi sceglierli.']),
      ['restMinim', 'Scrive una pausa, dove è permessa.'],
      ['tie', 'Lega la nota a quella della battuta dopo, dove è permesso.'],
      'Con più voci, ogni voce ha il suo rigo: tocca quello che vuoi scrivere.',
      'Tocca la chiave per passare da violino a basso: le note restano le stesse.',
    ],
  },
  { heading: 'Cambiare le note', items: TOOLS },
  {
    heading: 'Ascoltare',
    items: [
      ['play', 'Suona tutto, anche se l’esercizio non è finito.'],
      ['playPart', 'Suona solo le voci che scrivi tu, senza il canto fermo.'],
      ['pause', 'Si ferma e riprende da lì. Il quadrato torna all’inizio.'],
      TEMPO,
    ],
  },
  { heading: 'Correggere', items: CHECK },
  {
    heading: 'Il resto della pagina',
    items: [
      '“Impostazioni dell’esercizio”, in alto, si apre toccandola: lì scegli il modo, la tonalità, la lunghezza e dove sta il canto fermo.',
      '“Nuovo canto fermo” cambia esercizio.',
      SOLUTION,
      PDF,
      THEORY,
      SAVED,
    ],
  },
];

export const HELP: Readonly<Record<HelpId, readonly HelpSection[]>> = {
  exercise: exerciseSections(false),
  florid: exerciseSections(true),
  harmony: [
    {
      heading: 'Scrivere le note',
      items: [
        'Una voce è data: è la melodia. Tu scrivi le altre tre, ognuna sul suo rigo.',
        'I cerchi tratteggiati sono i posti da riempire, uno per movimento. Tocca il rigo all’altezza che vuoi.',
        ['noteCrotchet', 'Scegli il valore della prossima nota, oppure cambia quello della nota selezionata. Il punto si aggiunge con il suo pulsante.'],
        ['tie', 'Lega la nota a quella dopo.'],
        ['trash', 'Svuota le voci che hai scritto e lascia la melodia.'],
        'Tocca la chiave per passare da violino a basso: le note restano le stesse.',
      ],
    },
    { heading: 'Cambiare le note', items: TOOLS },
    {
      heading: 'Ascoltare',
      items: [['play', 'Suona tutte e quattro le voci.'], ['playPart', 'Suona solo le voci che scrivi tu.'], ['pause', 'Si ferma e riprende da lì. Il quadrato torna all’inizio.'], TEMPO],
    },
    { heading: 'Correggere', items: CHECK },
    {
      heading: 'Il resto della pagina',
      items: [
        'Il pulsante “I–V” mostra il nome degli accordi sotto il basso mentre scrivi. Dopo “Correggi” ci sono sempre.',
        'Dove cambia la tonalità, un accordo può avere due nomi: sotto, dopo “=”, c’è quello nell’altra tonalità.',
        '“Impostazioni dell’armonia”, in alto, si apre toccandola: scegli la voce data, la tonalità e la misura.',
        '“Nuova melodia” cambia esercizio.',
        SOLUTION,
        PDF,
        THEORY,
        SAVED,
      ],
    },
  ],
  canon: [
    {
      heading: 'Scrivere la proposta',
      items: [
        'Tu scrivi la proposta, la voce che comincia. La risposta la imita e si scrive da sola, nota per nota.',
        'I cerchi tratteggiati sono i posti da riempire. Scegli il valore della nota e tocca il rigo della proposta all’altezza che vuoi.',
        ['restMinim', 'Scrive una pausa del valore scelto. La risposta la ripete.'],
        ['tie', 'Lega la nota a quella dopo, dove è permesso.'],
        ['dot', 'Aggiunge o toglie il punto, dove è permesso.'],
        'Tocca la chiave per passare da violino a basso: le note restano le stesse.',
        'Per cominciare puoi lasciare le impostazioni come sono.',
      ],
    },
    {
      heading: 'La risposta e le parti libere',
      items: [
        'Le note imitate della risposta non si possono spostare o cancellare. Puoi però selezionarle e cambiarne le alterazioni.',
        'Le linee verticali tratteggiate segnano dove entra la risposta e dove finisce l’imitazione. Dopo la fine dell’imitazione scrivi tu tutte e due le voci.',
        'Se una nota della proposta non può avere risposta, una riga sotto i pulsanti dice perché.',
      ],
    },
    { heading: 'Cambiare le note', items: [...TOOLS, ['trash', 'Svuota tutto il foglio. Con la freccia che annulla lo riprendi.']] },
    { heading: 'Ascoltare', items: [['play', 'Suona tutte le voci.'], ['playPart', 'Suona solo la proposta.'], ['pause', 'Si ferma e riprende da lì. Il quadrato torna all’inizio.'], TEMPO] },
    { heading: 'Correggere', items: CHECK },
    {
      heading: 'Il resto della pagina',
      items: [
        '“Impostazioni del canone”, in alto, si apre toccandola. Ogni impostazione è spiegata nella pagina di teoria.',
        'Se cambi un’impostazione, le battute della proposta che vanno ancora bene restano. Se cambi tonalità o misura il foglio si svuota.',
        PDF,
        THEORY,
        SAVED,
      ],
    },
  ],
  dictation: [
    {
      heading: 'Come si fa',
      items: [
        ['play', 'Ascolta la melodia, tutte le volte che vuoi.'],
        'La prima nota è data, e così le battute e i valori. Tu trovi le altezze delle altre note.',
        'I cerchi tratteggiati sono i posti da riempire: tocca il rigo all’altezza che vuoi.',
        'Tocca la chiave per passare da violino a basso: le note restano le stesse.',
        'Le note che scrivi non suonano. Nelle impostazioni del dettato puoi farle suonare, ma allora l’esercizio non conta nei progressi.',
      ],
    },
    { heading: 'Cambiare le note', items: TOOLS },
    {
      heading: 'Correggere',
      items: [
        '“Correggi” si accende quando tutte le note sono scritte. Fino ad allora il pulsante dice quante ne mancano.',
        'Il punteggio è la percentuale di note giuste. Quelle sbagliate sono colorate.',
        '“Mostra risposta” scrive la melodia giusta e blocca lo spartito. “Nascondi risposta” ti ridà il tuo lavoro.',
      ],
    },
    {
      heading: 'Impostazioni del dettato',
      items: [
        '“Accordo iniziale” fa sentire l’accordo di tonica prima della melodia.',
        '“Alterazioni: da scrivere” toglie l’armatura: diesis e bemolli li metti tu.',
        '“Nuova melodia” cambia esercizio: a volte è una melodia famosa, a volte una inventata dal programma.',
      ],
    },
  ],
  intervals: [
    {
      heading: 'Come si fa',
      items: [
        '“Ascolta” suona due note. Tocca il nome dell’intervallo che senti.',
        'La risposta giusta viene segnata subito. Poi “Prossimo” suona un altro intervallo.',
        'Puoi riascoltare quante volte vuoi, anche dopo aver risposto.',
        'Gli intervalli che sbagli tornano più spesso.',
        '“Serie” conta le risposte giuste di fila.',
        'Con − e + cambi la velocità.',
      ],
    },
  ],
  solfeggio: [
    {
      heading: 'Come si fa',
      items: [
        'Leggi il ritmo sullo spartito, poi premi “Suona”.',
        'Senti quattro battiti di preparazione, poi tocca a te: batti il ritmo sul riquadro grande in basso.',
        'Lo spartito scorre da solo. Guarda sempre un po’ più avanti.',
        '“Ascolta il ritmo” te lo fa sentire prima di provare.',
        '“Nuovo ritmo” cambia esercizio. Il numero di battute si sceglie nelle impostazioni del solfeggio.',
      ],
    },
    {
      heading: 'Il risultato',
      items: [
        'I tuoi colpi compaiono sotto il ritmo. Un cerchio pieno è un colpo a tempo, uno rosso pieno è un colpo in più, uno rosso vuoto è una nota mancata.',
        'Il punteggio dipende da quanto eri a tempo. Si passa da 80.',
        'Se i colpi risultano tutti in ritardo può essere il telefono: premi “Correggi” accanto al ritardo medio e riprova.',
      ],
    },
  ],
  metronome: [
    {
      heading: 'Come si fa',
      items: [
        'Scegli la velocità con − e +, o scrivila nel riquadro, e premi “Avvia”.',
        'Se non conosci la velocità, tocca a tempo il riquadro “Tap tempo”: il metronomo la prende dai tuoi colpi.',
        'I pallini mostrano a che punto sei della battuta.',
        'Puoi cambiare i movimenti della battuta, la suddivisione, l’accento e il suono del click.',
        'Con “Continua a suonare” il metronomo resta acceso quando esci. Si ferma se avvii un’altra musica.',
      ],
    },
  ],
  tuner: [
    {
      heading: 'Come si fa',
      items: [
        'Premi “Avvia” e consenti il microfono. Niente viene registrato.',
        'Suona o canta una nota sola: vedi il suo nome e di quanto è lontana.',
        'Se la lancetta sta a sinistra la nota è bassa, a destra è alta. Nella zona verde è intonata.',
        'La frequenza del La si cambia nelle impostazioni, alla voce “Intonazione”.',
        'Con “Colori” lo sfondo prende il colore della nota che senti.',
      ],
    },
  ],
  keyboard: [
    {
      heading: 'Come si fa',
      items: [
        'Suona con quante dita vuoi. Se fai scorrere il dito passi da un tasto all’altro.',
        'La barra mostra tutta la tastiera: trascina il riquadro per andare verso i bassi o gli acuti.',
        'Con − e + i tasti diventano più stretti o più larghi.',
        'Tocca il nome del suono per sceglierne un altro, oppure usa le due frecce per passare a quello prima o a quello dopo. Ci sono anche i suoni che hai salvato tu e quello che hai modificato (Personalizzato).',
        ['gear', 'Colori dei tasti, nomi delle note, temperamento e suono.'],
      ],
    },
  ],
  chorales: [
    {
      heading: 'Scegliere un corale',
      items: [
        'Sono 369, interi. Cerca per titolo (anche senza accenti), per numero BWV o per numero della raccolta.',
        '“Maggiori” e “Minori” riducono la lista. “Casuale” ne apre uno tra quelli che vedi.',
        'A destra del numero di corali scegli l’ordine: per numero (quello della raccolta stampata), per titolo o per BWV.',
      ],
    },
    {
      heading: 'Leggere gli accordi',
      items: [
        'I numeri romani stanno sotto il basso. Il pulsante “I–V” li nasconde: prova a trovarli da solo, poi falli tornare.',
        'Prima del numero c’è la tonalità, quando cambia: “Sol:” è Sol maggiore, “sol:” è Sol minore.',
        'Un accordo può avere due nomi, uno sotto l’altro: il primo nella tonalità che finisce, il secondo in quella che comincia.',
        '“V/V” è la dominante della dominante. “ø” è la settima semidiminuita, “°” l’accordo diminuito, “maj” la settima maggiore.',
        'Dove i numeri mancano, l’accordo resta quello di prima.',
        'È la lettura di chi li ha analizzati: a volte se ne può sostenere un’altra. Può essere diversa da quella che dà “Armonizzazione”, che segue Dubois.',
        'Alcuni corali antichi hanno in chiave un bemolle in meno o un diesis in meno di quanto ti aspetti: Bach li scriveva così.',
      ],
    },
    {
      heading: 'Ascoltare',
      items: [
        ['play', 'Suona le voci accese. Toccane una per spegnerla o riaccenderla, anche mentre suona.'],
        ['pause', 'Si ferma e riprende da lì. Il quadrato torna all’inizio.'],
        'Alla fine di ogni frase, dove c’è la corona, le voci prendono un breve respiro che non è scritto. I ritornelli si sentono una volta sola.',
        TEMPO,
        PDF,
      ],
    },
  ],
  transcribe: [
    {
      heading: 'Registrare una melodia',
      items: [
        'Premi “Registra” e canta, canticchia o suona. Una nota alla volta, senza accordi.',
        'Mentre registri vedi scorrere le note che il programma sente.',
        'La registrazione si ferma dopo 3 secondi di silenzio, quando premi “Ferma”, o dopo un minuto.',
        'La velocità, la tonalità e la misura le trova il programma. Se non ti convincono le cambi dopo, nelle impostazioni sopra lo spartito.',
        'La misura può essere 3/4, 4/4 o 6/8. Se non è chiara lo spartito resta senza battute, e la scegli tu. Un tempo in 2/4 viene scritto in 4/4.',
        'Il suono non viene conservato: restano solo le note.',
      ],
    },
    {
      heading: 'Sistemare lo spartito',
      items: [
        'Puoi anche scrivere tutto a mano: tocca una pausa e diventa una nota del valore scelto.',
        ...TOOLS,
        ['noteCrotchet', 'Dà un altro valore alla nota selezionata. Se è più corto, il tempo che avanza diventa una pausa.'],
        ['dot', 'Aggiunge o toglie il punto alla nota selezionata.'],
        'Se le stanghette cadono nel punto sbagliato usa le due frecce sotto i valori: spostano tutta la melodia di una croma.',
        'I pulsanti − e + sopra lo spartito tolgono o aggiungono una battuta alla fine.',
        'Le note in colore sono incerte: controllale.',
      ],
    },
    {
      heading: 'Conservarla',
      items: ['Scrivi un nome e premi “Salva”: la melodia va tra i tuoi appunti, in fondo alla pagina.', PDF, ['trash', 'Svuota la pagina. Gli appunti salvati restano.']],
    },
  ],
};

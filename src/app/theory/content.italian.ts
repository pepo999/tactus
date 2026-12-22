/**
 * The rules of each species, as the app explains them (Italian first). The text
 * follows the decisions recorded in CLAUDE.md, which in turn follow Fux's
 * Gradus ad Parnassum; where the owner or Claude decided what Fux leaves open,
 * the text says only what the correction really does.
 */
import type { Species } from '../../core';

export interface TheorySection {
  readonly heading: string;
  readonly items: readonly string[];
  /** A long list split under small headings; `items` is then empty. */
  readonly groups?: readonly TheorySection[];
}

export interface SpeciesTheory {
  readonly title: string;
  readonly summary: string;
  readonly sections: readonly TheorySection[];
  /** On pages whose `sections` explain the exercise: the lists of rules, shown after them under the "Rules" heading. */
  readonly rules?: readonly TheorySection[];
}

export interface TheoryLabels {
  readonly help: string;
  readonly examples: string;
  readonly rules: string;
  readonly scoreHeading: string;
  readonly twoVoices: string;
  readonly moreVoices: string;
  readonly close: string;
  readonly fux: string;
  readonly generated: string;
  readonly building: string;
  readonly noExample: string;
  readonly pupilMistake: string;
  /** The caption of the pupil's mistake in the first species example. */
  readonly pupilTritone: string;
  /** The caption of the deliberately wrong tonal example, followed by what the correction says. */
  readonly wrongExample: string;
}

export const THEORY_LABELS: TheoryLabels = {
  help: 'Teoria',
  rules: 'Regole',
  examples: 'Esempi',
  scoreHeading: 'Come si assegna il punteggio',
  twoVoices: 'Due voci.',
  moreVoices: 'Tre e quattro voci, solo prima specie.',
  close: 'Torna all’esercizio',
  fux: 'Esempio di Fux',
  generated: 'Esempio costruito dal programma',
  building: 'Costruisco l’esempio…',
  noExample: 'Il programma non ha trovato un esempio.',
  pupilMistake: 'Errore dell’allievo, segnato in rosso: ',
  pupilTritone: 'il salto di tritono (“mi contra fa”) dal sesto al settimo suono. ',
  wrongExample: 'Esempio sbagliato di proposito, l’errore è in rosso:',
};

/** The three kinds of finding and the score, the same for every species. */
export const SCORE_RULES: readonly string[] = [
  'Gli errori sono violazioni delle regole: ogni errore toglie 38 punti.',
  'I suggerimenti sono questioni di stile: ognuno toglie 4 punti. Lo stesso suggerimento ripetuto nella stessa battuta si paga una volta sola.',
  'Le osservazioni dicono cosa pensava Fux di una scelta che accetta (per esempio due quinte salvate da un salto): non cambiano il punteggio.',
  'Se le terze e le seste sono meno della metà degli intervalli, o il moto contrario e obliquo (insieme) è meno del 40%, si perdono fino a 15 punti ciascuno, in proporzione.',
  'Si supera l’esercizio con almeno 60 punti su 100: un solo errore da solo si passa, un errore più un suggerimento no.',
];

export const THEORY_IT: Readonly<Record<Species, SpeciesTheory>> = {
  1: {
    title: 'Prima specie',
    summary: 'Nota contro nota: una semibreve del contrappunto per ogni semibreve del canto fermo.',
    sections: [
      {
        heading: 'Forma dell’esercizio',
        items: [
          'Il contrappunto ha una semibreve per ogni nota del canto fermo.',
        ],
      },
      {
        heading: 'Errori',
        items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Le due voci devono essere sempre consonanti: terza, sesta, quinta, ottava o unisono. La quarta è dissonante.',
            ],
          },
          {
            heading: 'Inizio, fine e cadenza',
            items: [
              'La prima nota deve formare un unisono, una quinta o un’ottava con il canto fermo; la quinta non è ammessa con il contrappunto sotto.',
              'L’ultima battuta deve avere la finale in entrambe le voci, all’unisono o all’ottava.',
              'Nella cadenza una sesta maggiore deve aprirsi sull’ottava, o una terza minore chiudersi sull’unisono, con le voci per grado in moto contrario.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Le voci non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione.',
              'All’ottava non si deve arrivare con un salto del contrappunto, stringendo per moto contrario un intervallo più ampio.',
              'L’unisono non si deve raggiungere né lasciare con un salto del contrappunto.',
              'Le voci devono formare un unisono solo nella prima o nell’ultima battuta.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Non si devono usare salti aumentati o diminuiti, di settima, oltre l’ottava o di sesta maggiore.',
            ],
          },
        ],
      },
      {
        heading: 'Suggerimenti',
        items: [
          'Non ripetere la stessa nota.',
          'Non avere più di tre terze o seste di seguito.',
          'Dopo un salto di quarta o più tornare indietro per grado.',
          'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse).',
          'Non percorrere in una sola direzione un tritono.',
          'Toccare la nota più alta una volta sola.',
          'Non allontanare le voci oltre una decima.',
        ],
      },
      {
        heading: 'Osservazioni',
        items: [
          'È tollerato il salto di sesta minore discendente, che Fux usa di rado.',
          'Sono tollerati gli incroci tra le voci: Fux li consiglia quando giovano alla melodia.',
          'È tollerata l’“ottava battuta” (dalla decima all’ottava per grado in moto contrario).',
        ],
      },
    ],
  },
  2: {
    title: 'Seconda specie',
    summary:
      'Due minime del contrappunto contro ogni semibreve del canto fermo. La prima è sul tempo forte, la seconda sul debole. Si può cominciare con una pausa di minima; l’ultima battuta è una semibreve.',
    sections: [
      {
        heading: 'Forma dell’esercizio',
        items: [
          'Il contrappunto può cominciare con una pausa di minima.',
          'Ogni battuta ha due minime; l’ultima ha una semibreve.',
        ],
      },
      {
        heading: 'Errori',
        items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo le due voci devono essere consonanti.',
              'Sul secondo tempo una dissonanza è ammessa solo come nota di passaggio: la voce deve arrivarci e uscirne per grado, nella stessa direzione.',
            ],
          },
          {
            heading: 'Inizio, fine e cadenza',
            items: [
              'La prima nota deve formare un unisono, una quinta o un’ottava con il canto fermo; la quinta non è ammessa con il contrappunto sotto.',
              'L’ultima battuta deve avere la finale in entrambe le voci, all’unisono o all’ottava.',
              'La penultima battuta deve cominciare con una quinta, o con una sesta se la quinta della scala non è giusta.',
              'La cadenza deve cadere sul secondo tempo della penultima battuta.',
              'Nella cadenza una sesta maggiore deve aprirsi sull’ottava, o una terza minore chiudersi sull’unisono, con le voci per grado in moto contrario.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Le voci non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione.',
              'Non devono esserci due quinte o due ottave per moto retto sui primi tempi di due battute vicine, se non le separa un salto di quarta o più.',
              'Da un primo tempo al successivo non si deve arrivare a una quinta o a un’ottava per moto retto, se in mezzo non c’è un salto di quarta o più.',
              'Tranne che all’inizio e alla fine, non deve esserci un unisono sul primo tempo.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Non si devono usare salti aumentati o diminuiti, di settima, oltre l’ottava o di sesta maggiore.',
            ],
          },
        ],
      },
      {
        heading: 'Suggerimenti',
        items: [
          'Non avere lo stesso intervallo (terza o sesta) su più di tre primi tempi di seguito.',
          'Non ripetere la stessa nota.',
          'Cambiare direzione dopo un salto di quarta o più.',
          'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse).',
          'Non percorrere in una sola direzione un tritono.',
          'Toccare la nota più alta una volta sola.',
          'Non allontanare le voci oltre una decima.',
        ],
      },
      {
        heading: 'Osservazioni',
        items: [
          'È tollerato il salto di sesta minore discendente, che Fux usa di rado.',
          'Sono tollerati gli incroci tra le voci: Fux li consiglia quando giovano alla melodia.',
          'Sono tollerate due quinte o due ottave sui primi tempi separate da un salto di quarta o più (Fux, p. 58).',
          'È tollerato un unisono sul secondo tempo.',
        ],
      },
    ],
  },
  3: {
    title: 'Terza specie',
    summary:
      'Quattro semiminime del contrappunto contro ogni semibreve del canto fermo; si può cominciare con una pausa di semiminima; l’ultima battuta è una semibreve.',
    sections: [
      {
        heading: 'Forma dell’esercizio',
        items: [
          'Il contrappunto può cominciare con una pausa di semiminima.',
          'Ogni battuta ha quattro semiminime; l’ultima ha una semibreve.',
        ],
      },
      {
        heading: 'Errori',
        items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo le due voci devono essere consonanti.',
              'Sulla seconda e sulla quarta semiminima una dissonanza è ammessa solo come nota di passaggio, per grado nella stessa direzione; fa eccezione la cambiata (dopo una discesa di grado, un salto di terza in giù su una consonanza).',
              'La terza semiminima può essere dissonante solo come nota di passaggio tra due consonanze.',
            ],
          },
          {
            heading: 'Inizio, fine e cadenza',
            items: [
              'La prima nota deve formare un unisono, una quinta o un’ottava con il canto fermo; la quinta non è ammessa con il contrappunto sotto.',
              'L’ultima battuta deve avere la finale in entrambe le voci, all’unisono o all’ottava.',
              'La cadenza deve cadere sull’ultima semiminima della penultima battuta.',
              'Nella cadenza una sesta maggiore deve aprirsi sull’ottava, o una terza minore chiudersi sull’unisono, con le voci per grado in moto contrario.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Le voci non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione.',
              'Tranne che all’inizio e alla fine, non deve esserci un unisono sul primo tempo.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Non si devono usare salti aumentati o diminuiti, di settima, oltre l’ottava o di sesta maggiore.',
            ],
          },
        ],
      },
      {
        heading: 'Suggerimenti',
        items: [
          'Non avere lo stesso intervallo (terza o sesta) su più di tre primi tempi di seguito.',
          'Non ripetere la stessa nota.',
          'Evitare la dissonanza di volta inferiore sulla seconda o quarta semiminima: Fux la scrive di rado.',
          'Cambiare direzione dopo un salto di quarta o più.',
          'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse).',
          'Non percorrere in una sola direzione un tritono.',
          'Toccare la nota più alta una volta sola.',
          'Non allontanare le voci oltre una decima.',
        ],
      },
      {
        heading: 'Osservazioni',
        items: [
          'È tollerato il salto di sesta minore discendente, che Fux usa di rado.',
          'Sono tollerati gli incroci tra le voci: Fux li consiglia quando giovano alla melodia.',
          'Sono tollerate quinte o ottave sui primi tempi di due battute vicine.',
          'È tollerato un unisono fuori dal primo tempo.',
        ],
      },
    ],
  },
  4: {
    title: 'Quarta specie',
    summary:
      'Sincope: due minime contro ogni semibreve; la seconda minima è legata sul tempo forte della battuta dopo, dove è possibile. Si può cominciare con una pausa di minima; l’ultima battuta è una semibreve, non legata.',
    sections: [
      {
        heading: 'Forma dell’esercizio',
        items: [
          'Il contrappunto può cominciare con una pausa di minima.',
          'Ogni battuta ha due minime, e la seconda si lega alla battuta seguente.',
          'Nell’ultima battuta c’è una semibreve, a cui non si lega.',
        ],
      },
      {
        heading: 'Errori',
        items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo una dissonanza deve essere un ritardo di seconda, quarta o settima, legato dalla battuta precedente e risolto scendendo di grado su una consonanza.',
              'Il secondo tempo deve essere consonante; solo dove la sincope è interrotta può essere una nota di passaggio.',
            ],
          },
          {
            heading: 'Inizio, fine e cadenza',
            items: [
              'La prima nota deve formare un unisono, una quinta o un’ottava con il canto fermo; la quinta non è ammessa con il contrappunto sotto.',
              'L’ultima battuta deve avere la finale in entrambe le voci, all’unisono o all’ottava.',
              'La cadenza deve cadere sul secondo tempo della penultima battuta.',
              'Nella cadenza una sesta maggiore deve aprirsi sull’ottava, o una terza minore chiudersi sull’unisono, con le voci per grado in moto contrario.',
              'Quando il canto fermo scende dal 2° grado alla finale, la penultima battuta deve avere il ritardo dissonante che porta alla cadenza (7-6 sopra, 2-3 sotto), se la nota legata si può preparare.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Le voci non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione.',
              'Non devono esserci due ottave o due unisoni per moto retto sui secondi tempi di due battute vicine, se la nota legata tra loro è dissonante (ritardi 9-8 e 2-1 di seguito).',
              'Tranne che all’inizio e alla fine, non deve esserci un unisono sul primo tempo.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Non si devono usare salti aumentati o diminuiti, di settima, oltre l’ottava o di sesta maggiore.',
            ],
          },
        ],
      },
      {
        heading: 'Suggerimenti',
        items: [
          'Evitare il ritardo di settima con il contrappunto sotto.',
          'Legare ogni volta che la nota tenuta sarebbe consonante.',
          'Non ripetere la stessa nota.',
          'Cambiare direzione dopo un salto di quarta o più.',
          'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse).',
          'Non percorrere in una sola direzione un tritono.',
          'Toccare la nota più alta una volta sola.',
          'Non allontanare le voci oltre una decima.',
        ],
      },
      {
        heading: 'Osservazioni',
        items: [
          'Sono tollerate due quinte per moto retto sui secondi tempi di due battute vicine con una legatura in mezzo, e due ottave se la nota legata è consonante.',
          'È tollerato il salto di sesta minore discendente, che Fux usa di rado.',
          'Sono tollerati gli incroci tra le voci: Fux li consiglia quando giovano alla melodia.',
          'Sono tollerate due quinte o due ottave sui secondi tempi separate da un salto di quarta o più.',
          'È tollerato un unisono sul secondo tempo.',
        ],
      },
    ],
  },
  5: {
    title: 'Quinta specie',
    summary:
      'Contrappunto fiorito: Fux dice che non serve nulla di nuovo “se non la concinnità della melodia”. Valgono le regole delle specie 2-4, applicate secondo il posto nella battuta.',
    sections: [
      {
        heading: 'Forma dell’esercizio',
        items: [
          'Il contrappunto può cominciare con una pausa di minima o di semiminima.',
          'Ogni battuta ha una semibreve; due minime; una minima e due semiminime; due semiminime e una minima; oppure quattro semiminime.',
          'La seconda o la quarta semiminima può essere divisa in due crome.',
          'Si lega oltre la stanghetta solo da una minima sul secondo tempo alla minima o alla semiminima seguente, mai nell’ultima battuta.',
          'L’ultima battuta è una semibreve.',
        ],
      },
      {
        heading: 'Errori',
        items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo una dissonanza deve essere un ritardo di seconda, quarta o settima, legato dalla battuta precedente e risolto scendendo di grado su una consonanza.',
              'Fuori dal primo tempo una dissonanza è ammessa solo come nota di passaggio tra due consonanze, nella cambiata o come croma di volta inferiore; una nota legata in avanti deve essere consonante.',
              'Se la nota legata è una semiminima, il ritardo può risolvere anche dopo una semiminima consonante, sulla metà della battuta.',
            ],
          },
          {
            heading: 'Inizio, fine e cadenza',
            items: [
              'La prima nota deve formare un unisono, una quinta o un’ottava con il canto fermo; la quinta non è ammessa con il contrappunto sotto.',
              'L’ultima battuta deve avere la finale in entrambe le voci, all’unisono o all’ottava.',
              'Nella cadenza una sesta maggiore deve aprirsi sull’ottava, o una terza minore chiudersi sull’unisono, con le voci per grado in moto contrario.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Le voci non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione.',
              'Non devono esserci due quinte o due ottave per moto retto sui primi tempi di due battute vicine con meno di tre note in mezzo (se la seconda non è legata), né due ottave tra due note che preparano legature vicine, se la nota legata è dissonante.',
              'Tranne che all’inizio e alla fine, non deve esserci un unisono sul primo tempo.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Non si devono usare salti aumentati o diminuiti, di settima, oltre l’ottava o di sesta maggiore.',
            ],
          },
        ],
      },
      {
        heading: 'Suggerimenti',
        items: [
          'Evitare il ritardo di settima con il contrappunto sotto.',
          'Non far seguire a due semiminime una minima non legata: la linea zoppica.',
          'Non ripetere la stessa figura di battuta per più di tre battute.',
          'Non ripetere la stessa nota.',
          'Preparare la cadenza con il ritardo dissonante nella penultima battuta (7-6 sopra, 2-3 sotto), come in tutti gli esempi di Fux.',
          'Evitare la dissonanza di volta inferiore sulla seconda o quarta semiminima: Fux la scrive di rado.',
          'Cambiare direzione dopo un salto di quarta o più.',
          'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse).',
          'Non percorrere in una sola direzione un tritono.',
          'Toccare la nota più alta una volta sola.',
          'Non allontanare le voci oltre una decima.',
        ],
      },
      {
        heading: 'Osservazioni',
        items: [
          'Sono tollerate due quinte per moto retto sui secondi tempi di due battute vicine con una legatura in mezzo, e due ottave se la nota legata è consonante.',
          'È tollerato il salto di sesta minore discendente, che Fux usa di rado.',
          'Sono tollerati gli incroci tra le voci: Fux li consiglia quando giovano alla melodia.',
          'Sono tollerate due quinte o due ottave sui primi tempi separate da un salto di quarta o più (Fux, p. 58).',
          'Sono tollerate quinte o ottave sui primi tempi di due battute vicine, con almeno tre note in mezzo.',
          'È tollerato un unisono fuori dal primo tempo.',
        ],
      },
    ],
  },
};

/**
 * First species in three and four voices (Fux, pp. 81-88). Fux is looser with more parts ("need not
 * be observed so rigorously", p. 86), so several things that are errors in two voices are only
 * suggestions here. The text follows `rules/multivoice.ts` and CLAUDE.md.
 */
export const THEORY_MULTI_IT: SpeciesTheory = {
  title: 'Prima specie a tre e quattro voci',
  summary:
    'Nota contro nota in tutte le voci. Una voce canta il canto fermo (può essere qualsiasi voce): le altre si scrivono contro di essa. Fux è meno rigoroso che a due voci, ma la correzione resta quella della prima specie per ogni coppia di voci.',
  sections: [
    {
      heading: 'Forma dell’esercizio',
      items: [
        'Ogni voce ha una semibreve per ogni nota del canto fermo.',
      ],
    },
    {
      heading: 'Errori',
      items: [],
        groups: [
          {
            heading: 'Accordi',
            items: [
              'Ogni voce deve essere consonante con il basso; contro il basso la quarta è una dissonanza.',
              'Tra due voci superiori sono ammesse anche la quarta e la quinta diminuita, perché le consonanze si contano dal basso.',
              'Il primo accordo deve avere la finale al basso e, nelle altre voci, unisono, terza, quinta o ottava.',
              'L’ultimo accordo deve avere la finale al basso; la voce più alta deve essere all’ottava o all’unisono, le altre all’unisono, alla quinta o all’ottava; non deve esserci la terza minore.',
              'Nella cadenza due voci devono fare sesta maggiore e ottava, o terza minore e unisono, per grado in moto contrario; il basso può essere una di queste o andare dal 5° grado alla finale.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Due voci qualsiasi non devono procedere per quinte, ottave o unisoni paralleli.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Non si devono usare salti aumentati o diminuiti, di settima, oltre l’ottava o di sesta maggiore.',
            ],
          },
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Evitare di arrivare a una quinta o a un’ottava per moto retto.',
        'Dare a ogni accordo interno la terza e la quinta (o la sesta) sul basso.',
        'Non allontanare due voci vicine oltre una dodicesima.',
        'Evitare l’unisono nel mezzo dell’esercizio.',
        'Evitare la terza maggiore nell’ultimo accordo.',
        'Non ripetere la stessa nota.',
        'Dopo un salto di quarta o più tornare indietro per grado.',
        'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse).',
        'Non percorrere in una sola direzione un tritono.',
        'Toccare la nota più alta una volta sola.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'È tollerato che le voci in semibrevi sotto la più alta ripetano note, saltino e tocchino più volte la nota più alta.',
        'È tollerato il salto di sesta minore discendente, che Fux usa di rado.',
        'Sono tollerati gli incroci tra le voci: Fux li consiglia quando giovano alla melodia.',
        'È tollerato il moto da perfetta a perfetta con il basso nell’ultimo movimento di una cadenza corretta (Fux, p. 86).',
      ],
    },
    { heading: 'Punteggio', items: ['La proporzione di terze e seste e quella di moto contrario e obliquo si contano tra le voci estreme.'] },
  ],
};

/** Second species in three and four voices: Fux's model, one voice in minims over the others in semibreves. */
export const THEORY_MULTI_SPECIES2_IT: SpeciesTheory = {
  title: 'Seconda specie a tre e quattro voci',
  summary:
    'Come fa Fux (pp. 94-100), una sola voce, la voce attiva, canta due minime per ogni nota del canto fermo; le altre voci restano in semibreve, in prima specie. Puoi scegliere quale voce è quella attiva. Le regole complete della seconda specie valgono per la voce attiva rispetto alle voci estreme; con le altre voci si controlla l’armonia.',
  sections: [
    {
      heading: 'Forma dell’esercizio',
      items: [
        'Una sola voce segue la specie; le altre sono in semibrevi.',
        'La voce della specie può cominciare con una pausa di minima.',
        'Ogni battuta ha due minime; l’ultima ha una semibreve.',
        'Si può legare solo dalla terzultima alla penultima battuta, dove il primo tempo può allora essere un ritardo.',
        'L’accordo di ogni battuta si giudica sulla nota del primo tempo, nella penultima sulla nota di cadenza.',
      ],
    },
    {
      heading: 'Errori',
      items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo la voce della specie deve essere consonante con tutte le altre (tra due voci superiori valgono anche la quarta e la quinta diminuita).',
              'Sul secondo tempo una dissonanza è ammessa solo come nota di passaggio: la voce deve arrivarci e uscirne per grado, nella stessa direzione.',
            ],
          },
          {
            heading: 'Accordi',
            items: [
              'Ogni voce deve essere consonante con il basso; contro il basso la quarta è una dissonanza.',
              'Tra due voci superiori sono ammesse anche la quarta e la quinta diminuita, perché le consonanze si contano dal basso.',
              'Il primo accordo deve avere la finale al basso e, nelle altre voci, unisono, terza, quinta o ottava.',
              'L’ultimo accordo deve avere la finale al basso; la voce più alta deve essere all’ottava o all’unisono, le altre all’unisono, alla quinta o all’ottava; non deve esserci la terza minore.',
              'Nella cadenza due voci devono fare sesta maggiore e ottava, o terza minore e unisono, per grado in moto contrario; il basso può essere una di queste o andare dal 5° grado alla finale.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Due voci qualsiasi non devono procedere per quinte, ottave o unisoni paralleli.',
              'Non devono esserci due quinte o due ottave per moto retto sui primi tempi di due battute vicine, se non le separa un salto di quarta o più.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Non si devono usare salti aumentati o diminuiti, di settima, oltre l’ottava o di sesta maggiore.',
            ],
          },
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Evitare di arrivare a una quinta o a un’ottava per moto retto.',
        'Dare a ogni accordo interno la terza e la quinta (o la sesta) sul basso. Contano tutte le note che la voce della specie canta nella battuta.',
        'Non allontanare due voci vicine oltre una dodicesima.',
        'Evitare l’unisono nel mezzo dell’esercizio.',
        'Evitare la terza maggiore nell’ultimo accordo.',
        'Non ripetere la stessa nota.',
        'Cambiare direzione dopo un salto di quarta o più.',
        'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse).',
        'Non percorrere in una sola direzione un tritono.',
        'Toccare la nota più alta una volta sola.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'È tollerato che le voci in semibrevi sotto la più alta ripetano note, saltino e tocchino più volte la nota più alta.',
        'È tollerato il salto di sesta minore discendente, che Fux usa di rado.',
        'Sono tollerati gli incroci tra le voci: Fux li consiglia quando giovano alla melodia.',
        'Sono tollerate due quinte o due ottave sui primi tempi separate da un salto di quarta o più (Fux, p. 58).',
        'È tollerato salvare due quinte o due ottave sui primi tempi con un salto di terza (Fux, p. 94).',
        'È tollerato un unisono sul secondo tempo.',
        'È tollerato il moto da perfetta a perfetta con il basso nell’ultimo movimento di una cadenza corretta (Fux, p. 86).',
      ],
    },
    { heading: 'Punteggio', items: ['La proporzione di terze e seste e quella di moto contrario e obliquo si contano tra le voci estreme.'] },
  ],
};

/** Third species in three and four voices: Fux's model, one voice in crotchets over the others in semibreves. */
export const THEORY_MULTI_SPECIES3_IT: SpeciesTheory = {
  title: 'Terza specie a tre e quattro voci',
  summary:
    'Come fa Fux (pp. 100-110), una sola voce, la voce attiva, canta quattro semiminime per ogni nota del canto fermo; le altre voci restano in semibreve, in prima specie. Puoi scegliere quale voce è quella attiva. Le regole della terza specie valgono per la voce attiva rispetto alle voci estreme; con le altre voci si controlla l’armonia.',
  sections: [
    {
      heading: 'Forma dell’esercizio',
      items: [
        'Una sola voce segue la specie; le altre sono in semibrevi.',
        'La voce della specie può cominciare con una pausa di semiminima.',
        'Ogni battuta ha quattro semiminime; l’ultima ha una semibreve.',
        'L’accordo di ogni battuta si giudica sulla nota del primo tempo, nella penultima sulla nota di cadenza.',
      ],
    },
    {
      heading: 'Errori',
      items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo la voce della specie deve essere consonante con tutte le altre (tra due voci superiori valgono anche la quarta e la quinta diminuita).',
              'Sulla seconda e sulla quarta semiminima una dissonanza è ammessa solo come nota di passaggio, per grado nella stessa direzione; fa eccezione la cambiata (dopo una discesa di grado, un salto di terza in giù su una consonanza).',
              'La terza semiminima può essere dissonante solo come nota di passaggio tra due consonanze.',
            ],
          },
          {
            heading: 'Accordi',
            items: [
              'Ogni voce deve essere consonante con il basso; contro il basso la quarta è una dissonanza.',
              'Tra due voci superiori sono ammesse anche la quarta e la quinta diminuita, perché le consonanze si contano dal basso.',
              'Il primo accordo deve avere la finale al basso e, nelle altre voci, unisono, terza, quinta o ottava.',
              'L’ultimo accordo deve avere la finale al basso; la voce più alta deve essere all’ottava o all’unisono, le altre all’unisono, alla quinta o all’ottava; non deve esserci la terza minore.',
              'Nella cadenza due voci devono fare sesta maggiore e ottava, o terza minore e unisono, per grado in moto contrario; il basso può essere una di queste o andare dal 5° grado alla finale.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Due voci qualsiasi non devono procedere per quinte, ottave o unisoni paralleli.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Non si devono usare salti aumentati o diminuiti, di settima, oltre l’ottava o di sesta maggiore.',
            ],
          },
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Evitare di arrivare a una quinta o a un’ottava per moto retto.',
        'Dare a ogni accordo interno la terza e la quinta (o la sesta) sul basso. Contano tutte le note che la voce della specie canta nella battuta.',
        'Non allontanare due voci vicine oltre una dodicesima.',
        'Evitare l’unisono nel mezzo dell’esercizio.',
        'Evitare la terza maggiore nell’ultimo accordo.',
        'Non ripetere la stessa nota.',
        'Evitare la dissonanza di volta inferiore sulla seconda o quarta semiminima: Fux la scrive di rado.',
        'Cambiare direzione dopo un salto di quarta o più.',
        'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse).',
        'Non percorrere in una sola direzione un tritono.',
        'Toccare la nota più alta una volta sola.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'È tollerato che le voci in semibrevi sotto la più alta ripetano note, saltino e tocchino più volte la nota più alta.',
        'È tollerato il salto di sesta minore discendente, che Fux usa di rado.',
        'Sono tollerati gli incroci tra le voci: Fux li consiglia quando giovano alla melodia.',
        'Sono tollerate quinte o ottave sui primi tempi di due battute vicine.',
        'È tollerato un unisono fuori dal primo tempo.',
        'È tollerato il moto da perfetta a perfetta con il basso nell’ultimo movimento di una cadenza corretta (Fux, p. 86).',
      ],
    },
    { heading: 'Punteggio', items: ['La proporzione di terze e seste e quella di moto contrario e obliquo si contano tra le voci estreme.'] },
  ],
};

/** Fourth species in three and four voices: Fux's model, one voice in syncopes over the others in semibreves. */
export const THEORY_MULTI_SPECIES4_IT: SpeciesTheory = {
  title: 'Quarta specie a tre e quattro voci',
  summary:
    'Come fa Fux (pp. 110-125), una sola voce, la voce attiva, sincopa: la seconda minima di ogni battuta è legata alla prima della successiva; le altre voci restano in semibreve, in prima specie. Puoi scegliere quale voce è quella attiva. Le regole della quarta specie valgono per la voce attiva rispetto alle voci estreme; con le altre voci si controlla l’armonia.',
  sections: [
    {
      heading: 'Forma dell’esercizio',
      items: [
        'Una sola voce segue la specie; le altre sono in semibrevi.',
        'La voce della specie può cominciare con una pausa di minima.',
        'Ogni battuta ha due minime, e la seconda si lega alla battuta seguente.',
        'Nell’ultima battuta c’è una semibreve, a cui non si lega.',
        'L’accordo di ogni battuta si giudica sulla nota battuta sul secondo tempo (nella prima battuta sulla prima nota).',
      ],
    },
    {
      heading: 'Errori',
      items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo una dissonanza deve essere un ritardo di seconda, quarta o settima, legato dalla battuta precedente e risolto scendendo di grado su una consonanza.',
              'Il secondo tempo deve essere consonante; solo dove la sincope è interrotta può essere una nota di passaggio.',
              'La nota che prepara una legatura può essere dissonante con il basso, se il basso resta fermo.',
            ],
          },
          {
            heading: 'Accordi',
            items: [
              'Ogni voce deve essere consonante con il basso; contro il basso la quarta è una dissonanza.',
              'Tra due voci superiori sono ammesse anche la quarta e la quinta diminuita, perché le consonanze si contano dal basso.',
              'Il primo accordo deve avere la finale al basso e, nelle altre voci, unisono, terza, quinta o ottava.',
              'L’ultimo accordo deve avere la finale al basso; la voce più alta deve essere all’ottava o all’unisono, le altre all’unisono, alla quinta o all’ottava; non deve esserci la terza minore.',
              'Nella cadenza due voci devono fare sesta maggiore e ottava, o terza minore e unisono, per grado in moto contrario; il basso può essere una di queste o andare dal 5° grado alla finale.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Due voci qualsiasi non devono procedere per quinte, ottave o unisoni paralleli.',
              'Non devono esserci due ottave o due unisoni per moto retto sui secondi tempi di due battute vicine, se la nota legata tra loro è dissonante (ritardi 9-8 e 2-1 di seguito).',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Non si devono usare salti aumentati o diminuiti, di settima, oltre l’ottava o di sesta maggiore.',
            ],
          },
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Evitare di arrivare a una quinta o a un’ottava per moto retto.',
        'Non allontanare due voci vicine oltre una dodicesima.',
        'Evitare l’unisono nel mezzo dell’esercizio.',
        'Evitare la terza maggiore nell’ultimo accordo.',
        'Evitare il ritardo di settima con il contrappunto sotto.',
        'Legare ogni volta che la nota tenuta sarebbe consonante.',
        'Non ripetere la stessa nota.',
        'Cambiare direzione dopo un salto di quarta o più.',
        'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse).',
        'Non percorrere in una sola direzione un tritono.',
        'Toccare la nota più alta una volta sola.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'È tollerato che le voci in semibrevi sotto la più alta ripetano note, saltino e tocchino più volte la nota più alta.',
        'È tollerato un accordo senza terza o senza quinta: con le legature non sempre è possibile averle.',
        'Sono tollerate due quinte per moto retto sui secondi tempi di due battute vicine con una legatura in mezzo, e due ottave se la nota legata è consonante.',
        'È tollerato il salto di sesta minore discendente, che Fux usa di rado.',
        'Sono tollerati gli incroci tra le voci: Fux li consiglia quando giovano alla melodia.',
        'Sono tollerate due quinte o due ottave sui secondi tempi separate da un salto di quarta o più.',
        'È tollerato un unisono sul secondo tempo.',
        'È tollerato il moto da perfetta a perfetta con il basso nell’ultimo movimento di una cadenza corretta (Fux, p. 86).',
      ],
    },
    { heading: 'Punteggio', items: ['La proporzione di terze e seste e quella di moto contrario e obliquo si contano tra le voci estreme.'] },
  ],
};

/** Fifth species in three and four voices: Fux's model, one voice in florid counterpoint over the others in semibreves. */
export const THEORY_MULTI_SPECIES5_IT: SpeciesTheory = {
  title: 'Quinta specie a tre e quattro voci',
  summary:
    'Come fa Fux (pp. 125-136), una sola voce, la voce attiva, canta in modo fiorito (semibreve, minime, semiminime, crome e legature); le altre voci restano in semibreve, in prima specie. Puoi scegliere quale voce è quella attiva e, come a due voci, scegli tu il valore delle note. Le regole valgono per la voce attiva rispetto alle voci estreme; con le altre voci si controlla l’armonia.',
  sections: [
    {
      heading: 'Forma dell’esercizio',
      items: [
        'Una sola voce segue la specie; le altre sono in semibrevi.',
        'La voce della specie può cominciare con una pausa di minima o di semiminima.',
        'Ogni battuta ha una semibreve; due minime; una minima e due semiminime; due semiminime e una minima; oppure quattro semiminime.',
        'La seconda o la quarta semiminima può essere divisa in due crome.',
        'Si lega oltre la stanghetta solo da una minima sul secondo tempo alla minima o alla semiminima seguente, mai nell’ultima battuta.',
        'L’ultima battuta è una semibreve.',
        'L’accordo di ogni battuta si giudica sulla prima nota battuta, nella penultima sull’ultima.',
      ],
    },
    {
      heading: 'Errori',
      items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo una dissonanza deve essere un ritardo di seconda, quarta o settima, legato dalla battuta precedente e risolto scendendo di grado su una consonanza.',
              'Fuori dal primo tempo una dissonanza è ammessa solo come nota di passaggio tra due consonanze, nella cambiata o come croma di volta inferiore; una nota legata in avanti deve essere consonante.',
              'Se la nota legata è una semiminima, il ritardo può risolvere anche dopo una semiminima consonante, sulla metà della battuta.',
            ],
          },
          {
            heading: 'Accordi',
            items: [
              'Ogni voce deve essere consonante con il basso; contro il basso la quarta è una dissonanza.',
              'Tra due voci superiori sono ammesse anche la quarta e la quinta diminuita, perché le consonanze si contano dal basso.',
              'Il primo accordo deve avere la finale al basso e, nelle altre voci, unisono, terza, quinta o ottava.',
              'L’ultimo accordo deve avere la finale al basso; la voce più alta deve essere all’ottava o all’unisono, le altre all’unisono, alla quinta o all’ottava; non deve esserci la terza minore.',
              'Nella cadenza due voci devono fare sesta maggiore e ottava, o terza minore e unisono, per grado in moto contrario; il basso può essere una di queste o andare dal 5° grado alla finale.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Due voci qualsiasi non devono procedere per quinte, ottave o unisoni paralleli.',
              'Non devono esserci due quinte o due ottave per moto retto sui primi tempi di due battute vicine con meno di tre note in mezzo (se la seconda non è legata), né due ottave tra due note che preparano legature vicine, se la nota legata è dissonante.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Non si devono usare salti aumentati o diminuiti, di settima, oltre l’ottava o di sesta maggiore.',
            ],
          },
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Evitare di arrivare a una quinta o a un’ottava per moto retto.',
        'Dare a ogni accordo interno la terza e la quinta (o la sesta) sul basso. Contano tutte le note che la voce della specie canta nella battuta.',
        'Non allontanare due voci vicine oltre una dodicesima.',
        'Evitare l’unisono nel mezzo dell’esercizio.',
        'Evitare la terza maggiore nell’ultimo accordo.',
        'Evitare il ritardo di settima con il contrappunto sotto.',
        'Non far seguire a due semiminime una minima non legata: la linea zoppica.',
        'Non ripetere la stessa figura di battuta per più di tre battute.',
        'Non ripetere la stessa nota.',
        'Evitare la dissonanza di volta inferiore sulla seconda o quarta semiminima: Fux la scrive di rado.',
        'Cambiare direzione dopo un salto di quarta o più.',
        'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse).',
        'Non percorrere in una sola direzione un tritono.',
        'Toccare la nota più alta una volta sola.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'È tollerato che le voci in semibrevi sotto la più alta ripetano note, saltino e tocchino più volte la nota più alta.',
        'Sono tollerate due quinte per moto retto sui secondi tempi di due battute vicine con una legatura in mezzo, e due ottave se la nota legata è consonante.',
        'È tollerato il salto di sesta minore discendente, che Fux usa di rado.',
        'Sono tollerati gli incroci tra le voci: Fux li consiglia quando giovano alla melodia.',
        'Sono tollerate due quinte o due ottave sui primi tempi separate da un salto di quarta o più (Fux, p. 58).',
        'Sono tollerate quinte o ottave sui primi tempi di due battute vicine, con almeno tre note in mezzo.',
        'È tollerato un unisono fuori dal primo tempo.',
        'È tollerato il moto da perfetta a perfetta con il basso nell’ultimo movimento di una cadenza corretta (Fux, p. 86).',
      ],
    },
    { heading: 'Punteggio', items: ['La proporzione di terze e seste e quella di moto contrario e obliquo si contano tra le voci estreme.'] },
  ],
};

/* The rules of Armonia (after Dubois' treatise on harmony), without the decorations. */
const HARMONY_SHAPE: readonly string[] = [
  'Una voce (la melodia) è data; le altre tre si scrivono.',
  'Si scrive un accordo per ogni movimento: in 4/4 il primo e il terzo tempo sono forti, in 3/4 solo il primo.',
  'Una nota scritta può durare uno o più movimenti della battuta: semiminima, minima, minima puntata e, in 4/4, semibreve. L’accordo può cambiare mentre la nota resta ferma.',
  'L’esercizio può cominciare con un levare: una battuta incompleta, che vale 0; la prima battuta intera è la 1.',
  'Le melodie dei corali e dei lieder sono semplificate: si tiene la nota che suona su ogni movimento.',
  'L’ultima battuta è un solo accordo.',
];
const HARMONY_ERRORS: readonly { heading: string; items: readonly string[] }[] = [
  {
    heading: 'Accordi',
    items: [
      'Le note di ogni movimento devono formare un accordo della tonalità: una triade dei gradi, una settima o la nona di dominante, della tonalità o di un tono vicino (vedi sopra). Il minore usa la sesta e la settima alzate (V, vii°, IV).',
      'La terza dell’accordo non deve mancare.',
      'La sensibile non deve essere raddoppiata (negli accordi di dominante e di settimo grado).',
      'La triade di settimo grado (vii°) non deve stare in stato fondamentale: è ammessa solo in primo rivolto.',
      'Le voci non devono incrociarsi.',
      'Soprano e contralto, e contralto e tenore, non devono distare più di un’ottava.',
    ],
  },
  {
    heading: 'Inizio, fine e cadenza',
    items: [
      'L’ultimo accordo deve essere la tonica, preceduto dalla dominante; dal IV solo se la cadenza perfetta è già avvenuta (cadenza plagale).',
    ],
  },
  {
    heading: 'Moto tra le voci',
    items: [
      'Due voci qualsiasi non devono procedere per quinte, ottave o unisoni consecutivi, né per moto retto né per moto contrario.',
      'Una quinta giusta non deve essere seguita da una quinta diminuita, tranne tra contralto e tenore; con un accordo di settima è ammessa anche tra altre voci, mai tra le estreme.',
      'Una quinta non deve essere raggiunta per moto retto. È ammesso se la voce superiore procede per grado (tra le voci estreme, di semitono, o di tono sul I e sul V), se una delle due note era già nell’accordo precedente (non tra le voci estreme), o se si arriva a un primo rivolto.',
      'Un’ottava tra le voci estreme non deve essere raggiunta per moto retto, tranne quando il soprano sale o scende di semitono su un grado buono; tra le altre voci è ammesso se la voce superiore procede per grado.',
      'La sensibile deve salire alla tonica quando l’accordo seguente contiene la tonica.',
      'Nella successione V-IV in stato fondamentale la sensibile non deve essere al soprano.',
    ],
  },
  {
    heading: 'Passaggi ad altri toni',
    items: [
      'La dominante di un altro tono deve andare al suo accordo di tonica, a un accordo che contenga quella tonica, o a un’altra dominante; un accordo estraneo che non porta da nessuna parte è un errore.',
      'La sensibile del nuovo tono deve salire alla sua tonica.',
      'Il semitono cromatico deve essere cantato da una sola voce: la stessa nota, naturale e alterata, non deve passare da una voce a un’altra (falsa relazione).',
      'Dopo un semitono cromatico discendente la voce deve scendere ancora di grado o restare ferma.',
      'Tra due toni diversi non devono seguirsi: il secondo o quarto grado di un tono e il terzo dell’altro; due accordi minori, il secondo un tono sopra; un accordo maggiore e uno minore un semitono sotto.',
    ],
  },
  {
    heading: 'Accordi alterati e pedale',
    items: [
      'La nota alterata non deve saltare: quella alzata sale di grado, quella abbassata scende, oppure resta ferma o si muove di semitono cromatico.',
      'La nota alterata non deve essere raggiunta con un intervallo aumentato o diminuito.',
      'Tra la nota alterata e la sensibile (quinta abbassata) o la settima (quinta alzata) non deve esserci una terza diminuita: usare la sesta aumentata.',
      'Le quinte tra l’accordo di sesta aumentata e quello di dominante non devono coinvolgere il soprano.',
      'Il pedale deve finire su un accordo che contiene la nota tenuta; può finire su un altro solo se la contiene l’accordo seguente e la voce si muove di grado.',
      'In una voce superiore o interna, il pedale non deve essere estraneo a più di due accordi di fila.',
      'Una voce a un semitono dal pedale deve allontanarsene di grado.',
    ],
  },
  {
    heading: 'Settime e none',
    items: [
      'La settima su un grado diverso dalla dominante deve essere preparata: la stessa nota nell’accordo precedente, nella stessa voce. L’esercizio non può quindi cominciare con uno di questi accordi.',
      'La settima e la nona devono scendere di grado nell’accordo seguente, o restare ferme se ne fanno parte; la nota su cui scendono non deve essere raddoppiata per moto retto.',
      'La settima e la nona non devono essere raddoppiate, a meno che facciano parte dell’accordo seguente e in una delle due voci restino ferme.',
      'In un accordo di settima può mancare solo la quinta.',
      'La settima della dominante non deve essere raggiunta per moto retto insieme alla fondamentale, se nessuna delle due note era già presente.',
      'La nona deve stare almeno una nona sopra la fondamentale. La nona maggiore deve stare anche almeno una settima sopra la sensibile; può essere al basso solo senza la fondamentale e se è preparata.',
      'La nona e la fondamentale non devono venire da un’ottava (a meno che la fondamentale resti ferma), né essere raggiunte per moto retto; per moto retto è ammesso solo in stato fondamentale, se la voce superiore procede per grado.',
      'Nel secondo rivolto di una settima (4/3) con una quarta giusta sul basso, i due accordi devono avere almeno una nota in comune.',
      'Soprano e basso non devono restare fermi insieme quando un accordo di settima da preparare arriva su un movimento forte, tranne con il secondo rivolto.',
      'Dalla settima di secondo grado in primo rivolto alla quarta e sesta di tonica, la fondamentale del primo accordo non deve scendere sulla quarta del secondo.',
      'La quinta diminuita della settima diminuita non deve essere seguita da una quinta giusta, tranne tra contralto e tenore.',
    ],
  },
  {
    heading: 'Quarta e sesta',
    items: [
      'L’accordo di quarta e sesta deve stare sul I, IV o V grado.',
      'La quarta deve essere preparata: una delle due note che la formano deve essere già nell’accordo precedente, nella stessa voce. Non serve per la tonica in quarta e sesta su un movimento forte.',
      'La quarta deve essere risolta: una delle due note deve restare o muoversi di semitono; nella cadenza scende sulla sensibile.',
      'Il basso deve arrivare e proseguire per grado, o restare fermo (non serve all’attacco della cadenza).',
      'Due accordi di quarta e sesta non devono seguirsi.',
    ],
  },
  {
    heading: 'Melodia',
    items: [
      'Le voci scritte non devono saltare oltre l’ottava, di settima, di sesta maggiore, di tritono, o di un intervallo aumentato o diminuito.',
      'Due salti nella stessa direzione non devono formare una settima o una nona, a meno che la nota di mezzo sia più lunga.',
    ],
  },
];
const HARMONY_SUGGESTIONS: readonly string[] = [
  'Non raddoppiare la terza di un accordo maggiore, tranne quando è un grado buono (I, IV, V) o tra il soprano e una voce interna.',
  'Non raddoppiare la quinta dell’accordo di secondo grado nel minore, e usare questo accordo in stato fondamentale solo prima del V o del IV.',
  'Evitare il terzo grado in stato fondamentale raggiunto per grado al basso, o dopo la tonica su un movimento forte.',
  'Evitare di muovere tutte e quattro le voci nella stessa direzione.',
  'Evitare l’unisono tra le voci, tranne tra tenore e basso o di passaggio su un movimento debole.',
  'Non ripetere su un movimento forte un accordo appena arrivato sul movimento debole precedente.',
  'Chiudere con la tonica in stato fondamentale.',
  'Restare nell’estensione di ogni voce: soprano Do4–La5, contralto Sol3–Re5, tenore Do3–La4, basso Fa2–Re4.',
  'Evitare di far saltare contralto e tenore oltre la quinta.',
  'Non raddoppiare la nota alterata, né la stessa nota quando sta per essere alterata.',
  'Preparare la decima diminuita di un accordo con la quinta alzata, facendo venire la nota alterata dalla stessa nota non alterata.',
  'Evitare la quinta alzata al basso su un movimento forte.',
  'Tornare ogni tanto, durante un pedale, a un accordo che contiene la nota tenuta, e muovere soprattutto di grado il tenore che fa da vero basso.',
  'Cominciare con qualche accordo della tonalità, prima di passare a un altro tono.',
  'Confermare il nuovo tono con il suo accordo di dominante, prima di lasciarlo.',
  'Non raddoppiare la nota che si muove per semitono cromatico; se è raddoppiata, muovere le due voci per moto contrario.',
  'Preparare il semitono cromatico dal lato opposto: se scende, dalla nota sopra; se sale, dalla nota sotto.',
  'Evitare di lasciare un tono minore dal suo secondo grado.',
  'Evitare anche in primo rivolto le successioni tra due toni elencate negli errori.',
  'Preparare la quarta giusta nel secondo rivolto di una settima (4/3): la fondamentale o il basso già presenti nell’accordo precedente, nella stessa voce.',
  'Usare i rivolti della nona con la fondamentale solo se la fondamentale è già nell’accordo precedente e resta ferma in quello seguente.',
  'Evitare la nona di dominante subito prima dell’accordo finale: risolverla prima in V7.',
  'Se la settima si sposta dentro lo stesso accordo, evitare di farla salire sulla fondamentale.',
  'Dopo una quarta aumentata percorsa in due movimenti, continuare di grado nella stessa direzione.',
];
const HARMONY_REMARKS: readonly string[] = [
  'È tollerata, in V-VI maggiore, la sensibile di una voce interna che non sale, se la tonica è nella voce superiore.',
  'È tollerato il salto di quinta diminuita che scende sulla sensibile, o che poi si chiude per grado; nel minore, la quarta diminuita discendente nelle voci estreme e la seconda aumentata ascendente nelle voci interne.',
  'È tollerata, in alcuni casi, l’ottava raggiunta per moto retto: tra le voci estreme se il soprano scende di tono, tra le altre se la voce inferiore procede per grado salendo.',
  'È tollerata la falsa relazione quando la nota nuova è al basso.',
  'Sono tollerate le quinte tra l’accordo di sesta aumentata e quello di dominante se non vi partecipa il soprano; le migliori sono tra tenore e basso.',
  'È tollerato il salto del basso che lascia la nota abbassata dell’accordo di sesta aumentata.',
  'È tollerata la terza diminuita con la quinta abbassata, se la stessa voce viene dalla nota non alterata.',
  'È segnalato, senza togliere punti, il primo accordo estraneo a un pedale.',
  'È tollerata la settima o la nona che sparisce quando l’accordo di dominante ne diventa uno più semplice (V9–V7, V7–V).',
  'È tollerata la settima di dominante che sale di grado, quando il basso va dal secondo grado all’accordo di tonica in primo rivolto (V4/3–I6).',
  'È tollerato, con la nona senza fondamentale, raddoppiare per moto retto la nota su cui scende la nona.',
  'È tollerata, tra contralto e tenore, la quinta diminuita della settima diminuita seguita da una quinta giusta.',
  'È tollerata una quarta e sesta su un altro grado, di passaggio su un movimento debole.',
  'È tollerato che una voce superi la nota che la voce vicina ha appena lasciato.',
];
const HARMONY_SCORE = 'Come nel contrappunto (errore −38, suggerimento −4); il moto contrario tra le voci estreme sotto il 40% costa fino a −15. Le consonanze imperfette non contano.';

/** Armonia: four voices, one chord per beat, with decorations ("fioriture") inside the beats if the user writes them. */
export const THEORY_HARMONY_IT: SpeciesTheory = {
  title: 'Armonia a quattro voci',
  summary:
    'Una voce (soprano, contralto, tenore o basso) è data; le altre tre si scrivono, con un accordo per ogni movimento della battuta, in 4/4 o in 3/4. Ogni accordo è un accordo della tonalità (maggiore o minore), riconosciuto dalle note. Chi vuole può aggiungere le fioriture: note di passaggio, ritardi e simili. Le regole sono quelle del trattato di armonia di Théodore Dubois.',
  sections: [
    {
      heading: 'Gli accordi: quali si possono usare',
      items: [
        'Triadi: tre note sovrapposte per terze (fondamentale, terza e quinta) su un grado della scala. A quattro voci una nota si raddoppia, di solito la fondamentale.',
        'Settima di dominante (V7): la triade del V grado più una settima. In Do maggiore: Sol Si Re Fa.',
        'Nona di dominante (V9): V7 più una nona, maggiore nel modo maggiore (Sol Si Re Fa La) e minore nel minore. Ha cinque note: a quattro voci si toglie la quinta (il Re).',
        'Nona senza fondamentale, sulla sensibile: Si Re Fa La in maggiore (viiø7), Si Re Fa La♭ in minore (vii°7, settima diminuita). È molto più usata della nona completa.',
        'Settime sugli altri gradi. In maggiore: ii7, iii7, vi7, I7 e IV7. In minore: iiø7, iv7 e VI7. La più usata è quella del secondo grado, prima della dominante.',
        'Il maggiore può prendere in prestito dal minore dello stesso nome gli accordi con il sesto grado abbassato: iiø7, vii°7 e V♭9. Il minore non prende in prestito dal maggiore.',
        'Ogni accordo può avere al basso una nota diversa dalla fondamentale (rivolto). I numeri dopo il grado lo indicano: 6 e 6/4 per le triadi; 7, 6/5, 4/3 e 4/2 per le settime.',
        'I numeri romani compaiono sotto il rigo dopo “Correggi” e con la soluzione. Il pulsante “I–V” sopra il foglio li mostra anche mentre scrivi: ogni accordo ha il suo numero quando tutte e quattro le voci sono scritte. Maiuscolo vuol dire terza maggiore, minuscolo terza minore; “/V” vuol dire “nel tono del V grado”; “ped.” che l’accordo sta su un pedale; “?” che le quattro note non formano un accordo riconosciuto. Il numero può cambiare quando scrivi gli accordi vicini, perché il tono si capisce anche da quelli.',
      ],
    },
    {
      heading: 'Passare a un altro tono',
      items: [
        'La melodia data resta nella sua tonalità, ma gli accordi possono passare per qualche tempo a un tono vicino, cioè con al massimo un’alterazione in chiave di differenza. Da Do maggiore: Sol, Fa, La minore, Re minore, Mi minore. Da La minore: Do, Sol, Fa, Mi minore, Re minore.',
        'Non c’è niente da impostare: basta scrivere le alterazioni. L’app riconosce il tono dagli accordi.',
        'Come si fa: stabilire prima la tonalità iniziale; poi un accordo con la nota caratteristica del nuovo tono; poi il suo accordo di tonica. La nota caratteristica è quasi sempre la sensibile. Esempio da Do a Sol: Do, poi Re Fa♯ La, poi Sol.',
        'Lo stesso passaggio può durare due soli accordi: la dominante di un altro grado e quel grado, poi si torna a casa. È il caso più utile: Mi Sol♯ Si Re prima di La minore, La Do♯ Mi Sol prima di Re minore, Re Fa♯ La Do prima di Sol.',
        'Nell’analisi, dopo la barra c’è il grado di casa su cui si appoggia l’accordo: V7/V è la settima di dominante del quinto grado, V7/vi quella del sesto. In Do maggiore: Re Fa♯ La Do e Mi Sol♯ Si Re.',
        'Nota cromatica: quando Sol diventa Sol♯, lo stesso semitono deve cantarlo una sola voce. Se il Sol è in una voce e il Sol♯ arriva in un’altra, si sente una falsa relazione.',
        'Due settime di dominante possono seguirsi, anche di toni diversi: le note che di solito sono obbligate possono allora restare ferme o muoversi di un semitono cromatico; la sensibile può anche salire di un tono.',
        'L’esercizio finisce sempre nella tonalità di partenza, con la sua cadenza. Cambiare tono troppo spesso fa perdere il senso della tonalità: meglio poche volte e a proposito.',
      ],
    },
    {
      heading: 'Gli accordi dissonanti: come si trattano',
      items: [
        'La settima e la nona sono dissonanze: chiedono di muoversi. La regola di base è una sola: nell’accordo seguente scendono di grado, nella stessa voce. Esempio: in V7 di Do, il Fa scende al Mi.',
        'Possono anche restare ferme, se fanno parte dell’accordo seguente: risolveranno più tardi.',
        'Sulla dominante (V7, V9, viiø7, vii°7) la dissonanza è libera: si può attaccare senza prepararla.',
        'Su tutti gli altri gradi la settima va preparata: la stessa nota deve essere già nell’accordo precedente, nella stessa voce. In tre passi: la nota è consonante, resta ferma mentre l’accordo cambia sotto di lei, poi scende.',
        'Esempio in Do maggiore: il Do dell’accordo di I resta fermo su ii7 (Re Fa La Do), poi scende al Si dell’accordo di V.',
        'Nella risoluzione più naturale la fondamentale sale di quarta o scende di quinta: ii7–V, vi7–ii, I7–IV, V7–I. Gli altri accordi sono ammessi se la dissonanza si muove come detto sopra.',
      ],
    },
    {
      heading: 'Gli accordi alterati',
      items: [
        'Un accordo alterato è un accordo con la terza maggiore la cui quinta è alzata o abbassata di un semitono. Se cambia un’altra nota, nasce solo un accordo già noto, magari di un altro tono.',
        'Quinta alzata, segno +: soprattutto V e I del modo maggiore, anche con la settima o la nona. In Do: V+ è Sol Si Re♯, I+ è Do Mi Sol♯, V+7 è Sol Si Re♯ Fa. Si usano anche IV+ e, nel minore, III+. Il segno vii+ indica V+7 o V+9 senza la fondamentale.',
        'Quinta abbassata, segno ♭5: solo sulla dominante, con la settima o la nona (di rado senza). Quasi sempre è la dominante della dominante: in Do, l’accordo di Re con il La♭ (Re Fa♯ La♭ Do).',
        'L’accordo di sesta aumentata è proprio quello, con la nota abbassata al basso. In Do il basso ha La♭ e un’altra voce ha Fa♯: le due note si aprono, una verso il basso e una verso l’alto, sull’ottava Sol–Sol. Funziona allo stesso modo in maggiore e in minore.',
        'Nell’analisi si scrive 6+, e ha tre forme: 6+ (La♭ Do Fa♯, con il Do raddoppiato); 6+(4), con la fondamentale (La♭ Do Re Fa♯); 6+(5), con la nona (La♭ Do Mi♭ Fa♯). Dopo la barra c’è il grado su cui si appoggia: 6+/V.',
        'Dove va: all’accordo di V, oppure prima a I6/4 e poi a V. Non è un cambio di tono: resta nella tonalità di casa.',
        'La nota alterata tende a proseguire nella stessa direzione: quella alzata sale di grado, quella abbassata scende. Può anche restare ferma o tornare alla nota non alterata; non deve saltare. Il modo più semplice di usarla è farla venire dalla stessa nota non alterata: Re, Re♯, Mi.',
        'Attenzione alla distanza: Re♯ e Fa, o Fa♯ e La♭, vicini formano una terza diminuita, che è dura. Con le due note rovesciate si ha una sesta aumentata, che è la disposizione migliore.',
      ],
    },
    {
      heading: 'Il pedale',
      items: [
        'Il pedale è una nota tenuta mentre gli accordi cambiano, anche quando non ne fa parte. Può essere solo la tonica o la dominante, e sta quasi sempre al basso.',
        'Non c’è niente da impostare: l’app lo riconosce quando una voce tiene (o ripete) la tonica o la dominante per almeno tre movimenti.',
        'Quando la nota tenuta è estranea all’accordo, questo si legge dalle altre tre voci. Se il pedale è al basso, il vero basso è allora il tenore: conviene muoverlo di grado. Nell’analisi questi accordi hanno il segno (ped.).',
        'Esempio in Do maggiore: il basso tiene il Do mentre le altre voci fanno I – V7 – I. Su V7 (Sol Si Fa) il Do è estraneo, ma è ammesso.',
        'Ogni tanto si torna a un accordo che contiene la nota tenuta, e su un accordo così il pedale finisce.',
        'Anche una voce superiore o interna può tenere un pedale, ma può essere estranea al massimo a due accordi di fila.',
      ],
    },
    {
      heading: 'Le fioriture: l’idea',
      items: [
        'Le fioriture sono facoltative: una nota per movimento in ogni voce è già una risposta completa.',
        'Su ogni movimento c’è sempre un accordo. Le fioriture sono note estranee che lo abbelliscono: non sono accordi e non ne cambiano il numero.',
        'La correzione riconosce da sola una risposta fiorita: quella che contiene crome o ritardi. In una risposta che non ne ha, ogni nota deve far parte dell’accordo.',
        'La seconda croma è il “levare” del movimento.',
      ],
    },
    {
      heading: 'Le fioriture: come si legge l’accordo',
      items: [
        'L’accordo è quello formato dalle note che suonano all’inizio del movimento.',
        'Se una di quelle note è un ritardo o un’appoggiatura (una nota estranea sul tempo), si legge al suo posto la nota in cui si risolve. Si sceglie la lettura con meno sostituzioni.',
      ],
    },
    {
      heading: 'Le fioriture: quali sono',
      items: [
        'Nota di passaggio: collega per grado, nella stessa direzione, due note che distano una terza. Può cadere sulla seconda croma o sul tempo. Sulla seconda croma può anche essere cromatica, tra due note a distanza di tono: Do, Do♯, Re.',
        'Nota di volta: parte da una nota dell’accordo, sale o scende di grado e torna alla stessa nota.',
        'Anticipazione: la seconda croma anticipa la nota del movimento seguente.',
        'Scappata: si lascia l’accordo per grado e si salta nella direzione opposta a una nota dell’accordo seguente.',
        'Ritardo: la nota dell’accordo precedente è legata sul movimento in cui l’accordo cambia e poi risolve, di solito scendendo (4-3, 7-6, 9-8 e, al basso, 2-3).',
        'Appoggiatura: nota estranea sul tempo, raggiunta per salto e lasciata per grado.',
      ],
    },
  ],
  rules: [
    {
      heading: 'Forma dell’esercizio',
      items: [
        ...HARMONY_SHAPE,
        'Una voce scritta può anche dividere un movimento in due crome, usare la semiminima puntata seguita da una croma, e legare una nota oltre la stanghetta. Non si scrivono pause né semicrome, e l’ultima battuta non si divide.',
        'Tutte e tre le voci scritte possono fiorire, il basso compreso; la melodia data resta com’è.',
      ],
    },
    {
      heading: 'Errori',
      items: [],
      groups: [
        ...HARMONY_ERRORS,
        {
          heading: 'Fioriture',
          items: [
            'Ogni nota estranea all’accordo deve essere una delle fioriture descritte in questa pagina, e appartenere alla tonalità (tranne la nota di passaggio cromatica).',
            'Il ritardo deve essere preparato: la nota deve appartenere all’accordo in cui comincia, e durare almeno quanto il ritardo.',
            'Il ritardo che risolve sul movimento seguente deve cadere su un movimento forte (in 3/4 anche sul secondo).',
            'Il ritardo deve risolvere per grado, nella stessa voce, sullo stesso accordo o su un altro che contiene la nota di risoluzione.',
            'La nota su cui risolve un ritardo o un’appoggiatura non deve suonare insieme in un’altra voce a meno di un’ottava (nona) sotto, né contro la terza maggiore dell’accordo.',
            'La risoluzione di un ritardo non deve arrivare a una quinta o a un’ottava per moto retto.',
            'Le crome non devono creare quinte o ottave consecutive, e non salvano quelle tra un movimento e l’altro.',
          ],
        },
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        ...HARMONY_SUGGESTIONS,
        'Scegliere ritardi che facciano seconda, settima o nona con una nota dell’accordo.',
        'Preferire i movimenti forti anche per il ritardo che risolve sulla seconda croma.',
        'Raggiungere l’anticipazione per grado.',
        'Evitare la scappata e l’appoggiatura sulla seconda croma.',
        'Nel minore, passare per la sesta e la settima alzate salendo e per quelle naturali scendendo.',
        'Evitare due note estranee insieme che si urtano (seconda, settima, nona, tritono), e una nota estranea a un semitono dalla terza dell’accordo.',
        'Evitare una croma in tutte e tre le voci scritte sullo stesso movimento.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        ...HARMONY_REMARKS,
        'Sono tollerate due quinte separate da un ritardo, e due quinte o ottave per moto contrario se entrambe le voci hanno una croma in mezzo.',
        'È tollerata l’appoggiatura.',
        'È tollerato il ritardo di sensibile, che risolve salendo alla tonica.',
        'È tollerata la sensibile che passa a un’altra nota dello stesso accordo senza risolvere.',
      ],
    },
    {
      heading: 'Punteggio',
      items: [
        HARMONY_SCORE,
        'Il moto contrario si calcola sullo scheletro (una nota per movimento), quindi le fioriture non lo aiutano né lo peggiorano.',
      ],
    },
  ],
};

/** The dotted-minim suggestion: on the florid pages, not on the mixed-species page (where it is good). */
export const DOTTED_MINIM_IT = 'Evitare la minima puntata dentro la battuta quando le altre voci sono in semibrevi: Dubois la evita a due parti.';

/** Tonal first species in three and four voices (the rules are in `rules/tonal/multivoice.ts`). */
export const THEORY_TONAL_MULTI_IT: SpeciesTheory = {
  title: 'Contrappunto tonale · 1ª specie a tre e quattro voci',
  summary:
    'Nota contro nota in tutte le voci, in una tonalità maggiore o minore. Una voce canta il canto fermo (qualsiasi voce); ogni accordo è consonante. Il riferimento è il Trattato di contrappunto e fuga di Théodore Dubois.',
  sections: [
    {
      heading: 'Forma dell’esercizio',
      items: [
        'Ogni voce ha una semibreve per ogni nota del canto fermo.',
      ],
    },
    {
      heading: 'Errori',
      items: [],
        groups: [
          {
            heading: 'Accordi',
            items: [
              'Non si deve fare la successione IV - V - IV.',
              'Ogni voce deve essere consonante con il basso; contro il basso la quarta è una dissonanza.',
              'Due voci superiori devono essere consonanti o a distanza di quarta giusta; il tritono è ammesso solo nell’accordo diminuito di sesta.',
              'Il primo accordo deve essere di tonica, con la tonica al basso.',
              'L’ultimo accordo deve essere di tonica, con la tonica al basso e solo note dell’accordo.',
              'La penultima battuta deve essere un accordo completo di dominante (in stato fondamentale o primo rivolto) o l’accordo di sensibile in primo rivolto.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Due voci qualsiasi non devono procedere per quinte o ottave parallele.',
              'Non devono esserci due quinte o due ottave di seguito, nemmeno per moto contrario.',
              'Le voci estreme (la nota più acuta e la più grave che si sentono in quel momento) non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione. Una voce che salta soltanto di un’ottava sulla stessa nota non conta come movimento.',
              'Le voci non devono passare dall’unisono all’ottava, o viceversa, per moto retto o contrario (una voce che salta d’ottava sotto una nota tenuta non conta).',
              'Tranne che all’inizio e alla fine, due voci non devono trovarsi all’unisono (a quattro voci, tra tenore e basso è solo un suggerimento).',
              'Le voci non devono incrociarsi nella prima e nell’ultima battuta.',
              'Passando dall’accordo di V a quello di IV (il basso scende dal 5° al 4° grado) con la sensibile nella voce superiore, la sensibile deve salire alla tonica (falsa relazione di tritono). In maggiore, quando il basso scende dal 4° al 3° grado, la voce superiore non deve andare sulla sensibile.',
              'Un incrocio delle voci non deve dare l’impressione di due quinte o due ottave di seguito tra la nota più acuta e la più grave che si sentono.',
              'Due voci non devono ripetere la nota nello stesso momento.',
              'Due voci superiori non devono muoversi insieme in terze o seste col basso per più di due accordi.',
              'A tre voci non devono esserci più di tre terze o seste di seguito tra le voci estreme (una voce interna può proseguirle più a lungo col basso; a quattro voci è tollerato).',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Due salti nella stessa direzione non devono coprire insieme una settima maggiore o una nona.',
              'Sono ammessi solo questi intervalli melodici: seconde e terze maggiori e minori, quarta e quinta giuste, sesta minore (ascendente o discendente) e ottava. Non si devono usare intervalli aumentati o diminuiti, la sesta maggiore, la settima o salti oltre l’ottava.',
              'Non si devono usare note cromatiche.',
              'La stessa nota non deve essere sentita tre volte di seguito.',
              'Non si devono fare progressioni: la stessa formula tre volte di seguito, spostata sempre dello stesso intervallo in tutte le voci.',
            ],
          },
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Portare la sensibile alla tonica nella cadenza.',
        'Far scendere sulla tonica il secondo grado del basso nella cadenza (la voce superiore può salire alla terza).',
        'Dove c’è di mezzo una voce interna, arrivare a una quinta o a un’ottava per moto retto solo muovendo una delle due voci per grado.',
        'Non oltrepassare con una voce la nota che la voce vicina ha appena lasciato.',
        'Non far durare un incrocio delle voci più di una battuta.',
        'Non triplicare una nota nel mezzo dell’esercizio.',
        'Non raddoppiare la quinta di un accordo allo stato fondamentale (in un accordo di sesta si può raddoppiare ogni nota, meglio la sesta).',
        'Non allontanare le voci estreme oltre la diciassettesima: l’armonia stretta o mediamente lata suona meglio.',
        'Non allontanare due voci superiori vicine oltre un’ottava per più di uno o due accordi, e mai oltre la tredicesima.',
        'Usare poche quinte e ottave tra le voci estreme a metà esercizio, non più di circa un accordo su tre.',
        'Evitare che una nota di una voce sia subito alterata nell’altra (falsa relazione).',
        'Alzare la settima che in minore sale alla tonica (può restare naturale se un’altra voce la ha naturale nella stessa battuta o in quella vicina), e far andare la sesta alzata alla sensibile.',
        'Evitare l’accordo di IV subito dopo quello di V.',
        'Cambiare direzione dopo un salto di quarta o più.',
        'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse), né più di due salti di seguito.',
        'Toccare la nota più alta una volta sola.',
        'Non coprire una settima minore con due salti nella stessa direzione.',
        'Non percorrere in una sola direzione una quarta o quinta aumentata, salvo proseguire poi di un semitono in salita o di un grado in discesa.',
        'Restare entro un’undicesima tra la nota più bassa e la più alta.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'È tollerata la dominante in stato fondamentale nella cadenza, con il basso che salta alla tonica.',
        'A quattro voci sono tollerati i salti non compensati o di seguito nelle voci interne e nel basso (solo il soprano li deve evitare).',
        'È tollerato un breve incrocio delle voci a metà esercizio.',
      ],
    },
    { heading: 'Punteggio', items: ['La proporzione di terze e seste e quella di moto contrario e obliquo si contano tra le voci estreme.'] },
  ],
};

/** The chords, motion and melody that species 2 to 5 share in three and four voices. */
/** Tonal second species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`). */
export const THEORY_TONAL_MULTI_SPECIES2_IT: SpeciesTheory = {
  title: 'Contrappunto tonale · 2ª specie a tre e quattro voci',
  summary:
    'Una voce (a scelta, mai il canto fermo) procede in minime, due per ogni battuta del canto fermo; le altre voci sono in semibrevi. Valgono le regole della seconda specie tra la voce in minime e ciascuna delle altre, più quelle degli accordi.',
  sections: [
    {
      heading: 'Forma dell’esercizio',
      items: [
        'Una sola voce segue la specie; le altre sono in semibrevi.',
        'La voce della specie comincia con una pausa di minima.',
        'Ogni battuta ha due minime; l’ultima ha una semibreve.',
        'Si può legare solo la seconda minima della terzultima battuta alla prima della penultima.',
        'L’accordo di ogni battuta si giudica sulla nota del primo tempo, nella penultima sulla nota di cadenza.',
      ],
    },
    {
      heading: 'Errori',
      items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo la voce della specie deve essere consonante con tutte le altre (tra due voci superiori vale anche la quarta giusta).',
              'Sul secondo tempo una dissonanza è ammessa solo come nota di passaggio o di volta: la voce deve arrivarci e uscirne per grado.',
            ],
          },
          {
            heading: 'Accordi',
            items: [
              'Non si deve fare la successione IV - V - IV.',
              'Se la voce della specie non è il basso, la sua prima nota deve essere all’unisono, alla quinta o all’ottava con il basso (a quattro voci anche alla terza).',
              'Se la voce della specie è il basso (comincia con una pausa), la voce subito sopra deve cominciare sulla tonica.',
              'Ogni voce deve essere consonante con il basso; contro il basso la quarta è una dissonanza.',
              'Due voci superiori devono essere consonanti o a distanza di quarta giusta; il tritono è ammesso solo nell’accordo diminuito di sesta, dove la voce della specie può anche lasciarlo per salto. Una nota di passaggio o di volta tra tali intervalli è ammessa.',
              'Il primo accordo deve essere di tonica, con la tonica al basso.',
              'L’ultimo accordo deve essere di tonica, con la tonica al basso e solo note dell’accordo.',
              'La penultima battuta deve essere un accordo completo di dominante (in stato fondamentale o primo rivolto) o l’accordo di sensibile in primo rivolto; le note della voce della specie consonanti con il basso possono completarlo nel corso della battuta.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Due voci qualsiasi non devono procedere per quinte o ottave parallele.',
              'Non devono esserci due quinte o due ottave di seguito, nemmeno per moto contrario.',
              'Le voci estreme non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione. Una voce che salta soltanto di un’ottava sulla stessa nota non conta come movimento.',
              'Tra due quinte, o due ottave, devono passare almeno due minime. Per le quinte ne basta una se la seconda cade sul secondo tempo ed è di passaggio o raggiunta per moto contrario.',
              'Le voci non devono passare dall’unisono all’ottava, o viceversa, per moto retto o contrario (una voce che salta d’ottava sotto una nota tenuta non conta).',
              'Nel mezzo due voci non devono essere all’unisono sul primo tempo (a quattro voci, tra tenore e basso è solo un suggerimento).',
              'Le voci non devono incrociarsi nella prima e nell’ultima battuta.',
              'Passando dall’accordo di V a quello di IV (il basso scende dal 5° al 4° grado) con la sensibile nella voce superiore, la sensibile deve salire alla tonica (falsa relazione di tritono). In maggiore, quando il basso scende dal 4° al 3° grado, la voce superiore non deve andare sulla sensibile.',
              'Un incrocio delle voci non deve dare l’impressione di due quinte o due ottave di seguito tra la nota più acuta e la più grave che si sentono.',
              'Non si deve arrivare all’unisono da una seconda minore.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Due salti nella stessa direzione non devono coprire insieme una settima o una nona.',
              'Sono ammessi solo questi intervalli melodici: seconde e terze maggiori e minori, quarta e quinta giuste, sesta minore (ascendente o discendente) e ottava. Non si devono usare intervalli aumentati o diminuiti, la sesta maggiore, la settima o salti oltre l’ottava.',
              'Non si devono usare note cromatiche.',
              'La stessa minima non deve essere ripetuta, salvo passando all’ultima battuta.',
              'Non si devono fare progressioni: la stessa formula tre volte di seguito, spostata sempre dello stesso intervallo in tutte le voci.',
            ],
          },
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Portare la sensibile alla tonica nella cadenza.',
        'Far scendere sulla tonica il secondo grado del basso nella cadenza (la voce superiore può salire alla terza).',
        'Dove c’è di mezzo una voce interna, arrivare a una quinta o a un’ottava per moto retto solo muovendo una delle due voci per grado.',
        'Evitare una minima di passaggio o di volta a distanza di seconda minore da una nota di un’altra voce (alla distanza di nona va bene; in semiminime è ammessa).',
        'Non oltrepassare con una voce la nota che la voce vicina ha appena lasciato.',
        'Non far durare un incrocio delle voci più di una battuta.',
        'Non triplicare una nota nel mezzo dell’esercizio.',
        'Non raddoppiare la quinta di un accordo allo stato fondamentale (in un accordo di sesta si può raddoppiare ogni nota, meglio la sesta).',
        'Non allontanare le voci estreme oltre la diciassettesima: l’armonia stretta o mediamente lata suona meglio.',
        'Non allontanare due voci superiori vicine oltre un’ottava per più di uno o due accordi, e mai oltre la tredicesima.',
        'Usare poche quinte e ottave tra le voci estreme a metà esercizio, circa una ogni quattro battute.',
        'Evitare che una nota di una voce sia subito alterata nell’altra (falsa relazione).',
        'Alzare la settima che in minore sale alla tonica (può restare naturale se un’altra voce la ha naturale nella stessa battuta o in quella vicina), e far andare la sesta alzata alla sensibile.',
        'Evitare l’accordo di IV subito dopo quello di V.',
        'Cambiare direzione dopo un salto di quarta o più.',
        'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse), né più di due salti di seguito.',
        'Non percorrere in una sola direzione una quarta o quinta aumentata, salvo proseguire poi di un semitono in salita o di un grado in discesa.',
        'Restare entro un’undicesima tra la nota più bassa e la più alta.',
        'Evitare di ripetere subito lo stesso disegno (le stesse note nello stesso ordine): in semiminime due note alternate due volte nella stessa battuta (Do Re Do Re) o una battuta uguale alla precedente, mentre un piccolo disegno ripreso da una battuta all’altra va bene; in minime il terzo ritorno sulla stessa nota (Do Re Do Re Do) o un disegno di tre o quattro note ripetuto di seguito.',
        'Toccare la nota più alta una volta sola.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'È tollerato un unisono sul secondo tempo.',
        'È tollerata la dominante in stato fondamentale nella cadenza, con il basso che salta alla tonica.',
        'A quattro voci sono tollerati i salti non compensati o di seguito nelle voci interne e nel basso (solo il soprano li deve evitare).',
        'È tollerato un breve incrocio delle voci a metà esercizio.',
        'È tollerata la legatura dalla terzultima alla penultima battuta: il primo tempo legato è un ritardo, preparato da una consonanza e, se dissonante, risolto scendendo di grado.',
      ],
    },
    { heading: 'Punteggio', items: ['La proporzione di terze e seste e quella di moto contrario e obliquo si contano tra le voci estreme.'] },
  ],
};

/** Tonal third species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species3.ts`). */
export const THEORY_TONAL_MULTI_SPECIES3_IT: SpeciesTheory = {
  title: 'Contrappunto tonale · 3ª specie a tre e quattro voci',
  summary:
    'Una voce (a scelta, mai il canto fermo) procede in semiminime, quattro per ogni battuta del canto fermo; le altre voci sono in semibrevi. Valgono le regole della terza specie tra la voce in semiminime e ciascuna delle altre, più quelle degli accordi.',
  sections: [
    {
      heading: 'Forma dell’esercizio',
      items: [
        'Una sola voce segue la specie; le altre sono in semibrevi.',
        'La voce della specie comincia con una pausa di semiminima.',
        'Ogni battuta ha quattro semiminime; l’ultima ha una semibreve.',
        'L’accordo di ogni battuta si giudica sulla nota del primo tempo, nella penultima sulla nota di cadenza o sull’intera battuta.',
      ],
    },
    {
      heading: 'Errori',
      items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo la voce della specie deve essere consonante con tutte le altre (tra due voci superiori vale anche la quarta giusta).',
              'Sulla seconda, terza e quarta semiminima una dissonanza è ammessa solo come nota di passaggio o di volta: la voce deve arrivarci e uscirne per grado, e le note prima e dopo devono essere consonanti.',
              'Due semiminime dissonanti di seguito sono ammesse solo quando riempiono una quarta per grado, nella stessa direzione, tra due consonanze.',
              'Un unisono non deve essere ornato con una nota di volta.',
            ],
          },
          {
            heading: 'Accordi',
            items: [
              'Non si deve fare la successione IV - V - IV.',
              'Nella prima battuta, e nella penultima se è di semiminime, deve sentirsi un solo accordo; altrove al massimo due, di due semiminime ciascuno. Contano la nota sul primo tempo e le consonanze prese o lasciate per salto.',
              'Ogni voce deve essere consonante con il basso; contro il basso la quarta è una dissonanza.',
              'Due voci superiori devono essere consonanti o a distanza di quarta giusta; il tritono è ammesso solo nell’accordo diminuito di sesta, dove la voce della specie può anche lasciarlo per salto. Una nota di passaggio o di volta tra tali intervalli è ammessa.',
              'Il primo accordo deve essere di tonica, con la tonica al basso.',
              'Se la voce della specie non è il basso, la sua prima nota deve essere all’unisono, alla quinta o all’ottava con il basso (a quattro voci anche alla terza).',
              'Se la voce della specie è il basso (comincia con una pausa), la voce subito sopra deve cominciare sulla tonica.',
              'L’ultimo accordo deve essere di tonica, con la tonica al basso e solo note dell’accordo.',
              'La penultima battuta deve essere un accordo completo di dominante (in stato fondamentale o primo rivolto) o l’accordo di sensibile in primo rivolto; le note della voce della specie consonanti con il basso possono completarlo nel corso della battuta.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Due voci qualsiasi non devono procedere per quinte o ottave parallele.',
              'Non devono esserci due quinte o due ottave di seguito, nemmeno per moto contrario.',
              'Le voci estreme non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione. Una voce che salta soltanto di un’ottava sulla stessa nota non conta come movimento.',
              'Tra due quinte, o due ottave, devono passare almeno quattro semiminime. Per moto contrario basta una semiminima, se la seconda non cade sul primo tempo; per due quinte basta anche che la seconda sia di passaggio o di volta, sempre fuori dal primo tempo. A tre e quattro voci due quinte sono salvate anche quando la prima è di passaggio o di volta e la seconda fuori dal primo tempo. A quattro voci due quinte per moto contrario, con almeno una semiminima in mezzo, vanno bene anche sul primo tempo, ma non tra le voci estreme. Due quinte entrambe sulla terza semiminima della loro battuta non sono ammesse. Una quinta diminuita seguita da una quinta giusta è salvata dalle note in mezzo, ma la quinta giusta non deve cadere sul primo tempo.',
              'Le voci non devono passare dall’unisono all’ottava, o viceversa, per moto retto o contrario (una voce che salta d’ottava sotto una nota tenuta non conta).',
              'Nel mezzo due voci non devono essere all’unisono sul primo tempo (a quattro voci, tra tenore e basso è solo un suggerimento).',
              'Le voci non devono incrociarsi nella prima e nell’ultima battuta.',
              'Passando dall’accordo di V a quello di IV (il basso scende dal 5° al 4° grado) con la sensibile nella voce superiore, la sensibile deve salire alla tonica (falsa relazione di tritono). In maggiore, quando il basso scende dal 4° al 3° grado, la voce superiore non deve andare sulla sensibile.',
              'Un incrocio delle voci non deve dare l’impressione di due quinte o due ottave di seguito tra la nota più acuta e la più grave che si sentono.',
              'Non si deve arrivare all’unisono da una seconda minore.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'La sesta minore deve restare dentro la battuta, senza attraversare la stanghetta.',
              'Due salti nella stessa direzione non devono coprire insieme una settima o una nona.',
              'Sono ammessi solo questi intervalli melodici: seconde e terze maggiori e minori, quarta e quinta giuste, sesta minore (ascendente o discendente) e ottava. Non si devono usare intervalli aumentati o diminuiti, la sesta maggiore, la settima o salti oltre l’ottava.',
              'Non si devono usare note cromatiche, salvo una nota di volta inferiore cromatica in semiminime (per esempio Re Do♯ Re).',
              'La stessa semiminima non deve essere ripetuta.',
              'Non si devono fare progressioni: la stessa formula tre volte di seguito, spostata sempre dello stesso intervallo in tutte le voci.',
              'Dentro una battuta non si devono arpeggiare per salti quattro o più note dello stesso accordo.',
            ],
          },
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Portare la sensibile alla tonica nella cadenza.',
        'Far scendere sulla tonica il secondo grado del basso nella cadenza (la voce superiore può salire alla terza).',
        'Dove c’è di mezzo una voce interna, arrivare a una quinta o a un’ottava per moto retto solo muovendo una delle due voci per grado.',
        'Evitare, dopo una semiminima, di passare alla battuta seguente con un salto di terza che continua il moto nella stessa direzione (per esempio La Si Do Re | Fa).',
        'Usare con molta discrezione, in semiminime, il salto d’ottava che torna subito sulla stessa nota.',
        'Non oltrepassare con una voce la nota che la voce vicina ha appena lasciato.',
        'Non far durare un incrocio delle voci più di una battuta.',
        'Non triplicare una nota nel mezzo dell’esercizio.',
        'Non raddoppiare la quinta di un accordo allo stato fondamentale (in un accordo di sesta si può raddoppiare ogni nota, meglio la sesta).',
        'Non allontanare le voci estreme oltre la diciassettesima: l’armonia stretta o mediamente lata suona meglio.',
        'Non allontanare due voci superiori vicine oltre un’ottava per più di uno o due accordi, e mai oltre la tredicesima.',
        'Usare poche quinte e ottave tra le voci estreme a metà esercizio, circa una ogni quattro battute.',
        'Evitare che una nota di una voce sia subito alterata nell’altra (falsa relazione).',
        'Alzare la settima che in minore sale alla tonica (può restare naturale se un’altra voce la ha naturale nella stessa battuta o in quella vicina), e far andare la sesta alzata alla sensibile.',
        'Non far tornare la stessa figura (stessi movimenti e stesso ritmo) tre volte in cinque battute.',
        'Evitare l’accordo di IV subito dopo quello di V.',
        'Cambiare direzione dopo un salto di quarta o più.',
        'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse), né più di due salti di seguito.',
        'Non percorrere in una sola direzione una quarta o quinta aumentata, salvo proseguire poi di un semitono in salita o di un grado in discesa.',
        'Restare entro un’undicesima tra la nota più bassa e la più alta.',
        'Evitare di ripetere subito lo stesso disegno (le stesse note nello stesso ordine): in semiminime due note alternate due volte nella stessa battuta (Do Re Do Re) o una battuta uguale alla precedente, mentre un piccolo disegno ripreso da una battuta all’altra va bene; in minime il terzo ritorno sulla stessa nota (Do Re Do Re Do) o un disegno di tre o quattro note ripetuto di seguito.',
        'Toccare la nota più alta una volta sola; ripeterla per ornarla è ammesso.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'È tollerato un unisono fuori dal primo tempo.',
        'È tollerata la dominante in stato fondamentale nella cadenza, con il basso che salta alla tonica.',
        'A quattro voci sono tollerati i salti non compensati o di seguito nelle voci interne e nel basso (solo il soprano li deve evitare).',
        'È tollerato un breve incrocio delle voci a metà esercizio.',
      ],
    },
    { heading: 'Punteggio', items: ['La proporzione di terze e seste e quella di moto contrario e obliquo si contano tra le voci estreme.'] },
  ],
};

/** Tonal fourth species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species4.ts`). */
export const THEORY_TONAL_MULTI_SPECIES4_IT: SpeciesTheory = {
  title: 'Contrappunto tonale · 4ª specie a tre e quattro voci',
  summary:
    'Una voce (a scelta, mai il canto fermo) procede in sincope: la seconda minima di ogni battuta è legata alla prima della seguente, mai nell’ultima; le altre voci sono in semibrevi. Valgono le regole della quarta specie tra la voce sincopata e ciascuna delle altre, più quelle degli accordi.',
  sections: [
    {
      heading: 'Forma dell’esercizio',
      items: [
        'Una sola voce segue la specie; le altre sono in semibrevi.',
        'La voce della specie comincia con una pausa di minima.',
        'Ogni battuta ha due minime, e la seconda si lega alla battuta seguente.',
        'Nell’ultima battuta c’è una semibreve, a cui non si lega.',
        'L’accordo di ogni battuta si giudica sulla nota battuta sul secondo tempo (nella prima battuta sulla prima nota).',
      ],
    },
    {
      heading: 'Errori',
      items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo una dissonanza deve essere un ritardo: una nota legata, preparata da una consonanza e risolta scendendo di grado su una consonanza.',
              'I ritardi devono essere 4-3, 7-6 o 9-8 con il contrappunto sopra, 2-3, 4-5 o 9-10 con il contrappunto sotto. Non si usano 2-1 sopra e 7-8 sotto. La nota legata può anche essere a distanza di quinta diminuita da un’altra voce, se scende di grado su una consonanza. A quattro voci può formare anche una quinta aumentata con un’altra voce superiore, se è una sesta sul basso e scende di grado.',
              'Il secondo tempo deve essere consonante; solo dove la sincope è interrotta può essere una nota di passaggio o di volta. Può formare l’accordo diminuito quando scende di grado dalla sincope e prosegue per grado; e, alla fine, l’accordo di quarta e sesta, se la quarta è legata sullo stesso basso nella penultima battuta e lì scende di grado (un ritardo). A quattro voci, nella penultima battuta, dopo una nota legata consonante la seconda minima può essere dissonante come nota di passaggio o di volta.',
            ],
          },
          {
            heading: 'Accordi',
            items: [
              'Non si deve fare la successione IV - V - IV.',
              'Ogni voce deve essere consonante con il basso; contro il basso la quarta è una dissonanza.',
              'Due voci superiori devono essere consonanti o a distanza di quarta giusta; il tritono è ammesso solo nell’accordo diminuito di sesta, dove la voce della specie può anche tenerlo o lasciarlo per salto. Una nota di passaggio o di volta tra tali intervalli è ammessa.',
              'Il primo accordo deve essere di tonica, con la tonica al basso.',
              'L’ultimo accordo deve essere di tonica, con la tonica al basso e solo note dell’accordo.',
              'La penultima battuta deve essere un accordo completo di dominante (in stato fondamentale o primo rivolto) o l’accordo di sensibile in primo rivolto (anche in stato fondamentale, quando la voce della specie lo raggiunge dalla nota legata); le note della voce della specie consonanti con il basso possono completarlo nel corso della battuta.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Non devono esserci quinte o ottave sul secondo tempo di due battute vicine. Fa eccezione la catena 5-6 con la voce sincopata sotto (la sesta sul primo tempo dà il senso di due accordi).',
              'Togliendo le sincopi non devono restare quinte o ottave di seguito: dopo una sincope interrotta, un ritardo dissonante che si risolve su una quinta o un’ottava non deve seguire per moto retto la stessa consonanza sul primo tempo della battuta prima.',
              'Due voci qualsiasi non devono procedere per quinte o ottave parallele.',
              'Non devono esserci due quinte o due ottave di seguito, nemmeno per moto contrario.',
              'Le voci estreme non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione. Una voce che salta soltanto di un’ottava sulla stessa nota non conta come movimento. A tre voci, con il canto fermo in alto e le sincopi nella seconda voce, un’ottava raggiunta così nell’ultima battuta è ammessa quando il basso, muovendosi al contrario, andrebbe all’unisono con la voce centrale.',
              'Le voci non devono passare dall’unisono all’ottava, o viceversa, per moto retto o contrario (una voce che salta d’ottava sotto una nota tenuta non conta).',
              'Nel mezzo due voci non devono essere all’unisono sul primo tempo (a quattro voci, tra tenore e basso è solo un suggerimento).',
              'Le voci non devono incrociarsi nella prima e nell’ultima battuta.',
              'Un incrocio delle voci non deve dare l’impressione di due quinte o due ottave di seguito tra la nota più acuta e la più grave che si sentono.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Due salti nella stessa direzione non devono coprire insieme una settima o una nona.',
              'Sono ammessi solo questi intervalli melodici: seconde e terze maggiori e minori, quarta e quinta giuste, sesta minore (ascendente o discendente) e ottava. Non si devono usare intervalli aumentati o diminuiti, la sesta maggiore, la settima o salti oltre l’ottava.',
              'Non si devono usare note cromatiche.',
              'La nota sincopata non deve essere ripetuta.',
              'La sincope non deve mancare in più della metà delle battute che la permettono: sarebbe un contrappunto di seconda specie.',
              'Non si devono fare progressioni: la stessa formula tre volte di seguito, spostata sempre dello stesso intervallo in tutte le voci.',
            ],
          },
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Evitare una minima di passaggio a distanza di seconda minore da una nota di un’altra voce, nelle battute senza legatura (alla distanza di nona va bene).',
        'Portare la sensibile alla tonica nella cadenza.',
        'Far scendere sulla tonica il secondo grado del basso nella cadenza (la voce superiore può salire alla terza).',
        'Dove c’è di mezzo una voce interna, arrivare a una quinta o a un’ottava per moto retto solo muovendo una delle due voci per grado.',
        'Usare con riserva il ritardo 4-5 con il contrappunto sotto.',
        'Completare la penultima battuta anche dove la sincope scusa un accordo incompleto.',
        'A tre voci, non scrivere più di tre terze di seguito tra le due voci in semibrevi.',
        'Usare con riserva, nel modo maggiore, la sincope che ritarda il raddoppio del basso nell’accordo di sesta del terzo o del settimo grado: è debole.',
        'Interrompere la sincope solo di rado, quando non c’è altro modo: ogni interruzione costa.',
        'Non oltrepassare con una voce la nota che la voce vicina ha appena lasciato.',
        'Non far durare un incrocio delle voci più di una battuta.',
        'Non triplicare una nota nel mezzo dell’esercizio.',
        'Non raddoppiare la quinta di un accordo allo stato fondamentale (in un accordo di sesta si può raddoppiare ogni nota, meglio la sesta).',
        'Non allontanare le voci estreme oltre la diciassettesima: l’armonia stretta o mediamente lata suona meglio.',
        'Non allontanare due voci superiori vicine oltre un’ottava per più di uno o due accordi, e mai oltre la tredicesima.',
        'Usare poche quinte e ottave tra le voci estreme a metà esercizio, circa una ogni quattro battute.',
        'Evitare che una nota di una voce sia subito alterata nell’altra (falsa relazione).',
        'Alzare la settima che in minore sale alla tonica (può restare naturale se un’altra voce la ha naturale nella stessa battuta o in quella vicina), e far andare la sesta alzata alla sensibile.',
        'Evitare l’accordo di IV subito dopo quello di V.',
        'Cambiare direzione dopo un salto di quarta o più.',
        'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse), né più di due salti di seguito.',
        'Non percorrere in una sola direzione una quarta o quinta aumentata, salvo proseguire poi di un semitono in salita o di un grado in discesa.',
        'Restare entro un’undicesima tra la nota più bassa e la più alta.',
        'Evitare di ripetere subito lo stesso disegno (le stesse note nello stesso ordine): in semiminime due note alternate due volte nella stessa battuta (Do Re Do Re) o una battuta uguale alla precedente, mentre un piccolo disegno ripreso da una battuta all’altra va bene; in minime il terzo ritorno sulla stessa nota (Do Re Do Re Do) o un disegno di tre o quattro note ripetuto di seguito.',
        'Toccare la nota più alta una volta sola.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'È tollerata, anche se debole, un’ottava sul primo tempo di due battute vicine (le quinte sono libere).',
        'Sono tollerate le quinte sul secondo tempo di due battute vicine, se raggiunte per moto contrario.',
        'È tollerato un unisono sul secondo tempo.',
        'È tollerata la dominante in stato fondamentale nella cadenza, con il basso che salta alla tonica.',
        'A quattro voci sono tollerati i salti non compensati o di seguito nelle voci interne e nel basso (solo il soprano li deve evitare).',
        'È tollerato un breve incrocio delle voci a metà esercizio.',
      ],
    },
    { heading: 'Punteggio', items: ['La proporzione di terze e seste e quella di moto contrario e obliquo si contano tra le voci estreme.'] },
  ],
};

/** Tonal fifth species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species5.ts`). */
export const THEORY_TONAL_MULTI_SPECIES5_IT: SpeciesTheory = {
  title: 'Contrappunto tonale · 5ª specie a tre e quattro voci',
  summary:
    'Una voce (a scelta, mai il canto fermo) è fiorita: scegli tu i valori (minime, semiminime, crome a coppie, legature) come nella 5ª specie a due voci; le altre voci sono in semibrevi.',
  sections: [
    {
      heading: 'Forma dell’esercizio',
      items: [
        'Una sola voce segue la specie; le altre sono in semibrevi.',
        'Ogni battuta ha due minime; una minima e due semiminime; due semiminime e una minima; oppure quattro semiminime.',
        'Due crome possono prendere il posto della seconda o della quarta semiminima; le due coppie nella stessa battuta solo con riserva (vedi i suggerimenti).',
        'Una battuta può anche cominciare con una minima puntata, seguita da una semiminima o da due crome (vedi i suggerimenti).',
        'La semibreve si usa solo nell’ultima battuta.',
        'Una pausa di semiminima può stare sul primo o sul terzo tempo di una battuta, tra due note (Dubois la usa a tre voci).',
        'L’accordo di ogni battuta si giudica sulla prima nota battuta, nella penultima sull’ultima.',
      ],
    },
    {
      heading: 'Errori',
      items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo una dissonanza deve essere un ritardo di seconda, quarta o settima (non 2-1 sopra né 7-8 sotto), preparato da almeno una minima e risolto scendendo di grado su una consonanza sul secondo tempo della battuta. Se il ritardo dura una semiminima, prima della risoluzione può esserci una variante: una semiminima o due crome, consonanti o no, per grado o per salto.',
              'Il ritardo non deve risolvere sulla seconda semiminima per poi lasciare la nota di risoluzione: così se ne diminuisce il valore.',
              'Fuori dal primo tempo minime, semiminime e crome possono essere dissonanti solo come note di passaggio o di volta, per grado e tra consonanze. Una nota che si lega in avanti deve essere consonante.',
              'Due semiminime dissonanti di seguito sono ammesse solo quando riempiono una quarta per grado, nella stessa direzione, tra due consonanze.',
              'Un unisono non deve essere ornato con una nota di volta.',
            ],
          },
          {
            heading: 'Accordi',
            items: [
              'Non si deve fare la successione IV - V - IV.',
              'Nella prima battuta, e nella penultima se è di semiminime, deve sentirsi un solo accordo; altrove al massimo due, di due semiminime ciascuno. Contano la nota sul primo tempo e le consonanze prese o lasciate per salto.',
              'Ogni voce deve essere consonante con il basso; contro il basso la quarta è una dissonanza.',
              'Due voci superiori devono essere consonanti o a distanza di quarta giusta; il tritono è ammesso solo nell’accordo diminuito di sesta, dove la voce della specie può anche lasciarlo per salto. Una nota di passaggio o di volta tra tali intervalli è ammessa.',
              'Il primo accordo deve essere di tonica, con la tonica al basso.',
              'Se la voce della specie non è il basso, la sua prima nota deve essere all’unisono, alla quinta o all’ottava con il basso (a quattro voci anche alla terza).',
              'Se la voce della specie è il basso (comincia con una pausa), la voce subito sopra deve cominciare sulla tonica.',
              'L’ultimo accordo deve essere di tonica, con la tonica al basso e solo note dell’accordo.',
              'La penultima battuta deve essere un accordo completo di dominante (in stato fondamentale o primo rivolto) o l’accordo di sensibile in primo rivolto; le note della voce della specie consonanti con il basso possono completarlo nel corso della battuta.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Due voci qualsiasi non devono procedere per quinte o ottave parallele.',
              'Non devono esserci due quinte o due ottave di seguito, nemmeno per moto contrario.',
              'Le voci estreme non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione. Una voce che salta soltanto di un’ottava sulla stessa nota non conta come movimento.',
              'Due quinte, o due ottave, a distanza devono essere abbastanza lontane: due minime o quattro semiminime, salvo se la seconda cade fuori dal primo tempo ed è salvata dal moto contrario o dal grado. Non contano quelle formate dalle note di variante tra un ritardo e la sua risoluzione. A quattro voci bastano due semiminime in mezzo, se la seconda non cade su un primo tempo.',
              'Un ritardo dissonante in mezzo non deve essere usato per separare due quinte o due ottave.',
              'Le voci non devono passare dall’unisono all’ottava, o viceversa, per moto retto o contrario (una voce che salta d’ottava sotto una nota tenuta non conta).',
              'Nel mezzo due voci non devono essere all’unisono sul primo tempo (a quattro voci, tra tenore e basso è solo un suggerimento).',
              'Le voci non devono incrociarsi nella prima e nell’ultima battuta.',
              'Passando dall’accordo di V a quello di IV (il basso scende dal 5° al 4° grado) con la sensibile nella voce superiore, la sensibile deve salire alla tonica (falsa relazione di tritono). In maggiore, quando il basso scende dal 4° al 3° grado, la voce superiore non deve andare sulla sensibile.',
              'Un incrocio delle voci non deve dare l’impressione di due quinte o due ottave di seguito tra la nota più acuta e la più grave che si sentono.',
              'Non si deve arrivare all’unisono da una seconda minore.',
              'Con una sola voce fiorita, non devono esserci più di tre terze o tre seste di seguito tra le due voci in semibrevi.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Le due crome di una coppia devono procedere per grado.',
              'Due salti nella stessa direzione non devono coprire insieme una settima o una nona.',
              'Sono ammessi solo questi intervalli melodici: seconde e terze maggiori e minori, quarta e quinta giuste, sesta minore (ascendente o discendente) e ottava. Non si devono usare intervalli aumentati o diminuiti, la sesta maggiore, la settima o salti oltre l’ottava.',
              'Non si devono usare note cromatiche, salvo una nota di volta inferiore cromatica in semiminime (per esempio Re Do♯ Re).',
              'La stessa minima, semiminima o croma non deve essere ripetuta.',
              'La stessa figura ritmica (gli stessi valori, legature comprese) non deve tornare per più di due battute di seguito.',
              'La quinta specie è un miscuglio delle specie precedenti: le battute che ripetono lo stesso valore prevalente oltre la seconda di seguito non devono essere più della metà.',
              'Non si devono fare progressioni: la stessa formula tre volte di seguito, spostata sempre dello stesso intervallo in tutte le voci.',
              'Dentro una battuta non si devono arpeggiare per salti quattro o più note dello stesso accordo.',
            ],
          },
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        DOTTED_MINIM_IT,
        'Portare la sensibile alla tonica nella cadenza.',
        'Far scendere sulla tonica il secondo grado del basso nella cadenza (la voce superiore può salire alla terza).',
        'Dove c’è di mezzo una voce interna, arrivare a una quinta o a un’ottava per moto retto solo muovendo una delle due voci per grado.',
        'Cominciare con una pausa di minima o di semiminima.',
        'Usare con riserva il ritardo 4-5 con il contrappunto sotto.',
        'Non lasciare le crome per salto.',
        'Non far seguire a due semiminime battute una minima non legata: la linea zoppica (non conta una prima semiminima legata dalla battuta precedente, né quando un’altra voce batte la quarta semiminima).',
        'Non usare più di due crome in una battuta; quattro solo divise due e due.',
        'Non usare lo stesso valore prevalente per più di due battute di seguito (una battuta di minime che comincia con una nota legata è una sincope e conta a sé): è consigliabile cambiarlo a metà battuta (per esempio una minima e due semiminime), non da una battuta all’altra.',
        'Evitare una minima di passaggio o di volta a distanza di seconda minore da una nota di un’altra voce (alla distanza di nona va bene; in semiminime è ammessa).',
        'Evitare, dopo una semiminima, di passare alla battuta seguente con un salto di terza che continua il moto nella stessa direzione (per esempio La Si Do Re | Fa).',
        'Usare con molta discrezione, in semiminime, il salto d’ottava che torna subito sulla stessa nota.',
        'Non oltrepassare con una voce la nota che la voce vicina ha appena lasciato.',
        'Non far durare un incrocio delle voci più di una battuta.',
        'Non triplicare una nota nel mezzo dell’esercizio.',
        'Non raddoppiare la quinta di un accordo allo stato fondamentale (in un accordo di sesta si può raddoppiare ogni nota, meglio la sesta).',
        'Non allontanare le voci estreme oltre la diciassettesima: l’armonia stretta o mediamente lata suona meglio.',
        'Non allontanare due voci superiori vicine oltre un’ottava per più di uno o due accordi, e mai oltre la tredicesima.',
        'Usare poche quinte e ottave tra le voci estreme a metà esercizio, circa una ogni quattro battute.',
        'Evitare che una nota di una voce sia subito alterata nell’altra (falsa relazione).',
        'Alzare la settima che in minore sale alla tonica (può restare naturale se un’altra voce la ha naturale nella stessa battuta o in quella vicina), e far andare la sesta alzata alla sensibile.',
        'Non far tornare la stessa figura (stessi movimenti e stesso ritmo) tre volte in cinque battute.',
        'Evitare l’accordo di IV subito dopo quello di V.',
        'Cambiare direzione dopo un salto di quarta o più.',
        'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse), né più di due salti di seguito.',
        'Non percorrere in una sola direzione una quarta o quinta aumentata, salvo proseguire poi di un semitono in salita o di un grado in discesa.',
        'Restare entro un’undicesima tra la nota più bassa e la più alta.',
        'Evitare di ripetere subito lo stesso disegno (le stesse note nello stesso ordine): in semiminime due note alternate due volte nella stessa battuta (Do Re Do Re) o una battuta uguale alla precedente, mentre un piccolo disegno ripreso da una battuta all’altra va bene; in minime il terzo ritorno sulla stessa nota (Do Re Do Re Do) o un disegno di tre o quattro note ripetuto di seguito.',
        'Toccare la nota più alta una volta sola; ripeterla per ornarla è ammesso.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'È tollerato un unisono fuori dal primo tempo.',
        'È tollerata la dominante in stato fondamentale nella cadenza, con il basso che salta alla tonica.',
        'A quattro voci sono tollerati i salti non compensati o di seguito nelle voci interne e nel basso (solo il soprano li deve evitare).',
        'È tollerato un breve incrocio delle voci a metà esercizio.',
        'È tollerata, ma poco usata, la risoluzione toccata sulla seconda semiminima e ribattuta sul secondo tempo.',
        'È ammessa in via eccezionale una settima minore sincopata sopra la voce più bassa che si risolve solo sulla battuta seguente, se il resto della battuta è fiorito al di sopra di essa.',
      ],
    },
    { heading: 'Punteggio', items: ['La proporzione di terze e seste e quella di moto contrario e obliquo si contano tra le voci estreme.'] },
  ],
};

/**
 * The rules of the tonal counterpoint (major and minor keys), species 1 to 5 in two voices. The text follows `rules/tonal/` and
 * the rule sheet `docs/dubois-rules-sheet.md`; it says only what the correction really does.
 */
export const THEORY_TONAL_IT: Readonly<Record<1 | 2 | 3 | 4 | 5, SpeciesTheory>> = {
  1: {
    title: 'Contrappunto tonale · 1ª specie',
    summary: 'Una nota contro una nota, in una tonalità maggiore o minore. Il riferimento è il Trattato di contrappunto e fuga di Théodore Dubois.',
    sections: [
      {
        heading: 'Forma dell’esercizio',
        items: [
          'Il contrappunto ha una semibreve per ogni nota del canto fermo.',
        ],
      },
      {
        heading: 'Errori',
        items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Le due voci devono essere sempre consonanti: terza, sesta, quinta, ottava o unisono. La quarta è dissonante.',
            ],
          },
          {
            heading: 'Inizio, fine e cadenza',
            items: [
              'La prima nota deve formare un unisono, una quinta o un’ottava con il canto fermo.',
              'L’ultima battuta deve avere la tonica in entrambe le voci, all’unisono o all’ottava.',
              'Nella cadenza le due voci devono arrivare sulla tonica per grado, una dalla sensibile e l’altra dal secondo grado. In alternativa il basso può saltare dalla dominante alla tonica.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Le voci non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione. Una voce che salta soltanto di un’ottava sulla stessa nota non conta come movimento.',
              'Non devono esserci due quinte o due ottave di seguito, nemmeno per moto contrario.',
              'Le voci non devono passare dall’unisono all’ottava, o viceversa, per moto retto o contrario (una voce che salta d’ottava sotto una nota tenuta non conta).',
              'Le voci devono formare un unisono solo nella prima o nell’ultima battuta.',
              'Le voci non devono incrociarsi nella prima e nell’ultima battuta.',
              'Passando dall’accordo di V a quello di IV (il basso scende dal 5° al 4° grado) con la sensibile nella voce superiore, la sensibile deve salire alla tonica (falsa relazione di tritono). In maggiore, quando il basso scende dal 4° al 3° grado, la voce superiore non deve andare sulla sensibile.',
              'Non devono esserci più di tre terze o seste di seguito.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Due salti nella stessa direzione non devono coprire insieme una settima maggiore o una nona.',
              'Sono ammessi solo questi intervalli melodici: seconde e terze maggiori e minori, quarta e quinta giuste, sesta minore (ascendente o discendente) e ottava. Non si devono usare intervalli aumentati o diminuiti, la sesta maggiore, la settima o salti oltre l’ottava.',
              'Non si devono usare note cromatiche.',
              'La stessa nota non deve essere sentita tre volte di seguito.',
              'Non si devono fare progressioni: la stessa formula tre volte di seguito, spostata sempre dello stesso intervallo in tutte le voci.',
            ],
          },
        ],
      },
      {
        heading: 'Suggerimenti',
        items: [
          'Usare poche quinte e ottave a metà esercizio, circa una ogni quattro battute.',
          'Non oltrepassare con una voce la nota che l’altra ha appena lasciato.',
          'Non far durare un incrocio delle voci più di una battuta.',
          'Non allontanare le voci oltre una diciassettesima.',
          'Evitare che una nota di una voce sia subito alterata nell’altra (falsa relazione).',
          'Alzare la settima che in minore sale alla tonica (può restare naturale se un’altra voce la ha naturale nella stessa battuta o in quella vicina), e far andare la sesta alzata alla sensibile.',
          'Evitare, sul 2° e sul 5° grado, una sesta senza terza dopo un accordo con la nota che ne sarebbe la quarta: si sente come un accordo di quarta e sesta.',
          'Cambiare direzione dopo un salto di quarta o più.',
          'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse), né più di due salti di seguito.',
          'Toccare la nota più alta una volta sola.',
          'Non coprire una settima minore con due salti nella stessa direzione.',
          'Non percorrere in una sola direzione una quarta o quinta aumentata, salvo proseguire poi di un semitono in salita o di un grado in discesa.',
          'Restare entro un’undicesima tra la nota più bassa e la più alta.',
        ],
      },
      {
        heading: 'Osservazioni',
        items: [
          'È tollerato un breve incrocio delle voci a metà esercizio.',
        ],
      },
    ],
  },
  2: {
    title: 'Contrappunto tonale · 2ª specie',
    summary: 'Due minime contro ogni nota del canto fermo. Valgono le regole della prima specie, più quelle del tempo debole.',
    sections: [
      {
        heading: 'Forma dell’esercizio',
        items: [
          'Il contrappunto comincia con una pausa di minima.',
          'Ogni battuta ha due minime; l’ultima ha una semibreve.',
        ],
      },
      {
        heading: 'Errori',
        items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo le due voci devono essere consonanti.',
              'Sul secondo tempo una dissonanza è ammessa solo come nota di passaggio o di volta: la voce deve arrivarci e uscirne per grado.',
            ],
          },
          {
            heading: 'Inizio, fine e cadenza',
            items: [
              'La prima nota deve formare un unisono, una quinta o un’ottava con il canto fermo.',
              'L’ultima battuta deve avere la tonica in entrambe le voci, all’unisono o all’ottava.',
              'Nella cadenza le due voci devono arrivare sulla tonica per grado, una dalla sensibile e l’altra dal secondo grado. In alternativa il basso può saltare dalla dominante alla tonica.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Le voci non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione. Una voce che salta soltanto di un’ottava sulla stessa nota non conta come movimento.',
              'Non devono esserci due quinte o due ottave di seguito, nemmeno per moto contrario.',
              'Tra due quinte, o due ottave, devono passare almeno due minime. Per le quinte ne basta una se la seconda cade sul secondo tempo ed è di passaggio o raggiunta per moto contrario.',
              'Le voci non devono passare dall’unisono all’ottava, o viceversa, per moto retto o contrario (una voce che salta d’ottava sotto una nota tenuta non conta).',
              'Tranne che all’inizio e alla fine, non deve esserci un unisono sul primo tempo.',
              'Le voci non devono incrociarsi nella prima e nell’ultima battuta.',
              'Passando dall’accordo di V a quello di IV (il basso scende dal 5° al 4° grado) con la sensibile nella voce superiore, la sensibile deve salire alla tonica (falsa relazione di tritono). In maggiore, quando il basso scende dal 4° al 3° grado, la voce superiore non deve andare sulla sensibile.',
              'Non devono esserci più di tre terze o seste di seguito, contando ogni nota (una terza o sesta separata da un altro intervallo non continua la serie).',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Sono ammessi solo questi intervalli melodici: seconde e terze maggiori e minori, quarta e quinta giuste, sesta minore (ascendente o discendente) e ottava. Non si devono usare intervalli aumentati o diminuiti, la sesta maggiore, la settima o salti oltre l’ottava.',
              'Due salti nella stessa direzione non devono coprire insieme una settima o una nona.',
              'Non si devono usare note cromatiche.',
              'La stessa minima non deve essere ripetuta.',
              'Non si devono fare progressioni: la stessa formula tre volte di seguito, spostata sempre dello stesso intervallo in tutte le voci.',
            ],
          },
        ],
      },
      {
        heading: 'Suggerimenti',
        items: [
          'Evitare una minima di passaggio o di volta a distanza di seconda minore da una nota dell’altra voce (alla distanza di nona va bene; in semiminime è ammessa).',
          'Usare poche quinte e ottave sui primi tempi, circa una ogni quattro battute.',
          'Non oltrepassare con una voce la nota che l’altra ha appena lasciato.',
          'Non far durare un incrocio delle voci più di una battuta.',
          'Non allontanare le voci oltre una diciassettesima.',
          'Evitare che una nota di una voce sia subito alterata nell’altra (falsa relazione).',
          'Alzare la settima che in minore sale alla tonica (può restare naturale se un’altra voce la ha naturale nella stessa battuta o in quella vicina), e far andare la sesta alzata alla sensibile.',
          'Evitare, sul 2° e sul 5° grado, una sesta senza terza dopo un accordo con la nota che ne sarebbe la quarta: si sente come un accordo di quarta e sesta.',
          'Cambiare direzione dopo un salto di quarta o più.',
          'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse), né più di due salti di seguito.',
          'Toccare la nota più alta una volta sola.',
          'Non percorrere in una sola direzione una quarta o quinta aumentata, salvo proseguire poi di un semitono in salita o di un grado in discesa.',
          'Restare entro un’undicesima tra la nota più bassa e la più alta.',
          'Evitare di ripetere subito lo stesso disegno (le stesse note nello stesso ordine): in semiminime due note alternate due volte nella stessa battuta (Do Re Do Re) o una battuta uguale alla precedente, mentre un piccolo disegno ripreso da una battuta all’altra va bene; in minime il terzo ritorno sulla stessa nota (Do Re Do Re Do) o un disegno di tre o quattro note ripetuto di seguito.',
        ],
      },
      {
        heading: 'Osservazioni',
        items: [
          'È tollerato un unisono sul secondo tempo.',
          'È tollerato un breve incrocio delle voci a metà esercizio.',
          'Con il contrappunto sopra il canto fermo è tollerata una legatura dalla seconda minima della terzultima battuta alla prima della penultima. È un ritardo come nella quarta specie: preparato da una consonanza e, se dissonante (settima o quarta), risolto scendendo di grado. Nessun’altra legatura è ammessa.',
        ],
      },
    ],
  },
  3: {
    title: 'Contrappunto tonale · 3ª specie',
    summary: 'Quattro semiminime contro ogni nota del canto fermo.',
    sections: [
      {
        heading: 'Forma dell’esercizio',
        items: [
          'Il contrappunto comincia con una pausa di semiminima.',
          'Ogni battuta ha quattro semiminime; l’ultima ha una semibreve.',
        ],
      },
      {
        heading: 'Errori',
        items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo le due voci devono essere consonanti.',
              'Sulla seconda, terza e quarta semiminima una dissonanza è ammessa solo come nota di passaggio o di volta: la voce deve arrivarci e uscirne per grado, e le note prima e dopo devono essere consonanti.',
              'Due semiminime dissonanti di seguito sono ammesse solo quando riempiono una quarta per grado, nella stessa direzione, tra due consonanze.',
              'Un unisono non deve essere ornato con una nota di volta.',
            ],
          },
          {
            heading: 'Inizio, fine e cadenza',
            items: [
              'La prima nota deve formare un unisono, una quinta o un’ottava con il canto fermo.',
              'L’ultima battuta deve avere la tonica in entrambe le voci, all’unisono o all’ottava.',
              'Nella cadenza le due voci devono arrivare sulla tonica per grado, una dalla sensibile e l’altra dal secondo grado. In alternativa il basso può saltare dalla dominante alla tonica.',
            ],
          },
          {
            heading: 'Accordi',
            items: [
              'Nella prima battuta, e nella penultima se è di semiminime, deve sentirsi un solo accordo; altrove al massimo due, di due semiminime ciascuno. Contano la nota sul primo tempo e le consonanze prese o lasciate per salto.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Le voci non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione. Una voce che salta soltanto di un’ottava sulla stessa nota non conta come movimento.',
              'Non devono esserci due quinte o due ottave di seguito, nemmeno per moto contrario.',
              'Tra due quinte, o due ottave, devono passare almeno quattro semiminime. Per moto contrario basta una semiminima, se la seconda non cade sul primo tempo; per due quinte basta anche che la seconda sia di passaggio o di volta, sempre fuori dal primo tempo. Due quinte entrambe sulla terza semiminima della loro battuta non sono ammesse. Una quinta diminuita seguita da una quinta giusta è salvata dalle note in mezzo, ma la quinta giusta non deve cadere sul primo tempo.',
              'Le voci non devono passare dall’unisono all’ottava, o viceversa, per moto retto o contrario (una voce che salta d’ottava sotto una nota tenuta non conta).',
              'Tranne che all’inizio e alla fine, non deve esserci un unisono sul primo tempo.',
              'Le voci non devono incrociarsi nella prima e nell’ultima battuta.',
              'Passando dall’accordo di V a quello di IV (il basso scende dal 5° al 4° grado) con la sensibile nella voce superiore, la sensibile deve salire alla tonica (falsa relazione di tritono). In maggiore, quando il basso scende dal 4° al 3° grado, la voce superiore non deve andare sulla sensibile.',
              'Non devono esserci più di tre terze o seste di seguito, contando ogni nota (una terza o sesta separata da un altro intervallo non continua la serie).',
              'Non si deve arrivare all’unisono da una seconda minore.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'La sesta minore deve restare dentro la battuta, senza attraversare la stanghetta.',
              'Sono ammessi solo questi intervalli melodici: seconde e terze maggiori e minori, quarta e quinta giuste, sesta minore (ascendente o discendente) e ottava. Non si devono usare intervalli aumentati o diminuiti, la sesta maggiore, la settima o salti oltre l’ottava.',
              'Due salti nella stessa direzione non devono coprire insieme una settima o una nona.',
              'Non si devono usare note cromatiche, salvo una nota di volta inferiore cromatica in semiminime (per esempio Re Do♯ Re).',
              'La stessa semiminima non deve essere ripetuta.',
              'Non si devono fare progressioni: la stessa formula tre volte di seguito, spostata sempre dello stesso intervallo in tutte le voci.',
              'Dentro una battuta non si devono arpeggiare per salti quattro o più note dello stesso accordo.',
            ],
          },
        ],
      },
      {
        heading: 'Suggerimenti',
        items: [
          'Evitare, dopo una semiminima, di passare alla battuta seguente con un salto di terza che continua il moto nella stessa direzione (per esempio La Si Do Re | Fa).',
          'Usare con molta discrezione, in semiminime, il salto d’ottava che torna subito sulla stessa nota.',
          'Usare poche quinte e ottave sui primi tempi, circa una ogni quattro battute.',
          'Non oltrepassare con una voce la nota che l’altra ha appena lasciato.',
          'Non far durare un incrocio delle voci più di una battuta.',
          'Non allontanare le voci oltre una diciassettesima.',
          'Evitare che una nota di una voce sia subito alterata nell’altra (falsa relazione).',
          'Alzare la settima che in minore sale alla tonica (può restare naturale se un’altra voce la ha naturale nella stessa battuta o in quella vicina), e far andare la sesta alzata alla sensibile.',
          'Non far tornare la stessa figura (stessi movimenti e stesso ritmo) tre volte in cinque battute.',
          'Evitare, sul 2° e sul 5° grado, una sesta senza terza dopo un accordo con la nota che ne sarebbe la quarta: si sente come un accordo di quarta e sesta.',
          'Cambiare direzione dopo un salto di quarta o più.',
          'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse), né più di due salti di seguito.',
          'Toccare la nota più alta una volta sola; ripeterla per ornarla è ammesso.',
          'Non percorrere in una sola direzione una quarta o quinta aumentata, salvo proseguire poi di un semitono in salita o di un grado in discesa.',
          'Restare entro un’undicesima tra la nota più bassa e la più alta.',
          'Evitare di ripetere subito lo stesso disegno (le stesse note nello stesso ordine): in semiminime due note alternate due volte nella stessa battuta (Do Re Do Re) o una battuta uguale alla precedente, mentre un piccolo disegno ripreso da una battuta all’altra va bene; in minime il terzo ritorno sulla stessa nota (Do Re Do Re Do) o un disegno di tre o quattro note ripetuto di seguito.',
        ],
      },
      {
        heading: 'Osservazioni',
        items: [
          'È tollerato un unisono fuori dal primo tempo.',
          'È tollerato un breve incrocio delle voci a metà esercizio.',
        ],
      },
    ],
  },
  4: {
    title: 'Contrappunto tonale · 4ª specie',
    summary: 'Sincope: la seconda minima di ogni battuta è legata alla prima della seguente. La nota legata può essere dissonante (un ritardo) se è preparata e risolta.',
    sections: [
      {
        heading: 'Forma dell’esercizio',
        items: [
          'Il contrappunto comincia con una pausa di minima.',
          'Ogni battuta ha due minime, e la seconda si lega alla battuta seguente.',
          'Nell’ultima battuta c’è una semibreve, a cui non si lega.',
        ],
      },
      {
        heading: 'Errori',
        items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo una dissonanza deve essere un ritardo: una nota legata, preparata da una consonanza e risolta scendendo di grado su una consonanza.',
              'I ritardi devono essere 4-3, 7-6 o 9-8 con il contrappunto sopra, 2-3, 4-5 o 9-10 con il contrappunto sotto. Non si usano 2-1 sopra e 7-8 sotto.',
              'Il secondo tempo deve essere consonante; solo dove la sincope è interrotta può essere una nota di passaggio o di volta.',
            ],
          },
          {
            heading: 'Inizio, fine e cadenza',
            items: [
              'La prima nota deve formare un unisono, una quinta o un’ottava con il canto fermo.',
              'L’ultima battuta deve avere la tonica in entrambe le voci, all’unisono o all’ottava.',
              'Nella cadenza le due voci devono arrivare sulla tonica per grado, una dalla sensibile e l’altra dal secondo grado. In alternativa il basso può saltare dalla dominante alla tonica.',
              'Quando il canto fermo lo consente (il 2° grado nella penultima battuta, con la tonica che può essere preparata da una consonanza), la penultima battuta deve contenere un ritardo dissonante che porta alla cadenza.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Non devono esserci quinte o ottave sul secondo tempo di due battute vicine. Fa eccezione la catena 5-6 con la voce sincopata sotto (la sesta sul primo tempo dà il senso di due accordi).',
              'Togliendo le sincopi non devono restare quinte o ottave di seguito: dopo una sincope interrotta, un ritardo dissonante che si risolve su una quinta o un’ottava non deve seguire per moto retto la stessa consonanza sul primo tempo della battuta prima.',
              'Le voci non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione. Una voce che salta soltanto di un’ottava sulla stessa nota non conta come movimento.',
              'Non devono esserci due quinte o due ottave di seguito, nemmeno per moto contrario.',
              'Le voci non devono passare dall’unisono all’ottava, o viceversa, per moto retto o contrario (una voce che salta d’ottava sotto una nota tenuta non conta).',
              'Tranne che all’inizio e alla fine, non deve esserci un unisono sul primo tempo.',
              'Le voci non devono incrociarsi nella prima e nell’ultima battuta.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Sono ammessi solo questi intervalli melodici: seconde e terze maggiori e minori, quarta e quinta giuste, sesta minore (ascendente o discendente) e ottava. Non si devono usare intervalli aumentati o diminuiti, la sesta maggiore, la settima o salti oltre l’ottava.',
              'Due salti nella stessa direzione non devono coprire insieme una settima o una nona.',
              'Non si devono usare note cromatiche.',
              'La nota sincopata non deve essere ripetuta.',
              'La sincope non deve mancare in più della metà delle battute che la permettono: sarebbe un contrappunto di seconda specie.',
              'Non si devono fare progressioni: la stessa formula tre volte di seguito, spostata sempre dello stesso intervallo in tutte le voci.',
            ],
          },
        ],
      },
      {
        heading: 'Suggerimenti',
        items: [
          'Evitare una minima di passaggio a distanza di seconda minore da una nota dell’altra voce, nelle battute senza legatura (alla distanza di nona va bene).',
          'Usare con riserva il ritardo 4-5 con il contrappunto sotto.',
          'Preferire le sincopi dissonanti: quelle consonanti non devono superare i tre quinti delle legature.',
          'Interrompere la sincope solo di rado, quando non c’è altro modo: ogni interruzione costa.',
          'Usare poche quinte e ottave sul secondo tempo, circa una ogni quattro battute.',
          'Non oltrepassare con una voce la nota che l’altra ha appena lasciato.',
          'Non far durare un incrocio delle voci più di una battuta.',
          'Non allontanare le voci oltre una diciassettesima.',
          'Evitare che una nota di una voce sia subito alterata nell’altra (falsa relazione).',
          'Alzare la settima che in minore sale alla tonica (può restare naturale se un’altra voce la ha naturale nella stessa battuta o in quella vicina), e far andare la sesta alzata alla sensibile.',
          'Evitare, sul 2° e sul 5° grado, una sesta senza terza dopo un accordo con la nota che ne sarebbe la quarta: si sente come un accordo di quarta e sesta.',
          'Cambiare direzione dopo un salto di quarta o più.',
          'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse), né più di due salti di seguito.',
          'Toccare la nota più alta una volta sola.',
          'Non percorrere in una sola direzione una quarta o quinta aumentata, salvo proseguire poi di un semitono in salita o di un grado in discesa.',
          'Restare entro un’undicesima tra la nota più bassa e la più alta.',
          'Evitare di ripetere subito lo stesso disegno (le stesse note nello stesso ordine): in semiminime due note alternate due volte nella stessa battuta (Do Re Do Re) o una battuta uguale alla precedente, mentre un piccolo disegno ripreso da una battuta all’altra va bene; in minime il terzo ritorno sulla stessa nota (Do Re Do Re Do) o un disegno di tre o quattro note ripetuto di seguito.',
        ],
      },
      {
        heading: 'Osservazioni',
        items: [
          'È tollerata, anche se debole, un’ottava sul primo tempo di due battute vicine (le quinte sono libere).',
          'Sono tollerate le quinte sul secondo tempo di due battute vicine, se raggiunte per moto contrario.',
          'È tollerato un unisono sul secondo tempo.',
          'È tollerato un breve incrocio delle voci a metà esercizio.',
        ],
      },
    ],
  },
  5: {
    title: 'Contrappunto tonale · 5ª specie',
    summary: 'Il contrappunto fiorito: minime, semiminime, crome e legature. Ogni valore segue le regole della sua specie.',
    sections: [
      {
        heading: 'Forma dell’esercizio',
        items: [
          'Ogni battuta ha due minime; una minima e due semiminime; due semiminime e una minima; oppure quattro semiminime.',
          'Due crome possono prendere il posto della seconda o della quarta semiminima; le due coppie nella stessa battuta solo con riserva (vedi i suggerimenti).',
          'Una battuta può anche cominciare con una minima puntata, seguita da una semiminima o da due crome (vedi i suggerimenti).',
          'La semibreve si usa solo nell’ultima battuta.',
        ],
      },
      {
        heading: 'Errori',
        items: [],
        groups: [
          {
            heading: 'Dissonanze',
            items: [
              'Sul primo tempo una dissonanza deve essere un ritardo di seconda, quarta o settima (non 2-1 sopra né 7-8 sotto), preparato da almeno una minima e risolto scendendo di grado su una consonanza sul secondo tempo della battuta. Se il ritardo dura una semiminima, prima della risoluzione può esserci una variante: una semiminima o due crome, consonanti o no, per grado o per salto.',
              'Il ritardo non deve risolvere sulla seconda semiminima per poi lasciare la nota di risoluzione: così se ne diminuisce il valore.',
              'Fuori dal primo tempo minime, semiminime e crome possono essere dissonanti solo come note di passaggio o di volta, per grado e tra consonanze. Una nota che si lega in avanti deve essere consonante.',
              'Due semiminime dissonanti di seguito sono ammesse solo quando riempiono una quarta per grado, nella stessa direzione, tra due consonanze.',
              'Un unisono non deve essere ornato con una nota di volta.',
            ],
          },
          {
            heading: 'Inizio, fine e cadenza',
            items: [
              'La prima nota deve formare un unisono, una quinta o un’ottava con il canto fermo.',
              'L’ultima battuta deve avere la tonica in entrambe le voci, all’unisono o all’ottava.',
              'Nella cadenza le due voci devono arrivare sulla tonica per grado, una dalla sensibile e l’altra dal secondo grado. In alternativa il basso può saltare dalla dominante alla tonica.',
              'Quando il canto fermo lo consente (il 2° grado nella penultima battuta, con la tonica che può essere preparata da una consonanza), la penultima battuta deve contenere un ritardo dissonante che porta alla cadenza.',
            ],
          },
          {
            heading: 'Accordi',
            items: [
              'Nella prima battuta, e nella penultima se è di semiminime, deve sentirsi un solo accordo; altrove al massimo due, di due semiminime ciascuno. Contano la nota sul primo tempo e le consonanze prese o lasciate per salto.',
            ],
          },
          {
            heading: 'Moto tra le voci',
            items: [
              'Le voci non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione. Una voce che salta soltanto di un’ottava sulla stessa nota non conta come movimento.',
              'Non devono esserci due quinte o due ottave di seguito, nemmeno per moto contrario.',
              'Due quinte, o due ottave, a distanza devono essere abbastanza lontane: due minime o quattro semiminime, salvo se la seconda cade fuori dal primo tempo ed è salvata dal moto contrario o dal grado. Non contano quelle formate dalle note di variante tra un ritardo e la sua risoluzione.',
              'Un ritardo dissonante in mezzo non deve essere usato per separare due quinte o due ottave.',
              'Le voci non devono passare dall’unisono all’ottava, o viceversa, per moto retto o contrario (una voce che salta d’ottava sotto una nota tenuta non conta).',
              'Tranne che all’inizio e alla fine, non deve esserci un unisono sul primo tempo.',
              'Le voci non devono incrociarsi nella prima e nell’ultima battuta.',
              'Passando dall’accordo di V a quello di IV (il basso scende dal 5° al 4° grado) con la sensibile nella voce superiore, la sensibile deve salire alla tonica (falsa relazione di tritono). In maggiore, quando il basso scende dal 4° al 3° grado, la voce superiore non deve andare sulla sensibile.',
              'Non si deve arrivare all’unisono da una seconda minore.',
            ],
          },
          {
            heading: 'Melodia',
            items: [
              'Le due crome di una coppia devono procedere per grado.',
              'Sono ammessi solo questi intervalli melodici: seconde e terze maggiori e minori, quarta e quinta giuste, sesta minore (ascendente o discendente) e ottava. Non si devono usare intervalli aumentati o diminuiti, la sesta maggiore, la settima o salti oltre l’ottava.',
              'Due salti nella stessa direzione non devono coprire insieme una settima o una nona.',
              'Non si devono usare note cromatiche, salvo una nota di volta inferiore cromatica in semiminime (per esempio Re Do♯ Re).',
              'La stessa minima, semiminima o croma non deve essere ripetuta.',
              'La stessa figura ritmica (gli stessi valori, legature comprese) non deve tornare per più di due battute di seguito.',
              'La quinta specie è un miscuglio delle specie precedenti: le battute che ripetono lo stesso valore prevalente oltre la seconda di seguito non devono essere più della metà.',
              'A due voci non si deve usare la minima puntata dentro la battuta.',
              'Non si devono fare progressioni: la stessa formula tre volte di seguito, spostata sempre dello stesso intervallo in tutte le voci.',
              'Dentro una battuta non si devono arpeggiare per salti quattro o più note dello stesso accordo.',
            ],
          },
        ],
      },
      {
        heading: 'Suggerimenti',
        items: [
          'Non avere più di tre terze o seste di seguito, contando ogni nota.',
          'Cominciare con una pausa di minima o di semiminima.',
          'Usare con riserva il ritardo 4-5 con il contrappunto sotto.',
          'Non lasciare le crome per salto.',
          'Non far seguire a due semiminime battute una minima non legata: la linea zoppica (non conta una prima semiminima legata dalla battuta precedente).',
          'Non usare più di due crome in una battuta; quattro solo divise due e due.',
          'Non usare lo stesso valore prevalente per più di due battute di seguito (una battuta di minime che comincia con una nota legata è una sincope e conta a sé): è consigliabile cambiarlo a metà battuta (per esempio una minima e due semiminime), non da una battuta all’altra.',
          'Evitare una minima di passaggio o di volta a distanza di seconda minore da una nota dell’altra voce (alla distanza di nona va bene; in semiminime è ammessa).',
          'Evitare, dopo una semiminima, di passare alla battuta seguente con un salto di terza che continua il moto nella stessa direzione (per esempio La Si Do Re | Fa).',
          'Usare con molta discrezione, in semiminime, il salto d’ottava che torna subito sulla stessa nota.',
          'Usare poche quinte e ottave sui primi tempi, circa una ogni quattro battute.',
          'Non oltrepassare con una voce la nota che l’altra ha appena lasciato.',
          'Non far durare un incrocio delle voci più di una battuta.',
          'Non allontanare le voci oltre una diciassettesima.',
          'Evitare che una nota di una voce sia subito alterata nell’altra (falsa relazione).',
          'Alzare la settima che in minore sale alla tonica (può restare naturale se un’altra voce la ha naturale nella stessa battuta o in quella vicina), e far andare la sesta alzata alla sensibile.',
          'Non far tornare la stessa figura (stessi movimenti e stesso ritmo) tre volte in cinque battute.',
          'Evitare, sul 2° e sul 5° grado, una sesta senza terza dopo un accordo con la nota che ne sarebbe la quarta: si sente come un accordo di quarta e sesta.',
          'Cambiare direzione dopo un salto di quarta o più.',
          'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse), né più di due salti di seguito.',
          'Toccare la nota più alta una volta sola; ripeterla per ornarla è ammesso.',
          'Non percorrere in una sola direzione una quarta o quinta aumentata, salvo proseguire poi di un semitono in salita o di un grado in discesa.',
          'Restare entro un’undicesima tra la nota più bassa e la più alta.',
          'Evitare di ripetere subito lo stesso disegno (le stesse note nello stesso ordine): in semiminime due note alternate due volte nella stessa battuta (Do Re Do Re) o una battuta uguale alla precedente, mentre un piccolo disegno ripreso da una battuta all’altra va bene; in minime il terzo ritorno sulla stessa nota (Do Re Do Re Do) o un disegno di tre o quattro note ripetuto di seguito.',
        ],
      },
      {
        heading: 'Osservazioni',
        items: [
          'È tollerato un unisono fuori dal primo tempo.',
          'È tollerato un breve incrocio delle voci a metà esercizio.',
          'È tollerata, ma poco usata, la risoluzione toccata sulla seconda semiminima e ribattuta sul secondo tempo.',
          'È ammessa in via eccezionale una settima minore sincopata sopra il basso che si risolve solo sulla battuta seguente, se il resto della battuta è fiorito al di sopra di essa.',
        ],
      },
    ],
  },
};

/** The rules of the canon, by topic (the full page; the examples built by the solver are under it, see `canonTheoryScreen`). */
export const THEORY_CANON_IT: SpeciesTheory = {
  title: 'Canone',
  summary:
    'Il canone è difficile e viene dopo le cinque specie: qui è spiegato passo per passo. Scrivi una melodia, la proposta; la risposta la imita da sola, a una certa distanza di tempo e di intervallo, e compare sul rigo sotto o sopra mentre scrivi. Tu scrivi la proposta, le parti libere delle due voci e, se vuoi, cambi le alterazioni della risposta; poi premi “Correggi”. Il controllo guarda la copia fedele e, soprattutto, il contrappunto tra le due voci. Sotto la spiegazione ci sono alcuni canoni di esempio: per ogni famiglia uno corretto e uno con un errore voluto, segnato in rosso.',
  sections: [
    {
      heading: 'Che cos’è un canone',
      items: [
        'Un canone è una melodia imitata da una seconda voce, nota per nota, mentre la prima continua. La prima voce è la proposta, la seconda la risposta (in inglese leader e follower).',
        'La difficoltà è che le due voci suonano insieme la stessa melodia sfasata: ogni nota che scrivi nella proposta deve andare bene con le note che la risposta sta cantando in quel momento, che sono note scritte prima. Scegli quindi ogni nota pensando a due cose: alla melodia e a ciò che la risposta suonerà contro di essa.',
        'Il canone dura da 8 a 14 battute. L’ultima battuta è una semibreve in entrambe le voci e il canone finisce con un’ottava o un unisono sulla tonica (anche una terza sopra la tonica è tollerata).',
        'I valori sono quelli del fiorito: minime, semiminime, coppie di crome e legature, come nella quinta specie tonale. La risposta ha gli stessi valori della proposta, salvo aumentazione e diminuzione.',
      ],
    },
    {
      heading: 'Il canone a tre voci',
      items: [
        'Nel menu, sotto “Tre voci”, il pulsante “Canone” apre il canone a tre voci: la proposta e due risposte che la imitano, una dopo l’altra. Le impostazioni “Intervallo della prima risposta” e “Entrata della prima risposta” valgono per la prima, “Intervallo della seconda risposta” e “Entrata della seconda risposta” per la seconda; le entrate sono sempre a battuta intera, e la seconda viene dopo la prima.',
        'Si scrive come nel canone a due voci: scrivi solo la proposta (e le parti libere), le due risposte compaiono da sole sui loro righi. Le alterazioni si cambiano su ciascuna risposta. Le voci sono ordinate per altezza dall’alto in basso secondo gli intervalli scelti. La coda libera può durare da 1 a 4 battute.',
        'La verifica guarda la copia fedele, le regole di ogni coppia di voci e gli accordi delle tre voci: le regole sono nelle liste più sotto.',
        'Si possono scegliere tutte le impostazioni che hanno senso, ma non tutte sono comode: se una si rivela troppo difficile, cambia gli intervalli o le entrate. Non c’è la soluzione mostrata: scrivi, ascolta e premi “Correggi”.',
      ],
    },
    {
      heading: 'Il canone sul canto fermo',
      items: [
        'Nel canone a tre voci (menu “Tre voci”, pulsante “Canone”) l’impostazione “Canto fermo” su “Sì” mette un canto fermo dato al posto della seconda risposta: la proposta e una risposta cantano sopra di esso, tre voci in tutto. Scrivi solo la proposta (e le parti libere); la risposta compare da sola e il canto fermo non si modifica.',
        '“Canto fermo nella voce” lo mette al soprano, al contralto, al tenore o al basso (è la scelta iniziale); “Nuovo canto fermo” ne prepara un altro. Puoi scegliere gli stessi tipi di canone del canone a due voci.',
        'Comincia dal canto fermo: ogni nota della proposta deve andare d’accordo con la nota del canto fermo che suona insieme, e anche con quella che la risposta incontrerà una battuta dopo (o dopo la distanza scelta). Guarda quindi avanti prima di scrivere.',
        'La verifica guarda ogni coppia di voci e, da quando sono entrate tutte, gli accordi che le tre voci formano a ogni battuta. La melodia del canto fermo non viene giudicata.',
        'Alla penultima battuta le tre voci devono formare un accordo di dominante. Con il canto fermo al basso sul secondo grado è l’accordo di sesta sul settimo grado (in do: re, fa, si): le due voci superiori formano tra loro un tritono, che qui è permesso.',
      ],
    },
    {
      heading: 'Tre voci in imitazione sul canto fermo',
      items: [
        'Nel canone a quattro voci (menu “Quattro voci”, pulsante “Canone”) l’impostazione “Canto fermo” su “Sì” mette un canto fermo dato al posto della terza risposta: la proposta e due risposte sopra di esso, quattro voci in tutto. Come nel canone sul canto fermo a tre voci, scrivi solo la proposta (e le parti libere); le due risposte compaiono da sole, il canto fermo non si modifica e “Nuovo canto fermo” ne prepara un altro.',
        'Ogni risposta ha il suo intervallo, la sua entrata (una battuta dopo la precedente, o più) e, se vuoi, la sua inversione. Il punto di partenza è una risposta alla quinta sopra dopo una battuta e una all’ottava sopra dopo due, con il canto fermo al basso.',
        'La verifica è quella degli altri canoni con più voci: ogni coppia di voci, poi gli accordi di ogni battuta da quando sono entrate tutte e quattro. Alla penultima battuta l’accordo è di dominante (con il canto fermo al basso sul secondo grado, di sesta sul settimo grado). Non c’è una soluzione da mostrare: scrivi, ascolta e premi “Correggi”.',
      ],
    },
    {
      heading: 'Due voci in imitazione e una voce libera sul canto fermo',
      items: [
        'Nel canone a quattro voci, con “Canto fermo” su “Sì”, l’impostazione “Voce libera” su “Sì” mette una voce libera al posto della seconda risposta: la proposta e una risposta imitano, il canto fermo è dato, e la quarta voce la scrivi tu dall’inizio alla fine, senza imitare nulla. Dice solo se sta sopra o sotto le voci in imitazione.',
        'La voce libera è giudicata come ogni altra melodia (salti, ritmo fiorito, ultima battuta in semibreve) e deve andare d’accordo con tutte le altre voci a ogni nota. Gli accordi di ogni battuta si controllano da quando è entrata la risposta.',
        'Di solito si comincia dalla voce libera dopo aver scritto la proposta: essa può riempire i vuoti dell’armonia, muoversi per moto contrario alle voci in imitazione e preparare la cadenza. Con “Voce libera” su “No” torna la seconda risposta.',
      ],
    },
    {
      heading: 'Il canone a quattro voci',
      items: [
        'Sotto “Quattro voci” il pulsante “Canone” apre il canone a quattro voci: la proposta e tre risposte, ciascuna con la sua entrata dopo la precedente. Scrivi solo la proposta (e le parti libere); le tre risposte compaiono da sole sui loro righi.',
        'Il punto di partenza è un canone all’unisono con le entrate a una battuta di distanza, il più facile da costruire; intervalli, entrate e inversioni di ogni risposta si possono cambiare, sapendo che molte combinazioni sono molto difficili.',
        'La verifica è quella del canone a tre voci, con quattro voci: ogni coppia di voci, poi gli accordi di ogni battuta quando tutte sono entrate. Con quattro voci l’unisono in mezzo tra tenore e basso è solo un suggerimento. Non c’è una soluzione da mostrare: scrivi, ascolta e premi “Correggi”.',
      ],
    },
    {
      heading: 'Il canone infinito',
      items: [
        'Con “Canone infinito: Sì” il canone non finisce: quando la proposta è arrivata in fondo ricomincia dall’inizio, e così ogni risposta. Si può scegliere con due, tre o quattro voci, per moto retto o contrario, con entrate a battute intere e senza canto fermo.',
        'Scrivi solo la proposta: le sue ultime battute, tante quante ne aspetta l’ultima risposta, sono di nuovo il suo inizio e si scrivono da sole. I segni di ritornello mostrano la parte che si ripete, dall’ultima entrata alla fine. “Ascolta” la fa sentire più volte, finché non premi stop.',
        'Non c’è coda, non c’è cadenza e non c’è una semibreve alla fine. In cambio bisogna curare il ritorno: l’ultima nota della proposta deve andare bene con la prima, nella melodia e contro le altre voci. “Correggi” ascolta anche quel passaggio.',
      ],
    },
    {
      heading: 'Il canone in tre',
      items: [
        'Con “Misura: 3/4” ogni battuta ha tre semiminime e solo la prima è forte. Si può scegliere con due, tre o quattro voci e per ogni tipo di canone, ma non con il canto fermo, che è in semibrevi. Cambiare la misura svuota il foglio (“Annulla” lo riporta).',
        'Una battuta può contenere una minima puntata, una minima e un altro tempo, una semiminima puntata con la sua croma, una croma, una semiminima e una croma, semiminime e coppie di crome. L’ultima battuta è una minima puntata. Una nota che arriva alla fine della battuta si può legare alla battuta dopo; le pause sono di una semiminima o di una battuta intera.',
        'Le regole sono le stesse, ma la semiminima ha il posto che in quattro ha la minima, e la croma quello della semiminima: sul primo tempo le voci sono consonanti, o c’è un ritardo preparato che scende di grado; sul secondo e sul terzo tempo una dissonanza può essere di passaggio.',
        'Le risposte entrano dopo una o più battute intere. A contrattempo la risposta entra sul secondo o sul terzo tempo.',
      ],
    },
    {
      heading: 'Come si usa la schermata, passo per passo',
      items: [
        '1. In alto c’è “Impostazioni del canone” (si apre toccandola). Per cominciare puoi lasciare quello che c’è: per moto retto, risposta all’ottava sotto, tonale, entrata dopo 1 battuta, 10 battute, 1 battuta di coda. Ogni impostazione è spiegata nella sezione successiva.',
        '2. Sotto ci sono i due righi: sul rigo della proposta i cerchi tratteggiati sono le caselle vuote. Scegli il valore (semibreve, minima, semiminima, croma) nella fila delle durate e tocca il rigo nel punto della riga o dello spazio che vuoi: la nota va nella casella più vicina, scritta come vuole la tonalità, e si sente un breve suono. Il tasto “Legatura” lega l’ultima nota di una battuta alla prima della successiva dove è ammesso.',
        'Il tasto con la pausa scrive una pausa del valore scelto (semiminima, minima o battuta intera) nella casella selezionata: la risposta la ripete. Una pausa serve a far sentire l’entrata di una voce o a dare respiro alla linea; si cancella come una nota.',
        '3. Guarda il rigo della risposta: la sua prima battuta (o le prime) è una pausa, l’attesa dell’entrata; poi, a ogni nota che scrivi nella proposta, compare la nota corrispondente della risposta. Dove la proposta non è ancora scritta la risposta resta un cerchio tratteggiato. Non puoi scrivere o cancellare le note imitate della risposta: seguono sempre la proposta.',
        '4. Per cambiare una nota: toccala per selezionarla (comparirà il cursore) e usa le frecce su e giù, i tasti diesis, bequadro e bemolle, “Cancella”. “Annulla” e “Ripeti” (le due frecce curve) tornano indietro e avanti di un passo, anche dopo un cambio di impostazioni; nessuna richiesta di conferma, l’annulla è la tua rete di sicurezza.',
        '5. Per ascoltare: “Ascolta tutto” suona le due voci, “Ascolta la proposta” solo la proposta; la velocità si cambia nel riquadro del tempo, con l’unità (semibreve, minima, semiminima) accanto. Le caselle vuote tacciono, quindi puoi ascoltare anche un canone a metà.',
        '6. Le linee verticali tratteggiate sul foglio segnano dove la proposta smette di essere imitata, dove entra la risposta e dove la risposta smette di imitare: dopo quei segni le note le scrivi tu (vedi “Le parti libere”).',
        '7. Quando una nota della risposta non va bene (un intervallo che la risposta tonale ha reso eccedente, un tritono) puoi alterarla: tocca la nota della risposta e premi diesis, bequadro o bemolle (vedi “Le alterazioni della risposta”).',
        '8. Scrivi la parte libera della proposta (le ultime battute, dopo il segno di fine imitazione) e quella della risposta, compresa la coda, fino a riempire tutte le caselle. Finché ne resta una vuota, “Correggi” è spento.',
        '9. Premi “Correggi”: compaiono il punteggio su 100, se l’esercizio è superato o no e l’elenco dei messaggi, ognuno con la battuta; le note coinvolte sono colorate. Qualsiasi modifica cancella il risultato, e puoi correggere e ricorreggere quanto vuoi. Il lavoro è salvato da solo e lo ritrovi quando rientri.',
      ],
    },
    {
      heading: 'Le impostazioni, una per una',
      items: [
        'Tipo di canone (solo a due voci): “Per moto retto”, “Per moto contrario”, “Retrogrado”, “Per aumentazione”, “Per diminuzione”, “A contrattempo”, in ordine di difficoltà crescente. Le altre impostazioni mostrate dipendono dal tipo. Il numero di voci si sceglie dal menu del contrappunto. Cambiare la tonalità cancella il foglio e ricomincia da capo (con “Annulla” lo ritrovi); le altre impostazioni tengono le battute della proposta che ancora vanno bene e cancellano le altre.',
        'Intervallo della risposta: a che altezza imita la risposta, dall’unisono alla settima, e sopra o sotto la proposta. Un canone all’ottava è il più semplice da sentire; all’unisono o alla seconda le voci si incrociano di continuo (l’incrocio allora è solo un’osservazione). Con l’inversione questa impostazione diventa “La risposta sta sopra / sotto la proposta”.',
        'Tipo di risposta: “Tonale” sposta ogni nota degli stessi gradi della scala, quindi gli intervalli possono cambiare specie (una quarta giusta può diventare eccedente) e la risposta resta nella tonalità; “Reale” sposta ogni nota dello stesso numero di semitoni, gli intervalli restano identici ma la risposta può uscire dalla tonalità e servono alterazioni. All’ottava le due risposte coincidono. Con tre o quattro voci la scelta vale per tutte le risposte. Scegliendo un valore, le altre impostazioni possono spostarsi quanto basta perché il canone sia possibile.',
        'Moto contrario (inversione): la risposta capovolge i movimenti della proposta: dove la proposta sale di tre gradi la risposta scende di tre gradi. Il capovolgimento avviene attorno a un asse: sul 1° grado la tonica risponde con la tonica (quarta e quinta si scambiano); sul 3° la tonica risponde con la mediante (in maggiore è lo specchio esatto della scala); sul 5° la tonica risponde con la dominante (la terza resta ferma, lo schema più usato). Se la proposta ha un’alterazione, anche il suo capovolgimento è alterato.',
        'Retrogrado: la risposta canta all’indietro ogni tratto della proposta, dall’ultima nota alla prima, e i tratti restano in ordine. “Il retrogrado procede” sceglie la lunghezza del tratto: una battuta o una frase di due battute. L’entrata è a battuta intera, dopo il primo tratto, così la risposta riprende sempre qualcosa che si è già sentito; nessuna nota o legatura della proposta può passare da un tratto al successivo. Si può unire al moto contrario.',
        'A contrattempo: la risposta entra dopo un numero dispari di semiminime (una, tre, cinque…), così ciò che nella proposta cade sul tempo forte nella risposta cade sul debole, e viceversa. Le note che ne risultano a cavallo del tempo sono scritte come semiminime legate. La parte imitata della proposta finisce a metà di un tempo, con una semiminima.',
        'Aumentazione e diminuzione: con l’aumentazione le note della risposta durano il doppio e perciò la proposta è imitata solo nella prima parte; con la diminuzione durano la metà: la risposta corre il doppio e potrebbe raggiungere una nota che la proposta non ha ancora cantato, quindi il ritardo deve essere almeno la metà della lunghezza del canone (coda esclusa) e nella proposta le crome non sono possibili.',
        'Entrata della risposta: il ritardo, in mezze battute (mezza battuta, 1 battuta, 1 battuta e mezza…). Con mezza battuta la risposta entra sul tempo debole: le due voci si muovono in tempi diversi, nascono note tenute e ritardi da controllare. Il ritardo non può superare la parte imitata della proposta, e la parte imitata deve durare almeno tre battute.',
        'Battute: la lunghezza totale, da 8 a 14 battute.',
        'Coda libera: le battute finali (da 1 a 4) che non sono imitate in nessuna voce: servono a chiudere con la cadenza.',
        'Tonalità: maggiore o minore e la tonica.',
      ],
    },
    {
      heading: 'Perché una nota della proposta può non avere risposta',
      items: [
        'La risposta mostra solo le note per cui la proposta esiste già: scrivendo in ordine sparso vedrai la risposta a macchie. È normale.',
        'Nel canone per moto contrario la risposta compare solo quando c’è la prima nota della proposta, perché l’asse parte da lì.',
        'Se una nota della proposta darebbe una risposta con un doppio diesis o un doppio bemolle (con una risposta reale, per esempio), quella nota resta senza risposta e sotto il foglio una riga lo dice; il resto della risposta appare lo stesso. Cambia la nota, il tipo di risposta, l’intervallo o la tonalità, e la risposta torna.',
        'Nella diminuzione una croma della proposta darebbe una risposta troppo breve, fuori dalla griglia di crome: anche qui la nota resta senza risposta e una riga lo dice.',
        '“Correggi” resta spento finché una nota non ha risposta o una casella è vuota.',
      ],
    },
    {
      heading: 'Le parti libere',
      items: [
        'L’ultima parte della proposta non ha una nota da imitare, perché la risposta non fa più in tempo a riprenderla: con un canone semplice è lunga quanto il ritardo. Anche la risposta ha un tratto libero in fondo (a volte mezza battuta o più, con l’aumentazione). In più c’è la coda: da 1 a 4 battute finali libere in tutte le voci.',
        'Le parti libere le scrivi tu, con i valori del fiorito, e valgono le regole del contrappunto. Servono a portare le voci alla cadenza.',
        'Il programma non ti lascia scrivere un valore che attraversa uno di questi segni; un ritmo delle parti libere che non si completa in un modo ammesso è un errore di struttura.',
        'La cadenza: la penultima sonorità ha la sensibile (alzata in minore) in una voce e il 2° grado nell’altra, che vanno entrambi alla tonica finale, per grado. Va bene ogni altra forma dell’accordo di dominante che si risolve: il basso che salta dalla dominante alla tonica, oppure sale dalla sensibile, mentre l’altra voce porta la sensibile, il 2° o il 4° grado. Con una sola battuta di coda la risposta arriva alla penultima battuta ancora imitando: di solito la sua ultima nota imitata deve essere il 2° grado o la sensibile, e l’altra voce porta l’altra nota. Se non ci riesci, cambia la nota della proposta a cui quella risposta corrisponde.',
      ],
    },
    {
      heading: 'Le alterazioni della risposta',
      items: [
        'Tocca una nota della risposta e usa diesis, bequadro o bemolle. Serve a correggere un intervallo che la risposta tonale ha reso eccedente o diminuito, o una falsa relazione.',
        'Ogni alterazione che cambi è un’osservazione (“la risposta è alterata qui”): nessuna penalità, in qualsiasi numero. Poi la nota è giudicata come ogni altra: un’alterazione che porta fuori tonalità è un errore (salvo il 6° e il 7° alzati in minore, se salgono come devono).',
        'L’alterazione resta mentre scrivi altre note della proposta. Se cambia la nota della proposta a cui quella risposta corrisponde, o l’impostazione cambia il suono di quella nota, l’alterazione si cancella: la nota torna come la calcola il programma.',
        'Le altezze (e la durata) delle note imitate non si cambiano: solo l’alterazione.',
        'In minore la risposta tonale non copia le note alzate (6° e 7°) della proposta: risponde con le note naturali, poi alza da sola il 7° grado che sale alla tonica e il 6° che sale a un 7° alzato.',
      ],
    },
    {
      heading: 'Come correggere gli errori più comuni',
      items: [
        'Dissonanza tra due note battute insieme: nel canone la nota nuova della proposta suona contro una nota vecchia della risposta. Scrivendo, guarda che cosa la risposta canta in quel momento e scegli per i punti d’appoggio una terza, una sesta, una quinta o un’ottava; le altre note si collegano per grado, come note di passaggio.',
        'Dissonanza sul tempo forte con note tenute: controlla che la nota tenuta fosse consonante quando fu battuta, che sia una seconda, quarta o settima e che l’altra voce scenda per grado su una consonanza; se non è possibile, cambia la nota o la durata.',
        'Quinte o ottave parallele tra proposta e risposta: cambia una delle due note, di solito la seconda, in modo che l’intervallo diventi una terza o una sesta.',
        'La cadenza: guarda la penultima battuta; la più semplice ha la sensibile in una voce e il 2° grado nell’altra, che vanno entrambi alla tonica per grado. Se la nota imitata della risposta è già una delle due, metti l’altra nella proposta; altrimenti cambia la nota della proposta che la determina. In minore alza la sensibile con il tasto ♯.',
        'In minore, 6° e 7° alzati: usa il 7° alzato solo per salire alla tonica e il 6° alzato solo per salire al 7° alzato; altrove usa le note naturali. Nella risposta tonale il programma lo fa da solo dove serve.',
        'Un messaggio sulla risposta che nella proposta non c’è (per esempio una quarta eccedente) viene dalla trasposizione: alterala (vedi sopra) o cambia la proposta in quel punto.',
        'Troppi suggerimenti: spesso vengono da una proposta con troppi salti o note ripetute; una proposta più cantabile, per grado e con pochi salti recuperati, dà meno suggerimenti anche nella risposta.',
        'Errore di struttura: controlla che ogni battuta sia una figura della quinta specie e che nessuna nota o legatura attraversi i segni tratteggiati.',
      ],
    },
  ],
  rules: [
    {
      heading: 'Forma dell’esercizio',
      items: [
        'Scrivi la proposta e le parti libere; le note imitate della risposta compaiono da sole.',
        'I valori sono quelli del fiorito: minime, semiminime, coppie di crome e legature.',
        'Il canone dura da 8 a 14 battute; l’ultima battuta è una semibreve in ogni voce.',
        'La risposta non comincia prima della sua entrata.',
      ],
    },
    {
      heading: 'Errori',
      items: [],
      groups: [
        {
          heading: 'Struttura',
          items: [
            'Ogni battuta della proposta e delle parti libere deve essere una figura della quinta specie.',
            'Le pause della proposta e delle parti libere durano una semiminima, una minima o una battuta. Tutte le voci devono cantare alla fine della penultima battuta, e nell’ultima non ci sono pause.',
            'Una volta cominciato il canone, le voci non devono tacere tutte insieme.',
            'La pausa iniziale della proposta non deve superare una battuta; dentro la linea una voce non deve tacere per più di due battute e mezza.',
            'Nessuna nota o legatura della proposta deve attraversare il segno di fine imitazione o, nel retrogrado, la fine di un tratto.',
            'Nella diminuzione la parte imitata della proposta non deve avere crome.',
            'Della risposta imitata puoi cambiare solo le alterazioni.',
          ],
        },
        {
          heading: 'Dissonanze',
          items: [
            'Due note che cominciano insieme devono essere consonanti (la quarta contro il basso è una dissonanza), salvo fuori dal primo tempo, quando le voci si muovono per moto contrario e la più rapida (o tutte e due, a valori uguali) procede per grado.',
            'Sul primo tempo una dissonanza con una nota tenuta deve essere un ritardo di seconda, quarta o settima (non 2-1 sopra né 7-8 sotto), preparato su una consonanza e risolto scendendo di grado; tra la nota tenuta e la risoluzione possono stare altre note, purché la risoluzione arrivi entro la battuta.',
            'Fuori dal primo tempo una nota battuta contro una nota tenuta può essere dissonante solo come nota di passaggio o di volta, per grado e tra consonanze (due crome di passaggio di seguito sono ammesse).',
            'Due semiminime dissonanti di seguito sono ammesse solo quando riempiono una quarta per grado, nella stessa direzione, tra due consonanze.',
          ],
        },
        {
          heading: 'Inizio, fine e cadenza',
          items: [
            'La proposta deve cominciare sul 1°, 3° o 5° grado.',
            'L’ultima nota deve essere la tonica in ogni voce (a due voci, all’unisono o all’ottava; la terza sopra la tonica è tollerata).',
            'A due voci, la penultima sonorità deve essere di dominante e risolversi: la voce grave arriva alla tonica dal secondo grado, dalla sensibile o saltando dalla dominante; nell’altra voce la sensibile sale alla tonica, il secondo grado va per grado, il quarto scende al terzo.',
          ],
        },
        {
          heading: 'Accordi',
          items: [
            'A tre e quattro voci, da quando sono entrate tutte, ogni voce deve essere consonante con il basso; due voci superiori possono stare a distanza di quarta giusta, e il tritono è ammesso solo nell’accordo diminuito di sesta.',
            'A tre e quattro voci la penultima battuta deve essere un accordo completo di dominante (in stato fondamentale o primo rivolto, anche con la settima) o l’accordo di sensibile in primo rivolto, e l’ultimo accordo deve essere di tonica, con la tonica al basso (in minore la terza può essere alzata).',
          ],
        },
        {
          heading: 'Moto tra le voci',
          items: [
            'Due voci non devono procedere per quinte o ottave parallele, nemmeno per moto contrario, né togliendo un ritardo che sta in mezzo (a tre e quattro voci quest’ultimo caso conta solo con il basso).',
            'Due quinte, o due ottave, per moto retto con una nota in mezzo sono errori se una delle due cade sul primo tempo; con due note in mezzo, sono errori se una cade sul primo tempo e una è presa per salto. A una battuta intera di distanza sono libere.',
            'Sul primo tempo due voci non devono arrivare a una quinta o a un’ottava muovendosi nella stessa direzione (a tre e quattro voci: le voci estreme).',
            'Le voci non devono passare dall’unisono all’ottava, o viceversa, per moto retto o contrario (una voce che salta d’ottava sotto una nota tenuta non conta).',
            'Un incrocio delle voci non deve far sentire due quinte o due ottave di seguito tra la nota più acuta e la più grave.',
            'Le voci non devono incrociarsi nella prima e nell’ultima battuta.',
          ],
        },
        {
          heading: 'Melodia',
          items: [
            'Sono ammessi solo questi intervalli melodici: seconde e terze maggiori e minori, quarta e quinta giuste, sesta minore (ascendente o discendente) e ottava; la sesta maggiore è solo un suggerimento. Non si devono usare intervalli aumentati o diminuiti, la settima o salti oltre l’ottava (un salto diminuito che nasce solo nella risposta è un suggerimento).',
            'Le due crome di una coppia devono procedere per grado.',
            'Non si devono usare note cromatiche, salvo una nota di volta inferiore cromatica in semiminime (per esempio Re Do♯ Re).',
          ],
        },
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Alzare la settima che in minore sale alla tonica (può restare naturale se un’altra voce la ha naturale nella stessa battuta o in quella vicina), e far andare la sesta alzata alla sensibile.',
        'Evitare l’unisono nel mezzo del canone, sul primo tempo.',
        'Passando dall’accordo di V a quello di IV (il basso scende dal 5° al 4° grado), portare alla tonica la sensibile della voce superiore; in maggiore, quando il basso scende dal 4° al 3° grado, non portare la voce superiore sulla sensibile (falsa relazione di tritono).',
        'Non ripetere la stessa minima, semiminima o croma (dopo una pausa è libero).',
        'Nella proposta, non usare la stessa figura ritmica (gli stessi valori, legature comprese) per più di due battute di seguito.',
        'Quando due voci attaccano insieme un tritono, risolverlo per grado nelle due voci: la quinta diminuita si chiude, la quarta eccedente si apre.',
        'Cambiare direzione dopo un salto di quarta o più.',
        'Non fare due salti di seguito nella stessa direzione (due terze sono ammesse), né più di due salti di seguito.',
        'Toccare la nota più alta una volta sola; ripeterla per ornarla è ammesso.',
        'Non coprire una settima o una nona con due salti nella stessa direzione, e non percorrere in una sola direzione una quarta o quinta aumentata, salvo proseguire poi di un semitono in salita o di un grado in discesa.',
        'Restare entro un’undicesima tra la nota più bassa e la più alta.',
        'Non far seguire a due semiminime una minima non legata: la linea zoppica.',
        'Non lasciare le crome per salto.',
        'Evitare una minima di passaggio o di volta a distanza di seconda minore da una nota di un’altra voce (alla distanza di nona va bene; in semiminime è ammessa).',
        'Evitare, dopo una semiminima, di passare alla battuta seguente con un salto di terza che continua il moto nella stessa direzione (per esempio La Si Do Re | Fa).',
        'Nella proposta, non usare lo stesso valore prevalente per più di due battute di seguito (una battuta di minime che comincia con una nota legata è una sincope e conta a sé): è consigliabile cambiarlo a metà battuta, non da una battuta all’altra.',
        'Evitare anche le quinte e ottave nascoste fuori dal primo tempo, e due quinte o ottave fuori dal primo tempo con una nota in mezzo.',
        'Non far durare un incrocio delle voci più di una battuta.',
        'Non oltrepassare con una voce la nota che la voce vicina ha appena lasciato.',
        'Evitare che una nota di una voce sia subito alterata nell’altra (falsa relazione).',
        'Non avere lo stesso intervallo (terza o sesta) più di tre volte di seguito.',
        'A due voci, non allontanare le voci oltre una diciassettesima e usare poche quinte e ottave sui primi tempi.',
        'A tre e quattro voci, non triplicare una nota, non raddoppiare la quinta di un accordo allo stato fondamentale, non allontanare le voci estreme oltre la diciassettesima né due voci superiori vicine oltre un’ottava per più di uno o due accordi.',
        'A tre e quattro voci, arrivare a una quinta o a un’ottava per moto retto con una voce interna solo muovendo una delle due voci per grado.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'È tollerata un’alterazione che cambi nella risposta: nessuna penalità.',
        'È tollerato un unisono fuori dal primo tempo.',
        'È tollerato il ritardo 4-5 con la voce tenuta in basso.',
        'È tollerato ripetere, invece di legarla, la nota che forma il ritardo, per prolungare l’imitazione.',
        'È tollerato un ritardo risolto dopo la metà della battuta, con altre note in mezzo.',
        'A due voci è tollerata la chiusura su una terza sopra la tonica.',
        'È tollerato un breve incrocio delle voci a metà canone (nei canoni all’unisono e alla seconda, sempre).',
        'A tre e quattro voci è tollerata la dominante in stato fondamentale nella cadenza, con il basso che salta alla tonica.',
      ],
    },
    {
      heading: 'Punteggio',
      items: [
        'Ogni errore toglie 38 punti, ogni suggerimento 4 (lo stesso ripetuto nella stessa battuta si paga una volta); le osservazioni non cambiano il punteggio.',
        'Se le terze e seste sono meno della metà degli intervalli tra le voci, o il moto contrario e obliquo (insieme) è sotto il 40%, si perdono fino a 15 punti ciascuno, in proporzione. Contano solo i punti in cui le due voci suonano.',
        'L’esercizio è superato con almeno 60 punti su 100: un errore da solo passa ancora, un errore più un suggerimento no.',
        'Un difetto della proposta che la risposta ripete è segnalato e pagato una volta sola.',
      ],
    },
  ],
};

/** The names of the families of canons shown with the examples on the theory page (same order as `CANON_FAMILIES`). */
export const THEORY_CANON_FAMILIES: readonly string[] = [
  'Canone semplice (alla quinta sopra, tonale)',
  'Per moto contrario (asse 1, la risposta sotto)',
  'Retrogrado, battuta per battuta (alla quinta sotto)',
  'Per aumentazione (all’ottava sotto)',
  'Per diminuzione (all’ottava sotto)',
  'A contrattempo (alla quinta sopra, entrata dopo tre semiminime)',
  'Sul canto fermo (risposta alla quarta sotto, canto fermo al basso)',
];

/** Mixed species (tonal, three or four voices): text only, no solver examples. */
/** The key changes of the tonal exercises (the setting "Modulazione"), added to the tonal species pages and to the mixed species page. */
export const THEORY_MODULATION: TheorySection = {
  heading: 'Modulazione',
  items: [
    'Con "Modulazione: Sì" il canto fermo lascia per una volta la tonalità d\'impianto per una tonalità vicina, e poi torna: la modulazione dura da tre a cinque battute e non tocca mai le prime due né le ultime tre, perciò l\'esercizio è lungo almeno dieci battute.',
    'Dubois ammette solo le modulazioni alle tonalità vicine. Qui il canto fermo va, in maggiore, alla dominante, alla sottodominante o alla relativa minore; in minore alla relativa maggiore o alla dominante minore. L\'impostazione è spenta all\'inizio e "Nuovo canto fermo" non la cambia.',
    'Sopra il pentagramma il nome della nuova tonalità compare dove cambia. Una nota che appartiene alla nuova tonalità non è un errore nelle battute della modulazione; nella battuta di passaggio si accettano le note di entrambe le tonalità (il pivot).',
    'Le alterazioni si scrivono come sempre con i tasti ♯ ♮ ♭; la battuta finale torna sempre alla tonalità d\'impianto, con la cadenza ordinaria.',
  ],
};

/** The modulation setting of the canon. */
export const THEORY_MODULATION_CANON: TheorySection = {
  heading: 'Modulazione nel canone',
  items: [
    'Con "Modulazione: Sì" la proposta e le voci libere possono usare le note delle tonalità vicine alla tonalità d\'impianto (la scala della dominante, della sottodominante o della relativa, con la sesta e la settima alzate del minore) senza che siano segnate come errori di tonalità.',
    'Le risposte seguono la proposta come sempre: la risposta di una nota alterata porta con sé l\'alterazione. Il canone non scrive nomi di tonalità sopra il pentagramma: le alterazioni si mettono con i tasti ♯ ♮ ♭.',
    'Solo il controllo melodico è reso più largo: gli accordi si giudicano ancora nella tonalità d\'impianto, quindi una modulazione che fa suonare male gli accordi può avere comunque segnalazioni.',
  ],
};

export const THEORY_MIXED_IT: SpeciesTheory = {
  title: 'Specie miste',
  summary: 'Ogni voce scritta ha la sua specie (prima, seconda, terza, quarta o quinta) sopra o sotto un canto fermo; si muovono due voci, in due specie diverse o tutte e due fiorite (quinta specie), come nelle mescolanze descritte da Dubois. Scrivi tu e premi «Correggi»; «Mostra soluzione» ne scrive una.',
  sections: [
    {
      heading: 'Come si usa',
      items: [
        'Per ogni voce che scrivi scegli la sua specie. Due voci si muovono, in due specie diverse o tutte e due fiorite; le altre restano in semibreve (prima specie). Se scegli una combinazione che non è tra queste, il programma cambia un’altra voce per rispettarla.',
        'Ogni voce ha il ritmo della propria specie: nella seconda, terza e quarta specie la voce comincia con una pausa che il programma scrive per te; nella quinta scegli tu i valori delle note.',
        'Cambiando la specie di una voce l’esercizio viene riscritto: il canto fermo resta, le note di quella voce no.',
        'Queste regole sono una proposta da rivedere: nelle specie miste Dubois dà poche regole nuove, e il programma applica insieme quelle delle singole specie.',
      ],
    },
  ],
  rules: [
    {
      heading: 'Forma dell’esercizio',
      items: [
        'Due voci scritte si muovono, in due specie diverse o tutte e due fiorite; le altre sono in semibreve.',
        'Ogni voce ha il ritmo della propria specie.',
        'In una voce fiorita una battuta può cominciare con una minima puntata, seguita da una semiminima o da due crome: contro una voce che si muove va bene.',
        'Con due voci fiorite, una delle due può tenere una semibreve in una battuta, ma non in due battute di seguito.',
        'A quattro voci due quinte o due ottave sono libere quando tra loro l’accordo cambia, o quando le separano almeno due semiminime e la seconda non cade su un primo tempo.',
        'Con due voci fiorite non si devono fare tra loro più di tre terze o di tre seste di seguito (a quattro voci è tollerato).',
        'Una voce che entra dopo una battuta intera di pausa non deve cominciare su un grado particolare.',
        'Nel mezzo di una battuta, tra due note, una voce fiorita può avere una pausa di semiminima sul primo o sul terzo tempo (Dubois la usa).',
        'Due quinte o due ottave lontane una battuta intera, la seconda fuori dal primo tempo, sono tollerate.',
        'Con una voce in sincope: una quinta o un’ottava fatta con la sua nota tenuta non conta con la successiva; una quinta diretta tra le due voci inferiori è tollerata; nella penultima battuta l’accordo può cambiare a metà, dove la sincope risolve.',
        'L’accordo di ogni battuta si giudica con ogni voce in movimento ridotta alla sua nota d’accordo.',
      ],
    },
    {
      heading: 'Errori',
      items: [],
      groups: [
        {
          heading: 'Specie miste',
          items: [
            'Ogni voce in movimento deve rispettare, contro le voci ferme e nella sua melodia, le regole della propria specie (vedi le pagine delle specie).',
            'Tra le due voci in movimento una dissonanza battuta da tutte e due insieme non deve essere una seconda, ed è ammessa solo per moto contrario con la voce più veloce per grado congiunto, o tra due note di passaggio; sul primo tempo una dissonanza deve essere un ritardo preparato e risolto; altrove solo una nota di passaggio o di volta.',
          ],
        },
        ...THEORY_TONAL_MULTI_SPECIES5_IT.sections.find((section) => section.heading === 'Errori')!.groups!,
      ],
    },
    { ...THEORY_TONAL_MULTI_SPECIES5_IT.sections.find((section) => section.heading === 'Suggerimenti')!, items: THEORY_TONAL_MULTI_SPECIES5_IT.sections.find((section) => section.heading === 'Suggerimenti')!.items.filter((item) => item !== DOTTED_MINIM_IT) },
    THEORY_TONAL_MULTI_SPECIES5_IT.sections.find((section) => section.heading === 'Osservazioni')!,
    THEORY_TONAL_MULTI_SPECIES5_IT.sections.find((section) => section.heading === 'Punteggio')!,
  ],
};

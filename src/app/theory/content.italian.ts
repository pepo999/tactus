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
}

export interface SpeciesTheory {
  readonly title: string;
  readonly summary: string;
  readonly sections: readonly TheorySection[];
}

export interface TheoryLabels {
  readonly help: string;
  readonly examples: string;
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
  'I suggerimenti sono questioni di stile: ognuno toglie 4 punti.',
  'Le osservazioni dicono cosa pensava Fux di una scelta che accetta (per esempio due quinte salvate da un salto): non cambiano il punteggio.',
  'Se le terze e le seste sono meno della metà degli intervalli, o il moto contrario è meno del 40%, si perdono fino a 15 punti ciascuno, in proporzione.',
  'Si supera l’esercizio con almeno 60 punti su 100: un solo errore da solo si passa, un errore più un suggerimento no.',
];

const MELODIC_ERRORS =
  'Salti melodici vietati: aumentati e diminuiti, di settima, più grandi di un’ottava, di sesta maggiore e di sesta minore discendente.';

const OPENING_CLOSING: readonly string[] = [
  'Si comincia con una consonanza perfetta: unisono, quinta o ottava (la quinta non è ammessa se il contrappunto è sotto il canto fermo).',
  'Si finisce con l’ottava o l’unisono, con entrambe le voci sulla finale.',
  'Cadenza: la penultima nota forma una sesta maggiore che si apre sull’ottava, oppure una terza minore che si chiude sull’unisono, con le due voci per grado congiunto in moto contrario. La sensibile è alzata, tranne nel modo frigio.',
];

const PARALLELS: readonly string[] = [
  'Niente quinte o ottave (e unisoni) parallele, né raggiunte per moto retto (quinte e ottave “nascoste”).',
  'All’ottava non si arriva per salto del contrappunto da un intervallo più ampio in moto contrario.',
  'L’unisono non si raggiunge né si lascia per salto del contrappunto, e non si usa in mezzo all’esercizio.',
];

const SPECIES1_SUGGESTIONS =
  'Suggerimenti: note ripetute; più di tre terze o seste di fila; un salto non recuperato per grado in senso opposto; due salti di fila nella stessa direzione; un tritono delineato; più di un culmine; voci a più di una decima di distanza; voci incrociate.';

const SPECIES2_SUGGESTIONS =
  'Suggerimenti: gli stessi della prima specie, con le terze e seste contate solo sui tempi forti; dopo un salto di quarta o più basta cambiare direzione (per grado o per salto), perché Fux salta spesso dentro la battuta.';

export const THEORY_IT: Readonly<Record<Species, SpeciesTheory>> = {
  1: {
    title: 'Prima specie',
    summary: 'Nota contro nota: una semibreve del contrappunto per ogni semibreve del canto fermo.',
    sections: [
      { heading: 'Intervalli', items: ['Solo consonanze: unisono, terza, quinta, sesta, ottava. A due voci la quarta è dissonante.'] },
      { heading: 'Inizio, fine e cadenza', items: OPENING_CLOSING },
      { heading: 'Moto tra le voci', items: PARALLELS },
      { heading: 'Melodia', items: [MELODIC_ERRORS, SPECIES1_SUGGESTIONS] },
      {
        heading: 'Cosa Fux lascia alla scelta del compositore',
        items: ['L’“ottava battuta” (dalla decima all’ottava per grado in moto contrario) non è segnalata.'],
      },
    ],
  },
  2: {
    title: 'Seconda specie',
    summary:
      'Due minime del contrappunto contro ogni semibreve del canto fermo. La prima è sul tempo forte, la seconda sul debole. Si può cominciare con una pausa di minima; l’ultima battuta è una semibreve.',
    sections: [
      {
        heading: 'Dissonanza',
        items: [
          'Sul tempo forte solo consonanze.',
          'Sul tempo debole una dissonanza è ammessa solo come nota di passaggio: raggiunta e lasciata per grado nella stessa direzione. Le note di volta sono errori.',
        ],
      },
      {
        heading: 'Cadenza',
        items: [
          'La penultima battuta comincia con una quinta (o con una sesta dove la quinta diatonica non è giusta: “mi contra fa”).',
          'La cadenza della prima specie cade sul tempo debole della penultima battuta.',
        ],
      },
      {
        heading: 'Moto tra le voci',
        items: [
          'Due quinte o ottave su tempi forti consecutivi per moto retto sono un errore, anche con una nota in mezzo.',
          'Osservazione: Fux le ammette se tra le due c’è un salto di quarta o più (p. 58).',
          'Unisono sul tempo forte in mezzo: errore. Sul tempo debole è solo un’osservazione (Fux lo usa nei suoi esempi).',
          'Valgono inoltre le regole della prima specie su inizio, fine, moto parallelo o nascosto tra note vicine e salti melodici.',
        ],
      },
      { heading: 'Melodia', items: [MELODIC_ERRORS, SPECIES2_SUGGESTIONS] },
    ],
  },
  3: {
    title: 'Terza specie',
    summary:
      'Quattro semiminime del contrappunto contro ogni semibreve del canto fermo; si può cominciare con una pausa di semiminima; l’ultima battuta è una semibreve.',
    sections: [
      {
        heading: 'Dissonanza',
        items: [
          'Sulla prima semiminima solo consonanze.',
          'Sulla seconda e sulla quarta una dissonanza è ammessa solo come nota di passaggio (raggiunta e lasciata per grado nella stessa direzione).',
          'La terza può essere dissonante solo se è di passaggio tra una seconda e una quarta consonanti (la “diminutio saltus tertiae” di Fux).',
          'Le note di volta e le dissonanze raggiunte o lasciate per salto sono errori.',
          'Eccezione ammessa, la cambiata (Fux pp. 64-65): una seconda semiminima dissonante raggiunta per grado discendente può saltare di terza in giù su una terza semiminima consonante.',
        ],
      },
      {
        heading: 'Come nella seconda specie',
        items: [
          'Cadenza, regole sull’unisono, salti melodici (con il recupero del salto più largo) e terze e seste contate sui tempi forti.',
          'Due eccezioni, perché gli esempi di Fux (pp. 66-67) fanno diversamente: non c’è regola sulla prima semiminima della penultima battuta (Fux comincia con una terza), e le quinte o ottave su tempi forti consecutivi sono solo un’osservazione.',
        ],
      },
      { heading: 'Melodia', items: [MELODIC_ERRORS, SPECIES2_SUGGESTIONS] },
    ],
  },
  4: {
    title: 'Quarta specie',
    summary:
      'Sincope: due minime contro ogni semibreve; la seconda minima è legata sul tempo forte della battuta dopo, dove è possibile. Si può cominciare con una pausa di minima; l’ultima battuta è una semibreve, non legata.',
    sections: [
      {
        heading: 'La legatura',
        items: [
          'Il tempo forte può essere dissonante solo se la nota è legata dalla battuta precedente e ha la preparazione (una consonanza sul tempo debole prima).',
          'La dissonanza legata è una seconda, una quarta o una settima (con le loro composte) ed è risolta per grado discendente su una consonanza: mai in su, mai per salto.',
          'Il tempo debole di una battuta che prepara o risolve una legatura è consonante; in una battuta senza legatura le minime sono libere come nella seconda specie (solo note di passaggio).',
        ],
      },
      {
        heading: 'Moto tra le voci',
        items: [
          'Quinte, ottave o unisoni sui tempi deboli consecutivi per moto retto sono un errore (“retardatione sublata”: togliendo la legatura sarebbero parallele; così Fux vieta le legature 1-2 e 8-9). Osservazione se c’è un salto di quarta o più tra le due.',
          'L’unisono sul tempo debole (la risoluzione 2-1) è solo un’osservazione.',
          'Per il resto valgono inizio, fine, cadenza (il tempo debole della penultima battuta è la sesta o la terza), moto, unisono e salti della seconda specie.',
        ],
      },
      {
        heading: 'Suggerimenti',
        items: [
          'Una settima legata con il contrappunto sotto il canto fermo: Fux la lascia da parte “per l’autorità dei classici” (p. 72).',
          'Una legatura mancata: il tempo debole tenuto sulla nota successiva del canto fermo sarebbe una consonanza (non un unisono), ma il contrappunto cambia nota: “non si deve perdere nessuna occasione” (p. 74).',
          'Gli altri suggerimenti della seconda specie, senza contare le serie di terze e seste (la catena 7-6 è la specie stessa).',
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
        heading: 'Ritmo della battuta',
        items: [
          'Una battuta è una semibreve, due minime, una minima e due semiminime, due semiminime e una minima, oppure quattro semiminime.',
          'La seconda o la quarta semiminima può essere divisa in due crome.',
          'La prima nota può essere preceduta da una pausa di minima o di semiminima.',
          'Una nota non supera la stanghetta, tranne con una legatura da una minima sul tempo debole alla minima che apre la battuta dopo (mai nell’ultima). L’ultima battuta è una semibreve.',
        ],
      },
      {
        heading: 'Dissonanza',
        items: [
          'Sul tempo forte vale la quarta specie: solo una dissonanza legata e preparata, risolta per grado discendente.',
          'Altrove una dissonanza è solo una nota di passaggio, per grado in una direzione tra due consonanze; le note di volta e i salti sono errori. È ammessa la cambiata della terza specie.',
          'Una nota legata sopra la stanghetta è consonante.',
        ],
      },
      {
        heading: 'Moto tra le voci',
        items: [
          'Quinte e ottave su tempi forti consecutivi: errore se tra le due ci sono meno di tre note, osservazione altrimenti (Fux lo fa nella seconda contro la terza specie).',
        ],
      },
      {
        heading: 'Suggerimenti',
        items: [
          'Due semiminime all’inizio di una battuta senza legatura dopo di esse: Fux avverte che “il canto sembra zoppicare” (p. 80).',
          'La stessa figura di battuta per più di tre battute di fila.',
          'I suggerimenti melodici della seconda specie.',
        ],
      },
      {
        heading: 'Attenzione',
        items: ['Gli esempi di Fux per questa specie sono difficili da leggere e le regole non sono state confrontate con essi: qui valgono i casi di prova del programma.'],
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
      heading: 'Intervalli',
      items: [
        'Ogni voce deve essere consonante con la voce più grave: contro il basso la quarta è una dissonanza.',
        'Tra due voci superiori l’intervallo è consonante oppure una quarta giusta (la sostiene il basso).',
      ],
    },
    {
      heading: 'Inizio, fine e cadenza',
      items: [
        'Si comincia con una consonanza perfetta tra le voci estreme (niente quinta se il basso è una voce del contrappunto).',
        'L’ultimo accordo ha la finale al basso: le voci estreme sono all’ottava o all’unisono, le altre all’unisono, all’ottava o alla quinta (la terza si omette).',
        'Cadenza: il basso e almeno una voce superiore fanno sesta → ottava o terza → unisono, per grado congiunto in moto contrario.',
      ],
    },
    {
      heading: 'Moto tra le voci',
      items: ['Niente quinte, ottave o unisoni paralleli tra due voci qualsiasi.', MELODIC_ERRORS],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Quinta o ottava raggiunta per moto retto tra due voci qualsiasi (Fux la ammette quando non si può evitare, p. 87).',
        'Accordo senza terza o senza quinta sul basso, tranne il primo e l’ultimo: Fux vuole “la triade dove nulla lo impedisce” (p. 82); una sesta al posto della quinta evita i parallelismi.',
        'Unisono in mezzo all’esercizio; voci vicine a più di una dodicesima di distanza; voci incrociate.',
        'I suggerimenti melodici della prima specie, per ogni voce.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: ['Nell’ultimo movimento verso una cadenza corretta, il moto da perfetta a perfetta con il basso è accettato da Fux “perché non può essere altrimenti” (p. 86): nessuna penalità.'],
    },
    {
      heading: 'Punteggio',
      items: ['La proporzione di terze e seste e quella di moto contrario si contano tra le voci estreme.'],
    },
  ],
};

/** Second species in three and four voices: Fux's model, one voice in minims over the others in semibreves. */
export const THEORY_MULTI_SPECIES2_IT: SpeciesTheory = {
  title: 'Seconda specie a tre e quattro voci',
  summary:
    'Come fa Fux (pp. 94-100), una sola voce, la voce attiva, canta due minime per ogni nota del canto fermo; le altre voci restano in semibreve, in prima specie. Puoi scegliere quale voce è quella attiva. Le regole complete della seconda specie valgono per la voce attiva rispetto alle voci estreme; con le altre voci si controlla l’armonia.',
  sections: [
    {
      heading: 'La voce attiva',
      items: [
        'Il tempo forte (prima minima) deve essere consonante con tutte le altre voci; contro il basso la quarta è una dissonanza.',
        'Il tempo debole può essere dissonante solo come nota di passaggio (si arriva e si lascia per grado, nella stessa direzione).',
        'Nella penultima battuta il tempo debole fa la nota della cadenza (sesta o terza sul canto fermo); è ammessa la legatura dal tempo debole della terzultima battuta alla penultima (Fux, p. 96), giudicata come una sincope.',
        'Si può cominciare con una pausa di minima.',
      ],
    },
    {
      heading: 'Armonia tra le voci',
      items: [
        'Ad ogni battuta le voci formano un accordo: valgono le regole della prima specie a più voci (consonanza con il basso, quarta giusta ammessa tra due voci superiori, inizio, finale e cadenza).',
        'Niente quinte, ottave o unisoni paralleli tra due voci qualsiasi.',
        MELODIC_ERRORS,
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Quinta o ottava per moto retto tra due voci (Fux la ammette dove non si può evitare) e unisono in mezzo all’esercizio.',
        'La terza nell’ultimo accordo: Fux la scusa “per necessità” (p. 96), ma è meglio evitarla.',
        'Accordo senza terza o senza quinta sul basso, voci incrociate o troppo distanti.',
        'I suggerimenti melodici della seconda specie per la voce attiva.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'Due quinte o due ottave sui tempi forti salvate da un salto di terza della voce attiva (Fux, p. 94, solo con più di due voci).',
        'Nell’ultimo movimento verso una cadenza corretta, il moto da perfetta a perfetta con il basso è accettato “perché non può essere altrimenti” (p. 86).',
      ],
    },
    {
      heading: 'Punteggio',
      items: ['La proporzione di terze e seste e quella di moto contrario si contano tra le voci estreme.'],
    },
  ],
};

/** Third species in three and four voices: Fux's model, one voice in crotchets over the others in semibreves. */
export const THEORY_MULTI_SPECIES3_IT: SpeciesTheory = {
  title: 'Terza specie a tre e quattro voci',
  summary:
    'Come fa Fux (pp. 100-110), una sola voce, la voce attiva, canta quattro semiminime per ogni nota del canto fermo; le altre voci restano in semibreve, in prima specie. Puoi scegliere quale voce è quella attiva. Le regole della terza specie valgono per la voce attiva rispetto alle voci estreme; con le altre voci si controlla l’armonia.',
  sections: [
    {
      heading: 'La voce attiva',
      items: [
        'Il primo quarto (tempo forte) deve essere consonante con tutte le altre voci; contro il basso la quarta è una dissonanza.',
        'Sul secondo e sul quarto quarto la dissonanza è ammessa solo come nota di passaggio (per grado nella stessa direzione); il terzo quarto è dissonante solo se è di passaggio tra due consonanze (“diminutio saltus tertiae”).',
        'La cambiata: un secondo quarto dissonante raggiunto per grado discendente può saltare di terza discendente verso un terzo quarto consonante (Fux, pp. 64-65).',
        'Nella penultima battuta l’ultimo quarto fa la nota della cadenza (sesta o terza sul canto fermo). Si può cominciare con una pausa di semiminima.',
      ],
    },
    {
      heading: 'Armonia tra le voci',
      items: [
        'Ad ogni battuta le voci formano un accordo: valgono le regole della prima specie a più voci (consonanza con il basso, quarta giusta ammessa tra due voci superiori, inizio, finale e cadenza).',
        'Niente quinte, ottave o unisoni paralleli tra due voci qualsiasi.',
        MELODIC_ERRORS,
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Quinta o ottava per moto retto tra due voci (Fux la ammette dove non si può evitare) e unisono in mezzo all’esercizio.',
        'La terza nell’ultimo accordo: Fux la scusa “per necessità”, ma è meglio evitarla.',
        'Accordo senza terza o senza quinta sul basso, voci incrociate o troppo distanti.',
        'I suggerimenti melodici della terza specie per la voce attiva.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'Quinte o ottave sui tempi forti di battute vicine, con tre note in mezzo: Fux lo fa nei suoi esempi, è solo un’osservazione.',
        'Nell’ultimo movimento verso una cadenza corretta, il moto da perfetta a perfetta con il basso è accettato “perché non può essere altrimenti” (p. 86).',
      ],
    },
    {
      heading: 'Punteggio',
      items: ['La proporzione di terze e seste e quella di moto contrario si contano tra le voci estreme.'],
    },
  ],
};

/** Fourth species in three and four voices: Fux's model, one voice in syncopes over the others in semibreves. */
export const THEORY_MULTI_SPECIES4_IT: SpeciesTheory = {
  title: 'Quarta specie a tre e quattro voci',
  summary:
    'Come fa Fux (pp. 110-125), una sola voce, la voce attiva, sincopa: la seconda minima di ogni battuta è legata alla prima della successiva; le altre voci restano in semibreve, in prima specie. Puoi scegliere quale voce è quella attiva. Le regole della quarta specie valgono per la voce attiva rispetto alle voci estreme; con le altre voci si controlla l’armonia.',
  sections: [
    {
      heading: 'La voce attiva',
      items: [
        'La nota legata sul tempo forte può essere dissonante: una seconda, una quarta o una settima (e le loro composte) contro la voce che dissona, e deve scendere per grado su una consonanza (mai salire, mai saltare).',
        'La nota che prepara la legatura (la seconda minima della battuta prima) e quella che risolve devono essere consonanti.',
        'Dove la legatura non è possibile, la battuta si riempie di minime come nella seconda specie (solo note di passaggio).',
        'Nella penultima battuta la seconda minima fa la nota della cadenza (sesta o terza sul canto fermo); l’ultima battuta è una semibreve, non legata. Si può cominciare con una pausa di minima.',
      ],
    },
    {
      heading: 'Armonia tra le voci',
      items: [
        'Ad ogni battuta l’accordo è fatto dalla nota battuta sul tempo debole, tolta la legatura (“retardatione sublata”): valgono le regole della prima specie a più voci (consonanza con il basso, quarta giusta ammessa tra due voci superiori, inizio, finale e cadenza).',
        'Niente quinte, ottave o unisoni paralleli tra due voci qualsiasi, anche togliendo le legature.',
        MELODIC_ERRORS,
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Una legatura mancata, quando la nota tenuta sarebbe stata consonante e quella battuta è un’altra (“non si deve perdere l’occasione”, p. 74).',
        'Una settima in legatura con il contrappunto sotto il canto fermo (Fux la omette “per l’autorità dei classici”, p. 72).',
        'Quinta o ottava per moto retto tra due voci, unisono in mezzo, la terza nell’ultimo accordo, accordi senza terza o senza quinta, voci incrociate o troppo distanti.',
        'I suggerimenti melodici della seconda specie per la voce attiva.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'Il passaggio 2-1 sul tempo debole (unisono) e due quinte o ottave salvate da un salto di quarta o più.',
        'Nell’ultimo movimento verso una cadenza corretta, il moto da perfetta a perfetta con il basso è accettato “perché non può essere altrimenti” (p. 86).',
      ],
    },
    {
      heading: 'Punteggio',
      items: ['La proporzione di terze e seste e quella di moto contrario si contano tra le voci estreme.'],
    },
  ],
};

/** Fifth species in three and four voices: Fux's model, one voice in florid counterpoint over the others in semibreves. */
export const THEORY_MULTI_SPECIES5_IT: SpeciesTheory = {
  title: 'Quinta specie a tre e quattro voci',
  summary:
    'Come fa Fux (pp. 125-136), una sola voce, la voce attiva, canta in modo fiorito (semibreve, minime, semiminime, crome e legature); le altre voci restano in semibreve, in prima specie. Puoi scegliere quale voce è quella attiva e, come a due voci, scegli tu il valore delle note. Le regole valgono per la voce attiva rispetto alle voci estreme; con le altre voci si controlla l’armonia.',
  sections: [
    {
      heading: 'Il ritmo della voce attiva',
      items: [
        'Ogni battuta è una semibreve, due minime, minima e due semiminime, due semiminime e minima, oppure quattro semiminime; la seconda e la quarta semiminima possono essere due crome.',
        'Una nota non attraversa la stanghetta, salvo una legatura da una minima del tempo debole alla minima che apre la battuta dopo (mai verso l’ultima battuta). Si può cominciare con una pausa di minima o di semiminima. L’ultima battuta è una semibreve.',
      ],
    },
    {
      heading: 'Dissonanze della voce attiva',
      items: [
        'Il tempo forte è consonante con tutte le altre voci, salvo una dissonanza legata (seconda, quarta o settima) che scende per grado su una consonanza.',
        'Altrove la dissonanza è solo una nota di passaggio tra due consonanze (anche la cambiata); una nota legata alla battuta dopo è sempre consonante.',
      ],
    },
    {
      heading: 'Armonia tra le voci',
      items: [
        'Ad ogni battuta l’accordo è fatto dalla prima nota battuta (nella penultima battuta dall’ultima nota, la cadenza): valgono le regole della prima specie a più voci (consonanza con il basso, quarta giusta ammessa tra due voci superiori, inizio, finale e cadenza).',
        'Niente quinte, ottave o unisoni paralleli tra due voci qualsiasi.',
        MELODIC_ERRORS,
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Due semiminime all’inizio della battuta senza legatura dopo (“il canto sembra zoppicare”, p. 80); la stessa figura per più di tre battute di fila.',
        'Quinta o ottava per moto retto tra due voci, unisono in mezzo, la terza nell’ultimo accordo, accordi senza terza o senza quinta, voci incrociate o troppo distanti.',
        'I suggerimenti melodici della seconda specie per la voce attiva.',
      ],
    },
    {
      heading: 'Osservazioni',
      items: [
        'Quinte o ottave sui tempi forti di battute vicine, con almeno tre note in mezzo.',
        'Nell’ultimo movimento verso una cadenza corretta, il moto da perfetta a perfetta con il basso è accettato “perché non può essere altrimenti” (p. 86).',
      ],
    },
    {
      heading: 'Punteggio',
      items: ['La proporzione di terze e seste e quella di moto contrario si contano tra le voci estreme.'],
    },
  ],
};

/** Harmony (Armonia): four voices, one chord per bar. The rules are the usual textbook ones; those on which textbooks differ are suggestions. */
export const THEORY_HARMONY_IT: SpeciesTheory = {
  title: 'Armonia a quattro voci',
  summary:
    'Una voce (soprano, contralto, tenore o basso) è data; le altre tre si scrivono, con un accordo per ogni movimento (tempo) della battuta, in 4/4 o in 3/4. Ogni accordo è un accordo della tonalità (maggiore o minore), riconosciuto dalle note. Le regole comuni a tutti i manuali sono errori; dove i manuali differiscono, la regola è un suggerimento o un’osservazione.',
  sections: [
    {
      heading: 'Accordi',
      items: [
        'Le note di ogni movimento devono formare un accordo della tonalità: triadi dei gradi, settima di dominante (V7). Il minore usa la sesta e la settima alzate (V, vii°, IV).',
        'La terza non si omette mai. Si raddoppia di preferenza la fondamentale; la terza raddoppiata in un accordo maggiore è un suggerimento.',
        'La sensibile non si raddoppia (nell’accordo di dominante e in vii°); la settima dell’accordo non si raddoppia.',
        'Si ammettono i rivolti (6, 6/4); il 6/4 è accettato come cadenzale (I 6/4 prima di V, su un tempo forte) e, su un tempo debole, come accordo di passaggio o di volta (il basso passa per grado o resta fermo); altrimenti è un suggerimento.',
      ],
    },
    {
      heading: 'Movimento tra gli accordi',
      items: [
        'Niente quinte né ottave parallele tra due voci qualsiasi.',
        'La sensibile sale alla tonica nel passaggio da V (o vii°) a I; in una voce interna può scendere alla quinta (osservazione).',
        'La settima scende di grado nell’accordo seguente.',
        'Le voci scritte non fanno salti non cantabili: oltre l’ottava, di settima, di tritono, o di seconda aumentata (sesta–settima nel minore).',
      ],
    },
    {
      heading: 'Battute e tempi',
      items: [
        'Si scrive un accordo per ogni movimento: in 4/4 il primo e il terzo tempo sono forti, in 3/4 solo il primo. L’esercizio può cominciare con un levare (una battuta incompleta, che vale 0; la prima battuta intera è la 1).',
        'Una nota lunga della melodia data (una minima, per esempio) vale due movimenti: l’accordo può cambiare mentre la nota resta ferma. Una settima che resta ferma nello stesso accordo di settima non deve ancora risolvere.',
        'Le melodie dei corali e dei lieder sono semplificate: si tiene la nota che suona su ogni movimento.',
      ],
    },
    {
      heading: 'Cadenza',
      items: ['L’ultimo accordo è la tonica, preceduto dalla dominante; la tonica in stato fondamentale (altrimenti è un suggerimento). L’ultima battuta è un solo accordo.'],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Quinte e ottave per moto contrario; quinta o ottava tra le voci estreme per moto retto con un salto del soprano.',
        'Voci incrociate o che superano la nota precedente della voce vicina; voci superiori a più di un’ottava di distanza; salti larghi nelle voci interne; voci fuori dalla loro estensione.',
        'La fondamentale al basso nell’accordo di settimo grado diminuito.',
        'Lo stesso accordo sull’ultimo movimento di una battuta e sul primo della successiva (non dopo il levare): sembra un accordo solo, tenuto oltre la stanghetta.',
      ],
    },
    {
      heading: 'Punteggio',
      items: ['Come nel contrappunto (errore −38, suggerimento −4); il moto contrario tra le voci estreme sotto il 40% costa fino a −15. Le consonanze imperfette non contano.'],
    },
  ],
};

/** Armonia with decorations ("Fioriture"): what a voice may do inside a beat and how the checker reads it. */
export const THEORY_HARMONY_ORNAMENTS_IT: SpeciesTheory = {
  title: 'Armonia con fioriture',
  summary:
    'Con le fioriture l’accordo di ogni movimento resta lo scheletro dell’esercizio: le crome e le legature lo abbelliscono e non lo cambiano. Il controllo legge prima gli accordi, poi giudica ogni nota che non ne fa parte.',
  sections: [
    {
      heading: 'L’idea',
      items: [
        'Su ogni movimento c’è sempre un accordo, come nell’armonia semplice. Le fioriture sono note in più dentro il movimento: non sono accordi e non ne cambiano il numero.',
        'Una risposta senza fioriture è corretta anche qui; il controllo lo nota con un’osservazione, senza togliere punti.',
      ],
    },
    {
      heading: 'Cosa può fare una voce in un movimento',
      items: [
        'Tenere una semiminima.',
        'Dividerla in due crome (la seconda è il “levare” del movimento).',
        'Legare l’ultima nota al movimento seguente, per tenerla più a lungo o per fare un ritardo. Non si scrivono pause, né semicrome. L’ultima battuta è un solo accordo e non si divide.',
        'Le tre voci scritte possono tutte fiorire, il basso compreso; la melodia data resta com’è.',
      ],
    },
    {
      heading: 'Come si legge l’accordo di un movimento',
      items: [
        'L’accordo è quello formato dalle note che suonano all’inizio del movimento.',
        'Se una nota di quell’inizio è un ritardo o un’appoggiatura (una nota estranea sul tempo), si legge al suo posto la nota in cui si risolve. Si sceglie la lettura con meno sostituzioni.',
        'Se nessuna lettura dà un accordo della tonalità, l’accordo non è riconosciuto (errore, come nell’armonia semplice).',
      ],
    },
    {
      heading: 'Note di passaggio e di volta',
      items: [
        'Nota di passaggio: sul secondo movimento della croma, collega per grado congiunto, nella stessa direzione, due note che distano una terza.',
        'Nota di volta: parte da una nota dell’accordo, sale o scende di grado e torna alla stessa nota.',
        'Nel modo minore, tra la quinta e la tonica si sale per la sesta e la settima alzate e si scende per quelle naturali; il contrario è un suggerimento.',
        'Le note estranee devono essere della tonalità: una nota cromatica è una nota non spiegata (errore).',
      ],
    },
    {
      heading: 'Anticipazione e scappata',
      items: [
        'Anticipazione: la croma anticipa la nota del movimento seguente, che è dell’accordo seguente; si raggiunge per grado (per salto è un suggerimento).',
        'Scappata: si lascia l’accordo per grado e si salta nella direzione opposta a una nota dell’accordo seguente.',
      ],
    },
    {
      heading: 'Ritardo',
      items: [
        'Il ritardo ha tre momenti: la preparazione (la nota è dell’accordo precedente), la dissonanza (la nota è legata sul movimento in cui l’accordo cambia) e la risoluzione (scende di grado, nella stessa voce, sul secondo mezzo movimento o sul movimento seguente con lo stesso accordo).',
        'Le forme usuali sono 4-3, 7-6, 9-8 e, al basso, 2-3. Un ritardo non preparato o che non scende di grado è un errore.',
        'La nota di risoluzione non deve suonare in un’altra voce insieme al ritardo (con l’eccezione della nona sul basso): è un errore.',
        'Un ritardo con una preparazione breve è un suggerimento. Il ritardo verso l’alto della sensibile (ritardo di sensibile) è accettato con un’osservazione.',
      ],
    },
    {
      heading: 'Appoggiatura e nota di passaggio sul tempo',
      items: [
        'L’appoggiatura (nota estranea sul tempo, raggiunta per salto e lasciata per grado) è accettata con un’osservazione: alcuni manuali la evitano nell’armonia a quattro parti.',
        'La nota di passaggio sul tempo (raggiunta e lasciata per grado) è accettata senza commenti.',
      ],
    },
    {
      heading: 'Quinte e ottave',
      items: [
        'Le fioriture non creano né salvano quinte e ottave parallele: sono errore tra due voci qualsiasi anche tra un movimento e la sua croma, o tra la croma e il movimento seguente.',
        'Un ritardo non salva le quinte: l’accordo letto sullo scheletro è quello della risoluzione.',
      ],
    },
    {
      heading: 'Sensibile e settima',
      items: [
        'La sensibile e la settima si risolvono dall’ultima nota d’accordo che la voce suona nel movimento: se la sensibile passa a un’altra nota dello stesso accordo senza risolvere si ha un’osservazione.',
        'Una settima tenuta che diventa un ritardo si risolve alla sua risoluzione.',
      ],
    },
    {
      heading: 'Suggerimenti',
      items: [
        'Due note estranee insieme che si urtano (seconda, settima, nona, tritono); tutte e tre le voci scritte con una croma sullo stesso movimento (“movimento affollato”).',
        'Un salto largo in una voce interna; voci incrociate o fuori estensione anche sulle crome.',
      ],
    },
    {
      heading: 'Punteggio',
      items: ['Come nell’armonia semplice (errore −38, suggerimento −4). Il moto contrario si calcola sullo scheletro (una nota per movimento), quindi le fioriture non lo aiutano né lo peggiorano.'],
    },
  ],
};

/** Tonal first species in three and four voices (the rules are in `rules/tonal/multivoice.ts`). */
export const THEORY_TONAL_MULTI_IT: SpeciesTheory = {
  title: 'Contrappunto tonale · 1ª specie a tre e quattro voci',
  summary:
    'Nota contro nota in tutte le voci, in una tonalità maggiore o minore. Una voce canta il canto fermo (qualsiasi voce); ogni accordo è una triade consonante. Valgono le regole delle due voci per ogni coppia di voci, più quelle degli accordi.',
  sections: [
    {
      heading: 'Accordi',
      items: [
        'Ogni voce è consonante con il basso (la quarta sul basso è una dissonanza). Tra due voci superiori: consonanza, quarta giusta (accordo di sesta) oppure tritono, ma solo nell’accordo diminuito di sesta. Seconde e settime tra le voci superiori sono errori.',
        'Niente secondo rivolto (6/4) né triade diminuita o eccedente in stato fondamentale.',
        'La sensibile non si raddoppia mai; una nota triplicata solo nel primo e nell’ultimo accordo. Meglio raddoppiare il basso (suggerimento per la quinta raddoppiata); più di due accordi incompleti di seguito sono un suggerimento.',
      ],
    },
    {
      heading: 'Inizio, fine e cadenza',
      items: [
        'Si comincia sull’accordo di tonica con la tonica al basso; si raddoppia solo la tonica, e la voce acuta può partire dalla terza.',
        'L’ultimo accordo è di tonica con la tonica al basso: le voci estreme all’ottava o all’unisono, la terza può mancare.',
        'Cadenza: la penultima battuta è un accordo completo di dominante (stato fondamentale o primo rivolto) o l’accordo di sensibile in primo rivolto. La sensibile sale alla tonica per grado congiunto; il secondo grado delle voci estreme scende alla tonica. La dominante in stato fondamentale (il basso salta alla tonica) è un’osservazione.',
      ],
    },
    {
      heading: 'Moto tra le voci',
      items: [
        'Errori: quinte e ottave parallele o “antiparallele” tra due voci qualsiasi; quinte e ottave nascoste tra le voci estreme (tranne nella cadenza finale); incrocio e sovrapposizione di voci vicine.',
        'Una quinta o un’ottava nascosta tra una voce interna e una estrema si accetta se l’altra voce estrema va in moto contrario (e, se c’è la voce più acuta, questa procede per grado); altrimenti è un errore a tre voci e un suggerimento a quattro.',
        'L’unisono nel mezzo è un errore a tre voci e un suggerimento a quattro.',
        'Le voci estreme distano almeno una quinta nel mezzo e mai più di due ottave.',
      ],
    },
    {
      heading: 'Melodia di ogni voce',
      items: [
        'Come a due voci: nessun salto aumentato o diminuito, di settima o oltre l’ottava; note estranee alla tonalità; in minore la sesta e la settima alzate salgono.',
        'Suggerimenti: note ripetute, salti di sesta o più in eccesso, un salto non seguito da un cambio di direzione, salti consecutivi, un punto alto ripetuto, voci superiori contigue a più di un’ottava, troppe terze o seste parallele, troppe consonanze perfette tra le voci estreme, falso incrocio.',
      ],
    },
    {
      heading: 'Punteggio',
      items: ['La proporzione di terze e seste e quella di moto contrario si contano tra le voci estreme.'],
    },
  ],
};

/** Tonal second species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`). */
export const THEORY_TONAL_MULTI_SPECIES2_IT: SpeciesTheory = {
  title: 'Contrappunto tonale · 2ª specie a tre e quattro voci',
  summary:
    'Una voce (a scelta, mai il canto fermo) procede in minime, due per ogni battuta del canto fermo; le altre voci sono in semibrevi, in prima specie. Il canto fermo può stare in qualsiasi voce. Valgono le regole della seconda specie tra la voce in minime e ciascuna delle altre, più quelle degli accordi.',
  sections: [
    {
      heading: 'Accordi',
      items: [
        'La nota con cui la voce in minime entra nell’accordo di ogni battuta (il primo tempo; nella penultima battuta la seconda minima, che fa la cadenza; dopo una pausa iniziale la seconda minima) forma con le altre voci un accordo consonante: valgono le regole degli accordi della prima specie (triadi complete o quasi, sensibile mai raddoppiata, distanze tra le voci).',
        'Se il primo tempo suona un accordo incompleto, la seconda minima può completarlo, ma deve avere una funzione melodica chiara.',
      ],
    },
    {
      heading: 'Inizio, fine e cadenza',
      items: [
        'Si comincia sull’accordo di tonica con la tonica al basso; la voce in minime può cominciare con una pausa di minima.',
        'Dopo una pausa la prima sonorità ha solo le altre voci e deve essere stabile: unisono, ottava, quinta o terza/decima sulla voce più grave che suona. Una sesta o una quarta sulla voce più grave non è abbastanza stabile (errore).',
        'Cadenza: la sensibile sta nella voce in minime (sulla seconda minima) o in una voce in semibrevi, sempre in un accordo completo e consonante; quindi la sensibile non può essere una nota di passaggio nella cadenza. Come in prima specie, la sensibile sale alla tonica per grado e il secondo grado delle voci estreme scende.',
      ],
    },
    {
      heading: 'Dissonanza',
      items: [
        'Il primo tempo è consonante con tutte le altre voci (tra due voci superiori è consonante anche la quarta giusta; il tritono solo nell’accordo diminuito di sesta).',
        'La seconda minima è consonante, oppure è una nota di passaggio: raggiunta e lasciata per grado nella stessa direzione, tra due consonanze. Deve essere giusta contro entrambe le altre voci. Le note di volta si imparano dalla terza specie.',
      ],
    },
    {
      heading: 'Moto tra le voci',
      items: [
        'Errori: quinte e ottave parallele o “antiparallele” su tempi vicini tra la voce in minime e un’altra voce; quinte e ottave nascoste tra le voci estreme; l’unisono sul primo tempo.',
        'Una quinta o un’ottava nascosta con una voce interna è un suggerimento. Lo stesso intervallo perfetto su due primi tempi di seguito è un suggerimento, e solo un’osservazione quando la voce in minime è una voce interna (è più tollerabile che a due voci).',
        'L’unisono sul secondo tempo è un’osservazione se si arriva e si parte per grado in direzioni opposte; altrimenti è un errore a tre voci e un suggerimento a quattro.',
        'Ottava battuta: suggerimento; quinta battuta: osservazione.',
      ],
    },
    {
      heading: 'Melodia',
      items: [
        'Come a due voci in seconda specie: nessun salto aumentato o diminuito, di settima o oltre l’ottava; note estranee alla tonalità; in minore la sesta e la settima alzate salgono.',
        'Suggerimenti: note ripetute, troppi salti di sesta o più, un salto non seguito da un cambio di direzione, salti consecutivi, mancanza di un punto culminante secondario. Un punto alto ripetuto è un errore nella voce più acuta; in una voce interna o al basso è solo un’osservazione.',
      ],
    },
    {
      heading: 'Punteggio',
      items: ['La proporzione di terze e seste e quella di moto contrario si contano tra le voci estreme.'],
    },
  ],
};

/** Tonal third species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species3.ts`). */
export const THEORY_TONAL_MULTI_SPECIES3_IT: SpeciesTheory = {
  title: 'Contrappunto tonale · 3ª specie a tre e quattro voci',
  summary:
    'Una voce (a scelta, mai il canto fermo) procede in semiminime, quattro per ogni battuta del canto fermo; le altre voci sono in semibrevi, in prima specie. Il canto fermo può stare in qualsiasi voce. Valgono le regole della terza specie tra la voce in semiminime e ciascuna delle altre, più quelle degli accordi.',
  sections: [
    {
      heading: 'Accordi',
      items: [
        'La nota con cui la voce in semiminime entra nell’accordo di ogni battuta (il primo tempo; nella penultima battuta la quarta semiminima, che fa la cadenza; dopo una pausa iniziale la seconda semiminima) forma con le altre voci un accordo consonante: valgono le regole degli accordi della prima specie (triadi complete o quasi, sensibile mai raddoppiata, distanze tra le voci).',
      ],
    },
    {
      heading: 'Inizio, fine e cadenza',
      items: [
        'Si comincia sull’accordo di tonica con la tonica al basso; la voce in semiminime può cominciare con una pausa di semiminima.',
        'Dopo una pausa la prima sonorità ha solo le altre voci e deve essere stabile: unisono, ottava, quinta o terza/decima sulla voce più grave che suona. Una sesta o una quarta sulla voce più grave non è abbastanza stabile (errore).',
        'Cadenza come nella seconda specie: la sensibile sta nella voce in semiminime (sulla quarta semiminima) o in una voce in semibrevi, sempre in un accordo completo e consonante.',
      ],
    },
    {
      heading: 'Dissonanza',
      items: [
        'Il primo tempo è consonante con tutte le altre voci (tra due voci superiori è consonante anche la quarta giusta; il tritono solo nell’accordo diminuito di sesta).',
        'Sulla seconda, terza e quarta semiminima una dissonanza è ammessa solo come nota di passaggio, nota di volta (sulla terza semiminima è un suggerimento), doppia volta o cambiata; il passaggio saltato è un’osservazione. Prima e dopo la dissonanza ci sono consonanze.',
        'La dissonanza deve essere giusta contro entrambe le altre voci.',
      ],
    },
    {
      heading: 'Moto tra le voci',
      items: [
        'Errori: quinte e ottave parallele o “antiparallele” tra la voce in semiminime e un’altra voce su note vicine, o a distanza di due note se una è raggiunta per salto su un primo tempo; quinte e ottave nascoste sul primo tempo tra le voci estreme; l’unisono sul primo tempo.',
        'Una quinta o un’ottava nascosta con una voce interna è un suggerimento. Lo stesso intervallo perfetto su più di due primi tempi di seguito è un suggerimento.',
        'L’unisono sul secondo, terzo o quarto tempo è un’osservazione.',
      ],
    },
    {
      heading: 'Melodia',
      items: [
        'Come a due voci in terza specie: nessun salto aumentato o diminuito, di settima o oltre l’ottava; note estranee alla tonalità; in minore la sesta e la settima alzate salgono.',
        'Suggerimenti: note ripetute, più di due salti di quinta o più, un salto non seguito da un cambio di direzione, salti consecutivi, una linea sbilanciata (un salto che continua dopo tre note per grado), mancanza di un punto culminante secondario. Un punto alto ripetuto è un errore nella voce più acuta; in una voce interna o al basso è solo un’osservazione.',
      ],
    },
    {
      heading: 'Punteggio',
      items: ['La proporzione di terze e seste e quella di moto contrario si contano tra le voci estreme.'],
    },
  ],
};

/** Tonal fourth species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species4.ts`). */
export const THEORY_TONAL_MULTI_SPECIES4_IT: SpeciesTheory = {
  title: 'Contrappunto tonale · 4ª specie a tre e quattro voci',
  summary:
    'Una voce (a scelta, mai il canto fermo) procede in sincope: due minime per ogni battuta del canto fermo, la seconda legata alla prima della battuta seguente, mai nell’ultima; le altre voci sono in semibrevi, in prima specie. Il canto fermo può stare in qualsiasi voce. Valgono le regole della quarta specie tra la voce sincopata e ciascuna delle altre, più quelle degli accordi.',
  sections: [
    {
      heading: 'Accordi',
      items: [
        'L’accordo di ogni battuta è formato dalla nota che la voce sincopata batte sul levare (la prima nota che suona nella prima battuta; nella penultima battuta il levare è la cadenza). Valgono le regole degli accordi della prima specie: triadi complete o quasi, sensibile mai raddoppiata, distanze tra le voci.',
        'Si può cominciare con una pausa di minima: la prima sonorità ha solo le altre voci e deve essere stabile (unisono, ottava, quinta, terza/decima sulla voce più grave; una sesta o una quarta sulla voce più grave è un errore).',
      ],
    },
    {
      heading: 'Sincope e dissonanza',
      items: [
        'La seconda metà della voce sincopata è consonante con tutte le altre voci. La nota legata sul tempo forte può essere consonante oppure una dissonanza di ritardo: una seconda, una quarta o una settima, preparata (la nota era consonante) e risolta per grado discendente su una consonanza, che deve essere giusta anche contro l’altra voce.',
        'Le forme buone sono 7-6 e 4-3 nella voce superiore, 2-3 e 9-10 in quella inferiore; 9-8 (2-1) sopra e 4-5 sotto sono un suggerimento, 7-8 sotto è un errore. La stessa forma di ritardo per più di tre battute di seguito è un suggerimento.',
        'Una sincope consonante è un’altra possibilità, ma se sono più di due terzi dei legamenti è un suggerimento. Dove la sincope si interrompe la battuta segue la seconda specie: è un’osservazione, un suggerimento se un ritardo era possibile.',
      ],
    },
    {
      heading: 'Moto tra le voci',
      items: [
        'Errori: quinte e ottave parallele tra la voce sincopata e un’altra voce sulle metà deboli di battute vicine, anche con un ritardo dissonante in mezzo; quinte e ottave nascoste tra le voci estreme; l’unisono sul tempo forte se non è la nota legata.',
        'Una quinta o un’ottava nascosta con una voce interna è un suggerimento. L’unisono sul levare è un’osservazione se si arriva e si parte per grado in direzioni opposte.',
      ],
    },
    {
      heading: 'Melodia',
      items: [
        'Come a due voci: nessun salto aumentato o diminuito, di settima o oltre l’ottava; note estranee alla tonalità; in minore la sesta e la settima alzate salgono.',
        'Suggerimenti: note ripetute, troppi salti di sesta o più, un salto non seguito da un cambio di direzione, salti consecutivi, mancanza di un punto culminante secondario. Un punto alto ripetuto è un errore nella voce più acuta; in una voce interna o al basso è solo un’osservazione.',
      ],
    },
    {
      heading: 'Punteggio',
      items: ['La proporzione di terze e seste e quella di moto contrario si contano tra le voci estreme.'],
    },
  ],
};

/** Tonal fifth species in three and four voices (the rules are in `rules/tonal/multiSpecies.ts`, the species part in `rules/tonal/species5.ts`). */
export const THEORY_TONAL_MULTI_SPECIES5_IT: SpeciesTheory = {
  title: 'Contrappunto tonale · 5ª specie a tre e quattro voci',
  summary:
    'Una voce (a scelta, mai il canto fermo) è fiorita: scegli tu i valori delle note (minime, semiminime, crome a coppie, legature) come nella 5ª specie a due voci; le altre voci sono in semibrevi, in prima specie. Il canto fermo può stare in qualsiasi voce. Valgono le regole della quinta specie tra la voce fiorita e ciascuna delle altre, più quelle degli accordi.',
  sections: [
    {
      heading: 'Accordi',
      items: [
        'L’accordo di ogni battuta è formato dalla prima nota battuta dalla voce fiorita (non la fine di una legatura); nella penultima battuta è l’ultima nota, la cadenza. Valgono le regole degli accordi della prima specie: triadi complete o quasi, sensibile mai raddoppiata, distanze tra le voci.',
        'Si può cominciare con una pausa di minima o di semiminima: la prima sonorità ha solo le altre voci e deve essere stabile (una sesta o una quarta sulla voce più grave è un errore). Il principio migliore è pausa di minima e minima, oppure pausa di semiminima e tre semiminime; si può anche cominciare con una nota.',
      ],
    },
    {
      heading: 'Dissonanza',
      items: [
        'Ogni dissonanza deve essere giusta contro TUTTE le altre voci, non solo contro il canto fermo: sul tempo forte solo un ritardo preparato e risolto per grado discendente (2-3, 4-3, 7-6, 9-10), consonante anche con l’altra voce; la risoluzione può essere decorata, ma la nota decorativa e la risoluzione devono essere consonanti con le due voci.',
        'Altrove una dissonanza è una nota di passaggio, una volta di terza o quarta semiminima, la cambiata, o una croma per grado tra due consonanze. Una quarta giusta tra due voci superiori è una consonanza.',
      ],
    },
    {
      heading: 'Moto tra le voci',
      items: [
        'Errori: quinte e ottave parallele tra la voce fiorita e un’altra voce, anche sui tempi forti vicini o con un ritardo in mezzo; quinte e ottave nascoste tra le voci estreme; l’unisono sul tempo forte se non è la nota legata.',
        'Una quinta o un’ottava nascosta con una voce interna è un suggerimento, come l’unisono tra voci centrali con quattro voci. L’unisono sul tempo debole è un’osservazione se si arriva e si parte per grado in direzioni opposte.',
      ],
    },
    {
      heading: 'Melodia',
      items: [
        'Come a due voci: nessun salto aumentato o diminuito, di settima o oltre l’ottava; note estranee alla tonalità; in minore la sesta e la settima alzate salgono. Le crome si muovono per grado.',
        'Suggerimenti: note ripetute, troppi salti di sesta o più, un salto non seguito da un cambio di direzione, salti consecutivi, più di due battute e mezza con lo stesso valore prevalente, la stessa figura per più di tre battute. Un punto alto ripetuto è un errore nella voce più acuta; in una voce interna o al basso è solo un’osservazione.',
      ],
    },
    {
      heading: 'Punteggio',
      items: ['La proporzione di terze e seste e quella di moto contrario si contano tra le voci estreme.'],
    },
  ],
};

/**
 * The rules of the tonal counterpoint (major and minor keys, eighteenth-century style), species 1 to 5 in two voices. The text
 * follows `rules/tonal/` and the rule sheet in `docs/`; it says only what the correction really does.
 */
export const THEORY_TONAL_IT: Readonly<Record<1 | 2 | 3 | 4 | 5, SpeciesTheory>> = {
  1: {
    title: 'Contrappunto tonale · 1ª specie',
    summary: 'Una nota contro una nota, in una tonalità maggiore o minore.',
    sections: [
      {
        heading: 'Inizio e fine',
        items: [
          'Si comincia con ottava o quinta sopra il canto fermo, ottava o unisono sotto. Un unisono sopra solo se il canto fermo prima scende.',
          'Si finisce all’unisono o all’ottava, con la sensibile e la seconda nota della scala che vanno insieme alla tonica: il contrappunto arriva alla tonica per grado congiunto.',
        ],
      },
      {
        heading: 'Consonanze e moti',
        items: [
          'Solo consonanze: terze, seste, quinte, ottave e unisoni; la quarta è dissonanza.',
          'Errori: quinte e ottave parallele, anche quelle nascoste (moto retto verso un intervallo perfetto), tranne l’ottava finale; incrocio e sovrapposizione delle voci; unisono nel mezzo.',
          'Suggerimenti: troppe consonanze perfette nel mezzo, più di due note ripetute, salti di sesta o più dal terzo in poi, un salto di quarta o più non seguito da un cambio di direzione, i due salti insieme nelle due voci.',
          'In minore la sesta e la settima alzate salgono; la settima naturale non sale alla tonica.',
        ],
      },
    ],
  },
  2: {
    title: 'Contrappunto tonale · 2ª specie',
    summary: 'Due minime contro ogni nota del canto fermo, in una tonalità maggiore o minore. Valgono le regole della prima specie, applicate a ogni suono, più quelle del tempo debole.',
    sections: [
      {
        heading: 'Tempo forte e tempo debole',
        items: [
          'Il primo suono della battuta è sempre consonante.',
          'Il secondo (tempo debole) può essere dissonante solo come nota di passaggio, per grado congiunto nella stessa direzione; le note di volta arrivano con la terza specie.',
          'Un unisono sul tempo debole è un’osservazione se ci si arriva e se ne esce per grado in direzioni opposte, altrimenti è un errore; sul tempo forte è sempre un errore.',
          'La prima battuta può cominciare con una pausa di minima.',
        ],
      },
      {
        heading: 'Quinte e ottave',
        items: [
          'Come nella prima specie, ma contando anche i due suoni di ogni battuta.',
          'Quinte o ottave sui tempi forti consecutivi in moto retto sono un errore, salvo che la seconda si raggiunga in moto contrario dal tempo debole o per gradi tutti nella stessa direzione.',
          'L’ottava battuta (e la quinta battuta, con un salto della voce superiore dal tempo debole) è un suggerimento.',
        ],
      },
      {
        heading: 'La linea',
        items: [
          'Lo stesso intervallo (per esempio la terza) su più di tre tempi forti di fila è un suggerimento.',
          'Un salto di terza che attraversa la stanghetta nella stessa direzione è un suggerimento.',
          'La linea dovrebbe avere, oltre al punto più alto, un altro punto alto secondario (nella voce inferiore, un punto basso): se manca, è un suggerimento.',
          'Inizio e fine come nella prima specie; la penultima battuta porta alla cadenza.',
        ],
      },
    ],
  },
  3: {
    title: 'Contrappunto tonale · 3ª specie',
    summary: 'Quattro semiminime contro ogni nota del canto fermo, in una tonalità maggiore o minore. Valgono le regole della seconda specie; cambia il trattamento delle dissonanze sui tempi 2-4 e la distanza tra gli intervalli perfetti.',
    sections: [
      {
        heading: 'La prima semiminima e le dissonanze',
        items: [
          'La prima semiminima della battuta è sempre consonante; un unisono sul primo tempo solo all’inizio e alla fine.',
          'Le altre tre possono essere dissonanti solo tra due consonanze e solo in questi modi: nota di passaggio (per grado nella stessa direzione); nota di volta, superiore o inferiore, sul secondo o sul quarto quarto (sul terzo è un suggerimento); doppia nota di volta (la nota del primo tempo, le sue due note vicine, poi di nuovo la prima); cambiata (grado verso la dissonanza, salto di terza nella stessa direzione su una consonanza, poi grado nella direzione opposta).',
          'Nota di passaggio saltata (un salto di terza verso la dissonanza, poi grado nella stessa direzione): è un’osservazione, senza penalità.',
          'Ogni altra dissonanza, per esempio una raggiunta per salto, è un errore. Un unisono sui tempi 2-4 è un’osservazione.',
        ],
      },
      {
        heading: 'Quinte e ottave',
        items: [
          'Quinte o ottave in moto retto su suoni vicini, o con un solo suono in mezzo: errore.',
          'Con due suoni in mezzo: errore se uno dei due è messo in rilievo da un salto. Con tre suoni in mezzo (da primo tempo a primo tempo): ammesse, ma è un suggerimento averle su più di due battute di seguito.',
          'Quinte e ottave tra due tempi deboli sono libere. Un intervallo perfetto raggiunto in moto retto sul primo tempo è un errore (fa eccezione l’ottava finale).',
        ],
      },
      {
        heading: 'La linea',
        items: [
          'Salti di quinta o più: con parsimonia (suggerimento se sono più di due); un salto di quarta o più va seguito da un cambio di direzione.',
          'Un salto che continua nella direzione di tre note per grado è squilibrato (suggerimento).',
          'Il punto più alto una volta sola (una nota di volta che lo decora non lo ripete); meglio su un tempo forte (osservazione). Uno o due punti secondari, alti o bassi.',
          'La prima battuta può cominciare con una pausa di semiminima; l’ultima battuta è una semibreve; inizio e cadenza come nella prima specie.',
        ],
      },
    ],
  },
  4: {
    title: 'Contrappunto tonale · 4ª specie',
    summary: 'Sincope: due minime contro ogni nota del canto fermo, la seconda legata alla prima della battuta seguente, in una tonalità maggiore o minore. La legatura può essere dissonante (un ritardo) se è preparata e risolta.',
    sections: [
      {
        heading: 'Il ritardo',
        items: [
          'Il secondo suono di ogni battuta (tempo debole) è sempre consonante; il primo suono è consonante, oppure è una dissonanza di legatura: la nota legata dalla battuta precedente, che era consonante, e si risolve per grado discendente su una consonanza (mai salendo: errore).',
          'Con il contrappunto sopra le forme migliori sono 7-6 e 4-3; 9-8 e 2-1 sono ammesse di rado e con una ragione melodica (suggerimento).',
          'Con il contrappunto sotto le forme migliori sono 2-3 e 9-10; 4-5 è occasionale e mai in serie (suggerimento); 7-8 è escluso (errore).',
          'Più di tre ritardi della stessa forma di fila sono un suggerimento. Una dissonanza sul tempo forte che non è legata è un errore.',
        ],
      },
      {
        heading: 'Legature consonanti e sincope interrotta',
        items: [
          'La nota legata può anche essere consonante, in qualsiasi direzione prosegua la linea; ma le legature consonanti non devono prevalere su quelle dissonanti (suggerimento).',
          'Quando una legatura non è possibile la sincope si interrompe: la battuta segue le regole della seconda specie. Interrompere è un’osservazione, senza penalità; è un suggerimento se un ritardo era possibile, o se più di un terzo delle battute resta senza legatura.',
          'Non si lega mai nella battuta finale, che è una semibreve; la prima battuta può cominciare con una pausa di minima.',
        ],
      },
      {
        heading: 'Quinte, ottave e unisoni',
        items: [
          'Come nella seconda specie, ma tra i due tempi deboli: due quinte o ottave in moto retto separate soltanto da un ritardo dissonante sono parallele (errore); se tra loro c’è una legatura consonante sono ammesse.',
          'Intervalli perfetti raggiunti per salto in più di due battute consecutive: suggerimento.',
          'Un unisono sul tempo forte è ammesso solo se è la nota legata che il canto fermo raggiunge; l’unisono di risoluzione (2-1) è un suggerimento.',
        ],
      },
      {
        heading: 'La linea',
        items: [
          'Inizio e fine come nella prima specie; la nota del tempo debole della penultima battuta fa la cadenza (sensibile e seconda nota della scala, poi la tonica).',
          'Le regole melodiche sono quelle delle specie precedenti: salti con parsimonia, un solo punto più alto e uno secondario.',
        ],
      },
    ],
  },
  5: {
    title: 'Contrappunto tonale · 5ª specie',
    summary: 'Il contrappunto fiorito: minime, semiminime, crome e legature mescolate, in una tonalità maggiore o minore. Ogni valore segue le regole della sua specie; le crome sono la novità.',
    sections: [
      {
        heading: 'Il ritmo',
        items: [
          'Ogni battuta (tranne l’ultima) è: due minime; minima e due semiminime; due semiminime e una minima legata alla battuta seguente; quattro semiminime; oppure una di queste con una sola coppia di crome al posto della seconda o della quarta semiminima. Una minima sul secondo quarto non è ammessa.',
          'La semibreve solo nell’ultima battuta. La prima battuta può cominciare con una pausa di minima o di semiminima.',
          'Si lega una minima del tempo debole alla minima (o semiminima) che apre la battuta seguente, oppure la quarta semiminima alla semiminima che apre la battuta seguente; mai nella battuta finale.',
          'Suggerimenti: più di due battute e mezza con lo stesso valore prevalente (le crome non contano come cambio di valore); la stessa figura ritmica per più di tre battute di fila.',
        ],
      },
      {
        heading: 'Dissonanze secondo il valore',
        items: [
          'Il primo tempo è consonante, tranne un ritardo: una dissonanza legata dalla battuta precedente (seconda, quarta o settima), preparata da una consonanza e risolta per grado discendente sul secondo tempo. Le forme sono quelle della quarta specie; il ritardo può essere accorciato a una semiminima.',
          'La risoluzione può essere decorata: una semiminima consonante tra il ritardo e la risoluzione, oppure crome dopo la risoluzione. Risolvere già sulla seconda semiminima è sconsigliato (suggerimento).',
          'Una minima sul tempo debole è dissonante solo come nota di passaggio. Le semiminime seguono la terza specie: passaggio, nota di volta, doppia volta, cambiata.',
          'Le crome vanno sempre in coppia, per grado; dopo una croma si procede per grado. Una croma può essere dissonante, ma mai raggiunta per salto. Un salto verso la prima croma della coppia è un suggerimento.',
        ],
      },
      {
        heading: 'Quinte, ottave e unisoni',
        items: [
          'Quinte o ottave in moto retto su suoni vicini: errore. Da primo tempo a primo tempo con una sola minima in mezzo: errore per le ottave; per le quinte un suggerimento, errore se una è messa in rilievo da un salto. Con tre suoni in mezzo sono ammesse.',
          'Un intervallo perfetto, un ritardo dissonante e lo stesso intervallo perfetto in moto retto sono paralleli (errore).',
          'Un unisono sul primo tempo solo se è la nota legata che il canto fermo raggiunge; altrove è un’osservazione se la linea prosegue per grado, un errore altrimenti.',
        ],
      },
      {
        heading: 'La linea',
        items: [
          'Inizio e fine come nella prima specie; l’ultima nota prima della semibreve fa la cadenza (sensibile e seconda nota della scala, poi la tonica per grado).',
          'Le regole melodiche sono quelle delle specie precedenti: salti con parsimonia, un solo punto più alto e uno secondario.',
        ],
      },
    ],
  },
};

/** The rules of the canon, by topic (the full page; the examples built by the solver are under it, see `canonTheoryScreen`). */
export const THEORY_CANON_IT: SpeciesTheory = {
  title: 'Canone',
  summary:
    'Il canone è difficile e viene dopo le cinque specie: qui è spiegato passo per passo. Scrivi una melodia, la proposta; la risposta la imita da sola, a una certa distanza di tempo e di intervallo, e compare sul rigo sotto o sopra mentre scrivi. Tu scrivi la proposta, le parti libere delle due voci e, se vuoi, cambi le alterazioni della risposta; poi premi “Correggi”. Il controllo guarda la copia fedele e, soprattutto, il contrappunto tra le due voci. Sotto la spiegazione ci sono canoni costruiti dal programma: per ogni famiglia uno corretto e uno con un errore voluto, segnato in rosso.',
  sections: [
    {
      heading: 'Che cos’è un canone',
      items: [
        'Un canone è una melodia imitata da una seconda voce, nota per nota, mentre la prima continua. La prima voce è la proposta, la seconda la risposta (in inglese leader e follower).',
        'La difficoltà è che le due voci suonano insieme la stessa melodia sfasata: ogni nota che scrivi nella proposta deve andare bene con le note che la risposta sta cantando in quel momento, che sono note scritte prima. Scegli quindi ogni nota pensando a due cose: alla melodia e a ciò che la risposta suonerà contro di essa.',
        'Il canone dura da 8 a 14 battute. L’ultima battuta è una semibreve in entrambe le voci e il canone finisce con un’ottava o un unisono sulla tonica.',
        'Due livelli di valori: semibrevi (una nota per battuta) oppure fiorito (minime, semiminime, coppie di crome e legature, come nella quinta specie tonale). La risposta ha gli stessi valori della proposta, salvo aumentazione e diminuzione.',
      ],
    },
    {
      heading: 'Il canone a tre voci',
      items: [
        'Nel menu, sotto “Tre voci”, il pulsante “Canone” apre il canone a tre voci: la proposta e due risposte che la imitano, una dopo l’altra. Le impostazioni “Intervallo della prima risposta” e “Entrata della prima risposta” valgono per la prima, “Intervallo della seconda risposta” e “Entrata della seconda risposta” per la seconda; le entrate sono sempre a battuta intera, e la seconda viene dopo la prima.',
        'Si scrive come nel canone a due voci: scrivi solo la proposta (e le parti libere), le due risposte compaiono da sole sui loro righi. Le alterazioni si cambiano su ciascuna risposta. Le voci sono ordinate per altezza dall’alto in basso secondo gli intervalli scelti. Per ora il canone a tre voci è a semibrevi, risposta tonale; la coda libera può durare da 1 a 4 battute.',
        'Il controllo, oltre alla copia fedele e alle regole di ogni coppia di voci, guarda gli accordi che le tre voci formano a ogni battuta, dopo che sono entrate tutte: accordo completo dove si può, nessuna terza raddoppiata sul sensibile, voci esterne a non più di due ottave, cadenza finale sulla tonica. Con tre voci un unisono nel mezzo è un errore, e il quarto tra due voci superiori è permesso se il basso le sostiene. Le quinte e le ottave nascoste tra una voce interna e una esterna sono ammesse se l’altra voce esterna procede per moto contrario.',
        'Non tutte le impostazioni sono risolvibili: il programma ne offre tre, che ha saputo costruire (in Do maggiore); in altre tonalità, in particolare in minore, tocca a te trovare una proposta che funzioni. Non c’è la soluzione mostrata: scrivi, ascolta e premi “Correggi”.',
      ],
    },
    {
      heading: 'Il canone a quattro voci',
      items: [
        'Sotto “Quattro voci” il pulsante “Canone” apre il canone a quattro voci: la proposta e tre risposte, ciascuna con la sua entrata dopo la precedente. Nelle impostazioni “Voci” passa da due a tre a quattro. Scrivi solo la proposta (e le parti libere); le tre risposte compaiono da sole sui loro righi.',
        'L’app offre tre tipi di impostazione, quelli che il generatore è riuscito a costruire in modo affidabile: canoni all’unisono con le entrate a distanza di una battuta o di due, e uno con le inversioni (la prima risposta all’unisono dopo una battuta, la seconda rovesciata sotto dopo due, la terza rovesciata sopra dopo tre). Sono stati misurati nelle tonalità maggiori (Do, Sol, Fa); nei minori e nelle altre tocca a te trovare una proposta che funzioni.',
        'La verifica è quella del canone a tre voci, con quattro voci: ogni coppia di voci, poi gli accordi di ogni battuta quando tutte sono entrate. Con quattro voci l’unisono in mezzo è solo un suggerimento e l’accordo completo non è sempre possibile, quindi gli accordi incompleti sono tollerati, ma non più di due di seguito. Non c’è una soluzione da mostrare: scrivi, ascolta e premi “Correggi”.',
      ],
    },
    {
      heading: 'Come si usa la schermata, passo per passo',
      items: [
        '1. In alto c’è “Impostazioni del canone” (si apre toccandola). Per cominciare puoi lasciare quello che c’è: semibrevi, risposta all’ottava sotto, tonale, entrata dopo 1 battuta, 10 battute, 1 battuta di coda. Ogni impostazione è spiegata nella sezione successiva.',
        '2. Sotto ci sono i due righi: sul rigo della proposta i cerchi tratteggiati sono le caselle vuote, una per battuta. Tocca il rigo nel punto della riga o dello spazio che vuoi: la nota va nella casella più vicina, scritta come vuole la tonalità, e si sente un breve suono. Nel livello fiorito scegli prima il valore (semibreve, minima, semiminima, croma) nella fila delle durate e poi tocca; il tasto “Legatura” lega l’ultima nota di una battuta alla prima della successiva dove è ammesso.',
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
        'Valori: “Semibrevi” (una nota per battuta, il livello più semplice) o “Fiorito” (valori misti). Cambiare i valori o la tonalità cancella il foglio e ricomincia da capo (con “Annulla” lo ritrovi); le altre impostazioni tengono le battute della proposta che ancora vanno bene e cancellano le altre.',
        'Intervallo della risposta: a che altezza imita la risposta, dall’unisono alla settima, e sopra o sotto la proposta. Un canone all’ottava è il più semplice da sentire; all’unisono o alla seconda le voci si incrociano di continuo (l’incrocio allora è solo un’osservazione). Con l’inversione questa impostazione diventa “La risposta sta sopra / sotto la proposta”.',
        'Tipo di risposta: “Tonale” sposta ogni nota degli stessi gradi della scala, quindi gli intervalli possono cambiare specie (una quarta giusta può diventare eccedente) e la risposta resta nella tonalità; “Reale” sposta ogni nota dello stesso numero di semitoni, gli intervalli restano identici ma la risposta può uscire dalla tonalità e servono alterazioni. All’ottava le due risposte coincidono. Non tutte le combinazioni sono offerte: l’elenco mostra solo quelle che il programma sa risolvere bene, e scegliendo un valore le altre impostazioni possono spostarsi sulla combinazione offerta più vicina.',
        'Moto contrario (inversione): la risposta capovolge i movimenti della proposta: dove la proposta sale di tre gradi la risposta scende di tre gradi. Il capovolgimento avviene attorno a un asse: sul 1° grado la tonica risponde con la tonica (quarta e quinta si scambiano); sul 3° la tonica risponde con la mediante (in maggiore è lo specchio esatto della scala); sul 5° la tonica risponde con la dominante (la terza resta ferma, lo schema più usato). Se la proposta ha un’alterazione, anche il suo capovolgimento è alterato. L’inversione si offre con la risposta tonale e, di norma, con un ritardo di una battuta.',
        'Retrogrado (cancrizzante): la risposta suona la proposta all’indietro, dall’ultima nota imitata alla prima, ognuna con la propria durata. Per questo la risposta resta vuota finché la parte imitata della proposta non è tutta scritta. Con “insieme alla proposta” (ritardo zero, solo nel retrogrado) le due voci partono insieme: è il canone cancrizzante classico. Si può combinare con intervallo e inversione; nel retrogrado, con una sola battuta di coda sono offerte poche impostazioni, perché spesso la cadenza non è raggiungibile.',
        'Valore delle note della risposta: “Normale”; “Aumentazione”, le note della risposta durano il doppio (una semibreve diventa due semibrevi legate) e perciò la proposta è imitata solo nella prima parte; “Diminuzione”, le note durano la metà: la risposta corre il doppio e potrebbe raggiungere una nota che la proposta non ha ancora cantato, quindi il ritardo deve essere almeno la metà della lunghezza del canone (coda esclusa) e nella proposta le crome non sono possibili.',
        'Entrata della risposta: il ritardo, in mezze battute (0, mezza battuta, 1 battuta, 1 battuta e mezza…). Con mezza battuta la risposta entra sul tempo debole: le due voci si muovono in tempi diversi, nascono note tenute e ritardi da controllare. Il ritardo non può superare la parte imitata della proposta, e la parte imitata deve durare almeno tre battute: le impostazioni che non lo permettono non sono offerte.',
        'Battute: la lunghezza totale, da 8 a 14 battute.',
        'Coda libera: le battute finali (1 o 2) che non sono imitate in nessuna delle due voci: servono a chiudere con la cadenza.',
        'Tonalità: maggiore o minore e la tonica. Il programma è stato provato soprattutto su Do maggiore, La minore, Sol maggiore e Re minore: in altre tonalità certe combinazioni possono essere più scomode.',
      ],
    },
    {
      heading: 'Perché una nota della proposta può non avere risposta',
      items: [
        'La risposta mostra solo le note per cui la proposta esiste già: scrivendo in ordine sparso vedrai la risposta a macchie. È normale.',
        'Nel canone per moto contrario la risposta compare solo quando c’è la prima nota della proposta, perché l’asse parte da lì. Nel retrogrado, solo quando tutta la parte imitata è scritta.',
        'Se una nota della proposta darebbe una risposta con un doppio diesis o un doppio bemolle (con una risposta reale, per esempio), quella nota resta senza risposta e sotto il foglio una riga lo dice; il resto della risposta appare lo stesso. Cambia la nota, il tipo di risposta, l’intervallo o la tonalità, e la risposta torna.',
        'Nella diminuzione una croma della proposta darebbe una risposta troppo breve, fuori dalla griglia di crome: anche qui la nota resta senza risposta e una riga lo dice.',
        '“Correggi” resta spento finché una nota non ha risposta o una casella è vuota.',
      ],
    },
    {
      heading: 'Le parti libere',
      items: [
        'L’ultima parte della proposta non ha una nota da imitare, perché la risposta non fa più in tempo a riprenderla: con un canone semplice è lunga quanto il ritardo. Anche la risposta ha un tratto libero in fondo (a volte mezza battuta o più, con l’aumentazione). In più c’è la coda: da 1 a 2 battute finali libere in entrambe le voci.',
        'Le parti libere le scrivi tu, con i valori ammessi per quel livello, e valgono le regole del contrappunto. Servono a portare le due voci alla cadenza.',
        'Il programma non ti lascia scrivere un valore che attraversa uno di questi segni; un ritmo delle parti libere che non si completa in un modo ammesso è un errore di struttura.',
        'La cadenza: la penultima sonorità ha la sensibile (alzata in minore) in una voce e il 2° grado nell’altra, che vanno entrambi alla tonica finale, per grado. Con una sola battuta di coda la risposta arriva alla penultima battuta ancora imitando: di solito la sua ultima nota imitata deve essere il 2° grado o la sensibile, e l’altra voce porta l’altra nota. Se non ci riesci, cambia la nota della proposta a cui quella risposta corrisponde.',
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
      heading: 'Che cosa guarda “Correggi”: errori, suggerimenti, osservazioni',
      items: [
        'Errore: infrange una regola; ognuno toglie 38 punti. Suggerimento: questione di stile; ognuno toglie 4 punti. Osservazione: ti dice come stanno le cose (per esempio un’alterazione tua, un unisono lasciato per grado) e non cambia il punteggio.',
        'Struttura (errore): prima di tutto il programma controlla che i ritmi siano quelli del livello, che nessuna nota attraversi un segno di fine imitazione, che la proposta non abbia pause. Se la struttura è sbagliata non guarda nient’altro.',
        'Inizio (errore): la proposta comincia sul 1°, 3° o 5° grado della scala.',
        'Dissonanze (errori): due note che cominciano insieme devono essere consonanti (la quarta è dissonante). Sul tempo forte una voce può invece tenere una nota dissonante mentre l’altra batte: è un ritardo, ammesso se la nota era consonante quando fu battuta, è una seconda, quarta o settima e si risolve per grado discendente su una consonanza; le forme insolite (9-8 e 2-1 sopra, 4-5 sotto) sono suggerimenti, il 7-8 con la voce tenuta in basso è un errore. Fuori dal tempo forte una dissonanza battuta contro una nota tenuta è ammessa solo come nota di passaggio (la minima solo sul tempo debole; la semiminima anche come volta o come cambiata; la croma per grado in entrata e in uscita) e deve avere consonanze ai due lati.',
        'Quinte e ottave (errori): parallele o per moto contrario, nascoste (raggiunte per moto retto: errore sul tempo forte, suggerimento altrove), da un unisono a un’ottava o viceversa. Le stesse quinte o ottave sui tempi forti consecutivi con poche note in mezzo sono errori o suggerimenti secondo quante note stanno in mezzo e se una è raggiunta per salto; con tre o più note in mezzo sono libere. L’ottava finale della cadenza fa eccezione.',
        'Movimento tra le voci (suggerimenti, tranne dove detto): incrocio delle voci, contato una volta per tratto (nei canoni all’unisono e alla seconda è un’osservazione); sovrapposizione; salti simultanei nelle due voci; falsa relazione cromatica; voci a più di una decima; più di tre terze o seste uguali di seguito; troppe consonanze perfette a metà. Un unisono in mezzo è un errore se le due voci lo battono insieme sul tempo forte; se una lo tiene è libero sul tempo forte, e fuori dal tempo forte è un’osservazione se la voce che si muove lo lascia per grado, un errore altrimenti.',
        'Melodie: valgono per la proposta e per le parti libere, e anche per la risposta quando crea un difetto che nella proposta non c’era. Errori: salti vietati (aumentati, diminuiti, di settima, oltre l’ottava; la sesta è ammessa), note fuori scala, in minore il 7° alzato che non va alla tonica o il 6° alzato che non va al 7° alzato, più di un punto più alto. Suggerimenti: note ripetute, salto non recuperato da un cambio di direzione, salti consecutivi, più di due salti di sesta o più, salto che si allontana dalla sensibile; nel fiorito anche le regole delle crome e dei valori della quinta specie.',
        'Un difetto della proposta che la risposta ripete è segnalato una volta sola, sulla proposta, con le due note colorate insieme: una sola penalità.',
        'Cadenza (errore): sensibile e 2° grado che vanno per grado alla tonica; la forma V-I è un’osservazione. Chiusura (errore): finire su un’ottava o un unisono sulla tonica.',
      ],
    },
    {
      heading: 'Come correggere gli errori più comuni',
      items: [
        'Dissonanza tra due note battute insieme: nel canone la nota nuova della proposta suona contro una nota vecchia della risposta. Con ritardo di una battuta in semibrevi, ogni coppia di note vicine della proposta, la seconda contro la prima spostata dell’intervallo del canone, deve essere una consonanza. Esempio: risposta all’ottava sotto dopo una battuta: un movimento per grado della proposta dà una seconda o una settima (errore); vanno bene terze e seste e una quinta salendo; una quinta scendendo dà una quarta (errore). Cambia la nota che fa nascere il guaio, di solito con un salto di terza.',
        'Dissonanza sul tempo forte con note tenute (aumentazione, mezza battuta di ritardo, fiorito): controlla che la nota tenuta fosse consonante quando fu battuta, che sia una seconda, quarta o settima e che l’altra voce scenda per grado su una consonanza; se non è possibile, cambia la nota o la durata.',
        'Quinte o ottave parallele tra proposta e risposta: cambia una delle due note, di solito la seconda, in modo che l’intervallo diventi una terza o una sesta.',
        'La cadenza: guarda la penultima battuta; una voce deve avere la sensibile e l’altra il 2° grado, poi entrambe vanno alla tonica per grado. Se la nota imitata della risposta è già una delle due, metti l’altra nella proposta; altrimenti cambia la nota della proposta che la determina. In minore alza la sensibile con il tasto ♯.',
        'In minore, 6° e 7° alzati: usa il 7° alzato solo per salire alla tonica e il 6° alzato solo per salire al 7° alzato; altrove usa le note naturali. Nella risposta tonale il programma lo fa da solo dove serve.',
        'Un messaggio sulla risposta che nella proposta non c’è (per esempio una quarta eccedente) viene dalla trasposizione: alterala (vedi sopra) o cambia la proposta in quel punto.',
        'Troppi suggerimenti: spesso vengono da una proposta con troppi salti o note ripetute; una proposta più cantabile, per grado e con pochi salti recuperati, dà meno suggerimenti anche nella risposta.',
        'Errore di struttura: controlla che ogni battuta sia nei valori del livello (semibreve nelle semibrevi, una figura della quinta specie nel fiorito) e che nessuna nota o legatura attraversi i segni tratteggiati.',
      ],
    },
    {
      heading: 'Il punteggio',
      items: [
        'Ogni errore toglie 38 punti, ogni suggerimento 4; le osservazioni non cambiano il punteggio.',
        'Se le terze e seste sono meno della metà degli intervalli tra le voci, o il moto contrario è sotto il 40%, si perdono fino a 15 punti ciascuno, in proporzione. Contano solo i punti in cui le due voci suonano.',
        'L’esercizio è superato con almeno 60 punti su 100: un errore da solo passa ancora, un errore più un suggerimento no.',
      ],
    },
  ],
};

/** The names of the families of canons shown with the examples on the theory page (same order as `CANON_FAMILIES`). */
export const THEORY_CANON_FAMILIES: readonly string[] = [
  'Canone semplice (alla quinta sopra, tonale)',
  'Per moto contrario (asse 1, la risposta sotto)',
  'Cancrizzante (all’ottava sotto)',
  'Per aumentazione (all’ottava sotto)',
  'Per diminuzione (all’ottava sotto)',
];

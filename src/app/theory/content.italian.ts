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

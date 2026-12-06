/**
 * Italian explanations for violations. Other languages get their own file with
 * the same shape (i18n later).
 */
import type { Quality } from '../core';
import type { RuleId, Violation } from './types';

const where = (v: Violation): string => (Number(v.params.beat) > 0 ? `Battuta ${v.params.bar}, movimento ${v.params.beat}` : `Battuta ${v.params.bar}`);

const NUMBER_NAMES: Record<number, string> = {
  1: 'unisono',
  2: 'seconda',
  3: 'terza',
  4: 'quarta',
  5: 'quinta',
  6: 'sesta',
  7: 'settima',
  8: 'ottava',
  9: 'nona',
  10: 'decima',
  11: 'undicesima',
  12: 'dodicesima',
  13: 'tredicesima',
  14: 'quattordicesima',
  15: 'quindicesima',
};

const QUALITY_NAMES: Record<Quality, [feminine: string, masculine: string]> = {
  doublyDiminished: ['più che diminuita', 'più che diminuito'],
  diminished: ['diminuita', 'diminuito'],
  minor: ['minore', 'minore'],
  perfect: ['giusta', 'giusto'],
  major: ['maggiore', 'maggiore'],
  augmented: ['aumentata', 'aumentato'],
  doublyAugmented: ['più che aumentata', 'più che aumentato'],
};

/** "quinta giusta", "sesta maggiore", "unisono aumentato". */
export function intervalNameIt(quality: Quality, number: number): string {
  const noun = NUMBER_NAMES[number] ?? `intervallo di ${number}ª`;
  const [feminine, masculine] = QUALITY_NAMES[quality];
  return `${noun} ${number === 1 ? masculine : feminine}`;
}

function intervalOf(violation: Violation): string {
  const { quality, number } = violation.params;
  return typeof quality === 'string' && typeof number === 'number'
    ? intervalNameIt(quality as Quality, number)
    : 'intervallo';
}

const MESSAGES: Record<RuleId, (violation: Violation) => string> = {
  species1Rhythm: (v) =>
    v.params.reason === 'noteCount'
      ? 'Nella prima specie il contrappunto ha una nota per ogni nota del canto fermo.'
      : 'Nella prima specie ogni nota del contrappunto ha la stessa durata della nota del canto fermo, senza pause né legature.',
  dissonance: (v) =>
    v.params.reason === 'bass'
      ? `${capitalize(intervalOf(v))} sul basso: tutte le voci sono consonanti con la voce più grave (la quarta è dissonante).`
      : v.params.reason === 'upper'
      ? `${capitalize(intervalOf(v))} tra due voci superiori: sono ammesse le consonanze e la quarta giusta (sostenuta dal basso).`
      : v.params.reason === 'notTied'
      ? `${capitalize(intervalOf(v))} sul tempo forte: nella quarta specie la dissonanza è ammessa solo se la nota è legata dalla battuta precedente (sincope) e poi risolta.`
      : `${capitalize(intervalOf(v))}: è una dissonanza. Nella prima specie sono ammesse solo consonanze (unisono, terza, quinta, sesta, ottava). A due voci la quarta è dissonante.`,
  openingInterval: (v) =>
    v.params.reason === 'fifthBelow'
      ? "Con il contrappunto sotto il canto fermo si inizia all'unisono o all'ottava, non alla quinta: la quinta sotto farebbe sentire un altro modo."
      : `Si inizia con una consonanza perfetta (unisono, quinta o ottava), non con ${articled(intervalOf(v))}.`,
  closingInterval: (v) =>
    v.params.reason === 'notTonic'
      ? 'Entrambe le voci devono finire sulla finalis (tonica).'
      : `Si finisce all'unisono o all'ottava, non con ${articled(intervalOf(v))}.`,
  cadence: () =>
    "Cadenza: la penultima nota deve formare una sesta maggiore che si apre all'ottava, o una terza minore che si chiude all'unisono, con le due voci per grado congiunto in moto contrario (sensibile alzata, tranne nel modo frigio).",
  parallelFifths: () => 'Quinte parallele: due quinte consecutive per moto retto.',
  parallelOctaves: () => 'Ottave parallele: due ottave (o unisoni) consecutive per moto retto.',
  hiddenFifths: () => 'Quinta nascosta: alla quinta non si arriva per moto retto, ma per moto contrario o obliquo.',
  hiddenOctaves: () => "Ottava nascosta: all'ottava non si arriva per moto retto, ma per moto contrario o obliquo.",
  leapIntoOctave: () =>
    "All'ottava non si arriva per salto da una consonanza più ampia in moto contrario: le voci vi \"cadono\" dentro.",
  unisonByLeap: (v) =>
    v.params.reached === 1
      ? "All'unisono non si arriva per salto del contrappunto: l'unisono si raggiunge per grado."
      : "Dall'unisono non si esce per salto del contrappunto: si lascia per grado.",
  unisonInMiddle: () => "L'unisono è ammesso solo all'inizio e alla fine.",
  forbiddenLeap: (v) =>
    `Salto di ${intervalOf(v)}${v.params.direction === 'descending' ? ' discendente' : ''} non ammesso. Sono vietati i salti aumentati e diminuiti, le settime, i salti oltre l'ottava, la sesta maggiore e la sesta minore discendente.`,
  species2Rhythm: () =>
    'Nella seconda specie ogni nota del canto fermo ha due minime di contrappunto (la prima può essere una pausa di minima); l\'ultima battuta ha una semibreve. Niente legature.',
  species3Rhythm: () =>
    "Nella terza specie ogni nota del canto fermo ha quattro semiminime di contrappunto (la prima può essere una pausa di semiminima); l'ultima battuta ha una semibreve. Niente legature.",
  species4Rhythm: () =>
    "Nella quarta specie ogni nota del canto fermo ha due minime di contrappunto (la prima può essere una pausa di minima); la seconda minima può essere legata alla prima della battuta seguente. L'ultima battuta ha una semibreve, non legata.",
  species5Rhythm: (v) =>
    v.params.reason === 'tie'
      ? 'Nella quinta specie solo una minima del tempo debole può essere legata alla minima iniziale della battuta seguente (mai nella battuta finale).'
      : v.params.reason === 'quaver'
      ? 'Le due crome possono sostituire solo la seconda o la quarta semiminima della battuta.'
      : "Nella quinta specie ogni battuta è una semibreve, due minime, minima e due semiminime (in un ordine o nell'altro) o quattro semiminime (la seconda e la quarta possono diventare due crome); la prima battuta può cominciare con una pausa; l'ultima battuta è una semibreve.",
  limpingCrotchets: () =>
    'Due semiminime a inizio battuta senza legatura subito dopo fanno zoppicare il canto (Fux, p. 80, per consiglio): meglio legare la minima seguente alla battuta successiva, o usare altre due semiminime.',
  monotonousRhythm: () =>
    'La stessa figurazione ritmica più di tre battute di fila: la quinta specie vive della varietà delle figure (Fux, p. 76).',
  incompleteTriad: (v) =>
    `Accordo senza terza o senza quinta sul basso${v.params.sixth === 1 ? " (c'è una sesta)" : ''}: a più voci si usa la triade armonica ovunque nulla lo impedisca (Fux, p. 82). Una sesta al posto della quinta è ammessa per evitare quinte o ottave parallele.`,
  syncopation: (v) =>
    v.params.reason === 'type'
      ? `Dissonanza di ${intervalOf(v)} su una nota legata: le dissonanze di legatura sono la seconda, la quarta e la settima (e le loro ottave).`
      : `La dissonanza di legatura (${intervalOf(v)}) va risolta scendendo per grado sulla consonanza successiva (mai salendo, mai per salto).`,
  syncopatedSeventhBelow: () =>
    'Settima in legatura con il contrappunto sotto il canto fermo: Fux la omette per autorità dei classici (p. 72). Meglio una seconda, una quarta o una nona.',
  missedLigature: () =>
    'Qui la legatura era possibile: Fux raccomanda di non lasciar passare nessuna occasione di legare (p. 74).',
  weakBeatDissonance: (v) =>
    v.params.reason === 'ligature'
      ? `Dissonanza (${intervalOf(v)}) sul tempo debole di una battuta con legatura: la minima che prepara o risolve una sincope è sempre consonante.`
      : v.params.reason === 'thirdBeat'
      ? `Dissonanza (${intervalOf(v)}) sul terzo quarto: deve essere consonante, a meno che sia una nota di passaggio tra un secondo e un quarto quarto consonanti (diminuzione del salto di terza).`
      : v.params.reason === 'neighbor'
      ? `Dissonanza (${intervalOf(v)}) sul tempo debole raggiunta e lasciata per grado in direzioni opposte (nota di volta): Fux ammette solo la nota di passaggio.`
      : `Dissonanza (${intervalOf(v)}) sul tempo debole: è ammessa solo come nota di passaggio, raggiunta e lasciata per grado nella stessa direzione. Se si arriva per salto, la nota deve essere consonante.`,
  penultimateBar: (v) =>
    v.params.diminishedFifth === 1
      ? 'Nella penultima battuta la quinta sarebbe diminuita (mi contra fa): al suo posto si usa una sesta.'
      : 'La penultima battuta inizia con una quinta (poi sesta maggiore con il contrappunto sopra, terza minore con il contrappunto sotto).',
  perfectsSavedByLeap: (v) =>
    `Due ${v.params.fifth === 1 ? 'quinte' : 'ottave'} su tempi ${v.params.weak === 1 ? 'deboli' : 'forti'} consecutivi, ma il salto di quarta o più sul tempo debole fa dimenticare la prima: Fux lo ammette (p. 58). Nessuna penalità.`,
  perfectsAcrossBar: (v) =>
    `Due ${v.params.fifth === 1 ? 'quinte' : 'ottave'} su battute consecutive, con almeno tre note nel mezzo: Fux le usa nei suoi esempi della terza specie (p. 66). Nessuna penalità.`,
  weakBeatUnison: () =>
    "Unisono sul tempo debole a metà esercizio: non è un errore (Fux lo usa nei suoi esempi), ma l'unisono è più naturale all'inizio e alla fine. Nessuna penalità.",
  cantusStart: () => 'Il canto fermo inizia sulla finalis (tonica).',
  cantusEnding: () =>
    'Il canto fermo finisce sulla finalis, raggiunta per grado congiunto dall\'alto (2-1) o con la sensibile dal basso (7-1, semitono).',
  nonDiatonic: () =>
    'Nota estranea al modo o alla tonalità: nel canto fermo è ammessa solo la sensibile alzata prima della nota finale.',
  cantusRange: () => "L'estensione del canto fermo supera l'ottava.",
  tooManyLeaps: () => 'Troppi salti: un canto fermo procede soprattutto per grado congiunto (non più di un terzo di salti).',
  repeatedNote: (v) =>
    v.severity === 'error'
      ? 'Nel canto fermo non si ripetono note.'
      : typeof v.params.count === 'number' && v.params.count >= 3
      ? `La stessa nota ripetuta ${v.params.count} volte di seguito: il contrappunto resta fermo, meglio evitarlo.`
      : 'Nota ripetuta: meglio evitarla, il contrappunto perde movimento.',
  consecutiveImperfect: (v) =>
    `${v.params.count} ${v.params.number === 3 ? 'terze' : 'seste'} consecutive: le voci perdono indipendenza. Non più di tre di seguito.`,
  leapNotRecovered: (v) =>
    v.params.relaxed === 1
      ? `Dopo il salto di ${intervalOf(v)} è meglio cambiare direzione.`
      : `Dopo il salto di ${intervalOf(v)} è meglio procedere per grado congiunto nella direzione opposta.`,
  consecutiveLeaps: () => 'Due salti consecutivi nella stessa direzione: meglio alternare salti e gradi congiunti.',
  outlinedTritone: () => 'La linea melodica delinea un tritono (mi contra fa): meglio evitarlo.',
  multipleClimax: () => 'La nota più acuta è raggiunta più volte: la linea è più bella con un solo culmine.',
  voiceSpacing: (v) => `Le voci sono a distanza di ${intervalOf(v)}: meglio restare entro la decima.`,
  voiceCrossing: () => 'Le voci si incrociano: meglio evitarlo.',
  // harmony
  unknownChord: (v) => `${where(v)}: le note non formano un accordo della tonalità (accordi usati: gradi principali e settima di dominante).`,
  missingThird: (v) => `${where(v)}: all’accordo manca la terza, che gli dà il carattere maggiore o minore.`,
  leadingToneDoubled: (v) => `${where(v)}: la sensibile è raddoppiata; dovrebbe salire alla tonica in due voci, e si avrebbero ottave parallele.`,
  seventhDoubled: (v) => `${where(v)}: la settima dell’accordo è raddoppiata; è una dissonanza e va usata una volta sola.`,
  harmonyParallel: (v) => `${where(v)}: ${v.params.kind === 'fifth' ? 'quinte' : 'ottave'} parallele tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)}.`,
  harmonyLeap: (v) =>
    `${where(v)}: ${voiceName(v.params.voice)} fa un salto non cantabile (${
      v.params.reason === 'wide' ? 'oltre l’ottava' : v.params.reason === 'seventh' ? 'di settima' : v.params.reason === 'tritone' ? 'di tritono' : 'di seconda aumentata'
    }).`,
  leadingToneResolution: (v) => `${where(v)}: la sensibile (${voiceName(v.params.voice)}) deve salire alla tonica nel passaggio dalla dominante alla tonica.`,
  seventhResolution: (v) => `${where(v)}: la settima (${voiceName(v.params.voice)}) deve scendere di grado nell’accordo seguente.`,
  harmonyCadence: (v) =>
    v.params.reason === 'final'
      ? 'L’esercizio deve finire sull’accordo di tonica.'
      : 'L’accordo di tonica finale deve essere preceduto dalla dominante (V o V7): è la cadenza perfetta.',
  leadingToneFrustrated: (v) => `${where(v)}: la sensibile in una voce interna (${voiceName(v.params.voice)}) scende alla quinta della tonica: Bach lo fa spesso, qui è accettato.`,
  contraryPerfect: (v) => `${where(v)}: ${v.params.kind === 'fifth' ? 'quinte' : 'ottave'} per moto contrario tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)}: alcuni trattati le vietano.`,
  hiddenPerfect: (v) => `${where(v)}: ${v.params.kind === 'fifth' ? 'quinta' : 'ottava'} nascosta tra le voci esterne (moto retto con salto del soprano).`,
  harmonyCrossing: (v) => `${where(v)}: ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} si incrociano.`,
  harmonyOverlap: (v) => `${where(v)}: ${voiceName(v.params.voice)} supera la nota precedente della voce vicina.`,
  harmonySpacing: (v) => `${where(v)}: ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} distano più di un’ottava.`,
  outOfRange: (v) => `${where(v)}: la nota di ${voiceName(v.params.voice)} è fuori dall’estensione della voce.`,
  doubledThird: (v) => `${where(v)}: la terza di un accordo maggiore è raddoppiata; meglio raddoppiare la fondamentale.`,
  sixFour: (v) => `${where(v)}: accordo di quarta e sesta fuori dalla cadenza (tonica di quarta e sesta prima della dominante).`,
  diminishedRoot: (v) => `${where(v)}: accordo diminuito in stato fondamentale; di solito si usa in primo rivolto.`,
  innerLeap: (v) => `${where(v)}: ${voiceName(v.params.voice)} salta più di una quinta; le voci interne dovrebbero muoversi con dolcezza.`,
  harmonyRepeatedOverBar: (v) => `${where(v)}: lo stesso accordo sull’ultimo movimento e sul primo della battuta sembra un solo accordo tenuto oltre la stanghetta. Cambia accordo o posizione delle note.`,
  finalInversion: () => 'L’accordo finale è rivoltato: la tonica finale è di solito in stato fondamentale.',
};

const VOICE_NAMES = ['il soprano', 'il contralto', 'il tenore', 'il basso'];
function voiceName(index: string | number | undefined): string {
  return VOICE_NAMES[Number(index)] ?? 'una voce';
}

export function messageIt(violation: Violation): string {
  if (violation.params.cadence === 1) {
    return 'Nella mossa finale della cadenza Fux ammette il passaggio da perfetta a perfetta con il basso, perché altrimenti non si può (p. 86). Nessuna penalità.';
  }
  return MESSAGES[violation.ruleId](violation);
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Adds the indefinite article: "una quinta", "un unisono". */
function articled(name: string): string {
  return name.startsWith('unisono') ? `un ${name}` : `una ${name}`;
}

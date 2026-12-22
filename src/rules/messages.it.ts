/**
 * Italian explanations for violations. Other languages get their own file with
 * the same shape (i18n later).
 */
import type { Quality } from '../core';
import type { RuleId, Violation } from './types';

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

/** The leaps of the Armonia rule `harmonyLeap`. */
const HARMONY_LEAPS: Readonly<Record<string, string>> = {
  wide: 'oltre l’ottava',
  seventh: 'di settima',
  majorSixth: 'di sesta maggiore',
  tritone: 'di tritono',
  diminishedFifth: 'di quinta diminuita',
  diminishedFourth: 'di quarta diminuita',
  augmentedFifth: 'di quinta aumentata',
  augmentedSecond: 'di seconda aumentata',
  altered: 'aumentato o diminuito verso la nota alterata',
};

/** What is wrong with a six-four chord (the Armonia rule `sixFour`). */
const SIX_FOUR: Readonly<Record<string, (v: Violation) => string>> = {
  degree: (v) => (v.severity === 'remark' ? 'quarta e sesta su un grado insolito, di passaggio su un movimento debole: qui è tollerata.' : 'l’accordo di quarta e sesta si usa solo sul I, IV e V grado.'),
  series: () => 'due accordi di quarta e sesta di seguito non sono ammessi.',
  preparation: () => 'la quarta della quarta e sesta non è preparata: una delle due note che la formano deve essere già nell’accordo precedente, nella stessa voce (non serve per la tonica in quarta e sesta su un movimento forte).',
  bass: () => 'il basso della quarta e sesta deve arrivare e proseguire per grado, o restare fermo.',
  direct: () => 'la quarta tra le voci estreme è raggiunta per moto retto.',
  fall: () => 'nella cadenza la quarta sul basso deve scendere di grado sulla sensibile.',
  sixth: (v) => `dall’accordo di settima sul secondo grado in primo rivolto, ${voiceName(v.params.voice)} scende sulla quarta della quarta e sesta: l’effetto è piatto. Usare il semplice accordo di sesta (senza la settima) o un’altra disposizione.`,
  resolution: () => 'la quarta della quarta e sesta non è risolta: una delle due note che la formano deve restare o muoversi di semitono.',
};

function intervalOf(violation: Violation): string {
  const { quality, number } = violation.params;
  return typeof quality === 'string' && typeof number === 'number'
    ? intervalNameIt(quality as Quality, number)
    : 'intervallo';
}

const NOTE_NAMES = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];

/** The name of a note passed by a rule as "step,alter". */
function noteOf(param: string | number | undefined): string {
  const [step = 0, alter = 0] = String(param).split(',').map(Number);
  return `${NOTE_NAMES[step] ?? ''}${alter > 0 ? '♯' : alter < 0 ? '♭' : ''}`;
}

const MESSAGES: Record<RuleId, (violation: Violation) => string> = {
  species1Rhythm: (v) =>
    v.params.reason === 'noteCount'
      ? 'Nella prima specie il contrappunto ha una nota per ogni nota del canto fermo.'
      : 'Nella prima specie ogni nota del contrappunto ha la stessa durata della nota del canto fermo, senza pause né legature.',
  dissonance: (v) =>
    v.params.reason === 'tritone'
      ? `${capitalize(intervalOf(v))}: le due voci attaccano insieme un tritono, che poi si risolve per grado. Nell'imitazione è tollerato; una consonanza è migliore.`
      :
    v.params.reason === 'together'
      ? `${capitalize(intervalOf(v))}: le due voci attaccano insieme una dissonanza. Se entrambe si muovono nello stesso momento, il suono deve essere una consonanza.`
      : v.params.reason === 'downbeat'
      ? `${capitalize(intervalOf(v))} sul tempo forte: una voce attacca una nota dissonante contro l'altra. Qui la dissonanza è ammessa solo come ritardo: la nota tenuta era consonante quando è stata attaccata e poi scende per grado su una consonanza.`
      : v.params.reason === 'bass'
      ? `${capitalize(intervalOf(v))} sul basso: tutte le voci sono consonanti con la voce più grave (la quarta è dissonante).`
      : v.params.reason === 'upper'
      ? v.params.tonal === 1
        ? `${capitalize(intervalOf(v))} tra due voci superiori: sono ammesse le consonanze, la quarta giusta (accordo di sesta) e, solo nell'accordo diminuito di sesta, il tritono. Seconde e settime tra le voci superiori non sono ammesse.`
        : `${capitalize(intervalOf(v))} tra due voci superiori: sono ammesse le consonanze, la quarta e la quinta diminuita (il basso le sostiene). Seconde e settime non sono ammesse.`
      : v.params.reason === 'notTied'
      ? v.params.species === 5
        ? `${capitalize(intervalOf(v))} sul tempo forte: nella quinta specie la dissonanza è ammessa solo su una nota legata dalla battuta precedente (legatura di ritardo), preparata da una consonanza e poi risolta.`
        : `${capitalize(intervalOf(v))} sul tempo forte: nella quarta specie la dissonanza è ammessa solo se la nota è legata dalla battuta precedente (sincope) e poi risolta.`
      : `${capitalize(intervalOf(v))}: è una dissonanza. Nella prima specie sono ammesse solo consonanze (unisono, terza, quinta, sesta, ottava). A due voci la quarta è dissonante.`,
  openingInterval: (v) =>
    v.params.multi === 1
      ? 'Il primo accordo è sulla finalis: la finalis al basso, le altre voci all’unisono, all’ottava, alla terza o alla quinta.'
      :
    v.params.reason === 'fifthBelow'
      ? "Con il contrappunto sotto il canto fermo si inizia all'unisono o all'ottava, non alla quinta: la quinta sotto farebbe sentire un altro modo."
      : `Si inizia con una consonanza perfetta (unisono, quinta o ottava), non con ${articled(intervalOf(v))}.`,
  closingInterval: (v) =>
    v.severity === 'suggestion' && v.params.number !== undefined && v.params.reason === 'notOctave'
      ? 'La terza nell’accordo finale: meglio l’ottava o la quinta. Fux ammette la terza maggiore quando la quinta farebbe quinte parallele.'
      :
    v.params.reason === 'third'
      ? 'Il canone si chiude su una terza sopra la tonica: è tollerato; più conclusivi sono l’unisono e l’ottava.'
      :
    v.params.reason === 'notTonic'
      ? 'Entrambe le voci devono finire sulla finalis (tonica).'
      : `Si finisce all'unisono o all'ottava, non con ${articled(intervalOf(v))}.`,
  cadence: (v) =>
    v.params.multi === 1
      ? 'Cadenza: nella penultima battuta due voci devono formare una sesta maggiore che si apre all’ottava, o una terza minore che si chiude all’unisono, per grado congiunto e moto contrario (sensibile alzata, tranne nel modo frigio); il basso può essere una di queste o andare dal 5° grado alla finalis.'
      :
    "Cadenza: la penultima nota deve formare una sesta maggiore che si apre all'ottava, o una terza minore che si chiude all'unisono, con le due voci per grado congiunto in moto contrario (sensibile alzata, tranne nel modo frigio).",
  parallelFifths: (v) =>
    v.severity === 'remark'
      ? 'Quinte su tempi deboli consecutivi, ma per moto contrario: tollerate. Nessuna penalità.'
      : 'Quinte parallele: due quinte consecutive per moto retto.',
  parallelOctaves: () => 'Ottave parallele: due ottave (o unisoni) consecutive per moto retto.',
  hiddenFifths: (v) => v.params.downbeats === 1 ? 'Quinta nascosta tra due tempi forti: la nota sul tempo debole non basta a coprire il moto retto, serve un salto di quarta o più.' : v.params.inner === 1 ? 'Quinta nascosta con una voce interna: arrivando alla quinta per moto retto, una delle due voci dovrebbe muoversi per grado.' : 'Quinta nascosta: alla quinta non si arriva per moto retto, ma per moto contrario o obliquo.',
  hiddenOctaves: (v) => v.params.downbeats === 1 ? 'Ottava nascosta tra due tempi forti: la nota sul tempo debole non basta a coprire il moto retto, serve un salto di quarta o più.' : v.params.inner === 1 ? "Ottava nascosta con una voce interna: arrivando all'ottava per moto retto, una delle due voci dovrebbe muoversi per grado." : "Ottava nascosta: all'ottava non si arriva per moto retto, ma per moto contrario o obliquo.",
  leapIntoOctave: () =>
    "All'ottava non si arriva per salto da una consonanza più ampia in moto contrario: le voci vi \"cadono\" dentro.",
  unisonByLeap: (v) =>
    v.params.reached === 1
      ? "All'unisono non si arriva per salto del contrappunto: l'unisono si raggiunge per grado."
      : "Dall'unisono non si esce per salto del contrappunto: si lascia per grado.",
  unisonInMiddle: (v) =>
    v.params.canon === 1
      ? 'Unisono nel mezzo del canone: tollerato fuori dal primo tempo, meglio evitarlo sul primo.'
      : v.severity === 'error'
      ? "Unisono nel mezzo dell'esercizio: sul primo tempo è ammesso solo all'inizio e alla fine."
      : "Unisono nel mezzo dell'esercizio: meglio tenerlo per l'inizio e la fine.",
  forbiddenLeap: (v) =>
    v.params.tonal === 1
      ? v.severity === 'error'
        ? `Salto di ${intervalOf(v)} non ammesso. Si usano solo seconde e terze maggiori e minori, quarta e quinta giuste, sesta minore e ottava; mai intervalli aumentati o diminuiti.`
        : v.params.quality === 'diminished'
        ? `Salto di ${intervalOf(v)} nella risposta: viene dalla trasposizione tonale. Meglio alterare la nota o cambiare la proposta.`
        : 'Sesta maggiore: nell’imitazione è tollerata, ma è meglio evitarla.'
      : `Salto di ${intervalOf(v)}${v.params.direction === 'descending' ? ' discendente' : ''} non ammesso. Sono vietati i salti aumentati e diminuiti, le settime, i salti oltre l'ottava e la sesta maggiore.`,
  species2Rhythm: () =>
    'Nella seconda specie ogni nota del canto fermo ha due minime di contrappunto (la prima può essere una pausa di minima); l\'ultima battuta ha una semibreve. Niente legature.',
  species3Rhythm: () =>
    "Nella terza specie ogni nota del canto fermo ha quattro semiminime di contrappunto (la prima può essere una pausa di semiminima); l'ultima battuta ha una semibreve. Niente legature.",
  species4Rhythm: () =>
    "Nella quarta specie ogni nota del canto fermo ha due minime di contrappunto (la prima può essere una pausa di minima); la seconda minima può essere legata alla prima della battuta seguente. L'ultima battuta ha una semibreve, non legata.",
  species5Rhythm: (v) =>
    v.params.tonal === 1
      ? v.params.reason === 'tie'
        ? "Nella quinta specie si lega solo una minima del tempo debole alla minima (o semiminima) che apre la battuta seguente, oppure la quarta semiminima alla semiminima che apre la battuta seguente; mai nella battuta finale."
        : v.params.reason === 'quaver'
        ? 'Le due crome possono stare solo al posto della seconda o della quarta semiminima della battuta.'
        : "Nella quinta specie ogni battuta (tranne l'ultima) è fatta di due minime, minima e due semiminime, due semiminime e minima, o quattro semiminime (la seconda e la quarta possono diventare due crome); la semibreve è ammessa solo nell'ultima battuta (a tre e quattro voci anche altrove, se un'altra voce si muove); la prima battuta può cominciare con una pausa."
      : v.params.reason === 'tie'
      ? 'Nella quinta specie solo una minima del tempo debole può essere legata alla minima o alla semiminima iniziale della battuta seguente (mai nella battuta finale).'
      : v.params.reason === 'quaver'
      ? 'Le due crome possono sostituire solo la seconda o la quarta semiminima della battuta.'
      : "Nella quinta specie ogni battuta è una semibreve, due minime, minima e due semiminime (in un ordine o nell'altro) o quattro semiminime (la seconda e la quarta possono diventare due crome); la prima battuta può cominciare con una pausa; l'ultima battuta è una semibreve.",
  limpingCrotchets: () =>
    'Due semiminime a inizio battuta senza legatura subito dopo fanno zoppicare il canto (Fux, p. 80, per consiglio): meglio legare la minima seguente alla battuta successiva, o usare altre due semiminime.',
  eighthStep: (v) =>
    v.params.reason === 'leave'
      ? 'Dopo una coppia di crome è meglio procedere per grado, senza saltare.'
      : 'Le due crome di una coppia devono procedere per grado.',
  eighthLeapIn: () => 'Un salto verso la prima croma della coppia è ammesso solo molto di rado: meglio arrivarci per grado.',
  lateResolution: (v) =>
    v.params.repeated
      ? 'Risoluzione poco usata: la nota di risoluzione toccata sulla seconda semiminima e ribattuta sul secondo tempo.'
      : 'Il ritardo si risolve sul secondo tempo della battuta (decorando se serve): toccare la risoluzione sulla seconda semiminima e poi lasciarla ne diminuisce il valore.',
  manyQuavers: (v) => `${v.params.count} crome nella battuta: per quanto possibile non più di due; quattro solo divise due e due.`,
  delayedSuspension: () => 'Eccezione ammessa: la settima minore sincopata sopra il basso si risolve solo sulla battuta seguente, fiorita al di sopra.',
  valueRun: (v) =>
    v.params.reason === 'mixture'
      ? `Troppe battute con lo stesso valore (${v.params.count} su ${v.params.total}): la quinta specie è un miscuglio delle specie precedenti, non una sola di esse.`
      : `Lo stesso valore prevalente dalla battuta ${v.params.from} alla battuta ${v.params.to} (più di due di seguito): nella quinta specie deve prevalere un miscuglio di valori. È consigliabile cambiare valore a metà battuta (per esempio una minima e due semiminime), non da una battuta all’altra.`,
  monotonousRhythm: (v) =>
    v.params.allowed === 2
      ? 'La stessa figurazione ritmica per più di due battute di seguito: nella quinta specie non si usano le stesse figure per più di due battute.'
      : 'La stessa figurazione ritmica più di tre battute di fila: la quinta specie vive della varietà delle figure (Fux, p. 76).',
  incompleteTriad: (v) =>
    `Accordo senza terza o senza quinta sul basso: a più voci si usa la triade armonica ovunque nulla lo impedisca (Fux, p. 82). Una sesta può stare al posto della quinta.`,
  syncopation: (v) =>
    v.params.reason === 'decorated'
      ? `Ritardo (${intervalOf(v)}) risolto più tardi, con altre note in mezzo: nell'imitazione è tollerato.`
      :
    v.params.reason === 'type' && v.params.number === 2
      ? 'Il ritardo 2-1 non si usa: con il contrappunto sopra le forme buone sono 4-3, 7-6 e 9-8.'
      : v.params.canon === 1
      ? v.params.reason === 'type'
        ? `Ritardo dissonante di ${intervalOf(v)}: le dissonanze di ritardo sono la seconda, la quarta e la settima (e le loro ottave).`
        : v.params.reason === 'seventhBelow'
        ? `Ritardo 7-8 con la voce tenuta sotto (${intervalOf(v)}): è escluso; con la voce tenuta sotto si usano 2-3, 9-10 e 4-5.`
        : `Il ritardo (${intervalOf(v)}) va risolto scendendo per grado, con la voce tenuta, su una consonanza (mai salendo, mai per salto).`
      : v.params.reason === 'type'
      ? `Dissonanza di ${intervalOf(v)} su una nota legata: le dissonanze di legatura sono la seconda, la quarta e la settima (e le loro ottave).`
      : v.params.reason === 'seventhBelow'
      ? `Legatura 7-8 con il contrappunto sotto il canto fermo (${intervalOf(v)}): è esclusa; con il contrappunto sotto si usano 2-3 e 9-10.`
      : `La dissonanza di legatura (${intervalOf(v)}) va risolta scendendo per grado sulla consonanza successiva (mai salendo, mai per salto).`,
  syncopatedSeventhBelow: () =>
    'Settima in legatura con il contrappunto sotto il canto fermo: Fux la omette per autorità dei classici (p. 72). Meglio una seconda, una quarta o una nona.',
  missedLigature: () =>
    'Qui la legatura era possibile: Fux raccomanda di non lasciar passare nessuna occasione di legare (p. 74).',
  weakBeatDissonance: (v) =>
    v.params.tonal === 1 && v.params.species === 3
      ? `Dissonanza (${intervalOf(v)}) sul ${v.params.beat}° quarto: è ammessa solo tra due consonanze, come nota di passaggio o di volta, raggiunta e lasciata per grado.`
      : v.params.tonal === 1 && v.params.species === 5 && (v.params.reason === 'leap' || v.params.reason === 'adjacent')
      ? `Dissonanza (${intervalOf(v)}): semiminime e crome dissonanti sono note di passaggio o di volta tra due consonanze, raggiunte e lasciate per grado; lo stesso vale per la minima sul tempo debole.`
      : v.params.species === 5
      ? v.params.reason === 'ligature'
        ? `Dissonanza (${intervalOf(v)}) su una nota legata alla battuta seguente: la nota che prepara una legatura è sempre consonante.`
        : v.params.reason === 'adjacent'
        ? `Dissonanza (${intervalOf(v)}) accanto a un'altra dissonanza: la nota di passaggio o di volta deve stare tra due consonanze.`
        : `Dissonanza (${intervalOf(v)}) di una minima sul tempo debole: deve essere una nota di passaggio o di volta tra due consonanze.`
      : v.params.reason === 'lowerNeighbor'
      ? `Dissonanza (${intervalOf(v)}) come nota di volta inferiore: Fux la scrive solo di rado, meglio una nota di passaggio.`
      : v.params.reason === 'ligature'
      ? `Dissonanza (${intervalOf(v)}) sul tempo debole di una battuta con legatura: la minima che prepara o risolve una sincope è sempre consonante.`
      : v.params.reason === 'thirdBeat'
      ? `Dissonanza (${intervalOf(v)}) sul terzo quarto: deve essere consonante, a meno che sia una nota di passaggio tra un secondo e un quarto quarto consonanti (diminuzione del salto di terza).`
      : v.params.reason === 'neighbor'
      ? v.params.tonal === 1
        ? `Dissonanza (${intervalOf(v)}) sul tempo debole raggiunta e lasciata per grado in direzioni opposte (nota di volta): in seconda specie è ammessa solo la nota di passaggio, la nota di volta arriva con la terza specie.`
        : `Dissonanza (${intervalOf(v)}) sul tempo debole raggiunta e lasciata per grado in direzioni opposte (nota di volta): Fux ammette solo la nota di passaggio.`
      : v.params.tonal === 1
      ? `Dissonanza (${intervalOf(v)}) sul tempo debole: è ammessa solo come nota di passaggio o di volta, raggiunta e lasciata per grado. Se si arriva o si parte per salto, la nota deve essere consonante.`
      : `Dissonanza (${intervalOf(v)}) sul tempo debole: è ammessa solo come nota di passaggio, raggiunta e lasciata per grado nella stessa direzione. Se si arriva per salto, la nota deve essere consonante.${v.params.cambiata === 1 ? ' Fa eccezione la cambiata: per grado in giù alla dissonanza, poi un salto di terza in giù su una consonanza.' : ''}`,
  penultimateBar: (v) =>
    v.params.diminishedFifth === 1
      ? 'Nella penultima battuta la quinta sarebbe diminuita (mi contra fa): al suo posto si usa una sesta.'
      : 'La penultima battuta inizia con una quinta (poi sesta maggiore con il contrappunto sopra, terza minore con il contrappunto sotto).',
  perfectsSavedByLeap: (v) =>
    `Due ${v.params.fifth === 1 ? 'quinte' : 'ottave'} su tempi ${v.params.weak === 1 ? 'deboli' : 'forti'} consecutivi, ma ${v.params.third === 1 ? 'il salto di terza in mezzo le separa: a più voci Fux lo ammette (p. 94)' : 'il salto di quarta o più sul tempo debole fa dimenticare la prima: Fux lo ammette (p. 58)'}. Nessuna penalità.`,
  perfectsAcrossLigature: (v) =>
    `Due ${v.params.fifth === 1 ? 'quinte' : 'ottave'} su tempi deboli consecutivi con una sincope nel mezzo: la nota legata le attenua, e Fux le scrive nei suoi esempi. Nessuna penalità.`,
  minorSixthDown: () => 'Salto di sesta minore discendente: di solito si evita (la sesta minore è un salto da fare verso l’alto), ma Fux lo usa nei suoi esempi. Nessuna penalità.',
  perfectsAcrossBar: (v) =>
    `Due ${v.params.fifth === 1 ? 'quinte' : 'ottave'} su battute consecutive, con almeno tre note nel mezzo: Fux le usa nei suoi esempi della terza specie (p. 66). Nessuna penalità.`,
  weakBeatUnison: (v) =>
    v.params.tonal === 1
      ? 'Unisono fuori dal primo tempo nel mezzo dell’esercizio: tollerato. Nessuna penalità.'
      : "Unisono sul tempo debole a metà esercizio: non è un errore (Fux lo usa nei suoi esempi), ma l'unisono è più naturale all'inizio e alla fine. Nessuna penalità.",
  cantusStart: () => 'Il canto fermo inizia sulla finalis (tonica).',
  cantusEnding: () =>
    'Il canto fermo finisce sulla finalis, raggiunta per grado congiunto dall\'alto (2-1) o con la sensibile dal basso (7-1, semitono).',
  nonDiatonic: () =>
    'Nota estranea al modo o alla tonalità: nel canto fermo è ammessa solo la sensibile alzata prima della nota finale.',
  tonalOpening: () => 'Si inizia con una consonanza perfetta: unisono, quinta o ottava.',
  tonalCadence: () => 'Cadenza: la penultima battuta ha l’armonia di dominante: sensibile e secondo grado, una per voce, tutte e due per grado verso la tonica (oppure la voce grave salta dalla dominante alla tonica, sotto il secondo grado che scende alla tonica).',
  crossedPerfects: (v) =>
    `Le voci si incrociano e le note estreme danno l'impressione di due ${v.params.kind === 5 ? 'quinte' : 'ottave'} di seguito: la voce più acuta e la più grave che si sentono fanno ${v.params.kind === 5 ? 'quinta' : 'ottava'} due volte per moto retto, anche se non sono le stesse voci.`,
  antiparallelPerfects: () => "Quinte, ottave o unisoni 'antiparalleli': lo stesso intervallo perfetto per moto contrario in un'altra misura (per esempio quinta e poi dodicesima) vale come parallelo.",
  unisonOctaveExchange: () => "Da unisono a ottava (o viceversa) di seguito: è come ripetere lo stesso intervallo, e non è ammesso.",
  voiceOverlap: () => "Una voce si muove oltre la nota che l'altra voce ha appena lasciato (sovrapposizione): le voci devono restare distinte.",
  minorAlterations: (v) =>
    v.params.degree === 6
      ? 'In minore è meglio che la sesta alzata salga alla settima alzata.'
      : 'In minore è meglio alzare la settima che sale alla tonica.',
  simultaneousLeaps: () => "Le due voci saltano insieme: meglio che almeno una proceda per grado, soprattutto se il moto è retto.",
  perfectInMiddle: () => "Troppi intervalli perfetti nel mezzo dell'esercizio: terze e seste dovrebbero prevalere.",
  sixthLeaps: () => "Troppi salti di sesta o più: sono salti di registro, da usare con parsimonia.",
  tendencyToneLeap: () => "Salto in uscita dalla sensibile o dalla sesta alzata: queste note hanno bisogno di risolvere subito.",
  multiOpening: (v) =>
    v.params.reason === 'bassNotTonic'
      ? 'Si inizia con la tonica al basso.'
      : v.params.reason === 'notTonicChord'
      ? "Il primo accordo è l'accordo di tonica (tonica, terza e quinta)."
      : "Nel primo accordo non si raddoppia che la tonica: le altre note compaiono una volta sola.",
  restOpening: () => 'La voce in specie inizia con una pausa, quindi la prima sonorità ha solo le altre voci: deve essere stabile (unisono, ottava, quinta o terza/decima sulla voce più grave che suona; una sesta o una quarta su di essa non è abbastanza stabile).',
  multiClosing: (v) =>
    v.params.reason === 'notTonic'
      ? "L'ultimo accordo ha la tonica al basso."
      : v.params.reason === 'notTriad'
      ? "L'ultimo accordo è di tonica: tutte le voci sono note dell'accordo di tonica (la terza può mancare)."
      : `Le voci estreme finiscono all'unisono o all'ottava, non con ${articled(intervalOf(v))}.`,
  multiCadence: (v) =>
    v.params.reason === 'dominantLeap'
      ? 'Cadenza con la dominante in stato fondamentale: il basso salta alla tonica. È ammessa, ma si preferisce il basso per grado congiunto (rivolto della dominante o accordo di sensibile).'
      : v.params.reason === 'leadingTone'
      ? 'Meglio che la sensibile salga alla tonica per grado congiunto.'
      : v.params.reason === 'secondDegree'
      ? 'Nel basso è meglio che il secondo grado scenda alla tonica per grado congiunto.'
      : v.params.reason === 'incomplete' && v.params.syncope
      ? "Cadenza su una sincope con l'accordo penultimo incompleto: la sincope lo scusa, ma è meglio che l'accordo sia completo (dominante o sensibile)."
      : v.params.reason === 'incomplete'
      ? "Cadenza: la penultima battuta è un accordo completo (tre note diverse) di dominante o di sensibile."
      : "Cadenza: la penultima battuta è la dominante (stato fondamentale o primo rivolto) o l'accordo di sensibile in primo rivolto, con sensibile e secondo grado.",
  chordDoubling: (v) =>
    v.params.reason === 'leadingTone'
      ? 'La sensibile non si raddoppia mai.'
      : v.params.reason === 'suspendedBass'
      ? 'Sincope che ritarda il raddoppio del basso nell’accordo di sesta del 3° o del 7° grado (modo maggiore): effetto debole, da usare con riserbo.'
      : v.params.reason === 'tripled'
      ? "Nota triplicata: meglio solo nel primo e nell'ultimo accordo."
      : "Quinta raddoppiata: si raddoppia di preferenza il basso (o la terza); la quinta solo all'inizio e alla fine.",
  incompleteChords: (v) => `${v.params.count} accordi incompleti di seguito: sono ammessi, ma non molti.`,
  outerSpacing: () => 'Le voci estreme distano più di una diciassettesima: armonia troppo lata.',
  middleVoiceLow: () => 'Con le voci estreme a un’ottava o più, la voce centrale sta di preferenza più vicina a quella superiore che al basso.',
  upperSpacing: () => "Le voci superiori contigue distano spesso più di un'ottava (o troppo, più di una tredicesima): armonia troppo lata.",
  crossRelation: () => "Falso incrocio: una nota e la sua alterazione cromatica compaiono in voci diverse su note vicine. Può suonare bene, ma implica un cromatismo che non è adatto all'esercizio.",
  downbeatPerfects: () => "Quinte o ottave consecutive sul primo tempo per moto retto: da evitare, a meno che la seconda sia raggiunta per moto contrario o per grado congiunto nella stessa direzione.",
  ottavaBattuta: () => "Ottava sul tempo forte raggiunta per moto contrario con un salto della voce superiore dal tempo debole (ottava battuta): da evitare.",
  quintaBattuta: () => "Quinta sul tempo forte raggiunta per moto contrario con un salto della voce superiore (quinta battuta): meno grave dell'ottava battuta. Nessuna penalità.",
  neighborOnThirdBeat: () => "Nota di volta sul terzo quarto: è ammessa, ma con parsimonia; di solito sta sul secondo o sul quarto quarto.",
  skippedPassingTone: () => "Nota di passaggio saltata: si arriva alla dissonanza con un salto di terza e si prosegue per grado nella stessa direzione. È una variante ammessa. Nessuna penalità.",
  perfectDownbeatRun: () => "Lo stesso intervallo perfetto (quinta o ottava) sul primo tempo per più di due battute di seguito: meglio variare.",
  unbalancedLeap: () => "Salto che continua nella direzione di tre o più note per grado: la linea resta squilibrata. Meglio cambiare direzione dopo il moto per grado.",
  climaxBeat: () => "Il punto più alto cade su un tempo debole: è meglio su un tempo forte (il primo o il terzo quarto). Nessuna penalità.",
  fifthLeaps: () => "Troppi salti di quinta o più: in terza specie vanno usati con ancora più parsimonia.",
  thirdLeapAcrossBar: () => "Salto di terza dal tempo debole sul tempo forte seguente che continua nella stessa direzione: la linea resta squilibrata attraverso la stanghetta.",
  noSubsidiaryClimax: () =>
    "Manca un punto culminante secondario: oltre al culmine principale, la linea ne dovrebbe avere almeno uno prima o dopo, che non ripeta la stessa nota.",
  unusualSuspension: (v) => `Ritardo ${v.params.form}: da usare con riserva; le forme migliori sono 4-3, 7-6 e 9-8 sopra, 2-3 e 9-10 sotto.`,
  suspensionRun: (v) =>
    v.params.fourthBelow === 1
      ? 'La legatura 4-5 con il contrappunto sotto non si ripete in serie: è ammessa solo occasionalmente.'
      : 'La stessa forma di legatura per più di tre battute di seguito: meglio variare.',
  consonantSyncopations: () => 'Troppe sincopi consonanti: sono ammesse, ma non devono prevalere sulle legature dissonanti, che sono il centro della quarta specie.',
  interruptedSyncopation: () => 'La sincope è interrotta in questa battuta, che segue le regole della seconda specie: va fatto solo di rado, quando non c\'è altro modo.',
  unsyncopatedShare: (v) => `La sincope è interrotta in ${v.params.count} battute su ${v.params.total}: più della metà, non è più un contrappunto di quarta specie.`,
  perfectsByLeap: () => 'Intervalli perfetti raggiunti per salto in più di due battute consecutive: meglio evitarlo.',
  cantusPenultimateLeap: () => "La penultima nota del canto fermo non si raggiunge con un salto maggiore di una terza: la chiusura resterebbe staccata dal resto.",
  tonalNonDiatonic: (v) =>
    v.params.cantus === 1
      ? "Nota estranea alla tonalità: in minore la sensibile alzata è ammessa solo prima della nota finale e la sesta alzata solo nel passaggio 6-7-1."
      : "Nota estranea alla tonalità: il contrappunto rigoroso non usa note cromatiche. In minore si usano anche la sesta e la settima alzate; in semiminime è ammessa una nota di volta inferiore cromatica (Re Do♯ Re).",
  cantusRangeTenth: () => "L'estensione del canto fermo supera la decima.",
  climaxOnLeadingTone: () => "Il punto culminante non può essere la sensibile: l'orecchio si aspetta la tonica.",
  leapsInRow: () => "Più di due salti di seguito, anche cambiando direzione: la linea perde continuità.",
  cantusLeapCount: () => "Un canto fermo ha di solito da due a quattro salti: ne servono alcuni per la varietà, non troppi per la continuità.",
  largeLeaps: () => "Più di due salti maggiori di una quarta: i salti ampi interrompono la continuità della linea.",
  outlinedDissonance: () => "Il primo e l'ultimo suono di un moto in una sola direzione formano una dissonanza (tritono, settima...): una tensione che il canto fermo non risolve.",
  longRun: () => "Troppi gradi congiunti nella stessa direzione: oltre cinque il moto diventa unilaterale e la fine suona brusca.",
  fewDirectionChanges: () => "La linea cambia direzione troppe poche volte: servono diverse deviazioni dalla direzione principale.",
  dominantTone: () => "Una nota ricorre troppo spesso e domina la linea.",
  melodicSequence: () => "Un gruppo di tre note ritorna uguale o in sequenza: nel canto fermo ripetizioni e progressioni spezzano la linea.",
  cantusRange: () => "L'estensione del canto fermo supera l'ottava.",
  tooManyLeaps: () => 'Troppi salti: un canto fermo procede soprattutto per grado congiunto (non più di un terzo di salti).',
  repeatedNote: (v) =>
    v.params.canon === 1
      ? v.severity === 'remark'
        ? 'La nota che forma il ritardo è ripetuta invece che legata: nell’imitazione è ammesso, per prolungare il canone.'
        : 'Nota ribattuta: nell’imitazione è tollerata, ma è meglio evitarla.'
      :
    v.params.tonal === 1
      ? 'Nota ribattuta: minime e semiminime non si ripetono; una semibreve può ripetersi una sola volta.'
      : v.severity === 'error'
      ? 'Nel canto fermo non si ripetono note.'
      : typeof v.params.count === 'number' && v.params.count >= 3
      ? `La stessa nota ripetuta ${v.params.count} volte di seguito: il contrappunto resta fermo, meglio evitarlo.`
      : 'Nota ripetuta: meglio evitarla, il contrappunto perde movimento.',
  consecutiveImperfect: (v) =>
    `${v.params.count} ${v.params.number === 3 ? 'terze' : 'seste'} consecutive: le voci perdono indipendenza. Non più di tre di seguito.`,
  leapNotRecovered: (v) =>
    v.params.relaxed === 1
      ? 'Dopo un salto è meglio cambiare direzione.'
      : 'Dopo un salto è meglio procedere per grado congiunto nella direzione opposta.',
  consecutiveLeaps: () => 'Due salti consecutivi nella stessa direzione: meglio alternare salti e gradi congiunti.',
  outlinedTritone: () => 'La linea melodica delinea un tritono (mi contra fa): meglio evitarlo.',
  multipleClimax: () => 'La nota più acuta è raggiunta più volte: la linea è più bella con un solo culmine.',
  voiceSpacing: (v) => `Le voci sono a distanza maggiore della ${v.params.limit === 17 ? 'diciassettesima' : v.params.limit === 12 ? 'dodicesima' : 'decima'}.`,
  voiceCrossing: (v) =>
    v.params.tonal === 1
      ? v.severity === 'error'
        ? 'Le voci non devono incrociarsi nella prima e nell’ultima battuta.'
        : v.severity === 'remark'
        ? 'Le voci si incrociano brevemente: è tollerato. Nessuna penalità.'
        : 'Le voci restano incrociate per più di una battuta: l’incrocio sia breve.'
      : (v.severity === 'error' ? 'Le voci non devono incrociarsi.' : v.severity === 'remark' ? 'Le voci si incrociano: Fux lo ammette, e lo consiglia quando giova alla melodia. Nessuna penalità.' : 'Le voci si incrociano: meglio evitarlo.'),
  // harmony
  unknownChord: (v) => `le note non formano un accordo della tonalità né a un tono vicino. Accordi usati: le triadi dei gradi, le settime e la nona di dominante. In una settima può mancare solo la quinta.`,
  missingThird: (v) => `all’accordo manca la terza, che gli dà il carattere maggiore o minore.`,
  leadingToneDoubled: (v) => `la sensibile è raddoppiata; dovrebbe salire alla tonica in due voci, e si avrebbero ottave parallele.`,
  seventhDoubled: (v) => `la dissonanza dell’accordo (settima o nona) è raddoppiata: si può solo se fa parte anche dell’accordo seguente e in una delle due voci resta ferma.`,
  harmonyParallel: (v) =>
    v.params.kind === 'diminishedFifth'
      ? `tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} una quinta giusta è seguita da una quinta diminuita: con due accordi consonanti è ammesso solo tra contralto e tenore, con un accordo di settima mai tra le voci estreme.`
      : v.params.kind === 'afterDiminished'
        ? `tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} la quinta diminuita dell’accordo di settima diminuita è seguita da una quinta giusta: ${v.severity === 'remark' ? 'tra contralto e tenore è tollerato, ma è meglio evitarlo.' : 'è tollerato solo tra contralto e tenore.'}`
      : v.params.reason === 'augmentedSixth'
        ? `quinte tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} dopo l’accordo di sesta aumentata: ${v.severity === 'remark' ? 'sono tollerate, meglio se tra tenore e basso.' : 'sono tollerate solo se non vi partecipa il soprano.'}`
      : v.params.suspended === 1
        ? `quinte tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} separate da un ritardo: qui sono tollerate.`
        : `${v.params.kind === 'fifth' ? 'quinte' : 'ottave'} parallele tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)}.`,
  harmonyLeap: (v) =>
    v.params.reason === 'twoLeaps'
      ? `${voiceName(v.params.voice)} percorre una settima o una nona con due salti nella stessa direzione: uno dei due movimenti deve essere di grado, o la nota di mezzo più lunga.`
      : v.params.reason === 'tritoneInTwo'
        ? `${voiceName(v.params.voice)} percorre una quarta aumentata in due movimenti: meglio continuare di grado nella stessa direzione.`
        : `${voiceName(v.params.voice)} fa un salto ${HARMONY_LEAPS[String(v.params.reason)] ?? 'difficile'}${v.severity === 'remark' ? ': qui è tollerato.' : ', che non è ammesso.'}`,
  leadingToneResolution: (v) => `la sensibile (${voiceName(v.params.voice)}) deve salire alla tonica quando l’accordo seguente contiene la tonica.`,
  seventhResolution: (v) =>
    v.params.reason === 'melts'
      ? `la ${v.params.ninth === 1 ? 'nona' : 'settima'} (${voiceName(v.params.voice)}) sparisce in un accordo più semplice sullo stesso grado: è una licenza, tollerata.`
      : v.params.reason === 'rises'
        ? `la settima (${voiceName(v.params.voice)}) sale di grado: qui è tollerato, perché il basso va dal secondo grado all’accordo di tonica in primo rivolto.`
      : v.params.reason === 'doubled'
        ? `la nota su cui scende la ${v.params.ninth === 1 ? 'nona' : 'settima'} (${voiceName(v.params.voice)}) è raggiunta anche da ${voiceName(v.params.voice2)} scendendo: ${v.severity === 'remark' ? 'con la nona senza fondamentale è tollerato nei passaggi difficili.' : 'non si raddoppia per moto retto.'}`
        : `la ${v.params.ninth === 1 ? 'nona' : 'settima'} (${voiceName(v.params.voice)}) deve scendere di grado nell’accordo seguente, o restare ferma se ne fa parte.`,
  harmonyCadence: (v) =>
    v.params.reason === 'final'
      ? 'L’esercizio deve finire sull’accordo di tonica.'
      : 'L’accordo di tonica finale deve essere preceduto dalla dominante (V, V7 o V9), oppure dal IV se la cadenza perfetta è già avvenuta (cadenza plagale).',
  leadingToneFrustrated: (v) => `la sensibile in una voce interna (${voiceName(v.params.voice)}) non sale alla tonica, che è nella voce superiore: nella successione V-VI in maggiore è tollerato.`,
  contraryPerfect: (v) =>
    v.severity === 'remark'
      ? `${v.params.kind === 'fifth' ? 'quinte' : 'ottave'} per moto contrario tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)}, separate da altre note: qui sono tollerate.`
      : `${v.params.kind === 'fifth' ? 'quinte' : 'ottave'} consecutive per moto contrario tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)}: non sono ammesse.`,
  hiddenPerfect: (v) => {
    const name = v.params.kind === 'fifth' ? 'quinta' : 'ottava';
    if (v.params.suspension === 1) return `la risoluzione del ritardo arriva a una ${name} per moto retto tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)}.`;
    if (v.params.suspended === 1) return `${name} per moto retto tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)}, addolcita dal ritardo: qui è tollerata.`;
    return `${name} raggiunta per moto retto tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)}${v.severity === 'remark' ? ': qui è tollerata.' : ': meglio il moto contrario, o la voce superiore per grado.'}`;
  },
  harmonyCrossing: (v) => `${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} si incrociano: ogni voce resta al suo posto.`,
  harmonyOverlap: (v) => `una voce tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} supera la nota che l’altra ha appena lasciato: nessuna penalità, ma la linea si segue meno bene.`,
  harmonySpacing: (v) => `${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} distano più di un’ottava: è ammesso solo tra tenore e basso.`,
  outOfRange: (v) => `la nota ${ofVoice(v.params.voice)} è fuori dall’estensione della voce.`,
  doubledThird: (v) => `la terza di un accordo maggiore è raddoppiata: è buona se è un grado buono della scala (I, IV, V) o tra il soprano e una voce interna; altrimenti raddoppiare la fondamentale o la quinta.`,
  sixFour: (v) => SIX_FOUR[String(v.params.reason)]?.(v) ?? 'accordo di quarta e sesta mal condotto.',
  diminishedRoot: (v) => `l’accordo di settimo grado è in stato fondamentale: si usa solo in primo rivolto.`,
  innerLeap: (v) => `${voiceName(v.params.voice)} salta più di una quinta; le voci interne dovrebbero muoversi con dolcezza.`,
  harmonyRepeatedOverBar: (v) => `un accordo nuovo su un movimento debole è ripetuto sul movimento forte seguente: l’armonia sembra ferma. Cambiare accordo, o anticiparlo.`,
  doubledDiminishedFifth: (v) => `la quinta diminuita dell’accordo sul secondo grado minore è raddoppiata: raddoppiare la fondamentale o la terza.`,
  harmonyUnison: (v) => `${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} cantano la stessa nota: l’armonia si impoverisce. L’unisono è buono tra tenore e basso, o di passaggio su un movimento debole.`,
  allSimilar: (v) => `le quattro voci si muovono tutte nella stessa direzione: far andare almeno una voce in senso contrario, o tenerla ferma.`,
  falseTritone: (v) => `V-IV in stato fondamentale con la sensibile al soprano: tra le voci estreme si sente il tritono.`,
  weakSuccession: (v) =>
    v.params.reason === 'second'
      ? `nel minore l’accordo di secondo grado in stato fondamentale va bene solo prima del V o del IV.`
      : `il terzo grado in stato fondamentale è debole qui: meglio non raggiungerlo per grado al basso, né dopo la tonica su un movimento forte.`,
  falseRelation: (v) => `falsa relazione: la stessa nota compare naturale e alterata in due voci diverse (${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)}). ${v.severity === 'remark' ? 'Qui è attenuata, perché la nota nuova è al basso.' : 'Il semitono cromatico deve farlo una sola voce.'}`,
  chromaticDoubling: (v) => `la nota che si muove per semitono cromatico (${voiceName(v.params.voice)}) è raddoppiata da ${voiceName(v.params.voice2)}: meglio evitarlo, o muovere le due voci per moto contrario.`,
  chromaticResolution: (v) => `dopo un semitono cromatico discendente ${voiceName(v.params.voice)} deve scendere ancora di grado o restare ferma.`,
  chromaticApproach: (v) => `il semitono cromatico ${ofVoice(v.params.voice)} è meglio preparato dal lato opposto: se scende, dalla nota sopra; se sale, dalla nota sotto.`,
  modulationUnresolved: () => 'questo accordo è estraneo alla tonalità e non porta in un tono vicino: la dominante di un altro tono deve andare al suo accordo di tonica (o a un’altra dominante). Controllare le alterazioni.',
  modulationConfirm: (v) =>
    v.params.reason === 'opening'
      ? 'l’esercizio comincia con un accordo di un altro tono: stabilire prima la tonalità con qualche suo accordo.'
      : 'il passaggio a un altro tono non è confermato: far sentire l’accordo di dominante del nuovo tono prima di lasciarlo.',
  modulationExit: () => 'il modo minore viene lasciato dal secondo grado: è quasi sempre duro. Meglio uscire da un altro grado.',
  keySuccession: (v) => `questi due accordi, di due toni diversi, non si collegano bene${v.severity === 'error' ? '' : ' (il rivolto li addolcisce, ma è meglio evitarlo)'}: da evitare il passaggio dal secondo o quarto grado al terzo del nuovo tono, due accordi minori a distanza di un tono ascendente, e un accordo maggiore seguito da uno minore un semitono sotto.`,
  alteredResolution: (v) =>
    v.severity === 'remark'
      ? 'il basso dell’accordo di sesta aumentata lascia la nota alterata per salto: è ammesso, ma di solito scende di grado.'
      : `la nota alterata ${ofVoice(v.params.voice)} deve ${v.params.reason === 'raised' ? 'salire' : 'scendere'} di grado; può anche restare ferma o muoversi di semitono cromatico, ma non saltare.`,
  alteredDoubling: (v) =>
    v.params.reason === 'before'
      ? 'la nota che sta per essere alterata è raddoppiata: meglio evitarlo.'
      : 'la nota alterata è raddoppiata: meglio raddoppiare un’altra nota dell’accordo.',
  alteredPosition: (v) =>
    v.params.reason === 'bass'
      ? 'la quinta aumentata è al basso su un movimento forte: è duro. Meglio un altro rivolto, o un movimento debole.'
      : v.params.reason === 'tenth'
        ? `tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} c’è una decima diminuita: è buona se la stessa voce ha prima la nota non alterata. Meglio ancora rovesciare le due note, che formano una sesta aumentata.`
        : `tra ${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} c’è una terza diminuita${v.severity === 'remark' ? ': è tollerata, perché la nota alterata viene dalla stessa nota non alterata.' : ', da evitare: disporre le due note a distanza di sesta aumentata.'}`,
  pedal: (v) =>
    v.params.reason === 'held'
      ? 'il basso tiene un pedale estraneo a questo accordo: la voce subito sopra fa da vero basso.'
      : v.params.reason === 'heldUpper'
        ? `${voiceName(v.params.voice)} tiene un pedale estraneo a questo accordo: può esserlo per due accordi di fila al massimo.`
        : v.params.reason === 'upper'
          ? `il pedale ${ofVoice(v.params.voice)} è estraneo a più di due accordi di fila: è ammesso solo al basso.`
          : v.params.reason === 'long'
            ? 'il pedale resta a lungo estraneo agli accordi: tornare ogni tanto a un accordo che contiene la nota tenuta.'
            : v.params.reason === 'bass'
              ? 'sul pedale il tenore fa da vero basso e salta spesso: meglio muoverlo soprattutto di grado.'
              : v.params.reason === 'friction'
                ? `${voiceName(v.params.voice)} è a un semitono dal pedale: deve allontanarsene di grado.`
                : 'il pedale finisce su un accordo a cui è estraneo: deve finire su un accordo che contiene la nota tenuta, o muoversi di grado se la contiene l’accordo seguente.',
  seventhPreparation: (v) => `la settima ${ofVoice(v.params.voice)} non è preparata: su tutti i gradi tranne la dominante la stessa nota deve essere già nell’accordo precedente, nella stessa voce.`,
  seventhToRoot: (v) => `la settima ${ofVoice(v.params.voice)} sale sulla fondamentale dello stesso accordo: è duro. Meglio farla scendere su un’altra nota dell’accordo.`,
  fourThree: (v) => `settima in secondo rivolto (4/3): la quarta sul basso non è preparata. ${v.severity === 'error' ? 'I due accordi devono avere almeno una nota in comune.' : 'È meglio che la fondamentale o il basso siano già nell’accordo precedente, nella stessa voce.'}`,
  outerSyncope: () => 'soprano e basso restano fermi insieme quando l’accordo di settima arriva sul movimento forte: l’effetto è piatto. Muovere una delle due voci (è tollerato solo con il secondo rivolto).',
  ninthPosition: (v) =>
    v.params.reason === 'bass'
      ? 'la nona maggiore è al basso senza essere preparata: la stessa nota deve essere già al basso nell’accordo precedente.'
      : v.params.reason === 'leading'
        ? `la nona maggiore (${voiceName(v.params.voice)}) è troppo vicina alla sensibile: deve stare almeno una settima sopra.`
        : `la nona (${voiceName(v.params.voice)}) è troppo vicina alla fondamentale: deve stare almeno una nona sopra.`,
  ninthApproach: (v) =>
    v.params.reason === 'octave'
      ? `${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} passano da un’ottava a una nona: è ammesso solo se la fondamentale resta ferma.`
      : `${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} arrivano alla nona per moto retto: è ammesso solo in stato fondamentale, se la voce superiore procede per grado.`,
  ninthInversion: () => 'accordo di nona in rivolto con la fondamentale: è duro, se la fondamentale non è già nell’accordo precedente e non resta ferma in quello seguente, nella stessa voce.',
  ninthCadence: () => 'la nona di dominante non si usa di solito subito prima dell’accordo finale: risolverla prima, passando a V7.',
  seventhApproach: (v) => `${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)} arrivano alla settima della dominante per moto retto: una delle due note deve essere già presente, o arrivare per moto contrario.`,
  suspensionWeakBeat: (v) => `il ritardo ${ofVoice(v.params.voice)} cade su un movimento debole: ${v.severity === 'error' ? 'deve' : 'è meglio farlo'} stare su un movimento forte (in 3/4 anche sul secondo).`,
  suspensionVague: (v) => `il ritardo ${ofVoice(v.params.voice)} non fa seconda, settima o nona con nessuna nota dell’accordo: suona vago.`,
  escapeTone: (v) => `scappata ${inVoice(v.params.voice)}: è una licenza, da usare con prudenza.`,
  ornamentAgainstThird: (v) => `la nota estranea ${ofVoice(v.params.voice)} urta a distanza di semitono con la terza dell’accordo in un’altra voce.`,
  // harmony with decorations
  unexplainedNote: (v) =>
    v.params.reason === 'chromatic'
      ? `una nota ${ofVoice(v.params.voice)} è cromatica; in questo livello le note estranee all’accordo devono appartenere alla tonalità.`
      : `una nota ${ofVoice(v.params.voice)} non è né una nota dell’accordo né una nota estranea ammessa (nota di passaggio, volta, ritardo, appoggiatura, anticipazione, scappata).`,
  suspensionPreparation: (v) => `il ritardo ${ofVoice(v.params.voice)} non è preparato: la nota deve appartenere all’accordo in cui comincia, e poi essere legata.`,
  suspensionResolution: (v) => `il ritardo ${ofVoice(v.params.voice)} deve risolversi scendendo di grado.`,
  suspensionDoubledResolution: (v) => `la nota su cui risolve il ritardo ${ofVoice(v.params.voice)} suona già in un’altra voce, troppo vicina o contro la terza maggiore dell’accordo: deve stare almeno un’ottava (nona) sotto.`,
  suspensionShortPreparation: (v) => `la preparazione del ritardo ${ofVoice(v.params.voice)} è più breve del ritardo: deve durare almeno altrettanto.`,
  accentedDoubledResolution: (v) => `la nota estranea ${ofVoice(v.params.voice)} risolve su una nota che suona già in un’altra voce, troppo vicina o contro la terza maggiore dell’accordo.`,
  retardation: (v) => `ritardo ascendente della sensibile ${inVoice(v.params.voice)} (sale alla tonica): accettato, ma meno comune del ritardo discendente.`,
  appoggiatura: (v) => `appoggiatura ${inVoice(v.params.voice)}: è tollerata, ma non è preparata come un ritardo.`,
  anticipationByLeap: (v) => `anticipazione ${inVoice(v.params.voice)} raggiunta per salto; di solito si raggiunge per grado.`,
  unaccentedAppoggiatura: (v) => `appoggiatura non accentata ${inVoice(v.params.voice)} (salto verso la nota estranea, poi grado); meglio preferire note di passaggio o volte.`,
  minorPassingSpelling: (v) => `in minore la nota di passaggio sale con la sesta e la settima alzate e scende con quelle naturali.`,
  clashingOrnaments: (v) => `due note estranee insieme (${voiceName(v.params.voice)} e ${voiceName(v.params.voice2)}) formano una dissonanza tra loro; meglio muoverle a distanza di terza o di sesta.`,
  busyBeat: (v) => `tutte e tre le voci scritte hanno una croma sullo stesso movimento; meglio alternare le fioriture tra le voci.`,
  leadingToneTransferred: (v) => `la sensibile ${ofVoice(v.params.voice)} passa a un’altra nota dello stesso accordo prima di risolvere: accettato, la risoluzione è affidata a un’altra voce.`,
  canonStructure: (v) =>
    v.params.reason === 'return'
      ? 'In un canone infinito, finito il giro ogni voce riprende dal suo inizio: qui non lo fa.'
      : v.params.reason === 'layout'
      ? 'Le impostazioni del canone non sono valide (battute, entrata o coda).'
      : v.params.reason === 'rhythm'
      ? 'Il ritmo di una voce non è sulla griglia dell’ottavo o la voce non è lunga quanto il pezzo.'
      : v.params.reason === 'cadenceRest'
      ? 'Alla fine della penultima battuta, dove si forma la cadenza, ogni voce deve cantare: qui c’è una pausa (se è nella risposta, viene da una pausa della proposta).'
      : v.params.reason === 'leaderRhythm'
      ? 'Il ritmo di questa battuta della proposta non è tra quelli ammessi.'
      : v.params.reason === 'boundary'
      ? 'Una nota della proposta attraversa il punto dove finisce la parte in canone: la nota o la legatura deve finire lì.'
      : v.params.reason === 'stretch'
      ? 'Nel retrogrado ogni tratto della proposta (una o due battute) viene cantato all’indietro: nessuna nota o legatura può passare da un tratto al successivo.'
      : v.params.reason === 'quaverInDiminution'
      ? 'Con la diminuzione la proposta non può avere crome o valori che non si dimezzano: la risposta cadrebbe fuori dalla griglia.'
      : v.params.reason === 'unrepresentable'
      ? 'Questa nota non si può imitare a questo intervallo (servirebbe un doppio diesis o doppio bemolle).'
      : v.params.reason === 'follower'
      ? 'La risposta non è la copia fedele della proposta (altezza, durata o posizione diverse).'
      : 'Il ritmo di questa battuta libera non è tra quelli ammessi.',
  canonRest: (v) =>
    v.params.reason === 'silence'
      ? 'Tutte le voci tacciono insieme: una volta cominciato il canone, almeno una voce deve cantare.'
      : v.params.reason === 'opening'
      ? 'La proposta comincia troppo tardi: la pausa iniziale dura al massimo una battuta.'
      : 'Pausa troppo lunga: una voce non deve tacere per più di due battute e mezza.',
  canonLeaderStart: () => 'La proposta deve cominciare sul primo, sul terzo o sul quinto grado della scala.',
  canonAlteration: (v) => `La risposta è alterata qui (${v.params.from} al posto di ${v.params.to}): è una tua scelta, nessuna penalità.`,
  openingRest: () => 'Il contrappunto comincia con una pausa (di minima o di semiminima, secondo la specie).',
  separatedFifths: (v) => v.params?.suspension ? 'Quinte nascoste dal ritardo: togliendo la sincope, la quinta sul primo tempo battuto e la risoluzione del ritardo nella battuta seguente sono due quinte di seguito.' : v.params?.diminished ? 'Una quinta diminuita seguita da una quinta giusta è salvata dalle note in mezzo, ma la quinta giusta non deve cadere sul primo tempo della battuta.' : 'Quinte troppo vicine: tra due quinte ci devono essere almeno due minime (quattro semiminime), salvo che la seconda sia una nota di passaggio o arrivi per moto contrario su un tempo debole.',
  separatedOctaves: (v) =>
    v.params?.suspension
      ? 'Ottave nascoste dal ritardo: togliendo la sincope, l’ottava sul primo tempo battuto e la risoluzione del ritardo nella battuta seguente sono due ottave di seguito.'
      : v.severity === 'remark'
      ? 'Ottave su tempi forti consecutivi: ammesse, ma deboli. Nessuna penalità.'
      : 'Ottave troppo vicine: tra due ottave ci devono essere almeno due minime (quattro semiminime).',
  tritoneRelation: (v) =>
    v.params.reason === 'fourthToThird'
      ? 'Falsa relazione di tritono: mentre il basso scende dal 4° al 3° grado, la voce superiore va sulla sensibile.'
      : 'Falsa relazione di tritono: da V a IV (il basso scende dal 5° al 4° grado) la sensibile della voce superiore deve salire alla tonica.',
  sequence: () => 'La stessa formula torna tre volte di seguito, spostata sempre dello stesso intervallo: una progressione, che non è ammessa.',
  figureReturns: () => 'La stessa figura (stessi movimenti e stesso ritmo) torna tre volte in cinque battute: variare la linea.',
  impliedSixFour: (v) =>
    `Sesta senza terza sul ${v.params.degree}° grado (${noteOf(v.params.low)}–${noteOf(v.params.high)}): il ${noteOf(v.params.carried)} sentito subito prima resta nell'orecchio e, con il ${noteOf(v.params.low)} al basso, fa sentire un accordo di quarta e sesta.`,
  chordSuccession: (v) =>
    v.params.reason === 'fourFiveFour' ? 'La successione IV - V - IV non è ammessa.' : 'Dopo l’accordo di V, quello di IV è da evitare.',
  dottedMinim: () =>
    'Minima puntata dentro la battuta: a due parti non si usa, sopra voci in semibrevi è da evitare; va bene quando un’altra voce si muove.',
  penultimateTie: () =>
    'Legatura nella penultima battuta: un’eccezione che Dubois concede col canto fermo al basso. Il ritardo deve essere preparato da una consonanza e risolvere scendendo di grado.',
  compoundOutline: (v) => `Due salti nella stessa direzione disegnano una ${v.params.number === 7 ? 'settima' : 'nona'}: ${v.severity === 'error' ? 'non è ammesso' : 'in semibrevi è tollerato, ma è meglio evitarlo'}.`,
  augmentedOutline: (v) => `La linea disegna una ${v.params.number === 4 ? 'quarta' : 'quinta'} aumentata in una sola direzione: meglio evitarla, o proseguire oltre per grado.`,
  octaveReturn: () => 'Un salto d’ottava in semiminime che torna subito sulla stessa nota: va usato con molta discrezione.',
  arpeggio: () => 'Quattro o più note per salti successivi arpeggiano lo stesso accordo: le forme arpeggiate non sono ammesse.',
  lineRange: () => 'La linea supera l’undicesima di estensione.',
  repeatedFigure: () => 'La stessa piccola figura ripetuta subito: meglio variare.',
  minorSecondClash: () => 'Una minima di passaggio o di volta a distanza di seconda minore da una nota di un’altra voce: urto aspro, meglio evitarlo (alla distanza di nona va bene).',
  chordsInBar: (v) =>
    v.params.reason === 'first'
      ? 'Due accordi nella prima battuta: all’inizio la battuta deve farne sentire uno solo.'
      : v.params.reason === 'penultimate'
        ? 'Due accordi nella penultima battuta: deve averne uno solo, quello che porta alla fine.'
        : 'Due accordi nella battuta: devono occupare due semiminime ciascuno.',
  unisonByClash: () => 'Unisono raggiunto da una seconda minore: non è permesso.',
  unisonNeighbour: () => 'L’unisono non si ornamenta con una nota di volta.',
  sixthAcrossBar: () => 'La sesta minore si usa solo dentro la battuta, non a cavallo della stanghetta.',
  shortPreparation: () => 'Il ritardo va preparato con una nota di almeno una minima.',
  noFinalSuspension: () => 'Quando il canto fermo è sul 2° grado, la penultima battuta deve avere il ritardo dissonante che porta alla cadenza.',
  doubleRepetition: () => 'Due voci ripetono la nota nello stesso momento: non è permesso, può ripeterla una sola.',
  parallelImperfects: (v) => `Le due voci superiori procedono insieme in terze o seste per ${v.params.count} accordi: non più di due di seguito.`,
  speciesStart: (v) =>
    v.params.reason === 'third'
      ? 'Quando la voce in specie è il basso, la voce subito sopra dovrebbe cominciare sulla tonica; a quattro voci la terza è tollerata, se è difficile fare altrimenti.'
      : v.params.reason === 'tonic'
      ? 'Quando la voce in specie è il basso, la voce subito sopra comincia sulla tonica.'
      : 'La voce in specie comincia all’unisono, alla quinta o all’ottava col basso.',
  finalInversion: () => 'L’accordo finale è rivoltato: la tonica finale è di solito in stato fondamentale.',
};

const VOICE_NAMES = ['il soprano', 'il contralto', 'il tenore', 'il basso'];
function voiceName(index: string | number | undefined): string {
  return VOICE_NAMES[Number(index)] ?? 'una voce';
}

/** "del tenore": "di" joined to the article of the voice's name. */
function ofVoice(index: string | number | undefined): string {
  const name = voiceName(index);
  return name.startsWith('il ') ? `del ${name.slice(3)}` : `di ${name}`;
}

/** "nel tenore": "in" joined to the article of the voice's name. */
function inVoice(index: string | number | undefined): string {
  const name = voiceName(index);
  return name.startsWith('il ') ? `nel ${name.slice(3)}` : `in ${name}`;
}

export function messageIt(violation: Violation): string {
  if (violation.params.cadence === 1) {
    return 'Nella mossa finale della cadenza Fux ammette il passaggio da perfetta a perfetta con il basso, perché altrimenti non si può (p. 86). Nessuna penalità.';
  }
  return capitalize(MESSAGES[violation.ruleId](violation));
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Adds the indefinite article: "una quinta", "un unisono". */
function articled(name: string): string {
  return name.startsWith('unisono') ? `un ${name}` : `una ${name}`;
}

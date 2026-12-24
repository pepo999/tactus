/** The "?" pages in English; the shape and the notes are in `content.italian.ts`. */
import type { HelpId, HelpItem, HelpSection } from './content.italian';

export const HELP_LABELS = { help: 'Help', close: 'Close' };

const TOOLS: readonly HelpItem[] = [
  'Tap a note to select it, then use the buttons under the sheet.',
  ['arrowUp', 'Moves the note up one step; the arrow pointing down lowers it.'],
  ['sharp', 'Adds a sharp. Natural and flat work the same way.'],
  ['clear', 'Clears the selected note and goes to the one before.'],
  ['undo', 'Undoes the last change. The other arrow does it again.'],
];
const SAVED = 'Your work saves itself: when you come back it is as you left it.';
const PDF: HelpItem = ['print', 'Saves the sheet as a PDF (the print window opens).'];
const TEMPO = 'Change the speed with − and +. The note next to it says which value is counted.';
const CHECK: readonly HelpItem[] = [
  '“Check” turns on when everything is written. Until then the button says how much is missing.',
  'After the check you see the score and the list of things to look at, with the bar. The notes involved are coloured on the sheet.',
  'An error breaks a rule. A suggestion is advice on style and costs few points. A remark costs nothing.',
  'If you change a note the result goes away, and you can check again whenever you like.',
  'Only the first check of each exercise counts in your progress.',
];
const SOLUTION = '“Show solution” writes one possible solution and locks the sheet. “Hide solution” gives your work back.';
const THEORY: HelpItem = ['book', 'The rules of the exercise, with examples, are on the theory page.'];

const exerciseSections = (florid: boolean): readonly HelpSection[] => [
  {
    heading: 'Writing notes',
    items: [
      'The cantus firmus is already written. You write the other voices.',
      'The dashed circles are the places to fill: tap the staff at the pitch you want and the note goes into the nearest circle.',
      ...(florid
        ? ([
            ['noteCrotchet', 'Choose the note value first. The greyed-out values cannot be used at that point.'],
            ['dot', 'Adds the dot to the minim, or takes it off. It is there only where a dot is allowed: in the tonal style, with three or four voices.'],
            'When you write a shorter note, the time that is left becomes a new circle.',
          ] as const)
        : ['The species sets the note values, so you do not choose them.']),
      ['restMinim', 'Writes a rest, where one is allowed.'],
      ['tie', 'Ties the note to the one in the next bar, where that is allowed.'],
      'With more voices, each has its own staff: tap the one you want to write.',
      'Tap the clef to switch between treble and bass: the notes stay the same.',
    ],
  },
  { heading: 'Changing notes', items: TOOLS },
  {
    heading: 'Listening',
    items: [
      ['play', 'Plays everything, even if the exercise is not finished.'],
      ['playPart', 'Plays only the voices you write, without the cantus firmus.'],
      ['pause', 'Stops and carries on from there. The square goes back to the start.'],
      TEMPO,
    ],
  },
  { heading: 'Checking', items: CHECK },
  {
    heading: 'The rest of the page',
    items: [
      'Tap “Exercise settings”, at the top, to open it: there you choose the mode, the key, the length and where the cantus firmus is.',
      '“New cantus firmus” gives you another exercise.',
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
      heading: 'Writing notes',
      items: [
        'One voice is given: it is the melody. You write the other three, each on its own staff.',
        'The dashed circles are the places to fill, one for each beat. Tap the staff at the pitch you want.',
        ['noteCrotchet', 'Choose the value of the next note, or change that of the selected one. The dot has its own button.'],
        ['tie', 'Ties the note to the next one.'],
        ['trash', 'Empties the voices you wrote and keeps the melody.'],
        'Tap the clef to switch between treble and bass: the notes stay the same.',
      ],
    },
    { heading: 'Changing notes', items: TOOLS },
    {
      heading: 'Listening',
      items: [['play', 'Plays all four voices.'], ['playPart', 'Plays only the voices you write.'], ['pause', 'Stops and carries on from there. The square goes back to the start.'], TEMPO],
    },
    { heading: 'Checking', items: CHECK },
    {
      heading: 'The rest of the page',
      items: [
        'The “I–V” button shows the names of the chords under the bass while you write. After “Check” they are always there.',
        'Where the key changes, a chord can have two names: below, after “=”, is its name in the other key.',
        'Tap “Harmony settings”, at the top, to open it: choose the given voice, the key and the metre.',
        '“New melody” gives you another exercise.',
        SOLUTION,
        PDF,
        THEORY,
        SAVED,
      ],
    },
  ],
  canon: [
    {
      heading: 'Writing the leader',
      items: [
        'You write the leader, the voice that begins. The follower imitates it and writes itself, note by note.',
        'The dashed circles are the places to fill. Choose the note value and tap the leader’s staff at the pitch you want.',
        ['restMinim', 'Writes a rest of the chosen value. The follower repeats it.'],
        ['tie', 'Ties the note to the next one, where that is allowed.'],
        ['dot', 'Adds the dot, or takes it off, where that is allowed.'],
        'Tap the clef to switch between treble and bass: the notes stay the same.',
        'To begin, you can leave the settings as they are.',
      ],
    },
    {
      heading: 'The follower and the free parts',
      items: [
        'The imitated notes of the follower cannot be moved or cleared. You can select them and change their accidentals.',
        'The dashed vertical lines mark where the follower enters and where the imitation ends. After the end of the imitation you write both voices.',
        'If a note of the leader cannot have an answer, a line under the buttons says why.',
      ],
    },
    { heading: 'Changing notes', items: [...TOOLS, ['trash', 'Empties the whole sheet. The undo arrow brings it back.']] },
    { heading: 'Listening', items: [['play', 'Plays all the voices.'], ['playPart', 'Plays only the leader.'], ['pause', 'Stops and carries on from there. The square goes back to the start.'], TEMPO] },
    { heading: 'Checking', items: CHECK },
    {
      heading: 'The rest of the page',
      items: [
        'Tap “Canon settings”, at the top, to open it. Every setting is explained on the theory page.',
        'If you change a setting, the bars of the leader that still fit stay. If you change the key or the metre the sheet is emptied.',
        PDF,
        THEORY,
        SAVED,
      ],
    },
  ],
  dictation: [
    {
      heading: 'How it works',
      items: [
        ['play', 'Listen to the melody, as many times as you like.'],
        'The first note is given, and so are the bars and the note values. You find the pitches of the other notes.',
        'The dashed circles are the places to fill: tap the staff at the pitch you want.',
        'Tap the clef to switch between treble and bass: the notes stay the same.',
        'The notes you write do not sound. You can turn their sound on in the dictation settings, but then the exercise does not count in your progress.',
      ],
    },
    { heading: 'Changing notes', items: TOOLS },
    {
      heading: 'Checking',
      items: [
        '“Check” turns on when all the notes are written. Until then the button says how many are missing.',
        'The score is the percentage of right notes. The wrong ones are coloured.',
        '“Show answer” writes the right melody and locks the sheet. “Hide answer” gives your work back.',
      ],
    },
    {
      heading: 'Dictation settings',
      items: [
        '“Opening chord” plays the tonic chord before the melody.',
        'With the accidentals “to be written” there is no key signature: you add the sharps and flats.',
        '“New melody” gives you another exercise: sometimes a famous melody, sometimes one made by the program.',
      ],
    },
  ],
  intervals: [
    {
      heading: 'How it works',
      items: [
        '“Listen” plays two notes. Tap the name of the interval you hear.',
        'The right answer is marked at once. Then “Next” plays another interval.',
        'You can listen again as often as you like, even after answering.',
        'The intervals you get wrong come back more often.',
        '“Streak” counts the right answers in a row.',
        'Change the speed with − and +.',
      ],
    },
  ],
  solfeggio: [
    {
      heading: 'How it works',
      items: [
        'Read the rhythm on the sheet, then press “Play”.',
        'You hear four beats of preparation, then it is your turn: tap the rhythm on the big pad at the bottom.',
        'The sheet moves by itself. Always look a little ahead.',
        '“Listen to the rhythm” lets you hear it before you try.',
        '“New rhythm” gives you another exercise. The number of bars is in the rhythm reading settings.',
      ],
    },
    {
      heading: 'The result',
      items: [
        'Your taps appear under the rhythm. A filled circle is a tap in time, a filled red one is an extra tap, an empty red one is a missed note.',
        'The score depends on how close to the beat you were. The pass mark is 80.',
        'If all your taps come out late it may be the phone: press the button next to the average delay to correct it, and try again.',
      ],
    },
  ],
  metronome: [
    {
      heading: 'How it works',
      items: [
        'Choose the speed with − and +, or write it in the box, and press “Start”.',
        'If you do not know the speed, tap in time on the “Tap tempo” pad: the metronome takes it from your taps.',
        'The dots show where you are in the bar.',
        'You can change the beats of the bar, the subdivision, the accent and the sound of the click.',
        'The metronome can keep playing when you leave the page (tick the box). It stops if you start other music.',
      ],
    },
  ],
  tuner: [
    {
      heading: 'How it works',
      items: [
        'Press “Start” and allow the microphone. Nothing is recorded.',
        'Play or sing a single note: you see its name and how far off it is.',
        'If the needle is on the left the note is flat, on the right it is sharp. In the green zone it is in tune.',
        'The frequency of A is in the settings, under “Tuning”.',
        'With “Colours” the background takes the colour of the note you hear.',
      ],
    },
  ],
  keyboard: [
    {
      heading: 'How it works',
      items: [
        'Play with as many fingers as you like. Slide a finger to go from one key to the next.',
        'The bar shows the whole keyboard: drag the frame towards the low or the high notes.',
        'With − and + the keys get narrower or wider.',
        'Tap the name of the sound to choose another, or use the two arrows to go to the previous or the next one. Your saved sounds are there too, and the one you changed (Custom).',
        ['gear', 'Key colours, note names, temperament and sound.'],
      ],
    },
  ],
  chorales: [
    {
      heading: 'Choosing a chorale',
      items: [
        'There are 369, all whole. Search by title (accents are not needed), by BWV number or by number in the collection.',
        '“Major” and “Minor” shorten the list. “Random” opens one of those you see.',
        'To the right of the number of chorales you choose the order: by number (that of the printed collection), by title or by BWV.',
      ],
    },
    {
      heading: 'Reading the chords',
      items: [
        'The roman numerals are under the bass. The “I–V” button hides them: try to find them yourself, then bring them back.',
        'The key is written before the numeral, where it changes: “G:” is G major, “g:” is G minor.',
        'A chord can have two names, one below the other: the first in the key that ends, the second in the key that begins.',
        '“V/V” is the dominant of the dominant. “ø” is the half-diminished seventh, “°” the diminished chord, “maj” the major seventh.',
        'Where there is no numeral the chord is still the one before.',
        'This is the reading of those who analysed them: sometimes another one can be defended. It may differ from what “Harmonization” says, which follows Dubois.',
        'Some old chorales have one flat or one sharp less in the key signature than you would expect: Bach wrote them like that.',
      ],
    },
    {
      heading: 'Listening',
      items: [
        ['play', 'Plays the voices that are on. Tap one to turn it off or on, also while it plays.'],
        ['pause', 'Stops and carries on from there. The square goes back to the start.'],
        'At the end of each phrase, where the pause sign is, the voices take a short breath that is not written. Repeats are heard only once.',
        TEMPO,
        PDF,
      ],
    },
  ],
  transcribe: [
    {
      heading: 'Recording a melody',
      items: [
        'Press “Record” and sing, hum or play. One note at a time, no chords.',
        'While you record you see the notes the program hears go by.',
        'The recording stops after 3 seconds of silence, when you press “Stop”, or after a minute.',
        'The program finds the tempo, the key and the metre. If they are not right you can change them afterwards, in the settings above the sheet.',
        'The metre can be 3/4, 4/4 or 6/8. If it is not clear the sheet has no bar lines, and you choose it. A tune in 2/4 is written in 4/4.',
        'The sound is not kept: only the notes are.',
      ],
    },
    {
      heading: 'Tidying the sheet',
      items: [
        'You can also write everything by hand: tap a rest and it becomes a note of the chosen value.',
        ...TOOLS,
        ['noteCrotchet', 'Gives the selected note another value. If it is shorter, the time left over becomes a rest.'],
        ['dot', 'Adds the dot to the selected note, or takes it off.'],
        'If the bar lines fall in the wrong place use the two arrows under the values: they move the whole melody by a quaver.',
        'The − and + buttons above the sheet remove or add a bar at the end.',
        'The coloured notes are uncertain: check them.',
      ],
    },
    {
      heading: 'Keeping it',
      items: ['Write a name and press “Save”: the melody goes to your notes, at the bottom of the page.', PDF, ['trash', 'Empties the page. The saved melodies stay.']],
    },
  ],
};

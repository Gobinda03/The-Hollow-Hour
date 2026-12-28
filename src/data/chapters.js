/**
 * chapters.js
 * Complete 8-chapter global campaign manifest.
 * Only Chapter 1 is unlocked and playable initially; completing Chapter 1
 * unlocks Chapter 2's dossier record and prepares persistent campaign choices.
 */

export const CHAPTERS = [
  {
    id: 1,
    location: 'Chandannagar, India',
    title: 'The Locked House',
    environment: 'Small abandoned colonial mansion',
    difficulty: 'Beginner',
    playable: true,
    palette: {
      primary: '#162630',
      accent: '#d49a4e',
      fog: '#091119'
    },
    image: './images/title-mansion.jpg',
    introNarration: [
      'Chandannagar, West Bengal. 02:58 AM.',
      '{name}, you received a photograph of a locked colonial house and a seven-second recording.',
      'The voice knew nothing of the future—only a single rule: "When the clock stops, whatever you hear, do not answer."',
      'Outside, the monsoon refuses to break. Inside, something has already learned your name.'
    ],
    entities: ['The Bone Hound', 'The Mourning Veil', 'The Mimic', 'The Hollow Child']
  },
  {
    id: 2,
    location: 'Sealdah, India',
    title: 'Platform Zero',
    environment: 'Deserted railway station',
    difficulty: 'Easy',
    playable: false,
    palette: {
      primary: '#1a2029',
      accent: '#8ab4d6',
      fog: '#080b10'
    },
    image: './images/intro-foyer.jpg',
    introNarration: [
      'Sealdah Junction. The final announcement echoes for a platform that appears on no timetable.',
      'Chapter 2 is scheduled for the next episode after your Chapter 1 investigation is sealed.'
    ],
    entities: ['The Mimic', 'The Bone Hound']
  },
  {
    id: 3,
    location: 'Duisburg, Germany',
    title: 'The Black Furnace',
    environment: 'Industrial steel factory',
    difficulty: 'Medium',
    playable: false,
    palette: {
      primary: '#231715',
      accent: '#cf6436',
      fog: '#100908'
    },
    image: './images/intro-dining.jpg',
    introNarration: ['The furnaces cooled thirty years ago. Yet the steel catwalks still groan with footsteps.'],
    entities: ['The Bone Hound', 'The Wall Crawler']
  },
  {
    id: 4,
    location: 'Prague, Czechia',
    title: 'Hotel Nocturne',
    environment: 'Multi-storey heritage hotel',
    difficulty: 'Challenging',
    playable: false,
    palette: {
      primary: '#1f1920',
      accent: '#c29b59',
      fog: '#0b090d'
    },
    image: './images/intro-foyer.jpg',
    introNarration: ['Every room key unlocks the same corridor—except the one room missing from the floor plan.'],
    entities: ['The Mourning Veil', 'The Nameless Shadow']
  },
  {
    id: 5,
    location: 'Brașov, Romania',
    title: 'The Hollow Bell',
    environment: 'Gothic stone monastery',
    difficulty: 'Hard',
    playable: false,
    palette: {
      primary: '#171c1e',
      accent: '#8f9fb5',
      fog: '#07090b'
    },
    image: './images/title-mansion.jpg',
    introNarration: ['When the bell tower swings without a clapper, the monks who vanished begin counting again.'],
    entities: ['The Wall Crawler', 'The Hollow Child']
  },
  {
    id: 6,
    location: 'Hokkaido, Japan',
    title: 'Ward 13',
    environment: 'Abandoned snowbound sanatorium',
    difficulty: 'Very Hard',
    playable: false,
    palette: {
      primary: '#182226',
      accent: '#a9cdd6',
      fog: '#0a1013'
    },
    image: './images/intro-dining.jpg',
    introNarration: ['Patient records end at midnight—yet every mirror inside Ward 13 still fogs with breath.'],
    entities: ['The Mimic', 'The Mourning Veil', 'The Wall Crawler']
  },
  {
    id: 7,
    location: 'Scottish Highlands',
    title: 'Beneath the Mist',
    environment: 'Fogbound forest and ruined estate',
    difficulty: 'Extreme',
    playable: false,
    palette: {
      primary: '#131f1b',
      accent: '#89b09a',
      fog: '#060c0a'
    },
    image: './images/title-mansion.jpg',
    introNarration: ['No compass holds north under the pines. The mist remembers every step you tried to erase.'],
    entities: ['The Nameless Shadow', 'The Bone Hound']
  },
  {
    id: 8,
    location: 'Iceland',
    title: 'The Hollow Hour',
    environment: 'Underground research complex',
    difficulty: 'Nightmare',
    playable: false,
    palette: {
      primary: '#101924',
      accent: '#d84f4f',
      fog: '#05080d'
    },
    image: './images/intro-foyer.jpg',
    introNarration: ['Sub-level 9 beneath the glacier. Where the first clock stopped—and The Architect awaits {name}.'],
    entities: ['The Architect', 'The Nameless Shadow', 'The Mimic']
  }
];

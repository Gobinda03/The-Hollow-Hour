/**
 * storyCh1.js
 * ============================================================================
 * Chapter 1 — The Locked House (Chandannagar, India)
 * ALL personalized dialogue, anonymous phone messages, documents, whispers,
 * and mission objectives live here. Use `{name}` anywhere to insert the
 * player's validated chosen name dynamically.
 * ============================================================================
 */

export const STORY_CH1 = {
  // Anonymous phone prologue before stepping inside
  prologueMessage: {
    sender: 'UNKNOWN // 02:57 AM',
    photo: './images/title-mansion.jpg',
    caption: 'Babu Bazar Lane, Chandannagar — Old Sen Residence',
    transcript: '"When the clock stops, whatever you hear, do not answer."',
    subtext: 'Message addressed directly to: {name}. Audio duration: 00:07.'
  },

  // Mission objectives displayed subtly in HUD
  objectives: {
    initial: 'Investigate the foyer and find a way to unlock the house, {name}.',
    explore: 'Search the Drawing Room and Study for clues about the locked exits.',
    breaker: 'Restore the Study breaker OR locate the Bolt Cutter for the drain exit.',
    cellar: 'Descend into the Monsoon Cellar and retrieve the Heavy Gate Key.',
    escapeBoth: 'ESCAPE NOW, {name}! Main Gate (Foyer) or Monsoon Drain (Shrine)!',
    escapeGate: 'RUN TO THE MAIN GATE in the Foyer and escape!',
    escapeDrain: 'RUN TO THE MONSOON DRAIN in the Shrine wing!'
  },

  // Personalized supernatural text messages sent by the Horror Director
  smsPool: [
    {
      sender: 'UNKNOWN // 03:00 AM',
      body: '{name}... why did you turn the handle?'
    },
    {
      sender: 'UNKNOWN // 03:00 AM',
      body: 'Don\'t breathe so loud, {name}. It hears wood creak.'
    },
    {
      sender: '03:00 // NO SERVICE',
      body: 'Check behind you, {name}. Just once.'
    },
    {
      sender: 'UNKNOWN // 03:00 AM',
      body: '{name}, your photo is already on the upstairs board.'
    },
    {
      sender: '03:00 // MIRROR',
      body: 'Stop shining the light in her face, {name}.'
    }
  ],

  // Scary ghost voice whispers spoken aloud (layered Web Speech + ghostly FX)
  ghostWhispers: [
    "{name}... I know you're hiding.",
    "{name}... do not answer the phone.",
    "{name}... look at the clock.",
    "Come downstairs, {name}... we kept your chair.",
    "{name}... why are you still breathing?"
  ],

  // Interactive evidence documents (added to Journal & Evidence Collection)
  documents: {
    guest_ledger: {
      id: 'guest_ledger',
      type: 'ledger',
      title: 'Foyer Guest Ledger (1994–???)',
      subtitle: 'Wet ink on the final line',
      body: `Most pages are yellow and eaten by damp monsoon silverfish.\n\n12 July 1994 — S. Banerjee (Never checked out)\n03 Nov 2001 — A. Mukherjee (Stopped clock at 03:00)\n\nBeneath them, written in fresh black ink that smudges under your thumb:\n\n"Tonight — {name}. Entered alone. Do not let {name} leave before the bell."`
    },
    charred_letter: {
      id: 'charred_letter',
      type: 'letter',
      title: 'Charred Letter in Fireplace',
      subtitle: 'Drawing Room — Partially burned',
      body: `My dearest sister,\n\nThe brass cabinet holds the iron cutter for the back drain if the front chains lock again. Do not turn on the Study breaker unless you want the house to wake up.\n\nIf you must open the wall safe, remember the night the clock died:\nTHREE minutes past midnight? No—the hands pointed at 3, then 1, then 9.\n\nTell {name} not to trust the telephone.`
    },
    newspaper_clipping: {
      id: 'newspaper_clipping',
      type: 'newspaper',
      title: 'Chandannagar Chronicle Clipping',
      subtitle: 'Archived missing-persons report',
      body: `LOCAL DISAPPEARANCE STUNS HERITAGE QUARTER\n\nPolice confirmed three residents vanished near the Sen Residence between 1994 and 2024. Witnesses report the same anomaly each time: pocket watches freezing at 03:00 AM, static on dead landlines, and a weeping figure behind lace curtains.\n\nHandwritten margin note in red ink: "First India. Then Germany. Czechia. Romania. Japan. Scotland. Iceland. Next: {name}."`
    },
    investigation_board: {
      id: 'investigation_board',
      type: 'photo',
      title: 'Global Red-String Map',
      subtitle: 'Master Study Corkboard',
      body: `Eight photographs pinned in a spiral around a stopped clock:\n1. Chandannagar, India — The Locked House\n2. Sealdah, India — Platform Zero\n3. Duisburg, Germany — The Black Furnace\n4. Prague, Czechia — Hotel Nocturne\n5. Brașov, Romania — The Hollow Bell\n6. Hokkaido, Japan — Ward 13\n7. Scottish Highlands — Beneath the Mist\n8. Iceland — The Hollow Hour\n\nA Polaroid hangs loosely at the center. The timestamp reads tomorrow night. The blurry figure standing on the porch looks unmistakably like {name}.`
    },
    safe_photo: {
      id: 'safe_photo',
      type: 'photo',
      title: 'Hidden Truth Polaroid',
      subtitle: 'Recovered from Study Wall Safe',
      body: `A pristine photograph of the cellar altar taken seconds before the lights failed.\n\nOn the back, scratched with a fingernail:\n"The Architect does not chase you, {name}. It collects the choices you make in the dark. Reverse the shrine clock to 02:59 and refuse the telephone. Only then does the Hollow Hour crack."`
    },
    radio_log: {
      id: 'radio_log',
      type: 'audio',
      title: 'Radio Transmission Transcript',
      subtitle: 'Drawing Room — Frequency 03.00 MHz',
      body: `[STATIC HISS]\n"...{name}, can you hear me? Something is inside the building. It moves on four needle legs when you run on bare wood. Keep low. Stay off the creaking boards in the gallery."\n\n[A second voice overlaps the first, slower and wetter]\n"{name}... turn around."`
    },
    hollow_tape: {
      id: 'hollow_tape',
      type: 'audio',
      title: 'Hollow Hour Recording #01',
      subtitle: 'Recovered beside the Cellar Altar',
      body: `[TAPE HISS — 02:59:58]\nVoice: "Every door locks at three. Every city remembers a different face. If you're listening to this, {name}, you're already our witness in Sealdah."\n\n[LOUD METALLIC CLACK]\n"Run. The Bone Hound just smelled the key."`
    }
  },

  // Mimic rotary phone dialogue choices
  mimicPhone: {
    caller: 'INCOMING — NO NUMBER',
    greeting: '"{name}... please. It\'s cold in the cellar. Tell me you\'re upstairs. Just answer me, {name}."',
    options: [
      {
        id: 'answer',
        label: 'Speak back ("Who is this?")',
        outcome: 'The voice laughs through wet static—two octaves too low. Something heavy slams a door in the Gallery! The entities now know your exact position.',
        decisionKey: 'answered_mimic',
        decisionVal: true,
        voiceLine: '{name}... thank you for answering. Now I can wear your voice.'
      },
      {
        id: 'cut',
        label: 'Cut the phone cord silently',
        outcome: 'The line snaps dead mid-breath. A cold silence settles—you defied the warning and denied The Mimic your voice.',
        decisionKey: 'answered_mimic',
        decisionVal: false,
        voiceLine: null
      }
    ]
  },

  // Hollow Child interaction choice in the Shrine
  hollowChildMoment: {
    speaker: 'THE HOLLOW CHILD',
    subtitle: 'A pale silhouette stares silently at the shrine corner—pointing beneath the floorboard toward a brass key glint.',
    voiceLine: '{name}... two fifty nine.'
  },

  // Radio broadcast triggered in Drawing Room
  radioBroadcast: {
    speaker: 'UNKNOWN SIGNAL',
    subtitle: '"{name}, can you hear me? Something is inside the building. Do not run on the gallery boards."',
    voiceLine: '{name}, can you hear me? Something is inside the building.'
  }
};

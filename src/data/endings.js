/**
 * endings.js
 * Four original personalized endings & criteria.
 * Ending collection persists across playthroughs in SaveManager.
 */

export const ENDINGS = {
  hidden_truth: {
    id: 'hidden_truth',
    title: 'The Hidden Truth',
    badge: 'SECRET ENDING',
    accent: '#e0b35c',
    summary: '{name}, you refused The Mimic, reversed the shrine clock to 02:59, and escaped clutching the Polaroid and Cellar Tape. For one fractured second, the monsoon stood still—and the Architect realized it could not predict you.',
    epilogue: 'As rain returns on Babu Bazar Lane, a rusted railway ticket to Sealdah Station lies folded inside your pocket. Chapter 2 dossier unlocked.'
  },
  investigator: {
    id: 'investigator',
    title: 'The Investigator',
    badge: 'TRUE EVIDENCE',
    accent: '#78b0d6',
    summary: '{name} slipped out into the Chandannagar storm with enough documents to prove the disappearances span eight countries. The Hollow Hour isn\'t a haunting—it\'s a pattern.',
    epilogue: 'You still hear a grandfather clock ticking faintly behind your heartbeat whenever a room goes quiet. Chapter 2 dossier unlocked.'
  },
  survivor: {
    id: 'survivor',
    title: 'The Survivor',
    badge: 'ESCAPED',
    accent: '#8fc9a3',
    summary: 'Breath burning and soaked to the bone, {name} tore free of the locked mansion before the clock struck again. Most of the truth stayed buried behind those walls.',
    epilogue: 'You promised yourself you would never go back. Then your phone vibrated with a photo of Sealdah Platform Zero. Chapter 2 dossier unlocked.'
  },
  lost: {
    id: 'lost',
    title: 'The Lost',
    badge: 'CONSUMED',
    accent: '#c44545',
    summary: 'The lantern hit the floorboards and rolled silent. The grandfather clock chimed three times—and when the next traveler opens the foyer ledger, {name}\'s handwriting is already dry on the page.',
    epilogue: 'Try again. Keep low on creaking wood, save your salt flare for pursuits, and listen carefully to which direction the sound travels.'
  }
};

export function resolveEnding({ escaped, evidenceCount, decisions }) {
  if (!escaped) return ENDINGS.lost;

  const hasHiddenPolaroid = decisions.safe_opened === true;
  const reversedClock = decisions.clock_choice === '0259';
  const refusedMimic = decisions.answered_mimic === false;

  if (hasHiddenPolaroid && reversedClock && refusedMimic && evidenceCount >= 5) {
    return ENDINGS.hidden_truth;
  }
  if (evidenceCount >= 4) {
    return ENDINGS.investigator;
  }
  return ENDINGS.survivor;
}

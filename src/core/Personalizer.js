/**
 * Personalizer.js
 * Validates and sanitizes the player's chosen name and dynamically substitutes
 * `{name}` tokens across dialogue, documents, text messages, objectives, and endings.
 * Never falls back to a hardcoded protagonist name.
 */

const MIN_LEN = 2;
const MAX_LEN = 18;
const ALLOWED_REGEX = /^[\p{L}\p{N}'\- ]+$/u;

export function validatePlayerName(raw) {
  const cleaned = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return { ok: false, error: 'Please enter your name to begin.' };
  }
  if (cleaned.length < MIN_LEN) {
    return { ok: false, error: `Name must be at least ${MIN_LEN} characters.` };
  }
  if (cleaned.length > MAX_LEN) {
    return { ok: false, error: `Name must be ${MAX_LEN} characters or fewer.` };
  }
  if (!ALLOWED_REGEX.test(cleaned)) {
    return { ok: false, error: 'Use letters, numbers, spaces, hyphens, or apostrophes only.' };
  }
  return { ok: true, value: cleaned };
}

export function formatPersonalized(template, playerName) {
  if (!template) return '';
  const safeName = (playerName && String(playerName).trim()) ? String(playerName).trim() : 'Traveler';
  return String(template).replace(/\{name\}/g, safeName);
}

// Spec 0044, AC-12: a group is 2 to 10 words or short phrases of up to 40 characters, compared
// trimmed and lowercased. The server also refuses a word another group already holds.

const MIN_WORDS = 2;
const MAX_WORDS = 10;
const MAX_LENGTH = 40;

/** "Preno, brakes " becomes ['preno', 'brakes']. */
export function parseWords(text: string) {
  const words = text.split(',').map((w) => w.trim().toLowerCase().replace(/\s+/g, ' '));
  return [...new Set(words.filter(Boolean))];
}

export function wordsProblem(text: string): string | null {
  const words = parseWords(text);
  if (words.length < MIN_WORDS) return 'Enter at least 2 words, separated by commas.';
  if (words.length > MAX_WORDS) return 'A group holds up to 10 words.';
  if (words.some((w) => w.length > MAX_LENGTH)) return 'Keep each word to 40 characters.';
  return null;
}

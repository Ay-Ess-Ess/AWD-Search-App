/**
 * Turns text into a plain form that is easy to compare, so that a search for
 * "zurich" finds "Zürich" and "ohare" finds "O'Hare".
 */

/**
 * Accent marks, once they are separated from their letters (see below).
 * "Mark" is the Unicode name for a sign that sits on another letter. Using
 * the name keeps invisible characters out of this file.
 */
const ACCENT_MARKS = /\p{Mark}/gu;

/** Apostrophes are dropped, so "O'Hare" and "ohare" are the same word. */
const APOSTROPHES = /['’ʻ`]/g;

/**
 * Everything that is not a letter or a digit separates two words: spaces and
 * every kind of punctuation. Naming what is kept, instead of listing the
 * punctuation, means an unexpected character such as "?" or "[" can never
 * stick to a word and hide a match.
 */
const WORD_SEPARATORS = /[^\p{Letter}\p{Number}]+/u;

/**
 * Letters that are not "a letter plus an accent mark", so removing accent
 * marks leaves them unchanged. People type the plain letters instead.
 */
const PLAIN_LETTERS: Readonly<Record<string, string>> = {
  ø: "o",
  ı: "i",
  ł: "l",
  đ: "d",
  ð: "d",
  æ: "ae",
  œ: "oe",
  ß: "ss",
  þ: "th",
};
const SPECIAL_LETTERS = /[øıłđðæœßþ]/g;

/**
 * Splits text into lower-case words without accents or punctuation.
 * "Zürich Airport" becomes ["zurich", "airport"].
 */
export function toSearchWords(text: string): string[] {
  const plainText = text
    // "NFD" splits "ü" into "u" plus a separate accent mark, which is then removed.
    .normalize("NFD")
    .replace(ACCENT_MARKS, "")
    .toLowerCase()
    .replace(SPECIAL_LETTERS, (letter) => PLAIN_LETTERS[letter] ?? letter)
    .replace(APOSTROPHES, "");

  return plainText.split(WORD_SEPARATORS).filter((word) => word !== "");
}

/** The same plain form as one string, with single spaces between the words. */
export function toSearchText(text: string): string {
  return toSearchWords(text).join(" ");
}

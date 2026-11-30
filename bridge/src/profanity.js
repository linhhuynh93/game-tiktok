// Profanity filter for viewer names and comments (Vietnamese + English).
//
// Word list format (config/banned-words.txt), one entry per line, '#' = comment:
//   - Entry containing Vietnamese diacritics (e.g. "địt") is matched as an exact
//     lower-case token, so "địt" is banned but "đít"/"lớn"/"các" are not.
//   - ASCII entry (e.g. "dcm", "fuck") is matched against tokens with diacritics
//     stripped; ASCII entries of 4+ chars are also matched as substrings of the
//     squashed text, catching "f.u.c.k" or "ditmemay".
import { readFileSync } from 'node:fs';

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };

export function stripDiacritics(s) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function deLeet(s) {
  return s.replace(/[013457@$]/g, (c) => LEET[c] ?? c);
}

export function loadWordList(path) {
  const text = readFileSync(path, 'utf8');
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/#.*/, '').trim().toLowerCase().normalize('NFC'))
    .filter(Boolean);
}

export class ProfanityFilter {
  constructor(words = []) {
    this.exact = new Set();
    this.ascii = new Set();
    this.squashed = [];
    for (const w of words) {
      if (/[^\x00-\x7f]/.test(w)) {
        this.exact.add(w.replace(/\s+/g, ''));
      } else {
        const a = w.replace(/\s+/g, '');
        this.ascii.add(a);
        if (a.length >= 4) this.squashed.push(a);
      }
    }
  }

  static fromFile(path) {
    return new ProfanityFilter(loadWordList(path));
  }

  isBadToken(token) {
    const t = token.toLowerCase().normalize('NFC');
    if (this.exact.has(t)) return true;
    return this.ascii.has(deLeet(stripDiacritics(t)));
  }

  hasSquashedHit(text) {
    const sq = deLeet(stripDiacritics(text.toLowerCase())).replace(/[^a-z0-9]/g, '');
    return this.squashed.some((w) => sq.includes(w));
  }

  /** Returns { text, flagged } with bad tokens replaced by asterisks. */
  clean(text) {
    if (!text) return { text: '', flagged: false };
    let flagged = false;
    const out = text.replace(/[\p{L}\p{N}@$]+/gu, (tok) => {
      if (this.isBadToken(tok)) {
        flagged = true;
        return '*'.repeat([...tok].length);
      }
      return tok;
    });
    if (!flagged && this.hasSquashedHit(text)) return { text: '***', flagged: true };
    return { text: out, flagged };
  }

  isClean(text) {
    return !this.clean(text).flagged;
  }
}

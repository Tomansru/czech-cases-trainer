/** Text normalization for answer checking (SPEC §8.2). */

export function normalize(s: string): string {
  return s
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('cs')
    .replace(/[’`]/g, "'")
    .replace(/[.,!?]+$/u, '')
    .trim();
}

export function stripDiacritics(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
}

/** Orthographic normalization for stem comparison: ě~e, ď~d, ť~t, ň~n (ně = ňe, dě = ďe …). */
export function orthoBase(s: string): string {
  return s.toLocaleLowerCase('cs').replace(/ě/g, 'e').replace(/ď/g, 'd').replace(/ť/g, 't').replace(/ň/g, 'n');
}

/** Uppercase the first letter (display only). */
export function capitalize(s: string): string {
  return s ? s.charAt(0).toLocaleUpperCase('cs') + s.slice(1) : s;
}

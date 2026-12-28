import { escapeHtml } from './markdown.js';

/**
 * Découpe un mot Espéranto en syllabes et met en valeur la pénultième (accent tonique).
 * Règle : chaque voyelle (a, e, i, o, u) porte une syllabe ; 'ŭ' forme une diphtongue avec a/e.
 */
export function highlightPenultimateStressHtml(text) {
  return String(text ?? '')
    .split(/(\s+)/)
    .map((token) => {
      if (!/[a-zA-ZĉĝĥĵŝŭĈĜĤĴŜŬ]/.test(token)) return escapeHtml(token);
      const match = token.match(/^([^a-zA-ZĉĝĥĵŝŭĈĜĤĴŜŬ]*)([a-zA-ZĉĝĥĵŝŭĈĜĤĴŜŬ-]+)([^a-zA-ZĉĝĥĵŝŭĈĜĤĴŜŬ]*)$/);
      if (!match) return escapeHtml(token);

      const [, lead, word, trail] = match;
      const vowelRegex = /[aeiouAEIOU]/g;
      const vowelPositions = [];
      let m;
      while ((m = vowelRegex.exec(word)) !== null) {
        vowelPositions.push(m.index);
      }

      if (vowelPositions.length < 2) {
        return escapeHtml(token);
      }

      const penIdx = vowelPositions[vowelPositions.length - 2];
      const nextVowelIdx = vowelPositions[vowelPositions.length - 1];
      const start = penIdx > 0 && !/[aeiouAEIOU]/.test(word[penIdx - 1]) ? penIdx - 1 : penIdx;
      const end = penIdx + 1 < nextVowelIdx && word[penIdx + 1].toLowerCase() === 'ŭ' ? penIdx + 2 : penIdx + 1;

      const before = escapeHtml(word.slice(0, start));
      const stressed = escapeHtml(word.slice(start, end));
      const after = escapeHtml(word.slice(end));

      return `${escapeHtml(lead)}${before}<u class="stress-mark">${stressed}</u>${after}${escapeHtml(trail)}`;
    })
    .join('');
}

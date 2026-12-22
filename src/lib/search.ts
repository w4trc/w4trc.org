// Matching and ranking for /search/. Runs in the browser.
import type { SearchDoc } from "./searchIndex";

export interface SearchHit {
  doc: SearchDoc;
  /** PDF page of the best match, counting from 1 */
  page?: number;
  /** Text around the best match, split so matches can be highlighted */
  snippet: { text: string; match: boolean }[];
}

const SNIPPET_LENGTH = 220;

// Same length in and out, so positions still line up with the original text
const fold = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// "foxhunt" also finds "fox hunt" and "fox-hunt". Short words are left alone,
// because their letters turn up across other words by chance.
const loose = (word: string) =>
  /^\p{L}{6,}$/u.test(word) ? [...word].join("[\\s-]?") : escape(word);

/** Words match from their start ("antenna" finds "antennas"); "quoted words" must be together. */
export function parseQuery(query: string): RegExp[] {
  const terms = [...fold(query).matchAll(/"([^"]+)"|[^\s"]+/g)]
    .map(([whole, phrase]) => {
      const words = (phrase ?? whole)
        .split(/\s+|(?<=\p{L})-(?=\p{L})/u)
        .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
        .filter(Boolean);
      // Searching for a plural also finds the singular. Any space between words
      // is optional, so "fox hunt" also finds "foxhunt".
      return words
        .map((w) => {
          if (/[a-z]{3}ies$/i.test(w)) return `${loose(w.slice(0, -3))}(?:ies|y)`;
          return loose(/[a-z]{2}[^s']s$/i.test(w) ? w.slice(0, -1) : w);
        })
        .join("[\\s-]*");
    })
    .filter(Boolean);
  return [...new Set(terms)].map((term) => new RegExp(`(?<![\\p{L}\\p{N}])${term}`, "giu"));
}

const has = (term: RegExp, text: string) => text.search(term) !== -1;
const count = (term: RegExp, text: string) => text.match(term)?.length ?? 0;

export function search(docs: SearchDoc[], query: string): SearchHit[] {
  const terms = parseQuery(query);
  if (!terms.length) return [];
  const together = terms.length > 1 ? parseQuery(`"${query.replace(/"/g, " ")}"`)[0] : undefined;

  const hits: { hit: SearchHit; score: number }[] = [];
  for (const doc of docs) {
    const title = fold(`${doc.title} ${doc.by ?? ""}`);
    const parts = [doc.text ?? "", ...(doc.pages ?? [])].map(fold);
    const found = (t: RegExp) => has(t, title) || parts.some((p) => has(t, p));
    if (!terms.every(found) && !(together && found(together))) continue;

    // Best part: the most different search words, then the words together, then the most matches
    let best = 0;
    let bestScore = 0;
    let mentions = 0;
    let phrase = 0;
    parts.forEach((part, i) => {
      const counts = terms.map((t) => count(t, part));
      const total = counts.reduce((a, b) => a + b, 0);
      const partPhrase = together && has(together, part) ? 1 : 0;
      const score = counts.filter(Boolean).length * 100 + partPhrase * 50 + Math.min(total, 40);
      if ((total || partPhrase) && score > bestScore) [best, bestScore] = [i, score];
      mentions += total;
      phrase = Math.max(phrase, partPhrase);
    });
    const inTitle = terms.filter((t) => has(t, title)).length;

    hits.push({
      hit: {
        doc,
        page: best > 0 ? best : undefined,
        snippet: snippet([doc.text ?? "", ...(doc.pages ?? [])][best], terms, together),
      },
      score: (inTitle / terms.length) * 10 + phrase * 6 + Math.min(mentions / terms.length, 6),
    });
  }

  return hits
    .sort((a, b) => b.score - a.score || (b.hit.doc.date ?? "").localeCompare(a.hit.doc.date ?? ""))
    .map(({ hit }) => hit);
}

function snippet(text: string, terms: RegExp[], together?: RegExp): SearchHit["snippet"] {
  const folded = fold(text);
  const ranges = [...(together ? [together] : []), ...terms]
    .flatMap((t) => [...folded.matchAll(t)].map((m) => [m.index, m.index + m[0].length]))
    .sort((a, b) => a[0] - b[0]);
  const phraseAt = together ? folded.search(together) : -1;

  // Start at the stretch of text that has the most matches
  let anchor = phraseAt;
  if (anchor === -1) {
    let most = 0;
    for (const [start] of ranges) {
      const near = terms.filter((t) => has(t, folded.slice(start, start + SNIPPET_LENGTH - 60))).length;
      if (near > most) [anchor, most] = [start, near];
    }
  }
  let from = Math.max(0, anchor - 60);
  if (from > 0) from = text.indexOf(" ", from) + 1;
  let to = Math.min(text.length, from + SNIPPET_LENGTH);
  if (to < text.length) to = Math.max(text.lastIndexOf(" ", to), from + 1);

  const out: SearchHit["snippet"] = [];
  let at = from;
  if (from > 0) out.push({ text: "… ", match: false });
  for (const [start, end] of ranges) {
    if (start < at || end > to) continue;
    if (start > at) out.push({ text: text.slice(at, start), match: false });
    out.push({ text: text.slice(start, end), match: true });
    at = end;
  }
  if (at < to) out.push({ text: text.slice(at, to), match: false });
  if (to < text.length) out.push({ text: " …", match: false });
  return out;
}

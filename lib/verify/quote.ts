import type { Item } from '../types';

export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function quoteFound(request: string, quote: string | null | undefined): boolean {
  if (!quote) {
    return false;
  }
  const nQuote = norm(quote);
  if (!nQuote) {
    return false;
  }
  return norm(request).includes(nQuote);
}

/**
 * Maps a normalized quote match back to [start, end) character indices in the
 * original un-normalized request text so UI highlighting works across
 * curly quotes, casing, and collapsed whitespace.
 */
export function findQuoteRange(
  request: string,
  quote: string | null | undefined,
): { start: number; end: number } | null {
  if (!request || !quote) {
    return null;
  }
  const nQuote = norm(quote);
  if (!nQuote) {
    return null;
  }

  let normChars = '';
  const indexMap: number[] = [];
  let inSpace = false;

  for (let i = 0; i < request.length; i++) {
    const raw = request[i]!;
    if (/\s/.test(raw)) {
      if (normChars.length > 0 && !inSpace) {
        normChars += ' ';
        indexMap.push(i);
        inSpace = true;
      }
      continue;
    }

    inSpace = false;
    let ch = raw.toLowerCase();
    if (ch === '\u2018' || ch === '\u2019') ch = "'";
    if (ch === '\u201C' || ch === '\u201D') ch = '"';
    normChars += ch;
    indexMap.push(i);
  }

  if (normChars.endsWith(' ')) {
    normChars = normChars.slice(0, -1);
    indexMap.pop();
  }

  const matchIdx = normChars.indexOf(nQuote);
  if (matchIdx === -1) {
    return null;
  }

  const start = indexMap[matchIdx];
  const lastOrig = indexMap[matchIdx + nQuote.length - 1];
  if (start === undefined || lastOrig === undefined) {
    return null;
  }

  return { start, end: lastOrig + 1 };
}

export function verifyItems(request: string, items: Item[]): Item[] {
  return items.map((item) => {
    if (item.status === 'MISSING') {
      return item;
    }

    if (!quoteFound(request, item.quote)) {
      return {
        ...item,
        status: 'UNCLEAR',
        note: 'Quote not found',
      };
    }

    return item;
  });
}

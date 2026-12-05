import { detectDecisions } from './rules/decisions';
import { buildQuestions } from './rules/questions';
import { containsVagueWord, findVague } from './rules/vague';
import { DECISION_KEYS } from './schema';
import type { DecisionKey, Item, Review, Status, VagueSpan } from './types';
import { norm, verifyItems } from './verify/quote';

const STATUS_STRICTNESS: Record<Status, number> = {
  UNCLEAR: 3,
  CONFIRMED: 2,
  MISSING: 1,
};

function applyVagueOverride(items: Item[]): Item[] {
  return items.map((item) => {
    if (item.status !== 'CONFIRMED' || !item.quote) {
      return item;
    }
    const vagueHit = containsVagueWord(item.quote);
    if (!vagueHit) {
      return item;
    }
    return {
      ...item,
      status: 'UNCLEAR',
      note: item.note
        ? `${item.note}; contains vague word "${vagueHit}"`
        : `Contains vague word "${vagueHit}"`,
    };
  });
}

function quotesOverlap(a: string | null, b: string | null): boolean {
  if (!a || !b) {
    return false;
  }
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) {
    return false;
  }
  return na === nb || na.includes(nb) || nb.includes(na);
}

function deduplicateItems(items: Item[]): Item[] {
  // Drop synthetic MISSING items for any decision that has at least one real evidence item
  const decisionsWithEvidence = new Set<DecisionKey | 'other'>();
  for (const item of items) {
    if (item.status !== 'MISSING') {
      decisionsWithEvidence.add(item.decision);
    }
  }

  const filtered = items.filter(
    (item) => !(item.status === 'MISSING' && decisionsWithEvidence.has(item.decision)),
  );

  const deduped: Item[] = [];
  for (const candidate of filtered) {
    const existingIdx = deduped.findIndex(
      (existing) =>
        existing.decision === candidate.decision &&
        ((existing.status === 'MISSING' && candidate.status === 'MISSING') ||
          quotesOverlap(existing.quote, candidate.quote)),
    );

    if (existingIdx === -1) {
      deduped.push(candidate);
      continue;
    }

    const existing = deduped[existingIdx]!;
    const existingRank = STATUS_STRICTNESS[existing.status];
    const candidateRank = STATUS_STRICTNESS[candidate.status];

    if (candidateRank > existingRank) {
      deduped[existingIdx] = candidate;
    } else if (
      candidateRank === existingRank &&
      candidate.source === 'ai' &&
      existing.source === 'rules'
    ) {
      // Keep the cleaner AI label while preserving stricter/verified status and quote
      deduped[existingIdx] = {
        ...candidate,
        note: existing.note ?? candidate.note,
      };
    }
  }

  return deduped;
}

export function deriveDecisions(items: Item[]): Record<DecisionKey, Status> {
  const decisions = {} as Record<DecisionKey, Status>;

  for (const key of DECISION_KEYS) {
    const group = items.filter((item) => item.decision === key && item.status !== 'MISSING');
    if (group.length === 0) {
      decisions[key] = 'MISSING';
    } else if (group.some((item) => item.status === 'UNCLEAR')) {
      decisions[key] = 'UNCLEAR';
    } else {
      decisions[key] = 'CONFIRMED';
    }
  }

  return decisions;
}

export function recomputeReviewFromItems(
  items: Item[],
  vague: VagueSpan[],
  mode: 'ai+rules' | 'rules-only',
  warnings: string[] = [],
): Review {
  const decisions = deriveDecisions(items);
  const confirmed = DECISION_KEYS.filter((key) => decisions[key] === 'CONFIRMED').length;
  const questions = buildQuestions(decisions, items, vague);

  return {
    items,
    decisions,
    vague,
    clarity: { confirmed, total: 8 },
    questions,
    mode,
    warnings,
  };
}

export function buildReview(
  request: string,
  aiItems: Item[] | null | undefined,
  mode: 'ai+rules' | 'rules-only' = 'ai+rules',
  warnings: string[] = [],
): Review {
  const vague = findVague(request);
  const ruleItems = detectDecisions(request);

  const hasAi = Array.isArray(aiItems) && mode !== 'rules-only';
  const effectiveMode: 'ai+rules' | 'rules-only' = hasAi ? 'ai+rules' : 'rules-only';

  const normalizedAiItems: Item[] = hasAi
    ? aiItems.map((item) => ({ ...item, source: 'ai' as const }))
    : [];

  const combined = [...ruleItems, ...normalizedAiItems];
  const verified = verifyItems(request, combined);
  const vagueChecked = applyVagueOverride(verified);
  const finalItems = deduplicateItems(vagueChecked);

  return recomputeReviewFromItems(finalItems, vague, effectiveMode, warnings);
}

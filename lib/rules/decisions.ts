import { DECISION_KEYS } from '../schema';
import type { DecisionKey, Item } from '../types';
import { extractDeadlineMatch } from './dates';
import { containsVagueWord } from './vague';

function makeItem(
  id: string,
  decision: DecisionKey,
  status: 'CONFIRMED' | 'UNCLEAR' | 'MISSING',
  label: string,
  quote: string | null,
  note?: string,
): Item {
  if (status === 'MISSING') {
    return { id, decision, status, label, quote: null, source: 'rules', ...(note ? { note } : {}) };
  }
  const cleanQuote = quote?.trim() ?? '';
  if (!cleanQuote) {
    return {
      id,
      decision,
      status: 'MISSING',
      label,
      quote: null,
      source: 'rules',
    };
  }
  const vagueHit = status === 'CONFIRMED' ? containsVagueWord(cleanQuote) : null;
  if (vagueHit) {
    return {
      id,
      decision,
      status: 'UNCLEAR',
      label,
      quote: cleanQuote,
      note: `Contains vague wording: "${vagueHit}"`,
      source: 'rules',
    };
  }
  return {
    id,
    decision,
    status,
    label,
    quote: cleanQuote,
    source: 'rules',
    ...(note ? { note } : {}),
  };
}

function detectPurpose(request: string): Item[] {
  const concreteForPattern =
    /\b(?:website|web\s+app|mobile\s+app|app|site|e-commerce\s+store|online\s+store|store|shop|platform|portal|landing\s+page|portfolio|blog|logo|brand\s+identity|video|event\s+page)\s+(?:for|about)\s+[^.!?\n,;]+/i;
  const forMatch = concreteForPattern.exec(request);
  if (forMatch) {
    return [makeItem('rules-purpose-1', 'purpose', 'CONFIRMED', `Project purpose: ${forMatch[0]}`, forMatch[0])];
  }

  const buildPattern =
    /\b(?:redesign|build|create|launch|make|need|want)\s+(?:a|an|our|my|the)\s+(?:[A-Za-z0-9'’-]+\s+){0,3}(?:website|web\s+app|mobile\s+app|app|site|store|shop|platform|portal|landing\s+page|portfolio|blog|logo|video)\b/i;
  const buildMatch = buildPattern.exec(request);
  if (buildMatch) {
    return [makeItem('rules-purpose-1', 'purpose', 'CONFIRMED', `Project purpose: ${buildMatch[0]}`, buildMatch[0])];
  }

  return [];
}

function detectPages(request: string): Item[] {
  const items: Item[] = [];
  const seenQuotes = new Set<string>();

  const rangePattern = /\b\d+\s*(?:-|to)\s*\d+\s+pages?\b/gi;
  for (const match of request.matchAll(rangePattern)) {
    const q = match[0];
    if (!seenQuotes.has(q.toLowerCase())) {
      seenQuotes.add(q.toLowerCase());
      items.push(makeItem(`rules-pages-${items.length + 1}`, 'pages', 'UNCLEAR', `Page count range: ${q}`, q));
    }
  }

  const vaguePagesPattern = /\b(?:a\s+few|some|several|couple\s+of|multiple|various|many)\s+pages?\b/gi;
  for (const match of request.matchAll(vaguePagesPattern)) {
    const q = match[0];
    if (!seenQuotes.has(q.toLowerCase())) {
      seenQuotes.add(q.toLowerCase());
      items.push(makeItem(`rules-pages-${items.length + 1}`, 'pages', 'UNCLEAR', `Unspecified pages: ${q}`, q));
    }
  }

  const concreteCountPattern =
    /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+pages?\b|\b(?:a\s+)?one[-\s]pager\b|\bsingle[-\s]page(?:\s+(?:site|website|app))?\b/gi;
  for (const match of request.matchAll(concreteCountPattern)) {
    const q = match[0];
    // Skip if part of a range already captured
    const alreadyInRange = [...seenQuotes].some((sq) => sq.includes(q.toLowerCase()));
    if (!alreadyInRange && !seenQuotes.has(q.toLowerCase())) {
      seenQuotes.add(q.toLowerCase());
      items.push(makeItem(`rules-pages-${items.length + 1}`, 'pages', 'CONFIRMED', `Pages specified: ${q}`, q));
    }
  }

  const namedPagesPattern =
    /\b(?:home|about|contact|services|pricing|faq|team|portfolio|shop|blog|booking|checkout|privacy|terms)\s+pages?\b/gi;
  for (const match of request.matchAll(namedPagesPattern)) {
    const q = match[0];
    if (!seenQuotes.has(q.toLowerCase())) {
      seenQuotes.add(q.toLowerCase());
      items.push(makeItem(`rules-pages-${items.length + 1}`, 'pages', 'CONFIRMED', `Named page: ${q}`, q));
    }
  }

  return items;
}

function detectFeatures(request: string): Item[] {
  const items: Item[] = [];
  const occupied: Array<[number, number]> = [];

  const overlaps = (start: number, end: number) =>
    occupied.some(([s, e]) => start < e && end > s);

  const vagueFeaturePatterns: Array<{ pattern: RegExp; label: (q: string) => string }> = [
    {
      pattern: /\ba\s+way\s+(?:for\s+\w+\s+)?to\s+[^.!?\n,;]+/gi,
      label: (q) => `Feature (scope unclear): ${q}`,
    },
    {
      pattern: /\b(?:online\s+ordering|order\s+cakes|cake\s+ordering|booking\s+system|online\s+booking|appointment\s+booking|payment\s+integration|payments?|checkout|user\s+accounts?|login|sign\s*up|authentication|admin\s+panel|dashboard|integrations?)\b/gi,
      label: (q) => `Feature (details needed): ${q}`,
    },
  ];

  for (const { pattern, label } of vagueFeaturePatterns) {
    for (const match of request.matchAll(pattern)) {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      if (!overlaps(start, end)) {
        occupied.push([start, end]);
        items.push(makeItem(`rules-features-${items.length + 1}`, 'features', 'UNCLEAR', label(match[0]), match[0]));
      }
    }
  }

  const concreteFeaturePatterns: Array<{ pattern: RegExp; label: (q: string) => string }> = [
    {
      pattern: /\b(?:our\s+menu|digital\s+menu|menu|contact\s+form|photo\s+gallery|image\s+gallery|gallery|newsletter(?:\s+signup)?|search\s+bar|search|calendar|reviews|testimonials|blog\s+section|rsvp\s+form|ticket\s+booking|live\s+chat)\b/gi,
      label: (q) => `Feature: ${q}`,
    },
  ];

  for (const { pattern, label } of concreteFeaturePatterns) {
    for (const match of request.matchAll(pattern)) {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      if (!overlaps(start, end)) {
        occupied.push([start, end]);
        items.push(makeItem(`rules-features-${items.length + 1}`, 'features', 'CONFIRMED', label(match[0]), match[0]));
      }
    }
  }

  return items;
}

function detectContentOwner(request: string): Item[] {
  const confirmedPatterns: readonly RegExp[] = [
    /\b(?:we|i|client)\s+(?:will|['’]ll)?\s*(?:provide|send|supply|have)\s+(?:all\s+)?(?:the\s+)?(?:copy|text|content)\s+and\s+(?:photos|images|pictures|media|assets)\b/i,
    /\b(?:we|i)\s+(?:already\s+)?have\s+all\s+(?:the\s+)?(?:text|copy|content|photos|images|assets)\b/i,
    /\byou\s+(?:will|['’]ll)?\s*write\s+(?:all\s+)?(?:the\s+)?copy\b[^.!?\n]*(?:we|i)\s+(?:will|['’]ll)?\s*(?:send|provide)\s+(?:the\s+)?(?:photos|images|logo)\b/i,
  ];

  for (const pattern of confirmedPatterns) {
    const match = pattern.exec(request);
    if (match) {
      return [
        makeItem('rules-content-1', 'content_owner', 'CONFIRMED', `Content ownership: ${match[0]}`, match[0]),
      ];
    }
  }

  const unclearPatterns: readonly RegExp[] = [
    /\b(?:we|i)\s*(?:['’]ll|\s+will)?\s*(?:send|provide|share|give)\s+(?:you\s+)?(?:our\s+|the\s+)?(?:photos|images|pictures|logo|text|copy|content)(?:\s+later|\s+soon)?\b/i,
    /\b(?:you|freelancer|agency)\s+(?:can\s+|will\s+)?write\s+(?:the\s+)?(?:copy|text|content)\b/i,
    /\b(?:we\s+have|got)\s+(?:our|a|the)\s+(?:logo|photos|images|copy|text)\b/i,
    /\bwho\s+writes\s+(?:the\s+)?(?:copy|content)\b/i,
  ];

  for (const pattern of unclearPatterns) {
    const match = pattern.exec(request);
    if (match) {
      return [
        makeItem(
          'rules-content-1',
          'content_owner',
          'UNCLEAR',
          `Partial or unscheduled content ownership: ${match[0]}`,
          match[0],
        ),
      ];
    }
  }

  return [];
}

function detectDeadline(request: string): Item[] {
  const match = extractDeadlineMatch(request);

  if (match.kind === 'date' && match.quote) {
    return [makeItem('rules-deadline-1', 'deadline', 'CONFIRMED', `Target date: ${match.quote}`, match.quote)];
  }

  if (match.kind === 'relative' && match.quote) {
    return [
      makeItem('rules-deadline-1', 'deadline', 'UNCLEAR', `Relative timeline (needs exact date): ${match.quote}`, match.quote),
    ];
  }

  if (match.kind === 'none' && match.quote) {
    return [
      makeItem('rules-deadline-1', 'deadline', 'UNCLEAR', `Vague urgency (not a date): ${match.quote}`, match.quote),
    ];
  }

  const vagueTimelinePattern = /\b(?:deadline|timeline|launch\s+date|due\s+date)\s+(?:is\s+)?(?:flexible|open|tbd|unknown|not\s+set)\b/i;
  const vagueMatch = vagueTimelinePattern.exec(request);
  if (vagueMatch) {
    return [
      makeItem('rules-deadline-1', 'deadline', 'UNCLEAR', `Unspecified timeline: ${vagueMatch[0]}`, vagueMatch[0]),
    ];
  }

  return [];
}

function detectBudget(request: string): Item[] {
  const approxOrRangePattern =
    /\b(?:around|about|roughly|approx(?:imately)?|maybe)\s+(?:[$₹€£]\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM])?|\d[\d,]*(?:\.\d+)?\s?(?:USD|INR|EUR|GBP|dollars|rupees|rs\.?))\b|[$₹€£]\s?\d[\d,]*(?:\.\d+)?\s?(?:-|to)\s?[$₹€£]?\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM])?/i;
  const approxMatch = approxOrRangePattern.exec(request);
  if (approxMatch) {
    return [
      makeItem('rules-budget-1', 'budget', 'UNCLEAR', `Approximate or ranged budget: ${approxMatch[0]}`, approxMatch[0]),
    ];
  }

  const concreteBudgetPattern =
    /(?:[$₹€£]\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM])?|\b(?:rs\.?|inr|usd|eur|gbp)\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM])?\b|\b\d[\d,]*(?:\.\d+)?(?:\s?[kKmM])?\s?(?:USD|INR|EUR|GBP|CAD|AUD|dollars|rupees|rs\.?|bucks)\b)/i;
  const concreteMatch = concreteBudgetPattern.exec(request);
  if (concreteMatch) {
    return [
      makeItem('rules-budget-1', 'budget', 'CONFIRMED', `Stated budget: ${concreteMatch[0]}`, concreteMatch[0]),
    ];
  }

  const vagueBudgetPattern =
    /\b(?:budget\s+(?:is\s+)?(?:flexible|tight|small|low|limited|open|tbd|negotiable|not\s+sure)|flexible\s+budget|tight\s+budget|low\s+budget|no\s+fixed\s+budget)\b/i;
  const vagueMatch = vagueBudgetPattern.exec(request);
  if (vagueMatch) {
    return [makeItem('rules-budget-1', 'budget', 'UNCLEAR', `Unclear budget: ${vagueMatch[0]}`, vagueMatch[0])];
  }

  return [];
}

function detectHostingDomain(request: string): Item[] {
  const confirmedPatterns: readonly RegExp[] = [
    /\b(?:already\s+have|we\s+own|bought|registered)\s+(?:a\s+|the\s+|our\s+)?(?:domain|hosting)\b[^.!?\n,;]*/i,
    /\b(?:hosted?\s+on|using|on)\s+(?:godaddy|namecheap|cloudflare|vercel|netlify|aws|hostinger|bluehost|siteground|shopify|wix|squarespace)\b/i,
    /\bdomain\s+(?:is|at)\s+[a-z0-9.-]+\.[a-z]{2,}\b/i,
  ];

  for (const pattern of confirmedPatterns) {
    const match = pattern.exec(request);
    if (match) {
      return [
        makeItem('rules-hosting-1', 'hosting_domain', 'CONFIRMED', `Hosting/domain: ${match[0]}`, match[0]),
      ];
    }
  }

  const unclearPatterns: readonly RegExp[] = [
    /\b(?:domain|hosting|godaddy|namecheap|website\s+address|server|cpanel|dns)\b[^.!?\n,;]*/i,
  ];

  for (const pattern of unclearPatterns) {
    const match = pattern.exec(request);
    if (match) {
      return [
        makeItem(
          'rules-hosting-1',
          'hosting_domain',
          'UNCLEAR',
          `Hosting/domain mentioned (ownership/setup unclear): ${match[0]}`,
          match[0],
        ),
      ];
    }
  }

  return [];
}

function detectDoneCriteria(request: string): Item[] {
  const confirmedPatterns: readonly RegExp[] = [
    /\b(?:should\s+)?works?\s+on\s+(?:mobile|phones?|desktop|tablet)(?:\s+and\s+(?:mobile|desktop|tablet))?\b/i,
    /\bmobile[-\s]responsive\b/i,
    /\bonce\s+we\s+approve[^.!?\n,;]*/i,
    /\bwhen\s+we\s+sign\s+off[^.!?\n,;]*/i,
    /\bready\s+when\s+[^.!?\n,;]*/i,
  ];

  for (const pattern of confirmedPatterns) {
    const match = pattern.exec(request);
    if (match) {
      return [
        makeItem('rules-done-1', 'done_criteria', 'CONFIRMED', `Done criteria: ${match[0]}`, match[0]),
      ];
    }
  }

  const unclearPatterns: readonly RegExp[] = [
    /\b(?:once\s+(?:it\s+)?looks?\s+(?:good|nice|great)|after\s+launch|ready\s+to\s+launch)\b/i,
  ];

  for (const pattern of unclearPatterns) {
    const match = pattern.exec(request);
    if (match) {
      return [
        makeItem('rules-done-1', 'done_criteria', 'UNCLEAR', `Unclear done criteria: ${match[0]}`, match[0]),
      ];
    }
  }

  return [];
}

const DETECTORS: Record<DecisionKey, (request: string) => Item[]> = {
  purpose: detectPurpose,
  pages: detectPages,
  features: detectFeatures,
  content_owner: detectContentOwner,
  deadline: detectDeadline,
  budget: detectBudget,
  hosting_domain: detectHostingDomain,
  done_criteria: detectDoneCriteria,
};

const MISSING_LABELS: Record<DecisionKey, string> = {
  purpose: 'Project purpose not stated',
  pages: 'Pages or screens not specified',
  features: 'Features not specified',
  content_owner: 'Content owner not specified',
  deadline: 'Deadline not specified',
  budget: 'Budget not specified',
  hosting_domain: 'Hosting and domain not specified',
  done_criteria: 'Done criteria not specified',
};

export function detectDecisions(request: string): Item[] {
  const items: Item[] = [];

  for (const key of DECISION_KEYS) {
    const found = request.trim() ? DETECTORS[key](request) : [];
    if (found.length > 0) {
      items.push(...found);
    } else {
      items.push(makeItem(`rules-${key}-missing`, key, 'MISSING', MISSING_LABELS[key], null));
    }
  }

  return items;
}

import type { DecisionKey, Item, Question, Status, VagueSpan } from '../types';

const PRIORITY_ORDER: readonly DecisionKey[] = [
  'deadline',
  'features',
  'pages',
  'content_owner',
  'purpose',
  'hosting_domain',
  'budget',
  'done_criteria',
] as const;

const STYLE_WORDS = new Set([
  'modern',
  'simple',
  'clean',
  'nice',
  'user-friendly',
  'professional',
  'beautiful',
  'minimal',
]);

const MISSING_QUESTIONS: Record<DecisionKey, string> = {
  deadline: 'What target date do you need the project to be live by?',
  features: 'Which specific features or actions should the site include?',
  pages: 'Which pages or sections do you need (for example: Home, About, Contact)?',
  content_owner: 'Who will provide the text copy, photos, and logo?',
  purpose: 'What is the main goal of the project and who is it for?',
  hosting_domain: 'Do you already have a domain name and hosting provider, or should we set those up?',
  budget: 'Do you have a target budget or range in mind for this project?',
  done_criteria: 'How will we know the project is ready to sign off and launch?',
};

function buildUnclearQuestion(decision: DecisionKey, quote: string): string {
  const quoted = `“${quote}”`;
  switch (decision) {
    case 'deadline':
      return `You mentioned ${quoted}. What exact date do you need the site live by?`;
    case 'features':
      return `You mentioned ${quoted}. Could you share how that should work (for example, form, checkout, or specific details)?`;
    case 'pages':
      return `You mentioned ${quoted}. Which exact pages or sections should be included?`;
    case 'content_owner':
      return `You mentioned ${quoted}. When will those assets be ready, and who will provide the written copy?`;
    case 'purpose':
      return `You mentioned ${quoted}. Could you share a bit more about the main goal and target audience?`;
    case 'hosting_domain':
      return `You mentioned ${quoted}. Do you already own the domain and hosting account, or do you need help setting them up?`;
    case 'budget':
      return `You mentioned ${quoted}. Do you have an approximate budget range you are comfortable with?`;
    case 'done_criteria':
      return `You mentioned ${quoted}. What specific checks or approvals will mark the project complete?`;
  }
}

function findFlaggedStyleWord(items: Item[], vague?: VagueSpan[]): string | null {
  if (vague && vague.length > 0) {
    const styleHit = vague.find((v) => STYLE_WORDS.has(v.word.toLowerCase()));
    if (styleHit) {
      return styleHit.word;
    }
  }

  for (const item of items) {
    if (!item.quote) continue;
    const lower = item.quote.toLowerCase();
    for (const word of STYLE_WORDS) {
      if (lower.includes(word)) {
        return word;
      }
    }
  }

  return null;
}

export function buildQuestions(
  decisions: Record<DecisionKey, Status>,
  items: Item[],
  vague?: VagueSpan[],
): Question[] {
  const questions: Question[] = [];
  let priority = 1;

  for (const decision of PRIORITY_ORDER) {
    // Insert style reference question right after content_owner (priority position 5)
    if (decision === 'hosting_domain') {
      const styleWord = findFlaggedStyleWord(items, vague);
      if (styleWord) {
        questions.push({
          id: 'q-style-reference',
          decision: 'purpose',
          text: `You mentioned “${styleWord}”. Can you share 1 or 2 example websites whose look and feel you like?`,
          priority,
        });
        priority += 1;
      }
    }

    const status = decisions[decision];
    if (status === 'CONFIRMED') {
      continue;
    }

    if (status === 'UNCLEAR') {
      const unclearItems = items.filter(
        (item) => item.decision === decision && item.status === 'UNCLEAR' && item.quote,
      );
      const primaryQuote = unclearItems[0]?.quote;
      if (primaryQuote) {
        questions.push({
          id: `q-${decision}`,
          decision,
          text: buildUnclearQuestion(decision, primaryQuote),
          priority,
        });
        priority += 1;
        continue;
      }
    }

    questions.push({
      id: `q-${decision}`,
      decision,
      text: MISSING_QUESTIONS[decision],
      priority,
    });
    priority += 1;
  }

  return questions.slice(0, 8);
}

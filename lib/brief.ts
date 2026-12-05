import type { DecisionKey, Item, Status } from './types';

export type ChecklistItem = {
  id: string;
  label: string;
  confirmed: boolean;
};

export type Brief = {
  Project: string;
  Pages: string;
  Features: string;
  Content: string;
  Deadline: string;
  Budget: string;
  Hosting: string;
  'Done when': string;
  checklist: ChecklistItem[];
};

export const TO_BE_CONFIRMED = 'To be confirmed';

function summarizeConfirmed(items: Item[], decision: DecisionKey, decisionStatus: Status): string {
  if (decisionStatus === 'MISSING') {
    return TO_BE_CONFIRMED;
  }

  const confirmed = items.filter((item) => item.decision === decision && item.status === 'CONFIRMED');
  if (confirmed.length === 0) {
    return TO_BE_CONFIRMED;
  }

  return confirmed.map((item) => item.quote ?? item.label).join('; ');
}

export function buildBrief(items: Item[], decisions: Record<DecisionKey, Status>): Brief {
  const featureItems = items.filter((item) => item.decision === 'features' && item.status !== 'MISSING');
  const pageItems = items.filter((item) => item.decision === 'pages' && item.status === 'CONFIRMED');

  const checklist: ChecklistItem[] = [];

  for (const item of pageItems) {
    checklist.push({
      id: `chk-${item.id}`,
      label: `Page: ${item.quote ?? item.label}`,
      confirmed: true,
    });
  }

  for (const item of featureItems) {
    const text = item.quote ?? item.label;
    if (item.status === 'CONFIRMED') {
      checklist.push({
        id: `chk-${item.id}`,
        label: text,
        confirmed: true,
      });
    } else {
      checklist.push({
        id: `chk-${item.id}`,
        label: `${text} (scope to be confirmed)`,
        confirmed: false,
      });
    }
  }

  if (checklist.length === 0) {
    checklist.push({
      id: 'chk-tbc',
      label: 'Deliverables to be confirmed',
      confirmed: false,
    });
  }

  return {
    Project: summarizeConfirmed(items, 'purpose', decisions.purpose),
    Pages: summarizeConfirmed(items, 'pages', decisions.pages),
    Features: summarizeConfirmed(items, 'features', decisions.features),
    Content: summarizeConfirmed(items, 'content_owner', decisions.content_owner),
    Deadline: summarizeConfirmed(items, 'deadline', decisions.deadline),
    Budget: summarizeConfirmed(items, 'budget', decisions.budget),
    Hosting: summarizeConfirmed(items, 'hosting_domain', decisions.hosting_domain),
    'Done when': summarizeConfirmed(items, 'done_criteria', decisions.done_criteria),
    checklist,
  };
}

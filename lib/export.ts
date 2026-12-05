import type { Brief } from './brief';
import type { Question } from './types';

const BRIEF_FIELDS: ReadonlyArray<keyof Omit<Brief, 'checklist'>> = [
  'Project',
  'Pages',
  'Features',
  'Content',
  'Deadline',
  'Budget',
  'Hosting',
  'Done when',
];

export function toPlainText(brief: Brief): string {
  const lines = BRIEF_FIELDS.map((field) => `${field}: ${brief[field]}`);
  const checklistLines = brief.checklist.map(
    (item) => `[${item.confirmed ? 'x' : ' '}] ${item.label}`,
  );

  return ['PROJECT BRIEF', ...lines, '', 'DELIVERABLES CHECKLIST', ...checklistLines].join('\n');
}

export function toMarkdown(brief: Brief): string {
  const lines = BRIEF_FIELDS.map((field) => `- **${field}:** ${brief[field]}`);
  const checklistLines = brief.checklist.map(
    (item) => `- [${item.confirmed ? 'x' : ' '}] ${item.label}`,
  );

  return ['## Project Brief', '', ...lines, '', '### Deliverables Checklist', '', ...checklistLines].join('\n');
}

export function checklistToText(brief: Brief): string {
  return brief.checklist.map((item) => `- [${item.confirmed ? 'x' : ' '}] ${item.label}`).join('\n');
}

export function questionsToText(questions: Question[]): string {
  if (questions.length === 0) {
    return '';
  }

  return questions.map((q, index) => `${index + 1}. ${q.text}`).join('\n');
}

export type Status = 'CONFIRMED' | 'UNCLEAR' | 'MISSING';

export type DecisionKey =
  | 'purpose'
  | 'pages'
  | 'features'
  | 'content_owner'
  | 'deadline'
  | 'budget'
  | 'hosting_domain'
  | 'done_criteria';

export type Item = {
  id: string;
  decision: DecisionKey | 'other';
  status: Status;
  label: string;
  quote: string | null;
  note?: string;
  source: 'ai' | 'rules' | 'user';
};

export type VagueSpan = {
  start: number;
  end: number;
  word: string;
};

export type Question = {
  id: string;
  decision: DecisionKey;
  text: string;
  priority: number;
};

export type Review = {
  items: Item[];
  decisions: Record<DecisionKey, Status>;
  vague: VagueSpan[];
  clarity: { confirmed: number; total: 8 };
  questions: Question[];
  mode: 'ai+rules' | 'rules-only';
  warnings: string[];
};

import { DECISION_KEYS } from '@/lib/schema';
import type { DecisionKey, Status } from '@/lib/types';
import { StatusBadge } from './StatusBadge';

type ClarityScoreProps = {
  clarity: { confirmed: number; total: 8 };
  decisions: Record<DecisionKey, Status>;
};

const DECISION_TITLES: Record<DecisionKey, string> = {
  purpose: 'Purpose',
  pages: 'Pages',
  features: 'Features',
  content_owner: 'Content owner',
  deadline: 'Deadline',
  budget: 'Budget',
  hosting_domain: 'Hosting & domain',
  done_criteria: 'Done criteria',
};

export function ClarityScore({ clarity, decisions }: ClarityScoreProps) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">Clarity Score</h2>
        <p className="text-xl font-bold text-slate-950" aria-live="polite">
          {clarity.confirmed} / {clarity.total}{' '}
          <span className="text-xs font-normal text-slate-700">decisions confirmed</span>
        </p>
      </div>

      <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {DECISION_KEYS.map((key) => (
          <li
            key={key}
            className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-3 py-2"
          >
            <span className="text-xs font-medium text-slate-900">{DECISION_TITLES[key]}</span>
            <StatusBadge status={decisions[key]} />
          </li>
        ))}
      </ul>
    </section>
  );
}

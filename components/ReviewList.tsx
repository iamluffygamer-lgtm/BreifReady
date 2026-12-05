'use client';

import type { Item, Status } from '@/lib/types';
import { StatusBadge } from './StatusBadge';

type ReviewListProps = {
  items: Item[];
  selectedItemId: string | null;
  onSelectQuote: (item: Item) => void;
  onStatusChange: (itemId: string, nextStatus: Status) => void;
  liveAnnouncement: string;
};

const DECISION_LABELS: Record<string, string> = {
  purpose: 'Purpose',
  pages: 'Pages',
  features: 'Features',
  content_owner: 'Content Owner',
  deadline: 'Deadline',
  budget: 'Budget',
  hosting_domain: 'Hosting & Domain',
  done_criteria: 'Done Criteria',
  other: 'Other',
};

export function ReviewList({
  items,
  selectedItemId,
  onSelectQuote,
  onStatusChange,
  liveAnnouncement,
}: ReviewListProps) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">Extracted Items ({items.length})</h2>
        <span className="text-xs text-slate-700">Click an item to locate its quote</span>
      </div>

      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      <ul className="mt-3 space-y-2.5">
        {items.map((item) => {
          const isSelected = selectedItemId === item.id;
          const decisionLabel = DECISION_LABELS[item.decision] ?? item.decision;
          const selectId = `status-select-${item.id}`;

          return (
            <li
              key={item.id}
              className={`rounded-md border p-3 transition-colors ${
                isSelected
                  ? 'border-sky-700 bg-sky-50/60 ring-1 ring-sky-700'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onSelectQuote(item)}
                  className="min-w-0 flex-1 rounded text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={item.status} />
                    <span className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
                      {decisionLabel}
                    </span>
                    {item.source === 'user' && (
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-medium text-slate-800">
                        Edited by you
                      </span>
                    )}
                  </div>

                  <p className="mt-1.5 text-sm font-medium text-slate-900">{item.label}</p>

                  {item.status !== 'MISSING' && item.quote && (
                    <p className="mt-1 text-xs text-slate-700">
                      Quote: <span className="font-mono text-slate-900">“{item.quote}”</span>
                    </p>
                  )}

                  {item.note && (
                    <p className="mt-1 text-xs font-medium text-amber-900">Note: {item.note}</p>
                  )}
                </button>

                <div className="shrink-0">
                  <label htmlFor={selectId} className="sr-only">
                    Status for {item.label}
                  </label>
                  <select
                    id={selectId}
                    value={item.status}
                    onChange={(e) => onStatusChange(item.id, e.target.value as Status)}
                    className="min-h-9 rounded border border-slate-400 bg-white px-2.5 py-1 text-xs font-medium text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                  >
                    <option value="CONFIRMED">CONFIRMED</option>
                    <option value="UNCLEAR">UNCLEAR</option>
                    <option value="MISSING">MISSING</option>
                  </select>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

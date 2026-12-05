'use client';

import { useEffect, useState } from 'react';
import { TO_BE_CONFIRMED, type Brief, type ChecklistItem } from '@/lib/brief';
import { checklistToText, toMarkdown, toPlainText } from '@/lib/export';

type BriefEditorProps = {
  generatedBrief: Brief;
};

type BriefFieldKey = keyof Omit<Brief, 'checklist'>;

const BRIEF_FIELDS: readonly BriefFieldKey[] = [
  'Project',
  'Pages',
  'Features',
  'Content',
  'Deadline',
  'Budget',
  'Hosting',
  'Done when',
] as const;

export function BriefEditor({ generatedBrief }: BriefEditorProps) {
  const [manualEdits, setManualEdits] = useState<Partial<Record<BriefFieldKey, string>>>({});
  const [checklistOverrides, setChecklistOverrides] = useState<Record<string, boolean>>({});
  const [copyStatus, setCopyStatus] = useState('');

  // Reset manual edits when a completely new generated brief structure arrives from a new review
  useEffect(() => {
    setManualEdits({});
    setChecklistOverrides({});
  }, [generatedBrief]);

  const currentBrief: Brief = {
    Project: manualEdits.Project ?? generatedBrief.Project,
    Pages: manualEdits.Pages ?? generatedBrief.Pages,
    Features: manualEdits.Features ?? generatedBrief.Features,
    Content: manualEdits.Content ?? generatedBrief.Content,
    Deadline: manualEdits.Deadline ?? generatedBrief.Deadline,
    Budget: manualEdits.Budget ?? generatedBrief.Budget,
    Hosting: manualEdits.Hosting ?? generatedBrief.Hosting,
    'Done when': manualEdits['Done when'] ?? generatedBrief['Done when'],
    checklist: generatedBrief.checklist.map((item: ChecklistItem) => ({
      ...item,
      confirmed: checklistOverrides[item.id] ?? item.confirmed,
    })),
  };

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus(`Copied ${label}`);
    } catch {
      setCopyStatus('Copy failed — please copy manually');
    }
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">Editable Brief</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => copyText(toPlainText(currentBrief), 'brief')}
            className="min-h-9 rounded border border-slate-400 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            Copy brief
          </button>
          <button
            type="button"
            onClick={() => copyText(toMarkdown(currentBrief), 'Markdown brief')}
            className="min-h-9 rounded border border-slate-400 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            Copy as Markdown
          </button>
          <button
            type="button"
            onClick={() => copyText(checklistToText(currentBrief), 'checklist')}
            className="min-h-9 rounded border border-slate-400 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            Copy checklist
          </button>
        </div>
      </div>

      <div role="status" aria-live="polite" className="mt-2 min-h-5 text-xs font-medium text-emerald-900">
        {copyStatus}
      </div>

      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {BRIEF_FIELDS.map((field) => {
          const value = currentBrief[field];
          const isTbc = value === TO_BE_CONFIRMED;
          const inputId = `brief-field-${field.toLowerCase().replace(/\s+/g, '-')}`;

          return (
            <div key={field} className="flex flex-col gap-1">
              <label htmlFor={inputId} className="text-xs font-semibold text-slate-800">
                {field}
              </label>
              <input
                id={inputId}
                type="text"
                value={value}
                onChange={(e) =>
                  setManualEdits((prev) => ({
                    ...prev,
                    [field]: e.target.value,
                  }))
                }
                className={`min-h-10 rounded border px-3 py-2 text-base sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                  isTbc
                    ? 'border-dashed border-amber-500 bg-amber-50/70 font-medium text-amber-950'
                    : 'border-slate-300 bg-white text-slate-900'
                }`}
              />
            </div>
          );
        })}
      </div>

      <fieldset className="mt-5 rounded border border-slate-200 bg-slate-50 p-3">
        <legend className="px-1 text-xs font-semibold text-slate-800">Deliverables Checklist</legend>
        <div className="mt-1 space-y-2">
          {currentBrief.checklist.map((item) => {
            const checkboxId = `deliverable-${item.id}`;
            return (
              <div key={item.id} className="flex items-start gap-2.5">
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={item.confirmed}
                  onChange={(e) =>
                    setChecklistOverrides((prev) => ({
                      ...prev,
                      [item.id]: e.target.checked,
                    }))
                  }
                  className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-400 accent-slate-900"
                />
                <label htmlFor={checkboxId} className="text-sm text-slate-900">
                  {item.label}
                </label>
              </div>
            );
          })}
        </div>
      </fieldset>
    </section>
  );
}

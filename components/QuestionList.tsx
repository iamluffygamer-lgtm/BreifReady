'use client';

import { useEffect, useState } from 'react';
import { questionsToText } from '@/lib/export';
import type { Question } from '@/lib/types';

type QuestionListProps = {
  questions: Question[];
};

export function QuestionList({ questions }: QuestionListProps) {
  const [editableQuestions, setEditableQuestions] = useState<Question[]>(questions);
  const [copyStatus, setCopyStatus] = useState('');

  useEffect(() => {
    setEditableQuestions(questions);
  }, [questions]);

  async function handleCopyQuestions() {
    const formatted = questionsToText(editableQuestions);
    if (!formatted) {
      setCopyStatus('No questions to copy');
      return;
    }
    try {
      await navigator.clipboard.writeText(formatted);
      setCopyStatus('Copied questions');
    } catch {
      setCopyStatus('Copy failed — please copy manually');
    }
  }

  function handleUpdateText(id: string, text: string) {
    setEditableQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, text } : q)));
  }

  function handleRemove(id: string) {
    setEditableQuestions((prev) => prev.filter((q) => q.id !== id));
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Questions for Client ({editableQuestions.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-700">
            Tone check: questions stay short, polite, and neutral.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyQuestions}
          className="min-h-9 rounded bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        >
          Copy questions
        </button>
      </div>

      <div role="status" aria-live="polite" className="mt-2 min-h-5 text-xs font-medium text-emerald-900">
        {copyStatus}
      </div>

      {editableQuestions.length === 0 ? (
        <p className="mt-2 text-sm text-slate-700">
          All key decisions are confirmed — no follow-up questions needed.
        </p>
      ) : (
        <ol className="mt-2 space-y-2.5">
          {editableQuestions.map((q, idx) => {
            const inputId = `question-input-${q.id}`;
            return (
              <li key={q.id} className="flex flex-col gap-2 rounded border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center">
                <label htmlFor={inputId} className="text-xs font-semibold text-slate-800 sm:w-6">
                  {idx + 1}.
                </label>
                <input
                  id={inputId}
                  type="text"
                  value={q.text}
                  onChange={(e) => handleUpdateText(q.id, e.target.value)}
                  className="min-h-10 w-full flex-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-base text-slate-900 sm:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                />
                <button
                  type="button"
                  onClick={() => handleRemove(q.id)}
                  aria-label={`Remove question ${idx + 1}`}
                  className="min-h-9 shrink-0 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

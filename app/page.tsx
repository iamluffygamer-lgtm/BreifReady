'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { BriefEditor } from '@/components/BriefEditor';
import { ClarityScore } from '@/components/ClarityScore';
import { QuestionList } from '@/components/QuestionList';
import { RequestPane } from '@/components/RequestPane';
import { ReviewList } from '@/components/ReviewList';
import { buildBrief } from '@/lib/brief';
import { recomputeReviewFromItems } from '@/lib/merge';
import { mergeReviewsWithReply, resolveReplyConflict, type ReplyConflict } from '@/lib/reply';
import { BAKERY_SAMPLE_TEXT, BAKERY_SAVED_EXAMPLE } from '@/lib/saved-example';
import type { Item, Review, Status } from '@/lib/types';

export default function HomePage() {
  const [requestInput, setRequestInput] = useState('');
  const [reviewedText, setReviewedText] = useState('');
  const [replyInput, setReplyInput] = useState('');
  const [reviewedReplyText, setReviewedReplyText] = useState('');
  const [maskPiiBeforeSend, setMaskPiiBeforeSend] = useState(true);
  const [review, setReview] = useState<Review | null>(null);
  const [conflicts, setConflicts] = useState<ReplyConflict[]>([]);
  const [resolvedFromReplyCount, setResolvedFromReplyCount] = useState(0);
  const [isSavedExample, setIsSavedExample] = useState(false);
  const [modelName, setModelName] = useState('claude-3-5-haiku-latest');
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingReply, setIsCheckingReply] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [replyErrorMsg, setReplyErrorMsg] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [selectedQuote, setSelectedQuote] = useState<string | null>(null);
  const [selectedFromReply, setSelectedFromReply] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const brief = useMemo(() => {
    if (!review) return null;
    return buildBrief(review.items, review.decisions);
  }, [review]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setReplyErrorMsg(null);

    const trimmed = requestInput.trim();
    if (!trimmed) {
      setErrorMsg('Please paste a client request before reviewing.');
      return;
    }

    if (requestInput.length > 4000) {
      setErrorMsg('Request exceeds the 4000-character limit.');
      return;
    }

    setIsLoading(true);
    setSelectedItemId(null);
    setSelectedQuote(null);
    setSelectedFromReply(false);
    setIsSavedExample(false);
    setConflicts([]);
    setResolvedFromReplyCount(0);
    setReviewedReplyText('');
    setReplyInput('');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16_000);

    try {
      const response = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request: requestInput,
          mask: maskPiiBeforeSend,
        }),
        signal: controller.signal,
      });

      const headerModel = response.headers.get('X-BriefReady-Model');
      if (headerModel) {
        setModelName(headerModel);
      }

      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(data.error ?? 'Could not review this request.');
        return;
      }

      const nextReview = data as Review;
      setReview(nextReview);
      setReviewedText(requestInput);
      setLiveAnnouncement(
        `Review complete. ${nextReview.clarity.confirmed} of 8 decisions confirmed.`,
      );
    } catch {
      if (requestInput.trim() === BAKERY_SAMPLE_TEXT) {
        setReview(BAKERY_SAVED_EXAMPLE);
        setReviewedText(BAKERY_SAMPLE_TEXT);
        setIsSavedExample(true);
        setLiveAnnouncement('API unreachable. Showing saved example for the bakery request.');
      } else {
        setErrorMsg('Network error while checking the request. Please try again.');
      }
    } finally {
      clearTimeout(timer);
      setIsLoading(false);
    }
  }

  async function handleApplyReply(e: FormEvent) {
    e.preventDefault();
    if (!review) return;
    setReplyErrorMsg(null);

    const trimmedReply = replyInput.trim();
    if (!trimmedReply) {
      setReplyErrorMsg('Please paste the client reply before checking.');
      return;
    }

    if (replyInput.length > 4000) {
      setReplyErrorMsg('Client reply exceeds the 4000-character limit.');
      return;
    }

    setIsCheckingReply(true);
    try {
      const response = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request: replyInput,
          mask: maskPiiBeforeSend,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setReplyErrorMsg(data.error ?? 'Could not check the client reply.');
        return;
      }

      const replyReview = data as Review;
      const merged = mergeReviewsWithReply(review, replyReview);
      setReview(merged.review);
      setConflicts(merged.conflicts);
      setResolvedFromReplyCount(merged.resolvedDecisions.length);
      setReviewedReplyText(replyInput);
      setLiveAnnouncement(
        `Checked client reply. ${merged.resolvedDecisions.length} open fields resolved. Clarity score is now ${merged.review.clarity.confirmed} of 8.`,
      );
    } catch {
      setReplyErrorMsg('Network error while checking client reply. Please try again.');
    } finally {
      setIsCheckingReply(false);
    }
  }

  function handleResolveConflict(conflictId: string, choice: 'keep-original' | 'use-reply') {
    if (!review) return;
    const next = resolveReplyConflict(
      { review, conflicts, resolvedDecisions: [] },
      conflictId,
      choice,
    );
    setReview(next.review);
    setConflicts(next.conflicts);
    setLiveAnnouncement(
      `Conflict resolved (${choice === 'use-reply' ? 'used client reply' : 'kept original'}).`,
    );
  }

  function handleUseSample() {
    setRequestInput(BAKERY_SAMPLE_TEXT);
    setErrorMsg(null);
  }

  function handleShowSavedExample() {
    setRequestInput(BAKERY_SAMPLE_TEXT);
    setReviewedText(BAKERY_SAMPLE_TEXT);
    setReview(BAKERY_SAVED_EXAMPLE);
    setIsSavedExample(true);
    setErrorMsg(null);
    setReplyErrorMsg(null);
    setConflicts([]);
    setResolvedFromReplyCount(0);
    setReviewedReplyText('');
    setReplyInput('');
    setSelectedItemId(null);
    setSelectedQuote(null);
    setSelectedFromReply(false);
    setLiveAnnouncement('Loaded saved example for the bakery request.');
  }

  function handleSelectQuote(item: Item) {
    setSelectedItemId(item.id);
    if (item.status !== 'MISSING' && item.quote) {
      setSelectedQuote(item.quote);
      setSelectedFromReply(Boolean(item.note?.includes('From client reply')));
      setLiveAnnouncement(`Highlighted quote: ${item.quote}`);
    } else {
      setSelectedQuote(null);
      setSelectedFromReply(false);
      setLiveAnnouncement(`No quote for missing item: ${item.label}`);
    }
  }

  function handleStatusChange(itemId: string, nextStatus: Status) {
    if (!review) return;
    const updatedItems: Item[] = review.items.map((item) => {
      if (item.id !== itemId) return item;
      if (nextStatus === 'MISSING') {
        return {
          ...item,
          status: nextStatus,
          quote: null,
          source: 'user',
        };
      }
      return {
        ...item,
        status: nextStatus,
        quote: item.quote ?? 'User marked',
        source: 'user',
      };
    });

    const recomputed = recomputeReviewFromItems(
      updatedItems,
      review.vague,
      review.mode,
      review.warnings,
    );
    setReview(recomputed);
    setLiveAnnouncement(
      `Updated status to ${nextStatus}. Clarity score is now ${recomputed.clarity.confirmed} of 8.`,
    );
  }

  return (
    <>
      <a
        href="#main-content"
        className="visually-hidden fixed top-2 left-2 z-50 rounded bg-slate-900 px-3 py-2 text-sm font-medium text-white"
      >
        Skip to main content
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-950">BriefReady</h1>
            <p className="text-xs text-slate-700">
              Turn vague client requests into quote-checked briefs and polite questions.
            </p>
          </div>
          <p className="text-xs text-slate-700">
            Model: <span className="font-mono font-medium">{modelName}</span> · Results can be
            wrong
          </p>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6"
      >
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label htmlFor="request-input" className="text-sm font-semibold text-slate-900">
                Paste client request
              </label>
              <span className="text-xs text-slate-700">
                {requestInput.length} / 4000 characters
              </span>
            </div>

            <textarea
              id="request-input"
              name="request"
              rows={5}
              maxLength={4000}
              value={requestInput}
              onChange={(e) => {
                setRequestInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Paste one client email, WhatsApp message, or DM here..."
              className="w-full rounded-md border border-slate-300 bg-white p-3 text-base text-slate-900 placeholder:text-slate-600 sm:text-sm"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <input
                  id="mask-pii"
                  type="checkbox"
                  checked={maskPiiBeforeSend}
                  onChange={(e) => setMaskPiiBeforeSend(e.target.checked)}
                  className="h-5 w-5 rounded border-slate-400 accent-slate-900"
                />
                <label htmlFor="mask-pii" className="text-sm text-slate-800">
                  Mask phone numbers and emails before sending
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleUseSample}
                  className="min-h-10 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50"
                >
                  Use sample
                </button>
                <button
                  type="button"
                  onClick={handleShowSavedExample}
                  className="min-h-10 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  Saved example
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="min-h-10 rounded-md bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoading ? 'Reviewing…' : 'Review'}
                </button>
              </div>
            </div>
          </form>

          {isLoading && (
            <div
              role="status"
              className="mt-3 rounded border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800"
            >
              Checking wording, verifying quotes, and building brief…
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mt-3 rounded border border-rose-300 bg-rose-50 p-3 text-sm font-medium text-rose-950"
            >
              {errorMsg}
            </div>
          )}
        </section>

        {!review && !isLoading && (
          <section className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center">
            <h2 className="text-base font-semibold text-slate-900">Ready in under a minute</h2>
            <p className="mx-auto mt-1 max-w-xl text-sm text-slate-700">
              Paste a client message above or click <strong>Use sample</strong> to check all 8 key
              decisions against exact quotes. Nothing is guessed — unconfirmed details stay{' '}
              <strong>To be confirmed</strong>.
            </p>
          </section>
        )}

        {review && brief && (
          <>
            {isSavedExample && (
              <div
                role="status"
                className="rounded-lg border border-sky-300 bg-sky-50 p-3.5 text-sm font-semibold text-sky-950"
              >
                Saved example — offline cached demo result for the bakery request.
              </div>
            )}

            {review.mode === 'rules-only' && (
              <div
                role="status"
                className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm font-medium text-amber-950"
              >
                Rules-only mode active
                {review.warnings.length > 0 ? `: ${review.warnings.join(' · ')}` : '.'}
              </div>
            )}

            <ClarityScore clarity={review.clarity} decisions={review.decisions} />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <RequestPane
                requestText={reviewedText}
                replyText={reviewedReplyText}
                vagueSpans={review.vague}
                selectedQuote={selectedQuote}
                selectedFromReply={selectedFromReply}
              />
              <ReviewList
                items={review.items}
                selectedItemId={selectedItemId}
                onSelectQuote={handleSelectQuote}
                onStatusChange={handleStatusChange}
                liveAnnouncement={liveAnnouncement}
              />
            </div>

            <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
              <h2 className="text-base font-semibold text-slate-900">Paste client reply</h2>
              <p className="mt-1 text-xs text-slate-700">
                When your client answers your follow-up questions, paste their reply here. Confirmed
                decisions are never overwritten silently; contradictions appear as conflicts below.
              </p>

              <form onSubmit={handleApplyReply} className="mt-3 space-y-3" noValidate>
                <label htmlFor="reply-input" className="sr-only">
                  Client reply message
                </label>
                <textarea
                  id="reply-input"
                  name="reply"
                  rows={3}
                  maxLength={4000}
                  value={replyInput}
                  onChange={(e) => {
                    setReplyInput(e.target.value);
                    if (replyErrorMsg) setReplyErrorMsg(null);
                  }}
                  placeholder="Paste the client’s follow-up reply here..."
                  className="w-full rounded-md border border-slate-300 bg-white p-3 text-base text-slate-900 placeholder:text-slate-600 sm:text-sm"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-700">
                    {resolvedFromReplyCount > 0
                      ? `${resolvedFromReplyCount} open ${resolvedFromReplyCount === 1 ? 'decision' : 'decisions'} resolved from reply.`
                      : 'Reply quotes are verified against the reply text.'}
                  </span>
                  <button
                    type="submit"
                    disabled={isCheckingReply}
                    className="min-h-10 rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isCheckingReply ? 'Checking reply…' : 'Update brief from reply'}
                  </button>
                </div>
              </form>

              {replyErrorMsg && (
                <div
                  role="alert"
                  className="mt-3 rounded border border-rose-300 bg-rose-50 p-3 text-sm font-medium text-rose-950"
                >
                  {replyErrorMsg}
                </div>
              )}

              {conflicts.length > 0 && (
                <div className="mt-4 space-y-2.5 rounded border border-amber-300 bg-amber-50 p-3">
                  <h3 className="text-sm font-semibold text-amber-950">
                    Conflicts to resolve ({conflicts.length})
                  </h3>
                  {conflicts.map((conflict) => (
                    <div
                      key={conflict.id}
                      className="rounded border border-amber-200 bg-white p-3 text-xs text-slate-900"
                    >
                      <p className="font-semibold uppercase text-slate-700">{conflict.decision}</p>
                      <p className="mt-1">
                        <strong>Original:</strong> “{conflict.existingItem.quote}”
                      </p>
                      <p className="mt-1">
                        <strong>Reply:</strong> “{conflict.replyItem.quote}”
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleResolveConflict(conflict.id, 'keep-original')}
                          className="min-h-9 rounded border border-slate-300 bg-white px-3 py-1 font-medium text-slate-900 hover:bg-slate-50"
                        >
                          Keep original
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveConflict(conflict.id, 'use-reply')}
                          className="min-h-9 rounded bg-slate-900 px-3 py-1 font-medium text-white hover:bg-slate-800"
                        >
                          Use reply
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <div className="rounded-lg border border-slate-300 bg-slate-100 px-4 py-2.5 text-center text-sm font-medium text-slate-900">
              Check before sending to your client.
            </div>

            <BriefEditor generatedBrief={brief} />

            <QuestionList questions={review.questions} />
          </>
        )}
      </main>
    </>
  );
}

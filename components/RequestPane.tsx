'use client';

import { useEffect, useRef } from 'react';
import type { VagueSpan } from '@/lib/types';
import { findQuoteRange } from '@/lib/verify/quote';

type RequestPaneProps = {
  requestText: string;
  replyText?: string;
  vagueSpans: VagueSpan[];
  selectedQuote: string | null;
  selectedFromReply?: boolean;
};

type Segment = {
  text: string;
  isVague: boolean;
  isSelectedQuote: boolean;
};

function buildSegments(
  text: string,
  vagueSpans: VagueSpan[],
  quoteRange: { start: number; end: number } | null,
): Segment[] {
  if (!text) return [];

  const boundaries = new Set<number>([0, text.length]);
  for (const span of vagueSpans) {
    if (span.start >= 0 && span.end <= text.length && span.start < span.end) {
      boundaries.add(span.start);
      boundaries.add(span.end);
    }
  }
  if (quoteRange && quoteRange.start < quoteRange.end) {
    boundaries.add(quoteRange.start);
    boundaries.add(quoteRange.end);
  }

  const points = [...boundaries].sort((a, b) => a - b);
  const segments: Segment[] = [];

  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i]!;
    const end = points[i + 1]!;
    if (start >= end) continue;

    const isVague = vagueSpans.some((v) => start >= v.start && end <= v.end);
    const isSelectedQuote =
      quoteRange !== null && start >= quoteRange.start && end <= quoteRange.end;

    segments.push({
      text: text.slice(start, end),
      isVague,
      isSelectedQuote,
    });
  }

  return segments;
}

export function RequestPane({
  requestText,
  replyText = '',
  vagueSpans,
  selectedQuote,
  selectedFromReply = false,
}: RequestPaneProps) {
  const selectedRef = useRef<HTMLElement | null>(null);
  const requestQuoteRange =
    selectedQuote && !selectedFromReply ? findQuoteRange(requestText, selectedQuote) : null;
  const replyQuoteRange =
    selectedQuote && selectedFromReply && replyText
      ? findQuoteRange(replyText, selectedQuote)
      : null;

  const requestSegments = buildSegments(requestText, vagueSpans, requestQuoteRange);
  const replySegments = replyText ? buildSegments(replyText, [], replyQuoteRange) : [];

  useEffect(() => {
    if (selectedQuote && selectedRef.current) {
      selectedRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [selectedQuote, selectedFromReply]);

  let attachedRef = false;

  const renderSegments = (segments: Segment[]) =>
    segments.map((seg, idx) => {
      if (seg.isSelectedQuote) {
        const shouldAttach = !attachedRef;
        attachedRef = true;
        return (
          <mark
            key={idx}
            ref={shouldAttach ? selectedRef : undefined}
            className="rounded bg-sky-200 px-0.5 font-medium text-slate-950 ring-2 ring-sky-700"
          >
            {seg.text}
          </mark>
        );
      }

      if (seg.isVague) {
        return (
          <mark
            key={idx}
            className="rounded bg-amber-100 px-0.5 text-amber-950 underline decoration-amber-700 decoration-wavy underline-offset-2"
          >
            {seg.text}
          </mark>
        );
      }

      return <span key={idx}>{seg.text}</span>;
    });

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">Original Client Request</h2>
        <span className="text-xs font-medium text-slate-700">
          {vagueSpans.length} vague {vagueSpans.length === 1 ? 'phrase' : 'phrases'} flagged
        </span>
      </div>

      <p className="mt-1 text-xs text-slate-700">
        Vague wording is underlined in amber. Click or press Enter on any item on the right to
        highlight its source quote.
      </p>

      <div
        className="mt-3 max-h-80 overflow-y-auto rounded border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-slate-900"
        tabIndex={0}
        aria-label="Read-only client request with highlighted vague words"
      >
        {renderSegments(requestSegments)}
      </div>

      {replyText && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-slate-900">Client Reply</h3>
          <div
            className="mt-2 max-h-56 overflow-y-auto rounded border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-slate-900"
            tabIndex={0}
            aria-label="Read-only client reply text"
          >
            {renderSegments(replySegments)}
          </div>
        </div>
      )}
    </section>
  );
}

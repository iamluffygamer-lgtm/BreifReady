import { z } from 'zod';
import { extractItems, getConfiguredModel, isAiDisabled, type ExtractOptions } from '@/lib/ai/extract';
import { buildReview } from '@/lib/merge';
import { maskPii, unmask } from '@/lib/rules/pii';
import type { Item } from '@/lib/types';

const MAX_REQUEST_LENGTH = 4000;

const ReviewRequestSchema = z.object({
  request: z.string({ required_error: 'Request text is required.' }),
  mask: z.boolean().optional(),
});

function unmaskAiItems(items: Item[], map: Record<string, string>): Item[] {
  if (Object.keys(map).length === 0) {
    return items;
  }
  return items.map((item) => ({
    ...item,
    label: unmask(item.label, map),
    quote: item.quote !== null ? unmask(item.quote, map) : null,
    ...(item.note !== undefined ? { note: unmask(item.note, map) } : {}),
  }));
}

export async function handleReviewPost(
  body: unknown,
  extractOptions?: ExtractOptions,
): Promise<{ status: number; json: unknown; model: string }> {
  const model = extractOptions?.model ?? getConfiguredModel();
  const parsed = ReviewRequestSchema.safeParse(body);

  if (!parsed.success) {
    return {
      status: 400,
      json: { error: 'Request must be a JSON object with a "request" string.' },
      model,
    };
  }

  const rawRequest = parsed.data.request;
  if (rawRequest.trim().length === 0) {
    return {
      status: 400,
      json: { error: 'Request cannot be empty.' },
      model,
    };
  }

  if (rawRequest.length > MAX_REQUEST_LENGTH) {
    return {
      status: 400,
      json: { error: `Request exceeds the ${MAX_REQUEST_LENGTH}-character limit.` },
      model,
    };
  }

  const shouldMask = parsed.data.mask === true;
  const { masked, map } = shouldMask ? maskPii(rawRequest) : { masked: rawRequest, map: {} };

  if (isAiDisabled()) {
    const review = buildReview(rawRequest, null, 'rules-only', [
      'AI disabled, showing rules-only review',
    ]);
    return { status: 200, json: review, model };
  }

  const aiRaw = await extractItems(masked, extractOptions);
  if (aiRaw === null) {
    const review = buildReview(rawRequest, null, 'rules-only', [
      'AI unavailable, showing rules-only review',
    ]);
    return { status: 200, json: review, model };
  }

  const unmaskedAiItems = shouldMask ? unmaskAiItems(aiRaw, map) : aiRaw;
  const review = buildReview(rawRequest, unmaskedAiItems, 'ai+rules', []);
  return { status: 200, json: review, model };
}

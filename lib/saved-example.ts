import { buildReview } from './merge';
import type { Review } from './types';

export const BAKERY_SAMPLE_TEXT =
  'Hi! We need a modern website for our bakery, something simple and clean. Should have our menu and a way for people to order cakes. Can you get it done ASAP? Budget is flexible. We’ll send photos later.';

export const BAKERY_SAVED_EXAMPLE: Review = buildReview(
  BAKERY_SAMPLE_TEXT,
  [
    {
      id: 'saved-ai-purpose',
      decision: 'purpose',
      status: 'CONFIRMED',
      label: 'Bakery website',
      quote: 'website for our bakery',
      source: 'ai',
    },
    {
      id: 'saved-ai-menu',
      decision: 'features',
      status: 'CONFIRMED',
      label: 'Display bakery menu',
      quote: 'our menu',
      source: 'ai',
    },
    {
      id: 'saved-ai-order',
      decision: 'features',
      status: 'UNCLEAR',
      label: 'Cake ordering (checkout vs inquiry form unclear)',
      quote: 'a way for people to order cakes',
      source: 'ai',
    },
  ],
  'ai+rules',
  ['Saved example shown (live API unavailable or slow).'],
);

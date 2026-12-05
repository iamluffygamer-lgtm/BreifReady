# BriefReady

A one-page tool for freelancers to turn vague client requests into verified, structured project briefs and polite clarification questions — without guessing.

## Stack & Disclosure

- **Framework:** Next.js (App Router), React, TypeScript (strict mode)
- **Styling:** Tailwind CSS
- **Validation:** Zod
- **AI SDK:** `@anthropic-ai/sdk` (server-side only, optional with full rules-only fallback)
- **Testing & Eval:** Vitest, `tsx`
- **Fonts:** System UI / Inter / Geist (via `next/font` or system stack)
- **AI Tools Used:** Built with AI coding assistance following the team `-0Degree` Prompt Pack; runtime AI extraction uses Anthropic Claude (`ANTHROPIC_MODEL`) strictly as an untrusted draft generator verified by deterministic TypeScript rules.

## Getting Started

1. Copy `.env.example` to `.env.local` and optionally set `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` (if omitted, BriefReady runs in `rules-only` mode).
2. Install dependencies: `npm install`
3. Run development server: `npm run dev`
4. Run tests: `npm test`
5. Run evaluation harness: `npm run eval`

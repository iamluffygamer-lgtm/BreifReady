# BriefReady Evaluation Results

Run date: 2026-12-05T09:13:02.235Z
Fixtures evaluated: 16 (0 real, 16 self-written)

## Summary Metrics (Rules-Only Mode)

| Metric | Result | Target |
| --- | --- | --- |
| CONFIRMED items with verified quote | 100.0% (66/66) | 100% |
| AI items caught & downgraded by quote checker | 0 (N/A in rules-only) | tracked |
| Missing-decision recall | 100.0% (52/52) | >= 80% |
| Exact-match accuracy vs hand labels | 97.7% (125/128) | reported |
| Vague words flagged in rules-only mode | 7/7 fixtures with vague words | 100% |
| Missing decisions flagged in rules-only mode | 15/15 fixtures with missing decisions | 100% |

## Summary Metrics (AI + Rules Mode)

> [!NOTE]
> Live AI mode (`ai+rules`) was skipped during this run because `ANTHROPIC_API_KEY` is not set in the environment. Set `ANTHROPIC_API_KEY` and re-run `npm run eval` to populate live AI metrics.

## Client Reply Loop Evaluation (Rules-Only)

Open fields resolved correctly: **8/8** (100.0%)

| Case | Open Fields Resolved | Conflicts | Clarity Change |
| --- | --- | --- | --- |
| reply-1-bakery | 4/4 | 0 (ok) | 1/8 -> 5/8 |
| reply-2-still-vague | 0/0 | 0 (ok) | 1/8 -> 1/8 |
| reply-3-contradiction | 0/0 | 2 (ok) | 3/8 -> 3/8 |
| reply-4-content-done | 2/2 | 0 (ok) | 1/8 -> 3/8 |
| reply-5-hosting | 2/2 | 0 (ok) | 1/8 -> 3/8 |

## Per-Fixture Breakdown

| Fixture ID | Source | Rules Clarity | Rules Exact Match | Vague Hits | AI + Rules |
| --- | --- | --- | --- | --- | --- |
| 01-bakery | self-written | 1/8 | 8/8 | 5 | skipped (no API key) |
| 02-dental-clinic | self-written | 6/8 | 8/8 | 0 | skipped (no API key) |
| 03-portfolio-vague | self-written | 2/8 | 8/8 | 4 | skipped (no API key) |
| 04-ecommerce-boutique | self-written | 2/8 | 8/8 | 0 | skipped (no API key) |
| 05-fitness-app | self-written | 3/8 | 8/8 | 0 | skipped (no API key) |
| 06-tutoring-app | self-written | 2/8 | 8/8 | 1 | skipped (no API key) |
| 07-saas-dashboard | self-written | 4/8 | 8/8 | 0 | skipped (no API key) |
| 08-coffee-logo | self-written | 3/8 | 8/8 | 2 | skipped (no API key) |
| 09-tech-startup-logo | self-written | 1/8 | 7/8 | 4 | skipped (no API key) |
| 10-product-launch-video | self-written | 4/8 | 7/8 | 0 | skipped (no API key) |
| 11-wedding-reel-video | self-written | 1/8 | 8/8 | 4 | skipped (no API key) |
| 12-hackathon-event-page | self-written | 6/8 | 8/8 | 0 | skipped (no API key) |
| 13-conference-event | self-written | 4/8 | 8/8 | 0 | skipped (no API key) |
| 14-restaurant-site | self-written | 4/8 | 8/8 | 1 | skipped (no API key) |
| 15-yoga-studio-app | self-written | 1/8 | 8/8 | 0 | skipped (no API key) |
| 16-nonprofit-redesign | self-written | 7/8 | 7/8 | 0 | skipped (no API key) |

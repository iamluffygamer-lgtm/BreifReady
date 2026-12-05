import fs from 'node:fs';
import path from 'node:path';
import { extractItems, isAiDisabled } from '../lib/ai/extract';
import { buildReview } from '../lib/merge';
import { mergeClientReply } from '../lib/reply';
import { DECISION_KEYS } from '../lib/schema';
import type { DecisionKey, Review, Status } from '../lib/types';
import { quoteFound } from '../lib/verify/quote';

type Fixture = {
  id: string;
  source: 'real' | 'self-written';
  text: string;
  expected: {
    decisions: Record<DecisionKey, Status>;
  };
};

type EvalStats = {
  confirmedTotal: number;
  confirmedVerified: number;
  aiQuoteDowngrades: number;
  expectedMissing: number;
  recalledMissing: number;
  totalDecisions: number;
  exactMatches: number;
  vagueFixturesWithHits: number;
  vagueFixturesExpected: number;
  missingFixturesWithHits: number;
  missingFixturesExpected: number;
};

function loadFixtures(): Fixture[] {
  const dir = path.resolve(process.cwd(), 'fixtures/requests');
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort();

  return files.map((file) => {
    const raw = fs.readFileSync(path.join(dir, file), 'utf-8');
    return JSON.parse(raw) as Fixture;
  });
}

function emptyStats(): EvalStats {
  return {
    confirmedTotal: 0,
    confirmedVerified: 0,
    aiQuoteDowngrades: 0,
    expectedMissing: 0,
    recalledMissing: 0,
    totalDecisions: 0,
    exactMatches: 0,
    vagueFixturesWithHits: 0,
    vagueFixturesExpected: 0,
    missingFixturesWithHits: 0,
    missingFixturesExpected: 0,
  };
}

function recordFixtureMetrics(stats: EvalStats, fixture: Fixture, review: Review) {
  for (const item of review.items) {
    if (item.status === 'CONFIRMED') {
      stats.confirmedTotal += 1;
      if (quoteFound(fixture.text, item.quote)) {
        stats.confirmedVerified += 1;
      }
    }
    if (item.source === 'ai' && item.note === 'Quote not found') {
      stats.aiQuoteDowngrades += 1;
    }
  }

  let hasExpectedMissing = false;
  let hasFlaggedMissing = false;

  for (const key of DECISION_KEYS) {
    const expected = fixture.expected.decisions[key];
    const actual = review.decisions[key];
    stats.totalDecisions += 1;

    if (actual === expected) {
      stats.exactMatches += 1;
    }
    if (expected === 'MISSING') {
      hasExpectedMissing = true;
      stats.expectedMissing += 1;
      if (actual === 'MISSING') {
        stats.recalledMissing += 1;
      }
    }
    if (actual === 'MISSING') {
      hasFlaggedMissing = true;
    }
  }

  if (hasExpectedMissing) {
    stats.missingFixturesExpected += 1;
    if (hasFlaggedMissing) {
      stats.missingFixturesWithHits += 1;
    }
  }

  const hasVagueWordInText = /\b(modern|simple|clean|asap|quickly|soon|nice|user-friendly|flexible|professional|beautiful|minimal|a few|some|etc|whenever)\b/i.test(
    fixture.text,
  );
  if (hasVagueWordInText) {
    stats.vagueFixturesExpected += 1;
    if (review.vague.length > 0) {
      stats.vagueFixturesWithHits += 1;
    }
  }
}

function pct(num: number, den: number): string {
  if (den === 0) return 'N/A';
  return `${((num / den) * 100).toFixed(1)}%`;
}

async function main() {
  const fixtures = loadFixtures();
  const hasApiKey = Boolean(process.env.ANTHROPIC_API_KEY?.trim()) && !isAiDisabled();

  const rulesStats = emptyStats();
  const aiStats = emptyStats();

  const rows: string[] = [];

  for (const fixture of fixtures) {
    const rulesReview = buildReview(fixture.text, null, 'rules-only');
    recordFixtureMetrics(rulesStats, fixture, rulesReview);

    const rulesMatches = DECISION_KEYS.filter(
      (k) => rulesReview.decisions[k] === fixture.expected.decisions[k],
    ).length;

    let aiCell = 'skipped (no API key)';
    if (hasApiKey) {
      const aiItems = await extractItems(fixture.text);
      const aiReview = buildReview(
        fixture.text,
        aiItems,
        aiItems === null ? 'rules-only' : 'ai+rules',
      );
      recordFixtureMetrics(aiStats, fixture, aiReview);
      const aiMatches = DECISION_KEYS.filter(
        (k) => aiReview.decisions[k] === fixture.expected.decisions[k],
      ).length;
      aiCell = `${aiReview.clarity.confirmed}/8 (${aiMatches}/8 match, ${aiReview.mode})`;
    }

    rows.push(
      `| ${fixture.id} | ${fixture.source} | ${rulesReview.clarity.confirmed}/8 | ${rulesMatches}/8 | ${rulesReview.vague.length} | ${aiCell} |`,
    );
  }

  const lines: string[] = [
    '# BriefReady Evaluation Results',
    '',
    `Run date: ${new Date().toISOString()}`,
    `Fixtures evaluated: ${fixtures.length} (${fixtures.filter((f) => f.source === 'real').length} real, ${fixtures.filter((f) => f.source === 'self-written').length} self-written)`,
    '',
    '## Summary Metrics (Rules-Only Mode)',
    '',
    `| Metric | Result | Target |`,
    `| --- | --- | --- |`,
    `| CONFIRMED items with verified quote | ${pct(rulesStats.confirmedVerified, rulesStats.confirmedTotal)} (${rulesStats.confirmedVerified}/${rulesStats.confirmedTotal}) | 100% |`,
    `| AI items caught & downgraded by quote checker | ${rulesStats.aiQuoteDowngrades} (N/A in rules-only) | tracked |`,
    `| Missing-decision recall | ${pct(rulesStats.recalledMissing, rulesStats.expectedMissing)} (${rulesStats.recalledMissing}/${rulesStats.expectedMissing}) | >= 80% |`,
    `| Exact-match accuracy vs hand labels | ${pct(rulesStats.exactMatches, rulesStats.totalDecisions)} (${rulesStats.exactMatches}/${rulesStats.totalDecisions}) | reported |`,
    `| Vague words flagged in rules-only mode | ${rulesStats.vagueFixturesWithHits}/${rulesStats.vagueFixturesExpected} fixtures with vague words | 100% |`,
    `| Missing decisions flagged in rules-only mode | ${rulesStats.missingFixturesWithHits}/${rulesStats.missingFixturesExpected} fixtures with missing decisions | 100% |`,
    '',
    '## Summary Metrics (AI + Rules Mode)',
    '',
    hasApiKey
      ? [
          `| Metric | Result | Target |`,
          `| --- | --- | --- |`,
          `| CONFIRMED items with verified quote | ${pct(aiStats.confirmedVerified, aiStats.confirmedTotal)} (${aiStats.confirmedVerified}/${aiStats.confirmedTotal}) | 100% |`,
          `| AI items caught & downgraded by quote checker | ${aiStats.aiQuoteDowngrades} | tracked |`,
          `| Missing-decision recall | ${pct(aiStats.recalledMissing, aiStats.expectedMissing)} (${aiStats.recalledMissing}/${aiStats.expectedMissing}) | >= 80% |`,
          `| Exact-match accuracy vs hand labels | ${pct(aiStats.exactMatches, aiStats.totalDecisions)} (${aiStats.exactMatches}/${aiStats.totalDecisions}) | reported |`,
        ].join('\n')
      : '> [!NOTE]\n> Live AI mode (`ai+rules`) was skipped during this run because `ANTHROPIC_API_KEY` is not set in the environment. Set `ANTHROPIC_API_KEY` and re-run `npm run eval` to populate live AI metrics.',
    '',
    '## Client Reply Loop Evaluation (Rules-Only)',
    '',
    ...(() => {
      const replyCases: Array<{
        id: string;
        request: string;
        reply: string;
        expectedResolved: DecisionKey[];
        expectedConflict: boolean;
      }> = [
        {
          id: 'reply-1-bakery',
          request:
            'Hi! We need a modern website for our bakery, something simple and clean. Should have our menu and a way for people to order cakes. Can you get it done ASAP? Budget is flexible. We’ll send photos later.',
          reply: 'We need 4 pages. Launch by 25 April. Budget is $1,500. Hosted on Vercel.',
          expectedResolved: ['pages', 'deadline', 'budget', 'hosting_domain'],
          expectedConflict: false,
        },
        {
          id: 'reply-2-still-vague',
          request: 'Need a website for our dental clinic. ASAP please.',
          reply: 'Launch next week, budget is flexible.',
          expectedResolved: [],
          expectedConflict: false,
        },
        {
          id: 'reply-3-contradiction',
          request: 'Need a website for our salon by 15 March with budget $2,000.',
          reply: 'Actually launch by 2 April and budget is $1,200.',
          expectedResolved: [],
          expectedConflict: true,
        },
        {
          id: 'reply-4-content-done',
          request: 'Need a landing page for our workshop.',
          reply: 'We will provide all copy and photos. Works on mobile once we approve.',
          expectedResolved: ['content_owner', 'done_criteria'],
          expectedConflict: false,
        },
        {
          id: 'reply-5-hosting',
          request: 'Need an event page for our music night.',
          reply: 'Hosted on Netlify. Budget is $800.',
          expectedResolved: ['hosting_domain', 'budget'],
          expectedConflict: false,
        },
      ];

      let expectedOpenResolved = 0;
      let actualOpenResolved = 0;
      const replyRows: string[] = [];

      for (const rc of replyCases) {
        const init = buildReview(rc.request, null, 'rules-only');
        const merged = mergeClientReply(init, rc.reply, null, 'rules-only');
        expectedOpenResolved += rc.expectedResolved.length;
        const matched = rc.expectedResolved.filter((k) => merged.resolvedDecisions.includes(k));
        actualOpenResolved += matched.length;
        const conflictOk = (merged.conflicts.length > 0) === rc.expectedConflict;
        replyRows.push(
          `| ${rc.id} | ${matched.length}/${rc.expectedResolved.length} | ${merged.conflicts.length} (${conflictOk ? 'ok' : 'mismatch'}) | ${init.clarity.confirmed}/8 -> ${merged.review.clarity.confirmed}/8 |`,
        );
      }

      return [
        `Open fields resolved correctly: **${actualOpenResolved}/${expectedOpenResolved}** (${pct(actualOpenResolved, expectedOpenResolved)})`,
        '',
        '| Case | Open Fields Resolved | Conflicts | Clarity Change |',
        '| --- | --- | --- | --- |',
        ...replyRows,
        '',
      ];
    })(),
    '## Per-Fixture Breakdown',
    '',
    '| Fixture ID | Source | Rules Clarity | Rules Exact Match | Vague Hits | AI + Rules |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ];

  const report = lines.join('\n');
  fs.writeFileSync(path.resolve(process.cwd(), 'eval-results.md'), report, 'utf-8');
  console.log(report);
}

main().catch((err) => {
  console.error('Eval failed:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});

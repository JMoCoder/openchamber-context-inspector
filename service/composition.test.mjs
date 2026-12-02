import assert from 'node:assert/strict';
import test from 'node:test';
import { composeContext } from './composition.mjs';

// Static estimates that add up to 40,088, as in the reported session.
const staticInfo = {
  mcpTotalTokens: 19_700,
  nativeToolsTokens: 7_200,
  skillsTokens: 6_400,
  harnessTokens: 5_350,
  rulesTokens: 1_438,
  staticBaselineTokens: 40_088,
};

// The first step of that session: "只回复收到", answered with one word.
const firstStepTokens = { input: 2, output: 4, reasoning: 78, cache: { read: 19_242, write: 39_319 } };
const firstTurn = { promptTokens: 58_563, priorTokens: 25 };
const rawEstimate = { userTokens: 25, assistantTokens: 1, toolTokens: 0 };

const tokensOf = (categories, id) => categories.find((c) => c.id === id)?.tokens;
const sum = (categories) => categories.reduce((acc, c) => acc + c.tokens, 0);

test('measures the baseline from the first step instead of the static estimate', () => {
  const { summary } = composeContext({ staticInfo, rawEstimate, lastTurnTokens: firstStepTokens, firstTurn });
  assert.equal(summary.totalTokens, 58_567);
  assert.equal(summary.staticBaselineTokens, 58_538);
  assert.equal(summary.baselineSource, 'measured');
  assert.equal(summary.estimatedBaselineTokens, 40_088);
  assert.equal(summary.dynamicTokens, 29);
});

test('shows the unattributed part of a measured baseline as its own category', () => {
  const { categories } = composeContext({ staticInfo, rawEstimate, lastTurnTokens: firstStepTokens, firstTurn });
  assert.equal(tokensOf(categories, 'mcp'), 19_700);
  assert.equal(tokensOf(categories, 'native'), 7_200);
  assert.equal(tokensOf(categories, 'skills'), 6_400);
  assert.equal(tokensOf(categories, 'sys_rules'), 6_788);
  assert.equal(tokensOf(categories, 'other_baseline'), 18_450);
  assert.equal(sum(categories), 58_567);
});

test('scales static estimates down when they exceed the measured baseline', () => {
  const small = { promptTokens: 20_044, priorTokens: 0 };
  const last = { input: 20_044, output: 0 };
  const { summary, categories } = composeContext({ staticInfo, rawEstimate, lastTurnTokens: last, firstTurn: small });
  assert.equal(summary.staticBaselineTokens, 20_044);
  assert.equal(tokensOf(categories, 'mcp'), 9_850);
  assert.equal(tokensOf(categories, 'native'), 3_600);
  assert.equal(tokensOf(categories, 'skills'), 3_200);
  assert.equal(tokensOf(categories, 'sys_rules'), 3_394);
  assert.equal(tokensOf(categories, 'other_baseline'), 0);
  assert.equal(sum(categories), 20_044);
});

test('splits the measured dynamic part by the local conversation estimates', () => {
  const last = { input: 0, output: 1_000, cache: { read: 59_538 } };
  const raw = { userTokens: 100, assistantTokens: 300, toolTokens: 600 };
  const { summary, categories } = composeContext({ staticInfo, rawEstimate: raw, lastTurnTokens: last, firstTurn });
  assert.equal(summary.dynamicTokens, 2_000);
  assert.equal(summary.userTokens, 200);
  assert.equal(summary.assistantTokens, 600);
  assert.equal(summary.toolTokens, 1_200);
  assert.equal(tokensOf(categories, 'conversation'), 800);
  assert.equal(tokensOf(categories, 'tools_io'), 1_200);
  assert.equal(sum(categories), 60_538);
});

test('never makes a category negative when rounding a small dynamic part', () => {
  const last = { input: 58_539 };
  const raw = { userTokens: 1, assistantTokens: 1, toolTokens: 0 };
  const { summary, categories } = composeContext({ staticInfo, rawEstimate: raw, lastTurnTokens: last, firstTurn });
  assert.equal(summary.dynamicTokens, 1);
  assert.ok(categories.every((c) => c.tokens >= 0), JSON.stringify(categories));
  assert.equal(sum(categories), 58_539);
});

test('puts the dynamic part in the conversation when nothing was estimated locally', () => {
  const last = { input: 58_638 };
  const raw = { userTokens: 0, assistantTokens: 0, toolTokens: 0 };
  const { summary, categories } = composeContext({ staticInfo, rawEstimate: raw, lastTurnTokens: last, firstTurn });
  assert.equal(summary.dynamicTokens, 100);
  assert.equal(tokensOf(categories, 'conversation'), 100);
  assert.equal(sum(categories), 58_638);
});

test('never shows a baseline larger than the measured window', () => {
  const last = { input: 30_000 };
  const { summary, categories } = composeContext({ staticInfo, rawEstimate, lastTurnTokens: last, firstTurn });
  assert.equal(summary.staticBaselineTokens, 30_000);
  assert.equal(summary.dynamicTokens, 0);
  assert.equal(tokensOf(categories, 'conversation'), 0);
  assert.equal(tokensOf(categories, 'tools_io'), 0);
  assert.equal(sum(categories), 30_000);
});

test('keeps the static and conversation estimates before any usage is recorded', () => {
  const { summary, categories } = composeContext({ staticInfo, rawEstimate, lastTurnTokens: null, firstTurn: null });
  assert.equal(summary.actualWindowTokens, 0);
  assert.equal(summary.baselineSource, 'estimated');
  assert.equal(summary.staticBaselineTokens, 40_088);
  assert.equal(summary.dynamicTokens, 26);
  assert.equal(summary.totalTokens, 40_114);
  assert.equal(tokensOf(categories, 'other_baseline'), 0);
  assert.equal(sum(categories), 40_114);
});

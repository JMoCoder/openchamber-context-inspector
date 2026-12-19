import assert from 'node:assert/strict';
import test from 'node:test';
import { dcpBlocks } from './dcp-blocks.mjs';

test('nested input includes the replaced summary even when the old block is inactive', () => {
  const [, block] = dcpBlocks({
    20: { blockId: 20, summaryTokens: 55_478, active: false },
    21: { blockId: 21, compressedTokens: 10_208, summaryTokens: 57_874, consumedBlockIds: [20] },
  });
  assert.equal(block.compressedTokens, 10_208);
  assert.equal(block.savedTokens, 7_812);
  assert.equal(block.beforeTokens, 65_686);
});

test('merging summaries counts each direct input once, excluding earlier generations', () => {
  const blocks = dcpBlocks({
    1: { blockId: 1, compressedTokens: 700, summaryTokens: 120 },
    2: { blockId: 2, compressedTokens: 500, summaryTokens: 200, consumedBlockIds: [1] },
    3: { blockId: 3, compressedTokens: 600, summaryTokens: 130 },
    4: { blockId: 4, compressedTokens: 90, summaryTokens: 350, consumedBlockIds: [2, 3, 2] },
  });
  assert.deepEqual(blocks.map(b => b.beforeTokens), [700, 620, 600, 420]);
  assert.deepEqual(blocks.map(b => b.savedTokens), [580, 420, 470, 70]);
});

test('growth and break-even remain distinct even with zero new tokens', () => {
  const blocks = dcpBlocks({
    1: { blockId: 1, compressedTokens: 800, summaryTokens: 830 },
    2: { blockId: 2, compressedTokens: 0, summaryTokens: 830, consumedBlockIds: [1] },
  });
  assert.deepEqual(blocks.map(b => b.savedTokens), [-30, 0]);
});

test('incomplete counts or links only suppress the affected estimates', () => {
  const blocks = dcpBlocks({
    1: { blockId: 1, compressedTokens: 40 },
    2: { blockId: 2, compressedTokens: 80, summaryTokens: 50, consumedBlockIds: [1] },
    3: { blockId: 3, compressedTokens: 70, summaryTokens: 40, consumedBlockIds: [2, 99] },
    4: { blockId: 4, compressedTokens: 60, summaryTokens: 20, consumedBlockIds: [4] },
    5: { blockId: 5, compressedTokens: 50, summaryTokens: 20, consumedBlockIds: [3] },
  });
  assert.deepEqual(blocks.map(b => b.beforeTokens), [40, null, null, null, 90]);
  assert.deepEqual(blocks.map(b => b.savedTokens), [null, null, null, null, 70]);
});

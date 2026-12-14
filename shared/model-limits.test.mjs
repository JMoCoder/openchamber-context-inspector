import assert from 'node:assert/strict';
import test from 'node:test';
import { autoCompaction } from './compaction.mjs';
import { indexModelLimits, lookupModelLimits } from './model-limits.mjs';

const model = (providerID, id, modelID, context, input) => ({
  providerID, id, modelID, limit: { context, input },
});

test('exact model IDs keep their custom native thresholds regardless of catalog order', () => {
  const reported = [
    ['luna', 'luna-fast', 400_000, 320_000, 272_000, 297_600],
    ['sol', 'sol-ultrafast', 628_000, 502_400, 500_000, 467_232],
  ];
  const settings = { auto: true, buffer: '7%' };
  for (const [id, variantID, context, input, variantInput, thresholdTokens] of reported) {
    const base = model('fixture', id, id, context, input);
    const variant = model('fixture', variantID, id, context, variantInput);
    for (const models of [[base, variant], [variant, base]]) {
      const index = indexModelLimits({ data: { models } });
      const limits = lookupModelLimits(index, base);
      assert.deepEqual(limits, { context, input });
      assert.deepEqual(autoCompaction(settings, limits), { enabled: true, thresholdTokens });
      assert.equal((thresholdTokens / context * 100).toFixed(1), '74.4');
      assert.deepEqual(lookupModelLimits(index, variant), { context, input: variantInput });
    }
  }
});

test('a unique alias still works and aliases stay provider-scoped', () => {
  const models = [
    model('one', 'model-one', 'wire-name', 400_000, 320_000),
    model('two', 'model-two', 'wire-name', 200_000, 160_000),
    model('two', undefined, 'wire-only', 100_000, 60_000),
  ];
  const index = indexModelLimits(models);
  assert.deepEqual(lookupModelLimits(index, { providerID: 'one', id: 'wire-name' }), {
    context: 400_000, input: 320_000,
  });
  assert.deepEqual(lookupModelLimits(index, { providerID: 'two', modelID: 'wire-name' }), {
    context: 200_000, input: 160_000,
  });
  assert.equal(lookupModelLimits(index, { providerID: 'two', id: 'wire-only' }).input, 60_000);
});

test('ambiguous aliases do not pick a variant in either catalog order', () => {
  const fast = model('fixture', 'fast', 'shared-wire-name', 400_000, 320_000);
  const slow = model('fixture', 'slow', 'shared-wire-name', 400_000, 272_000);
  for (const rows of [[fast, slow], [slow, fast]]) {
    const index = indexModelLimits(rows);
    assert.equal(lookupModelLimits(index, { providerID: 'fixture', id: 'shared-wire-name' }), null);
    assert.equal(lookupModelLimits(index, fast).input, 320_000);
    assert.equal(lookupModelLimits(index, slow).input, 272_000);
  }
  const index = indexModelLimits([fast, model('fixture', 'unknown', 'shared-wire-name')]);
  assert.equal(lookupModelLimits(index, { providerID: 'fixture', id: 'shared-wire-name' }), null);
});

test('missing limits on an exact model are not substituted by an alias', () => {
  const base = model('fixture', 'base', 'base');
  const variant = model('fixture', 'base-fast', 'base', 400_000, 272_000);
  for (const rows of [[base, variant], [variant, base]]) {
    const index = indexModelLimits(rows);
    assert.equal(lookupModelLimits(index, base), null);
    assert.equal(lookupModelLimits(index, variant).input, 272_000);
  }
});

import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { readDcpThresholds } from './dcp-thresholds.mjs';

const unknown = { minPct: null, maxPct: null, minTokens: null, maxTokens: null };

function configDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'context-inspector-dcp-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { dir, write: (name, text) => writeFileSync(join(dir, name), text) };
}

test('missing DCP configuration does not invent thresholds', (t) => {
  const { dir } = configDir(t);
  assert.deepEqual(readDcpThresholds(dir), unknown);
});

test('reads the explicit compression fields in JSONC, not comments or unrelated keys', (t) => {
  const { dir, write } = configDir(t);
  write('dcp.jsonc', `{
    "$schema": "https://example.com/dcp.json",
    "minContextLimit": "12%",
    "compress": {
      // "minContextLimit": "55%",
      "minContextLimit": "40.5%",
      /* "maxContextLimit": "75%", */
      "maxContextLimit": "60%",
    },
  }`);
  assert.deepEqual(readDcpThresholds(dir), { ...unknown, minPct: 40.5, maxPct: 60, configFile: 'dcp.jsonc' });
});

test('accepts explicit token limits and keeps missing or invalid thresholds independent', (t) => {
  const { dir, write } = configDir(t);
  write('dcp.json', '{"compress":{"minContextLimit":"101%","maxContextLimit":120000}}');
  assert.deepEqual(readDcpThresholds(dir), { ...unknown, maxTokens: 120000, configFile: 'dcp.json' });

  write('dcp.jsonc', '{"compress":{"minContextLimit":"0%"}}');
  assert.deepEqual(readDcpThresholds(dir), { ...unknown, minPct: 0, configFile: 'dcp.jsonc' });

  write('dcp.jsonc', '{"compress":{"minContextLimit":"40%"}');
  assert.deepEqual(readDcpThresholds(dir), { ...unknown, configFile: 'dcp.jsonc' });
});

test('reads Royalcat global JSON and prefers its JSONC when both forms exist', (t) => {
  const { dir, write } = configDir(t);
  write('dcp-rc.json', '{"compress":{"minContextLimit":140000,"maxContextLimit":"60%"}}');
  assert.deepEqual(readDcpThresholds(dir), {
    ...unknown, minTokens: 140_000, maxPct: 60, configFile: 'dcp-rc.json',
  });

  write('dcp-rc.jsonc', `{
    "compress": {
      "minContextLimit": "35%", // Global base only
      "maxContextLimit": "65%",
      "summaryBuffer": true,
    },
  }`);
  assert.deepEqual(readDcpThresholds(dir), {
    ...unknown, minPct: 35, maxPct: 65, configFile: 'dcp-rc.jsonc',
  });
});

test('does not fall back from a malformed preferred Royalcat file', (t) => {
  const { dir, write } = configDir(t);
  write('dcp-rc.json', '{"compress":{"minContextLimit":"35%","maxContextLimit":"65%"}}');
  write('dcp-rc.jsonc', '{ invalid');
  assert.deepEqual(readDcpThresholds(dir), { ...unknown, configFile: 'dcp-rc.jsonc' });
});

test('suppresses markers rather than picking an active DCP family from two global configs', (t) => {
  const { dir, write } = configDir(t);
  write('dcp.jsonc', '{"compress":{"minContextLimit":"20%","maxContextLimit":"80%"}}');
  write('dcp-rc.json', '{"compress":{"minContextLimit":"35%","maxContextLimit":"65%"}}');
  assert.deepEqual(readDcpThresholds(dir), { ...unknown, configAmbiguous: true });

  // Even an unreadable or unparseable file is not proof that its plugin is absent.
  write('dcp.jsonc', '{ invalid');
  assert.deepEqual(readDcpThresholds(dir), { ...unknown, configAmbiguous: true });
});

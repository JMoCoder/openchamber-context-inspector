import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../status/main.js', import.meta.url), 'utf8');

test('Work Status shows complete localized label in its tooltip, including rows without details', async () => {
  const root = { innerHTML: '', querySelectorAll: () => [] };
  const messages = [];
  let onMessage;
  const parent = { postMessage: (message) => messages.push(message) };
  const window = { parent, addEventListener: (name, listener) => { onMessage = listener; } };
  const style = {};
  vm.runInNewContext(source, {
    window,
    document: { getElementById: () => root, createElement: () => style,
      head: { appendChild() {} }, addEventListener() {}, hidden: false },
    navigator: { language: 'en-US' },
    ResizeObserver: class { observe() {} },
    setInterval() {}, setTimeout() { return 1; }, clearTimeout() {},
  });
  const emit = (type, payload, rest = {}) => onMessage({
    source: parent, data: { channel: 'openchamber.sdk', v: 1, type, payload, ...rest },
  });
  const fixture = {
    summary: { totalTokens: 1000 },
    categories: [
      { id: 'other_baseline', tokens: 600 },
      { id: 'conversation', tokens: 400, detail: 'Data "point" & count' },
    ],
  };
  const testLocale = async (locale) => {
    emit('ready', { session: { id: 'fixture' }, directory: '/project', locale });
    const hostRequest = messages.findLast((m) => m.type === 'request');
    emit('result', { status: 200, body: '{"data":[]}' }, { id: hostRequest.id, ok: true });
    await setImmediate();
    const serviceRequest = messages.findLast((m) => m.type === 'service-request');
    emit('result', { status: 200, body: JSON.stringify(fixture) }, { id: serviceRequest.id, ok: true });
    await setImmediate();
  };
  await testLocale('en-US');
  assert.match(root.innerHTML, /title="Other Baseline"/);
  assert.match(root.innerHTML, /title="Conversation · Data &quot;point&quot; &amp; count"/);
  assert.doesNotMatch(root.innerHTML, /class="line compact-zh"/);
  await testLocale('zh-CN');
  assert.match(root.innerHTML, /class="line compact-zh"/);
  assert.match(root.innerHTML, /title="其他基线"/);
  assert.match(root.innerHTML, /title="对话消息 · Data &quot;point&quot; &amp; count"/);
});

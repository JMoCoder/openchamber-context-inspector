import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { openCodeDataDir, openCodeDataPaths } from './data-paths.mjs';

// Windows and macOS cases pass that platform's path module, so they run on any
// host. They check path resolution only; they are not native OS validation.
const platforms = [
  ['Windows', path.win32, 'C:\\Users\\Tester', 'D:\\Custom Data'],
  ['Linux', path.posix, '/home/tester', '/data/custom'],
  ['macOS', path.posix, '/Users/tester', '/Volumes/Data/custom'],
];

for (const [name, paths, home, custom] of platforms) {
  const windowsVars = {
    LOCALAPPDATA: paths.join(home, 'AppData', 'Local'),
    APPDATA: paths.join(home, 'AppData', 'Roaming'),
  };
  const standard = paths.join(home, '.local', 'share', 'opencode');

  test(`${name}: without XDG_DATA_HOME, use ~/.local/share and ignore %LOCALAPPDATA%`, () => {
    assert.equal(openCodeDataDir(windowsVars, home, paths), standard);
  });

  test(`${name}: an empty XDG_DATA_HOME counts as unset`, () => {
    assert.equal(openCodeDataDir({ ...windowsVars, XDG_DATA_HOME: '' }, home, paths), standard);
  });

  test(`${name}: a nonempty XDG_DATA_HOME takes precedence`, () => {
    assert.equal(
      openCodeDataDir({ ...windowsVars, XDG_DATA_HOME: custom }, home, paths),
      paths.join(custom, 'opencode'),
    );
  });

  test(`${name}: the database and DCP storage share the data directory`, () => {
    for (const env of [windowsVars, { XDG_DATA_HOME: custom }]) {
      const dir = openCodeDataDir(env, home, paths);
      assert.deepEqual(openCodeDataPaths(env, home, paths), {
        database: paths.join(dir, 'opencode.db'),
        dcpStorage: paths.join(dir, 'storage', 'plugin', 'dcp'),
      });
    }
  });
}

test('a missing selected root never falls back to stale data in another root', (t) => {
  const home = mkdtempSync(path.join(tmpdir(), 'context-inspector-paths-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const env = { LOCALAPPDATA: path.join(home, 'AppData', 'Local') };

  for (const root of [env.LOCALAPPDATA, path.join(home, 'stale')]) {
    mkdirSync(path.join(root, 'opencode'), { recursive: true });
    writeFileSync(path.join(root, 'opencode', 'opencode.db'), '');
  }

  assert.equal(openCodeDataDir(env, home), path.join(home, '.local', 'share', 'opencode'));
  const custom = path.join(home, 'missing');
  assert.equal(openCodeDataDir({ ...env, XDG_DATA_HOME: custom }, home), path.join(custom, 'opencode'));
});

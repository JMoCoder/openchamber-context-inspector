import path from 'node:path';

/**
 * OpenCode's global data directory, resolved the way OpenCode and DCP do:
 * $XDG_DATA_HOME when it is nonempty, otherwise ~/.local/share, on every
 * platform. Windows included: neither uses %LOCALAPPDATA%.
 *
 * Never probe other roots. When the selected root is missing or empty, the
 * inspector shows no data instead of a stale database or DCP state found
 * somewhere else.
 *
 * Sources:
 * - https://github.com/anomalyco/opencode/blob/v2.4.5/packages/util/src/global-roots.ts
 * - https://github.com/Tarquinen/opencode-dynamic-context-pruning/blob/v3.2.2/lib/state/persistence.ts
 */
export function openCodeDataDir(env, home, paths = path) {
  return paths.join(env.XDG_DATA_HOME || paths.join(home, '.local', 'share'), 'opencode');
}

/** The session database and DCP storage always share one data directory. */
export function openCodeDataPaths(env, home, paths = path) {
  const dir = openCodeDataDir(env, home, paths);
  return {
    database: paths.join(dir, 'opencode.db'),
    dcpStorage: paths.join(dir, 'storage', 'plugin', 'dcp'),
  };
}

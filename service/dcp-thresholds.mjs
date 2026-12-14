import { readFileSync } from 'node:fs';
import { join } from 'node:path';

function readCompressConfig(directory, files) {
  for (const file of files) {
    try {
      const raw = readFileSync(join(directory, file), 'utf8').replace(/^\uFEFF/, '');
      // Preserve quoted strings while stripping JSONC comments and trailing commas.
      const json = raw
        .replace(/"(?:[^"\\]|\\.)*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g, (token) => token[0] === '"' ? token : ' ')
        .replace(/"(?:[^"\\]|\\.)*"|,(?=\s*[\]}])/g, (token) => token[0] === '"' ? token : '');
      return { file, compress: JSON.parse(json)?.compress };
    } catch (err) {
      if (err?.code !== 'ENOENT') return { file };
    }
  }
  return null;
}

function percentage(value) {
  const number = typeof value === 'string' && /^\d+(?:\.\d+)?%$/.test(value)
    ? Number(value.slice(0, -1))
    : NaN;
  return number >= 0 && number <= 100 ? number : null;
}

const tokenLimit = (value) => Number.isFinite(value) && value >= 0 ? value : null;

export function readDcpThresholds(directory) {
  const upstream = readCompressConfig(directory, ['dcp.jsonc', 'dcp.json']);
  const royalcat = readCompressConfig(directory, ['dcp-rc.jsonc', 'dcp-rc.json']);
  // The two plugins can leave state in the same location. File presence alone
  // cannot select the active family when both global configs exist.
  const configAmbiguous = Boolean(upstream && royalcat);
  const config = configAmbiguous ? null : upstream ?? royalcat;
  const compress = config?.compress;
  const min = compress?.minContextLimit;
  const max = compress?.maxContextLimit;
  return {
    minPct: percentage(min),
    maxPct: percentage(max),
    minTokens: tokenLimit(min),
    maxTokens: tokenLimit(max),
    ...(config ? { configFile: config.file } : {}),
    ...(configAmbiguous ? { configAmbiguous } : {}),
  };
}

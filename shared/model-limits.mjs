const MAX_CONTEXT = 100_000_000;

export function positiveInt(value) {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0 || n > MAX_CONTEXT) return null;
  return Math.round(n);
}

function modelList(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  if (Array.isArray(payload.data)) return payload.data;
  if (payload.data && Array.isArray(payload.data.models)) return payload.data.models;
  if (Array.isArray(payload.models)) return payload.models;
  return [];
}

export function indexModelLimits(payload) {
  const limits = {};
  const exactKeys = new Set();
  const aliases = new Map();
  for (const model of modelList(payload)) {
    if (!model || typeof model !== 'object') continue;
    const providerID = String(model.providerID || '').trim();
    const modelID = String(model.modelID || '').trim();
    const id = String(model.id || '').trim() || modelID;
    if (!providerID || !id) continue;

    const key = `${providerID}/${id}`;
    exactKeys.add(key);
    const context = positiveInt(model.limit?.context);
    const input = positiveInt(model.limit?.input);
    if (context != null || input != null) limits[key] = { context, input };

    if (modelID && modelID !== id) {
      const alias = `${providerID}/${modelID}`;
      if (!aliases.has(alias)) aliases.set(alias, key);
      else if (aliases.get(alias) !== key) aliases.set(alias, null);
    }
  }

  // A wire alias is only a fallback for a unique model, never a replacement
  // for an exact ID (even one without limits).
  for (const [alias, key] of aliases) {
    if (key !== null && !exactKeys.has(alias) && Object.hasOwn(limits, key)) {
      limits[alias] = limits[key];
    }
  }
  return limits;
}

export function lookupModelLimits(limits, model) {
  if (!limits || typeof limits !== 'object' || Array.isArray(limits) || !model) return null;
  const providerID = String(model.providerID || '').trim();
  const id = String(model.id || model.modelID || '').trim();
  if (!providerID || !id) return null;
  return limits[`${providerID}/${id}`] ?? null;
}

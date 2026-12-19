function tokenCount(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function inputTokens(block, blocksById) {
  let total = tokenCount(block.compressedTokens);
  const { consumedBlockIds = [] } = block;
  if (total == null || !Array.isArray(consumedBlockIds)) return null;

  // DCP counts only newly compressed messages. Each replaced summary already
  // includes its ancestors, so only the direct inputs belong in this total.
  for (const id of new Set(consumedBlockIds)) {
    if (!Number.isSafeInteger(id) || id <= 0 || id >= block.blockId) return null;
    const tokens = tokenCount(blocksById[id]?.summaryTokens);
    if (tokens == null) return null;
    total += tokens;
  }
  return total;
}

export function dcpBlocks(blocksById) {
  const blocks = [];
  for (const b of Object.values(blocksById)) {
    if (!b || typeof b !== 'object') continue;
    const beforeTokens = inputTokens(b, blocksById);
    const summaryTokens = tokenCount(b.summaryTokens);
    blocks.push({
      id: `@b${b.blockId}@`,
      topic: b.topic || 'Compressed Block',
      range: `${b.startId || ''} → ${b.endId || ''}`,
      compressedTokens: tokenCount(b.compressedTokens),
      beforeTokens,
      summaryTokens,
      savedTokens: beforeTokens == null || summaryTokens == null ? null : beforeTokens - summaryTokens,
      durationMs: Number(b.durationMs || 0),
      msgCount: Array.isArray(b.directMessageIds) ? b.directMessageIds.length : 0,
      toolCount: Array.isArray(b.directToolIds) ? b.directToolIds.length : 0,
      active: Boolean(b.active),
    });
  }
  return blocks;
}

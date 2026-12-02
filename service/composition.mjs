/**
 * Splits the context window into a baseline and a dynamic part.
 *
 * The total is the latest recorded step: input + cache read + cache write +
 * output. The baseline is measured from the session's first recorded step,
 * whose prompt holds the fixed context (system prompt, tool schemas, skills,
 * rules and anything a host or plugin injects) plus the messages sent before
 * it. Those messages are estimated locally and subtracted. The dynamic part is
 * what the window holds beyond that baseline.
 *
 * Static estimates per category stay estimates: they are fitted to the
 * measured baseline, and the part they do not explain is reported as
 * `other_baseline` instead of being added to the conversation.
 */

const tokenTotal = (tok) =>
  tok ? (tok.input || 0) + (tok.cache?.read || 0) + (tok.cache?.write || 0) + (tok.output || 0) : 0;

// Scale non-negative values to whole numbers that add up to `target`
// (largest remainder, so no value goes below zero).
function scaleTo(values, target) {
  const sum = values.reduce((acc, v) => acc + v, 0);
  if (sum <= 0) return values.map(() => 0);
  const exact = values.map((v) => (v * target) / sum);
  const scaled = exact.map(Math.floor);
  let left = target - scaled.reduce((acc, v) => acc + v, 0);
  const byRemainder = exact.map((v, i) => [v - scaled[i], i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of byRemainder) {
    if (left <= 0) break;
    scaled[i]++;
    left--;
  }
  return scaled;
}

export function composeContext({ staticInfo, rawEstimate, lastTurnTokens, firstTurn }) {
  const actualWindowTokens = tokenTotal(lastTurnTokens);
  const estimatedBaselineTokens = staticInfo?.staticBaselineTokens || 0;

  const measured = firstTurn && firstTurn.promptTokens > 0
    ? Math.max(0, firstTurn.promptTokens - (firstTurn.priorTokens || 0))
    : null;
  let baseline = measured ?? estimatedBaselineTokens;
  if (actualWindowTokens > 0) baseline = Math.min(baseline, actualWindowTokens);

  const rawUser = rawEstimate?.userTokens || 0;
  const rawAssistant = rawEstimate?.assistantTokens || 0;
  const rawTool = rawEstimate?.toolTokens || 0;
  const rawConvTotal = rawUser + rawAssistant + rawTool;

  let userTokens = rawUser;
  let assistantTokens = rawAssistant;
  let toolTokens = rawTool;
  if (actualWindowTokens > 0) {
    const dynamicBudget = actualWindowTokens - baseline;
    if (rawConvTotal > 0) {
      [userTokens, assistantTokens, toolTokens] = scaleTo([rawUser, rawAssistant, rawTool], dynamicBudget);
    } else {
      [userTokens, assistantTokens, toolTokens] = [dynamicBudget, 0, 0];
    }
  }
  const dynamicTokens = userTokens + assistantTokens + toolTokens;

  const estimates = [
    staticInfo?.mcpTotalTokens || 0,
    staticInfo?.nativeToolsTokens || 0,
    staticInfo?.skillsTokens || 0,
    (staticInfo?.harnessTokens || 0) + (staticInfo?.rulesTokens || 0),
  ];
  const estimateSum = estimates.reduce((acc, v) => acc + v, 0);
  const fitted = estimateSum > baseline ? scaleTo(estimates, baseline) : estimates;
  const otherBaseline = Math.max(0, baseline - estimateSum);
  const [mcp, native, skills, sysRules] = fitted;

  const categories = [
    { id: 'tools_io', label: 'Tool Payloads', tokens: toolTokens },
    { id: 'mcp', label: 'MCP Tools', tokens: mcp },
    { id: 'native', label: 'Native Tools', tokens: native },
    { id: 'skills', label: 'Skills', tokens: skills },
    { id: 'sys_rules', label: 'System & Rules', tokens: sysRules },
    { id: 'other_baseline', label: 'Other Baseline', tokens: otherBaseline },
    { id: 'conversation', label: 'Conversation', tokens: userTokens + assistantTokens },
  ].sort((a, b) => b.tokens - a.tokens);

  return {
    summary: {
      totalTokens: actualWindowTokens > 0 ? actualWindowTokens : baseline + dynamicTokens,
      actualWindowTokens,
      staticBaselineTokens: baseline,
      baselineSource: measured == null ? 'estimated' : 'measured',
      estimatedBaselineTokens,
      dynamicTokens,
      userTokens,
      assistantTokens,
      toolTokens,
    },
    categories,
  };
}

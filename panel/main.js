(() => {
  const CHANNEL = 'openchamber.sdk';
  const VERSION = 1;

  const THEME_MAP = [
    ['--oc-bg', 'background'],
    ['--oc-elevated', 'elevated'],
    ['--oc-fg', 'foreground'],
    ['--oc-muted', 'muted'],
    ['--oc-subtle', 'subtle'],
    ['--oc-border', 'border'],
    ['--oc-hover', 'hover'],
    ['--oc-primary', 'primary'],
    ['--oc-muted-surface', 'mutedSurface'],
    ['--oc-success', 'success'],
    ['--oc-warning', 'warning'],
    ['--oc-error', 'error'],
    ['--oc-info', 'info'],
    ['--oc-font', 'font'],
    ['--oc-mono', 'mono'],
    ['--oc-radius', 'radius'],
  ];

  function applyTheme(theme) {
    if (!theme || !theme.tokens) return;
    const rootEl = document.documentElement;
    rootEl.style.colorScheme = theme.mode || 'dark';
    for (const [cssVar, key] of THEME_MAP) {
      if (theme.tokens[key]) rootEl.style.setProperty(cssVar, theme.tokens[key]);
    }
    if (theme.tokens.font) rootEl.style.setProperty('font-family', theme.tokens.font);
    if (theme.tokens.foreground) rootEl.style.setProperty('color', theme.tokens.foreground);
  }

  const root = document.getElementById('root');
  let reqCounter = 0;
  const pending = new Map();
  let currentSessionId = '';
  let currentDirectory = '';
  let hostContext; // undefined means an older host omitted the field.
  let scopeGeneration = 0;
  let awaitingDirectorySession = false;
  let lastInspectData = null;
  let isZh = false;
  const openGroups = new Set(['mcp', 'conv', 'static']);

  function detectLang(locale) {
    const l = String(locale || navigator.language || '').toLowerCase();
    isZh = l.startsWith('zh');
  }
  detectLang();

  const L = () =>
    isZh
      ? {
          tools_io: '工具载荷',
          mcp: 'MCP 工具',
          native: '原生工具',
          skills: 'Skills 清单',
          sys_rules: '系统规约',
          other_baseline: '其他基线',
          otherBaselineDetail: '首轮实测基线中未归入上述估算的部分',
          conversation: '对话消息',
          assistantMsgs: '助手消息',
          userMsgs: '用户消息',
          grpConv: '会话载荷',
          grpMcp: 'MCP 服务',
          grpStatic: '系统与工具基座',
          toolPrune: '工具修剪',
          noDcp: '当前没有压缩明细',
          cumulativeSavings: '累计节省',
          cumulativeSavingsTip: 'DCP 记录的本会话累计节省量，不代表当前窗口减少了这么多 token。',
          blockSizesTip: '压缩前（新增原文及本次替换的旧摘要）→ 新摘要，单位为 token。— 表示数据不全。',
          blockSavings: '净省',
          blockGrowth: '净增',
          blocks: '块',
          ctxWindow: '上下文窗口',
          limit: '上限',
          remaining: '据窗口',
          remainingTip: '距窗口上限的剩余 token，不是距压缩线的 token',
          baseline: '基线',
          dynamic: '动态',
          baselineMeasuredTip: '基线：本会话首个助手步骤实测的提示 token，减去此前消息的估算值，含系统提示、工具定义、Skills 清单以及宿主或插件注入的内容。动态：当前窗口减去基线，含用户消息、助手消息和工具载荷。',
          baselineEstimatedTip: '尚无用量记录，基线和动态均为本地估算。',
          hostContextTip: 'OpenChamber 报告的最近一个助手步骤的窗口用量。',
          unmeasured: '未测量',
          cacheRead: '缓存读取',
          cacheRate: '最近一次缓存命中率',
          cacheWrite: '缓存写入',
          cacheRateTip: '最近一条有输入用量的助手记录：缓存读取 ÷（非缓存输入 + 缓存读取 + 缓存写入）。不是会话或时间范围累计值。',
          incInput: '增量输入',
          output: '输出',
          totalCtx: '总上下文',
          used: '已用',
          softTip: '提醒阈值',
          midTip: '压缩阈值',
          dcpBaseTip: '全局基础阈值',
          dcpConfigAmbiguousTip: 'DCP 和 DCP-RC 的全局配置同时存在，已隐藏阈值标记。',
          autoCompaction: 'OpenCode 自动压缩',
          nativeHeadroom: '距原生压缩线：',
          nativeReached: '已达到或超过原生压缩线',
          nativeEstimate: '估算：',
          autoCompactionOff: '已关闭',
          unknownWindow: '未知',
          dcpTitle: '压缩详情',
          breakdownTitle: '上下文构成',
          enabledMcp: '已启用 MCP',
          disabledMcp: '已停用 MCP',
          noMcp: '暂无',
        }
      : {
          tools_io: 'Tool Payloads',
          mcp: 'MCP Tools',
          native: 'Native Tools',
          skills: 'Skills',
          sys_rules: 'System & Rules',
          other_baseline: 'Other Baseline',
          otherBaselineDetail: 'Measured baseline not covered by the estimates above',
          conversation: 'Conversation',
          assistantMsgs: 'Assistant',
          userMsgs: 'User',
          grpConv: 'Conversation Payloads',
          grpMcp: 'MCP Servers',
          grpStatic: 'System & Baseline',
          toolPrune: 'Tool Prune',
          noDcp: 'No current compression details',
          cumulativeSavings: 'Cumulative savings',
          cumulativeSavingsTip: 'Session savings recorded by DCP, not how much smaller the current window is.',
          blockSizesTip: 'Input tokens (new messages and replaced summaries) → new summary tokens. A dash means data is missing.',
          blockSavings: 'Saved',
          blockGrowth: 'Added',
          blocks: 'blocks',
          ctxWindow: 'Context Window',
          limit: 'Limit',
          remaining: 'To window limit',
          baseline: 'Baseline',
          dynamic: 'Dynamic',
          baselineMeasuredTip: 'Baseline: prompt tokens measured on the first assistant step of this session, minus an estimate of the messages before it. It covers the system prompt, tool schemas, skills, and content injected by the host or plugins. Dynamic: the current window minus the baseline, made up of user messages, assistant messages, and tool payloads.',
          baselineEstimatedTip: 'No usage recorded yet: baseline and dynamic are local estimates.',
          hostContextTip: 'Window usage reported by OpenChamber after the latest assistant step.',
          unmeasured: 'Unmeasured',
          cacheRead: 'Cache Read',
          cacheRate: 'Latest Cache Hit Rate',
          cacheWrite: 'Cache Write',
          cacheRateTip: 'Latest assistant record with input usage: cache read / (uncached input + cache read + cache write). Not a session or date-range aggregate.',
          incInput: 'Input',
          output: 'Output',
          totalCtx: 'Total Context',
          used: 'Used',
          softTip: 'Nudge',
          midTip: 'Compress',
          dcpBaseTip: 'Global base thresholds',
          dcpConfigAmbiguousTip: 'Both DCP and DCP-RC global configs exist; thresholds are hidden.',
          autoCompaction: 'OpenCode Auto Compaction',
          nativeHeadroom: 'To native compaction: ',
          nativeReached: 'At or above the native compaction threshold',
          nativeEstimate: 'Estimate: ',
          autoCompactionOff: 'Off',
          unknownWindow: 'Unknown',
          dcpTitle: 'Compression Details',
          breakdownTitle: 'Context Breakdown',
          enabledMcp: 'Enabled MCPs',
          disabledMcp: 'Disabled MCPs',
          noMcp: 'None',
        };

  function sendToHost(msg) {
    window.parent.postMessage({ channel: CHANNEL, v: VERSION, ...msg }, '*');
  }

  function serviceRequest(pathUrl, bodyObj) {
    return new Promise((resolve, reject) => {
      const id = `oc-ci-${++reqCounter}`;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('TIMEOUT'));
      }, 7000);
      pending.set(id, { resolve, reject, timer });
      sendToHost({
        type: 'service-request',
        id,
        payload: bodyObj
          ? { method: 'POST', path: pathUrl, body: JSON.stringify(bodyObj) }
          : { method: 'GET', path: pathUrl },
      });
    });
  }

  function hostApiRequest(pathUrl) {
    return new Promise((resolve, reject) => {
      const id = `oc-api-${++reqCounter}`;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('TIMEOUT'));
      }, 4500);
      pending.set(id, { resolve, reject, timer });
      sendToHost({
        type: 'request',
        id,
        payload: { method: 'GET', path: pathUrl },
      });
    });
  }

  function readHostContext(session) {
    if (!session || !Object.hasOwn(session, 'context')) return undefined;
    const value = session.context;
    // An explicit null is authoritative after compaction or before measurement.
    if (!Number.isFinite(value?.tokens) || value.tokens < 0) return null;
    return {
      tokens: value.tokens,
      limit: Number.isFinite(value.limit) && value.limit > 0 ? value.limit : null,
    };
  }

  function updateScope(sessionId, directory) {
    if (sessionId === currentSessionId && directory === currentDirectory) return false;
    currentSessionId = sessionId;
    currentDirectory = directory;
    scopeGeneration++;
    lastInspectData = null;
    return true;
  }

  function updateSession(session, directory = currentDirectory) {
    const changedScope = updateScope(session?.id || '', directory);
    const wasAwaitingSession = awaitingDirectorySession;
    awaitingDirectorySession = false;
    hostContext = readHostContext(session);
    renderCurrent();
    if (changedScope || wasAwaitingSession || hostContext === undefined) void refresh();
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent) return;
    const data = event.data;
    if (!data || data.channel !== CHANNEL || data.v !== VERSION) return;

    if (data.type === 'ready') {
      if (data.payload?.theme) applyTheme(data.payload.theme);
      if (data.payload?.locale) detectLang(data.payload.locale);
      updateSession(data.payload?.session, data.payload?.directory || '');
      return;
    }
    if (data.type === 'session') {
      updateSession(data.payload?.session);
      return;
    }
    if (data.type === 'directory') {
      if (updateScope(currentSessionId, data.payload?.directory || '')) {
        // A directory event can arrive independently; wait for its session snapshot
        // rather than carrying the previous directory's reading into this view.
        awaitingDirectorySession = true;
        hostContext = undefined;
        renderCurrent();
      }
      return;
    }
    if (data.type === 'session-lifecycle') {
      void refresh();
      return;
    }
    if (data.type === 'result') {
      const entry = pending.get(data.id);
      if (!entry) return;
      clearTimeout(entry.timer);
      pending.delete(data.id);
      if (data.ok) entry.resolve(data.payload);
      else entry.reject(new Error(data.error || 'ERR'));
    }
  });

  const fmt = (n) => Number(n || 0).toLocaleString();
  const fmtK = (n) => {
    const v = Number(n || 0);
    return v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v);
  };
  const fmtPct = (v) => {
    if (v <= 0) return '0%';
    if (v < 0.1) return '<0.1%';
    return v < 10 ? `${v.toFixed(1)}%` : `${Math.round(v)}%`;
  };
  const escapeText = (text) => String(text).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const escapeAttr = (text) => escapeText(text).replace(/"/g, '&quot;');
  const isDisabledMcp = (mcp) => !mcp.status || mcp.status === 'disabled';

  const TONE_COLORS = {
    mcp: 'var(--oc-info)',
    native: 'var(--oc-primary)',
    skills: 'var(--oc-success)',
    sys_rules: 'color-mix(in srgb, var(--oc-primary) 55%, var(--oc-fg))',
    other_baseline: 'color-mix(in srgb, var(--oc-info) 45%, var(--oc-muted))',
    tools_io: 'var(--oc-warning)',
    conversation: 'var(--oc-muted)',
  };

  let lastPanelSig = '';

  function thresholdMarkers(markers) {
    const visible = markers.filter(({ pct }) => pct != null);
    // A coincident marker keeps the tooltip of the last (visually topmost) line.
    const byPosition = [...new Map(visible.map((marker) => [marker.pct, marker])).values()]
      .sort((a, b) => a.pct - b.pct);
    const lines = visible.map(({ pct, className, title }) =>
      `<span class="${className}" style="left:${pct}%" title="${title}"></span>`
    ).join('');
    const targets = byPosition.map(({ pct, title }, i) => {
      const previous = byPosition[i - 1]?.pct;
      const next = byPosition[i + 1]?.pct;
      // Cap each hit area at the midpoint to the neighboring marker. CSS
      // resolves the percentages again when the sidebar is resized.
      const start = previous == null ? '0%' : `calc(${(previous + pct) / 2}% + 0.75px)`;
      const end = next == null ? '100%' : `calc(${(pct + next) / 2}% + 0.75px)`;
      return `<span class="ctx-hover-target" style="--tick:${pct}%;--start:${start};--end:${end}" title="${title}"></span>`;
    }).join('');
    return lines + targets;
  }

  function dcpThresholdPct(percent, tokens, limit) {
    if (Number.isFinite(percent) && percent >= 0 && percent <= 100) return percent;
    if (limit != null && Number.isFinite(tokens) && tokens >= 0 && tokens <= limit) {
      return tokens / limit * 100;
    }
    return null;
  }

  function windowHeadline(summary, i18n) {
    const fromHost = hostContext !== undefined;
    const tokens = fromHost ? hostContext?.tokens : summary?.totalTokens;
    const limit = fromHost ? hostContext?.limit : summary?.contextLimit;
    const limitKnown = Number.isFinite(limit) && limit > 0;
    const measured = Number.isFinite(tokens);
    const usagePercent = measured && limitKnown
      ? Math.round((tokens / limit) * 1000) / 10
      : null;
    return {
      sourceTitle: fromHost ? i18n.hostContextTip : '',
      tokens: measured && tokens >= 0 ? tokens : null,
      fromHost,
      tokensShort: measured ? fmtK(tokens) : '—',
      tokensLabel: measured ? fmt(tokens) : '—',
      usageLabel: !measured ? i18n.unmeasured : usagePercent == null ? i18n.unknownWindow : `${usagePercent}%`,
      limit: limitKnown ? limit : null,
      limitLabel: limitKnown ? fmt(limit) : i18n.unknownWindow,
      remainingLabel: measured && limitKnown ? fmt(limit - tokens) : '—',
      totalBarWidth: usagePercent == null ? 0 : Math.min(100, usagePercent),
    };
  }

  function windowCard(summary, i18n, headline) {
    const { sourceTitle, tokensShort, usageLabel, limitLabel, remainingLabel } = headline;
    const compositionTip = summary?.baselineSource === 'measured' ? i18n.baselineMeasuredTip : i18n.baselineEstimatedTip;
    const composition = summary
      ? `<span class="sub num" title="${compositionTip}">${i18n.baseline} ${fmt(summary.staticBaselineTokens || 0)} · ${i18n.dynamic} ${fmt(summary.dynamicTokens || 0)}</span>`
      : '';
    return `<div class="card" data-context-window title="${sourceTitle}">
      <div class="card-top">
        <span class="label">${i18n.ctxWindow}</span>
        <span class="sub num">${tokensShort}</span>
      </div>
      <span class="big num">${usageLabel}</span>
      <span class="sub num"${i18n.remainingTip ? ` title="${i18n.remainingTip}"` : ''}>${i18n.limit} ${limitLabel} · ${i18n.remaining} ${remainingLabel}</span>
      ${composition}
    </div>`;
  }

  function mcpListsFor(data) {
    if (data.mcpLists) return data.mcpLists;
    const active = data.staticInfo.activeMcps || [];
    const inactive = data.staticInfo.disabledMcps || [];
    const enabled = active.filter((m) => !m.builtin).map((m) => m.id);
    const disabled = [];
    // The token estimates group all non-connected servers in disabledMcps.
    for (const m of inactive) (isDisabledMcp(m) ? disabled : enabled).push(m.id);
    return { enabled, disabled };
  }

  function mcpListCard(label, names, emptyLabel) {
    const pills = names.map((name) => `<span class="port">${escapeText(name)}</span>`).join('');
    return `<section class="card" aria-label="${label}">
      <div class="card-top">
        <span class="label">${label}</span>
        <span class="sub num">${names.length}</span>
      </div>
      <div class="ports">${pills || `<span class="sub">${emptyLabel}</span>`}</div>
    </section>`;
  }

  function renderCurrent() {
    const data = lastInspectData;
    const mcpLists = data && mcpListsFor(data);
    const sig = JSON.stringify({
      generation: scopeGeneration,
      locale: isZh,
      hostContext,
      sid: data?.session?.sessionId,
      title: data?.session?.title,
      sum: data?.summary,
      dcp: data?.dcp,
      act: (data?.staticInfo?.activeMcps || []).map((m) => m.id),
      mcpLists,
    });
    if (sig === lastPanelSig) return;
    lastPanelSig = sig;
    if (!currentSessionId) {
      root.innerHTML = '';
    } else if (data) {
      renderData(data, mcpLists);
    } else if (hostContext !== undefined) {
      const i18n = L();
      root.innerHTML = windowCard(null, i18n, windowHeadline(null, i18n));
    } else {
      root.innerHTML = '';
    }
  }

  function renderData(data, mcpLists) {
    const { session, staticInfo, summary, dcp } = data;
    const total = Math.max(1, summary.totalTokens);
    const i18n = L();
    const activeMcps = staticInfo.activeMcps || [];
    const byId = Object.fromEntries((data.categories || []).map((c) => [c.id, c]));
    const unifiedCategories = [
      { id: 'tools_io', label: i18n.tools_io, tokens: byId.tools_io?.tokens ?? summary.toolTokens ?? 0 },
      { id: 'mcp', label: i18n.mcp, tokens: byId.mcp?.tokens ?? staticInfo.mcpTotalTokens ?? 0 },
      { id: 'native', label: i18n.native, tokens: byId.native?.tokens ?? staticInfo.nativeToolsTokens ?? 0 },
      { id: 'skills', label: i18n.skills, tokens: byId.skills?.tokens ?? staticInfo.skillsTokens ?? 0 },
      {
        id: 'sys_rules',
        label: i18n.sys_rules,
        tokens: byId.sys_rules?.tokens ?? ((staticInfo.harnessTokens || 0) + (staticInfo.rulesTokens || 0)),
      },
      { id: 'other_baseline', label: i18n.other_baseline, tokens: byId.other_baseline?.tokens ?? 0 },
      {
        id: 'conversation',
        label: i18n.conversation,
        tokens: byId.conversation?.tokens ?? ((summary.userTokens || 0) + (summary.assistantTokens || 0)),
      },
    ]
      .filter((c) => c.id !== 'other_baseline' || c.tokens > 0)
      .sort((a, b) => b.tokens - a.tokens);
    const categoryTokens = Object.fromEntries(unifiedCategories.map((c) => [c.id, c.tokens]));
    // MCP server figures are estimates; keep them in step with the fitted MCP total.
    const mcpScale = staticInfo.mcpTotalTokens > 0 ? (categoryTokens.mcp ?? 0) / staticInfo.mcpTotalTokens : 1;

    const modelStr = session?.model?.id
      ? `${session.model.providerID || ''} / ${session.model.id}${session.model.variant ? ` · ${session.model.variant}` : ''}`
      : 'Default Model';

    const meterListHtml = unifiedCategories
      .map((c) => {
        const pct = (c.tokens / total) * 100;
        const barWidth = c.tokens > 0 ? Math.min(100, Math.max(2, pct)) : 0;
        const col = TONE_COLORS[c.id] || 'var(--oc-primary)';
        return `
          <div class="meter-line">
            <span class="what" title="${escapeAttr(c.label)}">${c.label}</span>
            <div class="meter"><span style="width:${barWidth.toFixed(1)}%;background:${col}"></span></div>
            <span class="value num">${fmtK(c.tokens)} · ${fmtPct(pct)}</span>
          </div>
        `;
      })
      .join('');

    const mcpRowsHtml = activeMcps
      .map((m) => {
        const tokens = Math.round(m.tokens * mcpScale);
        const pct = (tokens / total) * 100;
        return `
          <div class="row">
            <div>
              <div class="pname" title="${escapeAttr(m.name)}">${escapeText(m.name)}</div>
              <div class="pdetail">${m.tools} tools</div>
            </div>
            <span class="cell num muted">${fmtPct(pct)}</span>
            <span class="cell num">${fmtK(tokens)}</span>
          </div>
        `;
      })
      .join('');

    const convItems = [
      { name: i18n.tools_io, detail: `${session?.toolCallCount || 0} calls`, tokens: summary.toolTokens || 0 },
      { name: i18n.assistantMsgs, detail: `${session?.assistantCount || 0} messages`, tokens: summary.assistantTokens || 0 },
      { name: i18n.userMsgs, detail: `${session?.userCount || 0} messages`, tokens: summary.userTokens || 0 },
    ].sort((a, b) => b.tokens - a.tokens);

    const convRowsHtml = convItems
      .map((r) => {
        const pct = (r.tokens / total) * 100;
        return `
          <div class="row">
            <div>
              <div class="pname" title="${escapeAttr(r.name)}">${r.name}</div>
              <div class="pdetail">${r.detail}</div>
            </div>
            <span class="cell num muted">${fmtPct(pct)}</span>
            <span class="cell num">${fmtK(r.tokens)}</span>
          </div>
        `;
      })
      .join('');

    const staticItems = [
      { id: 'native', name: i18n.native, detail: `${staticInfo.nativeToolsCount} tools`, tokens: categoryTokens.native ?? 0 },
      { id: 'skills', name: i18n.skills, detail: `${staticInfo.skillsCount} skills`, tokens: categoryTokens.skills ?? 0 },
      { id: 'sys_rules', name: i18n.sys_rules, detail: 'Harness + AGENTS.md', tokens: categoryTokens.sys_rules ?? 0 },
      { id: 'other_baseline', name: i18n.other_baseline, detail: i18n.otherBaselineDetail, tokens: categoryTokens.other_baseline ?? 0 },
    ]
      .filter((r) => r.id !== 'other_baseline' || r.tokens > 0)
      .sort((a, b) => b.tokens - a.tokens);

    const staticSum = staticItems.reduce((a, b) => a + b.tokens, 0);
    const staticRowsHtml = staticItems
      .map((r) => {
        const pct = (r.tokens / total) * 100;
        return `
          <div class="row">
            <div>
              <div class="pname" title="${escapeAttr(r.name)}">${r.name}</div>
              <div class="pdetail">${r.detail}</div>
            </div>
            <span class="cell num muted">${fmtPct(pct)}</span>
            <span class="cell num">${fmtK(r.tokens)}</span>
          </div>
        `;
      })
      .join('');

    const groups = [
      {
        id: 'conv',
        title: i18n.grpConv,
        count: (session?.userCount || 0) + (session?.assistantCount || 0),
        color: 'var(--oc-warning)',
        tokens: summary.dynamicTokens || 0,
        body: convRowsHtml,
      },
      {
        id: 'mcp',
        title: i18n.grpMcp,
        count: activeMcps.length,
        color: 'var(--oc-info)',
        tokens: categoryTokens.mcp ?? 0,
        body: mcpRowsHtml,
      },
      {
        id: 'static',
        title: i18n.grpStatic,
        count: staticItems.length,
        color: 'var(--oc-primary)',
        tokens: staticSum,
        body: staticRowsHtml,
      },
    ].sort((a, b) => b.tokens - a.tokens);

    const groupsHtml = groups
      .map((g) => {
        const pct = (g.tokens / total) * 100;
        const isOpen = openGroups.has(g.id) ? 'open' : '';
        return `
          <div class="group ${isOpen}" data-gid="${g.id}" style="--group-color:${g.color}">
            <div class="group-head">
              <span class="gname">
                <span class="dot" style="background:${g.color}"></span>
                <b title="${escapeAttr(g.title)}">${g.title}</b>
                <span class="count num">${g.count}</span>
              </span>
              <span class="cell num">${fmtPct(pct)}</span>
              <span class="cell num">${fmtK(g.tokens)}</span>
            </div>
            <div class="group-body">${g.body}</div>
          </div>
        `;
      })
      .join('');

    const headline = windowHeadline(summary, i18n);
    const { tokensLabel, usageLabel, limit, limitLabel, totalBarWidth } = headline;
    const dcpConfigAmbiguous = dcp?.configAmbiguous === true;
    const dcpConfigFile = !dcpConfigAmbiguous && ['dcp.jsonc', 'dcp.json', 'dcp-rc.jsonc', 'dcp-rc.json'].includes(dcp?.configFile)
      ? dcp.configFile : null;
    const dcpName = dcpConfigFile?.startsWith('dcp-rc.') ? 'DCP-RC' : 'DCP';
    const dcpTip = dcpConfigAmbiguous ? i18n.dcpConfigAmbiguousTip
      : dcpConfigFile ? `${i18n.dcpBaseTip}: ${dcpConfigFile}` : '';
    const dcpTitle = dcpTip ? ` title="${dcpTip}"` : '';
    const dcpThresholds = [
      { pct: dcpConfigAmbiguous ? null : dcpThresholdPct(dcp?.minPct, dcp?.minTokens, limit), className: 'ctx-tick', title: i18n.softTip },
      { pct: dcpConfigAmbiguous ? null : dcpThresholdPct(dcp?.maxPct, dcp?.maxTokens, limit), className: 'ctx-tick mid', title: i18n.midTip },
    ].map((threshold) => ({
      ...threshold,
      label: threshold.pct == null ? '—' : `${Number(threshold.pct.toFixed(2))}%`,
    }));
    const dcpLabel = dcpThresholds.map(({ label }) => label).join(' / ');
    const threshold = summary.nativeCompaction?.thresholdTokens;
    // The host can still be showing a step from a different model.
    const nativePct = limit != null && limit === summary.contextLimit
      && Number.isFinite(threshold) && threshold > 0 && threshold <= limit
      ? threshold / limit * 100
      : null;
    const nativeLabel = nativePct != null
      ? `${Number(nativePct.toFixed(1))}%`
      : summary.nativeCompaction?.enabled === false ? i18n.autoCompactionOff : i18n.unknownWindow;
    const nativeDistance = nativePct == null || headline.tokens == null ? null : threshold - headline.tokens;
    const nativeDetail = nativeDistance == null ? '' : nativeDistance > 0
      ? `${i18n.nativeHeadroom}${fmt(nativeDistance)} ${nativeDistance === 1 ? 'token' : 'tokens'}`
      : i18n.nativeReached;
    const nativeTitle = nativePct == null ? '' : escapeAttr(
      `${i18n.autoCompaction} ${nativeLabel} (${fmt(threshold)} tokens)`
      + (nativeDetail ? ` · ${headline.fromHost ? '' : i18n.nativeEstimate}${nativeDetail}` : ''),
    );
    const ticks = thresholdMarkers([
      ...dcpThresholds.map(({ pct, className, title, label }) => ({
        pct, className, title: escapeAttr(`${title} ${label}`),
      })),
      { pct: nativePct, className: 'ctx-tick native', title: nativeTitle },
    ]);
    const nativeCaption = nativeTitle ? `<span title="${nativeTitle}">OpenCode ${nativeLabel}</span>` : `OpenCode ${nativeLabel}`;
    const dcpBlocks = dcp?.blocks || [];
    const formatBlockSize = tokens => Number.isFinite(tokens) ? fmtK(tokens) : '—';
    const dcpRowsHtml = dcpBlocks.map((b) => {
      // Older services omit beforeTokens. Their smaller input can look like
      // growth when a summary was replaced. An explicit null means unknown.
      const { beforeTokens = b.compressedTokens, summaryTokens } = b;
      const hasSizes = Number.isFinite(beforeTokens) && Number.isFinite(summaryTokens);
      const savings = b.beforeTokens === undefined
        ? (beforeTokens >= summaryTokens ? beforeTokens - summaryTokens : null)
        : b.savedTokens;
      const sizes = `${formatBlockSize(beforeTokens)} → ${formatBlockSize(summaryTokens)}`;
      const label = savings < 0 ? i18n.blockGrowth : i18n.blockSavings;
      const savingsLabel = hasSizes && Number.isFinite(savings) ? ` · ${label} ${fmtK(Math.abs(savings))}` : '';
      return `
        <div class="dcp-row">
          <span><b>${escapeText(b.id)}</b> <span class="muted">${escapeText(b.range ?? '')}</span></span>
          <span class="num" title="${escapeAttr(i18n.blockSizesTip)}">${sizes}${savingsLabel}</span>
        </div>`;
    }).join('');
    const dcpToolRowHtml =
      (dcp?.prunedToolCount || 0) > 0
        ? `<div class="dcp-row"><span class="muted">${i18n.toolPrune} (${dcp.prunedToolCount})</span><span class="num">-${fmtK(dcp.prunedToolTokens)}</span></div>`
        : '';
    const dcpEmptyHtml = !dcpRowsHtml && !dcpToolRowHtml ? `<div class="sub">${i18n.noDcp}</div>` : '';
    const hasDcpSavings = (dcp?.totalSavedTokens || 0) > 0;
    const dcpSummaryRight = hasDcpSavings
      ? `${i18n.cumulativeSavings} ${fmtK(dcp.totalSavedTokens)}`
      : `${dcpBlocks.length} ${i18n.blocks}`;
    const dcpSavingsTitle = hasDcpSavings ? ` title="${escapeAttr(i18n.cumulativeSavingsTip)}"` : '';

    root.innerHTML = `
      <div class="grid">
        ${windowCard(summary, i18n, headline)}
        <div class="card">
          <div class="card-top">
            <span class="label" title="${i18n.cacheRateTip}">${i18n.cacheRate}</span>
            <span class="sub num">${fmtK(summary.cacheRead)}</span>
          </div>
          <span class="big num">${summary.cacheHitRate == null ? '—' : `${summary.cacheHitRate}%`}</span>
          <span class="sub num">${i18n.cacheRead} ${fmt(summary.cacheRead)} · ${i18n.cacheWrite} ${fmt(summary.cacheWrite || 0)}</span>
          <span class="sub num">${i18n.incInput} ${fmt(summary.nonCachedInput)} · ${i18n.output} ${fmt(summary.outputTokens)}</span>
        </div>
      </div>

      <div class="card">
        <div class="card-top">
          <span class="label">${i18n.totalCtx}</span>
          <span class="sub num">${tokensLabel} / ${limitLabel}</span>
        </div>
        <div class="ctx-track">
          <span class="ctx-fill" style="width:${totalBarWidth.toFixed(1)}%"></span>
          ${ticks}
        </div>
        <div class="card-top" style="margin-top:2px">
          <span class="sub num">${i18n.used} ${usageLabel}</span>
          <span class="sub num"${dcpTitle}>${dcpName} ${dcpLabel} · ${nativeCaption}</span>
        </div>
      </div>

      <div class="card">
        <div class="card-top">
          <span class="label">${i18n.dcpTitle}</span>
          <span class="sub num"${dcpSavingsTitle}>${dcpSummaryRight}</span>
        </div>
        <div class="dcp-list">
          ${dcpRowsHtml}
          ${dcpToolRowHtml}
          ${dcpEmptyHtml}
        </div>
      </div>

      <div class="card">
        <div class="card-top">
          <span class="label">${i18n.breakdownTitle}</span>
          <span class="sub num">${fmt(summary.totalTokens)} tokens</span>
        </div>
        <div class="meter-list">${meterListHtml}</div>
      </div>

      ${mcpListCard(i18n.enabledMcp, mcpLists.enabled, i18n.noMcp)}
      ${mcpListCard(i18n.disabledMcp, mcpLists.disabled, i18n.noMcp)}

      <section class="section">
        <div class="cols">
          <span class="label">MODULES</span>
          <span class="cell">Share</span>
          <span class="cell">Tokens</span>
        </div>
        <div>${groupsHtml}</div>
      </section>
    `;

    root.querySelectorAll('.group-head').forEach((el) => {
      el.addEventListener('click', () => {
        const grp = el.closest('.group');
        if (!grp) return;
        const gid = grp.getAttribute('data-gid');
        if (openGroups.has(gid)) {
          openGroups.delete(gid);
          grp.classList.remove('open');
        } else {
          openGroups.add(gid);
          grp.classList.add('open');
        }
      });
    });

    const btn = document.getElementById('oc-ci-refresh');
    if (btn) btn.addEventListener('click', () => { lastPanelSig = ''; void refresh(); });
  }

  async function inspectSession(sessionId, directory, liveMcps) {
    const res = await serviceRequest('/inspect', {
      sessionId, directory, liveMcps, includeCompaction: true, includeMcpLists: true,
    });
    if (!res || res.status !== 200 || !res.body) return null;
    return JSON.parse(res.body);
  }

  let inflight = false;
  async function refresh() {
    if (inflight || document.hidden || !currentSessionId || awaitingDirectorySession) return;
    const generation = scopeGeneration;
    const sessionId = currentSessionId;
    const directory = currentDirectory;
    inflight = true;
    try {
      let liveMcps = null;
      try {
        const mcpRes = await hostApiRequest('/api/mcp');
        if (mcpRes && mcpRes.status === 200 && mcpRes.body) {
          const parsed = JSON.parse(mcpRes.body);
          if (Array.isArray(parsed.data)) liveMcps = parsed.data;
        }
      } catch {}

      if (generation !== scopeGeneration) return;
      const data = await inspectSession(sessionId, directory, liveMcps);
      if (generation !== scopeGeneration || !data) return;
      if (data.session?.sessionId && data.session.sessionId !== sessionId) return;
      lastInspectData = data;
      renderCurrent();
    } catch {} finally {
      inflight = false;
      if (generation !== scopeGeneration) void refresh();
    }
  }

  sendToHost({ type: 'hello' });
  setInterval(() => {
    if (!document.hidden) void refresh();
  }, 1000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void refresh();
  });
})();

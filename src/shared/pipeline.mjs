import { TOKENS, getTaskColor, getContrastInk } from '../theme/tokens.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';
const VALID_KINDS = new Set(['F', 'B', 'W']);

/**
 * 校验结构化任务事件列表：
 * - 字段类型与范围合法
 * - 任务 ID 唯一
 * - 同一 Stage 上任务无重叠
 * - 所有依赖任务存在且结束时间不晚于当前任务开始时间
 */
export function validateSchedule(tasks, { stages = 4 } = {}) {
  const errors = [];
  if (!Array.isArray(tasks)) {
    return { ok: false, errors: ['tasks must be an array'] };
  }

  const byId = new Map();
  const byStage = Array.from({ length: stages }, () => []);

  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    if (!t || typeof t !== 'object') {
      errors.push(`tasks[${i}] must be an object`);
      continue;
    }
    if (!t.id || typeof t.id !== 'string') {
      errors.push(`tasks[${i}] missing string id`);
      continue;
    }
    if (byId.has(t.id)) {
      errors.push(`Duplicate task id: ${t.id}`);
    } else {
      byId.set(t.id, t);
    }

    if (!VALID_KINDS.has(t.kind)) {
      errors.push(`Task ${t.id} has invalid kind "${t.kind}" (expected F/B/W)`);
    }
    if (!Number.isInteger(t.stage) || t.stage < 0 || t.stage >= stages) {
      errors.push(`Task ${t.id} has out-of-range stage ${t.stage} (expected 0..${stages - 1})`);
    } else {
      byStage[t.stage].push(t);
    }
    if (typeof t.start !== 'number' || t.start < 0) {
      errors.push(`Task ${t.id} has invalid start ${t.start}`);
    }
    if (typeof t.duration !== 'number' || t.duration <= 0) {
      errors.push(`Task ${t.id} has invalid duration ${t.duration}`);
    }
    if (!Array.isArray(t.dependsOn)) {
      errors.push(`Task ${t.id} missing dependsOn array`);
    }
  }

  // 检查同一 Stage 内时间无重叠
  for (let s = 0; s < stages; s++) {
    const sorted = [...byStage[s]].sort((a, b) => a.start - b.start);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      if (prev.start + prev.duration > curr.start + 1e-6) {
        errors.push(
          `Stage ${s} overlap: ${prev.id} [${prev.start}, ${prev.start + prev.duration}] vs ${curr.id} [${curr.start}, ${curr.start + curr.duration}]`
        );
      }
    }
  }

  // 检查前置依赖完整性与时序正确性
  for (const t of tasks) {
    if (!t || !Array.isArray(t.dependsOn)) continue;
    for (const depId of t.dependsOn) {
      const dep = byId.get(depId);
      if (!dep) {
        errors.push(`Task ${t.id} depends on unknown task ${depId}`);
        continue;
      }
      if (dep.start + dep.duration > t.start + 1e-6) {
        errors.push(
          `Dependency violation: ${dep.id} ends at ${dep.start + dep.duration}, after ${t.id} starts at ${t.start}`
        );
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

/**
 * 根据结构化调度计算某一 Stage 在 logicalTime 时刻保留的激活值块数
 * 默认：F 执行到一半/完成即计入占用，对应 B 完成时释放
 */
export function computeActivationAt(tasks, logicalTime, { stage = 0, releaseAtEnd = true } = {}) {
  let count = 0;
  for (const task of tasks) {
    if (task.stage !== stage) continue;
    if (task.kind === 'F') {
      const acquireTime = task.start + task.duration * 0.5;
      if (logicalTime >= acquireTime) count += 1;
    } else if (task.kind === 'B') {
      const releaseTime = releaseAtEnd ? task.start + task.duration * 0.85 : task.start + task.duration * 0.5;
      if (logicalTime >= releaseTime) count -= 1;
    }
  }
  return Math.max(0, count);
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutQuad(t) {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function svgEl(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== undefined && v !== null) {
      node.setAttribute(k, String(v));
    }
  }
  if (parent) parent.appendChild(node);
  return node;
}

/**
 * 在 SVG 中绘制贴合论文 Fig. 4 / Fig. 7 风格的水平图例
 */
export function renderPaperLegendSvg(
  svg,
  {
    x = 60,
    y = 36,
    items = ['bubble', 'forward', 'backward', 'weightGrad', 'dependency', 'activation'],
    fontSize = 18
  } = {}
) {
  const group = svgEl('g', { class: 'paper-legend' }, svg);
  let cursorX = x;
  const h = 26;
  const stroke = TOKENS.colors.gridLine;

  const defs = {
    bubble: { label: 'Bubble', type: 'box', fill: TOKENS.colors.bubbleCell, width: 132 },
    forward: { label: 'Forward (F)', type: 'ramp', colors: TOKENS.colors.forwardRamp, width: 230 },
    backward: { label: 'Backward (B)', type: 'ramp', colors: TOKENS.colors.backwardRamp, width: 244 },
    weightGrad: { label: 'Weight Grad (W)', type: 'box', fill: TOKENS.colors.weightGrad, width: 222 },
    dependency: { label: 'Dependency', type: 'arrow', width: 184 },
    activation: { label: '激活值显存', type: 'box', fill: TOKENS.colors.activation, width: 170 }
  };

  for (const key of items) {
    const def = typeof key === 'string' ? defs[key] : key;
    if (!def) continue;

    let swatchW = 28;
    if (def.type === 'ramp') {
      const sw = 20;
      swatchW = sw * def.colors.length;
      def.colors.forEach((c, idx) => {
        svgEl(
          'rect',
          {
            x: cursorX + idx * sw,
            y,
            width: sw,
            height: h,
            fill: c,
            stroke,
            'stroke-width': 1.5
          },
          group
        );
      });
    } else if (def.type === 'arrow') {
      swatchW = 46;
      const ay = y + h / 2;
      svgEl(
        'line',
        {
          x1: cursorX + 10,
          y1: ay,
          x2: cursorX + swatchW,
          y2: ay,
          stroke,
          'stroke-width': 2,
          'stroke-dasharray': '5 3'
        },
        group
      );
      svgEl(
        'polygon',
        {
          points: `${cursorX},${ay} ${cursorX + 11},${ay - 5} ${cursorX + 11},${ay + 5}`,
          fill: stroke
        },
        group
      );
    } else {
      svgEl(
        'rect',
        {
          x: cursorX,
          y,
          width: swatchW,
          height: h,
          fill: def.fill,
          stroke,
          'stroke-width': 1.5
        },
        group
      );
    }

    const labelNode = svgEl(
      'text',
      {
        x: cursorX + swatchW + 10,
        y: y + h / 2 + fontSize * 0.35,
        'font-size': fontSize,
        'font-weight': 500,
        fill: TOKENS.colors.inkDark
      },
      group
    );
    labelNode.textContent = def.label;

    cursorX += def.width || 180;
  }

  return group;
}

/**
 * 构建贴合 MEPipe 原论文 Fig. 4 / Fig. 7 视觉风格的 SVG 流水线场景
 * 返回 { updateAt(logicalTime), svg, layout } 供 window.renderAt(seconds) 确定性调用
 */
export function createPaperPipelineScene(svg, config) {
  const {
    width = 1600,
    height = 900,
    title = '',
    subtitle = '',
    caption = '',
    stages = 4,
    slots = 13,
    tasks = [],
    arrows = [],
    legendItems = ['bubble', 'forward', 'backward', 'dependency', 'activation'],
    labelMode = 'paper', // 'paper' | 'explicit'
    revealMode = 'step-fade', // 'step-fade' | 'instant' | 'sweep'
    fadeSpan = 0.78, // 覆盖单步约 78% 时长的平滑缓动，消除逐格停顿卡顿感
    showPlayhead = false,
    showActiveBorder = true,
    showActivation = true,
    activationStage = 0,
    activationMaxSlots = 8,
    activationUnitLabel = 'A/8',
    queue = null, // { capacity, events: [{ time, action: 'enqueue'|'dequeue', slot }] } 供 E 复用 Fig.7 队列
    gridRect = {
      x: 180,
      y: queue ? 205 : 165,
      w: 1350,
      h: showActivation ? (queue ? 410 : 440) : 540
    }
  } = config;

  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.innerHTML = '';

  const defs = svgEl('defs', {}, svg);
  const marker = svgEl(
    'marker',
    {
      id: 'mepipe-dep-arrow',
      viewBox: '0 0 10 10',
      refX: '8.5',
      refY: '5',
      markerWidth: '6.5',
      markerHeight: '6.5',
      orient: 'auto-start-reverse'
    },
    defs
  );
  svgEl('path', { d: 'M 0 1.2 L 9 5 L 0 8.8 z', fill: TOKENS.colors.dependency }, marker);

  // 白色纯学术背景
  svgEl('rect', { x: 0, y: 0, width, height, fill: TOKENS.colors.bg }, svg);

  // 标题与图例
  if (title) {
    const tNode = svgEl(
      'text',
      {
        x: 56,
        y: 54,
        'font-size': 30,
        'font-weight': 700,
        fill: TOKENS.colors.inkDark
      },
      svg
    );
    tNode.textContent = title;
  }

  if (subtitle) {
    const sNode = svgEl(
      'text',
      {
        x: width - 56,
        y: 52,
        'text-anchor': 'end',
        'font-size': 20,
        'font-weight': 600,
        fill: TOKENS.colors.accent
      },
      svg
    );
    sNode.textContent = subtitle;
  }

  if (legendItems && legendItems.length > 0) {
    renderPaperLegendSvg(svg, {
      x: 56,
      y: title ? 78 : 34,
      items: legendItems,
      fontSize: 18
    });
  }

  // 图表主体网格
  const rowH = gridRect.h / stages;
  const slotW = gridRect.w / slots;
  const gridGroup = svgEl('g', { class: 'paper-grid' }, svg);

  for (let s = 0; s < stages; s++) {
    const ry = gridRect.y + s * rowH;
    const label = svgEl(
      'text',
      {
        x: gridRect.x - 22,
        y: ry + rowH / 2 + 8,
        'text-anchor': 'end',
        'font-size': 24,
        'font-weight': 600,
        fill: TOKENS.colors.inkDark
      },
      gridGroup
    );
    label.textContent = `Stage ${s}`;

    for (let t = 0; t < slots; t++) {
      svgEl(
        'rect',
        {
          x: gridRect.x + t * slotW,
          y: ry,
          width: slotW,
          height: rowH,
          fill: TOKENS.colors.bubbleCell,
          stroke: '#CBD5E1',
          'stroke-width': 1
        },
        gridGroup
      );
    }

    svgEl(
      'rect',
      {
        x: gridRect.x,
        y: ry,
        width: gridRect.w,
        height: rowH,
        fill: 'none',
        stroke: TOKENS.colors.gridLine,
        'stroke-width': 2
      },
      gridGroup
    );
  }

  // 底部逻辑时间刻度（支持高亮当前步数）
  const tickY = gridRect.y + gridRect.h + 26;
  const tickNodes = [];
  for (let t = 0; t <= slots; t++) {
    const tx = gridRect.x + t * slotW;
    const tick = svgEl(
      'text',
      {
        x: tx,
        y: tickY,
        'text-anchor': 'middle',
        'font-size': 15,
        'font-weight': 500,
        fill: TOKENS.colors.inkMuted
      },
      gridGroup
    );
    tick.textContent = `t=${t}`;
    tickNodes.push(tick);
  }

  if (caption) {
    const cap = svgEl(
      'text',
      {
        x: gridRect.x + gridRect.w / 2,
        y: tickY + 34,
        'text-anchor': 'middle',
        'font-size': 22,
        'font-weight': 600,
        fill: TOKENS.colors.inkDark
      },
      gridGroup
    );
    cap.textContent = caption;
  }

  // 可选：Fig. 7 顶部权重梯度 GEMM 队列面板（供 E 直接复用）
  let queueSlots = [];
  let queueCountText = null;
  if (queue) {
    const qCap = queue.capacity || 8;
    const qW = qCap * 28;
    const qH = 38;
    const qX = gridRect.x + gridRect.w * 0.44 - qW / 2;
    const qY = gridRect.y - 68;

    const qLabel = svgEl(
      'text',
      {
        x: qX - 16,
        y: qY + 25,
        'text-anchor': 'end',
        'font-size': 18,
        'font-weight': 600,
        fill: TOKENS.colors.inkDark
      },
      svg
    );
    qLabel.textContent = queue.label || 'W-GEMM Queue';

    for (let i = 0; i < qCap; i++) {
      svgEl(
        'rect',
        {
          x: qX + i * 28,
          y: qY,
          width: 28,
          height: qH,
          fill: TOKENS.colors.bubbleCell,
          stroke: TOKENS.colors.gridLine,
          'stroke-width': 1.5
        },
        svg
      );
      const fillBox = svgEl(
        'rect',
        {
          x: qX + i * 28 + 1,
          y: qY + 1,
          width: 26,
          height: qH - 2,
          fill: TOKENS.colors.weightGrad,
          opacity: 0
        },
        svg
      );
      queueSlots.push(fillBox);
    }

    queueCountText = svgEl(
      'text',
      {
        x: qX + qW + 14,
        y: qY + 25,
        'font-size': 17,
        'font-weight': 600,
        fill: TOKENS.colors.weightGrad
      },
      svg
    );
  }

  // 任务块层（先建立主格子与依赖箭头层，最顶层建立当前步加粗边框层避免被邻格遮挡）
  const taskLayer = svgEl('g', { class: 'paper-tasks' }, svg);
  const arrowLayer = svgEl('g', { class: 'paper-arrows' }, svg);
  const activeBorderLayer = svgEl('g', { class: 'paper-active-borders' }, svg);
  const taskMap = new Map();

  const taskItems = tasks.map((task) => {
    const x = gridRect.x + task.start * slotW;
    const y = gridRect.y + task.stage * rowH;
    const targetW = task.duration * slotW;
    const fill = getTaskColor(task.kind, task.microBatch ?? 0, { useRamp: true });
    const textFill = getContrastInk(fill);

    const g = svgEl('g', { opacity: 0 }, taskLayer);
    const rect = svgEl(
      'rect',
      {
        x,
        y,
        width: revealMode === 'sweep' ? 0 : targetW,
        height: rowH,
        fill,
        stroke: TOKENS.colors.gridLine,
        'stroke-width': 1.8
      },
      g
    );

    const mainLabel =
      task.label !== undefined
        ? task.label
        : labelMode === 'explicit'
          ? `${task.kind} m${task.microBatch ?? 0}·${task.slice ?? 0}`
          : task.kind === 'W'
            ? (targetW < 26 ? '' : 'W')
            : String(task.slice ?? 0);

    const fontSize =
      labelMode === 'paper'
        ? (task.kind === 'W' ? (targetW < 42 ? 15 : 18) : (targetW < 42 ? 18 : 26))
        : (targetW < 64 ? 15 : 19);

    const text = svgEl(
      'text',
      {
        x: x + targetW / 2,
        y: y + rowH / 2 + fontSize * 0.34,
        'text-anchor': 'middle',
        'font-size': fontSize,
        'font-weight': 700,
        fill: textFill,
        opacity: revealMode === 'sweep' ? 0 : 1
      },
      g
    );
    text.textContent = mainLabel;

    let badge = null;
    if (labelMode === 'paper' && targetW >= 46 && task.kind !== 'W') {
      badge = svgEl(
        'text',
        {
          x: x + targetW - 7,
          y: y + 18,
          'text-anchor': 'end',
          'font-size': 12,
          'font-weight': 700,
          fill: textFill,
          opacity: revealMode === 'sweep' ? 0 : 0.9
        },
        g
      );
      badge.textContent = `${task.kind}${task.microBatch ?? 0}`;
    }

    const activeRect = showActiveBorder
      ? svgEl(
          'rect',
          {
            x: x + 1,
            y: y + 1,
            width: Math.max(4, targetW - 2),
            height: Math.max(4, rowH - 2),
            fill: 'none',
            stroke: TOKENS.colors.inkDark,
            'stroke-width': 4,
            opacity: 0
          },
          activeBorderLayer
        )
      : null;

    const item = {
      task,
      g,
      rect,
      text,
      badge,
      activeRect,
      x,
      y,
      targetW,
      h: rowH,
      cx: x + targetW / 2,
      cy: y + rowH / 2
    };
    taskMap.set(task.id, item);
    return item;
  });

  // 虚线依赖箭头层（参考 Fig. 4 的指向规范）
  const arrowItems = arrows
    .map((edge) => {
      const fromItem = taskMap.get(edge.from);
      const toItem = taskMap.get(edge.to);
      if (!fromItem || !toItem) return null;

      const dx = toItem.cx - fromItem.cx;
      const dy = toItem.cy - fromItem.cy;
      const len = Math.hypot(dx, dy) || 1;
      const padStart = Math.min(18, len * 0.22);
      const padEnd = Math.min(20, len * 0.24);

      const x1 = fromItem.cx + (dx / len) * padStart;
      const y1 = fromItem.cy + (dy / len) * padStart;
      const x2 = toItem.cx - (dx / len) * padEnd;
      const y2 = toItem.cy - (dy / len) * padEnd;

      const line = svgEl(
        'line',
        {
          x1,
          y1,
          x2,
          y2,
          stroke: TOKENS.colors.dependency,
          'stroke-width': 2.2,
          'stroke-dasharray': '6 4',
          'marker-end': 'url(#mepipe-dep-arrow)',
          opacity: 0
        },
        arrowLayer
      );

      return { fromTask: fromItem.task, toTask: toItem.task, line, x1, y1, x2, y2 };
    })
    .filter(Boolean);

  // 可选时间游标线（默认关闭，保留兼容选项）
  const playhead = showPlayhead
    ? svgEl(
        'line',
        {
          x1: gridRect.x,
          y1: gridRect.y - 14,
          x2: gridRect.x,
          y2: gridRect.y + gridRect.h + 8,
          stroke: TOKENS.colors.highlight,
          'stroke-width': 3
        },
        svg
      )
    : null;

  // 底部激活值显存状态栏
  let memBlocks = [];
  let memStatusText = null;
  let peakCounter = 0;

  if (showActivation) {
    const panelY = caption ? tickY + 56 : tickY + 26;
    const panelH = Math.min(126, height - panelY - 26);

    svgEl(
      'rect',
      {
        x: 56,
        y: panelY,
        width: width - 112,
        height: panelH,
        fill: TOKENS.colors.surfaceMuted,
        stroke: TOKENS.colors.border,
        'stroke-width': 1.5
      },
      svg
    );

    const memTitle = svgEl(
      'text',
      {
        x: 84,
        y: panelY + 38,
        'font-size': 21,
        'font-weight': 700,
        fill: TOKENS.colors.inkDark
      },
      svg
    );
    memTitle.textContent = `Stage ${activationStage} 激活值生命周期（每完成前向切片 +${activationUnitLabel}，对应反向完成后释放）`;

    memStatusText = svgEl(
      'text',
      {
        x: width - 84,
        y: panelY + 38,
        'text-anchor': 'end',
        'font-size': 22,
        'font-weight': 700,
        fill: TOKENS.colors.activation
      },
      svg
    );

    const slotAreaW = width - 168;
    const gap = 12;
    const boxW = (slotAreaW - gap * (activationMaxSlots - 1)) / activationMaxSlots;
    const boxY = panelY + 56;
    const boxH = Math.max(32, panelH - 72);

    for (let i = 0; i < activationMaxSlots; i++) {
      const bx = 84 + i * (boxW + gap);
      svgEl(
        'rect',
        {
          x: bx,
          y: boxY,
          width: boxW,
          height: boxH,
          fill: TOKENS.colors.bubble,
          stroke: TOKENS.colors.border,
          'stroke-width': 1.2
        },
        svg
      );
      const slotGroup = svgEl('g', { opacity: 0 }, svg);
      const fillRect = svgEl(
        'rect',
        {
          x: bx,
          y: boxY,
          width: boxW,
          height: boxH,
          fill: TOKENS.colors.activation,
          stroke: TOKENS.colors.gridLine,
          'stroke-width': 1.5
        },
        slotGroup
      );
      const text = svgEl(
        'text',
        {
          x: bx + boxW / 2,
          y: boxY + boxH / 2 + 6,
          'text-anchor': 'middle',
          'font-size': 16,
          'font-weight': 700,
          fill: '#FFFFFF'
        },
        slotGroup
      );
      text.textContent = `Act #${i + 1}`;
      memBlocks.push({ slotGroup, fillRect, text });
    }
  }

  function updateAt(logicalTime) {
    const clampedT = Math.max(0, Math.min(slots, logicalTime));
    if (playhead) {
      const cursorX = gridRect.x + clampedT * slotW;
      playhead.setAttribute('x1', String(cursorX));
      playhead.setAttribute('x2', String(cursorX));
    }

    // 底部时间刻度柔和切换颜色与字重，固定字号避免文字上下跳动
    const activeTick = clampedT >= slots ? slots : Math.floor(clampedT);
    tickNodes.forEach((tick, idx) => {
      const isActive = idx === activeTick;
      tick.setAttribute('fill', isActive ? TOKENS.colors.accent : TOKENS.colors.inkMuted);
      tick.setAttribute('font-weight', isActive ? '700' : '500');
    });

    for (const item of taskItems) {
      const { task, g, rect, text, badge, activeRect, targetW } = item;
      const elapsed = clampedT - task.start;

      if (elapsed < 0) {
        g.setAttribute('opacity', '0');
        g.setAttribute('transform', 'translate(0, 0)');
        if (activeRect) {
          activeRect.setAttribute('opacity', '0');
          activeRect.setAttribute('transform', 'translate(0, 0)');
        }
        continue;
      }

      if (revealMode === 'sweep') {
        const frac = Math.min(1, elapsed / task.duration);
        g.setAttribute('opacity', '1');
        g.setAttribute('transform', 'translate(0, 0)');
        rect.setAttribute('width', String(targetW * frac));
        text.setAttribute('opacity', frac >= 0.42 ? '1' : '0');
        if (badge) badge.setAttribute('opacity', frac >= 0.65 ? '0.9' : '0');
        if (activeRect) {
          const isRunning = clampedT >= task.start && clampedT < task.start + task.duration && clampedT < slots;
          activeRect.setAttribute('opacity', isRunning ? '1' : '0');
        }
      } else {
        // 保证 0.5 宽度的绿色 W 条也拥有充足缓动帧数，配合 5px 流向微位移顺滑落位
        const span = revealMode === 'instant' ? 0 : Math.max(0.48, Math.min(fadeSpan, task.duration * 0.85));
        const p = span > 0 ? easeOutCubic(elapsed / span) : 1;
        const offset = (1 - p) * 5;
        const dx = task.kind === 'F' ? -offset : task.kind === 'B' ? offset : 0;
        const dy = task.kind === 'W' ? -offset : 0;
        const translateStr = `translate(${dx.toFixed(2)}, ${dy.toFixed(2)})`;

        g.setAttribute('opacity', p.toFixed(3));
        g.setAttribute('transform', translateStr);
        rect.setAttribute('width', String(targetW));
        text.setAttribute('opacity', '1');
        if (badge) badge.setAttribute('opacity', '0.9');

        if (activeRect) {
          activeRect.setAttribute('transform', translateStr);
          if (clampedT >= slots - 0.02) {
            activeRect.setAttribute('opacity', '0');
          } else {
            const inAlpha = easeOutCubic(elapsed / 0.34);
            const fadeOutStart = task.start + task.duration - 0.12;
            const outAlpha = 1 - easeInOutQuad(clamp01((clampedT - fadeOutStart) / 0.38));
            activeRect.setAttribute('opacity', (inAlpha * outAlpha).toFixed(3));
          }
        }
      }
    }

    // 虚线依赖箭头：顺着依赖方向平滑伸展 + 淡入
    for (const edge of arrowItems) {
      const elapsed = clampedT - edge.toTask.start;
      if (elapsed <= 0) {
        edge.line.setAttribute('opacity', '0');
      } else if (revealMode === 'step-fade') {
        const arrowSpan = 0.48;
        const p = easeOutCubic(elapsed / arrowSpan);
        if (p < 0.08) {
          edge.line.setAttribute('opacity', '0');
        } else {
          const curX2 = edge.x1 + (edge.x2 - edge.x1) * p;
          const curY2 = edge.y1 + (edge.y2 - edge.y1) * p;
          edge.line.setAttribute('x2', curX2.toFixed(2));
          edge.line.setAttribute('y2', curY2.toFixed(2));
          edge.line.setAttribute('opacity', (p * 0.92).toFixed(3));
        }
      } else {
        edge.line.setAttribute('x2', String(edge.x2));
        edge.line.setAttribute('y2', String(edge.y2));
        edge.line.setAttribute('opacity', elapsed >= 0.25 ? '0.92' : '0');
      }
    }

    // 顶部 W-GEMM 队列：连续缓动填充与出队，避免单帧闪烁
    if (queue && queueSlots.length > 0) {
      let smoothQ = 0;
      for (const ev of queue.events || []) {
        if (clampedT > ev.time) {
          const delta = clampedT - ev.time;
          smoothQ += ev.action === 'enqueue'
            ? easeOutCubic(delta / 0.42)
            : -easeInOutQuad(delta / 0.42);
        }
      }
      smoothQ = Math.max(0, Math.min(queueSlots.length, smoothQ));
      queueSlots.forEach((fillBox, idx) => {
        const slotAlpha = clamp01(smoothQ - idx);
        fillBox.setAttribute('opacity', slotAlpha.toFixed(3));
      });
      if (queueCountText) {
        queueCountText.textContent = `队列中：${Math.round(smoothQ)} 个 W 任务`;
      }
    }

    // 底部激活值显存：连续缓动增减 + 3.5px 柔和沉降
    if (showActivation) {
      let smoothAct = 0;
      for (const t of tasks) {
        if (t.stage !== activationStage) continue;
        if (t.kind === 'F') {
          const startAt = t.start + t.duration * 0.25;
          if (clampedT > startAt) {
            smoothAct += easeOutCubic((clampedT - startAt) / 0.55);
          }
        } else if (t.kind === 'B') {
          const releaseAt = t.start + t.duration * 0.45;
          if (clampedT > releaseAt) {
            smoothAct -= easeInOutQuad((clampedT - releaseAt) / 0.55);
          }
        }
      }
      smoothAct = Math.max(0, Math.min(activationMaxSlots, smoothAct));
      const displayCount = Math.round(smoothAct);

      if (clampedT <= 0.01) {
        peakCounter = 0;
      } else {
        let maxSeen = 0;
        for (const t of tasks) {
          if (t.stage === activationStage && t.kind === 'F') {
            const sampleT = t.start + t.duration * 0.85;
            if (sampleT <= clampedT) {
              maxSeen = Math.max(maxSeen, computeActivationAt(tasks, sampleT, { stage: activationStage }));
            }
          }
        }
        peakCounter = Math.max(displayCount, maxSeen);
      }

      memBlocks.forEach((b, idx) => {
        const slotAlpha = clamp01(smoothAct - idx);
        const liftY = (1 - slotAlpha) * 3.5;
        b.slotGroup.setAttribute('opacity', slotAlpha.toFixed(3));
        b.slotGroup.setAttribute('transform', `translate(0, ${liftY.toFixed(2)})`);
      });

      if (memStatusText) {
        memStatusText.textContent = `当前：${displayCount} × ${activationUnitLabel}   |   峰值：${peakCounter} × ${activationUnitLabel}   |   t = ${clampedT.toFixed(1)}`;
      }
    }
  }

  return {
    svg,
    layout: { gridRect, rowH, slotW },
    updateAt
  };
}

/**
 * 面向正式动画场景的完整语义与事件流验证器（参考修订方案 §9.2）：
 * - 独立推导 F/B/W 必须满足的跨阶段、VPP 回环、同层切片及本地队列依赖（不只信任 dependsOn）
 * - 追踪每个数据对象的精确生命周期（激活值 F->B，以及延迟 W 所需的 X/G 直到最后消费者完成才释放）
 * - 追踪各 Worker 本地 W-GEMM 队列的入队/出队与归属，拒绝跨卡执行、未就绪提前执行或过早释放
 * - 返回按时间排序的状态快照与 traceAt(t) 查询函数，供动画与校验共用同一数据源
 */
export function validateSceneSchedule(config, tasks, scope = { mode: 'complete_iteration' }) {
  const {
    p = 4,
    n = 4,
    s = 1,
    v = 1,
    splitWeightGrad = false,
    requireAllMicroBatchForwardBeforeBackward = true
  } = config || {};

  const mode = scope?.mode || 'complete_iteration';
  const externalReady = new Set(scope?.externalReadyTasks || []);
  const externalLiveData = scope?.externalLiveData || [];
  const totalChunks = p * v;
  const EPS = 1e-6;
  const errors = [];

  if (!Array.isArray(tasks)) {
    return { ok: false, errors: ['tasks must be an array'], snapshots: [], peakByStage: [], maxQueueByStage: [] };
  }

  const VALID_EXT_KINDS = new Set(['F', 'B', 'W', 'SYNC', 'UPDATE']);
  const byId = new Map();
  const byStage = Array.from({ length: p }, () => []);
  const fMap = new Map();
  const bMap = new Map();
  const wByOwnerB = new Map();

  const keyMSC = (m, sl, c) => `${m}:${sl}:${c}`;

  // 1. 基础字段、ID 唯一性及 Stage/Chunk 映射校验
  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i];
    if (!t || typeof t !== 'object') {
      errors.push(`tasks[${i}] must be an object`);
      continue;
    }
    if (!t.id || typeof t.id !== 'string') {
      errors.push(`tasks[${i}] missing string id`);
      continue;
    }
    if (byId.has(t.id)) {
      errors.push(`Duplicate task id: ${t.id}`);
    } else {
      byId.set(t.id, t);
    }
    if (!VALID_EXT_KINDS.has(t.kind)) {
      errors.push(`Task ${t.id} has invalid kind "${t.kind}"`);
    }
    if (!Number.isInteger(t.stage) || t.stage < 0 || t.stage >= p) {
      errors.push(`Task ${t.id} has invalid stage ${t.stage} (expected 0..${p - 1})`);
    } else {
      byStage[t.stage].push(t);
    }
    if (typeof t.start !== 'number' || Number.isNaN(t.start) || t.start < 0) {
      errors.push(`Task ${t.id} has invalid start ${t.start}`);
    }
    if (typeof t.duration !== 'number' || Number.isNaN(t.duration) || t.duration <= 0) {
      errors.push(`Task ${t.id} has invalid duration ${t.duration}`);
    }
    if (!Array.isArray(t.dependsOn)) {
      errors.push(`Task ${t.id} missing dependsOn array`);
    }

    if (t.kind === 'F' || t.kind === 'B') {
      const sl = t.slice ?? 0;
      const chunk = t.chunk ?? t.stage;
      if (chunk % p !== t.stage) {
        errors.push(`Task ${t.id} stage/chunk mismatch: chunk ${chunk} should map to stage ${chunk % p}, got ${t.stage}`);
      }
      if (!Number.isInteger(t.microBatch) || t.microBatch < 0 || t.microBatch >= n) {
        errors.push(`Task ${t.id} microBatch ${t.microBatch} out of range 0..${n - 1}`);
      }
      if (!Number.isInteger(sl) || sl < 0 || sl >= s) {
        errors.push(`Task ${t.id} slice ${sl} out of range 0..${s - 1}`);
      }
      if (!Number.isInteger(chunk) || chunk < 0 || chunk >= totalChunks) {
        errors.push(`Task ${t.id} chunk ${chunk} out of range 0..${totalChunks - 1}`);
      }
      const k = keyMSC(t.microBatch, sl, chunk);
      const targetMap = t.kind === 'F' ? fMap : bMap;
      if (targetMap.has(k)) {
        errors.push(`Duplicate ${t.kind} task for (m=${t.microBatch}, s=${sl}, c=${chunk}): ${t.id}`);
      } else {
        targetMap.set(k, t);
      }
    }
  }

  // 关联 W 与其所属 B 任务
  for (const t of tasks) {
    if (!t || t.kind !== 'W') continue;
    let ownerB = t.ownerBId ? byId.get(t.ownerBId) : null;
    if (!ownerB && t.microBatch !== undefined && t.chunk !== undefined) {
      ownerB = bMap.get(keyMSC(t.microBatch, t.slice ?? 0, t.chunk));
    }
    if (!ownerB && !externalReady.has(t.ownerBId)) {
      errors.push(`W task ${t.id} missing valid ownerB (${t.ownerBId || 'unspecified'})`);
    } else if (ownerB) {
      if (ownerB.stage !== t.stage) {
        errors.push(
          `Cross-worker W dequeue violation: ${t.id} runs on stage ${t.stage}, but owner ${ownerB.id} belongs to stage ${ownerB.stage}`
        );
      }
      if (!wByOwnerB.has(ownerB.id)) wByOwnerB.set(ownerB.id, []);
      wByOwnerB.get(ownerB.id).push(t);
    }
  }

  // 2. 完整迭代的任务覆盖度检查
  if (mode === 'complete_iteration') {
    for (let m = 0; m < n; m++) {
      for (let sl = 0; sl < s; sl++) {
        for (let c = 0; c < totalChunks; c++) {
          const k = keyMSC(m, sl, c);
          if (!fMap.has(k)) {
            errors.push(`Missing F task for (m=${m}, s=${sl}, c=${c})`);
          }
          if (!bMap.has(k)) {
            errors.push(`Missing B task for (m=${m}, s=${sl}, c=${c})`);
          } else if (splitWeightGrad) {
            const bTask = bMap.get(k);
            const ws = wByOwnerB.get(bTask.id) || [];
            if (ws.length === 0) {
              errors.push(`Missing W task(s) for B ${bTask.id}`);
            } else if (scope?.expectedWPerB && ws.length !== scope.expectedWPerB) {
              errors.push(`B ${bTask.id} expected ${scope.expectedWPerB} W tasks, got ${ws.length}`);
            }
          }
        }
      }
    }
  }

  // 3. 同一物理 GPU 时间无重叠检查（SYNC/UPDATE 如标注同阶段也检查）
  for (let st = 0; st < p; st++) {
    const sorted = [...byStage[st]].sort((a, b) => a.start - b.start || a.duration - b.duration);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      if (prev.start + prev.duration > curr.start + EPS) {
        errors.push(
          `Stage ${st} overlap: ${prev.id} [${prev.start}, ${prev.start + prev.duration}] vs ${curr.id} [${curr.start}, ${curr.start + curr.duration}]`
        );
      }
    }
  }

  // 4. 独立构造语义依赖并校验所有显式与隐式依赖边
  const checkEdge = (dep, target, reason) => {
    if (!dep || !target) return;
    if (dep.start + dep.duration > target.start + EPS) {
      errors.push(
        `Dependency violation (${reason}): ${dep.id} ends at ${(dep.start + dep.duration).toFixed(3)}, after ${target.id} starts at ${target.start.toFixed(3)}`
      );
    }
  };

  for (const t of tasks) {
    if (!t || !Array.isArray(t.dependsOn)) continue;
    for (const depId of t.dependsOn) {
      if (externalReady.has(depId)) continue;
      const dep = byId.get(depId);
      if (!dep) {
        errors.push(`Task ${t.id} depends on unknown task ${depId}`);
      } else {
        checkEdge(dep, t, 'explicit dependsOn');
      }
    }
  }

  for (const [k, fTask] of fMap.entries()) {
    const m = fTask.microBatch;
    const sl = fTask.slice ?? 0;
    const c = fTask.chunk ?? fTask.stage;
    if (c > 0) {
      const prevChunkF = fMap.get(keyMSC(m, sl, c - 1));
      if (prevChunkF) checkEdge(prevChunkF, fTask, 'cross-chunk F');
    }
    if (sl > 0) {
      const prevSliceF = fMap.get(keyMSC(m, sl - 1, c));
      if (prevSliceF) checkEdge(prevSliceF, fTask, 'same-chunk causal K/V F');
    }
  }

  for (const [k, bTask] of bMap.entries()) {
    const m = bTask.microBatch;
    const sl = bTask.slice ?? 0;
    const c = bTask.chunk ?? bTask.stage;
    const ownF = fMap.get(keyMSC(m, sl, c));
    if (ownF) checkEdge(ownF, bTask, 'F before matching B');

    if (requireAllMicroBatchForwardBeforeBackward && c === totalChunks - 1 && sl === s - 1) {
      for (let checkSl = 0; checkSl < s; checkSl++) {
        for (let checkC = 0; checkC < totalChunks; checkC++) {
          const mf = fMap.get(keyMSC(m, checkSl, checkC));
          if (mf) checkEdge(mf, bTask, 'all-slice micro-batch F before first B');
        }
      }
    }
    if (c < totalChunks - 1) {
      const nextChunkB = bMap.get(keyMSC(m, sl, c + 1));
      if (nextChunkB) checkEdge(nextChunkB, bTask, 'cross-chunk reverse B');
    }
    if (sl < s - 1) {
      const nextSliceB = bMap.get(keyMSC(m, sl + 1, c));
      if (nextSliceB) checkEdge(nextSliceB, bTask, 'same-chunk reverse slice K/V grad B');
    }
  }

  // 5. 离散时间事件模拟：验证数据生命周期（不掩盖重复释放/提前释放）与本地 W 队列
  // 同一时间点事件优先级：0=COMPLETE(释放/产出), 1=ENQUEUE(W就绪入队), 2=START(检查数据与出队)
  const events = [];
  const dataSpec = new Map(); // dataId -> { id, stage, label, consumers: Set<taskId> }

  for (const ext of externalLiveData) {
    dataSpec.set(ext.id, {
      id: ext.id,
      stage: ext.stage,
      label: ext.label || ext.id,
      kind: ext.kind || 'activation',
      consumers: new Set(ext.consumers || [])
    });
  }

  for (const fTask of fMap.values()) {
    const sl = fTask.slice ?? 0;
    const c = fTask.chunk ?? fTask.stage;
    const dataId = `act:m${fTask.microBatch}-s${sl}-c${c}`;
    const consumers = new Set();
    const matchB = bMap.get(keyMSC(fTask.microBatch, sl, c));
    if (matchB) {
      consumers.add(matchB.id);
      if (splitWeightGrad) {
        const ws = wByOwnerB.get(matchB.id) || [];
        for (const w of ws) consumers.add(w.id);
      }
    }
    dataSpec.set(dataId, {
      id: dataId,
      stage: fTask.stage,
      label: `Act m${fTask.microBatch}·s${sl}`,
      kind: 'activation',
      consumers
    });
  }

  for (const bTask of bMap.values()) {
    const ws = wByOwnerB.get(bTask.id) || [];
    if (splitWeightGrad && ws.length > 0) {
      const gradId = `grad:${bTask.id}`;
      dataSpec.set(gradId, {
        id: gradId,
        stage: bTask.stage,
        label: `X,G(${bTask.id})`,
        kind: 'wg-retained',
        consumers: new Set(ws.map((w) => w.id))
      });
    }
  }

  for (const t of tasks) {
    if (!t || typeof t.start !== 'number' || typeof t.duration !== 'number') continue;
    events.push({ time: t.start, priority: 2, type: 'START', task: t });
    events.push({ time: t.start + t.duration, priority: 0, type: 'COMPLETE', task: t });

    if (t.kind === 'W') {
      const ownerB = t.ownerBId ? byId.get(t.ownerBId) : bMap.get(keyMSC(t.microBatch, t.slice ?? 0, t.chunk));
      const readyAt =
        t.readyAt !== undefined
          ? t.readyAt
          : ownerB
            ? ownerB.start + ownerB.duration
            : 0;
      if (ownerB) {
        if (readyAt < ownerB.start - EPS || readyAt > ownerB.start + ownerB.duration + EPS) {
          errors.push(`W task ${t.id} readyAt=${readyAt} outside owner B ${ownerB.id} [${ownerB.start}, ${ownerB.start + ownerB.duration}]`);
        }
        if (t.start < readyAt - EPS) {
          errors.push(`W task ${t.id} starts at ${t.start} before input/gradient is ready at ${readyAt}`);
        }
      }
      events.push({ time: readyAt, priority: 1, type: 'ENQUEUE', task: t });
    }
  }

  events.sort((a, b) => {
    if (Math.abs(a.time - b.time) > EPS) return a.time - b.time;
    return a.priority - b.priority;
  });

  const liveData = new Map();
  for (const ext of externalLiveData) {
    liveData.set(ext.id, { ...dataSpec.get(ext.id), consumersRemaining: new Set(dataSpec.get(ext.id).consumers) });
  }
  const workerQueues = Array.from({ length: p }, () => []);
  const runningByStage = Array.from({ length: p }, () => null);
  const completedTasks = new Set(externalReady);
  const peakByStage = Array.from({ length: p }, () => 0);
  const maxQueueByStage = Array.from({ length: p }, () => 0);
  const snapshots = [];

  const captureSnapshot = (time) => {
    const liveByStage = Array.from({ length: p }, () => []);
    for (const item of liveData.values()) {
      if (item.stage >= 0 && item.stage < p) {
        liveByStage[item.stage].push({ id: item.id, label: item.label, kind: item.kind });
      }
    }
    const actCountByStage = liveByStage.map((arr) => arr.filter((d) => d.kind === 'activation').length);
    const totalDataByStage = liveByStage.map((arr) => arr.length);
    const queuesCopy = workerQueues.map((q) => [...q]);
    for (let st = 0; st < p; st++) {
      if (actCountByStage[st] > peakByStage[st]) peakByStage[st] = actCountByStage[st];
      if (queuesCopy[st].length > maxQueueByStage[st]) maxQueueByStage[st] = queuesCopy[st].length;
    }
    const snap = {
      time,
      liveByStage,
      actCountByStage,
      totalDataByStage,
      queuesByStage: queuesCopy,
      runningByStage: [...runningByStage]
    };
    if (snapshots.length > 0 && Math.abs(snapshots[snapshots.length - 1].time - time) <= EPS) {
      snapshots[snapshots.length - 1] = snap;
    } else {
      snapshots.push(snap);
    }
  };

  captureSnapshot(0);

  let idx = 0;
  while (idx < events.length) {
    const batchTime = events[idx].time;
    while (idx < events.length && Math.abs(events[idx].time - batchTime) <= EPS) {
      const ev = events[idx++];
      const t = ev.task;

      if (ev.type === 'COMPLETE') {
        completedTasks.add(t.id);
        if (t.stage >= 0 && t.stage < p && runningByStage[t.stage] === t.id) {
          runningByStage[t.stage] = null;
        }

        if (t.kind === 'F') {
          const sl = t.slice ?? 0;
          const c = t.chunk ?? t.stage;
          const dataId = `act:m${t.microBatch}-s${sl}-c${c}`;
          const spec = dataSpec.get(dataId);
          if (spec) {
            liveData.set(dataId, { ...spec, consumersRemaining: new Set(spec.consumers) });
          }
        } else if (t.kind === 'B') {
          const sl = t.slice ?? 0;
          const c = t.chunk ?? t.stage;
          const actId = `act:m${t.microBatch}-s${sl}-c${c}`;
          const actEntry = liveData.get(actId);
          if (actEntry) {
            actEntry.consumersRemaining.delete(t.id);
            // 仅当无剩余消费者时释放；若显式要求过早释放（反例测试），则在后续 W 启动时捕获错误
            if (actEntry.consumersRemaining.size === 0 || t.forceReleaseActivation === true) {
              liveData.delete(actId);
            }
          }
          if (splitWeightGrad) {
            const gradId = `grad:${t.id}`;
            const gradSpec = dataSpec.get(gradId);
            if (gradSpec && !liveData.has(gradId)) {
              liveData.set(gradId, { ...gradSpec, consumersRemaining: new Set(gradSpec.consumers) });
            }
          }
        } else if (t.kind === 'W') {
          const ownerB = t.ownerBId ? byId.get(t.ownerBId) : bMap.get(keyMSC(t.microBatch, t.slice ?? 0, t.chunk));
          if (ownerB) {
            const sl = ownerB.slice ?? 0;
            const c = ownerB.chunk ?? ownerB.stage;
            const actId = `act:m${ownerB.microBatch}-s${sl}-c${c}`;
            const actEntry = liveData.get(actId);
            if (actEntry) {
              actEntry.consumersRemaining.delete(t.id);
              if (actEntry.consumersRemaining.size === 0) liveData.delete(actId);
            }
            const gradId = `grad:${ownerB.id}`;
            const gradEntry = liveData.get(gradId);
            if (gradEntry) {
              gradEntry.consumersRemaining.delete(t.id);
              if (gradEntry.consumersRemaining.size === 0) liveData.delete(gradId);
            }
          }
          for (const relId of t.releasesData || []) {
            const entry = liveData.get(relId);
            if (entry) {
              entry.consumersRemaining.delete(t.id);
              if (entry.consumersRemaining.size === 0) liveData.delete(relId);
            }
          }
        }
      } else if (ev.type === 'ENQUEUE') {
        if (t.stage >= 0 && t.stage < p) {
          workerQueues[t.stage].push(t.id);
        }
        // 在 B 进行过程中即可产生对应 W 所需的 retained X/G（用于局部窗口准确建模）
        if (t.producesData) {
          for (const prod of t.producesData) {
            if (!liveData.has(prod.id)) {
              liveData.set(prod.id, {
                id: prod.id,
                stage: prod.stage ?? t.stage,
                label: prod.label || prod.id,
                kind: prod.kind || 'wg-retained',
                consumersRemaining: new Set(prod.consumers || [t.id])
              });
            }
          }
        }
      } else if (ev.type === 'START') {
        if (t.stage >= 0 && t.stage < p) {
          runningByStage[t.stage] = t.id;
        }
        if (t.kind === 'B') {
          const sl = t.slice ?? 0;
          const c = t.chunk ?? t.stage;
          const actId = `act:m${t.microBatch}-s${sl}-c${c}`;
          const ownF = fMap.get(keyMSC(t.microBatch, sl, c));
          if (ownF && !liveData.has(actId)) {
            errors.push(`Data lifecycle error: ${t.id} starts at ${t.start} but required activation ${actId} is not live`);
          }
        } else if (t.kind === 'W') {
          const q = workerQueues[t.stage] || [];
          const qIdx = q.indexOf(t.id);
          if (qIdx === -1) {
            errors.push(`Queue error: W task ${t.id} starts at ${t.start} on stage ${t.stage} without being enqueued locally`);
          } else {
            q.splice(qIdx, 1);
          }
          const ownerB = t.ownerBId ? byId.get(t.ownerBId) : bMap.get(keyMSC(t.microBatch, t.slice ?? 0, t.chunk));
          if (ownerB) {
            const sl = ownerB.slice ?? 0;
            const c = ownerB.chunk ?? ownerB.stage;
            const actId = `act:m${ownerB.microBatch}-s${sl}-c${c}`;
            const ownF = fMap.get(keyMSC(ownerB.microBatch, sl, c));
            if (ownF && !liveData.has(actId)) {
              errors.push(`Premature release error: W task ${t.id} starts at ${t.start} after required activation ${actId} was released`);
            }
            const gradId = `grad:${ownerB.id}`;
            if (splitWeightGrad && completedTasks.has(ownerB.id) && !liveData.has(gradId)) {
              errors.push(`Premature release error: W task ${t.id} starts at ${t.start} after required gradient ${gradId} was released`);
            }
          }
          for (const reqId of t.requiresData || []) {
            if (!liveData.has(reqId)) {
              errors.push(`Data lifecycle error: W task ${t.id} starts at ${t.start} without required live data ${reqId}`);
            }
          }
        } else if (t.kind === 'SYNC') {
          // 梯度同步前所有本地 W 必须已完成
          const pendingW = tasks.filter((x) => x.kind === 'W' && x.stage === t.stage && !completedTasks.has(x.id));
          if (pendingW.length > 0) {
            errors.push(`SYNC ${t.id} starts before local W tasks complete: ${pendingW.map((x) => x.id).join(', ')}`);
          }
        } else if (t.kind === 'UPDATE') {
          const pendingSync = tasks.filter((x) => x.kind === 'SYNC' && x.stage === t.stage && !completedTasks.has(x.id));
          const pendingW = tasks.filter((x) => x.kind === 'W' && x.stage === t.stage && !completedTasks.has(x.id));
          if (pendingSync.length > 0 || pendingW.length > 0) {
            errors.push(`UPDATE ${t.id} starts before W/SYNC completes`);
          }
        }
      }
    }
    captureSnapshot(batchTime);
  }

  // 6. 完整迭代收尾不变量校验
  if (mode === 'complete_iteration') {
    for (let st = 0; st < p; st++) {
      if (workerQueues[st].length > 0) {
        errors.push(`Complete iteration ended with non-empty W queue on stage ${st}: ${workerQueues[st].join(', ')}`);
      }
    }
    if (liveData.size > 0) {
      errors.push(`Complete iteration leaked live data: ${[...liveData.keys()].join(', ')}`);
    }
  }

  const traceAt = (time) => {
    let chosen = snapshots[0];
    for (const snap of snapshots) {
      if (snap.time <= time + EPS) chosen = snap;
      else break;
    }
    return chosen;
  };

  return {
    ok: errors.length === 0,
    errors,
    snapshots,
    peakByStage,
    maxQueueByStage,
    traceAt
  };
}

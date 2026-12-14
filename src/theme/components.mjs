import fs from 'node:fs';
import { TOKENS, toPptHex, getTaskColor, getContrastInk } from './tokens.mjs';

function assertFileExists(filePath, label) {
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error(`Missing ${label} file: ${filePath}`);
  }
}

/**
 * 创建绑定到当前构建上下文的公共页面组件集合
 * 风格：瑞士全白极简刊物风（无装饰边条、大字号、黑体骨架 + 宋体强调）
 */
export function createComponents({ pptx, staticMode = false }) {
  const fontSans = TOKENS.fonts.sans;
  const fontSerif = TOKENS.fonts.serif;

  /**
   * 构造正常无衬线黑体文本片段
   */
  function sans(text, extra = {}) {
    const { color, ...rest } = extra;
    return {
      text: String(text),
      options: {
        fontFace: fontSans,
        color: toPptHex(color || TOKENS.colors.ink),
        ...rest
      }
    };
  }

  /**
   * 构造强调衬线宋体文本片段（默认加粗深墨色或指定强调色）
   */
  function serif(text, extra = {}) {
    const { color, bold = true, ...rest } = extra;
    return {
      text: String(text),
      options: {
        fontFace: fontSerif,
        bold,
        color: toPptHex(color || TOKENS.colors.inkDark),
        ...rest
      }
    };
  }

  function header(slide, { title, titleRuns, badge, subtitle, titleX, titleY } = {}) {
    if (!title && (!Array.isArray(titleRuns) || titleRuns.length === 0)) return;
    const content =
      Array.isArray(titleRuns) && titleRuns.length > 0
        ? titleRuns
        : String(title);
    const tx = titleX ?? TOKENS.slide.contentX;
    const ty = titleY ?? TOKENS.slide.headerY;

    if (badge) {
      slide.addText(String(badge), {
        x: TOKENS.slide.contentX,
        y: 0.22,
        w: 6.5,
        h: 0.24,
        align: 'left',
        valign: 'middle',
        fontFace: fontSans,
        fontSize: 12.5,
        bold: true,
        color: toPptHex(TOKENS.colors.accent),
        isTextBox: true,
        margin: 0
      });
    }

    slide.addText(content, {
      x: tx,
      y: ty,
      w: TOKENS.slide.contentW,
      h: 0.56,
      fontFace: fontSans,
      fontSize: TOKENS.fontSize.title,
      bold: true,
      color: toPptHex(TOKENS.colors.inkDark),
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });

    if (subtitle) {
      slide.addText(String(subtitle), {
        x: TOKENS.slide.contentX,
        y: ty + 0.56,
        w: TOKENS.slide.contentW,
        h: 0.26,
        fontFace: fontSans,
        fontSize: 15,
        color: toPptHex(TOKENS.colors.inkMuted),
        valign: 'middle',
        isTextBox: true,
        margin: 0
      });
    }
  }

  /**
   * 章节过渡页公共组件（供 C/D/E/F 在每个板块开头统一复用）
   * 规范：序号与副标采用纯黑体，章节大标题整块采用宋体（不混排）
   */
  function sectionDivider(slide, { number = '01', title = '', subtitle = '' } = {}) {
    slide.addText(String(number), {
      x: 1.15,
      y: 2.02,
      w: 2.6,
      h: 1.15,
      fontFace: fontSans,
      fontSize: 78,
      bold: true,
      color: toPptHex(TOKENS.colors.accent),
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });

    if (title) {
      slide.addText(String(title), {
        x: 1.15,
        y: 3.3,
        w: 11.0,
        h: 0.92,
        fontFace: fontSerif,
        fontSize: 44,
        bold: true,
        color: toPptHex(TOKENS.colors.inkDark),
        valign: 'middle',
        isTextBox: true,
        margin: 0
      });
    }

    if (subtitle) {
      slide.addText(String(subtitle), {
        x: 1.15,
        y: 4.38,
        w: 11.0,
        h: 0.48,
        fontFace: fontSans,
        fontSize: 21,
        color: toPptHex(TOKENS.colors.inkMuted),
        valign: 'middle',
        isTextBox: true,
        margin: 0
      });
    }
  }

  /**
   * 极简角标页脚：去除横线、去除左端“来源：”与章节重复名称，仅在右下角轻声标注论文出处与页码
   */
  function footer(slide, { source = '', pageNumber = '' } = {}) {
    const cleanSource = String(source || '').replace(/^MEPipe,\s*/i, '').trim();
    const parts = [cleanSource, pageNumber].filter(Boolean);
    if (parts.length === 0) return;

    slide.addText(parts.join('   ·   '), {
      x: TOKENS.slide.contentX + TOKENS.slide.contentW - 5.4,
      y: TOKENS.slide.footerY,
      w: 5.4,
      h: 0.26,
      align: 'right',
      valign: 'middle',
      fontFace: fontSans,
      fontSize: TOKENS.fontSize.footer,
      color: toPptHex(TOKENS.colors.inkFaint),
      isTextBox: true,
      margin: 0
    });
  }

  /**
   * 柔和无边条结论块（不使用任何侧边/顶部彩色装饰条，靠极浅底色与排印区分）
   */
  function callout(
    slide,
    {
      title,
      body,
      x,
      y,
      w,
      h,
      accent = TOKENS.colors.accent,
      fill = TOKENS.colors.surfaceMuted,
      titleX,
      titleY,
      titleW,
      titleH,
      bodyX,
      bodyY,
      bodyW,
      bodyH
    } = {}
  ) {
    slide.addShape(pptx.ShapeType.roundRect, {
      x,
      y,
      w,
      h,
      fill: { color: toPptHex(fill) },
      line: { type: 'none' },
      rectRadius: 0.08
    });

    if (title) {
      slide.addText(title, {
        x: titleX ?? x + 0.26,
        y: titleY ?? y + 0.18,
        w: titleW ?? w - 0.52,
        h: titleH ?? 0.42,
        fontFace: fontSans,
        fontSize: 21,
        bold: true,
        color: toPptHex(accent),
        valign: 'middle',
        isTextBox: true,
        margin: 0
      });
    }

    if (body) {
      const calcBodyY = bodyY ?? (title ? y + 0.66 : y + 0.2);
      const calcBodyH = bodyH ?? (title ? h - 0.84 : h - 0.4);
      const runs = Array.isArray(body) ? body : [{ text: String(body) }];
      slide.addText(runs, {
        x: bodyX ?? x + 0.26,
        y: calcBodyY,
        w: bodyW ?? w - 0.52,
        h: calcBodyH,
        fontFace: fontSans,
        fontSize: 19,
        color: toPptHex(TOKENS.colors.ink),
        valign: 'top',
        paraSpaceAfter: 8,
        isTextBox: true,
        margin: 0
      });
    }
  }

  function bulletList(slide, items, { x, y, w, h, fontSize = TOKENS.fontSize.bodyCompact, spaceAfter = 12 } = {}) {
    const runs = [];
    items.forEach((item, idx) => {
      const isLast = idx === items.length - 1;
      if (typeof item === 'string') {
        runs.push({
          text: item,
          options: {
            bullet: true,
            fontFace: fontSans,
            color: toPptHex(TOKENS.colors.ink),
            paraSpaceAfter: spaceAfter,
            breakLine: !isLast
          }
        });
      } else if (item.lead) {
        runs.push({
          text: `${item.lead}  `,
          options: {
            bullet: true,
            fontFace: fontSans,
            bold: true,
            color: toPptHex(item.accent || TOKENS.colors.inkDark),
            paraSpaceAfter: spaceAfter
          }
        });
        runs.push({
          text: item.text,
          options: {
            fontFace: fontSans,
            color: toPptHex(TOKENS.colors.ink),
            paraSpaceAfter: spaceAfter,
            breakLine: !isLast
          }
        });
      } else {
        runs.push({
          text: item.text,
          options: {
            bullet: true,
            fontFace: fontSans,
            color: toPptHex(TOKENS.colors.ink),
            paraSpaceAfter: spaceAfter,
            breakLine: !isLast
          }
        });
      }
    });

    slide.addText(runs, {
      x,
      y,
      w,
      h,
      fontFace: fontSans,
      fontSize,
      valign: 'top',
      isTextBox: true,
      margin: 0
    });
  }

  function kpiCard(slide, { value, label, note = '', x, y, w, h, accent = TOKENS.colors.accent } = {}) {
    slide.addShape(pptx.ShapeType.roundRect, {
      x,
      y,
      w,
      h,
      fill: { color: toPptHex(TOKENS.colors.surfaceMuted) },
      line: { type: 'none' },
      rectRadius: 0.08
    });
    slide.addText(String(value), {
      x: x + 0.22,
      y: y + 0.18,
      w: w - 0.44,
      h: 0.72,
      fontFace: fontSerif,
      fontSize: 36,
      bold: true,
      color: toPptHex(accent),
      align: 'left',
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });
    slide.addText(String(label), {
      x: x + 0.22,
      y: y + 0.94,
      w: w - 0.44,
      h: 0.38,
      fontFace: fontSans,
      fontSize: 18,
      bold: true,
      color: toPptHex(TOKENS.colors.inkDark),
      valign: 'middle',
      isTextBox: true,
      margin: 0
    });
    if (note) {
      slide.addText(String(note), {
        x: x + 0.22,
        y: y + 1.34,
        w: w - 0.44,
        h: Math.max(0.34, h - 1.44),
        fontFace: fontSans,
        fontSize: 15,
        color: toPptHex(TOKENS.colors.inkMuted),
        valign: 'top',
        isTextBox: true,
        margin: 0
      });
    }
  }

  /**
   * 贴合论文 Fig. 4 / Fig. 7 风格的水平图例
   */
  function legend(
    slide,
    {
      x = TOKENS.slide.contentX,
      y = 1.32,
      items = ['bubble', 'forward', 'backward', 'weightGrad', 'dependency', 'activation'],
      fontSize = 15.5
    } = {}
  ) {
    let cursorX = x;
    const h = 0.28;
    const borderColor = toPptHex(TOKENS.colors.gridLine);

    const defs = {
      bubble: { label: 'Bubble', type: 'box', fill: TOKENS.colors.bubbleCell, width: 1.4 },
      forward: { label: 'Forward (F)', type: 'ramp', colors: TOKENS.colors.forwardRamp, width: 2.45 },
      backward: { label: 'Backward (B)', type: 'ramp', colors: TOKENS.colors.backwardRamp, width: 2.55 },
      weightGrad: { label: 'Weight Grad (W)', type: 'box', fill: TOKENS.colors.weightGrad, width: 2.25 },
      dependency: { label: 'Dependency', type: 'arrow', width: 1.95 },
      activation: { label: '激活值显存', type: 'box', fill: TOKENS.colors.activation, width: 1.75 }
    };

    for (const key of items) {
      const def = typeof key === 'string' ? defs[key] : key;
      if (!def) continue;

      let swatchW = 0.28;
      if (def.type === 'ramp') {
        const sw = 0.21;
        swatchW = sw * def.colors.length;
        def.colors.forEach((c, idx) => {
          slide.addShape(pptx.ShapeType.rect, {
            x: cursorX + idx * sw,
            y,
            w: sw,
            h,
            fill: { color: toPptHex(c) },
            line: { color: borderColor, width: 0.9 }
          });
        });
      } else if (def.type === 'arrow') {
        swatchW = 0.46;
        slide.addShape(pptx.ShapeType.line, {
          x: cursorX,
          y: y + h / 2,
          w: swatchW,
          h: 0,
          line: {
            color: borderColor,
            width: 1.3,
            dashType: 'dash',
            beginArrowType: 'triangle'
          }
        });
      } else {
        slide.addShape(pptx.ShapeType.rect, {
          x: cursorX,
          y,
          w: swatchW,
          h,
          fill: { color: toPptHex(def.fill) },
          line: { color: borderColor, width: 0.9 }
        });
      }

      const textX = cursorX + swatchW + 0.09;
      const textW = (def.width || 1.85) - swatchW - 0.09;
      slide.addText(def.label, {
        x: textX,
        y: y - 0.02,
        w: textW,
        h: h + 0.04,
        fontFace: fontSans,
        fontSize,
        color: toPptHex(TOKENS.colors.inkDark),
        valign: 'middle',
        isTextBox: true,
        margin: 0
      });

      cursorX += def.width || 1.95;
    }
  }

  /**
   * 原生可编辑的论文风格流水线网格图（锐利直角矩形 + 深色网格线 + 4阶色彩）
   */
  function pipelineDiagram(
    slide,
    {
      stages = 4,
      slots = 12,
      tasks = [],
      x = TOKENS.slide.contentX,
      y = 1.88,
      w = 11.77,
      h = 3.2,
      stageLabelW = 1.2,
      showSlotNumbers = false,
      caption = '',
      labelMode = 'paper'
    } = {}
  ) {
    const gridX = x + stageLabelW;
    const gridW = w - stageLabelW;
    const rowH = h / stages;
    const slotW = gridW / slots;
    const borderHex = toPptHex(TOKENS.colors.gridLine);
    const faintHex = toPptHex(TOKENS.colors.borderSubtle);

    for (let s = 0; s < stages; s++) {
      const rowY = y + s * rowH;
      slide.addText(`Stage ${s}`, {
        x,
        y: rowY,
        w: stageLabelW - 0.16,
        h: rowH,
        align: 'right',
        valign: 'middle',
        fontFace: fontSans,
        fontSize: 16.5,
        bold: true,
        color: toPptHex(TOKENS.colors.inkDark),
        isTextBox: true,
        margin: 0
      });

      for (let t = 0; t < slots; t++) {
        slide.addShape(pptx.ShapeType.rect, {
          x: gridX + t * slotW,
          y: rowY,
          w: slotW,
          h: rowH,
          fill: { color: toPptHex(TOKENS.colors.bubbleCell) },
          line: { color: faintHex, width: 0.6 }
        });
      }

      slide.addShape(pptx.ShapeType.rect, {
        x: gridX,
        y: rowY,
        w: gridW,
        h: rowH,
        fill: { type: 'none' },
        line: { color: borderHex, width: 1.1 }
      });
    }

    for (const task of tasks) {
      const tx = gridX + task.start * slotW;
      const ty = y + task.stage * rowH;
      const tw = task.duration * slotW;
      const fillHex = getTaskColor(task.kind, task.microBatch ?? 0, { useRamp: true });
      const textHex = getContrastInk(fillHex);

      slide.addShape(pptx.ShapeType.rect, {
        x: tx,
        y: ty,
        w: tw,
        h: rowH,
        fill: { color: toPptHex(fillHex) },
        line: { color: borderHex, width: 1.0 }
      });

      let label = '';
      if (task.label !== undefined) {
        label = task.label;
      } else if (labelMode === 'explicit') {
        label = task.slice !== undefined ? `${task.kind}m${task.microBatch ?? 0}·${task.slice}` : `${task.kind}m${task.microBatch ?? 0}`;
      } else if (task.kind === 'W') {
        label = tw < 0.35 ? '' : 'W';
      } else {
        label = task.slice !== undefined ? String(task.slice) : `${task.kind}${task.microBatch ?? 0}`;
      }

      if (label) {
        slide.addText(label, {
          x: tx,
          y: ty,
          w: tw,
          h: rowH,
          align: 'center',
          valign: 'middle',
          fontFace: fontSans,
          fontSize: labelMode === 'paper' ? (tw < 0.45 ? 14 : 17) : (tw < 0.6 ? 13 : 15),
          bold: true,
          color: toPptHex(textHex),
          isTextBox: true,
          margin: 0
        });
      }

      if (labelMode === 'paper' && tw >= 0.48 && task.kind !== 'W') {
        slide.addText(`${task.kind}${task.microBatch ?? 0}`, {
          x: tx + 0.04,
          y: ty + 0.03,
          w: tw - 0.08,
          h: 0.22,
          align: 'left',
          valign: 'top',
          fontFace: fontSans,
          fontSize: 10,
          bold: true,
          color: toPptHex(textHex),
          isTextBox: true,
          margin: 0
        });
      }
    }

    if (showSlotNumbers) {
      for (let t = 0; t < slots; t++) {
        slide.addText(String(t), {
          x: gridX + t * slotW,
          y: y + h + 0.04,
          w: slotW,
          h: 0.24,
          align: 'center',
          fontFace: fontSans,
          fontSize: 12,
          color: toPptHex(TOKENS.colors.inkMuted),
          isTextBox: true,
          margin: 0
        });
      }
    }

    if (caption) {
      slide.addText(caption, {
        x: gridX,
        y: y + h + (showSlotNumbers ? 0.3 : 0.08),
        w: gridW,
        h: 0.36,
        align: 'center',
        fontFace: fontSerif,
        fontSize: 16,
        bold: true,
        color: toPptHex(TOKENS.colors.inkDark),
        isTextBox: true,
        margin: 0
      });
    }
  }

  function activationBar(slide, { current = 0, max = 8, unitLabel = 'A/8', title = 'Stage 0 激活值占用', x, y, w, h = 0.72 } = {}) {
    slide.addText(title, {
      x,
      y: y + 0.02,
      w: w - 2.2,
      h: 0.3,
      fontFace: fontSans,
      fontSize: 15.5,
      bold: true,
      color: toPptHex(TOKENS.colors.inkDark),
      isTextBox: true,
      margin: 0
    });
    slide.addText(`${current} × ${unitLabel}`, {
      x: x + w - 2.1,
      y: y + 0.02,
      w: 2.1,
      h: 0.3,
      align: 'right',
      fontFace: fontSerif,
      fontSize: 16,
      bold: true,
      color: toPptHex(TOKENS.colors.activation),
      isTextBox: true,
      margin: 0
    });

    const gap = 0.07;
    const cellW = (w - gap * (max - 1)) / max;
    for (let i = 0; i < max; i++) {
      const active = i < current;
      slide.addShape(pptx.ShapeType.rect, {
        x: x + i * (cellW + gap),
        y: y + 0.38,
        w: cellW,
        h: 0.24,
        fill: { color: toPptHex(active ? TOKENS.colors.activation : TOKENS.colors.bubble) },
        line: { color: toPptHex(active ? TOKENS.colors.ink : TOKENS.colors.borderSubtle), width: 0.6 }
      });
    }
  }

  function table(slide, { headers, rows, x, y, w, colW, fontSize = TOKENS.fontSize.tableCell, rowH } = {}) {
    const headerRow = headers.map((text, cIdx) => ({
      text,
      options: {
        fontFace: fontSans,
        fontSize: TOKENS.fontSize.tableHeader,
        bold: true,
        color: toPptHex(TOKENS.colors.inkDark),
        fill: { color: toPptHex(TOKENS.colors.surfaceMuted) },
        align: cIdx === 0 ? 'left' : 'center',
        valign: 'middle'
      }
    }));

    const bodyRows = rows.map((row) =>
      row.map((cell, cIdx) => {
        const isObj = cell && typeof cell === 'object' && 'text' in cell;
        const text = isObj ? cell.text : String(cell);
        const extra = isObj ? cell.options || {} : {};
        return {
          text,
          options: {
            fontFace: fontSans,
            color: toPptHex(TOKENS.colors.ink),
            fill: { color: toPptHex(TOKENS.colors.surface) },
            align: cIdx === 0 ? 'left' : 'center',
            valign: 'middle',
            ...extra
          }
        };
      })
    );

    slide.addTable([headerRow, ...bodyRows], {
      x,
      y,
      w,
      colW,
      rowH,
      fontFace: fontSans,
      fontSize,
      border: [
        { pt: 0, color: 'FFFFFF' },
        { pt: 0, color: 'FFFFFF' },
        { pt: 0.85, color: toPptHex(TOKENS.colors.borderSubtle) },
        { pt: 0, color: 'FFFFFF' }
      ],
      margin: [0.09, 0.1, 0.09, 0.1]
    });
  }

  /**
   * 视频嵌入组件：默认无外框（border = false），在纯白画布上实现零割裂融合
   */
  function video(slide, media, { x, y, w, h, border = false } = {}) {
    if (!media) {
      throw new Error('components.video() requires a media descriptor from ctx.media(animationId)');
    }

    let drawW = w;
    let drawH = h;
    if (media.width && media.height) {
      const aspect = media.width / media.height;
      if (drawW && !drawH) {
        drawH = drawW / aspect;
      } else if (!drawW && drawH) {
        drawW = drawH * aspect;
      } else if (drawW && drawH) {
        const boxAspect = drawW / drawH;
        if (Math.abs(boxAspect - aspect) > 0.03) {
          if (boxAspect > aspect) {
            drawW = drawH * aspect;
          } else {
            drawH = drawW / aspect;
          }
        }
      }
    }

    if (border) {
      slide.addShape(pptx.ShapeType.rect, {
        x: x - 0.02,
        y: y - 0.02,
        w: drawW + 0.04,
        h: drawH + 0.04,
        fill: { color: 'FFFFFF' },
        line: { color: toPptHex(TOKENS.colors.borderSubtle), width: 0.75 }
      });
    }

    if (staticMode) {
      assertFileExists(media.staticPath, `static fallback image for ${media.id}`);
      slide.addImage({
        path: media.staticPath,
        x,
        y,
        w: drawW,
        h: drawH
      });
      return { x, y, w: drawW, h: drawH, mode: 'static' };
    }

    assertFileExists(media.mp4Path, `MP4 video for ${media.id}`);
    assertFileExists(media.coverPath, `cover image for ${media.id}`);
    const coverBase64 = `data:image/png;base64,${fs.readFileSync(media.coverPath).toString('base64')}`;

    slide.addMedia({
      type: 'video',
      path: media.mp4Path,
      cover: coverBase64,
      x,
      y,
      w: drawW,
      h: drawH
    });

    return { x, y, w: drawW, h: drawH, mode: 'video' };
  }

  /**
   * 绘制任意方向线段/箭头，自动处理反向坐标翻转
   */
  function arrow(
    slide,
    {
      x1,
      y1,
      x2,
      y2,
      color = TOKENS.colors.dependency,
      width = 1.6,
      dash = null,
      beginArrow = null,
      endArrow = 'triangle'
    } = {}
  ) {
    const x = Math.min(x1, x2);
    const y = Math.min(y1, y2);
    const w = Math.abs(x2 - x1);
    const h = Math.abs(y2 - y1);
    const flipH = x2 < x1;
    const flipV = y2 < y1;
    const lineOpts = {
      color: toPptHex(color),
      width
    };
    if (dash) lineOpts.dashType = dash;
    if (beginArrow) lineOpts.beginArrowType = beginArrow;
    if (endArrow) lineOpts.endArrowType = endArrow;

    slide.addShape(pptx.ShapeType.line, {
      x,
      y,
      w,
      h,
      flipH,
      flipV,
      line: lineOpts
    });
  }

  /**
   * 将行内 `_{...}` 与 `^{...}` 转为 PowerPoint 原生上下标文本 runs（不混用字体、避免 Unicode 上下标错位）
   */
  function math(expr, opts = {}) {
    const {
      fontFace = fontSans,
      fontSize,
      bold,
      italic,
      color = TOKENS.colors.ink,
      breakLine = false,
      paraSpaceAfter
    } = opts;

    const baseOpts = {
      fontFace,
      ...(fontSize !== undefined ? { fontSize } : {}),
      ...(bold !== undefined ? { bold } : {}),
      ...(italic !== undefined ? { italic } : {}),
      ...(color !== undefined ? { color: toPptHex(color) } : {}),
      ...(paraSpaceAfter !== undefined ? { paraSpaceAfter } : {})
    };

    const lines = String(expr).split('\n');
    const runs = [];
    lines.forEach((line, li) => {
      const isLastLine = li === lines.length - 1;
      const lineStartIdx = runs.length;
      const parts = line.split(/(_\{[^}]+\}|\^\{[^}]+\})/g);
      for (const part of parts) {
        if (!part) continue;
        if (part.startsWith('_{') && part.endsWith('}')) {
          runs.push({ text: part.slice(2, -1), options: { ...baseOpts, subscript: true } });
        } else if (part.startsWith('^{') && part.endsWith('}')) {
          runs.push({ text: part.slice(2, -1), options: { ...baseOpts, superscript: true } });
        } else {
          runs.push({ text: part, options: { ...baseOpts } });
        }
      }
      if (runs.length === lineStartIdx) {
        runs.push({ text: '', options: { ...baseOpts } });
      }
      if (!isLastLine) {
        runs[runs.length - 1].options.breakLine = true;
      }
    });

    if (breakLine && runs.length > 0) {
      runs[runs.length - 1].options.breakLine = true;
    }
    return runs;
  }

  /**
   * 绘制简洁的架构图/流程图节点框（支持标题 + 副说明，自动渲染 `_{}`/`^{}` 原生上下标）
   */
  function diagramBox(
    slide,
    {
      x,
      y,
      w,
      h,
      title = '',
      subtitle = '',
      fill = TOKENS.colors.surface,
      border = TOKENS.colors.border,
      borderWidth = 1.2,
      titleColor = TOKENS.colors.inkDark,
      subtitleColor = TOKENS.colors.inkMuted,
      titleSize = 17,
      subtitleSize = 14,
      bold = true,
      radius = 0.06,
      dash = null,
      textX,
      textY,
      textW
    } = {}
  ) {
    const lineOpt = border
      ? { color: toPptHex(border), width: borderWidth, ...(dash ? { dashType: dash } : {}) }
      : { type: 'none' };

    slide.addShape(radius > 0 ? pptx.ShapeType.roundRect : pptx.ShapeType.rect, {
      x,
      y,
      w,
      h,
      fill: { color: toPptHex(fill) },
      line: lineOpt,
      ...(radius > 0 ? { rectRadius: radius } : {})
    });

    if (title && subtitle) {
      const titleRuns = math(title, {
        fontFace: fontSans,
        fontSize: titleSize,
        bold,
        color: titleColor,
        breakLine: true
      });
      const subRuns = math(subtitle, {
        fontFace: fontSans,
        fontSize: subtitleSize,
        bold: false,
        color: subtitleColor
      });
      slide.addText([...titleRuns, ...subRuns], {
        x: textX ?? x + 0.08,
        y: textY ?? y + 0.04,
        w: textW ?? w - 0.16,
        h: h - 0.08,
        align: 'center',
        valign: 'middle',
        lineSpacingMultiple: 1.18,
        isTextBox: true,
        margin: 0
      });
    } else if (title) {
      const titleRuns = math(title, {
        fontFace: fontSans,
        fontSize: titleSize,
        bold,
        color: titleColor
      });
      slide.addText(titleRuns, {
        x: textX ?? x + 0.06,
        y: textY ?? y + 0.04,
        w: textW ?? w - 0.12,
        h: h - 0.08,
        align: 'center',
        valign: 'middle',
        isTextBox: true,
        margin: 0
      });
    }
  }

  return {
    sans,
    serif,
    math,
    header,
    sectionDivider,
    footer,
    callout,
    bulletList,
    kpiCard,
    legend,
    pipelineDiagram,
    activationBar,
    table,
    video,
    arrow,
    diagramBox
  };
}

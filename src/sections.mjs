import background from './sections/background/index.mjs';
import svpp from './sections/svpp/index.mjs';
import weightGradient from './sections/weight-gradient/index.mjs';
import evaluation from './sections/evaluation/index.mjs';

/**
 * 固定板块顺序：问题背景 → SVPP 核心调度 → 细粒度权重梯度 → 实验分析与总结
 */
export const SECTIONS = Object.freeze([
  background,
  svpp,
  weightGradient,
  evaluation
]);

export function getSections(sectionId = null) {
  if (!sectionId) return SECTIONS;
  const matched = SECTIONS.find((s) => s.id === sectionId);
  if (!matched) {
    throw new Error(
      `Unknown section "${sectionId}". Valid sections: ${SECTIONS.map((s) => s.id).join(', ')}`
    );
  }
  return [matched];
}

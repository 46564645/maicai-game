/**
 * stepFlags.ts —— R15 站内减步开关（也是消融实验的开关）。
 *
 * 只动「站内、没有选择的那一下点击」，整体流程（八个站、进去看看、
 * 走完这一站）一概不动。每一处都能单独回到旧做法，方便对比：
 *   ?old=E2        只把「点牌堆翻开」恢复成旧版
 *   ?old=E1,E3     恢复多处
 *   ?old=all       全部旧版
 *
 *   R1  菜谱站第一圈：牌堆自动翻开（旧：点牌堆才翻）
 *   E1  惊喜站：天气大卡停一会儿自动收起（旧：点掉）
 *   E2  惊喜站：事件牌自动翻开（旧：点牌堆才翻）
 *   E3  惊喜站：故事和两个选项同一画面（旧：先点掉故事卡）
 *   C1  回家做饭：点菜品大卡一下就结束（旧：点大卡 + 再点「好的」）
 */
export type StepId = 'R1' | 'E1' | 'E2' | 'E3' | 'C1';
export const STEP_IDS: readonly StepId[] = ['R1', 'E1', 'E2', 'E3', 'C1'];

export function parseOldSteps(search: string): Set<StepId> {
  const raw = new URLSearchParams(search).get('old');
  if (!raw) return new Set();
  const parts = raw.split(',').map((x) => x.trim().toUpperCase());
  if (parts.includes('ALL')) return new Set(STEP_IDS);
  return new Set(STEP_IDS.filter((id) => parts.includes(id)));
}

let cached: Set<StepId> | null = null;
function oldSteps(): Set<StepId> {
  if (cached === null) {
    cached = typeof window === 'undefined' ? new Set() : parseOldSteps(window.location.search);
  }
  return cached;
}

/** true = 用 R15 的减步做法；false = 旧做法 */
export function stepOn(id: StepId): boolean {
  return !oldSteps().has(id);
}

/** 自动翻牌前牌堆先露一下脸的时长（让孩子看见「是从这里抽的」） */
export const AUTO_DECK_DELAY_MS = 650;

/**
 * 需要读的卡自动收起前停留多久：按字数算，1.2–2.5 秒。
 * 「减少动态效果」只缩短动画，不缩短阅读时间。
 */
export function dwellMs(text: string): number {
  const chars = [...text.replace(/\s+/g, '')].length;
  return Math.min(2500, Math.max(1200, 900 + chars * 60));
}

/** 用键盘在玩（Tab/数字键）时不自动收卡，让孩子自己按，节奏归他 */
export function keyboardMode(): boolean {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('kbd-mode');
}

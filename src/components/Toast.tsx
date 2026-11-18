/**
 * Toast.tsx —— 动作提示浮条：顶部一次只显示一条（ww M4.5.5：不叠条，
 * 新提示直接替换旧的），把最近一次命令产生的日志条目（如「小冲买了贴纸」）
 * 显示出来；aria-live 供读屏。pointer-events 关闭，不挡操作。
 *
 * R2-4（团队第 2 轮）：提示条不再常驻——出现 2.5s 后自动消失（最后
 * 300ms 淡出），且层级排在站点弹窗之下（hud.css .toast-stack 的
 * z-index < .popup-backdrop），有卡片弹出时不得盖住卡片。时长常量
 * TOAST_VISIBLE_MS 与 tokens.css 的 --toast-visible-ms 同值，要调一起调。
 */
import { useEffect, useState } from 'react';
import type { LogEntry } from '../game/types';
import { localizeLogText } from '../i18n/cardText';

/** 提示条可见时长（ms）：2–3s 区间取 2.5s（含末尾淡出段） */
export const TOAST_VISIBLE_MS = 2500;
/** 消失前淡出段（ms）：与 hud.css .toast 的 opacity 过渡同值 */
const TOAST_FADE_MS = 300;

export function Toast({ entries }: { entries: LogEntry[] }) {
  const latest = entries[entries.length - 1];
  const latestId = latest?.id;
  const [shownId, setShownId] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);

  /* 新条目到达 → 立刻换上并重新计时；到时先淡出、再卸载。
     同一条目重渲染不重置计时（依赖只挂 id）。 */
  useEffect(() => {
    if (latestId === undefined) return undefined;
    setShownId(latestId);
    setLeaving(false);
    const fade = window.setTimeout(
      () => setLeaving(true),
      TOAST_VISIBLE_MS - TOAST_FADE_MS,
    );
    const hide = window.setTimeout(() => setShownId(null), TOAST_VISIBLE_MS);
    return () => {
      window.clearTimeout(fade);
      window.clearTimeout(hide);
    };
  }, [latestId]);

  if (!latest || shownId !== latest.id) return null;
  return (
    <div className="toast-stack" data-testid="toast-log" aria-live="polite">
      <p className={'toast' + (leaving ? ' toast--leaving' : '')}>
        {/* R2-7：引擎烘焙的日志槽位是英文原文名，显示层按当前语言重渲染 */}
        {localizeLogText(latest.text)}
      </p>
    </div>
  );
}

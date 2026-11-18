/**
 * hudNudge.ts —— R10 Slice D（interaction #6）：「钱不够」第三通道。
 * 面板里点了买不起的卡 → 币数 HUD 轻跳一下（复用 ART_3D §8.5 的
 * coins-bump keyframes，纯 transform）。桌面瞄底栏 .me-coins，
 * 手机横屏瞄左下钱包圆钮；两个布局都找得到才写类，找不到就静默。
 * 再点重播：摘除 → 强制回流 → 重挂。
 */
const BUMP_MS = 500;

export function bumpCoinHud(): void {
  if (typeof document === 'undefined') return;
  const els = document.querySelectorAll<HTMLElement>(
    '.me-coins, .phone-quick > .phone-fab:not(.phone-fab--help)',
  );
  for (const el of els) {
    el.classList.remove('coins-bump');
    void el.offsetWidth; // 强制回流，同一帧内重挂才重播
    el.classList.add('coins-bump');
    window.setTimeout(() => el.classList.remove('coins-bump'), BUMP_MS);
  }
}

/**
 * 团队第 1 轮反馈：等真人回应提议超过 10s 仍没回应 → 提议气泡轻跳
 * 一次提醒（同一套 coins-bump 动画与摘挂手法）。气泡不在（一起买的
 * 回应走面板卡片、没有气泡）就静默——绝不替孩子做决定，只提醒。
 */
export function bumpProposalBubble(): void {
  if (typeof document === 'undefined') return;
  const els = document.querySelectorAll<HTMLElement>('.speech-bubble');
  for (const el of els) {
    el.classList.remove('coins-bump');
    void el.offsetWidth; // 强制回流，同一帧内重挂才重播
    el.classList.add('coins-bump');
    window.setTimeout(() => el.classList.remove('coins-bump'), BUMP_MS);
  }
}

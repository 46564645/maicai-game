/**
 * inputMode.ts —— R13 减负：数字键位徽标（KeyHint）只在「真的在用键盘」时出现。
 * 孩子用手指/鼠标时，按钮上那一串 1 2 3 4 是噪音；一按 Tab/数字/方向键，
 * <html> 挂 .kbd-mode，徽标淡入；再用指针点一下就收起。
 */
export function initInputMode(): void {
  if (typeof window === 'undefined') return;
  const root = document.documentElement;
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(Tab|Arrow|[1-9]$|Enter| )/.test(e.key)) root.classList.add('kbd-mode');
    },
    true,
  );
  window.addEventListener('pointerdown', () => root.classList.remove('kbd-mode'), true);
}

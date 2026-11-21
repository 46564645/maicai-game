/**
 * KeyHelp.tsx —— WS4 D4：站点面板脚部的键盘操作提示行。
 * 收编 RotatingText（React Bits，MIT + Commons Clause，已登记
 * THIRD_PARTY_NOTICES.md）：同一 i18n 串按「·」切成短语轮流上屏
 * （≥3s/条，一屏一事），串内容与键不变；prefers-reduced-motion
 * 第一条常驻不轮换。
 * 用法：替换原 {strings.panel.keyHelp} 直渲染——.panel-keyhelp
 * /.panel-keyhelp--kbd 类名与文案来源不变（--kbd 仍是触屏隐藏钩子；
 * 非 --kbd 的 .panel-keyhelp 说明行不换）。
 */
import { RotatingText } from './RotatingText';

export function KeyHelp({ text }: { text: string }) {
  /* text 每次渲染直读（调用方传 strings.panel.keyHelp——语言感知代理，
     切语言后下一帧即得新串）；按中点「·」切短语，无中点则单条常驻 */
  const phrases = text
    .split('·')
    .map((s) => s.trim())
    .filter(Boolean);
  return (
    <p className="panel-keyhelp panel-keyhelp--kbd">
      <RotatingText texts={phrases} rotationInterval={3000} />
    </p>
  );
}

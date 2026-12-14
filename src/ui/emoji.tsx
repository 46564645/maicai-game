/**
 * emoji.tsx —— R13.3：全站不再用系统（苹果）原生 emoji 字形。
 * 每个用到的 emoji 换成一张 SVG 小图（src/assets/emoji/<码位>.svg），
 * 现为 Microsoft Fluent Emoji · Flat（MIT，见 THIRD_PARTY_NOTICES.md）。
 *
 * 换自己的图标（iconfont / AI 生成）：同名替换 src/assets/emoji/ 下的
 * 文件即可（文件名 = 码位小写十六进制，多码位用 - 连，去掉 FE0F），
 * 代码不用动。没有对应文件的 emoji 原样当文字显示（开发时控制台提示）。
 */
import type { ReactNode } from 'react';

const FILES = import.meta.glob('../assets/emoji/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const MAP = new Map<string, string>();
for (const [path, url] of Object.entries(FILES)) {
  const m = path.match(/([0-9a-f-]+)\.svg$/);
  if (m) MAP.set(m[1], url);
}

/** emoji → 码位键（去掉变体选择符 FE0F） */
export function emojiKey(e: string): string {
  return [...e]
    .filter((c) => c !== '️')
    .map((c) => c.codePointAt(0)!.toString(16))
    .join('-');
}

export function emojiUrl(e: string): string | undefined {
  return MAP.get(emojiKey(e));
}

/* 单个图形字符（可带 FE0F）；✓ ✕ 等纯文字符号不属 Extended_Pictographic，不受影响 */
const EMOJI_RE = /\p{Extended_Pictographic}️?/gu;

/** 单个 emoji 的图标版（装饰性，读屏忽略） */
export function Emoji({ e, className }: { e: string; className?: string }) {
  const url = emojiUrl(e);
  if (!url) return <>{e}</>;
  return (
    <img
      className={className ? `emo ${className}` : 'emo'}
      src={url}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}

/** 一段文字里的 emoji 全部换成图标，其余文字不动 */
export function withEmoji(text: string): ReactNode {
  if (!text) return text;
  EMOJI_RE.lastIndex = 0;
  if (!EMOJI_RE.test(text)) return text;
  EMOJI_RE.lastIndex = 0;
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of text.matchAll(EMOJI_RE)) {
    const i = m.index ?? 0;
    if (i > last) out.push(text.slice(last, i));
    out.push(<Emoji key={`e${k++}`} e={m[0]} />);
    last = i + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

/** 给 canvas 用：把 emoji 画成图（3D 棋子头顶徽章）。图未就绪前回调不触发 */
const imgCache = new Map<string, HTMLImageElement>();
export function loadEmojiImage(e: string, onReady: (img: HTMLImageElement) => void): boolean {
  const url = emojiUrl(e);
  if (!url) return false;
  let img = imgCache.get(url);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = url;
    imgCache.set(url, img);
  }
  if (img.complete && img.naturalWidth > 0) onReady(img);
  else img.addEventListener('load', () => onReady(img!), { once: true });
  return true;
}

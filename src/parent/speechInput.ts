/**
 * speechInput.ts —— R14：家长站「语音模式」的说话转文字（浏览器 Web Speech API）。
 *
 * - Chrome / Edge / Safari（含 iPad）支持；Firefox 不支持 → speechInputSupported=false，
 *   面板只给打字模式。
 * - 一次说一句：点麦克风开始，停顿后自动结束（continuous=false），
 *   中间结果实时回调（孩子能看到自己说的字在出现），最终结果交给面板当回答发送。
 * - 识别服务由浏览器厂商提供（Chrome 走 Google、Safari 走 Apple、Edge 走微软）；
 *   在国内网络下 Chrome 可能连不上，会以 network 错误结束——面板据此提示改用打字。
 */
import type { Lang } from '../i18n/store';

/* 浏览器类型里没有 SpeechRecognition，按需声明最小形状 */
interface RecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<RecognitionResultLike>;
}
interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => RecognitionLike;

function ctor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const speechInputSupported = ctor() !== null;

export type ListenError = 'not-allowed' | 'no-speech' | 'network' | 'other';

export interface ListenHandlers {
  /** 边说边出的中间文字 */
  onInterim?: (text: string) => void;
  /** 这一句说完的最终文字（空串 = 没听到） */
  onFinal: (text: string) => void;
  onError?: (err: ListenError) => void;
  /** 无论成功失败，录音结束都会回调一次 */
  onEnd?: () => void;
}

/** 开始听一句；返回 stop()（再点一次麦克风 = 提前结束并提交已听到的） */
export function listenOnce(lang: Lang, h: ListenHandlers): () => void {
  const C = ctor();
  if (!C) {
    h.onError?.('other');
    h.onEnd?.();
    return () => {};
  }
  const rec = new C();
  rec.lang = lang === 'zh' ? 'zh-CN' : 'en-US';
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  let finalText = '';
  let latest = '';
  let delivered = false;
  const deliver = () => {
    if (delivered) return;
    delivered = true;
    h.onFinal((finalText || latest).trim());
  };
  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) finalText += r[0].transcript;
      else interim += r[0].transcript;
    }
    latest = (finalText + interim).trim();
    h.onInterim?.(latest);
  };
  rec.onerror = (e) => {
    const err: ListenError =
      e.error === 'not-allowed' || e.error === 'service-not-allowed'
        ? 'not-allowed'
        : e.error === 'no-speech'
          ? 'no-speech'
          : e.error === 'network'
            ? 'network'
            : e.error === 'aborted'
              ? 'other'
              : 'other';
    if (e.error !== 'aborted') h.onError?.(err);
  };
  rec.onend = () => {
    deliver();
    h.onEnd?.();
  };
  try {
    rec.start();
  } catch {
    h.onError?.('other');
    h.onEnd?.();
    delivered = true;
  }
  return () => {
    try {
      rec.stop();
    } catch {
      /* 已结束 */
    }
  };
}

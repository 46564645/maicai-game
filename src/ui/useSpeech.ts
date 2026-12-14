/**
 * useSpeech.ts —— 朗读钩子（R13.3 起统一走 voice.ts 的同一音色）。
 * 朗读是增强，不作必要路径；不可用时静默。
 */
import { speakText, voiceSupported } from './voice';

export function useSpeech() {
  return { supported: voiceSupported, speak: speakText };
}

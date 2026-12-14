/**
 * voice.ts —— R13.3 引导语音（owner：去掉所有「点一下听」按钮；进每个站前
 * 用儿童音色简单说一两句，做引导）。
 *
 * 两级来源：
 *  1. 预录音频（首选）：src/assets/voice/{zh|en}/{key}.mp3。用儿童音色 TTS
 *     （如微软 Azure 的 Xiaoyou / Ana、讯飞童声等）按 GUIDE_LINES 的台词
 *     生成后放进去即生效，文件名 = key。没有文件的条目自动走第 2 级。
 *  2. 浏览器朗读（兜底）：speechSynthesis，按优先表挑最像孩子/最自然的
 *     声音（Edge 的 Xiaoyi/Ana 本身就是童声；其他系统声音提高音调）。
 *
 * 规则：同一时刻只有一个声音（新的一句打断旧的）；朗读不可用时静默，
 * 绝不阻断游戏；系统「减少动态」不影响声音。
 */
import { getLang } from '../i18n/store';
import type { Lang } from '../i18n/store';

/** 引导台词：每句一口气读完（≤ 2 句、≤ 20 字），孩子口吻 */
export const GUIDE_LINES: Record<string, Record<Lang, string>> = {
  characters: { zh: '你想当谁？点一张小卡片吧！', en: 'Who do you want to be? Tap a card!' },
  drawTask: { zh: '抽一张菜谱，看看今天做什么菜！', en: "Pick a recipe. Let's see what we'll cook!" },
  market: { zh: '菜市场到啦！先买菜谱上的菜哦。', en: "Here's the market! Buy the food on your list first." },
  partner: { zh: '朋友来啦！要不要一起买？', en: 'A friend is here! Do you want to buy together?' },
  bus: { zh: '坐公交要买车票，付了钱就上车！', en: "Bus time! Pay for the ticket and hop on." },
  event: { zh: '惊喜站！看看会发生什么？', en: 'Surprise stop! What will happen?' },
  parent: { zh: '钱不够了？跟大人说说要买什么。', en: 'Need more coins? Tell the grown-up what it is for.' },
  store: { zh: '小卖部什么都有，每样贵一个币哦。', en: 'The shop has everything, but each one costs one more coin.' },
  cook: { zh: '到家啦！看看菜买齐了没有？', en: "We're home! Did you get everything?" },
  basket: { zh: '走完一圈啦！看看篮子里有什么。', en: "One lap done! Let's look in the basket." },
  feast: { zh: '开饭啦！大家都做了什么好吃的？', en: 'Dinner time! What did everyone make?' },
};

/* 预录音频清单（构建时收集；文件不存在不报错） */
const CLIPS = import.meta.glob('../assets/voice/*/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

function clipUrl(lang: Lang, key: string): string | undefined {
  return CLIPS[`../assets/voice/${lang}/${key}.mp3`];
}

const synthOk =
  typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

/* 声音优先表：越靠前越像孩子/越自然（名字子串匹配，大小写不敏感） */
const PREFER: Record<Lang, string[]> = {
  zh: ['xiaoyi', 'xiaoyou', 'xiaoxiao', 'meijia', 'tingting', 'yu-shu', 'google 普通话', 'google mandarin'],
  en: ['ana', 'jenny', 'aria', 'samantha', 'karen', 'google us english'],
};
/* 本身就是童声/自然声的，不再提音调 */
const NATURAL = ['xiaoyi', 'xiaoyou', 'ana'];

function pickVoice(lang: Lang): SpeechSynthesisVoice | null {
  if (!synthOk) return null;
  const all = window.speechSynthesis.getVoices();
  const want = lang === 'zh' ? /^zh(-|_)?(cn|hans)?/i : /^en/i;
  const pool = all.filter((v) => want.test(v.lang));
  for (const key of PREFER[lang]) {
    const v = pool.find((x) => x.name.toLowerCase().includes(key));
    if (v) return v;
  }
  return pool[0] ?? null;
}
if (synthOk) {
  // 部分浏览器声音列表异步到达：先触发一次加载
  window.speechSynthesis.getVoices();
}

let audio: HTMLAudioElement | null = null;

export function stopVoice(): void {
  if (audio) {
    audio.pause();
    audio = null;
  }
  if (synthOk) window.speechSynthesis.cancel();
}

/* R14：家长站的「爸爸妈妈」用成人声（不提音调），与引导童声区分 */
const PARENT_PREFER: Record<Lang, string[]> = {
  zh: ['xiaoxiao', 'xiaochen', 'yunxi', 'tingting', 'meijia', 'lili', 'google 普通话', 'google mandarin'],
  en: ['jenny', 'aria', 'samantha', 'karen', 'daniel', 'google us english'],
};

function pickFrom(lang: Lang, prefer: string[]): SpeechSynthesisVoice | null {
  if (!synthOk) return null;
  const want = lang === 'zh' ? /^zh(-|_)?(cn|hans)?/i : /^en/i;
  const pool = window.speechSynthesis.getVoices().filter((v) => want.test(v.lang));
  for (const key of prefer) {
    const v = pool.find((x) => x.name.toLowerCase().includes(key));
    if (v) return v;
  }
  return pool[0] ?? null;
}

export interface SpeakOptions {
  /** kid（默认）= 引导童声；parent = 家长站成人声 */
  persona?: 'kid' | 'parent';
  /** 读完（或被打断、或不支持朗读）时回调 */
  onEnd?: () => void;
}

/** 读一句任意文字（卡名、家长说的话等）——打断上一句 */
export function speakText(text: string, opts: SpeakOptions = {}): void {
  const done = opts.onEnd ?? (() => {});
  if (!text) return done();
  stopVoice();
  if (!synthOk) return done();
  try {
    const lang = getLang();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'zh' ? 'zh-CN' : 'en-US';
    if (opts.persona === 'parent') {
      const v = pickFrom(lang, PARENT_PREFER[lang]);
      if (v) u.voice = v;
      u.pitch = 1;
      u.rate = 0.92; // 打电话的语速：慢一点，孩子跟得上
    } else {
      const v = pickVoice(lang);
      if (v) u.voice = v;
      const natural = v ? NATURAL.some((k) => v.name.toLowerCase().includes(k)) : false;
      u.pitch = natural ? 1.1 : 1.35; // 系统成人声提高音调，更像小朋友
      u.rate = 0.95;
    }
    let ended = false;
    const fin = () => {
      if (!ended) {
        ended = true;
        done();
      }
    };
    u.onend = fin;
    u.onerror = fin;
    window.speechSynthesis.speak(u);
  } catch {
    done();
  }
}

/** 引导语：有预录音频放音频，否则用浏览器朗读同一句台词 */
export function speakGuide(key: string): void {
  const line = GUIDE_LINES[key];
  if (!line) return;
  const lang = getLang();
  const url = clipUrl(lang, key);
  if (url) {
    stopVoice();
    try {
      audio = new Audio(url);
      void audio.play().catch(() => speakText(line[lang]));
    } catch {
      speakText(line[lang]);
    }
    return;
  }
  speakText(line[lang]);
}

export const voiceSupported = synthOk;

/**
 * topics.ts —— R14：家长站「自由对话」的话题覆盖判定。
 *
 * 真对话不再是「答满 4 问就结束」的问卷：孩子可以随便说，AI 家长自然地接话，
 * 再慢慢把四件事聊到（① 要几个币 ② 想买什么 ③ 钱花哪了 ④ 下次怎么做）。
 * 哪件事「说清楚了」用的是和引擎**完全相同**的规则——图卡看 tags、
 * 说的话/打的字看 cards.json 里每问的 keywords（src/game/stations/parent.ts）。
 * 所以本地判「聊到了」的答案，回放给引擎时一定判「说清」：币数仍 100% 由引擎定。
 */
import { cards } from '../data/cards';
import type { ParentAnswer } from '../game/types';

const QUESTIONS = cards.parentStation.questions;
export const TOPIC_COUNT = QUESTIONS.length;

/** 这一句答案能不能把第 i 个话题「说清」（与引擎同规则） */
export function answerClearsTopic(answer: ParentAnswer, i: number): boolean {
  const q = QUESTIONS[i];
  if (!q) return false;
  if (answer.mode === 'card') {
    const opt = q.options.find((o) => o.id === answer.optionId);
    return !!opt && opt.tags.length > 0 && !opt.tags.includes('unclear');
  }
  if (answer.mode === 'text') {
    const t = answer.text.toLowerCase();
    return q.keywords.some((k) => t.includes(k.toLowerCase()));
  }
  return false;
}

/** 四个话题各自有没有聊到（任意顺序、任意一句） */
export function topicCoverage(answers: ParentAnswer[]): boolean[] {
  return QUESTIONS.map((_, i) => answers.some((a) => answerClearsTopic(a, i)));
}

/** 第一个还没聊到的话题下标；全聊到 → -1 */
export function nextOpenTopic(covered: boolean[]): number {
  return covered.findIndex((c) => !c);
}

/** ①② 都聊到 = 可以挂电话（引擎此时至少给 1 币） */
export function canHangUp(covered: boolean[]): boolean {
  return !!covered[0] && !!covered[1];
}

/**
 * 回放给引擎的答案序列：引擎按问题顺序逐问判定，所以按 ①②③④ 的顺序，
 * 每问挑孩子说过的第一句能说清它的话；某一问没聊到就停（后面的引擎
 * 也走不到）。卡片答案只对它所属的那一问有效。
 */
export function replayForEngine(answers: ParentAnswer[]): ParentAnswer[] {
  const out: ParentAnswer[] = [];
  for (let i = 0; i < TOPIC_COUNT; i++) {
    const hit = answers.find((a) => answerClearsTopic(a, i));
    if (!hit) break;
    // 引擎的关键词比对区分大小写（keywords 全小写/中文）：文字答案按小写回放，
    // 「Two COINS」本地判聊到了，引擎也一定判说清
    out.push(hit.mode === 'text' ? { mode: 'text', text: hit.text.toLowerCase() } : hit);
  }
  return out;
}

import { describe, expect, it } from 'vitest';
import { cards } from '../../src/data/cards';
import { initGame } from '../../src/game/engine';
import { parentAnswer } from '../../src/game/stations/parent';
import {
  buildParentMessages,
  freeChatPacingPrompt,
  PARENT_FREE_CHAT_TURN_CAP,
  PARENT_MAX_ROUNDS,
  PARENT_SYSTEM_PROMPT_EN,
  PARENT_SYSTEM_PROMPT_ZH,
  sanitizeParentReply,
} from '../../src/parent/parentLive';
import {
  answerClearsTopic,
  canHangUp,
  nextOpenTopic,
  replayForEngine,
  topicCoverage,
} from '../../src/parent/topics';
import type { ParentAnswer } from '../../src/game/types';

const t = (text: string): ParentAnswer => ({ mode: 'text', text });

describe('R14 自由对话：话题覆盖（与引擎同规则）', () => {
  it('一句话可以同时聊到两件事；顺序不限', () => {
    const cov = topicCoverage([t('我想买番茄'), t('要两个币')]);
    expect(cov[0]).toBe(true); // 要几个币
    expect(cov[1]).toBe(true); // 想买什么
    // 引擎的「钱花哪了」关键词含「买/buy」，所以这句也顺带聊到了 ③（与引擎一致）
    expect(nextOpenTopic(cov)).toBe(3);
    expect(canHangUp(cov)).toBe(true);
  });

  it('闲聊（没有关键词）不算聊到；不能提前挂电话', () => {
    const cov = topicCoverage([t('今天天气很好'), t('我喜欢小狗')]);
    expect(cov.every((c) => !c)).toBe(true);
    expect(canHangUp(cov)).toBe(false);
  });

  it('英文大小写不影响；回放给引擎时按小写', () => {
    expect(answerClearsTopic(t('I need TWO Coins'), 0)).toBe(true);
    const replay = replayForEngine([t('I need TWO Coins'), t('I want to BUY a tomato')]);
    // 「buy」同时说清 ②③（引擎同规则）→ 回放 ①②③
    expect(replay).toEqual([t('i need two coins'), t('i want to buy a tomato'), t('i want to buy a tomato')]);
  });

  it('卡片答案只对它所属的那一问有效；unclear 卡不算', () => {
    const q1 = cards.parentStation.questions[0];
    const good = q1.options.find((o) => !o.tags.includes('unclear'))!;
    const unclear = q1.options.find((o) => o.tags.includes('unclear'))!;
    expect(answerClearsTopic({ mode: 'card', optionId: good.id }, 0)).toBe(true);
    expect(answerClearsTopic({ mode: 'card', optionId: good.id }, 1)).toBe(false);
    expect(answerClearsTopic({ mode: 'card', optionId: unclear.id }, 0)).toBe(false);
  });

  it('回放按 ①②③④ 顺序，缺一问就停', () => {
    // 聊到了 ①③，没聊 ② → 只回放 ①
    const replay = replayForEngine([t('两个币'), t('钱用了买车票')]);
    expect(replay.length).toBe(1);
  });

  it('引擎对回放序列逐问判「说清」：四件事都聊到 → 引擎发满币', () => {
    let s = initGame({ seed: 7 });
    // 直接构造一场家长对话（与真实流程同一入口：parentDialog 由 parentBegin 建）
    const me = s.players.find((p) => p.isHuman)!;
    s = {
      ...s,
      parentDialog: { playerId: me.id, step: 0, cleared: [false, false, false, false], offerSettle: false },
    };
    const answers = [t('我想买番茄和鸡蛋'), t('要两个币'), t('钱用了买菜'), t('下次我先买菜')];
    const cov = topicCoverage(answers);
    expect(cov.every(Boolean)).toBe(true);
    const before = s.players.find((p) => p.isHuman)!.coins;
    for (const a of replayForEngine(answers)) {
      const r = parentAnswer(s, a);
      if ('state' in r) s = r.state;
    }
    expect(s.parentDialog).toBeNull();
    expect(s.players.find((p) => p.isHuman)!.coins).toBe(before + 2);
  });
});

describe('R14 自由对话：提示词与节奏', () => {
  it('系统提示词保留全部旧约束，并加上自由聊天/朗读/求助三条', () => {
    expect(PARENT_SYSTEM_PROMPT_EN).toContain('Free talk');
    expect(PARENT_SYSTEM_PROMPT_EN).toContain('no emoji');
    expect(PARENT_SYSTEM_PROMPT_EN).toContain('tell a grown-up near them');
    expect(PARENT_SYSTEM_PROMPT_ZH).toContain('自由聊天');
    expect(PARENT_SYSTEM_PROMPT_ZH).toContain('不用表情符号');
    expect(PARENT_SYSTEM_PROMPT_ZH).toContain('告诉身边的大人');
  });

  it('节奏提示点名「还没聊到」的话题，并建议先问第一件', () => {
    const p = freeChatPacingPrompt('zh', [true, false, false, true], false);
    expect(p).toContain('想买什么');
    expect(p).toContain('钱花到哪里去了');
    expect(p).not.toContain('要几个币');
    const en = freeChatPacingPrompt('en', [false, false, false, false], false);
    expect(en).toContain('ideally about how many coins');
  });

  it('道别节奏：不再提问', () => {
    expect(freeChatPacingPrompt('zh', [true, true, false, false], true)).toContain('不要再提问');
    expect(freeChatPacingPrompt('en', [true, true, true, true], true)).toContain('do not ask another question');
  });

  it('buildParentMessages 带 free 时第二条 system 用话题节奏', () => {
    const msgs = buildParentMessages('en', [{ role: 'user', content: 'hi' }], 1, {
      covered: [false, false, false, false],
      ending: false,
    });
    expect(msgs[1].content).toContain('Not covered yet');
  });

  it('自由对话上限 10 句，仍低于 20 轮硬顶', () => {
    expect(PARENT_FREE_CHAT_TURN_CAP).toBe(10);
    expect(PARENT_FREE_CHAT_TURN_CAP).toBeLessThan(PARENT_MAX_ROUNDS);
  });

  it('回复清洗：去掉 markdown 记号和表情，便于朗读', () => {
    expect(sanitizeParentReply('**真棒！** 🎉 你买了番茄吗？')).toBe('真棒！  你买了番茄吗？');
  });
});

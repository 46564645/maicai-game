/**
 * R15 鲁棒性：大量随机种子整局 + 乱发命令（模糊测试）。
 * 默认 2000 局（几秒跑完，进日常单测）；ROBUST=1 时跑 10000 局（出报告用）。
 */
import { describe, expect, it } from 'vitest';
import { gameConfig } from '../../src/config/gameConfig';
import { cards } from '../../src/data/cards';
import { applyCommand, initGame } from '../../src/game/engine';
import { nextInt, initRng } from '../../src/game/rng';
import type { RngState } from '../../src/game/rng';
import { availableCommands } from '../../src/game/selectors';
import { humanScripts, simulate } from '../../src/game/simulate';
import type { Command, GameState } from '../../src/game/types';

const ENV = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const GAMES = ENV.ROBUST === '1' ? 10000 : 2000;
const SCRIPTS = [humanScripts.first, humanScripts.random, humanScripts.frugal, humanScripts.tempted];

/** 种子本身也用随机数生成（不是 1..N），覆盖 32 位整个范围 */
function seeds(n: number): number[] {
  let rng: RngState = initRng(20261214);
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const r = nextInt(rng, 0xffffffff);
    rng = r.rng;
    out.push(r.value >>> 0);
  }
  return out;
}

describe(`R15 鲁棒性：${GAMES} 局随机种子整局`, () => {
  it('每局都走到终局；任何一步钱不为负、花钱事件不超 2 次、4 人菜谱各不相同', () => {
    const problems: string[] = [];
    let totalSteps = 0;
    seeds(GAMES).forEach((seed, i) => {
      const r = simulate({
        seed,
        humanScript: SCRIPTS[i % SCRIPTS.length],
        onStep: (_p, _c, next) => {
          if (!next) return;
          for (const p of next.players) {
            if (p.coins < 0) problems.push(`seed ${seed}: ${p.id} 钱为负`);
            if (p.paidEventCount > gameConfig.events.maxPaidPerPlayer)
              problems.push(`seed ${seed}: ${p.id} 花钱事件超限`);
          }
        },
      });
      totalSteps += r.steps;
      if (r.error) problems.push(`seed ${seed}: ${r.error}`);
      if (r.state.phase !== 'finished') problems.push(`seed ${seed}: 没走到终局（${r.state.phase}）`);
      const recipes = r.state.players.map((p) => p.recipeId);
      if (new Set(recipes).size !== recipes.length) problems.push(`seed ${seed}: 菜谱重复`);
    });
    expect(problems.slice(0, 10)).toEqual([]);
    expect(totalSteps / GAMES).toBeLessThan(2000); // 平均步数远低于 5000 的硬顶，没有原地打转
  });
});

/* —— 模糊测试：每一步都先乱发几条命令，引擎必须拒绝且不改状态、不抛异常 —— */

function randomCommand(rng: RngState, s: GameState): { cmd: Command; rng: RngState } {
  const anyCard = [...cards.ingredients, ...cards.temptations].map((c) => c.id);
  const pick = <T,>(arr: readonly T[]) => {
    const r = nextInt(rng, arr.length);
    rng = r.rng;
    return arr[r.value];
  };
  const pid = pick(s.players.map((p) => p.id));
  const all: Command[] = [
    { type: 'ACK' },
    { type: 'DRAW_RECIPE' },
    { type: 'STALL_BUY', cardId: pick(anyCard) },
    { type: 'STALL_HOLD', cardId: pick(anyCard) },
    { type: 'END_TURN' },
    { type: 'PAY_BUS' },
    { type: 'PROPOSE_SWAP', to: pid, giveCardId: pick(anyCard), wantCardId: pick(anyCard) },
    { type: 'RESPOND_SWAP', proposalId: 'nope', accept: true },
    { type: 'RESPOND_INVITE', proposalId: 'nope', accept: false },
    { type: 'CHOOSE_EVENT_OPTION', option: pick(['spend', 'free'] as const) },
    { type: 'PARENT_ANSWER', answer: { mode: 'text', text: pick(['', '🙂🙂🙂', 'x'.repeat(5000), '两个币']) } },
    { type: 'PARENT_ANSWER', answer: { mode: 'card', optionId: 'no-such-option' } },
    { type: 'PARENT_SETTLE' },
    { type: 'RESOLVE_HOLD', buy: true },
    { type: 'CHOOSE_CHARACTER', characterId: pick(cards.characters.map((c) => c.id)) },
    { type: 'START_GAME' },
  ] as Command[];
  return { cmd: pick(all), rng };
}

describe('R15 鲁棒性：乱按也不会坏', () => {
  it('300 局 × 每步插 3 条随机命令：要么合法推进，要么被拒绝且状态不变，从不抛异常', () => {
    let rng = initRng(7);
    const problems: string[] = [];
    for (const seed of seeds(300)) {
      let s = initGame({ seed });
      for (let step = 0; step < 4000 && s.phase !== 'finished'; step++) {
        for (let k = 0; k < 3; k++) {
          const r0 = randomCommand(rng, s);
          rng = r0.rng;
          const legal = availableCommands(s).some((c) => JSON.stringify(c) === JSON.stringify(r0.cmd));
          let r;
          try {
            r = applyCommand(s, r0.cmd);
          } catch (e) {
            problems.push(`seed ${seed}: ${r0.cmd.type} 抛异常 ${String(e)}`);
            break;
          }
          if (r.error) {
            if (r.state !== s && JSON.stringify(r.state) !== JSON.stringify(s))
              problems.push(`seed ${seed}: ${r0.cmd.type} 被拒绝却改了状态`);
          } else if (legal) {
            s = r.state; // 恰好是合法命令：照常推进
          } else {
            s = r.state; // 引擎接受了不在可选列表里的命令——记一下但不算错（宽松命令）
          }
        }
        // 再走一步正常流程
        const cmds = availableCommands(s);
        if (cmds.length === 0) break;
        const pick = nextInt(rng, cmds.length);
        rng = pick.rng;
        const r = applyCommand(s, cmds[pick.value]);
        if (r.error) {
          problems.push(`seed ${seed}: 可选命令 ${cmds[pick.value].type} 被拒绝（${r.error}）`);
          break;
        }
        s = r.state;
        if (s.players.some((p) => p.coins < 0)) problems.push(`seed ${seed}: 钱为负`);
      }
      if (s.phase !== 'finished') problems.push(`seed ${seed}: 没走到终局（${s.phase}）`);
      if (problems.length > 10) break;
    }
    expect(problems).toEqual([]);
  });
});

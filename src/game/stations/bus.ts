/**
 * bus.ts —— 04 公交站。
 * 每人投 busFeeByLap[lap-1] 币（默认只在第 1 圈收）；钱不够就把差额夹进
 * 「待付夹」，之后一有钱先自动补车费（gainCoins 统一处理）。
 *
 * RB2 两步流：PAY_BUS 只扣款/记债并把本笔付款记进 sub.paid（turn.sub.kind='bus'），
 * 待决转为 boardBus；BOARD_BUS 才结束回合并进位（与旧 payBus 的进位相同）；
 * boardBus 期间 UNDO_BUS_PAY 把这笔付款精确退回（还原 coins/busDebt）并重开
 * payBus 待决；上一步 PAY_BUS 在 boardBus 期间再发会被待决不匹配挡下，不会双扣。
 */
import { gameConfig } from '../../config/gameConfig';
import { strings } from '../../data/strings';
import type { GameState } from '../types';
import * as S from './shared';
import type { Outcome } from './shared';

function busSub(state: GameState): { coins: number; debt: number } | null {
  const sub = state.turn?.sub;
  return sub?.kind === 'bus' ? sub.paid : null;
}

export function payBus(state: GameState): Outcome {
  const actor = S.currentActorId(state);
  if (!actor) return S.bad('ERR_PHASE');
  if (busSub(state)) return S.bad('ERR_PHASE'); // 已付待上车：重复 PAY_BUS 不再扣
  const p = S.getPlayer(state, actor);
  const fee = gameConfig.busFeeByLap[state.lap - 1] ?? 0;
  let s = state;
  let paid = { coins: 0, debt: 0 };
  if (fee <= 0) {
    s = S.logWith(s, strings.log.busFree, { name: p.name }, actor);
  } else {
    const pay = Math.min(p.coins, fee);
    const debt = fee - pay;
    paid = { coins: pay, debt };
    s = S.updatePlayer(s, actor, (x) => ({
      ...x,
      coins: x.coins - pay,
      busDebt: x.busDebt + debt,
    }));
    s = S.logWith(
      s,
      debt > 0 ? strings.log.busDebt : strings.log.busPaid,
      { name: p.name, n: debt > 0 ? debt : fee },
      actor,
      pay > 0 ? { kind: 'bus', coins: pay } : undefined,
    );
  }
  s = { ...s, turn: { ...s.turn!, sub: { kind: 'bus', paid } } };
  return S.ok(s); // 不结束回合：等 BOARD_BUS / UNDO_BUS_PAY
}

export function boardBus(state: GameState): Outcome {
  const actor = S.currentActorId(state);
  if (!actor) return S.bad('ERR_PHASE');
  if (!busSub(state)) return S.bad('ERR_PHASE'); // 未付不能上车
  return S.ok(state, true); // 进位照旧由引擎 finishPlayer 做
}

export function undoBusPay(state: GameState): Outcome {
  const actor = S.currentActorId(state);
  const paid = actor ? busSub(state) : null;
  if (!actor || !paid) return S.bad('ERR_PHASE'); // 只在 boardBus 待决下可达
  let s = S.updatePlayer(state, actor, (x) => ({
    ...x,
    coins: x.coins + paid.coins,
    busDebt: x.busDebt - paid.debt,
  }));
  s = { ...s, turn: { ...s.turn!, sub: { kind: 'bus', paid: null } } };
  if (paid.coins > 0) {
    const p = S.getPlayer(state, actor);
    s = S.logWith(s, strings.log.busRefund, { name: p.name, n: paid.coins }, actor, {
      kind: 'gain',
      coins: paid.coins,
    });
  }
  return S.ok(s); // 回到 payBus 待决，可再次付款
}

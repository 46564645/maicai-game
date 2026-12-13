/**
 * lapGain.ts —— R2-9（团队第 2 轮）：「+数字」口径统一。
 *
 * 角落卡（BotCard）与右侧名单（顺序片）上的「+n」必须只表示同一件
 * 事：这个玩家「这一圈拿到的钱」，且两处必须一致。数据源是引擎既有
 * 的记账日志（state.log）：条目带 playerId / lap / spend{kind:'gain',
 * coins}（家长站补币、好事得币、一起买退款都走 gain，见 stations 的
 * parent/event/partner）——与 selectors.moneyLedger 同一口径，只是
 * 按「当前圈」过滤。纯派生，不改引擎、不新造计数。
 *
 * 注意与 CoinDots「+n」尾徽的区别：那是金币点摆不下时的溢出标记，
 * 不是得币数——HUD 里已由宿主关掉（CoinDots hideExtra），避免撞义。
 */
import type { GameState, PlayerId } from '../game/types';

/** 玩家在当前圈（state.lap）通过 gain 条目拿到的币数；无则 0 */
export function lapGainOf(state: GameState, playerId: PlayerId): number {
  let sum = 0;
  for (const e of state.log) {
    if (
      e.playerId === playerId &&
      e.lap === state.lap &&
      e.spend?.kind === 'gain'
    ) {
      sum += e.spend.coins;
    }
  }
  return sum;
}

/**
 * awaitingHuman.ts —— 等真人回应提议时的判定（团队第 1 轮反馈起源，
 * 第 2 轮沿用判定、换掉呈现）。
 *
 * 伙伴站 bot 向真人发提议（PROPOSE_SWAP / 发起一起买）后，引擎把
 * pendingDecision 换成 swapResponse / inviteResponse（playerId = 要
 * 回应的人），驱动随之停摆，但 currentActorId 仍是发起提议的 bot——
 * BotCard 会还亮着「正在想…」，孩子不知道在等自己。本模块只判
 * 「现在是不是在等真人回应提议、等的是哪种」：Game 据此让发起者的
 * BotCard 不再亮 thinking，并挂出 ProposalPill 浮签卡（第 2 轮定稿：
 * 写清提议内容 + 两件菜图 + Yes/No 按钮）。纯函数，不动引擎。
 */
import type { PendingDecision, PlayerId } from '../game/types';

export type AwaitingHumanKind = 'swap' | 'invite';

/** 在等真人（humanId）回应提议时返回提议种类；否则 null */
export function awaitingHumanKind(
  pd: PendingDecision,
  humanId: PlayerId,
): AwaitingHumanKind | null {
  if (!('playerId' in pd) || pd.playerId !== humanId) return null;
  if (pd.kind === 'swapResponse') return 'swap';
  if (pd.kind === 'inviteResponse') return 'invite';
  return null;
}

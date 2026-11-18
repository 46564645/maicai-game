/**
 * awaitingHuman.ts —— 团队第 1 轮反馈：等真人回应提议时的状态行口径。
 *
 * 伙伴站 bot 向真人发提议（PROPOSE_SWAP / 发起一起买）后，引擎把
 * pendingDecision 换成 swapResponse / inviteResponse（playerId = 要
 * 回应的人），驱动随之停摆，但 currentActorId 仍是发起提议的 bot——
 * 旧状态行于是继续显示「轮到 {bot名}」，BotCard 也还亮着，孩子不知
 * 道在等自己。本模块只判「现在是不是在等真人回应提议、等的是哪种」，
 * Game 据此把状态行覆盖成「轮到你了」+ 一句短指令。纯函数，不动引擎。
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

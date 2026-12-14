/**
 * bags.ts —— R15「洗牌袋」随机（shuffle bag）。
 *
 * 为什么：原来天气和事件都是「有放回」独立抽——同一个孩子 3 圈里可能
 * 连着三次下雨、同一张事件卡反复出现，体验上像「没随机」。
 *
 * 做法：每位玩家各有一只天气袋（3 种天气各 1 张）和每种天气一只事件袋。
 * 抽一张拿掉一张，袋子空了再重新洗。所以：
 *   - 同一位玩家 3 圈里晴、雨、风各遇到一次，顺序不可预测；
 *   - 同一种天气下的事件卡，要等这种天气的其他卡都出过才会再出现；
 *   - 换袋时会避开「上一袋最后一张 = 新袋第一张」，不会连着出同一张。
 * 全部走 GameState.rng，固定种子整局仍可复现。
 */
import { shuffle } from './rng';
import type { RngState } from './rng';
import type { CardId, GameState, PlayerId } from './types';

export interface PlayerBags {
  weather: CardId[];
  lastWeather: CardId | null;
  events: Record<string, CardId[]>;
  lastEvent: Record<string, CardId | null>;
}

/** 洗一袋新的；若新袋第一张与上一张相同，把它和随机另一张对调 */
export function refill(
  rng: RngState,
  all: readonly CardId[],
  last: CardId | null,
): { bag: CardId[]; rng: RngState } {
  const sh = shuffle(rng, all);
  const bag = sh.items;
  if (bag.length > 1 && last !== null && bag[0] === last) {
    [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
  }
  return { bag, rng: sh.rng };
}

/**
 * 从袋子里抽第一张满足 accept 的牌（袋序即随机序）；袋里没有满足的
 * → 重新洗一袋再找；仍没有 → 返回 null（调用方自行回退）。
 */
export function drawFromBag(
  rng: RngState,
  bag: readonly CardId[],
  all: readonly CardId[],
  last: CardId | null,
  accept: (id: CardId) => boolean = () => true,
): { card: CardId | null; bag: CardId[]; rng: RngState } {
  let cur = [...bag];
  let r = rng;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (cur.length === 0 || attempt === 1) {
      const f = refill(r, all, last);
      cur = f.bag;
      r = f.rng;
    }
    const i = cur.findIndex(accept);
    if (i >= 0) {
      const card = cur[i];
      return { card, bag: [...cur.slice(0, i), ...cur.slice(i + 1)], rng: r };
    }
  }
  return { card: null, bag: cur, rng: r };
}

export function emptyBags(): PlayerBags {
  return { weather: [], lastWeather: null, events: {}, lastEvent: {} };
}

export function getBags(state: GameState, id: PlayerId): PlayerBags {
  return state.bags?.[id] ?? emptyBags();
}

export function setBags(state: GameState, id: PlayerId, bags: PlayerBags): GameState {
  return { ...state, bags: { ...(state.bags ?? {}), [id]: bags } };
}

/**
 * 菜谱发牌去重：同一组食材的菜（如 rec-tomato-egg 与 rec-tomato-egg-2，
 * 名字、图、食材都一样）只让前面那张留在发牌区，后面的挪到牌堆底。
 * 这样 4 位玩家拿到的菜看起来各不相同。
 */
export function dedupeRecipeDeck(
  deck: readonly CardId[],
  signature: (id: CardId) => string,
): CardId[] {
  const seen = new Set<string>();
  const front: CardId[] = [];
  const back: CardId[] = [];
  for (const id of deck) {
    const sig = signature(id);
    if (seen.has(sig)) back.push(id);
    else {
      seen.add(sig);
      front.push(id);
    }
  }
  return [...front, ...back];
}

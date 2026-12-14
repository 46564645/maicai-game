/**
 * R15 随机算法：种子、菜谱去重发牌、天气/事件洗牌袋。
 * 统计检验用卡方（显著性 0.001），种子固定，结果可复现、不会偶发失败。
 */
import { describe, expect, it } from 'vitest';
import { cards } from '../../src/data/cards';
import { gameConfig } from '../../src/config/gameConfig';
import { initGame } from '../../src/game/engine';
import { drawFromBag, refill } from '../../src/game/bags';
import { initRng } from '../../src/game/rng';
import { spinEvent } from '../../src/game/stations/event';
import { currentActorId } from '../../src/game/stations/shared';
import { humanScripts, simulate } from '../../src/game/simulate';
import type { GameState } from '../../src/game/types';

const sig = (id: string) =>
  [...cards.recipes.find((r) => r.id === id)!.ingredientIds].sort().join('+');

/** 卡方统计量 */
function chi2(counts: number[]): number {
  const total = counts.reduce((a, b) => a + b, 0);
  const exp = total / counts.length;
  return counts.reduce((a, c) => a + ((c - exp) * (c - exp)) / exp, 0);
}
/** 自由度 1..6、p=0.001 的临界值 */
const CHI2_CRIT = [0, 10.83, 13.82, 16.27, 18.47, 20.52, 22.46];

/** 一个能直接调用 spinEvent 的局面（事件站、某玩家回合） */
function atEvent(seed: number, paid = 0): GameState {
  const s = initGame({ seed });
  return {
    ...s,
    phase: 'station',
    stationIndex: gameConfig.stations.findIndex((x) => x.id === 'event'),
    players: s.players.map((p) => ({ ...p, paidEventCount: paid })),
    turn: {
      order: s.players.map((p) => p.id),
      orderIndex: 0,
      turnPhase: 'act',
      sub: { kind: 'none' },
    } as unknown as GameState['turn'],
  };
}
function sub(s: GameState) {
  return s.turn!.sub as unknown as { weatherId: string; eventCardId: string };
}

describe('R15 菜谱发牌', () => {
  it('4 位玩家拿到的菜各不相同（2000 个种子，番茄炒蛋不会出现两份）', () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const dealt = initGame({ seed }).recipeDeck.slice(0, gameConfig.playerCount);
      expect(new Set(dealt.map(sig)).size).toBe(dealt.length);
    }
  });

  it('每道菜被第一个发到的机会相等（卡方）', () => {
    const dishes = [...new Set(cards.recipes.map((r) => sig(r.id)))];
    const counts = dishes.map(() => 0);
    for (let seed = 1; seed <= 5000; seed++) {
      counts[dishes.indexOf(sig(initGame({ seed }).recipeDeck[0]))]++;
    }
    expect(chi2(counts)).toBeLessThan(CHI2_CRIT[dishes.length - 1]);
  });
});

describe('R15 洗牌袋', () => {
  it('一袋抽完前不会重复；换袋时不会连着出同一张', () => {
    const all = ['a', 'b', 'c'];
    let rng = initRng(42);
    let bag: string[] = [];
    let last: string | null = null;
    const seen: string[] = [];
    for (let i = 0; i < 300; i++) {
      const d = drawFromBag(rng, bag, all, last);
      rng = d.rng;
      bag = d.bag;
      last = d.card;
      seen.push(d.card!);
    }
    for (let i = 0; i < seen.length; i += 3) {
      expect(new Set(seen.slice(i, i + 3)).size).toBe(3);
    }
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
  });

  it('袋里没有满足条件的牌 → 重洗再找；仍没有 → 返回 null', () => {
    const r = drawFromBag(initRng(1), ['a'], ['a', 'b'], null, (id) => id === 'b');
    expect(r.card).toBe('b');
    const none = drawFromBag(initRng(1), [], ['a'], null, () => false);
    expect(none.card).toBeNull();
  });

  it('refill 只是重排，不丢牌不多牌', () => {
    const { bag } = refill(initRng(9), ['x', 'y', 'z', 'w'], 'x');
    expect([...bag].sort()).toEqual(['w', 'x', 'y', 'z']);
    expect(bag[0]).not.toBe('x');
  });
});

describe('R15 天气与事件', () => {
  it('同一位玩家连转 3 次：晴、雨、风各一次', () => {
    for (let seed = 1; seed <= 500; seed++) {
      let s = atEvent(seed);
      const seen: string[] = [];
      for (let k = 0; k < 3; k++) {
        s = spinEvent(s, 'p0');
        seen.push(sub(s).weatherId);
      }
      expect(new Set(seen).size).toBe(3);
    }
  });

  it('第一次转到的天气是均匀的（卡方）', () => {
    const ids = cards.weather.map((w) => w.id);
    const counts = ids.map(() => 0);
    for (let seed = 1; seed <= 6000; seed++) {
      counts[ids.indexOf(sub(spinEvent(atEvent(seed), 'p0')).weatherId)]++;
    }
    expect(chi2(counts)).toBeLessThan(CHI2_CRIT[ids.length - 1]);
  });

  it('同一种天气下，这种天气的事件卡全出过一遍之前不会重复', () => {
    let s = atEvent(7);
    const byWeather = new Map<string, string[]>();
    for (let k = 0; k < 30; k++) {
      s = spinEvent(s, 'p0');
      const { weatherId, eventCardId } = sub(s);
      byWeather.set(weatherId, [...(byWeather.get(weatherId) ?? []), eventCardId]);
    }
    for (const [w, seq] of byWeather) {
      const n = cards.events.filter((e) => e.weatherIds.includes(w)).length;
      for (let i = 0; i + n <= seq.length; i += n) {
        expect(new Set(seq.slice(i, i + n)).size).toBe(n);
      }
    }
  });

  it('花钱事件满 2 次后只抽好事卡（规则不变）', () => {
    for (let seed = 1; seed <= 300; seed++) {
      let s = atEvent(seed, gameConfig.events.maxPaidPerPlayer);
      for (let k = 0; k < 3; k++) {
        s = spinEvent(s, 'p0');
        expect(cards.events.find((e) => e.id === sub(s).eventCardId)?.isGood).toBe(true);
      }
    }
  });

  it('每位玩家的袋子互相独立', () => {
    let s = atEvent(3);
    s = spinEvent(s, 'p0');
    s = spinEvent(s, 'p1');
    expect(s.bags?.p0?.lastWeather).toBeTruthy();
    expect(s.bags?.p1?.lastWeather).toBeTruthy();
    expect(s.bags?.p0?.weather.length).toBe(cards.weather.length - 1);
    expect(s.bags?.p1?.weather.length).toBe(cards.weather.length - 1);
  });
});

describe('R15 可复现', () => {
  it('同一个种子打两遍，整局命令与终局完全一样', () => {
    for (const seed of [1, 99, 123456, 0xdeadbeef]) {
      const a = simulate({ seed, humanScript: humanScripts.random });
      const b = simulate({ seed, humanScript: humanScripts.random });
      expect(a.error).toBeUndefined();
      expect(JSON.stringify(a.commands)).toBe(JSON.stringify(b.commands));
      expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
    }
  });

  it('不同种子的开局确实不同（菜谱/市场）', () => {
    const openings = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      const s = initGame({ seed });
      openings.add(JSON.stringify([s.recipeDeck.slice(0, 4), s.market.stall]));
    }
    expect(openings.size).toBeGreaterThan(195);
  });

  it('整局里真人玩家每次到惊喜站遇到的天气都不同', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const seen: string[] = [];
      simulate({
        seed,
        onStep: (prev, _c, next) => {
          if (!next?.turn || next.turn.sub.kind !== 'event') return;
          const before = prev.turn?.sub.kind === 'event' ? sub(prev).eventCardId + currentActorId(prev) : '';
          const now = sub(next).eventCardId + currentActorId(next);
          if (currentActorId(next) === next.humanId && now !== before) seen.push(sub(next).weatherId);
        },
      });
      expect(new Set(seen).size).toBe(seen.length);
    }
  });
});

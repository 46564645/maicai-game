import { describe, expect, it } from 'vitest';
import { dwellMs, parseOldSteps, STEP_IDS } from '../../src/ui/stepFlags';

describe('R15 站内减步开关（消融实验用）', () => {
  it('默认全部用新做法', () => {
    expect(parseOldSteps('').size).toBe(0);
    expect(parseOldSteps('?seed=3').size).toBe(0);
  });
  it('?old= 可以单独或成组恢复旧做法，大小写不限、未知编号忽略', () => {
    expect([...parseOldSteps('?old=E2')]).toEqual(['E2']);
    expect([...parseOldSteps('?old=e1,E3,zz')].sort()).toEqual(['E1', 'E3']);
    expect(parseOldSteps('?old=all').size).toBe(STEP_IDS.length);
  });
  it('需要读的卡停留 1.2–2.5 秒，字越多停越久', () => {
    expect(dwellMs('晴')).toBe(1200);
    expect(dwellMs('Sunny')).toBe(1200);
    expect(dwellMs('一'.repeat(20))).toBe(2100);
    expect(dwellMs('一'.repeat(100))).toBe(2500);
    expect(dwellMs('a b c')).toBe(dwellMs('abc'));
  });
});

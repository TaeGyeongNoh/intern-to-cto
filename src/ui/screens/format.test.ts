import { describe, expect, it } from 'vitest';
import { won } from './format';

describe('won', () => {
  it('만원 단위를 억·만원으로', () => {
    expect(won(3800)).toBe('3,800만원');
    expect(won(10000)).toBe('1억원');
    expect(won(21632)).toBe('2억 1,632만원');
  });
  it('음수(파산 뒤 빚)는 부호를 앞에 한 번만 붙인다', () => {
    expect(won(-2000)).toBe('−2,000만원');
    expect(won(-12345)).toBe('−1억 2,345만원');
  });
});

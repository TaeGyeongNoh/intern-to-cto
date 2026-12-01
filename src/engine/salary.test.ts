import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content';
import { hopFloor, marketSalary, offerSalary, RAISE_BY_RATING, reputationFactor, reviewSalary, TITLE_SALARY_MULT } from './salary';
import { ovr } from './stats';
import { makeState } from './testing';

const co = CONTENT.companies.dangeun;

describe('marketSalary', () => {
  it('회사 기본급 × OVR 보정 × 평판 보정 × 직급 배수', () => {
    const s = makeState({ reputation: 25 });
    const o = ovr(s.stats, s.position);
    const f = Math.min(1.15, Math.max(0.85, 1 + (o - co.level) / 100));
    expect(marketSalary(s, co)).toBe(Math.round(co.baseSalary * f * TITLE_SALARY_MULT['주니어']));
    expect(marketSalary({ ...s, title: '시니어' }, co)).toBe(Math.round(co.baseSalary * f * TITLE_SALARY_MULT['시니어']));
  });
  it('OVR 보정은 0.85~1.15로 자른다 (작은 회사의 고수가 대기업 연봉을 받지는 않는다)', () => {
    const weak = makeState({ reputation: 25, stats: { impl: 1, design: 1, debug: 1, infra: 1, ai: 1, mental: 1 } });
    const strong = makeState({ reputation: 25, stats: { impl: 99, design: 99, debug: 99, infra: 99, ai: 99, mental: 99 } });
    expect(marketSalary(weak, co)).toBe(Math.round(co.baseSalary * 0.85));
    expect(marketSalary({ ...strong, title: 'CTO' }, co)).toBe(Math.round(co.baseSalary * 1.15 * TITLE_SALARY_MULT.CTO));
  });
  it('직급 배수는 트랙 안에서 단조 증가하고 주니어는 1', () => {
    const ic = ['주니어', '미드레벨', '시니어', '스태프', '프린시펄'].map((t) => TITLE_SALARY_MULT[t]);
    const mgmt = ['팀장', 'VP of Engineering', 'CTO'].map((t) => TITLE_SALARY_MULT[t]);
    expect(ic[0]).toBe(1);
    for (const xs of [ic, mgmt]) for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
  });
});

describe('평판과 연봉', () => {
  it('평판 25가 기준(1.0)이고, 0이면 0.8, 55 이상이면 1.12', () => {
    expect(reputationFactor(25)).toBe(1);
    expect(reputationFactor(0)).toBeCloseTo(0.8);
    expect(reputationFactor(55)).toBeCloseTo(1.12);
    expect(reputationFactor(100)).toBeCloseTo(1.12);
    for (let r = 1; r <= 55; r++) expect(reputationFactor(r)).toBeGreaterThan(reputationFactor(r - 1));
  });
  it('같은 실력·직급이면 평판이 낮을수록 시장가가 낮다', () => {
    const s = makeState({ title: '시니어' });
    const big = CONTENT.companies.neibu;
    const low = marketSalary({ ...s, reputation: 2 }, big);
    const high = marketSalary({ ...s, reputation: 60 }, big);
    expect(high / low).toBeGreaterThan(1.35);
  });
  it('이직 하한: 평판이 낮으면 지금보다 적은 제안도 온다, 보통이면 +3% 안팎', () => {
    expect(hopFloor(0)).toBeCloseTo(0.95);
    expect(hopFloor(25)).toBeCloseTo(1.03);
    expect(hopFloor(100)).toBeCloseTo(1.08);
    const s = makeState({ title: '시니어', reputation: 2, salary: 8000 });
    expect(offerSalary(s, CONTENT.companies.neibu)).toBeLessThan(8000);
  });
});

describe('reviewSalary', () => {
  it('별점별 인상률 (2점 이하 동결, 3점 2%, 5점 4%)', () => {
    expect(RAISE_BY_RATING).toEqual([0, 0, 0, 0.02, 0.03, 0.04]);
    const s = makeState({ salary: 3000 });
    expect(reviewSalary(s, 1, co)).toBe(3000);
    expect(reviewSalary(s, 2, co)).toBe(3000);
    expect(reviewSalary(s, 3, co)).toBe(3060);
    expect(reviewSalary(s, 5, co)).toBe(3120);
  });
  it('시장가 × 1.15를 넘지 않고, 깎이지도 않는다', () => {
    const s = makeState();
    const cap = Math.round(marketSalary(s, co) * 1.15);
    expect(reviewSalary({ ...s, salary: cap - 10 }, 5, co)).toBe(cap);
    expect(reviewSalary({ ...s, salary: cap + 1000 }, 5, co)).toBe(cap + 1000);
  });
});

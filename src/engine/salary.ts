import { ovr } from './stats';
import type { Company, GameState } from './types';
import { clamp } from './util';

/**
 * 직급별 시장가 배수. 직급 자체가 이미 OVR을 반영하므로 중간 직급은 완만하게,
 * CTO만 크게 뛴다 (시뮬레이션 기준: 10년차 중앙값 ~9천, 최고연봉 p90 ~3억, 빅테크 CTO ~3.5억).
 */
export const TITLE_SALARY_MULT: Record<string, number> = {
  주니어: 1.0, 미드레벨: 1.05, 시니어: 1.12, 스태프: 1.25, 프린시펄: 1.5,
  팀장: 1.2, 'VP of Engineering': 1.35, CTO: 3.4,
};

/** 별점(1~5)별 연봉 인상률. 인덱스 0은 사용하지 않는다. */
export const RAISE_BY_RATING = [0, 0, 0, 0.02, 0.03, 0.04];
/** 연말 인상으로 도달할 수 있는 상한 (시장가 대비) */
export const REVIEW_CAP = 1.15;
/** 이직 제안 상한 (시장가 대비) */
export const OFFER_CAP = 1.3;

/** 시장가의 기준 평판 (시작 20 남짓, 은퇴 때 중앙값 30 남짓의 사이) */
export const REPUTATION_PIVOT = 25;

/**
 * 평판 보정: 기준 평판에서 1.0, 0이면 0.8, 55 이상이면 1.12. 위쪽은 완만하게(1억 이상 비율이 현실 기준표를 넘지 않게).
 * 같은 직급·실력이라도 "그 사람 어때?" 평판 조회에서 처우가 갈린다는 디자인 값이다.
 * 평판이 연봉에 안 들어가던 때는 40세 연봉이 평판 0~9와 65 이상에서 16%밖에 차이 나지 않았다.
 */
export function reputationFactor(reputation: number): number {
  const d = reputation - REPUTATION_PIVOT;
  return d < 0 ? Math.max(0.8, 1 + d / 125) : Math.min(1.12, 1 + d / 250);
}

/** 이직 제안 하한 (현 연봉 대비). 기준 평판이면 +3%, 평판이 바닥이면 5% 깎인 제안도 온다 */
export function hopFloor(reputation: number): number {
  return clamp(1.03 + (reputation - REPUTATION_PIVOT) / 300, 0.95, 1.08);
}

/** 이 회사에서 이 사람의 시장가 (만원). */
export function marketSalary(s: GameState, company: Company): number {
  const skill = clamp(1 + (ovr(s.stats, s.position) - company.level) / 100, 0.85, 1.15);
  return Math.round(company.baseSalary * skill * reputationFactor(s.reputation) * (TITLE_SALARY_MULT[s.title] ?? 1));
}

/** 연말 평가 후 연봉: 별점만큼 오르되 시장가 × REVIEW_CAP을 넘지 않는다. 깎이지는 않는다. */
export function reviewSalary(s: GameState, rating: number, company: Company): number {
  const raised = Math.round(s.salary * (1 + (RAISE_BY_RATING[rating] ?? 0)));
  return Math.max(s.salary, Math.min(raised, Math.round(marketSalary(s, company) * REVIEW_CAP)));
}

/** 이직 제안 연봉: 시장가와 현 연봉 × 이직 하한(평판) 중 큰 쪽, 시장가 × OFFER_CAP 상한. */
export function offerSalary(s: GameState, company: Company): number {
  const market = marketSalary(s, company);
  return Math.min(Math.round(market * OFFER_CAP), Math.max(market, Math.round(s.salary * hopFloor(s.reputation))));
}

/** 연봉 협상 성공 시 별점 인상률에 더하는 몫 */
export const NEGOTIATE_BONUS = 0.04;
/** 협상으로 도달할 수 있는 상한 (시장가 대비, 연말 1.15와 이직 1.3 사이) */
export const NEGOTIATE_CAP = 1.2;
/** 협상 실패 시 인상률 (별점 2 수준) */
export const NEGOTIATE_FAIL_RAISE = RAISE_BY_RATING[2];

/** 연봉 협상 성공 확률. 별점이 높고 평판이 높을수록 잘 된다 */
export function negotiateChance(s: GameState, rating: number): number {
  return clamp(0.35 + (rating - 4) * 0.15 + s.reputation / 200, 0.1, 0.85);
}

/** 협상 결과 연봉. prev: 평가 전 연봉, base: 자동 인상 제시안 */
export function negotiatedSalary(s: GameState, company: Company, rating: number, prev: number, base: number): { win: number; lose: number } {
  const raised = Math.round(prev * (1 + (RAISE_BY_RATING[rating] ?? 0) + NEGOTIATE_BONUS));
  const win = Math.max(base, Math.min(raised, Math.round(marketSalary(s, company) * NEGOTIATE_CAP)));
  const lose = Math.min(base, Math.round(prev * (1 + NEGOTIATE_FAIL_RAISE)));
  return { win, lose };
}

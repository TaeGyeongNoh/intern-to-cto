import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content';
import { pending, replay, type Input, type Setup } from './game';

/**
 * 호환성 고정: 출신(학력·병역) 필드가 생기기 전 HEAD(d647fae)에서 무작위 플레이로 기록한 판.
 * Setup에 새 필드가 없으면 기본 출신으로 해석되어 완전히 같은 결과가 나와야 한다(옛 저장·공유 링크).
 * 콘텐츠·밸런스를 바꾸면 이 기록이 깨질 수 있다. 그때는 새로 기록하되, 출신 기본값 때문에 깨지면 안 된다.
 * 흔한 끝 엔딩(스태프·팀장·시니어)이 생기면서 첫 판은 엔딩만 ordinary → team-lead로 바뀌었다(rng·연차·연봉은 그대로).
 * 주거 물건 값을 현실화(전세 8,000·내 집 11,000·전기차 4,000)하면서 새로 기록했다 (기본 출신 셋업 그대로).
 * 투자 묶음(시장 분위기 rng, 투자 금액 단계로 상점 입력 인덱스가 바뀜)에서 다시 기록했다.
 * 신입은 핵심 담당(owner)을 못 맡게 하면서(OWNER_MIN_YEARS) 다시 기록했다.
 * 연봉에 평판 보정(reputationFactor·hopFloor)을 넣고 신용 레버리지(파산 엔딩)를 더하면서 다시 기록했다.
 * stateHash는 출신 묶음에서 추가된 GameState 필드(boundUntil)를 뺀 JSON의 FNV-1a 해시다.
 */
const RECORDED: { setup: Setup; seed: number; log: string; endingId: string; rngState: number; years: number; maxSalary: number; stateHash: string }[] = [
  {
    setup: { name: '호환', position: 'backend', route: 'commerce', candidate: 0 },
    seed: 4242,
    log: '2110201022202320021300202000400112124202221122012280222011000012120200160100100900002022000000100021030201111320122120c001_11110a001120101112200100260090025102100200500801210240022202212022012202100b000000',
    endingId: 'keynote', rngState: 1548830864, years: 26, maxSalary: 9259, stateHash: '83677c79',
  },
  {
    setup: { name: '호환', position: 'sre', route: 'finance', candidate: 2 },
    seed: 4259,
    log: '201003022211212122002221022202100270022002212025000010010101400102022500222112008002810001120100222020010212109022210112001c0010210040212002c00a10151021111004001210115000101130221002000211010701001101001202220122121',
    endingId: 'keynote', rngState: 1797019369, years: 26, maxSalary: 10289, stateHash: '9428a630',
  },
  {
    setup: { name: '호환', position: 'ai', route: 'ai-startup', candidate: 1 },
    seed: 4276,
    log: '21002220219001102221205001221229102020022170012002021001500212101110021009001221212010a001220221202130202121400222019022212192010102072008101121012102115002200112010111002212210117104011102701101041022202b1020000101120620012101202221220112',
    endingId: 'ordinary', rngState: 1285489810, years: 26, maxSalary: 7653, stateHash: 'e7bbc38c',
  },
];

const NEW_FIELDS = ['boundUntil'];
const fnv = (str: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
};
const parseLog = (log: string): Input[] => [...log].map((ch) => (ch === '_' ? { t: 'ask' } : { t: 'pick', i: parseInt(ch, 36) }));

describe('옛 기록 호환', () => {
  for (const r of RECORDED) {
    it(`${r.setup.position}/${r.setup.route} seed ${r.seed}: 같은 엔딩·rng·상태`, () => {
      const g = replay(r.setup, r.seed, parseLog(r.log), CONTENT);
      expect(pending(g).kind).toBe('ended');
      expect(g.state.endingId).toBe(r.endingId);
      expect(g.rngState).toBe(r.rngState);
      expect(g.state.record.history.length).toBe(r.years);
      expect(g.state.maxSalary).toBe(r.maxSalary);
      const rest = Object.fromEntries(Object.entries(g.state).filter(([k]) => !NEW_FIELDS.includes(k)));
      expect(fnv(JSON.stringify(rest))).toBe(r.stateHash);
    });
  }
});

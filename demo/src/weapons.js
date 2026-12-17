// 무기 정의 — 수치 조정은 여기서.
//   lv(l): 레벨 l일 때 수치 / up[l]: 레벨 l로 올릴 때 카드에 보이는 설명
//   무기마다 "쓴 돈이 어디에 떨어지는지"가 다르다 → 회수 난이도가 무기의 개성
const WEAPON_DEFS = {
  calc: {
    name: '공학용 계산기', short: '계산기',
    pitch: '직선 투척, 3마리 관통.\n한 발 100원,\n동전은 멈춘 자리에',
    lv: (l) => ({
      cost: 100, cooldown: 380 * Math.pow(0.9, l - 1), damage: 10 + 3 * (l - 1),
      count: 1 + Math.floor((l - 1) / 2), pierce: 3 + Math.floor(l / 4), speed: 540, range: 340,
    }),
    up: { 2: '공격속도 +10%\n공격력 +3', 3: '동시에 2발', 4: '공격속도 +10%\n관통 +1', 5: '동시에 3발' },
  },
  book: {
    name: '동역학 전공책', short: '전공책',
    pitch: '몸 주위를 도는 책.\n초당 유지비 20원/권,\n동전은 내 근처에 떨어짐',
    lv: (l) => ({ count: l, damage: 10 + 3 * (l - 1), radius: 72 + 6 * (l - 1), spin: 3 + 0.3 * (l - 1), upkeep: 20 }),
    up: { 2: '책 2권\n(유지비 40원/초)', 3: '책 3권 (유지비 60원/초)\n회전 빨라짐', 4: '책 4권\n(유지비 80원/초)', 5: '책 5권 (유지비 100원/초)\n회전 빨라짐' },
  },
  wrench: {
    name: '렌치', short: '렌치',
    pitch: '부메랑, 무한 관통.\n돌아오면 70% 환급,\n30%는 반환점에 떨어짐',
    lv: (l) => ({
      cost: 150, cooldown: Math.max(700, 1800 - 250 * (l - 1)), damage: 15 + 5 * (l - 1),
      count: 1 + Math.floor((l - 1) / 2), range: 280 + 20 * (l - 1), speed: 430, refund: 0.7,
    }),
    up: { 2: '던지는 간격 -0.25초\n공격력 +5', 3: '동시에 2개', 4: '던지는 간격 -0.25초\n사거리 증가', 5: '동시에 3개' },
  },
  plane: {
    name: '레포트 종이비행기', short: '비행기',
    pitch: '유도 + 착탄 폭발.\n한 발 200원으로 비쌈,\n동전은 적 한가운데',
    lv: (l) => ({
      cost: 200, cooldown: Math.max(900, 2000 - 250 * (l - 1)), damage: 30 + 10 * (l - 1),
      count: 1 + Math.floor((l - 1) / 2), splash: 55 + 10 * (l - 1), speed: 320, lifeMs: 2600,
    }),
    up: { 2: '발사 간격 -0.25초\n폭발 공격력 +10', 3: '동시에 2발', 4: '발사 간격 -0.25초\n폭발 범위 증가', 5: '동시에 3발' },
  },
};
const WEAPON_ORDER = ['calc', 'book', 'wrench', 'plane'];
const WEAPON_MAX = 5;

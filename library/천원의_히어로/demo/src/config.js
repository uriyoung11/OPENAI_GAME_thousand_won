// 모든 수치는 여기서 조정한다. (나중에 JSON으로 분리 가능)
const CFG = {
  view: { w: 960, h: 600 },
  world: { w: 4200, h: 1000 },
  font: '"Malgun Gothic", "Apple SD Gothic Neo", sans-serif',

  zones: [
    { name: '공학관', x0: 0, x1: 1400, color: 0x252c38 },
    { name: '캠퍼스', x0: 1400, x1: 2800, color: 0x26331f },
    { name: '식당 앞', x0: 2800, x1: 3950, color: 0x3a2f24 },
  ],
  cafeteria: { x0: 3950 }, // 이 x를 넘으면 식당 도착

  // 구간 문: 몬스터를 need마리 잡아야 열린다 → 안 쏘고 달리기만 해서는 통과 불가
  gates: [
    { x: 1400, need: 12, title: '출석 인정', openText: '출석 인정! 강의실 탈출' },
    { x: 2800, need: 20, title: '과제 제출', openText: '과제 제출 완료! 식당 쪽으로' },
    { x: 3930, need: 25, title: '학식 대기줄', openText: '내 차례다! 식당 입장' },
  ],

  mealPrice: 1000,

  player: {
    speed: 200,
    startMoney: 5000,
    invulnMs: 1000,
    slowFactor: 0.55, // '지각' 상태 이동속도 배율
    slowMs: 900,
  },

  // 무기 수치는 weapons.js 에 있음

  coin: { lifetimeMs: 7000, blinkMs: 2000, pickupRadius: 44 },

  zombie: { hp: 10, speed: 85, touchDamage: 300, drop: 40 },
  ghost: { hp: 10, speed: 185, fleeSpeed: 210, everyMs: 7000, carryMax: 300, fleeAfterMs: 3000, escapeDist: 900 },
  // 쪽지시험 엘리트: 기 모으기(빨갛게 깜빡) → 직선 돌진
  elite: { hp: 60, speed: 55, dashSpeed: 470, chargeMs: 600, dashMs: 450, cooldownMs: 2800, dashRange: 420, touchDamage: 600, drop: 300, everyMs: 17000 },
  // 출석 체크 벽: 진행 방향 앞에 좀비가 세로로 줄지어 등장 → 뚫고 가야 함
  wall: { everyMs: 11000, count: 7, spacing: 44, ahead: 480 },

  bonus: { windowMs: 600, minCombo: 3, value: 100 }, // 연속 처치 3마리째부터 추가 드롭

  meals: { start: 170, tickMs: 1000 }, // 1초마다 1개씩 감소 → 약 2분 50초

  spawn: { baseMs: 850, minMs: 380, maxEnemies: 160, radiusMin: 500, radiusMax: 660, frontBias: 0.65 },

  // 경험치: 필요량 = base + step × (레벨-1)
  //   한 판(약 3분)에 레벨업 5~6번 정도가 목표
  xp: { zombie: 1, elite: 5, ghost: 3, bossPerStack: 8, base: 14, step: 12 },

  debt: { deferDelayMs: 40000, drowsyDelayMs: 20000, teammateDelayMs: 10000, loanAmount: 3000, loanInterest: 0.3, timelineWindowMs: 45000 },

  // 분노한 팀원 (팀플 떠넘기기의 대가): 튼튼하고 끝까지 쫓아온다
  teammate: { hp: 300, speed: 150, touchDamage: 500, drop: 500 },

  // 미룬 과제 보스: 미룬 개수(stack)만큼 커지고 강해진다
  boss: { hpPer: 100, speed: 75, touchDamage: 500, dropPer: 600, minionEveryMs: 5000 },
};

// index.html#play / #run / #boss / #cards 로 열면 테스트 모드 (타이틀 생략, 헤드리스에서도 동작)
//   #run: 오른쪽으로 달리기만 하는 봇   #boss: 과제 3개 미룬 상태로 시작   #cards: 레벨업 카드 자동 선택 안 함
//   #weapons: 무기 4종을 들고 시작
//   #frugal: 공격 안 하고 오른쪽으로 달리기만 하는 봇 (문에 막혀야 정상)
const TEST = ['#play', '#run', '#boss', '#cards', '#weapons', '#frugal'].includes(location.hash);

const fmt = (n) => Math.round(n).toLocaleString('ko-KR');

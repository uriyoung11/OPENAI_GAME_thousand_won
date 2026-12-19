// 레벨업 카드: 성실 카드 2장(효과 작음·대가 없음) + 빚 카드 2장(효과 큼·대가 있음)
// 성실 카드 풀 = 새 무기 / 무기 강화 / 능력치. 무기 카드가 더 자주 나온다.

const STAT_CARDS = [
  { id: 'prep', title: '예습', desc: '모든 무기 비용 -12%', apply: (s) => { s.stats.costMul *= 0.88; } },
  { id: 'magnet', title: '자석 필통', desc: '주변 동전이\n나에게 끌려온다', apply: (s) => { s.stats.magnet += 70; } },
  { id: 'review', title: '복습', desc: '바닥 동전 유지 +2초', apply: (s) => { s.stats.coinLife += 2000; } },
  { id: 'walk', title: '만보 걷기', desc: '이동속도 +8%', apply: (s) => { s.stats.speed *= 1.08; } },
  { id: 'parttime', title: '알바 경력', desc: '몬스터 처치 드롭 +50%', apply: (s) => { s.stats.dropMul *= 1.5; } },
];

// make(s): 지금 상태에서 낼 수 있는 카드를 만든다 (못 내면 null)
const DEBT_CARDS = [
  {
    make: () => ({
      id: 'defer', title: '과제 미루기', desc: '모든 무기\n공격속도 +40%',
      cost: `${CFG.debt.deferDelayMs / 1000}초 뒤 미룬 과제가 돌아온다.\n여러 개 미루면 합체한다.`,
      apply: (s) => {
        s.stats.cdMul /= 1.4;
        s.debtStats.defer += 1;
        s.debts.add('task', s.clock + CFG.debt.deferDelayMs);
      },
    }),
  },
  {
    make: () => ({
      id: 'allnighter', title: '밤샘', desc: '모든 무기 공격력 ×2\n계산기 관통 +1',
      cost: `화면이 점점 어두워지고\n${CFG.debt.drowsyDelayMs / 1000}초 뒤 졸음 좀비 떼가 덮친다.`,
      apply: (s) => {
        s.stats.dmgMul *= 2;
        s.stats.pierceBonus += 1;
        s.debtStats.allnighter += 1;
        s.vignette.setAlpha(Math.min(0.85, 0.4 * s.debtStats.allnighter));
        s.debts.add('drowsy', s.clock + CFG.debt.drowsyDelayMs);
      },
    }),
  },
  {
    make: () => ({
      id: 'loan', title: '학자금 대출', desc: `즉시 +${fmt(CFG.debt.loanAmount)}원`,
      cost: `식당 도착 시 이자 ${CFG.debt.loanInterest * 100}%를 붙여\n${fmt(CFG.debt.loanAmount * (1 + CFG.debt.loanInterest))}원 상환.`,
      apply: (s) => {
        s.wallet.earn('loan', CFG.debt.loanAmount);
        s.loanOwed += Math.round(CFG.debt.loanAmount * (1 + CFG.debt.loanInterest));
        s.debtStats.loan += 1;
      },
    }),
  },
  {
    // 팀플 떠넘기기: 가진 무기 중 하나(없으면 새 무기)를 즉시 최대 레벨로
    make: (s) => {
      let cands = WEAPON_ORDER.filter((id) => s.weapons[id] && s.weapons[id] < WEAPON_MAX);
      if (!cands.length) cands = WEAPON_ORDER.filter((id) => !s.weapons[id]);
      if (!cands.length) return null;
      const wid = Phaser.Utils.Array.GetRandom(cands);
      return {
        id: 'teamplay', title: '팀플 떠넘기기', desc: `${WEAPON_DEFS[wid].name}\n즉시 Lv ${WEAPON_MAX}`,
        cost: `${CFG.debt.teammateDelayMs / 1000}초 뒤 분노한 팀원이\n끝까지 쫓아온다.`,
        apply: (sc) => {
          sc.setWeaponLevel(wid, WEAPON_MAX);
          sc.debtStats.teamplay += 1;
          sc.debts.add('teammate', sc.clock + CFG.debt.teammateDelayMs);
        },
      };
    },
  },
];

function weightedPick(arr, n) {
  const pool = arr.slice();
  const out = [];
  while (out.length < n && pool.length) {
    const total = pool.reduce((a, c) => a + c.weight, 0);
    let r = Math.random() * total;
    let i = 0;
    for (; i < pool.length - 1; i++) {
      r -= pool[i].weight;
      if (r <= 0) break;
    }
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

function drawCards(s) {
  const honest = [];
  for (const id of WEAPON_ORDER) {
    const l = s.weapons[id] || 0;
    const d = WEAPON_DEFS[id];
    if (l === 0) {
      honest.push({ id: `new_${id}`, tag: '새 무기', title: d.name, desc: d.pitch, weight: 3, apply: (sc) => sc.setWeaponLevel(id, 1) });
    } else if (l < WEAPON_MAX) {
      honest.push({ id: `up_${id}`, tag: '무기 강화', title: `${d.name} Lv ${l + 1}`, desc: d.up[l + 1], weight: 3, apply: (sc) => sc.setWeaponLevel(id, l + 1) });
    }
  }
  STAT_CARDS.forEach((c) => honest.push({ ...c, weight: 1 }));

  const debts = Phaser.Utils.Array.Shuffle(DEBT_CARDS.map((c) => c.make(s)).filter(Boolean)).slice(0, 2);
  return [
    ...weightedPick(honest, 2).map((c) => ({ ...c, kind: 'honest' })),
    ...debts.map((c) => ({ ...c, kind: 'debt' })),
  ];
}

// 빚 카드 대가 예약: (발동 시각, 종류)
class DebtScheduler {
  constructor() { this.items = []; }
  add(type, due) { this.items.push({ type, due }); }
  popDue(now) {
    const due = this.items.filter((i) => i.due <= now);
    this.items = this.items.filter((i) => i.due > now);
    return due;
  }
  takeAll(type) {
    const taken = this.items.filter((i) => i.type === type);
    this.items = this.items.filter((i) => i.type !== type);
    return taken;
  }
}

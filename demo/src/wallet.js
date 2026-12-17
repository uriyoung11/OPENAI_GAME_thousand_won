// 잔고 = 체력 = 탄약. 모든 수입·지출을 사유별로 기록해 영수증에 쓴다.
class Wallet {
  constructor(start) {
    this.start = start;
    this.money = start;
    this.ledger = {}; // key -> { count, amount }
    this.missed = { expired: 0, stolen: 0 }; // 지갑엔 안 들어왔지만 놓친 돈
  }

  _record(key, amount) {
    const e = this.ledger[key] || (this.ledger[key] = { count: 0, amount: 0 });
    e.count += 1;
    e.amount += amount;
  }

  canSpend(amount) {
    // 발사로는 파산하지 않는다: 쏘고 나서도 1원 이상 남아야 쏠 수 있음
    return this.money > amount;
  }

  spend(key, amount) {
    const actual = Math.min(amount, this.money);
    this.money -= actual;
    this._record(key, -actual);
    return actual;
  }

  earn(key, amount) {
    this.money += amount;
    this._record(key, amount);
  }

  get broke() {
    return this.money <= 0;
  }
}

const LEDGER_LABELS = {
  shot_calc: '계산기 투척',
  shot_book: '전공책 유지비',
  shot_wrench: '렌치 투척',
  shot_plane: '종이비행기 발사',
  refund_wrench: '렌치 회수 환급',
  pickup: '바닥에서 회수',
  drop: '처치 드롭 획득',
  bonus: '가성비 보너스',
  recovered: '유령에게서 되찾음',
  loan: '학자금 대출',
  hit: '출석체크 좀비에게 맞음',
  hitElite: '쪽지시험에게 맞음',
  hitBoss: '미룬 과제에게 맞음',
  hitTeammate: '분노한 팀원에게 맞음',
  repay: '대출 상환 (이자 포함)',
};
const LEDGER_ORDER = [
  'shot_calc', 'shot_book', 'shot_wrench', 'shot_plane', 'refund_wrench',
  'pickup', 'drop', 'bonus', 'recovered', 'loan',
  'hit', 'hitElite', 'hitBoss', 'hitTeammate', 'repay',
];

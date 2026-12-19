// 결과 화면 = 가계부 영수증
class ResultScene extends Phaser.Scene {
  constructor() { super('Result'); }

  create(data) {
    const { reason, wallet } = data;
    const { w, h } = CFG.view;
    const f = CFG.font;
    this.cameras.main.setBackgroundColor('#1a1d24');

    const titles = {
      win: ['천원학식 획득!', '#7CFC9A', '오늘도 살아남았다.'],
      poor: [`${fmt(wallet.money)}원이라 못 먹음`, '#ff6b6b', '식당까지 왔는데… 천 원이 없다.'],
      bankrupt: ['파산', '#ff6b6b', '지갑이 텅 비었다.'],
      soldout: ['품절… 오늘도 편의점', '#ffb86b', '천원학식이 다 팔렸다.'],
    };
    const [title, color, sub] = titles[reason];

    // 왼쪽: 결과
    this.add.text(250, 220, title, { fontFamily: f, fontSize: 40, fontStyle: 'bold', color, align: 'center', wordWrap: { width: 420 } }).setOrigin(0.5);
    this.add.text(250, 290, sub, { fontFamily: f, fontSize: 20, color: '#cfd6e0' }).setOrigin(0.5);

    // 이번 판에 진 빚
    const ds = data.debtStats || { defer: 0, allnighter: 0, loan: 0 };
    const parts = [];
    if (ds.defer) parts.push(`과제 미루기 ×${ds.defer}`);
    if (ds.allnighter) parts.push(`밤샘 ×${ds.allnighter}`);
    if (ds.loan) parts.push(`학자금 대출 ×${ds.loan}`);
    if (ds.teamplay) parts.push(`팀플 떠넘기기 ×${ds.teamplay}`);
    this.add.text(250, 350, parts.length ? `이번 판에 진 빚\n${parts.join('  ·  ')}` : '빚 없이 성실하게 살았다', {
      fontFamily: f, fontSize: 16, color: parts.length ? '#ff8a8a' : '#8ac4ff', align: 'center', lineSpacing: 6,
    }).setOrigin(0.5);

    // 오른쪽: 영수증
    const px = 520, pw = 400, top = 40;
    const rows = [['시작 용돈', wallet.start]];
    for (const key of LEDGER_ORDER) {
      const e = wallet.ledger[key];
      if (!e) continue;
      rows.push([`${LEDGER_LABELS[key]} ${e.count}회`, e.amount]);
    }
    const missed = [];
    if (wallet.missed.expired > 0) missed.push(['바닥에서 사라짐', wallet.missed.expired]);
    if (wallet.missed.stolen > 0) missed.push(['유령이 들고 튐', wallet.missed.stolen]);

    // 항목이 많으면 줄 간격과 글자를 줄여 화면 안에 맞춘다
    const many = rows.length > 9;
    const lineH = many ? 21 : 25;
    const paperH = 140 + rows.length * lineH + (missed.length ? 36 + missed.length * lineH : 0);
    this.add.rectangle(px, top, pw, paperH, 0xf7f3e8).setOrigin(0);
    const ink = { fontFamily: f, fontSize: many ? 15 : 17, color: '#222222' };

    let y = top + 18;
    this.add.text(px + pw / 2, y, '영  수  증', { ...ink, fontSize: 24, fontStyle: 'bold' }).setOrigin(0.5, 0);
    y += 44;
    for (const [label, amt] of rows) {
      this.add.text(px + 20, y, label, ink);
      this.add.text(px + pw - 20, y, `${amt >= 0 ? '+' : '-'}${fmt(Math.abs(amt))}원`, { ...ink, color: amt >= 0 ? '#1f6f3a' : '#b32020' }).setOrigin(1, 0);
      y += lineH;
    }
    this.add.rectangle(px + 20, y + 8, pw - 40, 2, 0x888888).setOrigin(0);
    y += lineH - 6;
    this.add.text(px + 20, y, '잔액', { ...ink, fontStyle: 'bold', fontSize: 20 });
    this.add.text(px + pw - 20, y, `${fmt(wallet.money)}원`, { ...ink, fontStyle: 'bold', fontSize: 20 }).setOrigin(1, 0);
    y += lineH + 12;

    if (missed.length) {
      this.add.text(px + 20, y, '(놓친 돈)', { ...ink, color: '#777777', fontSize: 15 });
      y += lineH;
      for (const [label, amt] of missed) {
        this.add.text(px + 20, y, label, { ...ink, color: '#777777', fontSize: 15 });
        this.add.text(px + pw - 20, y, `${fmt(amt)}원`, { ...ink, color: '#777777', fontSize: 15 }).setOrigin(1, 0);
        y += lineH;
      }
    }

    const again = this.add.text(250, h - 80, '[ ENTER 또는 클릭: 다시 하기 ]', { fontFamily: f, fontSize: 20, color: '#ffffff' }).setOrigin(0.5);
    this.tweens.add({ targets: again, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });
    const go = () => this.scene.start('Title');
    this.time.delayedCall(500, () => {
      this.input.keyboard.once('keydown-ENTER', go);
      this.input.once('pointerdown', go);
    });
  }
}

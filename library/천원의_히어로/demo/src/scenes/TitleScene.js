class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    const { w, h } = CFG.view;
    const f = CFG.font;
    this.cameras.main.setBackgroundColor('#1a1d24');

    this.add.text(w / 2, 110, '천원의 히어로', { fontFamily: f, fontSize: 56, fontStyle: 'bold', color: '#ffe066' }).setOrigin(0.5);
    this.add.text(w / 2, 170, '마지막 천 원을 지켜 학생식당까지', { fontFamily: f, fontSize: 22, color: '#cfd6e0' }).setOrigin(0.5);

    const lines = [
      '공격할 때마다 돈이 나갑니다. 잔고 = 체력 = 탄약.',
      '던진 돈은 바닥에 떨어집니다 → 몬스터 사이로 뛰어들어 주워오세요!',
      `바닥 동전은 ${CFG.coin.lifetimeMs / 1000}초 뒤 사라지고, 배달앱 유령이 훔쳐 갑니다.`,
      `식당에 도착했을 때 ${fmt(CFG.mealPrice)}원 이상 남아 있어야 학식을 먹을 수 있어요.`,
      '구간마다 문이 있어요. 몬스터를 잡아 출석을 채워야 열립니다.',
      '레벨업하면 빚 카드로 당장 강해질 수 있지만… 미룬 건 반드시 돌아옵니다.',
      '',
      'WASD / 방향키 이동  ·  공격 자동  ·  SPACE 짠돌이 모드  ·  1~4 카드 선택',
    ];
    this.add.image(w / 2, 222, 'player0').setScale(1.4);
    this.add.text(w / 2, 385, lines.join('\n'), {
      fontFamily: f, fontSize: 18, color: '#e8ecf2', align: 'center', lineSpacing: 9,
    }).setOrigin(0.5);

    const start = this.add.text(w / 2, 555, '[ ENTER 또는 클릭으로 시작 ]', { fontFamily: f, fontSize: 24, color: '#ffffff' }).setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

    const go = () => this.scene.start('Game');
    this.input.keyboard.once('keydown-ENTER', go);
    this.input.once('pointerdown', go);
  }
}

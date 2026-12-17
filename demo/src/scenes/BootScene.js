// 도형 placeholder 텍스처 생성 (나중에 픽셀 아트로 교체)
class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  create() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });

    // 플레이어: 크림슨 후드티 + 안경 + 백팩 멘 기계과 학생 (걷기 2프레임)
    const drawStudent = (key, step, hoodie = 0xa6192e, sleeve = 0x8a1426, angry = false) => {
      // 다리·신발
      g.fillStyle(0x2b3550);
      g.fillRect(14, 34 - step, 5, 10 + step).fillRect(22, 34 + step, 5, 10 - step);
      g.fillStyle(0x111111).fillRect(13, 43, 7, 4).fillRect(21, 43, 7, 4);
      // 백팩 (등 쪽)
      g.fillStyle(0x3d4450).fillRoundedRect(5, 20, 9, 15, 3);
      g.fillStyle(0xf5c542).fillRect(7, 26, 5, 2); // 가방 지퍼
      // 후드티 몸통
      g.fillStyle(hoodie).fillRoundedRect(11, 20, 20, 16, 5);
      g.fillStyle(0xffffff).fillRect(19, 24, 4, 1).fillRect(19, 27, 4, 1); // 후드끈
      // 팔
      g.fillStyle(sleeve).fillRoundedRect(27, 23 + step, 6, 10, 3);
      g.fillStyle(0xf5d0a9).fillCircle(30, 33 + step, 2.5);
      // 머리
      g.fillStyle(0xf5d0a9).fillCircle(21, 12, 9);
      g.fillStyle(0x1c1c1c).fillEllipse(19, 6, 20, 10).fillRect(11, 5, 5, 9); // 머리카락
      // 안경
      g.lineStyle(1.5, 0x111111).strokeRect(21, 10, 5, 4).strokeRect(26.5, 10, 3, 4);
      g.fillStyle(0x111111).fillRect(23, 11.5, 2, 2).fillRect(27.5, 11.5, 1.5, 2);
      g.fillStyle(0xc0796b).fillRect(24, 17, 4, 1.5); // 입
      if (angry) {
        g.lineStyle(2, 0xd33b3b).lineBetween(20, 7, 25, 9).lineBetween(31, 7, 27, 9); // 화난 눈썹
        g.fillStyle(0xd33b3b).fillCircle(35, 4, 3).fillRect(33, 0, 4, 2); // 분노 마크
      }
      g.generateTexture(key, 40, 48); g.clear();
    };
    drawStudent('player0', 0);
    drawStudent('player1', 2);
    drawStudent('teammate', 0, 0xe07b00, 0xb86200, true);

    // 동역학 전공책
    g.fillStyle(0x2f6f8f).fillRect(0, 0, 18, 22);
    g.fillStyle(0xf4f1e6).fillRect(15, 2, 3, 18);
    g.fillStyle(0xffe066).fillRect(3, 6, 9, 2).fillRect(3, 10, 7, 2);
    g.generateTexture('book', 18, 22); g.clear();

    // 렌치
    g.fillStyle(0xb8c0c8).fillRect(6, 8, 18, 5);
    g.fillStyle(0xb8c0c8).fillCircle(5, 10, 6);
    g.fillStyle(0x1a1d24).fillRect(0, 8, 5, 4); // 렌치 입
    g.fillStyle(0xb8c0c8).fillCircle(25, 10, 4);
    g.generateTexture('wrench', 30, 20); g.clear();

    // 레포트 종이비행기 (오른쪽을 향함)
    g.fillStyle(0xffffff).fillTriangle(0, 0, 22, 8, 0, 16);
    g.fillStyle(0xcfd6e0).fillTriangle(0, 8, 22, 8, 6, 12);
    g.generateTexture('plane', 22, 16); g.clear();

    // 과제 종이 (보스에 붙는 장식)
    g.fillStyle(0xf4f1e6).fillRect(0, 0, 22, 28);
    g.lineStyle(2, 0xd33b3b).strokeRect(1, 1, 20, 26);
    g.fillStyle(0x777777).fillRect(4, 7, 14, 2).fillRect(4, 12, 12, 2).fillRect(4, 17, 14, 2);
    g.fillStyle(0xd33b3b).fillRect(4, 21, 8, 3);
    g.generateTexture('paper', 22, 28); g.clear();

    // 미룬 과제 보스 몸체: 구겨진 거대 과제 + 화난 눈 + D-0
    g.fillStyle(0xe9e3cf).fillRoundedRect(0, 0, 60, 66, 8);
    g.lineStyle(3, 0x8b1a1a).strokeRoundedRect(2, 2, 56, 62, 8);
    g.fillStyle(0xb0a890).fillTriangle(42, 0, 60, 0, 60, 18); // 접힌 귀퉁이
    g.fillStyle(0x1a1a1a).fillTriangle(12, 18, 26, 24, 12, 28).fillTriangle(48, 18, 34, 24, 48, 28); // 화난 눈
    g.fillStyle(0xd33b3b).fillCircle(20, 25, 2.5).fillCircle(40, 25, 2.5);
    g.fillStyle(0x8b1a1a).fillRect(16, 40, 28, 6); // 입
    g.fillStyle(0xffffff).fillRect(19, 40, 4, 3).fillRect(27, 40, 4, 3).fillRect(35, 40, 4, 3);
    g.generateTexture('boss', 60, 66); g.clear();

    // 밤샘 비네트 (화면 가장자리 어둡게)
    if (!this.textures.exists('vignette')) {
      const tex = this.textures.createCanvas('vignette', CFG.view.w, CFG.view.h);
      const ctx = tex.getContext();
      const cx = CFG.view.w / 2, cy = CFG.view.h / 2;
      const grd = ctx.createRadialGradient(cx, cy, 120, cx, cy, 560);
      grd.addColorStop(0, 'rgba(0,0,0,0)');
      grd.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, CFG.view.w, CFG.view.h);
      tex.refresh();
    }

    // 출석체크 좀비: 초록 사각형 + 눈
    g.fillStyle(0x6bbf59).fillRoundedRect(0, 0, 28, 28, 6);
    g.fillStyle(0x10220c).fillRect(6, 8, 5, 5).fillRect(17, 8, 5, 5);
    g.fillStyle(0xffffff).fillRect(5, 18, 18, 4); // 출석부
    g.generateTexture('zombie', 28, 28); g.clear();

    // 배달앱 유령: 보라 반투명
    g.fillStyle(0xc9a7ff, 0.85).fillCircle(15, 13, 13).fillRect(2, 13, 26, 14);
    g.fillStyle(0x2a1a44).fillCircle(10, 12, 3).fillCircle(20, 12, 3);
    g.generateTexture('ghost', 30, 28); g.clear();

    // 쪽지시험 엘리트: 큰 빨간 시험지
    g.fillStyle(0xe8e2d0).fillRect(0, 0, 36, 44);
    g.lineStyle(3, 0xd33b3b).strokeRect(1, 1, 34, 42);
    g.fillStyle(0xd33b3b).fillRect(6, 8, 24, 4).fillRect(6, 18, 18, 3).fillRect(6, 26, 22, 3).fillRect(6, 34, 14, 3);
    g.generateTexture('elite', 36, 44); g.clear();

    // 계산기 투사체
    g.fillStyle(0x9aa3ad).fillRoundedRect(0, 0, 12, 16, 2);
    g.fillStyle(0x2f3b2f).fillRect(2, 2, 8, 4);
    g.generateTexture('calc', 12, 16); g.clear();

    // 동전
    g.fillStyle(0xf5c542).fillCircle(9, 9, 9);
    g.lineStyle(2, 0xb8860b).strokeCircle(9, 9, 7);
    g.generateTexture('coin', 18, 18); g.clear();

    // 식당 방향 화살표
    g.fillStyle(0xffe066).fillTriangle(0, 0, 22, 9, 0, 18);
    g.generateTexture('arrow', 22, 18); g.clear();

    g.destroy();
    this.anims.create({ key: 'walk', frames: [{ key: 'player0' }, { key: 'player1' }], frameRate: 7, repeat: -1 });

    // 테스트 모드면 타이틀을 건너뛴다
    this.scene.start(TEST ? 'Game' : 'Title');
  }
}

class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  create() {
    const W = CFG.world;
    this.physics.world.setBounds(0, 0, W.w, W.h);
    // 이전 판에서 멈춰둔 것들 복구
    this.physics.resume();
    this.time.paused = false;
    this.tweens.resumeAll();

    this.ended = false;
    this.choosing = false; // 레벨업 카드 고르는 중 (게임 정지)
    this.clock = 0; // 게임 내부 시계 (카드 고르는 동안 멈춤)
    this.wallet = new Wallet(CFG.player.startMoney);
    this.debts = new DebtScheduler();
    this.debtStats = { defer: 0, allnighter: 0, loan: 0, teamplay: 0 };
    this.loanOwed = 0;
    // 카드로 바뀌는 능력치 (무기 공통)
    this.stats = {
      costMul: 1, cdMul: 1, dmgMul: 1, pierceBonus: 0, dropMul: 1,
      pickup: CFG.coin.pickupRadius, magnet: 0, coinLife: CFG.coin.lifetimeMs, speed: CFG.player.speed,
    };
    this.weapons = { calc: 1 }; // 무기 id → 레벨
    this.wNext = { calc: 0, wrench: 0, plane: 0 }; // 다음 발사 가능 시각
    this.books = [];
    this.bookAcc = 0;
    this.booksOn = true;

    this.level = 1;
    this.xp = 0;
    this.xpNeed = CFG.xp.base;
    this.pendingLevelUps = 0;
    this.boss = null;
    this.meals = CFG.meals.start;
    this.frugal = false;
    this.invulnUntil = 0;
    this.slowUntil = 0;
    this.combo = 0;
    this.lastKillAt = -99999;
    this.spawnAcc = 0;

    this.drawMap();

    // 엔티티
    this.player = this.physics.add.sprite(150, W.h / 2, 'player0').setCollideWorldBounds(true).setDepth(10);
    this.player.body.setCircle(12, 9, 20);
    this.enemies = this.physics.add.group();
    this.bullets = this.physics.add.group(); // 계산기·렌치·종이비행기 투사체
    this.coins = this.add.group(); // 바닥 동전 (거리 판정으로 처리, 물리 불필요)
    this.arrow = this.add.image(0, 0, 'arrow').setDepth(11).setAlpha(0.9);

    this.physics.add.overlap(this.bullets, this.enemies, this.onBulletHit, null, this);
    this.physics.add.overlap(this.player, this.enemies, this.onTouchEnemy, null, this);

    // 구간 문: 플레이어만 막는다 (몬스터는 통과)
    this.gateGroup = this.physics.add.staticGroup();
    this.gates = CFG.gates.map((g) => {
      const rect = this.add.rectangle(g.x, W.h / 2, 18, W.h, 0x8b1a1a).setStrokeStyle(2, 0xff6b6b).setDepth(6);
      this.gateGroup.add(rect);
      const labels = [150, 500, 850].map((y) => this.add.text(g.x, y, '', {
        fontFamily: CFG.font, fontSize: 16, fontStyle: 'bold', color: '#ffffff', backgroundColor: '#8b1a1acc',
        padding: { x: 8, y: 4 }, align: 'center',
      }).setOrigin(0.5).setDepth(7));
      const gate = { ...g, rect, labels, kills: 0, open: false };
      this.refreshGateLabel(gate);
      return gate;
    });
    this.physics.add.collider(this.player, this.gateGroup);

    // 카메라
    this.cameras.main.setBounds(0, 0, W.w, W.h);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);

    // 입력
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,SPACE');

    // 주기 이벤트 (this.time.paused 로 카드 선택 중엔 멈춤)
    this.time.addEvent({ delay: CFG.meals.tickMs, loop: true, callback: this.tickMeals, callbackScope: this });
    this.time.addEvent({ delay: CFG.ghost.everyMs, loop: true, callback: () => this.spawnEnemy('ghost') });
    this.time.addEvent({ delay: CFG.elite.everyMs, loop: true, callback: () => this.spawnEnemy('elite') });
    this.time.addEvent({ delay: CFG.wall.everyMs, loop: true, callback: () => this.spawnWall(1) });

    this.createHUD();

    // 테스트: #boss 로 열면 과제 3개를 미룬 상태로 시작 → 곧 합체 보스 등장
    if (location.hash === '#boss') {
      this.wallet.money = this.wallet.start = 30000;
      [3000, 9000, 15000].forEach((t) => this.debts.add('task', t));
      this.debtStats.defer = 3;
    }
    // 테스트: #weapons 로 열면 무기 4종을 들고 시작
    if (location.hash === '#weapons') {
      this.wallet.money = this.wallet.start = 30000;
      ['book', 'wrench', 'plane'].forEach((id) => this.setWeaponLevel(id, 3));
    }
  }

  // ───────────────────────── 맵 ─────────────────────────
  drawMap() {
    const W = CFG.world;
    for (const z of CFG.zones) {
      this.add.rectangle(z.x0, 0, z.x1 - z.x0, W.h, z.color).setOrigin(0);
      this.add.text((z.x0 + z.x1) / 2, 60, z.name, {
        fontFamily: CFG.font, fontSize: 64, fontStyle: 'bold', color: '#ffffff',
      }).setOrigin(0.5).setAlpha(0.12);
    }
    for (let x = 250; x < 1300; x += 180) {
      for (let y = 200; y < W.h - 150; y += 160) {
        this.add.rectangle(x, y, 90, 34, 0x3a4352).setAlpha(0.6);
      }
    }
    const rng = new Phaser.Math.RandomDataGenerator(['campus']);
    for (let i = 0; i < 40; i++) {
      this.add.circle(rng.between(1450, 2750), rng.between(80, W.h - 80), rng.between(14, 26), 0x3c5a2e).setAlpha(0.7);
    }
    const cx = CFG.cafeteria.x0;
    this.add.rectangle(cx, 0, W.w - cx, W.h, 0x6b4a2b).setOrigin(0);
    this.add.rectangle(cx, 0, 8, W.h, 0xffe066).setOrigin(0);
    this.add.text(cx + (W.w - cx) / 2, W.h / 2, '학생식당\n천원학식', {
      fontFamily: CFG.font, fontSize: 36, fontStyle: 'bold', color: '#ffe066', align: 'center',
    }).setOrigin(0.5);
  }

  // ───────────────────────── HUD ─────────────────────────
  createHUD() {
    const f = CFG.font;
    const vw = CFG.view.w, vh = CFG.view.h;
    const fixed = (o) => o.setScrollFactor(0).setDepth(100);

    this.vignette = this.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(90).setAlpha(0);

    fixed(this.add.rectangle(0, 0, vw, 64, 0x000000, 0.55).setOrigin(0));
    this.moneyText = fixed(this.add.text(16, 6, '', { fontFamily: f, fontSize: 34, fontStyle: 'bold', color: '#ffe066' }));
    this.moneySub = fixed(this.add.text(18, 45, '', { fontFamily: f, fontSize: 12, color: '#aab3bf' }));
    this.mealText = fixed(this.add.text(vw / 2, 12, '', { fontFamily: f, fontSize: 20, color: '#ffffff' }).setOrigin(0.5, 0));
    this.distText = fixed(this.add.text(vw - 16, 10, '', { fontFamily: f, fontSize: 18, color: '#ffffff' }).setOrigin(1, 0));
    this.zoneText = fixed(this.add.text(vw - 16, 36, '', { fontFamily: f, fontSize: 14, color: '#aab3bf' }).setOrigin(1, 0));

    // 경험치 바 + 레벨
    fixed(this.add.rectangle(0, 64, vw, 5, 0x222222).setOrigin(0));
    this.xpBar = fixed(this.add.rectangle(0, 64, 0, 5, 0x6bb7ff).setOrigin(0));
    this.levelText = fixed(this.add.text(8, 72, '', { fontFamily: f, fontSize: 14, fontStyle: 'bold', color: '#6bb7ff', stroke: '#000', strokeThickness: 3 }));

    // 마감 타임라인
    this.timelineG = fixed(this.add.graphics());
    this.timelineLabel = fixed(this.add.text(0, 0, '', { fontFamily: f, fontSize: 13, color: '#ffffff', stroke: '#000', strokeThickness: 3 }));

    // 보스 체력바
    this.bossBarBg = fixed(this.add.rectangle(vw / 2, vh - 70, 420, 12, 0x000000, 0.6)).setVisible(false);
    this.bossBar = fixed(this.add.rectangle(vw / 2 - 210, vh - 70, 420, 12, 0xd33b3b).setOrigin(0, 0.5)).setVisible(false);
    this.bossName = fixed(this.add.text(vw / 2, vh - 90, '', { fontFamily: f, fontSize: 15, fontStyle: 'bold', color: '#ff8a8a', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5)).setVisible(false);

    // 보유 무기
    this.weaponText = fixed(this.add.text(12, vh - 12, '', { fontFamily: f, fontSize: 14, color: '#e8ecf2', stroke: '#000', strokeThickness: 3, lineSpacing: 2 }).setOrigin(0, 1));

    this.frugalText = fixed(this.add.text(vw / 2, vh - 30, '', {
      fontFamily: f, fontSize: 18, color: '#ffffff', backgroundColor: '#00000099', padding: { x: 10, y: 4 },
    }).setOrigin(0.5));
    this.updateHUD();
  }

  updateHUD() {
    const m = this.wallet.money;
    this.moneyText.setText(`₩ ${fmt(m)}`).setColor(m < CFG.mealPrice ? '#ff6b6b' : '#ffe066');
    if (this.loanOwed > 0) this.moneySub.setText(`식당에서 대출 상환 -${fmt(this.loanOwed)}원`).setColor('#ff8a8a');
    else this.moneySub.setText('잔고 = 체력 = 탄약').setColor('#aab3bf');
    this.mealText.setText(`천원학식 남은 수량  ${this.meals}`).setColor(this.meals <= 30 ? '#ff6b6b' : '#ffffff');
    const dist = Math.max(0, Math.round((CFG.cafeteria.x0 - this.player.x) / 10));
    this.distText.setText(`식당까지 ${dist}m`);
    const zone = CFG.zones.find((z) => this.player.x >= z.x0 && this.player.x < z.x1);
    const gate = this.currentGate();
    this.zoneText
      .setText(`${zone ? zone.name : '학생식당'}${gate ? `  ·  ${gate.title} ${gate.kills}/${gate.need}` : ''}`)
      .setColor(gate ? '#ffb3b3' : '#aab3bf');
    this.xpBar.width = CFG.view.w * Math.min(1, this.xp / this.xpNeed);
    this.levelText.setText(`Lv ${this.level}`);
    this.weaponText.setText(WEAPON_ORDER.filter((id) => this.weapons[id]).map((id) => `${WEAPON_DEFS[id].short} Lv${this.weapons[id]}`).join('\n'));
    this.frugalText
      .setText(this.frugal ? '짠돌이 모드 ON — 공격 정지 (SPACE)' : '자동 공격 중 — SPACE: 짠돌이 모드')
      .setColor(this.frugal ? '#ffe066' : '#cfd6e0');

    const b = this.boss;
    const showBoss = !!(b && b.active);
    this.bossBarBg.setVisible(showBoss);
    this.bossBar.setVisible(showBoss);
    this.bossName.setVisible(showBoss);
    if (showBoss) {
      this.bossBar.width = 420 * Math.max(0, b.hp / b.maxHp);
      this.bossName.setText(`미룬 과제 ×${b.stacks}`);
    }
    this.updateTimeline();
  }

  // 다가오는 빚(미룬 과제, 졸음 떼, 분노한 팀원)을 타임라인에 표시: 왼쪽 끝 = 지금
  updateTimeline() {
    const g = this.timelineG;
    g.clear();
    const items = this.debts.items;
    this.timelineLabel.setVisible(items.length > 0);
    if (!items.length) return;

    const x0 = 330, x1 = 760, y = 92;
    const win = CFG.debt.timelineWindowMs;
    g.fillStyle(0x000000, 0.55).fillRoundedRect(x0 - 90, y - 16, x1 - x0 + 110, 32, 8);
    g.lineStyle(2, 0xffffff, 0.4).lineBetween(x0, y, x1, y);
    g.lineStyle(3, 0xff6b6b, 1).lineBetween(x0, y - 11, x0, y + 11);
    this.timelineLabel.setPosition(x0 - 82, y - 9).setText('마감 ▶');

    for (const it of items) {
      const frac = Phaser.Math.Clamp((it.due - this.clock) / win, 0, 1);
      const ix = x0 + frac * (x1 - x0);
      if (it.type === 'task') {
        g.fillStyle(0xf4f1e6).fillRect(ix - 6, y - 9, 12, 16);
        g.fillStyle(0xd33b3b).fillRect(ix - 4, y - 5, 8, 2).fillRect(ix - 4, y - 1, 6, 2);
      } else if (it.type === 'drowsy') {
        g.fillStyle(0xb48cff).fillCircle(ix, y, 7);
        g.fillStyle(0x2a1a44).fillRect(ix - 4, y - 1, 8, 2);
      } else {
        g.fillStyle(0xe07b00).fillCircle(ix, y, 7);
        g.fillStyle(0xd33b3b).fillRect(ix - 1, y - 5, 2, 6).fillRect(ix - 1, y + 3, 2, 2);
      }
    }
  }

  // ───────────────────────── 루프 ─────────────────────────
  update(time, delta) {
    if (this.ended || this.choosing) return;
    this.clock += delta;
    const now = this.clock;

    if (Phaser.Input.Keyboard.JustDown(this.keys.SPACE)) this.frugal = !this.frugal;

    this.movePlayer(now);
    this.updateWeapons(now, delta);
    this.updateProjectiles(now, delta);
    this.updateEnemies(now);
    this.updateCoins(now, delta);
    this.updateSpawner(delta);
    this.processDebts(now);
    this.updateArrow();
    this.updateHUD();

    if (this.player.x >= CFG.cafeteria.x0) {
      this.arrive();
      return;
    }
    if (this.pendingLevelUps > 0 && !this.ended) this.openLevelUp();
  }

  movePlayer(now) {
    const k = this.keys, c = this.cursors;
    let vx = (k.D.isDown || c.right.isDown ? 1 : 0) - (k.A.isDown || c.left.isDown ? 1 : 0);
    let vy = (k.S.isDown || c.down.isDown ? 1 : 0) - (k.W.isDown || c.up.isDown ? 1 : 0);
    // 테스트용 봇: #run = 오른쪽으로 달리기만, #frugal = 공격 안 하고 달리기만
    if (location.hash === '#run' || location.hash === '#frugal') vx = 1;
    if (location.hash === '#frugal') this.frugal = true;
    const len = Math.hypot(vx, vy) || 1;
    let speed = this.stats.speed;
    if (now < this.slowUntil) speed *= CFG.player.slowFactor;
    this.player.setVelocity((vx / len) * speed, (vy / len) * speed);

    if (vx || vy) {
      this.player.anims.play('walk', true);
      if (vx) this.player.setFlipX(vx < 0);
    } else {
      this.player.anims.stop();
      this.player.setTexture('player0');
    }
  }

  // ───────────────────────── 무기 ─────────────────────────
  wstat(id) { return WEAPON_DEFS[id].lv(this.weapons[id]); }
  wcost(id) { return Math.max(10, Math.round(this.wstat(id).cost * this.stats.costMul)); }

  setWeaponLevel(id, l) {
    const isNew = !this.weapons[id];
    this.weapons[id] = l;
    if (this.wNext[id] === undefined) this.wNext[id] = 0;
    if (id === 'book') this.syncBooks();
    if (isNew && this.player) this.floatText(this.player.x, this.player.y - 70, `${WEAPON_DEFS[id].name} 획득!`, '#8ac4ff', 20);
  }

  updateWeapons(now, delta) {
    if (this.frugal) {
      this.books.forEach((b) => b.setVisible(false));
      return;
    }
    if (this.weapons.calc) this.fireCalc(now);
    if (this.weapons.wrench) this.fireWrench(now);
    if (this.weapons.plane) this.firePlane(now);
    if (this.weapons.book) this.updateBooks(now, delta);
  }

  makeProjectile(wtype, tex, angle, speed) {
    const b = this.bullets.create(this.player.x, this.player.y, tex).setDepth(9);
    b.wtype = wtype;
    b.startX = this.player.x;
    b.startY = this.player.y;
    b.bornAt = this.clock;
    b.speed = speed;
    b.hitSet = new Set();
    this.physics.velocityFromRotation(angle, speed, b.body.velocity);
    return b;
  }

  // 여러 발을 부채꼴로 발사. 한 발마다 돈이 나간다. 실제 쏜 발 수를 돌려준다.
  fireSpread(id, ledgerKey, count, baseAngle, spread, makeOne) {
    const cost = this.wcost(id);
    let spent = 0;
    for (let i = 0; i < count; i++) {
      if (!this.wallet.canSpend(cost)) break;
      this.wallet.spend(ledgerKey, cost);
      makeOne(baseAngle + (i - (count - 1) / 2) * spread, cost);
      spent += cost;
    }
    if (spent) this.floatText(this.player.x, this.player.y - 30, `-${spent}`, '#ff8a8a', 14);
    return spent;
  }

  // 계산기: 직선 투척, 관통. 멈춘 자리에 동전
  fireCalc(now) {
    if (now < this.wNext.calc) return;
    const w = this.wstat('calc');
    const target = this.nearestEnemy(this.player.x, this.player.y, w.range * 1.1);
    if (!target) return;
    this.wNext.calc = now + w.cooldown * this.stats.cdMul;
    const base = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y);
    this.fireSpread('calc', 'shot_calc', w.count, base, 0.18, (a, cost) => {
      const b = this.makeProjectile('calc', 'calc', a, w.speed);
      b.value = cost;
      b.damage = w.damage;
      b.range = w.range;
      b.hitsLeft = w.pierce + this.stats.pierceBonus;
      b.body.setAngularVelocity(720);
    });
  }

  // 렌치: 부메랑. 반환점에서 30% 떨어뜨리고, 돌아오면 70% 환급
  fireWrench(now) {
    if (now < this.wNext.wrench) return;
    const w = this.wstat('wrench');
    const target = this.nearestEnemy(this.player.x, this.player.y, w.range + 80);
    if (!target) return;
    this.wNext.wrench = now + w.cooldown * this.stats.cdMul;
    const base = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y);
    this.fireSpread('wrench', 'shot_wrench', w.count, base, 0.45, (a, cost) => {
      const b = this.makeProjectile('wrench', 'wrench', a, w.speed);
      b.value = cost;
      b.damage = w.damage;
      b.range = w.range;
      b.refund = w.refund;
      b.phase = 'out';
      b.body.setAngularVelocity(900);
    });
  }

  // 종이비행기: 유도 + 착탄 폭발. 동전은 적 한가운데
  firePlane(now) {
    if (now < this.wNext.plane) return;
    const w = this.wstat('plane');
    const target = this.nearestEnemy(this.player.x, this.player.y, 520);
    if (!target) return;
    this.wNext.plane = now + w.cooldown * this.stats.cdMul;
    const base = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y);
    this.fireSpread('plane', 'shot_plane', w.count, base, 0.7, (a, cost) => {
      const b = this.makeProjectile('plane', 'plane', a, w.speed);
      b.value = cost;
      b.damage = w.damage;
      b.splash = w.splash;
      b.lifeMs = w.lifeMs;
      b.target = target;
    });
  }

  // 전공책: 몸 주위 회전. 초당 유지비, 동전은 내 근처에 떨어짐
  syncBooks() {
    const n = this.weapons.book ? this.wstat('book').count : 0;
    while (this.books.length < n) this.books.push(this.add.image(0, 0, 'book').setDepth(11));
    while (this.books.length > n) this.books.pop().destroy();
  }

  updateBooks(now, delta) {
    const w = this.wstat('book');
    const px = this.player.x, py = this.player.y;
    this.bookAcc += delta;
    while (this.bookAcc >= 1000) {
      this.bookAcc -= 1000;
      const c = Math.max(5, Math.round(w.upkeep * w.count * this.stats.costMul));
      if (this.wallet.canSpend(c)) {
        this.wallet.spend('shot_book', c);
        const a = Math.random() * Math.PI * 2;
        this.spawnCoin(px + Math.cos(a) * 115, py + Math.sin(a) * 115, c, 'pickup');
        this.booksOn = true;
      } else {
        this.booksOn = false; // 유지비를 못 내면 책을 덮는다
      }
    }
    this.books.forEach((b) => b.setVisible(this.booksOn));
    if (!this.booksOn) return;

    const n = this.books.length;
    const base = (now / 1000) * w.spin;
    this.books.forEach((bk, i) => {
      const a = base + (i * Math.PI * 2) / n;
      bk.setPosition(px + Math.cos(a) * w.radius, py + Math.sin(a) * w.radius).setRotation(a + Math.PI / 2);
    });
    for (const e of this.enemies.getChildren().slice()) {
      if (!e.active || now < (e.bookHitAt || 0)) continue;
      const reach = 12 + e.displayWidth * 0.45;
      for (const bk of this.books) {
        if (Phaser.Math.Distance.Between(bk.x, bk.y, e.x, e.y) < reach) {
          e.bookHitAt = now + 450;
          this.damageEnemy(e, w.damage * this.stats.dmgMul);
          break;
        }
      }
    }
  }

  updateProjectiles(now, delta) {
    for (const b of this.bullets.getChildren().slice()) {
      if (!b.active) continue;
      if (b.wtype === 'calc') {
        if (Phaser.Math.Distance.Between(b.startX, b.startY, b.x, b.y) >= b.range) this.landBullet(b);
      } else if (b.wtype === 'wrench') {
        if (b.phase === 'out' && Phaser.Math.Distance.Between(b.startX, b.startY, b.x, b.y) >= b.range) {
          b.phase = 'back';
          b.hitSet.clear(); // 돌아오는 길에 또 때린다
          const keep = Math.round(b.value * b.refund);
          if (b.value - keep > 0) this.spawnCoin(b.x, b.y, b.value - keep, 'pickup');
          b.value = keep;
        }
        if (b.phase === 'back') {
          this.physics.moveToObject(b, this.player, 540);
          if (Phaser.Math.Distance.Between(b.x, b.y, this.player.x, this.player.y) < 26) {
            this.wallet.earn('refund_wrench', b.value);
            this.floatText(this.player.x, this.player.y - 44, `+${b.value}`, '#ffe066', 13);
            b.destroy();
            continue;
          }
        }
        if (now - b.bornAt > 5000) this.landBullet(b);
      } else if (b.wtype === 'plane') {
        if (!b.target || !b.target.active) b.target = this.nearestEnemy(b.x, b.y, 600);
        const cur = Math.atan2(b.body.velocity.y, b.body.velocity.x);
        let ang = cur;
        if (b.target) {
          const desired = Phaser.Math.Angle.Between(b.x, b.y, b.target.x, b.target.y);
          ang = Phaser.Math.Angle.RotateTo(cur, desired, 0.09 * (delta / 16.7));
        }
        this.physics.velocityFromRotation(ang, b.speed, b.body.velocity);
        b.setRotation(ang);
        if (now - b.bornAt > b.lifeMs) this.landBullet(b);
      }
    }
  }

  onBulletHit(b, e) {
    if (!b.active || !e.active) return;
    if (b.wtype === 'plane') {
      this.explodePlane(b);
      return;
    }
    if (b.hitSet.has(e)) return;
    b.hitSet.add(e);
    this.damageEnemy(e, b.damage * this.stats.dmgMul);
    if (b.wtype === 'calc') {
      b.hitsLeft -= 1;
      if (b.hitsLeft <= 0) this.landBullet(b);
    }
  }

  explodePlane(b) {
    const ring = this.add.circle(b.x, b.y, b.splash, 0xffe066, 0.35).setDepth(7);
    this.tweens.add({ targets: ring, alpha: 0, scale: 1.2, duration: 250, onComplete: () => ring.destroy() });
    for (const e of this.enemies.getChildren().slice()) {
      if (e.active && Phaser.Math.Distance.Between(b.x, b.y, e.x, e.y) < b.splash + e.displayWidth * 0.4) {
        this.damageEnemy(e, b.damage * this.stats.dmgMul);
      }
    }
    this.landBullet(b);
  }

  // 투사체가 멈춘 자리에 쓴 돈이 동전으로 떨어진다 — 이 게임의 핵심
  landBullet(b) {
    if (!b.active) return;
    if (b.value > 0) this.spawnCoin(b.x, b.y, b.value, 'pickup');
    b.destroy();
  }

  damageEnemy(e, dmg) {
    if (!e.active) return;
    e.hp -= dmg;
    e.setTint(0xff7070);
    this.time.delayedCall(70, () => e.active && e.clearTint());
    if (e.hp <= 0) this.killEnemy(e);
  }

  // ───────────────────────── 적 ─────────────────────────
  spawnEnemy(type, px, py) {
    if (this.ended) return;
    const special = type === 'boss' || type === 'teammate';
    if (!special && this.enemies.countActive() >= CFG.spawn.maxEnemies) return;
    const S = CFG.spawn;
    let x = px, y = py;
    if (x === undefined) {
      // 대부분 진행 방향(오른쪽) 앞에서 등장 → 그냥 달려서는 못 피함
      const ang = Math.random() < S.frontBias
        ? (Math.random() - 0.5) * Math.PI * 0.9
        : Math.random() * Math.PI * 2;
      const r = Phaser.Math.Between(S.radiusMin, S.radiusMax);
      x = this.player.x + Math.cos(ang) * r;
      y = this.player.y + Math.sin(ang) * r;
    }
    x = Phaser.Math.Clamp(x, 20, CFG.cafeteria.x0 - 30);
    y = Phaser.Math.Clamp(y, 20, CFG.world.h - 20);

    const e = this.enemies.create(x, y, type).setDepth(special ? 9 : 8);
    e.kind = type;
    if (type === 'zombie') {
      e.hp = CFG.zombie.hp;
    } else if (type === 'elite') {
      e.hp = CFG.elite.hp;
      e.state = 'walk';
      e.nextDashAt = this.clock + 1500;
    } else if (type === 'ghost') {
      e.hp = CFG.ghost.hp;
      e.state = 'seek';
      e.carried = 0;
      e.fleeAt = Infinity;
    } else if (type === 'teammate') {
      e.hp = CFG.teammate.hp;
      e.label = this.add.text(x, y, '분노한 팀원', {
        fontFamily: CFG.font, fontSize: 13, fontStyle: 'bold', color: '#ffb347', stroke: '#000', strokeThickness: 3,
      }).setOrigin(0.5).setDepth(12);
    }
    return e;
  }

  // 출석 체크 벽: 좀비가 세로로 줄지어 등장 (dir 1 = 앞, -1 = 뒤)
  spawnWall(dir = 1, title = '출석 체크!') {
    if (this.ended) return;
    const Wl = CFG.wall;
    const x = this.player.x + Wl.ahead * dir;
    if (x >= CFG.cafeteria.x0 - 40 || x < 20) return;
    const half = ((Wl.count - 1) * Wl.spacing) / 2;
    const cy = Phaser.Math.Clamp(this.player.y, half + 20, CFG.world.h - half - 20);
    for (let i = 0; i < Wl.count; i++) this.spawnEnemy('zombie', x, cy - half + i * Wl.spacing);
    if (title) this.bigWarning(title, '#ff6b6b');
  }

  updateSpawner(delta) {
    const S = CFG.spawn;
    const p = Phaser.Math.Clamp(this.player.x / CFG.cafeteria.x0, 0, 1);
    const interval = Phaser.Math.Linear(S.baseMs, S.minMs, p);
    this.spawnAcc += delta;
    while (this.spawnAcc >= interval) {
      this.spawnAcc -= interval;
      const n = 1 + Math.floor(p * 3);
      for (let i = 0; i < n; i++) this.spawnEnemy('zombie');
    }
  }

  updateEnemies(now) {
    for (const e of this.enemies.getChildren().slice()) {
      if (!e.active) continue;
      if (e.kind === 'zombie') this.physics.moveToObject(e, this.player, CFG.zombie.speed);
      else if (e.kind === 'elite') this.updateElite(e, now);
      else if (e.kind === 'ghost') this.updateGhost(e, now);
      else if (e.kind === 'boss') this.updateBoss(e, now);
      else if (e.kind === 'teammate') {
        this.physics.moveToObject(e, this.player, CFG.teammate.speed);
        e.setFlipX(e.body.velocity.x < 0);
        e.label.setPosition(e.x, e.y - 34);
      }
    }
  }

  // 쪽지시험 엘리트: 걷다가 → 기 모으기(빨갛게 깜빡, 정지) → 직선 돌진
  updateElite(e, now) {
    const E = CFG.elite;
    const d = Phaser.Math.Distance.Between(e.x, e.y, this.player.x, this.player.y);
    if (e.state === 'walk') {
      this.physics.moveToObject(e, this.player, E.speed);
      if (now >= e.nextDashAt && d < E.dashRange) {
        e.state = 'charge';
        e.stateEnd = now + E.chargeMs;
        e.body.setVelocity(0, 0);
      }
    } else if (e.state === 'charge') {
      e.setTint(Math.floor(now / 80) % 2 ? 0xff4040 : 0xffffff);
      if (now >= e.stateEnd) {
        e.clearTint();
        e.state = 'dash';
        e.stateEnd = now + E.dashMs;
        const ang = Phaser.Math.Angle.Between(e.x, e.y, this.player.x, this.player.y);
        this.physics.velocityFromRotation(ang, E.dashSpeed, e.body.velocity);
      }
    } else if (e.state === 'dash' && now >= e.stateEnd) {
      e.state = 'walk';
      e.nextDashAt = now + E.cooldownMs;
    }
  }

  // 배달앱 유령: 바닥에 떨어진 내 동전을 주워 달아난다
  updateGhost(g, now) {
    const G = CFG.ghost;
    if (g.state === 'seek') {
      const c = this.nearestCoin(g.x, g.y);
      if (c) {
        this.physics.moveToObject(g, c, G.speed);
        if (Phaser.Math.Distance.Between(g.x, g.y, c.x, c.y) < 16) {
          g.carried += c.value;
          this.wallet.missed.stolen += c.value;
          this.floatText(c.x, c.y - 10, '슬쩍!', '#c9a7ff', 16);
          c.destroy();
          if (g.fleeAt === Infinity) g.fleeAt = now + G.fleeAfterMs;
        }
      } else {
        const d = Phaser.Math.Distance.Between(g.x, g.y, this.player.x, this.player.y);
        if (d > 240) this.physics.moveToObject(g, this.player, G.speed * 0.5);
        else g.body.setVelocity(0, 0);
      }
      if (g.carried >= G.carryMax || now >= g.fleeAt) g.state = 'flee';
    } else {
      const ang = Phaser.Math.Angle.Between(this.player.x, this.player.y, g.x, g.y);
      this.physics.velocityFromRotation(ang, G.fleeSpeed, g.body.velocity);
      if (Phaser.Math.Distance.Between(g.x, g.y, this.player.x, this.player.y) > G.escapeDist) {
        this.floatText(this.player.x, this.player.y - 40, `유령이 ${fmt(g.carried)}원 들고 튐`, '#c9a7ff', 16);
        g.destroy();
      }
    }
  }

  // ───────────────────────── 빚 & 미룬 과제 보스 ─────────────────────────
  processDebts(now) {
    for (const d of this.debts.popDue(now)) {
      if (d.type === 'task') this.deferredTaskArrives();
      else if (d.type === 'drowsy') this.drowsyArrives();
      else if (d.type === 'teammate') this.teammateArrives();
    }
  }

  deferredTaskArrives() {
    if (this.boss && this.boss.active) {
      this.growBoss(1);
      return;
    }
    // 아직 마감 전인 미룬 과제들도 한꺼번에 몰려와 합체한다
    const others = this.debts.takeAll('task');
    this.spawnBoss(1 + others.length);
  }

  spawnBoss(stacks) {
    const ang = Math.random() * Math.PI * 2;
    const b = this.spawnEnemy('boss', this.player.x + Math.cos(ang) * 420, this.player.y + Math.sin(ang) * 420);
    b.stacks = 0;
    b.hp = 0;
    b.maxHp = 0;
    b.papers = [];
    b.nextMinionAt = this.clock + CFG.boss.minionEveryMs;
    this.boss = b;
    this.growBoss(stacks, true);
    this.bigWarning(stacks > 1 ? `미룬 과제 ${stacks}개가 합체해서 돌아왔다!` : '미룬 과제가 돌아왔다!', '#ff6b6b');
    this.cameras.main.shake(300, 0.01);
  }

  growBoss(n, initial = false) {
    const b = this.boss;
    b.stacks += n;
    b.hp += CFG.boss.hpPer * n;
    b.maxHp += CFG.boss.hpPer * n;
    for (let i = 0; i < n; i++) b.papers.push(this.add.image(b.x, b.y, 'paper').setDepth(9));
    b.setScale(Math.min(2.4, 1 + 0.25 * (b.stacks - 1)));
    if (!initial) {
      this.floatText(b.x, b.y - 70, '과제 합체!', '#ff6b6b', 24);
      this.cameras.main.shake(200, 0.008);
    }
  }

  updateBoss(b, now) {
    this.physics.moveToObject(b, this.player, CFG.boss.speed);
    // 미룬 과제 종이들이 몸 주위를 돈다 (몇 개 미뤘는지 눈으로 보인다)
    const n = b.papers.length;
    const r = 30 + 22 * b.scaleX;
    b.papers.forEach((p, i) => {
      const a = now / 500 + (i * Math.PI * 2) / n;
      p.setPosition(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r).setRotation(a);
    });
    // 과제가 과제를 낳는다: 주기적으로 좀비 소환
    if (now >= b.nextMinionAt) {
      b.nextMinionAt = now + CFG.boss.minionEveryMs;
      const k = Math.min(3, b.stacks);
      for (let i = 0; i < k; i++) {
        this.spawnEnemy('zombie', b.x + Phaser.Math.Between(-60, 60), b.y + Phaser.Math.Between(-60, 60));
      }
    }
  }

  drowsyArrives() {
    this.bigWarning('졸음이 쏟아진다…', '#b48cff');
    this.spawnWall(1, null);
    this.spawnWall(-1, null);
  }

  teammateArrives() {
    this.spawnEnemy('teammate', this.player.x - 480, this.player.y);
    this.bigWarning('"야 너 팀플 안 하냐?"  분노한 팀원 등장!', '#ffb347');
  }

  // ───────────────────────── 구간 문 ─────────────────────────
  // 플레이어가 지금 있는 구간의 닫힌 문 (다음 구간 문은 그 구간에 들어가야 카운트 시작)
  currentGate() {
    const i = this.gates.findIndex((g) => !g.open);
    if (i < 0) return null;
    const prevX = i > 0 ? this.gates[i - 1].x : 0;
    return this.player.x >= prevX ? this.gates[i] : null;
  }

  refreshGateLabel(g) {
    g.labels.forEach((t) => t.setText(`${g.title}\n${g.kills} / ${g.need}`));
  }

  countGateKill() {
    const g = this.currentGate();
    if (!g) return;
    g.kills += 1;
    this.refreshGateLabel(g);
    if (g.kills >= g.need) {
      g.open = true;
      g.rect.destroy();
      g.labels.forEach((t) => this.tweens.add({ targets: t, alpha: 0, y: t.y - 30, duration: 600, onComplete: () => t.destroy() }));
      this.bigWarning(g.openText, '#7CFC9A');
    }
  }

  // ───────────────────────── 처치·피격 ─────────────────────────
  killEnemy(e) {
    const now = this.clock;
    this.countGateKill();
    const dm = this.stats.dropMul;
    if (e.kind === 'zombie') {
      this.spawnCoin(e.x, e.y, Math.round(CFG.zombie.drop * dm), 'drop');
      this.gainXp(CFG.xp.zombie);
    } else if (e.kind === 'elite') {
      this.spawnCoin(e.x, e.y, Math.round(CFG.elite.drop * dm), 'drop');
      this.floatText(e.x, e.y - 30, '쪽지시험 통과!', '#7CFC9A', 18);
      this.gainXp(CFG.xp.elite);
    } else if (e.kind === 'ghost') {
      if (e.carried > 0) {
        this.wallet.missed.stolen -= e.carried;
        this.spawnCoin(e.x, e.y, e.carried, 'recovered');
        this.floatText(e.x, e.y - 20, '되찾았다!', '#c9a7ff', 16);
      }
      this.gainXp(CFG.xp.ghost);
    } else if (e.kind === 'teammate') {
      this.spawnCoin(e.x, e.y, CFG.teammate.drop, 'drop');
      this.bigWarning('팀원과 화해했다', '#7CFC9A');
      e.label.destroy();
      this.gainXp(CFG.xp.elite * 2);
    } else if (e.kind === 'boss') {
      // 동전이 사방으로 쏟아진다
      const total = CFG.boss.dropPer * e.stacks;
      const pieces = 6;
      for (let i = 0; i < pieces; i++) {
        const a = (i / pieces) * Math.PI * 2;
        this.spawnCoin(e.x + Math.cos(a) * 50, e.y + Math.sin(a) * 50, Math.round(total / pieces), 'drop');
      }
      e.papers.forEach((p) => p.destroy());
      this.bigWarning(`과제 ${e.stacks}개 제출 완료!`, '#7CFC9A');
      this.gainXp(CFG.xp.bossPerStack * e.stacks);
      this.boss = null;
    }

    // 가성비 보너스: 짧은 시간 안에 3마리 연속 처치마다 1번 (지급 후 리셋)
    this.combo = now - this.lastKillAt <= CFG.bonus.windowMs ? this.combo + 1 : 1;
    this.lastKillAt = now;
    if (this.combo >= CFG.bonus.minCombo) {
      this.spawnCoin(e.x + 10, e.y + 10, CFG.bonus.value, 'bonus');
      this.floatText(e.x, e.y - 30, '가성비!', '#7CFC9A', 18);
      this.combo = 0;
    }
    e.destroy();
  }

  onTouchEnemy(player, e) {
    if (e.kind === 'ghost' || this.ended || this.choosing) return;
    const now = this.clock;
    if (now < this.invulnUntil) return;
    this.invulnUntil = now + CFG.player.invulnMs;

    let lost;
    if (e.kind === 'elite') {
      lost = this.wallet.spend('hitElite', CFG.elite.touchDamage);
      this.floatText(player.x, player.y - 34, `시험 망침! -${fmt(lost)}`, '#ff6b6b', 20);
    } else if (e.kind === 'boss') {
      lost = this.wallet.spend('hitBoss', CFG.boss.touchDamage);
      this.floatText(player.x, player.y - 34, `마감 폭탄! -${fmt(lost)}`, '#ff6b6b', 22);
    } else if (e.kind === 'teammate') {
      lost = this.wallet.spend('hitTeammate', CFG.teammate.touchDamage);
      this.floatText(player.x, player.y - 34, `"밥이나 사" -${fmt(lost)}`, '#ffb347', 20);
    } else {
      this.slowUntil = now + CFG.player.slowMs;
      lost = this.wallet.spend('hit', CFG.zombie.touchDamage);
      this.floatText(player.x, player.y - 34, `지각! -${fmt(lost)}`, '#ff6b6b', 18);
    }
    this.cameras.main.shake(120, 0.006);
    player.setTint(0xff6b6b);
    this.tweens.add({ targets: player, alpha: 0.4, duration: 90, yoyo: true, repeat: 3, onComplete: () => { player.setAlpha(1); player.clearTint(); } });

    if (this.wallet.broke) this.endGame('bankrupt');
  }

  // ───────────────────────── 레벨업 카드 ─────────────────────────
  gainXp(n) {
    this.xp += n;
    while (this.xp >= this.xpNeed) {
      this.xp -= this.xpNeed;
      this.level += 1;
      this.xpNeed = CFG.xp.base + CFG.xp.step * (this.level - 1);
      this.pendingLevelUps += 1;
    }
  }

  openLevelUp() {
    this.pendingLevelUps -= 1;
    this.choosing = true;
    this.physics.pause();
    this.time.paused = true;
    this.tweens.pauseAll();
    this.player.anims.stop();

    const f = CFG.font;
    const vw = CFG.view.w, vh = CFG.view.h;
    const cards = drawCards(this);
    const objs = [];
    const fixed = (o) => { o.setScrollFactor(0).setDepth(300); objs.push(o); return o; };

    fixed(this.add.rectangle(0, 0, vw, vh, 0x000000, 0.72).setOrigin(0));
    fixed(this.add.text(vw / 2, 48, `LEVEL UP!  Lv ${this.level}`, { fontFamily: f, fontSize: 32, fontStyle: 'bold', color: '#6bb7ff' }).setOrigin(0.5));
    fixed(this.add.text(vw / 2, 86, '성실하게 갈까, 빚내서 강해질까?', { fontFamily: f, fontSize: 17, color: '#cfd6e0' }).setOrigin(0.5));

    const cw = 218, gap = 12;
    const left = vw / 2 - (cards.length * cw + (cards.length - 1) * gap) / 2 + cw / 2;
    cards.forEach((c, i) => {
      const x = left + i * (cw + gap), y = 320;
      const debt = c.kind === 'debt';
      const base = debt ? 0x3a1a1f : 0x1a2a3a;
      const hover = debt ? 0x56242c : 0x24405a;
      const bg = fixed(this.add.rectangle(x, y, cw, 350, base).setStrokeStyle(3, debt ? 0xff6b6b : 0x6bb7ff));
      bg.setInteractive({ useHandCursor: true });
      bg.on('pointerover', () => bg.setFillStyle(hover));
      bg.on('pointerout', () => bg.setFillStyle(base));
      bg.on('pointerdown', () => this.pickCard(c));

      const tag = debt ? '빚 카드' : `성실 카드${c.tag ? ' · ' + c.tag : ''}`;
      const wrap = { width: cw - 24 };
      fixed(this.add.text(x, y - 150, tag, { fontFamily: f, fontSize: 13, fontStyle: 'bold', color: debt ? '#ff8a8a' : '#8ac4ff' }).setOrigin(0.5));
      fixed(this.add.text(x, y - 108, c.title, { fontFamily: f, fontSize: 22, fontStyle: 'bold', color: '#ffffff', align: 'center', wordWrap: wrap }).setOrigin(0.5));
      fixed(this.add.text(x, y - 58, '효과', { fontFamily: f, fontSize: 13, color: '#aab3bf' }).setOrigin(0.5));
      fixed(this.add.text(x, y - 18, c.desc, { fontFamily: f, fontSize: 16, fontStyle: 'bold', color: '#7CFC9A', align: 'center', wordWrap: wrap, lineSpacing: 3 }).setOrigin(0.5));
      fixed(this.add.text(x, y + 38, '대가', { fontFamily: f, fontSize: 13, color: '#aab3bf' }).setOrigin(0.5));
      fixed(this.add.text(x, y + 82, debt ? c.cost : '없음', { fontFamily: f, fontSize: 14, color: debt ? '#ff8a8a' : '#cfd6e0', align: 'center', wordWrap: wrap, lineSpacing: 3 }).setOrigin(0.5));
      fixed(this.add.text(x, y + 150, `[ ${i + 1} ]`, { fontFamily: f, fontSize: 17, color: '#ffffff' }).setOrigin(0.5));
    });

    this.cardObjs = objs;
    this.cardKeyHandler = (ev) => {
      const n = parseInt(ev.key, 10);
      if (n >= 1 && n <= cards.length) this.pickCard(cards[n - 1]);
    };
    this.input.keyboard.on('keydown', this.cardKeyHandler);

    // 테스트 모드: 새 무기 > 과제 미루기 > 첫 카드 순으로 자동 선택
    if (TEST && location.hash !== '#cards') {
      const auto = cards.find((c) => c.id.startsWith('new_')) || cards.find((c) => c.id === 'defer') || cards[0];
      setTimeout(() => this.pickCard(auto), 300);
    }
  }

  pickCard(card) {
    if (!this.choosing) return;
    this.input.keyboard.off('keydown', this.cardKeyHandler);
    this.cardObjs.forEach((o) => o.destroy());
    this.cardObjs = null;

    card.apply(this);
    this.choosing = false;
    this.physics.resume();
    this.time.paused = false;
    this.tweens.resumeAll();
    this.floatText(this.player.x, this.player.y - 50, card.title, card.kind === 'debt' ? '#ff8a8a' : '#8ac4ff', 20);
  }

  // ───────────────────────── 동전 ─────────────────────────
  spawnCoin(x, y, value, source) {
    x = Phaser.Math.Clamp(x, 10, CFG.world.w - 10);
    y = Phaser.Math.Clamp(y, 10, CFG.world.h - 10);
    const c = this.add.image(x, y, 'coin').setDepth(5);
    c.setScale(0.8 + Math.min(value / 400, 1) * 0.7);
    c.value = value;
    c.source = source;
    c.bornAt = this.clock;
    this.coins.add(c);
    return c;
  }

  updateCoins(now, delta) {
    const life = this.stats.coinLife, blink = CFG.coin.blinkMs;
    const px = this.player.x, py = this.player.y;
    const pull = this.stats.pickup + this.stats.magnet;
    for (const c of this.coins.getChildren().slice()) {
      const age = now - c.bornAt;
      const d = Phaser.Math.Distance.Between(c.x, c.y, px, py);
      if (d < this.stats.pickup) {
        this.wallet.earn(c.source, c.value);
        this.floatText(c.x, c.y - 12, `+${fmt(c.value)}`, '#ffe066', 14);
        c.destroy();
        continue;
      }
      if (this.stats.magnet > 0 && d < pull) {
        // 자석 필통: 끌려온다
        const step = Math.min(d, 360 * (delta / 1000));
        c.x += ((px - c.x) / d) * step;
        c.y += ((py - c.y) / d) * step;
      }
      if (age >= life) {
        this.wallet.missed.expired += c.value;
        c.destroy();
      } else if (age >= life - blink) {
        c.setAlpha(Math.floor(age / 120) % 2 ? 0.25 : 1);
      }
    }
  }

  // ───────────────────────── 기타 ─────────────────────────
  tickMeals() {
    if (this.ended) return;
    this.meals -= 1;
    if (this.meals <= 0) this.endGame('soldout');
  }

  arrive() {
    if (this.loanOwed > 0) {
      this.wallet.spend('repay', this.loanOwed);
      this.loanOwed = 0;
    }
    this.endGame(this.wallet.money >= CFG.mealPrice ? 'win' : 'poor');
  }

  updateArrow() {
    const tx = CFG.cafeteria.x0 + 100, ty = CFG.world.h / 2;
    const ang = Phaser.Math.Angle.Between(this.player.x, this.player.y, tx, ty);
    this.arrow.setPosition(this.player.x + Math.cos(ang) * 48, this.player.y + Math.sin(ang) * 48).setRotation(ang);
  }

  nearestEnemy(x, y, maxDist) {
    let best = null, bestD = maxDist;
    for (const e of this.enemies.getChildren()) {
      if (!e.active) continue;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  nearestCoin(x, y) {
    let best = null, bestD = Infinity;
    for (const c of this.coins.getChildren()) {
      const d = Phaser.Math.Distance.Between(x, y, c.x, c.y);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  floatText(x, y, str, color, size) {
    const t = this.add.text(x, y, str, {
      fontFamily: CFG.font, fontSize: size, fontStyle: 'bold', color, stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(50);
    this.tweens.add({ targets: t, y: y - 30, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  bigWarning(str, color) {
    const t = this.add.text(CFG.view.w / 2, 140, str, {
      fontFamily: CFG.font, fontSize: 28, fontStyle: 'bold', color, stroke: '#000', strokeThickness: 5,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(110);
    this.tweens.add({ targets: t, alpha: 0, delay: 900, duration: 600, onComplete: () => t.destroy() });
  }

  endGame(reason) {
    if (this.ended) return;
    this.ended = true;
    this.physics.pause();
    this.player.setVelocity(0, 0);
    this.player.anims.stop();
    this.updateHUD();
    this.time.delayedCall(900, () => {
      this.scene.start('Result', { reason, wallet: this.wallet, debtStats: this.debtStats });
    });
  }
}

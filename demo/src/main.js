new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: CFG.view.w,
  height: CFG.view.h,
  backgroundColor: '#111111',
  physics: { default: 'arcade', arcade: { debug: false } },
  // 테스트 모드일 때는 헤드리스 브라우저에서도 돌도록 setTimeout 루프 사용
  fps: { forceSetTimeOut: TEST },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, TitleScene, GameScene, ResultScene],
});

import Phaser from 'phaser';

export default class BootScene extends Phaser.Scene {
  constructor() { super('BootScene'); }
  preload() {
    this.load.audio('bgm', 'bgm.mp3');
  }
  create() {
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => this.scene.start('TitleScene'));
    } else {
      this.time.delayedCall(300, () => this.scene.start('TitleScene'));
    }
    this.add.text(this.scale.width / 2, this.scale.height / 2, 'LOADING...', {
      fontFamily: '"Press Start 2P"', fontSize: '24px', color: '#DC2626',
    }).setOrigin(0.5);
  }
}
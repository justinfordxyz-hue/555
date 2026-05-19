import Phaser from 'phaser';

export default class Player {
  constructor(scene, x, y) {
    this.scene = scene;
    this.baseY = y;
    this.container = scene.add.container(x, y);
    this.moving = false;
    this.build();
  }

  build() {
    const s = this.scene;
    const parts = [];
    parts.push(s.add.rectangle(-9, -3, 14, 6, 0x6B3A1F));
    parts.push(s.add.rectangle(9, -3, 14, 6, 0x6B3A1F));
    parts.push(s.add.rectangle(0, -14, 26, 14, 0x1E3A8A));
    parts.push(s.add.rectangle(0, -8, 2, 10, 0x172554));
    parts.push(s.add.rectangle(0, -28, 28, 16, 0xDC2626));
    parts.push(s.add.rectangle(0, -27, 22, 14, 0xF8FAFC));
    parts.push(s.add.rectangle(0, -23, 10, 5, 0xE2E8F0).setStrokeStyle(1, 0xCBD5E1));
    parts.push(s.add.rectangle(-18, -30, 8, 10, 0xDC2626));
    parts.push(s.add.rectangle(-18, -22, 8, 6, 0xF8FAFC));
    parts.push(s.add.rectangle(18, -30, 8, 10, 0xDC2626));
    parts.push(s.add.rectangle(18, -22, 8, 6, 0xF8FAFC));
    parts.push(s.add.rectangle(0, -44, 24, 16, 0xFBBF24));
    parts.push(s.add.rectangle(-13, -42, 4, 8, 0x451A03));
    parts.push(s.add.rectangle(13, -42, 4, 8, 0x451A03));
    parts.push(s.add.rectangle(-6, -47, 5, 5, 0xFFFFFF));
    parts.push(s.add.rectangle(-6, -46, 3, 3, 0x0F172A));
    parts.push(s.add.rectangle(6, -47, 5, 5, 0xFFFFFF));
    parts.push(s.add.rectangle(6, -46, 3, 3, 0x0F172A));
    parts.push(s.add.rectangle(0, -42, 7, 6, 0xF59E0B));
    parts.push(s.add.rectangle(0, -38, 20, 4, 0x451A03));
    parts.push(s.add.rectangle(0, -52, 30, 4, 0xDC2626));
    parts.push(s.add.rectangle(0, -57, 26, 8, 0xDC2626));
    const logo = s.add.text(0, -58, '5', {
      fontFamily: '"Press Start 2P"', fontSize: '7px', color: '#FFFFFF',
    }).setOrigin(0.5, 0.5);
    parts.push(logo);
    this.container.add(parts);
  }

  moveTo(targetX, duration = 250, onComplete) {
    this.scene.tweens.killTweensOf(this.container);
    this.moving = true;
    this.scene.tweens.add({
      targets: this.container, x: targetX, duration, ease: 'Power2',
    });
    this.scene.tweens.add({
      targets: this.container, y: this.baseY - 18, duration: duration / 2,
      ease: 'Sine.easeOut', yoyo: true,
      onComplete: () => { this.container.y = this.baseY; this.moving = false; if (onComplete) onComplete(); },
    });
  }

  setPosition(x, y) { this.container.setPosition(x, y); this.baseY = y; return this; }
  getContainer() { return this.container; }
}

import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, COLORS } from '../constants.js';
import SoundManager from '../entities/SoundManager.js';

const PX = (s) => ({ fontFamily: '"Press Start 2P"', fontSize: s + 'px', color: '#FFFFFF' });

export default class TitleScene extends Phaser.Scene {
  constructor() { super('TitleScene'); }

  create() {
    this.sfx = new SoundManager();
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0F172A);
    const t = 50;
    for (let x = 0; x < GAME_WIDTH; x += t)
      for (let y = GAME_HEIGHT - 200; y < GAME_HEIGHT; y += t)
        this.add.rectangle(x, y, t, t, ((x / t) + (y / t)) % 2 === 0 ? 0x1E293B : 0x0F172A).setOrigin(0);

    const cx = GAME_WIDTH / 2, cy = GAME_HEIGHT / 2;

    // 555 logo
    this.add.text(cx - 130, cy - 110, '5', { ...PX(84), color: '#3B82F6' }).setOrigin(0.5);
    this.add.text(cx - 48, cy - 82, '-', { ...PX(42), color: '#475569' }).setOrigin(0.5);
    this.add.text(cx, cy - 110, '5', { ...PX(84), color: '#FFFFFF' }).setOrigin(0.5);
    this.add.text(cx + 48, cy - 82, '-', { ...PX(42), color: '#475569' }).setOrigin(0.5);
    this.add.text(cx + 130, cy - 110, '5', { ...PX(84), color: '#DC2626' }).setOrigin(0.5);
    this.add.text(cx, cy - 20, 'PIZZA PANIC', { ...PX(28), color: '#F59E0B' }).setOrigin(0.5);

    // Decorative
    this.add.circle(cx - 200, cy + 50, 30, 0xD4A030).setStrokeStyle(3, 0xB8860B);
    this.add.circle(cx - 200, cy + 50, 22, 0xC0392B, 0.4);
    this.add.circle(cx + 200, cy + 50, 30, 0xD4A030).setStrokeStyle(3, 0xB8860B);
    this.add.circle(cx + 200, cy + 50, 22, 0xC0392B, 0.4);
    this.add.rectangle(cx, cy + 50, 200, 30, COLORS.STEEL_BODY).setStrokeStyle(2, COLORS.STEEL);
    this.add.text(cx, cy + 50, '425°F', { ...PX(10), color: '#FF6B00' }).setOrigin(0.5);

    // Name entry — real HTML input over canvas
    this.add.text(cx, cy + 90, 'ENTER NAME:', { ...PX(10), color: '#94A3B8' }).setOrigin(0.5);
    this.nameDisplay = this.add.text(cx, cy + 115, '', { ...PX(18), color: '#10B981' }).setOrigin(0.5);
    const savedName = localStorage.getItem('555_username') || '';
    this.playerName = savedName;

    // Create actual DOM input
    this._input = document.createElement('input');
    this._input.type = 'text';
    this._input.maxLength = 8;
    this._input.value = savedName;
    this._input.placeholder = 'TYPE HERE';
    this._input.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);'
      + 'margin-top:80px;width:200px;padding:8px 12px;text-align:center;'
      + 'font-family:"Press Start 2P",monospace;font-size:16px;color:#10B981;'
      + 'background:#1E293B;border:2px solid #10B981;border-radius:4px;'
      + 'outline:none;text-transform:uppercase;z-index:999;';
    this._input.addEventListener('input', () => {
      this._input.value = this._input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      this.playerName = this._input.value;
      this.nameDisplay.setText(this.playerName);
    });
    document.body.appendChild(this._input);
    this.nameDisplay.setText(savedName);

    // START button
    const btn = this.add.rectangle(cx, cy + 170, 300, 60, COLORS.GREEN).setStrokeStyle(4, COLORS.GREEN_DARK).setInteractive();
    const btnText = this.add.text(cx, cy + 170, 'TAP TO START', { ...PX(20), color: '#FFFFFF' }).setOrigin(0.5);
    this.tweens.add({ targets: [btn, btnText], scaleX: 1.05, scaleY: 1.05, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // SCOREBOARD
    const sbBtn = this.add.rectangle(cx, cy + 240, 220, 36, 0x334155).setStrokeStyle(2, 0x64748B).setInteractive();
    this.add.text(cx, cy + 240, 'SCOREBOARD', { ...PX(12), color: '#F59E0B' }).setOrigin(0.5);
    sbBtn.on('pointerdown', () => { this.removeInput(); this.scene.start('ScoreScene'); });

    // MUTE button
    const muteBtn = this.add.text(GAME_WIDTH - 80, 20, this.sfx.muted ? 'MUTED' : 'SND', { ...PX(10), color: this.sfx.muted ? '#EF4444' : '#64748B' }).setOrigin(0.5).setInteractive();
    muteBtn.on('pointerdown', () => {
      const m = this.sfx.toggleMute();
      muteBtn.setText(m ? 'MUTED' : 'SND').setColor(m ? '#EF4444' : '#64748B');
      if (!m) { this.sfx.init(); this.sfx.startMusic(this, 'title'); }
    });

    // Credits
    this.add.text(cx, GAME_HEIGHT - 20, 'JDX LABS', { ...PX(8), color: '#475569' }).setOrigin(0.5);

    // Audio
    this.input.once('pointerdown', () => {
      if (!this.sfx.muted) { this.sfx.init(); this.sfx.startMusic(this, 'title'); }
    });

    // Start game
    btn.on('pointerdown', () => {
      if (this.playerName.length > 0) localStorage.setItem('555_username', this.playerName);
      this.removeInput();
      this.sfx.stopMusic();
      this.sfx.play('levelUp');
      this.registry.set('sfx', this.sfx);
      this.registry.set('playerName', this.playerName || 'AAA');
      this.time.delayedCall(500, () => this.scene.start('GameScene'));
    });
  }

  removeInput() {
    if (this._input && this._input.parentNode) {
      this._input.parentNode.removeChild(this._input);
      this._input = null;
    }
  }
}
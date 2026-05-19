import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, COLORS } from '../constants.js';
import { getTopScores } from '../supabase.js';

const PX = (s) => ({ fontFamily: '"Press Start 2P"', fontSize: s + 'px', color: '#FFFFFF' });

export default class ScoreScene extends Phaser.Scene {
  constructor() { super('ScoreScene'); }

  async create() {
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x0F172A);
    const cx = GAME_WIDTH / 2;

    // Header 555
    this.add.text(cx - 60, 30, '5', { ...PX(32), color: '#3B82F6' }).setOrigin(0.5);
    this.add.text(cx - 22, 38, '-', { ...PX(18), color: '#475569' }).setOrigin(0.5);
    this.add.text(cx, 30, '5', { ...PX(32), color: '#FFFFFF' }).setOrigin(0.5);
    this.add.text(cx + 22, 38, '-', { ...PX(18), color: '#475569' }).setOrigin(0.5);
    this.add.text(cx + 60, 30, '5', { ...PX(32), color: '#DC2626' }).setOrigin(0.5);

    this.add.text(cx, 70, 'TOP 10 SCORES', { ...PX(16), color: '#F59E0B' }).setOrigin(0.5);
    this.add.rectangle(cx, 85, 500, 2, 0xF59E0B);

    // Loading indicator
    const loading = this.add.text(cx, 200, 'LOADING...', { ...PX(12), color: '#64748B' }).setOrigin(0.5);

    // Fetch from Supabase
    const scores = await getTopScores(10);
    loading.destroy();

    const startY = 110;
    if (scores.length === 0) {
      this.add.text(cx, 250, 'NO SCORES YET', { ...PX(14), color: '#475569' }).setOrigin(0.5);
      this.add.text(cx, 280, 'Play a game to get on the board!', { ...PX(9), color: '#64748B' }).setOrigin(0.5);
    } else {
      scores.forEach((s, i) => {
        const y = startY + i * 42;
        const rank = i + 1;
        const clr = rank === 1 ? '#F59E0B' : rank <= 3 ? '#10B981' : '#94A3B8';
        this.add.text(cx - 220, y, '#' + rank, { ...PX(12), color: clr }).setOrigin(0, 0.5);
        this.add.text(cx - 150, y, s.username, { ...PX(14), color: '#FFFFFF' }).setOrigin(0, 0.5);
        this.add.text(cx + 80, y, '$' + s.score, { ...PX(14), color: '#10B981' }).setOrigin(0, 0.5);
        this.add.text(cx + 200, y, 'LVL ' + s.level, { ...PX(9), color: '#64748B' }).setOrigin(0, 0.5);
      });
    }

    // INVITE FRIENDS button
    const shareBtn = this.add.rectangle(cx, GAME_HEIGHT - 100, 280, 44, 0x3B82F6).setStrokeStyle(3, 0x2563EB).setInteractive();
    this.add.text(cx, GAME_HEIGHT - 100, 'INVITE FRIENDS', { ...PX(12), color: '#FFFFFF' }).setOrigin(0.5);
    this.shareMsg = null;
    shareBtn.on('pointerdown', () => {
      // Use production URL, not localhost
      const url = 'https://555pizza.vercel.app';
      const top = scores.length > 0 ? scores[0] : null;
      const msg = top
        ? `Can you beat $${top.score} on 555 Pizza Panic? Play free: ${url}`
        : `Think you can run a pizza shop? 555 Pizza Panic — play free: ${url}`;
      if (navigator.share) {
        navigator.share({ title: '555 Pizza Panic', text: msg, url });
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(msg);
        if (this.shareMsg) this.shareMsg.destroy();
        this.shareMsg = this.add.text(cx, GAME_HEIGHT - 65, 'LINK COPIED!', { ...PX(8), color: '#10B981' }).setOrigin(0.5);
      }
    });

    // BACK button
    const back = this.add.rectangle(cx, GAME_HEIGHT - 45, 200, 36, 0x334155).setStrokeStyle(2, 0x64748B).setInteractive();
    this.add.text(cx, GAME_HEIGHT - 45, 'BACK', { ...PX(12), color: '#FFFFFF' }).setOrigin(0.5);
    back.on('pointerdown', () => this.scene.start('TitleScene'));
  }
}

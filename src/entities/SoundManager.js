/**
 * 8-bit SFX (Web Audio) + MP3 background music (Phaser Audio).
 * SFX are procedural square/triangle waves.
 * BGM is a loaded MP3, playback rate scales with level.
 */
export default class SoundManager {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.bgm = null;
    this.bpm = 148;
    this.baseBPM = 148;
    this.muted = localStorage.getItem('555_muted') === '1';
  }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.ready = true;
    } catch (e) { this.ready = false; }
  }

  play(name) {
    if (this.muted) return;
    if (!this.ready) this.init();
    if (!this.ready) return;
    const fn = this[name];
    if (fn) fn.call(this);
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('555_muted', this.muted ? '1' : '0');
    if (this.muted) this.stopMusic();
    else if (this.bgm && !this.bgm.isPlaying) this.bgm.play();
    return this.muted;
  }

  _tone(freq, dur, type = 'square', vol = 0.12, delay = 0) {
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + dur);
  }

  // ── SFX ──────────────────────────────────────────────
  topping() { this._tone(880, 0.06, 'square', 0.08); }
  load() { this._tone(120, 0.15, 'triangle', 0.15); this._tone(180, 0.1, 'square', 0.06, 0.05); }
  grab() { this._tone(660, 0.1, 'square', 0.1); this._tone(880, 0.15, 'square', 0.1, 0.1); }
  score() { this._tone(523, 0.08, 'square', 0.1); this._tone(659, 0.08, 'square', 0.1, 0.08); this._tone(784, 0.12, 'square', 0.12, 0.16); }
  wrong() { this._tone(200, 0.15, 'sawtooth', 0.1); this._tone(150, 0.2, 'sawtooth', 0.08, 0.1); }
  drop() { this._tone(400, 0.1, 'square', 0.1); this._tone(300, 0.1, 'square', 0.1, 0.1); this._tone(200, 0.15, 'square', 0.1, 0.2); }
  levelUp() { this._tone(523, 0.12, 'square', 0.12); this._tone(659, 0.12, 'square', 0.12, 0.12); this._tone(784, 0.12, 'square', 0.12, 0.24); this._tone(1047, 0.25, 'square', 0.15, 0.36); }
  gameOver() { this._tone(440, 0.2, 'square', 0.1); this._tone(370, 0.2, 'square', 0.1, 0.25); this._tone(311, 0.2, 'square', 0.1, 0.5); this._tone(261, 0.4, 'triangle', 0.12, 0.75); }

  // ── MUSIC (MP3 via Phaser) ───────────────────────────
  startMusic(scene, type = 'game') {
    if (this.muted) return;
    if (this.bgm && this.bgm.isPlaying) return; // already playing
    this.stopMusic();
    if (!scene || !scene.sound) return;
    try {
      this.bgm = scene.sound.add('bgm', { loop: true, volume: 0.35 });
      // Title = slower, game = normal speed
      const rate = type === 'title' ? 0.85 : 1.0;
      this.bgm.play({ rate });
    } catch (e) { /* audio not loaded yet */ }
  }

  setBPM(bpm) {
    this.bpm = bpm;
    // Scale playback rate: base=148 BPM at rate 1.0
    if (this.bgm && this.bgm.isPlaying) {
      this.bgm.setRate(bpm / this.baseBPM);
    }
  }

  stopMusic() {
    if (this.bgm) {
      try { this.bgm.stop(); this.bgm.destroy(); } catch (e) {}
      this.bgm = null;
    }
  }
}
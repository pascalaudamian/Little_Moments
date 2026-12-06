// Gentle Web Audio API music-box lullaby synthesizer + optional custom background audio track
// Plays softly only on explicit user interaction, respecting browser autoplay policies.

const MELODY_NOTES: Array<{ freq: number; duration: number }> = [
  // Gentle 3/4 Christmas lullaby motif (G4 - A4 - G4 - E4 ...)
  { freq: 392.0, duration: 0.9 },
  { freq: 440.0, duration: 0.45 },
  { freq: 392.0, duration: 0.45 },
  { freq: 329.63, duration: 1.4 },

  { freq: 392.0, duration: 0.9 },
  { freq: 440.0, duration: 0.45 },
  { freq: 392.0, duration: 0.45 },
  { freq: 329.63, duration: 1.4 },

  { freq: 587.33, duration: 0.9 },
  { freq: 587.33, duration: 0.45 },
  { freq: 493.88, duration: 1.35 },

  { freq: 523.25, duration: 0.9 },
  { freq: 523.25, duration: 0.45 },
  { freq: 392.0, duration: 1.4 },

  { freq: 440.0, duration: 0.9 },
  { freq: 440.0, duration: 0.45 },
  { freq: 523.25, duration: 0.9 },
  { freq: 493.88, duration: 0.45 },
  { freq: 440.0, duration: 0.45 },
  { freq: 392.0, duration: 1.4 },
];

class MusicBoxController {
  private ctx: AudioContext | null = null;
  private isPlaying = false;
  private timerId: number | null = null;
  private noteIndex = 0;
  private customTrackUrl: string | null = null;
  private audioEl: HTMLAudioElement | null = null;

  private ensureAudioContext(): AudioContext | null {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setCustomTrackUrl(url: string | null): void {
    const normalized = url && url.trim() ? url.trim() : null;
    if (this.customTrackUrl === normalized) return;
    const wasPlaying = this.isPlaying;
    if (wasPlaying) {
      this.stop();
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl = null;
    }
    this.customTrackUrl = normalized;
    if (wasPlaying) {
      this.start();
    }
  }

  public playDoorChime(enabled = true): void {
    if (!enabled) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const startAt = ctx.currentTime + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAt);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(0.045, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + 0.48);
    });
  }

  private playChime(freq: number, duration: number): void {
    if (!this.ctx || !this.isPlaying) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.06, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.7);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 1.15);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration * 1.2);
    overtone.stop(now + duration * 1.2);
  }

  private scheduleNext(): void {
    if (!this.isPlaying) return;
    const note = MELODY_NOTES[this.noteIndex % MELODY_NOTES.length];
    this.playChime(note.freq, note.duration);
    this.noteIndex = (this.noteIndex + 1) % MELODY_NOTES.length;
    this.timerId = window.setTimeout(() => this.scheduleNext(), note.duration * 1000);
  }

  public start(): void {
    if (this.isPlaying) return;
    this.isPlaying = true;
    if (this.customTrackUrl) {
      if (!this.audioEl) {
        this.audioEl = new Audio(this.customTrackUrl);
        this.audioEl.loop = true;
        this.audioEl.volume = 0.55;
      }
      this.audioEl.play().catch(() => {
        // Fallback to gentle synth if browser rejects external audio format
        if (this.ensureAudioContext()) {
          this.scheduleNext();
        }
      });
      return;
    }
    if (!this.ensureAudioContext()) {
      this.isPlaying = false;
      return;
    }
    this.scheduleNext();
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
    }
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
      return false;
    }
    this.start();
    return true;
  }
}

export const musicBox = new MusicBoxController();

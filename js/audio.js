export class StudioSynth {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = false;
    this.progressionTimerIds = [];
  }

  initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 2400;
      filter.Q.value = 0.7;

      this.masterGain.connect(filter);
      filter.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  setEnabled(nextEnabled) {
    this.enabled = Boolean(nextEnabled);
    if (this.enabled) {
      this.initContext();
      this.playClick(587.33);
    } else {
      this.stopProgression();
    }
    return this.enabled;
  }

  playClick(freq = 660) {
    if (!this.enabled) return;
    if (!this.initContext()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /**
   * Plays a warm electric-piano (Rhodes-like) chord on explicit user tap.
   * Automatically initializes audio context on user gesture even if ambient toggle was off.
   */
  playChord(notesHz, { force = true, duration = 1.45 } = {}) {
    if (!force && !this.enabled) return false;
    if (!this.initContext()) return false;

    const now = this.ctx.currentTime;
    notesHz.forEach((freq, idx) => {
      const start = now + idx * 0.045;
      const oscMain = this.ctx.createOscillator();
      const oscWarm = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();

      oscMain.type = "sine";
      oscMain.frequency.setValueAtTime(freq, start);

      oscWarm.type = "triangle";
      oscWarm.frequency.setValueAtTime(freq * 2, start);

      const warmSubGain = this.ctx.createGain();
      warmSubGain.gain.value = 0.14;

      noteGain.gain.setValueAtTime(0.0001, start);
      noteGain.gain.linearRampToValueAtTime(0.16 / Math.sqrt(notesHz.length), start + 0.025);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      oscMain.connect(noteGain);
      oscWarm.connect(warmSubGain);
      warmSubGain.connect(noteGain);
      noteGain.connect(this.masterGain);

      oscMain.start(start);
      oscWarm.start(start);
      oscMain.stop(start + duration + 0.05);
      oscWarm.stop(start + duration + 0.05);
    });
    return true;
  }

  stopProgression() {
    this.progressionTimerIds.forEach((id) => clearTimeout(id));
    this.progressionTimerIds = [];
  }

  playProgression(tracks, onStep, onDone) {
    this.stopProgression();
    if (!this.initContext()) return;
    tracks.forEach((track, i) => {
      const timerId = setTimeout(() => {
        this.playChord(track.chordNotesHz, { force: true, duration: 1.15 });
        if (onStep) onStep(track.id, i);
        if (i === tracks.length - 1 && onDone) {
          const endTimer = setTimeout(() => onDone(), 1000);
          this.progressionTimerIds.push(endTimer);
        }
      }, i * 680);
      this.progressionTimerIds.push(timerId);
    });
  }
}

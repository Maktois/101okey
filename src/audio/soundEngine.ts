import { VenueId } from '../core/types';

/**
 * Physical Foley & Muffled Ambient Soundscape Synthesizer (Zero external files).
 * Uses filtered noise impulses, formant resonators, and modal decays instead of raw oscillator beeps.
 */
class KahveSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterAmbienceGain: GainNode | null = null;
  private ambienceNodes: AudioNode[] = [];
  private ambienceTimers: number[] = [];
  private activeVenue: VenueId | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuffer) {
      this.noiseBuffer = this.buildPinkBrownNoiseBuffer(this.ctx, 3);
    }
    return this.ctx;
  }

  private buildPinkBrownNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterAmbienceGain && this.ctx) {
      this.masterAmbienceGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.2);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Physical urea-resin / bone okey tile click:
   * Two micro-ms high-Q bandpass impulses (wood/resin body + hard surface snap), zero sine sweep.
   */
  public playTileClick(pitchShift = 1, muffled = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 1. Crisp contact transient (4-10ms)
    this.triggerFilteredImpulse(ctx, now, {
      duration: 0.014,
      freq: (muffled ? 950 : 2350) * pitchShift * (0.94 + Math.random() * 0.12),
      q: 3.2,
      gain: muffled ? 0.12 : 0.34,
      filterType: 'bandpass',
    });

    // 2. Dense resin/wood body resonance (18ms)
    this.triggerFilteredImpulse(ctx, now + 0.002, {
      duration: 0.024,
      freq: (muffled ? 420 : 880) * pitchShift * (0.95 + Math.random() * 0.1),
      q: 4.5,
      gain: muffled ? 0.1 : 0.28,
      filterType: 'bandpass',
    });
  }

  /** Heavy tile placement onto felt / wood table */
  public playTileSlam() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Table wood thump
    this.triggerFilteredImpulse(ctx, now, {
      duration: 0.085,
      freq: 145,
      q: 2.2,
      gain: 0.45,
      filterType: 'lowpass',
    });
    // Crisp tile slap
    this.playTileClick(1.06, false);
    setTimeout(() => this.playTileClick(0.95, false), 42);
  }

  /** Subtle wooden ıstaka slot slide */
  public playTileSlide() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    this.triggerFilteredImpulse(ctx, now, {
      duration: 0.055,
      freq: 760,
      q: 1.4,
      gain: 0.14,
      filterType: 'bandpass',
    });
    setTimeout(() => this.playTileClick(0.92, false), 28);
  }

  /** Delicate glass bell clink + warm sip */
  public playTeaClink() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Realistic glass clink uses narrow inharmonic partials at very gentle volume
    [0, 0.13].forEach((offset, idx) => {
      const base = idx === 0 ? 3180 : 3290;
      [1, 1.56].forEach((ratio, pIdx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * ratio + Math.random() * 25, now + offset);
        gain.gain.setValueAtTime(pIdx === 0 ? 0.032 : 0.014, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.0002, now + offset + 0.095);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.11);
      });
    });
  }

  /** Tea pouring from samovar into ince belli glass (rising resonant liquid pitch) */
  public playTeaPour(durationSec = 1.05) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.6;
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1450, now + durationSec);

    const lowFilter = ctx.createBiquadFilter();
    lowFilter.type = 'lowpass';
    lowFilter.frequency.value = 2200;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.12);
    gain.gain.setValueAtTime(0.22, now + durationSec - 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(filter);
    filter.connect(lowFilter);
    lowFilter.connect(gain);
    gain.connect(ctx.destination);

    src.start(now);
    src.stop(now + durationSec + 0.05);
  }

  /** Subtle warm tea sip sound */
  public playTeaSip() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    this.triggerFilteredImpulse(ctx, now, {
      duration: 0.24,
      freq: 1150,
      q: 1.8,
      gain: 0.08,
      filterType: 'bandpass',
    });
  }

  /** Realistic amber tespih bead click (two crisp micro clicks) */
  public playTespihClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    [0, 0.055].forEach((d, idx) => {
      this.triggerFilteredImpulse(ctx, now + d, {
        duration: 0.011,
        freq: 2950 + idx * 320 + Math.random() * 140,
        q: 4.2,
        gain: 0.2,
        filterType: 'bandpass',
      });
    });
  }

  /** Knuckle / tile tap on solid wood */
  public playTableKnock() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    [0, 0.15].forEach((d) => {
      this.triggerFilteredImpulse(ctx, now + d, {
        duration: 0.055,
        freq: 195,
        q: 3.0,
        gain: 0.42,
        filterType: 'bandpass',
      });
      this.triggerFilteredImpulse(ctx, now + d, {
        duration: 0.018,
        freq: 780,
        q: 1.6,
        gain: 0.16,
        filterType: 'bandpass',
      });
    });
  }

  /** Soft double nudge on shoulder */
  public playKidNudge() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    [0, 0.19].forEach((d) => {
      this.triggerFilteredImpulse(ctx, now + d, {
        duration: 0.045,
        freq: 260,
        q: 2.0,
        gain: 0.24,
        filterType: 'bandpass',
      });
    });
  }

  /** Cloth rustle reaching into pocket */
  public playPocketRustle() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    this.triggerFilteredImpulse(ctx, now, {
      duration: 0.19,
      freq: 920,
      q: 1.2,
      gain: 0.14,
      filterType: 'bandpass',
    });
  }

  /** Crisp banknote snap hand-off */
  public playMoneyGive() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    this.triggerFilteredImpulse(ctx, now, {
      duration: 0.075,
      freq: 2200,
      q: 1.6,
      gain: 0.18,
      filterType: 'highpass',
    });
  }

  /** Heavy boot kick thump + rapid launch whoosh */
  public playKidKick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Low impact thud
    this.triggerFilteredImpulse(ctx, now, {
      duration: 0.14,
      freq: 115,
      q: 1.8,
      gain: 0.62,
      filterType: 'lowpass',
    });
    // Leather boot slap
    this.triggerFilteredImpulse(ctx, now, {
      duration: 0.04,
      freq: 620,
      q: 2.2,
      gain: 0.34,
      filterType: 'bandpass',
    });
    // Comedic air launch whoosh
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.9;
    filter.frequency.setValueAtTime(320, now + 0.03);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.34);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now + 0.03);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.11);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now + 0.03, 0.2, 0.46);
  }

  /** Ceramic dessert plate placement clinks around the table */
  public playPlateSet() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.11, 0.22, 0.33].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2450 + i * 140, now + offset);
      gain.gain.setValueAtTime(0.042, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.0003, now + offset + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.09);
    });
  }

  /** Sharp rolled-newspaper / rack slam on table when catching a peeker */
  public playNewspaperSlam() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    this.triggerFilteredImpulse(ctx, now, {
      duration: 0.12,
      freq: 140,
      q: 1.9,
      gain: 0.65,
      filterType: 'lowpass',
    });
    this.triggerFilteredImpulse(ctx, now, {
      duration: 0.055,
      freq: 1180,
      q: 1.4,
      gain: 0.42,
      filterType: 'bandpass',
    });
    this.triggerFilteredImpulse(ctx, now + 0.025, {
      duration: 0.04,
      freq: 2150,
      q: 1.2,
      gain: 0.24,
      filterType: 'bandpass',
    });
  }

  /** Double street car/truck horn muffled slightly from outside doorway */
  public playCarHorn() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [
      { start: 0, dur: 0.24 },
      { start: 0.34, dur: 0.42 },
    ].forEach(({ start, dur }) => {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1450;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + start);
      g.gain.linearRampToValueAtTime(0.11, now + start + 0.025);
      g.gain.setValueAtTime(0.1, now + start + dur - 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      lp.connect(g);
      g.connect(ctx.destination);

      [385, 482].forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + start);
        osc.connect(lp);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      });
    });
  }

  /** Metallic car key jingle when throwing or catching keys */
  public playKeyJingle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.06, 0.13].forEach((off, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(3400 + i * 520 + Math.random() * 200, now + off);
      g.gain.setValueAtTime(0.032, now + off);
      g.gain.exponentialRampToValueAtTime(0.0003, now + off + 0.075);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + off);
      osc.stop(now + off + 0.085);
    });
  }

  /** Quick scramble of cups & ashtrays cleared under the table */
  public playTableClearWhoosh() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    this.triggerFilteredImpulse(ctx, now, {
      duration: 0.24,
      freq: 820,
      q: 1.1,
      gain: 0.24,
      filterType: 'bandpass',
    });
    setTimeout(() => this.playTeaClink(), 70);
  }

  /** Sharp authoritative Zabıta pea-whistle blast */
  public playZabitaWhistle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [
      { start: 0, dur: 0.32 },
      { start: 0.42, dur: 0.55 },
    ].forEach(({ start, dur }) => {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const g = ctx.createGain();

      oscA.type = 'sine';
      oscB.type = 'triangle';
      oscA.frequency.setValueAtTime(2860, now + start);
      oscB.frequency.setValueAtTime(3040, now + start);

      lfo.frequency.value = 34; // realistic pea-whistle flutter
      lfoGain.gain.value = 110;
      lfo.connect(lfoGain);
      lfoGain.connect(oscA.frequency);
      lfoGain.connect(oscB.frequency);

      g.gain.setValueAtTime(0.001, now + start);
      g.gain.linearRampToValueAtTime(0.085, now + start + 0.025);
      g.gain.setValueAtTime(0.078, now + start + dur - 0.05);
      g.gain.exponentialRampToValueAtTime(0.0005, now + start + dur);

      oscA.connect(g);
      oscB.connect(g);
      g.connect(ctx.destination);

      lfo.start(now + start);
      oscA.start(now + start);
      oscB.start(now + start);
      lfo.stop(now + start + dur + 0.02);
      oscA.stop(now + start + dur + 0.02);
      oscB.stop(now + start + dur + 0.02);
    });
  }

  /** Vintage CRT TV announcer shout ("GOOOOL!") + stadium crowd roar swell */
  public playTvGoalShout() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // CRT TV speaker cabinet coloration (mid-focused vintage TV box)
    const tvBus = ctx.createBiquadFilter();
    tvBus.type = 'bandpass';
    tvBus.frequency.value = 1150;
    tvBus.Q.value = 0.65;

    const tvGain = ctx.createGain();
    tvGain.gain.value = 0.55;
    tvBus.connect(tvGain);
    tvGain.connect(ctx.destination);

    // 1. Stadium crowd roar swell (2.1s)
    const crowdSrc = ctx.createBufferSource();
    crowdSrc.buffer = this.noiseBuffer;
    crowdSrc.loop = true;
    const crowdBp = ctx.createBiquadFilter();
    crowdBp.type = 'bandpass';
    crowdBp.frequency.setValueAtTime(640, now);
    crowdBp.frequency.linearRampToValueAtTime(980, now + 0.45);
    crowdBp.frequency.linearRampToValueAtTime(520, now + 2.0);
    crowdBp.Q.value = 0.9;
    const crowdGain = ctx.createGain();
    crowdGain.gain.setValueAtTime(0.001, now);
    crowdGain.gain.linearRampToValueAtTime(0.32, now + 0.28);
    crowdGain.gain.setValueAtTime(0.28, now + 1.05);
    crowdGain.gain.exponentialRampToValueAtTime(0.001, now + 2.15);
    crowdSrc.connect(crowdBp);
    crowdBp.connect(crowdGain);
    crowdGain.connect(tvBus);
    crowdSrc.start(now);
    crowdSrc.stop(now + 2.2);

    // 2. Excited announcer formant ("Ve şut... GOOOOOOL!")
    const spikerSyllables = [
      { t: 0.0, d: 0.14, f: 420, g: 0.2 },
      { t: 0.17, d: 0.16, f: 510, g: 0.24 },
      { t: 0.36, d: 1.28, f: 590, g: 0.42 }, // sustained "GOOOOL!"
    ];
    spikerSyllables.forEach((syl, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer!;
      src.loop = true;

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.Q.value = idx === 2 ? 5.2 : 4.0;
      f1.frequency.setValueAtTime(syl.f, now + syl.t);
      if (idx === 2) {
        f1.frequency.linearRampToValueAtTime(740, now + syl.t + 0.25);
        f1.frequency.linearRampToValueAtTime(520, now + syl.t + syl.d);
      }

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.Q.value = 3.8;
      f2.frequency.value = syl.f * 2.1;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + syl.t);
      g.gain.linearRampToValueAtTime(syl.g, now + syl.t + 0.06);
      g.gain.setValueAtTime(syl.g * 0.85, now + syl.t + syl.d * 0.7);
      g.gain.exponentialRampToValueAtTime(0.001, now + syl.t + syl.d);

      src.connect(f1);
      src.connect(f2);
      f1.connect(g);
      f2.connect(g);
      g.connect(tvBus);

      src.start(now + syl.t, Math.random());
      src.stop(now + syl.t + syl.d + 0.03);
    });

    // 3. Faint referee whistle trill
    const whistle = ctx.createOscillator();
    const wGain = ctx.createGain();
    whistle.type = 'sine';
    whistle.frequency.setValueAtTime(2880, now + 0.08);
    whistle.frequency.linearRampToValueAtTime(3040, now + 0.22);
    wGain.gain.setValueAtTime(0.0005, now + 0.08);
    wGain.gain.linearRampToValueAtTime(0.018, now + 0.12);
    wGain.gain.exponentialRampToValueAtTime(0.0003, now + 0.36);
    whistle.connect(wGain);
    wGain.connect(tvBus);
    whistle.start(now + 0.08);
    whistle.stop(now + 0.38);
  }

  /**
   * Starts continuous muffled ("boğuk") kahvehane atmosphere:
   * - Soft room noise & samovar simmer
   * - Muffled background human chatter (formant-filtered syllable bursts)
   * - Distant muffled okey/tavla tile clacks
   * - Muffled distant street children & birds
   */
  public startAmbience(venueId: VenueId) {
    if (this.activeVenue === venueId) return;
    this.stopAmbience();
    this.activeVenue = venueId;

    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.72;
    master.connect(ctx.destination);
    this.masterAmbienceGain = master;

    // 1. Warm muffled room air + samovar simmer bed
    const bedSrc = ctx.createBufferSource();
    bedSrc.buffer = this.noiseBuffer;
    bedSrc.loop = true;

    const bedLowpass = ctx.createBiquadFilter();
    bedLowpass.type = 'lowpass';
    bedLowpass.frequency.value = venueId === 'sahil' ? 620 : 480;

    const bedGain = ctx.createGain();
    bedGain.gain.value = 0.22;

    bedSrc.connect(bedLowpass);
    bedLowpass.connect(bedGain);
    bedGain.connect(master);
    bedSrc.start();
    this.ambienceNodes.push(bedSrc, bedLowpass, bedGain);

    // 2. Muffled chatter murmur loop (every 400-950ms triggers a soft speech-formant phrase)
    const chatterTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || !this.masterAmbienceGain || this.ctx.state !== 'running') return;
      if (Math.random() < 0.78) {
        this.playMuffledVoicePhrase(this.ctx, this.masterAmbienceGain);
      }
    }, 620);
    this.ambienceTimers.push(chatterTimer);

    // 3. Distant muffled tile clacks from neighboring okey/tavla tables
    const tileTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || !this.masterAmbienceGain || this.ctx.state !== 'running') return;
      if (Math.random() < 0.65) {
        const clicks = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < clicks; i++) {
          const delay = i * (0.09 + Math.random() * 0.14);
          this.triggerFilteredImpulse(
            this.ctx,
            this.ctx.currentTime + delay,
            {
              duration: 0.022,
              freq: 680 + Math.random() * 420,
              q: 2.5,
              gain: 0.065,
              filterType: 'bandpass',
            },
            this.masterAmbienceGain
          );
        }
      }
    }, 1850);
    this.ambienceTimers.push(tileTimer);

    // 4. Muffled distant street children & birds outside window
    const streetTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || !this.masterAmbienceGain || this.ctx.state !== 'running') return;
      const roll = Math.random();
      if (roll < 0.42) {
        this.playMuffledChildCall(this.ctx, this.masterAmbienceGain);
      } else if (roll < 0.82) {
        this.playMuffledBirdChirp(this.ctx, this.masterAmbienceGain, venueId === 'sahil');
      }
    }, 3400);
    this.ambienceTimers.push(streetTimer);

    // 5. Very quiet background TV football commentary & crowd murmur
    const tvMurmurTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || !this.masterAmbienceGain || this.ctx.state !== 'running') return;
      if (Math.random() < 0.72) {
        this.playMuffledTvMatchMurmur(this.ctx, this.masterAmbienceGain);
      }
    }, 1450);
    this.ambienceTimers.push(tvMurmurTimer);
  }

  public stopAmbience() {
    this.ambienceTimers.forEach((id) => clearInterval(id));
    this.ambienceTimers = [];
    this.ambienceNodes.forEach((n) => {
      try {
        if ('stop' in n && typeof (n as AudioBufferSourceNode).stop === 'function') {
          (n as AudioBufferSourceNode).stop();
        }
        n.disconnect();
      } catch {
        // ignore
      }
    });
    this.ambienceNodes = [];
    if (this.masterAmbienceGain) {
      try {
        this.masterAmbienceGain.disconnect();
      } catch {
        // ignore
      }
      this.masterAmbienceGain = null;
    }
    this.activeVenue = null;
  }

  /** Simulates muffled human speech syllables in the background ("boğuk insan konuşmaları") */
  private playMuffledVoicePhrase(ctx: AudioContext, dest: AudioNode) {
    if (!this.noiseBuffer) return;
    const now = ctx.currentTime;
    const syllables = 2 + Math.floor(Math.random() * 4);
    const baseF1 = 260 + Math.random() * 190; // chest/vowel fundamental region

    for (let i = 0; i < syllables; i++) {
      const start = now + i * (0.11 + Math.random() * 0.06);
      const dur = 0.09 + Math.random() * 0.07;

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 0.85 + Math.random() * 0.3;

      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.value = baseF1 + (Math.random() - 0.5) * 140;
      formant.Q.value = 4.5;

      // Heavy muffle filter so it sounds like distant/across-the-room voices
      const muffle = ctx.createBiquadFilter();
      muffle.type = 'lowpass';
      muffle.frequency.value = 720;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0005, start);
      gain.gain.linearRampToValueAtTime(0.08 + Math.random() * 0.05, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0005, start + dur);

      src.connect(formant);
      formant.connect(muffle);
      muffle.connect(gain);
      gain.connect(dest);

      src.start(start, Math.random() * 1.5, dur + 0.02);
    }
  }

  /** Muffled distant street children playing outside */
  private playMuffledChildCall(ctx: AudioContext, dest: AudioNode) {
    if (!this.noiseBuffer) return;
    const now = ctx.currentTime;
    const bursts = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < bursts; i++) {
      const t = now + i * 0.22;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const formant = ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(760 + Math.random() * 160, t);
      formant.frequency.linearRampToValueAtTime(640 + Math.random() * 100, t + 0.16);
      formant.Q.value = 6.5;

      // Strong lowpass for street-outside muffle
      const muffle = ctx.createBiquadFilter();
      muffle.type = 'lowpass';
      muffle.frequency.value = 820;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0004, t);
      gain.gain.linearRampToValueAtTime(0.042, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0004, t + 0.19);

      src.connect(formant);
      formant.connect(muffle);
      muffle.connect(gain);
      gain.connect(dest);
      src.start(t, Math.random(), 0.22);
    }
  }

  /** Muffled distant birds (sparrows / coastal gulls) outside */
  private playMuffledBirdChirp(ctx: AudioContext, dest: AudioNode, isCoastal: boolean) {
    if (!this.noiseBuffer) return;
    const now = ctx.currentTime;
    const chirps = isCoastal ? 2 : 3;

    for (let i = 0; i < chirps; i++) {
      const t = now + i * (isCoastal ? 0.34 : 0.13);
      const dur = isCoastal ? 0.24 : 0.065;

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 12;
      const startFreq = isCoastal ? 980 : 1550;
      const endFreq = isCoastal ? 820 : 1820;
      bp.frequency.setValueAtTime(startFreq, t);
      bp.frequency.linearRampToValueAtTime(endFreq, t + dur);

      const muffle = ctx.createBiquadFilter();
      muffle.type = 'lowpass';
      muffle.frequency.value = 1350; // Keeps birds soft and distant

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0003, t);
      gain.gain.linearRampToValueAtTime(isCoastal ? 0.036 : 0.028, t + dur * 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0003, t + dur);

      src.connect(bp);
      bp.connect(muffle);
      muffle.connect(gain);
      gain.connect(dest);
      src.start(t, Math.random(), dur + 0.02);
    }
  }

  /** Very quiet background CRT TV match announcer cadence & stadium hush */
  private playMuffledTvMatchMurmur(ctx: AudioContext, dest: AudioNode) {
    if (!this.noiseBuffer) return;
    const now = ctx.currentTime;
    const cadence = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < cadence; i++) {
      const start = now + i * (0.14 + Math.random() * 0.06);
      const dur = 0.09 + Math.random() * 0.06;

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const tvBp = ctx.createBiquadFilter();
      tvBp.type = 'bandpass';
      tvBp.frequency.value = 580 + Math.random() * 340;
      tvBp.Q.value = 3.2;

      const muffle = ctx.createBiquadFilter();
      muffle.type = 'lowpass';
      muffle.frequency.value = 1150;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0003, start);
      gain.gain.linearRampToValueAtTime(0.024 + Math.random() * 0.014, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0003, start + dur);

      src.connect(tvBp);
      tvBp.connect(muffle);
      muffle.connect(gain);
      gain.connect(dest);
      src.start(start, Math.random() * 1.5, dur + 0.02);
    }
  }

  private triggerFilteredImpulse(
    ctx: AudioContext,
    startTime: number,
    opts: {
      duration: number;
      freq: number;
      q: number;
      gain: number;
      filterType: BiquadFilterType;
    },
    dest?: AudioNode
  ) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.frequency.value = opts.freq;
    filter.Q.value = opts.q;

    const g = ctx.createGain();
    g.gain.setValueAtTime(opts.gain, startTime);
    g.gain.exponentialRampToValueAtTime(0.0008, startTime + opts.duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest || ctx.destination);

    src.start(startTime, Math.random() * 1.5, opts.duration + 0.01);
  }
}

export const soundEngine = new KahveSoundEngine();

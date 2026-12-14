/**
 * Realistic gentle sound synthesis using browser Web Audio API.
 * Zero external asset dependencies, zero network requests, instant playback.
 */

export type BeadSoundMaterial = 'amber' | 'emerald' | 'sandalwood' | 'pearl' | 'royal_gold' | 'night';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playPaperFlipSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const bufferSize = ctx.sampleRate * 0.14; // 140ms duration
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Generate shaped white noise for paper friction
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      const env = Math.sin(t * Math.PI) * (1 - t * 0.4);
      data[i] = (Math.random() * 2 - 1) * env * 0.18;
    }

    const noiseNode = ctx.createBufferSource();
    noiseNode.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.14);
    filter.Q.setValueAtTime(1.2, ctx.currentTime);

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.35, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.14);

    noiseNode.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(ctx.destination);

    noiseNode.start();
  } catch {
    // Graceful silent fallback
  }
}

/**
 * Tactile material-calibrated bead clack synthesis for Misbaha / Tasbeeh.
 * Synthesizes subtle organic pitch jitter so consecutive beads sound natural, never robotic.
 */
export function playTasbeehBeadSound(material: BeadSoundMaterial = 'amber', isDivider = false): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;

    // Acoustic profile per natural Misbaha material
    const profiles: Record<
      BeadSoundMaterial,
      { baseFreq: number; endFreq: number; overtone: number; decay: number; wave: OscillatorType; noiseFreq: number }
    > = {
      sandalwood: { baseFreq: 310, endFreq: 135, overtone: 690, decay: 0.048, wave: 'triangle', noiseFreq: 1100 },
      amber: { baseFreq: 520, endFreq: 210, overtone: 1280, decay: 0.042, wave: 'triangle', noiseFreq: 2100 },
      emerald: { baseFreq: 680, endFreq: 290, overtone: 1750, decay: 0.045, wave: 'sine', noiseFreq: 2800 },
      pearl: { baseFreq: 780, endFreq: 360, overtone: 2100, decay: 0.038, wave: 'sine', noiseFreq: 3400 },
      royal_gold: { baseFreq: 620, endFreq: 260, overtone: 1620, decay: 0.055, wave: 'sine', noiseFreq: 2400 },
      night: { baseFreq: 410, endFreq: 165, overtone: 960, decay: 0.05, wave: 'triangle', noiseFreq: 1600 },
    };

    const p = profiles[material] || profiles.amber;
    const pitchBoost = isDivider ? 1.24 : 1;

    // Primary resonant body
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = p.wave;
    osc.frequency.setValueAtTime(p.baseFreq * jitter * pitchBoost, now);
    osc.frequency.exponentialRampToValueAtTime(p.endFreq * jitter * pitchBoost, now + p.decay);

    gain.gain.setValueAtTime(isDivider ? 0.2 : 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + p.decay + 0.012);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + p.decay + 0.02);

    // Subtle crisp collision overtone (the physical knock of two beads touching)
    const knock = ctx.createOscillator();
    const knockGain = ctx.createGain();
    knock.type = 'sine';
    knock.frequency.setValueAtTime(p.overtone * jitter * pitchBoost, now);
    knock.frequency.exponentialRampToValueAtTime(p.overtone * 0.55 * jitter, now + 0.022);

    knockGain.gain.setValueAtTime(isDivider ? 0.09 : 0.065, now);
    knockGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.024);

    knock.connect(knockGain);
    knockGain.connect(ctx.destination);
    knock.start(now);
    knock.stop(now + 0.028);

    // Micro transient impact noise (8ms) for realism
    const impactLength = Math.max(1, Math.floor(ctx.sampleRate * 0.009));
    const impactBuf = ctx.createBuffer(1, impactLength, ctx.sampleRate);
    const impactData = impactBuf.getChannelData(0);
    for (let i = 0; i < impactLength; i++) {
      impactData[i] = (Math.random() * 2 - 1) * (1 - i / impactLength) * 0.22;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = impactBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(p.noiseFreq * jitter, now);
    bp.Q.setValueAtTime(2.0, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.14, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.01);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  } catch {
    // Graceful fallback
  }
}

/**
 * Peaceful gentle bell chime for spiritual accomplishments and dedications.
 */
export function playPeacefulChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const freqs = [523.25, 659.25, 783.99]; // C5, E5, G5 major triad
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.06);

      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.06);
      gain.gain.linearRampToValueAtTime(0.11, ctx.currentTime + idx * 0.06 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.06 + 0.38);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime + idx * 0.06);
      osc.stop(ctx.currentTime + idx * 0.06 + 0.42);
    });
  } catch {
    // Graceful fallback
  }
}

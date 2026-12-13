/**
 * MONOLITH OP-X // Studio Web Audio DSP Synthesizer, 4-Track Drum Machine & Master FX
 * Pure Web Audio API — works identically for live AudioContext and OfflineAudioContext.
 */

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToNoteName(midi) {
  const clamped = Math.max(0, Math.min(127, Math.round(midi)));
  const octave = Math.floor(clamped / 12) - 1;
  return `${NOTE_NAMES[clamped % 12]}${octave}`;
}

export function detectChordName(midiList) {
  if (!midiList || midiList.length === 0) return '';
  const sorted = [...new Set(midiList)].sort((a, b) => a - b);
  if (sorted.length === 1) return midiToNoteName(sorted[0]);

  const root = sorted[0];
  const rootName = NOTE_NAMES[root % 12];
  const intervals = [...new Set(sorted.map((n) => (n - root) % 12))].sort((a, b) => a - b);
  const key = intervals.join(',');

  const chordMap = {
    '0,4,7': `${rootName}`,
    '0,3,7': `${rootName}m`,
    '0,5,7': `${rootName}sus4`,
    '0,2,7': `${rootName}sus2`,
    '0,4,7,11': `${rootName}maj7`,
    '0,3,7,10': `${rootName}m7`,
    '0,4,7,10': `${rootName}7`,
    '0,3,6': `${rootName}dim`,
    '0,4,8': `${rootName}aug`,
    '0,2,4,7,11': `${rootName}maj9`,
    '0,2,3,7,10': `${rootName}m9`,
    '0,2,4,7': `${rootName}add9`,
    '0,7': `${rootName}5`,
  };

  if (chordMap[key]) {
    const notesStr = sorted.slice(0, 4).map(midiToNoteName).join(' · ');
    return `${chordMap[key]}  [${notesStr}]`;
  }
  return sorted.slice(0, 4).map(midiToNoteName).join(' · ');
}

/** Normalized 0..1 knob parameter conversions */
export const PARAM_MAP = {
  cutoff: (v) => 85 * Math.pow(14500 / 85, clamp01(v)),
  resonance: (v) => 0.6 + Math.pow(clamp01(v), 1.55) * 17.4,
  attack: (v) => 0.003 * Math.pow(1.2 / 0.003, clamp01(v)),
  release: (v) => 0.045 * Math.pow(2.8 / 0.045, clamp01(v)),
  detune: (v) => clamp01(v),
  delay: (v) => clamp01(v),
  reverb: (v) => clamp01(v),
  drive: (v) => clamp01(v),
  master: (v) => Math.pow(clamp01(v), 1.6) * 0.92,
};

export function formatParamValue(param, normVal) {
  const v = clamp01(normVal);
  switch (param) {
    case 'cutoff': {
      const hz = PARAM_MAP.cutoff(v);
      return hz >= 1000 ? `${(hz / 1000).toFixed(1)}kHz` : `${Math.round(hz)}Hz`;
    }
    case 'resonance':
      return `Q ${PARAM_MAP.resonance(v).toFixed(1)}`;
    case 'attack': {
      const s = PARAM_MAP.attack(v);
      return s >= 1 ? `${s.toFixed(2)}s` : `${Math.round(s * 1000)}ms`;
    }
    case 'release': {
      const s = PARAM_MAP.release(v);
      return s >= 1 ? `${s.toFixed(2)}s` : `${Math.round(s * 1000)}ms`;
    }
    case 'detune':
    case 'delay':
    case 'reverb':
    case 'drive':
    case 'master':
      return `${Math.round(v * 100)}%`;
    default:
      return `${Math.round(v * 100)}`;
  }
}

function clamp01(v) {
  return Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
}

function makeDriveCurve(driveNorm) {
  const samples = 1024;
  const curve = new Float32Array(samples);
  const amount = 1 + clamp01(driveNorm) * 13.5;
  const norm = Math.tanh(amount);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = driveNorm <= 0.01 ? x : Math.tanh(x * amount) / norm;
  }
  return curve;
}

/** Procedural smooth stereo algorithmic hall/plate reverb impulse response */
export function createReverbImpulse(ctx, duration = 2.35, decay = 2.55) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const buffer = ctx.createBuffer(2, length, rate);

  // Deterministic pseudo-random generator for consistent warm stereo diffusion
  let seed = 13374209;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    const preDelaySamples = Math.floor(rate * (0.014 + ch * 0.004));

    for (let i = 0; i < length; i++) {
      if (i < preDelaySamples) {
        data[i] = 0;
        continue;
      }
      const n = (i - preDelaySamples) / (length - preDelaySamples);
      const env = Math.pow(1 - n, decay) * 0.85 + Math.pow(1 - n, decay * 2.8) * 0.35;
      // Progressive high-frequency damping as tail decays
      const alpha = 0.55 - n * 0.38;
      const white = nextRand();
      lp = lp + alpha * (white - lp);
      data[i] = lp * env * 0.52;
    }
  }
  return buffer;
}

function createNoiseBuffer(ctx, duration = 1.0) {
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 987654321;
  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  return buffer;
}

/**
 * Builds the complete stereo Master FX + Limiter graph inside either a live AudioContext
 * or an OfflineAudioContext (used by instant 4-bar WAV export).
 */
export function buildMasterGraph(ctx, params, bpm, destination) {
  const synthInput = ctx.createGain();
  synthInput.gain.value = 0.82;

  const drumInput = ctx.createGain();
  drumInput.gain.value = 0.92;

  // Warm Analog Tape Drive Stage (on synth bus + subtle warmth on drums)
  const driveShaper = ctx.createWaveShaper();
  driveShaper.oversample = '2x';
  driveShaper.curve = makeDriveCurve(params.drive);

  const drivePre = ctx.createGain();
  const drivePost = ctx.createGain();
  drivePre.gain.value = 1 + params.drive * 1.45;
  drivePost.gain.value = 1 / (1 + params.drive * 0.52);

  synthInput.connect(drivePre);
  drivePre.connect(driveShaper);
  driveShaper.connect(drivePost);

  // Subtle glue bus before Compressor
  const mixBus = ctx.createGain();
  mixBus.gain.value = 1.0;

  drivePost.connect(mixBus);
  drumInput.connect(mixBus);

  // Stereo Ping-Pong Tape Delay (Tempo-Synced)
  const delaySend = ctx.createGain();
  delaySend.gain.value = params.delay * 0.68;

  const delayL = ctx.createDelay(2.0);
  const delayR = ctx.createDelay(2.0);
  const lpL = ctx.createBiquadFilter();
  const lpR = ctx.createBiquadFilter();
  lpL.type = 'lowpass';
  lpR.type = 'lowpass';
  lpL.frequency.value = 3400;
  lpR.frequency.value = 2900;

  const fbLToR = ctx.createGain();
  const fbRToL = ctx.createGain();
  const fbVal = 0.34 + params.delay * 0.24;
  fbLToR.gain.value = fbVal;
  fbRToL.gain.value = fbVal;

  const panL = ctx.createStereoPanner();
  const panR = ctx.createStereoPanner();
  panL.pan.value = -0.68;
  panR.pan.value = 0.68;

  const beatSec = 60 / Math.max(40, bpm);
  delayL.delayTime.value = Math.min(1.8, beatSec * 0.75); // Dotted 8th
  delayR.delayTime.value = Math.min(1.8, beatSec * 0.5);  // 8th

  drivePost.connect(delaySend);
  delaySend.connect(delayL);
  delayL.connect(lpL);
  lpL.connect(panL);
  panL.connect(mixBus);
  lpL.connect(fbLToR);
  fbLToR.connect(delayR);

  delayR.connect(lpR);
  lpR.connect(panR);
  panR.connect(mixBus);
  lpR.connect(fbRToL);
  fbRToL.connect(delayL);

  // Algorithmic Stereo Hall Reverb
  const reverbSendSynth = ctx.createGain();
  reverbSendSynth.gain.value = params.reverb * 0.76;

  const reverbSendDrum = ctx.createGain();
  reverbSendDrum.gain.value = params.reverb * 0.16;

  const convolver = ctx.createConvolver();
  convolver.buffer = createReverbImpulse(ctx);

  const reverbTone = ctx.createBiquadFilter();
  reverbTone.type = 'lowpass';
  reverbTone.frequency.value = 6800;

  drivePost.connect(reverbSendSynth);
  drumInput.connect(reverbSendDrum);
  reverbSendSynth.connect(convolver);
  reverbSendDrum.connect(convolver);
  convolver.connect(reverbTone);
  reverbTone.connect(mixBus);

  // Master Compressor / Soft Limiter
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -8.5;
  compressor.knee.value = 12;
  compressor.ratio.value = 5.5;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.14;

  const masterGain = ctx.createGain();
  masterGain.gain.value = PARAM_MAP.master(params.master);

  mixBus.connect(compressor);
  compressor.connect(masterGain);
  if (destination) {
    masterGain.connect(destination);
  }

  const noiseBuffer = createNoiseBuffer(ctx, 1.0);

  return {
    synthInput,
    drumInput,
    masterOut: masterGain,
    noiseBuffer,
    updateParam(name, val, now) {
      const t = now ?? ctx.currentTime;
      if (name === 'drive') {
        driveShaper.curve = makeDriveCurve(val);
        drivePre.gain.setTargetAtTime(1 + val * 1.45, t, 0.02);
        drivePost.gain.setTargetAtTime(1 / (1 + val * 0.52), t, 0.02);
      } else if (name === 'delay') {
        delaySend.gain.setTargetAtTime(val * 0.68, t, 0.02);
        const fb = 0.34 + val * 0.24;
        fbLToR.gain.setTargetAtTime(fb, t, 0.02);
        fbRToL.gain.setTargetAtTime(fb, t, 0.02);
      } else if (name === 'reverb') {
        reverbSendSynth.gain.setTargetAtTime(val * 0.76, t, 0.025);
        reverbSendDrum.gain.setTargetAtTime(val * 0.16, t, 0.025);
      } else if (name === 'master') {
        masterGain.gain.setTargetAtTime(PARAM_MAP.master(val), t, 0.015);
      }
    },
    updateTempo(newBpm, now) {
      const t = now ?? ctx.currentTime;
      const bSec = 60 / Math.max(40, newBpm);
      delayL.delayTime.setTargetAtTime(Math.min(1.8, bSec * 0.75), t, 0.04);
      delayR.delayTime.setTargetAtTime(Math.min(1.8, bSec * 0.5), t, 0.04);
    },
  };
}

/**
 * Pure Web Audio Synth Voice Builder — supports live noteOn/noteOff AND fixed-duration scheduled notes.
 */
export function spawnSynthVoice(ctx, dest, midi, startTime, duration, velocity, params) {
  const freq = midiToFreq(midi);
  const cutoffHz = PARAM_MAP.cutoff(params.cutoff);
  const resQ = PARAM_MAP.resonance(params.resonance);
  const attack = PARAM_MAP.attack(params.attack);
  const release = PARAM_MAP.release(params.release);
  const detuneAmt = params.detune;
  const engine = params.engine || 'analog';

  const voiceGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.setValueAtTime(resQ, startTime);

  const oscs = [];
  const extraNodes = [];

  // Voice amplitude shaping
  const peakGain = (engine === 'supersaw' ? 0.19 : engine === 'acid' ? 0.3 : 0.24) * velocity;
  const sustainRatio = engine === 'fm' ? 0.38 : engine === 'acid' ? 0.44 : 0.68;

  voiceGain.gain.setValueAtTime(0.0001, startTime);
  voiceGain.gain.linearRampToValueAtTime(peakGain, startTime + Math.max(0.003, attack));
  voiceGain.gain.exponentialRampToValueAtTime(
    Math.max(0.0002, peakGain * sustainRatio),
    startTime + Math.max(0.003, attack) + (engine === 'acid' ? 0.13 : 0.26)
  );

  // Filter envelope
  if (engine === 'acid') {
    const envMod = 1200 + detuneAmt * 7200;
    const peakCut = Math.min(16500, cutoffHz + envMod * velocity);
    filter.Q.setValueAtTime(Math.min(20, resQ * 1.15 + 2.0), startTime);
    filter.frequency.setValueAtTime(peakCut, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(65, cutoffHz), startTime + 0.145);
  } else {
    const envBoost = engine === 'fm' ? 1.6 : 2.35;
    const peakCut = Math.min(16000, cutoffHz * (1 + envBoost * velocity));
    filter.frequency.setValueAtTime(Math.max(80, cutoffHz * 0.85), startTime);
    filter.frequency.linearRampToValueAtTime(peakCut, startTime + Math.max(0.005, attack * 0.7));
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(80, cutoffHz),
      startTime + Math.max(0.01, attack) + 0.24
    );
  }

  // Oscillator Architecture by Engine
  if (engine === 'analog') {
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    sub.type = 'triangle';

    const spread = 4 + detuneAmt * 28;
    osc1.frequency.setValueAtTime(freq, startTime);
    osc1.detune.setValueAtTime(-spread * 0.5, startTime);
    osc2.frequency.setValueAtTime(freq, startTime);
    osc2.detune.setValueAtTime(spread * 0.5, startTime);
    sub.frequency.setValueAtTime(freq * 0.5, startTime);

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const gSub = ctx.createGain();
    g1.gain.value = 0.5;
    g2.gain.value = 0.5;
    gSub.gain.value = 0.36;

    osc1.connect(g1).connect(filter);
    osc2.connect(g2).connect(filter);
    sub.connect(gSub).connect(filter);

    oscs.push(osc1, osc2, sub);
    extraNodes.push(g1, g2, gSub);
  } else if (engine === 'fm') {
    const carrier = ctx.createOscillator();
    const mod1 = ctx.createOscillator();
    const mod2 = ctx.createOscillator();
    carrier.type = 'sine';
    mod1.type = 'sine';
    mod2.type = 'triangle';

    carrier.frequency.setValueAtTime(freq, startTime);
    mod1.frequency.setValueAtTime(freq * 2.0, startTime);
    mod2.frequency.setValueAtTime(freq * 3.01, startTime);

    const modGain1 = ctx.createGain();
    const modDepth = freq * (0.45 + detuneAmt * 4.2) * velocity;
    modGain1.gain.setValueAtTime(Math.max(1, modDepth), startTime);
    modGain1.gain.exponentialRampToValueAtTime(Math.max(1, modDepth * 0.12), startTime + 0.36);

    const modGain2 = ctx.createGain();
    const shimmerDepth = freq * (0.08 + detuneAmt * 1.4);
    modGain2.gain.setValueAtTime(Math.max(0.5, shimmerDepth), startTime);
    modGain2.gain.exponentialRampToValueAtTime(0.5, startTime + 0.16);

    mod1.connect(modGain1).connect(carrier.frequency);
    mod2.connect(modGain2).connect(carrier.frequency);
    carrier.connect(filter);

    oscs.push(carrier, mod1, mod2);
    extraNodes.push(modGain1, modGain2);
  } else if (engine === 'supersaw') {
    const detuneSteps = [-1.0, -0.46, 0, 0.46, 1.0];
    const pans = [-0.82, -0.4, 0, 0.4, 0.82];
    const maxCents = 8 + detuneAmt * 38;

    const sumFilterIn = ctx.createGain();
    sumFilterIn.gain.value = 0.29;
    sumFilterIn.connect(filter);
    extraNodes.push(sumFilterIn);

    for (let i = 0; i < detuneSteps.length; i++) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, startTime);
      o.detune.setValueAtTime(detuneSteps[i] * maxCents, startTime);
      const p = ctx.createStereoPanner();
      p.pan.value = pans[i];
      o.connect(p).connect(sumFilterIn);
      oscs.push(o);
      extraNodes.push(p);
    }
  } else {
    // ACID 303: Steep punchy saw + square sub into cascaded resonant filter
    const osc = ctx.createOscillator();
    const sq = ctx.createOscillator();
    osc.type = 'sawtooth';
    sq.type = 'square';
    osc.frequency.setValueAtTime(freq, startTime);
    sq.frequency.setValueAtTime(freq * 0.5, startTime);

    const gSaw = ctx.createGain();
    const gSq = ctx.createGain();
    gSaw.gain.value = 0.82;
    gSq.gain.value = 0.24;

    const filter2 = ctx.createBiquadFilter();
    filter2.type = 'lowpass';
    filter2.frequency.setValueAtTime(Math.min(16000, cutoffHz * 1.45), startTime);
    filter2.Q.setValueAtTime(Math.min(14, resQ * 0.55), startTime);

    osc.connect(gSaw).connect(filter);
    sq.connect(gSq).connect(filter);
    filter.connect(filter2);
    filter2.connect(voiceGain);

    oscs.push(osc, sq);
    extraNodes.push(gSaw, gSq, filter2);
  }

  if (engine !== 'acid') {
    filter.connect(voiceGain);
  }
  voiceGain.connect(dest);

  for (const o of oscs) {
    o.start(startTime);
  }

  let released = false;
  const releaseAt = (releaseTime, overrideRelease = null) => {
    if (released) return;
    released = true;
    const rel = Math.max(0.015, overrideRelease ?? release);
    const t = Math.max(startTime + 0.005, releaseTime);
    try {
      voiceGain.gain.cancelScheduledValues(t);
      // Anchor current level safely using setTargetAtTime for click-free release
      voiceGain.gain.setTargetAtTime(0.0001, t, rel * 0.28);
      const stopTime = t + rel * 1.6 + 0.05;
      for (const o of oscs) {
        o.stop(stopTime);
      }
      if (ctx instanceof AudioContext) {
        const cleanupMs = Math.max(40, (stopTime - ctx.currentTime) * 1000 + 60);
        setTimeout(() => {
          try {
            voiceGain.disconnect();
            filter.disconnect();
            for (const n of extraNodes) n.disconnect();
          } catch (_) {
            // already disconnected
          }
        }, cleanupMs);
      }
    } catch (_) {
      // ignore if context closed
    }
  };

  if (duration !== null && duration !== undefined) {
    releaseAt(startTime + Math.max(0.03, duration));
  }

  return {
    midi,
    startTime,
    filter,
    voiceGain,
    releaseAt,
  };
}

/**
 * Pure-Synthesis 4-Track Hardware Drum Machine (zero external WAV samples)
 */
export function triggerDrumSynth(ctx, dest, noiseBuffer, track, time, accent = false) {
  const vel = accent ? 1.0 : 0.72;

  if (track === 'kick') {
    const osc = ctx.createOscillator();
    const clickOsc = ctx.createOscillator();
    const gain = ctx.createGain();
    const clickGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 168 : 150, time);
    osc.frequency.exponentialRampToValueAtTime(48, time + 0.058);
    osc.frequency.exponentialRampToValueAtTime(36, time + 0.32);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.92 * vel, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + (accent ? 0.42 : 0.34));

    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(920, time);
    clickOsc.frequency.exponentialRampToValueAtTime(140, time + 0.018);
    clickGain.gain.setValueAtTime(0.32 * vel, time);
    clickGain.gain.exponentialRampToValueAtTime(0.0008, time + 0.018);

    osc.connect(gain).connect(dest);
    clickOsc.connect(clickGain).connect(dest);

    osc.start(time);
    clickOsc.start(time);
    osc.stop(time + 0.46);
    clickOsc.stop(time + 0.03);
  } else if (track === 'snare') {
    // Shaped crisp noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1250, time);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2600, time);
    bp.Q.setValueAtTime(0.9, time);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.56 * vel, time);
    nGain.gain.exponentialRampToValueAtTime(0.0008, time + (accent ? 0.21 : 0.16));

    noise.connect(hp).connect(bp).connect(nGain).connect(dest);
    noise.start(time);
    noise.stop(time + 0.24);

    // Resonant drum body
    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(215, time);
    body.frequency.exponentialRampToValueAtTime(132, time + 0.055);

    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.46 * vel, time);
    bGain.gain.exponentialRampToValueAtTime(0.0008, time + 0.115);

    body.connect(bGain).connect(dest);
    body.start(time);
    body.stop(time + 0.14);
  } else if (track === 'hihat') {
    // 6-Oscillator 808 Metallic Cluster + Filtered Air
    const ratios = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7200, time);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(10200, time);
    bp.Q.setValueAtTime(1.1, time);

    const hGain = ctx.createGain();
    const decay = accent ? 0.115 : 0.048;
    hGain.gain.setValueAtTime(0.24 * vel, time);
    hGain.gain.exponentialRampToValueAtTime(0.0008, time + decay);

    hp.connect(bp).connect(hGain).connect(dest);

    for (const f of ratios) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(f * 1.48, time);
      o.connect(hp);
      o.start(time);
      o.stop(time + decay + 0.02);
    }

    // Subtle noise air
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.16 * vel, time);
    ng.gain.exponentialRampToValueAtTime(0.0008, time + decay * 0.9);
    n.connect(ng).connect(hp);
    n.start(time);
    n.stop(time + decay + 0.02);
  } else if (track === 'perc') {
    // Crisp OP-1 FM Woodblock / Rimshot
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const amp = ctx.createGain();

    const baseFreq = accent ? 880 : 690;
    carrier.type = 'sine';
    mod.type = 'sine';
    carrier.frequency.setValueAtTime(baseFreq, time);
    carrier.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, time + 0.045);

    mod.frequency.setValueAtTime(baseFreq * 1.71, time);
    modGain.gain.setValueAtTime(baseFreq * 2.1, time);
    modGain.gain.exponentialRampToValueAtTime(2.0, time + 0.032);

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(0.36 * vel, time + 0.002);
    amp.gain.exponentialRampToValueAtTime(0.0008, time + 0.085);

    mod.connect(modGain).connect(carrier.frequency);
    carrier.connect(amp).connect(dest);

    carrier.start(time);
    mod.start(time);
    carrier.stop(time + 0.11);
    mod.stop(time + 0.11);
  }
}

export class SynthEngine {
  constructor() {
    this.ctx = null;
    this.graph = null;
    this.analyser = null;
    this.analyserL = null;
    this.analyserR = null;

    this.bpm = 118;
    this.maxVoices = 8;
    this.liveVoices = []; // { midi, voice }

    this.params = {
      engine: 'analog',
      cutoff: 0.58,
      resonance: 0.28,
      attack: 0.08,
      release: 0.34,
      detune: 0.42,
      delay: 0.36,
      reverb: 0.34,
      drive: 0.28,
      master: 0.78,
    };

    this.onAudioReady = null;
    this.onBeatPulse = null;
    this._timeL = new Uint8Array(256);
    this._timeR = new Uint8Array(256);
  }

  get isReady() {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  ensureAudio() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.graph = buildMasterGraph(this.ctx, this.params, this.bpm, null);

      // Main FFT Analyser (fftSize 512 => 256 frequency bins)
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.76;

      // Stereo Split Analysers for L/R Peak Meter
      const splitter = this.ctx.createChannelSplitter(2);
      this.analyserL = this.ctx.createAnalyser();
      this.analyserR = this.ctx.createAnalyser();
      this.analyserL.fftSize = 256;
      this.analyserR.fftSize = 256;

      this.graph.masterOut.connect(this.analyser);
      this.graph.masterOut.connect(splitter);
      splitter.connect(this.analyserL, 0);
      splitter.connect(this.analyserR, 1);
      this.graph.masterOut.connect(this.ctx.destination);

      if (this.onAudioReady) this.onAudioReady(this.ctx, this.graph.masterOut);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  getMasterOutputNode() {
    this.ensureAudio();
    return this.graph.masterOut;
  }

  setEngine(engineName) {
    this.params.engine = engineName;
  }

  setParam(name, normValue) {
    const val = clamp01(normValue);
    this.params[name] = val;
    if (this.ctx && this.graph) {
      const now = this.ctx.currentTime;
      this.graph.updateParam(name, val, now);

      // Live-modulate active held voices' filter cutoff/resonance smoothly!
      if (name === 'cutoff' || name === 'resonance') {
        const hz = PARAM_MAP.cutoff(this.params.cutoff);
        const q = PARAM_MAP.resonance(this.params.resonance);
        for (const entry of this.liveVoices) {
          if (name === 'cutoff') {
            entry.voice.filter.frequency.setTargetAtTime(hz, now, 0.025);
          } else {
            entry.voice.filter.Q.setTargetAtTime(q, now, 0.025);
          }
        }
      }
    }
  }

  setBpm(bpm) {
    this.bpm = Math.max(50, Math.min(200, bpm));
    if (this.ctx && this.graph) {
      this.graph.updateTempo(this.bpm, this.ctx.currentTime);
    }
  }

  noteOn(midi, velocity = 0.85) {
    const ctx = this.ensureAudio();
    const now = ctx.currentTime;

    // Retrigger cleanly if same pitch already held
    this.noteOff(midi, 0.02);

    // Click-free polyphonic voice stealing at 8 voices
    while (this.liveVoices.length >= this.maxVoices) {
      const oldest = this.liveVoices.shift();
      oldest.voice.releaseAt(now, 0.018);
    }

    const voice = spawnSynthVoice(
      ctx,
      this.graph.synthInput,
      midi,
      now,
      null,
      velocity,
      this.params
    );
    this.liveVoices.push({ midi, voice });
  }

  noteOff(midi, quickRelease = null) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const remaining = [];
    for (const entry of this.liveVoices) {
      if (entry.midi === midi) {
        entry.voice.releaseAt(now, quickRelease);
      } else {
        remaining.push(entry);
      }
    }
    this.liveVoices = remaining;
  }

  allNotesOff() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const entry of this.liveVoices) {
      entry.voice.releaseAt(now, 0.03);
    }
    this.liveVoices = [];
  }

  /** Scheduled fixed-duration note (used by sequencer & arpeggiator) */
  scheduleNote(midi, time, duration, velocity = 0.82) {
    const ctx = this.ensureAudio();
    spawnSynthVoice(
      ctx,
      this.graph.synthInput,
      midi,
      time,
      duration,
      velocity,
      this.params
    );
  }

  /** Scheduled pure-synthesis drum hit */
  scheduleDrum(track, time, accent = false) {
    const ctx = this.ensureAudio();
    triggerDrumSynth(ctx, this.graph.drumInput, this.graph.noiseBuffer, track, time, accent);
    if (track === 'kick' && this.onBeatPulse) {
      const delayMs = Math.max(0, (time - ctx.currentTime) * 1000);
      setTimeout(() => this.onBeatPulse(accent ? 1.0 : 0.78), delayMs);
    }
  }

  /** Reads FFT, waveform, and stereo L/R RMS for the OLED visualizer & HUD meters */
  getTelemetry(freqBytes, timeBytes) {
    if (!this.analyser || !this.ctx || this.ctx.state !== 'running') {
      return { active: false, rmsL: 0, rmsR: 0 };
    }
    this.analyser.getByteFrequencyData(freqBytes);
    this.analyser.getByteTimeDomainData(timeBytes);

    this.analyserL.getByteTimeDomainData(this._timeL);
    this.analyserR.getByteTimeDomainData(this._timeR);

    let sumL = 0;
    let sumR = 0;
    for (let i = 0; i < this._timeL.length; i++) {
      const l = (this._timeL[i] - 128) / 128;
      const r = (this._timeR[i] - 128) / 128;
      sumL += l * l;
      sumR += r * r;
    }
    const rmsL = Math.min(1, Math.sqrt(sumL / this._timeL.length) * 2.2);
    const rmsR = Math.min(1, Math.sqrt(sumR / this._timeR.length) * 2.2);

    return { active: true, rmsL, rmsR };
  }
}

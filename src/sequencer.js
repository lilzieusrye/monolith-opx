/**
 * MONOLITH OP-X // Lookahead Web Audio Sequencer, Arpeggiator & 5 Musical Presets
 * Uses standard Chris Wilson 25ms lookahead / 100ms schedule-ahead timing for zero jitter.
 */

function mStep(notes, gate = 0.85, accent = false) {
  if (!notes) {
    return { active: false, notes: [60], gate: 0.85, accent: false };
  }
  const arr = Array.isArray(notes) ? [...notes] : [notes];
  return { active: true, notes: arr, gate, accent };
}

export const FACTORY_PRESETS = [
  {
    id: 'shibuya-night',
    code: '01',
    name: 'SHIBUYA NIGHT',
    bpm: 118,
    swing: 8,
    engine: 'analog',
    vizMode: 'terrain',
    scale: [50, 52, 53, 55, 57, 58, 60, 62, 65, 69], // D minor
    params: {
      cutoff: 0.56,
      resonance: 0.34,
      attack: 0.05,
      release: 0.32,
      detune: 0.46,
      delay: 0.38,
      reverb: 0.36,
      drive: 0.30,
    },
    arp: { enabled: false, mode: 'up', octaves: 2 },
    pattern: {
      melody: [
        mStep(50, 0.8, true),  // D3
        mStep(62, 0.7),        // D4
        mStep(53, 0.8),        // F3
        mStep(57, 0.75),       // A3
        mStep(60, 0.85, true), // C4
        mStep(57, 0.7),        // A3
        mStep(55, 0.8),        // G3
        mStep(53, 0.75),       // F3
        mStep(46, 0.85, true), // Bb2
        mStep(58, 0.7),        // Bb3
        mStep(50, 0.8),        // D3
        mStep(53, 0.75),       // F3
        mStep(45, 0.85, true), // A2
        mStep(49, 0.75),       // C#3
        mStep(52, 0.8),        // E3
        mStep(57, 0.9),        // A3
      ],
      kick:  [2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
      hihat: [1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1],
      perc:  [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 0],
    },
  },
  {
    id: 'braun-ambient',
    code: '02',
    name: 'BRAUN AMBIENT',
    bpm: 86,
    swing: 12,
    engine: 'fm',
    vizMode: 'lissajous',
    scale: [53, 55, 57, 60, 62, 64, 65, 67, 69, 72], // F major 9
    params: {
      cutoff: 0.68,
      resonance: 0.16,
      attack: 0.24,
      release: 0.68,
      detune: 0.54,
      delay: 0.50,
      reverb: 0.68,
      drive: 0.12,
    },
    arp: { enabled: false, mode: 'ping', octaves: 2 },
    pattern: {
      melody: [
        mStep([53, 60, 64, 69], 3.4, true), // Fmaj7
        mStep(null),
        mStep(null),
        mStep(72, 1.2),                     // C5 bell sparkle
        mStep([50, 57, 60, 64], 3.2),       // Dm9
        mStep(null),
        mStep(67, 1.4),                     // G4
        mStep(null),
        mStep([46, 53, 57, 62], 3.4, true), // Bbmaj7
        mStep(null),
        mStep(null),
        mStep(69, 1.2),                     // A4
        mStep([48, 55, 58, 62], 3.2),       // C9sus
        mStep(null),
        mStep(64, 1.5),                     // E4
        mStep(null),
      ],
      kick:  [2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hihat: [0, 0, 1, 1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 1, 2],
      perc:  [0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 1, 0, 0],
    },
  },
  {
    id: 'acid-303-lab',
    code: '03',
    name: 'ACID 303 LAB',
    bpm: 128,
    swing: 5,
    engine: 'acid',
    vizMode: 'ferrofluid',
    scale: [36, 39, 41, 42, 43, 46, 48, 51, 55], // C minor blues / acid
    params: {
      cutoff: 0.34,
      resonance: 0.78,
      attack: 0.02,
      release: 0.20,
      detune: 0.84,
      delay: 0.30,
      reverb: 0.22,
      drive: 0.62,
    },
    arp: { enabled: false, mode: 'up', octaves: 1 },
    pattern: {
      melody: [
        mStep(36, 0.75, true), // C2
        mStep(36, 0.6),        // C2
        mStep(48, 0.8, true),  // C3
        mStep(39, 0.7),        // Eb2
        mStep(43, 0.75, true), // G2
        mStep(null),
        mStep(46, 0.75),       // Bb2
        mStep(48, 0.8, true),  // C3
        mStep(36, 0.75),       // C2
        mStep(43, 0.7),        // G2
        mStep(41, 0.8, true),  // F2
        mStep(null),
        mStep(39, 0.75),       // Eb2
        mStep(38, 0.7),        // D2
        mStep(43, 0.8, true),  // G2
        mStep(46, 0.75),       // Bb2
      ],
      kick:  [2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0],
      snare: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1],
      hihat: [1, 0, 2, 1, 1, 0, 2, 1, 1, 0, 2, 1, 1, 1, 2, 1],
      perc:  [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 1],
    },
  },
  {
    id: 'lofi-tape',
    code: '04',
    name: 'LO-FI TAPE',
    bpm: 82,
    swing: 42,
    engine: 'supersaw',
    vizMode: 'matrix',
    scale: [51, 53, 54, 56, 58, 61, 63, 65, 68], // Eb minor 9
    params: {
      cutoff: 0.39,
      resonance: 0.22,
      attack: 0.22,
      release: 0.56,
      detune: 0.64,
      delay: 0.32,
      reverb: 0.48,
      drive: 0.44,
    },
    arp: { enabled: false, mode: 'down', octaves: 1 },
    pattern: {
      melody: [
        mStep([51, 54, 58, 61, 65], 4.2, true), // Ebm9
        mStep(null),
        mStep(null),
        mStep(null),
        mStep(null),
        mStep(null),
        mStep([56, 60, 63, 66], 3.2),          // Ab7
        mStep(null),
        mStep(null),
        mStep(null),
        mStep([49, 53, 56, 60, 63], 3.4, true), // Dbmaj9
        mStep(null),
        mStep(null),
        mStep(null),
        mStep([46, 53, 56, 60], 2.0),          // Bb7alt color
        mStep(null),
      ],
      kick:  [2, 0, 0, 0, 0, 0, 0, 1, 0, 0, 2, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
      hihat: [1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 2, 0, 1, 0, 1, 1],
      perc:  [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
    },
  },
  {
    id: 'cyber-pulse',
    code: '05',
    name: 'CYBER PULSE',
    bpm: 134,
    swing: 0,
    engine: 'supersaw',
    vizMode: 'terrain',
    scale: [57, 60, 62, 64, 67, 69, 71, 72, 76], // A minor
    params: {
      cutoff: 0.74,
      resonance: 0.36,
      attack: 0.04,
      release: 0.28,
      detune: 0.72,
      delay: 0.44,
      reverb: 0.40,
      drive: 0.32,
    },
    arp: { enabled: true, mode: 'up', octaves: 2 },
    pattern: {
      melody: [
        mStep(57, 0.8, true), // A3
        mStep(64, 0.75),      // E4
        mStep(69, 0.8),       // A4
        mStep(72, 0.8, true), // C5
        mStep(71, 0.75),      // B4
        mStep(67, 0.8),       // G4
        mStep(64, 0.75),      // E4
        mStep(59, 0.8),       // B3
        mStep(53, 0.8, true), // F3
        mStep(60, 0.75),      // C4
        mStep(65, 0.8),       // F4
        mStep(69, 0.8, true), // A4
        mStep(67, 0.75),      // G4
        mStep(62, 0.8),       // D4
        mStep(59, 0.75),      // B3
        mStep(55, 0.8),       // G3
      ],
      kick:  [2, 0, 0, 1, 0, 0, 2, 0, 0, 0, 2, 0, 1, 0, 0, 0],
      snare: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0],
      hihat: [2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 1, 1, 2],
      perc:  [0, 0, 1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 1, 0],
    },
  },
];

export function clonePattern(pattern) {
  return {
    melody: pattern.melody.map((s) => ({
      active: s.active,
      notes: [...s.notes],
      gate: s.gate,
      accent: s.accent,
    })),
    kick: [...pattern.kick],
    snare: [...pattern.snare],
    hihat: [...pattern.hihat],
    perc: [...pattern.perc],
  };
}

/** Exact swing offset for odd 16th-note steps (shared with offline WAV renderer) */
export function getStepSwingOffset(stepIndex, stepSec, swingPct) {
  return stepIndex % 2 === 1 ? (swingPct / 100) * (stepSec * 0.48) : 0;
}

export class Sequencer {
  constructor(synthEngine) {
    this.synth = synthEngine;
    this.bpm = 118;
    this.swing = 8;

    this.isPlaying = false;
    this.currentStep = 0;
    this.nextNoteTime = 0;
    this.timerId = null;

    this.lookaheadMs = 25;
    this.scheduleAheadSec = 0.11;

    this.presetIndex = 0;
    this.currentScale = FACTORY_PRESETS[0].scale;
    this.pattern = clonePattern(FACTORY_PRESETS[0].pattern);
    this.mutes = {
      melody: false,
      kick: false,
      snare: false,
      hihat: false,
      perc: false,
    };

    // Arpeggiator state
    this.arpEnabled = false;
    this.arpMode = 'up'; // 'up' | 'down' | 'ping' | 'rnd'
    this.arpOctaves = 1; // 1 | 2
    this.arpNotes = [];  // sorted MIDI notes currently held/latched
    this.arpCursor = 0;
    this.arpStandbyTimer = null;
    this.arpNextTime = 0;

    // Frame-accurate visual playhead queue
    this.visualQueue = [];
    this.displayStep = 0;
    this.lastTriggeredNotes = [];
  }

  get stepDurationSec() {
    return 60 / this.bpm / 4; // 16th note
  }

  loadPreset(index) {
    const idx = ((index % FACTORY_PRESETS.length) + FACTORY_PRESETS.length) % FACTORY_PRESETS.length;
    this.presetIndex = idx;
    const preset = FACTORY_PRESETS[idx];

    this.bpm = preset.bpm;
    this.swing = preset.swing;
    this.currentScale = preset.scale;
    this.pattern = clonePattern(preset.pattern);
    this.mutes = { melody: false, kick: false, snare: false, hihat: false, perc: false };

    this.arpEnabled = preset.arp.enabled;
    this.arpMode = preset.arp.mode;
    this.arpOctaves = preset.arp.octaves;
    this.arpCursor = 0;

    this.synth.setEngine(preset.engine);
    this.synth.setBpm(preset.bpm);
    for (const [k, v] of Object.entries(preset.params)) {
      this.synth.setParam(k, v);
    }

    return preset;
  }

  setBpm(bpm) {
    this.bpm = Math.max(50, Math.min(200, Math.round(bpm)));
    this.synth.setBpm(this.bpm);
  }

  setSwing(swing) {
    this.swing = Math.max(0, Math.min(65, Math.round(swing)));
  }

  setArpNotes(midiList) {
    this.arpNotes = [...new Set(midiList)].sort((a, b) => a - b);
    if (this.arpNotes.length === 0) {
      this.arpCursor = 0;
      this._stopStandbyArp();
    } else if (this.arpEnabled && !this.isPlaying) {
      this._startStandbyArp();
    }
  }

  setArpEnabled(enabled) {
    this.arpEnabled = Boolean(enabled);
    if (this.arpEnabled && !this.isPlaying && this.arpNotes.length > 0) {
      this._startStandbyArp();
    } else if (!this.arpEnabled) {
      this._stopStandbyArp();
    }
  }

  _buildArpSequence() {
    if (this.arpNotes.length === 0) return [];
    const base = [...this.arpNotes];
    const pool = this.arpOctaves === 2
      ? [...base, ...base.map((n) => n + 12)]
      : base;

    if (this.arpMode === 'down') {
      return [...pool].reverse();
    }
    if (this.arpMode === 'ping') {
      if (pool.length <= 2) return pool;
      return [...pool, ...pool.slice(1, -1).reverse()];
    }
    return pool;
  }

  _pickNextArpNote() {
    const seq = this._buildArpSequence();
    if (seq.length === 0) return null;
    if (this.arpMode === 'rnd') {
      return seq[Math.floor(Math.random() * seq.length)];
    }
    const note = seq[this.arpCursor % seq.length];
    this.arpCursor = (this.arpCursor + 1) % seq.length;
    return note;
  }

  /** Allows playing the arpeggiator immediately when keys are held even while transport is stopped */
  _startStandbyArp() {
    if (this.arpStandbyTimer || this.isPlaying) return;
    const ctx = this.synth.ensureAudio();
    this.arpNextTime = ctx.currentTime + 0.015;
    this.arpCursor = 0;

    this.arpStandbyTimer = setInterval(() => {
      if (!this.arpEnabled || this.isPlaying || this.arpNotes.length === 0) {
        this._stopStandbyArp();
        return;
      }
      const now = this.synth.ctx.currentTime;
      const stepSec = this.stepDurationSec;
      while (this.arpNextTime < now + this.scheduleAheadSec) {
        const note = this._pickNextArpNote();
        if (note !== null) {
          this.synth.scheduleNote(note, this.arpNextTime, stepSec * 0.72, 0.84);
          this.visualQueue.push({
            step: -1,
            time: this.arpNextTime,
            notes: [note],
          });
        }
        this.arpNextTime += stepSec;
      }
    }, this.lookaheadMs);
  }

  _stopStandbyArp() {
    if (this.arpStandbyTimer) {
      clearInterval(this.arpStandbyTimer);
      this.arpStandbyTimer = null;
    }
  }

  start() {
    if (this.isPlaying) return;
    this._stopStandbyArp();
    const ctx = this.synth.ensureAudio();
    this.isPlaying = true;
    this.currentStep = 0;
    this.arpCursor = 0;
    this.visualQueue = [];
    this.nextNoteTime = ctx.currentTime + 0.035;

    this.timerId = setInterval(() => this._schedulerTick(), this.lookaheadMs);
  }

  stop() {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.visualQueue = [];
    if (this.arpEnabled && this.arpNotes.length > 0) {
      this._startStandbyArp();
    }
  }

  togglePlay() {
    if (this.isPlaying) {
      this.stop();
    } else {
      this.start();
    }
    return this.isPlaying;
  }

  _schedulerTick() {
    if (!this.isPlaying || !this.synth.ctx) return;
    const now = this.synth.ctx.currentTime;

    while (this.nextNoteTime < now + this.scheduleAheadSec) {
      const stepSec = this.stepDurationSec;
      const swingOffset = getStepSwingOffset(this.currentStep, stepSec, this.swing);
      const scheduledTime = this.nextNoteTime + swingOffset;

      this._scheduleStep(this.currentStep, scheduledTime, stepSec);

      this.nextNoteTime += stepSec;
      this.currentStep = (this.currentStep + 1) % 16;
    }
  }

  _scheduleStep(step, time, stepSec) {
    const triggeredNotes = [];

    // 1. Melody OR Live Arpeggiator
    if (!this.mutes.melody) {
      if (this.arpEnabled && this.arpNotes.length > 0) {
        const arpMidi = this._pickNextArpNote();
        if (arpMidi !== null) {
          this.synth.scheduleNote(arpMidi, time, stepSec * 0.78, 0.85);
          triggeredNotes.push(arpMidi);
        }
      } else {
        const m = this.pattern.melody[step];
        if (m && m.active && m.notes.length > 0) {
          const vel = m.accent ? 0.96 : 0.78;
          const dur = Math.max(0.05, stepSec * (m.gate || 0.85));
          // Slightly scale per-note gain for lush multi-note chords
          const chordScale = m.notes.length > 2 ? 0.76 : 1.0;
          for (const midi of m.notes) {
            this.synth.scheduleNote(midi, time, dur, vel * chordScale);
            triggeredNotes.push(midi);
          }
        }
      }
    }

    // 2. 4-Track Synthesized Drums
    const drumTracks = ['kick', 'snare', 'hihat', 'perc'];
    for (const track of drumTracks) {
      if (this.mutes[track]) continue;
      const val = this.pattern[track][step];
      if (val > 0) {
        this.synth.scheduleDrum(track, time, val === 2);
      }
    }

    this.visualQueue.push({ step, time, notes: triggeredNotes });
  }

  /** Called in requestAnimationFrame to synchronize LED playhead & chord HUD */
  pollVisualUpdate() {
    if (!this.synth.ctx) return null;
    const now = this.synth.ctx.currentTime;
    let latest = null;
    while (this.visualQueue.length > 0 && this.visualQueue[0].time <= now + 0.012) {
      latest = this.visualQueue.shift();
    }
    if (latest) {
      if (latest.step >= 0) this.displayStep = latest.step;
      if (latest.notes.length > 0) this.lastTriggeredNotes = latest.notes;
    }
    return latest;
  }

  /** Step editing helpers */
  toggleStep(lane, stepIndex) {
    if (lane === 'melody') {
      const cell = this.pattern.melody[stepIndex];
      cell.active = !cell.active;
      return cell.active;
    }
    const cur = this.pattern[lane][stepIndex];
    const next = cur === 0 ? 1 : 0;
    this.pattern[lane][stepIndex] = next;
    return next > 0;
  }

  cycleDrumAccent(lane, stepIndex) {
    if (lane === 'melody') {
      const cell = this.pattern.melody[stepIndex];
      if (cell.active) cell.accent = !cell.accent;
      return;
    }
    const cur = this.pattern[lane][stepIndex];
    this.pattern[lane][stepIndex] = (cur + 1) % 3; // 0 -> 1 -> 2 (accent) -> 0
  }

  transposeMelodyStep(stepIndex, semitones) {
    const cell = this.pattern.melody[stepIndex];
    cell.active = true;
    cell.notes = cell.notes.map((n) => Math.max(24, Math.min(96, n + semitones)));
    return cell.notes[0];
  }

  writeMelodyStep(stepIndex, midiNote) {
    const cell = this.pattern.melody[stepIndex];
    cell.active = true;
    cell.notes = [midiNote];
    cell.gate = 0.85;
  }

  clearLane(lane) {
    if (lane === 'melody') {
      for (const cell of this.pattern.melody) {
        cell.active = false;
        cell.accent = false;
      }
    } else {
      this.pattern[lane].fill(0);
    }
  }

  randomizeLane(lane) {
    if (lane === 'melody') {
      const scale = this.currentScale || [48, 50, 51, 55, 58, 60, 63, 67];
      for (let i = 0; i < 16; i++) {
        const prob = i % 4 === 0 ? 0.88 : 0.56;
        const on = Math.random() < prob;
        const note = scale[Math.floor(Math.random() * scale.length)];
        this.pattern.melody[i] = {
          active: on,
          notes: [note],
          gate: 0.78,
          accent: on && (i % 4 === 0 || Math.random() < 0.25),
        };
      }
      return;
    }

    if (lane === 'kick') {
      const grooves = [
        [2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0],
        [2, 0, 0, 1, 0, 0, 2, 0, 0, 0, 2, 0, 1, 0, 0, 0],
        [2, 0, 0, 0, 0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0],
      ];
      this.pattern.kick = [...grooves[Math.floor(Math.random() * grooves.length)]];
    } else if (lane === 'snare') {
      this.pattern.snare = Array.from({ length: 16 }, (_, i) => {
        if (i === 4 || i === 12) return 2;
        return Math.random() < 0.14 ? 1 : 0;
      });
    } else if (lane === 'hihat') {
      this.pattern.hihat = Array.from({ length: 16 }, (_, i) => {
        if (i % 4 === 2) return 2;
        if (i % 2 === 0) return Math.random() < 0.85 ? 1 : 0;
        return Math.random() < 0.45 ? 1 : 0;
      });
    } else if (lane === 'perc') {
      this.pattern.perc = Array.from({ length: 16 }, () =>
        Math.random() < 0.24 ? (Math.random() < 0.35 ? 2 : 1) : 0
      );
    }
  }
}

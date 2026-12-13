/**
 * MONOLITH OP-X // Main Hardware Workstation Controller
 * Connects DSP SynthEngine, Lookahead Sequencer, 3D WebGL2 OLED Visualizer, Rotary Encoders & WAV Exporter.
 */

import {
  SynthEngine,
  formatParamValue,
  midiToNoteName,
  detectChordName,
} from './synthEngine.js';
import { Sequencer, FACTORY_PRESETS } from './sequencer.js';
import { OledVisualizer } from './visualizer.js';
import { RotaryKnob } from './knobs.js';
import { LiveWavRecorder, exportFourBarLoopWav } from './wavExport.js';

const ENGINE_LABELS = {
  analog: 'ANALOG',
  fm: 'FM GLASS',
  supersaw: 'SUPERSAW',
  acid: 'ACID 303',
};

const KEYBOARD_MAP = [
  { code: 'KeyA', offset: 0, label: 'A' },
  { code: 'KeyW', offset: 1, label: 'W' },
  { code: 'KeyS', offset: 2, label: 'S' },
  { code: 'KeyE', offset: 3, label: 'E' },
  { code: 'KeyD', offset: 4, label: 'D' },
  { code: 'KeyF', offset: 5, label: 'F' },
  { code: 'KeyT', offset: 6, label: 'T' },
  { code: 'KeyG', offset: 7, label: 'G' },
  { code: 'KeyY', offset: 8, label: 'Y' },
  { code: 'KeyH', offset: 9, label: 'H' },
  { code: 'KeyU', offset: 10, label: 'U' },
  { code: 'KeyJ', offset: 11, label: 'J' },
  { code: 'KeyK', offset: 12, label: 'K' },
  { code: 'KeyO', offset: 13, label: 'O' },
  { code: 'KeyL', offset: 14, label: 'L' },
  { code: 'KeyP', offset: 15, label: 'P' },
  { code: 'Semicolon', offset: 16, label: ';' },
  { code: 'Quote', offset: 17, label: "'" },
];

const KEY_OFFSET_TO_LABEL = new Map(KEYBOARD_MAP.map((k) => [k.offset, k.label]));
const CODE_TO_OFFSET = new Map(KEYBOARD_MAP.map((k) => [k.code, k.offset]));

// 25 keys from C3 (48) to C5 (72) relative offsets 0..24
const IS_BLACK = [
  false, true, false, true, false, false, true, false, true, false, true, false,
];

// ============================================================================
// CORE ENGINE INSTANTIATION
// ============================================================================
const synth = new SynthEngine();
const sequencer = new Sequencer(synth);
const recorder = new LiveWavRecorder(synth);

const oledCanvas = document.getElementById('oled-canvas');
const visualizer = new OledVisualizer(oledCanvas);

// Workstation UI State
const state = {
  selectedLane: 'melody',
  octaveShift: 0, // -2..+2 around base C3 (48)
  overdub: false,
  overdubCursor: 0,
  hold: false,
  heldKeys: new Set(),        // physical keys currently pressed (MIDI)
  latchedNotes: new Set(),    // currently sounding/arpeggiated notes (MIDI)
  keyMapElements: new Map(),  // relative offset (0..24) -> key DOM element
  stepElements: [],
  knobs: {},
  tapTimes: [],
  toastTimer: null,
  lastPlayedStep: -1,
};

// ============================================================================
// DOM REFERENCES
// ============================================================================
const dom = {
  audioLed: document.getElementById('audio-led'),
  presetSelect: document.getElementById('preset-select'),
  btnPresetPrev: document.getElementById('btn-preset-prev'),
  btnPresetNext: document.getElementById('btn-preset-next'),
  btnPlay: document.getElementById('btn-play'),
  playLed: document.getElementById('play-led'),
  playLabel: document.getElementById('play-label'),
  bpmControl: document.getElementById('bpm-control'),
  bpmValue: document.getElementById('bpm-value'),
  swingControl: document.getElementById('swing-control'),
  swingValue: document.getElementById('swing-value'),
  btnTap: document.getElementById('btn-tap'),
  btnRecWav: document.getElementById('btn-rec-wav'),
  recLed: document.getElementById('rec-led'),
  recLabel: document.getElementById('rec-label'),
  recTimer: document.getElementById('rec-timer'),
  btnExportLoop: document.getElementById('btn-export-loop'),
  oledBezel: document.getElementById('oled-bezel'),
  hudEngine: document.getElementById('hud-engine'),
  hudPreset: document.getElementById('hud-preset'),
  hudArp: document.getElementById('hud-arp'),
  hudToast: document.getElementById('hud-toast'),
  hudChord: document.getElementById('hud-chord'),
  hudStep: document.getElementById('hud-step'),
  meterL: document.getElementById('meter-l'),
  meterR: document.getElementById('meter-r'),
  oledFps: document.getElementById('oled-fps'),
  btnFullscreen: document.getElementById('btn-fullscreen-oled'),
  vizTabs: Array.from(document.querySelectorAll('.viz-tab')),
  engineBtns: Array.from(document.querySelectorAll('.engine-btn')),
  btnArpToggle: document.getElementById('btn-arp-toggle'),
  arpModeBtns: Array.from(document.querySelectorAll('#arp-mode-group .seg-btn')),
  btnArpOct: document.getElementById('btn-arp-oct'),
  btnStepRec: document.getElementById('btn-step-rec'),
  btnHold: document.getElementById('btn-hold'),
  laneTabs: Array.from(document.querySelectorAll('.lane-tab')),
  seqHint: document.getElementById('seq-hint'),
  btnLaneMute: document.getElementById('btn-lane-mute'),
  btnLaneRand: document.getElementById('btn-lane-rand'),
  btnLaneClear: document.getElementById('btn-lane-clear'),
  stepGrid: document.getElementById('step-grid'),
  octLeds: Array.from(document.querySelectorAll('#oct-leds span')),
  btnOctDown: document.getElementById('btn-oct-down'),
  btnOctUp: document.getElementById('btn-oct-up'),
  octReadout: document.getElementById('oct-readout'),
  pianoKeys: document.getElementById('piano-keys'),
};

synth.onAudioReady = () => {
  dom.audioLed.classList.add('ready');
};

synth.onBeatPulse = (strength) => {
  visualizer.triggerBeatPulse(strength);
};

function showToast(message, durationMs = 2200) {
  dom.hudToast.textContent = message;
  dom.hudToast.classList.add('show');
  if (state.toastTimer) clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    dom.hudToast.classList.remove('show');
  }, durationMs);
}

// ============================================================================
// 1. ROTARY ENCODERS (8 SYNTH/FX KNOBS + MASTER VOLUME)
// ============================================================================
function initKnobs() {
  const paramList = [
    'cutoff',
    'resonance',
    'attack',
    'release',
    'detune',
    'delay',
    'reverb',
    'drive',
    'master',
  ];

  for (const param of paramList) {
    const host = document.getElementById(`knob-${param}`);
    if (!host) continue;
    state.knobs[param] = new RotaryKnob(host, {
      param,
      label: host.dataset.label,
      value: synth.params[param],
      defaultValue: synth.params[param],
      format: (v) => formatParamValue(param, v),
      onChange: (p, val) => {
        synth.ensureAudio();
        synth.setParam(p, val);
      },
    });
  }
}

// ============================================================================
// 2. PRESETS, ENGINES & VISUALIZER MODES
// ============================================================================
function initPresets() {
  dom.presetSelect.innerHTML = '';
  FACTORY_PRESETS.forEach((preset, idx) => {
    const opt = document.createElement('option');
    opt.value = String(idx);
    opt.textContent = `${preset.code} // ${preset.name}`;
    dom.presetSelect.appendChild(opt);
  });

  dom.presetSelect.addEventListener('change', () => {
    applyPreset(Number(dom.presetSelect.value));
  });

  dom.btnPresetPrev.addEventListener('click', () => {
    applyPreset(sequencer.presetIndex - 1);
  });

  dom.btnPresetNext.addEventListener('click', () => {
    applyPreset(sequencer.presetIndex + 1);
  });
}

function applyPreset(index, silentToast = false) {
  const preset = sequencer.loadPreset(index);
  dom.presetSelect.value = String(sequencer.presetIndex);

  // Sync knobs & default reset points to loaded preset
  for (const [param, val] of Object.entries(preset.params)) {
    const knob = state.knobs[param];
    if (knob) {
      knob.setDefault(val);
      knob.setValue(val, false);
    }
  }

  updateEngineUI(preset.engine);
  setVisualizerMode(preset.vizMode);
  updateClockUI();
  updateArpUI();
  renderStepGrid();
  updateMuteBadges();

  dom.hudPreset.textContent = `${preset.code} ${preset.name}`;
  if (!silentToast) {
    showToast(`LOADED PATCH ${preset.code} // ${preset.name}`);
  }
}

function updateEngineUI(engineName) {
  synth.setEngine(engineName);
  visualizer.setEngine(engineName);
  dom.hudEngine.textContent = ENGINE_LABELS[engineName] || engineName.toUpperCase();
  for (const btn of dom.engineBtns) {
    const active = btn.dataset.engine === engineName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  }
}

function setVisualizerMode(modeName) {
  visualizer.setMode(modeName);
  for (const tab of dom.vizTabs) {
    const active = tab.dataset.viz === modeName;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  }
}

function initEngineAndVizControls() {
  for (const btn of dom.engineBtns) {
    btn.addEventListener('click', () => {
      synth.ensureAudio();
      updateEngineUI(btn.dataset.engine);
      showToast(`ENGINE: ${ENGINE_LABELS[btn.dataset.engine]}`);
    });
  }

  for (const tab of dom.vizTabs) {
    tab.addEventListener('click', () => {
      setVisualizerMode(tab.dataset.viz);
    });
  }

  // Fullscreen OLED Toggle
  dom.btnFullscreen.addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) {
        await dom.oledBezel.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (_) {
      dom.oledBezel.classList.toggle('is-fullscreen');
    }
  });

  document.addEventListener('fullscreenchange', () => {
    const isFs = document.fullscreenElement === dom.oledBezel;
    dom.oledBezel.classList.toggle('is-fullscreen', isFs);
    visualizer.resize();
  });
}

// ============================================================================
// 3. TRANSPORT, DRAGGABLE BPM/SWING, TAP TEMPO & .WAV REC/EXPORT
// ============================================================================
function updateClockUI() {
  dom.bpmValue.textContent = String(sequencer.bpm);
  dom.bpmControl.setAttribute('aria-valuenow', String(sequencer.bpm));
  dom.swingValue.textContent = `${String(sequencer.swing).padStart(2, '0')}%`;
  dom.swingControl.setAttribute('aria-valuenow', String(sequencer.swing));
}

function updatePlayUI() {
  const playing = sequencer.isPlaying;
  dom.btnPlay.classList.toggle('active', playing);
  dom.playLabel.textContent = playing ? 'STOP' : 'PLAY';
  if (!playing) {
    clearPlayheadHighlight();
  }
}

function bindDragSpinbutton(el, getVal, setVal, min, max, pxPerUnit = 3) {
  let dragging = false;
  let startY = 0;
  let startVal = 0;

  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    el.focus();
    el.setPointerCapture(e.pointerId);
    dragging = true;
    startY = e.clientY;
    startVal = getVal();
  });

  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dy = startY - e.clientY;
    const next = Math.max(min, Math.min(max, Math.round(startVal + dy / pxPerUnit)));
    if (next !== getVal()) {
      setVal(next);
      updateClockUI();
    }
  });

  const end = (e) => {
    dragging = false;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);

  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 1 : -1;
      setVal(Math.max(min, Math.min(max, getVal() + delta)));
      updateClockUI();
    },
    { passive: false }
  );

  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      setVal(Math.min(max, getVal() + 1));
      updateClockUI();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setVal(Math.max(min, getVal() - 1));
      updateClockUI();
    }
  });
}

function initTransportAndWav() {
  dom.btnPlay.addEventListener('click', () => {
    synth.ensureAudio();
    sequencer.togglePlay();
    updatePlayUI();
    dom.btnPlay.blur();
  });

  bindDragSpinbutton(
    dom.bpmControl,
    () => sequencer.bpm,
    (v) => sequencer.setBpm(v),
    50,
    200,
    2.5
  );

  bindDragSpinbutton(
    dom.swingControl,
    () => sequencer.swing,
    (v) => sequencer.setSwing(v),
    0,
    65,
    3
  );

  // Tap Tempo
  dom.btnTap.addEventListener('click', () => {
    synth.ensureAudio();
    const now = performance.now();
    if (state.tapTimes.length > 0 && now - state.tapTimes[state.tapTimes.length - 1] > 2000) {
      state.tapTimes = [];
    }
    state.tapTimes.push(now);
    if (state.tapTimes.length > 5) state.tapTimes.shift();

    if (state.tapTimes.length >= 2) {
      let sum = 0;
      for (let i = 1; i < state.tapTimes.length; i++) {
        sum += state.tapTimes[i] - state.tapTimes[i - 1];
      }
      const avgMs = sum / (state.tapTimes.length - 1);
      const bpm = Math.round(60000 / avgMs);
      sequencer.setBpm(bpm);
      updateClockUI();
      showToast(`TAP TEMPO: ${sequencer.bpm} BPM`, 1200);
    }
  });

  // Live PCM .WAV Recorder
  const updateRecButtonUI = () => {
    const rec = recorder.isRecording;
    dom.btnRecWav.classList.toggle('recording', rec);
    dom.recLabel.textContent = rec ? 'STOP .WAV' : 'REC .WAV';
    if (!rec) dom.recTimer.textContent = '00:00';
  };

  recorder.onAutoStop = (res) => {
    updateRecButtonUI();
    if (res) {
      showToast(`AUTO-SAVED WAV · ${res.durationSec.toFixed(1)}s (${res.sizeKb} KB)`, 3000);
    }
  };

  dom.btnRecWav.addEventListener('click', () => {
    synth.ensureAudio();
    if (!recorder.isRecording) {
      recorder.start();
      updateRecButtonUI();
      showToast('RECORDING MASTER STEREO PCM .WAV...', 1800);
    } else {
      const res = recorder.stopAndDownload();
      updateRecButtonUI();
      if (res) {
        showToast(`EXPORTED ${res.durationSec.toFixed(1)}s WAV (${res.sizeKb} KB)`, 3200);
      } else {
        showToast('RECORDING TOO SHORT', 1500);
      }
    }
  });

  // Instant 4-Bar OfflineAudioContext Loop .WAV Export
  dom.btnExportLoop.addEventListener('click', async () => {
    const preset = FACTORY_PRESETS[sequencer.presetIndex];
    dom.btnExportLoop.classList.add('busy');
    dom.btnExportLoop.textContent = 'RENDERING...';
    showToast('RENDERING 4-BAR STUDIO LOOP OFFLINE...', 1800);
    try {
      const res = await exportFourBarLoopWav(synth, sequencer, preset.id);
      showToast(`SAVED 4-BAR WAV · ${res.durationSec.toFixed(1)}s (${res.sizeKb} KB)`, 3200);
    } catch (err) {
      console.error('[MONOLITH OP-X] Offline WAV export error:', err);
      showToast('WAV EXPORT FAILED — CHECK CONSOLE', 2600);
    } finally {
      dom.btnExportLoop.classList.remove('busy');
      dom.btnExportLoop.innerHTML = '<span>4-BAR .WAV</span>';
    }
  });
}

// ============================================================================
// 4. ARPEGGIATOR, OVERDUB & HOLD CONTROLS
// ============================================================================
function updateArpUI() {
  dom.btnArpToggle.classList.toggle('active', sequencer.arpEnabled);
  dom.btnArpOct.textContent = `${sequencer.arpOctaves}X`;
  for (const btn of dom.arpModeBtns) {
    btn.classList.toggle('active', btn.dataset.arpMode === sequencer.arpMode);
  }
  dom.hudArp.textContent = sequencer.arpEnabled
    ? `ARP ${sequencer.arpMode.toUpperCase()} ${sequencer.arpOctaves}X`
    : 'ARP OFF';
}

function initArpAndModes() {
  dom.btnArpToggle.addEventListener('click', () => {
    synth.ensureAudio();
    const next = !sequencer.arpEnabled;
    sequencer.setArpEnabled(next);
    // If turning arp ON while notes are latched, stop static sustained voices so arp plays cleanly
    if (next && state.latchedNotes.size > 0) {
      synth.allNotesOff();
      sequencer.setArpNotes([...state.latchedNotes]);
    } else if (!next && state.latchedNotes.size > 0) {
      // Transition latched notes back to sustained synth chords
      for (const midi of state.latchedNotes) synth.noteOn(midi, 0.8);
    }
    updateArpUI();
  });

  for (const btn of dom.arpModeBtns) {
    btn.addEventListener('click', () => {
      sequencer.arpMode = btn.dataset.arpMode;
      sequencer.arpCursor = 0;
      updateArpUI();
    });
  }

  dom.btnArpOct.addEventListener('click', () => {
    sequencer.arpOctaves = sequencer.arpOctaves === 1 ? 2 : 1;
    updateArpUI();
  });

  dom.btnStepRec.addEventListener('click', () => {
    state.overdub = !state.overdub;
    dom.btnStepRec.classList.toggle('active', state.overdub);
    if (state.overdub) {
      state.overdubCursor = sequencer.isPlaying ? sequencer.displayStep : 0;
      showToast('STEP OVERDUB ARMED — PLAY KEYS TO WRITE MELODY');
    } else {
      showToast('STEP OVERDUB OFF', 1200);
    }
  });

  dom.btnHold.addEventListener('click', () => {
    state.hold = !state.hold;
    dom.btnHold.classList.toggle('active', state.hold);
    if (!state.hold) {
      // Release latched notes that aren't physically held
      for (const midi of [...state.latchedNotes]) {
        if (!state.heldKeys.has(midi)) {
          state.latchedNotes.delete(midi);
          synth.noteOff(midi);
        }
      }
      sequencer.setArpNotes([...state.latchedNotes]);
      refreshKeyboardHighlights();
      updateChordHud();
    }
  });
}

// ============================================================================
// 5. 16-STEP POLYPHONIC SEQUENCER & 4-TRACK DRUM GRID
// ============================================================================
function updateMuteBadges() {
  for (const tab of dom.laneTabs) {
    const lane = tab.dataset.lane;
    tab.classList.toggle('muted', Boolean(sequencer.mutes[lane]));
  }
  dom.btnLaneMute.classList.toggle('active', Boolean(sequencer.mutes[state.selectedLane]));
  dom.btnLaneMute.textContent = sequencer.mutes[state.selectedLane] ? 'UNMUTE' : 'MUTE';
}

function buildStepGridDom() {
  dom.stepGrid.innerHTML = '';
  state.stepElements = [];

  for (let i = 0; i < 16; i++) {
    const cell = document.createElement('div');
    cell.className = `step-cell${Math.floor(i / 4) % 2 === 1 ? ' bar-alt' : ''}`;
    cell.dataset.step = String(i);

    const top = document.createElement('div');
    top.className = 'step-top';

    const num = document.createElement('span');
    num.className = 'step-num';
    num.textContent = String(i + 1).padStart(2, '0');

    const led = document.createElement('span');
    led.className = 'step-led';

    top.appendChild(num);
    top.appendChild(led);

    const pill = document.createElement('div');
    pill.className = 'step-pill';
    pill.textContent = '---';

    const miniDots = document.createElement('div');
    miniDots.className = 'step-mini-dots';
    miniDots.innerHTML =
      '<span class="mini-dot"></span><span class="mini-dot"></span><span class="mini-dot"></span><span class="mini-dot"></span>';

    cell.appendChild(top);
    cell.appendChild(pill);
    cell.appendChild(miniDots);

    // Drag pitch vertically on MELODY pill
    let pillDragging = false;
    let pillMoved = false;
    let pillStartY = 0;
    let accumDelta = 0;

    pill.addEventListener('pointerdown', (e) => {
      if (state.selectedLane !== 'melody' || e.button !== 0) return;
      e.stopPropagation();
      pill.setPointerCapture(e.pointerId);
      pillDragging = true;
      pillMoved = false;
      pillStartY = e.clientY;
      accumDelta = 0;
    });

    pill.addEventListener('pointermove', (e) => {
      if (!pillDragging) return;
      const dy = pillStartY - e.clientY;
      const steps = Math.trunc(dy / 10);
      if (steps !== accumDelta) {
        const diff = steps - accumDelta;
        accumDelta = steps;
        pillMoved = true;
        synth.ensureAudio();
        const newMidi = sequencer.transposeMelodyStep(i, diff);
        if (!sequencer.isPlaying) {
          synth.scheduleNote(newMidi, synth.ctx.currentTime, 0.14, 0.65);
        }
        renderSingleStep(i);
      }
    });

    const endPillDrag = (e) => {
      if (!pillDragging) return;
      pillDragging = false;
      if (pill.hasPointerCapture(e.pointerId)) pill.releasePointerCapture(e.pointerId);
      if (!pillMoved) {
        // Simple tap on pill toggles step cleanly
        handleStepClick(i, e.shiftKey);
      }
    };
    pill.addEventListener('pointerup', endPillDrag);
    pill.addEventListener('pointercancel', endPillDrag);

    // Main cell click
    cell.addEventListener('click', (e) => {
      if (e.target === pill && state.selectedLane === 'melody') return;
      handleStepClick(i, e.shiftKey);
    });

    // Right-click toggles Accent
    cell.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      synth.ensureAudio();
      sequencer.cycleDrumAccent(state.selectedLane, i);
      renderSingleStep(i);
    });

    // Scroll wheel over any Melody step transposes pitch
    cell.addEventListener(
      'wheel',
      (e) => {
        if (state.selectedLane !== 'melody') return;
        e.preventDefault();
        synth.ensureAudio();
        const dir = e.deltaY < 0 ? 1 : -1;
        const newMidi = sequencer.transposeMelodyStep(i, dir);
        if (!sequencer.isPlaying) {
          synth.scheduleNote(newMidi, synth.ctx.currentTime, 0.14, 0.65);
        }
        renderSingleStep(i);
      },
      { passive: false }
    );

    dom.stepGrid.appendChild(cell);
    state.stepElements.push({
      cell,
      pill,
      dots: Array.from(miniDots.querySelectorAll('.mini-dot')),
    });
  }
}

function handleStepClick(stepIndex, isShift) {
  synth.ensureAudio();
  if (isShift) {
    sequencer.cycleDrumAccent(state.selectedLane, stepIndex);
  } else {
    const enabled = sequencer.toggleStep(state.selectedLane, stepIndex);
    // Gentle audition preview when editing while stopped
    if (enabled && !sequencer.isPlaying) {
      const now = synth.ctx.currentTime;
      if (state.selectedLane === 'melody') {
        const notes = sequencer.pattern.melody[stepIndex].notes;
        for (const n of notes) synth.scheduleNote(n, now, 0.18, 0.68);
      } else {
        synth.scheduleDrum(state.selectedLane, now, false);
      }
    }
  }
  renderSingleStep(stepIndex);
}

function renderSingleStep(i) {
  const ref = state.stepElements[i];
  if (!ref) return;
  const lane = state.selectedLane;

  ref.cell.classList.remove(
    'active',
    'accent',
    'lane-melody',
    'lane-kick',
    'lane-snare',
    'lane-hihat',
    'lane-perc'
  );
  ref.cell.classList.add(`lane-${lane}`);

  if (lane === 'melody') {
    const m = sequencer.pattern.melody[i];
    if (m.active) {
      ref.cell.classList.add('active');
      if (m.accent) ref.cell.classList.add('accent');
      const rootStr = midiToNoteName(m.notes[0]);
      ref.pill.textContent = m.notes.length > 1 ? `${rootStr}+` : rootStr;
    } else {
      ref.pill.textContent = '---';
    }
  } else {
    const val = sequencer.pattern[lane][i];
    if (val > 0) {
      ref.cell.classList.add('active');
      if (val === 2) ref.cell.classList.add('accent');
      ref.pill.textContent = val === 2 ? 'ACC' : 'HIT';
    } else {
      ref.pill.textContent = '---';
    }
  }

  // Update 4-track mini drum indicator dots (K, S, H, P)
  const k = sequencer.pattern.kick[i] > 0;
  const s = sequencer.pattern.snare[i] > 0;
  const h = sequencer.pattern.hihat[i] > 0;
  const p = sequencer.pattern.perc[i] > 0;
  ref.dots[0].className = `mini-dot${k ? ' on-k' : ''}`;
  ref.dots[1].className = `mini-dot${s ? ' on-s' : ''}`;
  ref.dots[2].className = `mini-dot${h ? ' on-h' : ''}`;
  ref.dots[3].className = `mini-dot${p ? ' on-p' : ''}`;
}

function renderStepGrid() {
  for (let i = 0; i < 16; i++) {
    renderSingleStep(i);
  }
}

function clearPlayheadHighlight() {
  for (const ref of state.stepElements) {
    ref.cell.classList.remove('playing');
  }
  state.lastPlayedStep = -1;
}

function highlightPlayheadStep(step) {
  if (step === state.lastPlayedStep) return;
  if (state.lastPlayedStep >= 0 && state.stepElements[state.lastPlayedStep]) {
    state.stepElements[state.lastPlayedStep].cell.classList.remove('playing');
  }
  if (step >= 0 && state.stepElements[step]) {
    state.stepElements[step].cell.classList.add('playing');
  }
  state.lastPlayedStep = step;
  dom.hudStep.textContent = `${String(step + 1).padStart(2, '0')}/16`;
}

function initSequencerControls() {
  buildStepGridDom();

  for (const tab of dom.laneTabs) {
    tab.addEventListener('click', () => {
      state.selectedLane = tab.dataset.lane;
      for (const t of dom.laneTabs) {
        const isSel = t.dataset.lane === state.selectedLane;
        t.classList.toggle('active', isSel);
        t.setAttribute('aria-selected', String(isSel));
      }
      dom.seqHint.textContent =
        state.selectedLane === 'melody'
          ? 'CLICK TO TOGGLE · DRAG OR SCROLL PITCH PILL TO TRANSPOSE · RIGHT-CLICK ACCENT'
          : 'CLICK TO TOGGLE HIT · RIGHT-CLICK OR SHIFT+CLICK FOR ACCENT';
      updateMuteBadges();
      renderStepGrid();
    });
  }

  dom.btnLaneMute.addEventListener('click', () => {
    const lane = state.selectedLane;
    sequencer.mutes[lane] = !sequencer.mutes[lane];
    updateMuteBadges();
    showToast(`${lane.toUpperCase()} ${sequencer.mutes[lane] ? 'MUTED' : 'ACTIVE'}`, 1200);
  });

  dom.btnLaneRand.addEventListener('click', () => {
    synth.ensureAudio();
    sequencer.randomizeLane(state.selectedLane);
    renderStepGrid();
    showToast(`GENERATED NEW ${state.selectedLane.toUpperCase()} PATTERN`, 1400);
  });

  dom.btnLaneClear.addEventListener('click', () => {
    sequencer.clearLane(state.selectedLane);
    renderStepGrid();
    showToast(`CLEARED ${state.selectedLane.toUpperCase()} LANE`, 1200);
  });
}

// ============================================================================
// 6. BOTTOM TACTILE 2-OCTAVE KEYBOARD (MOUSE GLISSANDO + TOUCH + QWERTY)
// ============================================================================
function baseMidi() {
  return 48 + state.octaveShift * 12; // C3 default
}

function updateOctaveUI() {
  dom.octReadout.textContent = state.octaveShift > 0 ? `+${state.octaveShift}` : String(state.octaveShift);
  for (const led of dom.octLeds) {
    led.classList.toggle('active', Number(led.dataset.oct) === state.octaveShift);
  }
  // Refresh printed note labels on keys
  const root = baseMidi();
  for (const [offset, el] of state.keyMapElements.entries()) {
    const noteEl = el.querySelector('.key-note');
    if (noteEl) noteEl.textContent = midiToNoteName(root + offset);
  }
}

function shiftOctave(delta) {
  const next = Math.max(-2, Math.min(2, state.octaveShift + delta));
  if (next === state.octaveShift) return;
  // Release currently sounding non-latched notes to avoid stuck pitches across octave change
  if (!state.hold) {
    synth.allNotesOff();
    state.heldKeys.clear();
    state.latchedNotes.clear();
    sequencer.setArpNotes([]);
  }
  state.octaveShift = next;
  updateOctaveUI();
  refreshKeyboardHighlights();
  showToast(`KEYBOARD OCTAVE ${next >= 0 ? '+' + next : next}`, 1000);
}

function updateChordHud(overrideNotes = null) {
  const list = overrideNotes || [...state.latchedNotes];
  if (list.length > 0) {
    dom.hudChord.textContent = detectChordName(list);
  } else if (sequencer.isPlaying && sequencer.lastTriggeredNotes.length > 0) {
    dom.hudChord.textContent = detectChordName(sequencer.lastTriggeredNotes);
  } else {
    dom.hudChord.textContent = 'READY — PLAY KEYS OR PRESS SPACE';
  }
}

function refreshKeyboardHighlights() {
  const root = baseMidi();
  for (const [offset, el] of state.keyMapElements.entries()) {
    const midi = root + offset;
    const isLit = state.heldKeys.has(midi) || state.latchedNotes.has(midi);
    el.classList.toggle('active', isLit);
  }
}

function pressNote(midi) {
  synth.ensureAudio();

  // In HOLD mode, if user releases all keys and starts a fresh chord, clear previous latch
  if (state.hold && state.heldKeys.size === 0 && state.latchedNotes.size > 0) {
    synth.allNotesOff();
    state.latchedNotes.clear();
  }

  const wasAlreadyActive = state.latchedNotes.has(midi);
  state.heldKeys.add(midi);
  state.latchedNotes.add(midi);

  // Live Step Overdub into Melody Lane
  if (state.overdub) {
    const targetStep = sequencer.isPlaying ? sequencer.displayStep : state.overdubCursor;
    sequencer.writeMelodyStep(targetStep, midi);
    renderSingleStep(targetStep);
    if (!sequencer.isPlaying) {
      state.overdubCursor = (state.overdubCursor + 1) % 16;
    }
  }

  if (sequencer.arpEnabled) {
    sequencer.setArpNotes([...state.latchedNotes]);
  } else if (!wasAlreadyActive) {
    synth.noteOn(midi, 0.86);
  }

  refreshKeyboardHighlights();
  updateChordHud();
}

function releaseNote(midi) {
  state.heldKeys.delete(midi);
  if (!state.hold) {
    state.latchedNotes.delete(midi);
    if (sequencer.arpEnabled) {
      sequencer.setArpNotes([...state.latchedNotes]);
    } else {
      synth.noteOff(midi);
    }
  }
  refreshKeyboardHighlights();
  updateChordHud();
}

function initKeyboard() {
  dom.pianoKeys.innerHTML = '';
  state.keyMapElements.clear();

  // Build 15 white keys (C3..C5) first, then position 10 black keys over them
  let whiteCount = 0;
  const blackSpecs = [];

  for (let offset = 0; offset <= 24; offset++) {
    const isBlack = IS_BLACK[offset % 12];
    const bindLabel = KEY_OFFSET_TO_LABEL.get(offset) || '';
    const noteName = midiToNoteName(baseMidi() + offset);

    if (!isBlack) {
      const keyEl = document.createElement('div');
      keyEl.className = 'piano-key-white';
      keyEl.dataset.offset = String(offset);
      keyEl.innerHTML = `<span class="key-bind">${bindLabel}</span><span class="key-note">${noteName}</span>`;
      dom.pianoKeys.appendChild(keyEl);
      state.keyMapElements.set(offset, keyEl);
      whiteCount++;
    } else {
      blackSpecs.push({ offset, bindLabel, noteName, leftWhiteIdx: whiteCount - 1 });
    }
  }

  for (const spec of blackSpecs) {
    const keyEl = document.createElement('div');
    keyEl.className = 'piano-key-black';
    keyEl.dataset.offset = String(spec.offset);
    // Centered precisely on the seam between adjacent white keys
    const leftPct = ((spec.leftWhiteIdx + 0.68) / 15) * 100;
    keyEl.style.left = `${leftPct.toFixed(4)}%`;
    keyEl.innerHTML = `<span class="key-bind">${spec.bindLabel}</span><span class="key-note">${spec.noteName}</span>`;
    dom.pianoKeys.appendChild(keyEl);
    state.keyMapElements.set(spec.offset, keyEl);
  }

  // Smooth Pointer Click + Glissando Drag across Keys (Mouse + Touch)
  let pointerDown = false;
  let activePointerMidi = null;

  const keyElementAt = (clientX, clientY) => {
    const el = document.elementFromPoint(clientX, clientY);
    if (!el) return null;
    return el.closest('.piano-key-black, .piano-key-white');
  };

  dom.pianoKeys.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const keyEl = e.target.closest('.piano-key-black, .piano-key-white');
    if (!keyEl) return;
    e.preventDefault();
    dom.pianoKeys.setPointerCapture(e.pointerId);
    pointerDown = true;
    const midi = baseMidi() + Number(keyEl.dataset.offset);
    activePointerMidi = midi;
    pressNote(midi);
  });

  dom.pianoKeys.addEventListener('pointermove', (e) => {
    if (!pointerDown) return;
    const keyEl = keyElementAt(e.clientX, e.clientY);
    const nextMidi = keyEl ? baseMidi() + Number(keyEl.dataset.offset) : null;
    if (nextMidi !== activePointerMidi) {
      if (activePointerMidi !== null) releaseNote(activePointerMidi);
      activePointerMidi = nextMidi;
      if (nextMidi !== null) pressNote(nextMidi);
    }
  });

  const endPointer = (e) => {
    if (!pointerDown) return;
    pointerDown = false;
    if (activePointerMidi !== null) {
      releaseNote(activePointerMidi);
      activePointerMidi = null;
    }
    if (dom.pianoKeys.hasPointerCapture(e.pointerId)) {
      dom.pianoKeys.releasePointerCapture(e.pointerId);
    }
  };
  dom.pianoKeys.addEventListener('pointerup', endPointer);
  dom.pianoKeys.addEventListener('pointercancel', endPointer);

  // Octave buttons
  dom.btnOctDown.addEventListener('click', () => shiftOctave(-1));
  dom.btnOctUp.addEventListener('click', () => shiftOctave(1));

  // Computer QWERTY Keyboard Playback + Shortcuts
  const activeKeyCodes = new Map(); // KeyboardEvent.code -> triggered MIDI

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (e.repeat) return;
      synth.ensureAudio();
      sequencer.togglePlay();
      updatePlayUI();
      return;
    }

    if (e.code === 'KeyZ' && !e.repeat) {
      e.preventDefault();
      shiftOctave(-1);
      return;
    }
    if (e.code === 'KeyX' && !e.repeat) {
      e.preventDefault();
      shiftOctave(1);
      return;
    }

    const offset = CODE_TO_OFFSET.get(e.code);
    if (offset !== undefined && !e.repeat && !activeKeyCodes.has(e.code)) {
      e.preventDefault();
      const midi = baseMidi() + offset;
      activeKeyCodes.set(e.code, midi);
      pressNote(midi);
    }
  });

  window.addEventListener('keyup', (e) => {
    const midi = activeKeyCodes.get(e.code);
    if (midi !== undefined) {
      activeKeyCodes.delete(e.code);
      releaseNote(midi);
    }
  });

  window.addEventListener('blur', () => {
    activeKeyCodes.clear();
    if (!state.hold) {
      state.heldKeys.clear();
      state.latchedNotes.clear();
      synth.allNotesOff();
      sequencer.setArpNotes([]);
      refreshKeyboardHighlights();
    }
  });
}

// ============================================================================
// 7. 60 FPS VISUALIZER, PLAYHEAD LED & TELEMETRY LOOP
// ============================================================================
let frameCount = 0;
let lastFpsStamp = performance.now();
let lastVizRender = 0;

function animationLoop(now) {
  requestAnimationFrame(animationLoop);
  if (document.hidden) return;

  // Adaptive OLED frame cap: 24 FPS when playing/active, 6 FPS when idle (near-zero iGPU load)
  const active = sequencer.isPlaying || recorder.isRecording || state.heldKeys.size > 0 || state.latchedNotes.size > 0;
  const minInterval = active ? (1000 / 24) : (1000 / 6);
  if (now - lastVizRender < minInterval) return;
  lastVizRender = now;

  // 1. Render 3D WebGL2 OLED Shader
  const telem = visualizer.render(synth);

  // 2. Sync Sequencer LED Playhead & Active Chord HUD
  const stepEvt = sequencer.pollVisualUpdate();
  if (stepEvt) {
    if (stepEvt.step >= 0 && sequencer.isPlaying) {
      highlightPlayheadStep(stepEvt.step);
    }
    if (stepEvt.notes.length > 0 && state.latchedNotes.size === 0) {
      updateChordHud(stepEvt.notes);
    }
  }

  // 3. Stereo L/R RMS Meters
  dom.meterL.style.width = `${Math.min(100, Math.round(telem.rmsL * 100))}%`;
  dom.meterR.style.width = `${Math.min(100, Math.round(telem.rmsR * 100))}%`;

  // 4. Live WAV Recording Timer
  if (recorder.isRecording) {
    const sec = recorder.getElapsedSeconds();
    const mins = Math.floor(sec / 60);
    const rem = Math.floor(sec % 60);
    dom.recTimer.textContent = `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  // 5. OLED FPS Telemetry Badge
  frameCount++;
  if (now - lastFpsStamp >= 1000) {
    const fps = Math.round((frameCount * 1000) / (now - lastFpsStamp));
    const backend = visualizer.isWebGL2 ? 'WEBGL2' : '2D';
    dom.oledFps.textContent = `${fps} FPS // ${backend} // FFT 512`;
    frameCount = 0;
    lastFpsStamp = now;
  }
}

// ============================================================================
// BOOT SEQUENCE
// ============================================================================
function boot() {
  initKnobs();
  initPresets();
  initEngineAndVizControls();
  initTransportAndWav();
  initArpAndModes();
  initSequencerControls();
  initKeyboard();

  // Load Preset 01 (SHIBUYA NIGHT) silently on startup
  applyPreset(0, true);
  updateOctaveUI();
  updatePlayUI();

  window.addEventListener('resize', () => visualizer.resize());
  requestAnimationFrame(animationLoop);
}

boot();

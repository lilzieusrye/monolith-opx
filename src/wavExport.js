/**
 * MONOLITH OP-X // Real 16-bit Signed PCM Stereo .WAV Recorder & 4-Bar Offline Renderer
 * Works reliably everywhere with zero external libraries or AudioWorklet CORS pitfalls.
 */

import { buildMasterGraph, spawnSynthVoice, triggerDrumSynth } from './synthEngine.js';
import { getStepSwingOffset } from './sequencer.js';

/** Encodes stereo Float32Array channels into a standard 44-byte header 16-bit PCM WAV Blob */
export function encodeStereoWav(leftChannel, rightChannel, sampleRate) {
  const numFrames = Math.min(leftChannel.length, rightChannel.length);
  const numChannels = 2;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataBytes = numFrames * blockAlign;

  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true);  // AudioFormat 1 = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, leftChannel[i]));
    const r = Math.max(-1, Math.min(1, rightChannel[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function triggerWavDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function formatTimestampSlug() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

/**
 * Live Master PCM Tape Recorder using stereo ScriptProcessorNode tap
 * Connected through a muted sink gain (0.0) so browsers reliably pull PCM frames without double-monitoring.
 */
export class LiveWavRecorder {
  constructor(synthEngine) {
    this.synth = synthEngine;
    this.isRecording = false;
    this.processor = null;
    this.silentSink = null;
    this.leftChunks = [];
    this.rightChunks = [];
    this.totalSamples = 0;
    this.sampleRate = 44100;
    this.startPerfMs = 0;
    this.maxDurationSec = 180;
    this.onAutoStop = null;
  }

  _ensureTap() {
    const ctx = this.synth.ensureAudio();
    this.sampleRate = ctx.sampleRate;
    if (this.processor) return;

    const masterOut = this.synth.getMasterOutputNode();
    // ScriptProcessorNode works cleanly across file://, http://, and https:// without worklet module issues
    const proc = ctx.createScriptProcessor(4096, 2, 2);
    const sink = ctx.createGain();
    sink.gain.value = 0;

    proc.onaudioprocess = (ev) => {
      if (!this.isRecording) return;
      const inL = ev.inputBuffer.getChannelData(0);
      const inR = ev.inputBuffer.numberOfChannels > 1
        ? ev.inputBuffer.getChannelData(1)
        : inL;

      this.leftChunks.push(new Float32Array(inL));
      this.rightChunks.push(new Float32Array(inR));
      this.totalSamples += inL.length;

      if (this.totalSamples / this.sampleRate >= this.maxDurationSec) {
        const result = this.stopAndDownload();
        if (this.onAutoStop) this.onAutoStop(result);
      }
    };

    masterOut.connect(proc);
    proc.connect(sink);
    sink.connect(ctx.destination);

    this.processor = proc;
    this.silentSink = sink;
  }

  start() {
    this._ensureTap();
    this.leftChunks = [];
    this.rightChunks = [];
    this.totalSamples = 0;
    this.startPerfMs = performance.now();
    this.isRecording = true;
  }

  getElapsedSeconds() {
    if (!this.isRecording) return 0;
    return (performance.now() - this.startPerfMs) / 1000;
  }

  stopAndDownload(prefix = 'monolith-opx-live') {
    if (!this.isRecording) return null;
    this.isRecording = false;

    const total = this.totalSamples;
    if (total === 0) return null;

    const mergedL = new Float32Array(total);
    const mergedR = new Float32Array(total);
    let offset = 0;
    for (let i = 0; i < this.leftChunks.length; i++) {
      mergedL.set(this.leftChunks[i], offset);
      mergedR.set(this.rightChunks[i], offset);
      offset += this.leftChunks[i].length;
    }

    this.leftChunks = [];
    this.rightChunks = [];
    this.totalSamples = 0;

    const blob = encodeStereoWav(mergedL, mergedR, this.sampleRate);
    const filename = `${prefix}-${formatTimestampSlug()}.wav`;
    triggerWavDownload(blob, filename);

    return {
      filename,
      durationSec: total / this.sampleRate,
      sizeKb: Math.round(blob.size / 1024),
    };
  }
}

/**
 * Instant 4-Bar (64-step) OfflineAudioContext Loop Renderer
 * Renders exact current synth engine, knob positions, FX chain, pattern, mutes, and swing to 16-bit PCM WAV!
 */
export async function exportFourBarLoopWav(synthEngine, sequencer, presetSlug = 'session') {
  const sampleRate = 44100;
  const bars = 4;
  const totalSteps = bars * 16;
  const stepSec = 60 / sequencer.bpm / 4;
  const loopSec = totalSteps * stepSec;
  const tailSec = 1.85; // Allow reverb & ping-pong tape delay tail to breathe cleanly
  const totalFrames = Math.ceil((loopSec + tailSec) * sampleRate);

  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const offlineCtx = new OfflineCtx(2, totalFrames, sampleRate);

  const paramsCopy = { ...synthEngine.params };
  const graph = buildMasterGraph(offlineCtx, paramsCopy, sequencer.bpm, offlineCtx.destination);

  const startOffset = 0.04;
  const drumTracks = ['kick', 'snare', 'hihat', 'perc'];

  for (let s = 0; s < totalSteps; s++) {
    const stepIdx = s % 16;
    const baseTime = startOffset + s * stepSec;
    const swingOffset = getStepSwingOffset(stepIdx, stepSec, sequencer.swing);
    const t = baseTime + swingOffset;

    if (!sequencer.mutes.melody) {
      const m = sequencer.pattern.melody[stepIdx];
      if (m && m.active && m.notes.length > 0) {
        const vel = m.accent ? 0.96 : 0.78;
        const dur = Math.max(0.05, stepSec * (m.gate || 0.85));
        const chordScale = m.notes.length > 2 ? 0.76 : 1.0;
        for (const midi of m.notes) {
          spawnSynthVoice(offlineCtx, graph.synthInput, midi, t, dur, vel * chordScale, paramsCopy);
        }
      }
    }

    for (const track of drumTracks) {
      if (sequencer.mutes[track]) continue;
      const val = sequencer.pattern[track][stepIdx];
      if (val > 0) {
        triggerDrumSynth(offlineCtx, graph.drumInput, graph.noiseBuffer, track, t, val === 2);
      }
    }
  }

  const rendered = await offlineCtx.startRendering();
  const left = rendered.getChannelData(0);
  const right = rendered.numberOfChannels > 1 ? rendered.getChannelData(1) : left;

  const blob = encodeStereoWav(left, right, sampleRate);
  const cleanSlug = String(presetSlug).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  const filename = `monolith-opx-${cleanSlug}-4bar-${sequencer.bpm}bpm.wav`;
  triggerWavDownload(blob, filename);

  return {
    filename,
    durationSec: loopSec + tailSec,
    sizeKb: Math.round(blob.size / 1024),
  };
}

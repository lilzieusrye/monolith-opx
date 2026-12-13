# MONOLITH OP-X // Hardware Synth & 3D Audio Lab

> **[▶ Launch Live Demo](https://lilzieusrye.github.io/monolith-opx/)** · **[More Projects](https://lilzieusrye.github.io/)**

![monolith-opx preview](./preview.jpg)


An obsessively tactile, Dieter Rams Braun × Teenage Engineering OP-1 inspired hardware synthesizer, 4-track drum machine, 16-step polyphonic sequencer, real-time 3D WebGL2 OLED FFT visualizer, and 16-bit stereo `.WAV` exporter — built with **pure Web Audio API + WebGL2** and zero external JS dependencies.

## Features

- **4 Distinct Polyphonic Synth Engines (8 Voices, Click-Free Voice Stealing)**
  - `ANALOG` — Detuned dual sawtooth oscillators + triangle sub-oscillator & resonant filter envelope
  - `FM GLASS` — 2-operator harmonic bell / electric piano synthesis with shimmer overtone decay
  - `SUPERSAW` — 5-oscillator stereo-panned chorus lead & lush pad engine
  - `ACID 303` — Punchy saw + square sub through cascaded high-Q resonant lowpass filter & envelope mod
- **4-Track Pure-Synthesis Drum Machine** (`KICK`, `SNARE`, `HI-HAT`, `PERC`) — 100% synthesized in Web Audio API with zero external sample files.
- **Studio Master FX Bus** — Analog soft-clip Tape Drive (`WaveShaperNode`), BPM-synced Stereo Ping-Pong Tape Delay, Procedural Algorithmic Stereo Hall Reverb (`ConvolverNode`), and Master Compressor/Limiter.
- **16-Step Polyphonic Sequencer & Arpeggiator** — Jitter-free Chris Wilson lookahead Web Audio clock (`25ms` / `100ms`), live Swing (`0–65%`), Tap Tempo, per-lane Mute/Clear/Musical Randomizer, live `OVERDUB` step recording, `HOLD` chord latch, and 4-mode Arpeggiator (`UP`, `DOWN`, `PING`, `RND`, `1X`/`2X`).
- **4 Real-Time 3D WebGL2 (`#version 300 es`) OLED Visualizer Modes**
  - `TERRAIN` — 3D perspective scrolling neon-phosphor frequency topography
  - `LISSAJOUS` — Glowing 3D harmonic oscilloscope ribbons over a calibrated Braun reticle
  - `FERRO` — 3D raymarched SDF magnetic ferrofluid sculpture pulsing to bass & kick transients
  - `MATRIX` — Precision 32-band segmented LED spectrum + peak-hold caps + dual-trace oscilloscope
- **16-Bit Stereo PCM `.WAV` Recorder & Instant 4-Bar Exporter**
  - `REC .WAV` — Records live master output in real time with pulsing LED & timer, then downloads a standard `.wav` file.
  - `4-BAR .WAV` — Instantly renders the current 4-bar pattern, synth patch, swing, and FX offline via `OfflineAudioContext` into a studio-quality `.wav` loop.

## Factory Presets

| Patch | Name | BPM | Engine | Character |
| :--- | :--- | :---: | :--- | :--- |
| `01` | **SHIBUYA NIGHT** | 118 | `ANALOG` | Nocturnal D-minor synthwave bass/arp + punchy 4×4 kit |
| `02` | **BRAUN AMBIENT** | 86 | `FM GLASS` | Warm crystalline Fmaj9/Dm9 chords + minimal glitch hats |
| `03` | **ACID 303 LAB** | 128 | `ACID 303` | Squelchy resonant C-minor acid bassline + driving techno kit |
| `04` | **LO-FI TAPE** | 82 | `SUPERSAW` | Swung (42%) dusty neo-soul chords + warm tape drive |
| `05` | **CYBER PULSE** | 134 | `SUPERSAW` | High-energy A-minor arpeggio + crisp electro breakbeat |

## Hardware Controls & Keyboard Map

| Input | Action |
| :--- | :--- |
| `Space` | Play / Stop Sequencer |
| `A W S E D F T G Y H U J K O L P ; '` | Play 2-Octave Chromatic Keyboard (mouse click & glissando drag also supported) |
| `Z` / `X` | Shift Keyboard Octave Down / Up (`-2` to `+2`) |
| **Rotary Knobs** | Vertical drag (`Shift` for fine precision), mousewheel scroll, double-click to reset |
| **Sequencer Steps** | Click to toggle · Scroll or vertically drag Pitch Pill (`MELODY`) to transpose · Right-click or `Shift+Click` for Accent |
| **BPM / SWING Readouts** | Drag vertically, scroll wheel, or use Arrow keys |

## Running Locally & GitHub Pages

Zero build step — uses relative paths and native ES Modules:

```bash
cd monolith-opx
python3 -m http.server 8080
```

Then open `http://localhost:8080` in any modern Chromium, Firefox, or Safari browser. Deploy directly to **GitHub Pages** from the repository root with zero configuration.

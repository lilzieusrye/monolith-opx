/**
 * MONOLITH OP-X // Real-Time WebGL2 (#version 300 es) 3D OLED Shader Visualizer
 * 4 audio-reactive shader modes + organic idle breathing + CPU peak-hold telemetry.
 */

const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;

const vec2 POS[6] = vec2[6](
  vec2(-1.0, -1.0),
  vec2( 1.0, -1.0),
  vec2(-1.0,  1.0),
  vec2(-1.0,  1.0),
  vec2( 1.0, -1.0),
  vec2( 1.0,  1.0)
);

out vec2 vUv;

void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

/**
 * MODE 1: TERRAIN FFT — 3D Perspective Scrolling Topographic Frequency Ridges
 */
const FRAG_TERRAIN = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform float uBass;
uniform float uMid;
uniform float uHigh;
uniform float uRms;
uniform float uBeat;
uniform vec3 uAccent;
uniform sampler2D uAudioTex;

float sampleFft(float x) {
  return texture(uAudioTex, vec2(clamp(x, 0.01, 0.99), 0.1667)).r;
}

float terrainHeight(float x, float z) {
  float radial = abs(x) * 0.42;
  float fftIdx = clamp(radial * 0.85 + 0.04, 0.02, 0.94);
  float spec = sampleFft(fftIdx);

  float scroll = z * 1.4 - uTime * (1.35 + uBass * 0.85);
  float wave1 = sin(x * 2.1 + scroll) * cos(z * 1.65 - uTime * 0.65);
  float wave2 = sin(x * 4.4 - z * 2.1 + uTime * 1.1) * 0.35;
  float centerBoost = exp(-x * x * 0.32);

  float h = (0.14 + spec * (0.78 + uBeat * 0.25)) * (0.45 + centerBoost * 0.85);
  h += (wave1 * 0.13 + wave2 * 0.07) * (0.45 + spec * 0.9 + uMid * 0.4);
  return max(0.0, h);
}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

  // Deep OLED void with atmospheric horizon bloom
  vec3 col = vec3(0.032, 0.038, 0.048);
  float horizonGlow = exp(-abs(uv.y - 0.62) * 7.5);
  col += mix(vec3(0.0, 0.22, 0.55), uAccent, 0.48) * horizonGlow * (0.22 + uBass * 0.35);

  // Subtle upper sky telemetry stars/grid
  float skyGridX = smoothstep(0.975, 1.0, cos(uv.x * 95.0));
  float skyGridY = smoothstep(0.975, 1.0, cos(uv.y * 55.0));
  col += vec3(0.05, 0.08, 0.12) * max(skyGridX, skyGridY) * 0.35 * smoothstep(0.4, 0.95, uv.y);

  // Perspective 22-slice painter's algorithm from far to near
  const int SLICES = 22;
  for (int i = 0; i < SLICES; i++) {
    float fi = float(i) / float(SLICES - 1); // 0 = far, 1 = near
    float depth = mix(6.2, 1.15, fi);
    float persp = 1.65 / depth;

    float baseY = mix(0.60, 0.10, pow(fi, 1.12));
    float worldX = p.x * depth * 0.92;
    float h = terrainHeight(worldX, depth);
    float ridgeY = baseY + h * persp * 0.42;

    // Occlude deeper layers beneath this ridge
    if (uv.y < ridgeY) {
      float fillGrad = clamp((ridgeY - uv.y) * 5.2, 0.0, 1.0);
      vec3 bodyCol = mix(vec3(0.055, 0.068, 0.095), vec3(0.025, 0.030, 0.042), fillGrad);
      // Perspective vertical meridian ribs on the dark slope
      float ribFreq = 2.6;
      float ribDist = abs(fract(worldX * ribFreq + 0.5) - 0.5) / ribFreq;
      float ribLine = smoothstep(0.028 * depth * 0.35, 0.0, ribDist);
      bodyCol += mix(vec3(0.0, 0.36, 0.85), uAccent, h) * ribLine * 0.22 * (1.0 - fillGrad * 0.7);
      col = bodyCol;
    }

    // Crisp luminous phosphor ridge line
    float distToRidge = abs(uv.y - ridgeY);
    float thickness = mix(0.0022, 0.0042, fi);
    float core = smoothstep(thickness, 0.0, distToRidge);
    float glow = exp(-distToRidge * mix(165.0, 75.0, fi));

    vec3 lowCol = vec3(0.0, 0.46, 1.0);     // Signal Cobalt
    vec3 midCol = vec3(0.0, 0.86, 0.62);    // Studio Mint
    vec3 highCol = vec3(1.0, 0.30, 0.05);   // Braun Vermilion
    vec3 ridgeCol = mix(lowCol, midCol, smoothstep(0.12, 0.45, h));
    ridgeCol = mix(ridgeCol, highCol, smoothstep(0.42, 0.82, h));
    ridgeCol = mix(ridgeCol, uAccent, 0.2);

    float depthFade = mix(0.32, 1.0, fi);
    col += ridgeCol * glow * (0.28 + uRms * 0.35) * depthFade;
    col = mix(col, ridgeCol * 1.35 + vec3(0.25), core * depthFade);
  }

  // Subtle OLED scanline + corner vignette
  float scan = 0.96 + 0.04 * sin(gl_FragCoord.y * 2.2);
  float vig = smoothstep(1.18, 0.35, length(uv - 0.5) * 1.35);
  col *= scan * mix(0.65, 1.0, vig);

  fragColor = vec4(col, 1.0);
}
`;

/**
 * MODE 2: LISSAJOUS 3D — Glowing 3D Harmonic Phosphor Oscilloscope Ribbons
 */
const FRAG_LISSAJOUS = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform float uBass;
uniform float uMid;
uniform float uHigh;
uniform float uRms;
uniform float uBeat;
uniform vec3 uAccent;
uniform sampler2D uAudioTex;

float sampleWave(float x) {
  return (texture(uAudioTex, vec2(clamp(x, 0.01, 0.99), 0.5)).r - 0.5) * 2.0;
}

float sampleFft(float x) {
  return texture(uAudioTex, vec2(clamp(x, 0.01, 0.99), 0.1667)).r;
}

float distSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(0.00001, dot(ba, ba)), 0.0, 1.0);
  return length(pa - ba * h);
}

vec2 project3D(vec3 v, float rotY, float rotX) {
  float cy = cos(rotY);
  float sy = sin(rotY);
  float cx = cos(rotX);
  float sx = sin(rotX);

  vec3 r1 = vec3(v.x * cy - v.z * sy, v.y, v.x * sy + v.z * cy);
  vec3 r2 = vec3(r1.x, r1.y * cx - r1.z * sx, r1.y * sx + r1.z * cx);

  float persp = 1.65 / (2.55 - r2.z * 0.65);
  return r2.xy * persp;
}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.0;

  vec3 col = vec3(0.032, 0.038, 0.048);

  // Calibrated Braun Oscilloscope Graticule
  float r = length(p);
  float ring1 = smoothstep(0.007, 0.0, abs(r - 0.52));
  float ring2 = smoothstep(0.007, 0.0, abs(r - 0.86));
  float crossX = smoothstep(0.0045, 0.0, abs(p.y)) * step(abs(p.x), 0.92);
  float crossY = smoothstep(0.0045, 0.0, abs(p.x)) * step(abs(p.y), 0.92);
  float ticksX = smoothstep(0.005, 0.0, abs(p.y)) * smoothstep(0.92, 1.0, cos(p.x * 36.0)) * step(abs(p.x), 0.9);
  vec3 gridCol = vec3(0.11, 0.16, 0.22);
  col += gridCol * (ring1 * 0.45 + ring2 * 0.32 + (crossX + crossY) * 0.24 + ticksX * 0.4);

  // Rotating 3D Audio-Driven Lissajous Ribbon
  float rotY = uTime * 0.42 + uBass * 0.45;
  float rotX = sin(uTime * 0.28) * 0.48 + uMid * 0.2;

  float freqA = 3.0;
  float freqB = 2.0;
  float freqC = 5.0;
  float amp = 0.62 + uBass * 0.22 + uBeat * 0.12;

  const int STEPS = 72;
  float minDistA = 10.0;
  float minDistB = 10.0;
  vec2 prevA = vec2(0.0);
  vec2 prevB = vec2(0.0);

  for (int i = 0; i <= STEPS; i++) {
    float t = float(i) / float(STEPS);
    float ang = t * 6.2831853;
    float w = sampleWave(t);
    float f = sampleFft(t * 0.65 + 0.05);

    vec3 posA = vec3(
      sin(ang * freqA + uTime * 0.9) * (amp + w * 0.28),
      sin(ang * freqB - uTime * 0.55) * (amp * 0.82 + f * 0.22),
      cos(ang * freqC + uTime * 0.7) * (0.48 + w * 0.34)
    );
    vec3 posB = vec3(
      sin(ang * (freqA + 1.0) - uTime * 0.65) * (amp * 0.76 - w * 0.22),
      cos(ang * freqB + uTime * 0.82) * (amp * 0.74 + f * 0.25),
      sin(ang * 3.0 - uTime * 0.6) * (0.52 + uHigh * 0.28)
    );

    vec2 projA = project3D(posA, rotY, rotX);
    vec2 projB = project3D(posB, rotY * 0.75 + 0.6, -rotX);

    if (i > 0) {
      minDistA = min(minDistA, distSegment(p, prevA, projA));
      minDistB = min(minDistB, distSegment(p, prevB, projB));
    }
    prevA = projA;
    prevB = projB;
  }

  // Phosphor Glow Accumulation
  vec3 colA = mix(vec3(1.0, 0.32, 0.06), uAccent, 0.35);
  vec3 colB = vec3(0.04, 0.56, 1.0);
  vec3 colCore = vec3(0.95, 0.99, 1.0);

  float glowA = exp(-minDistA * 24.0) * 0.65 + exp(-minDistA * 90.0) * 0.9;
  float coreA = smoothstep(0.014, 0.002, minDistA);

  float glowB = exp(-minDistB * 22.0) * 0.55 + exp(-minDistB * 85.0) * 0.75;
  float coreB = smoothstep(0.013, 0.002, minDistB);

  col += colA * glowA * (0.75 + uRms * 0.8 + uBeat * 0.4);
  col += colB * glowB * (0.65 + uMid * 0.85);
  col += colCore * (coreA * 0.85 + coreB * 0.6);

  // Subtle bloom halo & scanlines
  col += uAccent * exp(-r * 2.4) * (0.08 + uBass * 0.16);
  col *= 0.96 + 0.04 * sin(gl_FragCoord.y * 2.2);

  fragColor = vec4(col, 1.0);
}
`;

/**
 * MODE 3: FERROFLUID — 3D Raymarched Audio-Reactive Liquid Chrome/Ember Sphere
 */
const FRAG_FERROFLUID = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform float uBass;
uniform float uMid;
uniform float uHigh;
uniform float uRms;
uniform float uBeat;
uniform vec3 uAccent;
uniform sampler2D uAudioTex;

float sampleFft(float x) {
  return texture(uAudioTex, vec2(clamp(x, 0.01, 0.99), 0.1667)).r;
}

float mapFerro(vec3 p) {
  float r = length(p);
  vec3 n = p / max(0.0001, r);

  // Spherical harmonic angle lookup into FFT spectrum
  float angleIdx = clamp(abs(n.y) * 0.55 + abs(n.x) * 0.32 + 0.05, 0.02, 0.92);
  float spec = sampleFft(angleIdx);

  float t = uTime * 1.15;
  float k1 = 4.6 + uMid * 2.4;
  float spikes1 = sin(n.x * k1 + t) * sin(n.y * k1 - t * 0.8) * sin(n.z * k1 + t * 0.65);
  float spikes2 = cos(n.x * 8.5 - t * 1.4) * sin(n.y * 8.5 + t) * 0.45;

  float disp = (spikes1 * (0.14 + uBass * 0.22 + spec * 0.18 + uBeat * 0.10))
             + (spikes2 * (0.04 + uHigh * 0.13));

  float baseRadius = 0.72 + uBass * 0.10 + uBeat * 0.06;
  return (r - baseRadius - disp) * 0.65;
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.0035, 0.0);
  return normalize(vec3(
    mapFerro(p + e.xyy) - mapFerro(p - e.xyy),
    mapFerro(p + e.yxy) - mapFerro(p - e.yxy),
    mapFerro(p + e.yyx) - mapFerro(p - e.yyx)
  ));
}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.0;

  // Orbiting studio camera
  float camAng = uTime * 0.25;
  vec3 ro = vec3(sin(camAng) * 2.55, 0.22 * sin(uTime * 0.4), cos(camAng) * 2.55);
  vec3 target = vec3(0.0);
  vec3 fwd = normalize(target - ro);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
  vec3 up = cross(fwd, right);
  vec3 rd = normalize(fwd * 1.55 + right * p.x + up * p.y);

  // Dark studio OLED backdrop with subtle magnetic radial glow
  vec3 bg = vec3(0.032, 0.038, 0.048);
  float radial = exp(-length(p) * 1.65);
  bg += mix(vec3(0.0, 0.18, 0.42), uAccent, 0.45) * radial * (0.28 + uBass * 0.35 + uBeat * 0.25);

  // Raymarch SDF Ferrofluid (optimized 26-step low-GPU loop)
  float dist = 0.0;
  float hit = 0.0;
  for (int i = 0; i < 26; i++) {
    vec3 pos = ro + rd * dist;
    float d = mapFerro(pos);
    if (d < 0.004) {
      hit = 1.0;
      break;
    }
    dist += d * 1.12;
    if (dist > 5.0) break;
  }

  vec3 col = bg;
  if (hit > 0.5) {
    vec3 pos = ro + rd * dist;
    vec3 n = calcNormal(pos);
    vec3 v = -rd;

    // 3-Point Studio Hardware Lighting (Braun Vermilion / Signal Cobalt / Studio Mint)
    vec3 l1 = normalize(vec3(1.6, 1.4, 1.2));
    vec3 l2 = normalize(vec3(-1.8, 0.4, -0.9));
    vec3 l3 = normalize(vec3(0.0, -1.6, 0.8));

    float diff1 = max(dot(n, l1), 0.0);
    float diff2 = max(dot(n, l2), 0.0);
    float diff3 = max(dot(n, l3), 0.0);

    vec3 h1 = normalize(l1 + v);
    vec3 h2 = normalize(l2 + v);
    float spec1 = pow(max(dot(n, h1), 0.0), 42.0);
    float spec2 = pow(max(dot(n, h2), 0.0), 28.0);
    float fresnel = pow(1.0 - max(dot(n, v), 0.0), 3.1);

    // Dark obsidian metallic core with electric iridescence on spikes
    vec3 baseMetal = vec3(0.04, 0.048, 0.062);
    vec3 vermilion = vec3(1.0, 0.29, 0.04);
    vec3 cobalt = vec3(0.02, 0.46, 1.0);
    vec3 mint = vec3(0.0, 0.85, 0.58);

    float elevation = smoothstep(0.68, 1.06, length(pos));
    col = baseMetal;
    col += vermilion * diff1 * (0.42 + elevation * 0.65);
    col += cobalt * diff2 * 0.55;
    col += mint * diff3 * 0.28;

    col += vec3(1.0, 0.92, 0.86) * spec1 * 1.15;
    col += vec3(0.55, 0.82, 1.0) * spec2 * 0.65;
    col += mix(cobalt, mix(vermilion, mint, elevation), 0.62) * fresnel * (0.95 + uRms * 0.8 + uBeat * 0.45);
  } else {
    // Subtle magnetic orbit ring around silhouette
    float ringDist = abs(length(p) - (0.86 + uBass * 0.10));
    col += mix(vec3(0.0, 0.55, 1.0), uAccent, 0.5) * exp(-ringDist * 42.0) * (0.18 + uBeat * 0.25);
  }

  col *= 0.97 + 0.03 * sin(gl_FragCoord.y * 2.2);
  fragColor = vec4(col, 1.0);
}
`;

/**
 * MODE 4: VECTOR MATRIX — Teenage Engineering OP-1 Precision Spectrum + Peak-Hold + Dual Scope
 */
const FRAG_MATRIX = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform float uBass;
uniform float uMid;
uniform float uHigh;
uniform float uRms;
uniform float uBeat;
uniform vec3 uAccent;
uniform sampler2D uAudioTex;

float sampleFft(float x) {
  return texture(uAudioTex, vec2(clamp(x, 0.01, 0.99), 0.1667)).r;
}

float sampleWave(float x) {
  return texture(uAudioTex, vec2(clamp(x, 0.01, 0.99), 0.5)).r;
}

float samplePeak(float x) {
  return texture(uAudioTex, vec2(clamp(x, 0.01, 0.99), 0.8333)).r;
}

void main() {
  vec2 uv = vUv;
  vec3 col = vec3(0.032, 0.037, 0.046);

  // Fine millimeter OLED diagnostic grid
  float gx = smoothstep(0.955, 1.0, cos(uv.x * 3.14159 * 32.0));
  float gy = smoothstep(0.955, 1.0, cos(uv.y * 3.14159 * 16.0));
  col += vec3(0.06, 0.08, 0.11) * max(gx, gy) * 0.55;

  // Center Divider Hairline
  float divLine = smoothstep(0.004, 0.0, abs(uv.y - 0.52));
  col += vec3(0.18, 0.22, 0.28) * divLine;

  // =========================================================================
  // UPPER HALF: RAZOR-SHARP DUAL-TRACE OSCILLOSCOPE
  // =========================================================================
  if (uv.y > 0.525 && uv.y < 0.87) {
    float scopeCenter = 0.695;
    float zeroLine = smoothstep(0.0025, 0.0, abs(uv.y - scopeCenter));
    col += vec3(0.09, 0.12, 0.16) * zeroLine;

    float w1 = (sampleWave(uv.x) - 0.5) * 0.30;
    float w2 = (sampleWave(fract(uv.x + 0.025)) - 0.5) * 0.24;

    float d1 = abs(uv.y - (scopeCenter + w1));
    float d2 = abs(uv.y - (scopeCenter + w2));

    vec3 trace1Col = vec3(0.0, 0.92, 0.66); // Studio Mint phosphor
    vec3 trace2Col = vec3(1.0, 0.32, 0.06); // Braun Vermilion phase echo

    col += trace2Col * (exp(-d2 * 90.0) * 0.45 + smoothstep(0.004, 0.0, d2) * 0.55);
    col += trace1Col * (exp(-d1 * 72.0) * 0.55 + exp(-d1 * 210.0) * 0.7);
    col += vec3(0.95, 1.0, 0.98) * smoothstep(0.0042, 0.0008, d1);
  }

  // =========================================================================
  // LOWER HALF: 32-BAND SEGMENTED LED SPECTRUM + FLOATING PEAK-HOLD CAPS
  // =========================================================================
  if (uv.y > 0.135 && uv.y < 0.505) {
    float xPad = (uv.x - 0.03) / 0.94;
    if (xPad >= 0.0 && xPad <= 1.0) {
      float bands = 32.0;
      float bandIdx = floor(xPad * bands);
      float bandFx = fract(xPad * bands);
      // Logarithmic-ish frequency mapping so bass & mids spread richly
      float normBand = (bandIdx + 0.5) / bands;
      float fftCoord = pow(normBand, 1.38) * 0.88 + 0.02;

      float level = clamp(sampleFft(fftCoord) * 1.08, 0.0, 1.0);
      float peak = clamp(samplePeak(fftCoord) * 1.08, 0.0, 1.0);

      float barY = (uv.y - 0.145) / 0.345; // 0..1 vertically
      float segments = 14.0;
      float segIdx = floor(barY * segments);
      float segFy = fract(barY * segments);

      float inBarX = step(0.14, bandFx) * step(bandFx, 0.86);
      float inSegY = step(0.18, segFy) * step(segFy, 0.86);
      float cellMask = inBarX * inSegY * step(0.0, barY) * step(barY, 1.0);

      float segNorm = (segIdx + 0.5) / segments;
      // Unlit recessed OLED micro-segment
      col += vec3(0.04, 0.05, 0.065) * cellMask;

      // Lit active spectrum segment
      if (segNorm <= level) {
        vec3 segCol = vec3(0.0, 0.84, 0.58); // Mint
        if (segNorm > 0.56) segCol = vec3(0.96, 0.68, 0.02); // Ochre
        if (segNorm > 0.78) segCol = vec3(1.0, 0.28, 0.04);  // Vermilion
        col += segCol * cellMask * (1.05 + uBeat * 0.22);
      }

      // Floating Peak-Hold Cap
      float peakSeg = floor(peak * (segments - 0.5));
      if (abs(segIdx - peakSeg) < 0.5 && peak > 0.05) {
        col += vec3(1.0, 0.96, 0.92) * cellMask * 0.95;
      }
    }
  }

  // Beat-reactive OLED corner framing ticks
  vec2 edge = abs(uv - 0.5);
  float corner = step(0.455, edge.x) * step(0.435, edge.y);
  col += uAccent * corner * (0.25 + uBeat * 0.65) * 0.25;

  col *= 0.97 + 0.03 * sin(gl_FragCoord.y * 2.2);
  fragColor = vec4(col, 1.0);
}
`;

const ENGINE_ACCENTS = {
  analog: [1.0, 0.27, 0.0],   // Braun Vermilion
  fm: [0.0, 0.46, 1.0],       // Signal Cobalt
  supersaw: [0.0, 0.78, 0.52],// Studio Mint
  acid: [0.95, 0.66, 0.0],    // Industrial Ochre
};

const SHADER_MODES = {
  terrain: FRAG_TERRAIN,
  lissajous: FRAG_LISSAJOUS,
  ferrofluid: FRAG_FERROFLUID,
  matrix: FRAG_MATRIX,
};

export class OledVisualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.mode = 'terrain';
    this.engine = 'analog';

    this.gl = null;
    this.ctx2d = null;
    this.programs = {};
    this.vao = null;
    this.audioTex = null;

    // 256 x 3 R8 texture data: row 0 = FFT, row 1 = Waveform, row 2 = Peak-Hold
    this.texData = new Uint8Array(256 * 3);
    this.rawFreq = new Uint8Array(256);
    this.rawTime = new Uint8Array(256);
    this.smoothFreq = new Float32Array(256);
    this.peakFreq = new Float32Array(256);

    this.bass = 0;
    this.mid = 0;
    this.high = 0;
    this.rms = 0;
    this.beatPulse = 0;
    this.startTime = performance.now();
    this.isWebGL2 = false;

    this._initWebGL2();
    this.resize();
  }

  _initWebGL2() {
    const gl = this.canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      powerPreference: 'low-power',
    });

    if (!gl) {
      this.ctx2d = this.canvas.getContext('2d');
      return;
    }

    this.gl = gl;
    const vs = this._compileShader(gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    if (!vs) {
      this.gl = null;
      this.ctx2d = this.canvas.getContext('2d');
      return;
    }

    for (const [modeName, fragSrc] of Object.entries(SHADER_MODES)) {
      const fs = this._compileShader(gl.FRAGMENT_SHADER, fragSrc);
      if (!fs) {
        console.error(`[MONOLITH OP-X] Shader compilation failed for mode: ${modeName}`);
        continue;
      }
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.error(`[MONOLITH OP-X] Program link failed (${modeName}):`, gl.getProgramInfoLog(prog));
        continue;
      }
      gl.deleteShader(fs);

      this.programs[modeName] = {
        program: prog,
        uResolution: gl.getUniformLocation(prog, 'uResolution'),
        uTime: gl.getUniformLocation(prog, 'uTime'),
        uBass: gl.getUniformLocation(prog, 'uBass'),
        uMid: gl.getUniformLocation(prog, 'uMid'),
        uHigh: gl.getUniformLocation(prog, 'uHigh'),
        uRms: gl.getUniformLocation(prog, 'uRms'),
        uBeat: gl.getUniformLocation(prog, 'uBeat'),
        uAccent: gl.getUniformLocation(prog, 'uAccent'),
        uAudioTex: gl.getUniformLocation(prog, 'uAudioTex'),
      };
    }
    gl.deleteShader(vs);

    // Empty VAO for attribute-less gl_VertexID fullscreen quad
    this.vao = gl.createVertexArray();

    // 256 x 3 R8 dynamic audio data texture
    this.audioTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.audioTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 3, 0, gl.RED, gl.UNSIGNED_BYTE, this.texData);

    this.isWebGL2 = Object.keys(this.programs).length === Object.keys(SHADER_MODES).length;
  }

  _compileShader(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('[MONOLITH OP-X] GLSL Error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  setMode(modeName) {
    if (SHADER_MODES[modeName]) {
      this.mode = modeName;
    }
  }

  setEngine(engineName) {
    if (ENGINE_ACCENTS[engineName]) {
      this.engine = engineName;
    }
  }

  triggerBeatPulse(strength = 0.85) {
    this.beatPulse = Math.max(this.beatPulse, strength);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      if (this.gl) {
        this.gl.viewport(0, 0, width, height);
      }
    }
  }

  render(synthEngine) {
    this.resize();
    const t = (performance.now() - this.startTime) * 0.001;
    const telem = synthEngine.getTelemetry(this.rawFreq, this.rawTime);

    // Determine live signal energy vs graceful idle breathing animation
    const liveRms = Math.max(telem.rmsL, telem.rmsR);
    const signalPresent = telem.active && liveRms > 0.006;

    let bassAcc = 0;
    let midAcc = 0;
    let highAcc = 0;

    for (let i = 0; i < 256; i++) {
      const x = i / 255;
      // Organic idle spectral breathing contour so OLED looks alive immediately
      const idleSpec =
        (0.22 + 0.14 * Math.sin(t * 0.9 + x * 7.5)) *
        Math.exp(-x * 2.1) +
        0.09 * (0.5 + 0.5 * Math.sin(t * 1.7 - x * 14.0)) * Math.exp(-Math.pow((x - 0.35) * 4.0, 2.0));

      const targetSpec = signalPresent ? this.rawFreq[i] / 255 : idleSpec;
      const smoothRate = targetSpec > this.smoothFreq[i] ? 0.42 : 0.16;
      this.smoothFreq[i] += (targetSpec - this.smoothFreq[i]) * smoothRate;

      // Peak-hold tracking with slow ballistic drop
      if (this.smoothFreq[i] >= this.peakFreq[i]) {
        this.peakFreq[i] = this.smoothFreq[i];
      } else {
        this.peakFreq[i] = Math.max(this.smoothFreq[i], this.peakFreq[i] - 0.0065);
      }

      // Row 0: Smoothed FFT
      this.texData[i] = Math.max(0, Math.min(255, Math.round(this.smoothFreq[i] * 255)));

      // Row 1: Waveform (live or silky dual-harmonic idle sine)
      const idleWave =
        0.5 +
        0.16 * Math.sin(x * Math.PI * 4.0 + t * 2.1) * Math.sin(x * Math.PI) +
        0.06 * Math.sin(x * Math.PI * 10.0 - t * 3.4);
      const waveVal = signalPresent ? this.rawTime[i] / 255 : idleWave;
      this.texData[256 + i] = Math.max(0, Math.min(255, Math.round(waveVal * 255)));

      // Row 2: Peak-hold FFT
      this.texData[512 + i] = Math.max(0, Math.min(255, Math.round(this.peakFreq[i] * 255)));

      if (i < 16) bassAcc += this.smoothFreq[i];
      else if (i < 72) midAcc += this.smoothFreq[i];
      else if (i < 180) highAcc += this.smoothFreq[i];
    }

    const targetBass = bassAcc / 16;
    const targetMid = midAcc / 56;
    const targetHigh = highAcc / 108;

    this.bass += (targetBass - this.bass) * 0.28;
    this.mid += (targetMid - this.mid) * 0.25;
    this.high += (targetHigh - this.high) * 0.25;
    this.rms += ((signalPresent ? liveRms : 0.14) - this.rms) * 0.22;
    this.beatPulse *= 0.88;

    if (this.gl && this.programs[this.mode]) {
      const gl = this.gl;
      const p = this.programs[this.mode];
      const accent = ENGINE_ACCENTS[this.engine] || ENGINE_ACCENTS.analog;

      gl.useProgram(p.program);
      gl.bindVertexArray(this.vao);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.audioTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 3, gl.RED, gl.UNSIGNED_BYTE, this.texData);

      gl.uniform2f(p.uResolution, this.canvas.width, this.canvas.height);
      gl.uniform1f(p.uTime, t);
      gl.uniform1f(p.uBass, this.bass);
      gl.uniform1f(p.uMid, this.mid);
      gl.uniform1f(p.uHigh, this.high);
      gl.uniform1f(p.uRms, this.rms);
      gl.uniform1f(p.uBeat, this.beatPulse);
      gl.uniform3f(p.uAccent, accent[0], accent[1], accent[2]);
      gl.uniform1i(p.uAudioTex, 0);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    } else if (this.ctx2d) {
      this._renderFallback2D();
    }

    return telem;
  }

  _renderFallback2D() {
    const ctx = this.ctx2d;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.fillStyle = '#0b0d10';
    ctx.fillRect(0, 0, w, h);

    const bars = 32;
    const bw = (w - 40) / bars;
    for (let i = 0; i < bars; i++) {
      const v = this.smoothFreq[Math.floor((i / bars) * 180)];
      const bh = v * h * 0.45;
      ctx.fillStyle = v > 0.7 ? '#ff4500' : '#00b87c';
      ctx.fillRect(20 + i * bw, h * 0.82 - bh, bw - 4, bh);
    }
  }
}

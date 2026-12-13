/**
 * MONOLITH OP-X // Tactile Machined Rotary Encoder Controller
 * Supports vertical pointer-capture drag, Shift fine-tune, scroll wheel, double-click reset & ARIA keyboard control.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const START_DEG = -135;
const SWEEP_DEG = 270;

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx, cy, r, startDeg, endDeg) {
  const delta = endDeg - startDeg;
  if (delta <= 0.5) return '';
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = delta > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export class RotaryKnob {
  constructor(hostEl, options) {
    this.host = hostEl;
    this.param = options.param;
    this.label = options.label || hostEl.dataset.label || options.param;
    this.value = options.value ?? 0.5;
    this.defaultValue = options.defaultValue ?? this.value;
    this.format = options.format || ((v) => `${Math.round(v * 100)}%`);
    this.onChange = options.onChange || (() => {});
    this.isMini = hostEl.classList.contains('knob-mini');

    this._dragging = false;
    this._startY = 0;
    this._startVal = this.value;

    this._buildDom();
    this.setValue(this.value, false);
    this._bindEvents();
  }

  _buildDom() {
    this.host.innerHTML = '';

    const widget = document.createElement('div');
    widget.className = 'knob-widget';
    widget.tabIndex = 0;
    widget.setAttribute('role', 'slider');
    widget.setAttribute('aria-label', this.label);
    widget.setAttribute('aria-valuemin', '0');
    widget.setAttribute('aria-valuemax', '100');
    widget.title = `${this.label} — Drag vertically, scroll wheel, or double-click to reset`;

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('class', 'knob-svg');
    svg.setAttribute('aria-hidden', 'true');

    const track = document.createElementNS(SVG_NS, 'path');
    track.setAttribute('class', 'knob-track');
    track.setAttribute('d', describeArc(32, 32, 26.5, START_DEG, START_DEG + SWEEP_DEG));

    const arc = document.createElementNS(SVG_NS, 'path');
    arc.setAttribute('class', 'knob-arc');

    svg.appendChild(track);
    svg.appendChild(arc);

    const cap = document.createElement('div');
    cap.className = 'knob-cap';
    const pointer = document.createElement('span');
    pointer.className = 'knob-pointer';
    cap.appendChild(pointer);

    widget.appendChild(svg);
    widget.appendChild(cap);

    const labelEl = document.createElement('span');
    labelEl.className = 'knob-label';
    labelEl.textContent = this.label;

    const readoutEl = document.createElement('span');
    readoutEl.className = 'knob-readout';

    this.host.appendChild(widget);
    if (this.isMini) {
      const meta = document.createElement('div');
      meta.className = 'knob-meta';
      meta.appendChild(labelEl);
      meta.appendChild(readoutEl);
      this.host.appendChild(meta);
    } else {
      this.host.appendChild(labelEl);
      this.host.appendChild(readoutEl);
    }

    this.widget = widget;
    this.arcEl = arc;
    this.capEl = cap;
    this.readoutEl = readoutEl;
  }

  _bindEvents() {
    this.widget.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      this.widget.focus();
      this.widget.setPointerCapture(e.pointerId);
      this._dragging = true;
      this._startY = e.clientY;
      this._startVal = this.value;
    });

    this.widget.addEventListener('pointermove', (e) => {
      if (!this._dragging) return;
      const sensitivity = e.shiftKey ? 420 : 145;
      const dy = this._startY - e.clientY;
      const next = Math.max(0, Math.min(1, this._startVal + dy / sensitivity));
      this.setValue(next, true);
    });

    const endDrag = (e) => {
      if (!this._dragging) return;
      this._dragging = false;
      if (this.widget.hasPointerCapture(e.pointerId)) {
        this.widget.releasePointerCapture(e.pointerId);
      }
    };
    this.widget.addEventListener('pointerup', endDrag);
    this.widget.addEventListener('pointercancel', endDrag);

    this.widget.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const step = e.shiftKey ? 0.006 : 0.025;
        const dir = e.deltaY < 0 ? 1 : -1;
        this.setValue(this.value + dir * step, true);
      },
      { passive: false }
    );

    this.widget.addEventListener('dblclick', (e) => {
      e.preventDefault();
      this.setValue(this.defaultValue, true);
    });

    this.widget.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 0.01 : 0.03;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault();
        this.setValue(this.value + step, true);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        this.setValue(this.value - step, true);
      } else if (e.key === 'Home') {
        e.preventDefault();
        this.setValue(0, true);
      } else if (e.key === 'End') {
        e.preventDefault();
        this.setValue(1, true);
      }
    });
  }

  setDefault(val) {
    this.defaultValue = Math.max(0, Math.min(1, val));
  }

  setValue(normVal, emit = false) {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(normVal) ? normVal : 0));
    this.value = clamped;

    const angle = START_DEG + clamped * SWEEP_DEG;
    this.capEl.style.transform = `rotate(${angle.toFixed(1)}deg)`;
    this.arcEl.setAttribute('d', describeArc(32, 32, 26.5, START_DEG, angle));

    const formatted = this.format(clamped);
    this.readoutEl.textContent = formatted;
    this.widget.setAttribute('aria-valuenow', String(Math.round(clamped * 100)));
    this.widget.setAttribute('aria-valuetext', formatted);

    if (emit) {
      this.onChange(this.param, clamped);
    }
  }
}

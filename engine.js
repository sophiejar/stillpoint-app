// The same engine as the desktop app, in JavaScript. tests/test_engine.py checks that
// both give the same answers.
(function (root) {
  const TICK = 1 / 125, LEAK = 0.1;

  class AxisDenoiser {
    constructor(weights) { this.w = weights; this.history = null; }
    correction(position) {
      if (!this.history) this.history = Array(this.w.window).fill(position);
      this.history.push(position);
      this.history.shift();
      let values = this.history.slice(0, -1).map(p => p - position);
      this.w.layers.forEach((rows, i) => {
        values = rows.map(row => { let s = 0; for (let k = 0; k < row.length; k++) s += row[k] * values[k]; return s; });
        if (i < this.w.layers.length - 1) values = values.map(v => v > 0 ? v : LEAK * v);
      });
      return values[0];
    }
  }

  const alpha = cutoff => { const r = 2 * Math.PI * cutoff * TICK; return r / (r + 1); };

  class Smoother {
    constructor(weights, { gain = 1, minCutoff = 4, beta = 0.8 } = {}) {
      Object.assign(this, { weights, gain, minCutoff, beta });
      this.reset();
    }
    reset() {
      this.ax = new AxisDenoiser(this.weights);
      this.ay = new AxisDenoiser(this.weights);
      this.p = null; this.vx = this.vy = 0;
    }
    step(rawX, rawY) {
      const x = rawX + this.gain * this.ax.correction(rawX);
      const y = rawY + this.gain * this.ay.correction(rawY);
      if (!this.p) { this.p = [x, y]; this.last = [x, y]; return [x, y]; }
      const s = alpha(1.5);
      this.vx += s * ((x - this.last[0]) / TICK - this.vx);
      this.vy += s * ((y - this.last[1]) / TICK - this.vy);
      this.last = [x, y];
      const a = alpha(this.minCutoff + this.beta * Math.hypot(this.vx, this.vy));
      this.p = [this.p[0] + a * (x - this.p[0]), this.p[1] + a * (y - this.p[1])];
      return this.p;
    }
  }

  root.Stillpoint = { Smoother, TICK };
})(typeof window === "undefined" ? globalThis : window);

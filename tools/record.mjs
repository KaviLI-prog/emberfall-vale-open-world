// Headless screenshot recorder: runs the game's own render code against a
// recording Canvas-2D context and writes the draw commands as JSON.
// tools/rasterize.py then rasterises them. This exists because the build
// machine has no browser; in Chrome, ?shot=<name> shows the identical frame
// and screenshots can be re-taken there.
import { writeFileSync, mkdirSync } from 'node:fs';
import { makeShotState } from '../game/src/state.js';
import { draw } from '../game/src/render.js';

const W = 1280, H = 720;

class Gradient {
  constructor(kind, coords) { this.kind = kind; this.coords = coords; this.stops = []; }
  addColorStop(offset, color) { this.stops.push([offset, color]); }
}

class RecordingContext {
  constructor() {
    this.commands = [];
    this.m = [1, 0, 0, 1, 0, 0];
    this.stack = [];
    this.path = []; // [{pts: [[x,y]...], closed}]
    this.clipPts = null;
    this.fillStyle = '#000'; this.strokeStyle = '#000';
    this.lineWidth = 1; this.globalAlpha = 1;
    this.font = '10px sans-serif'; this.textAlign = 'left'; this.textBaseline = 'alphabetic';
    this.lineCap = 'butt'; this.lineJoin = 'miter';
    this.dash = []; this.lineDashOffset = 0;
  }
  save() {
    this.stack.push({
      m: [...this.m], clipPts: this.clipPts, fillStyle: this.fillStyle, strokeStyle: this.strokeStyle,
      lineWidth: this.lineWidth, globalAlpha: this.globalAlpha, font: this.font,
      textAlign: this.textAlign, textBaseline: this.textBaseline, dash: [...this.dash],
      lineDashOffset: this.lineDashOffset,
    });
  }
  restore() {
    const s = this.stack.pop();
    if (s) Object.assign(this, s);
  }
  translate(x, y) { this.m = mul(this.m, [1, 0, 0, 1, x, y]); }
  scale(x, y) { this.m = mul(this.m, [x, 0, 0, y, 0, 0]); }
  rotate(a) { const c = Math.cos(a), s = Math.sin(a); this.m = mul(this.m, [c, s, -s, c, 0, 0]); }
  pt(x, y) { const [a, b, c, d, e, f] = this.m; return [a * x + c * y + e, b * x + d * y + f]; }
  scaleFactor() { return Math.hypot(this.m[0], this.m[1]); }

  beginPath() { this.path = []; }
  moveTo(x, y) { this.path.push({ pts: [this.pt(x, y)], closed: false }); }
  lineTo(x, y) {
    if (!this.path.length) this.moveTo(x, y);
    else this.path[this.path.length - 1].pts.push(this.pt(x, y));
  }
  closePath() { if (this.path.length) this.path[this.path.length - 1].closed = true; }
  quadraticCurveTo(cx, cy, x, y) {
    const sub = this.path[this.path.length - 1];
    const [x0, y0] = sub.pts[sub.pts.length - 1];
    const [pcx, pcy] = this.pt(cx, cy), [px, py] = this.pt(x, y);
    for (let i = 1; i <= 18; i++) {
      const t = i / 18, u = 1 - t;
      sub.pts.push([u * u * x0 + 2 * u * t * pcx + t * t * px, u * u * y0 + 2 * u * t * pcy + t * t * py]);
    }
  }
  bezierCurveTo(c1x, c1y, c2x, c2y, x, y) {
    const sub = this.path[this.path.length - 1];
    const [x0, y0] = sub.pts[sub.pts.length - 1];
    const [a, b] = this.pt(c1x, c1y), [c, d] = this.pt(c2x, c2y), [px, py] = this.pt(x, y);
    for (let i = 1; i <= 24; i++) {
      const t = i / 24, u = 1 - t;
      sub.pts.push([
        u ** 3 * x0 + 3 * u * u * t * a + 3 * u * t * t * c + t ** 3 * px,
        u ** 3 * y0 + 3 * u * u * t * b + 3 * u * t * t * d + t ** 3 * py,
      ]);
    }
  }
  arc(x, y, r, start, end) {
    const steps = Math.max(10, Math.ceil(Math.abs(end - start) * 22));
    for (let i = 0; i <= steps; i++) {
      const a = start + ((end - start) * i) / steps;
      const p = this.pt(x + Math.cos(a) * r, y + Math.sin(a) * r);
      if (i === 0 && (!this.path.length || this.path[this.path.length - 1].pts.length === 0)) {
        this.path.push({ pts: [p], closed: false });
      } else if (i === 0 && this.path.length && this.path[this.path.length - 1].pts.length > 0) {
        // Canvas joins arc start to current point with a line; our uses start fresh paths.
        this.path[this.path.length - 1].pts.push(p);
      } else {
        this.path[this.path.length - 1].pts.push(p);
      }
    }
  }
  ellipse(x, y, rx, ry, rotation, start, end) {
    const steps = 56;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = start + ((end - start) * i) / steps;
      pts.push(this.pt(x + Math.cos(a) * rx, y + Math.sin(a) * ry));
    }
    this.path.push({ pts, closed: true });
  }
  rect(x, y, w, h) {
    this.path.push({ pts: [this.pt(x, y), this.pt(x + w, y), this.pt(x + w, y + h), this.pt(x, y + h)], closed: true });
  }
  clip() {
    // Only the minimap clips, to a rounded rect; its flattened polygon is exact enough.
    const sub = this.path[this.path.length - 1];
    this.clipPts = sub ? sub.pts : null;
  }
  styleValue(style) {
    if (style instanceof Gradient) {
      const c = style.coords;
      const coords = style.kind === 'linear'
        ? [...this.pt(c[0], c[1]), ...this.pt(c[2], c[3])]
        : [...this.pt(c[0], c[1]), c[2] * this.scaleFactor(), ...this.pt(c[3], c[4]), c[5] * this.scaleFactor()];
      return { gradient: style.kind, coords, stops: style.stops };
    }
    return style;
  }
  fill() {
    for (const sub of this.path) {
      if (sub.pts.length < 3) continue;
      this.commands.push({ type: 'poly', pts: sub.pts, fill: this.styleValue(this.fillStyle), alpha: this.globalAlpha, clip: this.clipPts });
    }
  }
  stroke() {
    for (const sub of this.path) {
      if (sub.pts.length < 2) continue;
      this.commands.push({
        type: 'line', pts: sub.pts, closed: sub.closed, color: this.styleValue(this.strokeStyle),
        width: this.lineWidth * this.scaleFactor(), alpha: this.globalAlpha,
        dash: this.dash.map((d) => d * this.scaleFactor()), dashOffset: this.lineDashOffset * this.scaleFactor(),
        clipPts: this.clipPts,
      });
    }
  }
  fillRect(x, y, w, h) {
    const pts = [this.pt(x, y), this.pt(x + w, y), this.pt(x + w, y + h), this.pt(x, y + h)];
    this.commands.push({ type: 'poly', pts, fill: this.styleValue(this.fillStyle), alpha: this.globalAlpha, clip: this.clipPts });
  }
  createLinearGradient(x0, y0, x1, y1) { return new Gradient('linear', [x0, y0, x1, y1]); }
  createRadialGradient(x0, y0, r0, x1, y1, r1) { return new Gradient('radial', [x0, y0, r0, x1, y1, r1]); }
  setLineDash(d) { this.dash = [...d]; }
  measureText(str) {
    const size = parseFloat((this.font.match(/([\d.]+)px/) || [0, 10])[1]);
    return { width: str.length * size * 0.53 };
  }
  fillText(str, x, y) {
    const m = this.font.match(/^(?:(\d+|bold|normal)\s+)?([\d.]+)px\s+(.+)$/);
    const [px, py] = this.pt(x, y);
    this.commands.push({
      type: 'text', str, x: px, y: py,
      size: (m ? parseFloat(m[2]) : 10) * this.scaleFactor(),
      weight: m && m[1] ? m[1] : '400',
      family: m ? m[3] : 'sans-serif',
      color: this.styleValue(this.fillStyle), alpha: this.globalAlpha,
      align: this.textAlign, clipPts: this.clipPts,
    });
  }
}

function mul(m1, m2) {
  const [a1, b1, c1, d1, e1, f1] = m1, [a2, b2, c2, d2, e2, f2] = m2;
  return [
    a1 * a2 + c1 * b2, b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2, b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1, b1 * e2 + d1 * f2 + f1,
  ];
}

const shots = process.argv[2] ? process.argv[2].split(',') : ['title', 'village', 'road', 'map'];
mkdirSync(new URL('./frames/', import.meta.url), { recursive: true });
for (const name of shots) {
  const ctx = new RecordingContext();
  draw(ctx, makeShotState(name), W, H);
  const file = new URL(`./frames/${name}.json`, import.meta.url);
  writeFileSync(file, JSON.stringify({ width: W, height: H, commands: ctx.commands }));
  console.log(name, ctx.commands.length, 'draw commands');
}

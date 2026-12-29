// A small paint simulation on a grid: pour, stir (velocity + advection), and shade with a surface finish.
import { MixLUT, MixModel, RGB } from './color';

export type Finish = 'matte' | 'satin' | 'glossy' | 'metallic' | 'pearl';

export class PaintSim {
  readonly N: number;
  hexes: string[] = [];
  amt: Float32Array[] = [];
  private tmp: Float32Array[] = [];
  private vx: Float32Array; private vy: Float32Array;
  private tvx: Float32Array; private tvy: Float32Array;
  private mask: Uint8Array;
  private grain: Float32Array;
  private h: Float32Array;
  private lut: MixLUT;
  model: MixModel = 'paint';
  finish: Finish = 'glossy';
  light: [number, number] = [-0.35, -0.45];
  time = 0;
  /** set whenever the paint changes outside the step loop */
  dirty = true;
  private p: Float32Array; private div: Float32Array;
  private fr: Float32Array;

  constructor(N = 128) {
    this.N = N;
    const S = N * N;
    this.vx = new Float32Array(S); this.vy = new Float32Array(S);
    this.tvx = new Float32Array(S); this.tvy = new Float32Array(S);
    this.h = new Float32Array(S);
    this.p = new Float32Array(S); this.div = new Float32Array(S);
    this.mask = new Uint8Array(S); this.grain = new Float32Array(S);
    this.fr = new Float32Array(8);
    const c = (N - 1) / 2, R = N / 2 - 1.5;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      this.mask[i] = Math.hypot(x - c, y - c) <= R ? 1 : 0;
      this.grain[i] = Math.random() - 0.5;
    }
    this.lut = new MixLUT([], 'paint');
  }

  /** index of a paint in the bowl, adding it if there is room */
  slot(hex: string, max: number): number {
    const k = this.hexes.indexOf(hex);
    if (k >= 0) return k;
    if (this.hexes.length >= max) return -1;
    this.hexes.push(hex);
    const S = this.N * this.N;
    this.amt.push(new Float32Array(S)); this.tmp.push(new Float32Array(S));
    this.lut = new MixLUT(this.hexes.slice(), this.model);
    return this.hexes.length - 1;
  }
  setModel(m: MixModel) { this.model = m; this.lut = new MixLUT(this.hexes.slice(), m); this.dirty = true; }

  clear() {
    this.hexes = []; this.amt = []; this.tmp = [];
    this.vx.fill(0); this.vy.fill(0);
    this.lut = new MixLUT([], this.model);
    this.dirty = true;
  }

  /** x, y in 0..1 */
  pour(k: number, x: number, y: number, amount = 1, radius = 0.075) {
    const N = this.N, a = this.amt[k]; if (!a) return;
    const cx = x * N, cy = y * N, r = radius * N, r2 = r * r * 2;
    const x0 = Math.max(0, Math.floor(cx - r * 4)), x1 = Math.min(N - 1, Math.ceil(cx + r * 4));
    const y0 = Math.max(0, Math.floor(cy - r * 4)), y1 = Math.min(N - 1, Math.ceil(cy + r * 4));
    for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
      const i = yy * N + xx; if (!this.mask[i]) continue;
      const d2 = (xx - cx) ** 2 + (yy - cy) ** 2;
      a[i] += amount * Math.exp(-d2 / r2);
      // paint pushes outward a little as it lands
      const d = Math.sqrt(d2) || 1, push = 0.08 * Math.exp(-d2 / (r2 * 1.6));
      this.vx[i] += ((xx - cx) / d) * push; this.vy[i] += ((yy - cy) / d) * push;
    }
    this.dirty = true;
  }

  /** drag from (x0,y0) to (x1,y1), all 0..1 */
  stir(x0: number, y0: number, x1: number, y1: number, radius = 0.09) {
    const N = this.N, dx = (x1 - x0) * N, dy = (y1 - y0) * N;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2));
    const r = radius * N, r2 = r * r;
    for (let s = 1; s <= steps; s++) {
      const cx = (x0 + ((x1 - x0) * s) / steps) * N, cy = (y0 + ((y1 - y0) * s) / steps) * N;
      const xa = Math.max(0, Math.floor(cx - r)), xb = Math.min(N - 1, Math.ceil(cx + r));
      const ya = Math.max(0, Math.floor(cy - r)), yb = Math.min(N - 1, Math.ceil(cy + r));
      for (let yy = ya; yy <= yb; yy++) for (let xx = xa; xx <= xb; xx++) {
        const i = yy * N + xx; if (!this.mask[i]) continue;
        const f = Math.max(0, 1 - ((xx - cx) ** 2 + (yy - cy) ** 2) / r2);
        this.vx[i] += (dx / steps) * f * 0.55; this.vy[i] += (dy / steps) * f * 0.55;
      }
    }
  }

  /** a slow whirlpool around the centre */
  swirl(strength = 0.05) {
    const N = this.N, c = (N - 1) / 2;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x; if (!this.mask[i]) continue;
      const dx = x - c, dy = y - c, d = Math.hypot(dx, dy) + 4;
      const f = strength * Math.sin(Math.PI * Math.min(1, d / (N / 2)));
      this.vx[i] += (-dy / d) * f * 2; this.vy[i] += (dx / d) * f * 2;
    }
  }

  private sample(src: Float32Array, x: number, y: number) {
    const N = this.N;
    x = Math.max(0, Math.min(N - 1.001, x)); y = Math.max(0, Math.min(N - 1.001, y));
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * N + x0;
    return (src[i] * (1 - fx) + src[i + 1] * fx) * (1 - fy) + (src[i + N] * (1 - fx) + src[i + N + 1] * fx) * fy;
  }

  /** keep the flow incompressible so stirring folds paint instead of piling it up */
  private project(iters = 30) {
    const N = this.N, m = this.mask, vx = this.vx, vy = this.vy, p = this.p, dv = this.div;
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x;
      if (!m[i]) { vx[i] = 0; vy[i] = 0; dv[i] = 0; continue; }
      const r = m[i + 1] ? vx[i + 1] : -vx[i], l = m[i - 1] ? vx[i - 1] : -vx[i];
      const d = m[i + N] ? vy[i + N] : -vy[i], u = m[i - N] ? vy[i - N] : -vy[i];
      dv[i] = -0.5 * (r - l + d - u);
    }
    // Gauss–Seidel with over-relaxation, warm-started from the last frame
    const w = 1.86;
    for (let k = 0; k < iters; k++) {
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
        const i = y * N + x; if (!m[i]) continue;
        let s = 0, n = 0;
        if (m[i - 1]) { s += p[i - 1]; n++; } if (m[i + 1]) { s += p[i + 1]; n++; }
        if (m[i - N]) { s += p[i - N]; n++; } if (m[i + N]) { s += p[i + N]; n++; }
        if (n) p[i] += w * ((dv[i] + s) / n - p[i]);
      }
    }
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x; if (!m[i]) continue;
      const pc = p[i];
      vx[i] -= 0.5 * ((m[i + 1] ? p[i + 1] : pc) - (m[i - 1] ? p[i - 1] : pc));
      vy[i] -= 0.5 * ((m[i + N] ? p[i + N] : pc) - (m[i - N] ? p[i - N] : pc));
    }
  }

  /** returns how fast things are still moving */
  step(dt = 1): number {
    const N = this.N, S = N * N;
    let maxV = 0;
    for (let i = 0; i < S; i++) { const v = Math.abs(this.vx[i]) + Math.abs(this.vy[i]); if (v > maxV) maxV = v; }
    if (maxV < 0.004) { this.vx.fill(0); this.vy.fill(0); return 0; }
    this.project();
    const K = this.amt.length;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (!this.mask[i]) { for (let k = 0; k < K; k++) this.tmp[k][i] = 0; this.tvx[i] = 0; this.tvy[i] = 0; continue; }
      const px = x - this.vx[i] * dt, py = y - this.vy[i] * dt;
      for (let k = 0; k < K; k++) this.tmp[k][i] = this.sample(this.amt[k], px, py);
      this.tvx[i] = this.sample(this.vx, px, py); this.tvy[i] = this.sample(this.vy, px, py);
    }
    for (let k = 0; k < K; k++) { const t = this.amt[k]; this.amt[k] = this.tmp[k]; this.tmp[k] = t; }
    // thick paint: velocity fades quickly and smooths out
    const damp = Math.pow(0.9, dt);
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x;
      this.vx[i] = (this.tvx[i] * 0.6 + (this.tvx[i - 1] + this.tvx[i + 1] + this.tvx[i - N] + this.tvx[i + N]) * 0.1) * damp;
      this.vy[i] = (this.tvy[i] * 0.6 + (this.tvy[i - 1] + this.tvy[i + 1] + this.tvy[i - N] + this.tvy[i + N]) * 0.1) * damp;
    }
    return maxV;
  }

  /** totals of each paint (for the recipe) */
  totals(): number[] {
    return this.amt.map((a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; });
  }

  /** 0..100: how evenly the colours are blended */
  mixedness(): number {
    const K = this.amt.length; if (K < 2) return K ? 100 : 0;
    const T = this.totals(), sumT = T.reduce((a, b) => a + b, 0); if (!sumT) return 0;
    const F = T.map((t) => t / sumT);
    let dev = 0, w = 0;
    const S = this.N * this.N;
    for (let i = 0; i < S; i += 2) {
      let tot = 0; for (let k = 0; k < K; k++) tot += this.amt[k][i];
      if (tot < 0.05) continue;
      let d = 0; for (let k = 0; k < K; k++) d += Math.abs(this.amt[k][i] / tot - F[k]);
      dev += d * tot; w += tot;
    }
    const dev0 = 2 * F.reduce((a, f) => a + f * (1 - f), 0);
    if (!w || !dev0) return 100;
    return Math.max(0, Math.min(100, Math.round(100 * (1 - dev / w / dev0) ** 1.4 * 1.02)));
  }

  render(img: ImageData) {
    this.dirty = false;
    const N = this.N, S = N * N, K = this.amt.length, d = img.data, h = this.h, fr = this.fr;
    for (let i = 0; i < S; i++) { let t = 0; for (let k = 0; k < K; k++) t += this.amt[k][i]; h[i] = t; }
    // the light always comes in at a slant, so flat paint keeps its true colour
    const [lx0, ly0] = this.light; const lm = Math.hypot(lx0, ly0) || 1;
    const Lx0 = (lx0 / lm) * 0.8, Ly0 = (ly0 / lm) * 0.8, ll = Math.hypot(Lx0, Ly0, 1);
    const Lx = Lx0 / ll, Ly = Ly0 / ll, Lz = 1 / ll;
    let Hx = Lx, Hy = Ly, Hz = Lz + 1; const hl = Math.hypot(Hx, Hy, Hz); Hx /= hl; Hy /= hl; Hz /= hl;
    const flatNH = Hz, flatDiff = Lz;
    const f = this.finish, t = this.time;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, o = i * 4, tot = h[i];
      if (!this.mask[i] || tot < 0.004 || !K) { d[o + 3] = 0; continue; }
      for (let k = 0; k < K; k++) fr[k] = this.amt[k][i];
      const c: RGB = this.lut.get(fr, K);
      // surface normal from paint thickness
      const hl_ = h[x > 0 ? i - 1 : i], hr = h[x < N - 1 ? i + 1 : i], hu = h[y > 0 ? i - N : i], hd = h[y < N - 1 ? i + N : i];
      const ns = 4.5;
      let nx = (hl_ - hr) * ns, ny = (hu - hd) * ns, nz = 1; const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
      const diff = Math.max(0, nx * Lx + ny * Ly + nz * Lz);
      const nh = Math.max(0, nx * Hx + ny * Hy + nz * Hz);
      // highlight only where the surface tilts towards the light (ridges and drops)
      const sp = Math.max(0, (nh - flatNH) / (1 - flatNH));
      // gentle shadow on slopes facing away; flat areas stay exactly the mixed colour
      const shade = 1 + Math.max(-0.22, Math.min(0.06, (diff - flatDiff) * 0.9));
      let r = c[0] * shade, g = c[1] * shade, b = c[2] * shade;
      if (f === 'matte') {
        const gr = 1 + this.grain[i] * 0.06; r *= gr; g *= gr; b *= gr;
      } else if (f === 'satin') {
        const s2 = 70 * sp ** 5; r += s2; g += s2; b += s2;
      } else if (f === 'glossy') {
        const s2 = 255 * sp ** 28 + 45 * sp ** 4; r += s2; g += s2; b += s2;
      } else if (f === 'metallic') {
        const band = 0.5 + 0.5 * Math.sin((x * Lx + y * Ly) * 0.12 + t * 0.6);
        const k = 0.78 + 0.32 * band, s2 = sp ** 8;
        const flake = this.grain[i] > 0.46 ? Math.max(0, Math.sin(t * 2 + i)) * 110 : 0;
        r = r * k + (c[0] * 0.5 + 120) * s2 + flake; g = g * k + (c[1] * 0.5 + 120) * s2 + flake; b = b * k + (c[2] * 0.5 + 120) * s2 + flake;
      } else { // pearl
        const ph = nx * 5 + ny * 4 + (x + y) * 0.035 + t * 0.35, ir = 0.1 + 0.18 * sp;
        r = r * (1 - ir) + ir * (205 + 50 * Math.sin(ph)); g = g * (1 - ir) + ir * (205 + 50 * Math.sin(ph + 2.1)); b = b * (1 - ir) + ir * (205 + 50 * Math.sin(ph + 4.2));
        const s2 = 90 * sp ** 10; r += s2; g += s2; b += s2;
      }
      d[o] = r > 255 ? 255 : r < 0 ? 0 : r; d[o + 1] = g > 255 ? 255 : g < 0 ? 0 : g; d[o + 2] = b > 255 ? 255 : b < 0 ? 0 : b;
      d[o + 3] = Math.min(255, 255 * Math.min(1, (tot - 0.004) / 0.02));
    }
  }
}

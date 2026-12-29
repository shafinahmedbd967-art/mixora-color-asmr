// Colour maths: three mixing models, OKLab distance, colour names.
import * as spectral from 'spectral.js';

export type RGB = [number, number, number];
export type MixModel = 'paint' | 'light' | 'digital';

export const hexToRgb = (hex: string): RGB => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const rgbToHex = ([r, g, b]: RGB): string =>
  '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();

const toLin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const toSrgb = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/* ---------- Pigment mixing (Kubelka–Munk via spectral.js) ---------- */
type SpectralColor = InstanceType<typeof spectral.Color>;
const specCache = new Map<string, SpectralColor>();
const spec = (hex: string) => {
  let c = specCache.get(hex);
  if (!c) { c = new spectral.Color(hex); specCache.set(hex, c); }
  return c;
};
function mixPaint(hexes: string[], w: number[]): RGB {
  const parts: [SpectralColor, number][] = [];
  // spectral.js weights paints by luminance; soften that a little so white and
  // yellows do not swamp strong dark pigments like ultramarine
  hexes.forEach((h, i) => { if (w[i] > 0) { const c = spec(h); parts.push([c, Math.sqrt(w[i]) / Math.pow(c.luminance, 0.25)]); } });
  if (!parts.length) return [255, 255, 255];
  if (parts.length === 1) return hexToRgb(hexes[w.findIndex((x) => x > 0)]);
  return hexToRgb(spectral.mix(...parts).toString());
}

/* ---------- Light mixing (additive, like overlapping spotlights) ---------- */
function mixLight(hexes: string[], w: number[]): RGB {
  const v = [0, 0, 0]; let target = 0, tw = 0;
  hexes.forEach((h, i) => {
    if (!(w[i] > 0)) return;
    const lin = hexToRgb(h).map(toLin);
    lin.forEach((x, k) => (v[k] += x * w[i]));
    target += Math.max(...lin) * w[i]; tw += w[i];
  });
  if (!tw) return [0, 0, 0];
  target /= tw; const m = Math.max(...v) || 1;
  return v.map((x) => toSrgb(Math.min(1, (x / m) * target))) as RGB;
}

/* ---------- Digital average (what most apps do) ---------- */
function mixDigital(hexes: string[], w: number[]): RGB {
  const v = [0, 0, 0]; let tw = 0;
  hexes.forEach((h, i) => { if (!(w[i] > 0)) return; hexToRgb(h).forEach((x, k) => (v[k] += x * w[i])); tw += w[i]; });
  return (tw ? v.map((x) => x / tw) : [255, 255, 255]) as RGB;
}

export function mix(model: MixModel, hexes: string[], weights: number[]): RGB {
  return model === 'paint' ? mixPaint(hexes, weights) : model === 'light' ? mixLight(hexes, weights) : mixDigital(hexes, weights);
}

/**
 * A lookup table for the simulation: fractions are rounded to 1/Q so the
 * expensive pigment maths runs once per recipe, not once per pixel.
 */
export class MixLUT {
  private cache = new Map<number, RGB>();
  constructor(public hexes: string[], public model: MixModel, private Q = 24) {}
  get(fr: ArrayLike<number>, n: number): RGB {
    let key = 0, sum = 0;
    const q = new Array<number>(n);
    for (let i = 0; i < n; i++) sum += fr[i];
    for (let i = 0; i < n; i++) { q[i] = Math.round((fr[i] / (sum || 1)) * this.Q); key = key * (this.Q + 1) + q[i]; }
    let c = this.cache.get(key);
    if (!c) { c = mix(this.model, this.hexes.slice(0, n), q); this.cache.set(key, c); }
    return c;
  }
}

/* ---------- OKLab for "how close" and naming ---------- */
export function oklab([r, g, b]: RGB): RGB {
  const R = toLin(r), G = toLin(g), B = toLin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export const distance = (a: RGB, b: RGB) => { const A = oklab(a), B = oklab(b); return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); };
/** 100 = identical, about 0 = very different */
export const similarity = (a: RGB, b: RGB) => Math.max(0, Math.round(100 - distance(a, b) * 260));
export const luminance = ([r, g, b]: RGB) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
export const inkOn = (c: RGB) => (luminance(c) > 0.32 ? '#1d1a17' : '#fbf8f2');

const NAMES: [string, string][] = [
  ['Chalk', '#F4F1EA'], ['Bone', '#E3DAC9'], ['Oat', '#D8C8A8'], ['Sand', '#C9B28A'], ['Wheat', '#E2C68B'], ['Butter', '#F3DE8A'],
  ['Lemon', '#F2D531'], ['Marigold', '#EDA53A'], ['Apricot', '#F3A97A'], ['Tangerine', '#EE8434'], ['Terracotta', '#C2623F'], ['Rust', '#A4481E'],
  ['Brick', '#8E3B2E'], ['Coral', '#EE7A6B'], ['Salmon', '#F09C88'], ['Blush', '#E8B4B0'], ['Dusty rose', '#C08A8B'], ['Rose', '#D9607A'],
  ['Raspberry', '#B32B55'], ['Crimson', '#A51B2E'], ['Wine', '#6E1F2E'], ['Plum', '#6C3A5C'], ['Mauve', '#A47F9A'], ['Lilac', '#C3A6D6'],
  ['Lavender', '#A89BD3'], ['Violet', '#6E4BA0'], ['Indigo', '#3B3F8C'], ['Navy', '#1F2E5A'], ['Ultramarine', '#2D3FA6'], ['Cobalt', '#2F5BC2'],
  ['Cornflower', '#6E8FD8'], ['Sky', '#8EC3E6'], ['Powder blue', '#B7D3E3'], ['Teal', '#2B7A78'], ['Peacock', '#14636E'], ['Turquoise', '#3FBCB0'],
  ['Mint', '#A8DCC0'], ['Sage', '#9CAF88'], ['Eucalyptus', '#6F9A86'], ['Jade', '#2F8F62'], ['Emerald', '#1E7A4C'], ['Forest', '#2F4F3A'],
  ['Moss', '#6B7A3A'], ['Olive', '#7A7433'], ['Pistachio', '#B5C98A'], ['Lime', '#A8C536'], ['Khaki', '#A39B6B'], ['Ochre', '#C08A2E'],
  ['Caramel', '#B27A45'], ['Cinnamon', '#8F5634'], ['Cocoa', '#5E4033'], ['Espresso', '#3A2A22'], ['Taupe', '#8B7D70'], ['Stone', '#A39E93'],
  ['Pebble', '#7E7A74'], ['Slate', '#5A6470'], ['Graphite', '#3D3F43'], ['Charcoal', '#2B2B2D'], ['Ink', '#151821'], ['Storm', '#4A5568']
];
const NAME_LAB = NAMES.map(([n, h]) => [n, oklab(hexToRgb(h))] as const);
export function colorName(c: RGB): string {
  const L = oklab(c); let best = NAME_LAB[0][0], bd = 1e9;
  for (const [n, l] of NAME_LAB) { const d = Math.hypot(L[0] - l[0], L[1] - l[1], L[2] - l[2]); if (d < bd) { bd = d; best = n; } }
  return best;
}

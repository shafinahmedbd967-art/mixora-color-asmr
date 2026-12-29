import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { PaintSim } from '../lib/sim';
import { Sound } from '../lib/sound';
import { hexToRgb, luminance } from '../lib/color';

export interface BowlHandle {
  pourAt: (hex: string, x: number, y: number) => boolean;
  snapshot: () => string;
  fadeClear: () => Promise<void>;
}
interface Props {
  sim: PaintSim;
  paintHex: string;
  max: number;
  swirling: boolean;
  animated: boolean;
  onPour: () => void;
  onFull: () => void;
  onInteract: () => void;
}

interface Drop { id: number; x: number; y: number; hex: string; }

const Bowl = forwardRef<BowlHandle, Props>(function Bowl({ sim, paintHex, max, swirling, animated, onPour, onFull, onInteract }, ref) {
  const wrap = useRef<HTMLDivElement>(null);
  const big = useRef<HTMLCanvasElement>(null);
  const small = useRef<HTMLCanvasElement | null>(null);
  const dirty = useRef(true);
  const props = useRef({ swirling, animated });
  props.current = { swirling, animated };
  const [drops, setDrops] = useState<Drop[]>([]);
  const [fading, setFading] = useState(false);

  // pour with a falling drop, a ripple and a sound
  const pourAt = (hex: string, x: number, y: number) => {
    const k = sim.slot(hex, max);
    if (k < 0) { onFull(); return false; }
    const id = Math.random();
    setDrops((d) => [...d, { id, x, y, hex }]);
    setTimeout(() => {
      sim.pour(k, x, y, 1.05, 0.07 + Math.random() * 0.02);
      dirty.current = true; Sound.drop(luminance(hexToRgb(hex)));
      onPour();
    }, 330);
    setTimeout(() => setDrops((d) => d.filter((q) => q.id !== id)), 1400);
    return true;
  };

  useImperativeHandle(ref, () => ({
    pourAt,
    snapshot: () => big.current?.toDataURL('image/png') ?? '',
    fadeClear: () => new Promise<void>((res) => { setFading(true); setTimeout(() => { sim.clear(); dirty.current = true; setFading(false); res(); }, 900); })
  }));

  // render loop
  useEffect(() => {
    const N = sim.N;
    const s = document.createElement('canvas'); s.width = N; s.height = N; small.current = s;
    const sctx = s.getContext('2d')!; const img = sctx.createImageData(N, N);
    const b = big.current!, bctx = b.getContext('2d')!;
    let raf = 0, last = performance.now();
    const fit = () => { const px = Math.round(b.clientWidth * Math.min(2, window.devicePixelRatio || 1)); if (px && b.width !== px) { b.width = px; b.height = px; dirty.current = true; } };
    fit(); const ro = new ResizeObserver(fit); ro.observe(b);
    const loop = (now: number) => {
      const dt = Math.min(2.5, (now - last) / 16.7); last = now;
      if (props.current.swirling) sim.swirl(0.018 * dt);
      const moving = sim.step(dt) > 0;
      if (props.current.animated) sim.time += 0.016 * dt;
      if (moving || dirty.current || sim.dirty || props.current.animated) {
        sim.render(img); sctx.putImageData(img, 0, 0);
        bctx.clearRect(0, 0, b.width, b.height);
        bctx.imageSmoothingEnabled = true; bctx.imageSmoothingQuality = 'high';
        bctx.drawImage(s, 0, 0, b.width, b.height);
        dirty.current = false;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [sim]);

  // pointer: tap to pour, drag to stir, hover moves the light
  const drag = useRef<{ x: number; y: number; t: number; moved: boolean; id: number } | null>(null);
  const pos = (e: React.PointerEvent) => {
    const r = wrap.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const inside = (p: { x: number; y: number }) => Math.hypot(p.x - 0.5, p.y - 0.5) < 0.47;
  const onDown = (e: React.PointerEvent) => {
    const p = pos(e); if (!inside(p)) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { ...p, t: performance.now(), moved: false, id: e.pointerId };
    onInteract();
  };
  const onMove = (e: React.PointerEvent) => {
    const p = pos(e);
    const lx = 0.5 - p.x, ly = 0.5 - p.y; if (Math.hypot(lx, ly) > 0.03) { sim.light = [lx, ly]; dirty.current = true; }
    const d = drag.current; if (!d) return;
    const dist = Math.hypot(p.x - d.x, p.y - d.y);
    if (!d.moved && dist < 0.012) return;
    d.moved = true;
    const now = performance.now(), speed = dist / Math.max(8, now - d.t) * 40;
    sim.stir(d.x, d.y, p.x, p.y); dirty.current = true;
    Sound.stir(speed, Math.hypot(p.x - 0.5, p.y - 0.5) > 0.39);
    d.x = p.x; d.y = p.y; d.t = now;
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current; drag.current = null; Sound.stopStir();
    if (d && !d.moved) { const p = pos(e); if (inside(p)) pourAt(paintHex, p.x, p.y); }
  };

  return (
    <div className="bowl" ref={wrap}>
      <div className="bowl-dish" aria-hidden="true" />
      <canvas
        ref={big}
        className={`bowl-canvas${fading ? ' fading' : ''}`}
        role="img"
        aria-label="Mixing bowl. Tap to add a drop of paint, drag to stir."
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        onPointerLeave={() => { if (!drag.current) Sound.stopStir(); }}
      />
      <div className="bowl-rim" aria-hidden="true" />
      {drops.map((d) => (
        <span key={d.id} className="drop" style={{ left: `${d.x * 100}%`, top: `${d.y * 100}%`, ['--c' as string]: d.hex }}>
          <i className="drop-fall" /><i className="ripple" /><i className="ripple r2" />
        </span>
      ))}
    </div>
  );
});
export default Bowl;

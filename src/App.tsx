import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Download, Eraser, Moon, Sun, Volume2, VolumeX, Wind, BookmarkPlus, Trash2, Eye, ArrowRight, Square } from 'lucide-react';
import Bowl, { BowlHandle } from './components/Bowl';
import Tubes from './components/Tubes';
import { PaintSim, Finish } from './lib/sim';
import { PAINTS, MAX_IN_BOWL, HARMONIES } from './lib/paints';
import { mix, rgbToHex, colorName, similarity, inkOn, MixModel, RGB } from './lib/color';
import { Sound } from './lib/sound';

type Mode = 'studio' | 'match' | 'drift';
interface Swatch { id: string; hex: string; name: string; finish: Finish; recipe: { hex: string; name: string; part: number }[]; }
interface Target { rgb: RGB; hint: string[]; }

const FINISHES: { id: Finish; label: string; note: string }[] = [
  { id: 'matte', label: 'Matte', note: 'Flat and soft, a little grain, no shine.' },
  { id: 'satin', label: 'Satin', note: 'A gentle sheen that catches the light.' },
  { id: 'glossy', label: 'Glossy', note: 'Wet and shiny, sharp highlights.' },
  { id: 'metallic', label: 'Metallic', note: 'Darker shadows, bright tinted glints and flakes.' },
  { id: 'pearl', label: 'Pearl', note: 'A soft rainbow shimmer that shifts as light moves.' }
];
const MODELS: { id: MixModel; label: string; note: string }[] = [
  { id: 'paint', label: 'Paint', note: 'Real pigments: blue and yellow make green.' },
  { id: 'light', label: 'Light', note: 'Mixing light: red and green make yellow.' },
  { id: 'digital', label: 'Digital', note: 'A plain RGB average, the way most apps mix.' }
];
const nameOf = (hex: string) => PAINTS.find((p) => p.hex === hex)?.name ?? hex;
const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const store = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage may be unavailable */ } };

function newTarget(): Target {
  const pool = PAINTS.filter((p) => p.id !== 'black');
  const n = 2 + (Math.random() < 0.45 ? 1 : 0);
  const pick = [...pool].sort(() => Math.random() - 0.5).slice(0, n);
  const w = pick.map(() => 1 + Math.floor(Math.random() * 4));
  return { rgb: mix('paint', pick.map((p) => p.hex), w), hint: pick.map((p) => p.name) };
}

export default function App() {
  const sim = useMemo(() => new PaintSim(128), []);
  const bowl = useRef<BowlHandle>(null);
  const [mode, setMode] = useState<Mode>('studio');
  const [paint, setPaint] = useState(PAINTS[7].hex);
  const [custom, setCustom] = useState<string[]>([]);
  const [finish, setFinish] = useState<Finish>(() => load('mixora:finish', 'glossy'));
  const [model, setModel] = useState<MixModel>('paint');
  const [theme, setTheme] = useState<'day' | 'night'>(() => load('mixora:theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day'));
  const [sound, setSound] = useState<boolean>(() => load('mixora:sound', true));
  const [swirling, setSwirling] = useState(false);
  const [book, setBook] = useState<Swatch[]>(() => load('mixora:book', []));
  const [stats, setStats] = useState({ hexes: [] as string[], parts: [] as number[], rgb: [240, 236, 228] as RGB, mixed: 0 });
  const [toast, setToast] = useState('');
  const [target, setTarget] = useState<Target>(newTarget);
  const [hint, setHint] = useState(false);
  const [solved, setSolved] = useState(false);
  const [idle, setIdle] = useState(false);

  useEffect(() => { document.documentElement.dataset.theme = theme; store('mixora:theme', theme); }, [theme]);
  useEffect(() => { Sound.setEnabled(sound); store('mixora:sound', sound); }, [sound]);
  useEffect(() => { sim.finish = finish; store('mixora:finish', finish); }, [finish, sim]);
  useEffect(() => { sim.setModel(model); }, [model, sim]);
  useEffect(() => store('mixora:book', book), [book]);

  const say = useCallback((m: string) => { setToast(m); window.clearTimeout((say as unknown as { t: number }).t); (say as unknown as { t: number }).t = window.setTimeout(() => setToast(''), 2800); }, []);

  // read the bowl a few times a second
  useEffect(() => {
    const t = window.setInterval(() => {
      const totals = sim.totals(), sum = totals.reduce((a, b) => a + b, 0);
      const parts = totals.map((x) => (sum ? x / sum : 0));
      const rgb: RGB = sum ? mix(sim.model, sim.hexes, parts) : [240, 236, 228];
      setStats({ hexes: sim.hexes.slice(), parts, rgb, mixed: sim.mixedness() });
    }, 300);
    return () => window.clearInterval(t);
  }, [sim]);

  // Match: check closeness
  const score = stats.hexes.length ? similarity(stats.rgb, target.rgb) : 0;
  useEffect(() => {
    if (mode === 'match' && !solved && score >= 94 && stats.mixed >= 80) { setSolved(true); Sound.chime(); }
  }, [mode, score, stats.mixed, solved]);

  // Drift: pour and swirl by itself
  useEffect(() => {
    if (mode !== 'drift') { Sound.ambient(false); return; }
    let alive = true, n = 0;
    let set = HARMONIES[Math.floor(Math.random() * HARMONIES.length)].map((id) => PAINTS.find((p) => p.id === id)!.hex);
    setSwirling(true); Sound.ambient(true);
    const tick = async () => {
      if (!alive) return;
      if (n > 0 && n % 14 === 0) { await bowl.current?.fadeClear(); set = HARMONIES[Math.floor(Math.random() * HARMONIES.length)].map((id) => PAINTS.find((p) => p.id === id)!.hex); }
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.28;
      bowl.current?.pourAt(set[n % set.length], 0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r);
      n++;
    };
    tick(); const t = window.setInterval(tick, 3200);
    return () => { alive = false; window.clearInterval(t); setSwirling(false); Sound.ambient(false); };
  }, [mode]);

  // fade the chrome while drifting
  useEffect(() => {
    if (mode !== 'drift') { setIdle(false); return; }
    let t = window.setTimeout(() => setIdle(true), 3500);
    const wake = () => { setIdle(false); window.clearTimeout(t); t = window.setTimeout(() => setIdle(true), 3500); };
    addEventListener('pointermove', wake); addEventListener('keydown', wake);
    return () => { window.clearTimeout(t); removeEventListener('pointermove', wake); removeEventListener('keydown', wake); };
  }, [mode]);

  const clear = () => { sim.clear(); setSolved(false); };
  const switchMode = (m: Mode) => {
    if (m === mode) return;
    clear(); setMode(m); setSwirling(false);
    if (m === 'match') { setModel('paint'); setTarget(newTarget()); setHint(false); }
  };
  const nextTarget = () => { clear(); setTarget(newTarget()); setHint(false); setSolved(false); };
  const save = () => {
    if (!stats.hexes.length) { say('Add some paint first.'); return; }
    const hex = rgbToHex(stats.rgb);
    setBook((b) => [{ id: String(Date.now()), hex, name: colorName(stats.rgb), finish, recipe: stats.hexes.map((h, i) => ({ hex: h, name: nameOf(h), part: Math.round(stats.parts[i] * 100) })) }, ...b].slice(0, 40));
    say(`${colorName(stats.rgb)} saved to your swatch book.`);
  };
  const copy = (hex: string) => { navigator.clipboard?.writeText(hex).then(() => say(`${hex} copied.`), () => say(hex)); };
  const download = () => {
    const url = bowl.current?.snapshot(); if (!url) return;
    const a = document.createElement('a'); a.href = url; a.download = `mixora-${colorName(stats.rgb).toLowerCase().replace(/\s+/g, '-')}.png`; a.click();
  };

  // keyboard: S swirl, C clear, number keys choose a paint
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches('input, textarea')) return;
      if (e.key === 's') setSwirling((v) => !v);
      else if (e.key === 'c') clear();
      else if (/^[1-9]$/.test(e.key) && PAINTS[+e.key - 1]) setPaint(PAINTS[+e.key - 1].hex);
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });

  const hex = rgbToHex(stats.rgb), empty = !stats.hexes.length;
  const animated = finish === 'metallic' || finish === 'pearl';
  const fin = FINISHES.find((f) => f.id === finish)!;
  const DEFAULT_BLOBS = ['#F08A68', '#F4C97A', '#6FB8AE', '#F08A68', '#F4C97A'];
  const blobs = DEFAULT_BLOBS.map((d, i) => stats.hexes.length ? stats.hexes[i % stats.hexes.length] : d);
  const strip = stats.hexes.length > 1 ? `linear-gradient(90deg, ${stats.hexes.join(', ')})` : stats.hexes.length ? stats.hexes[0] : undefined;

  return (
    <div className={`app mode-${mode}${idle ? ' idle' : ''}`} style={{ ['--mix' as string]: hex, ['--strip' as string]: strip, ['--pill' as string]: empty ? undefined : hex, ['--pill-ink' as string]: empty ? undefined : inkOn(stats.rgb) }}>
      <div className="backdrop" aria-hidden="true">{blobs.map((c, i) => <span key={i} style={{ ['--c' as string]: c }} />)}</div>
      <header className="top" style={{ position: 'relative', zIndex: 1 }}>
        <div className="brand"><span className="brand-dot" aria-hidden="true" />mixora</div>
        <nav className="modes" aria-label="Mode">
          {(['studio', 'match', 'drift'] as Mode[]).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => switchMode(m)}>
              {m === 'studio' ? 'Studio' : m === 'match' ? 'Match a colour' : 'Drift'}
            </button>
          ))}
        </nav>
        <div className="top-actions">
          <button type="button" className="icon" onClick={() => setSound((s) => !s)} aria-label={sound ? 'Mute sounds' : 'Turn sounds on'} title={sound ? 'Sound on' : 'Sound off'}>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
          <button type="button" className="icon" onClick={() => setTheme((t) => (t === 'day' ? 'night' : 'day'))} aria-label="Switch day and night studio" title={theme === 'day' ? 'Night studio' : 'Day studio'}>{theme === 'day' ? <Moon size={18} /> : <Sun size={18} />}</button>
        </div>
      </header>

      <main className="studio" style={{ position: 'relative', zIndex: 1 }}>
        <section className="table">
          {mode === 'drift' && <p className="drift-note">Nothing to do here. Watch the colours fold into each other, and breathe slowly.</p>}
          {mode === 'match' && (
            <div className="target-card">
              <div className="pair">
                <div className="sw big" style={{ background: rgbToHex(target.rgb) }}><span style={{ color: inkOn(target.rgb) }}>Target</span></div>
                <div className="sw big" style={{ background: empty ? 'transparent' : hex }}><span style={{ color: empty ? 'inherit' : inkOn(stats.rgb) }}>{empty ? 'Your mix' : 'Your mix'}</span></div>
              </div>
              <div className="score">
                <b>{empty ? '–' : `${score}%`}</b>
                <span>{solved ? 'A beautiful match.' : empty ? 'Pick paints and start pouring.' : score >= 94 ? 'So close. Keep stirring until it is even.' : score >= 80 ? 'Getting warm.' : 'Keep adjusting.'}</span>
              </div>
              <div className="match-actions">
                {!solved && <button type="button" className="ghost" onClick={() => setHint((h) => !h)}><Eye size={15} />{hint ? target.hint.join(' · ') : 'Show the paints'}</button>}
                <button type="button" className={solved ? 'solid' : 'ghost'} onClick={nextTarget}>{solved ? 'Next colour' : 'Skip'} <ArrowRight size={15} /></button>
              </div>
            </div>
          )}
          <div className={`bowl-wrap finish-${finish}`}>
            <Bowl ref={bowl} sim={sim} paintHex={paint} max={MAX_IN_BOWL} swirling={swirling} animated={animated}
              onPour={() => setSolved(false)} onFull={() => say('The bowl holds five colours. Clear it to start a new mix.')} onInteract={() => {}} />
            {empty && mode !== 'drift' && <p className="bowl-hint">Tap the bowl to add a drop. Drag to stir.</p>}
          </div>
          <div className="bowl-tools">
            <button type="button" className={swirling ? 'solid' : 'ghost'} onClick={() => setSwirling((v) => !v)} title="Swirl (S)"><Wind size={16} />{swirling ? 'Swirling' : 'Swirl'}</button>
            <button type="button" className="ghost" onClick={clear} title="Clear (C)"><Eraser size={16} />Clear</button>
            <button type="button" className="ghost" onClick={download} disabled={empty}><Download size={16} />Save image</button>
            {mode === 'drift' && <button type="button" className="ghost" onClick={() => switchMode('studio')}><Square size={14} />Stop</button>}
          </div>
          <Tubes paints={[...PAINTS, ...custom.map((h, i) => ({ id: 'c' + i, name: 'Your colour', hex: h }))]} selected={paint} inBowl={stats.hexes}
            onSelect={setPaint} onCustom={(h) => { setCustom((c) => [...c.filter((x) => x !== h), h].slice(-3)); setPaint(h); }} />
        </section>

        <aside className="side">
          <div className="result">
            <div className="result-sw" style={{ background: empty ? 'transparent' : hex }} />
            <div>
              <p className="label">{empty ? 'Empty bowl' : 'Your colour'}</p>
              <h2>{empty ? 'Start with a drop' : colorName(stats.rgb)}</h2>
              {!empty && <button type="button" className="hex" onClick={() => copy(hex)} title="Copy">{hex} <Copy size={13} /></button>}
            </div>
          </div>
          {!empty && (
            <div className="mixed">
              <div className="meter"><i style={{ width: `${stats.mixed}%` }} /></div>
              <span>{stats.hexes.length < 2 ? 'Add a second colour to mix' : stats.mixed >= 92 ? 'Fully blended' : stats.mixed >= 60 ? `Blended ${stats.mixed}%` : `Marbled · blended ${stats.mixed}%`}</span>
            </div>
          )}
          {!empty && (
            <ul className="recipe" aria-label="Recipe">
              {stats.hexes.map((h, i) => (
                <li key={h}><i style={{ background: h }} /><span>{nameOf(h)}</span><b>{Math.round(stats.parts[i] * 100)}%</b><em style={{ width: `${stats.parts[i] * 100}%`, background: h }} /></li>
              ))}
            </ul>
          )}

          <h3>Finish</h3>
          <div className="finishes" role="radiogroup" aria-label="Finish">
            {FINISHES.map((f) => (
              <button key={f.id} type="button" role="radio" aria-checked={finish === f.id} className={`fin fin-${f.id}`} onClick={() => setFinish(f.id)}>
                <i style={{ ['--c' as string]: empty ? '#9aa7b8' : hex }} /><span>{f.label}</span>
              </button>
            ))}
          </div>
          <p className="note">{fin.note} Move the pointer over the bowl to move the light.</p>

          {mode === 'studio' && (<>
            <h3>How colours mix</h3>
            <div className="seg" role="radiogroup" aria-label="Mixing model">
              {MODELS.map((m) => <button key={m.id} type="button" role="radio" aria-checked={model === m.id} onClick={() => setModel(m.id)}>{m.label}</button>)}
            </div>
            <p className="note">{MODELS.find((m) => m.id === model)!.note}</p>
          </>)}

          <button type="button" className="solid wide" onClick={save} disabled={empty} style={empty ? undefined : { background: hex, color: inkOn(stats.rgb), textShadow: 'none' }}><BookmarkPlus size={16} />Save to swatch book</button>

          {book.length > 0 && (<>
            <h3>Swatch book <small>{book.length}</small></h3>
            <ul className="book">
              {book.map((s) => (
                <li key={s.id}>
                  <button type="button" className="chip" style={{ background: s.hex }} onClick={() => copy(s.hex)} title={`Copy ${s.hex}`}><span style={{ color: inkOn([parseInt(s.hex.slice(1, 3), 16), parseInt(s.hex.slice(3, 5), 16), parseInt(s.hex.slice(5, 7), 16)]) }}>{s.hex}</span></button>
                  <div className="book-meta"><b>{s.name}</b><span>{s.recipe.map((r) => `${r.name} ${r.part}%`).join(' · ')}</span></div>
                  <button type="button" className="icon sm" aria-label={`Remove ${s.name}`} onClick={() => setBook((b) => b.filter((x) => x.id !== s.id))}><Trash2 size={14} /></button>
                </li>
              ))}
            </ul>
          </>)}
        </aside>
      </main>

      <div className={`toast${toast ? ' show' : ''}`} role="status" aria-live="polite">{toast}</div>
    </div>
  );
}

import { useRef } from 'react';
import { Plus } from 'lucide-react';
import { Paint } from '../lib/paints';
import { hexToRgb, inkOn } from '../lib/color';

interface Props {
  paints: Paint[];
  selected: string;
  inBowl: string[];
  onSelect: (hex: string) => void;
  onCustom: (hex: string) => void;
}

function Tube({ hex }: { hex: string }) {
  return (
    <svg viewBox="0 0 40 92" aria-hidden="true">
      <defs>
        <linearGradient id="metal" x1="0" x2="1">
          <stop offset="0" stopColor="#bdb8ad" /><stop offset=".45" stopColor="#f4f1ea" /><stop offset="1" stopColor="#a39d92" />
        </linearGradient>
      </defs>
      <rect x="14" y="2" width="12" height="11" rx="2.5" fill="#2b2724" />
      <rect x="16" y="12" width="8" height="5" fill="url(#metal)" />
      <path d="M8 18h24l2 6v52l-3 10H9L6 76V24z" fill="url(#metal)" />
      <path d="M6 32h28v34H6z" fill={hex} />
      <path d="M6 32h28v34H6z" fill="url(#metal)" opacity=".18" />
      <path d="M9 86h22v4H9z" fill="#8f897e" />
    </svg>
  );
}

export default function Tubes({ paints, selected, inBowl, onSelect, onCustom }: Props) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <div className="tubes" role="radiogroup" aria-label="Paints">
      {paints.map((p) => (
        <button
          key={p.id} type="button" role="radio" aria-checked={selected === p.hex}
          className={`tube${selected === p.hex ? ' on' : ''}${inBowl.includes(p.hex) ? ' used' : ''}`}
          onClick={() => onSelect(p.hex)} title={p.name}
        >
          <Tube hex={p.hex} />
          <span className="tube-name" style={{ background: p.hex, color: inkOn(hexToRgb(p.hex)) }}>{p.name}</span>
        </button>
      ))}
      <button type="button" className="tube custom" onClick={() => picker.current?.click()} title="Mix in any colour">
        <span className="custom-ic"><Plus size={18} /></span>
        <span className="tube-name">Your colour</span>
        <input ref={picker} type="color" className="sr" defaultValue="#7aa6c2" onChange={(e) => onCustom(e.target.value.toUpperCase())} aria-label="Pick your own colour" />
      </button>
    </div>
  );
}

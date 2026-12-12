// Disc editor: one of 7 patterns, two colours from the video's palette (or any colour), a random
// button, and a warning when another team already has a disc that looks the same.

import { motion } from 'motion/react';
import type { Kit } from '../domain/types';
import { PALETTE, PATTERNS, PATTERN_LABEL, randomKit, sameLook } from '../domain/kits';
import { EASE_BACK } from '../lib/motion';
import { Disc } from './Disc';
import { IconDice, IconPlus, IconSwap } from './icons';

const NAMES: Record<string, string> = {
  '#FFC629': 'galben',
  '#22232B': 'negru',
  '#FFFFFF': 'alb',
  '#E4252F': 'roșu',
  '#1797BF': 'turcoaz',
  '#1FAE69': 'verde',
  '#FF7F27': 'portocaliu',
  '#7B4BE0': 'violet',
  '#6CCBF4': 'bleu',
  '#FF6FA8': 'roz',
  '#A6D63E': 'verde lime',
  '#8E1B2C': 'vișiniu',
};

function ColorRow({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  const custom = !PALETTE.some((c) => c.toUpperCase() === value.toUpperCase());
  return (
    <fieldset className="ke-colors">
      <legend>{label}</legend>
      <div className="ke-swatches">
        {PALETTE.map((c) => (
          <button
            key={c}
            type="button"
            className={`ke-sw ${c.toUpperCase() === value.toUpperCase() ? 'on' : ''}`}
            style={{ background: c }}
            aria-label={NAMES[c] ?? c}
            aria-pressed={c.toUpperCase() === value.toUpperCase()}
            onClick={() => onChange(c)}
          />
        ))}
        <label className={`ke-sw ke-custom ${custom ? 'on' : ''}`} style={custom ? { background: value } : undefined} title="Altă culoare">
          {!custom && <IconPlus size={16} />}
          <input type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} aria-label={`${label}: altă culoare`} />
        </label>
      </div>
    </fieldset>
  );
}

export function KitEditor({ value, onChange, others = [] }: { value: Kit; onChange: (k: Kit) => void; others?: { name: string; kit: Kit }[] }) {
  const clash = others.find((o) => sameLook(o.kit, value));
  return (
    <div className="ke">
      <div className="ke-preview">
        <motion.span key={`${value.pattern}${value.a}${value.b}`} initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={{ duration: 0.4, ease: EASE_BACK }} style={{ display: 'block' }}>
          <Disc kit={value} size={116} label="Bila echipei" />
        </motion.span>
      </div>
      <fieldset className="ke-patterns">
        <legend>Model</legend>
        <div className="ke-pat-grid">
          {PATTERNS.map((p) => (
            <button key={p} type="button" className={`ke-pat ${p === value.pattern ? 'on' : ''}`} aria-pressed={p === value.pattern} onClick={() => onChange({ ...value, pattern: p })}>
              <Disc kit={{ ...value, pattern: p }} size={40} />
              <span>{PATTERN_LABEL[p]}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <ColorRow label="Culoarea 1" value={value.a} onChange={(a) => onChange({ ...value, a })} />
      {value.pattern !== 'solid' && <ColorRow label="Culoarea 2" value={value.b} onChange={(b) => onChange({ ...value, b })} />}
      <div className="ke-actions">
        <button type="button" className="btn ghost" onClick={() => onChange(randomKit())}>
          <IconDice size={20} />
          Aleator
        </button>
        {value.pattern !== 'solid' && (
          <button type="button" className="btn ghost" onClick={() => onChange({ ...value, a: value.b, b: value.a })}>
            <IconSwap size={20} />
            Inversează
          </button>
        )}
      </div>
      {clash && (
        <p className="ke-warn" role="alert">
          Seamănă cu bila echipei {clash.name}. Alege alt model sau altă culoare.
        </p>
      )}
    </div>
  );
}

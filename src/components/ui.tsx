import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { Duration, TimeUnit } from '../engine/types';
import { I } from './Icons';

/* ---------- Numbers: empty means unknown, 0 means zero ---------- */
export function NumField({
  label,
  value,
  onChange,
  suffix,
  prefix,
  min = 0,
  max,
  step = 'any',
  hint,
  placeholder = 'Not set',
  id,
}: {
  label: string;
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  suffix?: string;
  prefix?: string;
  min?: number;
  max?: number;
  step?: number | 'any';
  hint?: string;
  placeholder?: string;
  id?: string;
}) {
  const auto = useId();
  const fid = id || auto;
  const [text, setText] = useState(value === null || value === undefined ? '' : String(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(value === null || value === undefined ? '' : String(value));
  }, [value]);
  const n = text.trim() === '' ? null : Number(text);
  const invalid = n !== null && (Number.isNaN(n) || (min !== undefined && n < min) || (max !== undefined && n > max));
  return (
    <div className="field">
      <label htmlFor={fid}>{label}</label>
      <div className={`inputwrap${invalid ? ' invalid' : ''}`}>
        {prefix && <span className="affix">{prefix}</span>}
        <input
          id={fid}
          inputMode="decimal"
          value={text}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={hint || invalid ? `${fid}-h` : undefined}
          onFocus={() => (focused.current = true)}
          onBlur={() => {
            focused.current = false;
            setText(value === null || value === undefined ? '' : String(value));
          }}
          onChange={(e) => {
            const t = e.target.value.replace(/,/g, '');
            setText(t);
            if (t.trim() === '') onChange(null);
            else {
              const v = Number(t);
              if (!Number.isNaN(v) && v >= (min ?? -Infinity) && v <= (max ?? Infinity)) onChange(v);
            }
          }}
        />
        {suffix && <span className="affix">{suffix}</span>}
      </div>
      {(hint || invalid) && (
        <div id={`${fid}-h`} className={`hint${invalid ? ' err' : ''}`}>
          {invalid ? `Enter a number${min !== undefined ? ` of at least ${min}` : ''}${max !== undefined ? ` and at most ${max}` : ''}.` : hint}
        </div>
      )}
    </div>
  );
}

const UNIT_LABEL: Record<TimeUnit, string> = { min: 'minutes', h: 'hours', d: 'business days' };

export function DurationField({ label, value, onChange, hint }: { label: string; value: Duration; onChange: (d: Duration) => void; hint?: string }) {
  const fid = useId();
  const [text, setText] = useState(value.value === null ? '' : String(value.value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(value.value === null ? '' : String(value.value));
  }, [value.value]);
  const n = text.trim() === '' ? null : Number(text);
  const invalid = n !== null && (Number.isNaN(n) || n < 0);
  return (
    <div className="field">
      <label htmlFor={fid}>{label}</label>
      <div className={`inputwrap${invalid ? ' invalid' : ''}`}>
        <input
          id={fid}
          inputMode="decimal"
          value={text}
          placeholder="Not set"
          aria-invalid={invalid || undefined}
          onFocus={() => (focused.current = true)}
          onBlur={() => {
            focused.current = false;
            setText(value.value === null ? '' : String(value.value));
          }}
          onChange={(e) => {
            const t = e.target.value;
            setText(t);
            if (t.trim() === '') onChange({ ...value, value: null });
            else {
              const v = Number(t);
              if (!Number.isNaN(v) && v >= 0) onChange({ ...value, value: v });
            }
          }}
        />
        <select aria-label={`${label} unit`} value={value.unit} onChange={(e) => onChange({ ...value, unit: e.target.value as TimeUnit })}>
          {(['min', 'h', 'd'] as TimeUnit[]).map((u) => (
            <option key={u} value={u}>
              {UNIT_LABEL[u]}
            </option>
          ))}
        </select>
      </div>
      {(hint || invalid) && <div className={`hint${invalid ? ' err' : ''}`}>{invalid ? 'Time cannot be negative.' : hint}</div>}
    </div>
  );
}

export function TextField({ label, value, onChange, multiline, placeholder }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean; placeholder?: string }) {
  const fid = useId();
  return (
    <div className="field">
      <label htmlFor={fid}>{label}</label>
      {multiline ? (
        <textarea id={fid} value={value} placeholder={placeholder} rows={3} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={fid} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

export function SelectField<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const fid = useId();
  return (
    <div className="field">
      <label htmlFor={fid}>{label}</label>
      <select id={fid} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Toggle({ label, checked, onChange, desc }: { label: string; checked: boolean; onChange: (v: boolean) => void; desc?: string }) {
  const fid = useId();
  return (
    <div className="toggle">
      <button id={fid} role="switch" aria-checked={checked} className={`switch${checked ? ' on' : ''}`} onClick={() => onChange(!checked)}>
        <span />
      </button>
      <label htmlFor={fid}>
        {label}
        {desc && <small>{desc}</small>}
      </label>
    </div>
  );
}

export function Chips({ options, value, onChange, label }: { options: { id: string; label: string }[]; value: string[]; onChange: (v: string[]) => void; label: string }) {
  return (
    <fieldset className="chips">
      <legend>{label}</legend>
      <div>
        {options.map((o) => {
          const on = value.includes(o.id);
          return (
            <button key={o.id} type="button" aria-pressed={on} className={`chip${on ? ' on' : ''}`} onClick={() => onChange(on ? value.filter((x) => x !== o.id) : [...value, o.id])}>
              {on && <I.check size={13} />}
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/* ---------- Modal ---------- */
export function Modal({ title, onClose, children, wide, footer }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; footer?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    el?.querySelector<HTMLElement>('input,button,select,textarea,[tabindex]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && el) {
        const f = [...el.querySelectorAll<HTMLElement>('a,button,input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.hasAttribute('disabled'));
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) {
          e.preventDefault();
          f[f.length - 1].focus();
        } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) {
          e.preventDefault();
          f[0].focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <header>
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>
            <I.close />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>
  );
}

/* ---------- Toasts ---------- */
type Toast = { id: number; text: string; tone?: 'ok' | 'warn' };
let toasts: Toast[] = [];
const tsubs = new Set<() => void>();
export function toast(text: string, tone: Toast['tone'] = 'ok') {
  const t = { id: Date.now() + Math.random(), text, tone };
  toasts = [...toasts, t];
  tsubs.forEach((f) => f());
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    tsubs.forEach((f) => f());
  }, 3600);
}
export function Toasts() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((x) => x + 1);
    tsubs.add(f);
    return () => {
      tsubs.delete(f);
    };
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone || ''}`}>
          {t.tone === 'warn' ? <I.alert size={16} /> : <I.check size={16} />}
          {t.text}
        </div>
      ))}
    </div>
  );
}

/* ---------- Bars ---------- */
export function BarRow({ label, value, max, display, tone = 'green', onClick }: { label: string; value: number; max: number; display: string; tone?: 'green' | 'amber' | 'blue' | 'grey'; onClick?: () => void }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`barrow${onClick ? ' clickable' : ''}`} onClick={onClick}>
      <span className="barlabel">{label}</span>
      <span className="bartrack">
        <span className={`barfill ${tone}`} style={{ width: `${pct}%` }} />
      </span>
      <span className="barval num">{display}</span>
    </Tag>
  );
}

/* ---------- Clipboard and downloads ---------- */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied to clipboard');
    return true;
  } catch {
    toast('Copying was blocked by the browser. Select the text and copy it manually.', 'warn');
    return false;
  }
}

type Downloads = { save: (r: { filename: string; data: string | Blob }) => Promise<{ status: string }> } | null;
let dlPromise: Promise<Downloads> | null = null;
function getDownloads(): Promise<Downloads> {
  const c = (window as unknown as { claude?: { use: (n: string) => Promise<unknown> } }).claude;
  if (!c || typeof c.use !== 'function') return Promise.resolve(null);
  if (!dlPromise) dlPromise = c.use('downloads').then((d) => d as Downloads).catch(() => null);
  return dlPromise;
}
/** Warm the capability early so a later click can use it. */
export function warmDownloads() {
  getDownloads();
}

/** Save a file. Returns true only if the save was actually accepted. */
export async function saveFile(filename: string, data: string | Blob): Promise<boolean> {
  const d = await Promise.race([getDownloads(), new Promise<Downloads>((r) => setTimeout(() => r(null), 1500))]);
  if (d) {
    try {
      const r = await d.save({ filename, data });
      if (r.status === 'saved' || r.status === 'delivered') {
        toast(`${filename} is ready`);
        return true;
      }
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'declined') toast('Download cancelled', 'warn');
      else toast('This view cannot save files. Use Copy instead.', 'warn');
      return false;
    }
  }
  // Outside the Claude viewer: ordinary browser download.
  try {
    const blob = typeof data === 'string' ? new Blob([data]) : data;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast(`Downloading ${filename}`);
    return true;
  } catch {
    toast('Downloads are not available here. Use Copy instead.', 'warn');
    return false;
  }
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

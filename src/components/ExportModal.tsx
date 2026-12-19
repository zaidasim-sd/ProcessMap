import { useEffect, useState } from 'react';
import { track } from '../analytics';
import { rateFor } from '../engine/calc';
import type { Process } from '../engine/types';
import { NODE_TYPE_LABEL } from '../engine/types';
import { toMinutes } from '../engine/units';
import { nav } from '../router';
import { diagramSVG } from './Diagram';
import { I } from './Icons';
import { copyText, Modal, saveFile, warmDownloads } from './ui';

const safeName = (s: string) => s.replace(/[^A-Za-z0-9 ._-]+/g, '').replace(/\s+/g, ' ').trim() || 'process';

export function processCSV(p: Process): string {
  const q = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const hpd = p.settings.workingHoursPerDay;
  const dn = new Map(p.departments.map((d) => [d.id, d.name]));
  const head = ['Step', 'Type', 'Department', 'Role', 'Active time (min)', 'Waiting time (min)', 'Employees', 'Hourly labour cost', 'Other direct cost', 'Rework probability (%)', 'Rework duration (min)', 'Capacity per day', 'Work mode', 'Systems', 'Improvement notes'];
  const rows = p.nodes
    .filter((n) => n.type !== 'annotation')
    .map((n) => [
      n.label,
      NODE_TYPE_LABEL[n.type],
      n.departmentId ? dn.get(n.departmentId) : '',
      n.role,
      toMinutes(n.active, hpd),
      toMinutes(n.waiting, hpd),
      n.employees,
      ['start', 'end', 'decision'].includes(n.type) ? '' : rateFor(p, n),
      n.otherCost,
      n.reworkProbability,
      toMinutes(n.reworkDuration, hpd),
      n.capacityPerDay,
      n.mode,
      n.systems.join('; '),
      n.tags.join('; '),
    ]);
  return [head, ...rows].map((r) => r.map(q).join(',')).join('\n');
}

export async function svgToPng(svg: string, w: number, h: number, scale = 2): Promise<Blob> {
  const img = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej(new Error('image'));
    img.src = url;
  });
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * scale);
  c.height = Math.ceil(h * scale);
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, w, h);
  URL.revokeObjectURL(url);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('png'))), 'image/png'));
}

export function ExportModal({ process, onClose }: { process: Process; onClose: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => warmDownloads(), []);
  const base = safeName(process.name) + (process.variant === 'proposed' ? ' - proposed' : '');
  const json = () => JSON.stringify(process, null, 2);
  const done = async (fmt: string, ok: boolean) => {
    if (ok) track('export_completed', { export_format: fmt });
    setBusy(null);
  };
  const rows: { fmt: string; title: string; desc: string; save: () => Promise<void>; copy?: () => string }[] = [
    {
      fmt: 'png',
      title: 'PNG image',
      desc: 'The process diagram as a high-resolution image.',
      save: async () => {
        const { svg, w, h } = diagramSVG(process);
        try {
          const blob = await svgToPng(svg, w, h);
          await done('png', await saveFile(`${base}.png`, blob));
        } catch {
          setBusy(null);
        }
      },
    },
    {
      fmt: 'svg',
      title: 'SVG diagram',
      desc: 'A scalable vector drawing for documents and presentations.',
      save: async () => done('svg', await saveFile(`${base}.svg`, diagramSVG(process).svg)),
      copy: () => diagramSVG(process).svg,
    },
    { fmt: 'csv', title: 'CSV step data', desc: 'One row per step with its operational assumptions.', save: async () => done('csv', await saveFile(`${base}.csv`, processCSV(process))), copy: () => processCSV(process) },
    {
      fmt: 'json',
      title: 'JSON process model',
      desc: 'The complete model. You can import it again from My processes.',
      save: async () => done('json', await saveFile(`${base}.json`, json())),
      copy: json,
    },
  ];
  return (
    <Modal title="Export" onClose={onClose}>
      <ul className="export-list">
        {rows.map((r) => (
          <li key={r.fmt}>
            <div>
              <strong>{r.title}</strong>
              <p>{r.desc}</p>
            </div>
            <div className="row gap8">
              {r.copy && (
                <button className="btn ghost sm" onClick={() => copyText(r.copy!())}>
                  <I.copy size={15} /> Copy
                </button>
              )}
              <button
                className="btn sm"
                disabled={busy !== null}
                onClick={async () => {
                  setBusy(r.fmt);
                  await r.save();
                }}
              >
                <I.export size={15} /> {busy === r.fmt ? 'Preparing…' : 'Download'}
              </button>
            </div>
          </li>
        ))}
        <li>
          <div>
            <strong>Management report</strong>
            <p>Preview the report, then download it as a printable HTML file. Direct PDF export is not part of this prototype.</p>
          </div>
          <button
            className="btn sm"
            onClick={() => {
              onClose();
              nav('report', process.id);
            }}
          >
            Open report preview
          </button>
        </li>
      </ul>
      <p className="fine">Files are generated in your browser. Nothing is uploaded.</p>
    </Modal>
  );
}

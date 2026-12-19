import { useState } from 'react';
import type { Process } from '../engine/types';
import { updateProcess } from '../store';
import { I } from './Icons';
import { Modal } from './ui';

export function ShareModal({ process, onClose }: { process: Process; onClose: () => void }) {
  const [email, setEmail] = useState('');
  const options: { v: Process['visibility']; title: string; desc: string }[] = [
    { v: 'private', title: 'Private', desc: 'Only you can open this process.' },
    { v: 'shared-readonly', title: 'Anyone with the link can view', desc: 'Read-only access through a link you control.' },
    { v: 'shared-edit', title: 'Anyone with the link can edit', desc: 'Editing access through a link you control.' },
  ];
  return (
    <Modal title={`Share “${process.name}”`} onClose={onClose}>
      <div className="notice">
        <I.lock size={16} />
        <span>
          Sharing links need a secure account and storage service, which this prototype does not have. No link is created and nothing leaves your browser. The settings below show how sharing will work.
        </span>
      </div>
      <fieldset className="radio-list">
        <legend>Who can access</legend>
        {options.map((o) => (
          <label key={o.v} className={process.visibility === o.v ? 'on' : ''}>
            <input type="radio" name="vis" checked={process.visibility === o.v} onChange={() => updateProcess(process.id, (p) => ({ ...p, visibility: o.v }))} />
            <span>
              <strong>{o.title}</strong>
              <small>{o.desc}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="field">
        <label htmlFor="share-link">Link</label>
        <div className="inputwrap disabled">
          <input id="share-link" disabled value={process.visibility === 'private' ? 'Sharing is off' : 'Available once accounts are enabled'} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="invite">Invite workspace members</label>
        <div className="row gap8">
          <div className="inputwrap disabled grow">
            <input id="invite" type="email" placeholder="name@company.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled />
          </div>
          <button className="btn sm" disabled>
            Invite
          </button>
        </div>
        <div className="hint">Workspace members, comments on steps, version history and access revocation are planned for a later release.</div>
      </div>
      <p className="fine">Processes are private by default. ProcessMap never publishes a process unless its owner turns sharing on.</p>
    </Modal>
  );
}

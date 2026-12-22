import { createRoot } from 'react-dom/client';
import '@xyflow/react/dist/base.css';
import './styles.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);

// Label stacked table cells on narrow screens with their column heading.
new MutationObserver(() => {
  for (const c of document.querySelectorAll<HTMLTableCellElement>('.stack td:not([data-l])')) {
    let i = 0;
    let p: Element | null = c;
    while ((p = p.previousElementSibling)) i += (p as HTMLTableCellElement).colSpan;
    c.dataset.l = c.closest('table')?.querySelector('thead tr')?.children[i]?.textContent || '';
  }
}).observe(document.body, { childList: true, subtree: true });

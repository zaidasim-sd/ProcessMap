import { lazy, Suspense, useEffect } from 'react';
import { AppLayout } from './components/Site';
import { Empty, Toasts, warmDownloads } from './components/ui';
import { nav, PROCESS_VIEWS, useRoute } from './router';
import { setLastOpened, setPrefs, useStore } from './store';
import { Landing } from './views/Landing';
import { ProcessesView, SettingsView, SharedView, StartView, TemplatesView } from './views/Workspace';
import { AboutView, ContactView, EnquiryView, NotFoundView, PlansView, PrivacyView, TermsView, ThankYouView } from './views/Commercial';

const EditorView = lazy(() => import('./editor/Editor').then((m) => ({ default: m.EditorView })));
const AnalysisView = lazy(() => import('./views/AnalysisView').then((m) => ({ default: m.AnalysisView })));
const CompareView = lazy(() => import('./views/CompareView').then((m) => ({ default: m.CompareView })));
const DocumentView = lazy(() => import('./views/DocumentView').then((m) => ({ default: m.DocumentView })));
const ReportView = lazy(() => import('./views/ReportView').then((m) => ({ default: m.ReportView })));

function ConsentBar() {
  const c = useStore((s) => s.prefs.analyticsConsent);
  if (c !== null) return null;
  return (
    <div className="consent-bar" role="region" aria-label="Usage events">
      <span>This prototype can record anonymous usage events in this browser tab to show how analytics would work. Nothing is sent anywhere, and no process content is ever included.</span>
      <div className="row gap8">
        <button className="btn ghost sm" onClick={() => setPrefs({ analyticsConsent: false })}>
          Decline
        </button>
        <button className="btn sm" onClick={() => setPrefs({ analyticsConsent: true })}>
          Allow
        </button>
      </div>
    </div>
  );
}

function RouteLoading() {
  return (
    <main className="route-loading" role="status" aria-label="Loading page">
      <span className="route-loading-mark" aria-hidden="true" />
      <strong>Loading ProcessMap</strong>
      <span className="muted small">Preparing this view…</span>
      <div className="route-loading-preview" aria-hidden="true">
        <i /><i /><i />
      </div>
    </main>
  );
}

export function App() {
  const route = useRoute();
  const process = useStore((s) => (route.id ? s.processes[route.id] : undefined));
  useEffect(() => warmDownloads(), []);
  useEffect(() => {
    if (process) setLastOpened(process.id);
  }, [process?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  let body: React.ReactNode;
  if (PROCESS_VIEWS.includes(route.view)) {
    if (!process)
      body = (
        <AppLayout view="processes">
          <Empty title="This process is not in this browser" action={<button className="btn primary" onClick={() => nav('processes')}>Go to My Processes</button>}>
            Processes are stored only in the browser where they were created. It may have been removed, or this page may be open in a different browser.
          </Empty>
        </AppLayout>
      );
    else if (route.view === 'map') body = <EditorView key={process.id} process={process} />;
    else if (route.view === 'analysis') body = <AnalysisView process={process} />;
    else if (route.view === 'compare') body = <CompareView process={process} />;
    else if (route.view === 'document') body = <DocumentView process={process} />;
    else body = <ReportView process={process} />;
  } else {
    switch (route.view) {
      case 'start':
        body = <StartView />;
        break;
      case 'templates':
        body = <TemplatesView />;
        break;
      case 'processes':
        body = <ProcessesView />;
        break;
      case 'shared':
        body = <SharedView />;
        break;
      case 'preferences':
        body = <SettingsView />;
        break;
      case 'plans':
        body = <PlansView />;
        break;
      case 'enquiry':
        body = <EnquiryView processId={route.id} />;
        break;
      case 'about':
        body = <AboutView />;
        break;
      case 'privacy':
        body = <PrivacyView />;
        break;
      case 'terms':
        body = <TermsView />;
        break;
      case 'contact':
        body = <ContactView />;
        break;
      case 'thank-you':
        body = <ThankYouView />;
        break;
      case 'notfound':
        body = <NotFoundView />;
        break;
      default:
        body = <Landing />;
    }
  }
  return (
    <>
      <Suspense fallback={<RouteLoading />}>{body}</Suspense>
      <ConsentBar />
      <Toasts />
    </>
  );
}

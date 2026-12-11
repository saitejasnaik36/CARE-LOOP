import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function isThirdPartyExtensionError(source?: string, stack?: string, message?: string): boolean {
  const combined = `${source ?? ''} ${stack ?? ''} ${message ?? ''}`;
  return (
    combined.includes('chrome-extension://') ||
    combined.includes('moz-extension://') ||
    combined.includes('safari-extension://') ||
    (combined.includes('Cannot set property fetch') && combined.includes('which has only a getter'))
  );
}

// Defensive guard: prevent injected browser extensions from throwing unhandled errors
// that disrupt preview error reporting when host frames expose getter-only globals.
window.addEventListener(
  'error',
  (event: ErrorEvent) => {
    if (
      isThirdPartyExtensionError(
        event.filename,
        event.error instanceof Error ? event.error.stack : undefined,
        event.message
      )
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true
);

window.addEventListener(
  'unhandledrejection',
  (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const msg = reason instanceof Error ? reason.message : String(reason ?? '');
    const stack = reason instanceof Error ? reason.stack : undefined;
    if (isThirdPartyExtensionError(undefined, stack, msg)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  },
  true
);

createRoot(document.getElementById('root')!).render(<App />);

import './utils/apiLogger';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { tanstackQueryClient } from './utils/tanstackQuery';
import { initGlobalStabilityGuards } from './utils/stabilityMonitor';
import ErrorBoundary from './components/ErrorBoundary';
import App from './App.tsx';
import { AppProvider } from './context/AppContext.tsx';
import './index.css';

initGlobalStabilityGuards();

// Guard against sandboxed iframe modal exceptions
if (typeof window !== 'undefined') {
  const nativeAlert = window.alert;
  window.alert = (message?: any) => {
    try {
      if (nativeAlert) nativeAlert(message);
    } catch {
      console.warn('[Notice]:', message);
    }
  };

  const nativeConfirm = window.confirm;
  window.confirm = (message?: string) => {
    try {
      if (nativeConfirm) return nativeConfirm(message);
    } catch {
      console.warn('[Notice confirm]:', message);
      return true;
    }
    return true;
  };

  // Global Google Maps Platform quota defense
  (window as any).gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };
  const origError = console.error;
  console.error = (...args: unknown[]) => {
    origError.apply(console, args);
    const msg = args.map((a) => String(a)).join(' ');
    if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  };
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={tanstackQueryClient}>
        <AppProvider>
          <App />
        </AppProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);

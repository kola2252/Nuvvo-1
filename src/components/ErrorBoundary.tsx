/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Global Application Error Boundary
 * Catches uncaught runtime exceptions in the component tree, prevents blank white screens,
 * and presents a graceful recovery UI with automatic reload capabilities.
 */

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { RefreshCw, AlertTriangle, Home } from 'lucide-react';
import { recordDiagnostic, sanitizeDiagnosticMessage } from '../utils/stabilityMonitor';

interface Props {
  children: ReactNode;
  isolate?: boolean;
  sectionName?: string;
  resetKey?: string | number | null;
  onReset?: () => void;
  silentOnIsolate?: boolean;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidUpdate(prevProps: Props) {
    if (
      this.state.hasError &&
      this.props.resetKey !== undefined &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false, error: null, errorInfo: null });
    }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const label = this.props.sectionName ? `ErrorBoundary:${this.props.sectionName}` : 'ErrorBoundary';
    const msg = String(error?.message || error || '');
    recordDiagnostic(label, msg, 'error');
    console.error(`[Nuvvo ${label} Caught Exception]:`, error, errorInfo);
    this.setState({ error, errorInfo });

    // Recover automatically from stale dev/lazy chunk mismatches where React and ReactDOM loaded mismatched bundle versions
    const isHookDispatcherMismatch =
      /Invalid hook call|Cannot read properties of null \(reading 'use(?:State|Effect|Ref|Memo|Callback|Context)'\)/i.test(
        msg
      );
    if (isHookDispatcherMismatch && typeof window !== 'undefined') {
      try {
        const lastReload = Number(sessionStorage.getItem('nuvvo_hook_reload_at') || '0');
        if (!Number.isFinite(lastReload) || Date.now() - lastReload > 15000) {
          sessionStorage.setItem('nuvvo_hook_reload_at', String(Date.now()));
          window.location.reload();
        }
      } catch {}
    }
  }

  private handleRetrySection = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    try {
      this.props.onReset?.();
    } catch {}
  };

  private handleReload = () => {
    try {
      // Clear transient session caches that may have caused state corruption
      sessionStorage.removeItem('nuvvo_splash_seen');
    } catch {}
    window.location.reload();
  };

  private handleResetToHome = () => {
    try {
      localStorage.removeItem('nuvvo_app_page');
    } catch {}
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      const safeDetail = this.state.error?.message
        ? sanitizeDiagnosticMessage(this.state.error.message)
        : '';

      if (this.props.isolate) {
        if (this.props.silentOnIsolate) {
          return null;
        }
        return (
          <div className="w-full max-w-lg mx-auto my-6 px-4">
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-5 shadow-md text-center space-y-3.5">
              <div className="w-12 h-12 mx-auto bg-orange-100 dark:bg-orange-950/40 text-orange-600 rounded-2xl flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-black text-zinc-900 dark:text-zinc-100">
                  {this.props.sectionName ? `${this.props.sectionName} Recovered Safely` : 'Section Recovered Safely'}
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  A temporary rendering issue was isolated so the rest of Nuvvo keeps running normally.
                </p>
              </div>
              {safeDetail && (
                <p className="text-[10.5px] font-mono text-rose-600 dark:text-rose-400 bg-slate-100 dark:bg-zinc-800/80 px-3 py-2 rounded-xl truncate">
                  {safeDetail}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={this.handleRetrySection}
                  className="px-4 py-2 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-extrabold text-xs rounded-xl transition cursor-pointer inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Section</span>
                </button>
                <button
                  type="button"
                  onClick={this.handleResetToHome}
                  className="px-4 py-2 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 font-bold text-xs rounded-xl transition cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>Go to Home</span>
                </button>
              </div>
            </div>
          </div>
        );
      }

      return (
        <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 flex flex-col items-center justify-center p-6 text-zinc-900 dark:text-zinc-100 font-sans">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-5">
            <div className="w-16 h-16 mx-auto bg-orange-100 dark:bg-orange-950/40 text-orange-600 rounded-2xl flex items-center justify-center shadow-inner">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-zinc-900 dark:text-zinc-100">
                Nuvvo Screen Recovery
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                A temporary rendering exception occurred. We have saved your cart and account details safely.
              </p>
            </div>

            {safeDetail && (
              <div className="p-3 bg-slate-100 dark:bg-zinc-800/80 rounded-xl text-left border border-slate-200 dark:border-zinc-700/60 overflow-hidden">
                <p className="text-[10px] font-mono font-bold text-zinc-400 uppercase tracking-wider mb-1">
                  Diagnostic Detail:
                </p>
                <p className="text-xs font-mono text-rose-600 dark:text-rose-400 truncate">
                  {safeDetail}
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full py-3 px-4 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-extrabold text-xs rounded-xl shadow-md shadow-orange-500/20 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reload Application</span>
              </button>

              <button
                type="button"
                onClick={this.handleResetToHome}
                className="w-full py-3 px-4 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 font-bold text-xs rounded-xl transition flex items-center justify-center gap-2 cursor-pointer border border-slate-200 dark:border-zinc-700"
              >
                <Home className="w-4 h-4" />
                <span>Go to Home</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

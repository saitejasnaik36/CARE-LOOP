import React from 'react';
import { AlertTriangle, RotateCcw, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  resetKey?: string;
  onResetData?: () => void;
  scope?: 'app' | 'screen';
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('MedCore UI ErrorBoundary caught error:', error, errorInfo);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  handleResetData = () => {
    try {
      if (this.props.onResetData) {
        this.props.onResetData();
      } else {
        localStorage.removeItem('medcore_hospital_state_v2');
      }
    } catch {
      // ignore storage errors
    }
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      const isAppScope = this.props.scope === 'app';
      return (
        <div
          className={`flex items-center justify-center p-6 ${
            isAppScope ? 'min-h-screen bg-surface' : 'min-h-[360px]'
          }`}
          role="alert"
        >
          <div className="bg-surface-card border border-outline-subtle rounded-xl shadow-sm max-w-md w-full p-6 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-critical-container text-critical shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-headline text-[18px] font-semibold text-dark-navy">
                  Something interrupted this view
                </h2>
                <p className="text-[13px] text-on-surface-muted mt-1">
                  MedCore caught an unexpected error so the rest of the workspace stays protected.
                </p>
              </div>
            </div>

            {this.state.errorMessage && (
              <p className="font-mono text-[12px] text-on-critical-container bg-critical-container/60 border border-critical/20 rounded p-3 break-words">
                {this.state.errorMessage}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-outline-subtle">
              <button
                type="button"
                onClick={this.handleRetry}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary font-label text-[13px] font-semibold hover:bg-dark-navy transition-colors"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Try Again</span>
              </button>
              <button
                type="button"
                onClick={this.handleResetData}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-surface-card border border-outline text-on-surface font-label text-[13px] font-semibold hover:bg-surface-subtle transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Reset Demo Data</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

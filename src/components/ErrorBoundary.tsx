import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : 'An unexpected interface error occurred while rendering DentFlow PMS.';
    return { hasError: true, message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-[#F7F5F0] flex items-center justify-center p-4 safe-pt footer-badge-safe">
          <div className="w-full max-w-md rounded-2xl border border-[#E5DFD3] bg-[#FFFEFB] p-6 shadow-[0_24px_64px_rgba(20,43,60,0.16)] space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#B94D4D]/12 border border-[#B94D4D]/30 text-[#B94D4D]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-base font-bold text-[#172B3A]">
                Something went wrong in this view
              </h1>
              <p className="mt-1.5 text-xs text-[#68747C] leading-relaxed">
                Your clinic data in Google Sheets is safe. Reload the workspace or retry to
                continue.
              </p>
              {this.state.message && (
                <p className="mt-3 rounded-xl bg-[#EFECE4] border border-[#E5DFD3] px-3 py-2 text-[11px] font-mono text-[#3C4D58] break-words">
                  {this.state.message}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="min-h-[42px] rounded-xl border border-[#DFD7C8] bg-[#F4F0E7] px-4 py-2 text-xs font-semibold text-[#172B3A] hover:bg-[#EAE4D6]"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-[15px] bg-[#142B3C] shadow-[0_6px_18px_rgba(20,43,60,0.18)] border border-[#E8D6B3]/25 px-4 py-2 text-xs font-semibold text-[#FFFEFB] hover:bg-[#203D50]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reload App
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

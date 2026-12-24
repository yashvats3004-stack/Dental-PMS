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
        <div className="min-h-[100dvh] bg-[#0B0D10] flex items-center justify-center p-4 safe-pt footer-badge-safe">
          <div className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#171C22] p-6 shadow-[0_24px_64px_rgba(0,0,0,0.55)] space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#E36B6B]/12 border border-[#E36B6B]/30 text-[#E36B6B]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-base font-bold text-[#F5F5F2]">
                Something went wrong in this view
              </h1>
              <p className="mt-1.5 text-xs text-[#A6ADB7] leading-relaxed">
                Your clinic data in Google Sheets is safe. Reload the workspace or retry to
                continue.
              </p>
              {this.state.message && (
                <p className="mt-3 rounded-xl bg-[#12161B] border border-white/[0.08] px-3 py-2 text-[11px] font-mono text-[#C7CDD6] break-words">
                  {this.state.message}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="min-h-[42px] rounded-xl border border-white/12 bg-[#1D242C] px-4 py-2 text-xs font-semibold text-[#F5F5F2] hover:bg-[#252E38]"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 min-h-[42px] rounded-xl bg-[#D6B46A] px-4 py-2 text-xs font-semibold text-[#0B0D10] hover:bg-[#E8CC8D]"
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

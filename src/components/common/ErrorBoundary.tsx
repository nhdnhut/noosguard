import { Component, type ErrorInfo, type ReactNode } from 'react';
import { WarningOctagon } from '@phosphor-icons/react';

interface Props {
  children: ReactNode;
  title?: string;
  description?: string;
  reloadLabel?: string;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('NoosGuard UI Boundary caught error:', error, info.componentStack);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="mx-auto my-16 max-w-xl rounded-xl border border-rose-500/40 bg-[var(--ng-bg-surface)] p-8 text-[var(--ng-text-primary)] shadow-xl"
        >
          <div className="mb-3 flex items-center gap-2 text-rose-500">
            <WarningOctagon size={22} weight="bold" aria-hidden="true" />
            <h1 className="font-display text-lg font-bold">
              {this.props.title ?? 'Unexpected UI Error'}
            </h1>
          </div>
          <p className="mb-6 text-sm text-[var(--ng-text-secondary)]">
            {this.props.description ??
              'A local rendering error occurred. No sensitive data was transmitted.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="cf-btn cf-btn-primary cf-btn-sweep min-h-[44px] cursor-pointer rounded-full px-5 py-2 text-sm font-semibold"
          >
            <span className="relative z-10">{this.props.reloadLabel ?? 'Reload page'}</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

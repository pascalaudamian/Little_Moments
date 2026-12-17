import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, Home } from 'lucide-react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  isChunkLoadError: boolean;
}

function detectChunkError(error: unknown): boolean {
  const msg = error instanceof Error ? `${error.name} ${error.message}` : String(error || '');
  return (
    /chunkloaderror|loading chunk|failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module/i.test(
      msg
    )
  );
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = {
    hasError: false,
    isChunkLoadError: false,
  };

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    return {
      hasError: true,
      isChunkLoadError: detectChunkError(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[AppErrorBoundary] Unhandled UI error:', error.message, info.componentStack);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleGoHome = (): void => {
    this.setState({ hasError: false, isChunkLoadError: false });
    if (window.location.pathname !== '/') {
      window.location.assign('/');
    } else {
      window.location.reload();
    }
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="min-h-screen flex items-center justify-center px-4 py-12"
        style={{
          backgroundColor: 'var(--app-background, #FBF5EE)',
          color: 'var(--app-text, #2B1D1F)',
        }}
        role="alert"
      >
        <div
          className="max-w-md w-full rounded-2xl border p-8 text-center shadow-lg"
          style={{
            backgroundColor: 'var(--app-surface, #FFFDF9)',
            borderColor: 'var(--app-border, #E5D4C7)',
          }}
        >
          <h1
            className="font-serif-display text-2xl sm:text-3xl font-medium"
            style={{ color: 'var(--app-text, #2B1D1F)' }}
          >
            {this.state.isChunkLoadError
              ? 'A fresh version is ready'
              : 'Something went wrong'}
          </h1>
          <p
            className="mt-2.5 text-sm leading-relaxed"
            style={{ color: 'var(--app-muted, #6E5953)' }}
          >
            {this.state.isChunkLoadError
              ? 'A new update was published or your connection dropped while loading this view. Reload the page to continue safely.'
              : 'We hit an unexpected issue displaying this screen. Your saved memories remain safe.'}
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={this.handleReload}
              className="app-btn-primary min-h-[44px] px-5 py-2.5 text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload Page</span>
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="app-btn-secondary min-h-[44px] px-5 py-2.5 text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <Home className="w-4 h-4" />
              <span>Go to Home</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

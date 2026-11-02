import { Component, type ErrorInfo, type ReactNode } from 'react';
import { WatchNowLogo } from '../WatchNowLogo';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('WatchNow Uncaught Error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleClearAndHome = () => {
    localStorage.removeItem('watchnow_token');
    localStorage.removeItem('watchnow_user');
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary-screen">
          <div className="error-boundary-card">
            <div className="error-boundary-header">
              <WatchNowLogo size={32} />
              <span className="error-badge">SIGNAL INTERRUPTED</span>
            </div>

            <h1 className="error-headline">Something went off-screen</h1>
            <p className="error-subtext">
              The projector encountered an unexpected glitch. Your saved state is protected.
            </p>

            {this.state.error?.message && (
              <div className="error-technical-box">
                <code>{this.state.error.message}</code>
              </div>
            )}

            <div className="error-actions">
              <button
                type="button"
                className="error-action-primary"
                onClick={this.handleReload}
              >
                🔄 Refresh Experience
              </button>
              <button
                type="button"
                className="error-action-secondary"
                onClick={this.handleClearAndHome}
              >
                🏠 Return to Sign In
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

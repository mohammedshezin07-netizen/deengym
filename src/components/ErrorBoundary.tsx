import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Keep console diagnostic local only; no remote telemetry
    console.error('[DeenGym ErrorBoundary]', error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
    try {
      window.location.reload();
    } catch {
      // Fallback already clears local error state
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            backgroundColor: '#000000',
            color: '#f4f5f7',
            textAlign: 'center',
            fontFamily: 'system-ui, -apple-system, sans-serif',
          }}
        >
          <h1 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '8px' }}>
            Something went wrong
          </h1>
          <p
            style={{
              fontSize: '13px',
              color: '#8b95a1',
              maxWidth: '300px',
              lineHeight: 1.5,
              marginBottom: '20px',
            }}
          >
            Your offline data is completely safe in local storage. Tap below to reload cleanly.
          </p>
          {this.state.message && (
            <p
              style={{
                fontSize: '11px',
                color: '#f87171',
                maxWidth: '320px',
                marginBottom: '18px',
                wordBreak: 'break-word',
              }}
            >
              {this.state.message}
            </p>
          )}
          <button
            type="button"
            onClick={this.handleReset}
            style={{
              minHeight: '44px',
              padding: '0 22px',
              borderRadius: '14px',
              border: 'none',
              backgroundColor: '#10b981',
              color: '#000000',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Reload App
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

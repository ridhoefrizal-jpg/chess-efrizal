import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (error) {
      return (
        <div className="p-4 text-ivory">
          <h1 className="text-2xl font-semibold">Terjadi error</h1>
          <p className="mt-3 break-words text-base text-gold">
            {error.name}: {error.message}
          </p>
          <pre className="mt-3 whitespace-pre-wrap text-[10px] text-stone">
            {String(error.stack ?? '').slice(0, 600)}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

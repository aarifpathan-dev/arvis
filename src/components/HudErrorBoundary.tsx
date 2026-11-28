import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  message: string | null;
}

export class HudErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { message: null };

  static getDerivedStateFromError(error: Error): State {
    return { message: error.message || 'Unknown core fault' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(error, info);
  }

  render(): ReactNode {
    if (this.state.message) {
      return (
        <div role="alert" className="m-6 border border-amber-glow/70 bg-obsidian p-4 text-sm text-amber-glow">
          CORE FAULT // {this.state.message}
        </div>
      );
    }
    return this.props.children;
  }
}

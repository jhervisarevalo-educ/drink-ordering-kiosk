// src/app/StorageErrorBoundary.tsx
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { isFatalStorageError, StorageError, toStorageError } from '../db/errors';
import { FatalErrorScreen } from '../shared/ui/FatalErrorScreen';

interface StorageErrorBoundaryProps {
  onRetry: () => void;
  children: ReactNode;
}

interface StorageErrorBoundaryState {
  fatalError: StorageError | null;
}

export class StorageErrorBoundary extends Component<
  StorageErrorBoundaryProps,
  StorageErrorBoundaryState
> {
  state: StorageErrorBoundaryState = { fatalError: null };

  static getDerivedStateFromError(error: unknown): StorageErrorBoundaryState {
    if (error instanceof StorageError && isFatalStorageError(error)) {
      return { fatalError: error };
    }
    return { fatalError: toStorageError(error) };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('Unhandled application error:', error, info.componentStack);
  }

  private handleRetry = () => {
    this.setState({ fatalError: null });
    this.props.onRetry();
  };

  render(): ReactNode {
    if (this.state.fatalError) {
      return (
        <FatalErrorScreen
          error={this.state.fatalError}
          onRetry={this.handleRetry}
        />
      );
    }

    return this.props.children;
  }
}

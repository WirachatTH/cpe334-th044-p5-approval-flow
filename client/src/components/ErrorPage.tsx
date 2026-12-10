import { Component, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

// F-10 part E (contract §2.1, AC-F10-09): when a screen fails while it renders, the user sees this page instead of a
// blank one. It shows no technical detail; React still reports the error on the browser console for developers.

export function ErrorPage() {
  return (
    <main className="centered">
      <h1>Something went wrong</h1>
      <p>Please reload the page.</p>
      <button type="button" onClick={() => window.location.reload()}>
        Reload
      </button>
    </main>
  );
}

interface BoundaryProps {
  children: ReactNode;
  // The address: going to another one leaves the error page.
  resetKey: string;
}

interface BoundaryState {
  failed: boolean;
  resetKey: string;
}

class Boundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: BoundaryProps, state: BoundaryState): Partial<BoundaryState> | null {
    return props.resetKey === state.resetKey ? null : { failed: false, resetKey: props.resetKey };
  }

  render() {
    return this.state.failed ? <ErrorPage /> : this.props.children;
  }
}

// Wraps the routes, so that every screen is covered.
export function ScreenErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Boundary resetKey={pathname}>{children}</Boundary>;
}

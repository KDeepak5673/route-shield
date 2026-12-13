import { Component, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";

interface Props {
  area: string;
  children: ReactNode;
}
export default class RenderBoundary extends Component<Props> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section
        role="alert"
        className="grid min-h-0 place-items-center overflow-auto bg-app-background p-4"
      >
        <div className="max-w-md space-y-3 rounded-xl border border-border bg-surface p-4 text-sm shadow-sm">
          <h2 className="flex items-center gap-2 font-semibold text-brand-primary">
            <TriangleAlert size={18} aria-hidden />
            Unable to display {this.props.area}
          </h2>
          <p className="text-secondary">
            Something went wrong while displaying this view. Try reopening it.
          </p>
          <button
            type="button"
            className="min-h-11 rounded-lg bg-brand-primary px-4 font-semibold text-white hover:bg-brand-hover"
            onClick={() => this.setState({ failed: false })}
          >
            Reopen {this.props.area}
          </button>
        </div>
      </section>
    );
  }
}

import { Component, type ReactNode } from "react";

export default class Crash extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="p-6"><p>Something went wrong.</p><button className="btn mt-3" onClick={() => location.reload()}>Reload</button></div>
    ) : this.props.children;
  }
}

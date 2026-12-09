import { Component, type ReactNode } from 'react'

/** If anything in the game crashes, show a way back instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error(error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="crash">
        <div className="dialog">
          <div className="stack-12">
            <span className="label">Something went wrong</span>
            <h1 className="dialog-title">The board slipped off the table</h1>
            <p className="lede">Reload to set it up again. Your best time is saved.</p>
          </div>
          <div className="dialog-actions">
            <button className="btn primary" onClick={() => location.reload()}>
              Reload
            </button>
          </div>
        </div>
      </div>
    )
  }
}

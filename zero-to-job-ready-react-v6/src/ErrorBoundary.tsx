import React from 'react'

declare global {
  interface Window {
    __LEARNX_FORCE_RENDER_ERROR?: boolean
  }
}

type Props = { children: React.ReactNode }
type State = { error: Error | null }

// FX-001: top-level render safety net, separate from storage handling.
// It only recovers from unexpected render crashes with a simple fallback;
// guarded persistence writes (localStorage failures) are handled in App and
// FirstLaunch and never rely on this boundary.
export default class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('LearnX render error:', error, info.componentStack)
  }

  reset = () => {
    window.__LEARNX_FORCE_RENDER_ERROR = false
    this.setState({ error: null })
  }

  render() {
    if (this.state.error) {
      return (
        <div className="error-boundary-fallback" role="alert">
          <b>Something went wrong</b>
          <p>The app hit an unexpected error and paused. Your saved data was not changed.</p>
          <button type="button" className="black-action" onClick={this.reset}>Try again</button>
        </div>
      )
    }
    return this.props.children
  }
}

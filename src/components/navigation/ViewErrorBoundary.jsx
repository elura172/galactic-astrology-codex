import React from 'react'

/** @type {typeof ReactComponentBase} */
const ReactComponent = React.Component

export default class ViewErrorBoundary extends ReactComponent {
  constructor(props) {
    super(props)
    this.state = {
      hasError: false,
      error: null,
      retryKey: 0,
    }
    this.handleRetry = this.handleRetry.bind(this)
    this.handleReturnHome = this.handleReturnHome.bind(this)
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      error,
    }
  }

  componentDidCatch(error, errorInfo) {
    console.error('View render error:', error, errorInfo)
  }

  componentDidUpdate(prevProps) {
    if (prevProps.activeTab !== this.props.activeTab && this.state.hasError) {
      this.setState({
        hasError: false,
        error: null,
      })
    }
  }

  handleRetry() {
    this.setState((prev) => ({
      hasError: false,
      error: null,
      retryKey: prev.retryKey + 1,
    }))
  }

  handleReturnHome() {
    this.setState({
      hasError: false,
      error: null,
    })
    this.props.onReturnHome?.()
  }

  render() {
    if (this.state.hasError) {
      const errorMessage = this.state.error?.message || 'An unexpected error interrupted this view.'
      return (
        <section
          className="astrolabe-error-boundary"
          role="alert"
          aria-live="assertive"
        >
          <p className="astrolabe-error-kicker">View Recovery</p>
          <h2>This view could not be opened</h2>
          <p className="astrolabe-error-copy">
            The chamber module failed to load or encountered a runtime error. You can retry loading this view or return to the Rings.
          </p>
          <p className="astrolabe-error-detail">{errorMessage}</p>
          <div className="astrolabe-error-actions">
            <button
              type="button"
              className="astrolabe-error-btn is-primary"
              onClick={this.handleRetry}
            >
              Retry
            </button>
            <button
              type="button"
              className="astrolabe-error-btn"
              onClick={this.handleReturnHome}
            >
              Return to Rings
            </button>
          </div>
        </section>
      )
    }

    return (
      <React.Fragment key={this.state.retryKey}>
        {this.props.children}
      </React.Fragment>
    )
  }
}

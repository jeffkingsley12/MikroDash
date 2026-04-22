import { Component } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null, errorInfo: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo })
    console.error('ErrorBoundary caught an error:', error, errorInfo)
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null })
    if (this.props.onReset) {
      this.props.onReset()
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            padding: '2rem',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '50vh',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.1)',
              padding: '1.5rem',
              borderRadius: '1rem',
              marginBottom: '1.5rem',
              color: 'var(--danger)',
            }}
          >
            <AlertTriangle size={48} />
          </div>
          <h2 style={{ marginBottom: '0.75rem', fontSize: '1.5rem' }}>Something went wrong</h2>
          <p style={{ color: 'var(--text-dim)', marginBottom: '1.5rem', maxWidth: '400px' }}>
            An error occurred while rendering this component. Try refreshing the page or clicking below to
            reset.
          </p>
          {this.state.error && (
            <div
              style={{
                background: 'rgba(0,0,0,0.3)',
                padding: '1rem',
                borderRadius: '8px',
                marginBottom: '1.5rem',
                maxWidth: '600px',
                fontFamily: 'var(--font-mono)',
                fontSize: '12px',
                color: 'var(--danger)',
                textAlign: 'left',
                overflow: 'auto',
                maxHeight: '150px',
              }}
            >
              {this.state.error.toString()}
            </div>
          )}
          <button className="btn-primary" onClick={this.handleReset}>
            <RefreshCw size={16} />
            Try Again
          </button>
        </div>
      )
    }

    return this.props.children
  }
}

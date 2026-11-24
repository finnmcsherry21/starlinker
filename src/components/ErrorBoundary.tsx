import { Component, type ReactNode } from 'react'
import { Button } from '@/components/ui'

type State = { error: Error | null }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="rounded-lg border border-fail/40 bg-fail/10 p-4">
        <h2 className="font-semibold">This view hit an error.</h2>
        <p className="mt-1 text-sm text-muted">{this.state.error.message}</p>
        <Button className="mt-3" variant="secondary" onClick={() => this.setState({ error: null })}>
          Try again
        </Button>
      </div>
    )
  }
}

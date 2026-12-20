import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertCircle, RefreshCw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo)
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null })
    window.location.reload()
  }

  private handleClearStorageAndReset = () => {
    try {
      localStorage.removeItem('lastImageDetails')
      localStorage.removeItem('zenith_image_history')
      sessionStorage.removeItem('lastImageDetails')
    } catch {
      // ignore
    }
    this.setState({ hasError: false, error: null })
    window.location.reload()
  }

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }

      const isQuotaError =
        this.state.error?.name === 'QuotaExceededError' ||
        this.state.error?.message?.toLowerCase().includes('quota')

      return (
        <div className="min-h-screen bg-black text-white flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-zinc-900/90 border border-zinc-800 rounded-2xl p-6 text-center shadow-2xl backdrop-blur-xl">
            <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>

            <h2 className="text-xl font-semibold text-zinc-100 mb-2">
              {isQuotaError ? 'Browser Storage Quota Reached' : 'Something went wrong'}
            </h2>

            <p className="text-sm text-zinc-400 mb-6">
              {isQuotaError
                ? 'Large generated image previews filled local browser storage. Clearing cached previews will restore normal operation immediately.'
                : (this.state.error?.message || 'An unexpected error occurred while rendering the page.')}
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                variant="outline"
                onClick={this.handleReset}
                className="border-zinc-700 hover:bg-zinc-800 text-zinc-200"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Reload Page
              </Button>
              <Button
                variant="destructive"
                onClick={this.handleClearStorageAndReset}
                className="bg-red-600 hover:bg-red-500 text-white"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Clear Cached Previews
              </Button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

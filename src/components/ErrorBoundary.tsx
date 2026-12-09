import { Component, type ErrorInfo, type ReactNode } from "react"
import { AlertTriangle, RefreshCw, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { isChunkLoadError } from "@/lib/lazyWithRetry"

interface ErrorBoundaryProps {
  children: ReactNode
  /** Render centered across the full viewport (used for the root boundary). */
  fullScreen?: boolean
}

interface ErrorBoundaryState {
  error: Error | null
}

/**
 * Catches rendering and lazy-load failures so an error on one page never unmounts
 * the entire application to a blank screen.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("UI ErrorBoundary caught an error:", error, info.componentStack)
  }

  private handleRetry = () => {
    this.setState({ error: null })
  }

  private handleReload = () => {
    window.location.reload()
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    const chunkError = isChunkLoadError(error)
    const title = chunkError ? "App update available" : "Something went wrong loading this page"
    const description = chunkError
      ? "A newer version of the panel was deployed or a page module failed to load. Reload to continue."
      : error.message || "An unexpected rendering error occurred."

    const card = (
      <Card className="mx-auto w-full max-w-md border-[#E8DFD1] bg-white shadow-sm">
        <CardContent className="flex flex-col items-center gap-4 py-8 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-amber-100 text-amber-800">
            <AlertTriangle className="size-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-serif-display text-lg font-semibold text-[#2B1E16]">{title}</h2>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {!chunkError && (
              <Button variant="outline" size="sm" onClick={this.handleRetry}>
                <RotateCcw className="size-4" />
                Try again
              </Button>
            )}
            <Button size="sm" onClick={this.handleReload}>
              <RefreshCw className="size-4" />
              Reload page
            </Button>
          </div>
        </CardContent>
      </Card>
    )

    if (this.props.fullScreen) {
      return (
        <div className="flex min-h-dvh w-full items-center justify-center p-6">
          {card}
        </div>
      )
    }

    return <div className="py-12">{card}</div>
  }
}

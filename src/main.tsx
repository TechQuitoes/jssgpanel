import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { Toaster } from '@/components/ui/sonner'
import { tryRecoverFromChunkError } from '@/lib/lazyWithRetry'

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  tryRecoverFromChunkError()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fullScreen>
      <App />
      <Toaster position="top-right" richColors />
    </ErrorBoundary>
  </StrictMode>,
)

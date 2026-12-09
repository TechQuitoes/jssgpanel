import { lazy, type ComponentType, type LazyExoticComponent } from "react"

const CHUNK_RELOAD_STORAGE_KEY = "jssg-chunk-reload-at"
const RELOAD_COOLDOWN_MS = 10_000

const CHUNK_ERROR_PATTERNS = [
  "failed to fetch dynamically imported module",
  "importing a module script failed",
  "error loading dynamically imported module",
  "loading chunk",
  "loading css chunk",
  "unable to preload css",
  "chunkloaderror",
  "expected a javascript module script",
]

/**
 * Returns true when an error was caused by a failed/stale lazy JS or CSS chunk
 * (for example, an open tab requesting a hashed asset replaced by a new deploy).
 */
export function isChunkLoadError(error: unknown): boolean {
  if (!error) return false
  const name = error instanceof Error ? error.name.toLowerCase() : ""
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === "string"
        ? error.toLowerCase()
        : ""
  if (name === "chunkloaderror") return true
  return CHUNK_ERROR_PATTERNS.some((pattern) => message.includes(pattern))
}

/**
 * Reloads the page at most once within `RELOAD_COOLDOWN_MS` to pick up the latest
 * `index.html` and chunk hashes after a deployment. Returns true if a reload was
 * triggered, or false if a reload already ran recently (preventing infinite loops).
 */
export function tryRecoverFromChunkError(): boolean {
  if (typeof window === "undefined") return false
  try {
    const now = Date.now()
    const raw = window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY)
    const lastReloadAt = raw ? Number(raw) : 0
    if (Number.isFinite(lastReloadAt) && now - lastReloadAt < RELOAD_COOLDOWN_MS) {
      return false
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now))
    window.location.reload()
    return true
  } catch {
    return false
  }
}

/**
 * Drop-in replacement for `React.lazy` that automatically recovers once from
 * stale deployment chunk errors instead of crashing the React tree.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer()
    } catch (error) {
      if (isChunkLoadError(error) && tryRecoverFromChunkError()) {
        // Keep <Suspense> fallback visible while the browser completes its reload.
        return new Promise<{ default: T }>(() => {})
      }
      throw error
    }
  })
}

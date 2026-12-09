import { useCallback, useEffect, useId, useRef, useState } from "react"
import { translate } from "@/lib/language"
import { DEFAULT_STALE_TIME, memoryCache } from "@/lib/cache"

export interface UseDataOptions<T> {
  /** Resource-scoped cache key. Strongly recommended so minified builds never collide. */
  key?: string
  /** Time in ms before cached data is considered stale. Default: 5 minutes (300,000ms). */
  staleTime?: number
  /** If true, bypasses in-memory cache and always fetches fresh. Default: false. */
  skipCache?: boolean
  /** Initial fallback data if cache is empty. */
  initialData?: T
}

function serializeKey(keyPart: unknown): string {
  if (keyPart === undefined || keyPart === null) return ""
  if (
    typeof keyPart === "string" ||
    typeof keyPart === "number" ||
    typeof keyPart === "boolean"
  ) {
    return String(keyPart)
  }
  try {
    return JSON.stringify(keyPart)
  } catch {
    return String(keyPart)
  }
}

function deriveCacheKey(instanceId: string, reloadKey: unknown, explicitKey?: string): string {
  const reloadStr = serializeKey(reloadKey)
  if (explicitKey) {
    return `${explicitKey}::${reloadStr}`
  }
  // Never derive keys from `loader.toString()`, which collides across chunks after minification.
  return `useData::${instanceId}::${reloadStr}`
}

export function useData<T>(
  loader: () => Promise<T>,
  reloadKey: unknown = 0,
  options?: UseDataOptions<T> | string
) {
  const opts = typeof options === "string" ? { key: options } : options || {}
  const {
    key: explicitKey,
    staleTime = DEFAULT_STALE_TIME,
    skipCache = false,
    initialData,
  } = opts

  const instanceId = useId()
  const cacheKey = deriveCacheKey(instanceId, reloadKey, explicitKey)

  // Initialize state synchronously from cache.
  // Also derive from cache when cacheKey changes (e.g. pagination) for 0 ms transitions.
  const [state, setState] = useState<{
    cacheKey: string
    data: T | null
    loading: boolean
    error: Error | null
  }>(() => {
    const cached = skipCache ? null : memoryCache.get<T>(cacheKey, staleTime)
    return {
      cacheKey,
      data: cached ? cached.data : (initialData ?? null),
      loading: !cached,
      error: null,
    }
  })

  const [version, setVersion] = useState(0)

  const activeRef = useRef(true)
  const currentKeyRef = useRef(cacheKey)
  const loaderRef = useRef(loader)
  const initialDataRef = useRef(initialData)

  useEffect(() => {
    loaderRef.current = loader
    initialDataRef.current = initialData
  })

  const executeFetch = useCallback(
    async (isBackground = false) => {
      if (!isBackground && currentKeyRef.current === cacheKey) {
        setState((prev) => ({
          cacheKey,
          data: prev.cacheKey === cacheKey ? prev.data : (initialDataRef.current ?? null),
          loading: true,
          error: null,
        }))
      }

      try {
        // Deduplicate in-flight promises across components
        let promise = memoryCache.getInFlight<T>(cacheKey)
        if (!promise) {
          promise = loaderRef.current()
          memoryCache.setInFlight(cacheKey, promise)
        }

        const freshData = await promise
        memoryCache.set(cacheKey, freshData)

        if (activeRef.current && currentKeyRef.current === cacheKey) {
          setState({
            cacheKey,
            data: freshData,
            loading: false,
            error: null,
          })
        }
        return freshData
      } catch (e: unknown) {
        if (activeRef.current && currentKeyRef.current === cacheKey) {
          const err =
            e instanceof Error
              ? e
              : new Error(translate("Something went wrong while loading data."))
          setState((prev) => ({
            cacheKey,
            data: prev.cacheKey === cacheKey ? prev.data : (initialDataRef.current ?? null),
            loading: false,
            error: err,
          }))
        }
        throw e
      }
    },
    [cacheKey]
  )

  useEffect(() => {
    activeRef.current = true
    currentKeyRef.current = cacheKey

    const cached = skipCache ? null : memoryCache.get<T>(cacheKey, staleTime)

    if (cached) {
      // If data is stale (> 5 mins), revalidate in the background silently
      if (cached.isStale) {
        executeFetch(true).catch(() => {
          // Background revalidation failure preserves existing cached data
        })
      }
    } else {
      // Cold cache: fetch with loading=true
      executeFetch(false).catch(() => {
        // Error state handled inside executeFetch
      })
    }

    // Subscribe to any cache update for this key (e.g. from background refresh or other tabs)
    const unsubscribe = memoryCache.subscribe((updatedKey, updatedData) => {
      if (updatedKey === cacheKey && activeRef.current) {
        setState({
          cacheKey,
          data: updatedData as T,
          loading: false,
          error: null,
        })
      }
    })

    return () => {
      activeRef.current = false
      unsubscribe()
    }
  }, [cacheKey, staleTime, skipCache, version, executeFetch])

  const reload = useCallback(() => {
    // Explicit user reload: invalidate cache entry and force fresh network call
    memoryCache.delete(cacheKey)
    setVersion((v) => v + 1)
    return executeFetch(false)
  }, [cacheKey, executeFetch])

  if (state.cacheKey !== cacheKey) {
    const cached = skipCache ? null : memoryCache.get<T>(cacheKey, staleTime)
    return {
      data: cached ? cached.data : (initialData ?? null),
      loading: !cached,
      error: null,
      reload,
    }
  }

  return { data: state.data, loading: state.loading, error: state.error, reload }
}

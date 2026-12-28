import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { toast } from "sonner"
import { Skeleton } from "@/components/ui/skeleton"
import { AUTH_UNAUTHORIZED_EVENT } from "@/lib/apiClient"
import { isAdminRole, signInAsAdmin, signOut as clearSession, getSignedInUser, getStoredUser, isSignedIn, adminOnlyAccessMessage } from "@/services/api/session"
import { getMyProfile } from "@/services/api/profile"
import type { UserAccount, UserProfile } from "@/types"

type AuthStatus = "loading" | "authenticated" | "anonymous"

interface AuthContextValue {
  user: UserAccount | null
  profile: UserProfile | null
  profileLoading: boolean
  status: AuthStatus
  isAdmin: boolean
  signIn: (credentials: { identifier: string; password: string; rememberMe?: boolean }) => Promise<UserAccount>
  signOut: () => void
  refreshProfile: () => Promise<UserProfile | null>
  refreshUser: () => Promise<UserAccount | null>
}

const AuthContext = createContext<AuthContextValue | null>(null)

/**
 * Single owner of the admin session. The token lives in `lib/apiClient` and the cached user in
 * `services/api/session`; this provider only hydrates them into React state and keeps them in
 * sync, so there is a single auth system for the whole app.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [status, setStatus] = useState<AuthStatus>("loading")
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    if (!isSignedIn()) {
      if (mounted.current) setProfile(null)
      return null
    }
    if (mounted.current) setProfileLoading(true)
    try {
      const next = await getMyProfile({ skipCache: true })
      if (mounted.current) setProfile(next)
      return next
    } catch {
      if (mounted.current) setProfile(null)
      return null
    } finally {
      if (mounted.current) setProfileLoading(false)
    }
  }, [])

  const refreshUser = useCallback(async (): Promise<UserAccount | null> => {
    if (!isSignedIn()) return null
    try {
      const account = await getSignedInUser()
      if (mounted.current) setUser(account)
      return account
    } catch {
      return null
    }
  }, [])

  useEffect(() => {
    // The API interceptor clears the token and emits this event; drop the cached user and
    // let <RequireAdmin> route to /login with the router instead of a full page reload.
    const handleUnauthorized = () => {
      clearSession()
      if (mounted.current) {
        setUser(null)
        setProfile(null)
        setStatus("anonymous")
      }
    }
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [])

  useEffect(() => {
    if (!isSignedIn()) {
      // no token: drop any cached user so a stale role can never render the panel
      clearSession()
      setUser(null)
      setProfile(null)
      setStatus("anonymous")
      return
    }

    // render immediately from the cached user, then confirm with the API
    setUser(getStoredUser())
    setStatus("loading")

    // a non-admin token is kept here so <RequireAdmin> can explain why access is refused
    getSignedInUser()
      .then((account) => {
        if (!mounted.current) return
        setUser(account)
        setStatus("authenticated")
        void refreshProfile()
      })
      .catch(() => {
        if (!mounted.current) return
        clearSession()
        setUser(null)
        setProfile(null)
        setStatus("anonymous")
      })
  }, [refreshProfile])

  const signIn = useCallback(async (credentials: { identifier: string; password: string; rememberMe?: boolean }) => {
    const account = await signInAsAdmin(credentials)
    if (mounted.current) {
      setUser(account)
      setStatus("authenticated")
      void refreshProfile()
    }
    return account
  }, [refreshProfile])

  const signOut = useCallback(() => {
    clearSession()
    setUser(null)
    setProfile(null)
    setStatus("anonymous")
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      profileLoading,
      status,
      isAdmin: isAdminRole(user),
      signIn,
      signOut,
      refreshProfile,
      refreshUser,
    }),
    [user, profile, profileLoading, status, signIn, signOut, refreshProfile, refreshUser]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>.")
  return context
}

function GuardFallback() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-80 w-full" />
    </div>
  )
}

/**
 * Gate for `/admin` and `/admin/*`. Unauthenticated visitors go to the login page; an
 * authenticated non-admin is signed out and told why.
 */
export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { status, isAdmin, signOut } = useAuth()
  const location = useLocation()

  useEffect(() => {
    if (status === "authenticated" && !isAdmin) {
      toast.error(adminOnlyAccessMessage())
      signOut()
    }
  }, [status, isAdmin, signOut])

  if (status === "loading") return <GuardFallback />

  if (status === "anonymous" || !isAdmin) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  return <>{children}</>
}

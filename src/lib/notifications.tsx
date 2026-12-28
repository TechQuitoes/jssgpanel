import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import type { ApiNotificationRecord, AppNotificationCategory, AppNotificationItem } from "@/types"
import { getErrorMessage } from "@/lib/apiClient"
import { useAuth } from "@/lib/auth"
import { formatCurrency } from "@/lib/format"
import {
  isNotificationSoundEnabled,
  playNotificationChime,
  setNotificationSoundEnabled,
} from "@/lib/notificationSound"
import { showDesktopNotification } from "@/lib/desktopNotification"
import { formatNotificationText } from "@/lib/notificationFormatter"
import {
  clearAppNotifications,
  deleteAppNotification,
  fetchAppNotifications,
  fetchUnreadAppNotifications,
  markAllAppNotificationsRead,
  markAppNotificationRead,
} from "@/services/api/notifications"
import { isSignedIn } from "@/services/api/session"

const POLL_INTERVAL_MS = 45000
const LEGACY_KEYS = ["jssg_app_notifications", "jssg_received_payments_store_v2", "jssg_seen_payment_ids_v2"]

const ALLOWED_PAYMENT_CATEGORIES = new Set<AppNotificationCategory>([
  "contribution",
  "group_payment",
  "ad_payment",
  "payment",
])

export type NewNotificationInput = {
  id?: string | null
  orderId?: string | null
  category: AppNotificationCategory
  title: string
  message: string
  amount?: number | null
  donorName?: string | null
  groupName?: string | null
  receiptNo?: string | null
  transactionId?: string | null
  link?: string | null
}

interface NotificationContextValue {
  notifications: AppNotificationItem[]
  unreadCount: number
  loading: boolean
  soundEnabled: boolean
  toggleSound: () => void
  addNotification: (input: NewNotificationInput) => void
  markAsRead: (id: string) => void
  markAllAsRead: () => void
  removeNotification: (id: string) => void
  clearAll: (category?: AppNotificationCategory | "all") => void
  refreshNotifications: () => Promise<void>
}

const NotificationContext = createContext<NotificationContextValue | null>(null)

function normalizeCategory(rawCategory?: string | null, rawType?: string | null): AppNotificationCategory | null {
  const candidate = (rawCategory || rawType || "").trim().toLowerCase()
  if (candidate === "contribution" || candidate === "contributions") return "contribution"
  if (candidate === "group_payment" || candidate === "fee_payment") return "group_payment"
  if (candidate === "ad_payment" || candidate === "advertisement") return "ad_payment"
  if (candidate === "payment") return "payment"
  return null
}

function mapApiNotification(record: ApiNotificationRecord): AppNotificationItem | null {
  const category = normalizeCategory(record.category, record.notification_type)
  if (!category || !ALLOWED_PAYMENT_CATEGORIES.has(category)) {
    return null
  }
  const { title, message } = formatNotificationText(record, category)
  return {
    id: record.id,
    category,
    notificationType: record.notification_type,
    title,
    message,
    amount: record.amount ?? null,
    donorName: record.donor_name ?? null,
    groupName: record.group_name ?? null,
    receiptNo: record.receipt_no ?? null,
    transactionId: record.transaction_id ?? null,
    orderId: record.order_id ?? null,
    timestamp: record.sent_at || record.created_at,
    read: Boolean(record.is_read),
    link: record.link ?? null,
  }
}

function getTrackingKeys(item: {
  id?: string | null
  transactionId?: string | null
  receiptNo?: string | null
  orderId?: string | null
}): string[] {
  return [item.id, item.transactionId, item.receiptNo, item.orderId].filter(
    (v): v is string => typeof v === "string" && v.trim().length > 0
  )
}

function isTempLocalId(id: string): boolean {
  return id.startsWith("notif-")
}

/** Global event name to trigger instant payment notification from anywhere in the app */
export const NOTIFICATION_TRIGGER_EVENT = "jssg:payment-notification"

export function triggerPaymentNotification(input: NewNotificationInput): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(NOTIFICATION_TRIGGER_EVENT, { detail: input }))
  }
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user, status } = useAuth()
  const [notifications, setNotifications] = useState<AppNotificationItem[]>([])
  const [backendUnreadCount, setBackendUnreadCount] = useState<number>(0)
  const [loading, setLoading] = useState<boolean>(false)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(isNotificationSoundEnabled)

  const seenIdsRef = useRef<Set<string>>(new Set())
  const isInitialSyncRef = useRef<boolean>(true)
  const recentAlertsRef = useRef<Map<string, number>>(new Map())
  const syncInFlightRef = useRef<Promise<void> | null>(null)
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Clear legacy localStorage seed/polling keys once
  useEffect(() => {
    try {
      for (const key of LEGACY_KEYS) {
        localStorage.removeItem(key)
      }
    } catch {
      // ignore
    }
  }, [])

  const notifyUser = useCallback(
    (input: { title: string; message: string; amount?: number | null; link?: string | null; key: string }) => {
      playNotificationChime()

      const amountStr = input.amount ? ` • ${formatCurrency(input.amount)}` : ""
      toast.success(`${input.title}${amountStr}`, {
        id: `toast-notif-${input.key}`,
        description: input.message,
        action: input.link
          ? {
              label: "View",
              onClick: () => {
                if (input.link) window.location.href = input.link
              },
            }
          : undefined,
        duration: 6000,
      })

      showDesktopNotification(input.title, {
        body: input.message,
        onClick: () => {
          if (input.link) window.location.href = input.link
        },
      })
    },
    []
  )

  const syncFromBackend = useCallback(async () => {
    if (status !== "authenticated" || !user || !isSignedIn()) return
    if (syncInFlightRef.current) {
      return syncInFlightRef.current
    }

    const task = (async () => {
      try {
        if (isInitialSyncRef.current) {
          setLoading(true)
        }
        const [listRes, unreadRes] = await Promise.all([
          fetchAppNotifications({ page: 1, pageSize: 50 }),
          fetchUnreadAppNotifications({ page: 1, pageSize: 20 }),
        ])

        const mapped = listRes.items
          .map(mapApiNotification)
          .filter((item): item is AppNotificationItem => item !== null)

        const isFirstRun = isInitialSyncRef.current
        const newlyArrived: AppNotificationItem[] = []

        for (const item of mapped) {
          const keys = getTrackingKeys(item)
          const alreadySeen = keys.some((k) => seenIdsRef.current.has(k))
          keys.forEach((k) => seenIdsRef.current.add(k))

          if (!isFirstRun && !alreadySeen && !item.read) {
            newlyArrived.push(item)
          }
        }

        // Also track unread items in case unread list includes entries beyond page 1
        for (const raw of unreadRes.items) {
          const item = mapApiNotification(raw)
          if (!item) continue
          const keys = getTrackingKeys(item)
          const alreadySeen = keys.some((k) => seenIdsRef.current.has(k))
          keys.forEach((k) => seenIdsRef.current.add(k))
          if (!isFirstRun && !alreadySeen && !newlyArrived.some((n) => n.id === item.id)) {
            newlyArrived.push(item)
          }
        }

        if (isFirstRun) {
          isInitialSyncRef.current = false
        } else if (newlyArrived.length > 0) {
          // Notify for the newest unread arrivals (cap toast bursts to latest 3)
          for (const item of newlyArrived.slice(0, 3)) {
            notifyUser({
              title: item.title,
              message: item.message,
              amount: item.amount,
              link: item.link,
              key: item.transactionId || item.receiptNo || item.id,
            })
          }
        }

        setNotifications((prev) => {
          // Keep any very recent (< 15s) optimistic local items not yet matched in backend response
          const now = Date.now()
          const backendKeys = new Set<string>()
          for (const m of mapped) {
            getTrackingKeys(m).forEach((k) => backendKeys.add(k))
          }
          const pendingOptimistic = prev.filter((item) => {
            if (!isTempLocalId(item.id)) return false
            const ageMs = now - new Date(item.timestamp).getTime()
            if (ageMs > 15000) return false
            const keys = getTrackingKeys(item)
            return !keys.some((k) => backendKeys.has(k))
          })
          return [...pendingOptimistic, ...mapped]
        })
        setBackendUnreadCount(unreadRes.unread_count)
      } catch (err) {
        console.debug("Notification sync error:", err)
      } finally {
        setLoading(false)
        syncInFlightRef.current = null
      }
    })()

    syncInFlightRef.current = task
    return task
  }, [notifyUser, status, user])

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev
      setNotificationSoundEnabled(next)
      if (next) {
        playNotificationChime()
        toast.info("Notification sound enabled")
      } else {
        toast.info("Notification sound muted")
      }
      return next
    })
  }, [])

  const addNotification = useCallback(
    (input: NewNotificationInput) => {
      const alertKey =
        input.transactionId ||
        input.receiptNo ||
        input.id ||
        input.orderId ||
        `${input.category}:${input.title}:${input.amount || 0}:${input.message}`

      const now = Date.now()
      const lastAlertTime = recentAlertsRef.current.get(alertKey)
      if (lastAlertTime && now - lastAlertTime < 5000) {
        return
      }
      recentAlertsRef.current.set(alertKey, now)

      if (recentAlertsRef.current.size > 200) {
        for (const [k, time] of recentAlertsRef.current.entries()) {
          if (now - time > 60000) {
            recentAlertsRef.current.delete(k)
          }
        }
      }

      getTrackingKeys(input).forEach((k) => seenIdsRef.current.add(k))

      const newItem: AppNotificationItem = {
        id: `notif-${now}-${Math.random().toString(36).substring(2, 7)}`,
        category: input.category,
        title: input.title,
        message: input.message,
        amount: input.amount,
        donorName: input.donorName,
        groupName: input.groupName,
        receiptNo: input.receiptNo,
        transactionId: input.transactionId,
        orderId: input.orderId,
        timestamp: new Date(now).toISOString(),
        read: false,
        link: input.link,
      }

      notifyUser({
        title: input.title,
        message: input.message,
        amount: input.amount,
        link: input.link,
        key: alertKey,
      })

      setNotifications((prev) => {
        const isDuplicate = prev.some((n) => {
          if (input.transactionId && n.transactionId && input.transactionId === n.transactionId) return true
          if (input.receiptNo && n.receiptNo && input.receiptNo === n.receiptNo) return true
          if (input.orderId && n.orderId && input.orderId === n.orderId) return true
          return false
        })
        if (isDuplicate) return prev
        return [newItem, ...prev]
      })
      setBackendUnreadCount((prev) => prev + 1)

      // Hydrate the real DB notification record shortly after payment completes
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current)
      syncTimerRef.current = setTimeout(() => {
        void syncFromBackend()
      }, 900)
    },
    [notifyUser, syncFromBackend]
  )

  const markAsRead = useCallback(
    (id: string) => {
      let decremented = false
      setNotifications((prev) =>
        prev.map((item) => {
          if (item.id === id) {
            if (!item.read) decremented = true
            return { ...item, read: true }
          }
          return item
        })
      )
      if (decremented) {
        setBackendUnreadCount((prev) => Math.max(0, prev - 1))
      }

      if (!isTempLocalId(id) && isSignedIn()) {
        void markAppNotificationRead(id).catch((err) => {
          console.debug("Failed to mark notification as read:", err)
          void syncFromBackend()
        })
      }
    },
    [syncFromBackend]
  )

  const markAllAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })))
    setBackendUnreadCount(0)

    if (isSignedIn()) {
      void markAllAppNotificationsRead()
        .then(() => syncFromBackend())
        .catch((err) => {
          toast.error(getErrorMessage(err, "Could not mark notifications as read."))
          void syncFromBackend()
        })
    }
  }, [syncFromBackend])

  const removeNotification = useCallback(
    (id: string) => {
      let removedWasUnread = false
      setNotifications((prev) => {
        const target = prev.find((item) => item.id === id)
        if (target && !target.read) removedWasUnread = true
        return prev.filter((item) => item.id !== id)
      })
      if (removedWasUnread) {
        setBackendUnreadCount((prev) => Math.max(0, prev - 1))
      }

      if (!isTempLocalId(id) && isSignedIn()) {
        void deleteAppNotification(id).catch((err) => {
          toast.error(getErrorMessage(err, "Could not delete notification."))
          void syncFromBackend()
        })
      }
    },
    [syncFromBackend]
  )

  const clearAll = useCallback(
    (category?: AppNotificationCategory | "all") => {
      const normalized = category && category !== "all" ? category : undefined
      if (!normalized) {
        setNotifications([])
        setBackendUnreadCount(0)
      } else {
        let removedUnread = 0
        setNotifications((prev) =>
          prev.filter((item) => {
            if (item.category === normalized) {
              if (!item.read) removedUnread += 1
              return false
            }
            return true
          })
        )
        if (removedUnread > 0) {
          setBackendUnreadCount((prev) => Math.max(0, prev - removedUnread))
        }
      }

      if (isSignedIn()) {
        void clearAppNotifications(normalized)
          .then(() => syncFromBackend())
          .catch((err) => {
            toast.error(getErrorMessage(err, "Could not clear notifications."))
            void syncFromBackend()
          })
      }
    },
    [syncFromBackend]
  )

  const userId = user?.id ?? null

  // Reset state on sign-out / user change, and sync from backend when authenticated
  useEffect(() => {
    seenIdsRef.current.clear()
    recentAlertsRef.current.clear()
    isInitialSyncRef.current = true

    if (status !== "authenticated" || !userId) {
      return
    }

    void syncFromBackend()

    const pollTimer = setInterval(() => {
      void syncFromBackend()
    }, POLL_INTERVAL_MS)

    const handleFocus = () => {
      void syncFromBackend()
    }
    window.addEventListener("focus", handleFocus)

    return () => {
      clearInterval(pollTimer)
      window.removeEventListener("focus", handleFocus)
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current)
        syncTimerRef.current = null
      }
    }
  }, [status, userId, syncFromBackend])

  // Listen to custom window events for instant notifications from payment forms
  useEffect(() => {
    const handleCustomEvent = (event: Event) => {
      const customEvent = event as CustomEvent<NewNotificationInput>
      if (customEvent.detail) {
        addNotification(customEvent.detail)
      }
    }

    window.addEventListener(NOTIFICATION_TRIGGER_EVENT, handleCustomEvent)
    return () => window.removeEventListener(NOTIFICATION_TRIGGER_EVENT, handleCustomEvent)
  }, [addNotification])

  const visibleNotifications = useMemo(
    () => (status === "authenticated" && userId ? notifications : []),
    [notifications, status, userId]
  )

  const unreadCount = useMemo(() => {
    if (status !== "authenticated" || !userId) return 0
    const localUnread = visibleNotifications.filter((item) => !item.read).length
    return Math.max(backendUnreadCount, localUnread)
  }, [backendUnreadCount, status, userId, visibleNotifications])

  const value = useMemo(
    () => ({
      notifications: visibleNotifications,
      unreadCount,
      loading,
      soundEnabled,
      toggleSound,
      addNotification,
      markAsRead,
      markAllAsRead,
      removeNotification,
      clearAll,
      refreshNotifications: syncFromBackend,
    }),
    [
      visibleNotifications,
      unreadCount,
      loading,
      soundEnabled,
      toggleSound,
      addNotification,
      markAsRead,
      markAllAsRead,
      removeNotification,
      clearAll,
      syncFromBackend,
    ]
  )

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>
}

export function useAppNotifications(): NotificationContextValue {
  const context = useContext(NotificationContext)
  if (!context) {
    throw new Error("useAppNotifications must be used within a NotificationProvider")
  }
  return context
}

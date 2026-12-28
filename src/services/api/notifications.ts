import type {
  ApiEnvelope,
  ApiNotificationRecord,
  ApiUnreadNotificationsData,
  Notification,
  NotificationType,
} from "@/types"
import { apiRequest } from "@/lib/apiClient"
import { db, delay, nextId } from "@/services/mock/db"

export interface NotificationInput {
  title: string
  message: string
  type: NotificationType
  audience: string
  groups: string[]
  status: Notification["status"]
}

export async function getNotifications(): Promise<Notification[]> {
  return delay([...db.notifications].sort((a, b) => b.sentOn.localeCompare(a.sentOn)))
}

export async function sendNotification(input: NotificationInput, sentBy: string): Promise<Notification> {
  const delivered =
    input.groups.length > 0
      ? db.groups.filter((g) => input.groups.includes(g.id)).reduce((sum, g) => sum + g.memberCount, 0)
      : db.groups.reduce((sum, g) => sum + g.memberCount, 0)
  const item: Notification = {
    id: nextId(),
    ...input,
    sentBy,
    sentOn: new Date().toISOString().slice(0, 10),
    delivered: input.status === "sent" ? delivered : 0,
    opened: input.status === "sent" ? Math.round(delivered * 0.72) : 0,
  }
  db.notifications.unshift(item)
  return delay(item, 500)
}

export async function removeNotification(id: string): Promise<void> {
  const idx = db.notifications.findIndex((n) => n.id === id)
  if (idx !== -1) db.notifications.splice(idx, 1)
  return delay(undefined, 250)
}

// ── Live Backend In-App Notifications (Role-Scoped Payment & Donation) ──────

export async function fetchAppNotifications(params?: {
  page?: number
  pageSize?: number
  category?: string
}): Promise<{ items: ApiNotificationRecord[]; total: number }> {
  const qs = new URLSearchParams()
  qs.set("page", String(params?.page ?? 1))
  qs.set("page_size", String(params?.pageSize ?? 50))
  if (params?.category && params.category !== "all") {
    qs.set("category", params.category)
  }

  const res = await apiRequest<ApiEnvelope<ApiNotificationRecord[]>>(`/notifications?${qs.toString()}`, {
    auth: true,
    skipCache: true,
  })
  return {
    items: Array.isArray(res.data) ? res.data : [],
    total: res.pagination?.total ?? (Array.isArray(res.data) ? res.data.length : 0),
  }
}

export async function fetchUnreadAppNotifications(params?: {
  page?: number
  pageSize?: number
  category?: string
}): Promise<ApiUnreadNotificationsData> {
  const qs = new URLSearchParams()
  qs.set("unread_only", "true")
  qs.set("page", String(params?.page ?? 1))
  qs.set("page_size", String(params?.pageSize ?? 20))
  if (params?.category && params.category !== "all") {
    qs.set("category", params.category)
  }

  const res = await apiRequest<ApiEnvelope<ApiUnreadNotificationsData>>(`/notifications?${qs.toString()}`, {
    auth: true,
    skipCache: true,
  })
  return {
    unread_count: res.data?.unread_count ?? 0,
    items: Array.isArray(res.data?.items) ? res.data.items : [],
  }
}

export async function markAppNotificationRead(notificationId: string): Promise<ApiNotificationRecord | null> {
  const res = await apiRequest<ApiEnvelope<ApiNotificationRecord>>(`/notifications/${notificationId}/read`, {
    method: "POST",
    auth: true,
  })
  return res.data ?? null
}

export async function markAllAppNotificationsRead(): Promise<number> {
  const res = await apiRequest<ApiEnvelope<{ updated_count?: number }>>("/notifications/read-all", {
    method: "POST",
    auth: true,
  })
  return res.data?.updated_count ?? 0
}

export async function deleteAppNotification(notificationId: string): Promise<string | null> {
  const res = await apiRequest<ApiEnvelope<{ deleted_id?: string }>>(`/notifications/${notificationId}`, {
    method: "DELETE",
    auth: true,
  })
  return res.data?.deleted_id ?? notificationId
}

export async function clearAppNotifications(category?: string): Promise<number> {
  const qs = category && category !== "all" ? `?category=${encodeURIComponent(category)}` : ""
  const res = await apiRequest<ApiEnvelope<{ deleted_count?: number }>>(`/notifications${qs}`, {
    method: "DELETE",
    auth: true,
  })
  return res.data?.deleted_count ?? 0
}

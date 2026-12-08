import { apiRequest, unwrapItem, unwrapList } from "@/lib/apiClient"
import type {
  AnniversaryItem,
  ApiEnvelope,
  BirthdayItem,
  CelebrationAutoWishRunRequest,
  CelebrationAutoWishRunResult,
  CelebrationSettings,
  CelebrationSettingsUpdate,
  CelebrationWishLog,
  CelebrationWishLogListResult,
} from "@/types"

const BASE = "/celebrations"

export async function getCelebrationSettings(): Promise<CelebrationSettings> {
  const payload = await apiRequest<ApiEnvelope<CelebrationSettings>>(`${BASE}/settings`, {
    auth: true,
    skipCache: true,
  })
  return unwrapItem<CelebrationSettings>(payload)
}

export async function updateCelebrationSettings(
  input: CelebrationSettingsUpdate
): Promise<CelebrationSettings> {
  const payload = await apiRequest<ApiEnvelope<CelebrationSettings>>(`${BASE}/settings`, {
    method: "PUT",
    auth: true,
    body: input,
  })
  return unwrapItem<CelebrationSettings>(payload)
}

export async function runCelebrationAutoWish(
  input: CelebrationAutoWishRunRequest = {}
): Promise<CelebrationAutoWishRunResult> {
  const payload = await apiRequest<ApiEnvelope<CelebrationAutoWishRunResult>>(
    `${BASE}/auto-wish/run`,
    {
      method: "POST",
      auth: true,
      body: input,
    }
  )
  return unwrapItem<CelebrationAutoWishRunResult>(payload)
}

export async function getCelebrationBirthdays(date?: string): Promise<BirthdayItem[]> {
  const query = date ? `?date=${encodeURIComponent(date)}` : ""
  const payload = await apiRequest<ApiEnvelope<BirthdayItem[]>>(`${BASE}/birthdays${query}`, {
    auth: true,
    skipCache: true,
  })
  return unwrapList<BirthdayItem>(payload)
}

export async function getCelebrationAnniversaries(date?: string): Promise<AnniversaryItem[]> {
  const query = date ? `?date=${encodeURIComponent(date)}` : ""
  const payload = await apiRequest<ApiEnvelope<AnniversaryItem[]>>(
    `${BASE}/anniversaries${query}`,
    {
      auth: true,
      skipCache: true,
    }
  )
  return unwrapList<AnniversaryItem>(payload)
}

export interface WishLogListParams {
  wishDate?: string
  occasion?: string
  page?: number
  pageSize?: number
}

export async function getCelebrationWishLogs(
  params: WishLogListParams = {}
): Promise<CelebrationWishLogListResult> {
  const query = new URLSearchParams()
  if (params.wishDate) query.set("wish_date", params.wishDate)
  if (params.occasion && params.occasion !== "ALL") query.set("occasion", params.occasion)
  if (params.page) query.set("page", String(params.page))
  if (params.pageSize) query.set("page_size", String(params.pageSize))

  const qs = query.toString() ? `?${query.toString()}` : ""
  const payload = await apiRequest<ApiEnvelope<CelebrationWishLog[]>>(`${BASE}/wish-logs${qs}`, {
    auth: true,
    skipCache: true,
  })
  const items = unwrapList<CelebrationWishLog>(payload)
  const p = payload?.pagination
  return {
    items,
    total: p?.total ?? items.length,
    page: p?.page ?? params.page ?? 1,
    pageSize: p?.page_size ?? params.pageSize ?? 20,
    totalPages: p?.total_pages ?? 1,
  }
}

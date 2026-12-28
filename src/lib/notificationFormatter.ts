import { formatCurrency } from "@/lib/format"
import type { ApiNotificationRecord, AppNotificationCategory } from "@/types"

const DEVANAGARI_RE = /[\u0900-\u097F]/

function hasHindi(text?: string | null): boolean {
  return Boolean(text && DEVANAGARI_RE.test(text))
}

function resolveCategory(
  record: ApiNotificationRecord,
  normalizedCategory: AppNotificationCategory
): AppNotificationCategory {
  const combined = `${record.title ?? ""} ${record.body ?? ""}`
  if (combined.includes("विज्ञापन")) return "ad_payment"
  if (combined.includes("सहयोग")) return "contribution"
  if (combined.includes("समूह") || combined.includes("ग्रुप") || combined.includes("शुल्क")) {
    return "group_payment"
  }
  return normalizedCategory
}

function formatAmountLabel(record: ApiNotificationRecord): string | null {
  if (typeof record.amount === "number" && Number.isFinite(record.amount) && record.amount > 0) {
    if (Number.isInteger(record.amount)) {
      return formatCurrency(record.amount)
    }
    return `₹${record.amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
  }
  const source = `${record.body ?? ""} ${record.title ?? ""}`
  const match = /₹\s*([\d,]+(?:\.\d+)?)/.exec(source)
  return match ? `₹${match[1]}` : null
}

function extractActorSuffix(body: string): string | null {
  const parts = body.split(/\s+[-—–]\s+/)
  if (parts.length < 2) return null
  const tail = parts.slice(1).join(" - ").trim()
  if (!tail || hasHindi(tail)) return null
  return tail
}

function buildSourceLabel(record: ApiNotificationRecord, body: string): string {
  const extracted = extractActorSuffix(body)
  if (extracted) return extracted

  const donor = record.donor_name?.trim()
  const group = record.group_name?.trim()
  if (donor && group) return `${donor} (${group})`
  return donor || group || ""
}

function buildEnglishTitle(
  category: AppNotificationCategory,
  isNew: boolean
): string {
  switch (category) {
    case "contribution":
      return isNew ? "New Contribution Received" : "Contribution Received"
    case "ad_payment":
      return isNew ? "New Ad Payment Received" : "Ad Payment Received"
    case "group_payment":
      return isNew ? "New Group Payment Received" : "Group Payment Received"
    default:
      return isNew ? "New Payment Received" : "Payment Received"
  }
}

function buildEnglishMessage(
  record: ApiNotificationRecord,
  category: AppNotificationCategory,
  isNew: boolean
): string {
  const body = record.body?.trim() ?? ""
  const amountLabel = formatAmountLabel(record)
  const amountPhrase = amountLabel ? ` of ${amountLabel}` : ""
  const isSelfConfirmation =
    body.includes("सफलतापूर्वक") ||
    body.includes("धन्यवाद") ||
    body.includes("आपका")

  if (isSelfConfirmation) {
    switch (category) {
      case "contribution":
        return `Your contribution${amountPhrase} was received successfully. Thank you!`
      case "ad_payment":
        return `Your advertisement payment${amountPhrase} was received successfully. Thank you!`
      case "group_payment":
        return `Your group payment${amountPhrase} was received successfully. Thank you!`
      default:
        return `Your payment${amountPhrase} was received successfully. Thank you!`
    }
  }

  const subject = (() => {
    switch (category) {
      case "contribution":
        return isNew ? "New contribution" : "Contribution"
      case "ad_payment":
        return isNew ? "New advertisement payment" : "Advertisement payment"
      case "group_payment":
        return isNew ? "New group payment" : "Group payment"
      default:
        return isNew ? "New payment" : "Payment"
    }
  })()

  const sourceLabel = buildSourceLabel(record, body)
  return sourceLabel
    ? `${subject}${amountPhrase} received from ${sourceLabel}.`
    : `${subject}${amountPhrase} received.`
}

/**
 * Normalizes backend notification title and body to English when the API
 * returns Hindi/Devanagari templates, while leaving English text untouched.
 */
export function formatNotificationText(
  record: ApiNotificationRecord,
  normalizedCategory: AppNotificationCategory
): { title: string; message: string } {
  const rawTitle = record.title?.trim() ?? ""
  const rawBody = record.body?.trim() ?? ""
  const titleHasHindi = hasHindi(rawTitle)
  const bodyHasHindi = hasHindi(rawBody)

  if (!titleHasHindi && !bodyHasHindi) {
    return { title: rawTitle, message: rawBody }
  }

  const category = resolveCategory(record, normalizedCategory)
  const isNew =
    rawTitle.includes("नया") ||
    rawBody.includes("नया") ||
    /\bnew\b/i.test(rawTitle)

  return {
    title: titleHasHindi ? buildEnglishTitle(category, isNew) : rawTitle,
    message: bodyHasHindi ? buildEnglishMessage(record, category, isNew) : rawBody,
  }
}

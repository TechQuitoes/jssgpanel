import { useEffect, useState } from "react"
import { toast } from "sonner"
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Phone,
  ShieldCheck,
  User,
  XCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { API_BASE_URL, getErrorMessage } from "@/lib/apiClient"
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format"
import { approveAdvertisement } from "@/services/api/ads"
import type { Advertisement } from "@/types"

interface GuestAdVerifyDialogProps {
  open: boolean
  ad: Advertisement | null
  onOpenChange: (open: boolean) => void
  onUpdated: (ad: Advertisement) => void
  onRequestManualPayment?: (ad: Advertisement) => void
}

function resolveImageUrl(url?: string | null): string {
  if (!url) return ""
  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("blob:") ||
    url.startsWith("data:")
  ) {
    return url
  }
  const root = API_BASE_URL.replace(/\/api\/v1\/?$/, "")
  return `${root}${url.startsWith("/") ? "" : "/"}${url}`
}

export function GuestAdVerifyDialog({
  open,
  ad,
  onOpenChange,
  onUpdated,
  onRequestManualPayment,
}: GuestAdVerifyDialogProps) {
  const [rejectionReason, setRejectionReason] = useState("")
  const [submitting, setSubmitting] = useState<"approve" | "reject" | null>(null)

  useEffect(() => {
    if (open && ad) {
      setRejectionReason(ad.rejection_reason || "")
    }
  }, [open, ad])

  if (!ad) return null

  const payStatus = (ad.payment_status || "PENDING").toUpperCase()
  const isPaidOrWaived = payStatus === "PAID" || payStatus === "WAIVED" || payStatus === "TEST_BYPASS"
  const advertiserRole = (ad.advertiser_type || "GROUP").toUpperCase()
  const isGuest = advertiserRole === "GUEST"
  const groupLabel = ad.group_name || "No Group (Personal)"
  const coverSrc = resolveImageUrl(ad.cover_image_url || ad.coverImageUrl)
  const largeSrc = resolveImageUrl(ad.large_image_url || ad.largeImageUrl)
  const phone = ad.mobile_number || ad.mobileNumber || ""
  const name = ad.person_name || ad.personName || (isGuest ? "Guest Advertiser" : ad.title || "Advertiser")
  const amountVal = Number(ad.amount ?? ad.spend ?? 0)

  const handleDecision = async (approve: boolean) => {
    if (!approve && !rejectionReason.trim()) {
      toast.error("Please enter a rejection reason for the guest.")
      return
    }
    setSubmitting(approve ? "approve" : "reject")
    try {
      const updated = await approveAdvertisement(
        ad.id,
        approve,
        approve ? undefined : rejectionReason.trim()
      )
      toast.success(
        approve
          ? `"${ad.title}" verified and approved! Now live.`
          : `"${ad.title}" rejected.`
      )
      onUpdated(updated)
      onOpenChange(false)
    } catch (err) {
      toast.error(
        getErrorMessage(err, approve ? "Could not approve advertisement." : "Could not reject advertisement.")
      )
    } finally {
      setSubmitting(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary">
            <ShieldCheck className="size-5" />
            <DialogTitle>
              {isGuest ? "Verify Guest Advertisement & Payment" : "Verify Advertisement & Payment"}
            </DialogTitle>
          </div>
          <DialogDescription>
            {isGuest
              ? "Verify guest name, mobile number, payment transaction, and both banner images before activating this advertisement."
              : "Verify advertiser details, optional group, payment status, and both banner images before activating this advertisement."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Guest & Campaign Identity Card */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-xl border border-border bg-muted/30 p-4 text-xs">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <User className="size-4 text-muted-foreground" />
                <div>
                  <p className="text-[11px] text-muted-foreground">
                    {isGuest ? "Guest Name" : "Advertiser Name"}
                  </p>
                  <p className="text-sm font-semibold text-foreground">{name}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="size-4 text-muted-foreground" />
                <div>
                  <p className="text-[11px] text-muted-foreground">Mobile Number</p>
                  {phone ? (
                    <a
                      href={`tel:${phone}`}
                      className="font-mono text-sm font-semibold text-primary hover:underline"
                    >
                      {phone}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="size-4 text-muted-foreground" />
                <div>
                  <p className="text-[11px] text-muted-foreground">Campaign Period</p>
                  <p className="font-medium text-foreground">
                    {formatDate(ad.start_date || "")} to {formatDate(ad.end_date || "")}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Ad Title</span>
                <span className="font-semibold text-foreground text-right">{ad.title}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Selected Plan</span>
                <Badge variant="outline">
                  {ad.plan_label || ad.guest_plan_label || `${ad.subscription_months || 1} Month(s)`}
                </Badge>
              </div>
              {(!isGuest || ad.group_name) && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Jain Social Group</span>
                  <span className="font-medium text-right truncate max-w-[200px]">{groupLabel}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Amount & Payment</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-sm">
                    {formatCurrency(amountVal)}
                  </span>
                  <Badge
                    className={
                      payStatus === "PAID"
                        ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                        : payStatus === "TEST_BYPASS"
                          ? "bg-indigo-100 text-indigo-800 border-indigo-200"
                          : payStatus === "WAIVED"
                            ? "bg-slate-100 text-slate-700"
                            : "bg-amber-100 text-amber-800 border-amber-200"
                    }
                  >
                    {payStatus === "TEST_BYPASS" ? "TEST BYPASS" : payStatus}
                  </Badge>
                </div>
              </div>
              {(ad.razorpay_payment_id || ad.transaction_id) && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Transaction ID</span>
                  <span className="font-mono text-[11px] text-foreground">
                    {ad.razorpay_payment_id || ad.transaction_id}
                  </span>
                </div>
              )}
              {ad.paid_at && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Paid At</span>
                  <span className="text-[11px] text-foreground">{formatDateTime(ad.paid_at)}</span>
                </div>
              )}
            </div>
          </div>

          {!isPaidOrWaived && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <div className="flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0 text-amber-700" />
                <span>
                  Payment is still <strong>{payStatus}</strong>. Approval is blocked until payment
                  is completed or recorded manually.
                </span>
              </div>
              {onRequestManualPayment && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 bg-white border-amber-300 text-amber-900 hover:bg-amber-100 gap-1"
                  onClick={() => {
                    onOpenChange(false)
                    onRequestManualPayment(ad)
                  }}
                >
                  <CreditCard className="size-3.5" />
                  Record / Collect Payment
                </Button>
              )}
            </div>
          )}

          {/* Cover & Large Image Previews */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border bg-muted/20 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Cover Image (Banner)</span>
                {coverSrc && (
                  <a
                    href={coverSrc}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary hover:underline flex items-center gap-1 font-normal"
                  >
                    <ExternalLink className="size-3" /> Open
                  </a>
                )}
              </div>
              <div className="flex h-48 items-center justify-center overflow-hidden rounded-lg border bg-background">
                {coverSrc ? (
                  <img src={coverSrc} alt="Cover" className="max-h-46 max-w-full object-contain" />
                ) : (
                  <div className="text-center text-muted-foreground text-xs">
                    <ImageIcon className="size-8 mx-auto mb-1 opacity-40" />
                    No cover image
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border bg-muted/20 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Large Image (Detail Popup View)</span>
                {largeSrc && (
                  <a
                    href={largeSrc}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary hover:underline flex items-center gap-1 font-normal"
                  >
                    <ExternalLink className="size-3" /> Open
                  </a>
                )}
              </div>
              <div className="flex h-48 items-center justify-center overflow-hidden rounded-lg border bg-background">
                {largeSrc ? (
                  <img src={largeSrc} alt="Large" className="max-h-46 max-w-full object-contain" />
                ) : (
                  <div className="text-center text-muted-foreground text-xs">
                    <ImageIcon className="size-8 mx-auto mb-1 opacity-40" />
                    No large image
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Rejection Reason Input */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">
              Rejection Reason (required only if rejecting)
            </Label>
            <Textarea
              rows={2}
              placeholder="e.g. Invalid contact number, inappropriate banner image, etc."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="text-xs"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={submitting !== null}
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={submitting !== null}
            onClick={() => void handleDecision(false)}
            className="gap-1.5"
          >
            {submitting === "reject" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <XCircle className="size-4" />
            )}
            Reject
          </Button>
          <Button
            type="button"
            disabled={submitting !== null || !isPaidOrWaived}
            onClick={() => void handleDecision(true)}
            className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {submitting === "approve" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CheckCircle2 className="size-4" />
            )}
            Approve & Go Live
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export const AdVerifyDialog = GuestAdVerifyDialog

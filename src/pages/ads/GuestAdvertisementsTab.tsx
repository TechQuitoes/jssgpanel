import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  Image as ImageIcon,
  IndianRupee,
  Megaphone,
  Phone,
  Plus,
  Printer,
  Settings,
  ShieldCheck,
  Trash2,
  User,
  XCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { DataTable, type Column } from "@/components/DataTable"
import { ConfirmDialog } from "@/components/ConfirmDialog"
import { useData } from "@/lib/useData"
import { formatCurrency, formatDate } from "@/lib/format"
import { API_BASE_URL, getErrorMessage } from "@/lib/apiClient"
import { cn } from "@/lib/utils"
import type { Advertisement } from "@/types"
import {
  getGuestAdPayments,
  removeAd,
  updateAdvertisement,
} from "@/services/api/ads"
import { AdvertisementInvoiceModal } from "./AdvertisementInvoiceModal"
import { AdPaymentDialog } from "./AdPaymentDialog"
import { GuestAdPricingSettingsDialog } from "./GuestAdPricingSettingsDialog"
import { GuestAdVerifyDialog } from "./GuestAdVerifyDialog"
import { GuestManualAdDialog } from "./GuestManualAdDialog"

const PAGE_SIZE = 20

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

function getEffectiveGuestStatus(ad: Advertisement): string {
  const st = (ad.status || "").toUpperCase()
  if (st === "DRAFT") return "draft"
  if (st === "PENDING_APPROVAL" || st === "PENDING") return "pending_approval"
  if (st === "REJECTED") return "rejected"
  if (st === "EXPIRED") return "expired"
  if (ad.end_date) {
    const end = new Date(ad.end_date)
    if (!isNaN(end.getTime()) && end < new Date()) {
      return "expired"
    }
  }
  if (!ad.is_active) return "inactive"
  return "active"
}

interface SummaryMiniProps {
  icon: React.ReactNode
  label: string
  value: number | string
  tone: string
}

function SummaryMini({
  icon,
  label,
  value,
  tone,
  className = "",
}: SummaryMiniProps & { className?: string }) {
  return (
    <Card className={`overflow-hidden border-border/80 ${className}`}>
      <CardContent className="flex items-center gap-2.5 p-3 sm:gap-3 sm:p-4">
        <div className={`flex size-9 sm:size-10 shrink-0 items-center justify-center rounded-lg ${tone}`}>
          {icon}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[11px] sm:text-xs text-muted-foreground">{label}</p>
          <p className="truncate text-lg sm:text-xl font-semibold tracking-tight">{value}</p>
        </div>
      </CardContent>
    </Card>
  )
}

interface GuestAdvertisementsTabProps {
  onPendingCountChange?: (pendingCount: number) => void
}

export function GuestAdvertisementsTab({ onPendingCountChange }: GuestAdvertisementsTabProps) {
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState("")
  const [query, setQuery] = useState("")
  const [selectedStatus, setSelectedStatus] = useState("")
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState("")
  const [version, setVersion] = useState(0)

  // Modals
  const [pricingOpen, setPricingOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [verifyAd, setVerifyAd] = useState<Advertisement | null>(null)
  const [paymentAd, setPaymentAd] = useState<Advertisement | null>(null)
  const [invoiceAd, setInvoiceAd] = useState<Advertisement | null>(null)
  const [deleting, setDeleting] = useState<Advertisement | null>(null)

  const refresh = () => setVersion((v) => v + 1)

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1)
      setQuery(searchInput.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const guestData = useData(
    useCallback(
      () =>
        getGuestAdPayments({
          page: selectedStatus ? 1 : page,
          page_size: selectedStatus ? 100 : PAGE_SIZE,
          payment_status: selectedPaymentStatus || undefined,
          search: query || undefined,
        }),
      [page, selectedStatus, selectedPaymentStatus, query]
    ),
    [page, selectedStatus, selectedPaymentStatus, query, version],
    { key: "advertisements:guest-list" }
  )

  const [items, setItems] = useState<Advertisement[]>([])

  useEffect(() => {
    if (guestData.data?.items) {
      setItems(guestData.data.items)
    }
    if (guestData.data?.summary) {
      onPendingCountChange?.(guestData.data.summary.pending_approval)
    }
  }, [guestData.data, onPendingCountChange])

  const displayedItems = useMemo(() => {
    if (!selectedStatus) return items
    return items.filter((a) => getEffectiveGuestStatus(a) === selectedStatus)
  }, [items, selectedStatus])

  const summary = guestData.data?.summary

  const handleToggleActive = async (ad: Advertisement) => {
    const nextActive = !ad.is_active
    setItems((prev) =>
      prev.map((item) => (item.id === ad.id ? { ...item, is_active: nextActive } : item))
    )
    try {
      await updateAdvertisement(ad.id, { is_active: nextActive })
      toast.success(nextActive ? `"${ad.title}" activated!` : `"${ad.title}" deactivated.`)
      refresh()
    } catch (error) {
      setItems((prev) =>
        prev.map((item) => (item.id === ad.id ? { ...item, is_active: !nextActive } : item))
      )
      toast.error(getErrorMessage(error, "Could not update status."))
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    const target = deleting
    setDeleting(null)
    setItems((prev) => prev.filter((item) => item.id !== target.id))
    try {
      await removeAd(target.id)
      toast.success("Guest advertisement removed")
      refresh()
    } catch (error) {
      refresh()
      toast.error(getErrorMessage(error, "Could not delete guest advertisement."))
    }
  }

  const columns: Column<Advertisement>[] = [
    {
      id: "ad",
      header: "Advertisement",
      className: "whitespace-normal",
      cell: (a) => {
        const coverSrc = resolveImageUrl(a.cover_image_url || a.coverImageUrl)
        return (
          <div className="flex items-start gap-2.5">
            <button
              type="button"
              onClick={() => setVerifyAd(a)}
              className="group relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted cursor-pointer transition-transform hover:scale-105"
              title="Verify details & view images"
            >
              {coverSrc ? (
                <img src={coverSrc} alt="" className="size-full object-cover" />
              ) : (
                <ImageIcon className="size-4 text-muted-foreground" />
              )}
            </button>
            <div className="min-w-0 max-w-64 leading-tight">
              <p className="break-words font-medium text-foreground">{a.title}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-mono text-muted-foreground">
                  {a.placement || "HOME_BANNER"}
                </span>
                <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 border border-amber-200/70">
                  GUEST
                </span>
              </div>
            </div>
          </div>
        )
      },
    },
    {
      id: "guest",
      header: "Guest Details",
      cell: (a) => {
        const phone = a.mobile_number || a.mobileNumber
        return (
          <div className="flex max-w-48 items-center gap-1.5">
            <User className="size-3.5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-xs font-semibold text-foreground">
                {a.person_name || a.personName || "Guest"}
              </p>
              {phone && (
                <a
                  href={`tel:${phone}`}
                  className="flex items-center gap-1 truncate font-mono text-[11px] text-muted-foreground hover:text-primary"
                >
                  <Phone className="size-2.5" /> {phone}
                </a>
              )}
            </div>
          </div>
        )
      },
    },
    {
      id: "plan",
      header: "Guest Plan & Price",
      cell: (a) => {
        const price = Number(a.amount ?? a.spend ?? 0)
        const label =
          a.guest_plan_label ||
          `${a.subscription_months || 1} Month${(a.subscription_months || 1) > 1 ? "s" : ""} Plan`
        return (
          <div className="flex flex-col items-start gap-1">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-blue-200/80 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
              <span className="size-1.5 rounded-full bg-blue-600" />
              {label}
            </span>
            <span className="font-mono text-[11px] font-semibold text-muted-foreground">
              Amount: {formatCurrency(price)}
            </span>
          </div>
        )
      },
    },
    {
      id: "dates",
      header: "Campaign Dates",
      cell: (a) => {
        const s = a.start_date || a.startDate || ""
        const e = a.end_date || a.endDate || ""
        const isPast = a.end_date ? new Date(a.end_date) < new Date() : false
        return (
          <div className="text-xs leading-tight">
            <p className="font-medium">{formatDate(s)}</p>
            <p
              className={`text-[11px] font-semibold ${
                isPast ? "text-rose-600" : "text-muted-foreground"
              }`}
            >
              to {formatDate(e)} {isPast ? "(Ended)" : ""}
            </p>
          </div>
        )
      },
    },
    {
      id: "payment",
      header: "Guest Payment",
      cell: (a) => {
        const val = Number(a.amount ?? a.spend ?? 0)
        const payStatus = (a.payment_status || "PENDING").toUpperCase()
        const isPaid = payStatus === "PAID"
        const isTestBypass = payStatus === "TEST_BYPASS"
        const isWaived = payStatus === "WAIVED"
        const isFailed = payStatus === "FAILED"
        const txn = a.razorpay_payment_id || a.transaction_id

        return (
          <div className="flex flex-col items-start gap-1">
            {isPaid ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                PAID {formatCurrency(val)}
              </span>
            ) : isTestBypass ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                <span className="size-1.5 rounded-full bg-indigo-500" />
                TEST MODE {val > 0 ? formatCurrency(val) : ""}
              </span>
            ) : isWaived ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                WAIVED
              </span>
            ) : isFailed ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">
                FAILED {formatCurrency(val)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">
                <span className="size-1.5 rounded-full bg-amber-500 animate-pulse" />
                PENDING {formatCurrency(val)}
              </span>
            )}

            {txn && isPaid && (
              <span className="max-w-36 truncate font-mono text-[10px] text-muted-foreground">
                {txn}
              </span>
            )}

            {isPaid ? (
              <button
                type="button"
                onClick={() => setInvoiceAd(a)}
                className="flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
              >
                <Printer className="size-3" /> Invoice
              </button>
            ) : !isWaived && !isTestBypass ? (
              <button
                type="button"
                onClick={() => setPaymentAd(a)}
                className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 hover:underline"
              >
                <CreditCard className="size-3" /> Collect / Record
              </button>
            ) : null}
          </div>
        )
      },
    },
    {
      id: "status",
      header: "Status",
      cell: (a) => {
        const eff = getEffectiveGuestStatus(a)
        if (eff === "pending_approval") {
          return (
            <button
              type="button"
              onClick={() => setVerifyAd(a)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
            >
              <Clock className="size-3 text-amber-600" />
              <span>Verify & Approve</span>
            </button>
          )
        }
        if (eff === "draft") {
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
              Awaiting Payment
            </span>
          )
        }
        if (eff === "rejected") {
          return (
            <span
              title={a.rejection_reason || "Rejected"}
              className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700"
            >
              <XCircle className="size-3" />
              Rejected
            </span>
          )
        }
        if (eff === "expired") {
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
              Expired
            </span>
          )
        }

        const isActive = Boolean(a.is_active)
        return (
          <div className="flex items-center gap-2">
            <Switch
              size="sm"
              checked={isActive}
              onCheckedChange={() => void handleToggleActive(a)}
              className="cursor-pointer data-checked:bg-emerald-600 data-unchecked:bg-slate-300"
            />
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                isActive
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-rose-300 bg-rose-50 text-rose-700"
              )}
            >
              {isActive ? (
                <>
                  <CheckCircle2 className="size-3 text-emerald-600" />
                  Live
                </>
              ) : (
                <>
                  <XCircle className="size-3 text-rose-600" />
                  Paused
                </>
              )}
            </span>
          </div>
        )
      },
    },
    {
      id: "actions",
      header: "Action",
      headClassName: "text-right",
      className: "text-right",
      cell: (a) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => setVerifyAd(a)}
            className="h-7 gap-1 px-2 text-xs"
            title="Inspect guest details, images & approve/reject"
          >
            {getEffectiveGuestStatus(a) === "pending_approval" ? (
              <>
                <ShieldCheck className="size-3.5 text-emerald-600" />
                Verify
              </>
            ) : (
              <>
                <Eye className="size-3.5" />
                View
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="text-destructive hover:text-destructive"
            onClick={() => setDeleting(a)}
            aria-label="Delete"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      {/* Guest Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/70 bg-amber-50/40 px-4 py-3">
        <div className="space-y-0.5">
          <p className="text-sm font-semibold text-foreground">
            Guest Advertisement & Payment Management
          </p>
          <p className="text-xs text-muted-foreground">
            Separate pricing plans, Razorpay guest payments, name/number verification, and manual
            approvals.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 bg-background"
            onClick={() => setPricingOpen(true)}
          >
            <Settings className="size-4" />
            Guest Plans & Pricing
          </Button>
          <Button
            type="button"
            size="sm"
            className="gap-1.5"
            onClick={() => setManualOpen(true)}
          >
            <Plus className="size-4" />
            Add Manual Guest Ad
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-5">
        <SummaryMini
          icon={<Megaphone className="size-4" />}
          label="Total Guest Ads"
          value={summary ? summary.total_guest_ads : "…"}
          tone="text-primary bg-primary/10"
        />
        <SummaryMini
          icon={<Clock className="size-4" />}
          label="Pending Approval"
          value={summary ? summary.pending_approval : "…"}
          tone="text-amber-600 bg-amber-500/10"
        />
        <SummaryMini
          icon={<CheckCircle2 className="size-4" />}
          label="Live / Approved"
          value={summary ? summary.approved_live : "…"}
          tone="text-emerald-600 bg-emerald-500/10"
        />
        <SummaryMini
          icon={<Calendar className="size-4" />}
          label="Rejected / Expired"
          value={summary ? summary.rejected + summary.expired : "…"}
          tone="text-rose-600 bg-rose-500/10"
        />
        <SummaryMini
          icon={<IndianRupee className="size-4" />}
          label="Guest Ad Revenue"
          value={formatCurrency(summary?.total_revenue ?? 0)}
          tone="text-blue-600 bg-blue-500/10"
          className="col-span-2 sm:col-span-1"
        />
      </div>

      {/* Guest Ads & Payments DataTable */}
      <DataTable
        columns={columns}
        data={displayedItems}
        loading={guestData.loading}
        rowKey={(a) => a.id}
        searchPlaceholder="Search by guest name, mobile, ad title, or txn ID…"
        emptyTitle="No guest advertisements yet"
        emptyDescription="Guest advertisements submitted from the Flutter app or manually added here will appear in this list."
        filters={[
          {
            key: "status",
            label: "Status",
            options: [
              { label: "Active", value: "active" },
              { label: "Deactive", value: "inactive" },
              { label: "Expired", value: "expired" },
            ],
          },
          {
            key: "payment_status",
            label: "Payment",
            options: [
              { label: "Paid", value: "PAID" },
              { label: "Test Bypass", value: "TEST_BYPASS" },
              { label: "Pending", value: "PENDING" },
              { label: "Failed", value: "FAILED" },
              { label: "Waived", value: "WAIVED" },
            ],
          },
        ]}
        pageSize={selectedStatus ? 100 : PAGE_SIZE}
        currentPage={page}
        total={selectedStatus ? displayedItems.length : guestData.data?.total}
        onPageChange={setPage}
        onSearchChange={setSearchInput}
        onFilterChange={(key, value) => {
          setPage(1)
          if (key === "status") setSelectedStatus(value === "all" ? "" : value)
          if (key === "payment_status") setSelectedPaymentStatus(value === "all" ? "" : value)
        }}
      />

      {/* Guest Pricing & Plan Manager */}
      <GuestAdPricingSettingsDialog
        open={pricingOpen}
        onOpenChange={setPricingOpen}
        onSaved={refresh}
      />

      {/* Manual Guest Ad Creator */}
      <GuestManualAdDialog
        open={manualOpen}
        onOpenChange={setManualOpen}
        onCreated={() => refresh()}
      />

      {/* Guest Verification & Image Preview Modal */}
      <GuestAdVerifyDialog
        open={Boolean(verifyAd)}
        ad={verifyAd}
        onOpenChange={(openState) => {
          if (!openState) setVerifyAd(null)
        }}
        onUpdated={() => refresh()}
        onRequestManualPayment={(ad) => setPaymentAd(ad)}
      />

      {/* Payment Dialog (Collect / Record Offline / Adjust Amount) */}
      {paymentAd && (
        <AdPaymentDialog
          open={Boolean(paymentAd)}
          ad={paymentAd}
          onOpenChange={(openState) => {
            if (!openState) setPaymentAd(null)
          }}
          onPaid={() => {
            setPaymentAd(null)
            refresh()
          }}
        />
      )}

      {/* Invoice Modal */}
      {invoiceAd && (
        <AdvertisementInvoiceModal ad={invoiceAd} onClose={() => setInvoiceAd(null)} />
      )}

      {/* Delete Confirm */}
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(openState) => {
          if (!openState) setDeleting(null)
        }}
        title="Delete Guest Advertisement"
        description={`Are you sure you want to delete "${deleting?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Advertisement"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </div>
  )
}

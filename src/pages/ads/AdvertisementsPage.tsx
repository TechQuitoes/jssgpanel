import { useCallback, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { toast } from "sonner"
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Image as ImageIcon,
  IndianRupee,
  Megaphone,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Trash2,
  User,
  Users,
  XCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { DataTable, type Column } from "@/components/DataTable"
import { PageHeader } from "@/components/PageHeader"
import { ConfirmDialog } from "@/components/ConfirmDialog"
import { useData } from "@/lib/useData"
import { useAuth } from "@/lib/auth"
import { formatCurrency, formatDate } from "@/lib/format"
import { API_BASE_URL, getErrorMessage } from "@/lib/apiClient"
import { cn } from "@/lib/utils"
import type { Advertisement, AdvertisementHistoryItem } from "@/types"
import {
  approveAdvertisement,
  getAdvertisementCounts,
  getAdvertisements,
  getGuestAdPayments,
  removeAd,
  updateAdvertisement,
} from "@/services/api/ads"
import { getReceiptDownloadUrl, listAdminAdvertisementPayments } from "@/services/api/payments"
import { getGroupOptions, type GroupOption } from "@/services/api/groups"
import { isSuperAdminRole } from "@/services/api/session"
import { AdvertisementFormDialog } from "./AdvertisementFormDialog"
import { AdvertisementPricingSettingsDialog } from "./AdvertisementPricingSettingsDialog"
import { RenewAdvertisementDialog } from "./RenewAdvertisementDialog"
import { AdPaymentDialog } from "./AdPaymentDialog"
import { GuestAdvertisementsTab } from "./GuestAdvertisementsTab"
import { GuestAdVerifyDialog } from "./GuestAdVerifyDialog"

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

function getEffectiveStatus(ad: Advertisement): string {
  const raw = ad.status?.toUpperCase() || ""
  if (raw === "PENDING" || raw === "PENDING_APPROVAL") return "pending"
  if (raw === "REJECTED") return "rejected"
  if (raw === "DRAFT") return "draft"
  if (raw === "EXPIRED") return "expired"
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

export default function AdvertisementsPage() {
  const { user } = useAuth()
  const canManagePricing = isSuperAdminRole(user)
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get("tab")
  const requestedTab: "group" | "guest" | "receipts" =
    canManagePricing && rawTab === "guest"
      ? "guest"
      : canManagePricing && rawTab === "receipts"
      ? "receipts"
      : "group"
  const [activeTab, setActiveTab] = useState<"group" | "guest" | "receipts">(requestedTab)
  const [guestPendingCount, setGuestPendingCount] = useState(0)

  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState("")
  const [query, setQuery] = useState("")
  const [selectedGroup, setSelectedGroup] = useState("")
  const [selectedStatus, setSelectedStatus] = useState("")
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const tab = searchParams.get("tab")
    if (canManagePricing && (tab === "guest" || tab === "receipts")) {
      setActiveTab(tab)
    }
  }, [searchParams, canManagePricing])

  const handleTabChange = (next: "group" | "guest" | "receipts") => {
    setActiveTab(next)
    if (next === "guest" || next === "receipts") {
      setSearchParams({ tab: next }, { replace: true })
    } else {
      setSearchParams({}, { replace: true })
    }
  }

  useEffect(() => {
    if (!canManagePricing) return
    getGuestAdPayments({ page: 1, page_size: 1 })
      .then((res) => setGuestPendingCount(res.summary?.pending_approval ?? 0))
      .catch(() => {})
  }, [canManagePricing, version])

  // Dialog states
  const [dialog, setDialog] = useState<{ open: boolean; editing: Advertisement | null }>({
    open: false,
    editing: null,
  })
  const [deleting, setDeleting] = useState<Advertisement | null>(null)
  const [imagePreviewAd, setImagePreviewAd] = useState<Advertisement | null>(null)
  const [previewTab, setPreviewTab] = useState<"cover" | "large">("cover")
  const [pricingOpen, setPricingOpen] = useState(false)
  const [verifyAd, setVerifyAd] = useState<Advertisement | null>(null)
  const [renewAd, setRenewAd] = useState<Advertisement | null>(null)
  const [paymentAd, setPaymentAd] = useState<Advertisement | null>(null)

  const refresh = () => setVersion((v) => v + 1)

  // Search input debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1)
      setQuery(searchInput.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Fetch groups for filter
  const groups = useData(
    useCallback(() => getGroupOptions().catch(() => [] as GroupOption[]), []),
    version,
    { key: "groups:advertisements-filter" }
  )

  // Fetch advertisements (Group / Existing Ads only so Guest Ads live in their own tab)
  const adsData = useData(
    useCallback(
      () =>
        getAdvertisements({
          page: selectedStatus ? 1 : page,
          page_size: selectedStatus ? 100 : PAGE_SIZE,
          group_id: selectedGroup || undefined,
          advertiser_type: "GROUP",
        }),
      [page, selectedGroup, selectedStatus]
    ),
    [page, selectedGroup, selectedStatus, version],
    { key: "advertisements:group-list" }
  )

  // Fetch summary counts for Group Advertisements
  const counts = useData(useCallback(() => getAdvertisementCounts("GROUP"), []), version, {
    key: "advertisements:group-counts",
  })

  // Local state for smooth, flicker-free in-place updates (optimistic UI)
  const [items, setItems] = useState<Advertisement[]>([])

  useEffect(() => {
    if (adsData.data?.items) {
      setItems(adsData.data.items)
    }
  }, [adsData.data?.items])

  // Quick Approve with instant in-place update (NO full page reload or flicker)
  const handleApprove = async (ad: Advertisement) => {
    setItems((prev) =>
      prev.map((item) => (item.id === ad.id ? { ...item, status: "APPROVED", is_active: true } : item))
    )
    try {
      await approveAdvertisement(ad.id, true)
      toast.success(`"${ad.title}" approved!`)
      counts.reload()
    } catch (error) {
      setItems((prev) =>
        prev.map((item) => (item.id === ad.id ? { ...item, status: "PENDING" } : item))
      )
      toast.error(getErrorMessage(error, "Could not approve advertisement."))
    }
  }

  // Quick Active/Deactive toggle with INSTANT optimistic in-place update (NO full page reload or flicker!)
  const handleToggleActive = async (ad: Advertisement) => {
    const nextActive = !ad.is_active
    setItems((prev) =>
      prev.map((item) => (item.id === ad.id ? { ...item, is_active: nextActive } : item))
    )
    try {
      await updateAdvertisement(ad.id, { is_active: nextActive })
      toast.success(nextActive ? `"${ad.title}" activated!` : `"${ad.title}" deactivated.`)
      counts.reload()
    } catch (error) {
      setItems((prev) =>
        prev.map((item) => (item.id === ad.id ? { ...item, is_active: !nextActive } : item))
      )
      toast.error(getErrorMessage(error, "Could not update status."))
    }
  }

  // Delete advertisement
  const confirmDelete = async () => {
    if (!deleting) return
    const target = deleting
    setDeleting(null)
    setItems((prev) => prev.filter((item) => item.id !== target.id))
    try {
      await removeAd(target.id)
      toast.success("Advertisement removed")
      counts.reload()
    } catch (error) {
      refresh()
      toast.error(getErrorMessage(error, "Could not delete the advertisement."))
    }
  }

  const openCreate = () => setDialog({ open: true, editing: null })
  const openEdit = (ad: Advertisement) => setDialog({ open: true, editing: ad })

  // Total Ad Revenue
  const totalRevenue = useMemo(() => {
    return items.reduce((sum, a) => {
      const isPaid = (a.payment_status || "").toUpperCase() === "PAID"
      return isPaid ? sum + Number(a.amount ?? a.spend ?? 0) : sum
    }, 0)
  }, [items])

  // Client-side status & search filter
  const displayedItems = useMemo(() => {
    let list = items
    if (selectedStatus) {
      list = list.filter((a) => getEffectiveStatus(a) === selectedStatus)
    }
    if (!query) return list
    const q = query.toLowerCase()
    return list.filter(
      (a) =>
        a.title?.toLowerCase().includes(q) ||
        a.person_name?.toLowerCase().includes(q) ||
        a.personName?.toLowerCase().includes(q) ||
        a.mobile_number?.includes(q) ||
        a.group_name?.toLowerCase().includes(q)
    )
  }, [items, query, selectedStatus])

  // Table Columns matching other management pages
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
              onClick={() => {
                setImagePreviewAd(a)
                setPreviewTab("cover")
              }}
              className="group relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted cursor-pointer transition-transform hover:scale-105"
              title="Click to view full preview"
            >
              {coverSrc ? (
                <img src={coverSrc} alt="" className="size-full object-cover" />
              ) : (
                <ImageIcon className="size-4 text-muted-foreground" />
              )}
            </button>
            <div className="min-w-0 max-w-72 leading-tight">
              <p className="break-words font-medium text-foreground">{a.title}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="truncate text-xs text-muted-foreground font-mono">
                  {a.placement || "HOME_BANNER"}
                </span>
                {a.subscription_months && (
                  <span className="text-[11px] font-medium text-blue-600 bg-blue-50 px-1 py-0.2 rounded">
                    {a.subscription_months} mo
                  </span>
                )}
              </div>
            </div>
          </div>
        )
      },
    },
    {
      id: "postBy",
      header: "Post By",
      cell: (a) => (
        <div className="flex max-w-48 items-center gap-1.5">
          <Users className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate font-medium text-xs">{a.group_name || a.postBy || "General"}</span>
        </div>
      ),
    },
    {
      id: "contact",
      header: "Contact Person",
      cell: (a) => {
        const phone = a.mobile_number || a.mobileNumber
        return (
          <div className="flex max-w-48 items-center gap-1.5">
            <User className="size-3.5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-xs font-medium">{a.person_name || a.personName || "—"}</p>
              {phone && (
                <a
                  href={`tel:${phone}`}
                  className="truncate text-[11px] text-muted-foreground hover:text-primary font-mono flex items-center gap-1"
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
      header: "Subscription Plan",
      cell: (a) => {
        const months = a.subscription_months || 1
        const planTitle = a.plan_label || a.guest_plan_label || `${months} Month${months > 1 ? "s" : ""} Plan`
        const price = Number(a.amount ?? a.spend ?? 0)
        return (
          <div className="flex flex-col items-start gap-1">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800 border border-blue-200/80 shadow-2xs dark:bg-blue-950/50 dark:border-blue-900/60 dark:text-blue-300">
              <span className="size-1.5 rounded-full bg-blue-600" />
              {planTitle}
            </span>
            {price > 0 && (
              <span className="text-[11px] font-semibold text-slate-500 font-mono dark:text-slate-400">
                Amount: {formatCurrency(price)}
              </span>
            )}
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
          <div className="leading-tight text-xs">
            <p className="font-medium">{formatDate(s)}</p>
            <p className={`text-[11px] font-semibold ${isPast ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground"}`}>
              to {formatDate(e)} {isPast ? "(Ended)" : ""}
            </p>
          </div>
        )
      },
    },
    {
      id: "status",
      header: "Status",
      cell: (a) => {
        const eff = getEffectiveStatus(a)
        if (eff === "expired") {
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 border border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300">
              <span className="size-1.5 rounded-full bg-slate-400" />
              <span>Expired</span>
            </span>
          )
        }
        if (eff === "pending") {
          return (
            <button
              type="button"
              onClick={() => (canManagePricing ? setVerifyAd(a) : handleApprove(a))}
              title="Click to Verify & Approve Advertisement"
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 border border-amber-300 hover:bg-amber-100 transition cursor-pointer dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300"
            >
              <Clock className="size-3 text-amber-600" />
              <span>Pending</span>
            </button>
          )
        }
        if (eff === "rejected") {
          return (
            <span
              title={a.rejection_reason || "Rejected by Super Admin"}
              className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 border border-rose-200"
            >
              <XCircle className="size-3 text-rose-600" />
              <span>Rejected</span>
            </span>
          )
        }
        if (eff === "draft") {
          return (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 border border-slate-200">
              <span>Draft</span>
            </span>
          )
        }

        const isActive = Boolean(a.is_active)
        return (
          <div className="flex items-center gap-2">
            <Switch
              size="sm"
              checked={isActive}
              onCheckedChange={() => handleToggleActive(a)}
              aria-label={isActive ? "Deactivate advertisement" : "Activate advertisement"}
              className="data-checked:bg-emerald-600 data-unchecked:bg-slate-300 dark:data-unchecked:bg-slate-700 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => handleToggleActive(a)}
              title={isActive ? "Active (Click to Deactivate)" : "Deactive (Click to Activate)"}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold border transition cursor-pointer shadow-2xs hover:scale-[1.02] active:scale-[0.98]",
                isActive
                  ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100 hover:border-emerald-400 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300"
                  : "bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100 hover:border-rose-400 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300"
              )}
            >
              {isActive ? (
                <>
                  <CheckCircle2 className="size-3 text-emerald-600 dark:text-emerald-400" />
                  <span>Active</span>
                </>
              ) : (
                <>
                  <XCircle className="size-3 text-rose-600 dark:text-rose-400" />
                  <span>Deactive</span>
                </>
              )}
            </button>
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
        <div className="flex justify-end items-center gap-1.5">
          {/* Renew Button: ONLY shown after subscription has ended (expired) */}
          {getEffectiveStatus(a) === "expired" && (
            <Button
              variant="default"
              size="xs"
              onClick={() => setRenewAd(a)}
              title="Renew Expired Advertisement Subscription"
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-7 gap-1 px-2.5 text-xs shadow-xs animate-in fade-in"
            >
              <RotateCcw className="size-3" />
              <span>Renew</span>
            </Button>
          )}

          {(a.status?.toUpperCase() === "PENDING" ||
            a.status?.toUpperCase() === "PENDING_APPROVAL") && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => (canManagePricing ? setVerifyAd(a) : handleApprove(a))}
              title="Verify & Approve Advertisement"
              className="h-7 text-xs text-emerald-600 border-emerald-200 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400"
            >
              <Check className="size-3.5 mr-1" />
              <span>Approve</span>
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => openEdit(a)}
            aria-label="Edit"
          >
            <Pencil className="size-3.5" />
          </Button>

          <Button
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
      {/* Page Header */}
      <PageHeader
        title="Advertisement Management"
        description="Create and manage advertisement campaigns, group banners, and guest ad payments."
        actions={
          activeTab === "group" ? (
            <div className="flex flex-wrap items-center gap-2">
              {canManagePricing && (
                <Button
                  type="button"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => setPricingOpen(true)}
                >
                  <Settings className="size-4" />
                  Settings
                </Button>
              )}
              <Button onClick={openCreate} className="gap-1.5">
                <Plus className="size-4" />
                Subscribe Advertisement
              </Button>
            </div>
          ) : null
        }
      />

      {canManagePricing && (
        <Tabs
          value={activeTab}
          onValueChange={(val) => handleTabChange(val as "group" | "guest" | "receipts")}
          className="w-full"
        >
          <TabsList className="no-scrollbar flex h-10 w-full max-w-full justify-start overflow-x-auto rounded-xl border border-[#3D2B1F] bg-[#3D2B1F] p-1 shadow-sm sm:inline-flex sm:w-fit">
            <TabsTrigger
              value="group"
              className="shrink-0 rounded-lg px-3 sm:px-4 text-xs font-semibold text-white/80 hover:text-white data-[state=active]:bg-white data-[state=active]:text-black data-[state=active]:shadow-sm"
            >
              Group Advertisements
            </TabsTrigger>
            <TabsTrigger
              value="guest"
              className="shrink-0 rounded-lg px-3 sm:px-4 text-xs font-semibold gap-2 text-white/80 hover:text-white data-[state=active]:bg-white data-[state=active]:text-black data-[state=active]:shadow-sm"
            >
              <span>Guest Adv & Payments</span>
              {guestPendingCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white">
                  {guestPendingCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger
              value="receipts"
              className="shrink-0 rounded-lg px-3 sm:px-4 text-xs font-semibold text-white/80 hover:text-white data-[state=active]:bg-white data-[state=active]:text-black data-[state=active]:shadow-sm"
            >
              Ad Receipts
            </TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {activeTab === "guest" && canManagePricing ? (
        <GuestAdvertisementsTab onPendingCountChange={setGuestPendingCount} />
      ) : activeTab === "receipts" && canManagePricing ? (
        <AdReceiptsTab />
      ) : (
        <>
          {/* Summary Mini Cards Row matching other management pages */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-5">
        <SummaryMini
          icon={<Megaphone className="size-4" />}
          label="Total ads"
          value={counts.data ? counts.data.total : "…"}
          tone="text-primary bg-primary/10"
        />
        <SummaryMini
          icon={<CheckCircle2 className="size-4" />}
          label="Active / Approved"
          value={counts.data ? counts.data.active : "…"}
          tone="text-emerald-600 bg-emerald-500/10"
        />
        <SummaryMini
          icon={<Clock className="size-4" />}
          label="Pending"
          value={counts.data ? counts.data.pending : "…"}
          tone="text-amber-600 bg-amber-500/10"
        />
        <SummaryMini
          icon={<Calendar className="size-4" />}
          label="Expired"
          value={counts.data ? counts.data.expired : "…"}
          tone="text-rose-600 bg-rose-500/10"
        />
        <SummaryMini
          icon={<IndianRupee className="size-4" />}
          label="Ad Revenue"
          value={formatCurrency(totalRevenue)}
          tone="text-blue-600 bg-blue-500/10"
          className="col-span-2 sm:col-span-1"
        />
      </div>

      {/* Standard DataTable matching other pages */}
      <DataTable
        columns={columns}
        data={displayedItems}
        loading={adsData.loading}
        rowKey={(a) => a.id}
        searchPlaceholder="Search advertisements…"
        filters={[
          {
            key: "group_id",
            label: "Group",
            options: (groups.data ?? []).map((g) => ({ label: g.name, value: g.id })),
          },
          {
            key: "status",
            label: "Status",
            options: [
              { label: "Active", value: "active" },
              { label: "Deactive", value: "inactive" },
              { label: "Expired", value: "expired" },
            ],
          },
        ]}
        pageSize={selectedStatus ? 100 : PAGE_SIZE}
        currentPage={page}
        total={selectedStatus ? displayedItems.length : adsData.data?.total}
        onPageChange={setPage}
        onSearchChange={setSearchInput}
        onFilterChange={(key, value) => {
          setPage(1)
          if (key === "group_id") setSelectedGroup(value === "all" ? "" : value)
          if (key === "status") setSelectedStatus(value === "all" ? "" : value)
        }}
      />

      {/* Standard Form Dialog for Add / Edit */}
      <AdvertisementFormDialog
        open={dialog.open}
        editing={dialog.editing}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        onSaved={refresh}
      />

      {canManagePricing && (
        <AdvertisementPricingSettingsDialog
          open={pricingOpen}
          onOpenChange={setPricingOpen}
          onSaved={refresh}
        />
      )}

      {/* Image Preview Dialog */}
      <Dialog
        open={Boolean(imagePreviewAd)}
        onOpenChange={(open) => {
          if (!open) setImagePreviewAd(null)
        }}
      >
        <DialogContent className="max-w-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center justify-between">
              <span>{imagePreviewAd?.title}</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Preview cover and large banner assets for this advertisement.
            </DialogDescription>
          </DialogHeader>

          {imagePreviewAd && (
            <Tabs
              value={previewTab}
              onValueChange={(val) => setPreviewTab(val as "cover" | "large")}
              className="mt-2"
            >
              <TabsList className="grid grid-cols-2 mb-4">
                <TabsTrigger value="cover">Cover Image (1200 × 628)</TabsTrigger>
                <TabsTrigger value="large">Large Image (1200 × 1800)</TabsTrigger>
              </TabsList>

              <TabsContent value="cover">
                <div className="rounded-lg border bg-muted/20 p-2 flex items-center justify-center min-h-[240px] max-h-[420px] overflow-hidden">
                  {imagePreviewAd.cover_image_url || imagePreviewAd.coverImageUrl ? (
                    <img
                      src={resolveImageUrl(imagePreviewAd.cover_image_url || imagePreviewAd.coverImageUrl)}
                      alt="Cover preview"
                      className="max-h-[400px] max-w-full rounded object-contain shadow-xs"
                    />
                  ) : (
                    <div className="text-center p-8 text-muted-foreground">
                      <ImageIcon className="size-10 mx-auto mb-2 opacity-50" />
                      <p className="text-xs">No cover image uploaded.</p>
                    </div>
                  )}
                </div>
                {(imagePreviewAd.cover_image_url || imagePreviewAd.coverImageUrl) && (
                  <div className="mt-2 flex justify-end">
                    <a
                      href={resolveImageUrl(imagePreviewAd.cover_image_url || imagePreviewAd.coverImageUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
                    >
                      <ExternalLink className="size-3.5" /> Open original
                    </a>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="large">
                <div className="rounded-lg border bg-muted/20 p-2 flex items-center justify-center min-h-[260px] max-h-[440px] overflow-hidden">
                  {imagePreviewAd.large_image_url || imagePreviewAd.largeImageUrl ? (
                    <img
                      src={resolveImageUrl(imagePreviewAd.large_image_url || imagePreviewAd.largeImageUrl)}
                      alt="Large image preview"
                      className="max-h-[420px] max-w-full rounded object-contain shadow-xs"
                    />
                  ) : (
                    <div className="text-center p-8 text-muted-foreground">
                      <ImageIcon className="size-10 mx-auto mb-2 opacity-50" />
                      <p className="text-xs">No large image uploaded.</p>
                    </div>
                  )}
                </div>
                {(imagePreviewAd.large_image_url || imagePreviewAd.largeImageUrl) && (
                  <div className="mt-2 flex justify-end">
                    <a
                      href={resolveImageUrl(imagePreviewAd.large_image_url || imagePreviewAd.largeImageUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
                    >
                      <ExternalLink className="size-3.5" /> Open original
                    </a>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          )}

          <DialogFooter className="mt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setImagePreviewAd(null)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Standard ConfirmDialog matching EventsPage / JainTirthsPage */}
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null)
        }}
        title="Delete Advertisement"
        description={`Are you sure you want to delete "${deleting?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Advertisement"
        variant="destructive"
        onConfirm={confirmDelete}
      />

      {/* Renew Advertisement Dialog (Auto-calculated end date & Payment) */}
      {renewAd && (
        <RenewAdvertisementDialog
          open={Boolean(renewAd)}
          ad={renewAd}
          onOpenChange={(open) => {
            if (!open) setRenewAd(null)
          }}
          onRenewed={(updatedAd) => {
            setItems((prev) => prev.map((item) => (item.id === updatedAd.id ? updatedAd : item)))
            counts.reload()
          }}
        />
      )}

      {/* Advertisement Payment Dialog */}
      {paymentAd && (
        <AdPaymentDialog
          open={Boolean(paymentAd)}
          ad={paymentAd}
          onOpenChange={(open) => {
            if (!open) setPaymentAd(null)
          }}
          onPaid={(updatedAd) => {
            setItems((prev) => prev.map((item) => (item.id === updatedAd.id ? updatedAd : item)))
            counts.reload()
            setPaymentAd(null)
          }}
        />
      )}

      {/* Verify / Approve / Reject Dialog (with Cover + Large Image Preview) */}
      <GuestAdVerifyDialog
        open={Boolean(verifyAd)}
        ad={verifyAd}
        onOpenChange={(open) => {
          if (!open) setVerifyAd(null)
        }}
        onUpdated={(updatedAd) => {
          setItems((prev) => prev.map((item) => (item.id === updatedAd.id ? updatedAd : item)))
          setVerifyAd(null)
          refresh()
        }}
        onRequestManualPayment={(ad) => {
          setVerifyAd(null)
          setPaymentAd(ad)
        }}
      />
        </>
      )}
    </div>
  )
}

function AdReceiptsTab() {
  const [page, setPage] = useState(1)
  const [selectedStatus, setSelectedStatus] = useState("")

  const receiptsData = useData(
    useCallback(
      () =>
        listAdminAdvertisementPayments({
          page: selectedStatus ? 1 : page,
          pageSize: selectedStatus ? 100 : 20,
          skipCache: true,
        }),
      [page, selectedStatus]
    ),
    [page, selectedStatus],
    { key: "advertisements:admin-receipts" }
  )

  const adsLookup = useData(
    useCallback(async () => {
      const first = await getAdvertisements({ page: 1, page_size: 100 })
      const all = [...first.items]
      for (let p = 2; p <= first.totalPages; p += 1) {
        const next = await getAdvertisements({ page: p, page_size: 100 })
        all.push(...next.items)
      }
      return all
    }, []),
    0,
    { key: "advertisements:receipts-ad-status-lookup" }
  )

  const adById = useMemo(() => {
    const map = new Map<string, Advertisement>()
    for (const ad of adsLookup.data ?? []) {
      map.set(ad.id, ad)
    }
    return map
  }, [adsLookup.data])

  const rawItems = receiptsData.data?.items
  const items = useMemo(() => {
    const list = rawItems ?? []
    if (!selectedStatus) return list
    return list.filter((r) => {
      const ad = r.advertisement_id ? adById.get(r.advertisement_id) : undefined
      return ad ? getEffectiveStatus(ad) === selectedStatus : false
    })
  }, [rawItems, selectedStatus, adById])

  const pagination = receiptsData.data?.pagination ?? null

  const cols: Column<AdvertisementHistoryItem>[] = [
    {
      id: "receipt",
      header: "Receipt No",
      cell: (r) => (
        <span className="font-mono text-xs font-semibold text-primary">
          {r.receipt_no || r.order_id}
        </span>
      ),
    },
    {
      id: "title",
      header: "Advertisement",
      cell: (r) => (
        <div>
          <p className="font-medium text-sm">{r.title || "Advertisement"}</p>
          <p className="text-[11px] text-muted-foreground">{r.advertiser_type || "AD"}</p>
        </div>
      ),
    },
    {
      id: "advertiser",
      header: "Advertiser",
      cell: (r) => (
        <div>
          <p className="text-xs font-medium">{r.advertiser_name || "Advertiser"}</p>
          {r.advertiser_phone && (
            <p className="text-[11px] text-muted-foreground font-mono">{r.advertiser_phone}</p>
          )}
        </div>
      ),
    },
    {
      id: "amount",
      header: "Amount",
      cell: (r) => (
        <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
          {formatCurrency(Number(r.amount || 0))}
        </span>
      ),
    },
    {
      id: "mode",
      header: "Mode",
      cell: (r) => (
        <span className="text-xs uppercase font-medium text-muted-foreground">
          {r.payment_method || "ONLINE"}
        </span>
      ),
    },
    {
      id: "date",
      header: "Paid On",
      cell: (r) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {r.paid_at ? formatDate(r.paid_at) : formatDate(r.created_at)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Action",
      headClassName: "text-right",
      className: "text-right",
      cell: (r) => (
        <Button
          size="xs"
          variant="outline"
          className="h-7 gap-1 text-xs"
          onClick={() =>
            window.open(
              r.receipt_url || getReceiptDownloadUrl(r.id),
              "_blank",
              "noopener,noreferrer"
            )
          }
        >
          <Download className="size-3.5" />
          PDF
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={() => receiptsData.reload()}
          disabled={receiptsData.loading}
          className="gap-1.5"
        >
          <RefreshCw className={receiptsData.loading ? "size-3.5 animate-spin" : "size-3.5"} />
          Refresh Receipts
        </Button>
      </div>

      <DataTable
        columns={cols}
        data={items}
        loading={receiptsData.loading || (Boolean(selectedStatus) && adsLookup.loading)}
        rowKey={(r) => r.id}
        searchKeys={(r) =>
          [
            r.receipt_no ?? "",
            r.title ?? "",
            r.advertiser_name ?? "",
            r.advertiser_phone ?? "",
            r.transaction_id ?? "",
          ].join(" ")
        }
        searchPlaceholder="Search ad receipts by receipt no, title, advertiser…"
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
        ]}
        pageSize={selectedStatus ? 100 : 20}
        currentPage={page}
        total={selectedStatus ? items.length : pagination?.total}
        onPageChange={setPage}
        onFilterChange={(key, value) => {
          setPage(1)
          if (key === "status") setSelectedStatus(value === "all" ? "" : value)
        }}
      />
    </div>
  )
}

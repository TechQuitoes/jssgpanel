import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ConfirmDialog } from "@/components/ConfirmDialog"
import { StatusBadge } from "@/components/StatusBadge"
import { getErrorMessage } from "@/lib/apiClient"
import { initials } from "@/lib/format"
import { approveGuest, deleteGuest, getGuests } from "@/services/api/guests"
import { getMembers, removeMember, setMemberStatus } from "@/services/api/members"
import type { GuestRecord, MemberRecord } from "@/types"

export type ApprovalTabMode = "guest" | "member"

interface ApprovalRowItem {
  id: string
  fullName: string
  subtitle: string | null
  phone: string | null
}

interface PendingApprovalsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: ApprovalTabMode
  onChanged: () => void
}

const PAGE_SIZE = 20

function toRowItem(mode: ApprovalTabMode, record: GuestRecord | MemberRecord): ApprovalRowItem {
  if (mode === "guest") {
    const guest = record as GuestRecord
    return {
      id: guest.id,
      fullName: guest.full_name,
      subtitle: guest.email || null,
      phone: guest.phone_number || null,
    }
  }
  const member = record as MemberRecord
  return {
    id: member.id,
    fullName: member.full_name,
    subtitle: member.email || member.social_group_name || null,
    phone: member.phone_number || member.contact_phone || null,
  }
}

export function PendingApprovalsDialog({
  open,
  onOpenChange,
  mode,
  onChanged,
}: PendingApprovalsDialogProps) {
  const isGuest = mode === "guest"
  const entityLabel = isGuest ? "Guest" : "Member"
  const title = isGuest ? "Pending Guest Approvals" : "Pending Member Approvals"

  const [items, setItems] = useState<ApprovalRowItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [searchInput, setSearchInput] = useState("")
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null)
  const [deletingItem, setDeletingItem] = useState<ApprovalRowItem | null>(null)

  // Reset pagination and search when switching mode or opening
  useEffect(() => {
    if (open) {
      setPage(1)
      setSearchInput("")
      setQuery("")
    }
  }, [open, mode])

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1)
      setQuery(searchInput.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const loadList = useCallback(async () => {
    if (!open) return
    setLoading(true)
    setError(null)
    try {
      if (isGuest) {
        const res = await getGuests({
          status: "PENDING",
          page,
          pageSize: PAGE_SIZE,
          query: query || undefined,
        })
        const filtered = (res.guests || []).filter(
          (g) => g.status?.toUpperCase() === "PENDING" || !g.is_active
        )
        setItems(filtered.map((g) => toRowItem("guest", g)))
        setTotal(res.total ?? filtered.length)
        setTotalPages(Math.max(1, res.totalPages ?? 1))
      } else {
        const res = await getMembers({
          status: "PENDING",
          page,
          pageSize: PAGE_SIZE,
          query: query || undefined,
        })
        const filtered = (res.members || []).filter(
          (m) => m.membership_status?.toUpperCase() === "PENDING"
        )
        setItems(filtered.map((m) => toRowItem("member", m)))
        setTotal(res.total ?? filtered.length)
        setTotalPages(Math.max(1, res.totalPages ?? 1))
      }
    } catch (err) {
      setError(getErrorMessage(err, `Failed to load pending ${entityLabel.toLowerCase()} approvals.`))
    } finally {
      setLoading(false)
    }
  }, [open, isGuest, page, query, entityLabel])

  useEffect(() => {
    loadList()
  }, [loadList])

  const handleApprove = async (item: ApprovalRowItem) => {
    setActionLoadingId(item.id)
    try {
      if (isGuest) {
        await approveGuest(item.id, { status: "APPROVED" })
      } else {
        await setMemberStatus(item.id, "APPROVED")
      }
      toast.success(`${entityLabel} "${item.fullName}" approved successfully`)
      await loadList()
      onChanged()
    } catch (err) {
      toast.error(getErrorMessage(err, `Failed to approve ${entityLabel.toLowerCase()}.`))
    } finally {
      setActionLoadingId(null)
    }
  }

  const handleDelete = async () => {
    if (!deletingItem) return
    const target = deletingItem
    setActionLoadingId(target.id)
    try {
      if (isGuest) {
        await deleteGuest(target.id)
      } else {
        await removeMember(target.id)
      }
      toast.success(`${entityLabel} "${target.fullName}" deleted successfully`)
      await loadList()
      onChanged()
    } catch (err) {
      toast.error(getErrorMessage(err, `Failed to delete ${entityLabel.toLowerCase()}.`))
    } finally {
      setActionLoadingId(null)
      setDeletingItem(null)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-3xl max-h-[85vh] flex flex-col gap-4 border-[#E8DFD1] bg-white p-5 sm:p-6">
          <DialogHeader className="border-b border-[#F0EAE1] pb-3 pr-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <DialogTitle className="font-serif-display text-lg font-bold text-[#2B1E16]">
                  {title}
                </DialogTitle>
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900 border border-amber-200">
                  {total}
                </span>
              </div>
              <button
                type="button"
                onClick={() => loadList()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8DFD1] bg-[#FAF8F5] px-2.5 py-1 text-xs font-semibold text-[#8C6D46] hover:bg-[#F2ECE0] hover:text-[#3D2B1F] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
            </div>
            <DialogDescription className="text-xs text-[#8C7A6B]">
              {isGuest
                ? "Complete list of pending guest registrations awaiting approval."
                : "Complete list of pending member registrations awaiting approval."}
            </DialogDescription>
          </DialogHeader>

          {/* Search bar */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-black/70" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={`Search pending ${entityLabel.toLowerCase()}s by name or mobile...`}
              className="h-9 border-[#C5A059]/70 bg-white pl-8 text-xs text-black shadow-2xs placeholder:text-neutral-500 focus-visible:border-[#3D2B1F] focus-visible:ring-[#C5A059]/30"
            />
          </div>

          {error && (
            <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <div className="flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
              <Button
                size="xs"
                variant="outline"
                className="border-rose-300 text-rose-800 hover:bg-rose-100 shrink-0"
                onClick={() => loadList()}
              >
                Retry
              </Button>
            </div>
          )}

          {/* Scrollable Table */}
          <div className="flex-1 overflow-y-auto overflow-x-auto min-h-[220px] rounded-xl border border-[#F0EAE1]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#FAF8F5] z-10">
                <tr className="border-b border-[#F2ECE3] text-[11px] font-semibold text-[#8C7A6B] uppercase tracking-wider">
                  <th className="py-3 px-3">{isGuest ? "Guest Name" : "Member Name"}</th>
                  <th className="py-3 px-3">Mobile</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F1EA]">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="size-7 rounded-full bg-slate-200" />
                          <div className="h-3 w-32 bg-slate-200 rounded" />
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="h-3 w-24 bg-slate-200 rounded" />
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="h-4 w-16 bg-slate-200 rounded-full" />
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        <div className="h-6 w-28 bg-slate-200 rounded ml-auto" />
                      </td>
                    </tr>
                  ))
                ) : items.length > 0 ? (
                  items.map((item) => {
                    const isBusy = actionLoadingId === item.id
                    return (
                      <tr key={item.id} className="transition-colors hover:bg-[#FAF8F5]">
                        <td className="py-3 px-3 font-medium text-[#2B1E16] whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <Avatar className="size-7 text-[11px] font-semibold bg-[#FAF6EE] text-[#8C6D46] border border-[#E8DFD1]">
                              <AvatarFallback>
                                {initials(item.fullName || entityLabel[0])}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="font-medium text-[#2B1E16] truncate">{item.fullName}</p>
                              {item.subtitle && (
                                <p className="text-[11px] text-[#8C7A6B] truncate">{item.subtitle}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#7C6C5E] whitespace-nowrap font-mono text-xs">
                          {item.phone || "—"}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <StatusBadge status="pending" />
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <Button
                              variant="outline"
                              size="xs"
                              disabled={isBusy}
                              onClick={() => handleApprove(item)}
                              className="h-7 border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:text-emerald-900 cursor-pointer"
                            >
                              <Check className="size-3 mr-1 text-emerald-700" />
                              Approve
                            </Button>
                            <Button
                              variant="ghost"
                              size="xs"
                              disabled={isBusy}
                              onClick={() => setDeletingItem(item)}
                              className="h-7 text-rose-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="size-3 mr-1" />
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-xs text-[#8C7A6B]">
                      {query
                        ? `No pending ${entityLabel.toLowerCase()}s matching "${query}"`
                        : `No pending ${entityLabel.toLowerCase()} approvals`}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex items-center justify-between pt-1 text-xs text-[#8C7A6B]">
            <span>
              Page {page} of {totalPages} ({total} total)
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="xs"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-7 border-[#E8DFD1] text-[#3D2B1F] hover:bg-[#FAF8F5] cursor-pointer"
              >
                <ChevronLeft className="size-3.5 mr-0.5" />
                Prev
              </Button>
              <Button
                variant="outline"
                size="xs"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-7 border-[#E8DFD1] text-[#3D2B1F] hover:bg-[#FAF8F5] cursor-pointer"
              >
                Next
                <ChevronRight className="size-3.5 ml-0.5" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingItem)}
        onOpenChange={(isOpen) => !isOpen && setDeletingItem(null)}
        title={`Delete ${entityLabel}`}
        description={`Are you sure you want to delete ${deletingItem?.fullName || `this ${entityLabel.toLowerCase()}`}? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        loading={actionLoadingId === deletingItem?.id}
        onConfirm={handleDelete}
      />
    </>
  )
}

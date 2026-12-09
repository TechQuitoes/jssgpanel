import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { toast } from "sonner"
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  CalendarPlus,
  Check,
  FileText,
  Megaphone,
  RefreshCw,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ConfirmDialog"
import { StatusBadge } from "@/components/StatusBadge"
import { StatCard } from "@/components/StatCard"
import {
  getDashboardStats,
  getRecentDashboardActivities,
} from "@/services/api/dashboard"
import { approveGuest, deleteGuest, getGuests } from "@/services/api/guests"
import { getMembers, removeMember, setMemberStatus } from "@/services/api/members"
import { useData } from "@/lib/useData"
import { getErrorMessage } from "@/lib/apiClient"
import { initials } from "@/lib/format"
import DashboardBanner from "@/components/DashboardBanner"
import { LotusIcon } from "@/components/LotusIcon"
import {
  PendingApprovalsDialog,
  type ApprovalTabMode,
} from "./PendingApprovalsDialog"
import type { DashboardActivity, GuestRecord, MemberRecord } from "@/types"

// Fallback recent activities matching the 4 categories
const DEFAULT_ACTIVITIES: DashboardActivity[] = [
  {
    id: "act-1",
    title: "New member registered",
    detail: "Rahul Shah",
    time: "2 hours ago",
    type: "member",
  },
  {
    id: "act-2",
    title: "Event created",
    detail: "Samayik Satsang",
    time: "4 hours ago",
    type: "event",
  },
  {
    id: "act-3",
    title: "Advertisement published",
    detail: "Paryushan Mahaparva Details",
    time: "6 hours ago",
    type: "ad",
  },
  {
    id: "act-4",
    title: "New group added",
    detail: "JSSG Surat Youth",
    time: "8 hours ago",
    type: "group",
  },
]

const ACTIVITY_CONFIG: Record<
  DashboardActivity["type"],
  {
    icon: typeof User
    iconBg: string
    iconColor: string
    link: string
  }
> = {
  member: {
    icon: User,
    iconBg: "bg-slate-100",
    iconColor: "text-slate-700",
    link: "/admin/members",
  },
  event: {
    icon: Calendar,
    iconBg: "bg-rose-100",
    iconColor: "text-rose-700",
    link: "/admin/events",
  },
  ad: {
    icon: Megaphone,
    iconBg: "bg-amber-100",
    iconColor: "text-amber-700",
    link: "/admin/advertisements",
  },
  group: {
    icon: Building2,
    iconBg: "bg-blue-100",
    iconColor: "text-blue-700",
    link: "/admin/groups",
  },
}

const PREVIEW_LIMIT = 5

export default function DashboardPage() {
  const stats = useData(useCallback(() => getDashboardStats(), []), 0, {
    key: "dashboard:stats",
  })
  const activities = useData(useCallback(() => getRecentDashboardActivities(), []), 0, {
    key: "dashboard:activities",
  })

  // Pending Approvals Card State (Guest + Member tabs)
  const [activeApprovalTab, setActiveApprovalTab] = useState<ApprovalTabMode>("guest")
  const [seeMoreOpen, setSeeMoreOpen] = useState(false)

  // Pending Guest Approvals State
  const [pendingGuests, setPendingGuests] = useState<GuestRecord[]>([])
  const [pendingCount, setPendingCount] = useState<number | null>(null)
  const [guestLoading, setGuestLoading] = useState(true)
  const [guestError, setGuestError] = useState<string | null>(null)

  // Pending Member Approvals State
  const [pendingMembers, setPendingMembers] = useState<MemberRecord[]>([])
  const [pendingMemberCount, setPendingMemberCount] = useState<number | null>(null)
  const [memberLoading, setMemberLoading] = useState(true)
  const [memberError, setMemberError] = useState<string | null>(null)

  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null)
  const [deletingTarget, setDeletingTarget] = useState<{
    mode: ApprovalTabMode
    id: string
    name: string
  } | null>(null)

  const loadPendingGuests = useCallback(async () => {
    setGuestLoading(true)
    setGuestError(null)
    try {
      const res = await getGuests({ status: "PENDING", pageSize: 50 })
      // Filter registered guests and display strictly those whose approval status is pending
      const filtered = (res.guests || []).filter(
        (g) => g.status?.toUpperCase() === "PENDING" || !g.is_active
      )
      setPendingGuests(filtered)
      setPendingCount(res.total ?? filtered.length)
    } catch (err) {
      console.warn("Failed to load pending guests:", err)
      setGuestError(getErrorMessage(err, "Failed to load pending guest approvals."))
    } finally {
      setGuestLoading(false)
    }
  }, [])

  const loadPendingMembers = useCallback(async () => {
    setMemberLoading(true)
    setMemberError(null)
    try {
      const res = await getMembers({ status: "PENDING", pageSize: 50 })
      const filtered = (res.members || []).filter(
        (m) => m.membership_status?.toUpperCase() === "PENDING"
      )
      setPendingMembers(filtered)
      setPendingMemberCount(res.total ?? filtered.length)
    } catch (err) {
      console.warn("Failed to load pending members:", err)
      setMemberError(getErrorMessage(err, "Failed to load pending member approvals."))
    } finally {
      setMemberLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPendingGuests()
    loadPendingMembers()
  }, [loadPendingGuests, loadPendingMembers])

  const handleApproveItem = async (mode: ApprovalTabMode, id: string, name: string) => {
    setActionLoadingId(id)
    try {
      if (mode === "guest") {
        await approveGuest(id, { status: "APPROVED" })
        toast.success(`Guest "${name}" approved successfully`)
        await loadPendingGuests()
      } else {
        await setMemberStatus(id, "APPROVED")
        toast.success(`Member "${name}" approved successfully`)
        await loadPendingMembers()
      }
      stats.reload()
    } catch (err) {
      toast.error(getErrorMessage(err, `Failed to approve ${mode}.`))
    } finally {
      setActionLoadingId(null)
    }
  }

  const handleDelete = async () => {
    if (!deletingTarget) return
    const { mode, id, name } = deletingTarget
    setActionLoadingId(id)
    try {
      if (mode === "guest") {
        await deleteGuest(id)
        toast.success(`Guest "${name}" deleted successfully`)
        await loadPendingGuests()
      } else {
        await removeMember(id)
        toast.success(`Member "${name}" deleted successfully`)
        await loadPendingMembers()
      }
      stats.reload()
    } catch (err) {
      toast.error(getErrorMessage(err, `Failed to delete ${mode}.`))
    } finally {
      setActionLoadingId(null)
      setDeletingTarget(null)
    }
  }

  const displayActivities =
    activities.data && activities.data.length > 0
      ? activities.data
      : activities.loading
        ? []
        : DEFAULT_ACTIVITIES

  const isGuestTab = activeApprovalTab === "guest"
  const activeLoading = isGuestTab ? guestLoading : memberLoading
  const activeError = isGuestTab ? guestError : memberError
  const activeReload = isGuestTab ? loadPendingGuests : loadPendingMembers
  const activeTotal = isGuestTab
    ? (pendingCount ?? pendingGuests.length)
    : (pendingMemberCount ?? pendingMembers.length)
  const activeRows = isGuestTab
    ? pendingGuests.map((g) => ({
        id: g.id,
        fullName: g.full_name,
        subtitle: g.email || null,
        phone: g.phone_number || null,
      }))
    : pendingMembers.map((m) => ({
        id: m.id,
        fullName: m.full_name,
        subtitle: m.email || m.social_group_name || null,
        phone: m.phone_number || m.contact_phone || null,
      }))
  const previewRows = activeRows.slice(0, PREVIEW_LIMIT)

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <DashboardBanner />

      {/* Row of 4 Stat Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Users}
          label="Total Members"
          value={
            stats.data?.totalMembers !== undefined
              ? stats.data.totalMembers.toLocaleString()
              : stats.loading
                ? "..."
                : "0"
          }
          trend="12%"
          trendLabel="vs. last month"
          iconBg="bg-amber-100/80"
          iconColor="text-amber-800"
        />
        <StatCard
          icon={UserCheck}
          label="Pending Guests"
          value={
            guestLoading && pendingCount === null
              ? "..."
              : String(pendingCount ?? 0)
          }
          trend={pendingCount && pendingCount > 0 ? "Requires review" : undefined}
          trendLabel={pendingCount && pendingCount > 0 ? "" : undefined}
          iconBg="bg-purple-100/80"
          iconColor="text-purple-700"
        />
        <StatCard
          icon={Megaphone}
          label="Total Advertisements"
          value={
            stats.data?.totalAdvertisements !== undefined
              ? String(stats.data.totalAdvertisements)
              : stats.loading
                ? "..."
                : "0"
          }
          trend="20%"
          trendLabel="vs. last month"
          iconBg="bg-emerald-100/80"
          iconColor="text-emerald-700"
        />
        <StatCard
          icon={Building2}
          label="Total Groups"
          value={
            stats.data?.totalGroups !== undefined
              ? String(stats.data.totalGroups)
              : stats.data?.activeGroups !== undefined
                ? String(stats.data.activeGroups)
                : stats.loading
                  ? "..."
                  : "0"
          }
          trend="8%"
          trendLabel="vs. last month"
          iconBg="bg-blue-100/80"
          iconColor="text-blue-700"
        />
      </section>

      {/* Main Grid: Left Column (Pending Approvals) + Right Column (Activities & Quick Links) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Pending Approvals Table with Guest & Member Tabs (7 of 12 cols) */}
        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-[#E8DFD1] bg-white p-5 sm:p-6 shadow-[0_2px_10px_rgba(43,30,22,0.03)] h-full flex flex-col justify-between">
            <div>
              {/* Header with Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F0EAE1]">
                <div className="flex flex-wrap items-center gap-1.5" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isGuestTab}
                    onClick={() => setActiveApprovalTab("guest")}
                    className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      isGuestTab
                        ? "bg-[#2B1E16] text-white shadow-2xs"
                        : "bg-[#FAF8F5] text-[#7C6C5E] hover:bg-[#F2ECE0] hover:text-[#2B1E16] border border-[#E8DFD1]"
                    }`}
                  >
                    <span className="font-serif-display tracking-tight">
                      Pending Guest Approvals
                    </span>
                    {pendingCount !== null && pendingCount > 0 && (
                      <span
                        className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                          isGuestTab
                            ? "bg-amber-200 text-[#2B1E16]"
                            : "bg-amber-100 text-amber-900 border border-amber-200"
                        }`}
                      >
                        {pendingCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={!isGuestTab}
                    onClick={() => setActiveApprovalTab("member")}
                    className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      !isGuestTab
                        ? "bg-[#2B1E16] text-white shadow-2xs"
                        : "bg-[#FAF8F5] text-[#7C6C5E] hover:bg-[#F2ECE0] hover:text-[#2B1E16] border border-[#E8DFD1]"
                    }`}
                  >
                    <span className="font-serif-display tracking-tight">
                      Pending Member Approvals
                    </span>
                    {pendingMemberCount !== null && pendingMemberCount > 0 && (
                      <span
                        className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                          !isGuestTab
                            ? "bg-amber-200 text-[#2B1E16]"
                            : "bg-amber-100 text-amber-900 border border-amber-200"
                        }`}
                      >
                        {pendingMemberCount}
                      </span>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => activeReload()}
                  disabled={activeLoading}
                  title={isGuestTab ? "Refresh pending guests" : "Refresh pending members"}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8DFD1] bg-[#FAF8F5] px-2.5 py-1 text-xs font-semibold text-[#8C6D46] hover:bg-[#F2ECE0] hover:text-[#3D2B1F] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`size-3.5 ${activeLoading ? "animate-spin" : ""}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {/* Error banner */}
              {activeError && (
                <div className="my-3 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="size-4 shrink-0 text-rose-600" />
                    <span>{activeError}</span>
                  </div>
                  <Button
                    size="xs"
                    variant="outline"
                    className="border-rose-300 text-rose-800 hover:bg-rose-100 shrink-0"
                    onClick={() => activeReload()}
                  >
                    Retry
                  </Button>
                </div>
              )}

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#F2ECE3] text-[11px] font-semibold text-[#8C7A6B] uppercase tracking-wider">
                      <th className="py-3 px-2">{isGuestTab ? "Guest Name" : "Member Name"}</th>
                      <th className="py-3 px-2">Mobile</th>
                      <th className="py-3 px-2">Status</th>
                      <th className="py-3 px-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F6F1EA]">
                    {activeLoading ? (
                      Array.from({ length: 4 }).map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td className="py-3.5 px-2">
                            <div className="flex items-center gap-2.5">
                              <div className="size-7 rounded-full bg-slate-200" />
                              <div className="space-y-1.5">
                                <div className="h-3 w-28 bg-slate-200 rounded" />
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-2">
                            <div className="h-3 w-24 bg-slate-200 rounded" />
                          </td>
                          <td className="py-3.5 px-2">
                            <div className="h-4 w-16 bg-slate-200 rounded-full" />
                          </td>
                          <td className="py-3.5 px-2 text-right">
                            <div className="h-6 w-28 bg-slate-200 rounded ml-auto" />
                          </td>
                        </tr>
                      ))
                    ) : previewRows.length > 0 ? (
                      previewRows.map((row) => {
                        const isActionBusy = actionLoadingId === row.id
                        return (
                          <tr key={row.id} className="transition-colors hover:bg-[#FAF8F5]">
                            <td className="py-3.5 px-2 font-medium text-[#2B1E16] whitespace-nowrap">
                              <div className="flex items-center gap-2.5">
                                <Avatar className="size-7 text-[11px] font-semibold bg-[#FAF6EE] text-[#8C6D46] border border-[#E8DFD1]">
                                  <AvatarFallback>
                                    {initials(row.fullName || (isGuestTab ? "G" : "M"))}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                  <p className="font-medium text-[#2B1E16] truncate">{row.fullName}</p>
                                  {row.subtitle && (
                                    <p className="text-[11px] text-[#8C7A6B] truncate">{row.subtitle}</p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-2 text-[#7C6C5E] whitespace-nowrap font-mono text-xs">
                              {row.phone || "—"}
                            </td>
                            <td className="py-3.5 px-2 whitespace-nowrap">
                              <StatusBadge status="pending" />
                            </td>
                            <td className="py-3.5 px-2 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5 justify-end">
                                <Button
                                  variant="outline"
                                  size="xs"
                                  disabled={isActionBusy}
                                  onClick={() =>
                                    handleApproveItem(activeApprovalTab, row.id, row.fullName)
                                  }
                                  className="h-7 border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:text-emerald-900 cursor-pointer"
                                >
                                  <Check className="size-3 mr-1 text-emerald-700" />
                                  Approve
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  disabled={isActionBusy}
                                  onClick={() =>
                                    setDeletingTarget({
                                      mode: activeApprovalTab,
                                      id: row.id,
                                      name: row.fullName,
                                    })
                                  }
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
                          {isGuestTab
                            ? "No pending guest approvals"
                            : "No pending member approvals"}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer with Tab-Specific See More */}
            <div className="mt-4 pt-3 border-t border-[#F0EAE1] flex items-center justify-between text-xs">
              <span className="text-[#8C7A6B]">
                {activeLoading
                  ? "Loading..."
                  : `Showing ${previewRows.length} of ${activeTotal} ${
                      isGuestTab ? "pending guests" : "pending members"
                    }`}
              </span>
              <button
                type="button"
                onClick={() => setSeeMoreOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C6D46] hover:text-[#3D2B1F] hover:underline cursor-pointer"
              >
                <span>See more</span>
                <ArrowRight className="size-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Recent Activities + Quick Links (5 of 12 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Recent Activities Card */}
          <div className="rounded-2xl border border-[#E8DFD1] bg-white p-5 sm:p-6 shadow-[0_2px_10px_rgba(43,30,22,0.03)]">
            <div className="flex items-center justify-between pb-3 border-b border-[#F0EAE1]">
              <h2 className="font-serif-display text-base font-bold tracking-tight text-[#2B1E16]">
                Recent Activities
              </h2>
              <Link
                to="/admin/members"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C6D46] hover:text-[#3D2B1F] hover:underline"
              >
                View all <ArrowRight className="size-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-[#F6F1EA] pt-1">
              {activities.loading && displayActivities.length === 0 ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between py-3 gap-3 animate-pulse">
                    <div className="flex items-center gap-3">
                      <div className="size-8 rounded-full bg-slate-200" />
                      <div className="space-y-1.5">
                        <div className="h-3 w-28 bg-slate-200 rounded" />
                        <div className="h-2.5 w-20 bg-slate-100 rounded" />
                      </div>
                    </div>
                    <div className="h-2.5 w-14 bg-slate-100 rounded" />
                  </div>
                ))
              ) : displayActivities.length > 0 ? (
                displayActivities.map((act) => {
                  const config = ACTIVITY_CONFIG[act.type] || ACTIVITY_CONFIG.member
                  const Icon = config.icon
                  return (
                    <Link
                      key={act.id}
                      to={config.link}
                      className="flex items-center justify-between py-3 gap-3 transition-colors hover:bg-[#FAF8F5] -mx-2 px-2 rounded-lg block"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`flex size-8 shrink-0 items-center justify-center rounded-full ${config.iconBg} ${config.iconColor}`}
                        >
                          <Icon className="size-4" />
                        </div>
                        <div className="min-w-0 leading-tight">
                          <p className="truncate text-xs font-semibold text-[#2B1E16]">
                            {act.title}
                          </p>
                          <p className="truncate text-[11px] text-[#7C6C5E]">{act.detail}</p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] text-[#A09385] whitespace-nowrap">
                        {act.time}
                      </span>
                    </Link>
                  )
                })
              ) : (
                <p className="py-4 text-center text-xs text-[#8C7A6B]">
                  No recent activities
                </p>
              )}
            </div>
          </div>

          {/* Quick Links Card */}
          <div className="rounded-2xl border border-[#E8DFD1] bg-white p-5 sm:p-6 shadow-[0_2px_10px_rgba(43,30,22,0.03)]">
            <div className="pb-3 border-b border-[#F0EAE1]">
              <h2 className="font-serif-display text-base font-bold tracking-tight text-[#2B1E16]">
                Quick Links
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4">
              <Link
                to="/admin/members"
                className="flex items-center gap-2.5 rounded-xl border border-[#E8DFD1] bg-[#FAF8F5] p-3 text-xs font-medium text-[#2B1E16] transition-all hover:bg-[#F2ECE0] hover:border-[#D0C2AE] shadow-2xs"
              >
                <UserPlus className="size-4 text-[#8C6D46]" />
                <span className="truncate">Add Member</span>
              </Link>

              <Link
                to="/admin/events"
                className="flex items-center gap-2.5 rounded-xl border border-[#E8DFD1] bg-[#FAF8F5] p-3 text-xs font-medium text-[#2B1E16] transition-all hover:bg-[#F2ECE0] hover:border-[#D0C2AE] shadow-2xs"
              >
                <CalendarPlus className="size-4 text-[#8C6D46]" />
                <span className="truncate">Create Event</span>
              </Link>

              <Link
                to="/admin/advertisements"
                className="flex items-center gap-2.5 rounded-xl border border-[#E8DFD1] bg-[#FAF8F5] p-3 text-xs font-medium text-[#2B1E16] transition-all hover:bg-[#F2ECE0] hover:border-[#D0C2AE] shadow-2xs"
              >
                <Megaphone className="size-4 text-[#8C6D46]" />
                <span className="truncate">Post Advertisement</span>
              </Link>

              <Link
                to="/admin/reports"
                className="flex items-center gap-2.5 rounded-xl border border-[#E8DFD1] bg-[#FAF8F5] p-3 text-xs font-medium text-[#2B1E16] transition-all hover:bg-[#F2ECE0] hover:border-[#D0C2AE] shadow-2xs"
              >
                <FileText className="size-4 text-[#8C6D46]" />
                <span className="truncate">View Reports</span>
              </Link>
            </div>

            {/* Bottom Footer inside Quick Links */}
            <div className="pt-4 flex items-center justify-center gap-1.5 text-xs text-[#A08B77] select-none">
              <LotusIcon className="size-3.5 text-[#C5A059]" />
              <span className="font-serif-display text-[11px] tracking-wide">Jai Jinendra</span>
            </div>
          </div>
        </div>
      </div>

      {/* Full List Modal for Active Tab (Guest or Member) */}
      <PendingApprovalsDialog
        open={seeMoreOpen}
        onOpenChange={setSeeMoreOpen}
        mode={activeApprovalTab}
        onChanged={() => {
          activeReload()
          stats.reload()
        }}
      />

      {/* Confirmation Dialog for Delete Guest or Member */}
      <ConfirmDialog
        open={Boolean(deletingTarget)}
        onOpenChange={(open) => !open && setDeletingTarget(null)}
        title={deletingTarget?.mode === "member" ? "Delete Member" : "Delete Guest"}
        description={`Are you sure you want to delete ${
          deletingTarget?.name || (deletingTarget?.mode === "member" ? "this member" : "this guest")
        }? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        loading={actionLoadingId === deletingTarget?.id}
        onConfirm={handleDelete}
      />
    </div>
  )
}

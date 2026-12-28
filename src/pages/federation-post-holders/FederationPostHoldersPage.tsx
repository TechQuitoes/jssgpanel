import { useCallback, useEffect, useState } from "react"
import { Navigate } from "react-router-dom"
import { toast } from "sonner"
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SearchX,
  Trash2,
  Users,
} from "lucide-react"
import { getErrorMessage } from "@/lib/apiClient"
import { useAuth } from "@/lib/auth"
import { initials } from "@/lib/format"
import { useData } from "@/lib/useData"
import { isSuperAdminRole } from "@/services/api/session"
import {
  deleteFederationPostHolder,
  getFederationPostHolders,
} from "@/services/api/federationPostHolders"
import type { FederationPostHolderRecord } from "@/types"
import { ConfirmDialog } from "@/components/ConfirmDialog"
import { PageHeader } from "@/components/PageHeader"
import { StatusBadge } from "@/components/StatusBadge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { FederationPostHolderFormDialog } from "./FederationPostHolderFormDialog"

const PAGE_SIZE = 20

export default function FederationPostHoldersPage() {
  const { user } = useAuth()
  const isSuperAdmin = isSuperAdminRole(user)

  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState("")
  const [search, setSearch] = useState("")
  const [version, setVersion] = useState(0)

  const [dialog, setDialog] = useState<{
    open: boolean
    editing: FederationPostHolderRecord | null
  }>({ open: false, editing: null })
  const [deleting, setDeleting] = useState<FederationPostHolderRecord | null>(null)
  const [deletingBusy, setDeletingBusy] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1)
      setSearch(searchInput.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  const list = useData(
    useCallback(
      () =>
        isSuperAdmin
          ? getFederationPostHolders({ page, pageSize: PAGE_SIZE, search })
          : Promise.resolve({
              items: [],
              total: 0,
              page: 1,
              pageSize: PAGE_SIZE,
              totalPages: 1,
            }),
      [isSuperAdmin, page, search]
    ),
    [isSuperAdmin, page, search, version],
    { key: "federation-post-holders:list" }
  )

  if (!isSuperAdmin) {
    return <Navigate to="/admin/dashboard" replace />
  }

  const refresh = () => setVersion((v) => v + 1)

  const openCreate = () => setDialog({ open: true, editing: null })
  const openEdit = (item: FederationPostHolderRecord) => setDialog({ open: true, editing: item })

  const confirmDelete = async () => {
    if (!deleting || deletingBusy) return
    const target = deleting
    setDeletingBusy(true)
    try {
      await deleteFederationPostHolder(target.id)
      toast.success(`"${target.name}" deleted`)
      refresh()
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not delete Federation Post Holder."))
    } finally {
      setDeletingBusy(false)
      setDeleting(null)
    }
  }

  const items = list.data?.items ?? []
  const total = list.data?.total ?? 0
  const totalPages = Math.max(1, list.data?.totalPages ?? Math.ceil(total / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const startRecord = items.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1
  const endRecord = (safePage - 1) * PAGE_SIZE + items.length

  return (
    <div className="space-y-6">
      <PageHeader
        title="Federation Post Holders"
        description="Manage federation post holder committees, office bearers, and member profiles"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={refresh} disabled={list.loading}>
              <RefreshCw className={list.loading ? "animate-spin" : undefined} />
              Refresh
            </Button>
            <Button onClick={openCreate}>
              <Plus />
              Add Federation Post Holder
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:max-w-sm">
        <Card size="sm">
          <CardContent className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Award className="size-[18px]" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">
                {search ? "Matching Federation Post Holders" : "Total Federation Post Holders"}
              </p>
              <p className="font-heading text-xl font-semibold">
                {list.loading && list.data === null ? "…" : total}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-black/70" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by committee or member name…"
            className="border-[#C5A059]/70 bg-white pl-8 text-black shadow-2xs placeholder:text-neutral-500 focus-visible:border-[#3D2B1F] focus-visible:ring-[#C5A059]/30"
          />
        </div>
      </div>

      {list.error && (
        <Card size="sm" className="border-destructive/40">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3">
            <p className="text-sm text-destructive">{list.error.message}</p>
            <Button size="sm" variant="outline" onClick={refresh}>
              <RefreshCw />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* List View */}
      {list.loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Card key={`sk-${idx}`} className="border-[#E8DFD1]">
              <CardContent className="space-y-4 py-5">
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-2">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                  <div className="flex gap-2">
                    <Skeleton className="h-8 w-16" />
                    <Skeleton className="h-8 w-16" />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Skeleton className="h-14 w-full rounded-xl" />
                  <Skeleton className="h-14 w-full rounded-xl" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card className="border-[#E8DFD1]">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted">
              <SearchX className="size-6 text-muted-foreground" />
            </div>
            <div>
              <p className="font-medium text-foreground">No federation post holders found</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {search
                  ? "Try adjusting your search query."
                  : "Create your first Federation Post Holder committee to get started."}
              </p>
            </div>
            {!search && (
              <Button size="sm" onClick={openCreate}>
                <Plus />
                Add Federation Post Holder
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const sortedMembers = [...(item.members ?? [])].sort(
              (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
            )
            const memberCount = item.member_count ?? sortedMembers.length

            return (
              <Card key={item.id} className="border-[#E8DFD1] bg-white shadow-2xs">
                <CardContent className="space-y-4 py-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-serif-display text-lg font-semibold text-[#2B1E16]">
                          {item.name}
                        </h2>
                        <StatusBadge status={item.is_active ? "active" : "inactive"} />
                        <Badge variant="secondary" className="gap-1 font-normal">
                          <Users className="size-3" />
                          {memberCount} {memberCount === 1 ? "Member" : "Members"}
                        </Badge>
                        <Badge variant="outline" className="font-normal text-muted-foreground">
                          Order: {item.sort_order ?? 0}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => openEdit(item)}>
                        <Pencil />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setDeleting(item)}
                      >
                        <Trash2 />
                        Delete
                      </Button>
                    </div>
                  </div>

                  {sortedMembers.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      {sortedMembers.map((member) => {
                        const photoSrc =
                          member.profile_photo_thumb_url || member.profile_photo_url || null
                        return (
                          <div
                            key={member.id}
                            className="flex items-center gap-3 rounded-xl border border-[#EFE8DC] bg-[#FAF7F2]/70 px-3 py-2.5"
                          >
                            <Avatar className="size-10 shrink-0 border border-[#E8DFD1] bg-white">
                              {photoSrc && (
                                <AvatarImage src={photoSrc} alt={member.member_name} />
                              )}
                              <AvatarFallback className="text-xs font-medium">
                                {initials(member.member_name) || "?"}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1 leading-tight">
                              <p className="truncate text-sm font-medium text-[#2B1E16]">
                                {member.member_name}
                              </p>
                              {member.designation ? (
                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                  {member.designation}
                                </p>
                              ) : (
                                <p className="mt-0.5 text-xs text-muted-foreground/70">Member</p>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      No members added to this committee yet.
                    </p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      {total > 0 && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            Showing {startRecord}–{endRecord} of {total} records
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={safePage <= 1 || list.loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft />
            </Button>
            <span className="px-2 text-xs text-muted-foreground">
              Page {safePage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={safePage >= totalPages || list.loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}

      <FederationPostHolderFormDialog
        open={dialog.open}
        editing={dialog.editing}
        onOpenChange={(open) => setDialog((s) => ({ ...s, open }))}
        onSaved={refresh}
      />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete Federation Post Holder"
        description={`Are you sure you want to delete "${deleting?.name || "this record"}" and all of its members? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        loading={deletingBusy}
        onConfirm={confirmDelete}
      />
    </div>
  )
}

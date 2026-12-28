import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"
import {
  AlertTriangle,
  Loader2,
  Search,
  ShieldCheck,
  ShieldOff,
  ShieldPlus,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react"
import { useAuth } from "@/lib/auth"
import { getErrorMessage } from "@/lib/apiClient"
import { memoryCache } from "@/lib/cache"
import { initials } from "@/lib/format"
import { useLanguage } from "@/lib/language"
import { useData } from "@/lib/useData"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  addGroupAdmin,
  addGroupMember,
  getAllGroups,
  getGroupAdmins,
  getGroupMembers,
  removeGroupAdmin,
  removeGroupMember,
  type GroupMemberListResult,
} from "@/services/api/groups"
import { getMember, getMembers } from "@/services/api/members"
import { isGroupAdminRole } from "@/services/api/session"
import type { GroupAdmin, GroupMember, GroupRecord, MemberDetail, MemberRecord } from "@/types"

export type GroupMembersTab = "members" | "add"

interface GroupMembersDialogProps {
  group: GroupRecord | null
  allGroups?: GroupRecord[]
  initialTab?: GroupMembersTab
  onOpenChange: (open: boolean) => void
  /** Called after any add/remove/role change so the page can reload its group list. */
  onChanged: () => void
}

type ConfirmAction =
  | { kind: "make_admin"; member: GroupMember; resolvedUserId?: string }
  | { kind: "revoke_admin"; admin: GroupAdmin; isInGroup: boolean }
  | {
      kind: "remove_member"
      member: GroupMember
      matchedAdmin: GroupAdmin | null
      isGroupAdmin: boolean
    }
  | { kind: "remove_members_bulk"; members: GroupMember[]; adminNames: string[] }

const SEARCH_ICON_CLASS =
  "pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-black/70"
const SEARCH_INPUT_CLASS =
  "border-[#C5A059]/80 bg-white pl-8 text-black shadow-xs placeholder:text-neutral-500 focus-visible:border-[#3D2B1F] focus-visible:ring-[#C5A059]/35"

async function getAllGroupMembers(groupId: string): Promise<GroupMemberListResult> {
  const first = await getGroupMembers(groupId, { page: 1, pageSize: 100 })
  if (first.totalPages <= 1) return first
  const all = [...first.members]
  for (let page = 2; page <= first.totalPages; page += 1) {
    const next = await getGroupMembers(groupId, { page, pageSize: 100 })
    all.push(...next.members)
  }
  return { ...first, members: all }
}

function normalizePhone(phone?: string | null): string {
  return (phone ?? "").replace(/\D/g, "").slice(-10)
}

function memberPhoto(member: GroupMember | MemberRecord): string | null {
  return (
    member.profile_photo_url ||
    ("member_photo_link" in member ? member.member_photo_link : null) ||
    null
  )
}

function memberSubtitle(member: GroupMember | MemberRecord): string {
  const phone =
    ("phone_number" in member && member.phone_number) ||
    ("contact_phone" in member && member.contact_phone) ||
    null
  if (typeof phone === "string" && phone.trim()) {
    return phone.trim()
  }
  return "—"
}

function matchesSearch(member: GroupMember | MemberRecord, needle: string): boolean {
  if (!needle) return true
  const haystack = [
    member.full_name,
    member.contact_phone,
    "phone_number" in member ? member.phone_number : null,
    member.contact_email,
    "email" in member ? member.email : null,
    member.membership_number,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
  return haystack.includes(needle)
}

/** Find the GroupAdmin record corresponding to a group member. */
function findMatchingAdmin(
  member: GroupMember | MemberRecord,
  admins: GroupAdmin[]
): GroupAdmin | null {
  if (admins.length === 0) return null
  if (member.user_id) {
    const byUserId = admins.find((a) => a.id === member.user_id)
    if (byUserId) return byUserId
  }
  const byId = admins.find((a) => a.id === member.id)
  if (byId) return byId

  const directRole =
    ("role" in member ? member.role : null) ||
    ("role_name" in member ? member.role_name : null)
  if (directRole === "GROUP_ADMIN") {
    const memberPhone = normalizePhone(
      ("phone_number" in member ? member.phone_number : null) || member.contact_phone
    )
    if (memberPhone) {
      const byPhone = admins.find((a) => normalizePhone(a.phone_number) === memberPhone)
      if (byPhone) return byPhone
    }
    const nameLower = member.full_name.trim().toLowerCase()
    const nameMatches = admins.filter((a) => a.full_name.trim().toLowerCase() === nameLower)
    if (nameMatches.length === 1) return nameMatches[0]
  }
  return null
}

function memberRole(member: GroupMember | MemberRecord, admins: GroupAdmin[]): string | null {
  const directRole =
    ("role" in member ? member.role : null) ||
    ("role_name" in member ? member.role_name : null)
  if (directRole === "SUPER_ADMIN") return "SUPER_ADMIN"
  const userRole = "user" in member ? member.user?.role?.name : null
  if (userRole === "SUPER_ADMIN") return "SUPER_ADMIN"
  if (findMatchingAdmin(member, admins)) return "GROUP_ADMIN"
  if (directRole === "GROUP_ADMIN" || userRole === "GROUP_ADMIN") return "GROUP_ADMIN"
  return directRole || userRole || null
}

/**
 * Checks whether a member is already a Group Admin of any OTHER group.
 * Returns the conflicting group's name if found, or null otherwise.
 */
function findOtherAdminGroupName(
  member: GroupMember | MemberRecord,
  currentGroupId: string,
  groups: GroupRecord[],
  detail?: MemberDetail | null
): string | null {
  const userId = detail?.user_id ?? member.user_id ?? null

  for (const g of groups) {
    if (!g.id || g.id === currentGroupId) continue
    const admins = g.admins ?? []
    if (admins.length === 0) continue
    if (userId && admins.some((a) => a.id === userId)) return g.name
    if (admins.some((a) => a.id === member.id)) return g.name
    if (detail) {
      const matched = findMatchingAdmin(detail as MemberRecord, admins)
      if (matched) return g.name
    }
    const matched = findMatchingAdmin(member, admins)
    if (matched) return g.name
  }

  const user = detail?.user ?? ("user" in member ? member.user : null)
  const userRoleName = user?.role?.name?.trim().toUpperCase()
  if (userRoleName === "GROUP_ADMIN") {
    if (user?.group_id && user.group_id !== currentGroupId) {
      return groups.find((g) => g.id === user.group_id)?.name ?? user.group_name ?? "another group"
    }
    if (user?.group_name) {
      const currentGroup = groups.find((g) => g.id === currentGroupId)
      if (!currentGroup || user.group_name.trim().toLowerCase() !== currentGroup.name.trim().toLowerCase()) {
        return user.group_name
      }
    }
  }

  return null
}

export function GroupMembersDialog({
  group,
  allGroups,
  initialTab = "members",
  onOpenChange,
  onChanged,
}: GroupMembersDialogProps) {
  const { user: currentUser } = useAuth()
  const { h } = useLanguage()
  const groupId = group?.id ?? ""
  const currentIsGroupAdmin = isGroupAdminRole(currentUser)

  const [activeTab, setActiveTab] = useState<GroupMembersTab>(initialTab)
  const [version, setVersion] = useState(0)
  const [optimisticAdmins, setOptimisticAdmins] = useState<{
    version: number
    added: GroupAdmin[]
    removedIds: Set<string>
  }>({ version: -1, added: [], removedIds: new Set() })

  // Search inputs per tab
  const [memberSearch, setMemberSearch] = useState("")
  const [addSearchInput, setAddSearchInput] = useState("")
  const [addQuery, setAddQuery] = useState("")

  // Multi-select state for bulk remove and bulk add (persists across searches)
  const [selectedToRemove, setSelectedToRemove] = useState<Set<string>>(new Set())
  const [selectedToAdd, setSelectedToAdd] = useState<Map<string, MemberRecord>>(new Map())

  // Progressive full-directory loading for the Add Members tab
  const [directoryMembers, setDirectoryMembers] = useState<MemberRecord[]>([])
  const [directoryTotal, setDirectoryTotal] = useState<number>(0)
  const [directoryLoading, setDirectoryLoading] = useState(false)
  const [directoryLoadingMore, setDirectoryLoadingMore] = useState(false)
  const [directoryAllLoaded, setDirectoryAllLoaded] = useState(false)
  const [directoryError, setDirectoryError] = useState<string | null>(null)
  const directoryLoadedForGroupRef = useRef<string>("")

  // Backend search fallback when full directory is still loading or very large
  const [searchState, setSearchState] = useState<{ query: string; items: MemberRecord[] } | null>(
    null
  )

  // Busy & confirmation states
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [addingBulk, setAddingBulk] = useState(false)
  const [rowBusyId, setRowBusyId] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setAddQuery(addSearchInput.trim())
    }, 300)
    return () => clearTimeout(timer)
  }, [addSearchInput])

  const remoteAdmins = useData(
    useCallback(
      () =>
        groupId
          ? getGroupAdmins(groupId).catch(() => [] as GroupAdmin[])
          : Promise.resolve([] as GroupAdmin[]),
      [groupId]
    ),
    [groupId, version],
    { key: `group-admins:${groupId}:${version}` }
  )

  const fetchedGroups = useData(
    useCallback(
      () => (groupId ? getAllGroups().catch(() => [] as GroupRecord[]) : Promise.resolve([] as GroupRecord[])),
      [groupId]
    ),
    [groupId, version],
    { key: `groups:all-dialog:${groupId}:${version}` }
  )

  const allGroupList = useMemo(() => {
    const list = fetchedGroups.data && fetchedGroups.data.length > 0 ? fetchedGroups.data : (allGroups ?? [])
    return list
  }, [fetchedGroups.data, allGroups])

  const members = useData(
    useCallback(
      () =>
        groupId
          ? getAllGroupMembers(groupId)
          : Promise.resolve({ members: [], total: 0, page: 1, pageSize: 100, totalPages: 1 }),
      [groupId]
    ),
    [groupId, version],
    { key: `group-members-all:${groupId}:${version}` }
  )

  // Load all directory members progressively so the user can browse and pick anyone.
  useEffect(() => {
    if (!groupId || activeTab !== "add") return
    if (directoryLoadedForGroupRef.current === groupId) return

    let cancelled = false

    const loadDirectory = async () => {
      setDirectoryLoading(true)
      setDirectoryError(null)
      setDirectoryAllLoaded(false)
      try {
        const first = await getMembers({ page: 1, pageSize: 100 })
        if (cancelled) return
        setDirectoryMembers(first.members)
        setDirectoryTotal(first.total)
        setDirectoryLoading(false)

        if (first.totalPages <= 1) {
          directoryLoadedForGroupRef.current = groupId
          setDirectoryAllLoaded(true)
          return
        }

        setDirectoryLoadingMore(true)
        const accumulated = [...first.members]
        const batchSize = 4
        for (let start = 2; start <= first.totalPages; start += batchSize) {
          if (cancelled) return
          const pages: number[] = []
          for (let p = start; p < start + batchSize && p <= first.totalPages; p += 1) {
            pages.push(p)
          }
          const results = await Promise.all(
            pages.map((p) => getMembers({ page: p, pageSize: 100 }))
          )
          if (cancelled) return
          for (const res of results) {
            accumulated.push(...res.members)
          }
          setDirectoryMembers([...accumulated])
        }
        if (!cancelled) {
          directoryLoadedForGroupRef.current = groupId
          setDirectoryAllLoaded(true)
        }
      } catch (error) {
        if (!cancelled) {
          setDirectoryError(getErrorMessage(error, "Could not load directory members."))
          setDirectoryLoading(false)
        }
      } finally {
        if (!cancelled) {
          setDirectoryLoadingMore(false)
        }
      }
    }

    loadDirectory()
    return () => {
      cancelled = true
    }
  }, [groupId, activeTab])

  // If the user searches before all pages finish loading, also query backend directly.
  useEffect(() => {
    if (activeTab !== "add" || !addQuery || directoryAllLoaded) {
      return
    }
    let cancelled = false
    getMembers({ query: addQuery, pageSize: 100 })
      .then((res) => {
        if (!cancelled) setSearchState({ query: addQuery, items: res.members })
      })
      .catch(() => {
        if (!cancelled) setSearchState({ query: addQuery, items: [] })
      })
    return () => {
      cancelled = true
    }
  }, [activeTab, addQuery, directoryAllLoaded])

  const searchLoading =
    activeTab === "add" && !!addQuery && !directoryAllLoaded && searchState?.query !== addQuery
  const searchResults =
    activeTab === "add" && addQuery && !directoryAllLoaded && searchState?.query === addQuery
      ? searchState.items
      : null

  const effectiveAdmins = useMemo(() => {
    const baseList = remoteAdmins.data ?? group?.admins ?? []
    const map = new Map<string, GroupAdmin>()
    for (const a of baseList) {
      if (a?.id) {
        map.set(a.id, { ...a })
      }
    }
    if (optimisticAdmins.version === version) {
      for (const id of optimisticAdmins.removedIds) {
        map.delete(id)
      }
      for (const a of optimisticAdmins.added) {
        if (a?.id) map.set(a.id, { ...a })
      }
    }
    return Array.from(map.values())
  }, [remoteAdmins.data, group?.admins, optimisticAdmins, version])

  const groupMembers = useMemo(() => members.data?.members ?? [], [members.data?.members])
  const inGroupIds = useMemo(() => new Set(groupMembers.map((m) => m.id)), [groupMembers])

  const refresh = () => {
    memoryCache.invalidate("groups")
    setVersion((v) => v + 1)
    onChanged()
  }

  const isSuperAdminMember = useCallback(
    (member: GroupMember) => memberRole(member, effectiveAdmins) === "SUPER_ADMIN",
    [effectiveAdmins]
  )

  const isMemberProtected = useCallback(
    (member: GroupMember) => {
      const matchedAdmin = findMatchingAdmin(member, effectiveAdmins)
      if (matchedAdmin !== null && effectiveAdmins.length <= 1) return true
      if (currentIsGroupAdmin && isSuperAdminMember(member)) return true
      return false
    },
    [effectiveAdmins, currentIsGroupAdmin, isSuperAdminMember]
  )

  const isAdminRowSuperAdmin = useCallback(
    (admin: GroupAdmin) =>
      groupMembers.some(
        (m) => isSuperAdminMember(m) && findMatchingAdmin(m, [admin]) !== null
      ),
    [groupMembers, isSuperAdminMember]
  )

  /**
   * Resolves the admin ID for a member (fetching member detail if `user_id` is omitted),
   * removes the Group Admin role FIRST if present, and then removes the member from the group.
   */
  const removeMemberSafely = async (targetGroupId: string, member: GroupMember) => {
    if (currentIsGroupAdmin && isSuperAdminMember(member)) {
      throw new Error("Group Admins do not have access to modify or remove a Super Admin.")
    }

    let adminMatch = findMatchingAdmin(member, effectiveAdmins)
    if (!adminMatch && effectiveAdmins.length > 0 && !member.user_id) {
      try {
        const detail = await getMember(member.id)
        if (detail.user_id) {
          adminMatch = effectiveAdmins.find((a) => a.id === detail.user_id) ?? null
        }
      } catch {
        // Proceed with best-known match if member detail lookup fails.
      }
    }

    if (adminMatch && effectiveAdmins.length <= 1) {
      throw new Error("Cannot remove the only group admin of this group.")
    }

    if (adminMatch) {
      await removeGroupAdmin(targetGroupId, adminMatch.id)
      setOptimisticAdmins((prev) => {
        const removedIds = new Set(prev.version === version ? prev.removedIds : [])
        removedIds.add(adminMatch.id)
        return {
          version,
          added: prev.version === version ? prev.added.filter((a) => a.id !== adminMatch.id) : [],
          removedIds,
        }
      })
    }

    await removeGroupMember(targetGroupId, member.id)
  }

  const validateMakeAdmin = (
    member: GroupMember,
    detail?: MemberDetail | null
  ): { ok: true; userId: string } | { ok: false; message: string } => {
    if (!group) return { ok: false, message: "Group not found." }
    const detailRole = detail?.user?.role?.name?.trim().toUpperCase()
    if (isSuperAdminMember(member) || detailRole === "SUPER_ADMIN") {
      return {
        ok: false,
        message: currentIsGroupAdmin
          ? "Group Admins do not have access to change a Super Admin's role."
          : "A Super Admin's role cannot be changed from group management.",
      }
    }
    const otherGroupName = findOtherAdminGroupName(member, group.id, allGroupList, detail)
    if (otherGroupName) {
      return {
        ok: false,
        message: `${member.full_name} is already a group admin of ${otherGroupName}.`,
      }
    }
    const userId = detail?.user_id ?? member.user_id
    if (!userId) {
      return {
        ok: false,
        message: `${member.full_name} has no linked login account to make a group admin.`,
      }
    }
    return { ok: true, userId }
  }

  const handleRequestMakeAdmin = async (member: GroupMember) => {
    if (!group) return
    if (isSuperAdminMember(member)) {
      toast.error(
        currentIsGroupAdmin
          ? "Group Admins do not have access to change a Super Admin's role."
          : "A Super Admin's role cannot be changed from group management."
      )
      return
    }
    const syncOtherGroup = findOtherAdminGroupName(member, group.id, allGroupList)
    if (syncOtherGroup) {
      toast.error(`${member.full_name} is already a group admin of ${syncOtherGroup}.`)
      return
    }

    setRowBusyId(member.id)
    try {
      const detail = await getMember(member.id)
      const check = validateMakeAdmin(member, detail)
      if (!check.ok) {
        toast.error(check.message)
        return
      }
      setConfirmAction({ kind: "make_admin", member, resolvedUserId: check.userId })
    } catch (error) {
      if (member.user_id) {
        setConfirmAction({ kind: "make_admin", member, resolvedUserId: member.user_id })
      } else {
        toast.error(getErrorMessage(error, "Could not verify member details."))
      }
    } finally {
      setRowBusyId(null)
    }
  }

  const executeMakeAdmin = async (member: GroupMember, preResolvedUserId?: string) => {
    if (!group) return
    setConfirmBusy(true)
    setRowBusyId(member.id)
    try {
      const detail = preResolvedUserId ? null : await getMember(member.id)
      const check = preResolvedUserId
        ? validateMakeAdmin({ ...member, user_id: preResolvedUserId })
        : validateMakeAdmin(member, detail)
      if (!check.ok) {
        toast.error(check.message)
        setConfirmAction(null)
        return
      }
      const userId = check.userId
      await addGroupAdmin(group.id, userId)
      toast.success(`${member.full_name} is now a group admin`)
      const newAdmin: GroupAdmin = {
        id: userId,
        full_name: member.full_name,
        email: member.contact_email ?? null,
        phone_number: member.contact_phone ?? null,
        is_active: true,
      }
      setOptimisticAdmins((prev) => {
        const added = prev.version === version ? [...prev.added] : []
        if (!added.some((a) => a.id === userId)) added.push(newAdmin)
        const removedIds = new Set(prev.version === version ? prev.removedIds : [])
        removedIds.delete(userId)
        return { version, added, removedIds }
      })
      setConfirmAction(null)
      refresh()
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not make the member a group admin."))
    } finally {
      setConfirmBusy(false)
      setRowBusyId(null)
    }
  }

  const executeRevokeAdmin = async (admin: GroupAdmin) => {
    if (!group) return
    if (currentIsGroupAdmin && isAdminRowSuperAdmin(admin)) {
      toast.error("Group Admins do not have access to change a Super Admin's role.")
      setConfirmAction(null)
      return
    }
    if (effectiveAdmins.length <= 1) {
      toast.error("Cannot remove the only group admin of this group.")
      setConfirmAction(null)
      return
    }
    setConfirmBusy(true)
    setRowBusyId(admin.id)
    try {
      await removeGroupAdmin(group.id, admin.id)
      toast.success(`${admin.full_name} is no longer a group admin`)
      setOptimisticAdmins((prev) => {
        const removedIds = new Set(prev.version === version ? prev.removedIds : [])
        removedIds.add(admin.id)
        return {
          version,
          added: prev.version === version ? prev.added.filter((a) => a.id !== admin.id) : [],
          removedIds,
        }
      })
      setConfirmAction(null)
      refresh()
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not remove the group admin."))
    } finally {
      setConfirmBusy(false)
      setRowBusyId(null)
    }
  }

  const executeRemoveSingleMember = async (member: GroupMember) => {
    if (!group) return
    if (currentIsGroupAdmin && isSuperAdminMember(member)) {
      toast.error("Group Admins do not have access to modify or remove a Super Admin.")
      setConfirmAction(null)
      return
    }
    const matchedAdmin = findMatchingAdmin(member, effectiveAdmins)
    if (matchedAdmin && effectiveAdmins.length <= 1) {
      toast.error("Cannot remove the only group admin of this group.")
      setConfirmAction(null)
      return
    }
    setConfirmBusy(true)
    setRowBusyId(member.id)
    try {
      await removeMemberSafely(group.id, member)
      toast.success(`${member.full_name} removed from ${group.name}`)
      setSelectedToRemove((prev) => {
        const next = new Set(prev)
        next.delete(member.id)
        return next
      })
      setConfirmAction(null)
      refresh()
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not remove the member."))
    } finally {
      setConfirmBusy(false)
      setRowBusyId(null)
    }
  }

  const executeRemoveBulk = async (targets: GroupMember[]) => {
    if (!group || targets.length === 0) return
    if (currentIsGroupAdmin && targets.some(isSuperAdminMember)) {
      toast.error("Group Admins do not have access to modify or remove a Super Admin.")
      setConfirmAction(null)
      return
    }
    const adminTargetIds = new Set(
      targets
        .map((m) => findMatchingAdmin(m, effectiveAdmins)?.id)
        .filter((id): id is string => Boolean(id))
    )
    if (effectiveAdmins.length > 0 && adminTargetIds.size >= effectiveAdmins.length) {
      toast.error("Cannot remove all group admins. At least one group admin must remain in the group.")
      setConfirmAction(null)
      return
    }
    setConfirmBusy(true)
    try {
      const results = await Promise.allSettled(
        targets.map((member) => removeMemberSafely(group.id, member))
      )
      const removedIds = new Set<string>()
      results.forEach((res, idx) => {
        if (res.status === "fulfilled") {
          removedIds.add(targets[idx].id)
        }
      })
      const removed = removedIds.size
      const failed = targets.length - removed
      if (removed > 0) {
        toast.success(`${removed} member${removed === 1 ? "" : "s"} removed from ${group.name}`)
      }
      if (failed > 0) {
        toast.error(`${failed} member${failed === 1 ? "" : "s"} could not be removed.`)
      }
      setSelectedToRemove((prev) => {
        const next = new Set(prev)
        for (const id of removedIds) next.delete(id)
        return next
      })
      setConfirmAction(null)
      refresh()
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not remove selected members."))
    } finally {
      setConfirmBusy(false)
    }
  }

  const addSelected = async () => {
    if (!group || selectedToAdd.size === 0) return
    setAddingBulk(true)
    try {
      const ids = Array.from(selectedToAdd.keys())
      const results = await Promise.allSettled(ids.map((id) => addGroupMember(group.id, id)))
      const addedIds = new Set<string>()
      results.forEach((res, idx) => {
        if (res.status === "fulfilled") {
          addedIds.add(ids[idx])
        }
      })
      const added = addedIds.size
      const failed = ids.length - added
      if (added > 0) {
        toast.success(`${added} member${added === 1 ? "" : "s"} added to ${group.name}`)
      }
      if (failed > 0) {
        toast.error(`${failed} member${failed === 1 ? "" : "s"} could not be added.`)
      }
      setSelectedToAdd((prev) => {
        const next = new Map(prev)
        for (const id of addedIds) next.delete(id)
        return next
      })
      refresh()
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not add the selected members."))
    } finally {
      setAddingBulk(false)
    }
  }

  // Filtered group members for Tab 1
  const memberNeedle = memberSearch.trim().toLowerCase()
  const filteredGroupMembers = useMemo(() => {
    if (!memberNeedle) return groupMembers
    return groupMembers.filter((m) => matchesSearch(m, memberNeedle))
  }, [groupMembers, memberNeedle])

  const selectableFilteredMembers = useMemo(
    () => filteredGroupMembers.filter((m) => !isMemberProtected(m)),
    [filteredGroupMembers, isMemberProtected]
  )

  const allMembersSelected =
    selectableFilteredMembers.length > 0 &&
    selectableFilteredMembers.every((m) => selectedToRemove.has(m.id))

  const toggleRemoveSelect = (id: string) => {
    setSelectedToRemove((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleAllRemoveSelect = () => {
    setSelectedToRemove((prev) => {
      const next = new Set(prev)
      for (const m of selectableFilteredMembers) {
        if (allMembersSelected) next.delete(m.id)
        else next.add(m.id)
      }
      return next
    })
  }

  // Available directory members for Tab 2
  const addNeedle = addQuery.toLowerCase()
  const matchedPool = useMemo(() => {
    if (addQuery && !directoryAllLoaded && searchResults !== null) {
      return searchResults
    }
    if (!addNeedle) return directoryMembers
    return directoryMembers.filter((m) => matchesSearch(m, addNeedle))
  }, [addQuery, addNeedle, directoryAllLoaded, searchResults, directoryMembers])

  const availableMembers = useMemo(
    () => matchedPool.filter((m) => !inGroupIds.has(m.id)),
    [matchedPool, inGroupIds]
  )
  const matchedAlreadyInGroupCount = matchedPool.length - availableMembers.length

  const allAvailableSelected =
    availableMembers.length > 0 && availableMembers.every((m) => selectedToAdd.has(m.id))

  const toggleAddSelect = (member: MemberRecord) => {
    setSelectedToAdd((prev) => {
      const next = new Map(prev)
      if (next.has(member.id)) next.delete(member.id)
      else next.set(member.id, member)
      return next
    })
  }

  const toggleAllAddSelect = () => {
    setSelectedToAdd((prev) => {
      const next = new Map(prev)
      for (const member of availableMembers) {
        if (allAvailableSelected) next.delete(member.id)
        else next.set(member.id, member)
      }
      return next
    })
  }

  const isAdminInGroup = (admin: GroupAdmin) =>
    groupMembers.some((m) => findMatchingAdmin(m, [admin]) !== null)

  const handleRequestRemoveMember = (member: GroupMember) => {
    if (currentIsGroupAdmin && isSuperAdminMember(member)) {
      toast.error("Group Admins do not have access to modify or remove a Super Admin.")
      return
    }
    const matchedAdmin = findMatchingAdmin(member, effectiveAdmins)
    const isGroupAdmin = matchedAdmin !== null
    if (isGroupAdmin && effectiveAdmins.length <= 1) {
      toast.error("Cannot remove the only group admin of this group.")
      return
    }
    setConfirmAction({ kind: "remove_member", member, matchedAdmin, isGroupAdmin })
  }

  const handleRequestBulkRemove = () => {
    const targets = groupMembers.filter((m) => selectedToRemove.has(m.id))
    if (targets.length === 0) return
    if (currentIsGroupAdmin && targets.some(isSuperAdminMember)) {
      toast.error("Group Admins do not have access to modify or remove a Super Admin.")
      return
    }
    const adminTargets = targets.filter((m) => findMatchingAdmin(m, effectiveAdmins) !== null)
    const adminTargetIds = new Set(
      adminTargets
        .map((m) => findMatchingAdmin(m, effectiveAdmins)?.id)
        .filter((id): id is string => Boolean(id))
    )
    if (effectiveAdmins.length > 0 && adminTargetIds.size >= effectiveAdmins.length) {
      toast.error("Cannot remove all group admins. At least one group admin must remain in the group.")
      return
    }
    const adminNames = adminTargets.map((m) => m.full_name)
    setConfirmAction({ kind: "remove_members_bulk", members: targets, adminNames })
  }

  return (
    <>
      <Dialog open={!!group} onOpenChange={(open) => !open && onOpenChange(false)}>
        <DialogContent className="flex max-h-[90vh] flex-col gap-4 overflow-hidden sm:max-w-2xl">
          {group && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Users className="size-4 text-primary" />
                  <span>Manage members · {group.name}</span>
                </DialogTitle>
                <DialogDescription>
                  Manage members, assign or remove group admins, and add new members in one place.
                </DialogDescription>
              </DialogHeader>

              <Tabs
                value={activeTab}
                onValueChange={(v) => setActiveTab(v as GroupMembersTab)}
                className="flex min-h-0 flex-1 flex-col gap-3"
              >
                <TabsList className="inline-flex h-10 w-full rounded-xl border border-[#3D2B1F] bg-[#3D2B1F] p-1 shadow-sm sm:w-fit">
                  <TabsTrigger
                    value="members"
                    className="group/tab gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white/85 hover:text-white data-[state=active]:bg-white data-[state=active]:text-[#2B1E16] data-[state=active]:shadow-sm"
                  >
                    Members & Roles
                    <Badge
                      variant="secondary"
                      className="bg-white/20 px-1.5 py-0 text-[11px] text-white group-data-[state=active]/tab:bg-[#3D2B1F] group-data-[state=active]/tab:text-white"
                    >
                      {groupMembers.length}
                    </Badge>
                  </TabsTrigger>
                  <TabsTrigger
                    value="add"
                    className="group/tab gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white/85 hover:text-white data-[state=active]:bg-white data-[state=active]:text-[#2B1E16] data-[state=active]:shadow-sm"
                  >
                    <UserPlus className="size-3.5" />
                    Add Members
                    {selectedToAdd.size > 0 && (
                      <Badge
                        variant="default"
                        className="bg-[#C5A059] px-1.5 py-0 text-[11px] text-[#2B1E16]"
                      >
                        {selectedToAdd.size}
                      </Badge>
                    )}
                  </TabsTrigger>
                </TabsList>

                {/* TAB 1: MEMBERS & ROLES */}
                <TabsContent
                  value="members"
                  className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1"
                >
                  {/* Group Admins Summary */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Group Admins
                      </h4>
                      <span className="text-xs text-muted-foreground">
                        {effectiveAdmins.length} admin{effectiveAdmins.length === 1 ? "" : "s"}
                        {effectiveAdmins.length === 1 ? " · Minimum 1 required" : ""}
                      </span>
                    </div>

                    {effectiveAdmins.length === 0 ? (
                      <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                        No group admins yet — click Make Admin on a member below.
                      </p>
                    ) : (
                      <ul className="divide-y rounded-xl border">
                        {effectiveAdmins.map((admin) => {
                          const inMembers = isAdminInGroup(admin)
                          const isOnlyAdmin = effectiveAdmins.length <= 1
                          const adminLockedForRole = currentIsGroupAdmin && isAdminRowSuperAdmin(admin)
                          const removeAdminDisabled =
                            rowBusyId === admin.id || isOnlyAdmin || adminLockedForRole
                          return (
                            <li
                              key={admin.id}
                              className="flex items-center justify-between gap-2.5 px-3 py-2"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <Avatar size="sm">
                                  <AvatarFallback>
                                    {initials(admin.full_name) || "?"}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0 leading-tight">
                                  <p className="flex items-center gap-1.5 truncate font-medium">
                                    {h(admin.full_name)}
                                    {!inMembers && !members.loading && (
                                      <Badge
                                        variant="outline"
                                        className="border-amber-300 bg-amber-50 text-[10px] text-amber-700"
                                      >
                                        Not in members
                                      </Badge>
                                    )}
                                  </p>
                                  <p className="truncate text-xs text-muted-foreground">
                                    {admin.phone_number || admin.email || "—"}
                                  </p>
                                </div>
                              </div>
                              <Button
                                variant="outline"
                                size="xs"
                                className="shrink-0 text-amber-700 hover:bg-amber-50 hover:text-amber-800"
                                disabled={removeAdminDisabled}
                                title={
                                  isOnlyAdmin
                                    ? "Cannot remove the only group admin of this group"
                                    : adminLockedForRole
                                      ? "Group Admins do not have access to change a Super Admin's role"
                                      : "Remove Group Admin role"
                                }
                                onClick={() =>
                                  setConfirmAction({
                                    kind: "revoke_admin",
                                    admin,
                                    isInGroup: inMembers,
                                  })
                                }
                              >
                                {rowBusyId === admin.id ? (
                                  <Loader2 className="animate-spin" />
                                ) : (
                                  <ShieldOff />
                                )}
                                Remove Admin
                              </Button>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>

                  {/* Group Members List */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Members
                      </h4>
                      <span className="text-xs text-muted-foreground">
                        {members.data
                          ? `${groupMembers.length} member${groupMembers.length === 1 ? "" : "s"}`
                          : "…"}
                      </span>
                    </div>

                    <div className="relative">
                      <Search className={SEARCH_ICON_CLASS} />
                      <Input
                        value={memberSearch}
                        onChange={(e) => setMemberSearch(e.target.value)}
                        placeholder="Search name, phone, email, membership no…"
                        className={SEARCH_INPUT_CLASS}
                      />
                    </div>

                    {members.loading ? (
                      <div className="space-y-2">
                        {[0, 1, 2].map((i) => (
                          <Skeleton key={i} className="h-12 w-full" />
                        ))}
                      </div>
                    ) : members.error ? (
                      <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-400">
                        {members.error.message}
                      </p>
                    ) : filteredGroupMembers.length === 0 ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-3">
                        <p className="text-xs text-muted-foreground">
                          {memberNeedle
                            ? `No members matched “${memberSearch.trim()}”.`
                            : "No members in this group yet."}
                        </p>
                        {!memberNeedle && (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => setActiveTab("add")}
                          >
                            <UserPlus />
                            Add Members
                          </Button>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/40 px-3 py-2">
                          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                            <Checkbox
                              checked={
                                allMembersSelected
                                  ? true
                                  : selectedToRemove.size > 0
                                    ? "indeterminate"
                                    : false
                              }
                              disabled={selectableFilteredMembers.length === 0}
                              onCheckedChange={toggleAllRemoveSelect}
                            />
                            Select all ({selectableFilteredMembers.length})
                          </label>
                          {selectedToRemove.size > 0 && (
                            <div className="flex items-center gap-2">
                              <Button
                                size="xs"
                                variant="ghost"
                                onClick={() => setSelectedToRemove(new Set())}
                              >
                                Clear
                              </Button>
                              <Button
                                size="xs"
                                variant="destructive"
                                onClick={handleRequestBulkRemove}
                              >
                                <Trash2 />
                                Remove selected ({selectedToRemove.size})
                              </Button>
                            </div>
                          )}
                        </div>

                        <ul className="max-h-72 divide-y overflow-y-auto rounded-xl border">
                          {filteredGroupMembers.map((member) => {
                            const role = memberRole(member, effectiveAdmins)
                            const matchedAdmin = findMatchingAdmin(member, effectiveAdmins)
                            const isGroupAdmin = matchedAdmin !== null
                            const isSuperAdmin = role === "SUPER_ADMIN"
                            const isOnlyAdmin = isGroupAdmin && effectiveAdmins.length <= 1
                            const removeProtected = isOnlyAdmin || (currentIsGroupAdmin && isSuperAdmin)
                            const busy = rowBusyId === member.id

                            return (
                              <li
                                key={member.id}
                                className="flex items-center gap-2.5 px-3 py-2 hover:bg-muted/30"
                              >
                                <Checkbox
                                  checked={selectedToRemove.has(member.id)}
                                  disabled={removeProtected}
                                  onCheckedChange={() => toggleRemoveSelect(member.id)}
                                  aria-label={`Select ${member.full_name}`}
                                />
                                <Avatar size="sm">
                                  {memberPhoto(member) && (
                                    <AvatarImage
                                      src={memberPhoto(member) as string}
                                      alt={member.full_name}
                                    />
                                  )}
                                  <AvatarFallback>
                                    {initials(member.full_name) || "?"}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0 flex-1 leading-tight">
                                  <p className="flex flex-wrap items-center gap-1.5 truncate font-medium">
                                    <span className="truncate">{h(member.full_name)}</span>
                                    {isSuperAdmin && (
                                      <Badge
                                        variant="default"
                                        className="gap-1 bg-amber-600 text-[10px] text-white hover:bg-amber-600"
                                      >
                                        <ShieldCheck className="size-3" />
                                        Super Admin
                                      </Badge>
                                    )}
                                    {isGroupAdmin && (
                                      <Badge variant="secondary" className="gap-1 text-[10px]">
                                        <ShieldCheck className="size-3" />
                                        Group Admin
                                      </Badge>
                                    )}
                                  </p>
                                  <p className="truncate text-xs text-muted-foreground">
                                    {memberSubtitle(member)}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-1">
                                  {isSuperAdmin ? null : isGroupAdmin && matchedAdmin ? (
                                    <Button
                                      variant="ghost"
                                      size="xs"
                                      className="text-amber-700 hover:bg-amber-50 hover:text-amber-800"
                                      disabled={busy || isOnlyAdmin}
                                      onClick={() =>
                                        setConfirmAction({
                                          kind: "revoke_admin",
                                          admin: matchedAdmin,
                                          isInGroup: true,
                                        })
                                      }
                                      title={
                                        isOnlyAdmin
                                          ? "Cannot remove the only group admin of this group"
                                          : "Remove Group Admin role"
                                      }
                                    >
                                      <ShieldOff />
                                      <span className="hidden sm:inline">Remove Admin</span>
                                    </Button>
                                  ) : (
                                    <Button
                                      variant="ghost"
                                      size="xs"
                                      disabled={busy}
                                      onClick={() => handleRequestMakeAdmin(member)}
                                      title="Make Group Admin"
                                    >
                                      <ShieldPlus />
                                      <span className="hidden sm:inline">Make Admin</span>
                                    </Button>
                                  )}
                                  {!(currentIsGroupAdmin && isSuperAdmin) && (
                                    <Button
                                      variant="ghost"
                                      size="icon-xs"
                                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                      disabled={busy || isOnlyAdmin}
                                      onClick={() => handleRequestRemoveMember(member)}
                                      aria-label={`Remove ${member.full_name}`}
                                      title={
                                        isOnlyAdmin
                                          ? "Cannot remove the only group admin of this group"
                                          : "Remove from group"
                                      }
                                    >
                                      {busy ? <Loader2 className="animate-spin" /> : <Trash2 />}
                                    </Button>
                                  )}
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      </>
                    )}
                  </div>
                </TabsContent>

                {/* TAB 2: ADD MEMBERS */}
                <TabsContent
                  value="add"
                  className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                      Select one or more members from the directory to add to {group.name}.
                    </p>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {directoryLoadingMore
                        ? `Loading ${directoryMembers.length} / ${directoryTotal}…`
                        : `${availableMembers.length} available`}
                    </span>
                  </div>

                  <div className="relative">
                    <Search className={SEARCH_ICON_CLASS} />
                    <Input
                      value={addSearchInput}
                      onChange={(e) => setAddSearchInput(e.target.value)}
                      placeholder="Search any member by name, phone, email, membership no…"
                      className={SEARCH_INPUT_CLASS}
                    />
                  </div>

                  <div className="min-h-0 flex-1 overflow-y-auto">
                    {directoryLoading || (searchLoading && !directoryAllLoaded) ? (
                      <div className="space-y-2">
                        {[0, 1, 2, 3].map((i) => (
                          <Skeleton key={i} className="h-12 w-full" />
                        ))}
                      </div>
                    ) : directoryError ? (
                      <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-400">
                        {directoryError}
                      </p>
                    ) : availableMembers.length === 0 ? (
                      <p className="rounded-lg bg-muted px-3 py-3 text-xs text-muted-foreground">
                        {addQuery
                          ? matchedAlreadyInGroupCount > 0
                            ? `Matching member${matchedAlreadyInGroupCount === 1 ? " is" : "s are"} already in this group.`
                            : `No members matched “${addQuery}”.`
                          : "All directory members are already in this group."}
                      </p>
                    ) : (
                      <ul className="divide-y rounded-xl border">
                        {availableMembers.map((member) => {
                          const isChecked = selectedToAdd.has(member.id)
                          return (
                            <li
                              key={member.id}
                              onClick={() => toggleAddSelect(member)}
                              className="flex cursor-pointer items-center gap-2.5 px-3 py-2 transition-colors hover:bg-muted/40"
                            >
                              <Checkbox
                                checked={isChecked}
                                onCheckedChange={() => toggleAddSelect(member)}
                                onClick={(e) => e.stopPropagation()}
                                aria-label={`Select ${member.full_name}`}
                              />
                              <Avatar size="sm">
                                {memberPhoto(member) && (
                                  <AvatarImage
                                    src={memberPhoto(member) as string}
                                    alt={member.full_name}
                                  />
                                )}
                                <AvatarFallback>
                                  {initials(member.full_name) || "?"}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0 flex-1 leading-tight">
                                <p className="truncate font-medium">{h(member.full_name)}</p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {memberSubtitle(member)}
                                </p>
                              </div>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>

                  {/* Sticky Add Selected Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4DDD0] bg-[#FAF6EE] px-3 py-2">
                    <div className="flex items-center gap-3">
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <Checkbox
                          checked={
                            allAvailableSelected
                              ? true
                              : availableMembers.some((m) => selectedToAdd.has(m.id))
                                ? "indeterminate"
                                : false
                          }
                          onCheckedChange={toggleAllAddSelect}
                          disabled={availableMembers.length === 0}
                        />
                        Select all
                      </label>
                      {selectedToAdd.size > 0 && (
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => setSelectedToAdd(new Map())}
                        >
                          Clear ({selectedToAdd.size})
                        </Button>
                      )}
                    </div>
                    <Button
                      size="sm"
                      onClick={addSelected}
                      disabled={selectedToAdd.size === 0 || addingBulk}
                      className={
                        selectedToAdd.size > 0
                          ? "bg-[#3D2B1F] font-semibold text-white shadow-sm ring-2 ring-[#C5A059] hover:bg-[#2B1E16]"
                          : "bg-[#3D2B1F] font-semibold text-white shadow-sm disabled:bg-[#3D2B1F]/75 disabled:text-white/95 disabled:opacity-100"
                      }
                    >
                      {addingBulk ? <Loader2 className="animate-spin" /> : <UserPlus />}
                      Add selected{selectedToAdd.size > 0 ? ` (${selectedToAdd.size})` : ""}
                    </Button>
                  </div>
                </TabsContent>
              </Tabs>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialogs for Role & Removal Safety */}
      <AlertDialog
        open={!!confirmAction}
        onOpenChange={(open) => !open && !confirmBusy && setConfirmAction(null)}
      >
        <AlertDialogContent>
          {confirmAction?.kind === "make_admin" && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>Make Group Admin?</AlertDialogTitle>
                <AlertDialogDescription>
                  Grant Group Admin permissions to{" "}
                  <span className="font-medium text-foreground">
                    {confirmAction.member.full_name}
                  </span>{" "}
                  for {group?.name}?
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={confirmBusy}>Cancel</AlertDialogCancel>
                <Button
                  disabled={confirmBusy}
                  onClick={() =>
                    executeMakeAdmin(confirmAction.member, confirmAction.resolvedUserId)
                  }
                >
                  {confirmBusy && <Loader2 className="animate-spin" />}
                  Make Admin
                </Button>
              </AlertDialogFooter>
            </>
          )}

          {confirmAction?.kind === "revoke_admin" && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove Group Admin role?</AlertDialogTitle>
                <AlertDialogDescription>
                  {confirmAction.isInGroup
                    ? `Remove the Group Admin role from ${confirmAction.admin.full_name}? They will remain a regular member of ${group?.name}.`
                    : `Remove ${confirmAction.admin.full_name} from the Group Admins list of ${group?.name}?`}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={confirmBusy}>Cancel</AlertDialogCancel>
                <Button
                  variant="destructive"
                  disabled={confirmBusy}
                  onClick={() => executeRevokeAdmin(confirmAction.admin)}
                >
                  {confirmBusy && <Loader2 className="animate-spin" />}
                  Remove Admin
                </Button>
              </AlertDialogFooter>
            </>
          )}

          {confirmAction?.kind === "remove_member" && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2">
                  {confirmAction.isGroupAdmin && (
                    <AlertTriangle className="size-4 text-amber-600" />
                  )}
                  {confirmAction.isGroupAdmin
                    ? "Remove Group Admin from group?"
                    : "Remove member from group?"}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {confirmAction.isGroupAdmin
                    ? `${confirmAction.member.full_name} is currently a Group Admin of ${group?.name}. Removing them from the group will first remove their Group Admin role, and then remove them from the group members.`
                    : `Remove ${confirmAction.member.full_name} from ${group?.name}? Their community member profile will not be deleted.`}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="flex-wrap">
                <AlertDialogCancel disabled={confirmBusy}>Cancel</AlertDialogCancel>
                {confirmAction.matchedAdmin && (
                  <Button
                    variant="outline"
                    disabled={confirmBusy}
                    onClick={() => executeRevokeAdmin(confirmAction.matchedAdmin!)}
                  >
                    {confirmBusy && <Loader2 className="animate-spin" />}
                    Remove Admin Only
                  </Button>
                )}
                <Button
                  variant="destructive"
                  disabled={confirmBusy}
                  onClick={() => executeRemoveSingleMember(confirmAction.member)}
                >
                  {confirmBusy && <Loader2 className="animate-spin" />}
                  {confirmAction.isGroupAdmin ? "Remove Admin & Member" : "Remove Member"}
                </Button>
              </AlertDialogFooter>
            </>
          )}

          {confirmAction?.kind === "remove_members_bulk" && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle className="flex items-center gap-2">
                  {confirmAction.adminNames.length > 0 && (
                    <AlertTriangle className="size-4 text-amber-600" />
                  )}
                  Remove {confirmAction.members.length} member
                  {confirmAction.members.length === 1 ? "" : "s"}?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {confirmAction.adminNames.length > 0
                    ? `${confirmAction.adminNames.length} selected member${confirmAction.adminNames.length === 1 ? " is a" : "s are"} Group Admin${confirmAction.adminNames.length === 1 ? "" : "s"} (${confirmAction.adminNames.join(", ")}). Their Group Admin role will be removed first before removing them from ${group?.name}.`
                    : `Remove ${confirmAction.members.length} selected members from ${group?.name}? Their community member profiles will not be deleted.`}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={confirmBusy}>Cancel</AlertDialogCancel>
                <Button
                  variant="destructive"
                  disabled={confirmBusy}
                  onClick={() => executeRemoveBulk(confirmAction.members)}
                >
                  {confirmBusy && <Loader2 className="animate-spin" />}
                  Remove {confirmAction.members.length} Member
                  {confirmAction.members.length === 1 ? "" : "s"}
                </Button>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { Info, Loader2 } from "lucide-react"
import { getErrorMessage } from "@/lib/apiClient"
import { useAuth } from "@/lib/auth"
import { memoryCache } from "@/lib/cache"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useData } from "@/lib/useData"
import { SearchableSelect } from "@/components/SearchableSelect"
import type { GroupRecord, MemberRecord } from "@/types"
import { changeUserRole } from "@/services/api/users"
import { getAllGroups } from "@/services/api/groups"
import { isGroupAdminRole } from "@/services/api/session"

/** The panel offers exactly these three login roles — nothing else may be picked. */
const ROLES: { name: string; description: string }[] = [
  { name: "SUPER_ADMIN", description: "Super administrator with full platform access" },
  { name: "GROUP_ADMIN", description: "Administrator for a single social group" },
  { name: "MEMBER", description: "Registered community member" },
]

const NO_GROUP_VALUE = "__no_group__"

interface RoleDialogProps {
  member: MemberRecord | null
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

export function RoleDialog({ member, onOpenChange, onSaved }: RoleDialogProps) {
  const { user: currentUser } = useAuth()
  const currentIsGroupAdmin = isGroupAdminRole(currentUser)

  // Keyed by member id by the parent, so the state starts from that member.
  const groups = useData(
    useCallback(() => getAllGroups().catch(() => [] as GroupRecord[]), []),
    0,
    { key: "groups:role-options-full" }
  )

  const [roleName, setRoleName] = useState(member?.user?.role?.name ?? "MEMBER")

  const resolvedInitialGroupId = useMemo(() => {
    const list = groups.data ?? []
    // 1. If user already has user.group_id as UUID
    const userGroupId = (member?.user as any)?.group_id
    if (userGroupId && list.some((g) => g.id === userGroupId)) return userGroupId

    // 2. If member has group_memberships with valid UUID
    const primary = member?.group_memberships?.find((m) => m.is_primary) ?? member?.group_memberships?.[0]
    if (primary?.group_id && list.some((g) => g.id === primary.group_id)) return primary.group_id

    // 3. If member.group_id matches a group id directly
    if (member?.group_id && list.some((g) => g.id === member.group_id)) return member.group_id

    // 4. If member.social_group_name matches name
    if (member?.social_group_name) {
      const match = list.find((g) => g.name === member.social_group_name)
      if (match) return match.id
    }
    return NO_GROUP_VALUE
  }, [member, groups.data])

  const [groupId, setGroupId] = useState<string>(NO_GROUP_VALUE)

  useEffect(() => {
    if (resolvedInitialGroupId !== NO_GROUP_VALUE) {
      setGroupId(resolvedInitialGroupId)
    }
  }, [resolvedInitialGroupId])

  const [saving, setSaving] = useState(false)

  const user = member?.user ?? null
  const needsGroup = roleName === "GROUP_ADMIN"
  const currentRole = member?.user?.role?.name ?? "MEMBER"
  const targetIsSuperAdmin = currentRole.trim().toUpperCase() === "SUPER_ADMIN"
  const blockedByGroupAdminAccess = currentIsGroupAdmin && targetIsSuperAdmin
  const currentGroupId =
    (member?.user as any)?.group_id ||
    member?.group_memberships?.find((m) => m.is_primary)?.group_id ||
    member?.group_id ||
    null

  const adminOfGroups = useMemo(() => {
    if (!member) return [] as GroupRecord[]
    return (groups.data ?? []).filter((g) =>
      (g.admins ?? []).some((a) => a.id === user?.id || a.id === member.id)
    )
  }, [groups.data, member, user?.id])

  const existingOtherAdminGroupName = useMemo(() => {
    if (!needsGroup || groupId === NO_GROUP_VALUE) return null
    const conflict = adminOfGroups.find((g) => g.id !== groupId)
    if (conflict) return conflict.name
    if (currentRole.trim().toUpperCase() === "GROUP_ADMIN" && currentGroupId && currentGroupId !== groupId) {
      return (
        (groups.data ?? []).find((g) => g.id === currentGroupId)?.name ??
        (member?.user as any)?.group_name ??
        "another group"
      )
    }
    return null
  }, [needsGroup, groupId, adminOfGroups, currentRole, currentGroupId, groups.data, member?.user])

  const soloAdminGroup = useMemo(
    () => adminOfGroups.find((g) => (g.admins ?? []).length <= 1) ?? null,
    [adminOfGroups]
  )

  const unchanged =
    currentRole === roleName &&
    (!needsGroup || (groupId !== NO_GROUP_VALUE && groupId === currentGroupId))

  const save = async () => {
    if (!member || !user) return
    if (blockedByGroupAdminAccess) {
      toast.error("Group Admins do not have access to change a Super Admin's role.")
      return
    }
    if (currentIsGroupAdmin && roleName === "SUPER_ADMIN") {
      toast.error("Group Admins cannot assign the Super Admin role.")
      return
    }
    if (needsGroup && groupId === NO_GROUP_VALUE) {
      toast.error("Pick the group this Group Admin will run.")
      return
    }
    if (existingOtherAdminGroupName) {
      toast.error(`${member.full_name} is already a group admin of ${existingOtherAdminGroupName}.`)
      return
    }
    if (soloAdminGroup && (!needsGroup || groupId !== soloAdminGroup.id)) {
      toast.error(
        `${member.full_name} is the only group admin of ${soloAdminGroup.name} and cannot be removed.`
      )
      return
    }
    setSaving(true)
    try {
      await changeUserRole(user.id, roleName, needsGroup ? groupId : null)
      memoryCache.invalidate("groups")
      toast.success(`${member.full_name} is now ${roleName}`)
      onSaved()
      onOpenChange(false)
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not change the role."))
    } finally {
      setSaving(false)
    }
  }

  const availableRoles = currentIsGroupAdmin
    ? ROLES.filter((role) => role.name !== "SUPER_ADMIN")
    : ROLES
  const groupOptions = (groups.data ?? []).map((g) => ({ value: g.id, label: g.name }))
  const selectedRole = ROLES.find((role) => role.name === roleName)

  return (
    <Dialog open={!!member} onOpenChange={(open) => !open && onOpenChange(false)}>
      <DialogContent className="sm:max-w-md">
        {member && (
          <>
            <DialogHeader>
              <DialogTitle>Change role · {member.full_name}</DialogTitle>
              <DialogDescription>
                The role decides what this member's login account can do in the panel and API.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {!user && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                  This member has no login account, so no role can be assigned. Link an account from
                  the member form first.
                </p>
              )}

              {blockedByGroupAdminAccess && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-400">
                  Group Admins do not have access to change a Super Admin&apos;s role.
                </p>
              )}

              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">Role</p>
                <Select
                  value={roleName}
                  onValueChange={setRoleName}
                  disabled={!user || blockedByGroupAdminAccess}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select a role" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableRoles.map((role) => (
                      <SelectItem key={role.name} value={role.name}>
                        {role.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedRole && (
                  <p className="text-xs text-muted-foreground">{selectedRole.description}</p>
                )}
              </div>

              {needsGroup && (
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground">
                    Group to administer <span className="text-destructive">*</span>
                  </p>
                  {groups.loading ? (
                    <Skeleton className="h-9 w-full" />
                  ) : (
                    <SearchableSelect
                      options={groupOptions}
                      value={groupId === NO_GROUP_VALUE ? "" : groupId}
                      onChange={setGroupId}
                      placeholder="Search and select a group…"
                      searchPlaceholder="Type a group name…"
                      emptyText="No group matched. Create it under Group Management first."
                      disabled={!user || blockedByGroupAdminAccess}
                    />
                  )}
                  {existingOtherAdminGroupName && (
                    <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                      {member.full_name} is already a group admin of {existingOtherAdminGroupName}.
                    </p>
                  )}
                  {groups.error && (
                    <p className="text-xs text-destructive">
                      Could not load groups: {groups.error.message}
                    </p>
                  )}
                </div>
              )}

              {soloAdminGroup && (!needsGroup || groupId !== soloAdminGroup.id) && (
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                  {member.full_name} is the only group admin of {soloAdminGroup.name} and cannot be
                  removed.
                </p>
              )}

              <p className="flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" />
                Changing roles needs the Super Admin permission, and the account can never demote
                its own administrator role.
              </p>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                onClick={save}
                disabled={
                  !user ||
                  blockedByGroupAdminAccess ||
                  saving ||
                  unchanged ||
                  (needsGroup && groupId === NO_GROUP_VALUE) ||
                  (needsGroup && (groups.data ?? []).length === 0)
                }
              >
                {saving && <Loader2 className="animate-spin" />}
                {saving ? "Saving…" : "Save role"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

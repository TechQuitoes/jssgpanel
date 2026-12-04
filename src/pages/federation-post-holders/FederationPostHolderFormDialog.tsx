import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { ImagePlus, Loader2, Plus, Trash2, Upload, X } from "lucide-react"
import { ApiError, getErrorMessage } from "@/lib/apiClient"
import { initials } from "@/lib/format"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { FormField } from "@/components/FormField"
import type { FederationPostHolderRecord, FederationPostHolderUpdateMemberInput } from "@/types"
import {
  addFederationMemberForm,
  createFederationPostHolderForm,
  deleteFederationMemberPhoto,
  updateFederationPostHolder,
  uploadFederationMemberPhoto,
} from "@/services/api/federationPostHolders"

interface FederationPostHolderFormDialogProps {
  open: boolean
  editing: FederationPostHolderRecord | null
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

interface MemberRowState {
  clientKey: string
  id?: string
  member_name: string
  designation: string
  sort_order: string
  existingPhotoUrl: string | null
  existingThumbUrl: string | null
  photoFile: File | null
  photoPreview: string | null
  photoRemoved: boolean
}

function makeClientKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `row-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function createEmptyMemberRow(index: number): MemberRowState {
  return {
    clientKey: makeClientKey(),
    member_name: "",
    designation: "",
    sort_order: String(index),
    existingPhotoUrl: null,
    existingThumbUrl: null,
    photoFile: null,
    photoPreview: null,
    photoRemoved: false,
  }
}

function buildInitialMembers(editing: FederationPostHolderRecord | null): MemberRowState[] {
  if (!editing) return [createEmptyMemberRow(0)]
  const sorted = [...(editing.members ?? [])].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
  )
  return sorted.map((m, idx) => ({
    clientKey: `existing-${m.id}`,
    id: m.id,
    member_name: m.member_name ?? "",
    designation: m.designation ?? "",
    sort_order: String(m.sort_order ?? idx),
    existingPhotoUrl: m.profile_photo_url ?? null,
    existingThumbUrl: m.profile_photo_thumb_url ?? m.profile_photo_url ?? null,
    photoFile: null,
    photoPreview: null,
    photoRemoved: false,
  }))
}

function parseSortOrder(raw: string, fallback = 0): number {
  const trimmed = raw.trim()
  if (!trimmed) return fallback
  const num = Number(trimmed)
  return Number.isFinite(num) ? Math.trunc(num) : fallback
}

interface FormBodyProps {
  editing: FederationPostHolderRecord | null
  saving: boolean
  setSaving: (saving: boolean) => void
  onClose: () => void
  onSaved: () => void
}

function FederationPostHolderFormBody({
  editing,
  saving,
  setSaving,
  onClose,
  onSaved,
}: FormBodyProps) {
  const [name, setName] = useState(() => editing?.name ?? "")
  const [sortOrder, setSortOrder] = useState(() => String(editing?.sort_order ?? 0))
  const [isActive, setIsActive] = useState(() => editing?.is_active ?? true)
  const [members, setMembers] = useState<MemberRowState[]>(() => buildInitialMembers(editing))
  const [showErrors, setShowErrors] = useState(false)

  const previewsRef = useRef<string[]>([])
  const fileInputsRef = useRef<Record<string, HTMLInputElement | null>>({})

  const trackPreview = useCallback((url: string) => {
    previewsRef.current.push(url)
    return url
  }, [])

  const releasePreview = useCallback((url: string | null) => {
    if (!url) return
    previewsRef.current = previewsRef.current.filter((u) => u !== url)
    URL.revokeObjectURL(url)
  }, [])

  useEffect(() => {
    return () => {
      previewsRef.current.forEach((url) => URL.revokeObjectURL(url))
      previewsRef.current = []
    }
  }, [])

  const addMemberRow = () => {
    setMembers((prev) => [...prev, createEmptyMemberRow(prev.length)])
  }

  const removeMemberRow = (clientKey: string) => {
    setMembers((prev) => {
      const target = prev.find((row) => row.clientKey === clientKey)
      if (target?.photoPreview) {
        releasePreview(target.photoPreview)
      }
      return prev.filter((row) => row.clientKey !== clientKey)
    })
  }

  const updateMemberField = (
    clientKey: string,
    field: "member_name" | "designation" | "sort_order",
    value: string
  ) => {
    setMembers((prev) =>
      prev.map((row) => (row.clientKey === clientKey ? { ...row, [field]: value } : row))
    )
  }

  const handlePhotoSelect = (clientKey: string, file: File | null) => {
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file.")
      return
    }
    const preview = trackPreview(URL.createObjectURL(file))
    setMembers((prev) =>
      prev.map((row) => {
        if (row.clientKey !== clientKey) return row
        if (row.photoPreview) {
          releasePreview(row.photoPreview)
        }
        return {
          ...row,
          photoFile: file,
          photoPreview: preview,
          photoRemoved: false,
        }
      })
    )
  }

  const handlePhotoRemove = (clientKey: string) => {
    const input = fileInputsRef.current[clientKey]
    if (input) input.value = ""
    setMembers((prev) =>
      prev.map((row) => {
        if (row.clientKey !== clientKey) return row
        if (row.photoPreview) {
          releasePreview(row.photoPreview)
        }
        return {
          ...row,
          photoFile: null,
          photoPreview: null,
          photoRemoved: Boolean(row.existingPhotoUrl),
        }
      })
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setShowErrors(true)

    const trimmedName = name.trim()
    if (!trimmedName) {
      toast.error("Federation Post Holder name is required.")
      return
    }

    const hasInvalidMember = members.some((row) => !row.member_name.trim())
    if (hasInvalidMember) {
      toast.error("Every added member row must have a member name.")
      return
    }

    setSaving(true)
    const parsedOrder = parseSortOrder(sortOrder, 0)

    try {
      if (!editing) {
        await createFederationPostHolderForm({
          name: trimmedName,
          sort_order: parsedOrder,
          is_active: isActive,
          members: members.map((row, idx) => ({
            member_name: row.member_name.trim(),
            designation: row.designation.trim() || null,
            sort_order: parseSortOrder(row.sort_order, idx),
            photo: row.photoFile,
          })),
        })
        toast.success(`"${trimmedName}" created`)
        onSaved()
        onClose()
        return
      }

      // Edit flow:
      // 1) Delete any existing member photos that the user explicitly removed.
      for (const row of members) {
        if (row.id && row.photoRemoved && !row.photoFile && row.existingPhotoUrl) {
          try {
            await deleteFederationMemberPhoto(editing.id, row.id)
          } catch (err) {
            if (!(err instanceof ApiError && err.status === 404)) {
              throw err
            }
          }
        }
      }

      // 2) Update the post holder & sync existing members + new members without photos.
      // New members with a photo are added right after via /members/form so their photo uploads.
      const patchMembers: FederationPostHolderUpdateMemberInput[] = []
      const newMembersWithPhoto: { row: MemberRowState; order: number }[] = []

      members.forEach((row, idx) => {
        const rowOrder = parseSortOrder(row.sort_order, idx)
        if (!row.id && row.photoFile) {
          newMembersWithPhoto.push({ row, order: rowOrder })
          return
        }
        const entry: FederationPostHolderUpdateMemberInput = {
          member_name: row.member_name.trim(),
          designation: row.designation.trim() || null,
          profile_photo_url: row.photoRemoved ? null : row.existingPhotoUrl,
          sort_order: rowOrder,
        }
        if (row.id) {
          entry.id = row.id
        }
        patchMembers.push(entry)
      })

      await updateFederationPostHolder(editing.id, {
        name: trimmedName,
        sort_order: parsedOrder,
        is_active: isActive,
        members: patchMembers,
      })

      // 3) Upload replacement photos for existing members and add new members with photos.
      let postSaveError: unknown = null
      for (const row of members) {
        if (row.id && row.photoFile) {
          try {
            await uploadFederationMemberPhoto(editing.id, row.id, row.photoFile)
          } catch (err) {
            postSaveError = err
          }
        }
      }

      for (const item of newMembersWithPhoto) {
        try {
          await addFederationMemberForm(editing.id, {
            member_name: item.row.member_name.trim(),
            designation: item.row.designation.trim() || null,
            sort_order: item.order,
            photo: item.row.photoFile,
          })
        } catch (err) {
          postSaveError = err
        }
      }

      if (postSaveError) {
        toast.error(
          getErrorMessage(
            postSaveError,
            "Post holder updated, but one or more member photo uploads failed."
          )
        )
        onSaved()
        return
      }

      toast.success(`"${trimmedName}" updated`)
      onSaved()
      onClose()
    } catch (error) {
      toast.error(getErrorMessage(error, "Could not save Federation Post Holder."))
    } finally {
      setSaving(false)
    }
  }

  const nameError = showErrors && !name.trim()

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-7">
            <FormField label="Federation Post Holder Name" required>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Executive Committee"
                disabled={saving}
                aria-invalid={nameError}
              />
              {nameError && (
                <p className="text-xs text-destructive">
                  Federation Post Holder name is required.
                </p>
              )}
            </FormField>
          </div>

          <div className="sm:col-span-2">
            <FormField label="Sort Order">
              <Input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                placeholder="0"
                disabled={saving}
              />
            </FormField>
          </div>

          <div className="sm:col-span-3">
            <FormField label="Active">
              <div className="flex h-9 items-center gap-2.5 rounded-md border border-input bg-background px-3">
                <Switch
                  checked={isActive}
                  onCheckedChange={setIsActive}
                  disabled={saving}
                  aria-label="Active status"
                />
                <span className="text-xs font-medium text-foreground">
                  {isActive ? "Active" : "Inactive"}
                </span>
              </div>
            </FormField>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Members ({members.length})
              </h3>
              <p className="text-xs text-muted-foreground">
                Add office bearers with optional designation and profile photo.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addMemberRow}
              disabled={saving}
            >
              <Plus />
              Add Member
            </Button>
          </div>

          {members.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center">
              <p className="text-sm font-medium text-foreground">No members added</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Click &ldquo;+ Add Member&rdquo; to include members in this post holder group.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {members.map((row, idx) => {
                const rowNameError = showErrors && !row.member_name.trim()
                const displayedPhoto =
                  row.photoPreview ??
                  (row.photoRemoved ? null : row.existingThumbUrl ?? row.existingPhotoUrl)

                return (
                  <div
                    key={row.clientKey}
                    className="rounded-xl border border-[#E8DFD1] bg-[#FAF7F2]/60 p-3.5"
                  >
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                        Member #{idx + 1}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        className="text-destructive hover:text-destructive"
                        onClick={() => removeMemberRow(row.clientKey)}
                        disabled={saving}
                        aria-label={`Remove member ${idx + 1}`}
                      >
                        <Trash2 />
                      </Button>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                      {/* Photo Picker & Preview */}
                      <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-center sm:gap-1.5">
                        <Avatar size="lg" className="size-14 border border-[#E8DFD1] bg-white">
                          {displayedPhoto && (
                            <AvatarImage
                              src={displayedPhoto}
                              alt={row.member_name || `Member ${idx + 1}`}
                            />
                          )}
                          <AvatarFallback className="bg-muted text-xs font-medium">
                            {row.member_name.trim() ? (
                              initials(row.member_name)
                            ) : (
                              <ImagePlus className="size-4 text-muted-foreground" />
                            )}
                          </AvatarFallback>
                        </Avatar>

                        <input
                          ref={(el) => {
                            fileInputsRef.current[row.clientKey] = el
                          }}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={saving}
                          onChange={(e) => {
                            const file = e.target.files?.[0] ?? null
                            handlePhotoSelect(row.clientKey, file)
                          }}
                        />

                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            disabled={saving}
                            onClick={() => fileInputsRef.current[row.clientKey]?.click()}
                          >
                            <Upload />
                            {displayedPhoto ? "Change" : "Photo"}
                          </Button>
                          {displayedPhoto && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              className="text-muted-foreground hover:text-destructive"
                              disabled={saving}
                              onClick={() => handlePhotoRemove(row.clientKey)}
                              aria-label="Remove photo"
                              title="Remove photo"
                            >
                              <X />
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Member Inputs */}
                      <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
                        <div className="sm:col-span-5">
                          <FormField label="Member Name" required>
                            <Input
                              value={row.member_name}
                              onChange={(e) =>
                                updateMemberField(row.clientKey, "member_name", e.target.value)
                              }
                              placeholder="e.g. Dr. Rajesh Jain"
                              disabled={saving}
                              aria-invalid={rowNameError}
                            />
                            {rowNameError && (
                              <p className="text-xs text-destructive">
                                Member name is required.
                              </p>
                            )}
                          </FormField>
                        </div>

                        <div className="sm:col-span-5">
                          <FormField label="Designation">
                            <Input
                              value={row.designation}
                              onChange={(e) =>
                                updateMemberField(row.clientKey, "designation", e.target.value)
                              }
                              placeholder="e.g. President / PhD / Secretary"
                              disabled={saving}
                            />
                          </FormField>
                        </div>

                        <div className="sm:col-span-2">
                          <FormField label="Order">
                            <Input
                              type="number"
                              value={row.sort_order}
                              onChange={(e) =>
                                updateMemberField(row.clientKey, "sort_order", e.target.value)
                              }
                              placeholder={String(idx)}
                              disabled={saving}
                            />
                          </FormField>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="animate-spin" />}
          {saving ? "Saving…" : editing ? "Save Changes" : "Create Post Holder"}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function FederationPostHolderFormDialog({
  open,
  editing,
  onOpenChange,
  onSaved,
}: FederationPostHolderFormDialogProps) {
  const [saving, setSaving] = useState(false)

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit Federation Post Holder" : "Add Federation Post Holder"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? "Update committee details, active status, members, and profile photos."
              : "Create a federation post holder group and add its members."}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <FederationPostHolderFormBody
            key={editing?.id ?? "create"}
            editing={editing}
            saving={saving}
            setSaving={setSaving}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

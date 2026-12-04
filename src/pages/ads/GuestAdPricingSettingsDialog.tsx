import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { Loader2, Plus, Save, Star, Trash2 } from "lucide-react"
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
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { getErrorMessage } from "@/lib/apiClient"
import type { GuestAdPlan } from "@/types"
import {
  createGuestAdPlan,
  deleteGuestAdPlan,
  getGuestAdPlans,
  updateGuestAdPlan,
} from "@/services/api/ads"

interface GuestAdPricingSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved?: () => void
}

interface EditablePlanRow {
  id: string
  label: string
  description: string
  duration_type: "DAYS" | "MONTHS"
  duration_value: string
  price: string
  is_active: boolean
  is_default: boolean
}

export function GuestAdPricingSettingsDialog({
  open,
  onOpenChange,
  onSaved,
}: GuestAdPricingSettingsDialogProps) {
  const [rows, setRows] = useState<EditablePlanRow[]>([])
  const [loading, setLoading] = useState(false)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // New plan form state
  const [showAddForm, setShowAddForm] = useState(false)
  const [newLabel, setNewLabel] = useState("")
  const [newDurationType, setNewDurationType] = useState<"DAYS" | "MONTHS">("MONTHS")
  const [newDurationValue, setNewDurationValue] = useState("1")
  const [newPrice, setNewPrice] = useState("")
  const [newDescription, setNewDescription] = useState("")
  const [newIsDefault, setNewIsDefault] = useState(false)

  const loadPlans = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const plans = await getGuestAdPlans(true)
      setRows(
        plans.map((p: GuestAdPlan) => ({
          id: p.id,
          label: p.label,
          description: p.description || "",
          duration_type: p.duration_type === "DAYS" ? "DAYS" : "MONTHS",
          duration_value: String(p.duration_value),
          price: String(p.price),
          is_active: Boolean(p.is_active),
          is_default: Boolean(p.is_default),
        }))
      )
    } catch (err) {
      setError(getErrorMessage(err, "Could not load guest advertisement plans."))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open) {
      void loadPlans()
      setShowAddForm(false)
    }
  }, [open, loadPlans])

  const updateRowField = (id: string, patch: Partial<EditablePlanRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  const handleSaveRow = async (row: EditablePlanRow) => {
    const priceNum = Number(row.price)
    const durNum = Number(row.duration_value)
    if (!row.label.trim()) {
      toast.error("Plan label is required.")
      return
    }
    if (!Number.isFinite(durNum) || durNum < 1) {
      toast.error("Duration must be at least 1.")
      return
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      toast.error("Price must be greater than 0.")
      return
    }

    setSavingId(row.id)
    try {
      await updateGuestAdPlan(row.id, {
        label: row.label.trim(),
        description: row.description.trim() || null,
        duration_type: row.duration_type,
        duration_value: durNum,
        price: priceNum,
        is_active: row.is_active,
        is_default: row.is_default,
      })
      toast.success(`Updated guest plan "${row.label}"`)
      await loadPlans()
      onSaved?.()
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not update guest plan."))
    } finally {
      setSavingId(null)
    }
  }

  const handleDeleteRow = async (row: EditablePlanRow) => {
    setSavingId(row.id)
    try {
      const res = await deleteGuestAdPlan(row.id)
      toast.success(
        res.deactivated
          ? `"${row.label}" deactivated (linked to existing ads).`
          : `"${row.label}" deleted.`
      )
      await loadPlans()
      onSaved?.()
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not delete guest plan."))
    } finally {
      setSavingId(null)
    }
  }

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault()
    const durNum = Number(newDurationValue)
    const priceNum = Number(newPrice)

    if (!newLabel.trim()) {
      toast.error("Enter a plan name (e.g. 15 Days or 6 Months).")
      return
    }
    if (!Number.isFinite(durNum) || durNum < 1) {
      toast.error("Duration value must be at least 1.")
      return
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      toast.error("Enter a valid price greater than zero.")
      return
    }

    setCreating(true)
    try {
      await createGuestAdPlan({
        label: newLabel.trim(),
        description: newDescription.trim() || null,
        duration_type: newDurationType,
        duration_value: durNum,
        price: priceNum,
        is_active: true,
        is_default: newIsDefault,
        sort_order: rows.length + 1,
      })
      toast.success(`Guest plan "${newLabel.trim()}" created!`)
      setNewLabel("")
      setNewDurationType("MONTHS")
      setNewDurationValue("1")
      setNewPrice("")
      setNewDescription("")
      setNewIsDefault(false)
      setShowAddForm(false)
      await loadPlans()
      onSaved?.()
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not create guest plan."))
    } finally {
      setCreating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle>Guest Advertisement Plans & Pricing</DialogTitle>
              <DialogDescription>
                Manage separate subscription plans and pricing for Guest advertisers. Adjust
                prices up/down or add custom day/month plans anytime.
              </DialogDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant={showAddForm ? "secondary" : "default"}
              onClick={() => setShowAddForm((v) => !v)}
              className="shrink-0 gap-1.5"
            >
              <Plus className="size-3.5" />
              {showAddForm ? "Hide Form" : "Add Plan"}
            </Button>
          </div>
        </DialogHeader>

        {showAddForm && (
          <form
            onSubmit={handleCreatePlan}
            className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-3"
          >
            <p className="text-xs font-semibold text-foreground uppercase tracking-wide">
              Create New Guest Plan
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label className="text-xs">Plan Label *</Label>
                <Input
                  placeholder="e.g. 15 Days / 6 Months"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  className="mt-1 bg-background"
                />
              </div>
              <div>
                <Label className="text-xs">Duration *</Label>
                <div className="mt-1 flex gap-1.5">
                  <Input
                    type="number"
                    min={1}
                    max={3650}
                    value={newDurationValue}
                    onChange={(e) => setNewDurationValue(e.target.value)}
                    className="w-20 bg-background font-mono"
                  />
                  <select
                    value={newDurationType}
                    onChange={(e) => setNewDurationType(e.target.value as "DAYS" | "MONTHS")}
                    className="flex-1 rounded-md border border-input bg-background px-2 text-xs font-medium"
                  >
                    <option value="DAYS">Days</option>
                    <option value="MONTHS">Months</option>
                  </select>
                </div>
              </div>
              <div>
                <Label className="text-xs">Price (INR ₹) *</Label>
                <Input
                  type="number"
                  min={1}
                  step="0.01"
                  placeholder="e.g. 1500"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="mt-1 bg-background font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 items-end">
              <div>
                <Label className="text-xs">Description</Label>
                <Input
                  placeholder="Optional description shown in Flutter app"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="mt-1 bg-background"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <Switch checked={newIsDefault} onCheckedChange={setNewIsDefault} />
                  Set as default plan
                </label>
                <Button type="submit" size="sm" disabled={creating} className="gap-1.5">
                  {creating && <Loader2 className="size-3.5 animate-spin" />}
                  Create Plan
                </Button>
              </div>
            </div>
          </form>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading guest plans…
          </div>
        ) : error ? (
          <div className="space-y-3 py-4">
            <p className="text-sm text-destructive">{error}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadPlans()}>
              Try again
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            No guest plans configured yet. Click <strong>Add Plan</strong> to create one.
          </div>
        ) : (
          <div className="space-y-3">
            {rows.map((row) => {
              const isBusy = savingId === row.id
              return (
                <div
                  key={row.id}
                  className="rounded-xl border border-border/80 bg-card p-3.5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{row.label}</span>
                      {row.is_default && (
                        <Badge className="bg-amber-50 text-amber-800 border-amber-200 text-[10px]">
                          <Star className="size-2.5 mr-1 fill-amber-500 text-amber-500" />
                          Default
                        </Badge>
                      )}
                      {!row.is_active && (
                        <Badge variant="secondary" className="text-[10px]">
                          Inactive
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <Switch
                          size="sm"
                          checked={row.is_active}
                          onCheckedChange={(checked) =>
                            updateRowField(row.id, { is_active: checked })
                          }
                        />
                        <span>Active</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <Switch
                          size="sm"
                          checked={row.is_default}
                          onCheckedChange={(checked) =>
                            updateRowField(row.id, { is_default: checked })
                          }
                        />
                        <span>Default</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12 items-end">
                    <div className="sm:col-span-3">
                      <Label className="text-[11px] text-muted-foreground">Label</Label>
                      <Input
                        value={row.label}
                        onChange={(e) => updateRowField(row.id, { label: e.target.value })}
                        className="mt-1 h-8 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Label className="text-[11px] text-muted-foreground">Duration</Label>
                      <div className="mt-1 flex gap-1">
                        <Input
                          type="number"
                          min={1}
                          value={row.duration_value}
                          onChange={(e) =>
                            updateRowField(row.id, { duration_value: e.target.value })
                          }
                          className="h-8 w-16 text-xs font-mono"
                        />
                        <select
                          value={row.duration_type}
                          onChange={(e) =>
                            updateRowField(row.id, {
                              duration_type: e.target.value as "DAYS" | "MONTHS",
                            })
                          }
                          className="h-8 flex-1 rounded-md border border-input bg-background px-2 text-xs"
                        >
                          <option value="DAYS">Days</option>
                          <option value="MONTHS">Months</option>
                        </select>
                      </div>
                    </div>
                    <div className="sm:col-span-3">
                      <Label className="text-[11px] text-muted-foreground">Price (₹)</Label>
                      <Input
                        type="number"
                        min={1}
                        step="0.01"
                        value={row.price}
                        onChange={(e) => updateRowField(row.id, { price: e.target.value })}
                        className="mt-1 h-8 text-xs font-mono font-semibold"
                      />
                    </div>
                    <div className="sm:col-span-3 flex items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleSaveRow(row)}
                        className="h-8 gap-1 px-2.5 text-xs"
                      >
                        {isBusy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Save className="size-3.5" />
                        )}
                        Save
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={isBusy}
                        onClick={() => void handleDeleteRow(row)}
                        className="size-8 text-destructive hover:text-destructive"
                        title="Delete or deactivate plan"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

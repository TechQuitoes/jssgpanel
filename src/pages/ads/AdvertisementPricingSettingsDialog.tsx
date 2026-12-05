import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import {
  CreditCard,
  FlaskConical,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Star,
  Trash2,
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getErrorMessage } from "@/lib/apiClient"
import { cn } from "@/lib/utils"
import type {
  AdPaymentMode,
  AdPlanTargetRole,
  SubscriptionDurationOption,
} from "@/types"
import {
  createAdPlan,
  deleteAdPlan,
  getAdPlansByRole,
  getAdvertisementConfig,
  getSubscriptionDurations,
  updateAdPlan,
  updateAdvertisementConfig,
  updateSubscriptionPricing,
} from "@/services/api/ads"

type NonGuestRoleTab = Exclude<AdPlanTargetRole, "GUEST">

interface AdvertisementPricingSettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved?: () => void
  initialRoleTab?: NonGuestRoleTab
}

interface EditablePlanRow {
  id: string
  target_role: NonGuestRoleTab
  label: string
  description: string
  duration_type: "DAYS" | "MONTHS"
  duration_value: string
  months: number
  price: string
  currency: string
  sort_order: number
  is_active: boolean
  is_default: boolean
  legacyOnly?: boolean
}

const ROLE_TABS: { value: NonGuestRoleTab; label: string; hint: string }[] = [
  {
    value: "ALL",
    label: "All Roles (Default)",
    hint: "Default pricing plans used across Group Ads and any non-guest role without custom plans.",
  },
  {
    value: "MEMBER",
    label: "Member",
    hint: "Custom plans shown to Member users in the app (falls back to Default if empty).",
  },
  {
    value: "GROUP_ADMIN",
    label: "Group Admin",
    hint: "Custom plans shown to Group Admin users (falls back to Default if empty).",
  },
  {
    value: "SUPER_ADMIN",
    label: "Super Admin",
    hint: "Custom plans shown to Super Admin users (falls back to Default if empty).",
  },
]

function toEditableRow(
  plan: SubscriptionDurationOption,
  fallbackRole: NonGuestRoleTab,
  legacyOnly = false
): EditablePlanRow {
  const roleVal: NonGuestRoleTab =
    plan.target_role && plan.target_role !== "GUEST"
      ? (plan.target_role as NonGuestRoleTab)
      : fallbackRole
  return {
    id: plan.id || `legacy-${fallbackRole}-${plan.months}`,
    target_role: roleVal,
    label: plan.label,
    description: plan.description || "",
    duration_type: plan.duration_type === "DAYS" ? "DAYS" : "MONTHS",
    duration_value: String(plan.duration_value ?? plan.months ?? 1),
    months: plan.months || 1,
    price: String(plan.price ?? 0),
    currency: plan.currency || "INR",
    sort_order: Number(plan.sort_order ?? 10),
    is_active: plan.is_active ?? true,
    is_default: Boolean(plan.is_default),
    legacyOnly: legacyOnly || !plan.id,
  }
}

export function AdvertisementPricingSettingsDialog({
  open,
  onOpenChange,
  onSaved,
  initialRoleTab = "ALL",
}: AdvertisementPricingSettingsDialogProps) {
  const [roleTab, setRoleTab] = useState<NonGuestRoleTab>(initialRoleTab)

  // Global Payment Mode config state
  const [paymentMode, setPaymentMode] = useState<AdPaymentMode>("TEST_BYPASS")
  const [requireApproval, setRequireApproval] = useState(true)
  const [configSupported, setConfigSupported] = useState(true)
  const [configLoading, setConfigLoading] = useState(false)
  const [configSaving, setConfigSaving] = useState(false)

  // Role Plans state
  const [plans, setPlans] = useState<EditablePlanRow[]>([])
  const [legacyMode, setLegacyMode] = useState(false)
  const [plansLoading, setPlansLoading] = useState(false)
  const [savingPlanId, setSavingPlanId] = useState<string | null>(null)
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // New plan form state
  const [creating, setCreating] = useState(false)
  const [newLabel, setNewLabel] = useState("")
  const [newDesc, setNewDesc] = useState("")
  const [newDurationType, setNewDurationType] = useState<"DAYS" | "MONTHS">("MONTHS")
  const [newDurationValue, setNewDurationValue] = useState("1")
  const [newPrice, setNewPrice] = useState("")
  const [newIsDefault, setNewIsDefault] = useState(false)

  useEffect(() => {
    if (open) {
      setRoleTab(initialRoleTab)
    }
  }, [open, initialRoleTab])

  const loadConfig = useCallback(async () => {
    setConfigLoading(true)
    try {
      const cfg = await getAdvertisementConfig()
      setPaymentMode(cfg.payment_mode || "TEST_BYPASS")
      setRequireApproval(cfg.require_approval ?? true)
      setConfigSupported(true)
    } catch {
      // Live server may not yet have /config deployed; fail silently without blocking pricing UI
      setConfigSupported(false)
    } finally {
      setConfigLoading(false)
    }
  }, [])

  const loadPlansForRole = useCallback(async (targetRole: NonGuestRoleTab) => {
    setPlansLoading(true)
    setError(null)
    try {
      const data = await getAdPlansByRole(targetRole, true)
      setLegacyMode(false)
      setPlans(data.map((p) => toEditableRow(p, targetRole, false)))
    } catch {
      if (targetRole === "ALL") {
        try {
          const legacy = await getSubscriptionDurations()
          setLegacyMode(true)
          setPlans(legacy.map((p) => toEditableRow(p, "ALL", true)))
        } catch (fallbackErr) {
          setError(getErrorMessage(fallbackErr, "Could not load subscription pricing."))
          setPlans([])
        }
      } else {
        setLegacyMode(false)
        setError("Role-specific plan endpoint is not available on this API server yet.")
        setPlans([])
      }
    } finally {
      setPlansLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    void loadConfig()
  }, [open, loadConfig])

  useEffect(() => {
    if (!open) return
    void loadPlansForRole(roleTab)
  }, [open, roleTab, loadPlansForRole])

  async function handleSaveConfig() {
    setConfigSaving(true)
    try {
      const updated = await updateAdvertisementConfig({
        payment_mode: paymentMode,
        razorpay_enabled: paymentMode === "RAZORPAY",
        require_approval: requireApproval,
      })
      setPaymentMode(updated.payment_mode)
      setRequireApproval(updated.require_approval)
      toast.success(
        updated.payment_mode === "TEST_BYPASS"
          ? "Saved: Payment mode set to TEST BYPASS (no Razorpay charge)"
          : "Saved: Live Razorpay payment mode enabled"
      )
      onSaved?.()
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update advertisement payment settings"))
    } finally {
      setConfigSaving(false)
    }
  }

  function updateRow(id: string, patch: Partial<EditablePlanRow>) {
    setPlans((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  }

  async function handleSavePlan(row: EditablePlanRow) {
    const durationVal = Number(row.duration_value)
    const priceVal = Number(row.price)
    if (!row.label.trim()) {
      toast.error("Plan label is required")
      return
    }
    if (!Number.isFinite(durationVal) || durationVal < 1) {
      toast.error("Duration must be at least 1")
      return
    }
    if (!Number.isFinite(priceVal) || priceVal <= 0) {
      toast.error("Enter a price greater than zero")
      return
    }

    setSavingPlanId(row.id)
    try {
      if (legacyMode || row.legacyOnly) {
        await updateSubscriptionPricing([{ months: row.months, price: priceVal }])
        toast.success(`Updated ${row.label} pricing`)
      } else {
        await updateAdPlan(row.id, {
          target_role: roleTab,
          label: row.label.trim(),
          description: row.description.trim() || null,
          duration_type: row.duration_type,
          duration_value: Math.trunc(durationVal),
          price: priceVal,
          currency: row.currency || "INR",
          sort_order: row.sort_order,
          is_active: row.is_active,
          is_default: row.is_default,
        })
        toast.success(`Updated "${row.label}" plan for ${roleTab}`)
      }
      await loadPlansForRole(roleTab)
      onSaved?.()
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update plan"))
    } finally {
      setSavingPlanId(null)
    }
  }

  async function handleSetDefault(row: EditablePlanRow) {
    if (legacyMode || row.legacyOnly) return
    setSavingPlanId(row.id)
    try {
      await updateAdPlan(row.id, { is_default: true })
      toast.success(`"${row.label}" is now default for ${roleTab}`)
      await loadPlansForRole(roleTab)
      onSaved?.()
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to set default plan"))
    } finally {
      setSavingPlanId(null)
    }
  }

  async function handleDeletePlan(row: EditablePlanRow) {
    if (legacyMode || row.legacyOnly) return
    setDeletingPlanId(row.id)
    try {
      const res = await deleteAdPlan(row.id)
      if (res.deactivated && !res.deleted) {
        toast.info(`"${row.label}" was deactivated because existing ads reference it`)
      } else {
        toast.success(`Removed "${row.label}" plan`)
      }
      await loadPlansForRole(roleTab)
      onSaved?.()
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to remove plan"))
    } finally {
      setDeletingPlanId(null)
    }
  }

  async function handleCreatePlan() {
    const durationVal = Number(newDurationValue)
    const priceVal = Number(newPrice)
    if (!newLabel.trim()) {
      toast.error("Plan label is required")
      return
    }
    if (!Number.isFinite(durationVal) || durationVal < 1) {
      toast.error("Duration value must be >= 1")
      return
    }
    if (!Number.isFinite(priceVal) || priceVal <= 0) {
      toast.error("Enter a price greater than zero")
      return
    }

    setCreating(true)
    try {
      await createAdPlan({
        target_role: roleTab,
        label: newLabel.trim(),
        description: newDesc.trim() || null,
        duration_type: newDurationType,
        duration_value: Math.trunc(durationVal),
        price: priceVal,
        currency: "INR",
        sort_order: (plans.length + 1) * 10,
        is_active: true,
        is_default: newIsDefault,
      })
      toast.success(`Created "${newLabel.trim()}" plan for ${roleTab}`)
      setNewLabel("")
      setNewDesc("")
      setNewDurationType("MONTHS")
      setNewDurationValue("1")
      setNewPrice("")
      setNewIsDefault(false)
      await loadPlansForRole(roleTab)
      onSaved?.()
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to create plan"))
    } finally {
      setCreating(false)
    }
  }

  const activeTabMeta = ROLE_TABS.find((t) => t.value === roleTab) || ROLE_TABS[0]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[740px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Advertisement Pricing & Payment Settings</DialogTitle>
          <DialogDescription>
            Manage Group & Member/Admin subscription plans and app booking payment mode. (Guest plans
            remain separately managed inside the Guest Adv & Payments tab.)
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        {/* Section 1: Payment Mode & Approval Config (when supported by backend) */}
        {configSupported && (
          <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <CreditCard className="size-4 text-primary" />
                  App Booking Payment Mode
                </h3>
                <p className="text-xs text-muted-foreground">
                  Switch between testing without Razorpay and live Razorpay checkout.
                </p>
              </div>
              {configLoading ? (
                <Loader2 className="size-4 animate-spin text-muted-foreground" />
              ) : (
                <Badge
                  variant="outline"
                  className={cn(
                    "text-xs font-semibold",
                    paymentMode === "TEST_BYPASS"
                      ? "border-indigo-300 bg-indigo-50 text-indigo-800"
                      : "border-emerald-300 bg-emerald-50 text-emerald-800"
                  )}
                >
                  Active: {paymentMode}
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMode("TEST_BYPASS")}
                className={cn(
                  "flex items-start gap-3 rounded-lg border p-3 text-left transition-all",
                  paymentMode === "TEST_BYPASS"
                    ? "border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500"
                    : "border-border bg-background hover:bg-muted/40"
                )}
              >
                <FlaskConical
                  className={cn(
                    "size-4 mt-0.5 shrink-0",
                    paymentMode === "TEST_BYPASS" ? "text-indigo-600" : "text-muted-foreground"
                  )}
                />
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-foreground">
                    TEST_BYPASS (Testing / Skip Razorpay)
                  </p>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    App submits straight to Pending Approval without charging on Razorpay.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMode("RAZORPAY")}
                className={cn(
                  "flex items-start gap-3 rounded-lg border p-3 text-left transition-all",
                  paymentMode === "RAZORPAY"
                    ? "border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500"
                    : "border-border bg-background hover:bg-muted/40"
                )}
              >
                <CreditCard
                  className={cn(
                    "size-4 mt-0.5 shrink-0",
                    paymentMode === "RAZORPAY" ? "text-emerald-600" : "text-muted-foreground"
                  )}
                />
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-foreground">RAZORPAY (Live Gateway)</p>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    App opens Razorpay payment before moving to Pending Approval.
                  </p>
                </div>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2.5">
                <Switch
                  id="ad-require-approval"
                  checked={requireApproval}
                  onCheckedChange={setRequireApproval}
                />
                <Label
                  htmlFor="ad-require-approval"
                  className="text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="size-3.5 text-primary" />
                  Require Super Admin Approval before going live
                </Label>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={configLoading || configSaving}
                onClick={() => void handleSaveConfig()}
                className="gap-1.5"
              >
                {configSaving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                Save Payment Config
              </Button>
            </div>
          </div>
        )}

        {/* Section 2: Subscription Plans by Non-Guest Role */}
        <div className="space-y-3 pt-1">
          <div className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold">Subscription Plans (Group / Member / Admin)</h3>
            {!legacyMode && (
              <Tabs
                value={roleTab}
                onValueChange={(v) => setRoleTab(v as NonGuestRoleTab)}
              >
                <TabsList className="grid grid-cols-4 w-full h-9">
                  {ROLE_TABS.map((tab) => (
                    <TabsTrigger key={tab.value} value={tab.value} className="text-xs px-2">
                      {tab.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            )}
            <p className="text-[11px] text-muted-foreground mt-1">{activeTabMeta.hint}</p>
          </div>

          {plansLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : plans.length === 0 ? (
            <div className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">
              No custom plans configured for <strong>{activeTabMeta.label}</strong> yet. Add one
              below{roleTab !== "ALL" ? " (or users will fall back to All Roles Default plans)." : "."}
            </div>
          ) : (
            <div className="space-y-2.5">
              {plans.map((row) => (
                <div
                  key={row.id}
                  className={cn(
                    "rounded-lg border p-3 space-y-2.5 bg-background",
                    !row.is_active && "opacity-70 bg-muted/20"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px]">
                        {row.target_role}
                      </Badge>
                      {row.is_default && (
                        <Badge className="bg-amber-100 text-amber-800 border-amber-200 text-[10px] gap-1">
                          <Star className="size-2.5 fill-amber-500 text-amber-600" />
                          Default
                        </Badge>
                      )}
                      {!row.is_active && (
                        <Badge variant="secondary" className="text-[10px]">
                          Inactive
                        </Badge>
                      )}
                    </div>
                    {!legacyMode && !row.legacyOnly && (
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5">
                          <Switch
                            checked={row.is_active}
                            onCheckedChange={(checked) =>
                              updateRow(row.id, { is_active: checked })
                            }
                            aria-label={`Toggle active for ${row.label}`}
                          />
                          <span className="text-[11px] text-muted-foreground">Active</span>
                        </div>
                        {!row.is_default && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            disabled={savingPlanId === row.id}
                            onClick={() => void handleSetDefault(row)}
                          >
                            <Star className="size-3.5 mr-1" />
                            Set Default
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-4 space-y-1">
                      <Label className="text-[11px]">Label</Label>
                      <Input
                        value={row.label}
                        disabled={legacyMode || row.legacyOnly}
                        onChange={(e) => updateRow(row.id, { label: e.target.value })}
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2 space-y-1">
                      <Label className="text-[11px]">Unit</Label>
                      <select
                        value={row.duration_type}
                        disabled={legacyMode || row.legacyOnly}
                        onChange={(e) =>
                          updateRow(row.id, {
                            duration_type: e.target.value as "DAYS" | "MONTHS",
                          })
                        }
                        className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                      >
                        <option value="MONTHS">MONTHS</option>
                        <option value="DAYS">DAYS</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2 space-y-1">
                      <Label className="text-[11px]">Duration</Label>
                      <Input
                        type="number"
                        min="1"
                        step="1"
                        disabled={legacyMode || row.legacyOnly}
                        value={row.duration_value}
                        onChange={(e) =>
                          updateRow(row.id, { duration_value: e.target.value })
                        }
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-4 space-y-1">
                      <Label className="text-[11px]">Price (INR)</Label>
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="number"
                          min="1"
                          step="1"
                          value={row.price}
                          onChange={(e) => updateRow(row.id, { price: e.target.value })}
                          className="h-8 text-xs"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="h-8 px-2.5 shrink-0"
                          disabled={savingPlanId === row.id}
                          onClick={() => void handleSavePlan(row)}
                        >
                          {savingPlanId === row.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Save className="size-3.5" />
                          )}
                        </Button>
                        {!legacyMode && !row.legacyOnly && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-8 px-2 text-destructive hover:text-destructive shrink-0"
                            disabled={deletingPlanId === row.id}
                            onClick={() => void handleDeletePlan(row)}
                          >
                            {deletingPlanId === row.id ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="size-3.5" />
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                    {!legacyMode && !row.legacyOnly && (
                      <div className="sm:col-span-12 space-y-1">
                        <Label className="text-[11px]">Description</Label>
                        <Input
                          value={row.description}
                          onChange={(e) => updateRow(row.id, { description: e.target.value })}
                          placeholder="Short plan description displayed in app Step 1"
                          className="h-8 text-xs"
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!legacyMode && (
            <div className="rounded-lg border border-dashed border-border p-3 bg-muted/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold flex items-center gap-1.5">
                  <Plus className="size-3.5 text-primary" />
                  Add New Plan for {activeTabMeta.label}
                </p>
                <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsDefault}
                    onChange={(e) => setNewIsDefault(e.target.checked)}
                  />
                  Set as default
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-4 space-y-1">
                  <Input
                    placeholder="Label (e.g. 1 Month Standard)"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <select
                    value={newDurationType}
                    onChange={(e) =>
                      setNewDurationType(e.target.value as "DAYS" | "MONTHS")
                    }
                    className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="MONTHS">MONTHS</option>
                    <option value="DAYS">DAYS</option>
                  </select>
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <Input
                    type="number"
                    min="1"
                    placeholder="Dur."
                    value={newDurationValue}
                    onChange={(e) => setNewDurationValue(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="sm:col-span-4 flex items-center gap-2">
                  <Input
                    type="number"
                    min="1"
                    placeholder="Price (INR)"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={creating}
                    onClick={() => void handleCreatePlan()}
                    className="h-8 gap-1 shrink-0"
                  >
                    {creating ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Plus className="size-3.5" />
                    )}
                    Add
                  </Button>
                </div>
                <div className="sm:col-span-12">
                  <Input
                    placeholder="Description (optional)"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { ImageIcon, Loader2, Trash2 } from "lucide-react"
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
import { Textarea } from "@/components/ui/textarea"
import { FormField } from "@/components/FormField"
import { DateInput } from "@/components/DateInput"
import { PhotoCropDialog } from "@/components/PhotoCropDialog"
import { getErrorMessage } from "@/lib/apiClient"
import { formatCurrency } from "@/lib/format"
import { createManualGuestAd, getGuestAdPlans } from "@/services/api/ads"
import type { Advertisement, GuestAdPlan } from "@/types"

interface GuestManualAdDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (ad: Advertisement) => void
}

function todayIso(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
}

function calculateEndFromPlan(startDateStr: string, plan: GuestAdPlan | undefined): string {
  if (!startDateStr || !plan) return startDateStr || todayIso()
  const parts = startDateStr.split("-").map(Number)
  if (parts.length !== 3 || parts.some(isNaN)) return startDateStr
  const [year, month, day] = parts

  if (plan.duration_type === "DAYS") {
    const dt = new Date(year, month - 1, day)
    dt.setDate(dt.getDate() + Number(plan.duration_value))
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`
  }

  const totalMonths = month - 1 + Number(plan.duration_value)
  const targetYear = year + Math.floor(totalMonths / 12)
  const targetMonth = totalMonths % 12
  const daysInTarget = new Date(targetYear, targetMonth + 1, 0).getDate()
  const targetDay = Math.min(day, daysInTarget)
  return `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}`
}

export function GuestManualAdDialog({
  open,
  onOpenChange,
  onCreated,
}: GuestManualAdDialogProps) {
  const [plans, setPlans] = useState<GuestAdPlan[]>([])
  const [personName, setPersonName] = useState("")
  const [mobileNumber, setMobileNumber] = useState("")
  const [title, setTitle] = useState("")
  const [selectedPlanId, setSelectedPlanId] = useState<string>("")
  const [customAmount, setCustomAmount] = useState("")
  const [startDate, setStartDate] = useState(todayIso())
  const [endDate, setEndDate] = useState(todayIso())
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "WAIVED" | "PENDING"
  >("CASH")
  const [transactionId, setTransactionId] = useState("")
  const [adminNotes, setAdminNotes] = useState("")
  const [autoApprove, setAutoApprove] = useState(true)

  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [coverCropFile, setCoverCropFile] = useState<File | null>(null)
  const [largeFile, setLargeFile] = useState<File | null>(null)
  const [largePreview, setLargePreview] = useState<string | null>(null)

  const coverInputRef = useRef<HTMLInputElement>(null)
  const largeInputRef = useRef<HTMLInputElement>(null)
  const [saving, setSaving] = useState(false)

  const loadPlans = useCallback(async () => {
    try {
      const list = await getGuestAdPlans(false)
      setPlans(list)
      if (list.length > 0) {
        const def = list.find((p) => p.is_default) || list[0]
        setSelectedPlanId(def.id)
        setCustomAmount(String(def.price))
        setEndDate(calculateEndFromPlan(todayIso(), def))
      }
    } catch {
      setPlans([])
    }
  }, [])

  useEffect(() => {
    if (open) {
      setPersonName("")
      setMobileNumber("")
      setTitle("")
      const t = todayIso()
      setStartDate(t)
      setEndDate(t)
      setPaymentMethod("CASH")
      setTransactionId("")
      setAdminNotes("")
      setAutoApprove(true)
      setCoverFile(null)
      setCoverPreview(null)
      setLargeFile(null)
      setLargePreview(null)
      void loadPlans()
    }
  }, [open, loadPlans])

  const selectedPlan = plans.find((p) => p.id === selectedPlanId)

  const handlePlanSelect = (planId: string) => {
    setSelectedPlanId(planId)
    const p = plans.find((x) => x.id === planId)
    if (p) {
      setCustomAmount(String(p.price))
      setEndDate(calculateEndFromPlan(startDate, p))
    }
  }

  const handleStartChange = (nextStart: string) => {
    setStartDate(nextStart)
    if (selectedPlan) {
      setEndDate(calculateEndFromPlan(nextStart, selectedPlan))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!personName.trim() || !mobileNumber.trim() || !title.trim()) {
      toast.error("Guest Name, Mobile Number, and Ad Title are required.")
      return
    }
    const amtNum = Number(customAmount)
    if (paymentMethod !== "WAIVED" && (!Number.isFinite(amtNum) || amtNum <= 0)) {
      toast.error("Enter a valid payment amount greater than zero.")
      return
    }

    setSaving(true)
    try {
      const form = new FormData()
      form.append("person_name", personName.trim())
      form.append("mobile_number", mobileNumber.trim())
      form.append("title", title.trim())
      form.append("start_date", startDate)
      form.append("end_date", endDate)
      if (selectedPlanId) form.append("guest_plan_id", selectedPlanId)
      if (paymentMethod !== "WAIVED") form.append("custom_amount", String(amtNum))
      form.append("payment_method", paymentMethod)
      if (transactionId.trim()) form.append("transaction_id", transactionId.trim())
      if (adminNotes.trim()) form.append("admin_notes", adminNotes.trim())
      form.append("auto_approve", String(paymentMethod === "PENDING" ? false : autoApprove))
      if (coverFile) form.append("cover_image", coverFile)
      if (largeFile) form.append("large_image", largeFile)

      const created = await createManualGuestAd(form)
      toast.success(`Guest advertisement "${created.title}" created!`)
      onCreated(created)
      onOpenChange(false)
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not create guest advertisement."))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Manual Guest Advertisement</DialogTitle>
          <DialogDescription>
            Create a Guest Advertisement manually with flexible pricing (adjust amount up or down),
            offline/online payment recording, and cover/large images.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Guest Name" required>
              <Input
                placeholder="Full name"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
              />
            </FormField>
            <FormField label="Mobile Number" required>
              <Input
                placeholder="10-digit mobile number"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Advertisement Title" required>
            <Input
              placeholder="e.g. Arihant Electronics Grand Sale"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Guest Plan">
              <select
                value={selectedPlanId}
                onChange={(e) => handlePlanSelect(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Custom Plan (Manual)</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} — {formatCurrency(Number(p.price))}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              label="Final Amount (₹)"
              hint="You can manually adjust this amount up or down"
            >
              <Input
                type="number"
                min={1}
                step="0.01"
                disabled={paymentMethod === "WAIVED"}
                value={paymentMethod === "WAIVED" ? "0" : customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                className="font-mono font-semibold"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Start Date" required>
              <DateInput value={startDate} onChange={handleStartChange} />
            </FormField>
            <FormField label="End Date (Auto / Editable)" required>
              <DateInput value={endDate} onChange={setEndDate} />
            </FormField>
          </div>

          {/* Payment Method & Notes */}
          <div className="rounded-xl border border-border bg-muted/30 p-3.5 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-xs font-medium">Payment Mode</Label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="mt-1 flex h-9 w-full rounded-md border border-input bg-background px-3 text-xs font-medium"
                >
                  <option value="CASH">Cash (Paid)</option>
                  <option value="UPI">UPI (Paid)</option>
                  <option value="BANK_TRANSFER">Bank Transfer / NEFT (Paid)</option>
                  <option value="CHEQUE">Cheque (Paid)</option>
                  <option value="WAIVED">Waived (Free)</option>
                  <option value="PENDING">Pending (Collect Later)</option>
                </select>
              </div>
              <div>
                <Label className="text-xs font-medium">Transaction / Reference ID</Label>
                <Input
                  placeholder="Optional UTR / Receipt / Cash Ref"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  disabled={paymentMethod === "WAIVED" || paymentMethod === "PENDING"}
                  className="mt-1 h-9 text-xs"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-medium">Admin Notes (Optional)</Label>
              <Textarea
                rows={2}
                placeholder="Reason for manual discount/adjustment or verification notes..."
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                className="mt-1 text-xs bg-background"
              />
            </div>

            {paymentMethod !== "PENDING" && (
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <Switch checked={autoApprove} onCheckedChange={setAutoApprove} />
                Approve & activate immediately after creating
              </label>
            )}
          </div>

          {/* Cover & Large Image Uploaders */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Cover Image (1200 × 628, max 2MB)</Label>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) setCoverCropFile(file)
                  e.target.value = ""
                }}
              />
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => coverInputRef.current?.click()}
                  className="gap-1.5 text-xs"
                >
                  <ImageIcon className="size-3.5" />
                  {coverPreview ? "Replace Cover" : "Upload Cover"}
                </Button>
                {coverPreview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="text-destructive"
                    onClick={() => {
                      setCoverFile(null)
                      setCoverPreview(null)
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
              {coverPreview && (
                <img
                  src={coverPreview}
                  alt="Cover preview"
                  className="h-24 w-full rounded-lg border object-cover"
                />
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Large Image (Detail view, max 5MB)</Label>
              <input
                ref={largeInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) {
                    setLargeFile(file)
                    setLargePreview(URL.createObjectURL(file))
                  }
                  e.target.value = ""
                }}
              />
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => largeInputRef.current?.click()}
                  className="gap-1.5 text-xs"
                >
                  <ImageIcon className="size-3.5" />
                  {largePreview ? "Replace Large" : "Upload Large"}
                </Button>
                {largePreview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="text-destructive"
                    onClick={() => {
                      setLargeFile(null)
                      setLargePreview(null)
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
              {largePreview && (
                <img
                  src={largePreview}
                  alt="Large preview"
                  className="h-24 w-full rounded-lg border object-contain bg-muted/20"
                />
              )}
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="gap-1.5">
              {saving && <Loader2 className="size-4 animate-spin" />}
              Create Guest Ad
            </Button>
          </DialogFooter>
        </form>

        <PhotoCropDialog
          open={Boolean(coverCropFile)}
          file={coverCropFile}
          title="Crop Cover Banner (1200 × 628)"
          aspect={1200 / 628}
          outputWidth={1200}
          outputHeight={628}
          onOpenChange={(openState) => {
            if (!openState) setCoverCropFile(null)
          }}
          onCropped={(cropped) => {
            setCoverFile(cropped)
            setCoverPreview(URL.createObjectURL(cropped))
            setCoverCropFile(null)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

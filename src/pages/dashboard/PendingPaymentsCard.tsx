import { Link } from "react-router-dom"
import { ArrowRight, CheckCircle2, Clock, CreditCard } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { formatCurrency, initials } from "@/lib/format"
import type { DashboardPendingPayments } from "@/services/api/dashboard"

interface PendingPaymentsCardProps {
  data: DashboardPendingPayments | null
  loading: boolean
}

const PREVIEW_LIMIT = 4

export function PendingPaymentsCard({ data, loading }: PendingPaymentsCardProps) {
  const pendingCount = data?.pendingCount ?? 0
  const totalDue = data?.totalDue ?? 0
  const previewItems = (data?.items ?? []).slice(0, PREVIEW_LIMIT)

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E8DFD1] bg-white shadow-[0_2px_10px_rgba(43,30,22,0.03)]">
      {/* Dark Brown Header matching sidebar & theme */}
      <div className="flex shrink-0 items-center justify-between bg-[#2B1E16] px-5 py-3.5 text-white">
        <div className="flex items-center gap-2">
          <CreditCard className="size-4 text-[#C5A059]" />
          <h2 className="font-serif-display text-sm sm:text-base font-bold tracking-tight">
            Pending Payments
          </h2>
          {!loading && pendingCount > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E53935] px-1.5 text-[11px] font-bold text-white">
              {pendingCount}
            </span>
          )}
        </div>

        <Link
          to="/admin/payments"
          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 hover:text-amber-300 hover:underline"
        >
          View All <ArrowRight className="size-3.5" />
        </Link>
      </div>

      <div className="flex flex-1 flex-col space-y-3.5 p-4 sm:p-5">
        {loading && !data ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-16 rounded-xl bg-slate-100" />
            <div className="h-10 rounded-lg bg-slate-100" />
            <div className="h-10 rounded-lg bg-slate-100" />
            <div className="h-10 rounded-lg bg-slate-100" />
          </div>
        ) : (
          <>
            {/* Summary Strip */}
            <div className="grid grid-cols-2 items-center divide-x divide-[#E8DFD1] rounded-xl border border-[#E8DFD1] bg-[#FAF6EE] px-3 py-3">
              <div className="flex items-center gap-2.5 pr-3">
                <span className="text-2xl font-bold leading-none text-[#E53935]">
                  {pendingCount}
                </span>
                <span className="text-[11px] font-semibold leading-tight text-[#2B1E16]">
                  Groups with
                  <br />
                  Pending Payments
                </span>
              </div>
              <div className="pl-3 text-right">
                <p className="text-[11px] font-semibold text-[#7C6C5E]">Total Due</p>
                <p className="text-lg sm:text-xl font-bold leading-tight text-[#E53935]">
                  {formatCurrency(totalDue)}
                </p>
              </div>
            </div>

            {/* Pending Groups List */}
            {previewItems.length > 0 ? (
              <div className="divide-y divide-[#F4EFE8]">
                {previewItems.map((item) => (
                  <Link
                    key={item.groupId}
                    to={`/admin/payments/pay/${item.groupId}`}
                    className="flex items-center justify-between gap-2.5 py-2.5 px-1.5 -mx-1.5 rounded-lg transition-colors hover:bg-[#FAF8F5]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar className="size-7 shrink-0 border border-[#E8DFD1] bg-[#FAF6EE] text-[10px] font-semibold text-[#8C6D46]">
                        {item.logoUrl && (
                          <AvatarImage src={item.logoUrl} alt={item.groupName} className="object-cover" />
                        )}
                        <AvatarFallback className="bg-[#FAF6EE] text-[#8C6D46]">
                          {initials(item.groupName || "G")}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate text-xs font-medium text-[#2B1E16]">
                        {item.groupName}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-xs font-bold text-[#2B1E16]">
                        {formatCurrency(item.pendingAmount)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        <Clock className="size-2.5" />
                        Due
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center gap-2 py-5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="size-4" />
                <span>All group payments are up to date</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

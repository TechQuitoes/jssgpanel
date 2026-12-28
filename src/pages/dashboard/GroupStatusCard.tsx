import { Link } from "react-router-dom"
import { ArrowRight, Building2 } from "lucide-react"
import { Cell, Pie, PieChart } from "recharts"
import type { DashboardGroupSummary } from "@/services/api/dashboard"

interface GroupStatusCardProps {
  data: DashboardGroupSummary | null
  loading: boolean
}

const ACTIVE_COLOR = "#15803D"
const INACTIVE_COLOR = "#9CA3AF"
const EMPTY_COLOR = "#ECE5D8"

export function GroupStatusCard({ data, loading }: GroupStatusCardProps) {
  const total = data?.total ?? 0
  const active = data?.active ?? 0
  const inactive = data?.inactive ?? 0

  const activePct = total > 0 ? Math.round((active / total) * 100) : 0
  const inactivePct = total > 0 ? 100 - activePct : 0

  const chartData =
    total > 0
      ? [
          { name: "Active", value: active, color: ACTIVE_COLOR },
          { name: "Inactive", value: inactive, color: INACTIVE_COLOR },
        ].filter((item) => item.value > 0)
      : [{ name: "Empty", value: 1, color: EMPTY_COLOR }]

  return (
    <div className="flex h-full flex-col rounded-2xl border border-[#E8DFD1] bg-white p-5 sm:p-6 shadow-[0_2px_10px_rgba(43,30,22,0.03)]">
      <div className="flex shrink-0 items-center justify-between pb-3 border-b border-[#F0EAE1]">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-lg bg-[#FAF6EE] text-[#8C6D46]">
            <Building2 className="size-4" />
          </div>
          <h2 className="font-serif-display text-base font-bold tracking-tight text-[#2B1E16]">
            Group Status
          </h2>
        </div>

        <Link
          to="/admin/groups"
          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 hover:underline"
        >
          View All <ArrowRight className="size-3.5" />
        </Link>
      </div>

      {loading && !data ? (
        <div className="flex flex-1 items-center gap-5 pt-5 animate-pulse">
          <div className="size-[124px] shrink-0 rounded-full border-[14px] border-slate-200" />
          <div className="flex-1 space-y-3">
            <div className="h-4 w-full rounded bg-slate-200" />
            <div className="h-4 w-full rounded bg-slate-200" />
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 pt-5 sm:flex-row lg:flex-col xl:flex-row xl:justify-between">
          {/* Donut Chart with Total Groups in center */}
          <div className="relative flex size-[124px] shrink-0 items-center justify-center">
            <PieChart width={124} height={124}>
              <Pie
                data={chartData}
                dataKey="value"
                cx="50%"
                cy="50%"
                innerRadius={41}
                outerRadius={56}
                paddingAngle={chartData.length > 1 ? 2 : 0}
                stroke="none"
                isAnimationActive={false}
              >
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
            </PieChart>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-lg font-bold leading-tight text-[#2B1E16]">{total}</span>
              <span className="text-[11px] font-medium text-[#7C6C5E]">Groups</span>
            </div>
          </div>

          {/* Active & Inactive Legend */}
          <div className="w-full flex-1 space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#F0EAE1] bg-[#FAF8F5] px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span className="size-2.5 shrink-0 rounded-full bg-[#15803D]" />
                <span className="text-xs font-medium text-[#2B1E16]">Active</span>
              </div>
              <div className="whitespace-nowrap text-xs font-semibold text-[#2B1E16]">
                {active}{" "}
                <span className="font-normal text-[#7C6C5E]">({activePct}%)</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#F0EAE1] bg-[#FAF8F5] px-3 py-2.5">
              <div className="flex items-center gap-2">
                <span className="size-2.5 shrink-0 rounded-full bg-[#9CA3AF]" />
                <span className="text-xs font-medium text-[#2B1E16]">Inactive</span>
              </div>
              <div className="whitespace-nowrap text-xs font-semibold text-[#2B1E16]">
                {inactive}{" "}
                <span className="font-normal text-[#7C6C5E]">({inactivePct}%)</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

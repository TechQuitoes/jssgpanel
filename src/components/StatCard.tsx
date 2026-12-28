import type { LucideIcon } from "lucide-react"

export interface StatCardProps {
  icon: LucideIcon
  value: string | number
  label: string
  trend?: string
  trendLabel?: string
  trendDirection?: "up" | "down"
  iconBg?: string
  iconColor?: string
}

export function StatCard({
  icon: Icon,
  value,
  label,
  trend,
  trendLabel = "vs. last month",
  trendDirection = "up",
  iconBg = "bg-indigo-100/80",
  iconColor = "text-indigo-600",
}: StatCardProps) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-[#E8DFD1] bg-white p-3.5 shadow-[0_2px_8px_rgba(43,30,22,0.03)] transition-all hover:shadow-[0_4px_16px_rgba(43,30,22,0.06)] text-left sm:gap-4 sm:p-5">
      {/* Circular Icon */}
      <div
        className={`flex size-10 sm:size-14 shrink-0 items-center justify-center rounded-full ${iconBg} ${iconColor}`}
      >
        <Icon className="size-5 sm:size-6" strokeWidth={2.2} />
      </div>

      {/* Text Content */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11px] sm:text-[13px] font-medium text-[#5C4535]">
          {label}
        </p>

        <p className="mt-0.5 truncate text-lg sm:text-2xl font-extrabold tracking-tight text-[#2B1E16]">
          {value}
        </p>

        {trend && (
          <div className="mt-1 flex items-center gap-1 text-[10px] sm:gap-1.5 sm:text-[11px]">
            <span
              className={`flex items-center gap-0.5 font-semibold ${
                trendDirection === "down" ? "text-rose-600" : "text-emerald-600"
              }`}
            >
              <span>{trendDirection === "down" ? "↓" : "↑"}</span> {trend}
            </span>
            <span className="truncate text-[#8C7A6B]">{trendLabel}</span>
          </div>
        )}
      </div>
    </div>
  )
}

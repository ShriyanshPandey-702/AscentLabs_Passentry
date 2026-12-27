import { useState } from "react";
import { formatFillPercent, getFillRatio } from "../../utils/format.js";

function formatAxisTick(value, formatTick) {
  if (formatTick) return formatTick(value);
  if (value >= 100000) return `${(value / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(Math.round(value));
}

/**
 * Daily Performance Vertical Bar Chart.
 * Renders a chronological daily bar series with real Y-axis ticks, X-axis dates,
 * zero-activity baseline markers, and hover inspection — never drawing synthetic triangles.
 */
export function DailyPerformanceChart({
  data = [],
  valueKey = "revenue",
  formatValue = (v) => String(v),
  formatAxis,
  summaryValue = 0,
  summarySubtitle = "",
  getPointSubtitle = (item) => item.fullLabel || item.label,
  accent = "#30D158",
  height = 200,
}) {
  const [hoverIdx, setHoverIdx] = useState(null);

  const hasAnyValue = data.some((d) => (Number(d[valueKey]) || 0) > 0);
  const activePoint = hoverIdx !== null && data[hoverIdx] ? data[hoverIdx] : null;

  const headlineValue = activePoint
    ? formatValue(Number(activePoint[valueKey]) || 0)
    : formatValue(summaryValue);

  const headlineSub = activePoint
    ? getPointSubtitle(activePoint)
    : summarySubtitle;

  if (!data || data.length === 0 || !hasAnyValue) {
    return (
      <div className="space-y-4">
        <div>
          <p className="text-3xl font-bold tracking-[-0.03em] text-white tabular-nums">
            {formatValue(summaryValue)}
          </p>
          <p className="text-xs text-[#8E8E93] mt-1">{summarySubtitle || "No activity recorded yet"}</p>
        </div>

        <div
          style={{ height }}
          className="flex flex-col items-center justify-center rounded-[16px] bg-white/[0.03] border border-white/[0.07] px-4 text-center"
        >
          <p className="text-xs font-medium text-[#A1A1A6]">No activity in this period</p>
          <p className="text-[11px] text-[#6E6E73] mt-1">
            Daily bars will appear automatically as reservations are recorded.
          </p>
        </div>
      </div>
    );
  }

  const maxVal = Math.max(...data.map((d) => Number(d[valueKey]) || 0), 1);
  // Pick crisp human Y-axis max ceiling
  const yTicks = [maxVal, maxVal / 2, 0];

  return (
    <div className="space-y-5">
      {/* Header Metric Readout */}
      <div className="flex items-start justify-between gap-4 min-h-[54px]">
        <div>
          <p className="text-3xl font-bold tracking-[-0.03em] text-white tabular-nums">
            {headlineValue}
          </p>
          <p className="text-xs text-[#A1A1A6] mt-1">{headlineSub}</p>
        </div>

        {activePoint && (
          <span className="shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full bg-white/10 text-[#E5E5EA] tabular-nums">
            {activePoint.label}
          </span>
        )}
      </div>

      {/* Bar Plot */}
      <div className="flex gap-3">
        {/* Y-Axis Scale */}
        <div
          style={{ height }}
          className="flex flex-col justify-between text-right pr-1 pb-6 select-none shrink-0"
        >
          {yTicks.map((tick, idx) => (
            <span key={idx} className="text-[10px] font-medium text-[#6E6E73] tabular-nums leading-none">
              {formatAxisTick(tick, formatAxis)}
            </span>
          ))}
        </div>

        {/* Bars + X-Axis */}
        <div className="relative flex-1 min-w-0" onMouseLeave={() => setHoverIdx(null)}>
          {/* Horizontal Reference Grid */}
          <div
            style={{ height: height - 24 }}
            className="relative flex items-end gap-2 sm:gap-3"
          >
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              <div className="border-b border-dashed border-white/[0.08]" />
              <div className="border-b border-dashed border-white/[0.08]" />
              <div className="border-b border-white/[0.14]" />
            </div>

            {data.map((item, idx) => {
              const val = Number(item[valueKey]) || 0;
              const pctHeight = val > 0 ? Math.max(8, (val / maxVal) * 100) : 0;
              const isHovered = hoverIdx === idx;
              const isDimmed = hoverIdx !== null && !isHovered;

              return (
                <button
                  key={item.key || item.label}
                  type="button"
                  onMouseEnter={() => setHoverIdx(idx)}
                  onFocus={() => setHoverIdx(idx)}
                  aria-label={`${item.fullLabel || item.label}: ${formatValue(val)}`}
                  className="relative z-10 flex-1 h-full flex flex-col justify-end items-center group focus:outline-none cursor-pointer"
                >
                  <div className="w-full max-w-[34px] h-full flex items-end justify-center">
                    {val > 0 ? (
                      <div
                        style={{
                          height: `${pctHeight}%`,
                          background: `linear-gradient(180deg, ${accent} 0%, ${accent}BB 100%)`,
                          opacity: isDimmed ? 0.38 : 1,
                        }}
                        className="w-full rounded-t-[6px] rounded-b-[2px] transition-opacity duration-150"
                      />
                    ) : (
                      <div
                        style={{ opacity: isHovered ? 0.65 : 0.25 }}
                        className="w-full h-[2px] rounded-full bg-white/40 transition-opacity duration-200"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* X-Axis Date Labels */}
          <div className="mt-2 flex items-center gap-2 sm:gap-3">
            {data.map((item, idx) => {
              // If 14 days, only show alternate labels to avoid crowding unless hovered
              const hideEven = data.length > 9 && idx % 2 === 1 && hoverIdx !== idx;
              const isActive = hoverIdx === idx || (hoverIdx === null && (Number(item[valueKey]) || 0) > 0);
              return (
                <div key={item.key || item.label} className="flex-1 text-center min-w-0">
                  <span
                    className={`block text-[10px] truncate tabular-nums transition-colors ${
                      hideEven
                        ? "opacity-0"
                        : isActive
                        ? "text-[#E5E5EA] font-medium"
                        : "text-[#6E6E73]"
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Horizontal Event Capacity Breakdown.
 * Replaces nonsensical line charts across discrete events with proportional occupancy bars
 * and exact percentage formatting.
 */
export function EventCapacityChart({
  events = [],
  totalBooked = 0,
  totalCapacity = 0,
}) {
  const [hoverId, setHoverId] = useState(null);
  const hovered = hoverId ? events.find((e) => e._id === hoverId) : null;

  const headlinePercent = hovered
    ? formatFillPercent(hovered.bookedCount, hovered.totalCapacity)
    : formatFillPercent(totalBooked, totalCapacity);

  const headlineSub = hovered
    ? `${hovered.title} · ${(hovered.bookedCount || 0).toLocaleString("en-IN")} of ${(hovered.totalCapacity || 0).toLocaleString("en-IN")} seats booked · ${Math.max(0, (hovered.totalCapacity || 0) - (hovered.bookedCount || 0)).toLocaleString("en-IN")} left`
    : `${totalBooked.toLocaleString("en-IN")} of ${totalCapacity.toLocaleString("en-IN")} total seats booked across ${events.length} event${events.length === 1 ? "" : "s"}`;

  if (!events || events.length === 0) {
    return (
      <div className="space-y-4">
        <div>
          <p className="text-3xl font-bold tracking-[-0.03em] text-white tabular-nums">0%</p>
          <p className="text-xs text-[#8E8E93] mt-1">No events created yet</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="min-h-[54px]">
        <p className="text-3xl font-bold tracking-[-0.03em] text-white tabular-nums">
          {headlinePercent} <span className="text-lg font-medium text-[#A1A1A6]">filled</span>
        </p>
        <p className="text-xs text-[#A1A1A6] mt-1 truncate">{headlineSub}</p>
      </div>

      <div
        className="space-y-3 max-h-[200px] overflow-y-auto pr-1"
        onMouseLeave={() => setHoverId(null)}
      >
        {events.map((ev) => {
          const booked = ev.bookedCount || 0;
          const cap = ev.totalCapacity || 0;
          const ratio = getFillRatio(booked, cap);
          const pctLabel = formatFillPercent(booked, cap);
          const isCancelled = ev.status === "cancelled";
          const isHovered = hoverId === ev._id;
          const isDimmed = hoverId !== null && !isHovered;

          return (
            <div
              key={ev._id}
              onMouseEnter={() => setHoverId(ev._id)}
              className={`rounded-[12px] px-2.5 py-2 -mx-2.5 transition-all duration-150 ${
                isHovered ? "bg-white/[0.06]" : ""
              } ${isDimmed ? "opacity-55" : "opacity-100"}`}
            >
              <div className="flex items-center justify-between gap-3 text-xs mb-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                      ev.status === "published"
                        ? "bg-[#30D158]"
                        : ev.status === "cancelled"
                        ? "bg-[#FF453A]"
                        : ev.status === "completed"
                        ? "bg-[#0A84FF]"
                        : "bg-[#8E8E93]"
                    }`}
                  />
                  <span className="font-medium text-white truncate">{ev.title}</span>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                  <span className="text-[11px] text-[#8E8E93]">
                    {booked.toLocaleString("en-IN")} / {cap.toLocaleString("en-IN")}
                  </span>
                  <span
                    className={`min-w-[44px] text-right font-semibold ${
                      isCancelled
                        ? "text-[#FF453A]"
                        : booked > 0
                        ? "text-[#BF5AF2]"
                        : "text-[#8E8E93]"
                    }`}
                  >
                    {pctLabel}
                  </span>
                </div>
              </div>

              <div className="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden">
                {booked > 0 && (
                  <div
                    style={{
                      width: `${ratio}%`,
                      minWidth: "6px",
                    }}
                    className={`h-full rounded-full transition-all duration-300 ${
                      isCancelled ? "bg-[#FF453A]/70" : "bg-[#BF5AF2]"
                    }`}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

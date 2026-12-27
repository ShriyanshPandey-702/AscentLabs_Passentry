import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, Ticket, PlusCircle, CheckCircle2, Users, ArrowUpRight } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout.jsx";
import { eventService } from "../../services/event.service.js";
import { bookingService } from "../../services/booking.service.js";
import {
  formatEventDate,
  formatEventDateTime,
  formatPriceFromPaise,
  formatFillPercent,
  getFillRatio,
} from "../../utils/format.js";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageSkeleton } from "../../components/ui/Skeleton.jsx";
import { DailyPerformanceChart, EventCapacityChart } from "../../components/admin/StocksChart.jsx";

function toLocalDayKey(dateInput) {
  const d = new Date(dateInput);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildDailySeries(bookings) {
  // Only count active seat reservations (confirmed + pending) for ticket demand,
  // and confirmed bookings for recognized revenue.
  const active = bookings.filter((b) => b.status === "confirmed" || b.status === "pending");
  const bucketMap = new Map();

  active.forEach((b) => {
    const qty = Number(b.quantity) || 0;
    const bookingDayKey = toLocalDayKey(b.createdAt);
    const ticketCurr = bucketMap.get(bookingDayKey) || {
      key: bookingDayKey,
      revenue: 0,
      tickets: 0,
      confirmedTickets: 0,
      pendingTickets: 0,
      confirmedCount: 0,
    };
    ticketCurr.tickets += qty;
    if (b.status === "confirmed") {
      ticketCurr.confirmedTickets += qty;
    } else if (b.status === "pending") {
      ticketCurr.pendingTickets += qty;
    }
    bucketMap.set(bookingDayKey, ticketCurr);

    if (b.status === "confirmed") {
      const revDayKey = toLocalDayKey(b.confirmedAt || b.createdAt);
      const revCurr = bucketMap.get(revDayKey) || {
        key: revDayKey,
        revenue: 0,
        tickets: 0,
        confirmedTickets: 0,
        pendingTickets: 0,
        confirmedCount: 0,
      };
      revCurr.revenue += Number(b.finalAmount) || 0;
      revCurr.confirmedCount += 1;
      bucketMap.set(revDayKey, revCurr);
    }
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dayTimestamps = Array.from(bucketMap.keys()).map((k) => new Date(`${k}T00:00:00`).getTime());
  const latestDataMs = dayTimestamps.length > 0 ? Math.max(...dayTimestamps) : today.getTime();
  const earliestDataMs = dayTimestamps.length > 0 ? Math.min(...dayTimestamps) : today.getTime();

  // Anchor timeline end to today (or latest data day if clock skew), and decide 7 vs 14 days cleanly
  const hasRecent14 = dayTimestamps.some((ms) => ms >= today.getTime() - 13 * 86400000);
  const endDate = hasRecent14 || dayTimestamps.length === 0 ? new Date(Math.max(today.getTime(), latestDataMs)) : new Date(latestDataMs);
  endDate.setHours(0, 0, 0, 0);

  const spanDays = Math.round((endDate.getTime() - earliestDataMs) / 86400000) + 1;
  const windowDays = spanDays > 7 ? Math.min(14, spanDays) : 7;

  const series = [];
  for (let i = windowDays - 1; i >= 0; i--) {
    const d = new Date(endDate);
    d.setDate(endDate.getDate() - i);
    const key = toLocalDayKey(d);
    const found = bucketMap.get(key);
    series.push({
      key,
      label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      fullLabel: d.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
      }),
      revenue: found?.revenue || 0,
      tickets: found?.tickets || 0,
      confirmedTickets: found?.confirmedTickets || 0,
      pendingTickets: found?.pendingTickets || 0,
      confirmedCount: found?.confirmedCount || 0,
    });
  }

  return { series, windowDays };
}

export default function AdminDashboardPage() {
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [totalBookings, setTotalBookings] = useState(0);
  const [chartMode, setChartMode] = useState("revenue");
  const [selectedRecentEventId, setSelectedRecentEventId] = useState("");
  const [eventRecentState, setEventRecentState] = useState({
    eventId: "",
    bookings: [],
    total: 0,
    loading: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    setLoading(true);
    setError("");
    try {
      const [evRes, bkRes] = await Promise.all([
        eventService.getAdminEvents(),
        bookingService.getAllBookings({ page: 1, limit: 100 }),
      ]);
      setEvents(evRes.data || []);
      setBookings(bkRes.data?.bookings || []);
      setTotalBookings(bkRes.data?.pagination?.totalBookings || 0);
    } catch (err) {
      setError(err.message || "Unable to load dashboard metrics.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  useEffect(() => {
    if (!selectedRecentEventId) return;
    let active = true;
    const instantMatches = bookings
      .filter((b) => (b.event?._id || b.event) === selectedRecentEventId)
      .slice(0, 6);

    setEventRecentState({
      eventId: selectedRecentEventId,
      bookings: instantMatches,
      total: instantMatches.length,
      loading: true,
    });

    bookingService
      .getEventBookings(selectedRecentEventId, { page: 1, limit: 6 })
      .then((res) => {
        if (!active) return;
        setEventRecentState({
          eventId: selectedRecentEventId,
          bookings: res.data?.bookings || [],
          total: res.data?.pagination?.totalBookings || 0,
          loading: false,
        });
      })
      .catch(() => {
        if (!active) return;
        setEventRecentState((prev) =>
          prev.eventId === selectedRecentEventId ? { ...prev, loading: false } : prev
        );
      });

    return () => {
      active = false;
    };
  }, [selectedRecentEventId, bookings]);

  const selectedRecentEvent = useMemo(
    () => events.find((e) => e._id === selectedRecentEventId) || null,
    [events, selectedRecentEventId]
  );

  const displayedRecentBookings = useMemo(() => {
    if (!selectedRecentEventId) return bookings.slice(0, 6);
    if (eventRecentState.eventId === selectedRecentEventId) {
      return eventRecentState.bookings;
    }
    return bookings
      .filter((b) => (b.event?._id || b.event) === selectedRecentEventId)
      .slice(0, 6);
  }, [selectedRecentEventId, bookings, eventRecentState]);

  const stats = useMemo(() => {
    const published = events.filter((e) => e.status === "published").length;
    const totalCapacity = events.reduce((acc, e) => acc + (e.totalCapacity || 0), 0);
    const totalBooked = events.reduce((acc, e) => acc + (e.bookedCount || 0), 0);
    const fillRateText = formatFillPercent(totalBooked, totalCapacity);

    const confirmed = bookings.filter((b) => b.status === "confirmed");
    const pending = bookings.filter((b) => b.status === "pending");
    const confirmedRevenuePaise = confirmed.reduce((acc, b) => acc + (b.finalAmount || 0), 0);
    const confirmedTicketsTotal = confirmed.reduce((acc, b) => acc + (b.quantity || 0), 0);

    const { series: dailySeries, windowDays } = buildDailySeries(bookings);
    const windowRevenue = dailySeries.reduce((acc, d) => acc + d.revenue, 0);
    const windowTickets = dailySeries.reduce((acc, d) => acc + d.tickets, 0);
    const windowConfirmedTickets = dailySeries.reduce((acc, d) => acc + d.confirmedTickets, 0);
    const windowPendingTickets = dailySeries.reduce((acc, d) => acc + d.pendingTickets, 0);

    const orderedEventsForFill = [...events].sort((a, b) => {
      const ratioDiff =
        getFillRatio(b.bookedCount, b.totalCapacity) -
        getFillRatio(a.bookedCount, a.totalCapacity);
      if (ratioDiff !== 0) return ratioDiff;
      return (b.bookedCount || 0) - (a.bookedCount || 0);
    });

    return {
      published,
      totalCapacity,
      totalBooked,
      fillRateText,
      confirmedCount: confirmed.length,
      pendingCount: pending.length,
      confirmedTicketsTotal,
      confirmedRevenuePaise,
      dailySeries,
      windowDays,
      windowRevenue,
      windowTickets,
      windowConfirmedTickets,
      windowPendingTickets,
      orderedEventsForFill,
      isTruncated: totalBookings > bookings.length,
    };
  }, [events, bookings, totalBookings]);

  return (
    <AdminLayout
      title="Dashboard"
      subtitle="Live performance across your events and verified bookings"
      actions={
        <Link to="/admin/events/new">
          <Button size="sm">
            <PlusCircle className="h-4 w-4" />
            Create event
          </Button>
        </Link>
      }
    >
      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={loadDashboard} />
      ) : (
        <div className="space-y-8">
          {/* Performance + Inventory Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Dark Performance Chart Card */}
              <div className="lg:col-span-7 rounded-[26px] bg-[#141417] text-white p-6 sm:p-8 border border-white/10 shadow-[0_8px_24px_rgba(0,0,0,0.12)] flex flex-col justify-between gap-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E8E93]">
                      Analytics Overview
                    </p>
                    <h2 className="text-lg font-bold tracking-tight mt-0.5">
                      Organizer Performance
                    </h2>
                  </div>

                  {/* Clean Segmented Control (zero accidental blue focus outline on click) */}
                  <div className="inline-flex rounded-full bg-white/[0.08] p-1 border border-white/10">
                    {[
                      { id: "revenue", label: "Revenue" },
                      { id: "tickets", label: "Tickets" },
                      { id: "capacity", label: "Fill %" },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setChartMode(tab.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2997FF] ${
                          chartMode === tab.id
                            ? "bg-white text-[#1D1D1F] shadow-sm"
                            : "text-[#A1A1A6] hover:text-white"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {chartMode === "revenue" && (
                  <DailyPerformanceChart
                    data={stats.dailySeries}
                    valueKey="revenue"
                    formatValue={(v) => formatPriceFromPaise(v)}
                    formatAxis={(v) =>
                      v === 0 ? "₹0" : `₹${v >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, "")}k` : Math.round(v)}`
                    }
                    summaryValue={stats.windowRevenue}
                    summarySubtitle={`Confirmed revenue · Last ${stats.windowDays} days`}
                    getPointSubtitle={(item) =>
                      item.confirmedCount > 0
                        ? `${item.fullLabel} · ${item.confirmedCount} paid booking${item.confirmedCount === 1 ? "" : "s"}`
                        : `${item.fullLabel} · No paid bookings`
                    }
                    accent="#30D158"
                  />
                )}

                {chartMode === "tickets" && (
                  <DailyPerformanceChart
                    data={stats.dailySeries}
                    valueKey="tickets"
                    formatValue={(v) => `${v} seat${v === 1 ? "" : "s"}`}
                    formatAxis={(v) => (Number.isInteger(v) ? String(v) : "")}
                    summaryValue={stats.windowTickets}
                    summarySubtitle={
                      stats.windowTickets > 0
                        ? `${stats.windowConfirmedTickets} confirmed · ${stats.windowPendingTickets} pending · Last ${stats.windowDays} days`
                        : `Active reservations · Last ${stats.windowDays} days`
                    }
                    getPointSubtitle={(item) =>
                      item.tickets > 0
                        ? `${item.fullLabel} · ${item.confirmedTickets} confirmed, ${item.pendingTickets} pending`
                        : `${item.fullLabel} · No active bookings`
                    }
                    accent="#0A84FF"
                  />
                )}

                {chartMode === "capacity" && (
                  <EventCapacityChart
                    events={stats.orderedEventsForFill}
                    totalBooked={stats.totalBooked}
                    totalCapacity={stats.totalCapacity}
                  />
                )}
              </div>

              {/* Right: Clean Event Capacity & Demand Watchlist (no fake slopes / no misleading 0% arrows) */}
              <div className="lg:col-span-5 rounded-[26px] bg-[#1D1D1F] text-white p-6 border border-white/10 shadow-[0_8px_24px_rgba(0,0,0,0.12)] flex flex-col justify-between">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E8E93]">
                      Event Inventory
                    </p>
                    <h2 className="text-base font-bold mt-0.5">Capacity &amp; Demand</h2>
                  </div>
                  <Link
                    to="/admin/events"
                    className="text-xs font-medium text-[#2997FF] hover:underline inline-flex items-center gap-0.5"
                  >
                    Manage
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {events.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-10 text-xs text-[#A1A1A6]">
                    <p>No events created yet.</p>
                    <Link to="/admin/events/new" className="text-[#2997FF] mt-2 hover:underline">
                      Create your first event
                    </Link>
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.08]">
                    {events.slice(0, 5).map((ev) => {
                      const booked = ev.bookedCount || 0;
                      const cap = ev.totalCapacity || 0;
                      const remaining = Math.max(0, cap - booked);
                      const ratio = getFillRatio(booked, cap);
                      const pctLabel = formatFillPercent(booked, cap);
                      const isCancelled = ev.status === "cancelled";

                      return (
                        <Link
                          key={ev._id}
                          to={`/admin/events/${ev._id}/edit`}
                          className="block py-3.5 hover:bg-white/[0.04] -mx-2.5 px-2.5 rounded-[12px] transition-colors"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`h-2 w-2 rounded-full shrink-0 ${
                                  ev.status === "published"
                                    ? "bg-[#30D158]"
                                    : isCancelled
                                    ? "bg-[#FF453A]"
                                    : ev.status === "completed"
                                    ? "bg-[#0A84FF]"
                                    : "bg-[#8E8E93]"
                                }`}
                                title={ev.status}
                              />
                              <p className="text-sm font-semibold truncate text-white">{ev.title}</p>
                            </div>

                            <span
                              className={`shrink-0 px-2 py-0.5 rounded-[7px] text-[11px] font-semibold tabular-nums ${
                                isCancelled
                                  ? "bg-[#FF453A]/16 text-[#FF453A]"
                                  : booked > 0
                                  ? "bg-[#30D158]/16 text-[#30D158]"
                                  : "bg-white/[0.07] text-[#8E8E93]"
                              }`}
                            >
                              {isCancelled
                                ? "Cancelled"
                                : cap > 0 && booked >= cap
                                ? "Sold out"
                                : pctLabel}
                            </span>
                          </div>

                          {/* Proportional capacity bar */}
                          <div className="mt-2 h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                            {booked > 0 && (
                              <div
                                style={{
                                  width: `${ratio}%`,
                                  minWidth: "4px",
                                }}
                                className={`h-full rounded-full ${
                                  isCancelled ? "bg-[#FF453A]/70" : "bg-[#30D158]"
                                }`}
                              />
                            )}
                          </div>

                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[#8E8E93] tabular-nums">
                            <span className="truncate">
                              {ev.location?.city || "TBA"} · {booked.toLocaleString("en-IN")}/{cap.toLocaleString("en-IN")} seats
                            </span>
                            <span className="shrink-0">
                              {formatPriceFromPaise(ev.ticketPrice)} · {remaining.toLocaleString("en-IN")} left
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
          </div>

          {/* KPI Bento Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="admin-panel rounded-[22px] p-5">
              <div className="flex items-center justify-between text-[#6E6E73] text-xs font-medium">
                <span>Total Events</span>
                <Calendar className="h-4 w-4 text-[#0071E3]" />
              </div>
              <div className="mt-3 flex items-end justify-between">
                <p className="text-3xl font-bold tracking-[-0.025em] text-[#1D1D1F] tabular-nums">
                  {events.length}
                </p>
                <span className="text-xs font-medium text-[#00802B]">{stats.published} live</span>
              </div>
            </div>

            <div className="admin-panel rounded-[22px] p-5">
              <div className="flex items-center justify-between text-[#6E6E73] text-xs font-medium">
                <span>Confirmed Revenue</span>
                <CheckCircle2 className="h-4 w-4 text-[#00802B]" />
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <p className="text-3xl font-bold tracking-[-0.025em] text-[#1D1D1F] tabular-nums">
                  {formatPriceFromPaise(stats.confirmedRevenuePaise)}
                </p>
                <span className="text-xs text-[#6E6E73] tabular-nums">
                  {stats.confirmedTicketsTotal} paid seats
                </span>
              </div>
            </div>

            <div className="admin-panel rounded-[22px] p-5">
              <div className="flex items-center justify-between text-[#6E6E73] text-xs font-medium">
                <span>Total Bookings</span>
                <Ticket className="h-4 w-4 text-[#0071E3]" />
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <p className="text-3xl font-bold tracking-[-0.025em] text-[#1D1D1F] tabular-nums">
                  {totalBookings}
                </p>
                <span className="text-xs text-[#6E6E73] tabular-nums">
                  {stats.confirmedCount} paid · {stats.pendingCount} pending
                </span>
              </div>
            </div>

            <div className="admin-panel rounded-[22px] p-5">
              <div className="flex items-center justify-between text-[#6E6E73] text-xs font-medium">
                <span>Overall Fill Rate</span>
                <Users className="h-4 w-4 text-[#7C3AED]" />
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <p className="text-3xl font-bold tracking-[-0.025em] text-[#1D1D1F] tabular-nums">
                  {stats.fillRateText}
                </p>
                <span className="text-xs text-[#6E6E73] tabular-nums">
                  {stats.totalBooked.toLocaleString("en-IN")}/{stats.totalCapacity.toLocaleString("en-IN")} seats
                </span>
              </div>
            </div>
          </div>

          {stats.isTruncated && (
            <p className="text-[11px] text-[#6E6E73] -mt-4">
              * Revenue and daily booking charts summarize the latest 100 bookings.
            </p>
          )}

          {/* Recent Bookings Table (Event-wise filterable) */}
          <div className="admin-panel rounded-[22px] overflow-hidden">
            <div className="px-6 py-4 border-b border-black/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#1D1D1F]">Recent bookings</h2>
                <p className="text-xs text-[#6E6E73] mt-0.5">
                  {selectedRecentEvent
                    ? `Latest bookings for ${selectedRecentEvent.title}${
                        eventRecentState.eventId === selectedRecentEventId && !eventRecentState.loading
                          ? ` (${eventRecentState.total} total)`
                          : ""
                      }`
                    : "Latest reservations across all your events"}
                </p>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                {events.length > 6 && (
                  <select
                    aria-label="Filter recent bookings by event"
                    value={selectedRecentEventId}
                    onChange={(e) => setSelectedRecentEventId(e.target.value)}
                    className="px-3 py-1.5 rounded-full border border-black/12 text-xs font-medium text-[#1D1D1F] bg-[#F5F5F7] hover:bg-white focus:bg-white focus:outline-none focus:border-[#0071E3] max-w-[210px] cursor-pointer"
                  >
                    <option value="">All events</option>
                    {events.map((ev) => (
                      <option key={ev._id} value={ev._id}>
                        {ev.title}
                      </option>
                    ))}
                  </select>
                )}

                <Link
                  to={
                    selectedRecentEventId
                      ? `/admin/bookings?eventId=${selectedRecentEventId}`
                      : "/admin/bookings"
                  }
                  className="text-xs font-medium text-[#0071E3] hover:underline shrink-0"
                >
                  View all
                </Link>
              </div>
            </div>

            {events.length > 0 && (
              <div className="px-6 py-2.5 bg-[#FBFBFD] border-b border-black/6 flex items-center gap-1.5 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setSelectedRecentEventId("")}
                  className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] ${
                    selectedRecentEventId === ""
                      ? "bg-[#1D1D1F] text-white"
                      : "bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F]"
                  }`}
                >
                  All events
                </button>
                {(events.length > 6 ? events.slice(0, 6) : events).map((ev) => {
                  const active = selectedRecentEventId === ev._id;
                  return (
                    <button
                      key={ev._id}
                      type="button"
                      onClick={() => setSelectedRecentEventId(ev._id)}
                      className={`shrink-0 max-w-[180px] truncate px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] ${
                        active
                          ? "bg-[#1D1D1F] text-white"
                          : "bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F]"
                      }`}
                    >
                      {ev.title}
                    </button>
                  );
                })}
              </div>
            )}

            {selectedRecentEventId &&
            eventRecentState.eventId === selectedRecentEventId &&
            eventRecentState.loading &&
            displayedRecentBookings.length === 0 ? (
              <p className="p-6 text-sm text-[#6E6E73]">
                Loading bookings for {selectedRecentEvent?.title || "event"}...
              </p>
            ) : displayedRecentBookings.length === 0 ? (
              <p className="p-6 text-sm text-[#6E6E73]">
                {selectedRecentEvent
                  ? `No bookings recorded yet for "${selectedRecentEvent.title}".`
                  : "No bookings recorded yet."}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F5F5F7] text-[11px] text-[#6E6E73] uppercase">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Booking ID</th>
                      <th className="px-6 py-3 font-semibold">User</th>
                      <th className="px-6 py-3 font-semibold">Event</th>
                      <th className="px-6 py-3 font-semibold">Qty</th>
                      <th className="px-6 py-3 font-semibold">Amount</th>
                      <th className="px-6 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/6">
                    {displayedRecentBookings.map((b) => {
                      const evTitle = b.event?.title || selectedRecentEvent?.title || "—";
                      const evStart = b.event?.startDate || selectedRecentEvent?.startDate;
                      return (
                        <tr key={b._id} className="hover:bg-[#F5F5F7]/60 transition-colors">
                          <td className="px-6 py-3.5">
                            <div className="font-mono text-xs text-[#1D1D1F]">{b.bookingId}</div>
                            <div className="text-[11px] text-[#86868B] mt-0.5">
                              {formatEventDateTime(b.createdAt)}
                            </div>
                          </td>
                          <td className="px-6 py-3.5 text-[#1D1D1F]">
                            <div>{b.user?.name || "—"}</div>
                            <div className="text-xs text-[#6E6E73]">{b.user?.email}</div>
                          </td>
                          <td className="px-6 py-3.5 text-[#1D1D1F]">
                            <div>{evTitle}</div>
                            <div className="text-xs text-[#6E6E73]">{formatEventDate(evStart)}</div>
                          </td>
                          <td className="px-6 py-3.5 tabular-nums">{b.quantity}</td>
                          <td className="px-6 py-3.5 font-medium tabular-nums">
                            {formatPriceFromPaise(b.finalAmount)}
                          </td>
                          <td className="px-6 py-3.5">
                            <Badge status={b.status}>{b.status}</Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

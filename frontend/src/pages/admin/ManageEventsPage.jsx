import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  PlusCircle,
  Calendar,
  Pencil,
  Trash2,
  CheckCircle,
  XCircle,
  Flag,
  Search,
  LayoutGrid,
  List,
  MapPin,
  Ticket,
} from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout.jsx";
import { eventService } from "../../services/event.service.js";
import {
  formatEventDateTime,
  formatPriceFromPaise,
  formatFillPercent,
  getFillRatio,
  getImageUrl,
} from "../../utils/format.js";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageSkeleton } from "../../components/ui/Skeleton.jsx";

function ActionTooltip({ label, children }) {
  return (
    <span className="relative inline-flex group/tip">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-md bg-[#1D1D1F] text-white text-[11px] font-medium whitespace-nowrap opacity-0 translate-y-1 group-hover/tip:opacity-100 group-hover/tip:translate-y-0 transition-all duration-150 z-30 shadow-md"
      >
        {label}
      </span>
    </span>
  );
}

const STATUS_TABS = ["all", "published", "draft", "completed", "cancelled"];

export default function ManageEventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState("");

  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState("grid");

  const loadEvents = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await eventService.getAdminEvents();
      setEvents(res.data || []);
    } catch (err) {
      setError(err.message || "Unable to load events.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (statusFilter !== "all" && ev.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ev.title?.toLowerCase().includes(q) ||
        ev.category?.toLowerCase().includes(q) ||
        ev.location?.city?.toLowerCase().includes(q)
      );
    });
  }, [events, statusFilter, searchQuery]);

  const runAction = async (eventId, fn, confirmMsg) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setActionError("");
    setBusyId(eventId);
    try {
      await fn();
      await loadEvents();
    } catch (err) {
      setActionError(err.message || "Action failed.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <AdminLayout
      title="Manage Events"
      subtitle="Track ticket sales, publish drafts, and update schedules"
      actions={
        <Link to="/admin/events/new">
          <Button size="sm">
            <PlusCircle className="h-4 w-4" />
            Create event
          </Button>
        </Link>
      }
    >
      {actionError && (
        <div className="mb-4 p-3.5 rounded-[14px] bg-[#D70015]/10 border border-[#D70015]/20 text-sm text-[#D70015]">
          {actionError}
        </div>
      )}

      {/* Interactive Toolbar */}
      <div className="admin-panel rounded-[20px] p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => {
            const count =
              tab === "all"
                ? events.length
                : events.filter((e) => e.status === tab).length;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium capitalize transition-colors cursor-pointer ${
                  statusFilter === tab
                    ? "bg-[#1D1D1F] text-white"
                    : "bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F]"
                }`}
              >
                {tab} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-56">
            <Search className="h-3.5 w-3.5 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title or city..."
              className="w-full pl-8 pr-3 py-2 rounded-full border border-black/12 text-xs bg-[#F5F5F7]/60 focus:bg-white focus:outline-none focus:border-[#0071E3]"
            />
          </div>

          <div className="inline-flex rounded-full bg-[#F5F5F7] p-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                viewMode === "grid" ? "bg-white text-[#1D1D1F] shadow-xs" : "text-[#6E6E73]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                viewMode === "table" ? "bg-white text-[#1D1D1F] shadow-xs" : "text-[#6E6E73]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={loadEvents} />
      ) : filteredEvents.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title={events.length === 0 ? "No events created yet" : "No matching events"}
          description={
            events.length === 0
              ? "Create your first event to start accepting ticket bookings."
              : "Try clearing your search or selecting a different status tab."
          }
          ctaLabel={events.length === 0 ? "Create event" : undefined}
          ctaTo={events.length === 0 ? "/admin/events/new" : undefined}
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEvents.map((ev) => {
            const busy = busyId === ev._id;
            const booked = ev.bookedCount || 0;
            const ratio = getFillRatio(booked, ev.totalCapacity);
            const pctLabel = formatFillPercent(booked, ev.totalCapacity);
            return (
              <div
                key={ev._id}
                className="admin-panel rounded-[22px] overflow-hidden flex flex-col justify-between h-full hover:border-black/15 transition-colors"
              >
                  <div>
                    <div className="p-3.5 pb-0">
                      <div className="relative aspect-[16/9] rounded-[14px] bg-[#F5F5F7] overflow-hidden border border-black/8">
                        {getImageUrl(ev.bannerImage) ? (
                          <img
                            src={getImageUrl(ev.bannerImage)}
                            alt={ev.title}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#86868B]">
                            <Calendar className="h-6 w-6" />
                          </div>
                        )}
                        <div className="absolute top-2.5 left-2.5">
                          <Badge status={ev.status}>{ev.status}</Badge>
                        </div>
                      </div>
                    </div>

                    <div className="p-5 space-y-3">
                      <div>
                        <p className="text-[11px] font-semibold text-[#0071E3] uppercase tracking-wider">
                          {ev.category}
                        </p>
                        <h3 className="text-base font-bold text-[#1D1D1F] mt-0.5 line-clamp-1">
                          {ev.title}
                        </h3>
                      </div>

                      <div className="text-xs text-[#6E6E73] space-y-1">
                        <p className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#86868B]" />
                          {formatEventDateTime(ev.startDate)}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#86868B]" />
                          {ev.location?.venue}, {ev.location?.city}
                        </p>
                      </div>

                      {/* Capacity Gauge */}
                      <div className="pt-1 space-y-1.5">
                        <div className="flex justify-between text-xs tabular-nums">
                          <span className="text-[#6E6E73]">Seats booked</span>
                          <span className="font-semibold text-[#1D1D1F]">
                            {booked} / {ev.totalCapacity} ({pctLabel})
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#F5F5F7] overflow-hidden">
                          {booked > 0 && (
                            <div
                              style={{ width: `${ratio}%`, minWidth: "4px" }}
                              className="h-full rounded-full bg-[#0071E3]"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 border-t border-black/6 flex items-center justify-between gap-2 bg-[#FBFBFD]">
                    <span className="text-sm font-bold text-[#1D1D1F]">
                      {formatPriceFromPaise(ev.ticketPrice)}
                    </span>

                    <div className="flex items-center gap-1">
                      <ActionTooltip label="Bookings">
                        <Link to={`/admin/bookings?eventId=${ev._id}`}>
                          <Button size="sm" variant="ghost" aria-label="View event bookings" title="Bookings">
                            <Ticket className="h-3.5 w-3.5 text-[#6E6E73]" />
                          </Button>
                        </Link>
                      </ActionTooltip>
                      {ev.status === "draft" && (
                        <ActionTooltip label="Publish">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => runAction(ev._id, () => eventService.publishEvent(ev._id))}
                            title="Publish"
                          >
                            <CheckCircle className="h-3.5 w-3.5 text-[#00802B]" />
                            Publish
                          </Button>
                        </ActionTooltip>
                      )}
                      {ev.status === "published" && (
                        <ActionTooltip label="Complete">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => runAction(ev._id, () => eventService.completeEvent(ev._id))}
                            title="Complete"
                          >
                            <Flag className="h-3.5 w-3.5 text-[#0071E3]" />
                            Complete
                          </Button>
                        </ActionTooltip>
                      )}
                      {["draft", "published"].includes(ev.status) && (
                        <>
                          <ActionTooltip label="Edit">
                            <Link to={`/admin/events/${ev._id}/edit`}>
                              <Button size="sm" variant="ghost" aria-label="Edit event" title="Edit">
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            </Link>
                          </ActionTooltip>
                          <ActionTooltip label="Cancel">
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() =>
                                runAction(ev._id, () => eventService.cancelEvent(ev._id), `Cancel "${ev.title}"?`)
                              }
                              aria-label="Cancel event"
                              title="Cancel"
                            >
                              <XCircle className="h-3.5 w-3.5 text-[#B25000]" />
                            </Button>
                          </ActionTooltip>
                        </>
                      )}
                      {ev.bookedCount === 0 && (
                        <ActionTooltip label="Delete">
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() =>
                              runAction(ev._id, () => eventService.deleteEvent(ev._id), `Permanently delete "${ev.title}"?`)
                            }
                            aria-label="Delete event"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[#D70015]" />
                          </Button>
                        </ActionTooltip>
                      )}
                    </div>
                  </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="admin-panel rounded-[22px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F5F5F7] text-[11px] text-[#6E6E73] uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Event</th>
                  <th className="px-6 py-3 font-semibold">Schedule</th>
                  <th className="px-6 py-3 font-semibold">Price</th>
                  <th className="px-6 py-3 font-semibold">Seats</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6">
                {filteredEvents.map((ev) => {
                  const busy = busyId === ev._id;
                  return (
                    <tr key={ev._id} className="hover:bg-[#F5F5F7]/60 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-[#1D1D1F]">{ev.title}</div>
                        <div className="text-xs text-[#6E6E73]">
                          {ev.category} · {ev.location?.city}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs text-[#6E6E73]">
                        {formatEventDateTime(ev.startDate)}
                      </td>
                      <td className="px-6 py-4 font-medium">{formatPriceFromPaise(ev.ticketPrice)}</td>
                      <td className="px-6 py-4 text-xs">
                        {ev.bookedCount} / {ev.totalCapacity}
                      </td>
                      <td className="px-6 py-4">
                        <Badge status={ev.status}>{ev.status}</Badge>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <ActionTooltip label="Bookings">
                            <Link to={`/admin/bookings?eventId=${ev._id}`}>
                              <Button size="sm" variant="ghost" aria-label="View event bookings" title="Bookings">
                                <Ticket className="h-3.5 w-3.5 text-[#6E6E73]" />
                              </Button>
                            </Link>
                          </ActionTooltip>
                          {ev.status === "draft" && (
                            <ActionTooltip label="Publish">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => runAction(ev._id, () => eventService.publishEvent(ev._id))}
                                title="Publish"
                              >
                                <CheckCircle className="h-3.5 w-3.5 text-[#00802B]" />
                                Publish
                              </Button>
                            </ActionTooltip>
                          )}
                          {ev.status === "published" && (
                            <ActionTooltip label="Complete">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => runAction(ev._id, () => eventService.completeEvent(ev._id))}
                                title="Complete"
                              >
                                <Flag className="h-3.5 w-3.5 text-[#0071E3]" />
                                Complete
                              </Button>
                            </ActionTooltip>
                          )}
                          {["draft", "published"].includes(ev.status) && (
                            <>
                              <ActionTooltip label="Edit">
                                <Link to={`/admin/events/${ev._id}/edit`}>
                                  <Button size="sm" variant="ghost" aria-label="Edit event" title="Edit">
                                    <Pencil className="h-3.5 w-3.5" />
                                  </Button>
                                </Link>
                              </ActionTooltip>
                              <ActionTooltip label="Cancel">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={busy}
                                  onClick={() =>
                                    runAction(ev._id, () => eventService.cancelEvent(ev._id), `Cancel "${ev.title}"?`)
                                  }
                                  aria-label="Cancel event"
                                  title="Cancel"
                                >
                                  <XCircle className="h-3.5 w-3.5 text-[#B25000]" />
                                </Button>
                              </ActionTooltip>
                            </>
                          )}
                          {ev.bookedCount === 0 && (
                            <ActionTooltip label="Delete">
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={busy}
                                onClick={() =>
                                  runAction(ev._id, () => eventService.deleteEvent(ev._id), `Permanently delete "${ev.title}"?`)
                                }
                                aria-label="Delete event"
                                title="Delete"
                              >
                                <Trash2 className="h-3.5 w-3.5 text-[#D70015]" />
                              </Button>
                            </ActionTooltip>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

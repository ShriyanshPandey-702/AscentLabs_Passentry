import { useEffect, useState, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, Ticket, CheckCircle2, Clock } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout.jsx";
import { bookingService } from "../../services/booking.service.js";
import { eventService } from "../../services/event.service.js";
import { formatEventDateTime, formatPriceFromPaise } from "../../utils/format.js";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageSkeleton } from "../../components/ui/Skeleton.jsx";

export default function ManageBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(() => searchParams.get("eventId") || "");
  const [status, setStatus] = useState("");
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const paramEventId = searchParams.get("eventId") || "";
    setSelectedEventId((prev) => {
      if (prev !== paramEventId) {
        setPage(1);
        return paramEventId;
      }
      return prev;
    });
  }, [searchParams]);

  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalBookings: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    eventService
      .getAdminEvents()
      .then((res) => setEvents(res.data || []))
      .catch(() => {});
  }, []);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = { page, limit: 15, status: status || undefined };
      const res = selectedEventId
        ? await bookingService.getEventBookings(selectedEventId, params)
        : await bookingService.getAllBookings(params);
      setBookings(res.data?.bookings || []);
      setPagination(res.data?.pagination || { currentPage: 1, totalPages: 1, totalBookings: 0 });
    } catch (err) {
      setError(err.message || "Unable to fetch bookings.");
    } finally {
      setLoading(false);
    }
  }, [page, status, selectedEventId]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const visibleBookings = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter(
      (b) =>
        b.bookingId?.toLowerCase().includes(q) ||
        b.user?.name?.toLowerCase().includes(q) ||
        b.user?.email?.toLowerCase().includes(q)
    );
  }, [bookings, searchText]);

  const pageSummary = useMemo(() => {
    const confirmedSum = visibleBookings
      .filter((b) => b.status === "confirmed")
      .reduce((acc, b) => acc + (b.finalAmount || 0), 0);
    const pendingCount = visibleBookings.filter((b) => b.status === "pending").length;
    const ticketCount = visibleBookings.reduce((acc, b) => acc + (b.quantity || 0), 0);
    return { confirmedSum, pendingCount, ticketCount };
  }, [visibleBookings]);

  return (
    <AdminLayout
      title="Manage Bookings"
      subtitle="Search reservations, filter by event, and verify payment states"
    >
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="admin-panel rounded-[20px] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6E6E73]">Total Matching</p>
            <p className="text-2xl font-bold text-[#1D1D1F] mt-1 tabular-nums">{pagination.totalBookings}</p>
          </div>
          <Ticket className="h-5 w-5 text-[#0071E3]" />
        </div>

        <div className="admin-panel rounded-[20px] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6E6E73]">Confirmed (Page)</p>
            <p className="text-2xl font-bold text-[#00802B] mt-1 tabular-nums">
              {formatPriceFromPaise(pageSummary.confirmedSum)}
            </p>
          </div>
          <CheckCircle2 className="h-5 w-5 text-[#00802B]" />
        </div>

        <div className="admin-panel rounded-[20px] p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#6E6E73]">Tickets / Pending</p>
            <p className="text-2xl font-bold text-[#1D1D1F] mt-1 tabular-nums">
              {pageSummary.ticketCount} <span className="text-sm font-medium text-[#B25000]">({pageSummary.pendingCount} pending)</span>
            </p>
          </div>
          <Clock className="h-5 w-5 text-[#B25000]" />
        </div>
      </div>

      {/* Filters */}
      <div className="admin-panel rounded-[20px] p-4 mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="bk-search" className="block text-xs font-medium text-[#6E6E73] mb-1">
            Search on page
          </label>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="bk-search"
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Booking ID, name, email..."
              className="w-full pl-8 pr-3 py-2.5 rounded-[12px] border border-black/15 text-sm bg-white focus:outline-none focus:border-[#0071E3]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="bk-event" className="block text-xs font-medium text-[#6E6E73] mb-1">
            Filter by my events
          </label>
          <select
            id="bk-event"
            value={selectedEventId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedEventId(nextId);
              setPage(1);
              const nextParams = new URLSearchParams(searchParams);
              if (nextId) nextParams.set("eventId", nextId);
              else nextParams.delete("eventId");
              setSearchParams(nextParams, { replace: true });
            }}
            className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm bg-white focus:outline-none focus:border-[#0071E3]"
          >
            <option value="">All bookings</option>
            {events.map((ev) => (
              <option key={ev._id} value={ev._id}>{ev.title}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bk-status" className="block text-xs font-medium text-[#6E6E73] mb-1">
            Filter by status
          </label>
          <select
            id="bk-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm bg-white focus:outline-none focus:border-[#0071E3]"
          >
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Cancelled</option>
            <option value="expired">Expired</option>
          </select>
        </div>
      </div>

      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={loadBookings} />
      ) : visibleBookings.length === 0 ? (
        <div className="admin-panel rounded-[22px] p-12 text-center text-sm text-[#6E6E73]">
          No bookings match the selected filters.
        </div>
      ) : (
        <div className="admin-panel rounded-[22px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F5F5F7] text-[11px] text-[#6E6E73] uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Booking ID</th>
                  <th className="px-6 py-3 font-semibold">Customer</th>
                  {!selectedEventId && <th className="px-6 py-3 font-semibold">Event</th>}
                  <th className="px-6 py-3 font-semibold">Qty</th>
                  <th className="px-6 py-3 font-semibold">Amount</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6">
                {visibleBookings.map((b) => (
                  <tr key={b._id} className="hover:bg-[#F5F5F7]/60 transition-colors">
                    <td className="px-6 py-3.5 font-mono text-xs text-[#1D1D1F]">{b.bookingId}</td>
                    <td className="px-6 py-3.5">
                      <div className="font-medium text-[#1D1D1F]">{b.user?.name || "—"}</div>
                      <div className="text-xs text-[#6E6E73]">{b.user?.email}</div>
                    </td>
                    {!selectedEventId && (
                      <td className="px-6 py-3.5 text-xs text-[#1D1D1F]">
                        {b.event?.title || "—"}
                      </td>
                    )}
                    <td className="px-6 py-3.5 tabular-nums">{b.quantity}</td>
                    <td className="px-6 py-3.5 font-medium">{formatPriceFromPaise(b.finalAmount)}</td>
                    <td className="px-6 py-3.5"><Badge status={b.status}>{b.status}</Badge></td>
                    <td className="px-6 py-3.5 text-xs text-[#6E6E73]">{formatEventDateTime(b.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.totalPages > 1 && (
            <div className="p-4 border-t border-black/8 flex items-center justify-center gap-3">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <span className="text-xs font-medium text-[#6E6E73]">
                Page {pagination.currentPage} of {pagination.totalPages}
              </span>
              <Button variant="outline" size="sm" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </AdminLayout>
  );
}

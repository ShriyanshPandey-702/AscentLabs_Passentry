import { useEffect, useState, useCallback } from "react";
import AdminLayout from "../../components/layout/AdminLayout.jsx";
import { bookingService } from "../../services/booking.service.js";
import { eventService } from "../../services/event.service.js";
import { formatEventDateTime, formatPriceFromPaise } from "../../utils/format.js";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageSkeleton } from "../../components/ui/Skeleton.jsx";

export default function ManageBookingsPage() {
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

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
      const params = { page, limit: 12, status: status || undefined };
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

  return (
    <AdminLayout
      title="Manage Bookings"
      subtitle="Filter bookings by event or status"
    >
      <div className="bg-white border border-black/8 rounded-[20px] p-4 mb-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="bk-event" className="block text-xs font-medium text-[#6E6E73] mb-1">
            Filter by my events
          </label>
          <select
            id="bk-event"
            value={selectedEventId}
            onChange={(e) => {
              setSelectedEventId(e.target.value);
              setPage(1);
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
      ) : bookings.length === 0 ? (
        <div className="bg-white border border-black/8 rounded-[20px] p-10 text-center text-sm text-[#6E6E73]">
          No bookings match the selected filters.
        </div>
      ) : (
        <div className="bg-white border border-black/8 rounded-[20px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F5F5F7] text-[11px] text-[#6E6E73] uppercase">
                <tr>
                  <th className="px-6 py-3 font-semibold">Booking ID</th>
                  <th className="px-6 py-3 font-semibold">Customer</th>
                  <th className="px-6 py-3 font-semibold">Qty</th>
                  <th className="px-6 py-3 font-semibold">Amount</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 font-semibold">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/6">
                {bookings.map((b) => (
                  <tr key={b._id} className="hover:bg-[#F5F5F7]/60 transition-colors">
                    <td className="px-6 py-3.5 font-mono text-xs text-[#1D1D1F]">{b.bookingId}</td>
                    <td className="px-6 py-3.5">
                      <div className="font-medium text-[#1D1D1F]">{b.user?.name || "—"}</div>
                      <div className="text-xs text-[#6E6E73]">{b.user?.email}</div>
                    </td>
                    <td className="px-6 py-3.5">{b.quantity}</td>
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

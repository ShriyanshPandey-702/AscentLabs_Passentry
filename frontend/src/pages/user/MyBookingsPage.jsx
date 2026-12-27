import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Ticket, Calendar, MapPin, ChevronRight } from "lucide-react";
import { bookingService } from "../../services/booking.service.js";
import { formatEventDateTime, formatPriceFromPaise, getImageUrl } from "../../utils/format.js";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageSkeleton } from "../../components/ui/Skeleton.jsx";
import { AppleReveal } from "../../components/motion/AppleMotion.jsx";

const STATUS_TABS = ["", "pending", "confirmed", "cancelled", "expired"];

export default function MyBookingsPage() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalBookings: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await bookingService.getMyBookings({ page, limit: 10, status: status || undefined });
      setBookings(res.data?.bookings || []);
      setPagination(res.data?.pagination || { currentPage: 1, totalPages: 1, totalBookings: 0 });
    } catch (err) {
      setError(err.message || "Unable to load your bookings.");
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <AppleReveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-[32px] sm:text-[40px] font-bold text-[#1D1D1F] tracking-[-0.03em]">
            My bookings.
          </h1>
          <p className="mt-1 text-sm text-[#6E6E73]">
            View your passes, complete pending payments, or manage reservations.
          </p>
        </div>
        <Link to="/explore">
          <Button variant="outline" size="sm">Explore events</Button>
        </Link>
      </AppleReveal>

      {/* Status tabs */}
      <div className="flex flex-wrap gap-2 mb-7">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab || "all"}
            type="button"
            onClick={() => {
              setStatus(tab);
              setPage(1);
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-medium capitalize border transition-colors cursor-pointer ${
              status === tab
                ? "bg-[#1D1D1F] text-white border-[#1D1D1F]"
                : "bg-white text-[#6E6E73] border-black/10 hover:text-[#1D1D1F]"
            }`}
          >
            {tab || "All"}
          </button>
        ))}
      </div>

      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={loadBookings} />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title="Your next experience is waiting."
          description={status ? `No ${status} bookings found.` : "You have not booked any event passes yet."}
          ctaLabel="Explore events"
          ctaTo="/explore"
        />
      ) : (
        <div className="space-y-4">
          {bookings.map((b, idx) => (
            <AppleReveal key={b._id} delay={idx * 0.04} y={16}>
              <Link
                to={`/my-bookings/${b.bookingId}`}
                className="block rounded-[20px] border border-black/8 bg-white p-5 sm:p-6 shadow-[0_1px_4px_rgba(0,0,0,0.04)] hover:border-black/18 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="h-16 w-24 rounded-[14px] bg-[#F5F5F7] overflow-hidden shrink-0 hidden sm:flex items-center justify-center">
                      {getImageUrl(b.event?.bannerImage) ? (
                        <img
                          src={getImageUrl(b.event.bannerImage)}
                          alt={b.event.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Ticket className="h-5 w-5 text-[#86868B]" />
                      )}
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge status={b.status}>{b.status}</Badge>
                        <span className="text-xs font-mono text-[#6E6E73]">{b.bookingId}</span>
                      </div>
                      <h2 className="text-base sm:text-lg font-semibold tracking-[-0.015em] text-[#1D1D1F] truncate">
                        {b.event?.title || "Event"}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6E6E73]">
                        {b.event?.startDate && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatEventDateTime(b.event.startDate)}
                          </span>
                        )}
                        {b.event?.location?.city && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {b.event.location.venue}, {b.event.location.city}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 pt-3 sm:pt-0 border-t sm:border-t-0 border-black/8">
                    <div className="text-right">
                      <p className="text-base font-bold text-[#1D1D1F]">
                        {formatPriceFromPaise(b.finalAmount)}
                      </p>
                      <p className="text-xs text-[#6E6E73]">
                        {b.quantity} ticket{b.quantity === 1 ? "" : "s"}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-0.5 text-xs font-medium text-[#0071E3]">
                      {b.status === "pending" ? "Pay or manage" : "View pass"}
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            </AppleReveal>
          ))}

          {pagination.totalPages > 1 && (
            <div className="pt-6 flex items-center justify-center gap-3">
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
    </div>
  );
}

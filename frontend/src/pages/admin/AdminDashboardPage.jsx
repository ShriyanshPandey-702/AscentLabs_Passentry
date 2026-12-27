import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, Ticket, PlusCircle, CheckCircle2 } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout.jsx";
import { eventService } from "../../services/event.service.js";
import { bookingService } from "../../services/booking.service.js";
import { formatEventDate, formatPriceFromPaise } from "../../utils/format.js";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageSkeleton } from "../../components/ui/Skeleton.jsx";
import { AppleReveal } from "../../components/motion/AppleMotion.jsx";

export default function AdminDashboardPage() {
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [totalBookings, setTotalBookings] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    setLoading(true);
    setError("");
    try {
      const [evRes, bkRes] = await Promise.all([
        eventService.getAdminEvents(),
        bookingService.getAllBookings({ page: 1, limit: 6 }),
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

  const publishedCount = events.filter((e) => e.status === "published").length;
  const draftCount = events.filter((e) => e.status === "draft").length;

  return (
    <AdminLayout
      title="Dashboard"
      subtitle="Overview of your events and recent ticket bookings"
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <AppleReveal delay={0} className="apple-card bg-white border border-black/8 rounded-[20px] p-5">
              <div className="flex items-center justify-between text-[#6E6E73] text-xs font-medium">
                <span>My Total Events</span>
                <Calendar className="h-4 w-4 text-[#0071E3]" />
              </div>
              <p className="text-3xl font-bold tracking-[-0.025em] text-[#1D1D1F] mt-2">{events.length}</p>
            </AppleReveal>

            <AppleReveal delay={0.05} className="apple-card bg-white border border-black/8 rounded-[20px] p-5">
              <div className="flex items-center justify-between text-[#6E6E73] text-xs font-medium">
                <span>Published Events</span>
                <CheckCircle2 className="h-4 w-4 text-[#00802B]" />
              </div>
              <p className="text-3xl font-bold tracking-[-0.025em] text-[#1D1D1F] mt-2">{publishedCount}</p>
            </AppleReveal>

            <AppleReveal delay={0.1} className="apple-card bg-white border border-black/8 rounded-[20px] p-5">
              <div className="flex items-center justify-between text-[#6E6E73] text-xs font-medium">
                <span>Draft Events</span>
                <Calendar className="h-4 w-4 text-[#86868B]" />
              </div>
              <p className="text-3xl font-bold tracking-[-0.025em] text-[#1D1D1F] mt-2">{draftCount}</p>
            </AppleReveal>

            <AppleReveal delay={0.15} className="apple-card bg-white border border-black/8 rounded-[20px] p-5">
              <div className="flex items-center justify-between text-[#6E6E73] text-xs font-medium">
                <span>Total Bookings</span>
                <Ticket className="h-4 w-4 text-[#0071E3]" />
              </div>
              <p className="text-3xl font-bold tracking-[-0.025em] text-[#1D1D1F] mt-2">{totalBookings}</p>
            </AppleReveal>
          </div>

          <AppleReveal delay={0.15} className="bg-white border border-black/8 rounded-[20px] overflow-hidden">
            <div className="px-6 py-4 border-b border-black/8 flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1D1D1F]">Recent bookings</h2>
              <Link to="/admin/bookings" className="text-xs font-medium text-[#0071E3] hover:underline">
                View all
              </Link>
            </div>

            {bookings.length === 0 ? (
              <p className="p-6 text-sm text-[#6E6E73]">No bookings recorded yet.</p>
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
                    {bookings.map((b) => (
                      <tr key={b._id} className="hover:bg-[#F5F5F7]/60 transition-colors">
                        <td className="px-6 py-3.5 font-mono text-xs text-[#1D1D1F]">{b.bookingId}</td>
                        <td className="px-6 py-3.5 text-[#1D1D1F]">
                          <div>{b.user?.name || "—"}</div>
                          <div className="text-xs text-[#6E6E73]">{b.user?.email}</div>
                        </td>
                        <td className="px-6 py-3.5 text-[#1D1D1F]">
                          <div>{b.event?.title || "—"}</div>
                          <div className="text-xs text-[#6E6E73]">{formatEventDate(b.event?.startDate)}</div>
                        </td>
                        <td className="px-6 py-3.5">{b.quantity}</td>
                        <td className="px-6 py-3.5 font-medium">{formatPriceFromPaise(b.finalAmount)}</td>
                        <td className="px-6 py-3.5"><Badge status={b.status}>{b.status}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </AppleReveal>
        </div>
      )}
    </AdminLayout>
  );
}

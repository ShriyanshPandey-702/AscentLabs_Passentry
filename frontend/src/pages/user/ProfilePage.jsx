import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Ticket, ShieldCheck, KeyRound, LogOut, ChevronRight, Calendar, Mail, Compass } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { bookingService } from "../../services/booking.service.js";
import { authService } from "../../services/auth.service.js";
import { formatEventDateTime, formatPriceFromPaise } from "../../utils/format.js";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { AppleReveal } from "../../components/motion/AppleMotion.jsx";

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "U";
}

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [bookings, setBookings] = useState([]);
  const [totalBookings, setTotalBookings] = useState(0);
  const [loadingBookings, setLoadingBookings] = useState(user?.role !== "admin");
  const [securityMsg, setSecurityMsg] = useState("");
  const [securityErr, setSecurityErr] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  useEffect(() => {
    if (!user || user.role === "admin") {
      setLoadingBookings(false);
      return;
    }
    let active = true;
    bookingService
      .getMyBookings({ page: 1, limit: 4 })
      .then((res) => {
        if (!active) return;
        setBookings(res.data?.bookings || []);
        setTotalBookings(res.data?.pagination?.totalBookings || 0);
      })
      .catch(() => {})
      .finally(() => active && setLoadingBookings(false));
    return () => {
      active = false;
    };
  }, [user]);

  const handleRequestPasswordReset = async () => {
    setSecurityMsg("");
    setSecurityErr("");
    setBusyAction(true);
    try {
      await authService.forgotPassword(user.email);
      setSecurityMsg(`Password reset instructions sent to ${user.email}.`);
    } catch (err) {
      setSecurityErr(err.message || "Unable to send password reset email.");
    } finally {
      setBusyAction(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate("/");
  };

  const confirmedCount = bookings.filter((b) => b.status === "confirmed").length;
  const pendingCount = bookings.filter((b) => b.status === "pending").length;

  return (
    <div className="max-w-[1024px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* Apple ID / District Identity Hero Card */}
      <AppleReveal>
        <div className="rounded-[26px] bg-[#1D1D1F] text-white p-7 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5 min-w-0">
            {user?.profileImage ? (
              <img
                src={user.profileImage}
                alt={user.name}
                className="h-20 w-20 rounded-full object-cover border-2 border-white/20 shrink-0"
              />
            ) : (
              <div className="h-20 w-20 rounded-full bg-gradient-to-br from-[#0071E3] to-[#2997FF] text-white text-2xl font-bold tracking-tight flex items-center justify-center shrink-0 shadow-lg">
                {getInitials(user?.name)}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/12 text-white capitalize">
                  {user?.role === "admin" ? "Organizer Admin" : "PassEntry Member"}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    user?.isEmailVerified
                      ? "bg-[#34C759]/20 text-[#34C759]"
                      : "bg-[#FF9F0A]/20 text-[#FF9F0A]"
                  }`}
                >
                  {user?.isEmailVerified ? "Verified" : "Unverified"}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] truncate">
                {user?.name}
              </h1>
              <p className="text-sm text-[#A1A1A6] truncate mt-0.5">{user?.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            {user?.role === "admin" ? (
              <Link to="/admin">
                <Button>Admin Console</Button>
              </Link>
            ) : (
              <Link to="/events">
                <Button>
                  <Compass className="h-4 w-4" />
                  Explore Events
                </Button>
              </Link>
            )}
            <Button variant="outlineLight" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>
      </AppleReveal>

      {/* Bento Grid: Activity & Security */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Recent Passes / Quick Actions */}
        <AppleReveal delay={0.06} className="lg:col-span-7 space-y-6">
          {user?.role !== "admin" && (
            <div className="rounded-[22px] border border-black/8 bg-white p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold tracking-[-0.02em] text-[#1D1D1F]">
                    Your Tickets &amp; Passes
                  </h2>
                  <p className="text-xs text-[#6E6E73] mt-0.5">
                    {loadingBookings
                      ? "Loading your passes..."
                      : `${totalBookings} total booking${totalBookings === 1 ? "" : "s"}`}
                  </p>
                </div>
                <Link to="/bookings" className="text-xs font-medium text-[#0071E3] hover:underline inline-flex items-center gap-0.5">
                  View all
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-[14px] bg-[#F5F5F7] p-3.5">
                  <p className="text-[11px] font-medium text-[#6E6E73]">Total</p>
                  <p className="text-xl font-bold text-[#1D1D1F] mt-1">{totalBookings}</p>
                </div>
                <div className="rounded-[14px] bg-[#F5F5F7] p-3.5">
                  <p className="text-[11px] font-medium text-[#6E6E73]">Confirmed</p>
                  <p className="text-xl font-bold text-[#00802B] mt-1">{confirmedCount}</p>
                </div>
                <div className="rounded-[14px] bg-[#F5F5F7] p-3.5">
                  <p className="text-[11px] font-medium text-[#6E6E73]">Pending</p>
                  <p className="text-xl font-bold text-[#B25000] mt-1">{pendingCount}</p>
                </div>
              </div>

              {bookings.length === 0 ? (
                <div className="rounded-[16px] bg-[#F5F5F7] p-6 text-center">
                  <Ticket className="h-6 w-6 text-[#86868B] mx-auto mb-2" />
                  <p className="text-sm font-medium text-[#1D1D1F]">No passes yet</p>
                  <p className="text-xs text-[#6E6E73] mt-1">
                    Discover live events and book your first pass.
                  </p>
                  <Link to="/events" className="inline-block mt-4">
                    <Button size="sm">Browse events</Button>
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-black/8">
                  {bookings.map((b) => (
                    <Link
                      key={b._id}
                      to={`/bookings/${b.bookingId}`}
                      className="py-3.5 flex items-center justify-between gap-4 hover:bg-[#F5F5F7]/60 -mx-2 px-2 rounded-[12px] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge status={b.status}>{b.status}</Badge>
                          <span className="text-[11px] font-mono text-[#86868B]">{b.bookingId}</span>
                        </div>
                        <p className="text-sm font-semibold text-[#1D1D1F] truncate mt-1">
                          {b.event?.title || "Event Pass"}
                        </p>
                        {b.event?.startDate && (
                          <p className="text-xs text-[#6E6E73] inline-flex items-center gap-1 mt-0.5">
                            <Calendar className="h-3 w-3" />
                            {formatEventDateTime(b.event.startDate)}
                          </p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-[#1D1D1F]">{formatPriceFromPaise(b.finalAmount)}</p>
                        <p className="text-[11px] text-[#0071E3]">Open pass</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {user?.role === "admin" && (
            <div className="rounded-[22px] border border-black/8 bg-white p-6 space-y-4">
              <h2 className="text-lg font-bold tracking-[-0.02em] text-[#1D1D1F]">Organizer Tools</h2>
              <p className="text-sm text-[#6E6E73]">
                Manage your events, publish drafts, and inspect ticket bookings in the Admin Console.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link to="/admin/events"><Button size="sm">Manage Events</Button></Link>
                <Link to="/admin/events/new"><Button variant="outline" size="sm">Create Event</Button></Link>
                <Link to="/admin/bookings"><Button variant="outline" size="sm">Manage Bookings</Button></Link>
              </div>
            </div>
          )}
        </AppleReveal>

        {/* Right: Account Details & Security */}
        <AppleReveal delay={0.12} className="lg:col-span-5 space-y-6">
          <div className="rounded-[22px] border border-black/8 bg-white p-6 space-y-5">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#0071E3]" />
              <h2 className="text-lg font-bold tracking-[-0.02em] text-[#1D1D1F]">
                Sign-In &amp; Security
              </h2>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between py-2.5 border-b border-black/8">
                <span className="text-[#6E6E73] inline-flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Email Status
                </span>
                <Badge status={user?.isEmailVerified ? "confirmed" : "pending"}>
                  {user?.isEmailVerified ? "Verified" : "Pending"}
                </Badge>
              </div>

              <div className="flex items-center justify-between py-2.5 border-b border-black/8">
                <span className="text-[#6E6E73]">Account Role</span>
                <span className="font-medium text-[#1D1D1F] capitalize">{user?.role}</span>
              </div>
            </div>

            {securityMsg && (
              <div className="p-3 rounded-[12px] bg-[#00802B]/10 border border-[#00802B]/20 text-xs text-[#00802B]">
                {securityMsg}
              </div>
            )}
            {securityErr && (
              <div className="p-3 rounded-[12px] bg-[#D70015]/10 border border-[#D70015]/20 text-xs text-[#D70015]">
                {securityErr}
              </div>
            )}

            <Button
              variant="secondary"
              className="w-full"
              loading={busyAction}
              onClick={handleRequestPasswordReset}
            >
              <KeyRound className="h-4 w-4" />
              Send password reset email
            </Button>
          </div>
        </AppleReveal>
      </div>
    </div>
  );
}

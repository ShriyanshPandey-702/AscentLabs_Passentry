import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Ticket, ShieldCheck, LogOut, ChevronRight, Calendar, Mail, Compass } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { bookingService } from "../../services/booking.service.js";
import { authService } from "../../services/auth.service.js";
import { formatEventDateTime, formatPriceFromPaise, getImageUrl } from "../../utils/format.js";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import AccountSettingsForms from "../../components/user/AccountSettingsForms.jsx";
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
  const [resendMsg, setResendMsg] = useState("");
  const [resendErr, setResendErr] = useState("");
  const [resending, setResending] = useState(false);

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

  const handleResendVerification = async () => {
    setResendMsg("");
    setResendErr("");
    setResending(true);
    try {
      await authService.resendVerification(user.email);
      setResendMsg(`Verification email sent to ${user.email}.`);
    } catch (err) {
      setResendErr(err.message || "Unable to send verification email.");
    } finally {
      setResending(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate("/");
  };

  const confirmedCount = bookings.filter((b) => b.status === "confirmed").length;
  const pendingCount = bookings.filter((b) => b.status === "pending").length;

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      {/* Identity Header Card */}
      <AppleReveal>
        <div className="rounded-[26px] bg-[#1D1D1F] text-white p-7 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5 min-w-0">
            {getImageUrl(user?.profileImage) ? (
              <img
                src={getImageUrl(user.profileImage)}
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

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Edit Profile & Change Password */}
        <AppleReveal delay={0.05} className="lg:col-span-7">
          <AccountSettingsForms />
        </AppleReveal>

        {/* Right: Passes & Verification Status */}
        <AppleReveal delay={0.1} className="lg:col-span-5 space-y-6">
          <div className="rounded-[22px] border border-black/8 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#0071E3]" />
              <h2 className="text-base font-bold tracking-[-0.02em] text-[#1D1D1F]">
                Account Status
              </h2>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-black/8">
                <span className="text-[#6E6E73] inline-flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Email Status
                </span>
                <Badge status={user?.isEmailVerified ? "confirmed" : "pending"}>
                  {user?.isEmailVerified ? "Verified" : "Pending"}
                </Badge>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[#6E6E73]">Account Role</span>
                <span className="font-medium text-[#1D1D1F] capitalize">{user?.role}</span>
              </div>
            </div>

            {!user?.isEmailVerified && (
              <div className="space-y-2.5 pt-1">
                {resendMsg && <p className="text-xs text-[#00802B]">{resendMsg}</p>}
                {resendErr && <p className="text-xs text-[#D70015]">{resendErr}</p>}
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  loading={resending}
                  onClick={handleResendVerification}
                >
                  Resend verification email
                </Button>
              </div>
            )}
          </div>

          {user?.role !== "admin" && (
            <div className="rounded-[22px] border border-black/8 bg-white p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold tracking-[-0.02em] text-[#1D1D1F]">
                    Your Tickets &amp; Passes
                  </h2>
                  <p className="text-xs text-[#6E6E73] mt-0.5">
                    {loadingBookings
                      ? "Loading..."
                      : `${totalBookings} total booking${totalBookings === 1 ? "" : "s"}`}
                  </p>
                </div>
                <Link to="/bookings" className="text-xs font-medium text-[#0071E3] hover:underline inline-flex items-center gap-0.5">
                  View all
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-[14px] bg-[#F5F5F7] p-3">
                  <p className="text-[11px] font-medium text-[#6E6E73]">Total</p>
                  <p className="text-lg font-bold text-[#1D1D1F] mt-0.5">{totalBookings}</p>
                </div>
                <div className="rounded-[14px] bg-[#F5F5F7] p-3">
                  <p className="text-[11px] font-medium text-[#6E6E73]">Confirmed</p>
                  <p className="text-lg font-bold text-[#00802B] mt-0.5">{confirmedCount}</p>
                </div>
                <div className="rounded-[14px] bg-[#F5F5F7] p-3">
                  <p className="text-[11px] font-medium text-[#6E6E73]">Pending</p>
                  <p className="text-lg font-bold text-[#B25000] mt-0.5">{pendingCount}</p>
                </div>
              </div>

              {bookings.length === 0 ? (
                <div className="rounded-[16px] bg-[#F5F5F7] p-5 text-center">
                  <Ticket className="h-5 w-5 text-[#86868B] mx-auto mb-1.5" />
                  <p className="text-xs font-medium text-[#1D1D1F]">No passes yet</p>
                  <Link to="/events" className="inline-block mt-3">
                    <Button size="sm">Browse events</Button>
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-black/8">
                  {bookings.map((b) => (
                    <Link
                      key={b._id}
                      to={`/bookings/${b.bookingId}`}
                      className="py-3 flex items-center justify-between gap-3 hover:bg-[#F5F5F7]/60 -mx-2 px-2 rounded-[12px] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge status={b.status}>{b.status}</Badge>
                          <span className="text-[11px] font-mono text-[#86868B] truncate">{b.bookingId}</span>
                        </div>
                        <p className="text-sm font-semibold text-[#1D1D1F] truncate mt-1">
                          {b.event?.title || "Event Pass"}
                        </p>
                        {b.event?.startDate && (
                          <p className="text-[11px] text-[#6E6E73] inline-flex items-center gap-1 mt-0.5">
                            <Calendar className="h-3 w-3" />
                            {formatEventDateTime(b.event.startDate)}
                          </p>
                        )}
                      </div>
                      <span className="text-xs font-bold text-[#1D1D1F] shrink-0">
                        {formatPriceFromPaise(b.finalAmount)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </AppleReveal>
      </div>
    </div>
  );
}

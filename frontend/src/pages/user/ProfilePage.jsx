import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck, LogOut, Mail, Compass, Ticket } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { authService } from "../../services/auth.service.js";
import { getImageUrl } from "../../utils/format.js";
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

  const [resendMsg, setResendMsg] = useState("");
  const [resendErr, setResendErr] = useState("");
  const [resending, setResending] = useState(false);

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

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 space-y-6">
      {/* Identity Header Card */}
      <AppleReveal>
        <div className="rounded-[26px] bg-[#1D1D1F] text-white p-7 sm:p-9 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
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
              <Link to="/bookings">
                <Button>
                  <Ticket className="h-4 w-4" />
                  My Bookings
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

      {/* Account Status Strip */}
      <AppleReveal delay={0.04}>
        <div className="rounded-[22px] border border-black/8 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#0071E3] shrink-0" />
              <h2 className="text-base font-bold tracking-[-0.02em] text-[#1D1D1F]">
                Account Status
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#6E6E73]" />
                <span className="text-[#6E6E73]">Email:</span>
                <Badge status={user?.isEmailVerified ? "confirmed" : "pending"}>
                  {user?.isEmailVerified ? "Verified" : "Pending"}
                </Badge>
              </div>
              <div className="hidden sm:block h-4 w-px bg-black/10" />
              <div className="flex items-center gap-2">
                <span className="text-[#6E6E73]">Role:</span>
                <span className="font-semibold text-[#1D1D1F] capitalize">{user?.role}</span>
              </div>
              {user?.role !== "admin" && (
                <>
                  <div className="hidden sm:block h-4 w-px bg-black/10" />
                  <Link
                    to="/events"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0071E3] hover:underline"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    Explore Events
                  </Link>
                </>
              )}
            </div>
          </div>

          {!user?.isEmailVerified && (
            <div className="pt-3 border-t border-black/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                {resendMsg && <p className="text-xs text-[#00802B]">{resendMsg}</p>}
                {resendErr && <p className="text-xs text-[#D70015]">{resendErr}</p>}
                {!resendMsg && !resendErr && (
                  <p className="text-xs text-[#6E6E73]">
                    Please verify your email address to unlock all booking features.
                  </p>
                )}
              </div>
              <Button
                variant="secondary"
                size="sm"
                loading={resending}
                onClick={handleResendVerification}
                className="shrink-0"
              >
                Resend verification email
              </Button>
            </div>
          )}
        </div>
      </AppleReveal>

      {/* Personal Details & Change Password */}
      <AppleReveal delay={0.08}>
        <AccountSettingsForms />
      </AppleReveal>
    </div>
  );
}

import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Calendar,
  PlusCircle,
  Ticket,
  QrCode,
  Settings,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { getImageUrl } from "../../utils/format.js";
import PassEntryLogo from "../ui/PassEntryLogo.jsx";

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "A";
}

export default function AdminLayout({ title, subtitle, actions, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3 py-2 rounded-[10px] text-[13px] font-medium tracking-[-0.01em] transition-colors duration-150 ${
      isActive
        ? "bg-[#0071E3] text-white"
        : "text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-[#F5F5F7]"
    }`;

  const navItems = (
    <nav className="space-y-6" aria-label="Admin navigation">
      <div>
        <p className="px-3 mb-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#86868B]">
          Workspace
        </p>
        <div className="space-y-1">
          <NavLink to="/admin" end onClick={() => setDrawerOpen(false)} className={linkClass}>
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            Dashboard
          </NavLink>
          <NavLink to="/admin/events" end onClick={() => setDrawerOpen(false)} className={linkClass}>
            <Calendar className="h-4 w-4 shrink-0" />
            Manage Events
          </NavLink>
          <NavLink to="/admin/events/new" onClick={() => setDrawerOpen(false)} className={linkClass}>
            <PlusCircle className="h-4 w-4 shrink-0" />
            Create Event
          </NavLink>
          <NavLink to="/admin/bookings" onClick={() => setDrawerOpen(false)} className={linkClass}>
            <Ticket className="h-4 w-4 shrink-0" />
            Manage Bookings
          </NavLink>
          <NavLink to="/admin/verify-ticket" onClick={() => setDrawerOpen(false)} className={linkClass}>
            <QrCode className="h-4 w-4 shrink-0" />
            Gate Check-In
          </NavLink>
        </div>
      </div>

      <div>
        <p className="px-3 mb-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#86868B]">
          Account
        </p>
        <div className="space-y-1">
          <NavLink to="/admin/settings" onClick={() => setDrawerOpen(false)} className={linkClass}>
            <Settings className="h-4 w-4 shrink-0" />
            Profile &amp; Settings
          </NavLink>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F5F5F7] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-white border-r border-black/8 p-5 justify-between sticky top-0 h-screen transform-gpu">
        <div className="space-y-6">
          <div className="pb-4 border-b border-black/[0.06]">
            <Link to="/admin" className="px-1 group block">
              <PassEntryLogo size="md" subtitle="Organizer" />
            </Link>
          </div>

          {navItems}
        </div>

        {/* Bottom Profile & Sign out */}
        <div className="pt-4 border-t border-black/8 space-y-2.5">
          <Link
            to="/admin/settings"
            className="flex items-center gap-3 p-2 rounded-[12px] hover:bg-[#F5F5F7] transition-colors"
          >
            {getImageUrl(user?.profileImage) ? (
              <img
                src={getImageUrl(user.profileImage)}
                alt={user.name}
                decoding="async"
                className="h-8 w-8 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="h-8 w-8 rounded-full bg-[#1D1D1F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {getInitials(user?.name)}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#1D1D1F] truncate">{user?.name}</p>
              <p className="text-[11px] text-[#6E6E73] truncate">{user?.email}</p>
            </div>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-medium text-[#D70015] hover:bg-[#D70015]/6 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/35" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 max-w-[82vw] bg-white h-full p-5 flex flex-col justify-between z-10">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-black/[0.06]">
                <PassEntryLogo size="sm" subtitle="Organizer" />
                <button type="button" onClick={() => setDrawerOpen(false)} className="p-1.5 text-[#6E6E73] cursor-pointer">
                  <X className="h-5 w-5" />
                </button>
              </div>
              {navItems}
            </div>
            <div className="pt-4 border-t border-black/8">
              <button type="button" onClick={handleLogout} className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#D70015] cursor-pointer">
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#FBFBFD] border-b border-black/8 px-4 sm:px-8 py-4 flex items-center justify-between gap-4 transform-gpu">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 rounded-full border border-black/10 text-[#1D1D1F] cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.025em] text-[#1D1D1F] truncate">{title}</h1>
              {subtitle && <p className="text-xs sm:text-sm text-[#6E6E73] truncate">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1240px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

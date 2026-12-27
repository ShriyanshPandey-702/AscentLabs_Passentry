import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, Calendar, PlusCircle, Ticket, Settings, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import PassEntryLogo from "../ui/PassEntryLogo.jsx";

export default function AdminLayout({ title, subtitle, actions, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-xs font-semibold tracking-[-0.01em] transition-colors ${
      isActive
        ? "bg-[#0071E3] text-white"
        : "text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-[#F5F5F7]"
    }`;

  const navItems = (
    <nav className="space-y-1.5">
      <NavLink to="/admin" end onClick={() => setDrawerOpen(false)} className={linkClass}>
        <LayoutDashboard className="h-4 w-4" />
        Dashboard
      </NavLink>
      <NavLink to="/admin/events" end onClick={() => setDrawerOpen(false)} className={linkClass}>
        <Calendar className="h-4 w-4" />
        Manage Events
      </NavLink>
      <NavLink to="/admin/events/new" onClick={() => setDrawerOpen(false)} className={linkClass}>
        <PlusCircle className="h-4 w-4" />
        Create Event
      </NavLink>
      <NavLink to="/admin/bookings" onClick={() => setDrawerOpen(false)} className={linkClass}>
        <Ticket className="h-4 w-4" />
        Manage Bookings
      </NavLink>
      <NavLink to="/admin/settings" onClick={() => setDrawerOpen(false)} className={linkClass}>
        <Settings className="h-4 w-4" />
        Profile &amp; Settings
      </NavLink>
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#F5F5F7] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-white border-r border-black/8 p-5 justify-between">
        <div className="space-y-7">
          <Link to="/admin" className="px-1 group block">
            <PassEntryLogo size="md" subtitle="Admin Console" />
          </Link>
          {navItems}
        </div>

        <div className="pt-4 border-t border-black/8 space-y-2">
          <div className="px-2 py-1">
            <p className="text-xs font-semibold text-[#1D1D1F] truncate">{user?.name}</p>
            <p className="text-[11px] text-[#6E6E73] truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-xs font-medium text-[#D70015] hover:bg-[#D70015]/5 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/30 backdrop-blur-xs" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-72 max-w-[80vw] bg-white h-full p-5 flex flex-col justify-between z-10">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#1D1D1F]">PassEntry Admin</span>
                <button type="button" onClick={() => setDrawerOpen(false)} className="p-1.5 text-[#6E6E73] cursor-pointer">
                  <X className="h-5 w-5" />
                </button>
              </div>
              {navItems}
            </div>
            <div className="pt-4 border-t border-black/8 space-y-2">
              <button type="button" onClick={handleLogout} className="block px-3 py-2 text-xs font-medium text-[#D70015] cursor-pointer">
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-black/8 px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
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

        <main className="flex-1 p-4 sm:p-8 max-w-[1200px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

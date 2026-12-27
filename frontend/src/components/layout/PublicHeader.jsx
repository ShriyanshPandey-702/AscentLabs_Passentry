import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, Search, LogOut, LayoutDashboard, Ticket, X, ArrowRight, User as UserIcon } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { eventService } from "../../services/event.service.js";
import { formatEventDate, formatPriceFromPaise, getImageUrl } from "../../utils/format.js";
import { APPLE_EASE } from "../motion/AppleMotion.jsx";
import PassEntryLogo from "../ui/PassEntryLogo.jsx";

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "U";
}

export default function PublicHeader() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [quickResults, setQuickResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const searchInputRef = useRef(null);
  const profileCloseTimer = useRef(null);

  const openProfileMenu = () => {
    if (profileCloseTimer.current) {
      clearTimeout(profileCloseTimer.current);
      profileCloseTimer.current = null;
    }
    setSearchOpen(false);
    setProfileOpen(true);
  };

  const scheduleCloseProfileMenu = () => {
    if (profileCloseTimer.current) clearTimeout(profileCloseTimer.current);
    profileCloseTimer.current = setTimeout(() => {
      setProfileOpen(false);
    }, 120);
  };

  useEffect(() => {
    return () => {
      if (profileCloseTimer.current) clearTimeout(profileCloseTimer.current);
    };
  }, []);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 60);
    } else {
      setSearchQuery("");
      setQuickResults([]);
    }
  }, [searchOpen]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    const q = searchQuery.trim();
    if (!q) {
      setQuickResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await eventService.getPublicEvents({ search: q, limit: 5, page: 1 });
        setQuickResults(res.data?.events || []);
      } catch {
        setQuickResults([]);
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery, searchOpen]);

  const handleLogout = async () => {
    setProfileOpen(false);
    setMobileOpen(false);
    await logout();
    navigate("/");
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    navigate(q ? `/events?search=${encodeURIComponent(q)}` : "/events");
  };

  const navLinkClass = ({ isActive }) =>
    `text-[12px] font-normal tracking-[-0.01em] transition-colors whitespace-nowrap ${
      isActive ? "text-[#1D1D1F] font-medium" : "text-[#1D1D1F]/80 hover:text-[#1D1D1F]"
    }`;

  return (
    <>
      {/* Fixed 44px Apple Global Nav — hardware-composited surface without heavy per-frame backdrop blur */}
      <header className="fixed top-0 left-0 right-0 z-50 h-11 bg-[#FBFBFD]/98 border-b border-black/8 transform-gpu">
        <div className="max-w-[1024px] mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
          {/* Left: Logo */}
          <Link
            to={user ? (user.role === "admin" ? "/admin" : "/events") : "/"}
            onClick={() => setSearchOpen(false)}
            className="shrink-0 group flex items-center"
          >
            <PassEntryLogo size="sm" />
          </Link>

          {/* Center: Apple-minimal links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Global navigation">
            <NavLink to="/events" className={navLinkClass}>
              Events
            </NavLink>
            <NavLink to="/events/category/Music" className={navLinkClass}>
              Music
            </NavLink>
            <NavLink to="/events/category/Comedy" className={navLinkClass}>
              Comedy
            </NavLink>
            <NavLink to="/events/category/Workshops" className={navLinkClass}>
              Workshops
            </NavLink>
            <NavLink to="/events/category/Tech" className={navLinkClass}>
              Tech
            </NavLink>
            {user && user.role !== "admin" && (
              <NavLink to="/bookings" className={navLinkClass}>
                Bookings
              </NavLink>
            )}
            {user?.role === "admin" && (
              <NavLink to="/admin" className={navLinkClass}>
                Admin
              </NavLink>
            )}
          </nav>

          {/* Right: Search trigger + Compact account */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false);
                setSearchOpen((v) => !v);
              }}
              aria-label="Open search"
              aria-expanded={searchOpen}
              className="p-1.5 rounded-full text-[#1D1D1F]/80 hover:text-[#1D1D1F] hover:bg-black/5 transition-colors cursor-pointer"
            >
              {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </button>

            {!user ? (
              <div className="flex items-center gap-3">
                <Link to="/login" className="text-[12px] text-[#1D1D1F]/80 hover:text-[#1D1D1F] transition-colors">
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="text-[12px] font-medium px-3 py-1 rounded-full bg-[#0071E3] text-white hover:bg-[#0077ED] transition-colors"
                >
                  Get started
                </Link>
              </div>
            ) : (
              <div
                className="relative"
                onMouseEnter={openProfileMenu}
                onMouseLeave={scheduleCloseProfileMenu}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setProfileOpen((v) => !v);
                  }}
                  aria-expanded={profileOpen}
                  aria-label="Account menu"
                  className="flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-full border border-black/10 bg-white/80 hover:bg-white transition-all duration-200 cursor-pointer"
                >
                  {getImageUrl(user.profileImage) ? (
                    <img
                      src={getImageUrl(user.profileImage)}
                      alt={user.name}
                      className="h-6 w-6 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span className="h-6 w-6 rounded-full bg-[#1D1D1F] text-white text-[10px] font-semibold flex items-center justify-center">
                      {getInitials(user.name)}
                    </span>
                  )}
                  <span className="text-[12px] font-medium text-[#1D1D1F] max-w-[100px] truncate">
                    {user.name.split(" ")[0]}
                  </span>
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <div className="absolute right-0 top-full pt-2 z-50">
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.97 }}
                        transition={{ duration: 0.2, ease: APPLE_EASE }}
                        className="w-60 origin-top-right rounded-[18px] border border-black/8 bg-white shadow-lg py-2"
                      >
                        <div className="px-4 py-2.5 border-b border-black/8 flex items-center gap-3">
                          {getImageUrl(user.profileImage) ? (
                            <img
                              src={getImageUrl(user.profileImage)}
                              alt={user.name}
                              className="h-8 w-8 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <span className="h-8 w-8 rounded-full bg-[#1D1D1F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                              {getInitials(user.name)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#1D1D1F] truncate">{user.name}</p>
                            <p className="text-[11px] text-[#6E6E73] truncate">{user.email}</p>
                          </div>
                        </div>
                        <Link
                          to={user.role === "admin" ? "/admin/settings" : "/account"}
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors"
                        >
                          <UserIcon className="h-3.5 w-3.5 text-[#6E6E73]" />
                          Account Profile
                        </Link>
                        {user.role === "admin" ? (
                          <Link
                            to="/admin"
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors"
                          >
                            <LayoutDashboard className="h-3.5 w-3.5 text-[#6E6E73]" />
                            Admin Console
                          </Link>
                        ) : (
                          <Link
                            to="/bookings"
                            onClick={() => setProfileOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors"
                          >
                            <Ticket className="h-3.5 w-3.5 text-[#6E6E73]" />
                            My Bookings
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-[#D70015] hover:bg-[#D70015]/5 text-left transition-colors cursor-pointer"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Sign out
                        </button>
                      </motion.div>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Mobile controls */}
          <div className="flex md:hidden items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setSearchOpen((v) => !v);
              }}
              aria-label="Open search"
              className="p-2 rounded-full text-[#1D1D1F] hover:bg-black/5 cursor-pointer"
            >
              {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setMobileOpen((v) => !v);
              }}
              aria-label="Toggle menu"
              className="p-2 rounded-full text-[#1D1D1F] hover:bg-black/5 cursor-pointer"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

      </header>

      {/* Apple-style Full-Width Search Curtain */}
      <AnimatePresence>
        {searchOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setSearchOpen(false)}
              className="fixed inset-0 top-11 z-40 bg-black/35"
            />
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22, ease: APPLE_EASE }}
              className="fixed top-11 left-0 right-0 z-40 bg-[#FBFBFD] border-b border-black/10 shadow-lg"
            >
              <div className="max-w-[780px] mx-auto px-4 sm:px-6 py-7 space-y-6">
                <form onSubmit={handleSearchSubmit} className="flex items-center gap-3 border-b border-black/10 pb-3">
                  <Search className="h-5 w-5 text-[#86868B] shrink-0" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search events, artists, or categories..."
                    className="w-full text-lg sm:text-xl font-medium text-[#1D1D1F] placeholder:text-[#86868B] bg-transparent focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="submit"
                      className="shrink-0 text-xs font-medium px-3.5 py-1.5 rounded-full bg-[#0071E3] text-white hover:bg-[#0077ED] cursor-pointer"
                    >
                      Search
                    </button>
                  )}
                </form>

                {searchQuery.trim() ? (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#86868B] mb-3">
                      {searching ? "Searching..." : "Matching Events"}
                    </p>
                    {!searching && quickResults.length === 0 ? (
                      <p className="text-sm text-[#6E6E73]">
                        No published events matched "{searchQuery}". Press Enter to view all filters.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {quickResults.map((ev) => (
                          <li key={ev._id}>
                            <Link
                              to={`/events/${ev._id}`}
                              onClick={() => setSearchOpen(false)}
                              className="flex items-center justify-between gap-4 p-2.5 rounded-[12px] hover:bg-black/5 transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[#1D1D1F] truncate">{ev.title}</p>
                                <p className="text-xs text-[#6E6E73] truncate">
                                  {ev.location?.city} · {formatEventDate(ev.startDate)}
                                </p>
                              </div>
                              <span className="text-xs font-semibold text-[#0071E3] shrink-0">
                                {formatPriceFromPaise(ev.ticketPrice)}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#86868B] mb-3">
                      Quick Links
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {[
                        { label: "Explore all events", to: "/events" },
                        { label: "Music & Concerts", to: "/events/category/Music" },
                        { label: "Stand-up Comedy", to: "/events/category/Comedy" },
                        { label: "Tech & Workshops", to: "/events/category/Tech" },
                      ].map((item) => (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setSearchOpen(false)}
                          className="flex items-center gap-2 py-1.5 px-2 rounded-[10px] text-sm text-[#1D1D1F] hover:bg-black/5 hover:text-[#0071E3] transition-colors"
                        >
                          <ArrowRight className="h-3.5 w-3.5 text-[#86868B]" />
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Mobile Nav Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: APPLE_EASE }}
            className="fixed top-11 left-0 right-0 bottom-0 z-40 md:hidden bg-white px-6 py-6 overflow-y-auto space-y-4"
          >
            <Link to="/events" onClick={() => setMobileOpen(false)} className="block py-2 text-lg font-semibold text-[#1D1D1F] border-b border-black/8">
              Explore Events
            </Link>
            <Link to="/events/category/Music" onClick={() => setMobileOpen(false)} className="block py-2 text-base font-medium text-[#6E6E73]">
              Music
            </Link>
            <Link to="/events/category/Comedy" onClick={() => setMobileOpen(false)} className="block py-2 text-base font-medium text-[#6E6E73]">
              Comedy
            </Link>
            <Link to="/events/category/Workshops" onClick={() => setMobileOpen(false)} className="block py-2 text-base font-medium text-[#6E6E73]">
              Workshops
            </Link>
            <Link to="/events/category/Tech" onClick={() => setMobileOpen(false)} className="block py-2 text-base font-medium text-[#6E6E73]">
              Tech
            </Link>

            {!user ? (
              <div className="pt-4 flex flex-col gap-2.5">
                <Link to="/login" onClick={() => setMobileOpen(false)} className="text-center py-2.5 rounded-full border border-black/15 text-sm font-medium text-[#1D1D1F]">
                  Sign in
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="text-center py-2.5 rounded-full bg-[#0071E3] text-white text-sm font-medium">
                  Get started
                </Link>
              </div>
            ) : (
              <div className="pt-4 border-t border-black/8 space-y-2.5">
                <Link to="/account" onClick={() => setMobileOpen(false)} className="block py-2 text-base font-semibold text-[#1D1D1F]">
                  Account ({user.name})
                </Link>
                <Link
                  to={user.role === "admin" ? "/admin" : "/bookings"}
                  onClick={() => setMobileOpen(false)}
                  className="block py-2 text-base font-medium text-[#0071E3]"
                >
                  {user.role === "admin" ? "Admin Console" : "My Bookings"}
                </Link>
                <button type="button" onClick={handleLogout} className="block py-2 text-base text-[#D70015] cursor-pointer">
                  Sign out
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Search,
  Music,
  Laugh,
  Wrench,
  Sparkles,
  Trophy,
  Theater,
  Palette,
  Utensils,
  ChevronRight,
  Calendar,
} from "lucide-react";
import { eventService } from "../../services/event.service.js";
import EventCard from "../../components/events/EventCard.jsx";
import CategoryTile from "../../components/events/CategoryTile.jsx";
import Button from "../../components/ui/Button.jsx";
import { EventCardSkeleton } from "../../components/ui/Skeleton.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { APPLE_EASE, AppleReveal } from "../../components/motion/AppleMotion.jsx";

const HERO_IMAGES = [
  { src: "/images/hero-concert.jpg", alt: "Live music concert crowd under arena spotlights" },
  { src: "/images/hero-comedy.jpg", alt: "Intimate comedy club stage with warm spotlight" },
  { src: "/images/hero-tech.jpg", alt: "Modern keynote auditorium with audience" },
  { src: "/images/hero-festival.jpg", alt: "Evening outdoor cultural festival with string lights" },
];

function DecorativeQrTile({ color = "#1D1D1F", size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="10" height="10" rx="2" stroke={color} strokeWidth="2.2" />
      <rect x="5" y="5" width="4" height="4" rx="0.8" fill={color} />
      <rect x="24" y="2" width="10" height="10" rx="2" stroke={color} strokeWidth="2.2" />
      <rect x="27" y="5" width="4" height="4" rx="0.8" fill={color} />
      <rect x="2" y="24" width="10" height="10" rx="2" stroke={color} strokeWidth="2.2" />
      <rect x="5" y="27" width="4" height="4" rx="0.8" fill={color} />
      <rect x="15" y="3" width="3" height="3" rx="0.6" fill={color} />
      <rect x="19" y="7" width="3" height="3" rx="0.6" fill={color} />
      <rect x="15" y="15" width="4" height="4" rx="0.8" fill={color} />
      <rect x="21" y="15" width="3" height="3" rx="0.6" fill={color} />
      <rect x="28" y="15" width="5" height="3" rx="0.6" fill={color} />
      <rect x="3" y="16" width="3" height="4" rx="0.6" fill={color} />
      <rect x="9" y="17" width="3" height="3" rx="0.6" fill={color} />
      <rect x="16" y="22" width="3" height="4" rx="0.6" fill={color} />
      <rect x="22" y="21" width="4" height="4" rx="0.8" fill={color} />
      <rect x="29" y="22" width="4" height="3" rx="0.6" fill={color} />
      <rect x="16" y="29" width="4" height="4" rx="0.8" fill={color} />
      <rect x="23" y="28" width="3" height="5" rx="0.6" fill={color} />
      <rect x="29" y="28" width="4" height="4" rx="0.8" fill={color} />
    </svg>
  );
}

const CATEGORIES = [
  { name: "Music", icon: Music },
  { name: "Comedy", icon: Laugh },
  { name: "Workshops", icon: Wrench },
  { name: "Tech", icon: Sparkles },
  { name: "Theatre", icon: Theater },
  { name: "Sports", icon: Trophy },
  { name: "Arts & Culture", icon: Palette },
  { name: "Food", icon: Utensils },
];

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const reduced = useReducedMotion();

  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [slideIndex, setSlideIndex] = useState(0);
  // Mobile tap cycle: 0 = black center pass, 1 = left sage pass, 2 = right coral pass
  const [activePass, setActivePass] = useState(0);

  useEffect(() => {
    if (reduced || HERO_IMAGES.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % HERO_IMAGES.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [reduced]);

  const fetchPublished = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await eventService.getPublicEvents({ page: 1, limit: 6 });
      setEvents(res.data?.events || []);
    } catch (err) {
      setError(err.message || "Unable to load events.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPublished();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (city.trim()) params.set("city", city.trim());
    navigate(`/events${params.toString() ? `?${params.toString()}` : ""}`);
  };

  const activeSlide = HERO_IMAGES[slideIndex % HERO_IMAGES.length];

  return (
    <div>
      {/* Section 1: Full-Bleed Dark Hero with Smooth Cross-Fading Background Slideshow */}
      <section className="w-full min-h-[calc(100vh-44px)] min-h-[calc(100svh-44px)] bg-black text-white relative overflow-hidden flex flex-col items-center justify-center px-4 sm:px-6 py-16 sm:py-20">
        {/* Continuous cross-fading event photography with subtle Ken Burns zoom-in */}
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
          <AnimatePresence mode="sync">
            <motion.img
              key={activeSlide.src}
              src={activeSlide.src}
              alt={activeSlide.alt}
              decoding="async"
              initial={reduced ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 1 }}
              animate={reduced ? { opacity: 1, scale: 1 } : { opacity: 1, scale: 1.08 }}
              exit={{ opacity: 0 }}
              transition={
                reduced
                  ? { duration: 0 }
                  : {
                      opacity: { duration: 1.4, ease: "easeInOut" },
                      scale: { duration: 7.5, ease: "easeOut" },
                    }
              }
              className="absolute inset-0 w-full h-full object-cover transform-gpu will-change-transform"
            />
          </AnimatePresence>
          {/* Controlled cinematic scrim for Apple-sharp typography */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/50 to-black/85" />
        </div>

        <div className="max-w-[820px] w-full mx-auto text-center relative z-10">
          <motion.h1
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: APPLE_EASE }}
            className="text-[40px] sm:text-[62px] lg:text-[70px] font-bold tracking-[-0.03em] leading-[1.06]"
          >
            Live experiences.
            <br />
            <span className="text-[#D2D2D7]">Effortlessly booked.</span>
          </motion.h1>

          <p className="mt-5 text-base sm:text-xl text-[#D2D2D7] max-w-xl mx-auto leading-relaxed">
            Book seats in seconds and get instant digital passes on your phone.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/events">
              <Button size="lg">Explore events</Button>
            </Link>
            <Link to="/register">
              <Button variant="outlineLight" size="lg">
                Create account
              </Button>
            </Link>
          </div>
        </div>

        {/* Centered Search Bar */}
        <div className="max-w-[780px] w-full mx-auto mt-10 relative z-10">
          <form
            onSubmit={handleSearchSubmit}
            className="rounded-[20px] bg-[#141418]/80 border border-white/20 p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <div className="flex items-center gap-2.5 px-3.5 flex-1 min-w-0">
              <Search className="h-4 w-4 text-[#D2D2D7] shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search concerts, comedy, tech..."
                aria-label="Search events"
                className="w-full py-2.5 text-sm text-white bg-transparent focus:outline-none placeholder:text-[#A1A1A6]"
              />
            </div>
            <div className="sm:border-l border-white/20 px-3.5 sm:w-48">
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City (e.g. Bengaluru)"
                aria-label="Filter by city"
                className="w-full py-2.5 text-sm text-white bg-transparent focus:outline-none placeholder:text-[#A1A1A6]"
              />
            </div>
            <Button type="submit" className="shrink-0">
              Search
            </Button>
          </form>
        </div>
      </section>

      {/* Section 2: Apple Store-Style Showcase Ticket Cards */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-24">
        <AppleReveal className="mb-10">
          <h2 className="text-[26px] sm:text-[34px] font-bold tracking-[-0.025em] text-[#1D1D1F] leading-tight">
            The PassEntry experience.{" "}
            <span className="text-[#6E6E73] font-semibold">Built around every ticket.</span>
          </h2>
        </AppleReveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Blush Pink / Plum Split Apple Card — Digital Pass */}
          <AppleReveal delay={0.04}>
            <Link
              to="/events"
              className="apple-card group relative flex flex-col justify-between rounded-[26px] bg-[#FAD7EC] overflow-hidden h-[420px] p-7 text-left"
            >
              {/* Split lower accent band matching Apple Store reference */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[120px] bg-[#E87AB7]/75"
              />

              <div className="relative z-10">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#7D224E]">
                  Instant Passes
                </p>
                <h3 className="mt-1 text-[26px] font-bold tracking-[-0.025em] text-[#1D1D1F] leading-tight">
                  Skip the queue.
                </h3>
                <p className="mt-1.5 text-sm font-medium text-[#1D1D1F]/75">
                  Show your ticket right from your phone.
                </p>
              </div>

              {/* Ticket / Phone Pass Visual */}
              <div className="relative z-10 mt-6 mx-auto w-[86%] translate-y-6 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-3">
                <div className="rounded-t-[26px] bg-[#4A1C31] p-4 pb-8 text-white shadow-[0_10px_24px_rgba(0,0,0,0.2)] border border-white/15">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-white/60 pb-3 border-b border-dashed border-white/20">
                    <span>PassEntry</span>
                    <span>Admit One</span>
                  </div>
                  <div className="mt-3.5 space-y-1">
                    <p className="text-base font-semibold tracking-tight">Concerts &amp; Shows</p>
                    <p className="text-xs text-white/70">Ready to scan at entry</p>
                  </div>
                  <div className="mt-4 flex items-center gap-1.5">
                    <span className="h-6 w-1 bg-white/80 rounded-full" />
                    <span className="h-6 w-0.5 bg-white/50 rounded-full" />
                    <span className="h-6 w-1.5 bg-white/80 rounded-full" />
                    <span className="h-6 w-0.5 bg-white/50 rounded-full" />
                    <span className="h-6 w-1 bg-white/80 rounded-full" />
                    <span className="h-6 w-2 bg-white/80 rounded-full" />
                    <span className="h-6 w-0.5 bg-white/50 rounded-full" />
                    <span className="h-6 w-1.5 bg-white/80 rounded-full" />
                    <span className="h-6 w-1 bg-white/80 rounded-full" />
                  </div>
                </div>
              </div>

              <span
                aria-hidden="true"
                className="absolute bottom-5 right-5 z-20 h-9 w-9 rounded-full bg-white text-[#1D1D1F] flex items-center justify-center shadow-md transition-transform duration-200 group-hover:scale-105"
              >
                <ChevronRight className="h-4 w-4" />
              </span>
            </Link>
          </AppleReveal>

          {/* Card 2: Sky Blue Split Apple Card — Seat Hold */}
          <AppleReveal delay={0.1}>
            <Link
              to="/events"
              className="apple-card group relative flex flex-col justify-between rounded-[26px] bg-[#C8E0F4] overflow-hidden h-[420px] p-7 text-left"
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[120px] bg-[#1668A3]"
              />

              <div className="relative z-10">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0D4A78]">
                  No Rush
                </p>
                <h3 className="mt-1 text-[26px] font-bold tracking-[-0.025em] text-[#1D1D1F] leading-tight">
                  Seats held for you.
                </h3>
                <p className="mt-1.5 text-sm font-medium text-[#1D1D1F]/75">
                  Take 10 minutes to finish your booking.
                </p>
              </div>

              {/* Ticket Stub Visual */}
              <div className="relative z-10 mt-6 mx-auto w-[84%] translate-y-6 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-3">
                <div className="rounded-t-[24px] bg-white p-5 pb-9 text-[#1D1D1F] shadow-[0_10px_24px_rgba(0,0,0,0.14)] border border-black/10 relative">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[36px] font-bold tracking-[-0.04em] leading-none text-[#1D1D1F]">
                      10:00
                    </span>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0071E3]">
                      Held
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#6E6E73]">
                    Your chosen tickets stay saved while you pay.
                  </p>
                  <div className="mt-4 h-1.5 w-full rounded-full bg-[#E8E8ED] overflow-hidden">
                    <div className="h-full w-3/4 rounded-full bg-[#0071E3]" />
                  </div>
                </div>
              </div>

              <span
                aria-hidden="true"
                className="absolute bottom-5 right-5 z-20 h-9 w-9 rounded-full bg-white text-[#1D1D1F] flex items-center justify-center shadow-md transition-transform duration-200 group-hover:scale-105"
              >
                <ChevronRight className="h-4 w-4" />
              </span>
            </Link>
          </AppleReveal>

          {/* Card 3: Lavender Split Apple Card — Easy Checkout */}
          <AppleReveal delay={0.16}>
            <Link
              to="/bookings"
              className="apple-card group relative flex flex-col justify-between rounded-[26px] bg-[#D6C9F7] overflow-hidden h-[420px] p-7 text-left"
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[120px] bg-[#7F64D4]"
              />

              <div className="relative z-10">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C359B]">
                  Easy Checkout
                </p>
                <h3 className="mt-1 text-[26px] font-bold tracking-[-0.025em] text-[#1D1D1F] leading-tight">
                  Book in seconds.
                </h3>
                <p className="mt-1.5 text-sm font-medium text-[#1D1D1F]/75">
                  Pay easily with UPI, cards, or wallets.
                </p>
              </div>

              {/* Dark Pass Card Visual */}
              <div className="relative z-10 mt-6 mx-auto w-[88%] translate-y-6 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-3">
                <div className="rounded-t-[20px] bg-[#141417] p-5 pb-9 text-white shadow-[0_10px_24px_rgba(0,0,0,0.22)] border border-white/15">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-white/60">PE-8421</span>
                    <span className="text-[#34C759] font-semibold">Paid</span>
                  </div>
                  <div className="mt-4 space-y-2">
                    <div className="h-2.5 w-3/4 rounded-full bg-white/20" />
                    <div className="h-2.5 w-1/2 rounded-full bg-white/10" />
                  </div>
                  <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                    <span className="text-white/60">Status</span>
                    <span className="font-semibold text-white">Confirmed</span>
                  </div>
                </div>
              </div>

              <span
                aria-hidden="true"
                className="absolute bottom-5 right-5 z-20 h-9 w-9 rounded-full bg-white text-[#1D1D1F] flex items-center justify-center shadow-md transition-transform duration-200 group-hover:scale-105"
              >
                <ChevronRight className="h-4 w-4" />
              </span>
            </Link>
          </AppleReveal>
        </div>
      </section>

      {/* Section 3: Browse by Category */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-20">
        <AppleReveal className="flex items-end justify-between mb-6">
          <div>
            <h2 className="text-[24px] sm:text-[30px] font-bold text-[#1D1D1F] tracking-[-0.02em]">
              Browse by category.
            </h2>
          </div>
        </AppleReveal>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {CATEGORIES.map((cat, idx) => (
            <AppleReveal key={cat.name} delay={idx * 0.03} y={16}>
              <CategoryTile name={cat.name} icon={cat.icon} />
            </AppleReveal>
          ))}
        </div>
      </section>

      {/* Section 4: Upcoming Published Events */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-20">
        <AppleReveal className="flex items-end justify-between mb-8">
          <div>
            <h2 className="text-[24px] sm:text-[32px] font-bold text-[#1D1D1F] tracking-[-0.025em]">
              Upcoming events.
            </h2>
            <p className="text-sm text-[#6E6E73] mt-1">
              Published experiences open for booking right now.
            </p>
          </div>
          <Link to="/explore" className="text-sm font-medium text-[#0071E3] hover:underline inline-flex items-center gap-0.5">
            See all
            <ChevronRight className="h-4 w-4" />
          </Link>
        </AppleReveal>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <EventCardSkeleton />
            <EventCardSkeleton />
            <EventCardSkeleton />
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={fetchPublished} />
        ) : events.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No published events yet"
            description="Check back soon or sign in as an admin to publish your first event."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event, idx) => (
              <AppleReveal key={event._id} delay={idx * 0.06}>
                <EventCard event={event} index={idx} />
              </AppleReveal>
            ))}
          </div>
        )}
      </section>

      {/* Section 5: Apple Split-Editorial Closing Card with 3-Pass Fanning Deck */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-20">
        <AppleReveal>
          <div className="group relative rounded-[28px] bg-white border border-black/8 shadow-[0_2px_12px_rgba(0,0,0,0.05)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center min-h-[360px]">
            {/* Left Editorial Copy */}
            <div className="lg:col-span-5 p-8 sm:p-12 lg:p-14 relative z-20">
              <h2 className="text-[30px] sm:text-[38px] font-bold text-[#1D1D1F] tracking-[-0.03em] leading-[1.1]">
                Built for your next{" "}
                <span className="text-[#0071E3]">sellout.</span>
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#6E6E73] max-w-md leading-relaxed">
                Launch event pages, manage ticket sales in real time, and welcome guests smoothly at the gate.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-5">
                <Link
                  to="/events"
                  className="inline-flex items-center justify-center px-6 py-2.5 rounded-full border border-[#1D1D1F] text-sm font-medium text-[#1D1D1F] hover:bg-[#1D1D1F] hover:text-white transition-colors duration-200"
                >
                  Explore events
                </Link>
                <Link
                  to={user ? (user.role === "admin" ? "/admin" : "/bookings") : "/login"}
                  className="inline-flex items-center gap-0.5 text-sm font-medium text-[#0071E3] hover:underline"
                >
                  {user ? (user.role === "admin" ? "Open Console" : "My Bookings") : "Host an event"}
                  <ChevronRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Right: 3-Ticket Deck (Fans on desktop hover; cycles front card on mobile tap) */}
            <div
              role="button"
              tabIndex={0}
              aria-label="Tap to cycle through sample event passes"
              onClick={() => setActivePass((prev) => (prev + 1) % 3)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setActivePass((prev) => (prev + 1) % 3);
                }
              }}
              className="lg:col-span-7 relative h-[305px] sm:h-[360px] flex items-end justify-center overflow-hidden px-4 cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0071E3] focus-visible:ring-inset"
            >
              {/* Mobile tap dots & hint */}
              <div
                aria-hidden="true"
                className="sm:hidden absolute top-2 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 px-2.5 py-1 rounded-full bg-black/5"
              >
                {[0, 1, 2].map((idx) => (
                  <span
                    key={idx}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      activePass === idx ? "w-4 bg-[#1D1D1F]" : "w-1.5 bg-[#1D1D1F]/25"
                    }`}
                  />
                ))}
                <span className="text-[10px] font-medium text-[#6E6E73] ml-0.5">Tap</span>
              </div>

              {/* Left Pass — Sage Emerald (slot 1 on mobile) */}
              <div
                aria-hidden="true"
                className={`absolute bottom-0 w-48 sm:w-48 h-64 sm:h-68 rounded-t-[24px] sm:rounded-t-[22px] bg-[#DFF2E6] border border-[#166845]/15 p-4 sm:p-4 flex flex-col justify-between shadow-lg origin-bottom transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  activePass === 1
                    ? "z-30 translate-x-0 translate-y-0 rotate-0 scale-100 sm:z-10 sm:-translate-x-5 sm:translate-y-6 sm:-rotate-4 sm:scale-95"
                    : activePass === 2
                    ? "z-10 translate-x-6 translate-y-6 rotate-4 scale-95 sm:z-10 sm:-translate-x-5 sm:translate-y-6 sm:-rotate-4 sm:scale-95"
                    : "z-10 -translate-x-6 translate-y-6 -rotate-4 scale-95 sm:z-10 sm:-translate-x-5 sm:translate-y-6 sm:-rotate-4 sm:scale-95"
                } sm:group-hover:-translate-x-36 sm:group-hover:translate-y-2 sm:group-hover:-rotate-12 sm:group-hover:scale-100`}
              >
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#166845] text-white">
                    Music
                  </span>
                  <p className="mt-2.5 text-base font-bold tracking-tight text-[#143627] leading-snug">
                    Acoustic Evening
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#143627]/70">Sat · 7:30 PM</p>
                </div>

                <div className="my-2 flex items-center justify-between gap-2 rounded-[12px] bg-white/75 p-2 border border-[#166845]/10">
                  <div className="text-[10px] leading-tight text-[#143627]">
                    <p className="font-semibold uppercase tracking-wider text-[#166845]">Amphitheatre</p>
                    <p className="text-[#143627]/70 mt-0.5">General Entry</p>
                  </div>
                  <DecorativeQrTile color="#166845" size={32} />
                </div>

                <div className="pt-2.5 border-t border-dashed border-[#166845]/25 flex items-center justify-between text-[11px] font-semibold text-[#143627]">
                  <span>GATE 04</span>
                  <span>₹799</span>
                </div>
              </div>

              {/* Right Pass — Warm Terracotta Coral (slot 2 on mobile) */}
              <div
                aria-hidden="true"
                className={`absolute bottom-0 w-48 sm:w-48 h-64 sm:h-68 rounded-t-[24px] sm:rounded-t-[22px] bg-[#FCE4DC] border border-[#C84B31]/15 p-4 sm:p-4 flex flex-col justify-between shadow-lg origin-bottom transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  activePass === 2
                    ? "z-30 translate-x-0 translate-y-0 rotate-0 scale-100 sm:z-10 sm:translate-x-5 sm:translate-y-6 sm:rotate-4 sm:scale-95"
                    : activePass === 1
                    ? "z-10 -translate-x-6 translate-y-6 -rotate-4 scale-95 sm:z-10 sm:translate-x-5 sm:translate-y-6 sm:rotate-4 sm:scale-95"
                    : "z-10 translate-x-6 translate-y-6 rotate-4 scale-95 sm:z-10 sm:translate-x-5 sm:translate-y-6 sm:rotate-4 sm:scale-95"
                } sm:group-hover:translate-x-36 sm:group-hover:translate-y-2 sm:group-hover:rotate-12 sm:group-hover:scale-100`}
              >
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#C84B31] text-white">
                    Festival
                  </span>
                  <p className="mt-2.5 text-base font-bold tracking-tight text-[#3B1A12] leading-snug">
                    Indie Art &amp; Food
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#3B1A12]/70">Sun · 5:00 PM</p>
                </div>

                <div className="my-2 flex items-center justify-between gap-2 rounded-[12px] bg-white/75 p-2 border border-[#C84B31]/10">
                  <div className="text-[10px] leading-tight text-[#3B1A12]">
                    <p className="font-semibold uppercase tracking-wider text-[#C84B31]">Courtyard</p>
                    <p className="text-[#3B1A12]/70 mt-0.5">All-Day Pass</p>
                  </div>
                  <DecorativeQrTile color="#C84B31" size={32} />
                </div>

                <div className="pt-2.5 border-t border-dashed border-[#C84B31]/25 flex items-center justify-between text-[11px] font-semibold text-[#3B1A12]">
                  <span>LAWN B</span>
                  <span>₹499</span>
                </div>
              </div>

              {/* Center Pass — Matte Obsidian (slot 0 on mobile) */}
              <div
                aria-hidden="true"
                className={`relative w-48 sm:w-56 h-64 sm:h-[296px] rounded-t-[24px] bg-[#1D1D1F] text-white border border-white/15 p-5 flex flex-col justify-between shadow-[0_12px_26px_rgba(0,0,0,0.22)] origin-bottom transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  activePass === 0
                    ? "z-30 translate-x-0 translate-y-0 rotate-0 scale-100 sm:z-20 sm:translate-y-3"
                    : activePass === 1
                    ? "z-20 translate-x-6 translate-y-6 rotate-4 scale-95 sm:z-20 sm:translate-x-0 sm:translate-y-3 sm:rotate-0 sm:scale-100"
                    : "z-20 -translate-x-6 translate-y-6 -rotate-4 scale-95 sm:z-20 sm:translate-x-0 sm:translate-y-3 sm:rotate-0 sm:scale-100"
                } sm:group-hover:translate-y-0 sm:group-hover:scale-[1.03]`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-white/12 text-white">
                      Comedy
                    </span>
                    <span className="text-[10px] font-mono text-[#A1A1A6]">ADMIT 2</span>
                  </div>
                  <p className="mt-3 text-lg font-bold tracking-tight leading-snug">
                    Late Night Stand-Up
                  </p>
                  <p className="mt-0.5 text-xs text-[#A1A1A6]">Fri · 9:00 PM · Main Hall</p>
                </div>

                {/* Crisp Center QR Entry Tile */}
                <div className="my-2.5 flex items-center gap-3 rounded-[14px] bg-white/8 border border-white/10 p-2.5">
                  <div className="rounded-[10px] bg-white p-1.5 shrink-0">
                    <DecorativeQrTile color="#1D1D1F" size={42} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#2997FF]">
                      Gate Check-In
                    </p>
                    <p className="text-xs font-semibold text-white mt-0.5">Row C · 14–15</p>
                    <p className="text-[10px] text-[#A1A1A6] font-mono mt-0.5">DOORS 8:30 PM</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-dashed border-white/15 flex items-center justify-between text-xs">
                  <span className="text-[#A1A1A6] font-mono">PE-8941</span>
                  <span className="font-semibold text-white">₹999</span>
                </div>
              </div>
            </div>
          </div>
        </AppleReveal>
      </section>
    </div>
  );
}

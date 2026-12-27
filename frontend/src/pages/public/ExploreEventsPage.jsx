import { useEffect, useMemo, useState, useCallback } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { Search, X, Calendar, LayoutGrid, Columns3 } from "lucide-react";
import { eventService } from "../../services/event.service.js";
import EventCard from "../../components/events/EventCard.jsx";
import EventCarouselRow from "../../components/events/EventCarouselRow.jsx";
import Button from "../../components/ui/Button.jsx";
import { EventCardSkeleton } from "../../components/ui/Skeleton.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { AppleReveal } from "../../components/motion/AppleMotion.jsx";

const CATEGORY_OPTIONS = ["Music", "Comedy", "Workshops", "Tech", "Theatre", "Sports", "Arts & Culture", "Food"];

export default function ExploreEventsPage() {
  const { categoryParam } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState(searchParams.get("search") || "");
  const [cityInput, setCityInput] = useState(searchParams.get("city") || "");
  const [viewMode, setViewMode] = useState("grid"); // "grid" | "scroll"
  const category = categoryParam ? decodeURIComponent(categoryParam) : searchParams.get("category") || "";
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  useEffect(() => {
    setSearchInput(searchParams.get("search") || "");
    setCityInput(searchParams.get("city") || "");
  }, [searchParams]);

  const [events, setEvents] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalEvents, setTotalEvents] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await eventService.getPublicEvents({
        page: viewMode === "scroll" ? 1 : page,
        limit: viewMode === "scroll" ? 30 : 9,
        search: searchParams.get("search") || undefined,
        city: searchParams.get("city") || undefined,
        category: category || undefined,
      });
      setEvents(res.data?.events || []);
      setTotalPages(res.data?.totalPages || 1);
      setTotalEvents(res.data?.totalEvents || 0);
    } catch (err) {
      setError(err.message || "Failed to load events.");
    } finally {
      setLoading(false);
    }
  }, [page, searchParams, category, viewMode]);

  const scrollRows = useMemo(() => {
    const chunkSize = 6;
    const rows = [];
    for (let i = 0; i < events.length; i += chunkSize) {
      rows.push(events.slice(i, i + chunkSize));
    }
    return rows;
  }, [events]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const updateParam = (key, value) => {
    if (key === "category" && categoryParam) {
      const next = new URLSearchParams(searchParams);
      next.set("page", "1");
      const qs = next.toString();
      navigate(value ? `/events/category/${encodeURIComponent(value)}${qs ? `?${qs}` : ""}` : `/events${qs ? `?${qs}` : ""}`);
      return;
    }
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.set("page", "1");
    setSearchParams(next);
  };

  const handleApplyFilters = (e) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    if (searchInput.trim()) next.set("search", searchInput.trim());
    else next.delete("search");
    if (cityInput.trim()) next.set("city", cityInput.trim());
    else next.delete("city");
    next.set("page", "1");
    setSearchParams(next);
  };

  const clearAll = () => {
    setSearchInput("");
    setCityInput("");
    if (categoryParam) {
      navigate("/events");
    } else {
      setSearchParams({});
    }
  };

  const activeChips = [
    searchParams.get("search") && { key: "search", label: `Search: ${searchParams.get("search")}` },
    searchParams.get("city") && { key: "city", label: `City: ${searchParams.get("city")}` },
    category && { key: "category", label: `Category: ${category}` },
  ].filter(Boolean);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <AppleReveal className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] sm:text-[44px] font-bold text-[#1D1D1F] tracking-[-0.03em]">
            Explore events.
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[#6E6E73]">
            {loading ? "Searching published events..." : `${totalEvents} published event${totalEvents === 1 ? "" : "s"} available`}
          </p>
        </div>

        {/* View switcher: Normal Grid vs Apple-style horizontal scroll rows */}
        <div className="inline-flex items-center rounded-full bg-white border border-black/10 p-1 shadow-xs self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-pressed={viewMode === "grid"}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              viewMode === "grid"
                ? "bg-[#1D1D1F] text-white"
                : "text-[#6E6E73] hover:text-[#1D1D1F]"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode("scroll")}
            aria-pressed={viewMode === "scroll"}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              viewMode === "scroll"
                ? "bg-[#1D1D1F] text-white"
                : "text-[#6E6E73] hover:text-[#1D1D1F]"
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" />
            Scroll
          </button>
        </div>
      </AppleReveal>

      {/* Filters */}
      <form
        onSubmit={handleApplyFilters}
        className="admin-panel rounded-[22px] p-4 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <div className="relative">
          <Search className="h-4 w-4 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search title or keyword"
            aria-label="Search events"
            className="w-full pl-9 pr-3 py-2.5 rounded-[12px] border border-black/10 bg-white text-sm focus:outline-none focus:border-[#0071E3]"
          />
        </div>

        <input
          type="text"
          value={cityInput}
          onChange={(e) => setCityInput(e.target.value)}
          placeholder="City (e.g. Bengaluru)"
          aria-label="City filter"
          className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/10 bg-white text-sm focus:outline-none focus:border-[#0071E3]"
        />

        <select
          value={category}
          onChange={(e) => updateParam("category", e.target.value)}
          aria-label="Category filter"
          className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/10 bg-white text-sm focus:outline-none focus:border-[#0071E3]"
        >
          <option value="">All categories</option>
          {CATEGORY_OPTIONS.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        <Button type="submit" className="w-full">
          Apply filters
        </Button>
      </form>

      {/* Active filter chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => {
                if (chip.key === "search") setSearchInput("");
                if (chip.key === "city") setCityInput("");
                updateParam(chip.key, "");
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0071E3]/10 text-[#0071E3] text-xs font-medium cursor-pointer"
            >
              {chip.label}
              <X className="h-3.5 w-3.5" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAll}
            className="text-xs font-medium text-[#6E6E73] hover:text-[#1D1D1F] ml-1 cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <EventCardSkeleton />
          <EventCardSkeleton />
          <EventCardSkeleton />
          <EventCardSkeleton />
          <EventCardSkeleton />
          <EventCardSkeleton />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadEvents} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No events found"
          description="Try changing your city, keyword, or category filters."
        />
      ) : viewMode === "scroll" ? (
        <div className="space-y-12">
          {scrollRows.map((rowEvents, rowIdx) => (
            <AppleReveal key={`scroll-row-${rowIdx}`} delay={rowIdx * 0.05}>
              <div className="space-y-3">
                {scrollRows.length > 1 && (
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#86868B]">
                    More events · Row {rowIdx + 1}
                  </p>
                )}
                <EventCarouselRow events={rowEvents} rowIndex={rowIdx} />
              </div>
            </AppleReveal>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event, idx) => (
              <AppleReveal key={event._id} delay={idx * 0.04}>
                <EventCard event={event} index={idx} />
              </AppleReveal>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-12 flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => updateParam("page", String(page - 1))}
              >
                Previous
              </Button>
              <span className="text-xs font-medium text-[#6E6E73]">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => updateParam("page", String(page + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

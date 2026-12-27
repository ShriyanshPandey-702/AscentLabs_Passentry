import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import EventCard from "./EventCard.jsx";

export default function EventCarouselRow({ events = [], rowIndex = 0 }) {
  const scrollerRef = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = scrollerRef.current;
    if (!el) return;

    const onResize = () => updateScrollState();
    window.addEventListener("resize", onResize);
    el.addEventListener("scroll", updateScrollState, { passive: true });
    return () => {
      window.removeEventListener("resize", onResize);
      el.removeEventListener("scroll", updateScrollState);
    };
  }, [events, updateScrollState]);

  const scrollByCard = (direction) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(300, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction * step,
      behavior: "smooth",
    });
  };

  return (
    <div className="space-y-4">
      <div
        ref={scrollerRef}
        style={{ scrollbarWidth: "none" }}
        className="flex gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {events.map((event, idx) => (
          <div
            key={event._id}
            className="snap-start shrink-0 w-[82vw] max-w-[330px] sm:w-[320px] lg:w-[340px]"
          >
            <EventCard event={event} index={rowIndex * 6 + idx} />
          </div>
        ))}
      </div>

      {/* Apple Store-style circular chevron controls at bottom right */}
      {(canPrev || canNext) && (
        <div className="flex items-center justify-end gap-2.5 pr-1">
          <button
            type="button"
            aria-label="Scroll events left"
            disabled={!canPrev}
            onClick={() => scrollByCard(-1)}
            className="h-9 w-9 rounded-full bg-[#E8E8ED]/90 hover:bg-[#DCDCE2] text-[#1D1D1F] flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Scroll events right"
            disabled={!canNext}
            onClick={() => scrollByCard(1)}
            className="h-9 w-9 rounded-full bg-[#E8E8ED]/90 hover:bg-[#DCDCE2] text-[#1D1D1F] flex items-center justify-center transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

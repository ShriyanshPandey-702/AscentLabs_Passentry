import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, MapPin, ChevronRight } from "lucide-react";
import { formatEventDateTime, formatPriceFromPaise, getImageUrl } from "../../utils/format.js";
import { extractPastelPaletteFromImage } from "../../utils/imageColor.js";
import Badge from "../ui/Badge.jsx";

const FALLBACK_PALETTES = [
  {
    wash: "linear-gradient(160deg, #E2EFFB 0%, #C8E0F4 100%)",
    borderColor: "rgba(22, 104, 163, 0.42)",
    eyebrowColor: "#0D4A78",
  },
  {
    wash: "linear-gradient(160deg, #ECF8F0 0%, #DFF2E6 100%)",
    borderColor: "rgba(22, 104, 69, 0.42)",
    eyebrowColor: "#166845",
  },
  {
    wash: "linear-gradient(160deg, #EAE3FC 0%, #D6C9F7 100%)",
    borderColor: "rgba(127, 100, 212, 0.48)",
    eyebrowColor: "#4C359B",
  },
  {
    wash: "linear-gradient(160deg, #FCE7F3 0%, #FAD7EC 100%)",
    borderColor: "rgba(232, 122, 183, 0.55)",
    eyebrowColor: "#7D224E",
  },
  {
    wash: "linear-gradient(160deg, #FDF0EB 0%, #FCE4DC 100%)",
    borderColor: "rgba(200, 75, 49, 0.42)",
    eyebrowColor: "#C84B31",
  },
  {
    wash: "linear-gradient(160deg, #FDF6DF 0%, #F9E9BE 100%)",
    borderColor: "rgba(180, 83, 9, 0.36)",
    eyebrowColor: "#92400E",
  },
  {
    wash: "linear-gradient(160deg, #E4F5F3 0%, #CCEBE7 100%)",
    borderColor: "rgba(15, 118, 110, 0.36)",
    eyebrowColor: "#115E59",
  },
  {
    wash: "linear-gradient(160deg, #EAEFFD 0%, #D7E1FA 100%)",
    borderColor: "rgba(59, 91, 219, 0.36)",
    eyebrowColor: "#2B449E",
  },
];

function getFallbackIndex(eventId = "", index) {
  if (typeof index === "number" && index >= 0) {
    return index % FALLBACK_PALETTES.length;
  }
  let sum = 0;
  for (let i = 0; i < eventId.length; i++) {
    sum += eventId.charCodeAt(i);
  }
  return sum % FALLBACK_PALETTES.length;
}

export default function EventCard({ event, index }) {
  const [imagePalette, setImagePalette] = useState(null);
  const bannerUrl = getImageUrl(event?.bannerImage);

  useEffect(() => {
    let active = true;
    if (!bannerUrl) {
      setImagePalette(null);
      return;
    }

    const runExtract = () => {
      extractPastelPaletteFromImage(bannerUrl).then((res) => {
        if (active) setImagePalette(res);
      });
    };

    if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(runExtract, { timeout: 600 });
      return () => {
        active = false;
        window.cancelIdleCallback(idleId);
      };
    }

    const timer = setTimeout(runExtract, 80);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [bannerUrl]);

  const isSoldOut =
    typeof event.totalCapacity === "number" &&
    typeof event.bookedCount === "number" &&
    event.bookedCount >= event.totalCapacity;

  const locationLabel = [event.location?.venue, event.location?.city]
    .filter(Boolean)
    .join(", ");

  const palette = imagePalette || FALLBACK_PALETTES[getFallbackIndex(event._id, index)];

  return (
    <Link
      to={`/events/${event._id}`}
      style={{ "--hover-border": palette.borderColor }}
      className="apple-card group relative flex flex-col justify-between rounded-[24px] bg-white overflow-hidden focus-visible:outline-2 focus-visible:outline-[#0071E3]"
    >
      {/* Dynamic pastel hover wash extracted from the event photo */}
      <span
        aria-hidden="true"
        style={{ backgroundImage: palette.wash }}
        className="pointer-events-none absolute inset-0 rounded-[24px] opacity-0 group-hover:opacity-100 transition-opacity duration-250 ease-out"
      />

      {/* Framed Photo Inside Card Border */}
      <div className="relative z-10">
        <div className="px-4 pt-4">
          <div className="relative aspect-[16/10] rounded-[16px] bg-[#F5F5F7] border border-black/10 group-hover:border-[var(--hover-border)] overflow-hidden transition-colors duration-250">
            {bannerUrl ? (
              <img
                src={bannerUrl}
                alt={event.title}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
              />
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F5F5F7] to-[#E8E8ED] text-[#86868B] px-4 text-center transition-transform duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02]">
                <Calendar className="h-7 w-7 mb-2 text-[#1D1D1F]/40" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em]">{event.category}</span>
              </div>
            )}

            {isSoldOut && (
              <div className="absolute top-3 left-3">
                <Badge status="cancelled">Sold out</Badge>
              </div>
            )}
          </div>
        </div>

        {/* Ticket-notch seam */}
        <div className="relative mt-4">
          <span
            aria-hidden="true"
            className="absolute -left-2 -top-2 h-4 w-4 rounded-full bg-[#F5F5F7] opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          />
          <span
            aria-hidden="true"
            className="absolute -right-2 -top-2 h-4 w-4 rounded-full bg-[#F5F5F7] opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          />
          <div className="mx-6 border-t border-dashed border-transparent group-hover:border-black/10 transition-colors duration-300" />
        </div>

        {/* Content */}
        <div className="px-6 pt-3.5 pb-3 space-y-2">
          {event.category && (
            <p
              style={{ color: palette.eyebrowColor }}
              className="text-[12px] font-semibold tracking-[-0.01em]"
            >
              {event.category}
            </p>
          )}

          <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-[#1D1D1F] leading-snug line-clamp-2 min-h-[52px]">
            {event.title}
          </h3>

          <div className="space-y-1 pt-1 text-xs text-[#6E6E73]">
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#86868B]" />
              <span className="truncate">{formatEventDateTime(event.startDate)}</span>
            </div>
            {locationLabel && (
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#86868B]" />
                <span className="truncate">{locationLabel}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Price + Black Hover Circular Chevron Button */}
      <div className="relative z-10 px-6 pb-6 pt-3 flex items-center justify-between gap-3">
        <div>
          <span className="text-sm font-semibold text-[#1D1D1F]">
            {formatPriceFromPaise(event.ticketPrice)}
          </span>
          <span className="text-xs text-[#6E6E73] ml-1">onwards</span>
        </div>

        <span
          aria-hidden="true"
          className="h-8 w-8 rounded-full bg-[#F5F5F7] group-hover:bg-[#1D1D1F] text-[#1D1D1F] group-hover:text-white flex items-center justify-center transition-colors duration-200 shrink-0"
        >
          <ChevronRight className="h-4 w-4" />
        </span>
      </div>
    </Link>
  );
}

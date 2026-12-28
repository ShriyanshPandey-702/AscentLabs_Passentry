import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Calendar, MapPin, Ticket, Clock, ArrowLeft, Minus, Plus } from "lucide-react";
import { eventService } from "../../services/event.service.js";
import { bookingService } from "../../services/booking.service.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { formatEventDateTime, formatPriceFromPaise, getImageUrl } from "../../utils/format.js";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageSkeleton } from "../../components/ui/Skeleton.jsx";
import { AppleReveal, ParallaxFrame } from "../../components/motion/AppleMotion.jsx";

export default function EventDetailsPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [quantity, setQuantity] = useState(1);
  const [bookingError, setBookingError] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);

  const loadEvent = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await eventService.getEventById(eventId);
      setEvent(res.data);
    } catch (err) {
      setError(err.message || "Event not found.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvent();
  }, [eventId]);

  if (loading) return <PageSkeleton />;
  if (error || !event) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <ErrorState message={error || "Event not found."} onRetry={loadEvent} />
      </div>
    );
  }

  const now = new Date();
  const remainingSeats = Math.max(0, (event.totalCapacity || 0) - (event.bookedCount || 0));
  const regOpen =
    new Date(event.registrationStart) <= now &&
    new Date(event.registrationEnd) >= now &&
    new Date(event.startDate) > now;
  const canBook = event.status === "published" && regOpen && remainingSeats > 0;
  const totalPaise = (event.ticketPrice || 0) * quantity;

  const handleBook = async () => {
    setBookingError("");
    if (!user) {
      navigate("/login", { state: { from: `/events/${eventId}` } });
      return;
    }
    if (user.role === "admin") {
      setBookingError("Admin accounts cannot book tickets. Please sign in with a user account.");
      return;
    }

    setBookingLoading(true);
    try {
      const res = await bookingService.createBooking(event._id, quantity);
      const createdBooking = res.data;
      navigate(`/my-bookings/${createdBooking.bookingId}`);
    } catch (err) {
      setBookingError(err.message || "Unable to create booking.");
    } finally {
      setBookingLoading(false);
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        to="/explore"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0071E3] hover:underline mb-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to events
      </Link>

      {/* Parallax Cover */}
      <ParallaxFrame
        offset={28}
        className="rounded-[26px] border border-black/8 bg-[#F5F5F7] aspect-[16/7] max-h-[460px] mb-10"
      >
        {getImageUrl(event.bannerImage) ? (
          <img src={getImageUrl(event.bannerImage)} alt={event.title} decoding="async" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#F5F5F7] to-[#E8E8ED] text-[#86868B]">
            <Calendar className="h-10 w-10 mb-2 text-[#1D1D1F]/40" />
            <span className="text-xs font-semibold uppercase tracking-[0.14em]">{event.category}</span>
          </div>
        )}
      </ParallaxFrame>

      {/* Content + Booking Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <AppleReveal className="lg:col-span-8 space-y-8">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge status="completed">{event.category}</Badge>
              {event.status && event.status !== "published" && (
                <Badge status={event.status}>{event.status}</Badge>
              )}
            </div>
            <h1 className="text-[32px] sm:text-[44px] font-bold text-[#1D1D1F] tracking-[-0.03em] leading-[1.08]">
              {event.title}
            </h1>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-6 rounded-[22px] bg-white shadow-[2px_4px_14px_rgba(0,0,0,0.05)]">
            <div className="flex items-start gap-3">
              <Calendar className="h-5 w-5 text-[#0071E3] mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#86868B]">Date &amp; Time</p>
                <p className="text-sm font-semibold text-[#1D1D1F] mt-1">{formatEventDateTime(event.startDate)}</p>
                <p className="text-xs text-[#6E6E73]">Ends {formatEventDateTime(event.endDate)}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-[#0071E3] mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#86868B]">Venue</p>
                <p className="text-sm font-semibold text-[#1D1D1F] mt-1">{event.location?.venue}</p>
                <p className="text-xs text-[#6E6E73]">
                  {[event.location?.address, event.location?.city, event.location?.state, event.location?.country]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xl font-bold tracking-[-0.02em] text-[#1D1D1F] mb-3">About this event</h2>
            <p className="text-sm sm:text-base text-[#6E6E73] whitespace-pre-line leading-relaxed">
              {event.description}
            </p>
          </div>

          {Array.isArray(event.images) && event.images.some((img) => getImageUrl(img)) && (
            <div className="space-y-3">
              <h2 className="text-xl font-bold tracking-[-0.02em] text-[#1D1D1F]">Event gallery</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {event.images.map((img, idx) => {
                  const src = getImageUrl(img);
                  if (!src) return null;
                  return (
                    <div
                      key={img._id || src || idx}
                      className="aspect-[16/10] rounded-[16px] bg-[#F5F5F7] border border-black/8 overflow-hidden"
                    >
                      <img
                        src={src}
                        alt={`${event.title} gallery ${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="p-5 rounded-[20px] bg-white shadow-[2px_4px_14px_rgba(0,0,0,0.05)] space-y-1.5 text-sm text-[#6E6E73]">
            <div className="flex items-center gap-2 font-semibold text-[#1D1D1F]">
              <Clock className="h-4 w-4 text-[#0071E3]" />
              Registration window
            </div>
            <p className="text-xs sm:text-sm">
              Opens {formatEventDateTime(event.registrationStart)} · Closes {formatEventDateTime(event.registrationEnd)}
            </p>
          </div>
        </AppleReveal>

        {/* Booking Panel */}
        <aside className="lg:col-span-4 rounded-[24px] bg-white p-6 space-y-5 lg:sticky lg:top-16 shadow-[2px_6px_22px_rgba(0,0,0,0.08)]">
          <div className="flex items-baseline justify-between">
            <div>
              <p className="text-xs font-medium text-[#6E6E73]">Ticket price</p>
              <p className="text-3xl font-bold tracking-[-0.02em] text-[#1D1D1F] mt-0.5">
                {formatPriceFromPaise(event.ticketPrice)}
              </p>
            </div>
            <span className="text-xs font-medium text-[#6E6E73]">
              {remainingSeats} / {event.totalCapacity} left
            </span>
          </div>

          <div className="pt-4 border-t border-black/8 flex items-center justify-between">
            <span className="text-sm font-medium text-[#1D1D1F]">Quantity</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1 || !canBook}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="h-9 w-9 rounded-full border border-black/15 flex items-center justify-center text-[#1D1D1F] hover:bg-[#F5F5F7] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-6 text-center text-sm font-semibold">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={quantity >= remainingSeats || !canBook}
                onClick={() => setQuantity((q) => Math.min(remainingSeats, q + 1))}
                className="h-9 w-9 rounded-full border border-black/15 flex items-center justify-center text-[#1D1D1F] hover:bg-[#F5F5F7] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-black/8 flex items-center justify-between text-sm">
            <span className="text-[#6E6E73]">Total payable</span>
            <span className="text-xl font-bold tracking-[-0.02em] text-[#1D1D1F]">
              {formatPriceFromPaise(totalPaise)}
            </span>
          </div>

          {bookingError && (
            <div className="p-3 rounded-[12px] bg-[#D70015]/10 border border-[#D70015]/20 text-xs text-[#D70015]">
              {bookingError}
            </div>
          )}

          <Button onClick={handleBook} disabled={!canBook} loading={bookingLoading} className="w-full" size="lg">
            <Ticket className="h-4 w-4" />
            {remainingSeats === 0
              ? "Sold out"
              : !regOpen
              ? "Registration closed"
              : user
              ? "Book tickets"
              : "Sign in to book"}
          </Button>

          <p className="text-[11px] text-[#86868B] text-center leading-relaxed">
            Your seats are held for 10 minutes while you complete checkout.
          </p>
        </aside>
      </div>
    </div>
  );
}

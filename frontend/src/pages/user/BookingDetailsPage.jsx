import { useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  CreditCard,
  CheckCircle2,
  Clock,
  XCircle,
  QrCode,
  Copy,
  Check,
  Download,
  Ticket,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { bookingService } from "../../services/booking.service.js";
import { eventService } from "../../services/event.service.js";
import { paymentService } from "../../services/payment.service.js";
import { ticketService } from "../../services/ticket.service.js";
import { useAuth } from "../../context/AuthContext.jsx";
import {
  formatEventDateTime,
  formatPriceFromPaise,
  getImageUrl,
} from "../../utils/format.js";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import BookingConfetti from "../../components/ui/BookingConfetti.jsx";
import { PageSkeleton } from "../../components/ui/Skeleton.jsx";
import { APPLE_EASE } from "../../components/motion/AppleMotion.jsx";

function formatCountdown(msRemaining) {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function BookingDetailsPage() {
  const { bookingId } = useParams();
  const { user } = useAuth();
  const reducedMotion = useReducedMotion();

  const [booking, setBooking] = useState(null);
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [showCancelForm, setShowCancelForm] = useState(false);

  const [tickets, setTickets] = useState([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [qrByTicketId, setQrByTicketId] = useState({});
  const [qrLoadingId, setQrLoadingId] = useState("");
  const [qrError, setQrError] = useState("");

  const [copiedId, setCopiedId] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [justConfirmed, setJustConfirmed] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const triggerCelebration = useCallback(() => {
    setJustConfirmed(true);
    setShowConfetti(true);
  }, []);

  const loadBooking = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await bookingService.getBookingById(bookingId);
      const b = res.data;
      setBooking(b);

      if (b?.event && typeof b.event === "object") {
        setEvent(b.event);
      } else if (b?.event) {
        try {
          const evRes = await eventService.getEventById(b.event);
          setEvent(evRes.data);
        } catch {
          setEvent(null);
        }
      }

      if (b?.status === "confirmed") {
        // Trigger subtle one-time celebration on first view of a confirmed booking
        try {
          const seenKey = `passentry_celebrated_${b.bookingId}`;
          if (!sessionStorage.getItem(seenKey)) {
            sessionStorage.setItem(seenKey, "1");
            triggerCelebration();
          }
        } catch {
          // ignore storage errors
        }

        setTicketsLoading(true);
        try {
          const tRes = await ticketService.getMyTickets({ page: 1, limit: 50 });
          const allUserTickets = tRes.data?.tickets || [];
          const matching = allUserTickets
            .filter((t) => (t.booking?.bookingId || t.booking) === b.bookingId)
            .sort((a, c) => (a.attendeeIndex || 0) - (c.attendeeIndex || 0));
          setTickets(matching);
        } catch {
          setTickets([]);
        } finally {
          setTicketsLoading(false);
        }
      } else {
        setTickets([]);
      }
    } catch (err) {
      setError(err.message || "Booking not found.");
    } finally {
      setLoading(false);
    }
  }, [bookingId, triggerCelebration]);

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  // Live 1-second countdown timer for pending bookings
  useEffect(() => {
    if (booking?.status !== "pending" || !booking?.expiresAt) return;
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [booking?.status, booking?.expiresAt]);

  const handleLoadQR = async (ticketId) => {
    if (qrByTicketId[ticketId]) {
      setQrByTicketId((prev) => {
        const next = { ...prev };
        delete next[ticketId];
        return next;
      });
      return;
    }

    setQrError("");
    setQrLoadingId(ticketId);
    try {
      const res = await ticketService.getTicketQR(ticketId);
      if (res.data?.qrCode) {
        setQrByTicketId((prev) => ({ ...prev, [ticketId]: res.data.qrCode }));
      }
    } catch (err) {
      setQrError(err.message || "Unable to generate QR code for this ticket.");
    } finally {
      setQrLoadingId("");
    }
  };

  const handleDownloadQR = (ticketId, dataUrl) => {
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `${ticketId}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleCopyBookingId = async () => {
    if (!booking?.bookingId) return;
    try {
      await navigator.clipboard.writeText(booking.bookingId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const handlePayNow = async () => {
    setActionError("");
    setActionSuccess("");
    if (typeof window.Razorpay !== "function") {
      setActionError("Payment window failed to load. Please refresh the page.");
      return;
    }

    setActionLoading(true);
    try {
      const orderRes = await paymentService.createOrder(booking.bookingId);
      const order = orderRes.data;

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "PassEntry",
        description: `Pass booking ${order.bookingId}`,
        order_id: order.razorpayOrderId,
        prefill: user ? { name: user.name, email: user.email } : undefined,
        handler: async (response) => {
          try {
            const verifyRes = await paymentService.verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            const d = verifyRes.data;
            if (d.success) {
              setActionSuccess("Your seats are locked and your QR passes are ready.");
              triggerCelebration();
              try {
                sessionStorage.setItem(`passentry_celebrated_${booking.bookingId}`, "1");
              } catch {
                // ignore
              }
              await loadBooking();
            } else {
              setActionError(d.message || "Payment could not confirm the booking.");
            }
          } catch (err) {
            setActionError(err.message || "Payment verification failed.");
          } finally {
            setActionLoading(false);
          }
        },
        modal: {
          ondismiss: () => {
            setActionLoading(false);
            setActionError("Payment window closed before completion.");
          },
        },
      });

      rzp.on("payment.failed", (resp) => {
        setActionLoading(false);
        setActionError(resp?.error?.description || "Payment could not be completed. Please try again.");
      });

      rzp.open();
    } catch (err) {
      setActionLoading(false);
      setActionError(err.message || "Unable to initiate payment.");
    }
  };

  const handleCancelBooking = async () => {
    setActionError("");
    setActionSuccess("");
    setActionLoading(true);
    try {
      await bookingService.cancelBooking(booking.bookingId, cancelReason.trim());
      setActionSuccess("Booking cancelled and reserved capacity released.");
      setShowCancelForm(false);
      await loadBooking();
    } catch (err) {
      setActionError(err.message || "Unable to cancel booking.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfettiComplete = useCallback(() => {
    setShowConfetti(false);
  }, []);

  if (loading) return <PageSkeleton />;
  if (error || !booking) {
    return (
      <div className="max-w-[900px] mx-auto px-4 py-12">
        <ErrorState message={error || "Booking not found."} onRetry={loadBooking} />
      </div>
    );
  }

  const isPending = booking.status === "pending";
  const isConfirmed = booking.status === "confirmed";
  const isCancelled = booking.status === "cancelled";
  const isExpiredStatus = booking.status === "expired";

  const expiresAtMs = booking.expiresAt ? new Date(booking.expiresAt).getTime() : 0;
  const remainingMs = isPending && expiresAtMs ? Math.max(0, expiresAtMs - nowMs) : 0;
  const isExpired = isExpiredStatus || (isPending && expiresAtMs > 0 && remainingMs <= 0);

  const bannerUrl = getImageUrl(event?.bannerImage);
  const fullAddress = event?.location
    ? [
        event.location.venue,
        event.location.address,
        event.location.city,
        event.location.state,
        event.location.country,
      ]
        .filter(Boolean)
        .join(", ")
    : "";
  const mapsUrl = fullAddress
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fullAddress)}`
    : "";

  return (
    <>
      <BookingConfetti active={showConfetti} onComplete={handleConfettiComplete} />

      <div className="max-w-[980px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {/* Top Back Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <Link
            to="/bookings"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0071E3] hover:text-[#0077ED] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to My Bookings
          </Link>

          {isConfirmed && (
            <button
              type="button"
              onClick={triggerCelebration}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-[#1D1D1F] bg-white border border-black/10 hover:bg-[#F5F5F7] transition-colors cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#0071E3]" />
              Replay celebration
            </button>
          )}
        </div>

        {/* Main Ticket Card */}
        <motion.div
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: reducedMotion ? 0.15 : 0.45, ease: APPLE_EASE }}
          className="rounded-[28px] bg-white border border-black/8 shadow-[0_12px_40px_rgba(0,0,0,0.06)] overflow-hidden"
        >
          {/* Pass Hero Header */}
          <div className="relative bg-[#111113] text-white overflow-hidden">
            {bannerUrl ? (
              <>
                <img
                  src={bannerUrl}
                  alt={event?.title || "Event banner"}
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111113] via-[#111113]/75 to-[#111113]/55" />
              </>
            ) : (
              <div
                aria-hidden="true"
                className="absolute inset-0 opacity-75"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 85% 20%, rgba(0, 113, 227, 0.35), transparent 52%), radial-gradient(circle at 10% 90%, rgba(52, 199, 89, 0.2), transparent 48%)",
                }}
              />
            )}

            <div className="relative z-10 p-6 sm:p-9 lg:p-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
              <div className="space-y-3 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyBookingId}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-[11px] font-mono tracking-[0.08em] text-[#64D2FF] transition-colors cursor-pointer"
                    title="Copy booking reference"
                  >
                    {booking.bookingId}
                    {copiedId ? (
                      <Check className="h-3 w-3 text-[#34C759]" />
                    ) : (
                      <Copy className="h-3 w-3 opacity-75" />
                    )}
                  </button>
                  {copiedId && (
                    <span className="text-[11px] font-medium text-[#34C759]">Copied</span>
                  )}
                  {event?.category && (
                    <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/12 text-[11px] font-medium text-white/85">
                      {event.category}
                    </span>
                  )}
                </div>

                <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-tight">
                  {event?.title || "Event Pass"}
                </h1>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#D1D1D6]">
                  {event?.startDate && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-[#64D2FF]" />
                      {formatEventDateTime(event.startDate)}
                    </span>
                  )}
                  {event?.location?.city && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-[#64D2FF]" />
                      {[event.location.venue, event.location.city].filter(Boolean).join(", ")}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end gap-2.5 shrink-0">
                <Badge status={isExpired && isPending ? "expired" : booking.status}>
                  {isExpired && isPending ? "expired" : booking.status}
                </Badge>
                <div className="text-right">
                  <p className="text-[11px] text-[#A1A1A6]">
                    {isConfirmed ? "Total paid" : "Amount due"}
                  </p>
                  <p className="text-xl sm:text-2xl font-bold tracking-[-0.02em] tabular-nums">
                    {formatPriceFromPaise(booking.finalAmount)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Perforated Ticket Seam with Side Notches */}
          <div className="relative h-6 bg-white flex items-center" aria-hidden="true">
            <span className="w-6 h-6 -ml-3 rounded-full bg-[#F5F5F7] border border-black/8 shrink-0" />
            <div className="flex-1 border-t-2 border-dashed border-black/10 mx-2" />
            <span className="w-6 h-6 -mr-3 rounded-full bg-[#F5F5F7] border border-black/8 shrink-0" />
          </div>

          {/* Body */}
          <div className="px-6 sm:px-9 lg:px-10 pb-8 sm:pb-10 pt-2 space-y-6">
            {/* Celebration / Success Banner (single unified callout) */}
            {isConfirmed && (justConfirmed || actionSuccess) && (
              <motion.div
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: reducedMotion ? 0.15 : 0.35, ease: APPLE_EASE }}
                className="rounded-[20px] bg-gradient-to-r from-[#00802B]/10 via-[#34C759]/10 to-[#0071E3]/8 border border-[#00802B]/20 p-4 sm:p-5 flex items-center gap-4"
              >
                <motion.div
                  initial={reducedMotion ? false : { scale: 0.5, rotate: -15 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: "spring", stiffness: 320, damping: 18 }}
                  className="h-11 w-11 rounded-full bg-[#00802B] text-white flex items-center justify-center shrink-0"
                >
                  <CheckCircle2 className="h-6 w-6" />
                </motion.div>
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-bold text-[#1D1D1F]">
                    You&apos;re going to {event?.title || "this event"}!
                  </p>
                  <p className="text-xs text-[#424245] mt-0.5">
                    {actionSuccess || "Payment verified and your attendee QR passes are ready below."}
                  </p>
                </div>
              </motion.div>
            )}

            {actionError && (
              <div className="p-3.5 rounded-[14px] bg-[#D70015]/10 border border-[#D70015]/20 text-sm text-[#D70015] flex items-center gap-2">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>{actionError}</span>
              </div>
            )}

            {!isConfirmed && actionSuccess && (
              <div className="p-3.5 rounded-[14px] bg-[#00802B]/10 border border-[#00802B]/20 text-sm text-[#00802B] flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{actionSuccess}</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Primary Action / Passes Column */}
              <div className="lg:col-span-7 space-y-5">
                {isConfirmed && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Ticket className="h-4 w-4 text-[#0071E3]" />
                        <h2 className="text-base font-bold tracking-[-0.02em] text-[#1D1D1F]">
                          Attendee Passes
                        </h2>
                      </div>
                      <span className="text-xs font-medium text-[#6E6E73]">
                        {ticketsLoading
                          ? "Loading..."
                          : `${tickets.length || booking.quantity} pass${(tickets.length || booking.quantity) === 1 ? "" : "es"}`}
                      </span>
                    </div>

                    {qrError && (
                      <div className="p-3 rounded-[12px] bg-[#D70015]/10 border border-[#D70015]/20 text-xs text-[#D70015]">
                        {qrError}
                      </div>
                    )}

                    {tickets.length > 0 ? (
                      <div className="space-y-3">
                        {tickets.map((t, idx) => {
                          const qrSrc = qrByTicketId[t.ticketId];
                          const statusStyle =
                            t.ticketStatus === "active"
                              ? "confirmed"
                              : t.ticketStatus === "used"
                              ? "completed"
                              : "cancelled";

                          return (
                            <motion.div
                              key={t.ticketId}
                              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: reducedMotion ? 0.15 : 0.3,
                                delay: reducedMotion ? 0 : idx * 0.05,
                                ease: APPLE_EASE,
                              }}
                              className="rounded-[22px] border border-black/10 bg-[#FBFBFD] p-5 space-y-4"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-[#1D1D1F]">
                                    Attendee #{t.attendeeIndex}
                                  </p>
                                  <p className="text-xs font-mono text-[#6E6E73] mt-0.5 truncate">
                                    {t.ticketId}
                                  </p>
                                </div>
                                <Badge status={statusStyle}>{t.ticketStatus}</Badge>
                              </div>

                              {qrSrc && (
                                <motion.div
                                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  transition={{ duration: 0.22, ease: APPLE_EASE }}
                                  className="rounded-[18px] bg-white border border-black/8 p-5 flex flex-col items-center gap-3"
                                >
                                  <img
                                    src={qrSrc}
                                    alt={`QR Code for ${t.ticketId}`}
                                    className="w-48 h-48 object-contain"
                                  />
                                  <div className="text-center space-y-0.5">
                                    <p className="text-xs font-semibold text-[#1D1D1F]">
                                      Show this QR at the gate
                                    </p>
                                    <p className="text-[11px] font-mono text-[#86868B]">
                                      {t.ticketId}
                                    </p>
                                  </div>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleDownloadQR(t.ticketId, qrSrc)}
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    Save QR PNG
                                  </Button>
                                </motion.div>
                              )}

                              {t.ticketStatus === "active" ? (
                                <Button
                                  type="button"
                                  variant={qrSrc ? "outline" : "primary"}
                                  size="md"
                                  loading={qrLoadingId === t.ticketId}
                                  onClick={() => handleLoadQR(t.ticketId)}
                                  className="w-full"
                                >
                                  <QrCode className="h-4 w-4" />
                                  {qrSrc ? "Hide QR Pass" : "Show QR Pass"}
                                </Button>
                              ) : (
                                <p className="text-xs text-[#6E6E73]">
                                  {t.ticketStatus === "used" && t.checkedInAt
                                    ? `Checked in on ${formatEventDateTime(t.checkedInAt)}`
                                    : `This pass is currently ${t.ticketStatus}.`}
                                </p>
                              )}
                            </motion.div>
                          );
                        })}
                      </div>
                    ) : !ticketsLoading ? (
                      <div className="rounded-[18px] border border-black/10 bg-[#F5F5F7] p-5 text-sm text-[#6E6E73]">
                        Present booking reference{" "}
                        <span className="font-mono font-semibold text-[#1D1D1F]">
                          {booking.bookingId}
                        </span>{" "}
                        at the venue entrance.
                      </div>
                    ) : null}
                  </div>
                )}

                {isPending && (
                  <div className="rounded-[22px] border border-black/10 bg-[#FBFBFD] p-5 sm:p-6 space-y-5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#B25000]">
                        <Clock className="h-4 w-4 shrink-0" />
                        {isExpired ? "Payment window expired" : "Complete payment to lock seats"}
                      </div>
                      {!isExpired && expiresAtMs > 0 && (
                        <span className="px-3 py-1 rounded-full bg-[#FF9F0A]/15 text-[#B25000] text-xs font-mono font-bold tabular-nums">
                          {formatCountdown(remainingMs)}
                        </span>
                      )}
                    </div>

                    {!isExpired && (
                      <Button onClick={handlePayNow} loading={actionLoading} size="lg" className="w-full">
                        <CreditCard className="h-4 w-4" />
                        Pay {formatPriceFromPaise(booking.finalAmount)}
                      </Button>
                    )}

                    <div className="pt-3 border-t border-black/8">
                      {!showCancelForm ? (
                        <button
                          type="button"
                          onClick={() => setShowCancelForm(true)}
                          className="text-xs font-medium text-[#6E6E73] hover:text-[#D70015] transition-colors cursor-pointer"
                        >
                          Need to cancel this reservation?
                        </button>
                      ) : (
                        <div className="space-y-2.5">
                          <label htmlFor="cancel-reason" className="block text-xs font-medium text-[#6E6E73]">
                            Reason for cancellation (optional)
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              id="cancel-reason"
                              type="text"
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              placeholder="Changed plans"
                              className="flex-1 px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3] bg-white"
                            />
                            <Button
                              variant="outline"
                              onClick={handleCancelBooking}
                              loading={actionLoading}
                              className="text-[#D70015] border-[#D70015]/25 hover:bg-[#D70015]/8"
                            >
                              Cancel booking
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {(isCancelled || isExpiredStatus) && (
                  <div className="rounded-[22px] border border-black/10 bg-[#F5F5F7] p-6 space-y-2">
                    <p className="text-sm font-bold text-[#1D1D1F]">
                      {isCancelled ? "This booking was cancelled" : "This booking expired"}
                    </p>
                    <p className="text-xs text-[#6E6E73]">
                      {booking.cancellationReason
                        ? `Reason: ${booking.cancellationReason}`
                        : "Reserved seats have been released back to event capacity."}
                    </p>
                    {event?._id && (
                      <Link to={`/events/${event._id}`} className="inline-block pt-2">
                        <Button size="sm" variant="outline">
                          View event
                        </Button>
                      </Link>
                    )}
                  </div>
                )}
              </div>

              {/* Order Summary & Venue Sidebar */}
              <div className="lg:col-span-5 space-y-4">
                <div className="rounded-[22px] bg-[#F5F5F7] p-5 sm:p-6 space-y-3.5 text-sm">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#86868B]">
                    Order Summary
                  </h2>

                  <div className="flex justify-between gap-4">
                    <span className="text-[#6E6E73]">Attendee</span>
                    <span className="font-medium text-[#1D1D1F] text-right truncate">
                      {user?.name || "—"}
                    </span>
                  </div>

                  <div className="flex justify-between gap-4">
                    <span className="text-[#6E6E73]">Email</span>
                    <span className="font-medium text-[#1D1D1F] text-right truncate">
                      {user?.email || "—"}
                    </span>
                  </div>

                  <div className="flex justify-between gap-4">
                    <span className="text-[#6E6E73]">Tickets</span>
                    <span className="font-medium text-[#1D1D1F] tabular-nums">
                      {booking.quantity} × {formatPriceFromPaise(booking.unitPrice)}
                    </span>
                  </div>

                  {booking.discountAmount > 0 && (
                    <div className="flex justify-between gap-4">
                      <span className="text-[#6E6E73]">Discount</span>
                      <span className="font-medium text-[#00802B] tabular-nums">
                        −{formatPriceFromPaise(booking.discountAmount)}
                      </span>
                    </div>
                  )}

                  <div className="pt-3 border-t border-black/10 flex justify-between items-baseline">
                    <span className="font-semibold text-[#1D1D1F]">
                      {isConfirmed ? "Total paid" : "Total payable"}
                    </span>
                    <span className="text-lg font-bold text-[#1D1D1F] tabular-nums">
                      {formatPriceFromPaise(booking.finalAmount)}
                    </span>
                  </div>

                  {booking.confirmedAt && (
                    <p className="text-[11px] text-[#86868B] pt-1">
                      Confirmed on {formatEventDateTime(booking.confirmedAt)}
                    </p>
                  )}
                </div>

                {fullAddress && (
                  <div className="rounded-[22px] border border-black/8 bg-white p-5 space-y-2.5">
                    <div className="flex items-start gap-2.5 text-sm">
                      <MapPin className="h-4 w-4 text-[#0071E3] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1D1D1F]">
                          {event.location.venue}
                        </p>
                        <p className="text-xs text-[#6E6E73] mt-0.5 leading-relaxed">
                          {[
                            event.location.address,
                            event.location.city,
                            event.location.state,
                            event.location.country,
                          ]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      </div>
                    </div>
                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0071E3] hover:underline pt-1"
                      >
                        Open in Google Maps
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </>
  );
}

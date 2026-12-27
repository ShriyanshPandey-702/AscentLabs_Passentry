import { useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Calendar, MapPin, CreditCard, CheckCircle2, Clock, XCircle, QrCode } from "lucide-react";
import { bookingService } from "../../services/booking.service.js";
import { eventService } from "../../services/event.service.js";
import { paymentService } from "../../services/payment.service.js";
import { ticketService } from "../../services/ticket.service.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { formatEventDateTime, formatPriceFromPaise } from "../../utils/format.js";
import Badge from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageSkeleton } from "../../components/ui/Skeleton.jsx";
import { AppleReveal } from "../../components/motion/AppleMotion.jsx";

export default function BookingDetailsPage() {
  const { bookingId } = useParams();
  const { user } = useAuth();

  const [booking, setBooking] = useState(null);
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [tickets, setTickets] = useState([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [qrByTicketId, setQrByTicketId] = useState({});
  const [qrLoadingId, setQrLoadingId] = useState("");
  const [qrError, setQrError] = useState("");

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
  }, [bookingId]);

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

  useEffect(() => {
    loadBooking();
  }, [loadBooking]);

  const handlePayNow = async () => {
    setActionError("");
    setActionSuccess("");
    if (typeof window.Razorpay !== "function") {
      setActionError("Razorpay Checkout failed to load. Please refresh the page.");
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
              setActionSuccess(d.message || "Payment verified and booking confirmed.");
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
        setActionError(resp?.error?.description || "Payment failed in Razorpay Checkout.");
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
      await loadBooking();
    } catch (err) {
      setActionError(err.message || "Unable to cancel booking.");
    } finally {
      setActionLoading(false);
    }
  };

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
  const isExpired = isPending && booking.expiresAt && new Date(booking.expiresAt) <= new Date();

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <Link
        to="/my-bookings"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0071E3] hover:underline mb-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Bookings
      </Link>

      {/* Apple Wallet Style Pass */}
      <AppleReveal className="rounded-[26px] border border-black/10 bg-white overflow-hidden shadow-sm">
        <div className="bg-black text-white p-7 sm:p-9 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.12em] text-[#2997FF]">
              {booking.bookingId}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] mt-1.5">
              {event?.title || "Event Pass"}
            </h1>
            {event?.startDate && (
              <p className="text-xs sm:text-sm text-[#A1A1A6] mt-1.5 inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                {formatEventDateTime(event.startDate)}
              </p>
            )}
          </div>
          <Badge status={booking.status} className="self-start sm:self-center">
            {booking.status}
          </Badge>
        </div>

        <div className="p-7 sm:p-9 space-y-6">
          {actionSuccess && (
            <div className="p-3.5 rounded-[14px] bg-[#00802B]/10 border border-[#00802B]/20 text-sm text-[#00802B] flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {actionSuccess}
            </div>
          )}

          {actionError && (
            <div className="p-3.5 rounded-[14px] bg-[#D70015]/10 border border-[#D70015]/20 text-sm text-[#D70015] flex items-center gap-2">
              <XCircle className="h-4 w-4 shrink-0" />
              {actionError}
            </div>
          )}

          {event?.location && (
            <div className="flex items-start gap-2.5 text-sm text-[#6E6E73]">
              <MapPin className="h-4 w-4 text-[#0071E3] mt-0.5 shrink-0" />
              <span>
                {event.location.venue}, {event.location.address}, {event.location.city}, {event.location.state}
              </span>
            </div>
          )}

          <div className="rounded-[18px] bg-[#F5F5F7] p-5 space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-[#6E6E73]">Attendee</span>
              <span className="font-medium text-[#1D1D1F]">{user?.name} ({user?.email})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E6E73]">Tickets</span>
              <span className="font-medium text-[#1D1D1F]">
                {booking.quantity} × {formatPriceFromPaise(booking.unitPrice)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E6E73]">Discount</span>
              <span className="font-medium text-[#1D1D1F]">
                {formatPriceFromPaise(booking.discountAmount || 0)}
              </span>
            </div>
            <div className="pt-3 border-t border-black/10 flex justify-between text-base font-bold text-[#1D1D1F]">
              <span>Final amount</span>
              <span>{formatPriceFromPaise(booking.finalAmount)}</span>
            </div>
          </div>

          {isConfirmed && (
            <div className="space-y-4">
              <div className="p-4 rounded-[16px] border border-[#00802B]/20 bg-[#00802B]/5 text-sm text-[#1D1D1F] space-y-1">
                <p className="font-semibold text-[#00802B]">Booking confirmed</p>
                <p className="text-xs text-[#6E6E73]">
                  Present your attendee QR pass or booking reference{" "}
                  <span className="font-mono font-semibold text-[#1D1D1F]">{booking.bookingId}</span> at the venue entrance.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#1D1D1F]">Attendee Passes</h2>
                  {ticketsLoading && (
                    <span className="text-xs text-[#6E6E73]">Loading passes...</span>
                  )}
                </div>

                {qrError && (
                  <div className="p-3 rounded-[12px] bg-[#D70015]/10 border border-[#D70015]/20 text-xs text-[#D70015]">
                    {qrError}
                  </div>
                )}

                {tickets.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {tickets.map((t) => {
                      const qrSrc = qrByTicketId[t.ticketId];
                      const statusStyle =
                        t.ticketStatus === "active"
                          ? "confirmed"
                          : t.ticketStatus === "used"
                          ? "completed"
                          : "cancelled";
                      return (
                        <div
                          key={t.ticketId}
                          className="rounded-[18px] border border-black/10 bg-[#FBFBFD] p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <p className="text-xs font-semibold text-[#1D1D1F]">
                                Attendee #{t.attendeeIndex}
                              </p>
                              <p className="text-[11px] font-mono text-[#6E6E73]">{t.ticketId}</p>
                            </div>
                            <Badge status={statusStyle}>{t.ticketStatus}</Badge>
                          </div>

                          {qrSrc && (
                            <div className="rounded-[14px] bg-white border border-black/8 p-3 flex flex-col items-center gap-2">
                              <img
                                src={qrSrc}
                                alt={`QR Code for ${t.ticketId}`}
                                className="w-44 h-44 object-contain"
                              />
                              <p className="text-[11px] text-[#6E6E73]">
                                Scan at venue gate
                              </p>
                            </div>
                          )}

                          {t.ticketStatus === "active" ? (
                            <Button
                              type="button"
                              variant={qrSrc ? "outline" : "primary"}
                              size="sm"
                              loading={qrLoadingId === t.ticketId}
                              onClick={() => handleLoadQR(t.ticketId)}
                              className="w-full"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              {qrSrc ? "Hide QR Pass" : "Show QR Pass"}
                            </Button>
                          ) : (
                            <p className="text-[11px] text-[#6E6E73]">
                              {t.ticketStatus === "used" && t.checkedInAt
                                ? `Checked in ${formatEventDateTime(t.checkedInAt)}`
                                : `Pass status: ${t.ticketStatus}`}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {isPending && (
            <div className="space-y-4 pt-3 border-t border-black/8">
              <div className="flex items-center gap-2 text-xs text-[#B25000] font-medium">
                <Clock className="h-4 w-4" />
                {isExpired
                  ? "Payment window has expired."
                  : `Complete payment before ${formatEventDateTime(booking.expiresAt)}`}
              </div>

              {!isExpired && (
                <Button onClick={handlePayNow} loading={actionLoading} size="lg" className="w-full">
                  <CreditCard className="h-4 w-4" />
                  Pay {formatPriceFromPaise(booking.finalAmount)} with Razorpay
                </Button>
              )}

              <div className="pt-3 border-t border-black/8 space-y-2.5">
                <label htmlFor="cancel-reason" className="block text-xs font-medium text-[#6E6E73]">
                  Need to cancel? (optional reason)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="cancel-reason"
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Reason for cancellation"
                    className="flex-1 px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]"
                  />
                  <Button variant="outline" onClick={handleCancelBooking} loading={actionLoading}>
                    Cancel booking
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </AppleReveal>
    </div>
  );
}

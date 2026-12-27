import { useState } from "react";
import { QrCode, CheckCircle2, XCircle, Upload, ShieldCheck } from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout.jsx";
import { ticketService } from "../../services/ticket.service.js";
import { formatEventDateTime } from "../../utils/format.js";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";

export default function VerifyTicketPage() {
  const [token, setToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [verifiedData, setVerifiedData] = useState(null);
  const [scanHistory, setScanHistory] = useState([]);

  const submitToken = async (rawToken) => {
    const cleaned = rawToken.trim();
    setError("");
    setVerifiedData(null);

    if (!/^[0-9a-fA-F]{64}$/.test(cleaned)) {
      return setError("QR token must be a valid 64-character hexadecimal ticket token.");
    }

    setSubmitting(true);
    try {
      const res = await ticketService.verifyTicket(cleaned);
      const data = res.data;
      setVerifiedData(data);
      setScanHistory((prev) => [
        {
          id: data.ticketId,
          attendee: data.user?.name || "Attendee",
          event: data.event?.title || "Event",
          checkedInAt: data.checkedInAt || new Date().toISOString(),
          ok: true,
        },
        ...prev.slice(0, 9),
      ]);
      setToken("");
    } catch (err) {
      const msg = err.errors?.[0]?.message || err.message || "Ticket verification failed.";
      setError(msg);
      setScanHistory((prev) => [
        {
          id: `${cleaned.slice(0, 12)}...`,
          attendee: msg,
          event: "Rejected",
          checkedInAt: new Date().toISOString(),
          ok: false,
        },
        ...prev.slice(0, 9),
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await submitToken(token);
  };

  const handleDecodeQrImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");

    if (typeof window === "undefined" || !("BarcodeDetector" in window)) {
      return setError(
        "Your browser does not support built-in QR image decoding. Please paste the scanned 64-character QR token directly."
      );
    }

    try {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const bitmap = await createImageBitmap(file);
      const codes = await detector.detect(bitmap);
      if (!codes.length || !codes[0].rawValue) {
        return setError("No QR code detected in the uploaded image.");
      }
      const detected = codes[0].rawValue.trim();
      setToken(detected);
      await submitToken(detected);
    } catch {
      setError("Could not read QR code from the selected image.");
    }
  };

  return (
    <AdminLayout
      title="Gate Check-In"
      subtitle="Verify attendee QR passes atomically and prevent duplicate entry"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <form onSubmit={handleSubmit} className="admin-panel rounded-[24px] p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between gap-3 border-b border-black/8 pb-3">
              <div className="flex items-center gap-2.5">
                <QrCode className="h-5 w-5 text-[#0071E3]" />
                <h2 className="text-base font-bold tracking-[-0.02em] text-[#1D1D1F]">
                  Verify Ticket Token
                </h2>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0071E3] hover:underline cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                Scan QR Image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleDecodeQrImage}
                  className="hidden"
                />
              </label>
            </div>

            {error && (
              <div className="p-3.5 rounded-[14px] bg-[#D70015]/10 border border-[#D70015]/20 text-sm text-[#D70015] flex items-center gap-2">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {verifiedData && (
              <div className="p-4 rounded-[16px] bg-[#00802B]/10 border border-[#00802B]/25 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#00802B]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Check-In Approved
                  </div>
                  <Badge status="confirmed">{verifiedData.ticketStatus}</Badge>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#1D1D1F]">
                  <p><span className="text-[#6E6E73]">Ticket ID:</span> <span className="font-mono font-semibold">{verifiedData.ticketId}</span></p>
                  <p><span className="text-[#6E6E73]">Attendee #:</span> <span className="font-semibold">{verifiedData.attendeeIndex}</span></p>
                  <p><span className="text-[#6E6E73]">Holder:</span> <span className="font-semibold">{verifiedData.user?.name || "—"}</span></p>
                  <p><span className="text-[#6E6E73]">Booking:</span> <span className="font-mono">{verifiedData.booking?.bookingId || "—"}</span></p>
                  <p className="sm:col-span-2"><span className="text-[#6E6E73]">Event:</span> <span className="font-semibold">{verifiedData.event?.title || "—"}</span></p>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="qr-token" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
                Scanned QR Token (64-char hex)
              </label>
              <input
                id="qr-token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste scanned 64-character hex token..."
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm font-mono text-[#1D1D1F] focus:outline-none focus:border-[#0071E3]"
              />
            </div>

            <Button type="submit" loading={submitting} size="lg" className="w-full">
              <ShieldCheck className="h-4 w-4" />
              Verify &amp; Check In Attendee
            </Button>
          </form>
        </div>

        <div className="lg:col-span-5 admin-panel rounded-[24px] p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#1D1D1F]">Recent Gate Scans</h2>
          {scanHistory.length === 0 ? (
            <p className="text-xs text-[#6E6E73]">
              No scans performed in this session yet.
            </p>
          ) : (
            <ul className="divide-y divide-black/6">
              {scanHistory.map((item, idx) => (
                <li key={`${item.id}-${idx}`} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-semibold text-[#1D1D1F] truncate">{item.id}</p>
                    <p className="text-xs text-[#6E6E73] truncate">{item.attendee}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge status={item.ok ? "confirmed" : "cancelled"}>
                      {item.ok ? "Checked In" : "Denied"}
                    </Badge>
                    <p className="text-[10px] text-[#86868B] mt-1">
                      {formatEventDateTime(item.checkedInAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  QrCode,
  Camera,
  CameraOff,
  Upload,
  Keyboard,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ShieldCheck,
  ClipboardPaste,
  Trash2,
  Volume2,
  VolumeX,
  RotateCcw,
} from "lucide-react";
import AdminLayout from "../../components/layout/AdminLayout.jsx";
import { ticketService } from "../../services/ticket.service.js";
import { formatEventDateTime } from "../../utils/format.js";
import Button from "../../components/ui/Button.jsx";
import Badge from "../../components/ui/Badge.jsx";
import { APPLE_EASE } from "../../components/motion/AppleMotion.jsx";

const HEX_64_RE = /^[0-9a-fA-F]{64}$/;
const ISO_TS_RE = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g;

function prettifyBackendMessage(message = "") {
  return String(message).replace(ISO_TS_RE, (iso) => formatEventDateTime(iso));
}

function playFeedbackTone(type) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "success") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(990, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.start();
      osc.stop(ctx.currentTime + 0.26);
    } else {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(240, ctx.currentTime);
      osc.frequency.setValueAtTime(190, ctx.currentTime + 0.11);
      gain.gain.setValueAtTime(0.09, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    }
    setTimeout(() => ctx.close().catch(() => {}), 350);
  } catch {
    // Audio playback unavailable
  }
}

export default function VerifyTicketPage() {
  const reducedMotion = useReducedMotion();
  const [mode, setMode] = useState("manual"); // "manual" | "upload" | "camera"
  const [token, setToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null); // { kind: "success" | "duplicate" | "error", message, data? }
  const [scanHistory, setScanHistory] = useState([]);
  const [historyFilter, setHistoryFilter] = useState("all"); // "all" | "approved" | "denied"
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [dragActive, setDragActive] = useState(false);

  // Camera state
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanLoopRef = useRef(null);
  const lastScannedRef = useRef({ value: "", ts: 0 });
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const stopCamera = useCallback(() => {
    if (scanLoopRef.current) {
      cancelAnimationFrame(scanLoopRef.current);
      scanLoopRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  useEffect(() => {
    if (mode !== "camera") {
      stopCamera();
    }
  }, [mode, stopCamera]);

  const submitToken = useCallback(
    async (rawToken) => {
      const cleaned = String(rawToken || "").trim();
      setResult(null);

      if (!HEX_64_RE.test(cleaned)) {
        const msg = "Please enter a valid pass code.";
        setResult({ kind: "error", message: msg });
        if (soundEnabled) playFeedbackTone("error");
        return;
      }

      setSubmitting(true);
      try {
        const res = await ticketService.verifyTicket(cleaned);
        const data = res.data;
        setResult({
          kind: "success",
          message: "Attendee verified and checked in successfully.",
          data,
        });
        if (soundEnabled) playFeedbackTone("success");
        setScanHistory((prev) => [
          {
            key: `${data.ticketId}-${Date.now()}`,
            id: data.ticketId,
            label: data.user?.name || `Attendee #${data.attendeeIndex}`,
            detail: data.event?.title || "Event Pass",
            checkedInAt: data.checkedInAt || new Date().toISOString(),
            kind: "approved",
          },
          ...prev.slice(0, 24),
        ]);
        setToken("");
      } catch (err) {
        const rawMsg =
          err.errors?.[0]?.message || err.message || "Ticket verification failed.";
        const prettyMsg = prettifyBackendMessage(rawMsg);
        const isDuplicate =
          err.status === 409 || /already been checked in/i.test(rawMsg);

        setResult({
          kind: isDuplicate ? "duplicate" : "error",
          message: prettyMsg,
          tokenPreview: `${cleaned.slice(0, 10)}…${cleaned.slice(-6)}`,
        });
        if (soundEnabled) playFeedbackTone("error");
        setScanHistory((prev) => [
          {
            key: `deny-${cleaned.slice(0, 8)}-${Date.now()}`,
            id: `${cleaned.slice(0, 12)}…`,
            label: prettyMsg,
            detail: isDuplicate ? "Duplicate Scan" : "Rejected",
            checkedInAt: new Date().toISOString(),
            kind: isDuplicate ? "duplicate" : "denied",
          },
          ...prev.slice(0, 24),
        ]);
      } finally {
        setSubmitting(false);
      }
    },
    [soundEnabled]
  );

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    await submitToken(token);
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        const cleaned = text.trim();
        setToken(cleaned);
        setResult(null);
      }
    } catch {
      setResult({
        kind: "error",
        message: "Clipboard access denied. Paste manually with Cmd/Ctrl + V.",
      });
    }
  };

  const decodeImageFile = async (file) => {
    if (!file) return;
    setResult(null);

    if (typeof window === "undefined" || !("BarcodeDetector" in window)) {
      setResult({
        kind: "error",
        message:
          "Your browser cannot scan QR images directly. Switch to the Token tab and paste the pass code.",
      });
      return;
    }

    try {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const bitmap = await createImageBitmap(file);
      const codes = await detector.detect(bitmap);
      if (!codes.length || !codes[0].rawValue) {
        setResult({
          kind: "error",
          message: "No QR code detected in this image. Try a clearer, well-lit screenshot.",
        });
        return;
      }
      const detected = codes[0].rawValue.trim();
      setToken(detected);
      await submitToken(detected);
    } catch {
      setResult({
        kind: "error",
        message: "Could not decode QR code from the selected file.",
      });
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await decodeImageFile(file);
  };

  const startCamera = async () => {
    setCameraError("");
    setResult(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is not available in this browser or context.");
      return;
    }
    if (!("BarcodeDetector" in window)) {
      setCameraError(
        "Live camera scanning isn't supported in this browser. Use the Image or Token tab instead."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);

      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const detectFrame = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          if (videoRef.current.readyState >= 2) {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              const value = codes[0].rawValue.trim();
              const now = Date.now();
              if (
                value !== lastScannedRef.current.value ||
                now - lastScannedRef.current.ts > 4000
              ) {
                lastScannedRef.current = { value, ts: now };
                setToken(value);
                await submitToken(value);
              }
            }
          }
        } catch {
          // ignore transient frame read errors
        }
        scanLoopRef.current = requestAnimationFrame(detectFrame);
      };
      scanLoopRef.current = requestAnimationFrame(detectFrame);
    } catch {
      setCameraError("Camera permission denied or no camera device found.");
      stopCamera();
    }
  };

  const stats = useMemo(() => {
    const approved = scanHistory.filter((s) => s.kind === "approved").length;
    const denied = scanHistory.length - approved;
    const lastScan = scanHistory[0]?.checkedInAt || null;
    return { total: scanHistory.length, approved, denied, lastScan };
  }, [scanHistory]);

  const filteredHistory = useMemo(() => {
    if (historyFilter === "approved") {
      return scanHistory.filter((s) => s.kind === "approved");
    }
    if (historyFilter === "denied") {
      return scanHistory.filter((s) => s.kind !== "approved");
    }
    return scanHistory;
  }, [scanHistory, historyFilter]);

  const trimmedLen = token.trim().length;
  const isValidFormat = HEX_64_RE.test(token.trim());

  return (
    <AdminLayout
      title="Gate Check-In"
      subtitle="Scan attendee QR passes and prevent duplicate entry"
      actions={
        <button
          type="button"
          onClick={() => setSoundEnabled((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-black/10 text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors cursor-pointer"
          title="Toggle audio feedback chimes"
        >
          {soundEnabled ? (
            <>
              <Volume2 className="h-3.5 w-3.5 text-[#0071E3]" />
              Sound on
            </>
          ) : (
            <>
              <VolumeX className="h-3.5 w-3.5 text-[#86868B]" />
              Muted
            </>
          )}
        </button>
      }
    >
      {/* Live Session Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="admin-panel rounded-[20px] p-5">
          <p className="text-xs font-medium text-[#6E6E73]">Session Scans</p>
          <p className="text-2xl font-bold text-[#1D1D1F] mt-1 tabular-nums">{stats.total}</p>
        </div>
        <div className="admin-panel rounded-[20px] p-5">
          <p className="text-xs font-medium text-[#6E6E73]">Approved</p>
          <p className="text-2xl font-bold text-[#00802B] mt-1 tabular-nums">{stats.approved}</p>
        </div>
        <div className="admin-panel rounded-[20px] p-5">
          <p className="text-xs font-medium text-[#6E6E73]">Denied / Duplicate</p>
          <p className="text-2xl font-bold text-[#D70015] mt-1 tabular-nums">{stats.denied}</p>
        </div>
        <div className="admin-panel rounded-[20px] p-5">
          <p className="text-xs font-medium text-[#6E6E73]">Last Scan</p>
          <p className="text-sm font-semibold text-[#1D1D1F] mt-2 truncate">
            {stats.lastScan ? formatEventDateTime(stats.lastScan) : "Waiting for scan"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Scanner Panel */}
        <div className="lg:col-span-7 space-y-5">
          <div className="admin-panel rounded-[24px] p-6 sm:p-8 space-y-6">
            {/* Header + Segmented Mode Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/8 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-[12px] bg-[#0071E3]/10 text-[#0071E3] flex items-center justify-center">
                  <QrCode className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold tracking-[-0.02em] text-[#1D1D1F]">
                    Verify Ticket Pass
                  </h2>
                  <p className="text-[11px] text-[#6E6E73]">
                    Fast gate check-in
                  </p>
                </div>
              </div>

              <div className="inline-flex rounded-full bg-[#F5F5F7] p-1 self-start sm:self-auto">
                {[
                  { id: "manual", label: "Token", icon: Keyboard },
                  { id: "upload", label: "Image", icon: Upload },
                  { id: "camera", label: "Camera", icon: Camera },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMode(id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      mode === id
                        ? "bg-white text-[#1D1D1F] shadow-xs"
                        : "text-[#6E6E73] hover:text-[#1D1D1F]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Verification Result Card */}
            <AnimatePresence mode="wait">
              {result && (
                <motion.div
                  key={`${result.kind}-${result.message}`}
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: reducedMotion ? 0.12 : 0.24, ease: APPLE_EASE }}
                  className={`rounded-[20px] p-5 border space-y-3 ${
                    result.kind === "success"
                      ? "bg-[#00802B]/8 border-[#00802B]/25"
                      : result.kind === "duplicate"
                      ? "bg-[#FF9F0A]/10 border-[#FF9F0A]/30"
                      : "bg-[#D70015]/8 border-[#D70015]/25"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 text-white ${
                          result.kind === "success"
                            ? "bg-[#00802B]"
                            : result.kind === "duplicate"
                            ? "bg-[#B25000]"
                            : "bg-[#D70015]"
                        }`}
                      >
                        {result.kind === "success" ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : result.kind === "duplicate" ? (
                          <AlertTriangle className="h-5 w-5" />
                        ) : (
                          <XCircle className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-bold ${
                            result.kind === "success"
                              ? "text-[#00802B]"
                              : result.kind === "duplicate"
                              ? "text-[#9A4200]"
                              : "text-[#D70015]"
                          }`}
                        >
                          {result.kind === "success"
                            ? "Check-In Approved"
                            : result.kind === "duplicate"
                            ? "Already Checked In"
                            : "Entry Denied"}
                        </p>
                        <p className="text-xs text-[#424245] mt-0.5 leading-relaxed">
                          {result.message}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setResult(null)}
                      className="text-xs font-medium text-[#6E6E73] hover:text-[#1D1D1F] shrink-0 cursor-pointer"
                      aria-label="Dismiss result"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  </div>

                  {result.kind === "success" && result.data && (
                    <div className="pt-3 border-t border-[#00802B]/15 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-[12px] bg-white/80 p-2.5">
                        <p className="text-[#6E6E73]">Ticket ID</p>
                        <p className="font-mono font-semibold text-[#1D1D1F] mt-0.5">
                          {result.data.ticketId}
                        </p>
                      </div>
                      <div className="rounded-[12px] bg-white/80 p-2.5">
                        <p className="text-[#6E6E73]">Attendee</p>
                        <p className="font-semibold text-[#1D1D1F] mt-0.5">
                          {result.data.user?.name || "—"} (Pass #{result.data.attendeeIndex})
                        </p>
                      </div>
                      <div className="rounded-[12px] bg-white/80 p-2.5">
                        <p className="text-[#6E6E73]">Event</p>
                        <p className="font-semibold text-[#1D1D1F] mt-0.5 truncate">
                          {result.data.event?.title || "—"}
                        </p>
                      </div>
                      <div className="rounded-[12px] bg-white/80 p-2.5">
                        <p className="text-[#6E6E73]">Booking Ref</p>
                        <p className="font-mono font-semibold text-[#1D1D1F] mt-0.5 truncate">
                          {result.data.booking?.bookingId || "—"}
                        </p>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Mode 1: Manual Token */}
            {mode === "manual" && (
              <form onSubmit={handleManualSubmit} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="qr-token" className="text-xs font-medium text-[#1D1D1F]">
                      Scanned QR Token <span className="text-[#D70015]" aria-hidden="true">*</span>
                    </label>
                    <span
                      className={`text-[11px] font-mono tabular-nums ${
                        isValidFormat
                          ? "text-[#00802B] font-semibold"
                          : "text-[#86868B]"
                      }`}
                    >
                      {trimmedLen} / 64
                    </span>
                  </div>

                  <div className="relative">
                    <input
                      id="qr-token"
                      type="text"
                      value={token}
                      onChange={(e) => {
                        setToken(e.target.value);
                        if (result) setResult(null);
                      }}
                      placeholder="Paste scanned pass code..."
                      className={`w-full px-3.5 py-3 pr-24 rounded-[14px] border text-sm font-mono text-[#1D1D1F] focus:outline-none transition-colors ${
                        isValidFormat
                          ? "border-[#00802B]/50 focus:border-[#00802B]"
                          : "border-black/15 focus:border-[#0071E3]"
                      }`}
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      {token && (
                        <button
                          type="button"
                          onClick={() => {
                            setToken("");
                            setResult(null);
                          }}
                          className="px-2 py-1 rounded-[8px] text-[11px] font-medium text-[#6E6E73] hover:bg-[#F5F5F7] cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handlePasteClipboard}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] text-[11px] font-medium bg-[#F5F5F7] text-[#1D1D1F] hover:bg-black/8 cursor-pointer"
                        title="Paste from clipboard"
                      >
                        <ClipboardPaste className="h-3 w-3" />
                        Paste
                      </button>
                    </div>
                  </div>
                </div>

                <Button
                  type="submit"
                  loading={submitting}
                  size="lg"
                  className="w-full"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Verify &amp; Check In Attendee
                </Button>
              </form>
            )}

            {/* Mode 2: Drag & Drop QR Image */}
            {mode === "upload" && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`rounded-[20px] border-2 border-dashed p-10 text-center transition-colors ${
                  dragActive
                    ? "border-[#0071E3] bg-[#0071E3]/6"
                    : "border-black/15 bg-[#FBFBFD]"
                }`}
              >
                <div className="h-12 w-12 rounded-2xl bg-[#0071E3]/10 text-[#0071E3] flex items-center justify-center mx-auto mb-3">
                  <Upload className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-[#1D1D1F]">
                  Drop an attendee QR pass image here
                </p>
                <p className="text-xs text-[#6E6E73] mt-1">
                  PNG, JPEG, or WebP screenshots supported
                </p>
                <label className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-full bg-[#0071E3] text-white text-xs font-medium hover:bg-[#0077ED] transition-colors cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  Choose QR Image
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      decodeImageFile(file);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            )}

            {/* Mode 3: Live Camera Scanner */}
            {mode === "camera" && (
              <div className="space-y-4">
                <div className="relative aspect-[16/10] rounded-[20px] bg-[#141417] overflow-hidden flex items-center justify-center border border-black/10">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${cameraActive ? "opacity-100" : "opacity-0"}`}
                  />
                  {cameraActive && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center"
                    >
                      <div className="w-48 h-48 rounded-[22px] border-2 border-[#64D2FF] shadow-[0_0_0_9999px_rgba(0,0,0,0.4)]" />
                    </div>
                  )}
                  {!cameraActive && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                      <Camera className="h-9 w-9 text-[#8E8E93] mb-2" />
                      <p className="text-sm font-semibold text-white">
                        Live Camera QR Scanner
                      </p>
                      <p className="text-xs text-[#A1A1A6] mt-1 max-w-xs">
                        {cameraError || "Point your webcam or phone camera at an attendee's QR pass."}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex justify-center">
                  {cameraActive ? (
                    <Button type="button" variant="outline" onClick={stopCamera}>
                      <CameraOff className="h-4 w-4" />
                      Stop camera
                    </Button>
                  ) : (
                    <Button type="button" onClick={startCamera}>
                      <Camera className="h-4 w-4" />
                      Start camera scan
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Filterable Recent Gate Scans */}
        <div className="lg:col-span-5 admin-panel rounded-[24px] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#1D1D1F]">Recent Gate Scans</h2>
            {scanHistory.length > 0 && (
              <button
                type="button"
                onClick={() => setScanHistory([])}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6E6E73] hover:text-[#D70015] transition-colors cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>

          <div className="flex gap-1.5">
            {[
              { id: "all", label: `All (${scanHistory.length})` },
              { id: "approved", label: `Approved (${stats.approved})` },
              { id: "denied", label: `Denied (${stats.denied})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHistoryFilter(tab.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                  historyFilter === tab.id
                    ? "bg-[#1D1D1F] text-white"
                    : "bg-[#F5F5F7] text-[#6E6E73] hover:text-[#1D1D1F]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredHistory.length === 0 ? (
            <div className="rounded-[18px] bg-[#F5F5F7] py-10 px-4 text-center">
              <QrCode className="h-6 w-6 text-[#86868B] mx-auto mb-2" />
              <p className="text-xs font-medium text-[#1D1D1F]">
                {scanHistory.length === 0 ? "No scans yet" : "No matching scans"}
              </p>
              <p className="text-[11px] text-[#6E6E73] mt-0.5">
                {scanHistory.length === 0
                  ? "Verify a ticket token or QR pass to populate the live feed."
                  : "Switch filter tabs to view other scan results."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-black/6 max-h-[420px] overflow-y-auto pr-1">
              <AnimatePresence initial={false}>
                {filteredHistory.map((item) => (
                  <motion.li
                    key={item.key}
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2, ease: APPLE_EASE }}
                    className="py-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-mono font-semibold text-[#1D1D1F] truncate">
                        {item.id}
                      </p>
                      <p className="text-xs text-[#6E6E73] line-clamp-2 leading-snug">
                        {item.label}
                      </p>
                      <p className="text-[10px] text-[#86868B]">
                        {formatEventDateTime(item.checkedInAt)}
                      </p>
                    </div>
                    <Badge
                      status={
                        item.kind === "approved"
                          ? "confirmed"
                          : item.kind === "duplicate"
                          ? "pending"
                          : "cancelled"
                      }
                      className="shrink-0"
                    >
                      {item.kind === "approved"
                        ? "Approved"
                        : item.kind === "duplicate"
                        ? "Duplicate"
                        : "Denied"}
                    </Badge>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}

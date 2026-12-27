export function formatPriceFromPaise(paise) {
  if (typeof paise !== "number" || Number.isNaN(paise)) return "—";
  if (paise === 0) return "Free";
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

export function formatEventDate(dateStr) {
  if (!dateStr) return "Date TBA";
  return new Date(dateStr).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatEventDateTime(dateStr) {
  if (!dateStr) return "TBA";
  return new Date(dateStr).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function toDatetimeLocalInput(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function toDateInput(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

/**
 * Exact seat occupancy ratio in [0, 100] without premature integer rounding.
 */
export function getFillRatio(booked, total) {
  const b = Number(booked) || 0;
  const t = Number(total) || 0;
  if (t <= 0 || b <= 0) return 0;
  return Math.min(100, (b / t) * 100);
}

/**
 * Human-readable seat occupancy percentage:
 * preserves 0.3% instead of rounding 3/1000 down to 0%.
 */
export function formatFillPercent(booked, total) {
  const b = Number(booked) || 0;
  const t = Number(total) || 0;
  if (t <= 0 || b <= 0) return "0%";
  const pct = Math.min(100, (b / t) * 100);
  if (pct < 0.1) return "<0.1%";
  return `${Number(pct.toFixed(1))}%`;
}

/**
 * Resolve an image URL cleanly whether the backend returns a string or { url, publicId }.
 */
export function getImageUrl(image) {
  if (!image) return "";
  if (typeof image === "string") return image.trim();
  if (typeof image === "object" && typeof image.url === "string") {
    return image.url.trim();
  }
  return "";
}

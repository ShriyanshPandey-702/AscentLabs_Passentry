const STATUS_STYLES = {
  published: "bg-[#00802B]/10 text-[#00802B] border-[#00802B]/20",
  confirmed: "bg-[#00802B]/10 text-[#00802B] border-[#00802B]/20",
  captured: "bg-[#00802B]/10 text-[#00802B] border-[#00802B]/20",
  draft: "bg-[#F5F5F7] text-[#6E6E73] border-black/10",
  pending: "bg-[#B25000]/10 text-[#B25000] border-[#B25000]/20",
  cancelled: "bg-[#D70015]/10 text-[#D70015] border-[#D70015]/20",
  failed: "bg-[#D70015]/10 text-[#D70015] border-[#D70015]/20",
  expired: "bg-[#86868B]/15 text-[#6E6E73] border-black/10",
  completed: "bg-[#0071E3]/10 text-[#0071E3] border-[#0071E3]/20",
};

export default function Badge({ status, children, className = "" }) {
  const key = String(status || "").toLowerCase();
  const style = STATUS_STYLES[key] || "bg-[#F5F5F7] text-[#6E6E73] border-black/10";

  return (
    <span
      className={`inline-flex items-center px-3 py-0.5 rounded-full text-[11px] font-semibold tracking-wide border capitalize ${style} ${className}`}
    >
      {children || status}
    </span>
  );
}

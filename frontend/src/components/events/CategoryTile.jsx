import { Link } from "react-router-dom";

const CATEGORY_GRADIENTS = {
  Music: {
    bg: "linear-gradient(135deg, rgba(168, 124, 255, 0.26) 0%, rgba(216, 180, 254, 0.22) 50%, rgba(124, 58, 237, 0.20) 100%)",
    iconBg: "group-hover:bg-[#7C3AED]/15 group-hover:text-[#7C3AED]",
  },
  Comedy: {
    bg: "linear-gradient(135deg, rgba(255, 118, 168, 0.26) 0%, rgba(255, 180, 200, 0.22) 50%, rgba(225, 29, 72, 0.18) 100%)",
    iconBg: "group-hover:bg-[#E11D48]/15 group-hover:text-[#E11D48]",
  },
  Workshops: {
    bg: "linear-gradient(135deg, rgba(255, 172, 92, 0.28) 0%, rgba(254, 215, 140, 0.24) 50%, rgba(217, 119, 6, 0.18) 100%)",
    iconBg: "group-hover:bg-[#D97706]/15 group-hover:text-[#D97706]",
  },
  Tech: {
    bg: "linear-gradient(135deg, rgba(0, 113, 227, 0.22) 0%, rgba(96, 195, 255, 0.22) 50%, rgba(0, 113, 227, 0.18) 100%)",
    iconBg: "group-hover:bg-[#0071E3]/15 group-hover:text-[#0071E3]",
  },
  Theatre: {
    bg: "linear-gradient(135deg, rgba(192, 92, 235, 0.24) 0%, rgba(244, 143, 215, 0.22) 50%, rgba(147, 51, 234, 0.18) 100%)",
    iconBg: "group-hover:bg-[#9333EA]/15 group-hover:text-[#9333EA]",
  },
  Sports: {
    bg: "linear-gradient(135deg, rgba(52, 199, 89, 0.24) 0%, rgba(110, 231, 183, 0.22) 50%, rgba(5, 150, 105, 0.18) 100%)",
    iconBg: "group-hover:bg-[#059669]/15 group-hover:text-[#059669]",
  },
  "Arts & Culture": {
    bg: "linear-gradient(135deg, rgba(255, 138, 101, 0.26) 0%, rgba(255, 183, 178, 0.24) 50%, rgba(234, 88, 12, 0.18) 100%)",
    iconBg: "group-hover:bg-[#EA580C]/15 group-hover:text-[#EA580C]",
  },
  Food: {
    bg: "linear-gradient(135deg, rgba(245, 158, 11, 0.26) 0%, rgba(253, 230, 138, 0.24) 50%, rgba(202, 138, 4, 0.18) 100%)",
    iconBg: "group-hover:bg-[#CA8A04]/15 group-hover:text-[#CA8A04]",
  },
};

export default function CategoryTile({ name, icon: Icon }) {
  const palette = CATEGORY_GRADIENTS[name] || CATEGORY_GRADIENTS.Tech;

  return (
    <Link
      to={`/events/category/${encodeURIComponent(name)}`}
      className="apple-card group relative overflow-hidden flex flex-col items-center justify-center gap-2.5 p-4 rounded-[20px] bg-white text-center"
    >
      {/* Full-box edge-to-edge hover gradient */}
      <span
        aria-hidden="true"
        style={{ backgroundImage: palette.bg }}
        className="pointer-events-none absolute inset-0 rounded-[20px] opacity-0 group-hover:opacity-100 transition-opacity duration-300 ease-out"
      />

      <div
        className={`relative z-10 h-10 w-10 rounded-full bg-[#F5F5F7] text-[#1D1D1F] flex items-center justify-center transition-colors duration-300 ${palette.iconBg}`}
      >
        {Icon && <Icon className="h-4 w-4" />}
      </div>
      <span className="relative z-10 text-xs font-semibold tracking-[-0.01em] text-[#1D1D1F]">
        {name}
      </span>
    </Link>
  );
}

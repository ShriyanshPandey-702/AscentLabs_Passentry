export function PassEntryMark({ size = 28, theme = "dark", className = "" }) {
  const isLightBadge = theme === "light";
  const bg = isLightBadge ? "#FFFFFF" : "#1D1D1F";
  const fg = isLightBadge ? "#1D1D1F" : "#FFFFFF";
  const accent = isLightBadge ? "#0071E3" : "#2997FF";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path
        d="M12 2H28A10 10 0 0 1 38 12V17.4A2.6 2.6 0 0 0 38 22.6V28A10 10 0 0 1 28 38H12A10 10 0 0 1 2 28V12A10 10 0 0 1 12 2Z"
        fill={bg}
      />
      <rect x="11" y="10" width="3.8" height="20" rx="1.9" fill={fg} />
      <path
        d="M19.2 11.9H23.2C26.8 11.9 29 14.2 29 17.4C29 20.6 26.8 22.9 23.2 22.9H19.2"
        stroke={fg}
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <circle cx="22.2" cy="17.4" r="2.1" fill={accent} />
    </svg>
  );
}

export default function PassEntryLogo({
  size = "md",
  theme = "dark",
  showWordmark = true,
  subtitle = "",
  className = "",
}) {
  const markSizes = { sm: 24, md: 28, lg: 38 };
  const textSizes = { sm: "text-sm", md: "text-[15px]", lg: "text-lg" };
  const textColor = theme === "light" ? "text-white" : "text-[#1D1D1F]";

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <PassEntryMark
        size={markSizes[size] || 28}
        theme={theme}
        className="transition-transform duration-200 group-hover:scale-105"
      />
      {showWordmark && (
        <span className="leading-none">
          <span className={`block font-semibold tracking-[-0.025em] ${textSizes[size] || textSizes.md} ${textColor}`}>
            PassEntry
          </span>
          {subtitle && (
            <span className="block text-[11px] font-medium text-[#86868B] mt-0.5">
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}

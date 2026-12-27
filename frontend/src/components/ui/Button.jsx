import { motion, useReducedMotion } from "framer-motion";

export default function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  disabled = false,
  loading = false,
  type = "button",
  ...props
}) {
  const reduced = useReducedMotion();

  const base =
    "inline-flex items-center justify-center gap-2 font-medium tracking-[-0.01em] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer select-none";

  const variants = {
    primary: "bg-[#0071E3] text-white hover:bg-[#0077ED]",
    dark: "bg-[#1D1D1F] text-white hover:bg-[#333336]",
    secondary: "bg-[#F5F5F7] text-[#1D1D1F] hover:bg-[#E8E8ED]",
    outline: "bg-white text-[#1D1D1F] border border-black/15 hover:bg-[#F5F5F7]",
    outlineLight: "bg-transparent text-white border border-white/30 hover:bg-white/10",
    danger: "bg-[#D70015] text-white hover:bg-[#B80012]",
    ghost: "bg-transparent text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-[#F5F5F7]",
  };

  const sizes = {
    sm: "text-xs px-3.5 py-2 rounded-full min-h-[34px]",
    md: "text-sm px-5 py-2.5 rounded-full min-h-[42px]",
    lg: "text-base px-7 py-3 rounded-full min-h-[48px]",
  };

  return (
    <motion.button
      type={type}
      disabled={disabled || loading}
      whileTap={reduced || disabled || loading ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.12 }}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </motion.button>
  );
}

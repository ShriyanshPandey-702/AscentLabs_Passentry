import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { APPLE_EASE } from "../motion/AppleMotion.jsx";

export default function AuthGlassShell({
  activeTab = "login", // "login" | "register" | "none"
  imageSrc,
  title,
  subtitle,
  children,
}) {
  const reduced = useReducedMotion();
  const resolvedImage =
    imageSrc || (activeTab === "register" ? "/images/auth-signup.jpg" : "/images/auth-fest.jpg");

  return (
    <div className="min-h-[calc(100vh-44px)] w-full flex items-center justify-center px-4 py-10 sm:py-14 bg-white">
      <motion.div
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reduced ? 0.14 : 0.36, ease: APPLE_EASE }}
        className="relative w-full max-w-[920px] lg:h-[580px] rounded-[28px] bg-white/80 backdrop-blur-2xl border border-black/10 shadow-[0_24px_64px_rgba(0,0,0,0.09),inset_0_1px_0_rgba(255,255,255,0.9)] overflow-hidden grid grid-cols-1 lg:grid-cols-12"
      >
        {/* Left Column: Static Festival Photo */}
        <div className="hidden lg:block lg:col-span-6 relative h-full overflow-hidden bg-[#1D1D1F]">
          <img
            src={resolvedImage}
            alt="Evening festival atmosphere"
            decoding="async"
            className="w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/20"
          />
        </div>

        {/* Right Column: Clean White Frosted-Glass Form */}
        <div className="relative lg:col-span-6 lg:h-full p-7 sm:p-10 lg:p-11 flex flex-col justify-center bg-white/75 backdrop-blur-xl">
          <div className="w-full max-w-[360px] mx-auto">
            {activeTab !== "none" && (
              <div className="flex justify-end mb-7">
                <div className="inline-flex rounded-full bg-[#F5F5F7]/90 backdrop-blur-md border border-black/6 p-0.5">
                  <Link
                    to="/login"
                    className={`px-3.5 py-1 rounded-full text-xs font-medium transition-colors ${
                      activeTab === "login"
                        ? "bg-white text-[#1D1D1F] shadow-xs"
                        : "text-[#6E6E73] hover:text-[#1D1D1F]"
                    }`}
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    className={`px-3.5 py-1 rounded-full text-xs font-medium transition-colors ${
                      activeTab === "register"
                        ? "bg-white text-[#1D1D1F] shadow-xs"
                        : "text-[#6E6E73] hover:text-[#1D1D1F]"
                    }`}
                  >
                    Sign up
                  </Link>
                </div>
              </div>
            )}

            <h1 className="text-[26px] sm:text-[28px] font-bold tracking-[-0.025em] leading-[1.15] text-[#1D1D1F]">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1.5 text-sm text-[#6E6E73] leading-relaxed">
                {subtitle}
              </p>
            )}

            <div className="mt-6">{children}</div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

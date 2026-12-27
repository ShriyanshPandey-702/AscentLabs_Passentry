import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import AuthGlassShell from "../../components/auth/AuthGlassShell.jsx";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      const from = location.state?.from;
      if (user.role === "admin") {
        navigate(from && from.startsWith("/admin") ? from : "/admin", { replace: true });
      } else {
        const allowFrom = from && !["/", "/login", "/register"].includes(from) && !from.startsWith("/admin");
        navigate(allowFrom ? from : "/events", { replace: true });
      }
    } catch (err) {
      setError(err.message || "Unable to sign in. Please check your credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthGlassShell
      activeTab="login"
      title="Sign in"
      subtitle="Manage your bookings or event console."
    >
      {error && (
        <div className="mb-4 p-3 rounded-[12px] bg-[#D70015]/10 border border-[#D70015]/20 text-xs font-medium text-[#D70015]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="login-email" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
            Email <span className="text-[#D70015]" aria-hidden="true">*</span>
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full px-3.5 py-2.5 rounded-[12px] bg-white/80 backdrop-blur-md border border-black/15 text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:border-[#0071E3] focus:bg-white transition-colors"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-xs font-medium text-[#1D1D1F]">
              Password <span className="text-[#D70015]" aria-hidden="true">*</span>
            </label>
            <Link to="/forgot-password" className="text-xs font-medium text-[#0071E3] hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full px-3.5 py-2.5 pr-10 rounded-[12px] bg-white/80 backdrop-blur-md border border-black/15 text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:border-[#0071E3] focus:bg-white transition-colors"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#86868B] hover:text-[#1D1D1F] cursor-pointer"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full mt-2 py-2.5 px-5 rounded-full bg-[#0071E3] text-white font-medium text-sm flex items-center justify-center gap-2 hover:bg-[#0077ED] active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-[#6E6E73]">
        Don&apos;t have an account?{" "}
        <Link to="/register" className="font-medium text-[#0071E3] hover:underline">
          Create one
        </Link>
      </p>
    </AuthGlassShell>
  );
}

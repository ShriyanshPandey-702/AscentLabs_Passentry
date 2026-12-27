import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, CheckCircle2, Loader2 } from "lucide-react";
import { authService } from "../../services/auth.service.js";
import AuthGlassShell from "../../components/auth/AuthGlassShell.jsx";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [resendMsg, setResendMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (name.trim().length < 2) return setError("Name must contain at least 2 characters.");
    if (!email.trim()) return setError("Please enter a valid email address.");
    if (password.length < 8) return setError("Password must contain at least 8 characters.");

    setSubmitting(true);
    try {
      await authService.register({ name: name.trim(), email: email.trim(), password });
      setRegisteredEmail(email.trim());
    } catch (err) {
      setError(err.errors?.[0]?.message || err.message || "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setResendMsg("");
    try {
      await authService.resendVerification(registeredEmail);
      setResendMsg("Verification email resent. Check your inbox.");
    } catch (err) {
      setResendMsg(err.message || "Unable to resend verification email.");
    }
  };

  if (registeredEmail) {
    return (
      <AuthGlassShell
        activeTab="none"
        title="Verify your email"
        subtitle="Check your inbox to activate your account."
      >
        <div className="rounded-[18px] bg-[#00802B]/8 border border-[#00802B]/20 p-5 text-center space-y-2.5">
          <CheckCircle2 className="h-10 w-10 text-[#00802B] mx-auto" />
          <p className="text-sm text-[#1D1D1F]">
            Sent to <span className="font-semibold">{registeredEmail}</span>
          </p>
          {resendMsg && (
            <p className="text-xs font-medium text-[#0071E3]">{resendMsg}</p>
          )}
        </div>

        <div className="mt-5 space-y-2.5">
          <Link
            to="/login"
            className="w-full py-2.5 px-5 rounded-full bg-[#0071E3] text-white font-medium text-sm flex items-center justify-center hover:bg-[#0077ED] transition-colors"
          >
            Go to Sign in
          </Link>
          <button
            type="button"
            onClick={handleResend}
            className="w-full py-2.5 px-5 rounded-full border border-black/15 text-sm font-medium text-[#1D1D1F] hover:bg-[#F5F5F7] transition-colors cursor-pointer"
          >
            Resend verification email
          </button>
        </div>
      </AuthGlassShell>
    );
  }

  return (
    <AuthGlassShell
      activeTab="register"
      title="Create account"
      subtitle="Enter your details to get started."
    >
      {error && (
        <div className="mb-4 p-3 rounded-[12px] bg-[#D70015]/10 border border-[#D70015]/20 text-xs font-medium text-[#D70015]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reg-name" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
            Full name <span className="text-[#D70015]" aria-hidden="true">*</span>
          </label>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Sharma"
            className="w-full px-3.5 py-2.5 rounded-[12px] bg-white/80 backdrop-blur-md border border-black/15 text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:border-[#0071E3] focus:bg-white transition-colors"
          />
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
            Email <span className="text-[#D70015]" aria-hidden="true">*</span>
          </label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full px-3.5 py-2.5 rounded-[12px] bg-white/80 backdrop-blur-md border border-black/15 text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:border-[#0071E3] focus:bg-white transition-colors"
          />
        </div>

        <div>
          <label htmlFor="reg-password" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
            Password <span className="text-[#D70015]" aria-hidden="true">*</span>
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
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
          {submitting ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-[#6E6E73]">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-[#0071E3] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthGlassShell>
  );
}

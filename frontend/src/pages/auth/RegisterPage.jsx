import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { authService } from "../../services/auth.service.js";
import Button from "../../components/ui/Button.jsx";
import { AppleReveal } from "../../components/motion/AppleMotion.jsx";
import { PassEntryMark } from "../../components/ui/PassEntryLogo.jsx";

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
      <div className="min-h-[calc(100vh-56px)] flex items-center justify-center px-4 py-12 bg-[#F5F5F7]">
        <AppleReveal className="w-full max-w-[420px] bg-white border border-black/8 rounded-[24px] p-8 text-center shadow-sm">
          <CheckCircle2 className="h-11 w-11 text-[#00802B] mx-auto mb-3" />
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-[#1D1D1F]">Verify your email</h1>
          <p className="mt-2 text-sm text-[#6E6E73]">
            We sent a verification link to <span className="font-semibold text-[#1D1D1F]">{registeredEmail}</span>.
          </p>
          {resendMsg && <p className="mt-3 text-xs font-medium text-[#0071E3]">{resendMsg}</p>}
          <div className="mt-6 space-y-2.5">
            <Link to="/login" className="block">
              <Button className="w-full" size="lg">Go to Sign in</Button>
            </Link>
            <Button variant="outline" className="w-full" onClick={handleResend}>
              Resend verification email
            </Button>
          </div>
        </AppleReveal>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-56px)] flex items-center justify-center px-4 py-12 bg-[#F5F5F7]">
      <AppleReveal className="w-full max-w-[420px] bg-white border border-black/8 rounded-[24px] p-7 sm:p-9 shadow-sm">
        <div className="mb-7 text-center">
          <Link to="/" className="inline-flex mb-4 hover:scale-105 transition-transform">
            <PassEntryMark size={40} />
          </Link>
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-[#1D1D1F]">
            Create your PassEntry ID
          </h1>
          <p className="mt-1.5 text-sm text-[#6E6E73]">
            One account for all your event passes.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-[12px] bg-[#D70015]/10 border border-[#D70015]/20 text-xs font-medium text-[#D70015]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">Full name</label>
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Sharma"
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:border-[#0071E3]"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">Email</label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:border-[#0071E3]"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">Password</label>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-3.5 py-2.5 pr-10 rounded-[12px] border border-black/15 text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:border-[#0071E3]"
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

          <Button type="submit" loading={submitting} size="lg" className="w-full mt-2">
            Continue
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#6E6E73]">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-[#0071E3] hover:underline">
            Sign in
          </Link>
        </p>
      </AppleReveal>
    </div>
  );
}

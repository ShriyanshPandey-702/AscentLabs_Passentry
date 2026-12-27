import { useState } from "react";
import { Link } from "react-router-dom";
import { authService } from "../../services/auth.service.js";
import Button from "../../components/ui/Button.jsx";
import { AppleReveal } from "../../components/motion/AppleMotion.jsx";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim()) return setError("Please enter your email address.");
    setSubmitting(true);
    try {
      await authService.forgotPassword(email.trim());
      setDone(true);
    } catch (err) {
      setError(err.message || "Unable to process request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-56px)] flex items-center justify-center px-4 py-12 bg-[#F5F5F7]">
      <AppleReveal className="w-full max-w-[420px] bg-white border border-black/8 rounded-[24px] p-7 sm:p-9 shadow-sm">
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#1D1D1F]">Reset password</h1>
        <p className="mt-1.5 text-sm text-[#6E6E73]">
          Enter your account email and we will send you a reset link.
        </p>

        {done ? (
          <div className="mt-5 p-4 rounded-[14px] bg-[#00802B]/10 border border-[#00802B]/20 text-sm text-[#1D1D1F]">
            If an account exists for that email, a reset link has been sent.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="p-3 rounded-[12px] bg-[#D70015]/10 border border-[#D70015]/20 text-xs font-medium text-[#D70015]">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="fp-email" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">Email <span className="text-[#D70015]" aria-hidden="true">*</span></label>
              <input
                id="fp-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]"
              />
            </div>
            <Button type="submit" loading={submitting} size="lg" className="w-full">
              Send reset link
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-xs text-[#6E6E73]">
          <Link to="/login" className="font-medium text-[#0071E3] hover:underline">
            Back to Sign in
          </Link>
        </p>
      </AppleReveal>
    </div>
  );
}

import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { authService } from "../../services/auth.service.js";
import Button from "../../components/ui/Button.jsx";
import { AppleReveal } from "../../components/motion/AppleMotion.jsx";

export default function ResetPasswordPage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Password must contain at least 8 characters.");
    setSubmitting(true);
    try {
      await authService.resetPassword(token, password);
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err.message || "Invalid or expired reset token.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-56px)] flex items-center justify-center px-4 py-12 bg-[#F5F5F7]">
      <AppleReveal className="w-full max-w-[420px] bg-white border border-black/8 rounded-[24px] p-7 sm:p-9 shadow-sm">
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#1D1D1F]">Choose a new password</h1>
        <p className="mt-1.5 text-sm text-[#6E6E73]">Must be at least 8 characters.</p>

        {error && (
          <div className="mt-4 p-3 rounded-[12px] bg-[#D70015]/10 border border-[#D70015]/20 text-xs font-medium text-[#D70015]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="rp-password" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">New password <span className="text-[#D70015]" aria-hidden="true">*</span></label>
            <input
              id="rp-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]"
            />
          </div>
          <Button type="submit" loading={submitting} size="lg" className="w-full">
            Update password
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-[#6E6E73]">
          <Link to="/login" className="font-medium text-[#0071E3] hover:underline">
            Back to Sign in
          </Link>
        </p>
      </AppleReveal>
    </div>
  );
}

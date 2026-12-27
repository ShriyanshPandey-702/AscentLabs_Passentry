import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, XCircle } from "lucide-react";
import { authService } from "../../services/auth.service.js";
import Button from "../../components/ui/Button.jsx";
import { AppleReveal } from "../../components/motion/AppleMotion.jsx";

export default function VerifyEmailPage() {
  const { token } = useParams();
  const [status, setStatus] = useState("verifying");
  const [message, setMessage] = useState("Verifying your email address...");

  useEffect(() => {
    let active = true;
    authService
      .verifyEmail(token)
      .then((res) => {
        if (!active) return;
        setStatus("success");
        setMessage(res.message || "Your email has been verified.");
      })
      .catch((err) => {
        if (!active) return;
        setStatus("error");
        setMessage(err.message || "Invalid or expired verification link.");
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="min-h-[calc(100vh-56px)] flex items-center justify-center px-4 py-12 bg-[#F5F5F7]">
      <AppleReveal className="w-full max-w-[420px] bg-white border border-black/8 rounded-[24px] p-8 text-center shadow-sm">
        {status === "verifying" && (
          <div className="h-10 w-10 mx-auto mb-4 animate-spin rounded-full border-2 border-[#0071E3] border-t-transparent" />
        )}
        {status === "success" && <CheckCircle2 className="h-11 w-11 text-[#00802B] mx-auto mb-3" />}
        {status === "error" && <XCircle className="h-11 w-11 text-[#D70015] mx-auto mb-3" />}
        <h1 className="text-xl font-bold tracking-[-0.02em] text-[#1D1D1F]">Email verification</h1>
        <p className="mt-2 text-sm text-[#6E6E73]">{message}</p>
        <Link to="/login" className="block mt-6">
          <Button className="w-full" size="lg">Continue to Sign in</Button>
        </Link>
      </AppleReveal>
    </div>
  );
}

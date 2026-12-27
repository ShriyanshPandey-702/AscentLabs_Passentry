import { useEffect, useState } from "react";
import { User, KeyRound, Eye, EyeOff, CheckCircle2, XCircle } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { userService } from "../../services/user.service.js";
import Button from "../ui/Button.jsx";

export default function AccountSettingsForms() {
  const { user, refreshUser } = useAuth();

  // Edit Profile State
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [profileImage, setProfileImage] = useState(user?.profileImage || "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");
  const [profileErr, setProfileErr] = useState("");

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState("");
  const [pwErr, setPwErr] = useState("");

  useEffect(() => {
    if (!user) return;
    setName(user.name || "");
    setEmail(user.email || "");
    setProfileImage(user.profileImage || "");
  }, [user]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileMsg("");
    setProfileErr("");

    if (name.trim().length < 2) {
      return setProfileErr("Name must contain at least 2 characters.");
    }
    if (!email.trim()) {
      return setProfileErr("Please enter a valid email address.");
    }

    setProfileSaving(true);
    try {
      const res = await userService.updateProfile({
        name: name.trim(),
        email: email.trim(),
        profileImage: profileImage.trim(),
      });
      await refreshUser();
      setProfileMsg(res.message || "Profile updated successfully.");
    } catch (err) {
      const detail = err.errors?.[0]?.message;
      setProfileErr(detail || err.message || "Unable to update profile.");
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwMsg("");
    setPwErr("");

    if (!currentPassword) {
      return setPwErr("Please enter your current password.");
    }
    if (newPassword.length < 8) {
      return setPwErr("New password must contain at least 8 characters.");
    }
    if (newPassword !== confirmPassword) {
      return setPwErr("New password and confirm password do not match.");
    }

    setPwSaving(true);
    try {
      const res = await userService.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setPwMsg(res.message || "Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      const detail = err.errors?.[0]?.message;
      setPwErr(detail || err.message || "Unable to update password.");
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Edit Profile Form */}
      <form
        onSubmit={handleProfileSubmit}
        className="rounded-[22px] border border-black/8 bg-white p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5 border-b border-black/8 pb-3">
          <User className="h-4 w-4 text-[#0071E3]" />
          <h2 className="text-base font-bold tracking-[-0.02em] text-[#1D1D1F]">
            Personal Details
          </h2>
        </div>

        {profileMsg && (
          <div className="p-3 rounded-[12px] bg-[#00802B]/10 border border-[#00802B]/20 text-xs font-medium text-[#00802B] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {profileMsg}
          </div>
        )}
        {profileErr && (
          <div className="p-3 rounded-[12px] bg-[#D70015]/10 border border-[#D70015]/20 text-xs font-medium text-[#D70015] flex items-center gap-2">
            <XCircle className="h-4 w-4 shrink-0" />
            {profileErr}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
              Full name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm text-[#1D1D1F] focus:outline-none focus:border-[#0071E3]"
            />
          </div>

          <div>
            <label htmlFor="prof-email" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
              Email address
            </label>
            <input
              id="prof-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm text-[#1D1D1F] focus:outline-none focus:border-[#0071E3]"
            />
            <p className="text-[11px] text-[#6E6E73] mt-1">
              Updating your email sends a new verification link and marks the new email pending until verified.
            </p>
          </div>

          <div>
            <label htmlFor="prof-img" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
              Profile image URL (optional)
            </label>
            <input
              id="prof-img"
              type="url"
              value={profileImage}
              onChange={(e) => setProfileImage(e.target.value)}
              placeholder="https://example.com/avatar.jpg"
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus:outline-none focus:border-[#0071E3]"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <Button type="submit" loading={profileSaving}>
            Save profile
          </Button>
        </div>
      </form>

      {/* Change Password Form */}
      <form
        onSubmit={handlePasswordSubmit}
        className="rounded-[22px] border border-black/8 bg-white p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-black/8 pb-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-[#0071E3]" />
            <h2 className="text-base font-bold tracking-[-0.02em] text-[#1D1D1F]">
              Change Password
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowPasswords((v) => !v)}
            className="text-xs font-medium text-[#6E6E73] hover:text-[#1D1D1F] inline-flex items-center gap-1 cursor-pointer"
          >
            {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showPasswords ? "Hide" : "Show"}
          </button>
        </div>

        {pwMsg && (
          <div className="p-3 rounded-[12px] bg-[#00802B]/10 border border-[#00802B]/20 text-xs font-medium text-[#00802B] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {pwMsg}
          </div>
        )}
        {pwErr && (
          <div className="p-3 rounded-[12px] bg-[#D70015]/10 border border-[#D70015]/20 text-xs font-medium text-[#D70015] flex items-center gap-2">
            <XCircle className="h-4 w-4 shrink-0" />
            {pwErr}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label htmlFor="pw-current" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
              Current password
            </label>
            <input
              id="pw-current"
              type={showPasswords ? "text" : "password"}
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pw-new" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
                New password
              </label>
              <input
                id="pw-new"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 characters"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]"
              />
            </div>

            <div>
              <label htmlFor="pw-confirm" className="block text-xs font-medium text-[#1D1D1F] mb-1.5">
                Confirm new password
              </label>
              <input
                id="pw-confirm"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-black/15 text-sm focus:outline-none focus:border-[#0071E3]"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <Button type="submit" variant="dark" loading={pwSaving}>
            Update password
          </Button>
        </div>
      </form>
    </div>
  );
}

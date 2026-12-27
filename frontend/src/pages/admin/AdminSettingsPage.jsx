import AdminLayout from "../../components/layout/AdminLayout.jsx";
import AccountSettingsForms from "../../components/user/AccountSettingsForms.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getImageUrl } from "../../utils/format.js";
import Badge from "../../components/ui/Badge.jsx";

function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "A";
}

export default function AdminSettingsPage() {
  const { user } = useAuth();

  return (
    <AdminLayout
      title="Profile & Settings"
      subtitle="Manage your organizer identity and security credentials"
    >
      <div className="max-w-4xl space-y-6">
        <div className="rounded-[24px] bg-[#141417] text-white p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-white/10 shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
          <div className="flex items-center gap-4 min-w-0">
            {getImageUrl(user?.profileImage) ? (
              <img
                src={getImageUrl(user.profileImage)}
                alt={user.name}
                decoding="async"
                className="h-18 w-18 rounded-full object-cover border-2 border-white/20 shrink-0"
              />
            ) : (
              <div className="h-18 w-18 rounded-full bg-gradient-to-br from-[#0071E3] to-[#2997FF] text-white text-xl font-bold flex items-center justify-center shrink-0">
                {getInitials(user?.name)}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/12 text-white">
                  Organizer Admin
                </span>
                <Badge status={user?.isEmailVerified ? "confirmed" : "pending"}>
                  {user?.isEmailVerified ? "Verified" : "Unverified"}
                </Badge>
              </div>
              <p className="text-xl font-bold tracking-tight truncate">{user?.name}</p>
              <p className="text-xs text-[#A1A1A6] truncate">{user?.email}</p>
            </div>
          </div>
        </div>

        <AccountSettingsForms />
      </div>
    </AdminLayout>
  );
}

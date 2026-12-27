import AdminLayout from "../../components/layout/AdminLayout.jsx";
import AccountSettingsForms from "../../components/user/AccountSettingsForms.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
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
      subtitle="Update your organizer account information and password"
    >
      <div className="max-w-3xl space-y-6">
        <div className="rounded-[22px] bg-[#1D1D1F] text-white p-6 flex items-center gap-4">
          {user?.profileImage ? (
            <img
              src={user.profileImage}
              alt={user.name}
              className="h-16 w-16 rounded-full object-cover border border-white/20 shrink-0"
            />
          ) : (
            <div className="h-16 w-16 rounded-full bg-gradient-to-br from-[#0071E3] to-[#2997FF] text-white text-xl font-bold flex items-center justify-center shrink-0">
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
            <p className="text-lg font-bold truncate">{user?.name}</p>
            <p className="text-xs text-[#A1A1A6] truncate">{user?.email}</p>
          </div>
        </div>

        <AccountSettingsForms />
      </div>
    </AdminLayout>
  );
}

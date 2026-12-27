import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { PageSkeleton } from "../ui/Skeleton.jsx";

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageSkeleton />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === "admin" ? "/admin" : "/events"} replace />;
  }

  return children;
}

export function GuestOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageSkeleton />;
  }

  if (user) {
    const from = location.state?.from;
    if (user.role === "admin") {
      return <Navigate to={from && from.startsWith("/admin") ? from : "/admin"} replace />;
    }
    const allowFrom =
      from &&
      !["/", "/login", "/register"].includes(from) &&
      !from.startsWith("/admin");
    return <Navigate to={allowFrom ? from : "/events"} replace />;
  }

  return children;
}

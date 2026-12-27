import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Outlet, Navigate, useLocation } from "react-router-dom";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { AuthProvider } from "./context/AuthContext.jsx";
import ProtectedRoute, { GuestOnlyRoute } from "./components/auth/ProtectedRoute.jsx";
import PublicHeader from "./components/layout/PublicHeader.jsx";
import PublicFooter from "./components/layout/PublicFooter.jsx";
import { PageTransition } from "./components/motion/AppleMotion.jsx";

import HomePage from "./pages/public/HomePage.jsx";
import ExploreEventsPage from "./pages/public/ExploreEventsPage.jsx";
import EventDetailsPage from "./pages/public/EventDetailsPage.jsx";

import LoginPage from "./pages/auth/LoginPage.jsx";
import RegisterPage from "./pages/auth/RegisterPage.jsx";
import VerifyEmailPage from "./pages/auth/VerifyEmailPage.jsx";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage.jsx";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage.jsx";

import MyBookingsPage from "./pages/user/MyBookingsPage.jsx";
import BookingDetailsPage from "./pages/user/BookingDetailsPage.jsx";
import ProfilePage from "./pages/user/ProfilePage.jsx";

import AdminDashboardPage from "./pages/admin/AdminDashboardPage.jsx";
import ManageEventsPage from "./pages/admin/ManageEventsPage.jsx";
import EventFormPage from "./pages/admin/EventFormPage.jsx";
import ManageBookingsPage from "./pages/admin/ManageBookingsPage.jsx";
import AdminSettingsPage from "./pages/admin/AdminSettingsPage.jsx";

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, search]);
  return null;
}

function PublicLayout() {
  const location = useLocation();
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F7]">
      <PublicHeader />
      <main className="flex-1 pt-11">
        <AnimatePresence mode="wait">
          <PageTransition key={location.pathname}>
            <Outlet />
          </PageTransition>
        </AnimatePresence>
      </main>
      <PublicFooter />
    </div>
  );
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <Routes location={location}>
      <Route element={<PublicLayout />}>
        {/* Landing Page — guests only; logged-in users go to /events, admins to /admin */}
        <Route
          path="/"
          element={
            <GuestOnlyRoute>
              <HomePage />
            </GuestOnlyRoute>
          }
        />
        <Route path="/events" element={<ExploreEventsPage />} />
        <Route path="/events/category/:categoryParam" element={<ExploreEventsPage />} />
        <Route path="/explore" element={<ExploreEventsPage />} />
        <Route path="/events/:eventId" element={<EventDetailsPage />} />

        {/* Authentication */}
        <Route
          path="/login"
          element={
            <GuestOnlyRoute>
              <LoginPage />
            </GuestOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <GuestOnlyRoute>
              <RegisterPage />
            </GuestOnlyRoute>
          }
        />
        <Route path="/verify-email/:token" element={<VerifyEmailPage />} />
        <Route
          path="/forgot-password"
          element={
            <GuestOnlyRoute>
              <ForgotPasswordPage />
            </GuestOnlyRoute>
          }
        />
        <Route
          path="/reset-password/:token"
          element={
            <GuestOnlyRoute>
              <ResetPasswordPage />
            </GuestOnlyRoute>
          }
        />

        {/* User Protected Routes (District-style + aliases) */}
        <Route
          path="/bookings"
          element={
            <ProtectedRoute allowedRoles={["user"]}>
              <MyBookingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/bookings/:bookingId"
          element={
            <ProtectedRoute allowedRoles={["user"]}>
              <BookingDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-bookings"
          element={
            <ProtectedRoute allowedRoles={["user"]}>
              <MyBookingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/my-bookings/:bookingId"
          element={
            <ProtectedRoute allowedRoles={["user"]}>
              <BookingDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/account"
          element={
            <ProtectedRoute allowedRoles={["user", "admin"]}>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute allowedRoles={["user", "admin"]}>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* Admin Protected Routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={["admin"]}>
            <PageTransition><AdminDashboardPage /></PageTransition>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/events"
        element={
          <ProtectedRoute allowedRoles={["admin"]}>
            <PageTransition><ManageEventsPage /></PageTransition>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/events/new"
        element={
          <ProtectedRoute allowedRoles={["admin"]}>
            <PageTransition><EventFormPage /></PageTransition>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/events/:eventId/edit"
        element={
          <ProtectedRoute allowedRoles={["admin"]}>
            <PageTransition><EventFormPage /></PageTransition>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/bookings"
        element={
          <ProtectedRoute allowedRoles={["admin"]}>
            <PageTransition><ManageBookingsPage /></PageTransition>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/settings"
        element={
          <ProtectedRoute allowedRoles={["admin"]}>
            <PageTransition><AdminSettingsPage /></PageTransition>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <AnimatedRoutes />
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  );
}

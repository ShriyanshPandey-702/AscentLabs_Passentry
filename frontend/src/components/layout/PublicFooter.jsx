import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import PassEntryLogo from "../ui/PassEntryLogo.jsx";

export default function PublicFooter() {
  const { user } = useAuth();

  return (
    <footer className="bg-[#F5F5F7] text-[#6E6E73] border-t border-black/8 mt-24">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <p className="text-xs leading-relaxed pb-6 border-b border-black/8">
          All ticket prices are listed in INR and verified server-side. Pending reservations hold capacity for 10 minutes while you complete Razorpay checkout.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 py-8">
          <div>
            <Link to={user ? (user.role === "admin" ? "/admin" : "/events") : "/"} className="inline-flex group">
              <PassEntryLogo size="sm" />
            </Link>
            <p className="mt-3 text-xs text-[#6E6E73] max-w-xs leading-relaxed">
              Curated live events, instant seat reservations, and effortless passes.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#1D1D1F] mb-3">Discover</h3>
            <ul className="space-y-2 text-xs">
              <li><Link to="/events" className="hover:text-[#1D1D1F] hover:underline">Explore events</Link></li>
              <li><Link to="/events/category/Music" className="hover:text-[#1D1D1F] hover:underline">Music</Link></li>
              <li><Link to="/events/category/Comedy" className="hover:text-[#1D1D1F] hover:underline">Comedy</Link></li>
              <li><Link to="/events/category/Workshops" className="hover:text-[#1D1D1F] hover:underline">Workshops</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#1D1D1F] mb-3">Account</h3>
            <ul className="space-y-2 text-xs">
              {!user ? (
                <>
                  <li><Link to="/login" className="hover:text-[#1D1D1F] hover:underline">Sign in</Link></li>
                  <li><Link to="/register" className="hover:text-[#1D1D1F] hover:underline">Create PassEntry account</Link></li>
                </>
              ) : (
                <>
                  <li>
                    <Link to={user.role === "admin" ? "/admin" : "/bookings"} className="hover:text-[#1D1D1F] hover:underline">
                      {user.role === "admin" ? "Admin Console" : "My Bookings"}
                    </Link>
                  </li>
                  <li><Link to="/account" className="hover:text-[#1D1D1F] hover:underline">Account Profile</Link></li>
                </>
              )}
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-black/8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#86868B]">
          <p>Copyright © {new Date().getFullYear()} PassEntry. All rights reserved.</p>
          <p>Payments verified by Razorpay</p>
        </div>
      </div>
    </footer>
  );
}

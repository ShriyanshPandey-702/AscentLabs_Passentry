import { apiRequest } from "./api.js";

export const bookingService = {
  createBooking: (eventId, quantity) =>
    apiRequest("/bookings", { method: "POST", body: { eventId, quantity } }),

  getMyBookings: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    const query = qs.toString();
    return apiRequest(`/bookings/my-bookings${query ? `?${query}` : ""}`);
  },

  getBookingById: (bookingId) =>
    apiRequest(`/bookings/${encodeURIComponent(bookingId)}`),

  cancelBooking: (bookingId, cancellationReason = "") =>
    apiRequest(`/bookings/${encodeURIComponent(bookingId)}/cancel`, {
      method: "PATCH",
      body: { cancellationReason },
    }),

  // Admin
  getAllBookings: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    const query = qs.toString();
    return apiRequest(`/bookings${query ? `?${query}` : ""}`);
  },

  getEventBookings: (eventId, params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    const query = qs.toString();
    return apiRequest(`/bookings/event/${eventId}${query ? `?${query}` : ""}`);
  },
};

import { apiRequest } from "./api.js";

export const paymentService = {
  createOrder: (bookingId) =>
    apiRequest("/payment/create-order", { method: "POST", body: { bookingId } }),

  verifyPayment: (payload) =>
    apiRequest("/payment/verify", { method: "POST", body: payload }),

  getBookingPayments: (bookingId) =>
    apiRequest(`/payment/booking/${encodeURIComponent(bookingId)}`),

  initiateRefund: (payload) =>
    apiRequest("/payment/refund", { method: "POST", body: payload }),
};

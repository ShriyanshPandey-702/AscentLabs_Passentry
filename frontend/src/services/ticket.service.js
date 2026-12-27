import { apiRequest } from "./api.js";

export const ticketService = {
  getMyTickets: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    const query = qs.toString();
    return apiRequest(`/tickets/my-tickets${query ? `?${query}` : ""}`);
  },

  getTicketById: (ticketId) =>
    apiRequest(`/tickets/${encodeURIComponent(ticketId)}`),

  getTicketQR: (ticketId) =>
    apiRequest(`/tickets/${encodeURIComponent(ticketId)}/qr`),

  verifyTicket: (token) =>
    apiRequest("/tickets/verify", {
      method: "POST",
      body: { token },
    }),
};

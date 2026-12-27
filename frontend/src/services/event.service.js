import { apiRequest } from "./api.js";

export const eventService = {
  getPublicEvents: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    const query = qs.toString();
    return apiRequest(`/events${query ? `?${query}` : ""}`);
  },

  getAllPublicEvents: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    const query = qs.toString();
    return apiRequest(`/events/all${query ? `?${query}` : ""}`);
  },

  getEventById: (eventId) => apiRequest(`/events/${eventId}`),

  getAdminEvents: () => apiRequest("/events/admin/my-events"),

  createEvent: (data) =>
    apiRequest("/events", { method: "POST", body: data }),

  updateEvent: (eventId, data) =>
    apiRequest(`/events/${eventId}`, { method: "PUT", body: data }),

  deleteEvent: (eventId) =>
    apiRequest(`/events/${eventId}`, { method: "DELETE" }),

  publishEvent: (eventId) =>
    apiRequest(`/events/${eventId}/publish`, { method: "PATCH" }),

  cancelEvent: (eventId) =>
    apiRequest(`/events/${eventId}/cancel`, { method: "PATCH" }),

  completeEvent: (eventId) =>
    apiRequest(`/events/${eventId}/complete`, { method: "PATCH" }),

  uploadBanner: (eventId, file) => {
    const formData = new FormData();
    formData.append("banner", file);
    return apiRequest(`/events/${eventId}/banner`, { method: "PATCH", body: formData });
  },

  deleteBanner: (eventId) =>
    apiRequest(`/events/${eventId}/banner`, { method: "DELETE" }),

  uploadGalleryImages: (eventId, files) => {
    const formData = new FormData();
    for (const file of files) {
      formData.append("images", file);
    }
    return apiRequest(`/events/${eventId}/images`, { method: "POST", body: formData });
  },

  deleteGalleryImage: (eventId, imageId) =>
    apiRequest(`/events/${eventId}/images/${imageId}`, { method: "DELETE" }),
};

import { apiRequest } from "./api.js";

export const userService = {
  getProfile: () => apiRequest("/users/profile"),

  updateProfile: (data) =>
    apiRequest("/users/profile", { method: "PATCH", body: data }),

  changePassword: (data) =>
    apiRequest("/users/change-password", { method: "PATCH", body: data }),
};

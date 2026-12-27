import { apiRequest } from "./api.js";

export const userService = {
  getProfile: () => apiRequest("/users/profile"),

  updateProfile: (data) =>
    apiRequest("/users/profile", { method: "PATCH", body: data }),

  uploadProfileImage: (file) => {
    const formData = new FormData();
    formData.append("avatar", file);
    return apiRequest("/users/profile/image", { method: "PATCH", body: formData });
  },

  deleteProfileImage: () =>
    apiRequest("/users/profile/image", { method: "DELETE" }),

  changePassword: (data) =>
    apiRequest("/users/change-password", { method: "PATCH", body: data }),
};

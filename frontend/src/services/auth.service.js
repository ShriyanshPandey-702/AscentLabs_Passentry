import { apiRequest } from "./api.js";

export const authService = {
  login: (credentials) =>
    apiRequest("/auth/login", { method: "POST", body: credentials }),

  register: (data) =>
    apiRequest("/auth/register", { method: "POST", body: data }),

  logout: () =>
    apiRequest("/auth/logout", { method: "POST" }),

  getMe: () =>
    apiRequest("/auth/me"),

  verifyEmail: (token) =>
    apiRequest(`/auth/verify-email/${encodeURIComponent(token)}`, { method: "POST" }),

  resendVerification: (email) =>
    apiRequest("/auth/resend/verification", { method: "POST", body: { email } }),

  forgotPassword: (email) =>
    apiRequest("/auth/forgot-password", { method: "POST", body: { email } }),

  resetPassword: (token, password) =>
    apiRequest(`/auth/reset-password/${encodeURIComponent(token)}`, {
      method: "POST",
      body: { password },
    }),
};

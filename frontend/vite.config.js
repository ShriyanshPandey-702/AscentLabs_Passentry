import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,

    // Allow your current ngrok hostname
    allowedHosts: ["kissable-condiment-easiest.ngrok-free.dev"],

    proxy: {
      "/api": {
        target: "https://ascentlabs-passentry.onrender.com",
        changeOrigin: true,
      },
    },
  },
});


import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    // In dev, proxy /events to the monitor so the app hits a same-origin URL
    // (no CORS). In prod the monitor serves the built app, so it's same-origin
    // there too.
    proxy: {
      "/events": {
        target: "http://localhost:3030",
        changeOrigin: true,
      },
    },
  },
});

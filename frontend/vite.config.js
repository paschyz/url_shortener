import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const flask = "http://localhost:5001";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // API calls go to Flask
      "/api": flask,
      // Short links like /1234 are redirected by Flask
      "^/\\d+$": flask,
    },
  },
});

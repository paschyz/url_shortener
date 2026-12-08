import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

// The Cloudflare plugin runs worker/index.js (API + redirects) and a local D1
// database inside the Vite dev server, so no proxy is needed.
export default defineConfig({
  plugins: [react(), cloudflare()],
});

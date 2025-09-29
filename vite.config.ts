import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// IMPORTANT: Replace <repo-name> with your GitHub repository name
export default defineConfig({
  plugins: [react()],
  base: "/claesbartoldsson-glitch/",
});

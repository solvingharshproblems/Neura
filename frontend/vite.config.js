import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const proxy = {
  "/api": { target: "http://127.0.0.1:3001", changeOrigin: true },
};
export default defineConfig({
  plugins: [react()],
  base: process.env.FIGMA_PUBLIC_URL ? process.env.FIGMA_PUBLIC_URL + "/" : "/",
  server: { host: "127.0.0.1", proxy },
  preview: { host: "127.0.0.1", proxy },
});

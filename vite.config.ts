import { defineConfig } from "vite";
import { crx } from "@crxjs/vite-plugin";
import tailwind from "@tailwindcss/vite";
import manifest from "./manifest.config";
export default defineConfig({
  plugins: [crx({ manifest }), tailwind()],
  build: { target: "chrome120" },
});

/* The public Code Lab demo (codelab/): a static page, no server. `npm run codelab` serves it, `npm run codelab:build`
   writes dist-codelab/ with relative paths so any static host can serve it. */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "codelab",
  base: "./",
  plugins: [react()],
  server: { host: "localhost", port: 5180, strictPort: true },
  /* The frozen games (codelab/data.json, about 185 KB gzipped) ride in the one bundle. */
  build: { outDir: "../dist-codelab", emptyOutDir: true, chunkSizeWarningLimit: 800 },
});

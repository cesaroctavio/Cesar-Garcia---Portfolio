import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    fs: {
      // Vite's defaults plus local-only folders that must never be served.
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem}",
        "**/.git/**",
        "**/.claude/**",
        "**/.impeccable/**",
        ".impeccable-*",
        "**/test-results/**",
        "**/playwright-report/**",
      ],
    },
  },
})

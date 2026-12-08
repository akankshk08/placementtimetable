import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

// "e2e" mode swaps the Supabase backend for an in-memory fake so the UI can be
// tested end-to-end without a real project. The fake is NEVER part of a normal build.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve: {
    alias:
      mode === "e2e"
        ? {
            "@backend": fileURLToPath(new URL("./src/api/backend.fake.ts", import.meta.url)),
          }
        : {
            "@backend": fileURLToPath(new URL("./src/api/backend.supabase.ts", import.meta.url)),
          },
  },
  build: { sourcemap: false, chunkSizeWarningLimit: 700 },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
}));

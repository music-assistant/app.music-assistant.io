import { defineConfig, type Plugin } from "vite";
import { createHash } from "crypto";
import { readFileSync } from "fs";
import { resolve } from "path";

export default defineConfig({
  root: "src",
  publicDir: "../public",
  // Using custom domain app.music-assistant.io
  base: "/",
  plugins: [checkInlineScriptCsp()],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, "src/index.html"),
        setupCallback: resolve(__dirname, "src/setup/callback/index.html"),
      },
    },
  },
  server: {
    port: 3000,
  },
});

/**
 * Fail the build when the CSP of a static sign-in page does not allow its inline script.
 */
function checkInlineScriptCsp(): Plugin {
  const pages = ["public/auth/callback/index.html", "public/auth/passkey/index.html"];
  return {
    name: "check-inline-script-csp",
    buildStart() {
      for (const page of pages) {
        const html = readFileSync(resolve(__dirname, page), "utf8");
        const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
        if (script === undefined) {
          this.error(`${page}: inline <script> not found`);
        }
        const hash = createHash("sha256").update(script).digest("base64");
        if (!html.includes(`script-src 'sha256-${hash}'`)) {
          this.error(`${page}: set the CSP to script-src 'sha256-${hash}'`);
        }
      }
    },
  };
}

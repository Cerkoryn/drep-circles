import { defineConfig } from "vite";

function normalizeBase(raw) {
  if (!raw || raw === "/") return "/drep-circles/";
  let base = String(raw).trim();
  if (!base.startsWith("/")) base = `/${base}`;
  if (!base.endsWith("/")) base = `${base}/`;
  return base;
}

export default defineConfig(({ command, isPreview }) => ({
  // Dev uses the site root. The production build and `vite preview` use the
  // GitHub Pages project path, which configure-pages can override.
  base:
    command === "serve" && !isPreview
      ? "/"
      : normalizeBase(process.env.PAGES_BASE || "/drep-circles/"),
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
}));

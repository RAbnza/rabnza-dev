// @ts-check
import { defineConfig } from "astro/config";

import react from "@astrojs/react";

import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  devToolbar: { enabled: false },
  // One page has both portfolios now.
  redirects: { "/projects/original-portfolio": "/projects/portfolio/" },
  integrations: [react()],

  vite: {
    plugins: [tailwindcss()],
  },
});

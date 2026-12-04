import { defineConfig } from "vite"

import * as ReplayVitePlugin from "@typeonce/ritmo-devtools/ReplayVitePlugin"

import { sharesInDev } from "./src/server/dev.ts"

export default defineConfig(({ mode }) => ({
  // In `pnpm dev`, replays saved in the page land in .replays/ (see PLAYTEST.md).
  plugins: [
    sharesInDev(), ReplayVitePlugin.plugin(),
    ...(mode === "pages" ? [{
      name: "civilizacao-v6-pages",
      transformIndexHtml: {
        order: "pre" as const,
        handler: (_html: string, { path }: { path: string }) => path === "/index.html" || path === "/"
          ? [{ tag: "script", attrs: { type: "module", src: "/src/app/civ6-pages.js" }, injectTo: "body" as const }]
          : []
      }
    }] : [])
  ],
  environments: {
    // The pages are the client's alone: on deploy, the Worker (src/server/worker.ts) builds as an environment of its own.
    client: {
      build: {
        rolldownOptions: {
          input: mode === "pages" ? { game: "index.html", genesis: "genesis.html" } : {
            game: "index.html",
            genesis: "genesis.html",
            gallery: "gallery.html",
            assets: "asset-lab.html",
            map: "map-lab.html",
            models: "model-review.html",
            proportions: "proportion-review.html",
            effects: "effects-lab.html",
            parks: "park-lab.html",
            services: "service-upgrades.html",
            kit: "ui-kit.html"
          }
        }
      }
    }
  }
}))

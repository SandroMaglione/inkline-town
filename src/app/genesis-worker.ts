import { discover } from "../evolution/search.ts"

self.addEventListener("message", (event: MessageEvent<Parameters<typeof discover>[0]>) => {
  try {
    self.postMessage({ result: discover(event.data) })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) })
  }
})

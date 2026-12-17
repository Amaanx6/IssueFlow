import { expect, it } from "vitest";
import { createServer } from "vite";
import { createServer as createHttpServer } from "node:http";
import { once } from "node:events";
import config from "../vite.config";
it("forwards /api/health unchanged through Vite", async () => {
  expect(config.server?.proxy?.["/api"]).toBe("http://localhost:4000");
  const upstream = createHttpServer((req, res) => res.end(req.url)).listen(
    0,
    "127.0.0.1",
  );
  await once(upstream, "listening");
  try {
    const address = upstream.address();
    if (!address || typeof address === "string") throw Error("Missing port");
    const vite = await createServer({
      configFile: false,
      optimizeDeps: { noDiscovery: true },
      cacheDir: "node_modules/.vite-proxy-test",
      server: {
        middlewareMode: true,
        hmr: false,
        proxy: { "/api": "http://127.0.0.1:" + address.port },
      },
    });
    const proxy = createHttpServer(vite.middlewares).listen(0, "127.0.0.1");
    try {
      await once(proxy, "listening");
      const port = proxy.address();
      if (!port || typeof port === "string") throw Error("Missing port");
      expect(
        await (
          await fetch("http://127.0.0.1:" + port.port + "/api/health")
        ).text(),
      ).toBe("/api/health");
    } finally {
      proxy.close();
      await vite.close();
    }
  } finally {
    upstream.close();
  }
});

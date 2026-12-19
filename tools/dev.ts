import { createServer } from "vite";
import config from "../zosite.json";

process.env.NS_API_ONLY = "true";
const { default: options } = await import("../server");
const backend = Bun.serve({ ...options, hostname: "127.0.0.1", port: 0 });
const site = await createServer({
  server: {
    host: process.env.HOST || "127.0.0.1",
    port: Number(process.env.PORT || config.local_port),
    proxy: { "/api": { target: "http://127.0.0.1:" + backend.port, changeOrigin: false } },
    watch: { ignored: ["**/data/**"] },
  },
});
await site.listen();
site.printUrls();

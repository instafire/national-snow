import assert from "node:assert/strict";
import { createServer } from "node:net";
import { once } from "node:events";
const messages: string[] = [];
const server = createServer((socket) => {
  socket.setEncoding("utf8");
  socket.write("220 localhost Ready\r\n");
  let buffer = "",
    content = false,
    body = "";
  socket.on("data", (chunk) => {
    buffer += chunk;
    while (buffer.includes("\r\n")) {
      const i = buffer.indexOf("\r\n");
      const line = buffer.slice(0, i);
      buffer = buffer.slice(i + 2);
      if (content) {
        if (line === ".") {
          content = false;
          const payload = body.slice(body.indexOf("\n\n") + 2);
          messages.push(
            /Content-Transfer-Encoding: base64/i.test(body)
              ? Buffer.from(payload, "base64").toString("utf8")
              : payload.replaceAll("=\n", "").replaceAll("=3D", "="),
          );
          body = "";
          socket.write("250 OK\r\n");
        } else body += line + "\n";
      } else if (line.startsWith("DATA")) {
        content = true;
        socket.write("354 Continue\r\n");
      } else if (line.startsWith("QUIT")) socket.end("221 OK\r\n");
      else socket.write("250 OK\r\n");
    }
  });
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
delete process.env.ADMIN_PASSWORD;
delete process.env.ADMIN_EMAIL;
Object.assign(process.env, {
  NODE_ENV: "development",
  SMTP_URL: "smtp://127.0.0.1:" + (server.address() as import("node:net").AddressInfo).port,
  MAIL_FROM: "office@example.com",
  PUBLIC_URL: "https://example.com",
  NATIONAL_SNOW_DB_PATH: ":memory:",
  OFFICE_EMAIL: "office@example.com",
});
const { default: api } = await import("../src/server/api");
const { drainOutbox } = await import("../src/server/mail");
const request = async (path: string, body: unknown, cookie = "") => {
  const res = await api.request(path, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", cookie },
  });
  assert.equal(res.status, 200);
  return res;
};
try {
  const login = await request("/auth/login", {
    email: "admin@nationalsnowremoval.ca",
    password: "snow-admin-2026",
  });
  const cookie = login.headers.get("set-cookie")!.split(";")[0];
  await request("/site/subscribe", { email: "person@example.com" });
  await request("/admin/alerts", { title: "Test", message: "Storm test", email: true }, cookie);
  await request("/quotes", {
    name: "Test Customer",
    email: "new@example.com",
    service: "Driveway + walkway",
    property_type: "residential",
  });
  await request("/auth/forgot", { email: "demo@example.com" });
  await drainOutbox();
  for (let i = 0; i < 30 && messages.length < 3; i++) await Bun.sleep(100);
  assert.equal(messages.length, 3);
  assert.ok(messages.some((m) => m.includes("/unsubscribe?token")));
  assert.ok(messages.some((m) => m.includes("/reset-password?token")));
  assert.ok(messages.some((m) => m.includes("/admin")));
  const link = messages.join(" ").match(/unsubscribe\?token=([0-9a-f-]+)/i);
  assert.ok(link);
  await request(
    "/admin/alerts",
    { title: "Withdraw", message: "Unsubscribe before delivery", email: true },
    cookie,
  );
  await request("/site/unsubscribe", { token: link[1] });
  await drainOutbox();
  assert.equal(messages.length, 3);
  const result = await api.request("/admin/subscribers", { headers: { cookie } });
  const stats = (await result.json()) as { subscribers: unknown[]; queue: { pending: number } };
  assert.equal(stats.subscribers.length, 0);
  assert.equal(stats.queue.pending, 0);
  console.log("SMTP passed. Three local messages captured and pending mail removed on unsubscribe.");
} finally {
  server.close();
}

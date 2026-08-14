import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9334;
const BASE = "http://127.0.0.1:56550/";
const OUT = "D:\\Projects\\national-snow (3)\\.qa";

const chrome = spawn(
  CHROME,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--hide-scrollbars",
    `--remote-debugging-port=${PORT}`,
    "--user-data-dir=C:\\Users\\amanh\\AppData\\Local\\Temp\\ns-chrome-cdp",
    `--window-size=1440,900`,
    "about:blank",
  ],
  { stdio: "ignore" }
);

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitPort() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error("Chrome CDP did not start");
}

let nextId = 1;
function cdp(ws, method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const onMsg = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id === id) {
        ws.removeEventListener("message", onMsg);
        if (msg.error) reject(new Error(`${method}: ${JSON.stringify(msg.error)}`));
        else resolve(msg.result);
      }
    };
    ws.addEventListener("message", onMsg);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

function waitEvent(ws, method) {
  return new Promise((resolve) => {
    const onMsg = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === method) {
        ws.removeEventListener("message", onMsg);
        resolve(msg.params);
      }
    };
    ws.addEventListener("message", onMsg);
  });
}

async function shot(ws, name, script) {
  if (script) {
    await cdp(ws, "Runtime.evaluate", { expression: script, awaitPromise: true });
    await sleep(700);
  }
  const { data } = await cdp(ws, "Page.captureScreenshot", { format: "png" });
  await writeFile(join(OUT, `${name}.png`), Buffer.from(data, "base64"));
  console.log("wrote", name);
}

await mkdir(OUT, { recursive: true });
await waitPort();

const list = await fetch(`http://127.0.0.1:${PORT}/json/list`).then((r) => r.json());
const page = list.find((t) => t.type === "page") ?? list[0];
const ws = new WebSocket(page.webSocketDebuggerUrl);

await new Promise((res, rej) => {
  ws.addEventListener("open", res);
  ws.addEventListener("error", rej);
});

await cdp(ws, "Page.enable");
await cdp(ws, "Runtime.enable");
await cdp(ws, "Emulation.setDeviceMetricsOverride", {
  width: 1440,
  height: 900,
  deviceScaleFactor: 1,
  mobile: false,
});
const loaded = waitEvent(ws, "Page.loadEventFired");
await cdp(ws, "Page.navigate", { url: BASE });
await loaded;
await sleep(2000);

function go(id, extra = 0) {
  return `(function(){ const el = document.querySelector('${id}'); if (!el) return; const y = el.getBoundingClientRect().top + window.scrollY + ${extra}; window.scrollTo(0, y); })()`;
}
await shot(ws, "01-hero");
await shot(ws, "02-services", go("#services", -20));
await shot(ws, "03-map", go("#coverage", 120));
await shot(ws, "04-map-mid", go("#coverage", 2800));
await shot(ws, "05-stats", go("#why-us", -720));
await shot(ws, "06-why", go("#why-us", 80));

await cdp(ws, "Emulation.setDeviceMetricsOverride", {
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  mobile: true,
});
const loadedMobile = waitEvent(ws, "Page.loadEventFired");
await cdp(ws, "Page.navigate", { url: BASE });
await loadedMobile;
await sleep(2000);
await shot(ws, "11-mobile-hero");
await shot(ws, "12-mobile-services", `document.querySelector('#services')?.scrollIntoView({block:'start'});`);

ws.close();
chrome.kill();
console.log("done");
process.exit(0);

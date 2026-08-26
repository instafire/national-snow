import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9335;
const chrome = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--no-first-run", "--hide-scrollbars",
  `--remote-debugging-port=${PORT}`,
  "--user-data-dir=C:\\Users\\amanh\\AppData\\Local\\Temp\\ns-chrome-quote",
  "--window-size=1440,900", "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let nextId = 1;
function cdp(ws, method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const onMsg = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id === id) {
        ws.removeEventListener("message", onMsg);
        msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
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

for (let i = 0; i < 40; i++) {
  try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) break; } catch {}
  await sleep(200);
}
const list = await fetch(`http://127.0.0.1:${PORT}/json/list`).then((r) => r.json());
const ws = new WebSocket((list.find((t) => t.type === "page") ?? list[0]).webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.addEventListener("open", res); ws.addEventListener("error", rej); });
await cdp(ws, "Page.enable");
await cdp(ws, "Runtime.enable");
await cdp(ws, "Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
const loaded = waitEvent(ws, "Page.loadEventFired");
await cdp(ws, "Page.navigate", { url: "http://127.0.0.1:56550/" });
await loaded;
await sleep(1800);
await cdp(ws, "Runtime.evaluate", {
  expression: `document.querySelector('button') && [...document.querySelectorAll('button')].find(b => b.textContent.includes('Get a Free Quote'))?.click()`,
});
await sleep(900);
const { data } = await cdp(ws, "Page.captureScreenshot", { format: "png" });
await writeFile("D:/Projects/national-snow (3)/.qa/13-quote.png", Buffer.from(data, "base64"));
console.log("wrote quote");
ws.close();
chrome.kill();
process.exit(0);

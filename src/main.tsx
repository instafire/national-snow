import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

const container = document.getElementById("root");

if (!container) {
  throw new Error("Root element not found");
}

createRoot(container).render(<App />);
(window as any).__booted = true;

window.addEventListener("error", (e) => {
  (window as any).__errs = ((window as any).__errs || []).concat([String(e.message) + " @ " + String(e.filename).split("/").pop() + ":" + e.lineno]);
});
window.addEventListener("unhandledrejection", (e) => {
  (window as any).__errs = ((window as any).__errs || []).concat(["rej: " + String((e.reason && (e.reason.stack || e.reason.message)) || e.reason).slice(0, 300)]);
});

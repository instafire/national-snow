import { useEffect, useRef } from "react";

type Particle = { x: number; y: number; depth: number; phase: number };

// Use the photo's own coordinate system to keep the spray and lamps aligned
// with the plow across desktop crops, tall screens and the mobile layout.
function photoBounds(photo: HTMLImageElement) {
  const [x, y] = getComputedStyle(photo)
    .objectPosition.split(" ")
    .map((v) => parseFloat(v) / 100);
  const width = Math.max(photo.clientWidth, 2 * photo.clientHeight);
  const height = width / 2;
  const left = photo.offsetLeft + (photo.clientWidth - width) * x;
  const top = photo.offsetTop + (photo.clientHeight - height) * y;
  return { left, top, width, height };
}

export default function WinterScene({ running, day }: { running: boolean; day: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);
  const elapsed = useRef(0);
  const paintedScene = useRef(day);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    const hero = canvas?.parentElement;
    const photo = hero?.querySelector<HTMLImageElement>("img.hero-art");
    if (!ctx || !canvas || !hero || !photo) return;
    if (!running) {
      if (paintedScene.current !== day) ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      return;
    }

    paintedScene.current = day;
    let frame = 0,
      last = 0,
      wind = 0,
      width = 0,
      height = 0;
    let bounds = photoBounds(photo);
    const snow = particles.current;
    function resize() {
      if (!canvas || !ctx || !photo) return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      bounds = photoBounds(photo);
      const dpr = Math.min(window.devicePixelRatio, 1.5, Math.sqrt(2600000 / (width * height)));
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Stable distribution keeps the same flakes in view after a pause.
      const count = Math.min(220, Math.round((width * height) / 6600));
      snow.length = count;
      for (let i = 0; i < count; i++) {
        snow[i] ??= {
          x: ((i * 137) % 239) / 239,
          y: ((i * 67) % 251) / 251,
          depth: 0.25 + (0.75 * ((i * 11) % 31)) / 31,
          phase: i * 1.307,
        };
      }
    }
    function glow(x: number, y: number, size: number, strength: number) {
      if (!ctx || strength <= 0) return;
      const r = size * bounds.height;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, "#fff9bc");
      gradient.addColorStop(0.22, "#ffb32e9c");
      gradient.addColorStop(1, "#ff780000");
      ctx.globalAlpha = strength;
      ctx.fillStyle = gradient;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    function draw(now: number) {
      if (!ctx) return;
      frame = requestAnimationFrame(draw);
      if (now - last < 1000 / 30 - 1 || !width || !height) return;
      const dt = Math.min((now - last) / 1000, 0.06);
      last = now;
      const t = (elapsed.current += dt);
      ctx.clearRect(0, 0, width, height);
      const { left, top, width: w, height: h } = bounds;
      ctx.globalCompositeOperation = "lighter";
      if (day) {
        glow(left + w * 0.731, top + h * 0.37, 0.135, 0.18 + 0.09 * Math.sin(t * 1.5));
      } else {
        const beam = Math.sin(t * 4.2);
        glow(left + w * 0.734, top + h * 0.374, 0.071, 0.17 + 0.65 * Math.max(0, beam) ** 4);
        glow(left + w * 0.805, top + h * 0.364, 0.071, 0.17 + 0.65 * Math.max(0, -beam) ** 4);
        glow(left + w * 0.617, top + h * 0.54, 0.058, 0.18);
        glow(left + w * 0.777, top + h * 0.526, 0.06, 0.21);
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = day ? "#ffedbe" : "#f5fbff";
      wind *= Math.exp(-dt * 2.6);
      const drift = 23 + 26 * Math.sin(t * 0.82) + wind;
      for (let i = 0; i < snow.length; i++) {
        const p = snow[i];
        const z = p.depth;
        const speed = (day ? 0.2 : 1) * z * dt;
        p.x = (p.x + ((drift + Math.sin(t * 1.2 + p.phase) * 24) * speed) / width + 1) % 1;
        p.y = (p.y + ((40 + z * 83) * speed) / height) % 1;
        if (day && i % 4 !== 0) continue;
        const x = width * p.x,
          y = height * p.y;
        const flicker = 0.63 + 0.22 * Math.sin(p.phase + t * 2.3);
        const radius = 0.38 + z * z * 1.55;
        ctx.globalAlpha = flicker * z * (x < width * 0.42 ? 0.45 : 0.82);
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        if (z > 0.89) {
          ctx.globalAlpha *= 0.2;
          ctx.beginPath();
          ctx.arc(x, y, radius * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (!day) {
        // Short ballistic arcs at the blade, fading back into the snowbank.
        for (let i = 0; i < 85; i++) {
          const age = (t * (0.7 + (i % 7) * 0.09) + i * 0.618) % 1;
          const x = 0.47 + (0.24 * ((i * 41) % 83)) / 83 - age * (0.04 + (i % 9) * 0.007);
          const y = 0.68 + (x - 0.47) * 0.26 - age * (0.24 + (i % 11) * 0.023) + 0.49 * age * age;
          ctx.globalAlpha = 0.59 * Math.sin(age * Math.PI);
          ctx.beginPath();
          ctx.arc(left + x * w, top + y * h, 0.45 + (i % 5) * 0.26, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    function sync() {
      if (document.hidden || document.querySelector('dialog[open], [aria-modal="true"]')) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    }
    const gust = (event: PointerEvent) => {
      if (event.pointerType === "mouse") wind = Math.max(-135, Math.min(135, wind + event.movementX * 0.43));
    };
    const size = new ResizeObserver(resize);
    size.observe(canvas);
    size.observe(photo);
    const dialogs = new MutationObserver(sync);
    dialogs.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["open", "aria-modal"],
      childList: true,
    });
    document.addEventListener("visibilitychange", sync);
    hero.addEventListener("pointermove", gust);
    resize();
    sync();
    return () => {
      cancelAnimationFrame(frame);
      hero.removeEventListener("pointermove", gust);
      document.removeEventListener("visibilitychange", sync);
      size.disconnect();
      dialogs.disconnect();
    };
  }, [running, day]);
  return <canvas className="winter-air" ref={ref} aria-hidden="true" />;
}

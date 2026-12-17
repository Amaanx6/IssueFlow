import { useEffect, useRef } from "react";

export function InteractiveDotGrid() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      landing = canvas.parentElement!,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const quiet = matchMedia(
      "(prefers-reduced-motion: reduce), (pointer: coarse), (max-width: 767px)",
    );
    let width = 0,
      height = 0,
      frame = 0,
      visible = false,
      inside = false,
      x = 0,
      y = 0,
      speed = 0,
      last = 0;
    const dots: {
      x: number;
      y: number;
      dx: number;
      dy: number;
      vx: number;
      vy: number;
      light: number;
      green: boolean;
    }[] = [];
    function schedule() {
      if (!frame && visible && !document.hidden)
        frame = requestAnimationFrame(draw);
    }
    function draw(now: number) {
      frame = 0;
      const dt = Math.min(2, (now - last) / 16.67);
      last = now;
      let moving = false;
      ctx!.clearRect(0, 0, width, height);
      speed *= Math.pow(0.83, dt);
      for (const d of dots) {
        const a = d.x - x,
          b = d.y - y,
          r = Math.sqrt(a * a + b * b);
        const weight = inside && r < 190 ? (1 - r / 190) ** 2 : 0;
        const push = (weight * (26 + speed)) / Math.max(24, r);
        const damping = Math.pow(0.58, dt);
        d.vx = (d.vx + (a * push - d.dx) * 0.16 * dt) * damping;
        d.vy = (d.vy + (b * push - d.dy) * 0.16 * dt) * damping;
        d.dx += d.vx * dt;
        d.dy += d.vy * dt;
        d.light += (weight - d.light) * 0.21 * dt;
        if (
          Math.abs(a * push - d.dx) +
            Math.abs(b * push - d.dy) +
            Math.abs(d.vx) +
            Math.abs(d.vy) +
            Math.abs(weight - d.light) * 30 >
          0.02
        )
          moving = true;
        else {
          d.dx = a * push;
          d.dy = b * push;
          d.vx = d.vy = 0;
          d.light = weight;
        }
        const behindNav = d.y < 72;
        ctx!.globalAlpha = behindNav ? 0.24 + 0.65 * d.light : 0.13 + 0.5 * d.light;
        ctx!.fillStyle = d.green && d.light > 0.08 ? "#b6f36b" : "#a1a1aa";
        ctx!.beginPath();
        ctx!.arc(d.x + d.dx, d.y + d.dy, (behindNav ? 1.8 : 1) + d.light * (behindNav ? 1.5 : 0.25), 0, Math.PI * 2);
        ctx!.fill();
      }
      if (moving) schedule();
    }
    function resize() {
      width = innerWidth;
      height = innerHeight;
      const ratio = Math.min(devicePixelRatio, 2);
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
      dots.length = 0;
      inside = false;
      for (let j = 8; j < height; j += 16)
        for (let i = 8; i < width; i += 16)
          dots.push({
            x: i,
            y: j,
            dx: 0,
            dy: 0,
            vx: 0,
            vy: 0,
            light: 0,
            green: (i / 16 + j / 8) % 3 < 1,
          });
      schedule();
    }
    function move(event: PointerEvent) {
      if (quiet.matches || event.pointerType === "touch") return;
      const nx = event.clientX,
        ny = event.clientY;
      if (inside) speed = Math.min(8, Math.hypot(nx - x, ny - y) * 0.35);
      x = nx;
      y = ny;
      inside = true;
      schedule();
    }
    function leave() {
      inside = false;
      schedule();
    }
    function sync() {
      if (!visible || document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        inside = false;
      } else schedule();
    }
    const observer = new IntersectionObserver((entries) => {
      visible = !!entries[0]?.isIntersecting;
      sync();
    });
    observer.observe(landing);
    resize();
    window.addEventListener("resize", resize);
    landing.addEventListener("pointermove", move);
    landing.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", sync);
    quiet.addEventListener("change", resize);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      landing.removeEventListener("pointermove", move);
      landing.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", sync);
      quiet.removeEventListener("change", resize);
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="dots" />;
}

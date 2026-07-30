import { useCallback, useEffect, useRef, useState } from "react";
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import { createHandTracker, isOpenHand, isPointing } from "./lib/hands";
import { loadFlowerSprites } from "./lib/flowers";
import AmbientGarden from "./components/AmbientGarden";

/* Engine tuning — spacing, sizes, growth and physics of the garden. */
const CONFIG = {
  minSpacing: 18,
  sizeMin: 20,
  sizeMax: 60,
  growMs: 260,
  breatheMs: 620,
  breatheAmount: 0.09,
  gravity: 0.12,
  drag: 0.985,
  fade: 0.012,
  maxFlowers: 420,
  maxPerFrame: 10,
  scatterCooldownMs: 700,
  openFramesNeeded: 4,
};

type Point = { x: number; y: number };

type Flower = Point & {
  img: HTMLImageElement;
  size: number;
  rot: number;
  spin: number;
  born: number;
  phase: number;
  vx: number;
  vy: number;
  alpha: number;
  state: "planted" | "burst";
};

type Sparkle = Point & {
  vx: number;
  vy: number;
  born: number;
  life: number;
  size: number;
  rot: number;
};

type Ring = Point & { born: number };

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const backOut = (x: number) =>
  1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);

function Sprig() {
  return (
    <svg
      className="sprig"
      width="44"
      height="36"
      viewBox="0 0 44 36"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M22 34 C22 26 22 17 22 8"
        stroke="#7d937f"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M22 22 C16.5 20.5 12.5 16.5 11.5 10.5 C17.5 11.5 21 15.5 22 22 Z"
        fill="#3d5a45"
      />
      <path
        d="M22 17 C27.5 15.5 31.5 11.5 32.5 5.5 C26.5 6.5 23 10.5 22 17 Z"
        fill="#4c6b52"
      />
      <circle cx="22" cy="7" r="3.6" fill="#e8b64c" />
      <circle cx="22" cy="7" r="3.6" fill="none" stroke="#f6e3ae" strokeWidth="0.8" opacity="0.7" />
    </svg>
  );
}

export default function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trackerRef = useRef<HandLandmarker | null>(null);
  const spritesRef = useRef<HTMLImageElement[]>([]);
  const flowersRef = useRef<Flower[]>([]);
  const sparklesRef = useRef<Sparkle[]>([]);
  const ringsRef = useRef<Ring[]>([]);
  const wandsRef = useRef<Array<Point | null>>([null, null]);
  const lastPlantRef = useRef<Array<Point | null>>([null, null]);
  const spriteCursorRef = useRef(0);
  const openFramesRef = useRef(0);
  const lastScatterRef = useRef(0);
  const rafRef = useRef(0);
  const pointerPlantRef = useRef<Point | null>(null);
  const pointerWandRef = useRef<Point | null>(null);

  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(true);

  /* ---------- planting & scattering ---------- */

  const plantAt = useCallback((x: number, y: number) => {
    const sprites = spritesRef.current;
    if (sprites.length === 0) return;
    spriteCursorRef.current =
      (spriteCursorRef.current + 1 + Math.floor(Math.random() * 2)) %
      sprites.length;
    flowersRef.current.push({
      x,
      y,
      img: sprites[spriteCursorRef.current],
      size: rand(CONFIG.sizeMin, CONFIG.sizeMax),
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.04, 0.04),
      born: performance.now(),
      phase: rand(0, Math.PI * 2),
      vx: 0,
      vy: 0,
      alpha: 1,
      state: "planted",
    });
    if (flowersRef.current.length > CONFIG.maxFlowers) {
      flowersRef.current.shift();
    }
  }, []);

  const spawnSparkle = useCallback((x: number, y: number, bursty = false) => {
    const sparkles = sparklesRef.current;
    sparkles.push({
      x: x + rand(-7, 7),
      y: y + rand(-7, 7),
      vx: bursty ? rand(-2.6, 2.6) : rand(-1.3, 1.3),
      vy: bursty ? rand(-3, 0.5) : rand(-1.7, 0.3),
      born: performance.now(),
      life: rand(320, 640),
      size: rand(1.6, 3.6),
      rot: rand(0, Math.PI),
    });
    if (sparkles.length > 140) sparkles.shift();
  }, []);

  const scatterFrom = useCallback((ox: number, oy: number) => {
    for (const f of flowersRef.current) {
      if (f.state === "burst") continue;
      const angle = Math.atan2(f.y - oy, f.x - ox) + rand(-0.3, 0.3);
      const speed = rand(6, 15);
      f.state = "burst";
      f.vx = Math.cos(angle) * speed;
      f.vy = Math.sin(angle) * speed - 3;
      f.spin = rand(-0.12, 0.12);
    }
  }, []);

  /** Plant along a stroke segment; returns the new anchor point. */
  const plantStroke = useCallback(
    (prev: Point, tip: Point): Point => {
      const dx = tip.x - prev.x;
      const dy = tip.y - prev.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 3) spawnSparkle(tip.x, tip.y);
      if (dist < CONFIG.minSpacing) return prev;
      const steps = Math.min(
        Math.floor(dist / CONFIG.minSpacing),
        CONFIG.maxPerFrame
      );
      for (let k = 1; k <= steps; k++) {
        plantAt(prev.x + (dx * k) / steps, prev.y + (dy * k) / steps);
      }
      return { x: tip.x, y: tip.y };
    },
    [plantAt, spawnSparkle]
  );

  /* ---------- coordinate mapping & canvas sizing ---------- */

  const toScreen = useCallback((nx: number, ny: number): Point => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return { x: nx, y: ny };
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const vw = video.videoWidth || w;
    const vh = video.videoHeight || h;
    const scale = Math.max(w / vw, h / vh);
    const fw = vw * scale;
    const fh = vh * scale;
    // Mirrored horizontally to match the mirrored preview.
    return { x: (w - fw) / 2 + (1 - nx) * fw, y: (h - fh) / 2 + ny * fh };
  }, []);

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    canvas.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }, []);

  /* ---------- render loop ---------- */

  const loop = useCallback(() => {
    rafRef.current = requestAnimationFrame(loop);
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const tracker = trackerRef.current;
    if (!video || !canvas || !tracker || video.readyState < 2) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const now = performance.now();

    let hands: Point[][] = [];
    try {
      const results = tracker.detectForVideo(video, now);
      hands = (results.landmarks ?? []).map((lm) =>
        lm.map((p) => toScreen(p.x, p.y))
      );
    } catch {
      /* a missed frame of tracking is non-fatal */
    }

    const anyOpen = hands.some((h) => isOpenHand(h));
    openFramesRef.current = anyOpen ? openFramesRef.current + 1 : 0;

    if (
      anyOpen &&
      openFramesRef.current >= CONFIG.openFramesNeeded &&
      now - lastScatterRef.current >= CONFIG.scatterCooldownMs
    ) {
      const open = hands.find((h) => isOpenHand(h));
      if (open) {
        const palm = open[9] ?? open[0];
        scatterFrom(palm.x, palm.y);
        ringsRef.current.push({ x: palm.x, y: palm.y, born: now });
        for (let i = 0; i < 14; i++) spawnSparkle(palm.x, palm.y, true);
        lastScatterRef.current = now;
        lastPlantRef.current = [null, null];
      }
      wandsRef.current = [null, null];
    } else if (!anyOpen) {
      hands.forEach((lm, i) => {
        if (i > 1) return;
        if (!isPointing(lm)) {
          wandsRef.current[i] = null;
          lastPlantRef.current[i] = null;
          return;
        }
        const tip = lm[8];
        wandsRef.current[i] = { x: tip.x, y: tip.y };
        const prev = lastPlantRef.current[i];
        lastPlantRef.current[i] = prev ? plantStroke(prev, tip) : { x: tip.x, y: tip.y };
        if (!prev) {
          plantAt(tip.x, tip.y);
          spawnSparkle(tip.x, tip.y);
        }
      });
    } else {
      wandsRef.current = [null, null];
    }

    /* ----- draw ----- */

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    ctx.clearRect(0, 0, w, h);

    const flowers = flowersRef.current;
    for (let i = flowers.length - 1; i >= 0; i--) {
      const f = flowers[i];
      let s = 1;
      if (f.state === "planted") {
        const g = Math.min(1, (now - f.born) / CONFIG.growMs);
        const breathe =
          1 + Math.sin(now / CONFIG.breatheMs + f.phase) * CONFIG.breatheAmount;
        s = backOut(g) * breathe;
        f.rot += 0.15 * f.spin;
      } else {
        f.x += f.vx;
        f.y += f.vy;
        f.vy += CONFIG.gravity;
        f.vx *= CONFIG.drag;
        f.vy *= CONFIG.drag;
        f.rot += f.spin;
        f.alpha -= CONFIG.fade;
        s = 1 + (1 - f.alpha) * 0.5;
        if (f.alpha <= 0) {
          flowers.splice(i, 1);
          continue;
        }
      }
      const d = f.size * s;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.globalAlpha = Math.max(0, f.alpha);
      ctx.drawImage(f.img, -d / 2, -d / 2, d, d);
      ctx.restore();
    }

    const rings = ringsRef.current;
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      const t = (now - r.born) / 500;
      if (t >= 1) {
        rings.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(r.x, r.y, 16 + t * 150, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(243, 239, 230, ${((1 - t) * 0.55).toFixed(3)})`;
      ctx.lineWidth = 1.5 + (1 - t) * 1.5;
      ctx.stroke();
    }

    const sparkles = sparklesRef.current;
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      const t = (now - sp.born) / sp.life;
      if (t >= 1) {
        sparkles.splice(i, 1);
        continue;
      }
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vy += 0.02;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.rot + t * 2);
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = "#f6ecd2";
      ctx.lineWidth = 1;
      const L = sp.size * (1 + t * 0.6);
      ctx.beginPath();
      ctx.moveTo(-L, 0);
      ctx.lineTo(L, 0);
      ctx.moveTo(0, -L);
      ctx.lineTo(0, L);
      ctx.stroke();
      ctx.restore();
    }

    const drawWand = (p: Point) => {
      const pulse = 1 + Math.sin(now / 240) * 0.12;
      const R = 30 * pulse;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
      g.addColorStop(0, "rgba(246, 240, 227, 0.9)");
      g.addColorStop(0.3, "rgba(240, 210, 140, 0.4)");
      g.addColorStop(1, "rgba(240, 210, 140, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(250, 246, 236, 0.95)";
      ctx.fill();
    };
    for (const wd of wandsRef.current) if (wd) drawWand(wd);
    if (pointerWandRef.current) drawWand(pointerWandRef.current);
  }, [plantAt, plantStroke, scatterFrom, spawnSparkle, toScreen]);

  /* ---------- boot sequence ---------- */

  const start = useCallback(async () => {
    setError("");
    try {
      setStatus("Loading flowers…");
      spritesRef.current = await loadFlowerSprites();

      setStatus("Loading hand tracking…");
      trackerRef.current = await createHandTracker();

      setStatus("Starting camera…");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();

      setStarted(true);
      setStatus("");
      resizeCanvas();
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      setStatus("");
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }, [loop, resizeCanvas]);

  /* ---------- pointer fallback (no camera needed) ---------- */

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!started) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const p = { x: e.clientX, y: e.clientY };
      pointerWandRef.current = p;
      pointerPlantRef.current = { ...p };
      plantAt(p.x, p.y);
      spawnSparkle(p.x, p.y);
    },
    [started, plantAt, spawnSparkle]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!started || !pointerPlantRef.current) return;
      const tip = { x: e.clientX, y: e.clientY };
      pointerWandRef.current = tip;
      pointerPlantRef.current = plantStroke(pointerPlantRef.current, tip);
    },
    [started, plantStroke]
  );

  const endPointer = useCallback(() => {
    pointerPlantRef.current = null;
    pointerWandRef.current = null;
  }, []);

  const handleDouble = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!started) return;
      const p = { x: e.clientX, y: e.clientY };
      scatterFrom(p.x, p.y);
      ringsRef.current.push({ x: p.x, y: p.y, born: performance.now() });
      for (let i = 0; i < 12; i++) spawnSparkle(p.x, p.y, true);
      lastPlantRef.current = [null, null];
      pointerPlantRef.current = null;
    },
    [started, scatterFrom, spawnSparkle]
  );

  /* ---------- lifecycle ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "s" || e.key === "S") setPreview((v) => !v);
    };
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", resizeCanvas);
      window.removeEventListener("keydown", onKey);
      cancelAnimationFrame(rafRef.current);
      trackerRef.current?.close();
      const stream = videoRef.current?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [resizeCanvas]);

  /* ---------- render ---------- */

  return (
    <main className="stage">
      <video
        ref={videoRef}
        playsInline
        muted
        style={{ display: preview ? "block" : "none" }}
      />
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onDoubleClick={handleDouble}
      />

      {!started && (
        <div className="start">
          <AmbientGarden />
          <div className="start-inner">
            <Sprig />
            <h1>
              Flower <em>Wand</em>
            </h1>
            <p>
              Point your index finger to grow flowers. Open your hand to
              scatter them.
            </p>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button onClick={start} disabled={status !== ""}>
              {status || "Turn on camera"}
            </button>
            <p className="hint">
              Camera stays on your device · press <kbd>S</kbd> to hide the
              preview
              <br />
              No camera? Drag to plant, double-click to scatter.
            </p>
          </div>
        </div>
      )}

      {started && (
        <div className="hud">
          Point to plant<span className="dot">·</span>Open your hand to scatter
        </div>
      )}
    </main>
  );
}

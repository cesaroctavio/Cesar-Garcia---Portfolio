import type { BackdropRenderer, Frame } from "../backdrop/types";

// Particles live in units of the frame radius, so a relayout rescales them without a reshuffle.
// The disk reaches well past the text, so most of it shows beside the title, not behind it.
const INNER = 0.3;
const OUTER = 2.3;
// The disk is seen from just above its plane: a flat ellipse with a slight skew. On narrow
// screens the text is taller than the flat disk, so the disk opens up until it clears the text.
const TILT = 0.28;
const MAX_TILT = 0.6;
const SKEW = 0.06;
// Angular speed at one frame radius, in rad/s; inner particles turn faster (∝ 1 / r^0.9).
const SPIN = 0.16;
// Behind the text the particles drop to this share of their opacity, over a soft pill.
const TEXT_FLOOR = 0.16;
const FEATHER = 150; // CSS px, at most
// Each particle drags an arc as long as the path it covered in this many seconds, fading behind it.
const TRAIL = 0.9;
const TRAIL_STEPS = 3;
// Most particles gather in these lanes (in frame radii), so the disk reads as rings, not dust.
const LANES = [0.62, 0.95, 1.3, 1.62, 1.95];
const LANE_SPREAD = 0.075;

type Particle = { u: number; angle: number; size: number; lift: number };

// A fixed seed: the same disk on every load, so a still frame (reduced motion) is stable.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Light mode's hero backdrop: indigo particles turning in a tilted disk around the text, a light
 * echo of the dark-mode black hole. Canvas 2D, so it runs without a GPU. Returns null without 2D.
 */
export function createOrbit(canvas: HTMLCanvasElement): BackdropRenderer | null {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const ctx = context;

  const styles = getComputedStyle(document.documentElement);
  const outerColor = styles.getPropertyValue("--color-accent").trim() || "#5440D6";
  const innerColor = styles.getPropertyValue("--color-accent-2").trim() || "#3E5BD6";

  const next = random(20261205);
  const particles: Particle[] = Array.from({ length: 760 }, () => ({
    // Three in four sit in a lane (two draws average into a soft edge); the rest fill the gaps.
    u:
      next() < 0.75
        ? LANES[Math.floor(next() * LANES.length)] + (next() + next() - 1) * LANE_SPREAD
        : INNER + Math.pow(next(), 0.7) * (OUTER - INNER),
    angle: next() * Math.PI * 2,
    size: 0.7 + next() * 1.5,
    lift: (next() - 0.5) * 0.04,
  }));
  let count = window.matchMedia("(max-width: 767px)").matches ? 340 : particles.length;

  let lowered = false;
  let width = 1;
  let height = 1;
  let placed: Frame | null = null;

  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(width * dpr);
    const h = Math.round(height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    // Draw in CSS px.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();

  return {
    draw(time) {
      ctx.clearRect(0, 0, width, height);
      if (!placed) return;
      const { x: cx, y: cy, r: radius, text } = placed;
      // Dots grow a little on wide screens, where the disk is larger.
      const scale = Math.min(1.5, Math.max(1.2, radius / 220));
      const halfW = text.w / 2;
      const halfH = text.h / 2;
      const corner = Math.min(halfW, halfH);
      // A narrower soft edge on small screens, where 150px would cover the whole hero.
      const feather = Math.min(FEATHER, radius * 0.45);
      const tilt = Math.min(MAX_TILT, Math.max(TILT, (halfH * 1.35) / (OUTER * radius)));

      ctx.lineCap = "butt"; // round caps overlap where two steps meet and show as dots
      for (let i = 0; i < count; i++) {
        const p = particles[i];
        const speed = SPIN / Math.pow(p.u, 0.9);
        const angle = p.angle + time * speed;
        const reach = p.u * radius;
        const px = (a: number) => cx + Math.cos(a) * reach;
        const py = (a: number) => cy + Math.sin(a) * (reach * tilt + p.lift * radius) - Math.cos(a) * reach * SKEW;
        const x = px(angle);
        const y = py(angle);

        // Distance to a pill around the text, the same shape as the dark-mode scrim.
        const qx = Math.abs(x - text.x) - halfW + corner;
        const qy = Math.abs(y - text.y) - halfH + corner;
        const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
        const dist = outside + Math.min(Math.max(qx, qy), 0) - corner;
        const quiet = TEXT_FLOOR + (1 - TEXT_FLOOR) * smoothstep(-0.25 * feather, feather, dist);

        // The near half of the disk (below the centre) is stronger, turning gradually so nothing pops.
        // Opacity fades outward.
        const side = 0.59 + 0.23 * Math.sin(angle);
        const fade = 1 - (p.u - INNER) / (OUTER - INNER + 0.25);
        const alpha = side * fade * quiet;
        const color = p.u < 0.9 ? innerColor : outerColor;
        ctx.strokeStyle = color;
        ctx.lineWidth = p.size * scale;
        for (let step = 0; step < TRAIL_STEPS; step++) {
          const from = angle - (speed * TRAIL * step) / TRAIL_STEPS;
          const to = angle - (speed * TRAIL * (step + 1)) / TRAIL_STEPS;
          ctx.globalAlpha = alpha * 0.4 * (1 - step / TRAIL_STEPS);
          ctx.beginPath();
          ctx.moveTo(px(from), py(from));
          ctx.lineTo(px(to), py(to));
          ctx.stroke();
        }
        ctx.globalAlpha = alpha;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, p.size * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
    resize,
    frame(frame) {
      placed = frame;
    },
    lowerResolution() {
      // One step: half the particles. After that the loop decides to hold a still frame.
      if (lowered) return false;
      lowered = true;
      count = Math.floor(count / 2);
      return true;
    },
    dispose() {},
  };
}

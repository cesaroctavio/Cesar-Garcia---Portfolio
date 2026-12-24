import { motionValue, scroll, springValue } from "motion";
import { pageOffset } from "../backdrop/place";
import type { BackdropRenderer, Frame } from "../backdrop/types";
import { fragmentShader, PALETTE, vertexShader } from "./shader";

// Every pixel crosses dozens of layers, so cap the pixels drawn per frame. Phones and small CPUs
// save on pixels, not layers: fewer layers show as fine diagonal lines.
const MAX_PIXELS = 900_000;
const MAX_PIXELS_LIGHT = 620_000;
const MIN_DPR = 0.5;
// How far the quiet patch fades out past the text, in CSS px.
const QUIET_FEATHER = 70;
// The curtains open from the centre over this many seconds.
const INTRO = 2.8;
// The hero's part of the sky ends once Experience is this far down the viewport.
const END_AT = 0.35;
// From there on it stays lit at this level, so the text that sits straight on it keeps AA.
const PAGE_LEVEL = 0.66;
// How much of the hero's camera move is undone by the bottom of the page.
const WAY_BACK = 0.55;
// The title leaves faster than the page and the lead just barely (useHeroScroll): the quiet patch
// stretches with them.
const TITLE_SPEED = 1.2;
const LEAD_SPEED = 1.05;

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x));

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn("Aurora shader failed to compile:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * Returns null when WebGL or the shader isn't available, or when WebGL would run in software:
 * on the CPU this takes seconds per frame and freezes the page. The hero then keeps its glow + grid.
 */
export function createAurora(canvas: HTMLCanvasElement): BackdropRenderer | null {
  let context: WebGLRenderingContext | null = null;
  try {
    context = canvas.getContext("webgl", {
      antialias: false,
      alpha: false,
      depth: false,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: true,
    });
  } catch {
    return null;
  }
  if (!context) return null;
  const gl = context;
  // Some browsers (headless Chrome, VMs, blocklisted GPUs) still hand out a CPU renderer.
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const rendererName = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(rendererName)) return null;

  const vs = compile(gl, gl.VERTEX_SHADER, vertexShader);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragmentShader);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("Aurora shader failed to link:", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const u = (name: string) => gl.getUniformLocation(program, name);
  const uRes = u("uRes");
  const uTime = u("uTime");
  const uPitch = u("uPitch");
  const uTravel = u("uTravel");
  const uWind = u("uWind");
  const uIntro = u("uIntro");
  const uGain = u("uGain");
  const uLevel = u("uLevel");
  const uFloor = u("uFloor");
  const uColors = [u("uLow"), u("uMid"), u("uHigh")];
  const uBox = u("uBox");
  const uFeather = u("uFeather");

  // The sky follows a spring of the scroll position, and scrolling fast stirs the curtains.
  const y = motionValue(window.scrollY);
  const sky = springValue(y, { stiffness: 90, damping: 24, mass: 0.6 });
  const wind = springValue<number>(0, { stiffness: 60, damping: 18 });
  let bottom = Infinity;
  const stopScroll = scroll((_progress: number, info: { y: { current: number; scrollLength: number } }) => {
    const { current, scrollLength } = info.y;
    bottom = scrollLength;
    y.set(current);
    // The browser restoring the reader's place isn't a scroll: be there at once.
    if (document.readyState !== "complete") sky.jump(current);
  });

  const box = () => ({ w: Math.max(1, canvas.clientWidth), h: Math.max(1, canvas.clientHeight) });
  const start = box();
  const light = start.w < 768 || (navigator.hardwareConcurrency ?? 4) <= 4;
  let dpr = Math.max(
    MIN_DPR,
    Math.min(window.devicePixelRatio || 1, 2, Math.sqrt((light ? MAX_PIXELS_LIGHT : MAX_PIXELS) / (start.w * start.h))),
  );
  let placed: Frame | null = null;
  let end = 1500;
  // The curtains' own clock: it runs faster in the wind.
  let clock = 20;
  let last: number | null = null;
  let introAt: number | null = null;

  const resize = () => {
    const { w, h } = box();
    const width = Math.round(w * dpr);
    const height = Math.round(h * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(uRes, width, height);
    const experience = document.getElementById("experience");
    if (experience) end = Math.max(1, pageOffset(experience).top - h * END_AT);
  };
  resize();

  return {
    draw(time, still) {
      const { w, h } = box();
      const narrow = w < 768;
      const scale = canvas.width / w;
      const scrolled = still ? 0 : clamp(sky.get() / end);
      // Most of the camera move happens early, and it eases into place.
      const k = Math.min(1, scrolled / 0.72);
      const out = k * k * (3 - 2 * k) * 0.6 + k * 0.4;
      // The rest of the page brings the camera and the colours part of the way back, most of it
      // early: straight overhead there is a dark gap between two curtains.
      const left = still ? 1 : 1 - clamp((sky.get() - end) / Math.max(1, bottom - end));
      const move = out * (1 - WAY_BACK * (1 - left ** 4));

      if (!still) {
        introAt ??= time;
        wind.set(clamp(sky.getVelocity() / 1400, -1.6, 1.6));
        clock += (time - (last ?? time)) * (1 + Math.abs(wind.get()) * 2.2);
        last = time;
      }
      // Scrolling opens the curtains too, so a page restored halfway down doesn't replay them.
      const opened = introAt === null ? 1 : 1 - Math.pow(2, (-10 * (time - introAt)) / INTRO);
      const intro = still || time - (introAt ?? 0) >= INTRO ? 1 : Math.max(opened, clamp(scrolled * 10));

      gl.uniform1f(uTime, clock);
      gl.uniform1f(uPitch, narrow ? 0.2 + move * 0.8 : 0.44 + move * 0.62);
      gl.uniform1f(uTravel, move * 3.9);
      gl.uniform1f(uWind, still ? 0 : wind.get());
      gl.uniform1f(uIntro, intro);
      gl.uniform1f(uGain, (narrow ? 1.35 : 1) - 0.25 * move);
      gl.uniform1f(uLevel, PAGE_LEVEL + (1 - PAGE_LEVEL) * clamp((1 - scrolled) / 0.5));
      gl.uniform1f(uFloor, clamp(scrolled * 2));
      uColors.forEach((uniform, i) => {
        const to = PALETTE.scrolled[i];
        gl.uniform3fv(uniform, PALETTE.top[i].map((from, c) => from + (to[c] - from) * move));
      });
      if (placed) {
        const { x, y: textY, w: textW, h: textH } = placed.text;
        const down = still ? 0 : y.get();
        const top = textY - textH / 2 - down * TITLE_SPEED;
        const bottom = textY + textH / 2 - down * LEAD_SPEED;
        const middle = h - (top + bottom) / 2;
        gl.uniform4f(uBox, x * scale, middle * scale, (textW / 2) * scale, ((bottom - top) / 2) * scale);
      } else {
        gl.uniform4f(uBox, -1e5, -1e5, 0, 0); // no text yet: patch far off canvas
      }
      gl.uniform1f(uFeather, QUIET_FEATHER * scale);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    calm: () => window.scrollY >= end && sky.get() >= end,
    resize,
    frame(frame) {
      placed = frame;
    },
    lowerResolution() {
      if (dpr <= MIN_DPR) return false;
      dpr = Math.max(MIN_DPR, dpr * 0.75);
      resize();
      return true;
    },
    // No loseContext(): React's StrictMode remounts on the same canvas, which would then be dead.
    // The canvas leaves the DOM on unmount and the browser reclaims its context.
    dispose() {
      stopScroll();
      sky.destroy();
      wind.destroy();
      y.destroy();
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

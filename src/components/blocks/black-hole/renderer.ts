import { fragmentShader, INDIGO, vertexShader } from "./shader";

/**
 * Where the black hole goes, in CSS px inside the canvas: the shadow's centre and radius, and
 * the box of text that sits on top of it (centre and size), which gets a soft scrim.
 */
export type Frame = { x: number; y: number; r: number; text: { x: number; y: number; w: number; h: number } };

export type BlackHoleRenderer = {
  /** Draws one frame at `time` seconds. */
  draw(time: number): void;
  /** Matches the drawing buffer to the canvas's CSS box × the current dpr. */
  resize(): void;
  /** Drops the resolution one step; false when it's already at the floor. */
  lowerResolution(): boolean;
  /** Places the shadow and the text scrim; kept across resizes and resolution drops. */
  frame(frame: Frame): void;
  dispose(): void;
};

// Ray marching costs per pixel, so cap the pixels drawn per frame.
const MAX_PIXELS = 2_600_000;
const MIN_DPR = 0.5;
// How far the text scrim fades out past the text, in CSS px.
const SCRIM_FEATHER = 150;
// Shadow radius per unit of lens length, in units of the canvas's short side (measured on screen).
const SHADOW_PER_FOCAL = 0.145;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn("Black hole shader failed to compile:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * Returns null when WebGL or the shader isn't available, or when WebGL would run in software:
 * ray marching on the CPU takes seconds per frame and freezes the page. The hero then keeps
 * its glow + grid.
 */
export function createRenderer(canvas: HTMLCanvasElement): BlackHoleRenderer | null {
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
    console.warn("Black hole shader failed to link:", gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const u = (name: string) => gl.getUniformLocation(program, name);
  const uTime = u("uTime");
  const uRes = u("uRes");
  const uShift = u("uShift");
  const uFocal = u("uFocal");
  const uBox = u("uBox");
  const uFeather = u("uFeather");
  gl.uniform2f(uShift, 0, 0.1);
  gl.uniform1f(uFocal, 2);
  gl.uniform4f(uBox, -1e5, -1e5, 0, 0); // no text yet: scrim far off canvas
  gl.uniform1f(uFeather, 1);
  let placed: Frame | null = null;
  gl.uniform3fv(u("uDeep"), INDIGO.deep);
  gl.uniform3fv(u("uMid"), INDIGO.mid);
  gl.uniform3fv(u("uHot"), INDIGO.hot);
  gl.uniform3fv(u("uRing"), INDIGO.ring);
  gl.uniform3fv(u("uHaze"), INDIGO.haze);

  // Fewer ray steps on phones and small CPUs, a pixel budget everywhere.
  const mobile = window.matchMedia("(max-width: 767px)").matches;
  const cores = navigator.hardwareConcurrency ?? 4;
  gl.uniform1f(u("uSteps"), mobile || cores <= 4 ? 110 : 170);
  const box = () => ({ w: Math.max(1, canvas.clientWidth), h: Math.max(1, canvas.clientHeight) });
  const { w, h } = box();
  let dpr = Math.max(MIN_DPR, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (w * h))));

  // Uniforms in device px have to follow the drawing buffer, so this runs after every resize.
  const applyFrame = () => {
    if (!placed) return;
    const { w, h } = box();
    const side = Math.min(w, h);
    const scale = canvas.width / w;
    const t = placed.text;
    gl.uniform2f(uShift, (placed.x - w / 2) / side, (h / 2 - placed.y) / side);
    gl.uniform1f(uFocal, placed.r / side / SHADOW_PER_FOCAL);
    // Device px with the origin at the bottom left, as gl_FragCoord-style vUv * uRes expects.
    gl.uniform4f(uBox, t.x * scale, (h - t.y) * scale, (t.w / 2) * scale, (t.h / 2) * scale);
    gl.uniform1f(uFeather, SCRIM_FEATHER * scale);
  };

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
    applyFrame();
  };
  resize();

  return {
    draw(time) {
      gl.uniform1f(uTime, time);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    resize,
    frame(frame) {
      placed = frame;
      applyFrame();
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
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

/** Picked orbs grow by this much; the DOM node is laid out at that size and scaled down at rest. */
const BIG = 1.32;
const REST = 1 / BIG;
const DIMMED = 0.68 / BIG;
const GAP = 14;

type Orb = {
  el: HTMLElement;
  area: number;
  /** Size relative to the others, and the longest word it has to fit. */
  weight: number;
  longest: number;
  /** Radius at rest, current radius and scale. */
  base: number;
  r: number;
  scale: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Where it lines up while its area is picked. */
  slotX: number;
  slotY: number;
};

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/**
 * Gives every orb weight: they drift toward the middle, bump into each other, step aside for the
 * mouse and can be thrown. Runs only while the field is on screen.
 */
export function createOrbs(field: HTMLElement, onPick: (area: number) => void) {
  const orbs: Orb[] = [...field.children].map((node) => {
    const el = node as HTMLElement;
    const longest = Math.max(...el.textContent!.split(/[ -]/).map((word) => word.length));
    const weight = el.textContent === "Playwright" ? 1.7 : longest > 7 ? 1.08 : longest > 4 ? 0.95 : 0.8;
    return { el, area: Number(el.dataset.area), weight, longest, base: 0, r: 0, scale: REST, x: 0, y: 0, vx: 0, vy: 0, slotX: 0, slotY: 0 };
  });
  const cleanup = new AbortController();
  const { signal } = cleanup;
  // `dragged`: the furthest the pointer got from where it pressed, so a throw that comes back isn't a click.
  const pointer = { x: 0, y: 0, hovering: false, downX: 0, downY: 0, dragged: 0 };
  let width = 0;
  let height = 0;
  let picked = -1;
  let held: Orb | null = null;
  let onScreen = false;
  let started = false;
  let frame = 0;
  let last = 0;

  // Picked orbs line up in the middle, in as many rows as they need.
  const line = () => {
    const rows: Orb[][] = [[]];
    let used = 0;
    for (const orb of orbs.filter((o) => o.area === picked)) {
      const size = orb.base * 2 * BIG + GAP;
      if (used && used + size > width - 32) {
        rows.push([]);
        used = 0;
      }
      rows[rows.length - 1].push(orb);
      used += size;
    }
    const heights = rows.map((row) => Math.max(0, ...row.map((o) => o.base * 2 * BIG)));
    let y = (height - sum(heights) - GAP * (rows.length - 1)) / 2;
    rows.forEach((row, i) => {
      let x = (width - sum(row.map((o) => o.base * 2 * BIG)) - GAP * (row.length - 1)) / 2;
      for (const orb of row) {
        orb.slotX = x + orb.base * BIG;
        orb.slotY = y + heights[i] / 2;
        x += orb.base * 2 * BIG + GAP;
      }
      y += heights[i] + GAP;
    });
  };

  const steer = (orb: Orb, now: number, dt: number, i: number) => {
    const chosen = orb.area === picked;
    const size = picked < 0 ? REST : chosen ? 1 : DIMMED;
    orb.scale += (size - orb.scale) * Math.min(1, dt * 6);
    orb.r = orb.base * BIG * orb.scale;
    if (orb === held) {
      orb.vx = (pointer.x - orb.x) * 16;
      orb.vy = (pointer.y - orb.y) * 16;
    } else {
      const pull = chosen ? 30 : picked < 0 ? 1.5 : 2.2;
      const toX = chosen ? orb.slotX : width / 2;
      const toY = chosen ? orb.slotY : height / 2;
      // Loose orbs are pulled harder along the short side, so the group takes the field's shape.
      const pullX = chosen ? 1 : 0.55;
      const pullY = chosen ? 1 : width / height > 1.4 ? 2 : 0.8;
      orb.vx += ((toX - orb.x) * pull * pullX + Math.sin(now / 1700 + i * 2.1) * 26) * dt;
      orb.vy += ((toY - orb.y) * pull * pullY + Math.cos(now / 1900 + i * 1.7) * 26) * dt;
      const awayX = orb.x - pointer.x;
      const awayY = orb.y - pointer.y;
      const distance = Math.hypot(awayX, awayY) || 1;
      const reach = orb.r + 70;
      if (pointer.hovering && !held && distance < reach) {
        const push = (1 - distance / reach) * 900 * dt;
        orb.vx += (awayX / distance) * push;
        orb.vy += (awayY / distance) * push;
      }
      const drag = Math.exp(-dt * (chosen ? 7 : 1.5));
      orb.vx *= drag;
      orb.vy *= drag;
    }
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
  };

  const collide = (a: Orb, b: Orb, bounce: boolean) => {
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    const distance = Math.hypot(dx, dy) || 0.01;
    const overlap = a.r + b.r + 5 - distance;
    if (overlap <= 0) return;
    dx /= distance;
    dy /= distance;
    // A held or picked orb doesn't give way to a loose one.
    const aMoves = a === held || (a.area === picked && b.area !== picked) ? 0 : 1;
    const bMoves = b === held || (b.area === picked && a.area !== picked) ? 0 : 1;
    const share = overlap / (aMoves + bMoves || 1);
    a.x -= dx * share * aMoves;
    a.y -= dy * share * aMoves;
    b.x += dx * share * bMoves;
    b.y += dy * share * bMoves;
    const speed = ((a.vx - b.vx) * dx + (a.vy - b.vy) * dy) * 0.82;
    if (!bounce || speed <= 0) return;
    a.vx -= speed * dx * aMoves;
    a.vy -= speed * dy * aMoves;
    b.vx += speed * dx * bMoves;
    b.vy += speed * dy * bMoves;
  };

  const keepInside = (orb: Orb) => {
    if (orb.x < orb.r) {
      orb.x = orb.r;
      orb.vx = Math.abs(orb.vx) * 0.6;
    } else if (orb.x > width - orb.r) {
      orb.x = width - orb.r;
      orb.vx = -Math.abs(orb.vx) * 0.6;
    }
    if (orb.y < orb.r) {
      orb.y = orb.r;
      orb.vy = Math.abs(orb.vy) * 0.6;
    } else if (orb.y > height - orb.r && (orb.vy > 0 || orb.y < height)) {
      // Not while it is still rising from below the field for the first time.
      orb.y = height - orb.r;
      orb.vy = -Math.abs(orb.vy) * 0.6;
    }
  };

  const step = (now: number) => {
    const dt = Math.min((now - last) / 1000 || 0.016, 0.033);
    last = now;
    orbs.forEach((orb, i) => steer(orb, now, dt, i));
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < orbs.length; i++) {
        for (let j = i + 1; j < orbs.length; j++) collide(orbs[i], orbs[j], pass === 0);
      }
    }
    for (const orb of orbs) {
      keepInside(orb);
      const half = orb.base * BIG;
      orb.el.style.transform = `translate(${orb.x - half}px, ${orb.y - half}px) scale(${orb.scale})`;
    }
    frame = onScreen && !document.hidden ? requestAnimationFrame(step) : 0;
  };

  const wake = () => {
    if (frame || !onScreen || document.hidden) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };

  const resize = () => {
    width = field.offsetWidth;
    height = field.offsetHeight;
    const filled = width < 700 ? 0.56 : 0.46;
    const unit = Math.min(78, Math.sqrt((filled * width * height) / (Math.PI * sum(orbs.map((o) => o.weight ** 2)))));
    for (const orb of orbs) {
      orb.base = unit * orb.weight;
      const r = orb.base * BIG;
      orb.el.style.setProperty("--d", `${r * 2}px`);
      orb.el.style.setProperty("--f", `${Math.min(r * 0.32, (r * 1.66) / (orb.longest * 0.57))}px`);
    }
    line();
    wake();
  };

  const track = (event: PointerEvent) => {
    const box = field.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
    pointer.dragged = Math.max(pointer.dragged, Math.hypot(event.clientX - pointer.downX, event.clientY - pointer.downY));
  };

  field.addEventListener(
    "pointermove",
    (event) => {
      track(event);
      pointer.hovering = event.pointerType === "mouse";
    },
    { signal },
  );
  field.addEventListener("pointerleave", () => (pointer.hovering = false), { signal });
  for (const orb of orbs) {
    orb.el.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button) return;
        track(event);
        pointer.downX = event.clientX;
        pointer.downY = event.clientY;
        pointer.dragged = 0;
        held = orb;
        orb.el.toggleAttribute("data-held", true);
        orb.el.setPointerCapture(event.pointerId);
      },
      { signal },
    );
    const drop = (event: PointerEvent) => {
      if (held !== orb) return;
      held = null;
      orb.el.removeAttribute("data-held");
      track(event);
      if (event.type === "pointerup" && pointer.dragged < 6) onPick(orb.area);
    };
    orb.el.addEventListener("pointerup", drop, { signal });
    orb.el.addEventListener("pointercancel", drop, { signal });
  }
  document.addEventListener("visibilitychange", wake, { signal });

  const resizes = new ResizeObserver(resize);
  resizes.observe(field);
  const views = new IntersectionObserver((entries) => {
    onScreen = entries[entries.length - 1].isIntersecting;
    if (onScreen && !started) {
      // They come up from below the first time.
      started = true;
      orbs.forEach((orb, i) => {
        orb.x = width * (0.1 + (0.8 * ((i * 7) % orbs.length)) / (orbs.length - 1));
        orb.y = height + 120 + (i % 4) * 90;
        orb.vy = -900 - ((i * 53) % 300);
      });
    }
    wake();
  });
  views.observe(field);
  resize();

  return {
    /** -1 lets every orb go. */
    pick(area: number) {
      picked = area;
      line();
      wake();
    },
    dispose() {
      cancelAnimationFrame(frame);
      onScreen = false;
      cleanup.abort();
      resizes.disconnect();
      views.disconnect();
      orbs.forEach((orb) => orb.el.removeAttribute("style"));
    },
  };
}

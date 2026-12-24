// Schwarzschild black hole by ray marching: light bends around the horizon (radius 1)
// and crosses an accretion disk in the y = 0 plane. Ported from CEGO DEVS, with the
// camera fixed at the hero framing and the disk recoloured through uniforms.

export const vertexShader = /* glsl */ `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

export const fragmentShader = /* glsl */ `
  #extension GL_OES_standard_derivatives : enable
  precision highp float;

  uniform float uTime;
  uniform vec2 uRes;
  uniform vec2 uShift;
  uniform float uFocal;
  // The hero text's box in device px: centre (xy) and half size (zw), plus its soft edge.
  uniform vec4 uBox;
  uniform float uFeather;
  uniform float uSteps;
  uniform vec3 uDeep;
  uniform vec3 uMid;
  uniform vec3 uHot;
  uniform vec3 uRing;
  uniform vec3 uHaze;

  varying vec2 vUv;

  const float RIN = 2.6;
  const float ROUT = 11.0;
  const float SCRIM = 0.82;
  // Impact parameter of the photon sphere: rays that pass closer than this fall in.
  const float B_CRIT = 2.598;
  // Seconds a patch of disk texture lives before it hands over to a fresh one.
  const float LIFE = 24.0;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + 17.0;
      a *= 0.5;
    }
    return v;
  }

  // One grid of stars. Lensing stretches the sky, so a star drawn in sky units smears into a
  // streak; the derivatives turn its offset back into screen px, which keeps it a round dot.
  float starLayer(vec2 q, float seed, float threshold, float radius) {
    #ifdef GL_OES_standard_derivatives
    vec2 dx = dFdx(q);
    vec2 dy = dFdy(q);
    float det = dx.x * dy.y - dx.y * dy.x;
    // Cells squeezed to a few px (at the ring, and on cube face seams) would alias: fade them out.
    float squeeze = max(length(dx), length(dy));
    float visible = 1.0 - smoothstep(0.06, 0.12, squeeze);
    vec2 id = floor(q) + seed;
    float h = hash21(id);
    if (h < threshold || visible <= 0.0 || abs(det) < 1e-9) return 0.0;
    vec2 off = fract(q) - (vec2(hash21(id + 3.1), hash21(id + 9.7)) * 0.6 + 0.2);
    vec2 px = vec2(dy.y * off.x - dy.x * off.y, dx.x * off.y - dx.y * off.x) / det;
    float size = hash21(id + 5.3);
    float dot2 = dot(px, px) / (radius * radius * (0.5 + size));
    float twinkle = 0.8 + 0.2 * sin(uTime * (0.4 + size) + h * 400.0);
    return exp(-dot2) * (0.25 + 0.75 * size * size) * twinkle * visible;
    #else
    return 0.0;
    #endif
  }

  vec3 stars(vec3 d) {
    // Cubemap-style projection, so the grid stays even over the whole sky.
    vec3 a = abs(d);
    vec2 p;
    float face;
    if (a.x > a.y && a.x > a.z) { p = d.yz / a.x; face = sign(d.x); }
    else if (a.y > a.z) { p = d.xz / a.y; face = 2.0 + sign(d.y); }
    else { p = d.xy / a.z; face = 4.0 + sign(d.z); }

    float unit = max(1.0, min(uRes.x, uRes.y) / 900.0);
    vec3 col = vec3(0.92, 0.9, 1.0) * starLayer(p * 26.0, face * 31.0, 0.86, 1.25 * unit);
    col += vec3(0.72, 0.7, 1.0) * 0.55 * starLayer(p * 64.0, face * 31.0 + 13.0, 0.84, 0.85 * unit);

    float haze = fbm(vec2(atan(d.z, d.x) * 2.5, d.y * 5.0));
    return col + uHaze * pow(haze, 3.0);
  }

  // Density of one generation of the disk's gas, turned by its own age.
  float gas(vec2 p, float r, float rate, float age, float seed) {
    float a = rate * age;
    float c = cos(a), s = sin(a);
    vec2 q = mat2(c, -s, s, c) * p + seed;
    return 0.45 * fbm(vec2(r * 3.2, 0.0) + q * 0.35) + 0.55 * fbm(q * 1.4);
  }

  vec4 disk(vec3 p, vec3 rd) {
    float r = length(p.xz);
    if (r < RIN || r > ROUT) return vec4(0.0);

    // Differential rotation: the inside spins faster (Kepler). Left alone, that winds the texture
    // into ever finer grooves, so two generations of gas cross-fade: each one shears for LIFE
    // seconds and is replaced while the other is at full strength.
    float rate = 0.9 / pow(r, 1.5);
    float turn = uTime / LIFE;
    float f0 = fract(turn);
    float f1 = fract(turn + 0.5);
    float w0 = 1.0 - abs(2.0 * f0 - 1.0);
    float w1 = 1.0 - w0;
    float n0 = gas(p.xz, r, rate, f0 * LIFE, mod(floor(turn), 64.0) * 7.3);
    float n1 = gas(p.xz, r, rate, f1 * LIFE, mod(floor(turn + 0.5), 64.0) * 7.3 + 211.0);
    // Averaging two noises flattens them; dividing by the weights' length keeps the contrast even.
    const float MEAN = 0.469;
    float n = MEAN + ((n0 - MEAN) * w0 + (n1 - MEAN) * w1) / sqrt(w0 * w0 + w1 * w1);
    n = clamp(n, 0.0, 1.0);

    float temp = pow(RIN / r, 1.3);
    vec3 col = mix(uDeep, uMid, smoothstep(0.08, 0.55, temp));
    col = mix(col, uHot, smoothstep(0.6, 1.0, temp));

    float intensity = temp * (0.25 + 1.3 * n * n);
    intensity *= smoothstep(RIN, RIN + 0.5, r) * (1.0 - smoothstep(ROUT - 5.0, ROUT, r));

    // Soft relativistic beaming: the side coming toward us is brighter, but only ~2x,
    // so the receding side still shows on the right.
    vec3 v = normalize(vec3(-p.z, 0.0, p.x));
    float dop = 1.0 + 0.14 * dot(v, -rd);
    intensity *= dop * dop * dop;

    return vec4(col * intensity * 2.2, clamp(intensity * 1.1, 0.0, 1.0));
  }

  void main() {
    vec2 frag = vUv * uRes;
    vec2 uv = (frag - 0.5 * uRes) / min(uRes.x, uRes.y);
    uv -= uShift;

    float dist = 22.0;
    float az = uTime * 0.012;
    float el = 0.085;

    vec3 ro = dist * vec3(cos(el) * sin(az), sin(el), cos(el) * cos(az));
    vec3 fw = normalize(-ro);
    vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
    vec3 up = cross(fw, rt);

    float roll = -0.1;
    uv = mat2(cos(roll), -sin(roll), sin(roll), cos(roll)) * uv;
    vec3 rd = normalize(fw * uFocal + rt * uv.x + up * uv.y);

    vec3 pos = ro;
    vec3 vel = rd;
    vec3 h = cross(pos, vel);
    float h2 = dot(h, h);
    float b = sqrt(h2);

    vec3 col = vec3(0.0);
    float crossings = 0.0;
    float alpha = 0.0;
    bool captured = false;

    for (int i = 0; i < 220; i++) {
      if (float(i) >= uSteps) break;
      float r2 = dot(pos, pos);
      float r = sqrt(r2);
      if (r < 1.0) { captured = true; break; }
      if (r > dist + 4.0 && dot(pos, vel) > 0.0) break;

      float dt = clamp(0.07 * r, 0.02, 1.2);
      vec3 acc = -1.5 * h2 * pos / (r2 * r2 * r);
      vec3 prev = pos;
      vel += acc * dt;
      pos += vel * dt;

      if (prev.y * pos.y < 0.0) {
        float t = prev.y / (prev.y - pos.y);
        vec4 d = disk(mix(prev, pos, t), normalize(vel));
        // Rays that skim the photon sphere see the disk again, squeezed into a sub-pixel line
        // that breaks into dots. Drop those repeats; the ring below is drawn smooth instead.
        d *= crossings < 0.5 ? 1.0 : smoothstep(B_CRIT + 0.15, B_CRIT + 0.7, b);
        crossings += 1.0;
        col += (1.0 - alpha) * d.rgb;
        alpha += (1.0 - alpha) * d.a;
        if (alpha > 0.98) break;
      }
    }

    // Derivatives need every pixel to take the same path, so the sky is computed for all of them.
    vec3 sky = stars(normalize(vel));
    if (!captured) col += (1.0 - alpha) * sky;

    // Photon ring: a crisp line on the shadow's edge with a soft bloom, brighter on the near side.
    // The disk's front band is see-through, so it hides the ring behind it more than its alpha says.
    float edge = abs(b - B_CRIT);
    float ring = 0.42 * exp(-edge * 22.0) + 0.1 * exp(-edge * 4.5);
    col += pow(1.0 - alpha, 4.0) * uRing * ring * mix(1.25, 0.65, smoothstep(-0.25, 0.25, uv.x));

    col = 1.0 - exp(-col * 1.5);
    col = pow(col, vec3(0.92));
    col *= 1.0 - 0.25 * dot(uv, uv);
    // Scrim: dim whatever sits behind the hero text (disk, ring, stars) so it reads at AA. A pill
    // around the text (corner radius = its half height) that fades out over uFeather, and about
    // twice as slowly sideways, so the disk's arms melt into the title instead of being cut off.
    float corner = min(uBox.z, uBox.w);
    vec2 q = abs(frag - uBox.xy) - uBox.zw + corner;
    vec2 e = max(q, 0.0);
    float len = length(e);
    float boxDist = len + min(max(q.x, q.y), 0.0) - corner;
    float sideways = len > 0.0 ? e.x / len : 0.0;
    float feather = uFeather * mix(1.0, 2.2, sideways * sideways * sideways * sideways);
    float scrim = SCRIM * (1.0 - smoothstep(-0.25 * uFeather, feather, boxDist));
    // Red and green drop a little more than blue, so dimmed white stays indigo instead of grey.
    col *= 1.0 - scrim * vec3(1.04, 1.06, 0.92);
    // Dimmed so hero text reads on top, blue least of all: an even dim turns the hottest gas grey.
    // Never darker than the page (--color-paper, #0C0B12).
    col = max(col * vec3(0.7, 0.65, 0.94), vec3(0.047, 0.043, 0.071));
    // Half a level of noise hides banding in the slow gradients.
    col += (hash21(frag * 0.71) - 0.5) / 255.0;

    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Disk, photon ring and star haze colours: the brand indigo. */
export const INDIGO = {
  deep: [0.14, 0.09, 0.42],
  mid: [0.58, 0.5, 1.15],
  hot: [0.8, 0.74, 1.0],
  ring: [0.66, 0.6, 1.0],
  haze: [0.04, 0.035, 0.08],
} as const;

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

  vec3 stars(vec3 d) {
    // Cubemap-style projection so stars stay points instead of streaks.
    vec3 a = abs(d);
    vec2 p;
    float face;
    if (a.x > a.y && a.x > a.z) { p = d.yz / a.x; face = sign(d.x); }
    else if (a.y > a.z) { p = d.xz / a.y; face = 2.0 + sign(d.y); }
    else { p = d.xy / a.z; face = 4.0 + sign(d.z); }

    vec3 col = vec3(0.0);
    for (int l = 0; l < 2; l++) {
      float scale = l == 0 ? 26.0 : 70.0;
      vec2 q = p * scale + face * 31.0;
      vec2 id = floor(q);
      float h = hash21(id + float(l) * 13.0);
      float threshold = l == 0 ? 0.9 : 0.86;
      if (h > threshold) {
        vec2 center = vec2(hash21(id + 3.1), hash21(id + 9.7)) * 0.7 + 0.15;
        float dd = length(fract(q) - center);
        float b = 1.0 - smoothstep(0.0, l == 0 ? 0.09 : 0.06, dd);
        vec3 tint = mix(vec3(1.0, 0.9, 0.85), vec3(0.8, 0.84, 1.0), hash21(id + 5.3));
        float twinkle = 0.7 + 0.3 * sin(uTime * (0.6 + h * 2.0) + h * 40.0);
        col += b * tint * twinkle * (l == 0 ? 1.3 : 0.55);
      }
    }
    float haze = fbm(vec2(atan(d.z, d.x) * 2.5, d.y * 5.0));
    col += uHaze * pow(haze, 3.0);
    return col;
  }

  vec4 disk(vec3 p, vec3 rd) {
    float r = length(p.xz);
    if (r < RIN || r > ROUT) return vec4(0.0);

    // Differential rotation: the inside spins faster (Kepler).
    float spin = uTime * 0.9 / pow(r, 1.5);
    float c = cos(spin), s = sin(spin);
    vec2 q = mat2(c, -s, s, c) * p.xz;

    float bands = fbm(vec2(r * 3.2, 0.0) + q * 0.35);
    float clumps = fbm(q * 1.4);
    float n = 0.45 * bands + 0.55 * clumps;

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

    vec3 col = vec3(0.0);
    vec3 glow = vec3(0.0);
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
        col += (1.0 - alpha) * d.rgb;
        alpha += (1.0 - alpha) * d.a;
        if (alpha > 0.98) break;
      }

      // Photon ring: a faint glow near r = 1.5.
      glow += (1.0 - alpha) * uRing * 0.02 * exp(-abs(r - 1.5) * 6.0) * dt;
    }

    if (!captured) col += glow + (1.0 - alpha) * stars(normalize(vel));

    col = 1.0 - exp(-col * 1.5);
    col = pow(col, vec3(0.92));
    col *= 1.0 - 0.25 * dot(uv, uv);
    // Dimmed so hero text reads on top; never darker than the page (--color-paper, #0C0B12).
    // Scrim: dim whatever sits behind the hero text (disk, ring, stars) so it reads at AA.
    // A pill around the text (corner radius = its half height) that fades out over uFeather.
    float corner = min(uBox.z, uBox.w);
    vec2 q = abs(frag - uBox.xy) - uBox.zw + corner;
    float boxDist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
    col *= 1.0 - SCRIM * (1.0 - smoothstep(-0.25 * uFeather, uFeather, boxDist));
    col = max(col * 0.72, vec3(0.047, 0.043, 0.071));

    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Disk, photon ring and star haze colours: the brand indigo. */
export const INDIGO = {
  deep: [0.14, 0.09, 0.42],
  mid: [0.54, 0.47, 1.0],
  hot: [0.93, 0.92, 1.0],
  ring: [0.66, 0.6, 1.0],
  haze: [0.04, 0.035, 0.08],
} as const;

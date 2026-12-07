// ─────────────────────────────────────────────────────────────────────────────
//  EVENT HORIZON — ray-traced Schwarzschild black hole
//
//  Units: Schwarzschild radius Rs = 1  (G = c = 1, so the mass M = 0.5).
//    photon sphere        r = 1.5
//    ISCO (non-spinning)  r = 3.0   — we let the disk reach 2.3, as a spinning
//                                     (Kerr) hole would; Gargantua-style artistic licence
//    critical impact parameter  b_c = 3·√3·M = 2.598
//
//  Output is linear HDR. Bloom + ACES tonemapping happen in the post chain.
// ─────────────────────────────────────────────────────────────────────────────
precision highp float;

varying vec2 vUv;

uniform vec2  uRes;
uniform float uTime;       // disk clock (slowed by "hold to dilate", reversed in the white hole)
uniform vec3  uCamPos;
uniform vec3  uCamRight;
uniform vec3  uCamUp;
uniform vec3  uCamFwd;
uniform float uK;          // 2·tan(fov/2): screen height measured on the tangent plane
uniform vec2  uShift;      // where the hole sits on screen, in uv units (y spans [-.5, .5])
uniform int   uSteps;      // adaptive quality: 90 (mobile) … 280 (fast desktop)
uniform float uExposure;   // per-keyframe exposure of the disk light (blinding up close)
uniform float uBlack;      // fade to the event-horizon black
uniform float uTidal;      // section 4: tidal stretch of the image
uniform float uTextAmt;    // section 3: circular text, lensed like the stars
uniform float uTextRot;
uniform float uTextScale;
uniform sampler2D uTextTex;

#define MAX_STEPS 300
const float R_IN   = 2.3;
const float R_OUT  = 14.0;
const float B_CRIT = 2.598076211;

// ── hashing / noise ─────────────────────────────────────────────────────────
float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x),
        mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x),
        mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return s;
}

// ── colour ──────────────────────────────────────────────────────────────────
// Planckian locus fit (Tanner Helland), returned in linear RGB.
// 3000 K lands on the brand amber #FFB86B, 6000 K on the white-hot #FFF4E0.
vec3 blackbody(float kelvin) {
  float t = clamp(kelvin, 1000.0, 40000.0) / 100.0;
  float r = t <= 66.0 ? 1.0 : 1.292936 * pow(t - 60.0, -0.1332047);
  float g = t <= 66.0 ? 0.3900815 * log(t) - 0.6318414 : 1.129890 * pow(t - 60.0, -0.0755148);
  float b = t >= 66.0 ? 1.0 : (t <= 19.0 ? 0.0 : 0.5432068 * log(t - 10.0) - 1.19625408);
  return pow(clamp(vec3(r, g, b), 0.0, 1.0), vec3(2.2));
}

// ── relativistic frequency shift of light emitted by disk gas at p ──────────
// g = ν_observed / ν_emitted = (Doppler factor) × (gravitational redshift)
float shiftG(vec3 p, vec3 dir) {
  float r = length(p.xz);
  // Speed of a circular orbit measured by a local static observer:
  //   v = sqrt(M / (r − 2M)) = sqrt(0.5 / (r − 1))   → 0.30c at r ≈ 6.5 Rs
  float v = min(sqrt(0.5 / max(r - 1.0, 0.05)), 0.75);
  vec3 vdir = normalize(vec3(-p.z, 0.0, p.x));
  float gamma = inversesqrt(1.0 - v * v);
  // We trace rays backwards, so the photon actually travels along −dir.
  // Gas moving toward the camera (vdir·(−dir) > 0) is blueshifted and beamed.
  float doppler = 1.0 / (gamma * (1.0 - v * dot(vdir, -dir)));
  // Light climbing out of the well from radius r loses energy: sqrt(1 − Rs/r).
  float grav = sqrt(max(1.0 - 1.0 / r, 0.0));
  return doppler * grav;
}

// Thin-disk temperature profile T ∝ r^(−3/4)·(1 − sqrt(r_in/r))^(1/4), art-scaled to kelvin.
float diskTemp(float r) {
  return 9000.0 * pow(R_IN / r, 0.75) * pow(max(1.0 - sqrt(R_IN * 0.92 / r), 0.0), 0.25) + 1400.0;
}

// Turbulent gas: domain-warped fbm in polar-ish coordinates. The noise circle has
// radius 0.55·r while radius maps to 2.2·r, so features are ~4× longer along the
// orbit than across it — the streaky, sheared look of a real accretion flow.
float diskNoise(float r, float a, float seed) {
  vec3 p = vec3(cos(a) * r * 0.55, sin(a) * r * 0.55, r * 2.2 + seed);
  float w = fbm(p * 1.3);
  float n = fbm(p + w * 1.6);
  float streak = 0.5 + 0.5 * sin(r * 9.0 + w * 5.0);
  return n * (0.82 + 0.18 * streak);
}

// Emission + opacity where the ray pierces the disk plane (premultiplied rgba).
vec4 disk(vec3 p, vec3 dir) {
  float r = length(p.xz);
  if (r < R_IN || r > R_OUT) return vec4(0.0);

  // Keplerian angular velocity Ω = sqrt(M / r³): the inner gas laps the outer gas.
  float omega = sqrt(0.5 / (r * r * r));
  float a = atan(p.z, p.x);

  // Differential rotation shears noise without bound, so (like a flow map) we
  // run two phases half a cycle apart and cross-fade; each resets while invisible.
  const float CYCLE = 10.0;
  float t1 = fract(uTime / CYCLE);
  float t2 = fract(uTime / CYCLE + 0.5);
  float w1 = 1.0 - abs(2.0 * t1 - 1.0);
  float n = mix(diskNoise(r, a - omega * t2 * CYCLE, 7.3),
                diskNoise(r, a - omega * t1 * CYCLE, 0.0), w1);

  float density = smoothstep(0.2, 0.78, n);
  float edge = smoothstep(R_IN, R_IN + 0.8, r) * (1.0 - smoothstep(R_OUT * 0.55, R_OUT, r));

  float g = shiftG(p, dir);
  vec3 c = blackbody(diskTemp(r) * g);       // observed colour temperature shifts with g
  // Doppler beaming: specific intensity scales as g³ (Liouville). Softened a touch
  // so the receding side stays readable instead of vanishing.
  float beaming = mix(1.0, g * g * g, 0.85);
  float lum = pow(R_IN / r, 1.4) * 5.5;

  vec3 e = c * beaming * lum * (0.35 + density * 1.6) * edge;
  float alpha = clamp(edge * (0.22 + density * 0.9) * mix(1.0, 0.5, smoothstep(R_IN, R_OUT, r)), 0.0, 1.0);
  return vec4(e * alpha, alpha);
}

// Faint volumetric glow around the disk mid-plane (the disk's "thickness").
vec3 haze(vec3 p, vec3 dir, float rc) {
  float g = shiftG(p, dir);
  return blackbody(diskTemp(rc) * g) * mix(1.0, g * g * g, 0.85) * pow(R_IN / rc, 1.2) * 2.0;
}

// ── background sky: procedural stars + nebula, sampled with the BENT ray ────
vec3 starfield(vec3 d) {
  vec3 col = vec3(0.0);
  for (int l = 0; l < 3; l++) {
    float fl = float(l);
    float sc = 70.0 * pow(2.15, fl);
    vec3 p = d * sc;
    vec3 id = floor(p);
    vec3 f = fract(p) - 0.5;
    float h = hash13(id + fl * 17.0);
    if (h > 0.935) {
      vec3 o = (hash33(id) - 0.5) * 0.5;
      float dd = length(f - o);
      float bright = pow((h - 0.935) / 0.065, 3.0) * 2.2 / (1.0 + fl);
      vec3 tint = blackbody(3000.0 + 9000.0 * hash13(id * 1.7));
      col += tint * bright * exp(-dd * dd * 110.0 / (1.0 + 0.6 * fl));
    }
  }
  return col;
}
vec3 nebula(vec3 d) {
  float n = fbm(d * 2.2 + 3.1);
  float m = fbm(d * 4.5 - 1.3);
  vec3 c = mix(vec3(0.018, 0.03, 0.07), vec3(0.07, 0.03, 0.018), m);
  float band = exp(-pow(dot(d, normalize(vec3(0.3, 1.0, 0.2))) * 2.4, 2.0)); // a faint galactic plane
  return c * smoothstep(0.32, 0.85, n) * (0.35 + 0.65 * band);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;

  // Tidal stretch (section 4): sample a vertically squeezed image so what you SEE
  // is pulled long toward the centre line — gravity stretching the picture itself.
  float tid = uTidal * exp(-dot(uv, uv) * 2.5);
  vec2 suv = (uv - uShift) * vec2(1.0 + 0.25 * tid, 1.0 / (1.0 + 0.9 * tid));

  vec3 ro = uCamPos;
  vec3 rd = normalize(suv.x * uK * uCamRight + suv.y * uK * uCamUp + uCamFwd);
  float camR = length(ro);

  // Photon geodesics in Schwarzschild, written as a Newtonian ODE in flat
  // coordinates (the classic "starless" trick):
  //   x'' = −(3/2) · h² · x / r⁵,   h = |x × x'| conserved.
  // It reproduces the exact Schwarzschild orbit equation u'' + u = (3/2)·u²
  // (circular photon orbits at r = 1.5). Here h² = b², the impact parameter squared.
  vec3 L = cross(ro, rd);
  float h2 = dot(L, L);
  float b = sqrt(h2);

  vec3 pos = ro;
  vec3 vel = rd;
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  bool captured = false;
  float escapeR = max(32.0, camR * 1.2);
  // per-pixel jitter on the step size turns haze banding into fine grain
  float jitter = 0.9 + 0.2 * hash13(vec3(gl_FragCoord.xy, 1.0));

  for (int i = 0; i < MAX_STEPS; i++) {
    if (i >= uSteps) break;
    float r2 = dot(pos, pos);
    float r = sqrt(r2);

    // Adaptive step: proportional to r — tiny near the hole where curvature is
    // extreme, big in flat space far away.
    float dt = clamp(0.07 * r, 0.015, 2.0) * jitter;

    vec3 prev = pos;
    vel += -1.5 * h2 * pos / (r2 * r2 * r) * dt;   // semi-implicit Euler
    pos += vel * dt;

    // Disk crossing (the ray may pierce the plane several times: that's how the
    // far side of the disk appears wrapped above AND below the shadow).
    if (prev.y * pos.y < 0.0) {
      vec3 cp = mix(prev, pos, prev.y / (prev.y - pos.y));
      vec4 s = disk(cp, normalize(vel));
      col += (1.0 - alpha) * s.rgb;
      alpha += (1.0 - alpha) * s.a;
    }

    // Volumetric haze: a flared Gaussian sheet around the mid-plane.
    float ay = abs(pos.y);
    if (ay < 0.9) {
      float rc = length(pos.xz);
      float H = 0.06 + 0.02 * rc;
      float d = exp(-ay * ay / (H * H)) * smoothstep(R_IN * 0.95, R_IN + 1.5, rc) * (1.0 - smoothstep(R_OUT * 0.5, R_OUT * 1.1, rc));
      if (d > 0.01) col += (1.0 - alpha) * haze(pos, normalize(vel), rc) * d * dt * 0.1;
    }

    if (r < 1.0) { captured = true; break; }                 // crossed the horizon
    if (r > escapeR && dot(pos, vel) > 0.0) break;           // escaped to the sky
    if (alpha > 0.995) break;                                // disk is opaque here
  }

  vec3 bg = vec3(0.0);
  vec3 textLight = vec3(0.0);
  if (!captured) {
    vec3 d = normalize(vel);
    bg = starfield(d) + nebula(d);

    // Photon ring: rays with b just above b_c loop around the photon sphere before
    // escaping, stacking up every image of the disk into one razor-thin bright line.
    // b is conserved, so the ring is analytic and perfectly sharp (≈1.5 px wide).
    float px = camR * uK / uRes.y;                 // impact parameter covered by one pixel
    float x = (b - B_CRIT) / px;
    float ring = exp(-x * x * 0.35) + 0.22 * exp(-max(x, 0.0) * 0.25);
    vec3 closest = ro + rd * max(-dot(ro, rd), 0.0);
    float side = dot(normalize(vec3(-closest.z, 0.0, closest.x) + 1e-5), -rd); // approaching side is brighter
    bg += vec3(1.0, 0.86, 0.68) * ring * 2.6 * (1.0 + 0.6 * side) * smoothstep(1.7, 3.2, camR);

    // Section 3 — the UI itself gets lensed: project the BENT ray back onto the
    // screen and sample a ring of text there. Same physics as the stars, so the
    // words smear into arcs and grow a mirrored secondary image near the shadow.
    if (uTextAmt > 0.001) {
      float z = dot(d, uCamFwd);
      if (z > 0.0) {
        vec2 s = vec2(dot(d, uCamRight), dot(d, uCamUp)) / (z * uK);
        float cr = cos(uTextRot), sr = sin(uTextRot);
        vec2 tuv = mat2(cr, -sr, sr, cr) * s / uTextScale + 0.5;
        float t = texture2D(uTextTex, tuv).a;
        textLight = vec3(0.5, 0.86, 1.0) * t * 2.6 * uTextAmt;
      }
    }
  }

  col = col * uExposure + (1.0 - alpha) * bg;   // exposure is set for the disk; stars and photon ring keep theirs
  // the lensed text is only half-occluded by the disk: legibility over strict physics
  col += textLight * (1.0 - 0.5 * alpha);
  col *= 1.0 - uBlack;
  gl_FragColor = vec4(col, 1.0);
}

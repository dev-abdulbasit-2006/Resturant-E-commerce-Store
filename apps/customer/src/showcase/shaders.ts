/** All colours are worked out as they are shown on screen, so the photographs keep the colours they were taken in. */

export const QUAD = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

/** Background of a flavour: a pool of light behind the glass, and light moving through liquid. */
export const BACK = /* glsl */ `
  uniform vec3 mid;
  uniform vec3 edge;
  uniform float time;
  uniform vec2 light;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(1.7778, 1.0);
    float d = length((p - light) * vec2(0.8, 1.0));
    vec3 c = mix(mid, edge, smoothstep(0.0, 1.02, d));
    c += mid * 0.16 * exp(-d * d * 9.0);
    vec2 q = p * 3.1;
    for (int i = 0; i < 4; i++) {
      float k = float(i) + 1.0;
      q += vec2(sin(q.y * 1.3 + time * 0.34 + k * 1.7), cos(q.x * 1.2 - time * 0.27 + k * 2.3)) * 0.62;
    }
    float net = pow(1.0 - abs(sin(q.x + q.y)), 5.0);
    c += (mid + 0.12) * net * 0.13 * (1.0 - smoothstep(0.25, 1.15, d));
    c += (hash(gl_FragCoord.xy) - 0.5) / 160.0;
    gl_FragColor = vec4(c, 1.0);
  }`

export const LETTER_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vP;
  void main() {
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vP = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`

/** Solid letters with a soft bevel. They sink into the background towards their feet. */
export const LETTER = /* glsl */ `
  uniform vec3 face;
  uniform vec3 shade;
  uniform vec3 ground;
  uniform float foot;
  uniform float tall;
  varying vec3 vN;
  varying vec3 vP;
  void main() {
    vec3 n = normalize(vN);
    vec3 v = normalize(vec3(0.0, 0.0, 1624.0) - vP);
    float l = dot(n, normalize(vec3(-0.35, 0.75, 0.6)));
    vec3 c = mix(shade, face, smoothstep(-0.15, 0.72, l));
    vec3 h = normalize(normalize(vec3(-0.3, 0.8, 0.55)) + v);
    c += pow(max(dot(n, h), 0.0), 34.0) * 0.34;
    float up = clamp((vP.y - foot) / tall, 0.0, 1.0);
    c = mix(ground, c, 0.2 + 0.8 * smoothstep(-0.08, 0.92, up));
    gl_FragColor = vec4(c, 1.0);
  }`

/** A cut-out photograph with relief: it turns like the real thing and the light runs over it. */
export const RELIEF_VERT = /* glsl */ `
  uniform sampler2D relief;
  uniform vec4 cell;
  uniform float deep;
  varying vec2 vUv;
  varying vec2 vAt;
  varying mat3 vTurn;
  void main() {
    vUv = uv;
    vAt = cell.xy + uv * cell.zw;
    vec3 p = position;
    float h = texture2D(relief, vAt).r;
    p.z += h * h * deep;
    vTurn = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`

export const RELIEF = /* glsl */ `
  uniform sampler2D map;
  uniform sampler2D relief;
  uniform vec4 cell;
  uniform vec2 px;
  uniform float bulge;
  uniform float blur;
  uniform float alpha;
  uniform vec3 around;
  uniform float drift;
  uniform float time;
  varying vec2 vUv;
  varying vec2 vAt;
  varying mat3 vTurn;

  vec4 pick(vec2 at) {
    vec2 lo = cell.xy + cell.zw * 0.004;
    vec2 hi = cell.xy + cell.zw * 0.996;
    if (blur < 0.5) return texture2D(map, clamp(at, lo, hi));
    vec4 sum = vec4(0.0);
    float lod = max(0.0, log2(blur) - 1.0);
    for (int i = 0; i < 20; i++) {
      float a = float(i) * 2.39996;
      float r = sqrt((float(i) + 0.5) / 20.0);
      vec2 q = at + vec2(cos(a), sin(a)) * r * blur * px;
      vec2 inside = step(lo, q) * step(q, hi);
      sum += textureLod(map, clamp(q, lo, hi), lod) * inside.x * inside.y;
    }
    return sum / 20.0;
  }

  void main() {
    vec4 c;
    float h = texture2D(relief, vAt).r;
    if (drift > 0.0) {
      // the marbling keeps moving: two copies carried along the same current, one fading in as the other fades out
      float inside = smoothstep(0.40, 0.49, 1.0 - vUv.y) * (1.0 - smoothstep(0.68, 0.76, 1.0 - vUv.y)) * smoothstep(0.42, 0.72, h);
      vec2 s = vUv * vec2(7.0, 13.0);
      vec2 flow = vec2(cos(s.y + sin(s.x * 0.8)) + 0.5 * cos(s.y * 2.1 + 1.3), -sin(s.x * 1.4 + 0.6) - 0.55 * sin(s.x * 2.3 + s.y)) * vec2(0.034, 0.017) * drift * inside;
      float a = fract(time * 0.17);
      float b = fract(a + 0.5);
      c = mix(pick(vAt - flow * (a - 0.5)), pick(vAt - flow * (b - 0.5)), abs(1.0 - 2.0 * a));
    } else c = pick(vAt);
    if (c.a < 0.004) discard;

    vec2 e = vec2(2.2, 2.2) * px * 4.0;
    vec3 n0 = normalize(vec3((texture2D(relief, vAt - vec2(e.x, 0.0)).r - texture2D(relief, vAt + vec2(e.x, 0.0)).r) * bulge, (texture2D(relief, vAt - vec2(0.0, e.y)).r - texture2D(relief, vAt + vec2(0.0, e.y)).r) * bulge, 1.0));
    vec3 n = normalize(vTurn * n0);
    vec3 l = normalize(vec3(-0.5, 0.55, 0.67));
    // the photograph is right as it is when it faces us; turning it moves the light by the difference
    float turn = dot(n, l) - dot(n0, l);
    vec3 col = c.rgb * (1.0 + turn * 0.9);
    float glint = pow(max(dot(n, normalize(vec3(-0.42, 0.38, 0.9))), 0.0), 60.0) * 0.12 + max(turn, 0.0) * 0.16;
    float rim = pow(1.0 - clamp(n0.z, 0.0, 1.0), 2.0);
    col += c.a * (glint + around * rim * 0.16);
    gl_FragColor = vec4(min(col, vec3(c.a)), c.a) * alpha;
  }`

/** The soft shadow the glass throws on what is behind it. */
export const SHADOW = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 tint;
  uniform float alpha;
  varying vec2 vUv;
  void main() {
    float a = 0.0;
    vec2 q = (vUv - 0.5) * 1.5 + 0.5;
    for (int i = 0; i < 16; i++) {
      float k = float(i) * 2.39996;
      vec2 s = q + vec2(cos(k), sin(k) * 0.5) * sqrt((float(i) + 0.5) / 16.0) * 0.13;
      vec2 in01 = step(vec2(0.0), s) * step(s, vec2(1.0));
      a += textureLod(map, clamp(s, 0.0, 1.0), 6.0).a * in01.x * in01.y;
    }
    a = a / 16.0 * alpha;
    gl_FragColor = vec4(tint * a, a);
  }`

/** The ring of liquid round the glass. It keeps flowing round, and it can be drawn part by part. */
export const RING = /* glsl */ `
  uniform sampler2D map;
  uniform float time;
  uniform float shown;
  uniform float alpha;
  uniform float front;
  varying vec2 vUv;
  const vec2 mid = vec2(0.505, 0.525);
  const vec2 radius = vec2(0.335, 0.245);
  vec4 at(vec2 e, float turn) {
    float c = cos(turn), s = sin(turn);
    return texture2D(map, mid + (mat2(c, s, -s, c) * e) * radius);
  }
  void main() {
    if ((vUv.y < mid.y ? 1.0 : 0.0) != front) discard;
    vec2 e = (vUv - mid) / radius;
    float a = fract(time * 0.2);
    float b = fract(a + 0.5);
    // drops outside the ring stay where they are
    float hold = 1.0 - smoothstep(1.2, 1.42, length(e));
    vec4 c = mix(at(e, (a - 0.5) * 0.2 * hold), at(e, (b - 0.5) * 0.2 * hold), abs(1.0 - 2.0 * a));
    float ang = fract(atan(e.y, e.x) / 6.28318 + 0.72);
    c *= smoothstep(0.0, 0.09, shown * 1.09 - ang) * alpha;
    if (c.a < 0.004) discard;
    gl_FragColor = c;
  }`

/** Thick, glossy liquid. `f` is how far a point is inside it (px); the first 200 px behind the edge are the wave. */
const LIQUID = /* glsl */ `
  uniform vec3 liquid;
  uniform vec3 ribbon;
  float smax(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return max(a, b) + h * h * k * 0.25; }
  float rnd(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float lobes(float q, float t) {
    return 52.0 * sin(q * 0.0061 + t * 0.9) + 30.0 * sin(q * 0.0139 - t * 1.25 + 1.7) + 11.0 * sin(q * 0.031 + t * 1.9 + 0.4);
  }
  /** Drops thrown ahead of the wave: q along the front, d ahead of it (negative = ahead). */
  float drops(float f, vec2 qd, float t, float reach, float span) {
    for (int i = 0; i < 9; i++) {
      float k = float(i);
      vec2 c = vec2((k + 0.5 + (rnd(k) - 0.5) * 0.9) / 9.0 * span + sin(t * 0.8 + k) * 14.0, -(34.0 + rnd(k + 7.3) * reach) - lobes((k + 0.5) / 9.0 * span, t));
      vec2 v = qd - c;
      v.y *= v.y < 0.0 ? 1.0 : 0.62;
      f = smax(f, 5.0 + rnd(k + 3.1) * rnd(k + 5.7) * 30.0 - length(v), 50.0);
    }
    return f;
  }
  float swell(float f) {
    float x = clamp(f / 54.0, 0.0, 1.0);
    return sqrt(1.0 - (1.0 - x) * (1.0 - x)) * (1.0 - smoothstep(36.0, 210.0, f));
  }
  vec3 gloss(vec2 slope, float f, float q, float t) {
    float mix1 = sin(q * 0.011 + f * 0.035 + 2.2 * sin(q * 0.013 - t * 0.7) + 1.4 * sin(f * 0.02 + t));
    vec3 base = mix(liquid, ribbon, smoothstep(0.35, 0.95, mix1) * smoothstep(8.0, 60.0, f) * 0.85);
    vec3 n = normalize(vec3(-slope * 40.0, 1.0));
    float l = dot(n, normalize(vec3(-0.45, 0.62, 0.64)));
    vec3 c = base * (0.5 + 0.72 * max(l, 0.0));
    float s = max(dot(n, normalize(vec3(-0.36, 0.5, 0.86))), 0.0);
    c += pow(s, 90.0) * 0.85 + pow(s, 14.0) * 0.16;
    c += ribbon * 0.2 * pow(1.0 - n.z, 2.0);
    return c;
  }`

/** The page: this flavour, the next one flooding over it, and the lower edge that drips away on the way to the menu. */
export const PAGE = /* glsl */ `
  uniform sampler2D now;
  uniform sampler2D next;
  uniform float front;   // page x of the pouring front (or page y when it comes from above)
  uniform float down;    // 1: the front comes from above
  uniform float bottom;  // page y of the lower edge
  uniform float time;
  uniform float two;     // 1: a pour is going on
  uniform vec3 dripBody;
  uniform vec3 dripRibbon;
  varying vec2 vUv;
  ${LIQUID}
  float pour(vec2 p) {
    vec2 qd = down > 0.5 ? vec2(p.x, front - p.y) : vec2(p.y, p.x - front + (p.y - 405.0) * 0.22);
    float span = down > 0.5 ? 1440.0 : 810.0;
    return drops(qd.y + lobes(qd.x, time), qd, time, 150.0, span);
  }
  float sheet(vec2 p) {
    vec2 qd = down > 0.5 ? vec2(p.x, front - p.y) : vec2(p.y, p.x - front + (p.y - 405.0) * 0.22);
    return qd.y + lobes(qd.x, time);
  }
  float drip(vec2 p) {
    float a = 0.5 + 0.5 * sin(p.x * 0.0127 + 0.8);
    float b = 0.5 + 0.5 * sin(p.x * 0.0291 + 2.1);
    float far = 96.0 * a * a * a * (0.8 + 0.2 * sin(time * 0.6 + p.x * 0.002)) + 44.0 * b * b * b * b + 10.0 * sin(p.x * 0.006 + time);
    return bottom - p.y + far;
  }
  void main() {
    vec2 p = vec2(vUv.x * 1440.0, (1.0 - vUv.y) * 810.0);
    vec3 c = texture2D(now, vUv).rgb;
    if (two > 0.5) {
      float f = pour(p);
      if (f > -160.0) {
        float w = max(fwidth(f), 0.0001);
        // the wave stands above the page: it shades what it is about to cover
        c *= 1.0 - 0.42 * exp(-max(-sheet(p), 0.0) / 34.0);
        vec2 slope = vec2(swell(pour(p + vec2(1.5, 0.0))) - swell(f), -(swell(pour(p + vec2(0.0, 1.5))) - swell(f))) / 1.5;
        vec2 bend = slope * vec2(-1.0, -1.0) * 0.9;
        vec3 b = texture2D(next, clamp(vUv + bend, 0.001, 0.999)).rgb;
        float q = down > 0.5 ? p.x : p.y;
        b = mix(b, gloss(slope, f, q, time), 1.0 - smoothstep(70.0, 215.0, f));
        c = mix(c, b, smoothstep(-0.7, 0.7, f / w));
      }
    }
    float a = 1.0;
    if (bottom < 830.0) {
      float f = drip(p);
      float w = max(fwidth(f), 0.0001);
      vec2 slope = vec2(swell(drip(p + vec2(1.5, 0.0))) - swell(f), -(swell(drip(p + vec2(0.0, 1.5))) - swell(f))) / 1.5;
      float mix1 = sin(p.x * 0.011 + f * 0.03 + 2.0 * sin(p.x * 0.013 - time * 0.5));
      vec3 body = mix(dripBody, dripRibbon, smoothstep(0.45, 0.95, mix1) * smoothstep(10.0, 60.0, f) * 0.7);
      vec3 n = normalize(vec3(-slope * 40.0, 1.0));
      float s = max(dot(n, normalize(vec3(-0.36, 0.5, 0.86))), 0.0);
      vec3 g = body * (0.5 + 0.72 * max(dot(n, normalize(vec3(-0.45, 0.62, 0.64))), 0.0)) + pow(s, 90.0) * 0.85 + pow(s, 14.0) * 0.16;
      c = mix(c, g, 1.0 - smoothstep(60.0, 190.0, f));
      float inside = smoothstep(-0.7, 0.7, f / w);
      float under = 0.2 * exp(-max(-f, 0.0) / 22.0);
      a = mix(under, 1.0, inside);
      c = c * inside;
    }
    gl_FragColor = vec4(c, a);
  }`

/** Coffee rising from the bottom of the page; behind the wave is the café, a photograph with depth. */
export const ROOM = /* glsl */ `
  uniform sampler2D photo;
  uniform sampler2D depth;
  uniform float level;   // page y of the surface
  uniform float time;
  uniform vec2 lean;
  uniform float zoom;
  uniform float slide;
  varying vec2 vUv;
  ${LIQUID}
  float rise(vec2 p) {
    vec2 qd = vec2(p.x, p.y - level);
    return drops(qd.y + lobes(qd.x, time), qd, time, 130.0, 1440.0);
  }
  void main() {
    vec2 p = vec2(vUv.x * 1440.0, (1.0 - vUv.y) * 810.0);
    float f = rise(p);
    float w = max(fwidth(f), 0.0001);
    float inside = smoothstep(-0.7, 0.7, f / w);
    float under = 0.3 * exp(-max(-(p.y - level + lobes(p.x, time)), 0.0) / 30.0);
    if (inside <= 0.0 && under < 0.004) discard;
    vec2 slope = vec2(swell(rise(p + vec2(1.5, 0.0))) - swell(f), -(swell(rise(p + vec2(0.0, 1.5))) - swell(f))) / 1.5;
    vec2 uv = (vUv - 0.5) / zoom + 0.5 + vec2(0.0, slide) - slope * 0.7;
    vec2 at = uv;
    for (int i = 0; i < 4; i++) at = uv + lean * (texture2D(depth, at).r - 0.35);
    vec3 c = texture2D(photo, clamp(at, 0.001, 0.999)).rgb;
    // evening light on the side where the words are
    float dusk = (1.0 - smoothstep(330.0, 800.0, p.x)) * (1.0 - smoothstep(470.0, 690.0, p.y));
    c = mix(c, c * vec3(0.3, 0.2, 0.16) + vec3(0.05, 0.02, 0.01), dusk * 0.9);
    c = mix(c, gloss(slope, f, p.x, time), 1.0 - smoothstep(70.0, 215.0, f));
    gl_FragColor = vec4(c * inside, mix(under, 1.0, inside));
  }`

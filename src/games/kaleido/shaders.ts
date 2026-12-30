export const TILINGS = [
  "triangles",
  "shards",
  "rhombs",
  "scales",
  "petals",
] as const

/** How the glass is cut into panes. */
export type Tiling = (typeof TILINGS)[number]

export const VERTEX = /* glsl */ `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 toScreen = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((toScreen * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}
`

/** Angles are clockwise from the top, as on the circle that the player goes round. */
const COMMON = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 finalColor;
const vec2 FIELD = vec2(1280.0, 720.0);
const float TURN = 6.2831853;

float foldAngle(float angle, float tilt, float folds) {
  float part = TURN / folds;
  float from = mod(angle - tilt, part);
  return min(from, part - from);
}
vec2 uvAt(float angle, float radius) {
  return 0.5 + radius * vec2(sin(angle), -cos(angle)) / FIELD;
}
`

/** The trails of the last step, folded, drawn in and turned, with the fresh paint. */
export const TRAILS_FRAGMENT = /* glsl */ `${COMMON}
uniform sampler2D uTrails;
uniform sampler2D uFresh;
uniform vec2 uFold;
uniform float uZoom;
uniform float uSwirl;
uniform float uKeep;

void main() {
  vec2 p = (vUV - 0.5) * FIELD;
  float radius = length(p);
  float angle = foldAngle(atan(p.x, -p.y), uFold.y, uFold.x) + uFold.y;
  vec3 old = texture(uTrails, uvAt(angle + uSwirl, radius * uZoom)).rgb;
  vec4 fresh = texture(uFresh, uvAt(angle, radius));
  vec3 color = max(old * uKeep - 0.0015, 0.0);
  finalColor = vec4(mix(color, max(color, fresh.rgb / max(fresh.a, 0.001)), fresh.a), 1.0);
}
`

/** The panes, with lead between them, lit by the trails. */
export const GLASS_FRAGMENT = /* glsl */ `${COMMON}
uniform sampler2D uTrails;
uniform vec4 uPanes[8];
uniform vec4 uCut[2];
uniform vec4 uFlow[2];
uniform float uWave;
uniform float uLight;
// For two cracks: their angle, and how far the glass has slipped along them
uniform vec4 uSlip;

float hash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1130));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x * 7.13);
}

// Each gives how far it is to the lead, a number for the pane, and its slope.
vec3 triangles(vec2 p) {
  vec2 s = vec2(p.x - p.y * 0.57735, p.y * 1.1547);
  vec2 i = floor(s);
  vec2 f = fract(s);
  bool lower = f.x > f.y;
  vec3 sides = lower ? vec3(1.0 - f.x, f.x - f.y, f.y) : vec3(1.0 - f.y, f.y - f.x, f.x);
  return vec3(min(sides.x, min(sides.y, sides.z)), hash(i * 2.0 + (lower ? 1.0 : 0.0)), sides.x - sides.z);
}
vec3 shards(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float first = 9.0;
  float second = 9.0;
  vec2 nearest = vec2(0.0);
  vec2 way = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 cell = vec2(float(x), float(y));
      vec2 to = cell + 0.15 + 0.7 * vec2(hash(i + cell), hash(i + cell + 57.0)) - f;
      float d = dot(to, to);
      if (d < first) {
        second = first;
        first = d;
        nearest = i + cell;
        way = to;
      } else if (d < second) second = d;
    }
  }
  return vec3((sqrt(second) - sqrt(first)) * 0.6, hash(nearest + 11.0), way.x + way.y);
}
vec3 rhombs(vec2 p) {
  vec2 s = vec2(p.x + p.y, p.x - p.y) * 0.75;
  vec2 f = fract(s);
  vec2 side = min(f, 1.0 - f);
  return vec3(min(side.x, side.y), hash(floor(s)), f.x - f.y);
}
vec3 scales(vec2 p) {
  for (int k = 0; k < 2; k++) {
    float row = floor(p.y) + 1.0 - float(k);
    float shift = 0.5 * mod(row, 2.0);
    vec2 center = vec2(floor(p.x + shift) + 0.5 - shift, row);
    vec2 to = p - center;
    float d = length(to * vec2(1.0, 0.62));
    if (d < 0.62) return vec3((0.62 - d), hash(center), to.y);
  }
  return vec3(0.0, 0.0, 0.0);
}
vec3 petals(vec2 p) {
  float bend = 0.28 * sin(p.y * TURN * 0.5);
  vec2 s = vec2(p.x + bend, p.y);
  vec2 f = fract(s);
  vec2 side = min(f, 1.0 - f);
  return vec3(min(side.x, side.y), hash(floor(s)), f.x - 0.5 + bend);
}

vec2 slipped(vec2 p, float angle, float far) {
  vec2 way = vec2(sin(angle), -cos(angle));
  float side = sign(dot(p, vec2(-way.y, way.x)));
  return p + way * side * far;
}

void main() {
  vec2 p = (vUV - 0.5) * FIELD;
  p = slipped(slipped(p, uSlip.x, uSlip.y), uSlip.z, uSlip.w);
  float radius = length(p);
  float angle = atan(p.x, -p.y);
  int which = radius < uWave ? 1 : 0;
  vec4 cut = uCut[which];
  vec2 flowed = uFlow[which].xy;
  float folded = foldAngle(angle, cut.y, cut.x);

  // Seen down a tunnel: each pane is as much smaller as it is nearer to the middle.
  float depth = log(max(radius, 1.0) / 60.0);
  vec2 at = vec2(folded * cut.x / TURN * 2.0 * 1.5 + flowed.y * 2.0, (depth + flowed.x) * 1.6) * cut.w;
  int tiling = int(cut.z + 0.5);
  vec3 pane = tiling == 0 ? triangles(at)
    : tiling == 1 ? shards(at)
    : tiling == 2 ? rhombs(at)
    : tiling == 3 ? scales(at)
    : petals(at);

  float pick = pane.y * 3.999;
  vec3 color = uPanes[which * 4 + int(pick)].rgb;
  color *= 0.55 + 0.45 * fract(pick) + 0.25 * pane.z;

  // Each pane bends the light a little its own way.
  float bent = (pane.y - 0.5) * 0.08;
  vec3 light = texture(uTrails, uvAt(angle + bent, radius * (1.0 + bent))).rgb;
// Where there is paint, it takes the place of the pane's own colour. Added up,
  // the two would be white, which only selves are.
  float painted = min(max(light.r, max(light.g, light.b)) * 1.2, 0.9);
  color = mix(color * 0.82, light * (0.55 + 0.45 * pane.y), painted);

  // As the look changes, the old panes shrink into nothing and the new ones grow.
  float gone = 1.0 - smoothstep(0.0, which == 1 ? 260.0 : 150.0, abs(radius - uWave));
  float lead = smoothstep(0.02, 0.05, pane.x - gone * 0.5);
  color *= mix(0.08, 1.0, lead);

  // It is calm around the circle where the selves are, and black in the middle.
  color *= mix(0.4, 1.0, smoothstep(90.0, 300.0, radius)) * smoothstep(8.0, 60.0, radius);
  color *= 1.0 - 0.45 * smoothstep(420.0, 760.0, radius);
  finalColor = vec4(min(color, vec3(0.55)) * uLight, 1.0);
}
`

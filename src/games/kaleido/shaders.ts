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
  // Fresh paint covers the old.
  finalColor = vec4(color * (1.0 - fresh.a) + fresh.rgb, 1.0);
}
`

/** The panes, with lead between them, lit by the trails. */
export const GLASS_FRAGMENT = /* glsl */ `${COMMON}
uniform sampler2D uTrails;
uniform vec4 uPanes[8];
uniform vec4 uPaints[4];
uniform vec4 uCut[2];
uniform vec4 uFlow[2];
// For the old look and the new: how far it bends, how often, and its ripples
uniform vec4 uLife[2];
uniform float uWave;
uniform float uLight;
// The mirror that the picture folds over at, and how far it is over, from 0 to half a turn
uniform vec2 uOver;
// For two cracks: their angle, and how far the glass has slipped along them
uniform vec4 uSlip;

float hash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1130));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x * 7.13);
}

struct Pane {
  // How far it is to the lead
  float edge;
  // A number of its own, from 0 to 1
  float id;
  float slope;
  // Its middle
  vec2 heart;
};

Pane triangles(vec2 p) {
  vec2 s = vec2(p.x - p.y * 0.57735, p.y * 1.1547);
  vec2 i = floor(s);
  vec2 f = fract(s);
  bool lower = f.x > f.y;
  vec3 sides = lower ? vec3(1.0 - f.x, f.x - f.y, f.y) : vec3(1.0 - f.y, f.y - f.x, f.x);
  vec2 heart = i + (lower ? vec2(0.667, 0.333) : vec2(0.333, 0.667));
  heart.y /= 1.1547;
  heart.x += heart.y * 0.57735;
  float edge = min(sides.x, min(sides.y, sides.z));
  return Pane(edge, hash(i * 2.0 + (lower ? 1.0 : 0.0)), sides.x - sides.z, heart);
}
Pane shards(vec2 p) {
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
  return Pane((sqrt(second) - sqrt(first)) * 0.6, hash(nearest + 11.0), way.x + way.y, p + way);
}
Pane rhombs(vec2 p) {
  vec2 s = vec2(p.x + p.y, p.x - p.y) * 0.75;
  vec2 f = fract(s);
  vec2 side = min(f, 1.0 - f);
  vec2 heart = floor(s) + 0.5;
  heart = vec2(heart.x + heart.y, heart.x - heart.y) / 1.5;
  return Pane(min(side.x, side.y), hash(floor(s)), f.x - f.y, heart);
}
Pane scales(vec2 p) {
  for (int k = 0; k < 2; k++) {
    float row = floor(p.y) + 1.0 - float(k);
    float shift = 0.5 * mod(row, 2.0);
    vec2 center = vec2(floor(p.x + shift) + 0.5 - shift, row);
    vec2 to = p - center;
    float d = length(to * vec2(1.0, 0.62));
    if (d < 0.62) return Pane(0.62 - d, hash(center), to.y, center);
  }
  return Pane(0.0, 0.0, 0.0, p);
}
Pane petals(vec2 p) {
  float bend = 0.28 * sin(p.y * TURN * 0.5);
  vec2 s = vec2(p.x + bend, p.y);
  vec2 f = fract(s);
  vec2 side = min(f, 1.0 - f);
  return Pane(min(side.x, side.y), hash(floor(s)), f.x - 0.5 + bend, floor(s) + 0.5);
}

vec2 slipped(vec2 p, float angle, float far) {
  vec2 way = vec2(sin(angle), -cos(angle));
  float side = sign(dot(p, vec2(-way.y, way.x)));
  return p + way * side * far;
}

// One half of the old picture turns over like a page, onto the other half. On its back
// is the new one, mirrored. How far away the eye is, in units of the field:
const float EYE = 2400.0;
const float PAGE = 1000.0;
struct Spot {
  vec2 at;
  int which;
  float light;
};
Spot foldedOver(vec2 p) {
  vec2 along = vec2(sin(uOver.x), -cos(uOver.x));
  vec2 aside = vec2(-along.y, along.x);
  float x = dot(p, aside);
  float c = cos(uOver.y);
  float s = sin(uOver.y);
  // Which point of the page is seen here, if any
  float far = x / (c + x * s / EYE);
  float near = 1.0 - far * s / EYE;
  if (far > 0.0 && far < PAGE && near > 0.0) {
    float side = c > 0.0 ? 1.0 : -1.0;
    vec2 at = aside * far * side + along * dot(p, along) * near;
    return Spot(at, c > 0.0 ? 0 : 1, 0.4 + 0.6 * abs(c));
  }
  // Where the page has been, the new picture comes out of its shadow.
  if (x > 0.0) return Spot(p, 1, smoothstep(-0.2, 1.2, s + (c < 0.0 ? 1.0 : 0.0)));
  return Spot(p, 0, 1.0 - 0.5 * smoothstep(1.0, 3.0, uOver.y));
}

void main() {
  vec2 p = (vUV - 0.5) * FIELD;
  p = slipped(slipped(p, uSlip.x, uSlip.y), uSlip.z, uSlip.w);
  Spot spot = Spot(p, length(p) < uWave ? 1 : 0, 1.0);
  if (uOver.y > 0.0) spot = foldedOver(p);
  p = spot.at;
  float radius = length(p);
  float angle = atan(p.x, -p.y);
  int which = spot.which;
  vec4 cut = uCut[which];
  vec2 flowed = uFlow[which].xy;
  float folded = foldAngle(angle, cut.y, cut.x);

  // Seen down a tunnel: each pane is as much smaller as it is nearer to the middle.
  vec2 scale = vec2(cut.x * 3.0 / TURN, 1.6) * cut.w;
  vec2 shift = vec2(flowed.y * 2.0 * cut.w, flowed.x * scale.y);
  float depth = log(max(radius, 1.0) / 60.0);
  vec4 life = uLife[which];
  float bend = life.x * sin(depth * life.y + flowed.x * 3.0);
  vec2 at = vec2(folded + bend, depth) * scale + shift;
  int tiling = int(cut.z + 0.5);
  Pane pane;
  if (tiling == 0) pane = triangles(at);
  else if (tiling == 1) pane = shards(at);
  else if (tiling == 2) pane = rhombs(at);
  else if (tiling == 3) pane = scales(at);
  else pane = petals(at);

  float pick = pane.id * 3.999;
  vec3 color = uPanes[which * 4 + int(pick)].rgb;
  color *= 0.55 + 0.45 * fract(pick);

  // Each pane is lit by the paint behind its middle, all of it at once. Where there
  // is paint, it takes the place of the pane's own colour. Added up, the two would be
  // white, which only selves are.
  vec2 heart = (pane.heart - shift) / scale;
  heart.x -= life.x * sin(heart.y * life.y + flowed.x * 3.0);
  vec2 much = texture(uTrails, uvAt(heart.x + cut.y, 60.0 * exp(heart.y))).rg;
  // It takes the paint there is more of. Mixed, the two would be grey.
  vec3 light = uPaints[which * 2 + (much.g > much.r ? 1 : 0)].rgb;
  float lit = smoothstep(0.12, 0.55, max(much.r, much.g));
  color = mix(color * 0.8, light * (0.8 + 0.4 * pane.id), lit);
  color *= 1.0 + 0.5 * pane.slope;

  // Each pane is cut at a slant along the lead, and the side towards the light from
  // above shines. The slant is as wide on the screen for a large pane as for a small.
  vec2 slant = vec2(dFdx(pane.edge), dFdy(pane.edge));
  float steep = length(slant);
  float onEdge = 1.0 - smoothstep(0.0, 1.0, (pane.edge - 0.04) / max(steep * 22.0, 0.0001));
  float facing = dot(slant / max(steep, 0.0001), vec2(-0.5, 0.86));
  color *= 1.0 + onEdge * (facing > 0.0 ? 1.1 * facing : 0.55 * facing);

  // However it is lit, it is never as bright as the darkest stone.
  color = min(color, vec3(0.72));
  color *= min(1.0, 0.33 / max(dot(color, vec3(0.299, 0.587, 0.114)), 0.001));

  // In a lit pane, ripples go from the lead to its middle, slowly enough not to flicker.
  // Close to the circle there are none, as that is where one looks for a way through.
  float ripple = pane.edge * life.z - flowed.x * 1.1;
  float soft = min(fwidth(ripple), 0.5);
  float wave = abs(fract(ripple) - 0.5) * 2.0;
  color *= 1.0 - 0.2 * lit * smoothstep(250.0, 480.0, radius) * smoothstep(0.5 - soft, 0.5 + soft, wave);

  // As the look changes, the old panes shrink into nothing and the new ones grow.
  float gone = uOver.y > 0.0 ? 0.0 : 1.0 - smoothstep(0.0, 45.0, abs(radius - uWave));
  float lead = smoothstep(0.02, 0.05, pane.edge - gone * 0.14);
  // Near the circle the lead is fainter, so that its lines aren't in the way there.
  color *= mix(mix(0.62, 0.08, smoothstep(170.0, 360.0, radius)) * (1.0 - gone), 1.0, lead);

  // It is calm around the circle where the selves are, and black in the middle.
  color *= mix(0.38, 1.0, smoothstep(140.0, 400.0, radius)) * smoothstep(8.0, 60.0, radius);
  color *= 1.0 - 0.45 * smoothstep(420.0, 760.0, radius);
  finalColor = vec4(color * uLight * spot.light, 1.0);
}
`
